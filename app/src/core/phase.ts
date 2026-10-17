/**
 * core/phase.ts —— **相位**(单独一个文件,故意**不放**进 `./time.ts`)
 *
 * ★ **B6 / 判定 1.6:相位不是时基。**
 * - 时基回答「**多久跑一次**」(步 / 轮,见 `../types/time.ts` 的 `TimeBaseKind`);
 * - 相位回答「**一轮里排第几**」。
 *
 * **原为 tick、现为事件驱动（2026-10-15 所有者裁定）**:`tick` 不再是时基刻度
 * (真实时间由**事件到达**给出)⇒ 相位既不参与时基,也不参与 tick 这类等距节拍。
 *
 * ⇒ 所以这里:
 * 1. **不出现 `TimeBaseKind`** —— 相位不是那三个刻度中的任何一个;
 * 2. **不出现 `Δt` / `IntervalRule`** —— 相位不参与任何“多久一次”的换算;
 * 3. 相位要定位到**哪一轮**,靠的是**时刻**(`turnStart`),**不是轮次计数器**。
 *
 * ⚠️ 这里**只有形状**:轮内相位的实现明确不在阶段 0(`team/spec-stage0.md` §4)。
 */

import type { TimeBaseMark, Timestamp } from '../types/time.js';

/** 相位:一轮之内的**位置**(不是时刻,不是时长)。 */
export interface Phase {
  /** 一轮里排第几(**位置**;它没有量纲,不是时间)。 */
  readonly positionInTurn: number;
  /**
   * 这一轮**开始**的时刻。
   * 相位要说明自己属于哪一轮,只能靠**时刻** —— 因为「轮」本身不是计数器。
   */
  readonly turnStart: Timestamp;
}

/**
 * **编译期断言(B6 的结构证据):相位与时基刻度互不兼容。**
 * 若哪天 `Phase` 变得可赋给 `TimeBaseMark`,这一行会直接编译不过。
 */
type PhaseIsNotATimeBaseMark = Phase extends TimeBaseMark ? never : true;
const phaseIsNotATimeBaseMark: PhaseIsNotATimeBaseMark = true;
