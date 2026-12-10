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

import { requireNumber, resolved, undetermined, undeterminedWithReason } from './undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 依恋安全度:`(1 − anx)(1 − avo)`(**已载公式**;输入由调用方给)。 */
export function attachmentSecurity(anxious: number, avoidant: number): number {
  return (1 - anxious) * (1 - avoidant);
}

/** 合成一个维度:`clamp(基线 + Σ 染色)`。 */
export interface ComposeInputs {
  /** 基线值。 */
  readonly baseline: number;
  /** 染色项(各来源,顺序即加法顺序 —— 浮点加法**不可交换**,故顺序固定)。 */
  readonly stains: readonly number[];
  /** 钳制界(未定输入)。 */
  readonly bounds: readonly [number, number] | null | undefined;
}

/** 把 `clamp` 的界当**未定输入**检查。 */
function resolveBounds(bounds: readonly [number, number] | null | undefined): Resolved<readonly [number, number]> {
  if (bounds === null || bounds === undefined || bounds.length !== 2) {
    return undetermined<readonly [number, number]>('compose.clamp_bounds');
  }
  const low = requireNumber(bounds[0], 'compose.clamp_bounds');
  const high = requireNumber(bounds[1], 'compose.clamp_bounds');
  if (low.status === 'undetermined') return undeterminedWithReason<readonly [number, number]>(low.reason);
  if (high.status === 'undetermined') return undeterminedWithReason<readonly [number, number]>(high.reason);
  return resolved<readonly [number, number]>([low.value, high.value]);
}

/** `clamp(基线 + Σ 染色)`;钳制界未定 ⇒ `undetermined`。 */
export function composeDimension(inputs: ComposeInputs): Resolved<number> {
  const bounds = resolveBounds(inputs.bounds);
  if (bounds.status === 'undetermined') {
    return undeterminedWithReason<number>(bounds.reason);
  }
  const sum = inputs.stains.reduce((acc, stain) => acc + stain, inputs.baseline);
  const [low, high] = bounds.value;
  return resolved(Math.min(Math.max(sum, low), high));
}

/**
 * **先合成维度,再派生**(spec §3 第 11 项的硬顺序)。
 * 派生步骤由调用方以函数传入 —— 本函数只**保证顺序**:合成结果作为派生的唯一输入。
 */
export function composeThenDerive<T>(
  inputs: ComposeInputs,
  derive: (composed: number) => T,
): Resolved<T> {
  const composed = composeDimension(inputs);
  if (composed.status === 'undetermined') {
    return undeterminedWithReason<T>(composed.reason);
  }
  return resolved(derive(composed.value));
}
