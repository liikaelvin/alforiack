/**
 * 负控制 1（verifier 自备）：把裸 number 当作时刻使用。
 * 预期：类型检查**必须报错**（B1 / spec 1.1：时刻与轮数、次数这类裸数字在类型上不可互换）。
 * 若本文件通过类型检查 ⇒ B1 的类型约束判定为**无效**。
 */

import type { Timestamp } from '../../src/types/time.js';

/** 非法 1：把 epoch 秒的裸数字直接当时刻。 */
export const forgedAt: Timestamp = 1_600_000_000;

/** 非法 2：把"轮数 / 次数"参数直接返回成时刻。 */
export function roundsAsTimestamp(rounds: number): Timestamp {
  return rounds;
}
