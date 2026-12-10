/**
 * core/trigger/tasks/gap.ts —— **间隔型到期**的共用判据（纯函数；不读钟、不写盘）
 *
 * 四类任务（心跳／自主开口／时段整理／用户信息）的到期判定是同一个形状：
 * 「距上次发出满 N 秒」。差别只在 N 从哪一格数据来、请求体写什么——故判据收在这里，
 * 各任务件只留自己的参数名与请求体（重复的算术不抄四遍）。
 *
 * 到期点（去重键用）＝`floor(now / N)`：同一窗里的多次拨钟恒得同一个点，
 * 与「上次发出时刻」无关 —— 这就是「同一到期点只发一次」的锚。
 */

/** 距上次发出满 `gapSeconds`（`null`＝还没发过 ⇒ 到期）。 */
export function gapDue(lastAt: number | null, now: number, gapSeconds: number): boolean {
  if (!Number.isFinite(now)) throw new Error(`到期判定需要有限时刻：${String(now)}`);
  if (!Number.isFinite(gapSeconds) || gapSeconds <= 0) throw new Error(`间隔必须是正的有限数：${String(gapSeconds)}`);
  if (lastAt === null) return true;
  if (!Number.isFinite(lastAt)) throw new Error(`上次发出时刻必须是有限数或 null：${String(lastAt)}`);
  return now - lastAt >= gapSeconds;
}

/** 到期点编号＝`floor(now / windowSeconds)`（同一窗同一个点；窗长来自数据件）。 */
export function alignedSlot(now: number, windowSeconds: number): number {
  if (!Number.isFinite(windowSeconds) || windowSeconds <= 0) throw new Error(`窗长必须是正的有限数：${String(windowSeconds)}`);
  return Math.floor(now / windowSeconds);
}
