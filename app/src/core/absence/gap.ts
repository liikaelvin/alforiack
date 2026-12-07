/**
 * core/absence/gap.ts —— **离线空窗按天记「对方不在」**（〔TASK-OFFLINE-GAP-ABSENCE〕所有者 2026-12-07 改主意）
 *
 * ## 裁决（逐字）
 * 「去掉『补演』，软件下线再上线之间的这几天，记忆只记『当天没有对话内容，对方不在』。」
 *
 * ## 口径
 * - **不补演**：不再枚举空窗里「她该干什么」、不再补执行离散动作、不生成她的生活事件；
 * - 空窗按天记：**每一整天一条**「当天没有对话内容，对方不在。」（`ACTION_TRACES.absence`，唯一文案）；
 * - 记在**既有落点**（`memory.json:entries[]`，`kind:'action'`，与「写了日记。」同一支写口/读口）；
 * - 本件**纯函数**：只算「该记哪几天、每天落在哪一刻」，不读盘、不写盘、不取钟。
 *
 * ## 天的口径
 * 空窗 `(from, to]` 按 `daySeconds`（数据件 `lifecycle-params.json`）切：
 * 从 `from` 起每满一个 `daySeconds` 记一天；**不足一天的尾巴也算一天**（那天同样没有对话）。
 * 天数＝`ceil((to − from) / daySeconds)`；`at` ＝每天的那一格时刻（`from + i·daySeconds`），
 * 让「同一空窗重算」得到逐位相同的 id（幂等）。
 */
import { actionRecordId, actionTraceText } from './action.js';

/** 一天缺席的文案（唯一来源＝`action.ts:ACTION_TRACES.absence`，这里只转出）。 */
export const ABSENCE_DAY_TEXT: string = actionTraceText('absence');

/** 一条「当天没有对话」的记录（`at` 即那一格的时刻；`id` 走动作记录的既有命名）。 */
export interface AbsenceDay {
  readonly index: number;
  readonly at: number;
  readonly id: string;
  readonly text: string;
}

/**
 * 空窗 ⇒ 按天的缺席记录（纯函数）。
 * @throws `from`／`to`／`daySeconds` 不是有限数、`to < from`、`daySeconds ≤ 0` 时抛（不猜、不按 0 顶）。
 */
export function absenceDaysOf(input: { readonly from: number; readonly to: number; readonly daySeconds: number }): readonly AbsenceDay[] {
  const { from, to, daySeconds } = input;
  if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error(`[absence/gap] 空窗两端必须是有限数（收到 ${String(from)}／${String(to)}）`);
  if (!Number.isFinite(daySeconds) || !(daySeconds > 0)) throw new Error(`[absence/gap] daySeconds 必须是正有限数（来自 lifecycle-params.json；收到 ${String(daySeconds)}）`);
  if (to < from) throw new Error(`[absence/gap] 空窗终点 ${String(to)} 早于起点 ${String(from)}（不猜方向）`);
  if (to === from) return [];
  const days = Math.ceil((to - from) / daySeconds);
  const out: AbsenceDay[] = [];
  for (let index = 0; index < days; index += 1) {
    const at = Math.floor(from + index * daySeconds);
    out.push({ index, at, id: actionRecordId('absence', at), text: ABSENCE_DAY_TEXT });
  }
  return out;
}
