/**
 * core/memory/belief-material.ts —— 信念汇总的**材料组装**（从 `belief.ts` 拆出；纯函数、零 I/O）
 *
 * 拆分原因：`belief.ts` 已登记在代码健康债里（837 行），要加「面／选举／成长」必须**同时腾出行数**，
 * 否则触「变长 ⇒ FAIL」。本件只搬不改：材料类型、取料口、组装、形状校验逐字来自 `belief.ts`。
 *
 * 循环 import 说明（与 `adapters/pack-wire.ts` 同一处理）：本件 import `belief.ts` 的 `beliefParamsOf`
 * （值）与 `BeliefParams`（类型），`belief.ts` 又 `export *` 本件；两边顶层求值都不调用对方，
 * 只在函数体内调（`beliefMaterialOf` 里取参数形状）⇒ ESM live binding 下安全。
 */

import { MEMORY_INDEX_MARKS, type MemoryIndexMark } from './index-store.js';
import type { ExpectationChainFact } from './expectation-chain.js';
import type { BeliefParams } from './belief.js';
import { beliefParamsOf } from './belief.js';

function fail(message: string): never {
	throw new Error(`[memory-belief-material] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** 五路汇总输入（§8「汇总输入齐全（内容／情绪／标记／次数／期待链）」；措辞照抄文档）。 */
export const BELIEF_MATERIAL_CHANNELS = Object.freeze(['内容', '情绪', '主动标记', '被回忆次数', '期待链'] as const);
export type BeliefMaterialChannel = (typeof BELIEF_MATERIAL_CHANNELS)[number];

export interface BeliefEntryFact {
  readonly ref: string;
  readonly at: number;
  /** 原文（`null`＝正文已被 5 天／30 天遗忘清空；不拿词元拼假原文）。 */
  readonly text: string | null;
  readonly tokens: readonly string[];
  /** R12 情绪权重（0..1；0＝没有情绪加成）。 */
  readonly emotion: number;
  /** R11 主动标记（like／dislike；空数组＝没打过标）。 */
  readonly marks: readonly MemoryIndexMark[];
  /** R13 被回忆次数（只记次数，不加分）。 */
  readonly recallCount: number;
  /** R7 完整挂桩：这条条目被一条**已闭合**的期待链涉及（影响信念与遗忘）。 */
  readonly fullPeg: boolean;
}

/** 材料里的一格统计（读数用；不是判定）。 */
export interface BeliefMaterialSummary {
  readonly entryCount: number;
  /** 有原文的条目数（R9 遗忘了原文 ⇒ 不计）。 */
  readonly contentEntries: number;
  /** 材料里原文的总字数（截断之后）。 */
  readonly contentChars: number;
  readonly emotion: { readonly max: number; readonly mean: number; readonly withEmotion: number };
  /** 主动标记的计数（`like`／`dislike`；没有＝空对象）。 */
  readonly marks: Readonly<Record<string, number>>;
  /** 被回忆次数合计。 */
  readonly recallCount: number;
  readonly recalledEntries: number;
  /** 完整挂桩（被已闭合期待链涉及）的条目数。 */
  readonly fullPegEntries: number;
  readonly closedChains: number;
  readonly openChains: number;
  /** 条目超过上限、只取了最近的 N 条 ⇒ `true`（不静默省略）。 */
  readonly truncated: boolean;
}

/** 一格汇总材料：模型要看的全部输入都在这里（内容／情绪／标记／次数／期待链）。 */
export interface BeliefMaterial {
  readonly pegId: string;
  readonly entries: readonly BeliefEntryFact[];
  readonly chains: readonly ExpectationChainFact[];
  readonly summary: BeliefMaterialSummary;
  /** 五路里**有数据**的那几路（§8「汇总输入齐全」的读数）。 */
  readonly channels: readonly BeliefMaterialChannel[];
  /** 五路里没有数据的那几路（如实标出；不拿 0 冒充「有」）。 */
  readonly missing: readonly BeliefMaterialChannel[];
  /** `missing.length === 0`（五路都至少有一条输入）。 */
  readonly complete: boolean;
}

/** 材料的取料口（注入：本件不读块／索引文件）。 */
export interface BeliefMaterialSource {
  readonly pegId: string;
  /** 该桩下的全部条目 ref（来自索引的挂桩，顺序不限）。 */
  readonly refs: readonly string[];
  /** 按 ref 取块里那一条（不存在 ⇒ `null`：不编）。 */
  readonly entryOf: (ref: string) => { readonly at: number; readonly text: string | null; readonly tokens: readonly string[] } | null;
  /** 按 ref 取索引里那一格（缺省值由调用方给：没有挂桩／情绪／标记／次数是事实）。 */
  readonly indexEntryOf: (ref: string) => { readonly emotion: number; readonly marks: readonly MemoryIndexMark[]; readonly recallCount: number };
  /** 涉及这个桩的期待链（闭合／未闭合都交进来，材料里按状态分列）。 */
  readonly chains: readonly ExpectationChainFact[];
  /** 完整挂桩的 ref 集（`expectation-chain.ts:fullPegRefsOf` 的产出）。 */
  readonly fullPegRefs: readonly string[];
  readonly params: BeliefParams;
}

const channelHasData = (channel: BeliefMaterialChannel, entries: readonly BeliefEntryFact[], chains: readonly ExpectationChainFact[]): boolean => {
  switch (channel) {
    case '内容': return entries.some((entry) => (entry.text !== null && entry.text.trim() !== '') || entry.tokens.length > 0);
    case '情绪': return entries.some((entry) => entry.emotion > 0);
    case '主动标记': return entries.some((entry) => entry.marks.length > 0);
    case '被回忆次数': return entries.some((entry) => entry.recallCount > 0);
    case '期待链': return chains.length > 0;
    default: return fail(`未知的汇总输入通道：${JSON.stringify(channel)}`);
  }
};

/**
 * **汇总材料**（§3-R5）：把该桩下全部条目按 `at` 升序收进来，五路输入逐条带上。
 * - 超过 `maxMaterialEntries` ⇒ 取**最近**的 N 条（`summary.truncated:true`）；
 * - 原文超过 `materialTextChars` ⇒ 在材料里截断（`…` 结尾；**块里原文不动**）；
 * - `text:null`（R9 遗忘）⇒ 不编原文，`内容` 那一路只靠 `tokens` 撑；
 * - `missing`／`complete` 如实反映五路有没有数据（本件不替模型补空）。
 */
export function beliefMaterialOf(source: BeliefMaterialSource): BeliefMaterial {
  if (!isRecord(source)) fail(`材料的取料口须为对象：${JSON.stringify(source)}`);
  const params = beliefParamsOf(source.params);
  if (typeof source.pegId !== 'string' || source.pegId.trim() === '') fail(`材料的 pegId 须为非空串：${JSON.stringify(source.pegId)}`);
  if (!Array.isArray(source.refs)) fail(`材料的 refs 须为数组：${JSON.stringify(source.refs)}`);
  if (!Array.isArray(source.chains)) fail(`材料的 chains 须为数组：${JSON.stringify(source.chains)}`);
  if (!Array.isArray(source.fullPegRefs)) fail(`材料的 fullPegRefs 须为数组：${JSON.stringify(source.fullPegRefs)}`);

  const facts: BeliefEntryFact[] = [];
  for (const ref of source.refs) {
    if (typeof ref !== 'string' || ref.trim() === '') fail(`材料的 ref 须为非空串：${JSON.stringify(ref)}`);
    const entry = source.entryOf(ref);
    if (entry === null) continue; // 索引里有、块里没有 ⇒ 不编（读数里会少一条）
    if (typeof entry.at !== 'number' || !Number.isFinite(entry.at)) fail(`块条目 ${ref} 的 at 须为有限数：${JSON.stringify(entry.at)}`);
    if (entry.text !== null && typeof entry.text !== 'string') fail(`块条目 ${ref} 的 text 须为字符串或 null：${JSON.stringify(entry.text)}`);
    if (!Array.isArray(entry.tokens)) fail(`块条目 ${ref} 的 tokens 须为数组：${JSON.stringify(entry.tokens)}`);
    const index = source.indexEntryOf(ref);
    if (typeof index.emotion !== 'number' || !Number.isFinite(index.emotion) || index.emotion < 0 || index.emotion > 1) {
      fail(`索引条目 ${ref} 的 emotion 须为 0..1 的有限数：${JSON.stringify(index.emotion)}`);
    }
    if (!Array.isArray(index.marks)) fail(`索引条目 ${ref} 的 marks 须为数组：${JSON.stringify(index.marks)}`);
    for (const mark of index.marks) {
      if (!(MEMORY_INDEX_MARKS as readonly string[]).includes(mark)) {
        fail(`索引条目 ${ref} 的标记须是 ${MEMORY_INDEX_MARKS.join('｜')} 之一：${JSON.stringify(mark)}`);
      }
    }
    if (!Number.isInteger(index.recallCount) || index.recallCount < 0) {
      fail(`索引条目 ${ref} 的 recallCount 须为 ≥0 的整数：${JSON.stringify(index.recallCount)}`);
    }
    const text = entry.text === null ? null : truncateOf(entry.text, params.materialTextChars);
    facts.push(Object.freeze({
      ref,
      at: entry.at,
      text,
      tokens: Object.freeze([...entry.tokens]) as readonly string[],
      emotion: index.emotion,
      marks: Object.freeze([...index.marks]) as readonly MemoryIndexMark[],
      recallCount: index.recallCount,
      fullPeg: source.fullPegRefs.includes(ref),
    }));
  }
  facts.sort((left, right) => (left.at - right.at) || left.ref.localeCompare(right.ref));
  const truncated = facts.length > params.maxMaterialEntries;
  const kept = truncated ? facts.slice(facts.length - params.maxMaterialEntries) : facts;

  const emotions = kept.map((entry) => entry.emotion).filter((value) => value > 0);
  const marks: Record<string, number> = {};
  for (const entry of kept) for (const mark of entry.marks) marks[mark] = (marks[mark] ?? 0) + 1;
  const summary: BeliefMaterialSummary = Object.freeze({
    entryCount: kept.length,
    contentEntries: kept.filter((entry) => entry.text !== null && entry.text.trim() !== '').length,
    contentChars: kept.reduce((sum, entry) => sum + (entry.text === null ? 0 : entry.text.length), 0),
    emotion: Object.freeze({
      max: emotions.length === 0 ? 0 : Math.max(...emotions),
      mean: emotions.length === 0 ? 0 : emotions.reduce((sum, value) => sum + value, 0) / emotions.length,
      withEmotion: emotions.length,
    }),
    marks: Object.freeze(marks),
    recallCount: kept.reduce((sum, entry) => sum + entry.recallCount, 0),
    recalledEntries: kept.filter((entry) => entry.recallCount > 0).length,
    fullPegEntries: kept.filter((entry) => entry.fullPeg).length,
    closedChains: source.chains.filter((chain) => chain.status === 'closed').length,
    openChains: source.chains.filter((chain) => chain.status === 'open').length,
    truncated,
  });
  const channels: BeliefMaterialChannel[] = [];
  const missing: BeliefMaterialChannel[] = [];
  for (const channel of BELIEF_MATERIAL_CHANNELS) {
    if (channelHasData(channel, kept, source.chains)) channels.push(channel);
    else missing.push(channel);
  }
  return Object.freeze({
    pegId: source.pegId,
    entries: Object.freeze(kept) as readonly BeliefEntryFact[],
    chains: Object.freeze(source.chains.map((chain) => Object.freeze({ ...chain }))) as readonly ExpectationChainFact[],
    summary,
    channels: Object.freeze(channels) as readonly BeliefMaterialChannel[],
    missing: Object.freeze(missing) as readonly BeliefMaterialChannel[],
    complete: missing.length === 0,
  });
}

/** 材料里原文的截断（超过 `maxChars` ⇒ 留前 `maxChars` 字 ＋ `…`；不静默换成摘要）。 */
function truncateOf(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}…`;
}

/**
 * **材料自检尺子**（§8「信念：汇总输入齐全」）：材料必须真的带上五路字段。
 * 它查的是**形状**（五路都在），不是「五路都有数据」——没有数据的那几路由 `missing` 如实标出。
 * 用于自检与 wire 的防御：材料被谁拼漏了字段 ⇒ 抛（不静默当「齐全」）。
 */
export function assertBeliefMaterialShape(material: BeliefMaterial): void {
  if (!isRecord(material)) fail(`材料须为对象：${JSON.stringify(material)}`);
  if (typeof material.pegId !== 'string' || material.pegId.trim() === '') fail(`材料缺 pegId：${JSON.stringify(material)}`);
  if (!Array.isArray(material.entries)) fail(`材料缺 entries 数组：${JSON.stringify(material)}`);
  if (!Array.isArray(material.chains)) fail(`材料缺 chains 数组：${JSON.stringify(material)}`);
  if (!isRecord(material.summary)) fail(`材料缺 summary：${JSON.stringify(material)}`);
  for (const key of ['contentEntries', 'contentChars', 'recallCount', 'recalledEntries', 'fullPegEntries', 'closedChains', 'openChains'] as const) {
    if (typeof material.summary[key] !== 'number') fail(`材料 summary 缺 ${key}：${JSON.stringify(material.summary)}`);
  }
  if (!isRecord(material.summary.emotion)) fail(`材料 summary 缺 emotion：${JSON.stringify(material.summary)}`);
  if (!isRecord(material.summary.marks)) fail(`材料 summary 缺 marks：${JSON.stringify(material.summary.marks)}`);
  if (!Array.isArray(material.channels) || !Array.isArray(material.missing)) {
    fail(`材料缺 channels／missing：${JSON.stringify(material)}`);
  }
  for (const channel of BELIEF_MATERIAL_CHANNELS) {
    if (!material.channels.includes(channel) && !material.missing.includes(channel)) {
      fail(`材料的五路输入里没有「${channel}」（既不在 channels 也不在 missing）：${JSON.stringify(material)}`);
    }
  }
  if (material.complete !== (material.missing.length === 0)) {
    fail(`材料的 complete 与 missing 不自洽：${JSON.stringify({ complete: material.complete, missing: material.missing })}`);
  }
}

/**
 * 〔2026-12-09〕**引用闸**：判定里的 `supports`／`counters` 必须落在本桩材料的 ref 里。
 * 返回「材料里不存在的 ref」（空数组＝全都在）。面内选举按 `supports − counters` 排序 ⇒
 * 不挡的话，模型凭空写几个 ref 就能把一条信念顶成核心。
 */
export function unknownRefsOf(
  decision: { readonly refs?: readonly string[]; readonly counters?: readonly string[] },
  material: { readonly entries: readonly { readonly ref: string }[] },
): readonly string[] {
  const known = new Set(material.entries.map((entry) => entry.ref));
  const refs = [...(decision.refs ?? []), ...(decision.counters ?? [])];
  return [...new Set(refs.filter((ref) => !known.has(ref)))];
}
