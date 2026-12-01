/**
 * core/numeric/rounding.ts —— **整数语义:延迟舍入**(L-55 默认口径)
 *
 * 出处:Lead 已采纳惯例 **L-55** —— 定点/整数**采用延迟舍入为默认**:
 * **保护位累加、输出时量化一次**;且**实现必须在产出中声明所用整数语义**。
 *
 * ⇒ 本文件导出 `INTEGER_SEMANTICS` / `INTEGER_SEMANTICS_NOTE`,凡产出整数结果的模块都应带上它。
 */
/** 本实现所用的整数语义(声明口径,L-55)。 */
export declare const INTEGER_SEMANTICS = "delayed-rounding";
/** 语义说明(逐字用于产出与报告)。 */
export declare const INTEGER_SEMANTICS_NOTE = "\u4FDD\u62A4\u4F4D\u7D2F\u52A0\u3001\u8F93\u51FA\u65F6\u91CF\u5316\u4E00\u6B21(\u5EF6\u8FDF\u820D\u5165)";
/** 十进制 → 定点(四舍五入到最近的可表示格;用 `Math.round` 保持确定性)。 */
export declare function toFixed(value: number, scale: bigint): bigint;
/** 定点 → 十进制(量化一次)。 */
export declare function fromFixed(value: bigint, scale: bigint): number;
/** **延迟舍入**:全程**不量化**(保护位累加),到输出时量化**一次**。 */
export declare function delayedSum(values: readonly number[], scale: bigint): {
    readonly raw: bigint;
    readonly quantized: bigint;
};
/** **即时舍入**:逐项量化后再相加(用于说明两种语义结果不同)。 */
export declare function immediateSum(values: readonly number[], scale: bigint): bigint;
/**
 * 相对偏差(用于「覆盖范围内最大相对偏差」判据 —— L-55 的口径措辞)。
 * 参考值为 0 时退回绝对差。
 */
export declare function maxRelativeDeviation(actual: readonly number[], reference: readonly number[]): number;
