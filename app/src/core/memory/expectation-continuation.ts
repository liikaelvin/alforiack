/**
 * core/memory/expectation-continuation.ts —— 〔memory-v2·B5a〕**期待独立链：原文阅读理解（纯函数，零 I/O）**
 *
 * ## 它是什么
 * `docs/plan-memory-v2-mainline.md` §十一（修订口径，**权威**）＋ `docs/memory-v2.md` §3-R6／R7／R8：
 * ```text
 * | 期待 | 块原文/记录（不读桩） | 事件段点、闭合状态 | expectation-chains | 时段打包完成，独立 |
 * 判据：是不是同一件事的后续发展；材料当客观事实；闭合＝原文里能体现「角色被满足」。
 * 输入＝新段原始条目（ref/at/说话人/text）＋每条开链的段点 refs（回块取原文）＋事件标签（只作索引，不当事实）
 * 输出＝每条开链续不续、闭合不闭合、新事件；段点带 entryRefs，闭合带原文证据 refs
 * ```
 *
 * ⇒ 本件做四件事，**都不碰桩、不碰索引、不碰摘要**：
 * 1. **材料**：新段原始条目 ＋ 每条开链的段点 refs **回块取原文**（`library`）＋ 事件标签（明写「只作索引」）；
 * 2. **提示词装配**：角色正文来自 `prompts/expectation-continuation.v1.md`（注入，本件不内联规则）；
 * 3. **严格解析**：`{chains:[{chainId, continues, closes, event?, refs, why}], newEvents:[…], why}`，
 *    不合形状 ⇒ 抛并点名（不猜、不兜底）；
 * 4. **落链**：续 ⇒ `withPointOf`；闭合 ⇒ `closeChainOf`；新事件 ⇒ `expectationChainOf`；
 *    过期 ⇒ `expireChainsOf`（**复用 `core/memory/expectation-chain.ts` 的链结构，不重写**）。
 *
 * ## 三条所有者判据在代码里的落点
 * - **「是不是同一件事的后续发展」** ⇒ `continues`（模型判；本件只校验证据 refs 真在材料里）；
 * - **「闭合＝原文里能体现角色被满足」** ⇒ `closes` 必须带 `refs`（原文证据 refs），否则解析抛；
 * - **「材料当客观事实、不补写不推测」** ⇒ 材料只由 `library` 的原文（`text`）拼出，代码不生成任何描述；
 *   模型给出的 refs 必须落在「本段条目 ∪ 该链已有段点的条目」里，落到别处 ⇒ 抛（证据必须可回源）。
 *
 * ## 与「旧期待路」的关系
 * - `core/memory/expectation-window.ts`：承诺→兑现→渴望那本账（**另一件事**，互不改写）；
 * - `core/memory/expectation-chain.ts`：链结构／段点／闭合／过期（**本件复用，不复制**）；
 * - `adapters/expectation-chain-wire.ts`：按**桩主题**逐条判段点的旧编排（B2 五步串行的一步）。
 *   本件是**独立链**：只按「开着的链」判，一次判一批，**不读 peg／不读摘要**（§11.3）。
 *
 * ## 幂等（§11.2 最后一条；〔B5e·RED-3〕只用「本段」判据）
 * 同一段只判一次：段点时刻只认「本段证据的最晚 at」（本段无证据 ⇒ 本段 `segment.at`），幂等键只查
 * 「本段 refs 是否已出现在某段点」或「该段 `segment.at` 是否已有段点」——**不拿链上旧证据的 at 当幂等键**。
 * 记进 `skipped`、**不再接段点**（断电重跑不会重复加段）。新建链同 id 且同段已落 ⇒ 同样跳过。
 *
 * ## 纪律
 * - **纯函数**：不读文件／环境／时钟／随机；`at`／`now`／`ChainParams` 一律由调用方给；
 * - **不兜底**：不合形状／引用不存在的链／证据 refs 不在原文里 ⇒ 抛并点名（`[memory-expectation-continuation]` 前缀）；
 * - **不写别的件**：本件不改块、不改索引、不写摘要；链的落盘在 `adapters/expectation-continuation-wire.ts`。
 */

import {
  chainIdOfTopic,
  chainIdOfTopicAt,
  chainParamsOf,
  closeChainOf,
  expectationChainOf,
  expectationPointOf,
  expireChainsOf,
  withPointOf,
  type ChainParams,
  type ExpectationChain,
  type ExpectationPoint,
} from './expectation-chain.js';

/** 统一抛法（同仓风格：前缀标模块；本件只在不合形状时抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[memory-expectation-continuation] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 非空串（trim 后）；不合 ⇒ 抛并点名。 */
function requireTextOf(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim() === '') fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value.trim();
}

