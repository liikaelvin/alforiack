/**
 * core/numeric/mem-approved.ts —— **记忆数值层已批默认的数据适配**（PO-17／18／19／20，所有者 2026-10-16 批）
 *
 * 数据源＝`app/data/approved-values-memory.json`（本批的**唯一集中处**）；读取在适配层，
 * 本文件**只做解析与取数**（核心层不碰 IO），**不写任何数值**、**不给默认值**。
 *
 * 出处（所有者批，照抄）：
 * - `team/pending-owners.md` §F 行尾「已闭（2026-10-16 所有者批）」（PO-17／18／19／20 四条）；
 * - 派单逐条：PO-17 Cap 只降不升（追认）｜PO-18 巩固默认＝最低保留 20%／约 3 天后明显下降／曲线缓
 *   （写明参数映射）｜PO-19 封顶只夹下降量｜PO-20 上游冲突取「三者取最小」；`τ`／`s`／`A_min`／`span`
 *   **团队区间**。
 *
 * ★ 缺项 ⇒ `undetermined`（**不给默认值**）——本文件与 `approved-config.ts` 同一纪律。
 */

import { undeterminedBecause } from './undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 一条**团队区间**登记（与 `app/src/core/compile/param-ranges.ts` 的 `{low, high}` 同形；**不取中点**是那里的口径，本项取点则逐条写 `pointBasis`）。 */
export interface TeamRange {
  readonly low: number;
  readonly high: number;
}

/** 团队区间的判定（`low`／`high` 含端点；区间外 ⇒ 报错文案由调用方给）。 */
export function inTeamRange(value: number, range: TeamRange): boolean {
  return Number.isFinite(value) && value >= range.low && value <= range.high;
}

/** 一个数的读数：区间 ＋ 本单采用点 ＋ 点的依据。 */
export interface RangedNumber {
  readonly range: TeamRange;
  readonly point: number;
  readonly pointBasis: string;
}

/** 遗忘度曲线三参（PO-18；`F(t) = fMax·(1 − (1 + t/tStarSeconds)^(−alpha))`）。 */
export interface ForgettingCurve {
  readonly fMax: number;
  readonly tStarSeconds: number;
  readonly alpha: number;
  /** 本单采用点在**入参可不传**时的缺省依据（逐字取自批准文件）。 */
  readonly basis: string;
}

/** 记忆数值层已批默认的聚合形状（**只含 PO-17～20 这几项**）。 */
export interface ApprovedMemoryConfig {
  /** PO-17：Cap 是否只降不升（默认拒绝升格）。 */
  readonly capMonotonicity: '只降不升';
  /** PO-18：曲线三参（团队点值）。 */
  readonly curve: ForgettingCurve;
  /** PO-18：巩固-检索下压系数 η（团队区间＋点）。 */
  readonly eta: RangedNumber;
  /** PO-19：封顶作用域。 */
  readonly capScope: '只夹下降量';
  /** PO-20：`min` 的三输入（追认已载项 `参数清单.md:285` #61）。 */
  readonly encodingWeight: '三者取最小';
  /** PO-20：四个团队区间＋点。 */
  readonly aMin: RangedNumber;
  readonly span: RangedNumber;
  readonly tau: RangedNumber;
  readonly noiseS: RangedNumber;
}

/** 批准文件里一条值的形状（只取本文件用得上的字段；其余字段原样保留在文件里供人读）。 */
interface MemoryValueEntry {
  readonly id: string;
  readonly range?: { readonly low?: unknown; readonly high?: unknown };
  readonly point?: unknown;
  readonly pointBasis?: unknown;
}

