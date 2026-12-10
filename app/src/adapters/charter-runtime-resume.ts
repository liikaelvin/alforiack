/**
 * adapters/charter-runtime-resume.ts —— 〔B4／B5e〕断电续跑：扫 `runsDir` 捞 `running` 台账、补缺的前置台账、按依赖账排队
 *
 * 只做「读台账 → 造回活 → 排队」：不跑活（跑在 `runJob`）、不写数据件（只补写台账）。
 */

import { readRunState, runDirOf } from '../core/charter/index.js';
import type { RunState } from '../core/charter/index.js';
import type { MemoryTidyPegNode } from '../core/charter/memory-tidy.js';
import type { RuntimeRound, RuntimeState } from './charter-runtime-context.js';
import type {
  CharterRuntimeBeliefJob,
  CharterRuntimeExpectationJob,
  CharterRuntimeJob,
  CharterRuntimeTidyJob,
  CharterRuntimeTidyRoundInput,
} from './charter-runtime-jobs.js';
import { CHARTER_ROUND_SPEC_PARAM, CHARTER_RUN_JOB_PARAM } from './charter-runtime-jobs.js';
import {
  CHARTER_VERSION_OF_ID,
  KIND_OF_CHARTER_ID,
  charterRuntimeJobFromJournal,
  resumeJobFromLedgerState,
  RESUME_LLM_BUDGET_SECONDS,
  roundSpecOf,
} from './charter-runtime-journal.js';
import { TIDY_CHAIN_RUN_SUFFIXES, tidyRoundIdOfRunId } from './charter-runtime-ids.js';
import { journalPendingJob, noteRoundBlock, tidyRoundJobsOf } from './charter-runtime-ledger.js';
import { isFiniteNumber, isPlainObject } from './charter-runtime-shared.js';

/**
 * 〔B5c〕**续跑时从台账现读一轮的依赖账**。
 * 〔B6·YEL-1〕**只有 `completed` 算办成**（与 `recordOutcome` 同一口径）：`blocked`／`failed`／`skipped-batch`
 * 都留在「还欠着」里，并记进 `status().blockedRounds` 点名——绝不因为「到终态了」就放信念跑。
 *
 * 读不动／没有台账 ⇒ **当作没完成**（宁可让信念等着，也不抢在缺前置的情况下跑）——点名的做法在
 * `resumeFromJournal` 里（这条信念会进 `resumeSkipped` 并记一行日志）；台账还在 `running` 的交给续跑主循环，
 * 不在这里点名（它不是失败，是还没跑完）。
 */
function remainingOfRoundAtResumeOf(state: RuntimeState, roundId: string): Set<'memory-tidy' | 'memory-expectation'> {
  const remaining = new Set<'memory-tidy' | 'memory-expectation'>(['memory-tidy', 'memory-expectation']);
  const settle = (kind: 'memory-tidy' | 'memory-expectation', runId: string): void => {
    try {
      const runState = readRunState(runDirOf(state.runsDir, runId), state.io);
      if (runState === null) return; // 没有台账 ⇒ 留在欠账里（RED-1 的补账会补，主循环会捞）
      if (runState.status === 'completed') {
        remaining.delete(kind);
        return;
      }
      if (runState.status === 'running') return; // 还没跑完：主循环会续跑，不点名成失败
      noteRoundBlock(state, {
        roundId,
        runId,
        kind,
        status: runState.status,
        errorCode: runState.lastErrorCode,
        reason: `台账停在 ${runState.status}（不是 completed）⇒ 前置没办成，信念不入队（欠账留着）`,
      });
    } catch {
      /* 台账坏了 ⇒ 留在「还欠着」里；不猜它跑完过 */
    }
  };
  settle('memory-tidy', `${roundId}${TIDY_CHAIN_RUN_SUFFIXES.peg}`);
  settle('memory-expectation', `${roundId}${TIDY_CHAIN_RUN_SUFFIXES.expectation}`);
  return remaining;
}

/**
 * 〔B5c．N-1〕**续跑时的信念活**：优先按信念那份台账里的 `params.job` 原样取回（入队即写的那份，
 * 路径／截止时刻都跟当初一模一样）；台账还没写／坏了 ⇒ 按被捞回来的这条前置链的字段重建（改前口径）。
 */
