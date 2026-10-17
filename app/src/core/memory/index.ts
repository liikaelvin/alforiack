/**
 * core/memory —— **记忆系统**(阶段 5;纯代码)
 *
 * ⚠️ 与 `world/`／`perception/` 同理:**刻意不进入 `core/index.js` 那口桶**
 *    (阶段 5 §4 要求「日记不得成为记忆的一条写入边」;把两者关在同一口桶里会让这条边不可查)。
 *
 * 出处:`team/spec-stage5.md` §1／§4。
 */

export { activationAt, useSequenceAfterUse } from './activation.js';
export { applyConsolidation } from './consolidation.js';
export type { ConsolidationEvent, ConsolidationOutcome } from './consolidation.js';
// 初始激活值算子与四个团队区间（PO-20；数据源 `app/data/approved-values-memory.json`）
export {
  A_MIN_TEAM_RANGE,
  EMOTION_STRENGTH_SCALE,
  INITIAL_ACTIVATION_SOURCE,
  NOISE_S_TEAM_RANGE,
  SPAN_TEAM_RANGE,
  TAU_TEAM_RANGE,
  checkRetrievalRanges,
  describeTeamRange,
  encodingWeight,
  initialActivation,
  normalizedTriple,
  requireRetrievalRanges,
} from './initial-activation.js';
export type { EncodingInputs, InitialActivationReading, NormalizedTriple, RangeViolation } from './initial-activation.js';
export { MEMORY_KINDS, MEMORY_KIND_REJECTION, requireMemoryKind } from './memory-kind.js';
export type { MemoryKind } from '../../types/memory.js';
export {
  EXPLICIT_REQUEST_JUDGMENT_KIND,
  PAST_REFERENCE_MARKERS,
  RETRIEVAL_TRIGGERS,
  RETRIEVAL_TRIGGER_SPECS,
  matchByContext,
  matchByEmotion,
  matchByExplicitRequest,
  matchByModel,
} from './retrieval-triggers.js';
export type {
  ActiveAssociationPayload,
  ContextMatchOutcome,
  EmotionalResonanceOutcome,
  ExplicitRequestOutcome,
  RetrievalTrigger,
  TriggerSpec,
} from './retrieval-triggers.js';
export { applyWithin, close, openFrom } from './reconsolidation.js';
export type { ReconsolidationOutcome, ReconsolidationUpdate, ReconsolidationWindow } from './reconsolidation.js';
export { INJECTION_DISCIPLINES, INJECTION_FORM_KIND, INJECTION_LIMIT_MAX, renderMemoryInjection } from './injection.js';
export type { InjectionInput, InjectionOutcome } from './injection.js';
export {
  THRESHOLD_KIND,
  activationOf,
  markUsed,
  memoryCount,
  requireActivation,
  retrievalProbability,
  retrieve,
  spreadActivation,
  writeMemory,
} from './library.js';
export type { SpreadingOutcome } from '../../types/memory.js';
export {
  MOOD_FIELDS,
  MOOD_READERS,
  MOOD_SCORE_FIELD,
  MOOD_SCORE_RULE,
  MOOD_SNAPSHOT_RULE,
  encodeMood,
  recomputeMoodNow,
  scoreInputFrom,
} from './mood-quantities.js';
export type { MoodField, MoodQuantities } from './mood-quantities.js';
export { COMPETITION_TIMING, COMPETITION_TOP_FACTOR, COMPETITOR_SCORE_FACTOR, applyCompetition } from './competition.js';
export type { CompetitionOutcome, ScoredMemory } from './competition.js';
export {
  FORGETTING_MAX,
  FORGETTING_MIN,
  OBLIVION_THRESHOLD_KIND,
  PRECISE_RETRIEVAL_RULE,
  fuzzyState,
  preciseRetrieval,
} from './oblivion.js';
export type { FuzzyState } from './oblivion.js';
export {
  FIELD_PROVENANCES,
  MEMORY_FRAGMENT_FIELDS,
  MEMORY_FRAGMENT_FIELD_NAMES,
  fieldRowOf,
  requireFieldRow,
} from './schema.js';
export type { FieldProvenance, MemoryFragmentFieldRow } from './schema.js';
export { CANDIDATE_SOURCES, SCORING_INPUTS, WRITE_PIPELINE_STEPS, collectCandidates } from './write-pipeline.js';
export {
  FORGETTING_TIME_BASIS,
  NATURAL_FORGETTING_DIRECTION,
  forgettingMonotonicity,
  requireForgettingRange,
} from './natural-forgetting.js';
export type { ForgettingMonotonicity, ForgettingSample } from './natural-forgetting.js';
export {
  EVALUATION_INPUT_NAME,
  INJECTION_EDGE_DIRECTION,
  INJECTION_SHORTEST_PATH_NOTE,
  evaluationInjection,
} from './injection-bridge.js';
export type { EvaluationInjectionOutcome } from './injection-bridge.js';
export {
  PROACTIVE_FORGETTING_IS_A_CHOICE,
  PROACTIVE_FORGETTING_VERDICTS,
  applyProactiveForgetting,
} from './proactive-forgetting.js';
export type {
  ProactiveForgettingInput,
  ProactiveForgettingOutcome,
  ProactiveForgettingVerdict,
} from './proactive-forgetting.js';
export { SLEEP_CONSOLIDATION_TRIGGER, simulateSleepConsolidation } from './sleep-consolidation.js';
export type { SleepConsolidationChange, SleepConsolidationInput, SleepConsolidationOutcome } from './sleep-consolidation.js';
export {
  CONSOLIDATION_CONSECUTIVE_ROUNDS_MIN,
  CONSOLIDATION_EXPLICIT_MARK,
  CONSOLIDATION_INTENSITY_MIN,
  CONSOLIDATION_TRIGGER_CONDITIONS,
  CONSOLIDATION_TRIGGER_NOTE,
  judgeConsolidationTriggers,
} from './consolidation-triggers.js';
export type {
  ConsolidationSignals,
  ConsolidationTriggerCondition,
  ConsolidationTriggerOutcome,
} from './consolidation-triggers.js';
export {
  CORE_MEMORY_IS_OWN_TABLE_NOTE,
  CORE_MEMORY_LIMIT_MAX,
  CORE_MEMORY_MODEL_DECIDER,
  CORE_MEMORY_READ_REASONS,
  CORE_MEMORY_REPLACEMENT_RULE,
  readCoreMemoryTable,
  requireModelDecidedReplacement,
} from './core-memory-table.js';
export type { CoreMemoryReadOutcome, CoreMemoryReadReason, CoreMemoryRow } from './core-memory-table.js';
export {
  GROWTH_VALUE_CAP_UNDETERMINED,
  GROWTH_VALUE_IS_DERIVED,
  GROWTH_VALUE_SUM_RULE,
  computeGrowthValue,
} from './growth-value.js';
export type { GrowthValueOutcome, GrowthValueRow } from './growth-value.js';
// 第七组（本单 miss-mem7）：巩固级别三值／激活值与遗忘度独立／九字段在场判据
export { CONSOLIDATION_LEVELS, CONSOLIDATION_LEVEL_REJECTION, requireConsolidationLevel } from './consolidation-level.js';
export {
  ACTIVATION_MEASURES,
  FORGETTING_MEASURES,
  INDEPENDENCE_RULE,
  VIVID_RECALL_MISSING_DETAIL,
  judgeIndependentAxiom,
  separateActivationAndClarity,
} from './activation-clarity.js';
export type { ActivationClaritySample, IndependenceOutcome } from './activation-clarity.js';
export { FRAGMENT_FIELD_CONTRACT_NOTE, requireFragmentFields } from './field-contract.js';
export type { FragmentFieldReport } from './field-contract.js';
// 第八组（本单 miss-mem8）：情绪↔记忆三条线／唤起增益的时机分档／「冲击」的形状
export {
  LINE_PRODUCT_SHAPES,
  MEMORY_EDGE_SOURCE,
  MEMORY_EMOTION_LINES,
  NO_EMOTION_TO_MEMORY_EDGE,
  requireMemoryEdgeSource,
} from './emotion-memory-lines.js';
export type { MemoryEmotionLine } from './emotion-memory-lines.js';
export {
  AROUSAL_TIMING_ROWS,
  EXTRACTION_ALWAYS_HARMFUL,
  arousalEffectAt,
  requireEncodingHarmException,
} from './arousal-timing-effects.js';
export {
  SHOCK_CORRECTION_TERM,
  SHOCK_PRIMARY_TERM,
  SHOCK_SHAPE_NOTE,
  requireGainCap,
  requireShockTerms,
} from './shock-gain-shape.js';
// 第九组（本单 miss-mem9）：三条跨模块接口的方向／检索噪声 s 的取舍／关键原则七条
export {
  MEMORY_INTERFACE_EDGES,
  MEMORY_TO_APPRAISAL_NOTE,
  NO_DIRECT_EMOTION_EDGE,
  requireMemoryInterface,
} from './interface-edges.js';
export { NOISE_MAGNITUDE_UNDETERMINED, NOISE_TOO_SMALL_EFFECT, NOISE_TRADEOFF, requireNoiseParam } from './retrieval-noise.js';
export type { NoiseParamOutcome } from './retrieval-noise.js';
export {
  MEMORY_PRINCIPLES,
  NO_FULL_RETENTION,
  requireNoFullRetention,
  requirePrincipleLanding,
} from './core-principles.js';
// 第十组（本单 miss-mem10）：核心记忆的判据／成长值不衰减（回退＝脆性）／「越成形越难被改」不许写成公式
export {
  CORE_MEMORY_DEFINITION,
  CORE_MEMORY_NEAR_UNFORGETTABLE,
  CORE_MEMORY_NOT_MOST_IMPORTANT,
  requireCoreMemoryCriterion,
} from './core-memory-criterion.js';
export type { CoreMemoryCriterion } from './core-memory-criterion.js';
export {
  GROWTH_FORGETTING_BY_REPLACEMENT,
  GROWTH_NO_DECAY_RULE,
  GROWTH_REVERSAL_NOTE,
  requireNoGrowthDecay,
  requireReversalFromReplacement,
} from './growth-reversal.js';
export type { GrowthDecaySpec, GrowthReversalSpec } from './growth-reversal.js';
export {
  GROWTH_JUDGEMENTS,
  GROWTH_JUDGEMENT_NOT_FORMULA,
  GROWTH_NO_NEW_MECHANISM,
  GROWTH_NO_THRESHOLD_FORMULA,
  SEMANTIC_JUDGEMENT_AS_NUMBER,
  requireModelJudgement,
  requireNoGrowthThresholdFormula,
} from './growth-no-formula.js';
export type { GrowthFormulaSpec, GrowthJudgementSpec } from './growth-no-formula.js';
// 第十一组（本单 miss-mem11）：实际底色的定义（滤镜不是加法）／两个消费者／与评价偏见的作用域划分
export {
  ACTUAL_BASE_DERIVED,
  ACTUAL_BASE_FORMULA,
  ACTUAL_BASE_NO_CONSUMER_GAP,
  ACTUAL_BASE_NOT_BASELINE,
  ACTUAL_BASE_NOT_WRITABLE,
  requireActualBaseNotWritable,
  requireActualBaseTransform,
} from './actual-base-color.js';
export type { ActualBaseDerivedSpec, ActualBaseSpec } from './actual-base-color.js';
export {
  ACTUAL_BASE_CONSUMERS,
  NO_RAW_BASELINE,
  TWO_DERIVED_QUANTITIES,
  requireConsumerReadsActualBase,
} from './actual-base-consumers.js';
export type { ConsumerSpec } from './actual-base-consumers.js';
export {
  SCOPE_CRITERION,
  SCOPE_ROWS,
  SCOPE_SAME_EVIDENCE_TWICE,
  requireScopeDivision,
} from './bias-scope-division.js';
export type { ScopeSpec } from './bias-scope-division.js';
// 第十二组（本单 miss-mem12）：系统定位（库三性）／巩固＝转化不是保存／时间口径裁定块六行不得作依据
export {
  MEMORY_LIBRARY_PROPERTIES,
  MEMORY_LIBRARY_QUALITIES,
  MEMORY_LIBRARY_READERS,
  MEMORY_NOT_SPEECH_DECIDER,
  SYSTEM_ROLES,
  requireLibraryQuality,
  requireNotSpeechDecider,
} from './system-position.js';
export type { LibraryQualitySpec, SpeechRoleSpec } from './system-position.js';
export {
  CONSOLIDATION_DIRECTION,
  CONSOLIDATION_IS_TRANSFORM,
  CONSOLIDATION_MODE,
  requireConsolidationTransform,
} from './consolidation-transform.js';
export type { ConsolidationTransformSpec } from './consolidation-transform.js';
export {
  RULED_OUT_LINES,
  RULED_OUT_NOT_BASIS,
  RULING_ONLY_ADDS_LINES,
  TIME_RULING,
  requireBasisNotRuledOut,
} from './time-ruling-block.js';
export type { BasisSpec } from './time-ruling-block.js';
// 第十三组（本单 miss-mem13）：四类（情感记忆不是第四类）／与三部分架构的对接四行／遗忘不是被动的（两手段缺一不可）
export {
  EMOTION_MEMORY_IS_TAG,
  EMOTION_MEMORY_NOT_FOURTH,
  MEMORY_CLASSES,
  STORED_TYPES_ONLY_THREE,
  requireMemoryClass,
} from './memory-classification.js';
export type { MemoryClassSpec } from './memory-classification.js';
export { ARCHITECTURE_DOCKING, requireDocking } from './architecture-docking.js';
export type { DockingSpec } from './architecture-docking.js';
export {
  FORGETTING_MEANS,
  FORGETTING_MOOM_SOURCE,
  FORGETTING_NOT_PASSIVE,
  FORGETTING_PURPOSE,
  requireForgettingMeans,
  requireForgettingNotPassive,
} from './forgetting-not-passive.js';
export type { ForgettingMeansSpec, ForgettingModeSpec } from './forgetting-not-passive.js';
// 第十四组（本单 miss-mem14）：艾宾浩斯曲线形状与四点保留率／理论来源三行（第三行是补充）／编码时的三个输入（不是同义词）
export {
  RETENTION_POINTS,
  RETENTION_SHAPE,
  requireRetentionPoint,
} from './ebbinghaus-retention.js';
export type { RetentionSpec } from './ebbinghaus-retention.js';
export {
  THEORY_SOURCES,
  THEORY_SOURCE_SUPPLEMENT,
  requireTheorySources,
} from './memory-theory-sources.js';
export type { TheorySourceSpec } from './memory-theory-sources.js';
export {
  ENCODING_INPUTS,
  ENCODING_INPUTS_NOT_SYNONYMS,
  ENCODING_INPUTS_TOGETHER,
  requireEncodingInput,
} from './encoding-three-inputs.js';
export type { EncodingInputSpec } from './encoding-three-inputs.js';
// 第十五组（本单 miss-mem15）：上下游与「需要模型」接口位置／§8.2 三档递进（档位不可跳）／§11.1 两通道各对应哪种体验
export {
  DOWNSTREAM_SINKS,
  INTERFACE_POSITION_HEADING,
  NEEDS_MODEL_DEGREE,
  NEEDS_MODEL_ITEMS,
  UPSTREAM_SOURCES,
  requireInterfaceEdge,
  requireNeedsModel,
} from './interface-position.js';
export type { InterfaceEdgeSpec } from './interface-position.js';
export {
  ENCODING_GRADES,
  requireEncodingGrade,
} from './encoding-inputs-graded.js';
export type { EncodingGradeSpec } from './encoding-inputs-graded.js';
export {
  CHANNEL_EXPERIENCES,
  EMOTION_RESONANCE_CHANNEL,
  FUZZY_CHANNEL_RULE,
  WHY_KEPT,
  requireChannelExperience,
} from './fuzzy-channel-experience.js';
export type { ChannelExperienceSpec } from './fuzzy-channel-experience.js';
export {
  MODEL_WRITEBACK_PATHS,
  SEVENTH_PATH_NOT_IN_TABLE,
  SEVENTH_WRITEBACK_PATH,
  WRITEBACK_TABLE_COUNT,
  requireWritebackPath,
} from './model-writeback-paths.js';
export type { WritebackPathSpec } from './model-writeback-paths.js';
export {
  OFFSET_GUARDRAILS,
  OFFSET_SAME_RULES_AS_INIT,
  requireOffsetGuardrail,
} from './offset-guardrails.js';
export type { OffsetGuardrailSpec } from './offset-guardrails.js';
export {
  BASE_VALUE_NEVER_UPDATED,
  GROWTH_ANSWER,
  GROWTH_PROPERTIES,
  GROWTH_QUESTION,
  GROWTH_REVERSIBLE_IS_KEY,
  GROWTH_SECTION_ROLE,
  GROWTH_WITHOUT_REVERSIBLE,
  requireGrowthProperty,
} from './growth-properties.js';
export type { GrowthPropertySpec } from './growth-properties.js';
export {
  ATTENTION_GATE,
  UNSEEN_NOT_REMEMBERED,
  WITHOUT_WORLD_EVENT_MEMORY,
  WORLD_EVENT_IS_MEMORY_CANDIDATE,
  requireWorldEventMemoryCandidate,
} from './world-event-memory-candidate.js';
export type { WorldEventMemorySpec } from './world-event-memory-candidate.js';
export {
  DOWNSTREAM_SPEC_WINS,
  FLOW_SECTION_NOT_AUTHORITY,
  FLOW_SECTION_RULING,
  requireFlowSectionAuthority,
} from './flow-section-authority.js';
export type { FlowSectionClaim } from './flow-section-authority.js';
export {
  AROUSAL_NEGATIVE_COLLINEAR,
  COLLINEARITY_IS_CHOICE,
  TEN_DIM_IS_SIMULATED_STATE,
  TRADEOFF_MUST_BE_STATED,
  TRADEOFF_WHY_STATED,
  requireTenDimTradeoff,
} from './ten-dim-tradeoff.js';
export type { TenDimTradeoffSpec } from './ten-dim-tradeoff.js';
export { NOISE_IS_DESIGN_POINT, NOISE_LARGE_END, NOISE_SMALL_END, requireNoiseEndSemantics } from './retrieval-noise-ends.js';
export type { NoiseEnd, NoiseEndClaim } from './retrieval-noise-ends.js';
export { GROWTH_BOTH_ENDS_INSIDE, MEMORY_TABLE_IS_OWN, NOT_CROSS_MODULE_INPUT_EDGE, READ_CORE_MEMORY_MUST_BE_REGISTERED, requireInternalPath } from './internal-path-not-cross-edge.js';
export type { InternalPathClaim } from './internal-path-not-cross-edge.js';
// 第十六组（本单 batch-memory）：九字段宿主投影／检索概率进通路／曲线运行时读数与形状判据／三触发接写点
// ⚠️ 本文件已达 395 行（红线＝单文件 ≤400）⇒ 九行导出聚合到 `batch-memory-exports.ts`，此处只用一行转出（不改既有行）。
export * from './batch-memory-exports.js';
