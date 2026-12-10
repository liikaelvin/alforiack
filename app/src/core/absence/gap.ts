/**
 * core/absence/gap.ts —— **缺勤文案的唯一转出口**（〔TASK-ABSENCE-DAY-COLLAPSE〕后只此一件）
 *
 * ## 口径变更（所有者 2026-12-07）
 * 旧的「离线窗口 (from,to] 按 daySeconds 逐天切一条」**作废**；现在判定单位是**整日历日零事件**
 * （见 `core/absence/day.ts`），连续的缺勤日合并成一条。文案仍是这一句，唯一来源 `action.ts:ACTION_TRACES.absence`。
 */
import { actionTraceText } from './action.js';

/** 一天缺席的文案（唯一来源＝`action.ts:ACTION_TRACES.absence`，这里只转出）。 */
export const ABSENCE_DAY_TEXT: string = actionTraceText('absence');
