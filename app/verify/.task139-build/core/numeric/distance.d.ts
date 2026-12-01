/**
 * core/numeric/distance.ts —— **距离与量纲**(L-55 默认口径)
 *
 * 出处:Lead 已采纳惯例 **L-55** —— 距离默认 **欧氏 ＋ z-score 标准化**;
 * 且 **原型必须与样本同变换**(硬要求)。
 *
 * ⇒ 本文件**不提供**「拿两个已各自变换过的向量来比距离」这种接口:
 *   唯一的距离入口是 `sandboxDistance(sample, prototype)`,**同一次拟合**同时变换两者。
 */
import type { Resolved } from '../../types/numeric.js';
/** z-score 的拟合结果(均值 / 标准差)。 */
export interface Standardizer {
    readonly mean: readonly number[];
    readonly std: readonly number[];
}
/**
 * 用**同一批样本**拟合 z-score(总体标准差)。
 * 标准差为 0 的维度 ⇒ 分母取 1(该维在变换后恒为 0;**不引入任何数值默认值**)。
 */
export declare function fitStandardizer(samples: readonly (readonly number[])[]): Resolved<Standardizer>;
/** 按给定统计量做 z-score 变换(样本与原型**必须用同一份**统计量)。 */
export declare function transform(vector: readonly number[], standardizer: Standardizer): readonly number[];
/** 欧氏距离。 */
export declare function euclidean(left: readonly number[], right: readonly number[]): number;
/**
 * **唯一入口**:在**样本**上拟合 z-score,并用**同一份**统计量同时变换样本与原型,再取欧氏距离。
 * ⇒ 结构上保证「原型与样本同变换」(L-55 硬要求)。
 */
export declare function sameTransformDistance(sample: readonly number[], prototype: readonly number[], fitOn: readonly (readonly number[])[]): Resolved<{
    readonly distance: number;
    readonly standardizer: Standardizer;
}>;