function beliefJobOfRoundAtResumeOf(
  state: RuntimeState,
  roundId: string,
  resumedJob: CharterRuntimeTidyJob | CharterRuntimeExpectationJob | CharterRuntimeBeliefJob,
): CharterRuntimeBeliefJob {
  const beliefRunId = `${roundId}${TIDY_CHAIN_RUN_SUFFIXES.belief}`;
  try {
    const runState = readRunState(runDirOf(state.runsDir, beliefRunId), state.io);
    const rawJob = runState === null ? undefined : runState.params[CHARTER_RUN_JOB_PARAM];
    if (rawJob !== undefined) {
      const journaled = charterRuntimeJobFromJournal(rawJob);
      if (journaled !== null && journaled.kind === 'memory-belief') return journaled;
    }
  } catch {
    /* 台账坏了 ⇒ 走下面的重建（不静默：那条信念会带着重建出来的字段跑） */
  }
  const base = { kind: 'memory-belief' as const, runId: beliefRunId, atEpochSeconds: resumedJob.atEpochSeconds };
  if (resumedJob.kind === 'memory-tidy') {
    return Object.freeze({
      ...base,
      deadlineEpochSeconds: Math.floor(state.now() / 1000) + RESUME_LLM_BUDGET_SECONDS,
      ...(resumedJob.topicStoreFile === undefined ? {} : { topicStoreFile: resumedJob.topicStoreFile }),
      ...(resumedJob.indexFile === undefined ? {} : { indexFile: resumedJob.indexFile }),
    });
  }
  if (resumedJob.kind === 'memory-expectation') {
    return Object.freeze({
      ...base,
      deadlineEpochSeconds: resumedJob.deadlineEpochSeconds,
      ...(resumedJob.topicStoreFile === undefined ? {} : { topicStoreFile: resumedJob.topicStoreFile }),
      ...(resumedJob.chainFile === undefined ? {} : { chainFile: resumedJob.chainFile }),
      ...(resumedJob.paramsFile === undefined ? {} : { paramsFile: resumedJob.paramsFile }),
    });
  }
  return Object.freeze({
    ...base,
    deadlineEpochSeconds: resumedJob.deadlineEpochSeconds,
    ...(resumedJob.topicStoreFile === undefined ? {} : { topicStoreFile: resumedJob.topicStoreFile }),
    ...(resumedJob.indexFile === undefined ? {} : { indexFile: resumedJob.indexFile }),
    ...(resumedJob.chainFile === undefined ? {} : { chainFile: resumedJob.chainFile }),
    ...(resumedJob.beliefStoreFile === undefined ? {} : { beliefStoreFile: resumedJob.beliefStoreFile }),
    ...(resumedJob.paramsFile === undefined ? {} : { paramsFile: resumedJob.paramsFile }),
    ...(resumedJob.readingsFile === undefined ? {} : { readingsFile: resumedJob.readingsFile }),
  });
}

/**
 * 〔B5e·RED-1〕**从台账把一轮三条链的规格读回来**（形状不对 ⇒ `null`，由调用方跳过／点名）。
 * 这是「三份台账不是一次原子写」的恢复锚：任一份带 `round` 的台账都足以重建整轮。
 */
function roundSpecFromState(runState: RunState): CharterRuntimeTidyRoundInput | null {
  const raw = runState.params[CHARTER_ROUND_SPEC_PARAM];
  if (!isPlainObject(raw)) return null;
  const roundId = raw['roundId'];
  const seg = raw['seg'];
  const atEpochSeconds = raw['atEpochSeconds'];
  const deadlineEpochSeconds = raw['deadlineEpochSeconds'];
  const pegs = raw['pegs'];
  if (typeof roundId !== 'string' || roundId.trim() === '' || typeof seg !== 'string' || seg.trim() === ''
    || !isFiniteNumber(atEpochSeconds) || !isFiniteNumber(deadlineEpochSeconds) || !Array.isArray(pegs)) {
    return null;
  }
  const optionalText = (key: string): string | undefined => {
    const value = raw[key];
    return typeof value === 'string' && value !== '' ? value : undefined;
  };
  const topicStoreFile = optionalText('topicStoreFile');
  const indexFile = optionalText('indexFile');
  const chainFile = optionalText('chainFile');
  const beliefStoreFile = optionalText('beliefStoreFile');
  const paramsFile = optionalText('paramsFile');
  const readingsFile = optionalText('readingsFile');
  return Object.freeze({
    roundId,
    seg,
    atEpochSeconds,
    deadlineEpochSeconds,
    pegs: pegs as readonly MemoryTidyPegNode[],
    ...(topicStoreFile === undefined ? {} : { topicStoreFile }),
    ...(indexFile === undefined ? {} : { indexFile }),
    ...(chainFile === undefined ? {} : { chainFile }),
    ...(beliefStoreFile === undefined ? {} : { beliefStoreFile }),
    ...(paramsFile === undefined ? {} : { paramsFile }),
    ...(readingsFile === undefined ? {} : { readingsFile }),
  });
}