/** 有限数（epoch 秒）；不合 ⇒ 抛并点名。 */
function requireAtOf(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where} 须为有限数（epoch 秒）：${JSON.stringify(value)}`);
  return value;
}

/** 字符串数组（逐条非空、同值不重复）；不合 ⇒ 抛并点名。 */
function requireRefsOf(value: unknown, where: string): readonly string[] {
  if (!Array.isArray(value)) fail(`${where} 须为数组：${JSON.stringify(value)}`);
  const refs: string[] = [];
  for (const ref of value) {
    if (typeof ref !== 'string' || ref.trim() === '') fail(`${where} 里有空串或非字符串：${JSON.stringify(value)}`);
    if (refs.includes(ref)) fail(`${where} 里同一 ref 出现两次：${JSON.stringify(ref)}`);
    refs.push(ref);
  }
  return Object.freeze(refs) as readonly string[];
}

/* ── ① 原文条目（材料的最小单位；ref 指向块条目）────────────────────────── */

/**
 * 一条原文（块条目 / 记录行的只读投影）：
 * `ref`＝块条目 ref（`raw#<seg>#<n>`）、`at`＝该行时刻、`speaker`＝行首的「谁」（`用户`／`角色`…）、
 * `text`＝**原文**（本件不改写、不概括）。
 */
export interface ContinuationEntry {
  readonly ref: string;
  readonly at: number;
  readonly speaker: string;
  readonly text: string;
}

/** 一条原文的形状校验（返回冻结副本）。 */
export function continuationEntryOf(raw: ContinuationEntry): ContinuationEntry {
  if (!isRecord(raw)) fail(`原文条目须为对象：${JSON.stringify(raw)}`);
  return Object.freeze({
    ref: requireTextOf(raw.ref, '原文条目.ref'),
    at: requireAtOf(raw.at, '原文条目.at'),
    speaker: requireTextOf(raw.speaker, '原文条目.speaker（谁说的）'),
    text: requireTextOf(raw.text, '原文条目.text'),
  });
}

/** 一批原文：逐条校验、按 `at` 升序（同刻保持原序），ref 不许重复（一条原文只有一个 ref）。 */
export function continuationEntriesOf(raw: readonly ContinuationEntry[]): readonly ContinuationEntry[] {
  if (!Array.isArray(raw)) fail(`原文条目列表须为数组：${JSON.stringify(raw)}`);
  const shaped = raw.map((entry) => continuationEntryOf(entry));
  const seen = new Set<string>();
  for (const entry of shaped) {
    if (seen.has(entry.ref)) fail(`原文条目列表里同一 ref 出现两次：${JSON.stringify(entry.ref)}`);
    seen.add(entry.ref);
  }
  return Object.freeze(shaped
    .map((entry, position) => ({ entry, position }))
    .sort((left, right) => (left.entry.at - right.entry.at) || (left.position - right.position))
    .map((row) => row.entry)) as readonly ContinuationEntry[];
}

/** 新段（待判的这一段）：`seg`＝段键，`at`＝段时刻（闭合时刻／缺省段点时刻），`entries`＝这一段原文。 */
export interface ContinuationSegment {
  readonly seg: string;
  readonly at: number;
  readonly entries: readonly ContinuationEntry[];
}

/** 新段的形状校验（返回冻结副本；`entries` 可空＝这一段没有可读材料）。 */
export function continuationSegmentOf(raw: ContinuationSegment): ContinuationSegment {
  if (!isRecord(raw)) fail(`新段须为对象：${JSON.stringify(raw)}`);
  return Object.freeze({
    seg: requireTextOf(raw.seg, '新段.seg'),
    at: requireAtOf(raw.at, '新段.at'),
    entries: continuationEntriesOf((raw.entries ?? []) as readonly ContinuationEntry[]),
  });
}

/** 事件标签：`ref` → 标签词（**只作索引，不当事实**：§11.2 输入口径）。 */
export interface ContinuationEventTag {
  readonly ref: string;
  readonly tags: readonly string[];
}

/** 事件标签的形状校验（返回冻结副本；标签逐条非空）。 */
export function continuationEventTagsOf(raw: readonly ContinuationEventTag[]): readonly ContinuationEventTag[] {
  if (!Array.isArray(raw)) fail(`事件标签须为数组：${JSON.stringify(raw)}`);
  const shaped = raw.map((tag) => {
    if (!isRecord(tag)) fail(`事件标签须为对象：${JSON.stringify(tag)}`);
    const tags = requireRefsOf(tag.tags ?? [], `事件标签[${String(tag.ref)}].tags`);
    return Object.freeze({ ref: requireTextOf(tag.ref, '事件标签.ref'), tags });
  });
  return Object.freeze(shaped) as readonly ContinuationEventTag[];
}

