/**
 * 负控制 2（verifier 自备）：凭空构造 Δt。
 * 预期：类型检查**必须报错**（B2 / spec 1.2：Δt 只能由两个时刻相减得出）。
 * 若本文件通过类型检查 ⇒ B2 的类型约束判定为**无效**。
 */

import { DeltaT } from '../../src/core/time.js';

/** 非法 1：用对象字面量冒充 Δt。 */
export const fabricatedByLiteral: DeltaT = { seconds: 5 };

/** 非法 2：直接 new（构造器私有）。 */
export const fabricatedByNew = new DeltaT(5);
