/**
 * core/prompt/call.ts —— **一次模型调用的统一出口**（U1 统一调用层第 4 件）
 *
 * ## 出处
 * 《提示词口径（原规格文件已删，以此处与 kinds.ts 为准）》 §3.6：
 * - 「每次调用**必须落记录**（进缓存 `prompts` 片区）：
 *   `kind / model / inputChars / budget / trimmed[] / ms / raw(原始输出) / ok／error`。原始输出**必须留**」；
 * - 「输出校验（schema／格式）由统一层做；失败**抛错并点名**，不许静默重试」；
 * - 「**桩模型只用于负控制**，正常路径禁止」（本件不引用任何桩，产品路径零命中）。
 *
 * ## 纪律
 * - **不重试**：`complete` 调一次；失败/不合规都先落记录（`ok:false` ＋ `error` ＋ `raw`）再抛，消息点名 kind。
 * - **零真实定时器**：`ms` 与记录的 `at/created` 都取注入的 `MillisecondSource`（`types/model-wiring.ts` 同形），
 *   截止仍以 `deadline` 作为数据交给适配器执行（`ports/llm.ts` 裁决三）。
 * - **不写死数字**：预算与上限一律来自 `renderPrompt` 的产物（它已按档位算过）。
 */
import { readPartition, openPartition } from '../cache/partition.js';
import { entryOf, type CacheEntry } from '../cache/types.js';
import { validateOutput, type PromptKind, type WakeForm } from './kinds.js';
import type { TrimKind, RenderedPrompt } from './render.js';
import type { AtomicIo } from '../cache/atomic.js';
import type { Llm } from '../../ports/llm.js';
import type { LlmMessage } from '../../types/llm.js';
import type { Timestamp } from '../../types/time.js';
import type { MillisecondSource } from '../../types/model-wiring.js';

/** 调用记录落哪个缓存片区（§3.6 原字）。 */
export const PROMPTS_PARTITION = 'prompts';
/** 一条调用记录：**恰好这九个键**（§3.6 所列，不多不少）。 */
export interface PromptRecord {
  readonly kind: PromptKind; readonly model: string; readonly inputChars: number; readonly budget: number;
  readonly trimmed: readonly TrimKind[]; readonly ms: number; readonly raw: string;
  readonly ok: boolean; readonly error: string | null;
}
/** 落记录的写口（`at`＝本次调用开始时刻，由注入时钟给，不取 `Date.now()`）。 */
export type PromptRecordWriter = (record: PromptRecord, at: number) => void;

/** 缓存 `prompts` 片区的写口（用缓存层既有的唯一写 API `openPartition().put()`，不新开写入口）。 */
export function promptPartitionWriter(root: string, io?: AtomicIo): PromptRecordWriter {
  const partition = openPartition(root, PROMPTS_PARTITION, io);
  return (record: PromptRecord, at: number): void => {
    partition.put(entryOf({ trigger: `prompt:${record.kind}`, at, seq: 0, owner: PROMPTS_PARTITION, created: at, data: record }));
  };
}

/** **C2 · 记录自洽尺子**（写侧与读侧共用一条，`ok` 与 `error` 必须成对）：
 *  - `ok:true` ⇒ `error` 必须是 `null`；
 *  - `ok:false` ⇒ `error` 必须是**非空原文串**（抛错原文／尺子原文／`skipped：<原因>`）。
 *  为什么要有这条：一次调用**失败**却落了「`ok:false` 且 `error` 空」的记录，读回来与成功无从区分，
 *  于是「判了该压却没人压／失败了没人看得见」这种静默形态照样成立。此尺子过不了就**抛**，不静默归类。
 *  （口径见 `core/memory/compress.ts` 的「C2」小节：三态＝`ok`／`skipped：<原因>`／`error：<原文>`。） */
export function assertRecordCoherent(record: PromptRecord, where: string): void {
  if (record.ok === false) {
    if (typeof record.error !== 'string' || record.error.trim().length === 0) {
      throw new Error(`${where}：失败记录缺 error 原文（ok:false 必须带原因，不许空白失败）`);
    }
    return;
  }
  if (record.error !== null) throw new Error(`${where}：成功记录带了 error（ok:true 时 error 必须是 null）：${String(record.error)}`);
}

/** 读回 `prompts` 片区（核验／自验用；逐条按记录形状**＋自洽尺子**校验，坏条目点名抛）。 */
export function readPromptRecords(root: string, io?: AtomicIo): readonly PromptRecord[] {
  const entries: readonly CacheEntry[] = readPartition(root, PROMPTS_PARTITION, io);
  return entries.map((entry, index) => {
    const data = entry.data as Partial<PromptRecord> | null;
    if (typeof data !== 'object' || data === null || typeof data.kind !== 'string' || typeof data.raw !== 'string' || typeof data.ok !== 'boolean') {
      throw new Error(`[prompt] 记录第 ${String(index + 1)} 条形状不符（缺 kind/raw/ok）：${JSON.stringify(data)}`);
    }
    assertRecordCoherent(data as PromptRecord, `[prompt] 记录第 ${String(index + 1)} 条（kind=${data.kind}）`); // C2：读侧也过尺子
    return data as PromptRecord;
  });
}

