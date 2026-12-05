/**
 * adapters/belief-wire.ts —— 〔memory-v2 覆盖版·R4／R5〕**信念：模型接管（读参数件／读库／组材料／调一次模型／落库）**
 *
 * ## 它是什么
 * `core/memory/belief.ts` 是纯函数（门／材料／替换留痕，零 I/O）；本件是它唯一的 I/O 编排：
 * ```text
 * ① 读参数件 app/data/belief-params.json        —— 阈值不写死在代码里
 * ② 读信念库 app/runtime/beliefs.json            —— 信念 ＋ 门的备忘（同放一件，避免两条真相）
 * ③ 按索引里的挂桩逐桩组材料（core/memory/belief.ts:beliefMaterialOf）
 *      —— 条目原文取块（R9 遗忘了原文 ⇒ text:null，不编）；情绪／标记／次数取索引；
 *         期待链按「涉及该桩的条目」筛（core/memory/expectation-chain.ts:fullPegRefsOf）
 * ④ 代码门（core/memory/belief.ts:beliefGateOf）—— 四条信号一条都没有的桩**不调模型**
 * ⑤ 只对「可能产生信念」的桩各调一次模型（现有 `Llm` 端口，`ports/llm.ts`；不自己拼 HTTP）
 * ⑥ 模型判定 → 形状校验（{@link parseBeliefDecisionOf}）→ applyBelief（替换留痕）→ 落库
 * ```
 *
 * ## 纪律（逐条对应判据）
 * - **门在代码、判定在模型**（§0-6）：本件不自己判「有没有信念」，也不把模型的话当成门；
 * - **不静默失败**：某个桩的模型调用／解析失败 ⇒ 记进 `errors`（带原文），其余桩照常；**一条都没成功就不写盘**；
 * - **失败不重试**：一次调用一次判定（与 `core/prompt/call.ts` 的「不重试」同口径）；
 * - **不写别的东西**：本件只读写信念库；期待链的结账（`settleChainOf`）由 T5 按读数里的 `settleChainIds` 落，
 *   本件不越界改链文件；
 * - **提示词版本进读数**：`promptVersion` 来自数据件（只留痕，不参与判定）。
 *
 * ## 自检怎么跑（不真调模型）
 * `app/scripts/check-memory-belief-expectation.mjs` 注入**桩 Llm**（`complete()` 直接回一段 JSON，或直接抛），
 * 于是「门不成立 ⇒ 0 次调用」「门成立 ⇒ 产生／替换留痕」两条都能在离线状态下判红判绿。
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { writeJsonAtomic } from '../core/cache/atomic.js';
import { commitDocumentDraft, openDocumentDraft } from '../core/persist/staging.js';
import { dirname, join } from 'node:path';

import {
  applyBelief,
  assertBeliefMaterialShape,
  beliefGateOf,
  beliefMaterialOf,
  beliefMemoOf,
  beliefParamsOf,
  beliefStoreOf,
  currentBeliefOf,
  emptyBeliefStore,
  fromBeliefDiskShape,
  memoOf,
  recallTiersOf,
  BELIEF_GATE_REASONS,
  BELIEF_MATERIAL_CHANNELS,
  type BeliefDecision,
  type BeliefEntryFact,
  type BeliefGateReason,
  type BeliefGateReasonKind,
  type BeliefMaterial,
  type BeliefMemo,
  type BeliefParams,
  type BeliefStore,
} from '../core/memory/belief.js';
import {
  beliefConditionsOf,
  expectationChainFactOf,
  fullPegRefsOf,
  type BeliefConditionReading,
  type ExpectationChain,
  type ExpectationChainFact,
} from '../core/memory/expectation-chain.js';
import type { MemoryBlock, MemoryBlockEntry } from '../core/memory/blockchain.js';
import { entriesOf, indexEntryOf, type MemoryIndex, type MemoryIndexEntry, type MemoryIndexMark } from '../core/memory/index-store.js';
import type { Llm } from '../ports/llm.js';
import type { LlmMessage } from '../types/llm.js';
import type { Timestamp } from '../types/time.js';

/** 参数件（唯一数值源；路径不写死在 core 里）。 */
export const BELIEF_PARAMS_FILE = 'app/data/belief-params.json';
/** 信念库落点（产品路径；自检／门禁可换路径，不碰真实运行态）。 */
export const BELIEF_STORE_FILE = 'app/runtime/beliefs.json';
/** 信念合成的读数（一行一次回合；追加写，供窗口看）。 */
export const BELIEF_READINGS_FILE = 'app/runtime/readings/beliefs.jsonl';

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[belief-wire] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读 JSON（缺文件 ⇒ `undefined`；坏 JSON ⇒ 抛，不静默当空）。 */
function readJsonMaybe(file: string): unknown {
  if (!existsSync(file)) return undefined;
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    fail(`${file}：解析失败（${error instanceof Error ? error.message : String(error)}）`);
  }
}

