/**
 * adapters/expectation-chain-wire.ts —— 〔memory-v2 覆盖版·R6／R7／R8〕**期待链：段点判定的模型接管（组 prompt／解析／落盘）**
 *
 * ## 它是什么
 * `core/memory/expectation-chain.ts` 是纯函数（段点／闭合／过期／完整挂桩，零 I/O）；本件是它的 I/O 编排：
 * ```text
 * ① 读链文件 app/runtime/expectation-chains.json（坏形状抛，不清空不覆盖）
 * ② 组提示词：把这一段的行（带 ref／at／原文）交给**整理者**判「事件」段点（§4「整理者（模型）判」）
 * ③ 调一次模型（现有 `Llm` 端口；本件不自己拼 HTTP）
 * ④ 严格解析：{"points":[{"event","at?","refs":[]}],"closes":bool,"why"} —— 不合形状抛
 * ⑤ 段点 → withPointOf（同一主题串成链）；`closes:true` → closeChainOf（§3-R7）
 * ⑥ 落盘（原子写）；过期由 {@link expireChainsInStore} 按 R8 整条废弃
 * ```
 *
 * ## 纪律（逐条对应判据）
 * - **段点＝事件**（§1／§3-R6）：提示词只要「事件」，不要「承诺／时限／愿望」；
 * - **判的人记下来**（`judgedBy:'整理者'`）：模块判的还是代码落的，链上一眼可辨；
 * - **不静默失败**：模型／解析失败一律抛（本件不是后台轮，是一段整理的一部分；吞掉会让「段点为什么没落」无从查）；
 * - **不越界**：本件只读写链文件；「完整挂桩」交给 T2／T4 用 `fullPegRefsOf` 取，「信念请求条件」交给
 *   `beliefConditionsOf`（两处都不需要本件写索引）；
 * - **不读时钟**：`at`／`now` 一律由调用方给。
 *
 * ## 自检怎么跑（不真调模型）
 * `app/scripts/check-memory-belief-expectation.mjs` 注入桩 `Llm`（`complete()` 回一段固定 JSON），
 * 段点／闭合／串链／过期的判据全部离线可判。
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import {
  beliefConditionsOf,
  chainOfTopic,
  chainParamsOf,
  closeChainOf,
  emptyExpectationChainStore,
  expectationChainOf,
  expectationPointOf,
  expireChainsOf,
  fromExpectationChainDiskShape,
  fullPegRefsOf,
  settleChainOf,
  withPointOf,
  type BeliefConditionReading,
  type ChainParams,
  type ExpectationChain,
  type ExpectationChainStore,
  type ExpectationPoint,
} from '../core/memory/expectation-chain.js';
import type { Llm } from '../ports/llm.js';
import type { LlmMessage } from '../types/llm.js';
import type { Timestamp } from '../types/time.js';

/** 链文件落点（产品路径；自检／门禁可换路径，不碰真实运行态）。 */
export const EXPECTATION_CHAIN_STORE_FILE = 'app/runtime/expectation-chains.json';

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[expectation-chain-wire] ${message}`);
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

/** 读链文件（缺文件 ⇒ 空链表；坏形状 ⇒ 抛，不静默丢坏链）。 */
export function readExpectationChainStore(params: ChainParams, file: string = EXPECTATION_CHAIN_STORE_FILE): ExpectationChainStore {
  const raw = readJsonMaybe(file);
  if (raw === undefined) return emptyExpectationChainStore();
  return fromExpectationChainDiskShape(raw, params, file);
}

/** 写链文件（原子写：先写 `.tmp` 再 rename；临时名用注入的 `at`，不读系统钟）。 */
export function writeExpectationChainStore(file: string, store: ExpectationChainStore, at: number, params: ChainParams): ExpectationChainStore {
  if (!Number.isFinite(at)) fail(`写盘的 at 须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  const shaped = fromExpectationChainDiskShape(
    Object.freeze({ kind: store.kind, version: store.version, chains: store.chains }),
    params,
    file,
  );
  mkdirSync(dirname(file), { recursive: true });
  const tmp = join(dirname(file), `.expectation-chains-${String(at)}-${String(Math.trunc(Math.random() * 1e6))}.tmp`);
  writeFileSync(tmp, `${JSON.stringify(shaped, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
  return shaped;
}

/** 提示词里要判的那一行（整理者看到的材料：带 ref／at／原文）。 */
export interface SegmentLineFact {
  readonly ref: string;
  readonly at: number;
  readonly text: string;
}

/** 模型交出的一个段点（`at` 可省 ⇒ 落到本段时刻；`refs` 指这段里的行）。 */
export interface ParsedPoint {
  readonly event: string;
  readonly at: number | null;
  readonly entryRefs: readonly string[];
}

/** 模型交出的一次段点判定。 */
export interface ParsedPointAnswer {
  readonly points: readonly ParsedPoint[];
  /** 这一段之后这条链闭合了吗（§3-R7）。 */
  readonly closes: boolean;
  readonly why: string;
}

/**
 * **段点提示词**（§3-R6「整理者判『事件』」）：
 * 判的是**事件**，不是承诺／愿望／时限；同一主题串成链；有结论（兑现／落空／结束）就 `closes:true`。
 */
export function renderExpectationPointPromptOf(input: {
  readonly topic: string;
  readonly chain: ExpectationChain | null;
  readonly lines: readonly SegmentLineFact[];
  readonly at: number;
}): { readonly system: string; readonly messages: readonly LlmMessage[] } {
  if (typeof input.topic !== 'string' || input.topic.trim() === '') fail(`主题须为非空串：${JSON.stringify(input.topic)}`);
  if (!Array.isArray(input.lines)) fail(`lines 须为数组：${JSON.stringify(input.lines)}`);
  if (!Number.isFinite(input.at)) fail(`段点时刻须为有限数（epoch 秒）：${JSON.stringify(input.at)}`);
  const existing = input.chain === null
    ? '这条链还没有段点（这一段可能落下第一段）。'
    : `这条链已有 ${String(input.chain.points.length)} 段（状态：${input.chain.status}）：`
      + input.chain.points.map((point) => `${String(point.at)}｜${point.event}`).join('；');
  const lines = input.lines.map((line) => {
    if (typeof line.ref !== 'string' || line.ref.trim() === '') fail(`行缺 ref：${JSON.stringify(line)}`);
    if (!Number.isFinite(line.at)) fail(`行的 at 须为有限数：${JSON.stringify(line)}`);
    return `- [${line.ref}] at=${String(line.at)} ${line.text}`;
  });
  const system = [
    '你是心云记忆的「整理者」：从这一段对话里判出**期待段点**。',
    '段点＝**事件**（一件事发生了：他答应的事、一次见面、一个明确的决定、一件落定的事）。',
    '不要记承诺、愿望、时限本身；记「事件」。同一主题串成同一条链。',
    '只输出一个 JSON 对象，不要别的话：',
    '{"points":[{"event":"<一句人话，事件本体>","at":<epoch 秒，可省略=这一段>,"refs":["raw#…"]}],"closes":true|false,"why":"<一句话理由>"}',
    '这一段没有任何事件 ⇒ `{"points":[],"closes":false,"why":"…"}`（不硬凑段点）。',
    '`closes:true` 只在这件事**有结论**时给（兑现／落空／明确结束）。',
  ].join('\n');
  const user = [
    `主题：${input.topic.trim()}`,
    existing,
    '',
    `这一段的行（${String(lines.length)} 条）：`,
    ...lines,
    '',
    `这一段时刻：${String(input.at)}`,
  ].join('\n');
  return Object.freeze({
    system,
    messages: Object.freeze([Object.freeze({ role: 'user' as const, content: user })]) as readonly LlmMessage[],
  });
}

/**
 * **解析段点判定**（严格；不合形状 ⇒ 抛并点名，不猜）：
 * - `points` 必须是数组（可以是空数组：这一段没有事件）；
 * - 每条 `event` 非空；`at` 可省（可空），给了必须是有限数；`refs` 可省（缺省空数组），给了必须是字符串数组；
 * - `closes` 必须是布尔（缺 ⇒ 抛：闭合是定论，不许默认）；
 * - `why` 可省（缺 ⇒ 记「模型未给理由」，读数照实）。
 */
export function parseExpectationPointAnswerOf(raw: string): ParsedPointAnswer {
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
  const pointsRaw = parsed.points;
  if (!Array.isArray(pointsRaw)) fail(`模型回复缺 points 数组（这一段没有事件也要给空数组）：${JSON.stringify(parsed.points)}`);
  if (typeof parsed.closes !== 'boolean') fail(`模型回复的 closes 须为布尔（缺省不许当 false）：${JSON.stringify(parsed.closes)}`);
  const whyRaw = parsed.why;
  if (whyRaw !== undefined && typeof whyRaw !== 'string') fail(`模型回复的 why 须为字符串：${JSON.stringify(whyRaw)}`);
  const why = typeof whyRaw === 'string' && whyRaw.trim() !== '' ? whyRaw.trim() : '模型未给理由';
  const points: ParsedPoint[] = [];
  pointsRaw.forEach((point: unknown, position: number) => {
    if (!isRecord(point)) fail(`points[${String(position)}] 须为对象：${JSON.stringify(point)}`);
    if (typeof point.event !== 'string' || point.event.trim() === '') {
      fail(`points[${String(position)}].event 须为非空串（段点＝事件）：${JSON.stringify(point.event)}`);
    }
    const at = point.at === undefined || point.at === null
      ? null
      : (typeof point.at === 'number' && Number.isFinite(point.at)
        ? point.at
        : fail(`points[${String(position)}].at 须为有限数或省略：${JSON.stringify(point.at)}`));
    const refsRaw = point.refs;
    const refs: string[] = [];
    if (refsRaw !== undefined) {
      if (!Array.isArray(refsRaw)) fail(`points[${String(position)}].refs 须为数组：${JSON.stringify(refsRaw)}`);
      for (const ref of refsRaw) {
        if (typeof ref !== 'string' || ref.trim() === '') fail(`points[${String(position)}].refs 里有空串或非字符串：${JSON.stringify(refsRaw)}`);
        if (refs.includes(ref)) fail(`points[${String(position)}].refs 里同一 ref 出现两次：${JSON.stringify(ref)}`);
        refs.push(ref);
      }
    }
    points.push(Object.freeze({ event: point.event.trim(), at, entryRefs: Object.freeze(refs) as readonly string[] }));
  });
  return Object.freeze({
    points: Object.freeze(points) as readonly ParsedPoint[],
    closes: parsed.closes,
    why,
  });
}

/** 剥 ```json 围栏（只剥围栏；语义一个字不改）。 */
function stripFenceOf(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('```')) return trimmed;
  return trimmed.replace(/^```[a-zA-Z]*\s*/u, '').replace(/\s*```$/u, '');
}

