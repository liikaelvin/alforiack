/**
 * adapters/charter-runtime-ledger.ts —— 台账与读数：入队即写台账、失败点名、状态读数、跑完记账（依赖账）
 *
 * 本件只动台账／内存读数：不跑活、不从台账续跑（续跑见 `charter-runtime-resume.ts`）。
 */

import { newRunState, readRunState, runDirOf, stateFileOf, writeRunState } from '../core/charter/index.js';
import type { RunOutcome } from '../core/charter/index.js';
import type { MemoryMaintainCharterInput } from '../core/charter/memory-maintain.js';
import type { MemoryBeliefCharterInput } from '../core/charter/memory-belief.js';
import type { MemoryExpectationCharterInput } from '../core/charter/memory-expectation.js';
import type { MemoryTidyCharterInput } from '../core/charter/memory-tidy.js';
import { memoryWriteFilesOf } from '../core/charter/memory-write.js';
import type { MemoryWriteCharterInput } from '../core/charter/memory-write.js';
import {
  MEMORY_TIDY_BELIEF_READINGS_FILE,
  MEMORY_TIDY_BELIEF_STORE_FILE,
  MEMORY_TIDY_CHAIN_FILE,
  MEMORY_TIDY_INDEX_FILE,
  MEMORY_TIDY_PARAMS_FILE,
  MEMORY_TIDY_TOPIC_STORE_FILE,
} from './charter-memory-tidy-wire.js';
import { MEMORY_WRITE_INDEX_FILE, MEMORY_WRITE_RECORDS_DIR, MEMORY_WRITE_STORE_FILE } from './charter-memory-write-wire.js';
import type { RuntimeState } from './charter-runtime-context.js';
import { CHARTER_RUN_JOB_PARAM } from './charter-runtime-jobs.js';
import type {
  CharterRoundBlockReading,
  CharterRuntimeBeliefJob,
  CharterRuntimeExpectationJob,
  CharterRuntimeJob,
  CharterRuntimeMaintainJob,
  CharterRuntimeOutcome,
  CharterRuntimeStatus,
  CharterRuntimeTidyJob,
  CharterRuntimeTidyRoundInput,
  CharterRuntimeWriteJob,
} from './charter-runtime-jobs.js';
import { charterIdOf, charterVersionOf, journalSpecOf } from './charter-runtime-journal.js';

/** 常驻能力表里**现取**的能力名（换件新挂的能力这就能看见，不另存一份会发霉的快照）。 */
export function capabilitiesOf(state: RuntimeState): readonly string[] {
  return Object.freeze([...state.base.registry.names()]);
}

/**
 * 一件活 → 那本内建章程的实例入参（**唯一出处**：`runJob` 与「入队即写台账」都用这几个，
 * 免得台账里的 `params` 与实际起跑用的入参分成两份写法、日后各走各的）。
 */
const inputOfMemoryWrite = (state: RuntimeState, job: CharterRuntimeWriteJob): MemoryWriteCharterInput => ({
  runId: job.runId,
  runsDir: state.runsDir,
  recordsDir: job.recordsDir ?? MEMORY_WRITE_RECORDS_DIR,
  storeFile: job.storeFile ?? MEMORY_WRITE_STORE_FILE,
  indexFile: job.indexFile ?? MEMORY_WRITE_INDEX_FILE,
  atEpochSeconds: job.atEpochSeconds,
  recordLines: job.recordLines,
});
const inputOfTidy = (state: RuntimeState, job: CharterRuntimeTidyJob): MemoryTidyCharterInput => ({
  runId: job.runId,
  runsDir: state.runsDir,
  seg: job.seg,
  atEpochSeconds: job.atEpochSeconds,
  pegs: job.pegs,
  topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
  indexFile: job.indexFile ?? MEMORY_TIDY_INDEX_FILE,
});
const inputOfExpectation = (state: RuntimeState, job: CharterRuntimeExpectationJob): MemoryExpectationCharterInput => ({
  runId: job.runId,
  runsDir: state.runsDir,
  seg: job.seg,
  atEpochSeconds: job.atEpochSeconds,
  deadlineEpochSeconds: job.deadlineEpochSeconds,
  topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
  chainFile: job.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
  paramsFile: job.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
});
const inputOfBelief = (state: RuntimeState, job: CharterRuntimeBeliefJob): MemoryBeliefCharterInput => ({
  runId: job.runId,
  runsDir: state.runsDir,
  atEpochSeconds: job.atEpochSeconds,
  deadlineEpochSeconds: job.deadlineEpochSeconds,
  indexFile: job.indexFile ?? MEMORY_TIDY_INDEX_FILE,
  topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
  chainFile: job.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
  beliefStoreFile: job.beliefStoreFile ?? MEMORY_TIDY_BELIEF_STORE_FILE,
  paramsFile: job.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
  readingsFile: job.readingsFile ?? MEMORY_TIDY_BELIEF_READINGS_FILE,
});
const inputOfMaintain = (state: RuntimeState, job: CharterRuntimeMaintainJob): MemoryMaintainCharterInput => ({
  runId: job.runId,
  runsDir: state.runsDir,
  nowEpochSeconds: job.nowEpochSeconds,
  topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
  chainFile: job.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
  paramsFile: job.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
});