/* ── ② 开链材料（段点 refs 回块取原文）─────────────────────────────────── */

/** 段点引到的一条原文（回块取到的**原文**，不是摘要、不是索引读数）。 */
export interface ContinuationCitedEntry {
  readonly ref: string;
  readonly at: number;
  readonly speaker: string;
  readonly text: string;
}

/** 一个段点 ＋ 它引到的原文（缺的照实报在 `missingRefs`，不补写）。 */
export interface ContinuationCitedPoint {
  readonly at: number;
  readonly event: string;
  readonly cites: readonly ContinuationCitedEntry[];
}

/** 一条开链的材料：主题 ＋ 已有段点逐条回原文。 */
export interface ContinuationChainMaterial {
  readonly chainId: string;
  readonly topic: string;
  readonly status: string;
  readonly lastAt: number;
  readonly points: readonly ContinuationCitedPoint[];
  /** 段点 refs 在 `library` 里找不到的（逐条点名；不静默丢、不编原文）。 */
  readonly missingRefs: readonly string[];
}

/**
 * **一条链的材料**：段点的 `entryRefs` 逐条回 `library` 取原文（§11.2「回块取原文」）。
 * 找不到的 ref 进 `missingRefs`（本件不编原文）；链形状先过 `expectation-chain.ts` 的校验（复用，不重写）。
 */
export function continuationChainMaterialOf(input: {
  readonly chain: ExpectationChain;
  readonly library: readonly ContinuationEntry[];
  readonly params: ChainParams;
}): ContinuationChainMaterial {
  const params = chainParamsOf(input.params);
  const chain = expectationChainOf(input.chain, params);
  if (!Array.isArray(input.library)) fail(`library 须为数组：${JSON.stringify(input.library)}`);
  const byRef = new Map<string, ContinuationEntry>();
  for (const entry of continuationEntriesOf(input.library)) byRef.set(entry.ref, entry);
  const missingRefs: string[] = [];
  const points = chain.points.map((point) => {
    const cites: ContinuationCitedEntry[] = [];
    for (const ref of point.entryRefs) {
      const entry = byRef.get(ref);
      if (entry === undefined) {
        missingRefs.push(`链 ${chain.id} 的段点（at=${String(point.at)}）引的 ${ref} 在原文里找不到`);
        continue;
      }
      cites.push(Object.freeze({ ref: entry.ref, at: entry.at, speaker: entry.speaker, text: entry.text }));
    }
    return Object.freeze({ at: point.at, event: point.event, cites: Object.freeze(cites) as readonly ContinuationCitedEntry[] });
  });
  return Object.freeze({
    chainId: chain.id,
    topic: chain.topic,
    status: chain.status,
    lastAt: chain.lastAt,
    points: Object.freeze(points) as readonly ContinuationCitedPoint[],
    missingRefs: Object.freeze(missingRefs) as readonly string[],
  });
}

/**
 * **所有开着的链的材料**（只判 `open`：闭合是定论、废弃是整条作废 ⇒ 都不再判）。
 * 顺序＝`lastAt` 升序、同刻按链 id（确定性，便于重跑逐字相同）。
 */
export function openChainMaterialsOf(input: {
  readonly chains: readonly ExpectationChain[];
  readonly library: readonly ContinuationEntry[];
  readonly params: ChainParams;
}): readonly ContinuationChainMaterial[] {
  if (!Array.isArray(input.chains)) fail(`chains 须为数组：${JSON.stringify(input.chains)}`);
  const params = chainParamsOf(input.params);
  const open = input.chains
    .map((chain) => expectationChainOf(chain, params))
    .filter((chain) => chain.status === 'open');
  return Object.freeze(open
    .map((chain) => continuationChainMaterialOf({ chain, library: input.library, params }))
    .sort((left, right) => (left.lastAt - right.lastAt) || left.chainId.localeCompare(right.chainId))) as readonly ContinuationChainMaterial[];
}

/* ── ③ 材料文本 ＋ 提示词装配 ───────────────────────────────────────────── */

/** 材料文本的入参（材料只由原文拼出：代码不生成任何描述）。 */
export interface ContinuationMaterialInput {
  readonly segment: ContinuationSegment;
  readonly chains: readonly ContinuationChainMaterial[];
  readonly tags?: readonly ContinuationEventTag[];
}

/**
 * **材料文本**（模型看到的全部输入）：
 * 1. 本段原文（逐条 `[ref] at=… 谁：原文`）；
 * 2. 每条开着的链：主题 ＋ 已有段点（事件 ＋ 它引到的原文，缺原文照实写「缺原文」）；
 * 3. 事件标签（**明写只作索引、不当事实**）。
 *
 * 不写桩名、不写索引读数、不写摘要（§11.3「期待：无（连 peg 都不读）」）。
 */
