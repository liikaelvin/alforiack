/**
 * core/connect/offset.ts —— **`Q-004＝A` 换算规则**(方向／强度／置信 → 偏移)
 *
 * ## 规则本体(出处:`team/values-proposal-g012.md` §3 第 1／2／3／4／6 条;批准:`Q-004＝A`)
 * - **方向符号**取自 `direction`(§3 第 1 条);
 * - **量级单调于 `strength`**(§3 第 2 条);
 * - **`offset` 落在该量的值域内**(§3 第 3 条;值域出处＝`变量列表` 值域列);
 * - **`confidence ∈ [0,1]` 作可信度乘子**(§3 第 4 条);
 * - **纯拍式**:`offset = 符号 × k × strength × confidence`,`k ＝ 量程上限 / 2`(§3 第 6 条;**Q-004＝A 已批**)。
 *
 * ## 常量纪律
 * ★ 本文件**只有一个除法**`rangeUpper / 2`(即"量程上限的一半",**已获批**);
 *   **不出现任何其它自定常数**(无 0.5／无经验系数／无阈值);`rangeUpper` 一律由**带来源的输入**给。
 */

/** 证据的方向(符号来源)。 */
export type EvidenceDirection = -1 | 0 | 1;

/** 一条证据的换算输入。 */
export interface OffsetInputs {
  readonly direction: EvidenceDirection;
  /** 强度(`0..1`;量级来源)。 */
  readonly strength: number;
  /** 置信(`0..1`;可信度乘子)。 */
  readonly confidence: number;
}

/** **值域的权威来源**(必须带出处 ⇒ 不许自定)。 */
export interface RangeAuthority {
  readonly parameterId: string;
  /** 量程上限(绝对值意义上的上端;出自 `变量列表` 值域列)。 */
  readonly rangeUpper: number;
  /** 出处(逐字;如「变量列表 值域列(情绪十维 0–1)」)。 */
  readonly rangeSource: string;
}

/** **`k` ＝ 量程上限 / 2**(`Q-004＝A` 已批;唯一除数)。 */
export function kFor(range: RangeAuthority): number {
  if (!(range.rangeUpper > 0)) {
    throw new Error(`量程上限必须为正,收到 ${String(range.rangeUpper)}(值域来源:${range.rangeSource})`);
  }
  return range.rangeUpper / 2;
}

/** 把偏移钳制在值域内(§3 第 3 条:**不得突破**)。 */
export function clampToRange(value: number, range: RangeAuthority): number {
  if (value > range.rangeUpper) return range.rangeUpper;
  if (value < -range.rangeUpper) return -range.rangeUpper;
  return value;
}

/**
 * **换算**:`offset = 符号 × k × strength × confidence`,并钳制到值域内。
 * ⇒ 方向决定符号;强度决定量级(单调);置信作乘子(越低越小,可为 0);**不突破值域**。
 */
export function offsetOf(inputs: OffsetInputs, range: RangeAuthority): number {
  const sign = inputs.direction;
  const magnitude = kFor(range) * inputs.strength * inputs.confidence;
  return clampToRange(sign * magnitude, range);
}

/** 规则出处(逐字;供产出引用与可定位核对)。 */
export const Q004_RULE_SOURCE = {
  rule: 'values-proposal-g012 §3 第 6 条:offset = 符号 × k × strength × confidence',
  k: 'values-proposal-g012 §3 第 6 条:k ＝ 单条的量程上限 / 2',
  approval: 'Q-004＝A(所有者已批:采用线性式,k 为量程上限的一半)',
  semantics: 'g012 §3 第 1/2/3/4 条:符号取 direction／量级单调于 strength／offset 在值域内／confidence 作可信度乘子',
} as const;
