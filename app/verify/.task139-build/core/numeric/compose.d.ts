/**
 * core/numeric/compose.ts —— **合成与派生**(已载公式)
 *
 * 出处:`team/spec-stage3.md` §3:
 * - 第 8 项 **依恋安全** `(1−anx)(1−avo)` —— ✅ 已载(乘积型);
 * - 第 11 项 **合成** `final = clamp(基线 + Σ 染色)` —— ✅ 已载;
 *   ★ 硬顺序:**先合成维度,再派生**(钳制顺序须守)。
 *
 * 未载:钳制界的具体值(`compose.clamp_bounds`)⇒ 未传则**未定**。
 */
import type { Resolved } from '../../types/numeric.js';
/** 依恋安全度:`(1 − anx)(1 − avo)`(**已载公式**;输入由调用方给)。 */
export declare function attachmentSecurity(anxious: number, avoidant: number): number;
/** 合成一个维度:`clamp(基线 + Σ 染色)`。 */
export interface ComposeInputs {
    /** 基线值。 */
    readonly baseline: number;
    /** 染色项(各来源,顺序即加法顺序 —— 浮点加法**不可交换**,故顺序固定)。 */
    readonly stains: readonly number[];
    /** 钳制界(未定输入)。 */
    readonly bounds: readonly [number, number] | null | undefined;
}
/** `clamp(基线 + Σ 染色)`;钳制界未定 ⇒ `undetermined`。 */
export declare function composeDimension(inputs: ComposeInputs): Resolved<number>;
/**
 * **先合成维度,再派生**(spec §3 第 11 项的硬顺序)。
 * 派生步骤由调用方以函数传入 —— 本函数只**保证顺序**:合成结果作为派生的唯一输入。
 */
export declare function composeThenDerive<T>(inputs: ComposeInputs, derive: (composed: number) => T): Resolved<T>;
