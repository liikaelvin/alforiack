/**
 * adapters/charter-runtime.ts —— 〔B3 接口／B4 起停＋续跑〕**常驻章程 runtime 的汇总出口**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md`：
 * - §二「调度器：按章程发请求、收信号、记台账、重启后续跑」＋「章程随 `serve.js` 起停」；
 * - §七「进程：调度器随 `serve.js` 起停；关窗杀后端 ⇒ 下次 `/app/open` 按台账续跑」；
 * - §三.2「重启时扫未完成的 run：从最后一条成功 step 的下一步接着跑」；
 * - §四「换件验收：加一本新章程＋一个新模块，调度器一行不改，能跑」；
 * - §十 B3（接口）／B4（`serve.ts` 接到这里 ＋ 断电续跑判据）。
 *
 * ## 拆分（本文件保留接口形状、`createCharterRuntime` 与 `runJob`；其余实现按职责外移）
 * | 件 | 职责 |
 * |---|---|
 * | `charter-runtime-shared.ts` | 统一抛法 ＋ 对象／有限数的形状判据 |
 * | `charter-runtime-gate.ts` | legacy／charter 二选一硬闸 ＋ 进程级常驻句柄 |
 * | `charter-runtime-jobs.ts` | 活／信号／读数／`CharterRuntime` 的公共形状 |
 * | `charter-runtime-journal.ts` | 台账 `params.job` 的翻译：kind／版本表、入账副本、从台账把活造回来 |
 * | `charter-runtime-ids.ts` | runId 算法（写链内容哈希／一轮不撞号）＋ 信号 → 活 |
 * | `charter-runtime-context.ts` | 内部状态与常驻能力表的初始装配 |
 * | `charter-runtime-ledger.ts` | 入队即写台账／失败点名／状态读数／跑完记账（依赖账） |
 * | `charter-runtime-pump.ts` | 队列泵（一件一件跑、跑空即停、等跑空） |
 * | `charter-runtime-resume.ts` | 断电续跑：扫台账、补缺的前置台账、按依赖账排队 |
 * | `charter-runtime-lifecycle.ts` | 起停与入队（`start`／`stop`／`enqueue`／`enqueueTidyRound`／`registerCapability`） |
 * | `charter-runtime-shutdown.ts` | 停服兜底（有上限地等 `stop()`） |
 *
 * ## 三条独立链的编排（〔B5b〕，口径未变）
 * `enqueueTidyRound` 把一轮拆成**三条独立链、三份台账**：挂桩＋期待各自入队，两条都**完成**才入队信念
 * （`recordOutcome` 的依赖账逐条扣：`blocked`／`failed`／`skipped-batch` **不删欠账、不触发信念**）。
 * 断电续跑时，被捞回的前置链会把它那一轮账**重新挂上**，于是「重启后信念仍只在两条前置都完成之后跑」不因断电而松。
 *
 * ## enqueue 只排队，不跑
 * `start()` 起泵后按入队顺序**一个一个**跑（不并发：台账／数据件都是单写者）；`stop()` 停收新活、
 * 等在飞那一拍收尾后返回；队里剩下的留在队里，下次 `start()` 接着跑。
 */

