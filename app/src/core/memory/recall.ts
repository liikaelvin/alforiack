/**
 * core/memory/recall.ts —— 检索（M-10：**去门槛、去条数上限**、六路配分、名次≤5）。
 * 口径：`team/spec-memory.md` §9.10／M-10（取代 §4 全节）＝`team/spec-creed.md` §9.10／C-10。
 * - 候选池＝**全部未归档长期记忆**（`tier==='creed'` 不进池；`archived===true` 或模糊度 ≥0.90 视为归档，M-05）。
 * - 六路（合计 1）：相关 40%／权重 15%／激活 15%／清晰 10%／时间 10%／心情一致 10%。
 * - 相关＝idf 加权：`Σidf(命中查询词元) ÷ Σidf(查询词元)`；idf 取平滑式 `ln((N+1)/(df+1))+1`
 *   （**team-decision**：规格只写「idf」未给式；N＝池条数、df＝池内被该词元命中的条数）。
 * - 激活＝池内**相对归一**（最大者 1；排序封顶 5.0，M-08）；清晰＝1−模糊度，模糊度＝`1−exp(−Δt/S)`，
 *   **`S` 不在本件算**：唯一实现＝`core/memory/evolution.ts:sOf`（系数读 `app/data/evolution-params.json`；
 *   本件只取它的返回值，不复制式子、不复制系数）；Δt 自 `lastAt`（M-05）；时间＝`exp(−距今天数/30)`。
 * - 心情一致＝查询心情与 `feeling` 的 Jaccard（**team-decision**：规格未给算法）。
 * - 某路缺数据 ⇒ 该路缺席，其余按原权重比例重归一（**team-decision**：规格未给缺值规则）。
 * - **订正（M2）**：条目侧缺字段**不再整条判死**，改按降级分参与，并按路点名写进 `degraded`：
 *   缺 `weight`⇒权重路 `DEGRADE_ROUTE_VALUE`；缺 `tokens`⇒相关路 0；缺 `forgetting`（＝算不出模糊度：
 *   缺 `forgetting`／`weight`／`at|lastAt`）⇒清晰路 `DEGRADE_ROUTE_VALUE`；缺 `activation`⇒激活路 `DEGRADE_ROUTE_VALUE`。
 *   降级条目**仍不参与信条资格**（`tier==='creed'` 本就不进池；信条资格在 evolution 侧判，本件不判）。
 * - 名次：分数降序、**并列同名次、跳跃式**（1,1,3）；取名次 ≤`maxRank`（默认 5）；**不设门槛、不设条数上限**。
 * - **缺依据**：`weight` 量纲／范围未载 ⇒ 权重路与激活路同样池内相对归一（**team-decision**）。
 * - 纯函数：不写盘、不碰 `app/runtime/*`；唯一 IO 是词根表读盘（`opts.table` 可完全免盘）。
 */
import { expandTerms, extractTokens, fold, loadSynonymTable } from './token-index.js';
import type { SynonymTable } from './token-index.js';
import { loadEvolutionParams, sOf, type EvolutionParams } from './evolution.js';

export type RecallLevel = 'exact' | 'root' | 'prefix';
export type RecallRoute = 'relevance' | 'weight' | 'activation' | 'clarity' | 'recency' | 'mood';
/** 降级原因（＝该条缺的字段；M2）。 */
export type RecallDegraded = 'weight' | 'tokens' | 'forgetting' | 'activation';
/** 检索侧输入：只声明检索要读的格（`tokens` 须来自 B1 `extractTokens`；其余可缺席＝缺席不是 0）。
 *  **M2**：`weight`／`tokens` 允许缺（`null`≠`0`），缺即降级参与，**不再整条排除**。 */
export interface RecallInput {
  readonly id: string; readonly weight?: number | null; readonly tokens?: readonly string[];
  readonly at?: number; readonly lastAt?: number; readonly arousal?: number; readonly activation?: number;
  readonly recallCount?: number; readonly feeling?: readonly string[]; readonly tier?: 'long' | 'creed'; readonly archived?: boolean;
}
/** 兼容名（旧调用点＝12 格全形，`weight`／`tokens` 必在）；一律可当 `RecallInput` 传进来。 */
export interface RecallEntry extends RecallInput {
  readonly weight: number; readonly tokens: readonly string[];
}
/** 六路读数；`null`＝该路缺数据（不顶 0）。 */
export type RecallParts = Readonly<Record<RecallRoute, number | null>>;
export interface RecallHit {
  readonly id: string; readonly score: number; readonly rank: number;
  readonly level: RecallLevel | null; readonly matched: readonly string[]; readonly parts: RecallParts;
  /** 该条缺过哪些字段（空＝六路数据齐全；供注入端标注「这条记不清了」）。 */
  readonly degraded: readonly RecallDegraded[];
}
export interface RecallOptions { readonly now?: number; readonly mood?: readonly string[]; readonly maxRank?: number; readonly table?: SynonymTable; }

