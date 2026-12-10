/**
 * core/numeric/rounding.ts —— **整数语义:延迟舍入**(L-55 默认口径)
 *
 * 出处:Lead 已采纳惯例 **L-55** —— 定点/整数**采用延迟舍入为默认**:
 * **保护位累加、输出时量化一次**;且**实现必须在产出中声明所用整数语义**。
 *
 * ⇒ 本文件导出 `INTEGER_SEMANTICS` / `INTEGER_SEMANTICS_NOTE`,凡产出整数结果的模块都应带上它。
 */

/** 本实现所用的整数语义(声明口径,L-55)。 */
export const INTEGER_SEMANTICS = 'delayed-rounding';

/** 语义说明(逐字用于产出与报告)。 */
export const INTEGER_SEMANTICS_NOTE = '保护位累加、输出时量化一次(延迟舍入)';

/** 十进制 → 定点(四舍五入到最近的可表示格;用 `Math.round` 保持确定性)。 */
export function toFixed(value: number, scale: bigint): bigint {
  return BigInt(Math.round(value * Number(scale)));
}

/** 定点 → 十进制(量化一次)。 */
export function fromFixed(value: bigint, scale: bigint): number {
  return Number(value) / Number(scale);
}

/** **延迟舍入**:全程**不量化**(保护位累加),到输出时量化**一次**。 */
export function delayedSum(values: readonly number[], scale: bigint): { readonly raw: bigint; readonly quantized: bigint } {
  let exact = 0;
  for (const value of values) {
    exact += value;
  }
  const quantized = toFixed(exact, scale);
  return { raw: quantized, quantized };
}

/** **即时舍入**:逐项量化后再相加(用于说明两种语义结果不同)。 */
export function immediateSum(values: readonly number[], scale: bigint): bigint {
  let sum = 0n;
  for (const value of values) {
    sum += toFixed(value, scale);
  }
  return sum;
}

/**
 * 相对偏差(用于「覆盖范围内最大相对偏差」判据 —— L-55 的口径措辞)。
 * 参考值为 0 时退回绝对差。
 */
export function maxRelativeDeviation(actual: readonly number[], reference: readonly number[]): number {
  let worst = 0;
  for (let index = 0; index < Math.max(actual.length, reference.length); index += 1) {
    const a = actual[index] ?? 0;
    const r = reference[index] ?? 0;
    const scale = Math.abs(r);
    worst = Math.max(worst, scale === 0 ? Math.abs(a - r) : Math.abs(a - r) / scale);
  }
  return worst;
}
