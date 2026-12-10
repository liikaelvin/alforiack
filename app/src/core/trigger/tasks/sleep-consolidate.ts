/**
 * core/trigger/tasks/sleep-consolidate.ts —— **睡眠整理**（到期：当地时过 `hourOfDay` 且当日还没整理过）
 *
 * 一句话：到点（当地凌晨那一段）就把「该整理昨天的了」交出去；整理链本身仍走既有 `s13.diary` 处理器
 * （数据件 `carrier`）——本件只负责「什么时候敲」，不产日记、不调模型。
 *
 * 判据（两项都要）：
 * 1. 当地时（`offsetHours` 偏移）的钟点 ≥ `hourOfDay`；
 * 2. 当日（同一 `floor((now-offset)/86400)`）还没为它发出过请求。
 * 到期点（去重键）＝当地日序 `floor((now - offsetHours*3600) / 86400)`。
 *
 * 数值：`hourOfDay`／`offsetHours` 取自 `app/data/trigger-config.json`（团队构造·待确认）。
 */
import { dedupeKeyOf } from '../support/dedupe.js';
import type { TaskState, TriggerTaskSpec } from '../types.js';
import { integerParamIn } from './params.js';

const DAY = 86400;
const HOUR = 3600;

export function createSleepConsolidateTask(params: Readonly<Record<string, number>>): TriggerTaskSpec {
  const hourOfDay = integerParamIn(params, 'hourOfDay', 'sleep-consolidate', 0, 23);
  const offsetHours = integerParamIn(params, 'offsetHours', 'sleep-consolidate', -12, 14);
  const shifted = (now: number): number => now - offsetHours * HOUR;
  const dayIndex = (now: number): number => Math.floor(shifted(now) / DAY);
  const localHour = (now: number): number => Math.floor((((shifted(now) % DAY) + DAY) % DAY) / HOUR);
  return {
    id: 'sleep-consolidate',
    params,
    isDue(state: TaskState, now: number): boolean {
      if (!Number.isFinite(now)) throw new Error(`到期判定需要有限时刻：${String(now)}`);
      if (localHour(now) < hourOfDay) return false;
      if (state.lastAt === null) return true;
      if (!Number.isFinite(state.lastAt)) throw new Error(`上次发出时刻必须是有限数或 null：${String(state.lastAt)}`);
      return dayIndex(now) > dayIndex(state.lastAt);
    },
    request(state: TaskState, now: number): Readonly<Record<string, unknown>> {
      return { event: 'sleep-consolidate', dayIndex: dayIndex(now), localHour: localHour(now), hourOfDay, lastAt: state.lastAt };
    },
    dedupeKey(_state: TaskState, now: number): string {
      return dedupeKeyOf('sleep-consolidate', dayIndex(now));
    },
  };
}
