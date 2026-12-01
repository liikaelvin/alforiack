/**
 * core —— 核心层
 *
 * 阶段 0:时间契约 + 数据模型骨架;阶段 1:注入 / 断面组装 + 最小闭环编排
 * (都不含角色逻辑:`team/spec-stage0.md` §4、`team/spec-stage1.md` §4)。
 * 导入禁令(A1/R2):**0 裸包、0 引用适配层** —— 本目录所有导入都是相对路径。
 */
export { DeltaT, everyAtLeast, everyExactly, elapsedBetweenMarks } from './time.js';
export { elapsedBetweenRecords } from './state.js';
export { assembleInjection } from './injection.js';
export { runTurn } from './turn.js';
export { EXPRESSION_DIMENSIONS, EXPRESSION_DIMENSION_COUNT, EXPRESSION_BLOCK_LABEL, renderExpression, } from './expression.js';
// 阶段 2:档案编译链的**可执行部分**(一致性 A–D / 稳定性 E / 口径 32·29 / G-008 标记)。
export * from './compile/index.js';
// 阶段 3:数值层的**结构**(未定常数一律留空)+ 轮内相位 + 熔断乙。
export * from './numeric/index.js';
export { D_INTERNAL_ORDER, PHASE_ORDER, PHASE_SPECS, runPhases, validatePhaseDependencies, validatePhaseOrder, } from './phase-order.js';
export { guardedComplete, withFuseB } from './fuse.js';
