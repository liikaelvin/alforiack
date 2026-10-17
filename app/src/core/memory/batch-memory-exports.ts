/**
 * core/memory/batch-memory-exports.ts —— 本单（`batch-memory`）新增四件的**导出聚合**
 *
 * 为什么另起一件：`index.ts` 已 395 行，结构性红线是**单文件 ≤ 400 行**（`check-code-health.mjs` ①，口径＝团队构造）。
 * 本单新增 4 个模块、9 行导出，直接追进 `index.ts` 会越线（实测 `core/memory/index.ts:405` ⇒ ① FAIL）。
 * ⇒ 聚合放到本文件（≤ 400 行约束同样适用于本件），`index.ts` 只用**一行** `export *` 转出，既不改既有行也不越线。
 *
 * 边界：本文件**没有实现**，只有 `export ... from`；不含数值、不含写操作。
 */

// 九字段 ⇄ 存储记录宿主投影（主表 MEM 片 `L204~L215︱P`）
export { FIELD_HOSTS, FRAGMENT_HOST_CONTRACT_NOTE, assertFieldHostTable, judgeFragmentHosts } from './field-hosts.js';
export type { FieldHost, FragmentHostReport } from './field-hosts.js';
// 检索概率进检索通路（`L266~L272︱P`）
export { PROBABILITY_ORDERING_NOTE, retrievalProbabilities } from './retrieval-probability.js';
export type { ProbabilityOutcome, ProbabilityRow } from './retrieval-probability.js';
// 艾宾浩斯曲线的运行时读数与形状判据（`L307~L312︱P`）
export { RETENTION_DOMAIN, RETENTION_TAIL_RULE, minutesOfLabel, retentionAt, retentionShapeViolations } from './ebbinghaus-retention.js';
export type { RetentionPointNumeric } from './ebbinghaus-retention.js';
// 三触发判定接到巩固写点（`L361~L367︱P`）
export { TRIGGER_WIRING_NOTE, consolidateOnTrigger } from './consolidation-wiring.js';
export type { ConsolidationTriggeredInput, ConsolidationTriggeredOutcome } from './consolidation-wiring.js';
