/**
 * core/charter/index.ts —— 〔B0〕章程调度的统一出口（只做 re-export，零逻辑）
 *
 * 依赖方向（一层都不许倒）：
 * ```
 * contract.ts（纯形状/校验）
 *   ├─ registry.ts（capability → handler，纯内存）
 *   ├─ atomic.ts（.tmp→rename→回读；fsync 在 io 口里）
 *   │    └─ output.ts（产出封套：at/runId/stepId/prev ＋ 幂等判据）
 *   │    └─ ledger.ts（state.json ＋ steps.jsonl，路径注入）
 *   └─ scheduler.ts（顺序发请求／执行章程 onError／记台账／续跑）
 * ```
 * 各批只往这套件上挂章程（`memory-write`／`memory-tidy`／…）与能力实现，不改调度器（§四「换件验收」）。
 */

export {
  CHARTER_CONTRACT_VERSION,
  CHARTER_ON_ERROR_ACTIONS,
  SUPPORTED_CHARTER_VERSIONS,
  assertKnownCapabilities,
  maxAttemptsOf,
  validateCharter,
  validateResponse,
} from './contract.js';
export type {
  CharterDefinition,
  CharterOnError,
  CharterOnErrorAction,
  CharterRequest,
  CharterResponse,
  CharterResponseStatus,
  CharterStep,
} from './contract.js';

export { createCapabilityRegistry } from './registry.js';
export type { CharterCapabilityRegistry, CharterHandler } from './registry.js';

export {
  NODE_IO,
  readJsonFile,
  readTextFile,
  writeJsonFileAtomic,
  writeTextAtomic,
} from './atomic.js';
export type { CharterAtomicWrite, CharterIo } from './atomic.js';

export {
  CHARTER_OUTPUT_SCHEMA,
  CHARTER_OUTPUT_VERSION,
  charterOutputOf,
  isCharterOutputOf,
  parseCharterOutput,
  readCharterOutput,
  writeCharterOutput,
} from './output.js';
export type { CharterOutputEnvelope } from './output.js';

export {
  CHARTER_STATE_VERSION,
  CHARTER_STEP_LINE_VERSION,
  appendStepLine,
  assertRunId,
  attemptsOfStep,
  lastOkOutputs,
  newRunState,
  parseRunState,
  parseStepLine,
  readRunState,
  readStepLines,
  resumeIndexOf,
  runDirOf,
  stateFileOf,
  stepsFileOf,
  writeRunState,
} from './ledger.js';
export type { RunState, RunStatus, StepLine, StepLineStatus } from './ledger.js';

export { createCharterScheduler } from './scheduler.js';
export type { CharterScheduler, CharterSchedulerOptions, RunOutcome } from './scheduler.js';