/** 调用失败（统一层抛这个；消息点名 kind，且记录已先落）。 */
export class PromptCallError extends Error {
  constructor(message: string) { super(message); this.name = 'PromptCallError'; }
}

/** 一次调用的输入。 */
export interface CallOptions {
  readonly llm: Llm;
  /** 毫秒源（适配层给；本层不取 `Date.now()`、不起定时器）。 */
  readonly clock: MillisecondSource;
  readonly writer: PromptRecordWriter;
  readonly deadline: Timestamp;
  /** 覆盖渲染产物里的 user 消息（缺省＝产物自带的那条）。 */
  readonly messages?: readonly LlmMessage[];
  /** 信条类校验要的既有 id 名单（只有 `creed` 用得上）。 */
  readonly creedIds?: readonly string[];
  /** 〔H93·cw〕`wake` 的形态（`asleep` 只收单值／`dream` 只收两值；不给＝两形态皆可）。 */
  readonly wakeForm?: WakeForm;
}

/** 一次调用的结果（`raw` 与记录里同一份）。 */
export interface CallResult {
  readonly text: string; readonly raw: string; readonly ms: number;
  readonly record: PromptRecord; readonly maxReplyChars: number;
}

const recordOf = (rendered: RenderedPrompt, ms: number, raw: string, ok: boolean, error: string | null): PromptRecord => {
  const record: PromptRecord = Object.freeze({
    kind: rendered.kind, model: rendered.model, inputChars: rendered.inputChars, budget: rendered.budget,
    trimmed: Object.freeze([...rendered.trimmed]), ms, raw, ok, error,
  });
  assertRecordCoherent(record, `[prompt] ${rendered.kind} 记录`); // C2：写侧先过尺子（不合规的记录不落盘）
  return record;
};

const messageOf = (why: unknown): string => (why instanceof Error ? why.message : String(why));

/**
 * 调一次模型并落一条记录。**不重试**：
 * - `complete` reject ⇒ 记录 `ok:false`／`error`／`raw:''` ⇒ 抛 `PromptCallError`（点名 kind 与 model）；
 * - 输出过不了统一层校验 ⇒ 记录 `ok:false`／`error`／**`raw` 原文** ⇒ 抛 `PromptCallError`；
 * - 合规 ⇒ 记录 `ok:true`／`raw` 原文 ⇒ 返回**校验后的正文**（首尾空白已去）。
 */
export async function callModel(kind: PromptKind, rendered: RenderedPrompt, opts: CallOptions): Promise<CallResult> {
  if (rendered.kind !== kind) throw new PromptCallError(`[prompt] kind 不符：渲染产物是 ${rendered.kind}，调用写的是 ${kind}（不替调用点改 kind）`);
  const startedAt = opts.clock.nowMilliseconds();
  const messages = opts.messages ?? rendered.messages;
  let raw: string;
  try {
    raw = await opts.llm.complete({ system: rendered.system, messages, deadline: opts.deadline });
  } catch (why) {
    const ms = opts.clock.nowMilliseconds() - startedAt;
    const error = `模型调用失败：${messageOf(why)}`;
    opts.writer(recordOf(rendered, ms, '', false, error), startedAt);
    throw new PromptCallError(`[prompt] ${kind} 调用失败（model=${rendered.model}，${String(ms)}ms）：${error}`);
  }
  const ms = opts.clock.nowMilliseconds() - startedAt;
  let text: string;
  try {
    const ctx = {
      maxReplyChars: rendered.maxReplyChars,
      ...(opts.creedIds === undefined ? {} : { creedIds: opts.creedIds }),
      // 〔H93·cw〕形态决定「只收一个值／两个值」：不给 ⇒ 校验层两形态皆可（调用点自己再判）。
      ...(opts.wakeForm === undefined ? {} : { wakeForm: opts.wakeForm }),
    };
    text = validateOutput(kind, raw, ctx);
  } catch (why) {
    const error = messageOf(why);
    opts.writer(recordOf(rendered, ms, raw, false, error), startedAt);
    throw new PromptCallError(`[prompt] ${kind} 输出不合规（model=${rendered.model}；raw 原文已落记录）：${error}`);
  }
  const record = recordOf(rendered, ms, raw, true, null);
  opts.writer(record, startedAt);
  return { text, raw, ms, record, maxReplyChars: rendered.maxReplyChars };
}

/**
 * 〔R97〕给**已经发生过**的一次调用补一条成功记录（唯一用途：检索循环第一段**直接给了台词**那条路）。
 *
 * 为什么需要它：第一段走的是裸 `complete`（它的回答可能是结构化请求，过不了台词校验），所以那一次调用
 * 不经过 `callModel`；可是当那一句就是台词时，**记录仍要落**（§3.6：每次调用必须留记录）。
 * 记录形状与 `callModel` 成功支**同一份** `recordOf`（本件不另写第二份），调用方只在真拿它当台词时才掉用。
 */
export function recordCompletedCall(
  kind: PromptKind, rendered: RenderedPrompt, raw: string, ms: number, writer: PromptRecordWriter, at: number,
): PromptRecord {
  if (rendered.kind !== kind) throw new PromptCallError(`[prompt] kind 不符：渲染产物是 ${rendered.kind}，记录写的是 ${kind}`);
  const record = recordOf(rendered, ms, raw, true, null);
  writer(record, at);
  return record;
}
