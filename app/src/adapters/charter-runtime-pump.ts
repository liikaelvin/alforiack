/**
 * adapters/charter-runtime-pump.ts —— 队列泵：一件一件跑（不并发）、跑空即停、幂等起泵、等跑空
 *
 * 泵只从内存队列取活，交给 `runJob`（实现留在汇总出口：它要造调度器）；本件不造调度器、不读台账。
 */

import type { RuntimeState } from './charter-runtime-context.js';
import type { CharterRuntimeJob, CharterRuntimeOutcome } from './charter-runtime-jobs.js';

/** 跑一件活（实现见 `charter-runtime.ts:runJobOf`；泵只负责按顺序等它）。 */
export type RunJobOf = (state: RuntimeState, job: CharterRuntimeJob) => Promise<void>;

export function resolveIdleOf(state: RuntimeState): void {
  if (state.pumping) return;
  while (state.idleWaiters.length > 0) {
    const waiter = state.idleWaiters.shift();
    if (waiter !== undefined) waiter();
  }
}

async function pumpOf(state: RuntimeState, runJob: RunJobOf): Promise<void> {
  try {
    while (state.running && state.queue.length > 0) {
      const job = state.queue.shift();
      if (job === undefined) break;
      state.inFlight = job.runId;
      await runJob(state, job);
      state.inFlight = null;
    }
  } finally {
    state.inFlight = null;
    state.pumping = false;
    resolveIdleOf(state);
  }
}

export function ensurePumpOf(state: RuntimeState, runJob: RunJobOf): void {
  if (state.pumping || !state.running || state.queue.length === 0) return;
  state.pumping = true;
  void pumpOf(state, runJob);
}

export function whenIdleOf(state: RuntimeState): Promise<readonly CharterRuntimeOutcome[]> {
  if (!state.pumping && state.queue.length === 0) {
    return Promise.resolve(Object.freeze([...state.outcomes]) as readonly CharterRuntimeOutcome[]);
  }
  return new Promise<readonly CharterRuntimeOutcome[]>((resolve) => {
    state.idleWaiters.push(() => { resolve(Object.freeze([...state.outcomes]) as readonly CharterRuntimeOutcome[]); });
  });
}
