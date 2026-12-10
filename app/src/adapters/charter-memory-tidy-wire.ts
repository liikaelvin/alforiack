/**
 * adapters/charter-memory-tidy-wire.ts —— 〔B5b〕**三条独立链的十一个能力实现 ＋ 接线口**（汇总出口）
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` §十一（修订口径，**权威**）：
 * - §11.1 三条独立链：整理挂桩（`memory.tidy.plan`／`memory.peg.index`）、期待（`memory.expectation.continue`，
 *   **不读 peg**）、信念（`memory.belief.round`／`memory.chain.settle`，继承无损事实＋回源细节）；
 * - §11.3 继承规则（噪声不平方）：抄写／整理／期待／信念之间只传无损事实，解释性文字回源；
 * - §11.4 B5b：拆章程，runtime 按「打包 → 挂桩＋期待 → 信念」编排；
 * - §三（每步先原子写、再回信号）／§三.3（`(runId, stepId)` 幂等）／§四（章程调能力，不调模块名）。
 *
 * ## 拆分（本文件只做汇总出口：实现全在下面几个职责件里，对外导出名逐字不变）
 * | 件 | 职责 |
 * |---|---|
 * | `charter-memory-tidy-wire-shared.ts` | 三条链共用的落点常量／开关／参数与封套小件／计划件形状 |
 * | `charter-memory-tidy-wire-tidy.ts` | 整理挂桩链（`tidy.plan`→`peg.index`）的能力实现与接线 |
 * | `charter-memory-tidy-wire-expectation.ts` | 期待独立链（`expectation.continue`）的能力实现与接线 |
 * | `charter-memory-tidy-wire-belief.ts` | 信念汇总链（`belief.round`→`chain.settle`）的能力实现与接线 |
 * | `charter-memory-tidy-wire-maintain.ts` | 维护章程（`merge.periods`→`chain.expire`）的能力实现与接线 |
 * | `charter-memory-tidy-wire-runs.ts` | 四条直跑入口 ＋ runId 生成 ＋ 各链读数类型 |
 * | `charter-memory-tidy-wire-readings.ts` | 给 `ui-api.ts:postTurnWork` 用的读数投影 |
 *
 * 三条链的边界（谁读谁）不变：
 * | 链 | handler | 输入 | 写 |
 * |---|---|---|---|
 * | 整理挂桩 | `tidyPlan`／`pegIndex` | 块链（定位 ref）、桩表、索引 | `memory-index.json` 的 `pegs`（块一字不动） |
 * | 期待 | `expectationContinue` | **块原文**（`topic-store.json`）、链文件、参数件 | `expectation-chains.json` |
 * | 信念 | `beliefRound`／`chainSettle` | 索引（挂桩产物＋读数）、块链（回源原文/tokens）、链文件、信念库、参数件 | `beliefs.json`、链文件（结账） |
 *
 * 期待的 handler **不读索引、不读桩**：它的 `params` 里没有 `indexFile`／`pegs`（章程那一侧也没有）。
 * 算法的唯一一份仍在各链自己的职责件里；本文件一个算法都没有，只转发。
 */

export {
  MEMORY_TIDY_TOPIC_STORE_FILE,
  MEMORY_TIDY_INDEX_FILE,
  MEMORY_TIDY_CHAIN_FILE,
  MEMORY_TIDY_BELIEF_STORE_FILE,
  MEMORY_TIDY_PARAMS_FILE,
  MEMORY_TIDY_BELIEF_READINGS_FILE,
  MEMORY_MAINTAIN_TOPIC_STORE_FILE,
  MEMORY_MAINTAIN_CHAIN_FILE,
  MEMORY_MAINTAIN_PARAMS_FILE,
  MEMORY_TIDY_FLAG_VALUES,
  memoryTidyCharterEnabled,
} from './charter-memory-tidy-wire-shared.js';
export type { MemoryTidyHandlerOptions, MemoryTidyWireOptions } from './charter-memory-tidy-wire-shared.js';

export {
  createMemoryTidyHandlers,
  registerMemoryTidyCapabilities,
  createMemoryTidyWire,
  registerMemoryTidyCharter,
} from './charter-memory-tidy-wire-tidy.js';

export {
  createMemoryExpectationHandlers,
  registerMemoryExpectationCapabilities,
  createMemoryExpectationWire,
  registerMemoryExpectationCharter,
} from './charter-memory-tidy-wire-expectation.js';

export {
  createMemoryBeliefHandlers,
  registerMemoryBeliefCapabilities,
  createMemoryBeliefWire,
  registerMemoryBeliefCharter,
} from './charter-memory-tidy-wire-belief.js';

export {
  createMemoryMaintainHandlers,
  registerMemoryMaintainCapabilities,
  createMemoryMaintainWire,
  registerMemoryMaintainCharter,
} from './charter-memory-tidy-wire-maintain.js';
export type {
  MemoryMaintainHandlerOptions,
  MemoryMaintainMergeBody,
  MemoryMaintainWireOptions,
} from './charter-memory-tidy-wire-maintain.js';

export {
  memoryTidyRunIdOf,
  memoryTidyRoundIdOf,
  memoryTidyChainRunIdsOf,
  memoryMaintainRunIdOf,
  runMemoryTidyCharter,
  runMemoryExpectationCharter,
  runMemoryBeliefCharter,
  runMemoryTidyThreeChains,
  runMemoryMaintainCharter,
} from './charter-memory-tidy-wire-runs.js';
export type {
  MemoryTidyRunReading,
  MemoryExpectationRunReading,
  MemoryBeliefRunReading,
  MemoryThreeChainsPaths,
  MemoryChainRunInput,
  MemoryTidyRunInput,
  MemoryThreeChainsRunReading,
  MemoryMaintainRunReading,
  MemoryMaintainRunInput,
} from './charter-memory-tidy-wire-runs.js';

export {
  memoryTidyReadingOf,
  memoryTidyEnqueuedReadingOf,
  memoryMaintainMergeReadingOf,
  readTidyJson,
} from './charter-memory-tidy-wire-readings.js';
export type {
  MemoryTidyReadingProjection,
  MemoryMaintainMergeProjection,
} from './charter-memory-tidy-wire-readings.js';