export function renderContinuationMaterialOf(input: ContinuationMaterialInput): string {
  const segment = continuationSegmentOf(input.segment);
  if (!Array.isArray(input.chains)) fail(`chains 须为数组：${JSON.stringify(input.chains)}`);
  const tags = continuationEventTagsOf(input.tags ?? []);
  const lines: string[] = [];
  lines.push(`本段（${segment.seg}）原文：`);
  if (segment.entries.length === 0) {
    lines.push('（这一段没有条目）');
  } else {
    for (const entry of segment.entries) {
      lines.push(`- [${entry.ref}] at=${String(entry.at)} ${entry.speaker}：${entry.text}`);
    }
  }
  lines.push('');
  lines.push(`开着的期待链（${String(input.chains.length)} 条；每条段点下面附的是回块取到的原文）：`);
  if (input.chains.length === 0) lines.push('（当前没有开着的链）');
  for (const chain of input.chains) {
    lines.push(`### 链 ${chain.chainId}｜主题：${chain.topic}｜最近活动 at=${String(chain.lastAt)}`);
    for (const point of chain.points) {
      lines.push(`- 段点 at=${String(point.at)}：${point.event}`);
      if (point.cites.length === 0) lines.push('  - （这个段点没有引用原文）');
      for (const cite of point.cites) {
        lines.push(`  - [${cite.ref}] at=${String(cite.at)} ${cite.speaker}：${cite.text}`);
      }
    }
    for (const missing of chain.missingRefs) lines.push(`- 缺原文：${missing}`);
  }
  lines.push('');
  lines.push('事件标签（只是索引，不是事实；不要拿它当材料，也不要用它推断发生了什么）：');
  if (tags.length === 0) {
    lines.push('（这一段没有事件标签）');
  } else {
    for (const tag of tags) lines.push(`- [${tag.ref}] ${tag.tags.join('／')}`);
  }
  return lines.join('\n');
}

/**
 * **提示词装配**：`system`＝`prompts/expectation-continuation.v1.md` 正文（逐字，本件不内联规则）；
 * `user`＝材料文本。角色固定是「阅读理解者」（正文里写死，本件不改写）。
 */
export function renderContinuationPromptOf(input: {
  readonly promptBody: string;
  readonly material: string;
}): { readonly system: string; readonly messages: readonly { readonly role: 'user'; readonly content: string }[] } {
  const body = requireTextOf(input.promptBody, '提示词正文（prompts/expectation-continuation.v1.md）');
  const material = requireTextOf(input.material, '材料文本');
  return Object.freeze({
    system: body,
    messages: Object.freeze([Object.freeze({ role: 'user' as const, content: material })]) as readonly { readonly role: 'user'; readonly content: string }[],
  });
}

/* ── ④ 模型回答的严格解析 ──────────────────────────────────────────────── */

/** 模型对**一条开链**的判定。 */
export interface ContinuationVerdict {
  readonly chainId: string;
  /** 这一段是不是这条链（同一件事）的后续发展。 */
  readonly continues: boolean;
  /** 闭合不闭合（只在原文里能体现「角色被满足」时才 true）。 */
  readonly closes: boolean;
  /** 续上来的那个事件（`continues:true` 必填；否则可省）。 */
  readonly event: string | null;
  /** 原文证据 refs（`continues:true`／`closes:true` 都必须有）。 */
  readonly refs: readonly string[];
  readonly why: string;
}

/** 模型判出的一个新事件（＝新链）。 */
export interface ContinuationNewEvent {
  readonly event: string;
  /** `null` ＝ 没给（落盘时取原文证据的最晚时刻）。 */
  readonly at: number | null;
  readonly refs: readonly string[];
  /** `null` ＝ 没给主题（落盘时用事件本身当主题：一新事件一条链）。 */
  readonly topic: string | null;
}

/** 模型的一次判定（一批开链 ＋ 若干新事件）。 */
export interface ContinuationAnswer {
  readonly chains: readonly ContinuationVerdict[];
  readonly newEvents: readonly ContinuationNewEvent[];
  readonly why: string;
}

/** 剥 ```json 围栏（只剥围栏；语义一个字不改）。 */
function stripFenceOf(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('```')) return trimmed;
  return trimmed.replace(/^```[a-zA-Z]*\s*/u, '').replace(/\s*```$/u, '');
}

