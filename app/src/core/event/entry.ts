/**
 * core/event/entry.ts —— **事件入口**：一次事件 = 读一次真实钟
 *
 * ## 原为 tick、现为事件驱动（2026-10-15 所有者裁定）
 * 旧口径：时间由「每小时一格」自走推进（`tick = 1 小时`），到点就重算。
 * 裁定后：**没有自走的时间**——只有事件到达时才有一次结算，且**钟只读一次**。
 *
 * ## 静默（无事件期间）
 * 本文件**没有任何定时器、没有轮询、没有写盘**：`openEvent` 只在调用方（事件入口）
 * 真的收到一个事件时被调用一次。没有人调它 ⇒ 什么也不发生。
 */

import { advanceAnchor, elapsedSinceAnchor } from './anchor.js';
import type { AppliedAnchor } from './anchor.js';
import type { DeltaT } from '../time.js';
import type { ClockSource } from '../../ports/clock.js';
import type { Timestamp } from '../../types/time.js';

/** 一次事件开局的三个读数。 */
export interface EventOpening {
  /** **本次事件的时刻** —— 由入口**读一次真实钟**得到（`ClockSource.now()` 只调一次）。 */
  readonly at: Timestamp;
  /**
   * **推进后的锚点**（只增）。
   * 首次事件（`previous === null`）⇒ 就是 `at`（**不虚构一个更早的锚点**）。
   */
  readonly anchor: AppliedAnchor;
  /**
   * **`Δt = at − previous`**；`previous === null`（尚无锚点）⇒ **`null`**。
   *
   * ⚠️ **`null` 不是 0**：没有上一个锚点时，`Δt` 是**未定**，不是「恰好零秒」——
   * 这里**不填默认值**（与 `core/numeric/undetermined.ts` 同一口径）。
   */
  readonly elapsed: DeltaT | null;
}

/**
 * **开一次事件**：读一次钟 ⇒ 推锚点 ⇒ 求 `Δt`。
 *
 * - **钟只读一次**：函数体里 `clock.now()` 恰好出现一次（`rebuild-blueprint.md` §1 机检 ②）；
 * - **锚点只增**：走 `advanceAnchor`（倒流不倒扣）；
 * - **无事件则不调用**：本函数没有任何自触发路径。
 */
export function openEvent(clock: ClockSource, previous: AppliedAnchor | null): EventOpening {
  const at = clock.now();
  if (previous === null) {
    return { at, anchor: at, elapsed: null };
  }
  const anchor = advanceAnchor(previous, at);
  return { at, anchor, elapsed: elapsedSinceAnchor(previous, anchor) };
}
