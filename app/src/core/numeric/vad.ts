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
 * ## 值域(修越界)
 * `P`／`N` 各 ∈ `[0,1]` ⇒ 净值 `[−1,1]`、矛盾度 `[0,1]`、唤醒 `[0,1]`(见 `VAD_VALUE_BOUNDS`)。
 * 上游权重/维度超域时原值会越界 ⇒ **截到界内并记 `clamped`**(`composeVad().value.clamped`),(不静默)。
 * **本轮三量**:`composeVadOfRound()` —— 同一式子,缺项**抛错点名**(硬口径 4)。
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

import { undeterminedBecause, undeterminedWithReason } from './undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 正向维(进 P)。〔H179 v4〕「期待」维已摘除（所有者定稿「去掉期待」）。 */
export const POSITIVE_DIMENSIONS: readonly string[] = ['emo_joy', 'emo_acceptance'];
/** 负向维(进 N)。 */
export const NEGATIVE_DIMENSIONS: readonly string[] = ['emo_sadness', 'emo_disgust', 'emo_fear', 'emo_anger'];
/** 中性维(**不进 P 也不进 N**);唤醒里仍有负载。 */
export const NEUTRAL_DIMENSIONS: readonly string[] = ['emo_surprise'];
/** 第五对:**不参与 VAD**,也不进唤醒/支配。 */
export const FIFTH_PAIR: readonly string[] = ['emo_approach', 'emo_distance'];
/** 唤醒负载**次序**(高→低;具体负载值未载)。〔H179 v4〕「期待」项已摘除；本算式**已退役**（唤醒＝`max(九维)`）。 */
export const AROUSAL_LOAD_ORDER: readonly string[] = [
  'emo_fear',
  'emo_anger',
  'emo_surprise',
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

/** VAD 结果(支配已删)。`clamped` 只记**截过的量**(没截则不含该键)。 */
export interface VadResult {
  readonly p: number;
  readonly n: number;
  readonly valence: number;
  readonly ambivalence: number;
  readonly arousal: number;
  readonly clamped?: Readonly<Record<string, number>>;
}

/**
 * 三量的**值域**(文档已载,不是新定的数):
 * - `emo_valence = P − N` 且 `P`／`N` 各 ∈ `[0,1]`(正/负维取值 ∈[0,1]、权重组内归一) ⇒ **`[−1,1]`**;
 * - `emo_ambivalence = min(P,N)` ⇒ **`[0,1]`**;
 * - `emo_arousal` 算式本就有 `clamp(·,0,1)`(附录 §2 第 6 条) ⇒ **`[0,1]`**。
 * 越界 ⇒ **截到界内并记 `clamped`**(不静默:越界说明上游权重/维度超域,必须可数出来)。
 */
export const VAD_VALUE_BOUNDS: Readonly<Record<string, readonly [number, number]>> = Object.freeze({
  emo_valence: Object.freeze([-1, 1] as const),
  emo_ambivalence: Object.freeze([0, 1] as const),
  emo_arousal: Object.freeze([0, 1] as const),
});

/** 截界结果:`raw` 是截前原值(越界时留证),`clamped` ＝ 是否截过。 */
export interface Bounded {
  readonly value: number;
  readonly raw: number;
  readonly clamped: boolean;
}

/** 按 `VAD_VALUE_BOUNDS` 截界;量名不在界表里 ⇒ 抛(不猜界)。 */
export function boundedVad(id: string, raw: number): Bounded {
  const bounds = VAD_VALUE_BOUNDS[id];
  if (bounds === undefined) throw new Error(`[vad] 量「${id}」没有登记值域（VAD_VALUE_BOUNDS）⇒ 不猜界`);
  const value = Math.min(bounds[1], Math.max(bounds[0], raw));
  return { value, raw, clamped: value !== raw };
}

/** 净值 `P − N`,值域 `[−1,1]`。 */
export function valenceOf(positive: number, negative: number): Bounded {
  return boundedVad('emo_valence', positive - negative);
}

/** 矛盾度 `min(P,N)`,值域 `[0,1]`。 */
export function ambivalenceOf(positive: number, negative: number): Bounded {
  return boundedVad('emo_ambivalence', Math.min(positive, negative));
}


/**
 * **本轮三量**(硬口径:本轮实算、缺项抛错点名)。
 * 与 `composeVad()` 同一套式子/同一把尺子,但缺任一项**抛错点名**,不落 `undetermined`。
 * 入参:`values` ＝本轮八维(第五对不进)、`weights` ＝`vad.pn_weights`(缺省 `CONSTRUCTED_PN_WEIGHTS`,在
 * `compile/derived-current.ts`)、`loads`／`resting` ＝`app/data/vad-loads.json` 经 `readVadLoads()`。
 */
export function composeVadOfRound(
  values: Readonly<Record<string, number>>,
  weights: Readonly<Record<string, number | null | undefined>> | null | undefined,
  loads: Readonly<Record<string, number | null | undefined>> | null | undefined,
  resting: ArousalResting | null | undefined,
): VadResult {
  const composed = composeVad(values, weights, loads, resting);
  if (composed.status === 'undetermined') throw new Error(`[vad] 本轮三量缺项：${composed.reason}`);
  return composed.value;
}

/**
 * 由 8 维(不含第五对)合成 VAD。
 *
 * 唤醒一量**只走一条算式**：`arousalWithBaseline()`（消费者统一）。`resting` 缺 ⇒ 唤醒行
 * `undetermined`（**不按旧式静息 0 顶**）；净值／矛盾度仍各判各的。
 */
export function composeVad(
  values: Readonly<Record<string, number>>,
  weights: Readonly<Record<string, number | null | undefined>> | null | undefined,
  loads: Readonly<Record<string, number | null | undefined>> | null | undefined,
  resting: ArousalResting | null | undefined,
): Resolved<VadResult> {
  const positive = mass(POSITIVE_DIMENSIONS, values, weights);
  if (positive.status === 'undetermined') return undeterminedWithReason<VadResult>(positive.reason);
  const negative = mass(NEGATIVE_DIMENSIONS, values, weights);
  if (negative.status === 'undetermined') return undeterminedWithReason<VadResult>(negative.reason);
  const arousalValue = arousalWithBaseline(values, loads, resting);
  if (arousalValue.status === 'undetermined') return undeterminedWithReason<VadResult>(arousalValue.reason);
  const valence = valenceOf(positive.value, negative.value);
  const ambivalence = ambivalenceOf(positive.value, negative.value);
  const clamped: Record<string, number> = {};
  if (valence.clamped) clamped['emo_valence'] = valence.raw;
  if (ambivalence.clamped) clamped['emo_ambivalence'] = ambivalence.raw;
  return {
    status: 'resolved',
    value: {
      p: positive.value,
      n: negative.value,
      valence: valence.value,
      ambivalence: ambivalence.value,
      arousal: arousalValue.value,
      ...(Object.keys(clamped).length === 0 ? {} : { clamped }),
    },
  };
}

/**
 * **静息**:唤醒基线(标量)或「基线 + 逐维静息」。
 * 逐维静息缺省 ⇒ **全 0**(`参数清单` L110:通常为 0)。
 * ⚠️ 唤醒基线(0.55)与八项负载**不在代码里写死** —— 由调用方从 `app/data/vad-loads.json`
 * (`_meta.baseline.arousal_resting` / `loads`)读出后传入;缺则**不猜数**。
 */
export type ArousalResting =
  | number
  | {
      readonly arousal: number;
      readonly dimensions?: Readonly<Record<string, number | null | undefined>> | null;
    };

interface RestingParts {
  readonly arousal: number;
  readonly dimensions: Readonly<Record<string, number | null | undefined>>;
}

function readResting(resting: ArousalResting | null | undefined): Resolved<RestingParts> {
  if (resting === null || resting === undefined) {
    return undeterminedBecause<RestingParts>('唤醒静息基线未提供(vad-loads.json 的 _meta.baseline.arousal_resting)');
  }
  const arousal = typeof resting === 'number' ? resting : resting.arousal;
  if (typeof arousal !== 'number' || !Number.isFinite(arousal)) {
    return undeterminedBecause<RestingParts>('唤醒静息基线不是有限数值');
  }
  const dimensions = typeof resting === 'number' ? {} : resting.dimensions ?? {};
  return { status: 'resolved', value: { arousal, dimensions } };
}

/**
 * 唤醒(**基线 + 偏离**形):`clamp(静息基线 + Σ 负载ᵢ × (维度ᵢ − 静息ᵢ), 0, 1)`,静息ᵢ 缺省 0。
 *
 * 旧式（隐式静息＝各维 0）算式已删除：它得 0、与新口径的 0.55 冲突，故**只留这一条**。
 * **本函数是 `emo_arousal` 唯一算式**（`composeVad()` 与 `derived-current.ts:vadRows` 都走它）。
 * `variants.pure_additive` 属对照，**本函数不引用**。
 */
export function arousalWithBaseline(
  values: Readonly<Record<string, number>>,
  loads: Readonly<Record<string, number | null | undefined>> | null | undefined,
  resting: ArousalResting | null | undefined,
): Resolved<number> {
  const base = readResting(resting);
  if (base.status === 'undetermined') return undeterminedWithReason<number>(base.reason);
  if (loads === null || loads === undefined) {
    return undeterminedBecause<number>('唤醒负载值未提供(vad-loads.json 的 loads)');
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
    const restingDimension = base.value.dimensions[dimension] ?? 0;
    sum += load * (value - restingDimension);
  }
  return { status: 'resolved', value: Math.min(1, Math.max(0, base.value.arousal + sum)) };
}
