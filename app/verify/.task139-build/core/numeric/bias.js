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
import { resolved, undetermined, undeterminedBecause, undeterminedWithReason } from './undetermined.js';
/** 评价偏见矩阵的口径:**6 × 6**(L-39)。 */
export const BIAS_DIMENSION_COUNT = 6;
/** 形状检查:6 × 6(L-39);形状不对 ⇒ 未定并说明。 */
function checkShape(w) {
    if (w === null || w === undefined) {
        return '权重矩阵 w 未提供';
    }
    if (w.length !== BIAS_DIMENSION_COUNT) {
        return `权重矩阵行数应为 ${BIAS_DIMENSION_COUNT}(L-39),实际 ${w.length}`;
    }
    for (const row of w) {
        if (row.length !== BIAS_DIMENSION_COUNT) {
            return `权重矩阵列数应为 ${BIAS_DIMENSION_COUNT}(L-39),实际 ${row.length}`;
        }
    }
    return null;
}
/** 单维偏置:`bias_d = Σ_i (aff_i − aff_i基础值) × w_{d,i}`;任一元留空 ⇒ 整体未定。 */
export function biasForDimension(inputs) {
    const shapeProblem = checkShape(inputs.w);
    if (shapeProblem !== null) {
        return undeterminedBecause(`${shapeProblem}(口径:L-39 裁为 6×6)`);
    }
    if (inputs.aff.length !== BIAS_DIMENSION_COUNT || inputs.affBase.length !== BIAS_DIMENSION_COUNT) {
        return undeterminedBecause(`感情向量长度应为 ${BIAS_DIMENSION_COUNT},实际 aff=${inputs.aff.length} / affBase=${inputs.affBase.length}`);
    }
    const row = inputs.w === null || inputs.w === undefined ? undefined : inputs.w[inputs.d];
    if (row === undefined) {
        return undeterminedBecause(`被评价维 d=${inputs.d} 越界`);
    }
    let sum = 0;
    for (let i = 0; i < BIAS_DIMENSION_COUNT; i += 1) {
        const weight = row[i];
        if (weight === null || weight === undefined) {
            return undetermined('appr.bias_w');
        }
        const aff = inputs.aff[i];
        const base = inputs.affBase[i];
        if (aff === undefined || base === undefined) {
            return undeterminedBecause(`感情维 i=${i} 缺值`);
        }
        sum += (aff - base) * weight;
    }
    return resolved(sum);
}
/** `appr'_d = clamp(基线 + bias_d)`;钳制界未定 ⇒ 未定。 */
export function appraiseWithBias(inputs) {
    const bias = biasForDimension(inputs);
    if (bias.status === 'undetermined') {
        return undeterminedWithReason(bias.reason);
    }
    const bounds = inputs.bounds;
    if (bounds === null || bounds === undefined || bounds.length !== 2) {
        return undetermined('appr.bias_clamp_bounds');
    }
    const [low, high] = bounds;
    return resolved(Math.min(Math.max(inputs.apprBase + bias.value, low), high));
}