/** 批准文件的形状（`values` 是本单读的全部）。 */
export interface MemoryApprovedFile {
  readonly values: readonly MemoryValueEntry[];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** 取一条登记的 `{low, high}`；缺任一或非有限数 ⇒ `null`（由调用方**指名**记缺）。 */
function rangeOf(entry: MemoryValueEntry | undefined): TeamRange | null {
  const low = entry?.range?.low;
  const high = entry?.range?.high;
  if (!isFiniteNumber(low) || !isFiniteNumber(high)) return null;
  return { low, high };
}

/** 取 `range` ＋ `point` ＋ `pointBasis`（三样缺一 ⇒ `null`）。 */
function rangedNumber(entry: MemoryValueEntry | undefined): RangedNumber | null {
  const range = rangeOf(entry);
  if (range === null || entry === undefined) return null;
  const point = entry.point;
  const basis = entry.pointBasis;
  if (!isFiniteNumber(point) || typeof basis !== 'string' || basis.length === 0) return null;
  return { range, point, pointBasis: basis };
}

/** 取 `point` 为对象的三参（`mem.forgetting_curve`）。 */
function curveOf(entry: MemoryValueEntry | undefined): ForgettingCurve | null {
  const point = entry?.point;
  if (typeof point !== 'object' || point === null) return null;
  const record = point as Record<string, unknown>;
  const fMax = record['fMax'];
  const tStarSeconds = record['tStarSeconds'];
  const alpha = record['alpha'];
  if (!isFiniteNumber(fMax) || !isFiniteNumber(tStarSeconds) || !isFiniteNumber(alpha)) return null;
  const mapping = (entry as { readonly mapping?: Record<string, unknown> }).mapping;
  const basis = typeof mapping?.['曲线缓'] === 'string' ? String(mapping['曲线缓']) : '';
  return { fMax, tStarSeconds, alpha, basis };
}

/**
 * 把记忆数值层已批默认聚合成配置。
 * ⚠️ **任一项缺失即 `undetermined`**（逐个指名，**不给默认值**）。
 * ★ 全部取到后才返回 ⇒ 返回里**没有任何 `?? 0` 兜底**（缺项时早退，不拿 0 顶）。
 */export function buildApprovedMemoryConfig(file: MemoryApprovedFile): Resolved<ApprovedMemoryConfig> {
  const byId = new Map<string, MemoryValueEntry>();
  for (const value of file.values) byId.set(value.id, value);
  const missing: string[] = [];

  const curve = curveOf(byId.get('mem.forgetting_curve'));
  const eta = rangedNumber(byId.get('mem.consolidation_retrieval_eta'));
  const aMin = rangedNumber(byId.get('mem.initial_activation.A_min'));
  const span = rangedNumber(byId.get('mem.initial_activation.span'));
  const tau = rangedNumber(byId.get('mem.retrieval_threshold_tau'));
  const noiseS = rangedNumber(byId.get('mem.retrieval_noise_s'));
  const capMonotonicity = byId.get('mem.cap.monotonicity');
  const capScope = byId.get('mem.custom-forgetting.cap-scope');
  const encoding = byId.get('mem.encoding_weight');

  if (curve === null) missing.push('mem.forgetting_curve(point.fMax/tStarSeconds/alpha)');
  if (eta === null) missing.push('mem.consolidation_retrieval_eta(range/point/pointBasis)');
  if (aMin === null) missing.push('mem.initial_activation.A_min(range/point/pointBasis)');
  if (span === null) missing.push('mem.initial_activation.span(range/point/pointBasis)');
  if (tau === null) missing.push('mem.retrieval_threshold_tau(range/point/pointBasis)');
  if (noiseS === null) missing.push('mem.retrieval_noise_s(range/point/pointBasis)');
  if (capMonotonicity === undefined) missing.push('mem.cap.monotonicity');
  if (capScope === undefined) missing.push('mem.custom-forgetting.cap-scope');
  if (encoding === undefined) missing.push('mem.encoding_weight');

  if (
    missing.length > 0 || curve === null || eta === null || aMin === null
    || span === null || tau === null || noiseS === null
  ) {
    return undeterminedBecause<ApprovedMemoryConfig>(`记忆数值层已批默认缺项:${missing.join(', ')}`);
  }

  return {
    status: 'resolved',
    value: {
      capMonotonicity: '只降不升',
      curve,
      eta,
      capScope: '只夹下降量',
      encodingWeight: '三者取最小',
      aMin,
      span,
      tau,
      noiseS,
    },
  };
}

/**
 * **PO-20 接线件**：把 `τ`／`s`／`A_min`／`span` 四值**经团队区间闸**编译成产品可用的四个数（`{id, value}`）。
 *
 * 口径（**不新裁数值**）：
 * - 四区间＝团队登记（`mem-approved.ts` 的 `ApprovedMemoryConfig` 内 `range`），**本函数不写任何数值**；
 * - 取用值＝批准文件的 `point`（`RangedNumber.point`）⇒ **越出登记区间即 `undetermined`**（含 `point ∉ range` 的坏批准件）；
 * - 缺件（`buildApprovedMemoryConfig` 已给 `undetermined`）**原样透传**，不代取、不兜底。
 */
export interface CompiledMemoryNumerics {
  readonly tau: number;
  readonly noiseS: number;
  readonly aMin: number;
  readonly span: number;
  readonly source: 'app/data/approved-values-memory.json';
  readonly ids: readonly { readonly id: string; readonly value: number; readonly range: TeamRange }[];
}

export function compileMemoryNumerics(config: ApprovedMemoryConfig): Resolved<CompiledMemoryNumerics> {
  const rows = [
    { id: 'mem.retrieval_threshold_tau', ranged: config.tau },
    { id: 'mem.retrieval_noise_s', ranged: config.noiseS },
    { id: 'mem.initial_activation.A_min', ranged: config.aMin },
    { id: 'mem.initial_activation.span', ranged: config.span },
  ];
  const bad = rows.filter((row) => !inTeamRange(row.ranged.point, row.ranged.range));
  if (bad.length > 0) {
    return undeterminedBecause<CompiledMemoryNumerics>(
      `批准值越出团队区间：${bad
        .map((row) => `${row.id} point=${String(row.ranged.point)} ∉ [${String(row.ranged.range.low)}, ${String(row.ranged.range.high)}]`)
        .join('；')}`,
    );
  }
  const ids = rows.map((row) => ({ id: row.id, value: row.ranged.point, range: row.ranged.range }));
  return {
    status: 'resolved',
    value: { tau: config.tau.point, noiseS: config.noiseS.point, aMin: config.aMin.point, span: config.span.point, source: 'app/data/approved-values-memory.json', ids },
  };
}
