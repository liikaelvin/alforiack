/**
 * core/expression/cuts.ts —— **档位切点的唯一装载口**（run R22）
 *
 * ## 为什么要有这一件
 * 改前「档」有两把尺：
 * ```
 * 第一族（renderMatrix 的九档判定）  band-table.ts:BAND_CUTS = [0.15,0.35,0.41,0.47,0.53,0.59,0.65,0.85]
 *                                    ＝ spec §三 的旧 0.5 等宽切点（手写常量）
 * 第二族（趋近／疏离／接纳／舒缓）     family2.ts:F2_CUTS ← `app/data/expression.json` 的 `cuts.dims`
 *                                    ＝ R16 拟合版（逐维 Beta 矩估计的 1/9…8/9 分位）
 * ```
 * 于是同一个值在两族里能落两个档（R22 派单一：「切点用错」）。本件把**两族的切点并到同一份数据件**：
 * `state-matrix.ts`（第一族）与 `family2.ts:cutBandOf`（第二族）都从这里取，代码里**不再有第二个切点数组**。
 *
 * ## 数据件与切法
 * - 来源：`app/data/expression.json` → `cuts.method`（现为 `beta-moments-quantile-all-dims`）、
 *   `cuts.sampleRounds`、`cuts.temporary`、`cuts.dims.<dim>.cuts`（8 个切点，左闭右开，1.00 属档9）；
 * - 出处与逐维参数见 `app/reports/REVIEW-R16-fit.md`、`_tmp/r16/cuts2.md`。
 *
 * ## 纪律
 * - **缺键／形状不对／非 [0,1]／非递减 ⇒ 装载即抛**：不回车到旧的 0.5 等宽那套默认值；
 * - 本件零时钟、零随机；同数据件逐字同结果（导入期读一次）。
 */

import { readFileSync } from 'node:fs';

import { EMOTION10, type Emotion10Dim } from '../emotion10.js';
import type { Band } from './band-table.js';

/** 切点数据件（相对工作区根；与 `state-matrix` 读 `resting.tol`、`family2` 读 `family2` 段同一份文件）。 */
export const CUTS_SOURCE = 'app/data/expression.json';

/** 档数（9；切点 8 个）。 */
const BAND_COUNT = 9;

/** 装载结果（逐维切点 ＋ 切法读数）。 */
export interface CutTable {
  /** 逐维 8 个切点（左闭右开）。 */
  readonly cuts: Readonly<Record<Emotion10Dim, readonly number[]>>;
  /** 整块切法名（数据件 `cuts.method`；缺 ⇒ `unknown`）。 */
  readonly method: string;
  /** 样本轮数（数据件 `cuts.sampleRounds`；缺 ⇒ `null`）。 */
  readonly sampleRounds: number | null;
  /** 是否临时表（数据件 `cuts.temporary === true`）。 */
  readonly temporary: boolean;
}

function fail(where: string, why: string): never {
  throw new Error(`cuts：${CUTS_SOURCE} 的 ${where} ${why}（档位切点只许由数据件给，代码不写默认值）`);
}

function needCuts(value: unknown, where: string): readonly number[] {
  if (!Array.isArray(value) || value.length !== BAND_COUNT - 1) {
    fail(where, `必须是长度 ${BAND_COUNT - 1} 的切点数组，实得 ${JSON.stringify(value) ?? 'undefined'}`);
  }
  const cuts = value.map((v, i) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) {
      fail(`${where}[${i}]`, `必须是 [0,1] 内的有限数，实得 ${JSON.stringify(v) ?? 'undefined'}`);
    }
    return v;
  });
  for (let i = 1; i < cuts.length; i += 1) {
    if ((cuts[i] as number) < (cuts[i - 1] as number)) fail(where, `切点必须非递减（同值＝相邻档宽 0，允许），实得 ${JSON.stringify(cuts)}`);
  }
  return cuts;
}

function load(): CutTable {
  const raw: unknown = JSON.parse(readFileSync(CUTS_SOURCE, 'utf8').replace(/^\uFEFF/u, ''));
  if (raw === null || typeof raw !== 'object') fail('根', '不是对象');
  const cutsBag = (raw as Record<string, unknown>).cuts;
  if (cutsBag === null || typeof cutsBag !== 'object') fail('cuts', '整段缺省');
  const bag = cutsBag as Record<string, unknown>;
  const dimsNode = bag.dims;
  if (dimsNode === null || typeof dimsNode !== 'object') fail('cuts.dims', '缺省（十维必须都有切点）');

  const cuts: Record<Emotion10Dim, readonly number[]> = {} as Record<Emotion10Dim, readonly number[]>;
  for (const dim of EMOTION10) {
    const entry = (dimsNode as Record<string, unknown>)[dim];
    if (entry === null || typeof entry !== 'object') fail(`cuts.dims.${dim}`, '缺省（十维必须都有切点）');
    cuts[dim] = needCuts((entry as Record<string, unknown>).cuts, `cuts.dims.${dim}.cuts`);
  }
  const method = typeof bag.method === 'string' ? bag.method : 'unknown';
  const sampleRounds = typeof bag.sampleRounds === 'number' && Number.isInteger(bag.sampleRounds) && bag.sampleRounds >= 0
    ? bag.sampleRounds : null;
  return Object.freeze({ cuts: Object.freeze(cuts), method, sampleRounds, temporary: bag.temporary === true });
}

/** 装载一次（导入期；只读）。 */
export const CUT_TABLE: CutTable = load();

/** 逐维切点（读数与报告用；**不许在别处再写一份数组**）。 */
export const CUTS: Readonly<Record<Emotion10Dim, readonly number[]>> = CUT_TABLE.cuts;

/** 取某维切点（缺键即抛；装载期已保证齐十维，这里是第二道）。 */
export function cutsOf(dim: Emotion10Dim): readonly number[] {
  const cuts = CUTS[dim];
  if (cuts === undefined) fail(`cuts.dims.${dim}`, '缺省（十维必须都有切点）');
  return cuts;
}

/**
 * 某维某值 → 档（1–9，左闭右开，1.00 属档9）。
 *
 * 走法与 `family2.ts:cutBandOf` 逐字相同：从最高切点往下找第一个 `值 ≥ 切点`，落在它后面那一档；
 * 切点可重复（同值样本并列）时取**最高的那个同值切点**之后的档。
 * 非有限数或越出 [0,1] ⇒ 抛（本件不替调用方猜档）。
 */
export function bandOfDim(dim: Emotion10Dim, value: number): Band {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`cuts：档位算不出——dim=${dim} 值不是有限数：${JSON.stringify(value) ?? 'undefined'}`);
  }
  if (value < 0 || value > 1) throw new Error(`cuts：档位算不出——dim=${dim} 值越出 [0,1]：${value}`);
  const cuts = cutsOf(dim);
  for (let i = cuts.length - 1; i >= 0; i -= 1) if (value >= (cuts[i] as number)) return (i + 2) as Band;
  return 1;
}