/** 数据件里的 `{value}` 包装 → 裸值（缺 `value` 抛：不猜默认值）。 */
function unwrap(value: unknown, path: string): unknown {
  if (!isRecord(value)) fail(`${path} 须为 {value, …}：${JSON.stringify(value)}`);
  if (value.value === undefined) fail(`${path} 缺 value（参数件每键都要 value）：${JSON.stringify(value)}`);
  return value.value;
}

/** **读信念参数件**（`app/data/belief-params.json`）：逐键取 `value` 再交给 core 校验（代码里零阈值）。 */
export function loadBeliefParams(file: string = BELIEF_PARAMS_FILE): BeliefParams {
  const raw = readJsonMaybe(file);
  if (raw === undefined) fail(`读不到参数件：${file}（工作目录须为工作区根）`);
  if (!isRecord(raw)) fail(`${file} 须为 JSON 对象`);
  if (raw.kind !== 'belief-params') fail(`${file} 的 kind 须为 'belief-params'：${JSON.stringify(raw.kind)}`);
  const params = raw.params;
  if (!isRecord(params)) fail(`${file} 缺 params 段`);
  const recallCountTiers = unwrap(params.recallCountTiers, `${file}:params.recallCountTiers`);
  if (!Array.isArray(recallCountTiers)) fail(`${file}:params.recallCountTiers.value 须为数组`);
  return beliefParamsOf({
    daySeconds: unwrap(params.daySeconds, `${file}:params.daySeconds`) as number,
    expiryDays: unwrap(params.expiryDays, `${file}:params.expiryDays`) as number,
    recallCountTiers: recallTiersOf(recallCountTiers as number[]),
    maxMaterialEntries: unwrap(params.maxMaterialEntries, `${file}:params.maxMaterialEntries`) as number,
    materialTextChars: unwrap(params.materialTextChars, `${file}:params.materialTextChars`) as number,
    promptVersion: unwrap(params.promptVersion, `${file}:params.promptVersion`) as string,
    emotionShockThreshold: unwrap(params.emotionShockThreshold, `${file}:params.emotionShockThreshold`) as number,
  });
}

/** 数据件里的信念库落点（缺 ⇒ 用 {@link BELIEF_STORE_FILE}；给了就必须是非空串）。 */
export function beliefStoreFileOf(file: string = BELIEF_PARAMS_FILE): string {
  const raw = readJsonMaybe(file);
  if (raw === undefined || !isRecord(raw) || !isRecord(raw.store)) return BELIEF_STORE_FILE;
  const value = raw.store.file;
  if (typeof value === 'string' && value.trim() !== '') return value;
  fail(`${file}:store.file 须为非空串：${JSON.stringify(value)}`);
}

/** 读信念库（缺文件 ⇒ 空库；坏形状 ⇒ 抛，不静默丢坏记录）。 */
export function readBeliefStore(file: string = BELIEF_STORE_FILE): BeliefStore {
  const raw = readJsonMaybe(file);
  if (raw === undefined) return emptyBeliefStore();
  return fromBeliefDiskShape(raw, file);
}