/** `judgeExpectationPoints` 的读数（新链 ＋ 落了哪几段 ＋ 是否闭合 ＋ 模型原文）。 */
export interface PointJudgeReading {
  /** 新的链（`null`＝这一段判出 0 段点且未闭合：不建空链）。 */
  readonly chain: ExpectationChain | null;
  readonly points: readonly ExpectationPoint[];
  readonly closed: boolean;
  readonly raw: string;
  readonly why: string;
}

/** `judgeExpectationPoints` 的入参。 */
export interface PointJudgeInput {
  readonly llm: Llm;
  readonly deadline: Timestamp;
  /** 主题（同一主题串成同一条链）。 */
  readonly topic: string;
  /** 已有链（`null`＝这一段落第一条；没有段点就不建链）。 */
  readonly chain: ExpectationChain | null;
  /** 这一段的行（整理材料）。 */
  readonly lines: readonly SegmentLineFact[];
  /** 这一段时刻（模型没给 `at` 时用它，也是闭合时刻）。 */
  readonly at: number;
  readonly params: ChainParams;
}

/**
 * **判段点 → 接链 → （可选）闭合**（§3-R6／R7）：
 * - 模型判出 0 段 ⇒ 链原样（`points:[]`，不建空链）；
 * - 判出 n 段 ⇒ 逐段 `withPointOf`（同一主题接在已有链后）；
 * - `closes:true` ⇒ `closeChainOf`（闭合后：信念请求条件 ＋ 完整挂桩，由 core 交出去）。
 *
 * 失败（模型／解析／形状）一律抛：这是整理的一部分，吞掉会让「段点为什么没落」无从查。
 */
