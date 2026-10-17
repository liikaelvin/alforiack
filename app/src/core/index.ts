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
export type { TurnDeps, TurnInput, TurnResult } from './turn.js';
export {
  EXPRESSION_DIMENSIONS,
  EXPRESSION_DIMENSION_COUNT,
  EXPRESSION_BLOCK_LABEL,
  renderExpression,
} from './expression.js';
export type { DimensionKind, DimensionSpec } from './expression.js';
// 阶段 2:档案编译链的**可执行部分**(一致性 A–D / 稳定性 E / 口径 32·29 / G-008 标记)。
export * from './compile/index.js';
// 阶段 3:数值层的**结构**(未定常数一律留空)+ 轮内相位 + 熔断乙。
export * from './numeric/index.js';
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
