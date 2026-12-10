/**
 * adapters/charter-runtime-lifecycle.ts —— 起停与入队：`start`／`stop`／`enqueue`／`enqueueTidyRound`／`registerCapability`
 *
 * 本件只编排：起泵与停机等在飞那一拍；入队即写台账（N-1）再进队列；一轮三条链拆三件活，信念等依赖账。
 */

import type { RuntimeState } from './charter-runtime-context.js';
import type {
  CharterRuntimeEnqueueReading,
  CharterRuntimeJob,
  CharterRuntimeStatus,
  CharterRuntimeTidyRoundInput,
} from './charter-runtime-jobs.js';
import type { CharterRuntimeTidyRoundReading } from './charter-runtime.js';
import { CHARTER_ROUND_SPEC_PARAM } from './charter-runtime-jobs.js';
import type { CharterHandler } from '../core/charter/index.js';
import { KNOWN_KINDS, roundSpecOf } from './charter-runtime-journal.js';
import {
  capabilitiesOf,
  journalPendingJob,
  statusOf,
  tidyRoundJobsOf,
} from './charter-runtime-ledger.js';
import type { RunJobOf } from './charter-runtime-pump.js';
import { ensurePumpOf } from './charter-runtime-pump.js';
import { resumeFromJournalOf } from './charter-runtime-resume.js';
import { fail } from './charter-runtime-shared.js';

// 本项目 tsconfig 不带 Node/DOM lib（只认得显式 import 的 API）；维护 loop 只用这两个全局定时器。
declare function setInterval(handler: () => void, timeout: number): { unref?: () => void };
declare function clearInterval(interval: unknown): void;

export async function startOf(state: RuntimeState, runJob: RunJobOf): Promise<CharterRuntimeStatus> {
  if (!state.running) {
    state.running = true;
    const picked = resumeFromJournalOf(state);
    state.resumed = Object.freeze(picked.queued);
    state.resumeSkipped = Object.freeze(picked.skipped);
    state.log(`[charter-runtime] start（台账 ${state.runsDir}；能力 ${String(capabilitiesOf(state).length)} 个；章程 ${String(state.charters.length)} 本；`
      + `从台账捞回 ${String(picked.queued.length)} 件${picked.skipped.length === 0 ? '' : `；跳过 ${picked.skipped.join('、')}`}）`);
  }
  const maintenanceIntervalMs = state.options.maintenanceIntervalMs ?? 0;
  if (maintenanceIntervalMs > 0 && state.maintenanceTimer === null) {
    // 〔cutover〕有界维护 loop：只扫 `running` 台账（崩溃/半路），不自动重试 blocked；
    // 定时器 unref，不阻止进程退出；stop() 清掉。
    state.maintenanceTimer = setInterval(() => {
      if (!state.running) return;
      try {
        const picked = resumeFromJournalOf(state);
        if (picked.queued.length > 0) {
          state.resumed = Object.freeze([...state.resumed, ...picked.queued]);
          state.log(`[charter-runtime] 维护 loop 捞回 ${String(picked.queued.length)} 件（${picked.queued.join('、')}）`);
        }
        ensurePumpOf(state, runJob);
      } catch (error) {
        state.log(`[charter-runtime] 维护 loop 扫描失败（不吞后续）：${error instanceof Error ? error.message : String(error)}`);
      }
    }, maintenanceIntervalMs);
    state.maintenanceTimer.unref?.();
  }
  ensurePumpOf(state, runJob);
  return statusOf(state);
}

export async function stopOf(state: RuntimeState): Promise<CharterRuntimeStatus> {
  if (state.maintenanceTimer !== null) {
    clearInterval(state.maintenanceTimer);
    state.maintenanceTimer = null;
  }
  if (state.running) {
    state.running = false;
    state.log(`[charter-runtime] stop（收尾在飞的那一拍；队列里还剩 ${String(state.queue.length)} 件）`);
  }
  if (state.pumping) {
    await new Promise<void>((resolve) => { state.idleWaiters.push(resolve); });
  }
  return statusOf(state);
}

/** 入队前把「活的形状」与「这个 runtime 收不收」一次判清（抛并点名，不猜、不静默丢）。 */
function assertEnqueueableOf(state: RuntimeState, job: CharterRuntimeJob): void {
  if (job === null || typeof job !== 'object') fail(`入队须为对象：${JSON.stringify(job)}`);
  const kind = (job as { readonly kind?: unknown }).kind;
  if (typeof kind !== 'string' || !KNOWN_KINDS.includes(kind as CharterRuntimeJob['kind'])) {
    fail(`不认识的活的 kind＝${JSON.stringify(kind)}（本 runtime 只认 ${KNOWN_KINDS.join('／')}）⇒ 拒收，不猜章程。`);
  }
  if (typeof job.runId !== 'string' || job.runId.trim() === '') fail(`runId 须为非空字符串：${JSON.stringify(job.runId)}`);
  if ((job.kind === 'memory-expectation' || job.kind === 'memory-belief') && state.options.llm === undefined) {
    fail(`${job.kind} 活（${job.runId}）要模型，但 runtime 没注入 llm 端口 ⇒ 拒收（不假装成功、不空跑一条 blocked 台账）。`);
  }
  if (job.kind === 'custom' && (job.charter === null || typeof job.charter !== 'object')) {
    fail(`custom 活（${job.runId}）必须自带一本章程（job.charter）；不猜章程。`);
  }
}

