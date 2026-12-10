/**
 * adapters/fixed-clock.ts —— **固定时钟**(适配层)
 *
 * 时钟端口的宿主实现:把宿主给的 epoch 秒包成一个 `Timestamp`,此后**恒定不变**。
 *
 * ★ **不读真实时间**(R4:零 `setTimeout`/`setInterval`/`Date.now`/`performance.now`/`hrtime`)
 *   —— 值由宿主从命令行传入。这也是「可脱离宿主单测」在阶段 1 的延续。
 */

import type { ClockSource } from '../ports/clock.js';
import type { Timestamp } from '../types/time.js';

/**
 * 把宿主给的 epoch 秒包成**时刻**。
 * ⇒ **这里就是「裸数字 → 时刻」允许发生的地方**:时钟端口是时间来源,
 *   而契约禁止的是「把轮数/次数当时刻」与「凭空造 `Δt`」(B1/B2)。
 */
export function timestampFromEpochSeconds(epochSeconds: number): Timestamp {
  return { __kind: 'timestamp', epochSeconds };
}

/** 造一个停在 `epochSeconds` 的时钟(假实现:塞一个受控的数)。 */
export function createFixedClock(epochSeconds: number): ClockSource {
  const at = timestampFromEpochSeconds(epochSeconds);
  return { now: () => at };
}