/** 写信念库（原子写：先写 `.tmp` 再 rename；写失败抛，不静默）。临时名用注入的 `at`，不读系统钟。 */
export function writeBeliefStore(file: string, store: BeliefStore, at: number): BeliefStore {
  if (!Number.isFinite(at)) fail(`写盘的 at 须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  const shaped = beliefStoreOf(store);
  /* 草稿区：镜像 → 覆盖草稿 → 校验 → 提交；真实文件只在校验通过之后才被替换 */
  const spec = {
    file,
    schema: `belief-store/${String(shaped['version'] ?? '')}`,
    writers: ['agent:tidy', 'system'] as const,
    stampSchema: false,
    validate: (doc: Readonly<Record<string, unknown>>) => (Array.isArray(doc['beliefs']) ? null : 'beliefs 必须是数组'),
  };
  const draft = openDocumentDraft(spec, { writer: 'agent:tidy', at: Math.floor(at), source: file });
  if (!draft.ok) fail(`信念库开草稿被拒绝：${draft.reason ?? '未知原因'}`);
  writeJsonAtomic(draft.path, { meta: { writer: 'agent:tidy', at: Math.floor(at), source: file }, doc: shaped as unknown as Record<string, unknown> });
  const commit = commitDocumentDraft(spec, 'agent:tidy');
  if (!commit.ok) fail(`信念库提交被拒绝：${commit.reason ?? '未知原因'}`);
  return shaped;
}

/** 追加一条读数（一行一条 JSON；目录缺 ⇒ 建）。 */
export function appendBeliefReading(reading: Record<string, unknown>, file: string = BELIEF_READINGS_FILE): void {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(reading)}\n`, 'utf8');
}

/** 块条目索引：`ref → 块里那一条`（原文／时刻／词元；合并块会原样复制来源块条目 ⇒ 同一 ref 出现多次时
 *  只有内容逐字一致才去重；内容不同才是两份真相，抛）。 */
export function blockEntryIndexOf(blocks: readonly MemoryBlock[]): ReadonlyMap<string, MemoryBlockEntry> {
  if (!Array.isArray(blocks)) fail(`blocks 须为数组：${JSON.stringify(blocks)}`);
  const map = new Map<string, MemoryBlockEntry>();
  for (const block of blocks) {
    for (const entry of block.entries) {
      const previous = map.get(entry.ref);
      if (previous !== undefined) {
        if (previous.at !== entry.at || previous.text !== entry.text
          || JSON.stringify(previous.tokens) !== JSON.stringify(entry.tokens)) {
          fail(`块链里同一 ref 出现两份不同内容（两份真相）：${JSON.stringify(entry.ref)}`);
        }
        continue;
      }
      map.set(entry.ref, entry);
    }
  }
  return map;
}

/** 索引里的挂桩 → `peg ⇒ refs`（顺序按索引；同一 ref 重复挂同一桩已被索引层挡掉）。 */
export function refsByPegOf(index: MemoryIndex): ReadonlyMap<string, readonly string[]> {
  const map = new Map<string, string[]>();
  for (const entry of entriesOf(index)) {
    for (const peg of entry.pegs) {
      const list = map.get(peg) ?? [];
      if (!list.includes(entry.ref)) list.push(entry.ref);
      map.set(peg, list);
    }
  }
  return map;
}

/** 一个桩的门＋材料（读数用；`gate.possible:false` 的桩不交模型）。 */
export interface BeliefRequest {
  readonly peg: string;
  readonly gate: { readonly possible: boolean; readonly reasons: readonly BeliefGateReason[]; readonly recallTier: number };
  readonly material: BeliefMaterial;
  readonly current: { readonly id: string; readonly text: string } | null;
}

/** 按索引逐桩组材料＋过门（纯读数，不调模型、不写盘）。 */
export function beliefRequestsOf(input: {
  readonly index: MemoryIndex;
  readonly blocks: readonly MemoryBlock[];
  readonly chains: readonly ExpectationChain[];
  readonly store: BeliefStore;
  readonly params: BeliefParams;
}): readonly BeliefRequest[] {
  const params = beliefParamsOf(input.params);
  const byRef = blockEntryIndexOf(input.blocks);
  const fullPegRefs = fullPegRefsOf(input.chains);
  const requests: BeliefRequest[] = [];
  for (const [peg, refs] of refsByPegOf(input.index)) {
    const chains = chainsOfPeg(input.chains, refs);
    const material = beliefMaterialOf({
      pegId: peg,
      refs,
      entryOf: (ref) => {
        const entry = byRef.get(ref) ?? null;
        return entry === null ? null : { at: entry.at, text: entry.text, tokens: entry.tokens };
      },
      indexEntryOf: (ref) => indexFactOf(indexEntryOf(input.index, ref)),
      chains,
      fullPegRefs,
      params,
    });
    assertBeliefMaterialShape(material);
    const gate = beliefGateOf({ pegId: peg, entries: material.entries, chains, memo: memoOf(input.store, peg), params });
    const current = currentBeliefOf(input.store, peg);
    requests.push(Object.freeze({
      peg,
      gate,
      material,
      current: current === null ? null : Object.freeze({ id: current.id, text: current.text }),
    }));
  }
  return Object.freeze(requests) as readonly BeliefRequest[];
}

