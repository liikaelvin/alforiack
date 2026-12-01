/**
 * 负控制 6（verifier 自备，附加项）：记录里不带时刻，Δt 再也取不回来。
 * 预期：类型检查**必须报错**（B7 / spec 1.7：不许把 Δt 取不回来）。
 * 若本文件通过类型检查 ⇒ B7 的类型约束判定为**无效**。
 */

import type { StateRecord } from '../../src/core/state.js';

declare const state: unknown;

/** 非法：缺 `at` 的持久化记录 —— 只留状态，跨停机后无法还原 Δt。 */
export const recordWithoutAt: StateRecord<unknown> = { state };
