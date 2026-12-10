/**
 * core/memory/evolution.ts —— 演化（S1 订正后口径：`team/spec-memory.md` §9 M-01..M-08／M-11 ＋ `team/spec-creed.md` §9）；纪律：阈值/系数全读 `app/data/evolution-params.json`（每键 source／gap），代码不写数值；纯函数（不写盘、不改入参），演化占位缺席即抛错点名；**模糊度是派生量**（M-05：1−exp(−Δt/S)，Δt 自 lastAt），落盘 `forgetting`(0–100) 只是投影。
 */
import { readFileSync } from 'node:fs';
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
/*
 * 〔2026-12-08 删·所有者〕**旧信条九条**这一层整段退场：memory-v2 把「信条」并成**概念级钩子**
 * （`team/memory-v2-structure.md:85`「信条 ≡ 概念级钩子…不设单独信条层」）。
 * 这里的 `rearrange`（唯一把条目写成 `tier:'creed'` 的写入方）**全仓零调用**，
 * 所以 `tier:'creed'` 的条目从来没产生过、提示词「信条九条」也从来是空的 ——
 * 改设计时断线了。随它一起删掉的死件：`StrongEventJudge`／`tokenOverlap`／
 * `nearDuplicate`／`merge`／`creedEligibility`／`shouldCreedship`／`scoreOf`／
 * `rankCreeds`／`creedMergeTarget`（外部调用均为 0；`merge`/`scoreOf` 的同名引用来自别的模块）。
 * 保留：`tier` 字段（旧数据兼容）、`consolidateOnDiary`/`onRecall`/`sOf`/`fuzzOf`（日记巩固与检索侧在用）。
 */