/** 索引一格 → 材料要的三格（缺省值由索引层给：没有情绪／标记／次数是事实）。 */
function indexFactOf(entry: MemoryIndexEntry): { readonly emotion: number; readonly marks: readonly MemoryIndexMark[]; readonly recallCount: number } {
  return { emotion: entry.emotion, marks: entry.marks, recallCount: entry.recallCount };
}

/** 涉及这个桩的期待链（段点 `entryRefs` 与该桩的条目有交集 ⇒ 算涉及；事实形态交给 core）。 */
function chainsOfPeg(chains: readonly ExpectationChain[], refs: readonly string[]): readonly ExpectationChainFact[] {
  const wanted = new Set(refs);
  const facts: ExpectationChainFact[] = [];
  for (const chain of chains) {
    const fact = expectationChainFactOf(chain);
    if (!fact.entryRefs.some((ref) => wanted.has(ref))) continue;
    facts.push(fact);
  }
  return Object.freeze(facts) as readonly ExpectationChainFact[];
}

/**
 * **信念提示词**（本件是「模型接管」的那一半：材料由 core 组、话由本件说）。
 * 提示词里五路输入各占一行（`内容／情绪／主动标记／被回忆次数／期待链`），
 * 没有数据的那一路写「没有数据」——**不拿 0 冒充「有」**，与材料的 `missing` 同一件事。
 */
export function renderBeliefPromptOf(material: BeliefMaterial, current: { readonly id: string; readonly text: string } | null): {
  readonly system: string;
  readonly messages: readonly LlmMessage[];
} {
  const shaped = material;
  const lines: string[] = [];
  lines.push(`桩：${shaped.pegId}`);
  lines.push(`五路输入（设计 §3-R5：汇总该桩下全部条目）`);
  lines.push(`内容：${shaped.summary.contentEntries} 条有原文，共 ${shaped.summary.contentChars} 字${shaped.missing.includes('内容') ? '（没有数据）' : ''}`);
  lines.push(`情绪：最高 ${shaped.summary.emotion.max.toFixed(4)}，均值 ${shaped.summary.emotion.mean.toFixed(4)}，有情绪的条目 ${shaped.summary.emotion.withEmotion} 条${shaped.missing.includes('情绪') ? '（没有数据）' : ''}`);
  const marks = Object.entries(shaped.summary.marks).map(([mark, count]) => `${mark}×${String(count)}`).join('，');
  lines.push(`主动标记：${marks === '' ? `没有标记${shaped.missing.includes('主动标记') ? '（没有数据）' : ''}` : marks}`);
  lines.push(`被回忆次数：合计 ${shaped.summary.recallCount}，被回忆过的条目 ${shaped.summary.recalledEntries} 条${shaped.missing.includes('被回忆次数') ? '（没有数据）' : ''}`);
  const chains = shaped.chains.map((chain) => `${chain.topic}（${chain.status}，${String(chain.points)} 段${chain.completed ? '，已闭合' : ''}）`).join('；');
  lines.push(`期待链：${chains === '' ? `没有期待链${shaped.missing.includes('期待链') ? '（没有数据）' : ''}` : chains}`);
  if (shaped.summary.truncated) lines.push(`（条目超过单次上限，材料里只带最近的 ${String(shaped.entries.length)} 条）`);
  lines.push('');
  lines.push('条目（按时间先后；`text` 已遗忘的只有词元）：');
  for (const entry of shaped.entries) {
    const text = entry.text === null ? '（原文已遗忘，只剩词元）' : entry.text;
    lines.push(`- [${entry.ref}] at=${String(entry.at)} 情绪=${entry.emotion.toFixed(2)} 标记=${entry.marks.join('/')} 次数=${String(entry.recallCount)} 完整挂桩=${entry.fullPeg ? '是' : '否'} ${text} 词元=${entry.tokens.join(',')}`);
  }
  const currentLine = current === null
    ? '这个桩上现在没有信念 ⇒ 只能 action="create"（直接产生）或 "keep"（还立不住，先不产生）。'
    : `这个桩上现在的信念是：「${current.text}」（id=${current.id}）⇒ 只能 action="replace"（替换，旧信念会留痕 replacedBy）或 "keep"（保持原结论）。`;
  const system = [
    '你是心云记忆的「信念汇总」工序：把一个桩下全部条目汇总成一句断言（信念）。',
    '信念是「这个桩当前的结论」，可以随条目变化被替换；替换会留痕，历史不丢。',
    '',
    '# 判定（只有一条判据：新条目和当前结论**矛盾**没有）',
    '- create：这个桩上现在没有信念，条目里能读出一句稳定的结论 ⇒ 产生；',
    '- replace：**新条目与当前信念矛盾**（说的是反的）时才允许替换；',
    '- keep：其余一律保持。',
    '',
    '# 以下都不算「推翻」（不许 replace）',
    '- 新条目只是补充细节，结论没变；',
    '- 只是语气更重／更轻，事没变；',
    '- 只是同一件事又被提了一次；',
    '- 你没把握（证据不足 ⇒ keep，宁可不动）。',
    '',
    '# 输出',
    '只输出一个 JSON 对象，不要别的话：',
    '{"action":"create|replace|keep","text":"<一句断言，replace／create 时必填>","refs":["<原文 ref>"],"why":"<一句话理由>"}',
    '- refs：**replace 必填**——矛盾的那几条原文 ref（必须逐字来自上面的条目列表）；create 可空。',
    currentLine,
    '判定纪律：只依据上面给的条目与五路输入，不编造条目、不推测没有的数据；证据不足就 action="keep"。',
  ].join('\n');
  return Object.freeze({
    system,
    messages: Object.freeze([Object.freeze({ role: 'user' as const, content: lines.join('\n') })]) as readonly LlmMessage[],
  });
}