/** 名次上限（M-10：取名次 ≤5；**不是**条数上限，并列可多于 5 条）。 */
export const RECALL_TOP_K = 5;
/** 六路权重（M-10 原文百分比）。 */
export const ROUTE_WEIGHTS: Readonly<Record<RecallRoute, number>> = { relevance: 0.4, weight: 0.15, activation: 0.15, clarity: 0.1, recency: 0.1, mood: 0.1 };
/** M-08／M-10 的规格常数（非可调阈值）。M-05 的 `S` 要用的 `7／0.5／0.4／0.6` **不在本件登记**：
 *  它们在 `app/data/evolution-params.json`（`forgetting.*`）由 `evolution.ts:sOf` 取用——本件曾另写一份副本，
 *  X1 单已删（同一式子只留一条实现）。 */
export const DAY_SECONDS = 86400, ARCHIVE_AMBIGUITY = 0.9, RECENCY_DAYS = 30, ACTIVATION_CAP = 5;
/** 六路分值的**归一域**：每路按构造落在 `[0,1]`（相关＝命中 idf ÷ 查询 idf 之和；权重／激活＝池内相对归一，最大者 1；
 *  清晰＝`1−模糊度`，模糊度∈`[0,1)`；时间＝`exp(−Δ/τ)`∈`(0,1]`；心情＝Jaccard∈`[0,1]`）。 */
export const ROUTE_SCORE_DOMAIN = { low: 0, high: 1 } as const;
/** M2 降级分：缺字段的那一路按「中等分」参与。**不写死结果**（D1 A-3 订正）：旧写法是孤立字面量 `0.5`，出处只有派单。
 *  现改为**由归一域算出**：中等分＝该路分值域的算术中点（`(low+high)/2`），取法沿用本仓既有口径「不偏＝区间中点」
 *  （`core/init/preset-gen.ts: neutralOf`，出处 `team/spec-preset-gen.md` §3）⇒ 域若改，本值随之改，不再是自选阈值。
 *  **残留**：该数值仍无 `team/spec-*.md` 的逐字定值（M-10／C-10 未给缺值分）⇒ 出处至今是「团队构造」；若所有者给数，只改这里一处。 */
export const DEGRADE_ROUTE_VALUE = (ROUTE_SCORE_DOMAIN.low + ROUTE_SCORE_DOMAIN.high) / 2;
/** 降级点名的固定顺序（保证同一输入逐字同序）。 */
const DEGRADE_ORDER: readonly RecallDegraded[] = ['weight', 'tokens', 'forgetting', 'activation'];
/** 数格判定：`undefined`／`null`／非有限数 ⇒ `null`（缺就是缺，不顶 0）。 */
const numOrNull = (value: number | null | undefined): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
/** 词元：缺／非数组 ⇒ 空（相关路记 0）。 */
const tokensOf = (entry: RecallInput): readonly string[] => (Array.isArray(entry.tokens) ? entry.tokens : []);

const foldEq = (a: string, b: string): boolean => fold(a) === fold(b);
/** 三级匹配（精确→词根→前缀）；`levelOf` 返回最先命中的层级。 */
const testExact = (probe: string, token: string): boolean => foldEq(probe, token);
const testRoot = (probe: string, token: string, table: SynonymTable): boolean => {
  const right = new Set(expandTerms(token, table).map(fold));
  return expandTerms(probe, table).map(fold).some((x) => right.has(x));
};
const testPrefix = (probe: string, token: string): boolean => { const p = fold(probe), t = fold(token); return p !== '' && t !== p && t.startsWith(p); };
const LEVELS: readonly RecallLevel[] = ['exact', 'root', 'prefix'];

