/**
 * core/numeric/bias.ts —— **评价偏见**(式子已载,权重各元留空)
 *
 * 出处:`team/spec-stage3.md` §3 第 13 项:
 * - **式子已载**:`bias_d = Σ_i (aff_i − aff_i基础值) × w_{d,i}`,`appr'_d = clamp(...)`;
 * - **维度已载 = 6 × 6** ⇒ 口径裁定 **L-39**;
 * - ⚠️ **各元留空**:`w` 的**每个元素都是未定输入**(`appr.bias_w`)——
 *   **本文件不含任何权重数值,也不含任何默认值**;
 * - 钳制界同样未载(`appr.bias_clamp_bounds`)。
 *
 * ★ 「哪个 `d` 对哪个 `i`」被登记为结构缺口且库内两处口径冲突(spec §3 第 13 项)
 *   ⇒ 本文件**只按 6×6 的矩阵形状**落地,**不对敏感结构做任何假设**。
 */
import type { Resolved } from '../../types/numeric.js';
/** 权重矩阵的一格:**留空**用 `null` / `undefined` 表示(**不是** 0)。 */
export type WeightEntry = number | null | undefined;
/** 评价偏见矩阵的口径:**6 × 6**(L-39)。 */
export declare const BIAS_DIMENSION_COUNT = 6;
export interface BiasInputs {
    /** 感情各维当前值(长度应为 6)。 */
    readonly aff: readonly number[];
    /** 感情各维**基础值**(长度应为 6)。 */
    readonly affBase: readonly number[];
    /** 权重矩阵(6 × 6;各元可留空)。 */
    readonly w: readonly (readonly WeightEntry[])[] | null | undefined;
    /** 被评价的那一维 `d`(0 起)。 */
    readonly d: number;
    /** 钳制界(未定输入)。 */
    readonly bounds: readonly [number, number] | null | undefined;
    /** 钳制前的评价基线值。 */
    readonly apprBase: number;
}
/** 单维偏置:`bias_d = Σ_i (aff_i − aff_i基础值) × w_{d,i}`;任一元留空 ⇒ 整体未定。 */
export declare function biasForDimension(inputs: BiasInputs): Resolved<number>;
/** `appr'_d = clamp(基线 + bias_d)`;钳制界未定 ⇒ 未定。 */
export declare function appraiseWithBias(inputs: BiasInputs): Resolved<number>;