import type { CharterHandler } from '../core/charter/index.js';
import { createCharterScheduler } from '../core/charter/scheduler.js';
import { memoryMaintainCharterOf } from '../core/charter/memory-maintain.js';
import { memoryBeliefCharterOf } from '../core/charter/memory-belief.js';
import { memoryExpectationCharterOf } from '../core/charter/memory-expectation.js';
import { memoryTidyCharterOf } from '../core/charter/memory-tidy.js';
import { memoryWriteCharterOf } from '../core/charter/memory-write.js';
import { createRuntimeState } from './charter-runtime-context.js';
import type { RuntimeState } from './charter-runtime-context.js';
import { charterIdOf } from './charter-runtime-journal.js';
import { enqueueOf, enqueueTidyRoundOf, registerCapabilityOf, startOf, stopOf } from './charter-runtime-lifecycle.js';
import {
  inputOfBelief,
  inputOfExpectation,
  inputOfMaintain,
  inputOfMemoryWrite,
  inputOfTidy,
  journaledParamsOf,
  markNotStartedFailed,
  outcomeOf,
  recordOutcome,
  statusOf,
} from './charter-runtime-ledger.js';
import { whenIdleOf } from './charter-runtime-pump.js';
import type { RunJobOf } from './charter-runtime-pump.js';
import type {
  CharterRuntime,
  CharterRuntimeJob,
  CharterRuntimeOptions,
  CharterRuntimeOutcome,
  CharterRuntimeStatus,
  CharterRuntimeTidyRoundInput,
} from './charter-runtime-jobs.js';
import { stateFileOf, runDirOf } from '../core/charter/index.js';

/**
 * 一轮三条链的入队读数（只报排了什么；结果按各自台账落盘）。
 *
 * `belief: null` **只表示「`enqueueTidyRound` 返回这一刻还没到信念入队时点」**——
 * 信念要等两条前置都 `completed` 才由依赖账入队。它是**时点语义**，不是「信念没入队」的自证：
 * 无论实现怎么错，这个字段在这里都是 `null`。要证明「信念还没排队」请读 `queued`（只有两条前置）、
 * `status().lastOutcomes`（没有 memory-belief）与信念台账的 `steps.jsonl`（还没有 ok 行）。
 */
export interface CharterRuntimeTidyRoundReading {
  readonly accepted: boolean;
  readonly roundId: string;
  readonly runIds: { readonly peg: string; readonly expectation: string; readonly belief: string | null };
  /** 这一拍真正进了队列的 runId（信念不在里面：它由依赖账入队）。 */
  readonly queued: readonly string[];
  readonly position: number;
}

/** 跑一件活（每件活一个调度器：章程实例按 run 造，能力表共用）。 */
async function runJobOf(state: RuntimeState, job: CharterRuntimeJob): Promise<void> {
  const scheduler = createCharterScheduler({
    registry: state.base.registry,
    runsDir: state.runsDir,
    io: state.io,
    now: state.now,
    ...(state.options.sleep === undefined ? {} : { sleep: state.options.sleep }),
    log: state.log,
  });
  const charterId = charterIdOf(job);
  try {
    if (job.kind === 'memory-write') {
      const input = inputOfMemoryWrite(state, job);
      scheduler.registerCharter(memoryWriteCharterOf(input), `${charterId}:${job.runId}`);
      const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(state, job));
      recordOutcome(state, outcomeOf(job.kind, job.runId, outcome));
      return;
    }
    if (job.kind === 'memory-tidy') {
      const input = inputOfTidy(state, job);
      scheduler.registerCharter(memoryTidyCharterOf(input), `${charterId}:${job.runId}`);
      const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(state, job));
      recordOutcome(state, outcomeOf(job.kind, job.runId, outcome));
      return;
    }
    if (job.kind === 'memory-expectation') {
      const input = inputOfExpectation(state, job);
      scheduler.registerCharter(memoryExpectationCharterOf(input), `${charterId}:${job.runId}`);
      const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(state, job));
      recordOutcome(state, outcomeOf(job.kind, job.runId, outcome));
      return;
    }
    if (job.kind === 'memory-belief') {
      const input = inputOfBelief(state, job);
      scheduler.registerCharter(memoryBeliefCharterOf(input), `${charterId}:${job.runId}`);
      const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(state, job));
      recordOutcome(state, outcomeOf(job.kind, job.runId, outcome));
      return;
    }
    if (job.kind === 'custom') {
      // 〔B4〕换件：章程随活进来（`core/charter/**` 一行不改），能力由 `registerCapability` 事先挂好。
      scheduler.registerCharter(job.charter, `custom:${job.runId}`);
      const outcome = await scheduler.start(job.runId, job.charter.id, journaledParamsOf(state, job));
      recordOutcome(state, outcomeOf(job.kind, job.runId, outcome));
      return;
    }
    const input = inputOfMaintain(state, job);
    scheduler.registerCharter(memoryMaintainCharterOf(input), `${charterId}:${job.runId}`);
    const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(state, job));
    recordOutcome(state, outcomeOf(job.kind, job.runId, outcome));
  } catch (error) {
    // 「没跑起来」（章程拒收／台账写不进／未知能力）不猜重试：记一条 `failed`，原因点名，泵继续跑下一件。
    const detail = error instanceof Error ? error.message : String(error);
    markNotStartedFailed(state, job, detail);
    recordOutcome(state, Object.freeze({
      kind: job.kind,
      runId: job.runId,
      charterId,
      status: 'failed' as const,
      executed: Object.freeze([] as string[]) as readonly string[],
      attempts: 0,
      stoppedAtStepId: null,
      errorCode: `runtime-error: ${detail}`,
      stateFile: stateFileOf(runDirOf(state.runsDir, job.runId)),
    }) as CharterRuntimeOutcome);
  }
}