/** `evolution-params.json` 只装载一次（`S` 的系数唯一来源＝`evolution.ts:sOf`，本件不复制数值）。 */
let EVO_PARAMS: EvolutionParams | undefined;
const evoParamsOf = (): EvolutionParams => (EVO_PARAMS ??= loadEvolutionParams());
/**
 * 模糊度（M-05）；**判不了** ⇒ `null`：`now` 缺席（调用方没给「现在」，不是条目缺字段）、
 * 缺 `lastAt/at`、或 **`S` 式三个入参缺任一**（`weight`／`arousal`／`recallCount` 算不出来，M2 归入「缺 forgetting」）。
 * 缺项**不拿 0 顶**：0 会让 S 变短、模糊度虚高，条目的清晰路读数就变成编的。
 * `S` 本身**不在这里算**：调 `evolution.ts:sOf`（同一式子只有那一处实现）。
 */
function ambiguityOf(entry: RecallInput, now: number | undefined): number | null {
  if (now === undefined) return null;
  const last = entry.lastAt ?? entry.at; if (last === undefined) return null;
  const weight = numOrNull(entry.weight), arousal = numOrNull(entry.arousal), recallCount = numOrNull(entry.recallCount);
  if (weight === null || arousal === null || recallCount === null) return null;
  const s = sOf({ id: entry.id, weight, arousal, recallCount }, evoParamsOf());
  return 1 - Math.exp(-Math.max(0, now - last) / s);
}
/** 该条的清晰路该不该降级（＝条目侧确实缺「算 S／算 Δt」要用的格，而不是调用方没给 `now`）。 */
const clarityDegrades = (entry: RecallInput, now: number | undefined): boolean =>
  now !== undefined && (numOrNull(entry.weight) === null || numOrNull(entry.arousal) === null
    || numOrNull(entry.recallCount) === null || (entry.lastAt ?? entry.at) === undefined);
/** 候选池资格：未归档长期记忆（`now` 缺席 ⇒ 归档判不了，按未归档收；有 `archived` 标记则照标）。 */
const eligible = (entry: RecallInput, now: number | undefined): boolean => {
  if (entry.tier === 'creed' || entry.archived === true) return false;
  const ambiguity = ambiguityOf(entry, now); return ambiguity === null || ambiguity < ARCHIVE_AMBIGUITY;
};
/** Jaccard（心情一致用）；一侧为空 ⇒ `null`。 */
function jaccard(a: readonly string[], b: readonly string[] | undefined): number | null {
  if (b === undefined || b.length === 0 || a.length === 0) return null;
  const left = new Set(a.map(fold)), right = new Set(b.map(fold));
  let inter = 0; for (const x of left) if (right.has(x)) inter += 1;
  return inter / (left.size + right.size - inter);
}
const maxOf = (values: readonly number[]): number | null => (values.length === 0 ? null : Math.max(...values));
/**
 * 六路配分检索（M-10）。
 * @param opts.maxRank 名次上限（默认 5；**不截条数**，并列同名次者可多于它）
 * @param opts.now 当前 unix 秒（缺 ⇒ 清晰／时间两路缺席，权重重归一）；`opts.mood` 缺 ⇒ 心情路缺席
 */
