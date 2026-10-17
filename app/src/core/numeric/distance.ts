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
