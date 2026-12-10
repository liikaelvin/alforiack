/**
 * core/numeric/distance.ts —— **距离与量纲**(L-55 默认口径)
 *
 * 出处:Lead 已采纳惯例 **L-55** —— 距离默认 **欧氏 ＋ z-score 标准化**;
 * 且 **原型必须与样本同变换**(硬要求)。
 *
 * ⇒ 本文件**不提供**「拿两个已各自变换过的向量来比距离」这种接口:
 *   唯一的距离入口是 `sandboxDistance(sample, prototype)`,**同一次拟合**同时变换两者。
 */

import { undeterminedBecause } from './undetermined.js';
import { AFFECTION_DIMENSIONS } from './affection-impact.js';
import type { Resolved } from '../../types/numeric.js';

/** z-score 的拟合结果(均值 / 标准差)。 */
export interface Standardizer {
  readonly mean: readonly number[];
  readonly std: readonly number[];
}

function dimensionCount(vectors: readonly (readonly number[])[]): number {
  return vectors.length === 0 ? 0 : vectors[0].length;
}

/**
 * 用**同一批样本**拟合 z-score(总体标准差)。
 * 标准差为 0 的维度 ⇒ 分母取 1(该维在变换后恒为 0;**不引入任何数值默认值**)。
 */
export function fitStandardizer(samples: readonly (readonly number[])[]): Resolved<Standardizer> {
  if (samples.length === 0) {
    return undeterminedBecause<Standardizer>('拟合 z-score 需要至少一个样本(0 个样本 ⇒ 拒绝,不做默认变换)');
  }
  const dims = dimensionCount(samples);
  const mean: number[] = [];
  const std: number[] = [];
  for (let d = 0; d < dims; d += 1) {
    const column = samples.map((row) => row[d] ?? 0);
    const mu = column.reduce((acc, value) => acc + value, 0) / column.length;
    const variance = column.reduce((acc, value) => acc + (value - mu) ** 2, 0) / column.length;
    mean.push(mu);
    std.push(Math.sqrt(variance) === 0 ? 1 : Math.sqrt(variance));
  }
  return { status: 'resolved', value: { mean, std } };
}

/** 按给定统计量做 z-score 变换(样本与原型**必须用同一份**统计量)。 */
export function transform(vector: readonly number[], standardizer: Standardizer): readonly number[] {
  return vector.map((value, d) => (value - (standardizer.mean[d] ?? 0)) / (standardizer.std[d] ?? 1));
}

/** 欧氏距离。 */
export function euclidean(left: readonly number[], right: readonly number[]): number {
  let sum = 0;
  const dims = Math.max(left.length, right.length);
  for (let d = 0; d < dims; d += 1) {
    sum += ((left[d] ?? 0) - (right[d] ?? 0)) ** 2;
  }
  return Math.sqrt(sum);
}

/**
 * **唯一入口**:在**样本**上拟合 z-score,并用**同一份**统计量同时变换样本与原型,再取欧氏距离。
 * ⇒ 结构上保证「原型与样本同变换」(L-55 硬要求)。
 */
export function sameTransformDistance(
  sample: readonly number[],
  prototype: readonly number[],
  fitOn: readonly (readonly number[])[],
): Resolved<{ readonly distance: number; readonly standardizer: Standardizer }> {
  const fitted = fitStandardizer(fitOn);
  if (fitted.status === 'undetermined') {
    return undeterminedBecause<{ distance: number; standardizer: Standardizer }>(fitted.reason);
  }
  const standardizedSample = transform(sample, fitted.value);
  const standardizedPrototype = transform(prototype, fitted.value);
  return {
    status: 'resolved',
    value: { distance: euclidean(standardizedSample, standardizedPrototype), standardizer: fitted.value },
  };
}

// ───────────────────────── 第五对（趋近／疏离）＝只由感情六维映射 ─────────────────────────
/** 映射表数据件：`app/data/resting-weights.json` 的 `emo_approach`／`emo_distance` 两行（逐条带 `basis`）。 */
export const FIFTH_PAIR_ROWS_FILE = 'app/data/resting-weights.json';
export const FIFTH_PAIR_IDS = ['emo_approach', 'emo_distance'] as const;
/** 一条载荷：`column`＝感情维 id，`w`＝系数，`role`＝主项／修正项，`basis`＝`team/spec-resting-weights.md` §2 依据标签。 */
export interface FifthPairTerm { readonly column: string; readonly w: number; readonly role: 'main' | 'correction'; readonly basis: readonly string[] }
export interface FifthPairRow { readonly d: string; readonly terms: readonly FifthPairTerm[] }
export interface FifthPairMapping { readonly approach: number; readonly distance: number; readonly gaps: readonly string[] }