export { inputOfMemoryWrite, inputOfTidy, inputOfExpectation, inputOfBelief, inputOfMaintain };

/** 一轮三条链的 runId 与三件活（`enqueueTidyRound` 与续跑重建共用这一份口径）。 */
export function tidyRoundJobsOf(state: RuntimeState, input: CharterRuntimeTidyRoundInput): {
  readonly runIds: { readonly peg: string; readonly expectation: string; readonly belief: string };
  readonly peg: CharterRuntimeTidyJob;
  readonly expectation: CharterRuntimeExpectationJob;
  readonly belief: CharterRuntimeBeliefJob;
} {
  const runIds = Object.freeze({
    peg: `${input.roundId}-peg`,
    expectation: `${input.roundId}-exp`,
    belief: `${input.roundId}-bel`,
  });
  const peg: CharterRuntimeTidyJob = Object.freeze({
    kind: 'memory-tidy' as const,
    runId: runIds.peg,
    seg: input.seg,
    atEpochSeconds: input.atEpochSeconds,
    pegs: input.pegs,
    ...(input.topicStoreFile === undefined ? {} : { topicStoreFile: input.topicStoreFile }),
    ...(input.indexFile === undefined ? {} : { indexFile: input.indexFile }),
  });
  const expectation: CharterRuntimeExpectationJob = Object.freeze({
    kind: 'memory-expectation' as const,
    runId: runIds.expectation,
    seg: input.seg,
    atEpochSeconds: input.atEpochSeconds,
    deadlineEpochSeconds: input.deadlineEpochSeconds,
    ...(input.topicStoreFile === undefined ? {} : { topicStoreFile: input.topicStoreFile }),
    ...(input.chainFile === undefined ? {} : { chainFile: input.chainFile }),
    ...(input.paramsFile === undefined ? {} : { paramsFile: input.paramsFile }),
  });
  const belief: CharterRuntimeBeliefJob = Object.freeze({
    kind: 'memory-belief' as const,
    runId: runIds.belief,
    atEpochSeconds: input.atEpochSeconds,
    deadlineEpochSeconds: input.deadlineEpochSeconds,
    ...(input.topicStoreFile === undefined ? {} : { topicStoreFile: input.topicStoreFile }),
    ...(input.indexFile === undefined ? {} : { indexFile: input.indexFile }),
    ...(input.chainFile === undefined ? {} : { chainFile: input.chainFile }),
    ...(input.beliefStoreFile === undefined ? {} : { beliefStoreFile: input.beliefStoreFile }),
    ...(input.paramsFile === undefined ? {} : { paramsFile: input.paramsFile }),
    ...(input.readingsFile === undefined ? {} : { readingsFile: input.readingsFile }),
  });
  return Object.freeze({ runIds, peg, expectation, belief });
}

