/**
 * core/perception/world-segments.ts —— **段归属**（`now` 落在第几段、该段的起止；纯函数）
 *
 * 依据（逐字，`世界系统.md` §5.1）：
 * - L411「段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )        # 1–6 小时」
 * - L415「**关键性质:同一个 k,永远得到同一个结果。**」
 * - L419 表行「| 时长 | 1–6 小时(**由种子决定**) |」；L420「随机源 | **每世界种子 ⊕ 段序号**」
 * - L423「持久化 | **只需一行锚点**:`(段序号 k₀, 起始小时 h₀, 天气 w₀)`」
 * - L424「重建 | 从锚点向前推到当前小时——**最多几十次迭代**」
 * - L431「1. 读锚点 → (段序号 812, 起始小时 09:00, 晴)」
 *
 * ## 本件只做「归属」这一件事
 * 段长式子**不重写**：直接转调 `../world/segment.ts` 的 `segmentDurationHours`（那里是唯一份，
 * `1`／`6`／域名 `"dur"` 都出自资产）。本件不新增任何常数——唯一出现的 `3600` 是「小时 → epoch 秒」
 * 的单位换算，同 `./world-events.ts` 的 `SECONDS_PER_HOUR` 先例，不是产品数值。
 *
 * **锚点的具体时刻（她的创生日）由调用方给**（所有者裁定「锚点＝她的创生日」）；
 * 本件不内置、不兜底、**不猜一个日期**（此处缺依据 ⇒ 取形参）。
 *
 * 段区间取**左闭右开**：`startAt ≤ now < endAt`。故 `now === endAt` 时 `k` 加一。
 */

import { segmentDurationHours } from '../world/segment.js';

/** 「小时 → epoch 秒」的单位换算（同 `./world-events.ts` 的 `SECONDS_PER_HOUR`）。 */
const SECONDS_PER_HOUR = 3600;

/** 一段的归属：段序号 `k`、起始时刻 `startAt`、结束时刻 `endAt`（均 epoch 秒）。 */
export interface WorldSegment {
  readonly k: number;
  readonly startAt: number;
  readonly endAt: number;
}

/**
 * **某时刻所在的天气段**：从 `anchor` 起按 `(seed, k)` 累加每段 `segmentDurationHours` 小时，
 * 返回覆盖 `now` 的那一段（L411／L423／L424）。
 *
 * - 确定性子：同一 `(now, seed, anchor)` ⇒ 逐字同输出（L415）；`k` 只由「起点＋前 k 段时长」决定。
 * - `now < anchor` ⇒ **抛错**（锚点之前没有段；不自夹到第一段）。
 * - `now`／`anchor` 非整数秒、或 `anchor` 为负 ⇒ 抛错（不自取整、不兜底）。
 * - 循环上界是**算出来的**而非自定常数：每段 ≥1 小时，故迭代次数 ≤ `(now − anchor) / 3600 + 1`。
 */
export function segmentOf(now: number, seed: string, anchor: number): WorldSegment {
  if (typeof seed !== 'string' || seed.length === 0) {
    throw new Error(`缺种子（seed）：段时长由「每世界种子 ⊕ 段序号」派生（世界系统.md L420），收到 ${String(seed)}`);
  }
  if (!Number.isInteger(now)) {
    throw new Error(`now 必须是整数 epoch 秒（不自取整），收到 ${String(now)}`);
  }
  if (!Number.isInteger(anchor) || anchor < 0) {
    throw new Error(`anchor（她的创生日，epoch 秒）必须是 ≥0 的整数，收到 ${String(anchor)}`);
  }
  if (now < anchor) {
    throw new Error(`now(${String(now)}) 早于 anchor(${String(anchor)})：锚点之前没有段（世界系统.md L423）`);
  }

  let startAt = anchor;
  for (let k = 0; ; k += 1) {
    const endAt = startAt + segmentDurationHours(seed, k) * SECONDS_PER_HOUR;
    if (now < endAt) return { k, startAt, endAt };
    startAt = endAt;
  }
}