/** 读两行映射表**入参**（已解析对象／文件原文由装配层给）；缺行 ⇒ 抛（不代拟）。
 *  D1：本件**不再自己读盘** —— 旧行为是模块级 `const FIFTH_PAIR_ROWS = loadFifthPairRows()`（import 期 IO），
 *  现已删除：谁要这两行，谁把行递进来（`parseFifthPairRows` 只做**形状与缺行**校验，不碰 fs）。 */
export function parseFifthPairRows(raw: unknown): readonly FifthPairRow[] {
  const table = raw as { readonly rows?: readonly FifthPairRow[] } | null;
  const all = table?.rows;
  if (!Array.isArray(all)) throw new Error(`第五对映射：${FIFTH_PAIR_ROWS_FILE} 缺 rows 数组（不代拟）`);
  const rows = all.filter((row) => (FIFTH_PAIR_IDS as readonly string[]).includes(row.d));
  for (const id of FIFTH_PAIR_IDS) if (!rows.some((row) => row.d === id)) throw new Error(`第五对映射：${FIFTH_PAIR_ROWS_FILE} 缺「${id}」行（不代拟）`);
  return rows;
}

/** 文件**原文** → 两行（去 BOM、解析、再按 `parseFifthPairRows` 校验）。**纯函数**：不读盘。 */
export function readFifthPairRows(text: string): readonly FifthPairRow[] {
  return parseFifthPairRows(JSON.parse(text.replace(/^\uFEFF/u, '')) as unknown);
}

/** 感情六维 → 第五对。`t=(x−min)/(max−min)`（RW-6）；`T_m=t_m(w_m>0)｜1−t_m`；
 *  `s=clamp(|w_m|·T_m·(1+Σ_k (w_k/|w_m|)(2t_k−1)),0,1)`（RW-11）。本件只搬数据件系数，不设数值。
 *  `参数清单` §3.1 #4 的「喜悦／恐惧」两输入**不进本映射**：本步只由感情六维映射（不经评价、不读 `emo_*`）。
 *  `rows`＝`resting-weights.json` 的 `emo_approach`／`emo_distance` 两行（**必给**，由装配层注入）。 */
export function mapFifthPair(
  affection: Readonly<Record<string, number>>,
  bounds: Readonly<Record<string, readonly [number, number]>>,
  rows: readonly FifthPairRow[],
): FifthPairMapping {
  const t: Record<string, number> = {};
  for (const id of AFFECTION_DIMENSIONS) {
    const value = affection[id], range = bounds[id];
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`第五对映射：感情维「${id}」缺值（不代拟）`);
    if (range === undefined || !(range[1] > range[0])) throw new Error(`第五对映射：感情维「${id}」缺区间或区间非法（不代拟）`);
    t[id] = Math.min(1, Math.max(0, (value - range[0]) / (range[1] - range[0])));
  }
  const slot = (column: string): number => { const value = t[column]; if (value === undefined) throw new Error(`第五对映射：映射表列「${column}」不在感情六维内（结构不符）`); return value; };
  const out: Record<string, number> = {};
  for (const row of rows) {
    const main = row.terms.find((term) => term.role === 'main');
    if (main === undefined) throw new Error(`第五对映射：「${row.d}」无 role=main（RW-10）`);
    let factor = 1;
    for (const term of row.terms) if (term !== main) factor += (term.w / Math.abs(main.w)) * (2 * slot(term.column) - 1);
    out[row.d] = Math.min(1, Math.max(0, Math.abs(main.w) * (main.w > 0 ? slot(main.column) : 1 - slot(main.column)) * factor));
  }
  const unused = AFFECTION_DIMENSIONS.filter((id) => !rows.some((row) => row.terms.some((term) => term.column === id)));
  const gaps = unused.length === 0 ? [] : [`映射表未载荷：${unused.join('／')}（方向未载 ⇒ 不参与，不补 0 权重）`];
  return { approach: out['emo_approach'] as number, distance: out['emo_distance'] as number, gaps };
}
