/**
 * 负控制 3（verifier 自备）：状态更新不带时间戳。
 * 预期：类型检查**必须报错**（B3 / spec 1.3：每一次状态更新都必须携带时刻信息）。
 * 若本文件通过类型检查 ⇒ B3 的类型约束判定为**无效**。
 */

import { DeltaT } from '../../src/core/time.js';
import type { StateUpdate } from '../../src/core/state.js';
import type { Timestamp } from '../../src/types/time.js';

declare const since: Timestamp;
declare const elapsed: DeltaT;
declare const state: { readonly v: number };

/** 非法：缺 `at`（本次更新发生的时刻）的状态更新。 */
export const updateWithoutAt: StateUpdate<unknown, { readonly v: number }> = {
  since,
  elapsed,
  previous: state,
  next: state,
  payload: null,
};