export function rankMemories(query: string, entries: readonly RecallInput[], opts: RecallOptions = {}): RecallHit[] {
  const table = opts.table ?? loadSynonymTable(), maxRank = opts.maxRank ?? RECALL_TOP_K;
  if (!Number.isInteger(maxRank) || maxRank < 1) throw new Error(`maxRank 必须是正整数（M-10 名次≤5），收到 ${String(maxRank)}`);
  if (opts.now !== undefined && (!Number.isFinite(opts.now) || opts.now < 0)) throw new Error(`now 必须是非负有限数，收到 ${String(opts.now)}`);
  // ① 候选池：去重（同轮同条只记一次）＋未归档长期记忆
  const seen = new Set<string>(), pool: RecallInput[] = [];
  for (const entry of entries) { if (seen.has(entry.id)) continue; seen.add(entry.id); if (eligible(entry, opts.now)) pool.push(entry); }
  // ② 查询词元（＝`extractTokens`，**不含原始整串**）与 idf（池内 df）；分母＝全部查询词元 idf 之和
  const probes = [...new Set(extractTokens(query, table))].filter((p) => p !== '');
  const levelOf = (probe: string, token: string): RecallLevel | null =>
    (testExact(probe, token) ? 'exact' : testRoot(probe, token, table) ? 'root' : testPrefix(probe, token) ? 'prefix' : null);
  const matchesOf = (entry: RecallInput, probe: string): { matched: string[]; level: RecallLevel | null } => {
    const matched: string[] = []; let best: RecallLevel | null = null;
    for (const token of tokensOf(entry)) {
      const level = levelOf(probe, token); if (level === null) continue;
      if (!matched.includes(token)) matched.push(token);
      if (best === null || LEVELS.indexOf(level) < LEVELS.indexOf(best)) best = level;
    }
    return { matched, level: best };
  };
  const idf = probes.map((probe) => Math.log((pool.length + 1) / (pool.filter((entry) => matchesOf(entry, probe).level !== null).length + 1)) + 1);
  const idfSum = idf.reduce((a, b) => a + b, 0);
  // ③ 池内相对归一用的最大值（激活封顶 5.0，M-08）
  const maxActivation = maxOf(pool.map((entry) => Math.min(numOrNull(entry.activation) ?? 0, ACTIVATION_CAP)).filter((v) => v > 0));
  const maxWeight = maxOf(pool.map((entry) => numOrNull(entry.weight) ?? 0).filter((v) => v > 0));
  // ④ 六路读数 → 加权（缺席路剔除后权重重归一）；缺字段者按 M2 降级分参与并点名
  const scored = pool.map((entry) => {
    let hitIdf = 0; const matched: string[] = []; let level: RecallLevel | null = null;
    probes.forEach((probe, index) => {
      const found = matchesOf(entry, probe); if (found.level === null) return;
      hitIdf += idf[index] ?? 0;
      if (level === null || LEVELS.indexOf(found.level) < LEVELS.indexOf(level)) level = found.level;
      for (const token of found.matched) if (!matched.includes(token)) matched.push(token);
    });
    const ambiguity = ambiguityOf(entry, opts.now), last = entry.lastAt ?? entry.at;
    const weight = numOrNull(entry.weight), activation = numOrNull(entry.activation);
    const degraded: RecallDegraded[] = [];
    if (weight === null) degraded.push('weight');
    if (!Array.isArray(entry.tokens) || entry.tokens.length === 0) degraded.push('tokens');
    if (clarityDegrades(entry, opts.now)) degraded.push('forgetting');
    if (activation === null) degraded.push('activation');
    const parts: RecallParts = {
      relevance: probes.length === 0 || idfSum <= 0 ? null : hitIdf / idfSum,
      weight: weight === null ? DEGRADE_ROUTE_VALUE : maxWeight === null ? null : weight / maxWeight,
      activation: activation === null ? DEGRADE_ROUTE_VALUE : maxActivation === null ? null : Math.min(activation, ACTIVATION_CAP) / maxActivation,
      clarity: ambiguity === null ? (clarityDegrades(entry, opts.now) ? DEGRADE_ROUTE_VALUE : null) : 1 - ambiguity,
      recency: opts.now === undefined || last === undefined ? null : Math.exp(-Math.max(0, opts.now - last) / DAY_SECONDS / RECENCY_DAYS),
      mood: opts.mood === undefined ? null : jaccard(opts.mood, entry.feeling),
    };
    let weighted = 0, weightSum = 0;
    for (const route of Object.keys(ROUTE_WEIGHTS) as RecallRoute[]) {
      const v = parts[route]; if (v === null) continue; weighted += ROUTE_WEIGHTS[route] * v; weightSum += ROUTE_WEIGHTS[route];
    }
    return { id: entry.id, score: weightSum > 0 ? weighted / weightSum : 0, level, matched, parts, degraded: DEGRADE_ORDER.filter((f) => degraded.includes(f)) };
  });
  // ⑤ 名次：分数降序、并列同名次、跳跃式（1,1,3）；只留名次 ≤maxRank（不设条数上限）
  scored.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  const hits: RecallHit[] = []; let rank = 0, prev: number | null = null;
  for (const [index, item] of scored.entries()) {
    if (prev === null || item.score !== prev) rank = index + 1;
    prev = item.score; if (rank > maxRank) break;
    hits.push({ id: item.id, score: item.score, rank, level: item.level, matched: item.matched, parts: item.parts, degraded: item.degraded });
  }
  return hits;
}

/** 兼容名（B7 旧调用点）：第三参＝**名次上限**，不是条数。新调用请直接用 `rankMemories`。 */
export function searchRelated(query: string, entries: readonly RecallInput[], maxRank: number = RECALL_TOP_K, opts: RecallOptions = {}): RecallHit[] {
  return rankMemories(query, entries, { ...opts, maxRank });
}