/**
 * **解析模型判定**（严格；不合形状 ⇒ 抛并点名，不猜）：
 * - `action` 必须是 `create／replace／keep` 之一；
 * - `create／replace` 必须带非空 `text`；`keep` 忽略 `text`；
 * - `why` 可省略（缺 ⇒ 记「模型未给理由」，读数照实）；
 * - 允许整段回复被 ```json 围栏包着（只剥围栏，不做语义归一）。
 */
export function parseBeliefDecisionOf(raw: string): BeliefDecision {
  if (typeof raw !== 'string' || raw.trim() === '') fail(`模型回复须为非空字符串：${JSON.stringify(raw)}`);
  const text = stripFenceOf(raw);
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) fail(`模型回复里找不到 JSON 对象（原文前 200 字）：${raw.slice(0, 200)}`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1)) as unknown;
  } catch (error) {
    fail(`模型回复的 JSON 解析失败（${error instanceof Error ? error.message : String(error)}；原文前 200 字）：${raw.slice(0, 200)}`);
  }
  if (!isRecord(parsed)) fail(`模型回复的 JSON 须为对象（原文前 200 字）：${raw.slice(0, 200)}`);
  const action = parsed.action;
  if (action !== 'create' && action !== 'replace' && action !== 'keep') {
    fail(`模型回复的 action 须是 create／replace／keep 之一：${JSON.stringify(action)}`);
  }
  const whyRaw = parsed.why;
  if (whyRaw !== undefined && typeof whyRaw !== 'string') fail(`模型回复的 why 须为字符串：${JSON.stringify(whyRaw)}`);
  const why = typeof whyRaw === 'string' && whyRaw.trim() !== '' ? whyRaw.trim() : '模型未给理由';
  if (action === 'keep') return Object.freeze({ action: 'keep' as const, why });
  const conclusion = parsed.text;
  if (typeof conclusion !== 'string' || conclusion.trim() === '') {
    fail(`模型回复是 ${action} 但没给非空 text（结论本体不许空）：${JSON.stringify(parsed.text)}`);
  }
  /* `refs`：**换结论必须有原文证据**（与期待链 `closes` 必须给 refs 同一口径）。 */
  const refsRaw = parsed.refs;
  const refs = Array.isArray(refsRaw)
    ? refsRaw.filter((item): item is string => typeof item === 'string' && item.trim() !== '').map((item) => item.trim())
    : [];
  if (action === 'replace' && refs.length === 0) {
    fail(`模型回复是 replace 但没给 refs（换信念必须有原文证据：矛盾的那几条 ref）`);
  }
  return action === 'create'
    ? Object.freeze({ action: 'create' as const, text: conclusion.trim(), why, ...(refs.length === 0 ? {} : { refs: Object.freeze(refs) }) })
    : Object.freeze({ action: 'replace' as const, text: conclusion.trim(), why, refs: Object.freeze(refs) });
}