export function enqueueOf(
  state: RuntimeState,
  job: CharterRuntimeJob,
  runJob: RunJobOf,
): CharterRuntimeEnqueueReading {
  assertEnqueueableOf(state, job);
  // 排队位置在**起泵之前**算死（泵会立刻把它取走，所以不能报「现在还剩几件」）。
  const position = state.queue.length;
  // 〔B5c．N-1〕**先落台账、再进队列**：这一步之后，这件活即使一毫秒都没跑也被记在盘上，
  // 重启时 `resumeFromJournal` 能把它捞回来（写不进 ⇒ 抛，不入队：不假装收下了）。
  journalPendingJob(state, job);
  state.queue.push(job);
  ensurePumpOf(state, runJob);
  return Object.freeze({ accepted: true, queueLength: position + 1, position });
}

/**
 * 〔B5b〕**打包完成后入队一轮三条链**：挂桩（`charter.daypart-tidy`）与期待（`charter.memory-expectation`）
 * **各自一件活、各自一本章程、各自一份台账**，顺序可换（`order`）；两条都**完成**后，
 * 由 `recordOutcome` 的记账**才**把信念（`charter.memory-belief`）入队。
 *
 * 信念活在这里就备好（`beliefJob`），但**不排队**：它只在依赖账清零时进队列。
 */
export function enqueueTidyRoundOf(
  state: RuntimeState,
  input: CharterRuntimeTidyRoundInput,
  runJob: RunJobOf,
): CharterRuntimeTidyRoundReading {
  if (input === null || typeof input !== 'object') fail(`一轮三条链须为对象：${JSON.stringify(input)}`);
  if (typeof input.roundId !== 'string' || input.roundId.trim() === '') fail(`roundId 须为非空字符串：${JSON.stringify(input.roundId)}`);
  if (state.rounds.has(input.roundId)) fail(`roundId ${JSON.stringify(input.roundId)} 已经入过队（同一轮不重复入队；重跑走 runId 幂等）`);
  if (state.options.llm === undefined) {
    fail(`三条链（${input.roundId}）里有两条要模型，但 runtime 没注入 llm 端口 ⇒ 拒收（不假装成功）`);
  }
  const { runIds, peg: pegJob, expectation: expectationJob, belief: beliefJob } = tidyRoundJobsOf(state, input);
  state.rounds.set(input.roundId, {
    runIds,
    beliefJob,
    remaining: new Set(['memory-tidy', 'memory-expectation']),
    beliefEnqueued: false,
  });
  state.roundIdOfRun.set(runIds.peg, input.roundId);
  state.roundIdOfRun.set(runIds.expectation, input.roundId);
  state.roundIdOfRun.set(runIds.belief, input.roundId);
  const order = input.order ?? 'peg-first';
  const position = state.queue.length;
  // 〔B5c．N-1〕**三件活全部先落台账、再进队列**（信念那件也落：它不进队列，但「这一轮有它」要留痕）。
  // 于是「停服窗口里刚入队、一条都没跑」的这一轮，重启后三份台账都在：前置各自续跑，信念按依赖账跟上。
  // 〔B5e·RED-1〕每份台账都随活落一份**整轮规格**（`round` 键）：三份不是一次原子写，崩溃夹在中间时，
  // 续跑凭任一份就能把缺的挂桩／期待**原样补回来**（含调用方给的路径），这一轮不会静默丢因果。
  const roundSpec = roundSpecOf(input);
  journalPendingJob(state, pegJob, { [CHARTER_ROUND_SPEC_PARAM]: roundSpec });
  journalPendingJob(state, expectationJob, { [CHARTER_ROUND_SPEC_PARAM]: roundSpec });
  journalPendingJob(state, beliefJob, { [CHARTER_ROUND_SPEC_PARAM]: roundSpec });
  // 两条链各自入队（顺序可换：它们互不读对方的产物）。信念不在这里排队。
  for (const job of order === 'expectation-first' ? [expectationJob, pegJob] : [pegJob, expectationJob]) {
    state.queue.push(job);
  }
  state.log(`[charter-runtime] 三条链（${input.roundId}）：入队 ${order === 'expectation-first' ? '期待 → 挂桩' : '挂桩 → 期待'}`
    + `；信念 ${runIds.belief} 等两条都完成`);
  ensurePumpOf(state, runJob);
  return Object.freeze({
    accepted: true,
    roundId: input.roundId,
    runIds: Object.freeze({ peg: runIds.peg, expectation: runIds.expectation, belief: null }),
    queued: Object.freeze([pegJob.runId, expectationJob.runId]) as readonly string[],
    position,
  });
}

/** 〔B4〕换件：往常驻能力表里挂一个新能力（重名 ⇒ `registry.register` 抛，不静默覆盖）。 */
export function registerCapabilityOf(state: RuntimeState, name: string, handler: CharterHandler): void {
  state.base.registry.register(name, handler);
  state.log(`[charter-runtime] 换件：挂上能力 '${name}'（现共 ${String(state.base.registry.names().length)} 个；调度器一行未改）`);
}

