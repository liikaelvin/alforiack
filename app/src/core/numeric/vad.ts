/**
 * core/numeric/vad.ts —— **VAD 合成**(附录 §2,逐维公式已补全)
 *
 * 出处:`team/spec-stage3-appendix.md` §2(源 `派生量与动力学` §2.2–2.5 L82–177)。
 *
 * - **不写** `V = Σ wᵢ·dimᵢ`(会把「又高兴又难过」与「两样都没有」算成同一个数);
 * - `P = Σ(正向维 × 权重)`,`N = Σ(负向维 × 权重)`;**正向维＝喜悦/接纳/期待**,
 *   **负向维＝悲伤/厌恶/恐惧/愤怒**,**惊讶中性(不进 P 也不进 N)**;
 * - `emo_valence = P − N`(净值);`emo_ambivalence = min(P,N)`(矛盾度);
 * - **第五对(趋近/疏离)不参与 P/N,也不进 A/D** ⇒ VAD 由 **8 维**合成,不是 10 维;
 * - `emo_arousal = min(1, Σ 负载 × 维度)`,负载次序:恐惧 ＞ 愤怒/惊讶 ＞ 期待 ＞ 喜悦/厌恶 ＞ 悲伤 ＞ 接纳;
 * - **支配(`emo_dominance`)已删**(§2.5:没有任何消费者)。
 *
 * ⚠️ **权重与负载的具体值文档未载**(只给结构/次序)⇒ 由调用方传入(见 `undetermined` 登记)。
 *
 * ## ★ 与**衰减分档**的关系:两个分组,用途不同 —— **不是冲突**
 * | 分组 | 用途 | 惊讶 | 接纳 | 厌恶 | 出处 |
 * |---|---|---|---|---|---|
 * | **VAD 价性分组**(本文件) | P/N、净值、矛盾度 | **中性**(不进 P/N) | 正向(进 P) | 负向(进 N) | 附录 §2 |
 * | **衰减分档**(已批准速率挂在它上面) | 情绪**衰减速率**取值 | 正性档 | 其余档 | 其余档 | 值提案 §一 / §四 |
 *
 * ⇒ 同一维度在两个分组里位置不同**是允许的**:它们回答的问题不同(价性 vs 衰减快慢)。
 *   本文件只实现**价性分组**;另一个分组写在 `app/data/approved-values-stage3.json` 的 `_meta.groupings`。
 */

import { undetermined, undeterminedBecause } from './undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 正向维(进 P)。 */
export const POSITIVE_DIMENSIONS: readonly string[] = ['emo_joy', 'emo_acceptance', 'emo_anticipation'];
/** 负向维(进 N)。 */
export const NEGATIVE_DIMENSIONS: readonly string[] = ['emo_sadness', 'emo_disgust', 'emo_fear', 'emo_anger'];
/** 中性维(**不进 P 也不进 N**);唤醒里仍有负载。 */
export const NEUTRAL_DIMENSIONS: readonly string[] = ['emo_surprise'];
/** 第五对:**不参与 VAD**,也不进唤醒/支配。 */
export const FIFTH_PAIR: readonly string[] = ['emo_approach', 'emo_distance'];
/** 唤醒负载**次序**(高→低;具体负载值未载)。 */
export const AROUSAL_LOAD_ORDER: readonly string[] = [
  'emo_fear',
  'emo_anger',
  'emo_surprise',
  'emo_anticipation',
  'emo_joy',
  'emo_disgust',
  'emo_sadness',
  'emo_acceptance',
];

/** 一个非负质量:`Σ(维 × 权重)`;权重未给、或该维缺值 ⇒ 未定。 */
export function mass(
  dimensions: readonly string[],
  values: Readonly<Record<string, number>>,
  weights: Readonly<Record<string, number | null | undefined>> | null | undefined,
): Resolved<number> {
  if (weights === null || weights === undefined) {
    return undeterminedBecause<number>('VAD 的 P/N 权重未提供(P、N 的权重文档未载)');
  }
  let sum = 0;
  for (const dimension of dimensions) {
    const weight = weights[dimension];
    if (weight === null || weight === undefined) {
      return undeterminedBecause<number>(`维度 ${dimension} 的权重未提供`);
    }
    const value = values[dimension];
    if (value === undefined) {
      return undeterminedBecause<number>(`维度 ${dimension} 的取值缺失`);
    }
    sum += value * weight;
  }
  return { status: 'resolved', value: sum };
}

/** VAD 结果(支配已删)。 */
export interface VadResult {
  readonly p: number;
  readonly n: number;
  readonly valence: number;
  readonly ambivalence: number;
  readonly arousal: number;
}

/** 唤醒:`min(1, Σ 负载 × 维度)`(非负、加性)。 */
export function arousal(
  values: Readonly<Record<string, number>>,
  loads: Readonly<Record<string, number | null | undefined>> | null | undefined,
): Resolved<number> {
  if (loads === null || loads === undefined) {
    return undeterminedBecause<number>('唤醒负载值未提供(附录只给负载次序,未给数值)');
  }
  let sum = 0;
  for (const dimension of AROUSAL_LOAD_ORDER) {
    const load = loads[dimension];
    if (load === null || load === undefined) {
      return undeterminedBecause<number>(`维度 ${dimension} 的唤醒负载未提供`);
    }
    const value = values[dimension];
    if (value === undefined) {
      return undeterminedBecause<number>(`维度 ${dimension} 的取值缺失`);
    }
    sum += load * value;
  }
  return { status: 'resolved', value: Math.min(1, sum) };
}

/** 由 8 维(不含第五对)合成 VAD。 */
export function composeVad(
  values: Readonly<Record<string, number>>,
  weights: Readonly<Record<string, number | null | undefined>> | null | undefined,
  loads: Readonly<Record<string, number | null | undefined>> | null | undefined,
): Resolved<VadResult> {
  const positive = mass(POSITIVE_DIMENSIONS, values, weights);
  if (positive.status === 'undetermined') return undetermined<VadResult>(positive.reason);
  const negative = mass(NEGATIVE_DIMENSIONS, values, weights);
  if (negative.status === 'undetermined') return undetermined<VadResult>(negative.reason);
  const arousalValue = arousal(values, loads);
  if (arousalValue.status === 'undetermined') return undetermined<VadResult>(arousalValue.reason);
  return {
    status: 'resolved',
    value: {
      p: positive.value,
      n: negative.value,
      valence: positive.value - negative.value,
      ambivalence: Math.min(positive.value, negative.value),
      arousal: arousalValue.value,
    },
  };
}
