/**
 * core/memory/evolution.ts —— 演化（S1 订正后口径：`team/spec-memory.md` §9 M-01..M-08／M-11 ＋ `team/spec-creed.md` §9）；纪律：阈值/系数全读 `app/data/evolution-params.json`（每键 source／gap），代码不写数值；纯函数（不写盘、不改入参），演化占位缺席即抛错点名；**模糊度是派生量**（M-05：1−exp(−Δt/S)，Δt 自 lastAt），落盘 `forgetting`(0–100) 只是投影。
 */
import { readFileSync } from 'node:fs';
import { hasStrongEvent } from './garble.js';
/** 浮点比较容差＝IEEE754 机器精度×1000（≈2.2e-13），只让「≥0.90／≤0.15」在数学边界成立；非规格阈值，不进参数件。 */ const FUZZ_EPS = Number.EPSILON * 1000;
export const EVOLUTION_PARAMS_FILE = 'app/data/evolution-params.json';
export interface Who { readonly speaker: string; readonly kind: string }
export interface Where { readonly weather: string; readonly daypart: string } export type Tier = 'long' | 'creed';
export interface RecallEntry {
  readonly id: string; readonly at: number; readonly who: Who; readonly where: Where; readonly shock: boolean;
  readonly event: string; readonly feeling: readonly string[]; readonly quote: string; readonly weight: number;
  readonly tag: readonly string[]; readonly arousal: number; readonly tokens: readonly string[];
  readonly forgetting?: number; readonly activation?: number; readonly recallCount?: number; readonly tier?: Tier;
  readonly firstAt?: number; readonly lastAt?: number; readonly occurrences?: number;
}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
function nodeOf(root: Record<string, unknown>, path: string): Record<string, unknown> {
  let cur: unknown = root;
  for (const key of path.split('.')) {
    cur = isObj(cur) ? cur[key] : undefined;
    if (cur === undefined) throw new Error(`演化参数件缺键:${path}`);
  }
  if (!isObj(cur)) throw new Error(`演化参数件节点不是对象:${path}`);
  return cur;
}
const valueOf = (root: Record<string, unknown>, path: string): unknown => nodeOf(root, path)['value'];
function numOf(root: Record<string, unknown>, path: string): number {
  const v = valueOf(root, path); if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`演化参数件 ${path}.value 必须是有限数`); return v;
}
function strOf(root: Record<string, unknown>, path: string): string {
  const v = valueOf(root, path); if (typeof v !== 'string' || v.length === 0) throw new Error(`演化参数件 ${path}.value 必须是非空字符串`); return v;
}
/** 读参数件（形状不符即抛；不补键、不补默认）。返回形状即 `EvolutionParams` 的唯一权威。 */
export function loadEvolutionParams(file: string = EVOLUTION_PARAMS_FILE) {
  const root = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  const n = (path: string): number => numOf(root, path);
  return {
    daySeconds: n('daySeconds'),
    forgetting: { baseDays: n('forgetting.baseDays'), weightCoeff: n('forgetting.weightCoeff'), arousalCoeff: n('forgetting.arousalCoeff'), recallCountCoeff: n('forgetting.recallCountCoeff'), scale: n('forgetting.scale'), archiveAt: n('forgetting.archiveAt') },
    activation: { tauADays: n('activation.tauADays'), weightCoeff: n('activation.weightCoeff'), initialNormal: n('activation.initialNormal'), initialShock: n('activation.initialShock'), initialWeightCoeff: n('activation.initialWeightCoeff'), rankCap: n('activation.rankCap') },
    recall: { activationBase: n('recall.activationBase'), activationWeightCoeff: n('recall.activationWeightCoeff'), recallCountGain: n('recall.recallCountGain') },
    duplicate: { tokenOverlap: n('duplicate.tokenOverlap') },
    merge: { singleOccurrences: n('merge.singleOccurrences'), creedOverlap: n('merge.creedOverlap') },
    creed: { spanDays: n('creed.spanDays'), minRecallCount: n('creed.minRecallCount'), maxFuzz: n('creed.maxFuzz'), cap: n('creed.cap'), occurrenceDivisor: n('creed.occurrenceDivisor'), occurrenceCap: n('creed.occurrenceCap') },
    rearrange: { creedFallbackTier: strOf(root, 'rearrange.creedFallbackTier') as Tier },
  };
}
/** 参数件形状（读件的 `ReturnType`）：消费方 import 本别名。 */
export type EvolutionParams = ReturnType<typeof loadEvolutionParams>;
function fieldNum(entry: RecallEntry, field: 'forgetting' | 'activation' | 'recallCount'): number {
  const v = entry[field];
  if (v === undefined) throw new Error(`缺演化占位:${entry.id} 的 ${field}（缺席不是 0/1；本函数不补默认值）`);
  return v;
}
const lastAtOf = (entry: RecallEntry): number => entry.lastAt ?? entry.at;
/** `S` 式（M-05）要读的那三格；**本式在库内只有这一处实现**——检索侧（`recall.ts`）与读侧总装（`inject.ts`）都调本函数取 `S`，
 *  不另写式子、不另存系数（系数只从 `app/data/evolution-params.json` 的 `forgetting.*` 取）。 */