/**
 * **解析模型回答**（严格；不合形状 ⇒ 抛并点名，不猜）：
 * ```json
 * {"chains":[{"chainId":"exp:…","continues":true,"closes":false,"event":"…","refs":["raw#…"],"why":"…"}],
 *  "newEvents":[{"event":"…","refs":["raw#…"],"topic":"…","at":123}],"why":"…"}
 * ```
 * - `continues`／`closes` 必须是布尔（缺 ⇒ 抛：判据是定论，不许默认）；
 * - `continues:true` ⇒ `event` 非空、`refs` 非空（续接必须指得出原文）；
 * - `closes:true` ⇒ `refs` 非空（闭合必须带原文证据；「只是暗示／推测」没有证据就写不出来）；
 * - `chains`／`newEvents` 必须是数组（可以是空的：这一段什么都没发生）。
 */
export function parseContinuationAnswerOf(raw: string): ContinuationAnswer {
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
  const chainsRaw = parsed.chains;
  const newRaw = parsed.newEvents;
  if (!Array.isArray(chainsRaw)) fail(`模型回复缺 chains 数组（没有可判的链也要给空数组）：${JSON.stringify(chainsRaw)}`);
  if (!Array.isArray(newRaw)) fail(`模型回复缺 newEvents 数组（没有新事件也要给空数组）：${JSON.stringify(newRaw)}`);
  const whyRaw = parsed.why;
  if (whyRaw !== undefined && typeof whyRaw !== 'string') fail(`模型回复的 why 须为字符串：${JSON.stringify(whyRaw)}`);
  const why = typeof whyRaw === 'string' && whyRaw.trim() !== '' ? whyRaw.trim() : '模型未给理由';
  const chains: ContinuationVerdict[] = [];
  chainsRaw.forEach((verdict: unknown, position: number) => {
    const where = `chains[${String(position)}]`;
    if (!isRecord(verdict)) fail(`${where} 须为对象：${JSON.stringify(verdict)}`);
    if (typeof verdict.continues !== 'boolean') fail(`${where}.continues 须为布尔（缺省不许当 false）：${JSON.stringify(verdict.continues)}`);
    if (typeof verdict.closes !== 'boolean') fail(`${where}.closes 须为布尔（缺省不许当 false）：${JSON.stringify(verdict.closes)}`);
    const refs = requireRefsOf(verdict.refs ?? [], `${where}.refs`);
    const eventRaw = verdict.event;
    let event: string | null = null;
    if (eventRaw !== undefined && eventRaw !== null) {
      if (typeof eventRaw !== 'string' || eventRaw.trim() === '') fail(`${where}.event 须为非空串或省略：${JSON.stringify(eventRaw)}`);
      event = eventRaw.trim();
    }
    if (verdict.continues && event === null) fail(`${where} 判了「续上」，但没给 event（续接要写清这一段是那件事的哪一步）`);
    if ((verdict.continues || verdict.closes) && refs.length === 0) {
      fail(`${where} 判了「${verdict.continues ? '续上' : ''}${verdict.closes ? '闭合' : ''}」，但没给原文证据 refs（判据必须能回源）`);
    }
    const verdictWhy = verdict.why;
    if (verdictWhy !== undefined && typeof verdictWhy !== 'string') fail(`${where}.why 须为字符串：${JSON.stringify(verdictWhy)}`);
    chains.push(Object.freeze({
      chainId: requireTextOf(verdict.chainId, `${where}.chainId`),
      continues: verdict.continues,
      closes: verdict.closes,
      event,
      refs,
      why: typeof verdictWhy === 'string' && verdictWhy.trim() !== '' ? verdictWhy.trim() : '模型未给理由',
    }));
  });
  const newEvents: ContinuationNewEvent[] = [];
  newRaw.forEach((item: unknown, position: number) => {
    const where = `newEvents[${String(position)}]`;
    if (!isRecord(item)) fail(`${where} 须为对象：${JSON.stringify(item)}`);
    const refs = requireRefsOf(item.refs ?? [], `${where}.refs`);
    if (refs.length === 0) fail(`${where} 没给原文证据 refs（段点必须能回源）`);
    const at = item.at === undefined || item.at === null
      ? null
      : (typeof item.at === 'number' && Number.isFinite(item.at) ? item.at : fail(`${where}.at 须为有限数或省略：${JSON.stringify(item.at)}`));
    const topic = item.topic === undefined || item.topic === null
      ? null
      : requireTextOf(item.topic, `${where}.topic`);
    newEvents.push(Object.freeze({
      event: requireTextOf(item.event, `${where}.event`),
      at,
      refs,
      topic,
    }));
  });
  const seen = new Set<string>();
  for (const verdict of chains) {
    if (seen.has(verdict.chainId)) fail(`同一条链给了两条判定：${JSON.stringify(verdict.chainId)}（一条链一次只判一条）`);
    seen.add(verdict.chainId);
  }
  return Object.freeze({
    chains: Object.freeze(chains) as readonly ContinuationVerdict[],
    newEvents: Object.freeze(newEvents) as readonly ContinuationNewEvent[],
    why,
  });
}