/** 台账 `params` 里**章程自己那几格**（与改前逐字相同；`params.job` 由 `journaledParamsOf` 另加）。 */
export function charterParamsOf(state: RuntimeState, job: CharterRuntimeJob): Readonly<Record<string, unknown>> {
  if (job.kind === 'memory-write') {
    const input = inputOfMemoryWrite(state, job);
    return Object.freeze({ atEpochSeconds: input.atEpochSeconds, seg: memoryWriteFilesOf(input).seg });
  }
  if (job.kind === 'memory-tidy') {
    const input = inputOfTidy(state, job);
    return Object.freeze({ atEpochSeconds: input.atEpochSeconds, seg: input.seg });
  }
  if (job.kind === 'memory-expectation') {
    const input = inputOfExpectation(state, job);
    return Object.freeze({
      atEpochSeconds: input.atEpochSeconds,
      seg: input.seg,
      deadlineEpochSeconds: input.deadlineEpochSeconds,
    });
  }
  if (job.kind === 'memory-belief') {
    const input = inputOfBelief(state, job);
    return Object.freeze({ atEpochSeconds: input.atEpochSeconds, deadlineEpochSeconds: input.deadlineEpochSeconds });
  }
  if (job.kind === 'memory-maintain') return Object.freeze({ nowEpochSeconds: job.nowEpochSeconds });
  return Object.freeze({ ...(job.params ?? {}) });
}

/** 台账 `params` ＝ 章程那几格 ＋ **这件活的 JSON 副本**（〔B4〕续跑凭 `params.job` 把活重新造出来）。 */
export function journaledParamsOf(state: RuntimeState, job: CharterRuntimeJob): Readonly<Record<string, unknown>> {
  return Object.freeze({
    ...charterParamsOf(state, job),
    [CHARTER_RUN_JOB_PARAM]: journalSpecOf(job),
  });
}

/**
 * 〔B5c．N-1〕**入队即写台账**：把这件活先落成一份 `state.json`（`status:'running'`、`currentStepIndex:0`、
 * `params.job`），再让它进队列。这样「已入队、还没起跑」这段被断电／停服切断时，重启能按台账捞回来。
 *
 * 已经有台账（真跑过／上次断点）⇒ **不覆盖**：续跑位置仍由最后一条 `ok` 行算，绝不用「待跑」状态盖掉进度。
 */
export function journalPendingJob(
  state: RuntimeState,
  job: CharterRuntimeJob,
  extraParams?: Readonly<Record<string, unknown>>,
): void {
  const dir = runDirOf(state.runsDir, job.runId);
  if (state.io.existsSync(stateFileOf(dir))) return;
  writeRunState(dir, newRunState({
    runId: job.runId,
    charterId: charterIdOf(job),
    charterVersion: charterVersionOf(job),
    params: extraParams === undefined
      ? journaledParamsOf(state, job)
      : Object.freeze({ ...journaledParamsOf(state, job), ...extraParams }),
    at: state.now(),
  }), state.io);
}

/**
 * 〔B5c．N-1〕一件活**一步都没起跑**就失败（章程拒收／未知能力／写盘失败）⇒ 把那份「入队即写」的台账
 * 从 `running` 改成 `failed` 并点名原因。为什么不留着 `running`：那会让重启后的续跑无限重排一件
 * 根本跑不起来的活，把真问题藏起来（点名、不猜重试、不无限重排）。
 * 已经跑过一步（`currentStepId` 非空／下标非 0）⇒ **不动**：进度归调度器，本件不覆盖。
 */
export function markNotStartedFailed(state: RuntimeState, job: CharterRuntimeJob, detail: string): void {
  try {
    const dir = runDirOf(state.runsDir, job.runId);
    if (!state.io.existsSync(stateFileOf(dir))) return;
    const runState = readRunState(dir, state.io);
    if (runState === null || runState.status !== 'running' || runState.currentStepId !== null || runState.currentStepIndex !== 0) return;
    writeRunState(dir, {
      ...runState,
      status: 'failed',
      lastErrorCode: `runtime-error: ${detail}`,
      updatedAt: state.now(),
    }, state.io);
  } catch (error) {
    // 台账写不进不是「活没跑」的原因 ⇒ 只记一行，不掩盖原始错误。
    state.log(`[charter-runtime] ${job.runId} 没跑起来，且台账改不成 failed：${error instanceof Error ? error.message : String(error)}`);
  }
}

