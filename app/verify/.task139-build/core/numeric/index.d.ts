/**
 * core/numeric —— **数值层的结构**(阶段 3)
 *
 * ## 实现范围(严格按 `team/spec-stage3.md` §3 的「已载 / 未载」)
 * | 式子 | 状态 | 本目录 |
 * |---|---|---|
 * | 情绪衰减(拉回十维静息值,连续式含 `d·r`) | 形状已载、速率值未载 | `./decay.js`(两种离散化都给,闭式解作参考) |
 * | 感情回归 `(基础值 − 当前值) × 回归系数` | 式子已载、系数未载 | `./regression.js`(闭式解作参考) |
 * | 依恋安全 `(1−anx)(1−avo)` | ✅ 已载 | `./compose.js` |
 * | 合成 `final = clamp(基线 + Σ 染色)`(先合成再派生) | ✅ 已载 | `./compose.js` |
 * | 评价偏见 `bias_d = Σ_i (aff_i − aff_i基础值)·w_{d,i}`;6×6 | 式子已载、各元留空 | `./bias.js` |
 *
 * ## 未做(式子**未载** ⇒ 不实现、不自造)
 * 八步更新式的完整迭代(只有「八步」这个计数)、VAD 合成、惯性 `β` 的**规律**本身、
 * 冲击 `θ`/`C` 的形状、关系阶段的**分区边界**、非对称性倍率的**函数形状** ——
 * 均在 `UNIMPLEMENTED_STAGE3` 里逐条登记(见 `./undetermined.js` 的登记表与回报)。
 *
 * ## 数值纪律
 * 所有未定常数一律经 `./undetermined.js`;调用方不传 ⇒ 结果 `undetermined`,
 * **代码里没有任何默认值或占位数值**。
 */
export { UNDETERMINED_INPUTS, UNDETERMINED_INPUT_IDS, UNDETERMINED_CONFIRMATION_NOTE, SUSPENDED_WITH_TRIGGERS, UNIMPLEMENTED_STAGE3, isUndetermined, requireNumber, resolved, undetermined, undeterminedBecause, undeterminedWithReason, undeterminedSpec, } from './undetermined.js';
export { decayClosedForm, decayCurve, decayCurveClosedForm, decayDimensions, decayIntegerClosedForm, decayIntegerIterate, decayIterate, decayRationalClosedForm, decayRationalIterate, stepFactor, } from './decay.js';
export type { DecayInputs, RationalPair } from './decay.js';
export { regressionClosedForm, regressionCurve, regressionCurveClosedForm, regressionIntegerClosedForm, regressionIntegerIterate, regressionIterate, regressionRationalClosedForm, regressionRationalIterate, } from './regression.js';
export type { RegressionInputs, RegressionRationalPair } from './regression.js';
export { attachmentSecurity, composeDimension, composeThenDerive } from './compose.js';
export type { ComposeInputs } from './compose.js';
export { BIAS_DIMENSION_COUNT, appraiseWithBias, biasForDimension } from './bias.js';
export type { BiasInputs, WeightEntry } from './bias.js';
export { AROUSAL_LOAD_ORDER, FIFTH_PAIR, NEGATIVE_DIMENSIONS, NEUTRAL_DIMENSIONS, POSITIVE_DIMENSIONS, arousal, composeVad, mass, } from './vad.js';
export type { VadResult } from './vad.js';
export { IMPACT_MAX_STEPS, affectionContinuousStep, capImpactMagnitude, capImpactSteps, inertiaPush, isImpact, softConstraint, thresholdUnderAnxiety, } from './dynamics.js';
export { ASYMMETRY_ANCHOR, STAGE_AXES, STAGE_NAMES, asymmetryMultiplier, checkAsemShape, isFamilyByAmbiguity, ratchetStage, stageFromAxes, } from './structure.js';
export type { AsemShape } from './structure.js';
export { INTEGER_SEMANTICS, INTEGER_SEMANTICS_NOTE, delayedSum, fromFixed, immediateSum, maxRelativeDeviation, toFixed, } from './rounding.js';
export { euclidean, fitStandardizer, sameTransformDistance, transform } from './distance.js';
export type { Standardizer } from './distance.js';
export { EIGHT_STEPS, runEightSteps } from './eight-steps.js';
export type { EightStepResult, StepImplementation, StepSide, StepSpec, StepTrace } from './eight-steps.js';
export { EMOTION_DIMENSIONS, buildApprovedConfig } from './approved-config.js';
export type { Stage3ApprovedConfig } from './approved-config.js';
