/**
 * core —— 核心层
 *
 * 阶段 0:时间契约 + 数据模型骨架;阶段 1:注入 / 断面组装 + 最小闭环编排
 * (都不含角色逻辑:`team/spec-stage0.md` §4、`team/spec-stage1.md` §4)。
 * 导入禁令(A1/R2):**0 裸包、0 引用适配层** —— 本目录所有导入都是相对路径。
 */

export { DeltaT, everyAtLeast, everyExactly, elapsedBetweenMarks } from './time.js';
export type { IntervalRule } from './time.js';
export { elapsedBetweenRecords } from './state.js';
export type { StateRecord, StateUpdate, UpdateForm, UpdateInput } from './state.js';
export type { Phase } from './phase.js';
export { assembleInjection } from './injection.js';
export { runTurn } from './turn.js';
export type { TurnDeps, TurnExpressionInput, TurnInput, TurnResult } from './turn.js';
// 管道 1→16 的**公共编排**（U1）：每段一节读数；缺依据的段记 `missing`（明示缺哪项，不补默认值）。
export { PIPE_SEGMENTS, runPipeline } from './pipeline.js';
export type { PipelineDeps, PipelineResult, PipelineSnapshot, Reading } from './pipeline.js';
// 新链出话（U4-a）：`readings`（s11 表达／s5 评价／s12 世界／s14 时间／s15 安全）→ 一次模型调用 → 一句话。
export { composeReplyFromReadings } from './reply.js';
export type { ReplyComposition, ReplyReadings, ReplyTurn } from './reply.js';
// 缺依据 **fail-closed**（U6）：缺什么→该谁给→行为（策略表 16 行）；`requireFed`／`runFedPipeline` 缺即抛。
export {
  FAIL_CLOSED_BEHAVIOR,
  MISSING_POLICY,
  MissingInputError,
  missingLines,
  policyOf,
  requireFed,
  runFedPipeline,
} from './failclosed.js';
export type { MissingRow } from './failclosed.js';
export {
  EXPRESSION_DIMENSIONS,
  EXPRESSION_DIMENSION_COUNT,
  EXPRESSION_BLOCK_LABEL,
  renderExpression,
} from './expression.js';
export type { DimensionKind, DimensionSpec } from './expression.js';
// 管道 11:表达六维的**派生出口**(上游 → 六维;幅度实值未载 ⇒ 调用方给,缺省走等分权重(团队构造·可调))。
export {
  EXPRESSION_DRIVE_SIGNS,
  EXPRESSION_EQUAL_SHARE_WEIGHTS,
  deriveExpressionProfile,
  emotionStrengthOf,
} from './expression-derivation.js';
export type {
  AddressThresholds,
  ExpressionDerivationInput,
  ExpressionDerivationResult,
} from './expression-derivation.js';
// 阶段 2:档案编译链的**可执行部分**(一致性 A–D / 稳定性 E / 口径 32·29 / G-008 标记)。
export * from './compile/index.js';
// 阶段 3:数值层的**结构**(未定常数一律留空)+ 轮内相位 + 熔断乙。
// 阶段 3 数值层（原 `core/numeric/index.ts`，M1 合并：再导出声明逐行原样迁入；文件已删除，导出名与形状不变）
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
} from './numeric/undetermined.js';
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
} from './numeric/decay.js';
export type { AutoregressionInputs, DecayInputs, DerivedDecayRate, ModulatedDecayRateInputs, RationalPair } from './numeric/decay.js';
export {
  regressionClosedForm,
  regressionCurve,
  regressionCurveClosedForm,
  regressionIntegerClosedForm,
  regressionIntegerIterate,
  regressionIterate,
  regressionRationalClosedForm,
  regressionRationalIterate,
} from './numeric/regression.js';
export type { RegressionInputs, RegressionRationalPair } from './numeric/regression.js';
export { attachmentSecurity, composeDimension, composeThenDerive } from './numeric/compose.js';
export type { ComposeInputs } from './numeric/compose.js';
export { BIAS_DIMENSION_COUNT, appraiseWithBias, biasForDimension } from './numeric/bias.js';
export type { BiasInputs, WeightEntry } from './numeric/bias.js';
// 阶段 3 第二轮(task-46):附录 7 条式子 + L-55 惯例 + 已批准数值接入。
export {
  AROUSAL_LOAD_ORDER,
  FIFTH_PAIR,
  NEGATIVE_DIMENSIONS,
  NEUTRAL_DIMENSIONS,
  POSITIVE_DIMENSIONS,
  arousalWithBaseline, // 唤醒唯一算式；旧形（隐式静息 0）已删除，不再提供
  composeVad,
  mass,
} from './numeric/vad.js';
export type { VadResult } from './numeric/vad.js';
export {
  IMPACT_MAX_STEPS,
  affectionContinuousStep,
  capImpactMagnitude,
  capImpactSteps,
  inertiaPush,
  isImpact,
  softConstraint,
  thresholdUnderAnxiety,
} from './numeric/dynamics.js';
export type { ThresholdRiseByAvoidance } from './numeric/dynamics.js';
export {
  INERTIA_LAYERS,
  LAYER_BETA_ID,
  LAYER_RATE_ID,
  assertInertiaLayers,
  inertiaLayerViolations,
  isInertiaLayer,
  layerContinuousBatch,
  layerContinuousStep,
  layerContinuousStepDetail,
} from './numeric/inertia-layer.js';
export type { InertiaLayer, InertiaLayerDecl, LayerStepDetail, LayerStepInputs } from './numeric/inertia-layer.js';
export { captureEmotionDimStep, captureEmotionStep } from './numeric/push-capture.js';
export type { EmotionCaptureInput, EmotionCaptureResult } from './numeric/push-capture.js';
export {
  ASYMMETRY_ANCHOR,
  STAGE_AXES,
  STAGE_NAMES,
  asymmetryMultiplier,
  checkAsemShape,
  isFamilyByAmbiguity,
  ratchetStage,
  stageFromAxes,
} from './numeric/structure.js';
export type { AsemShape } from './numeric/structure.js';
export {
  INTEGER_SEMANTICS,
  INTEGER_SEMANTICS_NOTE,
  delayedSum,
  fromFixed,
  immediateSum,
  maxRelativeDeviation,
  toFixed,
} from './numeric/rounding.js';
export { euclidean, fitStandardizer, sameTransformDistance, transform } from './numeric/distance.js';
export type { Standardizer } from './numeric/distance.js';
export { EIGHT_STEPS, runEightSteps } from './numeric/eight-steps.js';
export type { AffectionStepInput, EightStepResult, ImpactStepInput, StepImplementation, StepSide, StepSpec, StepTrace } from './numeric/eight-steps.js';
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
} from './numeric/stage-reached.js';
export type { StagePair, StageReachedRecord } from './numeric/stage-reached.js';
export { EMOTION_DIMENSIONS, buildApprovedConfig } from './numeric/approved-config.js';
export type { Stage3ApprovedConfig } from './numeric/approved-config.js';
// 记忆数值层已批默认（PO-17／18／19／20；所有者 2026-10-16 批，数据源 `app/data/approved-values-memory.json`）
export { buildApprovedMemoryConfig, compileMemoryNumerics, inTeamRange } from './numeric/mem-approved.js';
export type { ApprovedMemoryConfig, CompiledMemoryNumerics, ForgettingCurve, MemoryApprovedFile, RangedNumber, TeamRange } from './numeric/mem-approved.js';
// PO-19 封顶作用域：默认＝`'decrement'`（只夹下降量，所有者批）；旧字面式 `'total'` 显式传入仍可复算。
export { DEFAULT_CAP_SCOPE, LEGACY_CAP_SCOPE_LITERAL } from './numeric/forgetting.js';
export type { CapScope } from './numeric/forgetting.js';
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
} from './numeric/consolidation-curve.js';
export type { ForgettingReading } from './numeric/consolidation-curve.js';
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
} from './numeric/window-stats.js';
export { WINDOW_DRIFT_RULES, evaluateWindowDrift, isHelplessnessPattern } from './numeric/window-drift.js';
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
} from './numeric/window-shape.js';
export type { WindowStatistic, WindowStatisticFace, WindowStatisticFamily, WindowStatisticSpec } from './numeric/window-shape.js';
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
} from '../types/emotion.js';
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
} from './numeric/time-perception.js';
export type {
  TimePerceptionBounds,
  TimePerceptionDirection,
  TimePerceptionSource,
  TimePerceptionSpec,
} from './numeric/time-perception.js';
// 「渴望 → 时间感知系数 → 主观时长」这条边(结构面;资产 `感情更新机制` L742·L748–751·L753–757·L764／L704–705)
export {
  AffectionTimeEdgeError,
  capRequired,
  edgeMultiplierBound,
  validateAffectionTimeEdge,
} from './numeric/longing-time-edge.js';
export type { AffectionTimeEdge } from './numeric/longing-time-edge.js';
// 感情更新「读什么」的消费者面(输出面;资产 `派生量与动力学` L713–732)
export {
  AFFECTION_NOT_READ_IDS,
  AFFECTION_READ_IDS,
  AFFECTION_READ_SPECS,
  AffectionReadFaceError,
  affectionReadFamily,
  validateAffectionReadFace,
} from './numeric/affection-read-face.js';
export type { AffectionReadFamily, AffectionReadSpec } from './numeric/affection-read-face.js';
// 六维 → 八情绪「必要条件」总表(@式;资产 `变量定义` L294／L296–L303／L305–L306／L322)
export {
  EMOTION_CONDITION_COLUMNS,
  EMOTION_CONDITION_READING,
  EMOTION_CONDITION_ROWS,
  EmotionMappingError,
  assertEmotionConditionNames,
  assertEmotionConditionTable,
} from './numeric/emotion-mapping.js';
export type { ConditionCell, EmotionConditionRow } from './numeric/emotion-mapping.js';
// 评价六维 → 情绪前四对（八维）数值核：§1.2 线性核＋钳制＋§1.4 σ_k（系数取自 app/data/eval-emo-coefficients.json）
export {
  EVAL_EMO_COEFFICIENT_FILE,
  FIRST_PAIR_EMOTION_IDS,
  KERNEL_FEATURES,
  emotionValues,
  kernelFeatures,
  loadEmotionKernelCoefficients,
  readAppraisalEmotion,
  readEmotionKernelCoefficients,
  sigmaOf,
} from './numeric/appraisal-emotion.js';
export type { AppraisalEmotionReadout, EmotionKernelCoefficients, KernelFeature, SigmaParams } from './numeric/appraisal-emotion.js';
// 支配 `emo_dominance` 的负载「序数」表(资产 `派生量与动力学` L161·L163／L165–L170)
export {
  DOMINANCE_LOAD_ENTRIES,
  DOMINANCE_LOAD_EXTREMES,
  DominanceLoadError,
  assertDominanceLoadDimensions,
  assertDominanceLoadTable,
  dominanceLoadOf,
} from './numeric/dominance-load.js';
export type { DominanceLoadEntry, DominanceSign } from './numeric/dominance-load.js';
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
} from './numeric/appraisal-ranges.js';
export type { ZeroSemantics } from './numeric/appraisal-ranges.js';
// 依恋两变量的「升／降」条件清单(资产 `定义层` L299／L308／L361／L369 与 L301–L305／L310–L314／L363–L366／L371–L378)
export {
  ATTACHMENT_RISE_TABLE_SOURCE,
  AttachmentRiseRuleError,
  assertAttachmentRiseGroups,
  assertRiseFallAsymmetry,
} from './numeric/attachment-rise-rules.js';
export type {
  AttachmentAxisId,
  AttachmentQuantifier,
  AttachmentRiseExpectation,
  AttachmentRiseGroup,
  AttachmentRiseItem,
} from './numeric/attachment-rise-rules.js';
// 「通用好感度」禁令 ＋ 两条不可互替的判据(资产 `定义层` L428／L430／L432–L433／L435–L436／L438)
export {
  AFFECTION_LOWER_NEEDS,
  FAVORABILITY_BAN,
  FavorabilityBanError,
  assertFavorabilityBan,
  assertLowerNeedsPair,
  assertNeedsNotInterchangeable,
  assertNoFavorabilitySwitch,
} from './numeric/favorability-ban.js';
export type { AffectionLowerNeed, FavorabilityBan } from './numeric/favorability-ban.js';
// 输入类型分流表 9 行 ＋「可多属／可零属」(资产 `定义层` L548／L550／L552–L560／L562)
export {
  INPUT_ROUTING_COLUMNS,
  INPUT_ROUTING_READING,
  INPUT_ROUTING_ROWS,
  InputRoutingError,
  assertInputRoutingTable,
  assertRoutingCoverage,
  primaryTargets,
} from './numeric/input-routing.js';
export type { InputRoutingRow, RoutingDirection, RoutingTargetId } from './numeric/input-routing.js';
// 后果四:焦虑与回避走两条不同的通路(资产 `定义层` L515–L522／L527–L530／L537–L540)
export {
  ATTACHMENT_MODULATION_ROWS,
  AttachmentModulationError,
  MODULATION_CHANNEL_READING,
  assertAttachmentModulation,
  modulationViolation,
} from './numeric/attachment-modulation.js';
export type { AttachmentModulationRow, AttachmentVariable, ModulatedFace } from './numeric/attachment-modulation.js';
// 管道 7 感情：冲击检测（某维 ≥ θ）→ 感情六维一步（漂移/回归＋冲击，C／3 档封顶）→ 巩固交接量
export { AFFECTION_DIMENSIONS, AFFECTION_DRIVERS, affectionStep, detectImpact } from './numeric/affection-impact.js';
export type { AffectionUpdateInput, AffectionStepResult, ImpactFinding, ImpactInput } from './numeric/affection-impact.js';
// 〔R110〕沉淀层：5 天窗口的情绪占用（时间×强度）→ dev（均衡即 0）→ 感情六维 settle（回归目标偏移）
export {
  EMOTION_COUNT,
  NORMALIZER,
  SETTLE_MAP_FILE,
  endpointsOfImpulse,
  exactSum,
  loadSettleMap,
  occupancyOf,
  samplesFromWindow,
  sedimentOf,
  settleOf,
  sharesOf,
  validateSettleMap,
} from './numeric/sediment.js';
export type {
  EndpointReading,
  OccupancyReading,
  SedimentReading,
  SedimentSample,
  SettleCell,
  SettleMap,
  SettleReading,
  ShareReading,
  WindowSampleReading,
} from './numeric/sediment.js';
// 管道 7 的产品读口：感情初值/基线/区间（S4 表，类由情绪静息值定）＋ 已批 θ／C／r／β_aff／k
export { APPROVED_STAGE3_FILE, S4_DEFAULTS_FILE, loadAffectionState } from './numeric/affection-state.js';
export type { AffectionState } from './numeric/affection-state.js';
export {
  D_INTERNAL_ORDER,
  PHASE_ORDER,
  PHASE_SPECS,
  runPhases,
  validatePhaseDependencies,
  validatePhaseOrder,
} from './phase-order.js';
export { guardedComplete, withFuseB } from './fuse.js';
// C 类第七批:三条「纪律判据」的形态(派生量三禁令 / 定义模板八槽 / 步锚定判据)。
export {
  DERIVED_RULES,
  assertNoDerivedViolation,
  checkDerivedInjection,
  checkDerivedUpdateInputs,
  checkDerivedWrite,
} from './derived-discipline.js';
export type { DerivedRuleId, DerivedViolation } from './derived-discipline.js';
export {
  DERIVED_EXEMPT_SLOTS,
  DERIVED_INHERITED_TIMESCALE,
  LEGACY_SLOT_ALIASES,
  TEMPLATE_SLOTS,
  missingSlots,
  normalizeSlots,
  variantFindings,
} from './definition-template.js';
export type { QuantityFamily, SlotName, TemplateFill, TemplateFinding } from './definition-template.js';
export { STEP_ANCHOR_JUDGEMENT, assertNotStepAnchored, isStepAnchored } from './step-anchor.js';
export type { StepAnchorProbe } from './step-anchor.js';
// C 类第八批：三条结构的机验形态（L5 观测量层 / 「表现」三类判据 / 四类机器可查检查）。
export {
  OBSERVATIONAL_LAYER,
  PREFIX_LAYERS,
  assertNoObservationalInjection,
  checkObservationalInjection,
  isInjectedLayer,
  isObservational,
} from './observational-layer.js';
export type { ObservationalFinding, PrefixLayer } from './observational-layer.js';
export { DISPOSITIONS, MEANING_SPECS, assertRepresentation, judgeRepresentation, specFor } from './representation-meaning.js';
export type { MeaningFamily, MeaningSpec, MeaningVerdict } from './representation-meaning.js';
export {
  assertTableInvariants,
  checkDerivedNotWritten,
  checkHasConsumer,
  checkInitializedOnly,
  checkNoDependencyCycle,
  tableViolations,
} from './table-invariants.js';
export type { QuantityShape, TableCheckId, TableViolation } from './table-invariants.js';
// C 类部分实现第 3 条:六基础值名册(`变量关系表` L67)—— 名单给 `table-invariants` 的检查四。
export {
  BASE_VALUE_CLASS,
  BASE_VALUE_COUNT,
  BASE_VALUE_PRODUCER,
  BASE_VALUE_READER,
  BASE_VALUE_SOURCE,
  INITIALIZED_BASE_VALUES,
  asQuantityShapes,
  assertInitializedBaseValues,
  baseValueViolations,
  initializedWriteViolations,
} from './base-value-roster.js';
export type { BaseValueRow, CellClass } from './base-value-roster.js';