export async function judgeExpectationPoints(input: PointJudgeInput): Promise<PointJudgeReading> {
  const params = chainParamsOf(input.params);
  if (typeof input.topic !== 'string' || input.topic.trim() === '') fail(`主题须为非空串：${JSON.stringify(input.topic)}`);
  if (!Number.isFinite(input.at)) fail(`段点时刻须为有限数（epoch 秒）：${JSON.stringify(input.at)}`);
  const prompt = renderExpectationPointPromptOf({ topic: input.topic, chain: input.chain, lines: input.lines, at: input.at });
  const raw = await input.llm.complete({ system: prompt.system, messages: prompt.messages, deadline: input.deadline });
  const answer = parseExpectationPointAnswerOf(raw);
  if (input.chain !== null && input.chain.topic !== input.topic.trim()) {
    fail(`已有链的主题（${input.chain.topic}）与入参主题（${input.topic}）不是同一条链`);
  }
  let chain = input.chain;
  const added: ExpectationPoint[] = [];
  for (const parsed of answer.points) {
    const point = expectationPointOf({
      at: parsed.at === null ? input.at : parsed.at,
      event: parsed.event,
      judgedBy: '整理者',
      entryRefs: parsed.entryRefs,
    });
    chain = chain === null
      ? expectationChainOf({ topic: input.topic, points: Object.freeze([point]) as readonly ExpectationPoint[] }, params)
      : withPointOf(chain, point, params);
    added.push(point);
  }
  let closed = false;
  if (answer.closes) {
    if (chain === null) fail('模型判了闭合，但这一段一个段点都没有 ⇒ 没有链可闭合');
    chain = closeChainOf(chain, input.at, params);
    closed = true;
  }
  if (chain === null) {
    return Object.freeze({
      chain: null,
      points: Object.freeze([] as ExpectationPoint[]),
      closed: false,
      raw,
      why: answer.why,
    });
  }
  return Object.freeze({
    chain,
    points: Object.freeze(added) as readonly ExpectationPoint[],
    closed,
    raw,
    why: answer.why,
  });
}