export function statusOf(state: RuntimeState): CharterRuntimeStatus {
  return Object.freeze({
    running: state.running,
    pumping: state.pumping,
    inFlight: state.inFlight,
    queued: state.queue.length,
    completed: state.completed,
    failed: state.failed,
    runsDir: state.runsDir,
    capabilities: capabilitiesOf(state),
    charters: state.charters,
    lastOutcomes: Object.freeze(state.outcomes.slice(-20)) as readonly CharterRuntimeOutcome[],
    resumed: state.resumed,
    resumeSkipped: state.resumeSkipped,
    blockedRounds: Object.freeze([...state.roundBlocks.values()]) as readonly CharterRoundBlockReading[],
  });
}

/**
 * 〔B6·YEL-1／YEL-6〕**为什么没跑信念／没续跑**的点名表（`runId:状态` 去重，只留事实与原因）。
 * 不加判断、不重试：这里记下来的每一条都在告诉人「哪一份台账没完成、欠账还留着」。
 */
export function noteRoundBlock(state: RuntimeState, reading: CharterRoundBlockReading): void {
  state.roundBlocks.set(`${reading.runId}:${reading.status}`, Object.freeze(reading));
  state.log(`[charter-runtime] 点名：${reading.runId}（${reading.status}）⇒ ${reading.reason}`);
}

export function recordOutcome(state: RuntimeState, outcome: CharterRuntimeOutcome): void {
  state.outcomes.push(outcome);
  if (outcome.status === 'completed') state.completed += 1;
  else if (outcome.status === 'failed' || outcome.status === 'blocked') state.failed += 1;
  state.log(`[charter-runtime] ${outcome.kind} ${outcome.runId} ⇒ ${outcome.status}`
    + `（跑了 ${outcome.executed.length} 步；${outcome.errorCode === null ? '无错误码' : outcome.errorCode}）`);
  // 〔B5b／B6·YEL-1〕一条前置链跑完 ⇒ 记账；只有**完成**才划掉欠账，两条都完成了才入队信念（顺序无关）。
  const roundId = state.roundIdOfRun.get(outcome.runId);
  if (roundId === undefined) return;
  const round = state.rounds.get(roundId);
  if (round === undefined) return;
  if (outcome.kind !== 'memory-tidy' && outcome.kind !== 'memory-expectation') return;
  if (outcome.status === 'completed') {
    round.remaining.delete(outcome.kind);
  } else {
    // 前置没办成（blocked／failed／skipped-batch）⇒ 欠账不划掉、信念不入队，点名留给人看见。
    noteRoundBlock(state, {
      roundId,
      runId: outcome.runId,
      kind: outcome.kind,
      status: outcome.status,
      errorCode: outcome.errorCode,
      reason: `前置链没有 completed（${outcome.status}）⇒ 信念不入队，欠账留着（${round.remaining.size} 条里删不掉这一条）`,
    });
  }
  state.log(`[charter-runtime] 三条链（${roundId}）：${outcome.kind} 到 ${outcome.status}；`
    + `还剩 ${String(round.remaining.size)} 条前置链`);
  if (round.remaining.size > 0 || round.beliefEnqueued) return;
  round.beliefEnqueued = true;
  state.queue.push(round.beliefJob);
  state.log(`[charter-runtime] 三条链（${roundId}）：挂桩与期待都 completed ⇒ 入队信念 ${round.beliefJob.runId}`);
}

export function outcomeOf(kind: CharterRuntimeJob['kind'], runId: string, outcome: RunOutcome): CharterRuntimeOutcome {
  return Object.freeze({
    kind,
    runId,
    charterId: outcome.charterId,
    status: outcome.status,
    executed: Object.freeze([...outcome.executed]) as readonly string[],
    attempts: outcome.attempts,
    stoppedAtStepId: outcome.stoppedAtStepId,
    errorCode: outcome.errorCode,
    stateFile: outcome.stateFile,
  });
}