export interface ForgettingTerms { readonly id: string; readonly weight: number; readonly arousal: number; readonly recallCount?: number }
/** S（秒）＝baseDays·天×(1+0.5·weight+0.4·arousal)×(1+0.6·想起次数)（M-05）。 */
export function sOf(entry: ForgettingTerms, params: EvolutionParams = loadEvolutionParams()): number {
  const p = params.forgetting, recallCount = entry.recallCount;
  if (recallCount === undefined) throw new Error(`缺演化占位:${entry.id} 的 recallCount（缺席不是 0/1；本函数不补默认值）`);
  const s = p.baseDays * params.daySeconds * (1 + p.weightCoeff * entry.weight + p.arousalCoeff * entry.arousal) * (1 + p.recallCountCoeff * recallCount);
  if (!(s > 0)) throw new Error(`S 非正:${String(s)}（weight／arousal／recallCount 不应为负）`); return s;
}
/** 模糊度（0–1）＝1−exp(−Δt/S)，Δt 自 lastAt；**信条恒 0**（M-04 不模糊）。 */
export function fuzzOf(entry: RecallEntry, nowSeconds: number, params: EvolutionParams = loadEvolutionParams()): number {
  if (!Number.isFinite(nowSeconds) || nowSeconds < 0) throw new Error(`nowSeconds 必须是非负有限秒数，实得 ${String(nowSeconds)}`);
  if (entry.tier === 'creed') return 0;
  const dt = nowSeconds - lastAtOf(entry); if (dt < 0) throw new Error(`now 早于该条 lastAt/at:${entry.id}（实得 ${String(nowSeconds)}）`);
  return 1 - Math.exp(-dt / sOf(entry, params));
}
/** ① 遗忘推进（投影）：落盘 `forgetting`＝当前模糊度×scale；只读时间，不改 lastAt。 */
export function tickForget(entry: RecallEntry, nowSeconds: number, params: EvolutionParams = loadEvolutionParams()): RecallEntry {
  return { ...entry, forgetting: params.forgetting.scale * fuzzOf(entry, nowSeconds, params) };
}
/** 模糊度 ≥ archiveAt ⇒ 归档：不删，退出检索／合并／信条排名（M-05）；信条永不归档（M-04）。 */
export function isArchived(entry: RecallEntry, nowSeconds: number, params: EvolutionParams = loadEvolutionParams()): boolean {
  return entry.tier !== 'creed' && fuzzOf(entry, nowSeconds, params) >= params.forgetting.archiveAt - FUZZ_EPS;
}
/** 激活初值（M-08）＝基础（普通 initialNormal／冲击 initialShock）＋ initialWeightCoeff×weight。 */
export function initialActivation(shock: boolean, weight: number, params: EvolutionParams = loadEvolutionParams()): number {
  return (shock ? params.activation.initialShock : params.activation.initialNormal) + params.activation.initialWeightCoeff * weight;
}
/** 排序用激活＝min(activation, rankCap)（M-08「排序用封顶 5.0」），供检索配分取用。 */
export function activationForRank(entry: RecallEntry, params: EvolutionParams = loadEvolutionParams()): number { return Math.min(fieldNum(entry, 'activation'), params.activation.rankCap); }
/** ② 加固（M-07）：激活 += 0.5+0.5·weight；想起次数 += 1；**计时归零**（lastAt=now ⇒ 模糊度归 0、曲线随次数变缓）。 */
export function onRecall(entry: RecallEntry, nowSeconds: number, params: EvolutionParams = loadEvolutionParams()): RecallEntry {
  const p = params.recall, gain = p.activationBase + p.activationWeightCoeff * entry.weight;
  if (!Number.isFinite(nowSeconds) || nowSeconds < 0) throw new Error(`nowSeconds 必须是非负有限秒数，实得 ${String(nowSeconds)}`);
  return {
    ...entry, firstAt: entry.firstAt ?? entry.at, lastAt: nowSeconds, forgetting: 0,
    activation: fieldNum(entry, 'activation') + gain, recallCount: fieldNum(entry, 'recallCount') + p.recallCountGain,
  };
}
/** 日键 → 该日锚点（unix 秒）：数字＝调用方给的日切起点（最准）；'YYYY-MM-DD' ⇒ 团队构造取 UTC 日界（gap：日界不可反推）。 */
function dayAnchorOf(dayKey: string | number): number {
  if (typeof dayKey === 'number') { if (!Number.isFinite(dayKey) || dayKey < 0) throw new Error(`dayKey 数字须是该日起点的非负 unix 秒，实得 ${String(dayKey)}`); return dayKey; }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (m === null) throw new Error(`dayKey 只认 'YYYY-MM-DD' 或该日起点 unix 秒，实得 ${JSON.stringify(dayKey)}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 1000;
}
/** ③ 巩固（M-06）：写日记时当天被取进材料的那批各再加固一次；「取过」由注入侧判 ⇒ 入参即那批（重复调用会重复加固）。 */
export function consolidateOnDiary(entries: readonly RecallEntry[], dayKey: string | number, params: EvolutionParams = loadEvolutionParams()): RecallEntry[] {
  const anchor = dayAnchorOf(dayKey);
  return entries.map((entry) => onRecall(entry, anchor, params));
}
/** 强事件词判定＝E2 `core/memory/garble.ts` 的 `hasStrongEvent`（默认接线，词表 `app/data/word-class.json`）；调用方可注入替身覆盖。 */ export type StrongEventJudge = (tokensA: readonly string[], tokensB: readonly string[]) => boolean;
/** 词元重合（Jaccard，去重）；任一条无词元 ⇒ null＝判不了。 */
function tokenOverlap(a: readonly string[], b: readonly string[]): number | null {
  const left = new Set(a), right = new Set(b); if (left.size === 0 || right.size === 0) return null;
  let inter = 0; for (const token of left) if (right.has(token)) inter += 1;
  return inter / (left.size + right.size - inter);
}
/** ④ 相近判定（M-11）：重合 ≥0.6（Jaccard）∧ tag 有交集 ∧ **强事件词至少重合一**（E2）∧ who 相同（待裁，原样保留）。 */
export function nearDuplicate(a: RecallEntry, b: RecallEntry, judge: StrongEventJudge = hasStrongEvent, params: EvolutionParams = loadEvolutionParams()): boolean {
  const overlap = tokenOverlap(a.tokens, b.tokens);
  if (overlap === null) return false;
  const sameWho = a.who.speaker === b.who.speaker && a.who.kind === b.who.kind;
  const sameKind = a.tag.some((tag) => b.tag.includes(tag));
  return overlap >= params.duplicate.tokenOverlap - FUZZ_EPS && sameWho && sameKind && judge(a.tokens, b.tokens);
}
const unionOf = (a: readonly string[], b: readonly string[]): string[] => Array.from(new Set([...a, ...b]));
/** ⑤ 合并：事件取更完整（码点更长）、感受取 arousal 更高那条、weight／arousal 取大、词元／tag 并集、记次数与跨度。 */
export function merge(a: RecallEntry, b: RecallEntry, params: EvolutionParams = loadEvolutionParams()): RecallEntry {
  return {
    ...a, at: Math.min(a.at, b.at), shock: a.shock || b.shock,
    event: Array.from(a.event).length >= Array.from(b.event).length ? a.event : b.event,
    feeling: a.arousal >= b.arousal ? a.feeling : b.feeling,
    weight: Math.max(a.weight, b.weight), arousal: Math.max(a.arousal, b.arousal),
    tag: unionOf(a.tag, b.tag), tokens: unionOf(a.tokens, b.tokens),
    forgetting: Math.min(fieldNum(a, 'forgetting'), fieldNum(b, 'forgetting')),
    activation: Math.max(fieldNum(a, 'activation'), fieldNum(b, 'activation')),
    recallCount: fieldNum(a, 'recallCount') + fieldNum(b, 'recallCount'),
    firstAt: Math.min(a.firstAt ?? a.at, b.firstAt ?? b.at), lastAt: Math.max(lastAtOf(a), lastAtOf(b)),
    occurrences: (a.occurrences ?? params.merge.singleOccurrences) + (b.occurrences ?? params.merge.singleOccurrences),
    tier: a.tier === 'creed' || b.tier === 'creed' ? 'creed' : a.tier ?? b.tier,
  };
}
export interface CreedEligibility { readonly spanDays: number; readonly recallCount: number; readonly fuzz: number; readonly spanOk: boolean; readonly countOk: boolean; readonly fuzzOk: boolean; readonly ok: boolean }
/** ⑥ 信条资格（M-02）＝跨度 ≥30 天 ∧ 想起 ≥3 次 ∧ 模糊度 ≤0.15；旧「相邻间隔 ≤15 天」「重合 <0.8」已删（M-01）。 */
export function creedEligibility(entry: RecallEntry, nowSeconds: number, params: EvolutionParams = loadEvolutionParams()): CreedEligibility {
  const p = params.creed, spanDays = ((entry.lastAt ?? entry.at) - (entry.firstAt ?? entry.at)) / params.daySeconds;
  const recallCount = fieldNum(entry, 'recallCount'), fuzz = fuzzOf(entry, nowSeconds, params);
  const spanOk = spanDays >= p.spanDays, countOk = recallCount >= p.minRecallCount, fuzzOk = fuzz <= p.maxFuzz + FUZZ_EPS;
  return { spanDays, recallCount, fuzz, spanOk, countOk, fuzzOk, ok: spanOk && countOk && fuzzOk };
}
export function shouldCreedship(entry: RecallEntry, nowSeconds: number, params: EvolutionParams = loadEvolutionParams()): boolean {
  return creedEligibility(entry, nowSeconds, params).ok;
}
/** ⑦ 强度（M-03）＝weight × arousal（写入时值，不重算）× (1 + min(出现次数÷10, 1))；旧综合分已取代，导出名沿用 `scoreOf`。 */
export function scoreOf(entry: RecallEntry, params: EvolutionParams = loadEvolutionParams()): number {
  const p = params.creed, occurrences = entry.occurrences ?? params.merge.singleOccurrences;
  return entry.weight * entry.arousal * (1 + Math.min(occurrences / p.occurrenceDivisor, p.occurrenceCap));
}
/** ⑧ 前九名＋末位淘汰（M-03）：够格者按强度降序取前 `cap` 名升 `creed`，其余（含被挤下的旧信条）降回 fallback（不删）；归档者出局（M-05），信条不归档（M-04）。 */
export function rankCreeds(entries: readonly RecallEntry[], nowSeconds: number, params: EvolutionParams = loadEvolutionParams()): RecallEntry[] {
  const winners = new Set(entries
    .filter((entry) => !isArchived(entry, nowSeconds, params) && creedEligibility(entry, nowSeconds, params).ok)
    .map((entry) => ({ entry, score: scoreOf(entry, params) }))
    .sort((x, y) => y.score - x.score).slice(0, params.creed.cap)
    .map(({ entry }) => entry.id));
  return entries.map((entry) => {
    const tier: Tier = winners.has(entry.id) ? 'creed' : params.rearrange.creedFallbackTier;
    return entry.tier === tier ? entry : { ...entry, tier };
  });
}
/** 与已有信条重合 ≥ creedOverlap（0.8）⇒ 合并进那条（不占新位，M-03）；无从判定重合 ⇒ null（不默认合并）。 */
export function creedMergeTarget(entry: RecallEntry, creeds: readonly RecallEntry[], params: EvolutionParams = loadEvolutionParams()): string | null {
  for (const creed of creeds) { const overlap = tokenOverlap(entry.tokens, creed.tokens); if (overlap !== null && overlap >= params.merge.creedOverlap - FUZZ_EPS) return creed.id; }
  return null;
}
/** ⑨ 重排（时机由调用方定，§6「每 30 天」）：归档者先摘出（不删、不合并、不进信条）；其余合并相近（M-11）→ 前九名（M-03）。 */
export function rearrange(entries: readonly RecallEntry[], nowSeconds: number, judge: StrongEventJudge = hasStrongEvent, params: EvolutionParams = loadEvolutionParams()): RecallEntry[] {
  const kept = entries.filter((entry) => !isArchived(entry, nowSeconds, params)), merged: RecallEntry[] = [], slot = new Map<string, number>();
  for (const entry of kept) {
    const at = merged.findIndex((other) => nearDuplicate(other, entry, judge, params));
    if (at < 0) { slot.set(entry.id, merged.length); merged.push(entry); } else { slot.set(entry.id, at); merged[at] = merge(merged[at], entry, params); }
  }
  const ranked = rankCreeds(merged, nowSeconds, params);
  return [...entries.filter((entry) => !slot.has(entry.id)), ...ranked];
}