/** 读数：过期这一拍废弃了哪几条链。 */
export interface ChainExpiryFileReading {
  readonly chains: readonly ExpectationChain[];
  readonly expired: readonly string[];
  readonly file: string;
  readonly written: boolean;
}

/**
 * **R8 过期（落盘）**：读链文件 → `expireChainsOf(now)` → 有废弃才写盘。
 * 没有废弃 ⇒ 一个字节都不写（`written:false`），读数里给 `expired:[]`。
 */
export function expireChainsInStore(input: {
  readonly now: number;
  readonly params: ChainParams;
  readonly file?: string;
  readonly at?: number;
}): ChainExpiryFileReading {
  const params = chainParamsOf(input.params);
  if (!Number.isFinite(input.now)) fail(`now 须为有限数（epoch 秒）：${JSON.stringify(input.now)}`);
  const file = input.file ?? EXPECTATION_CHAIN_STORE_FILE;
  const store = readExpectationChainStore(params, file);
  const reading = expireChainsOf(store.chains, input.now, params);
  const written = reading.expired.length > 0;
  if (written) {
    writeExpectationChainStore(file, Object.freeze({
      kind: store.kind,
      version: store.version,
      chains: reading.chains,
    }), input.at ?? input.now, params);
  }
  return Object.freeze({
    chains: reading.chains,
    expired: reading.expired,
    file,
    written,
  });
}

/**
 * **闭合后随信念产出一并结账**（§4；T5 拿 `belief-wire.ts:runBeliefRound` 读数的 `settleChainIds` 调本函数）：
 * 只结 `closed && settledAt === null` 的链；已结过的跳过（记账读数里如实给）。
 */
export function settleClosedChains(input: {
  readonly chainIds: readonly string[];
  readonly chains: readonly ExpectationChain[];
  readonly at: number;
  readonly params: ChainParams;
}): { readonly chains: readonly ExpectationChain[]; readonly settled: readonly string[]; readonly skipped: readonly string[] } {
  const params = chainParamsOf(input.params);
  if (!Array.isArray(input.chainIds)) fail(`chainIds 须为数组：${JSON.stringify(input.chainIds)}`);
  if (!Number.isFinite(input.at)) fail(`结账时刻须为有限数（epoch 秒）：${JSON.stringify(input.at)}`);
  const wanted = new Set(input.chainIds);
  const settled: string[] = [];
  const skipped: string[] = [];
  const chains = input.chains.map((chain) => {
    if (!wanted.has(chain.id)) return chain;
    if (chain.status !== 'closed' || chain.settledAt !== null) {
      skipped.push(chain.id);
      return chain;
    }
    settled.push(chain.id);
    return settleChainOf(chain, input.at, params);
  });
  return Object.freeze({
    chains: Object.freeze(chains) as readonly ExpectationChain[],
    settled: Object.freeze(settled) as readonly string[],
    skipped: Object.freeze(skipped) as readonly string[],
  });
}

/** 只读：交现在该请求信念的闭合链（§3-R7；与 `belief-wire.ts` 同一份 core 判据）。 */
export function beliefConditionsOfChains(chains: readonly ExpectationChain[]): BeliefConditionReading {
  return beliefConditionsOf(chains);
}

/** 只读：已闭合链涉及的条目 ref（「完整意义上按挂桩」；T2 遗忘档／T4 涌现用）。 */
export function fullPegRefsOfChains(chains: readonly ExpectationChain[]): readonly string[] {
  return fullPegRefsOf(chains);
}

/** 只读：按主题找链（`null`＝这个主题还没链）。 */
export function chainOfTopicOf(chains: readonly ExpectationChain[], topic: string): ExpectationChain | null {
  return chainOfTopic(chains, topic);
}