/** 剥 ```json 围栏（只剥围栏；语义一个字不改）。 */
function stripFenceOf(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('```')) return trimmed;
  return trimmed.replace(/^```[a-zA-Z]*\s*/u, '').replace(/\s*```$/u, '');
}

/** 一次信念回合的读数（逐项读数，不概括）。 */
export interface BeliefRoundReading {
  /** 挂过桩的桩数。 */
  readonly pegs: number;
  /** 过了门的桩（＝该调模型的）与它们命中的信号。 */
  readonly possible: readonly { readonly peg: string; readonly reasons: readonly BeliefGateReasonKind[] }[];
  /** 真的调了几次模型。 */
  readonly calls: number;
  readonly created: readonly string[];
  readonly replaced: readonly { readonly peg: string; readonly id: string; readonly replacedId: string }[];
  readonly kept: readonly string[];
  /** 失败（模型／解析／落库）逐桩留原文；**一条都没成功就不写盘**。 */
  readonly errors: readonly { readonly peg: string; readonly error: string }[];
  /**
   * 这一拍「随信念产出结账」的闭合链 id（§4：闭合后随信念产出一并结账）。
   * 本件不写链文件；T5 拿这份名单去 `expectation-chain-wire.ts:settleClosedChains`。
   */
  readonly settleChainIds: readonly string[];
  readonly storeFile: string;
  readonly readingsFile: string;
  readonly promptVersion: string;
}

/** 模型调用的入参。 */
export interface BeliefRoundInput {
  readonly llm: Llm;
  /** 本回合时刻（epoch 秒）。 */
  readonly at: number;
  /** 截止时刻（`ports/llm.ts` 裁决三：core 定策略、适配器执行；本件只把它当数据传下去）。 */
  readonly deadline: Timestamp;
  readonly index: MemoryIndex;
  readonly blocks: readonly MemoryBlock[];
  readonly chains: readonly ExpectationChain[];
  readonly params: BeliefParams;
  readonly store: BeliefStore;
  /** 信念库落点（缺省＝数据件里 `store.file`；自检／门禁指到 `_tmp/**`）。 */
  readonly storeFile?: string;
  /** 参数件（缺省＝`app/data/belief-params.json`）。 */
  readonly paramsFile?: string;
  /** 读数文件（缺省 `app/runtime/readings/beliefs.jsonl`）。 */
  readonly readingsFile?: string;
}

/**
 * **跑一个信念回合**（§3-R4 → §3-R5）：
 * 1. 逐桩组材料＋过门；一个桩都不过门 ⇒ **一次模型都不调、一个文件都不写**（读数 `calls:0`）；
 * 2. 过门的桩各调一次模型（顺序进行；不并发，避免多桩同时写同一份库）；
 * 3. 判定 → `applyBelief`（替换留痕）→ 汇总后的备忘；
 * 4. 只要有一条落地（含 `kept`：备忘要前进，否则同一信号会每拍重复请求）就写库；
 * 5. 读数追加一行（`app/runtime/readings/beliefs.jsonl`）。
 *
 * 模型／解析失败 ⇒ 记进 `errors` 继续下一个桩（不重试、不静默）；全失败 ⇒ 不写库。
 */