/* ── ⑤ 落链（复用 expectation-chain 的 withPointOf／closeChainOf）──────── */

/** 接上去的一个段点（读数用）。 */
export interface ContinuationAddedPoint {
  readonly chainId: string;
  readonly at: number;
  readonly event: string;
  readonly entryRefs: readonly string[];
}

/** 一次判定的落链读数。 */
export interface ContinuationApplyReading {
  /** 判定后的全部链（顺序＝入参顺序，新建链追加在后）。 */
  readonly chains: readonly ExpectationChain[];
  /** 续上的段点（逐条）。 */
  readonly continued: readonly ContinuationAddedPoint[];
  /** 闭合的链 id。 */
  readonly closed: readonly string[];
  /** 新建的链 id（新事件）。 */
  readonly created: readonly string[];
  /** 幂等跳过的（这一段已经判过：不重复接段点）。 */
  readonly skipped: readonly string[];
  /** 判为「不续不闭合」的链 id（照实记，不改链）。 */
  readonly unchanged: readonly string[];
  /** 照实报的问题（缺原文等；不影响已落的段点）。 */
  readonly gaps: readonly string[];
}

/** refs → 原文里的最晚时刻（证据必须逐条能找到；找不到 ⇒ 抛，不猜）。 */
function pointAtOfRefs(refs: readonly string[], library: readonly ContinuationEntry[], where: string): number {
  const byRef = new Map<string, ContinuationEntry>();
  for (const entry of library) byRef.set(entry.ref, entry);
  let latest: number | null = null;
  for (const ref of refs) {
    const entry = byRef.get(ref);
    if (entry === undefined) fail(`${where} 的证据 ref 在原文里找不到：${JSON.stringify(ref)}（证据必须能回源）`);
    latest = latest === null ? entry.at : Math.max(latest, entry.at);
  }
  if (latest === null) fail(`${where} 没给证据 refs（判据必须能回源）`);
  return latest;
}

/**
 * 〔RED-3〕段点时刻：只认「本段证据」——refs 里落在本段原文里的那些条的最晚 `at`；
 * 一条都没有（模型只引了链上旧证据）⇒ 用本段 `segment.at`（事件发生在本段，不是旧证据的时刻）。
 * 这样「证据最晚时刻」再也不会退到旧证据上，幂等键也就不再被旧证据的时刻带偏。
 */
function pointAtOfVerdict(
  refs: readonly string[],
  segment: ContinuationSegment,
  library: readonly ContinuationEntry[],
  where: string,
): number {
  const segmentRefs = new Set(segment.entries.map((entry) => entry.ref));
  const inSegment = refs.filter((ref) => segmentRefs.has(ref));
  if (inSegment.length === 0) return segment.at;
  return pointAtOfRefs(inSegment, library, where);
}

/**
 * **落链**（§11.2 输出口径）：每条开链续不续（`withPointOf`）、闭合不闭合（`closeChainOf`）、
 * 新事件（`expectationChainOf` 新建链）。段点带 `entryRefs`，闭合带原文证据 refs（都在判定里）。
 *
 * 三条硬规矩（都抛，不静默）：
 * 1. 判定里的 `chainId` 必须是入参里的**开链**（给不存在的链／已闭合的链 ⇒ 抛）；
 * 2. 证据 refs 必须落在「本段原文 ∪ 该链已有段点的原文」里（`library` 里能找到，且不越出这两处）；
 * 3. 同一条链在一个回答里只能判一次（解析时已查，这里再查一次链状态）。
 *
 * 幂等（续接，见 {@link segmentAlreadyJudgedOf}）：只用「本段」判据，不拿旧证据的 at 当幂等键。
 * 新事件撞已存在链（〔B5e·RED-2〕）：同主题开链 ⇒ `withPointOf` 接上；闭合/废弃 ⇒ 时间盐新开链（`chainIdOfTopicAt`）。
 */
