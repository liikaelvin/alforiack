/**
 * 负控制 4（verifier 自备，附加项）：把相位当作时基刻度用。
 * 预期：类型检查**必须报错**（B6 / spec 1.6：相位不是时基）。
 * 若本文件通过类型检查 ⇒ B6 的结构性隔离判定为**无效**。
 */

import type { Phase } from '../../src/core/phase.js';
import type { TimeBaseMark } from '../../src/types/time.js';

declare const phase: Phase;

/** 非法：相位不是三种时基中的任何一种，不能被当作时基刻度。 */
export const phaseAsTimeBase: TimeBaseMark = phase;