/** 建一份常驻 runtime（不建目录、不读盘；第一次写台账时调度器自己落盘）。 */
export function createCharterRuntime(options: CharterRuntimeOptions = {}): CharterRuntime {
  const state = createRuntimeState(options);
  const runJob: RunJobOf = runJobOf;
  return Object.freeze({
    start: (): Promise<CharterRuntimeStatus> => startOf(state, runJob),
    stop: (): Promise<CharterRuntimeStatus> => stopOf(state),
    enqueue: (job: CharterRuntimeJob) => enqueueOf(state, job, runJob),
    enqueueTidyRound: (input: CharterRuntimeTidyRoundInput) => enqueueTidyRoundOf(state, input, runJob),
    registerCapability: (name: string, handler: CharterHandler): void => registerCapabilityOf(state, name, handler),
    statusOf: () => statusOf(state),
    whenIdle: () => whenIdleOf(state),
  });
}

export {
  CHARTER_RUNTIME_FLAG_VALUES,
  charterRuntimeEnabledNow,
  MEMORY_RUNTIME_LEGACY_SWITCH,
  memoryRuntimeGateOf,
  memoryRuntimeModeNow,
  installCharterRuntime,
  residentCharterRuntime,
} from './charter-runtime-gate.js';
export type { MemoryRuntimeGateReading, MemoryRuntimeMode } from './charter-runtime-gate.js';

export {
  CHARTER_RUN_JOB_PARAM,
  CHARTER_ROUND_SPEC_PARAM,
} from './charter-runtime-jobs.js';
export type {
  CharterRuntimeWriteJob,
  CharterRuntimeTidyJob,
  CharterRuntimeExpectationJob,
  CharterRuntimeBeliefJob,
  CharterRuntimeTidyRoundInput,
  CharterRuntimeMaintainJob,
  CharterRuntimeCustomJob,
  CharterRuntimeJob,
  CharterMemoryWriteSignal,
  CharterRuntimeSignal,
  CharterSignalReading,
  CharterRuntimeOutcome,
  CharterRoundBlockReading,
  CharterRuntimeStatus,
  CharterRuntimeEnqueueReading,
  CharterRuntime,
  CharterRuntimeOptions,
} from './charter-runtime-jobs.js';

export { charterRuntimeJobFromJournal } from './charter-runtime-journal.js';
export {
  memoryWriteRunIdOf,
  uniqueCharterRunIdOf,
  charterRuntimeJobOfSignal,
  enqueueCharterSignal,
} from './charter-runtime-ids.js';
export type { CharterRunIdSeed } from './charter-runtime-ids.js';

export {
  DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS,
  stopCharterRuntimeWithin,
} from './charter-runtime-shutdown.js';
export type { CharterShutdownReading } from './charter-runtime-shutdown.js';
