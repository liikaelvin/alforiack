/**
 * adapters/expectation-continuation-wire.ts —— 〔memory-v2·B5a〕**期待独立链的 I/O 编排**
 *
 * ## 它是什么
 * `core/memory/expectation-continuation.ts` 是纯函数（材料／提示词装配／解析／落链／过期，零 I/O）；
 * 本件是它唯一的 I/O 外壳：
 * ```text
 * ① 读提示词正文 prompts/expectation-continuation.v1.md（单一事实源，经 adapters/prompt-files.ts 取料）
 * ② 读参数件 app/data/belief-params.json 的 daySeconds／expiryDays（阈值只在这件数据里，代码零阈值）
 * ③ 材料：本段原文 ＋ 每条开链的段点 refs 回块取原文（调用方交进来的 `library`）＋ 事件标签（只作索引）
 * ④ 调一次模型（现有 `Llm` 端口 `ports/llm.ts`；本件不自己拼 HTTP）
 * ⑤ 严格解析 ＋ 落链（core 的 apply；续＝withPointOf、闭合＝closeChainOf、新事件＝新建链）
 * ⑥ 链文件原子写（复用 `adapters/expectation-chain-wire.ts` 的读写口）＋ 读数落盘
 * ```
 *
 * ## 纪律（逐条对应 §11.2／§11.3）
 * - **不读 peg、不读索引、不读摘要**：本件的入参里**没有**索引／桩／摘要这些字段；
 *   它 import 的模块只有 `core/memory/expectation-continuation.ts`（原文材料）、
 *   `core/memory/expectation-chain.ts`（链结构）、`adapters/expectation-chain-wire.ts`（链文件读写）、
 *   `adapters/prompt-files.ts`（提示词取料）——**静态可查**（`app/scripts/check-expectation-continuation.mjs` T6）；
 * - **不静默失败**：模型／解析／落链失败一律抛（这一步是时段打包后的一段独立整理，吞掉会让「为什么没接上」无从查）；
 * - **不写别的件**：本件只写链文件与读数文件，不改块、不改索引、不产摘要；
 * - **不读时钟**：`at`／`now`／`deadline` 一律由调用方给。
 *
 * ## 自检怎么跑（不真调模型）
 * `app/scripts/check-expectation-continuation.mjs` 注入桩 `Llm`（`complete()` 回一段固定 JSON），
 * 续接／闭合／新事件／幂等／过期／不读 peg 的判据全部离线可判，读数写 `_tmp/expectation-continuation/readings.json`。
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { askContinuationOf } from './expectation-continuation-ask.js';

import {
  chainParamsOf,
  EXPECTATION_CHAIN_KIND,
  EXPECTATION_CHAIN_VERSION,
  type ChainParams,
  type ExpectationChain,
  type ExpectationChainStore,
} from '../core/memory/expectation-chain.js';
import {
  applyContinuationAnswerOf,
  continuationEntryOf,
  continuationEventTagsOf,
  continuationSegmentOf,
  expireContinuationChainsOf,
  openChainMaterialsOf,
  parseContinuationAnswerOf,
  renderContinuationMaterialOf,
  renderContinuationPromptOf,
  type ContinuationAnswer,
  type ContinuationApplyReading,
  type ContinuationEntry,
  type ContinuationEventTag,
  type ContinuationSegment,
} from '../core/memory/expectation-continuation.js';
import type { Llm } from '../ports/llm.js';
import type { LlmMessage } from '../types/llm.js';
import type { Timestamp } from '../types/time.js';

import {
  readExpectationChainStore,
  writeExpectationChainStore,
  EXPECTATION_CHAIN_STORE_FILE,
} from './expectation-chain-wire.js';
import { resolvePromptFile } from './prompt-files.js';

/** 提示词（单一事实源；正文一个字不内联进本件）。 */
export const CONTINUATION_PROMPT_PATH = 'prompts/expectation-continuation.v1.md';
/** 参数件（唯一数值源：`daySeconds`／`expiryDays`；与期待链同一份，不另造阈值）。 */
export const CONTINUATION_PARAMS_FILE = 'app/data/belief-params.json';
/** 链文件（与 `expectation-chain-wire.ts` 同一份；本件不另立第二本账）。 */
export const CONTINUATION_CHAIN_STORE_FILE = EXPECTATION_CHAIN_STORE_FILE;
/** 每次判定一行的读数（落盘形状见 {@link writeContinuationReadings}）。 */
export const CONTINUATION_READINGS_FILE = 'app/runtime/readings/expectation-continuation.json';
/** 读数文件的 kind／version（双重指纹；改形状必须改版本）。 */
export const CONTINUATION_READINGS_KIND = 'expectation-continuation-readings';
export const CONTINUATION_READINGS_VERSION = 'expectation-continuation-readings/v1';

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[expectation-continuation-wire] ${message}`);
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

/**
 * **读提示词正文**（`prompts/expectation-continuation.v1.md` 逐字）。
 * 取料口径与 `topic-agent.ts:loadTidyPromptBody`／`creed-config.ts:loadCreedPrompt` 同一处
 * （`adapters/prompt-files.ts`：cwd 起上溯 ≤4 层），**不另立一套路径猜测**。
 */
export function loadContinuationPromptBody(file: string = CONTINUATION_PROMPT_PATH): string {
  const resolved = resolvePromptFile(file, '提示词');
  const body = readFileSync(resolved, 'utf8').replace(/^\uFEFF/u, '').trim();
  if (body === '') fail(`提示词正文为空：${resolved}`);
  return body;
}

/**
 * **读期待链参数**（`app/data/belief-params.json` 的 `daySeconds`／`expiryDays`）。
 *
 * 为什么本件自己读这几行、而不 import `belief-wire.ts:loadBeliefParams`：
 * `belief-wire.ts` 的进口里带着 `core/memory/index-store.ts`（索引／挂桩）——期待链是**独立链**，
 * 它连「索引」这个词都不该出现在 import 图上（§11.3；check 的 T6 静态查这一条）。
 * 数值源仍是同一份数据件、校验仍走 `core/memory/expectation-chain.ts:chainParamsOf`，**没有第二份阈值**。
 */
export function loadContinuationParams(file: string = CONTINUATION_PARAMS_FILE): ChainParams {
  const raw = readJsonMaybe(file);
  if (raw === undefined) fail(`读不到参数件：${file}（工作目录须为工作区根）`);
  if (!isRecord(raw)) fail(`${file} 须为 JSON 对象`);
  if (raw.kind !== 'belief-params') fail(`${file} 的 kind 须为 'belief-params'：${JSON.stringify(raw.kind)}`);
  const params = raw.params;
  if (!isRecord(params)) fail(`${file} 缺 params 段`);
  return chainParamsOf({
    daySeconds: unwrap(params.daySeconds, `${file}:params.daySeconds`) as number,
    expiryDays: unwrap(params.expiryDays, `${file}:params.expiryDays`) as number,
  });
}

/* ── ① 判一次（新材料 → 一次模型 → 严格解析 → 落链）────────────────────── */

/** `judgeContinuationSegment` 的入参（注意：**没有** peg／index／summary 字段）。 */
export interface ContinuationJudgeInput {
  readonly llm: Llm;
  readonly deadline: Timestamp;
  /** 新段原文（ref/at/说话人/text）。 */
  readonly segment: ContinuationSegment;
  /** 全链（本件只判 `open`；闭合／废弃的不再判）。 */
  readonly chains: readonly ExpectationChain[];
  /** 回块取原文用的原文库（段点 refs ＋ 本段 refs 都从这里取；缺的照实报「缺原文」）。 */
  readonly library: readonly ContinuationEntry[];
  /** 事件标签（只作索引，不当事实；可省）。 */
  readonly tags?: readonly ContinuationEventTag[];
  /** 提示词正文（可省 ⇒ 读 `prompts/expectation-continuation.v1.md`）。 */
  readonly promptBody?: string;
  readonly params: ChainParams;
}

/** 一次判定的读数（写进 readings.json 的那一格）。 */
export interface ContinuationRoundReading {
  readonly seg: string;
  readonly at: number;
  /** 参与判定的开链数（0 ⇒ 只看新事件）。 */
  readonly openChains: number;
  readonly continued: ContinuationApplyReading['continued'];
  readonly closed: readonly string[];
  readonly created: readonly string[];
  readonly skipped: readonly string[];
  readonly unchanged: readonly string[];
  readonly gaps: readonly string[];
  /** 材料里缺原文的（逐条照实报）。 */
  readonly missingRefs: readonly string[];
  /** 这次判定后整份链（可直接落盘）。 */
  readonly chains: readonly ExpectationChain[];
  /** 模型原文（证据在适配层，不在自述）。 */
  readonly raw: string;
  /** 严格解析后的判定（`null`＝这一段没有条目、没调模型）。 */
  readonly answer: ContinuationAnswer | null;
  /** 材料文本（模型看到的全部输入）。 */
  readonly material: string;
  /** 提示词正文的摘要（只留痕：字符数，不落整段提示词）。 */
  readonly promptChars: number;
  /** 这次调了几次模型（0／1；本件一批只调一次）。 */
  readonly llmCalls: number;
}

/**
 * **判一段**（§11.2 的完整一手）：
 * 材料（本段原文 ＋ 开链段点回原文 ＋ 事件标签）→ **一次**模型 → 严格解析 → 落链。
 *
 * - 只判 `open` 链（闭合是定论、废弃是整条作废）；
 * - 这一段没有条目 ⇒ 不调模型（没有可读的材料，`llmCalls:0`、`answer:null`）；
 * - 失败（模型／解析／证据对不上）一律抛：不吞、不降级成「什么也没判」。
 */
/** 材料里出现过的 ref（证据闸用）：从渲染出来的材料正文里抓 `raw#…`。 */
function materialRefsOf(material: unknown): readonly string[] {
  const text = typeof material === 'string' ? material : JSON.stringify(material ?? '');
  return [...text.matchAll(/raw#[^\s，、）()\[\]"']*/gu)].map((hit) => hit[0].trim());
}

export async function judgeContinuationSegment(input: ContinuationJudgeInput): Promise<ContinuationRoundReading> {
  const params = chainParamsOf(input.params);
  const segment = continuationSegmentOf(input.segment);
  if (!Array.isArray(input.chains)) fail(`chains 须为数组：${JSON.stringify(input.chains)}`);
  if (!Array.isArray(input.library)) fail(`library 须为数组：${JSON.stringify(input.library)}`);
  const library = input.library.map((entry) => continuationEntryOf(entry));
  const tags = continuationEventTagsOf(input.tags ?? []);
  const materials = openChainMaterialsOf({ chains: input.chains, library, params });
  const missingRefs: string[] = [];
  for (const material of materials) missingRefs.push(...material.missingRefs);
  const material = renderContinuationMaterialOf({ segment, chains: materials, tags });
  if (segment.entries.length === 0) {
    return Object.freeze({
      seg: segment.seg,
      at: segment.at,
      openChains: materials.length,
      continued: Object.freeze([]) as ContinuationApplyReading['continued'],
      closed: Object.freeze([] as string[]),
      created: Object.freeze([] as string[]),
      skipped: Object.freeze([] as string[]),
      unchanged: Object.freeze([] as string[]),
      gaps: Object.freeze([] as string[]),
      missingRefs: Object.freeze(missingRefs) as readonly string[],
      chains: Object.freeze(input.chains.map((chain) => chain)) as readonly ExpectationChain[],
      raw: '',
      answer: null,
      material,
      promptChars: 0,
      llmCalls: 0,
    });
  }
  const promptBody = input.promptBody ?? loadContinuationPromptBody();
  const prompt = renderContinuationPromptOf({ promptBody, material });
  /* 〔2026-12-09〕带原因重问（≤3 次）：拒了就把「哪条不合法／ref 不在材料里」带回给她，只改那一条。 */
  const asked = await askContinuationOf({
    llm: input.llm,
    system: prompt.system,
    messages: prompt.messages as readonly LlmMessage[],
    deadline: input.deadline,
    allowedRefs: materialRefsOf(material),
  });
  if (asked.answer === null) throw new Error(`期待续判没拿到可用答案：${asked.error ?? '未知原因'}`);
  const raw = asked.raw;
  const answer = asked.answer;
  const applied = applyContinuationAnswerOf({ answer, chains: input.chains, segment, library, params });
  return Object.freeze({
    seg: segment.seg,
    at: segment.at,
    openChains: materials.length,
    continued: applied.continued,
    closed: applied.closed,
    created: applied.created,
    skipped: applied.skipped,
    unchanged: applied.unchanged,
    gaps: Object.freeze([...applied.gaps, ...missingRefs]) as readonly string[],
    missingRefs: Object.freeze(missingRefs) as readonly string[],
    chains: applied.chains,
    raw,
    answer,
    material,
    promptChars: promptBody.length,
    llmCalls: asked.calls,
  });
}

/* ── ② 链文件 ＋ 读数文件（读写只经既有口）────────────────────────────── */

/** 读链文件（缺文件 ⇒ 空链；坏形状 ⇒ 抛）。与 `expectation-chain-wire.ts` 同一份实现。 */
export function readContinuationChains(params: ChainParams, file: string = CONTINUATION_CHAIN_STORE_FILE): ExpectationChainStore {
  return readExpectationChainStore(chainParamsOf(params), file);
}

/** 写链文件（原子写；逐条校验后再落）。 */
export function writeContinuationChains(
  file: string,
  chains: readonly ExpectationChain[],
  at: number,
  params: ChainParams,
): ExpectationChainStore {
  const shaped = chainParamsOf(params);
  if (!Array.isArray(chains)) fail(`chains 须为数组：${JSON.stringify(chains)}`);
  return writeExpectationChainStore(file, Object.freeze({
    kind: EXPECTATION_CHAIN_KIND,
    version: EXPECTATION_CHAIN_VERSION,
    chains: Object.freeze([...chains]) as readonly ExpectationChain[],
  }), at, shaped);
}

/** 过期读数（落盘用）。 */
export interface ContinuationExpiryFileReading {
  readonly chains: readonly ExpectationChain[];
  readonly expired: readonly string[];
  readonly file: string;
  readonly written: boolean;
}

/**
 * **R8 过期（落盘）**：读链 → `expireContinuationChainsOf(now)` → 有废弃才写盘。
 * 没有废弃 ⇒ 一个字节都不写（`written:false`）。
 */
export function expireContinuationChainsInFile(input: {
  readonly now: number;
  readonly params: ChainParams;
  readonly file?: string;
  readonly at?: number;
}): ContinuationExpiryFileReading {
  const params = chainParamsOf(input.params);
  if (!Number.isFinite(input.now)) fail(`now 须为有限数（epoch 秒）：${JSON.stringify(input.now)}`);
  const file = input.file ?? CONTINUATION_CHAIN_STORE_FILE;
  const store = readContinuationChains(params, file);
  const reading = expireContinuationChainsOf({ chains: store.chains, now: input.now, params });
  const written = reading.expired.length > 0;
  if (written) writeContinuationChains(file, reading.chains, input.at ?? input.now, params);
  return Object.freeze({
    chains: reading.chains,
    expired: reading.expired,
    file,
    written,
  });
}

/** 读数文件的落盘形状。 */
export interface ContinuationReadingsFile {
  readonly kind: typeof CONTINUATION_READINGS_KIND;
  readonly version: string;
  readonly readings: readonly ContinuationRoundReading[];
}

/**
 * **写读数**（原子写：先 `.tmp` 再 rename；临时名只用这批读数的 `at`，**不读系统钟**）：
 * 形状 `{kind, version, readings:[…]}`，每条是一次判定的读数（材料／判定／落链读数都在里面）。
 */
export function writeContinuationReadings(
  file: string,
  readings: readonly ContinuationRoundReading[],
): ContinuationReadingsFile {
  if (!Array.isArray(readings)) fail(`readings 须为数组：${JSON.stringify(readings)}`);
  const payload: ContinuationReadingsFile = Object.freeze({
    kind: CONTINUATION_READINGS_KIND,
    version: CONTINUATION_READINGS_VERSION,
    readings: Object.freeze([...readings]) as readonly ContinuationRoundReading[],
  });
  mkdirSync(dirname(file), { recursive: true });
  const stamp = readings.length === 0 ? 0 : readings[readings.length - 1].at;
  const tmp = join(dirname(file), `.readings-${String(stamp)}.tmp`);
  writeFileSync(tmp, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
  return payload;
}