export function applyContinuationAnswerOf(input: {
  readonly answer: ContinuationAnswer;
  readonly chains: readonly ExpectationChain[];
  readonly segment: ContinuationSegment;
  readonly library: readonly ContinuationEntry[];
  readonly params: ChainParams;
}): ContinuationApplyReading {
  const params = chainParamsOf(input.params);
  const segment = continuationSegmentOf(input.segment);
  if (!Array.isArray(input.chains)) fail(`chains 须为数组：${JSON.stringify(input.chains)}`);
  if (!Array.isArray(input.library)) fail(`library 须为数组：${JSON.stringify(input.library)}`);
  const library = continuationEntriesOf(input.library);
  const chains = input.chains.map((chain) => expectationChainOf(chain, params));
  const answer = input.answer;
  if (!isRecord(answer)) fail(`判定须为对象：${JSON.stringify(answer)}`);

  const continued: ContinuationAddedPoint[] = [];
  const closed: string[] = [];
  const created: string[] = [];
  const skipped: string[] = [];
  const unchanged: string[] = [];
  /**
   * 〔B6·YEL-5〕**照实报的问题**（不是恒空读数）：幂等跳过、证据缺原文、id 撞链后盐开／接续都写原因。
   * 「缺原文」分两路：链上段点引的 ref 找不到由材料层报（`missingRefs`，wire 会并进封套 gaps）；
   * 这里补的是**这次判定自己引到的** ref 找不到原文（模型给了 at ⇒ 不经过时刻推算，照样点出来）。
   */
  const gaps: string[] = [];
  const libraryRefs = new Set<string>(library.map((entry) => entry.ref));
  let next: ExpectationChain[] = [...chains];

  /** 本段 ＋ 该链已有段点能引到的全部 ref（证据不许越出材料）。 */
  const allowedRefsOf = (chain: ExpectationChain | null): Set<string> => {
    const allowed = new Set<string>(segment.entries.map((entry) => entry.ref));
    if (chain !== null) for (const point of chain.points) for (const ref of point.entryRefs) allowed.add(ref);
    return allowed;
  };

  /** 幂等（新事件建链用）：同一事件（时刻相同 或 证据 refs 有交集）已落在链上 ⇒ 跳过。 */
  const alreadyJudgedOf = (chain: ExpectationChain, at: number, refs: readonly string[]): boolean =>
    chain.points.some((point) => point.at === at || point.entryRefs.some((ref) => refs.includes(ref)));

  /**
   * 幂等（链续接用；〔RED-3〕）：只用「本段」判据——本段 refs 是否已出现在某段点，
   * 或该段 `segment.at` 是否已有段点。**不**拿「链上旧证据的 at」当幂等键：模型按提示词只引旧证据时，
   * 那是合法续接，不是「这一段已经判过」。
   */
  const segmentAlreadyJudgedOf = (chain: ExpectationChain, segment: ContinuationSegment, refs: readonly string[]): boolean => {
    const segmentRefs = new Set(segment.entries.map((entry) => entry.ref));
    const inSegment = refs.filter((ref) => segmentRefs.has(ref));
    return chain.points.some((point) =>
      point.at === segment.at
      || (inSegment.length > 0 && point.entryRefs.some((ref) => inSegment.includes(ref))));
  };

  for (const verdict of answer.chains) {
    const position = next.findIndex((chain) => chain.id === verdict.chainId);
    if (position < 0) fail(`判定里的链 ${JSON.stringify(verdict.chainId)} 不在入参的链里（模型凭空给了一条链）`);
    const chain = next[position];
    if (chain.status !== 'open') fail(`判定里的链 ${JSON.stringify(verdict.chainId)} 现在不是 open（${chain.status}）⇒ 不再判`);
    const allowed = allowedRefsOf(chain);
    for (const ref of verdict.refs) {
      if (!allowed.has(ref)) fail(`判定里的证据 ref ${JSON.stringify(ref)} 不在材料里（本段原文或该链已有段点）⇒ 拒收`);
    }
    for (const ref of verdict.refs) {
      if (!libraryRefs.has(ref)) {
        gaps.push(`缺原文：链 ${chain.id} 的判定引的证据 ${ref} 在回源原文里找不到（不编原文）`);
      }
    }
    if (!verdict.continues && !verdict.closes) {
      unchanged.push(chain.id);
      continue;
    }
    const at = pointAtOfVerdict(verdict.refs, segment, library, `链 ${chain.id}`);
    if (segmentAlreadyJudgedOf(chain, segment, verdict.refs)) {
      const reason = `${chain.id}：这一段已经判过（at=${String(at)}），不重复接段点`;
      skipped.push(reason);
      gaps.push(`幂等跳过：${reason}`);
      continue;
    }
    let updated = chain;
    if (verdict.continues) {
      if (verdict.event === null) fail(`链 ${chain.id} 判了续上但没给 event（解析应已拦住）`);
      const point: ExpectationPoint = expectationPointOf({
        at,
        event: verdict.event,
        judgedBy: '整理者',
        entryRefs: verdict.refs,
      });
      updated = withPointOf(updated, point, params);
      continued.push(Object.freeze({
        chainId: updated.id,
        at: point.at,
        event: point.event,
        entryRefs: point.entryRefs,
      }));
    }
    if (verdict.closes) {
      updated = closeChainOf(updated, segment.at, params);
      closed.push(updated.id);
    }
    next[position] = updated;
  }

  for (const item of answer.newEvents) {
    const topic = item.topic ?? item.event;
    const at = item.at === null ? pointAtOfRefs(item.refs, library, `新事件 ${JSON.stringify(item.event)}`) : item.at;
    const point = expectationPointOf({
      at,
      event: item.event,
      judgedBy: '整理者',
      entryRefs: item.refs,
    });
    const baseId = chainIdOfTopic(topic);
    const base = next.find((chain) => chain.id === baseId);
    for (const ref of item.refs) {
      if (!libraryRefs.has(ref)) {
        gaps.push(`缺原文：新事件 ${JSON.stringify(item.event)} 引的证据 ${ref} 在回源原文里找不到（不编原文）`);
      }
    }

    // 〔RED-2〕同主题的开链存在（模型看得见却报成新事件）⇒ 当「同主题的后续」接上去，不新建链、不抛。
    if (base !== undefined && base.status === 'open') {
      if (alreadyJudgedOf(base, at, item.refs)) {
        const reason = `${base.id}：这一段的这个新事件已经落过（at=${String(at)}），不重复建链`;
        skipped.push(reason);
        gaps.push(`幂等跳过：${reason}`);
        continue;
      }
      const updated = withPointOf(base, point, params);
      const position = next.indexOf(base);
      next = [...next.slice(0, position), updated, ...next.slice(position + 1)];
      continued.push(Object.freeze({
        chainId: updated.id,
        at: point.at,
        event: point.event,
        entryRefs: point.entryRefs,
      }));
      gaps.push(`新事件 ${JSON.stringify(item.event)}：主题 ${JSON.stringify(topic)} 已有开链 ${base.id}，按同主题后续接上（不是新建链）`);
      continue;
    }

    // 没有可接的开链：正常用主题 id 新建；若主题 id 已存在（闭合/废弃的链，模型看不见）⇒ 时间盐新开一条链。
    const id = base === undefined ? baseId : chainIdOfTopicAt(topic, at);
    const existing = next.find((chain) => chain.id === id);
    if (existing !== undefined) {
      if (alreadyJudgedOf(existing, at, item.refs)) {
        const reason = `${id}：这一段的这个新事件已经落过（at=${String(at)}），不重复建链`;
        skipped.push(reason);
        gaps.push(`幂等跳过：${reason}`);
        continue;
      }
      fail(`新事件派生出的链 ${JSON.stringify(id)} 已存在（主题 ${JSON.stringify(existing.topic)}，状态 ${existing.status}）⇒ 不能既当开链又当新事件`);
    }
    const draft = expectationChainOf(
      base === undefined
        ? { topic, points: Object.freeze([point]) as readonly ExpectationPoint[] }
        : { id, topic, points: Object.freeze([point]) as readonly ExpectationPoint[] },
      params,
    );
    next = [...next, draft];
    created.push(draft.id);
    if (base !== undefined) {
      gaps.push(`新事件 ${JSON.stringify(item.event)}：主题 ${JSON.stringify(topic)} 的链已 ${base.status}，新开一条链 ${draft.id}（时间盐）`);
    }
  }

  return Object.freeze({
    chains: Object.freeze(next) as readonly ExpectationChain[],
    continued: Object.freeze(continued) as readonly ContinuationAddedPoint[],
    closed: Object.freeze(closed) as readonly string[],
    created: Object.freeze(created) as readonly string[],
    skipped: Object.freeze(skipped) as readonly string[],
    unchanged: Object.freeze(unchanged) as readonly string[],
    gaps: Object.freeze(gaps) as readonly string[],
  });
}