/**
 * 〔B5e·RED-1〕先补一轮里缺的前置台账：三份台账不是一次原子写的，崩溃落在「期待那份」上时盘上只剩挂桩。
 * 扫所有 running 台账里随活落盘的 `round` 规格，缺哪一份（挂桩／期待／信念）就按同一轮**原样重建并补写**，
 * 这样主循环能像「三份都在」一样把它们捞回来排上，而不是把这一轮的期待链与信念静默丢掉。
 */
function backfillRoundLedgersOf(state: RuntimeState): void {
  const roundSpecs = new Map<string, CharterRuntimeTidyRoundInput>();
  for (const name of state.io.listSync(state.runsDir)) {
    if (typeof name !== 'string' || name.trim() === '' || name.includes('..')) continue;
    let runState: RunState | null = null;
    try {
      runState = readRunState(runDirOf(state.runsDir, name), state.io);
    } catch {
      continue;
    }
    if (runState === null || runState.status !== 'running') continue;
    const spec = roundSpecFromState(runState);
    if (spec !== null) roundSpecs.set(spec.roundId, spec);
  }
  for (const spec of roundSpecs.values()) {
    const jobs = tidyRoundJobsOf(state, spec);
    for (const job of [jobs.peg, jobs.expectation, jobs.belief]) {
      journalPendingJob(state, job, { [CHARTER_ROUND_SPEC_PARAM]: roundSpecOf(spec) });
    }
  }
}

/**
 * 一条 running 台账在续跑里怎么办：重建活、补依赖账、按依赖账决定这次排不排。
 * 〔B6·YEL-6〕旧版本台账（版本闸）不排也不静默标 completed，逐条点名。
 */
function noteRoundAtResumeOf(state: RuntimeState, job: CharterRuntimeJob): RuntimeRound | null {
  // 〔B5c〕一轮三条链：续跑时**从三份台账现读**依赖账（不靠内存里那张表）。
  // - 前置（挂桩／期待）各自入队，谁 **completed** 就扣谁（〔B6·YEL-1〕blocked／failed／skipped-batch 不扣）；
  // - 信念只在前置都完成之后入队：前置没完成 ⇒ 这次不排它（留账上，前置跑完由 `recordOutcome` 排上），
  //   并记进 `resumeSkipped` 点名「这次没排它」，不静默。
  const roundIdOfJob = (job.kind === 'memory-tidy' || job.kind === 'memory-expectation' || job.kind === 'memory-belief')
    ? tidyRoundIdOfRunId(job.runId)
    : null;
  if (roundIdOfJob !== null
    && (job.kind === 'memory-tidy' || job.kind === 'memory-expectation' || job.kind === 'memory-belief')) {
    if (!state.rounds.has(roundIdOfJob)) {
      state.rounds.set(roundIdOfJob, {
        runIds: Object.freeze({
          peg: `${roundIdOfJob}${TIDY_CHAIN_RUN_SUFFIXES.peg}`,
          expectation: `${roundIdOfJob}${TIDY_CHAIN_RUN_SUFFIXES.expectation}`,
          belief: `${roundIdOfJob}${TIDY_CHAIN_RUN_SUFFIXES.belief}`,
        }),
        beliefJob: beliefJobOfRoundAtResumeOf(state, roundIdOfJob, job),
        remaining: remainingOfRoundAtResumeOf(state, roundIdOfJob),
        beliefEnqueued: false,
      });
      for (const suffix of [TIDY_CHAIN_RUN_SUFFIXES.peg, TIDY_CHAIN_RUN_SUFFIXES.expectation, TIDY_CHAIN_RUN_SUFFIXES.belief]) {
        state.roundIdOfRun.set(`${roundIdOfJob}${suffix}`, roundIdOfJob);
      }
    }
    return state.rounds.get(roundIdOfJob) ?? null;
  }
  return null;
}

