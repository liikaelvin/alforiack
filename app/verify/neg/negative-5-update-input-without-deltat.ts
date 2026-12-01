/**
 * 负控制 5（verifier 自备，附加项）：更新式的输入不含 Δt。
 * 预期：类型检查**必须报错**（B4 / spec 1.4：Δt 必须是更新式的显式输入）。
 * 若本文件通过类型检查 ⇒ B4 的类型约束判定为**无效**。
 */

import type { UpdateInput } from '../../src/core/state.js';

declare const state: unknown;
declare const stimulus: unknown;

/** 非法：缺 `elapsed`（Δt）的更新式输入 —— 时间便只能从实现内部隐式取。 */
export const inputWithoutElapsed: UpdateInput<unknown, unknown> = { state, stimulus };