/* ── ⑥ 30 天过期（R8；复用 expectation-chain 的 expireChainsOf）────────── */

/** 过期读数（这一步废弃了哪几条链）。 */
export interface ContinuationExpiryReading {
  readonly chains: readonly ExpectationChain[];
  readonly expired: readonly string[];
}

/**
 * **R8：30 天无活动 ⇒ 整条链废弃**（§11.2「复用 30 天过期」）。
 * 只是把 `expireChainsOf` 摆在期待独立链的入口上（读数形状与链文件一致），判据与阈值都在
 * `core/memory/expectation-chain.ts` ＋ `app/data/belief-params.json`，**本件不写第二个阈值**。
 */
export function expireContinuationChainsOf(input: {
  readonly chains: readonly ExpectationChain[];
  readonly now: number;
  readonly params: ChainParams;
}): ContinuationExpiryReading {
  if (!Array.isArray(input.chains)) fail(`chains 须为数组：${JSON.stringify(input.chains)}`);
  if (!Number.isFinite(input.now)) fail(`now 须为有限数（epoch 秒）：${JSON.stringify(input.now)}`);
  const params = chainParamsOf(input.params);
  const reading = expireChainsOf(input.chains, input.now, params);
  return Object.freeze({
    chains: reading.chains,
    expired: reading.expired,
  });
}
