/**
 * core/trigger/tasks/period-consolidate.ts —— **时段整理**（到期：距上次整理满 `periodSeconds`）
 *
 * 一句话：一个时段过完就交一条「整理这一段」的请求；整理链仍走既有 `s13.diary`（数据件 `carrier`）。
 * 与睡眠整理的差别只在**到期判据**（这个按固定时段滚、那个按当地日切）——请求体里的 `event` 区分两者。
 *
 * 数值：`periodSeconds` 取自 `app/data/trigger-config.json`（团队构造·待确认）。
 */
import { dedupeKeyOf } from '../support/dedupe.js';
import type { TaskState, TriggerTaskSpec } from '../types.js';
import { alignedSlot, gapDue } from './gap.js';
import { positiveParam } from './params.js';

export function createPeriodConsolidateTask(params: Readonly<Record<string, number>>): TriggerTaskSpec {
  const periodSeconds = positiveParam(params, 'periodSeconds', 'period-consolidate');
  return {
    id: 'period-consolidate',
    params,
    isDue(state: TaskState, now: number): boolean {
      return gapDue(state.lastAt, now, periodSeconds);
    },
    request(state: TaskState, now: number): Readonly<Record<string, unknown>> {
      const slot = alignedSlot(now, periodSeconds);
      return { event: 'period-consolidate', periodStart: slot * periodSeconds, periodSeconds, lastAt: state.lastAt };
    },
    dedupeKey(_state: TaskState, now: number): string {
      return dedupeKeyOf('period-consolidate', alignedSlot(now, periodSeconds));
    },
  };
}