export async function runBeliefRound(input: BeliefRoundInput): Promise<BeliefRoundReading> {
  const params = beliefParamsOf(input.params);
  if (!Number.isFinite(input.at)) fail(`回合时刻须为有限数（epoch 秒）：${JSON.stringify(input.at)}`);
  const storeFile = input.storeFile ?? beliefStoreFileOf(input.paramsFile ?? BELIEF_PARAMS_FILE);
  const resolvedStoreFile = storeFile;
  const readingsFile = input.readingsFile ?? BELIEF_READINGS_FILE;
  const requests = beliefRequestsOf({
    index: input.index,
    blocks: input.blocks,
    chains: input.chains,
    store: input.store,
    params,
  });
  const possible = requests.filter((request) => request.gate.possible);
  const readingBase = {
    at: input.at,
    pegs: requests.length,
    possible: possible.map((request) => Object.freeze({
      peg: request.peg,
      reasons: Object.freeze(request.gate.reasons.map((reason) => reason.kind)) as readonly BeliefGateReasonKind[],
    })),
  };
  if (possible.length === 0) {
    const reading: BeliefRoundReading = Object.freeze({
      ...readingBase,
      calls: 0,
      created: Object.freeze([] as string[]),
      replaced: Object.freeze([] as { peg: string; id: string; replacedId: string }[]),
      kept: Object.freeze([] as string[]),
      errors: Object.freeze([] as { peg: string; error: string }[]),
      settleChainIds: Object.freeze([] as string[]),
      storeFile: resolvedStoreFile,
      readingsFile,
      promptVersion: params.promptVersion,
    });
    appendBeliefReading(Object.freeze({ step: 'belief-round', ...reading, written: false }), readingsFile);
    return reading;
  }
  let store = beliefStoreOf(input.store);
  let calls = 0;
  const created: string[] = [];
  const replaced: { peg: string; id: string; replacedId: string }[] = [];
  const kept: string[] = [];
  const errors: { peg: string; error: string }[] = [];
  const promptSizes: { peg: string; systemChars: number; userChars: number }[] = [];
  const settle = new Set<string>();
  for (const request of possible) {
    const prompt = renderBeliefPromptOf(request.material, request.current);
    promptSizes.push({ peg: request.peg, systemChars: prompt.system.length, userChars: prompt.messages.map((message) => message.content).join('').length });
    let raw: string;
    calls += 1;
    try {
      raw = await input.llm.complete({ system: prompt.system, messages: prompt.messages, deadline: input.deadline });
    } catch (error) {
      errors.push({ peg: request.peg, error: `模型调用失败：${error instanceof Error ? error.message : String(error)}` });
      continue;
    }
    try {
      const decision = parseBeliefDecisionOf(raw);
      const memo: BeliefMemo = beliefMemoOf({ pegId: request.peg, entries: request.material.entries, chains: request.material.chains, params, at: input.at });
      const applied = applyBelief(store, { peg: request.peg, decision, at: input.at, memo });
      store = applied.store;
      if (applied.reading.kind === 'created') created.push(request.peg);
      if (applied.reading.kind === 'kept') kept.push(request.peg);
      if (applied.reading.kind === 'replaced' && applied.reading.replacedId !== null && applied.reading.belief !== null) {
        replaced.push({ peg: request.peg, id: applied.reading.belief.id, replacedId: applied.reading.replacedId });
      }
      for (const chain of request.material.chains) if (chain.status === 'closed') settle.add(chain.id);
    } catch (error) {
      errors.push({ peg: request.peg, error: `判定落地失败：${error instanceof Error ? error.message : String(error)}` });
    }
  }
  const advanced = created.length + replaced.length + kept.length;
  if (advanced > 0) store = writeBeliefStore(resolvedStoreFile, store, input.at);
  const reading: BeliefRoundReading = Object.freeze({
    ...readingBase,
    calls,
    created: Object.freeze(created) as readonly string[],
    replaced: Object.freeze(replaced) as readonly { peg: string; id: string; replacedId: string }[],
    kept: Object.freeze(kept) as readonly string[],
    errors: Object.freeze(errors) as readonly { peg: string; error: string }[],
    settleChainIds: Object.freeze([...settle].sort()) as readonly string[],
    storeFile: resolvedStoreFile,
    readingsFile,
    promptVersion: params.promptVersion,
  });
  appendBeliefReading(Object.freeze({
    step: 'belief-round',
    ...reading,
    written: advanced > 0,
    prompts: promptSizes,
    beliefs: store.beliefs.length,
  }), readingsFile);
  return reading;
}

/** 只读：交出现在该请求信念的闭合链（§3-R7；不写盘、不调模型；供 T5 与自检）。 */
export function beliefConditionsOfChains(chains: readonly ExpectationChain[]): BeliefConditionReading {
  return beliefConditionsOf(chains);
}

/** 这个桩下「完整挂桩」的条目 ref（`expectation-chain.ts:fullPegRefsOf` 的转交；T2／T4 用）。 */
export function fullPegRefsOfChains(chains: readonly ExpectationChain[]): readonly string[] {
  return fullPegRefsOf(chains);
}

/** 信念门的四条信号（读数／自检用；顺序即文档顺序）。 */
export const BELIEF_GATE_REASON_KINDS = BELIEF_GATE_REASONS;

/** 五路输入的标签（提示词与材料同一份；自检据此判「齐全」）。 */
export const BELIEF_CHANNELS = BELIEF_MATERIAL_CHANNELS;

/** 一条条目事实的形状（导出给自检造夹具；运行时由 `beliefRequestsOf` 内部产出）。 */
export type { BeliefEntryFact };
