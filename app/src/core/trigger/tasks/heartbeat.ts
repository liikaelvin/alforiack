/**
 * core/trigger/tasks/heartbeat.ts —— **心跳**（到期：距上次发出满 `intervalSeconds`）
 *
 * 一句话：静置到点就把一条「我还在」的请求交出去；它不带任何判定（该不该开口、要不要整理都不归它）。
 * 承载信号沿用既有 tick 的 `s14.time`（数据件 `carrier`），下游仍是既有处理器。
 *
 * 数值：`intervalSeconds` 取自 `app/data/trigger-config.json`（团队构造·待确认）。
 */
import { dedupeKeyOf } from '../support/dedupe.js';
import type { TaskState, TriggerTaskSpec } from '../types.js';
import { alignedSlot, gapDue } from './gap.js';
import { positiveParam } from './params.js';

export function createHeartbeatTask(params: Readonly<Record<string, number>>): TriggerTaskSpec {
  const intervalSeconds = positiveParam(params, 'intervalSeconds', 'heartbeat');
  return {
    id: 'heartbeat',
    params,
    isDue(state: TaskState, now: number): boolean {
      return gapDue(state.lastAt, now, intervalSeconds);
    },
    request(state: TaskState, now: number): Readonly<Record<string, unknown>> {
      return { event: 'heartbeat', lastAt: state.lastAt, intervalSeconds, beatAt: now };
    },
    dedupeKey(_state: TaskState, now: number): string {
      return dedupeKeyOf('heartbeat', alignedSlot(now, intervalSeconds));
    },
  };
}