/** 一条台账在续跑扫描里的处置：`job` 非空 ⇒ 排队；`skipped` ⇒ 记 `resumeSkipped`。 */
interface ResumeCandidate {
  readonly job: CharterRuntimeJob | null;
  readonly skipped: boolean;
}

function resumeOneRunOf(state: RuntimeState, name: unknown, inQueue: ReadonlySet<string>): ResumeCandidate {
  if (typeof name !== 'string' || name.trim() === '' || name.includes('..') || name === '') return { job: null, skipped: false };
  if (inQueue.has(name) || state.inFlight === name) return { job: null, skipped: false };
  let runState: RunState | null = null;
  try {
    runState = readRunState(runDirOf(state.runsDir, name), state.io);
  } catch {
    return { job: null, skipped: true };
  }
  if (runState === null || runState.status !== 'running') return { job: null, skipped: false };
  // 〔B6·YEL-6〕旧版本台账不许按新步骤表续跑：版本闸在调度器里会抛，但那样会把「这一轮怎么没跑」
  // 记成一次 failed 运行；这里先在续跑扫描里点名——旧 v1 五步台账（停在 belief.round／chain.settle）不排，
  // 也绝不静默标 completed（那等于把 belief／settle 两步悄悄跳过）。
  const codeVersion = CHARTER_VERSION_OF_ID[runState.charterId] as number | undefined;
  if (codeVersion !== undefined && runState.charterVersion !== codeVersion) {
    noteRoundBlock(state, {
      roundId: tidyRoundIdOfRunId(name),
      runId: name,
      kind: KIND_OF_CHARTER_ID[runState.charterId] ?? null,
      status: 'stale-version',
      errorCode: runState.lastErrorCode,
      reason: `台账是章程 v${String(runState.charterVersion)}（旧步骤表），代码是 v${String(codeVersion)}`
        + ' ⇒ 不按新表续跑，更不许静默标 completed；留给人处理',
    });
    return { job: null, skipped: true };
  }
  // 〔B6〕直跑路径（tidy／maintain）不写 `params.job`：缺 `job` 时按章程重建；`job` 在但形状不对仍走原口径（skip，不猜）。
  const rawJob = runState.params[CHARTER_RUN_JOB_PARAM];
  const job = rawJob === undefined
    ? resumeJobFromLedgerState(name, runState, state.runsDir, state.io, state.now)
    : charterRuntimeJobFromJournal(rawJob);
  if (job === null || job.runId !== name) return { job: null, skipped: true };
  const round = noteRoundAtResumeOf(state, job);
  if (round !== null && job.kind === 'memory-belief' && round.remaining.size > 0) {
    const waiting = [...round.remaining].join('、');
    state.log(`[charter-runtime] 续跑：信念 ${name} 的前置链还没 completed（还差 ${waiting}）⇒ 这次不排它，`
      + '等前置跑完由依赖账入队');
    return { job: null, skipped: true };
  }
  return { job, skipped: false };
}

/**
 * 〔B4／B6〕**扫台账捞未完成的 run**（断电续跑）：捞 `state.status === 'running'` 的——
 * 带 `params.job` 的按 `params.job` 重建（B1 写链）；缺 `params.job` 的（tidy／maintain 直跑路径）
 * 按章程从 `state.params` ＋ 计划件重建（`resumeJobFromLedgerState`）。
 * 已经在队列里／正在飞的跳过（不重复排）；重建不出来／`job.runId` 与目录名对不上 ⇒ 记 `resumeSkipped`（不静默清）。
 * `blocked`／`skipped-batch` 一律不动：那要等显式 `run`，本件不发明策略。
 */
export function resumeFromJournalOf(state: RuntimeState): { readonly queued: readonly string[]; readonly skipped: readonly string[] } {
  const queued: string[] = [];
  const skipped: string[] = [];
  const inQueue = new Set(state.queue.map((job) => job.runId));
  backfillRoundLedgersOf(state);
  for (const name of state.io.listSync(state.runsDir)) {
    const candidate = resumeOneRunOf(state, name, inQueue);
    if (candidate.job !== null) {
      state.queue.push(candidate.job);
      inQueue.add(name as string);
      queued.push(name as string);
    } else if (candidate.skipped) {
      skipped.push(name as string);
    }
  }
  return { queued, skipped };
}
