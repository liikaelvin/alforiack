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

export {
  UNDETERMINED_INPUTS,
  UNDETERMINED_INPUT_IDS,
  UNDETERMINED_CONFIRMATION_NOTE,
  SUSPENDED_WITH_TRIGGERS,
  UNIMPLEMENTED_STAGE3,
  isUndetermined,
  requireNumber,
  resolved,
  undetermined,
  undeterminedBecause,
  undeterminedWithReason,
  undeterminedSpec,
} from './undetermined.js';
export {
  decayClosedForm,
  decayCurve,
  decayCurveClosedForm,
  decayDimensions,
  decayIntegerClosedForm,
  decayIntegerIterate,
  decayIterate,
  decayRationalClosedForm,
  decayRationalIterate,
  deriveDecayRateFromSeries,
  modulatedDecayRate,
  stepFactor,
} from './decay.js';
export type { AutoregressionInputs, DecayInputs, DerivedDecayRate, ModulatedDecayRateInputs, RationalPair } from './decay.js';
export {
  regressionClosedForm,
  regressionCurve,
  regressionCurveClosedForm,
  regressionIntegerClosedForm,
  regressionIntegerIterate,
  regressionIterate,
  regressionRationalClosedForm,
  regressionRationalIterate,
} from './regression.js';
export type { RegressionInputs, RegressionRationalPair } from './regression.js';
export { attachmentSecurity, composeDimension, composeThenDerive } from './compose.js';
export type { ComposeInputs } from './compose.js';
export { BIAS_DIMENSION_COUNT, appraiseWithBias, biasForDimension } from './bias.js';
export type { BiasInputs, WeightEntry } from './bias.js';
// 阶段 3 第二轮(task-46):附录 7 条式子 + L-55 惯例 + 已批准数值接入。
export {
  AROUSAL_LOAD_ORDER,
  FIFTH_PAIR,
  NEGATIVE_DIMENSIONS,
  NEUTRAL_DIMENSIONS,
  POSITIVE_DIMENSIONS,
  arousal,
  composeVad,
  mass,
} from './vad.js';
export type { VadResult } from './vad.js';
export {
  IMPACT_MAX_STEPS,
  affectionContinuousStep,
  capImpactMagnitude,
  capImpactSteps,
  inertiaPush,
  isImpact,
  softConstraint,
  thresholdUnderAnxiety,
} from './dynamics.js';
export type { ThresholdRiseByAvoidance } from './dynamics.js';
export {
  INERTIA_LAYERS,
  LAYER_BETA_ID,
  LAYER_RATE_ID,
  assertInertiaLayers,
  inertiaLayerViolations,
  isInertiaLayer,
  layerContinuousBatch,
  layerContinuousStep,
} from './inertia-layer.js';
export type { InertiaLayer, InertiaLayerDecl, LayerStepInputs } from './inertia-layer.js';
export {
  ASYMMETRY_ANCHOR,
  STAGE_AXES,
  STAGE_NAMES,
  asymmetryMultiplier,
  checkAsemShape,
  isFamilyByAmbiguity,
  ratchetStage,
  stageFromAxes,
} from './structure.js';
export type { AsemShape } from './structure.js';
export {
  INTEGER_SEMANTICS,
  INTEGER_SEMANTICS_NOTE,
  delayedSum,
  fromFixed,
  immediateSum,
  maxRelativeDeviation,
  toFixed,
} from './rounding.js';
export { euclidean, fitStandardizer, sameTransformDistance, transform } from './distance.js';
export type { Standardizer } from './distance.js';
export { EIGHT_STEPS, runEightSteps } from './eight-steps.js';
export type { AffectionStepInput, EightStepResult, ImpactStepInput, StepImplementation, StepSide, StepSpec, StepTrace } from './eight-steps.js';
// 关系阶段两份量＋持久化落点（L282–L283：到达过单独存；L366–L369：当前分区不棘轮、两者可并存）
export {
  STAGE_RANGE,
  STAGE_REACHED_SLOT,
  advanceStagePair,
  assertInjectionPair,
  assertStagePair,
  fromStageReachedRecord,
  reachedFromHistory,
  stagePairViolations,
  toStageReachedRecord,
} from './stage-reached.js';
export type { StagePair, StageReachedRecord } from './stage-reached.js';
export { EMOTION_DIMENSIONS, buildApprovedConfig } from './approved-config.js';
export type { Stage3ApprovedConfig } from './approved-config.js';
// 记忆数值层已批默认（PO-17／18／19／20；所有者 2026-10-16 批，数据源 `app/data/approved-values-memory.json`）
export { buildApprovedMemoryConfig, compileMemoryNumerics, inTeamRange } from './mem-approved.js';
export type { ApprovedMemoryConfig, CompiledMemoryNumerics, ForgettingCurve, MemoryApprovedFile, RangedNumber, TeamRange } from './mem-approved.js';
// PO-19 封顶作用域：默认＝`'decrement'`（只夹下降量，所有者批）；旧字面式 `'total'` 显式传入仍可复算。
export { DEFAULT_CAP_SCOPE, LEGACY_CAP_SCOPE_LITERAL } from './forgetting.js';
export type { CapScope } from './forgetting.js';
export {
  CAP_BY_LEVEL,
  CURVE_ACCEPTED_RANGES,
  CURVE_SOURCE,
  FORGETTING_SCALE_MAX,
  capForLevel,
  forgettingAfterConsolidationRetrieval,
  forgettingByCurve,
  forgettingReading,
  requireCurveInRange,
  violatesCapMonotonicity,
} from './consolidation-curve.js';
export type { ForgettingReading } from './consolidation-curve.js';
// 情绪滑动窗口的五量 ＋ 「情绪积累 → 感情漂移」映射表(task-impl-mememo;资产 `感情更新机制` §二/§3.1)
export {
  TREND_STATES,
  WINDOW_DIMENSIONS,
  WINDOW_DIMENSIONS_NOTE,
  computeWindowStats,
  selectWindow,
  winFreq,
  winMean,
  winPeak,
  winRecovery,
  winTrend,
  windowStatsForDimension,
} from './window-stats.js';
export { WINDOW_DRIFT_RULES, evaluateWindowDrift, isHelplessnessPattern } from './window-drift.js';
// 窗口五量的「面」与「读法」(结构/只读面;task-miss-emo;资产 `感情更新机制` L143–160／L204–205／L274–277)
export {
  WINDOW_EXCLUDED_DIMENSIONS,
  WINDOW_EXCLUDED_DIMENSIONS_SOURCE,
  WINDOW_STATISTIC_IDS,
  WINDOW_STATISTIC_SPECS,
  WINDOW_TREND_STATES,
  WindowShapeError,
  statisticNeedsLevel,
  validateWindowDimensions,
  validateWindowStatsShape,
} from './window-shape.js';
export type { WindowStatistic, WindowStatisticFace, WindowStatisticFamily, WindowStatisticSpec } from './window-shape.js';
export type {
  DimensionLevels,
  DriftEffect,
  TrendState,
  WindowCondition,
  WindowConfig,
  WindowDriftRule,
  WindowLevels,
  WindowSample,
  WindowStats,
} from '../../types/emotion.js';
// 时间感知系数(主观时长)的结构面(结构/只读面;task-miss-emo2;资产 `感情更新机制` L676／L681–686／L688·L694／L763–764)
export {
  DERIVED_QUANTITY_INPUT_BAN,
  TIME_PERCEPTION_BOUND_UNDETERMINED_ID,
  TIME_PERCEPTION_DIMENSIONS,
  TIME_PERCEPTION_DIRECTION_SIGN,
  TIME_PERCEPTION_SPECS,
  TimePerceptionShapeError,
  timePerceptionBound,
  validateTimePerceptionInputs,
} from './time-perception.js';
export type {
  TimePerceptionBounds,
  TimePerceptionDirection,
  TimePerceptionSource,
  TimePerceptionSpec,
} from './time-perception.js';
// 「渴望 → 时间感知系数 → 主观时长」这条边(结构面;资产 `感情更新机制` L742·L748–751·L753–757·L764／L704–705)
export {
  AffectionTimeEdgeError,
  capRequired,
  edgeMultiplierBound,
  validateAffectionTimeEdge,
} from './longing-time-edge.js';
export type { AffectionTimeEdge } from './longing-time-edge.js';
// 感情更新「读什么」的消费者面(输出面;资产 `派生量与动力学` L713–732)
export {
  AFFECTION_NOT_READ_IDS,
  AFFECTION_READ_IDS,
  AFFECTION_READ_SPECS,
  AffectionReadFaceError,
  affectionReadFamily,
  validateAffectionReadFace,
} from './affection-read-face.js';
export type { AffectionReadFamily, AffectionReadSpec } from './affection-read-face.js';
// 六维 → 八情绪「必要条件」总表(@式;资产 `变量定义` L294／L296–L303／L305–L306／L322)
export {
  EMOTION_CONDITION_COLUMNS,
  EMOTION_CONDITION_READING,
  EMOTION_CONDITION_ROWS,
  EmotionMappingError,
  assertEmotionConditionNames,
  assertEmotionConditionTable,
} from './emotion-mapping.js';
export type { ConditionCell, EmotionConditionRow } from './emotion-mapping.js';
// 支配 `emo_dominance` 的负载「序数」表(资产 `派生量与动力学` L161·L163／L165–L170)
export {
  DOMINANCE_LOAD_ENTRIES,
  DOMINANCE_LOAD_EXTREMES,
  DominanceLoadError,
  assertDominanceLoadDimensions,
  assertDominanceLoadTable,
  dominanceLoadOf,
} from './dominance-load.js';
export type { DominanceLoadEntry, DominanceSign } from './dominance-load.js';
// 评价 6 维的范围 ＋ 零语义「混用」(资产 `定义层` L720／L724／L728–L730；`变量定义` L89–L257／L103／L134)
export {
  APPRAISAL_DIMENSION_IDS,
  APPRAISAL_RANGE_ENTRIES,
  APPRAISAL_RANGE_FORMS,
  AppraisalRangeError,
  NORMALIZATION_PASS_COUNT,
  ZERO_SEMANTICS_TABLE,
  assertAppraisalRangeTable,
  assertZeroSemanticsTable,
  normalizationScopeIsSingleSemantics,
} from './appraisal-ranges.js';
export type { ZeroSemantics } from './appraisal-ranges.js';
// 依恋两变量的「升／降」条件清单(资产 `定义层` L299／L308／L361／L369 与 L301–L305／L310–L314／L363–L366／L371–L378)
export {
  ATTACHMENT_RISE_TABLE_SOURCE,
  AttachmentRiseRuleError,
  assertAttachmentRiseGroups,
  assertRiseFallAsymmetry,
} from './attachment-rise-rules.js';
export type {
  AttachmentAxisId,
  AttachmentQuantifier,
  AttachmentRiseExpectation,
  AttachmentRiseGroup,
  AttachmentRiseItem,
} from './attachment-rise-rules.js';
// 「通用好感度」禁令 ＋ 两条不可互替的判据(资产 `定义层` L428／L430／L432–L433／L435–L436／L438)
export {
  AFFECTION_LOWER_NEEDS,
  FAVORABILITY_BAN,
  FavorabilityBanError,
  assertFavorabilityBan,
  assertLowerNeedsPair,
  assertNeedsNotInterchangeable,
  assertNoFavorabilitySwitch,
} from './favorability-ban.js';
export type { AffectionLowerNeed, FavorabilityBan } from './favorability-ban.js';
// 输入类型分流表 9 行 ＋「可多属／可零属」(资产 `定义层` L548／L550／L552–L560／L562)
export {
  INPUT_ROUTING_COLUMNS,
  INPUT_ROUTING_READING,
  INPUT_ROUTING_ROWS,
  InputRoutingError,
  assertInputRoutingTable,
  assertRoutingCoverage,
  primaryTargets,
} from './input-routing.js';
export type { InputRoutingRow, RoutingDirection, RoutingTargetId } from './input-routing.js';
// 后果四:焦虑与回避走两条不同的通路(资产 `定义层` L515–L522／L527–L530／L537–L540)
export {
  ATTACHMENT_MODULATION_ROWS,
  AttachmentModulationError,
  MODULATION_CHANNEL_READING,
  assertAttachmentModulation,
  modulationViolation,
} from './attachment-modulation.js';
export type { AttachmentModulationRow, AttachmentVariable, ModulatedFace } from './attachment-modulation.js';
