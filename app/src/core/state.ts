/**
 * core/state.ts —— **数据模型骨架(空壳)**
 *
 * 阶段 0 只立壳、不写角色逻辑(`team/spec-stage0.md` §4):这里没有数值层、
 * 没有评价/情绪/感情/记忆,也没有任何函数体。
 *
 * ★ 本文件的全部内容只干一件事:**把「一次状态更新必须带时间戳」钉在类型层**
 *   (spec §1 判定 1.3 / B3),并把 `Δt` 钉成更新式的**显式输入**(判定 1.4 / B4)。
 */

import { DeltaT } from './time.js';
import type { Timestamp } from '../types/time.js';

/**
 * **一次状态更新**的契约。
 *
 * ★ **B3 / 判定 1.3:每一次状态更新都必须带时间戳。**
 * 所以 `at`(本次发生的时刻)与 `since`(上一次发生的时刻)**都是必填** ——
 * 于是「只记轮数/次数、不记时间戳」的更新形态**在类型上不存在**:
 * 少写任一时刻,对象字面量就编译不过。
 *
 * ★ `elapsed` 是**显式输入**(B4):调用方必须把 `Δt` 递进来,
 * 不允许实现内部靠真实时钟或隐式计数自己算。
 *
 * ⚠️ `payload` / `previous` / `next` 都是**空壳类型参数**:阶段 0 不定它们的形状。
 */
export interface StateUpdate<TPayload, TState> {
  /** 本次更新发生的时刻(**必填** —— B3)。 */
  readonly at: Timestamp;
  /** 上一次更新发生的时刻(**必填** —— 足以推出本次 `Δt`,也足以跨停机还原,B7)。 */
  readonly since: Timestamp;
  /** 本次更新用的 `Δt`(**必填** —— 判定 1.4 / B4)。 */
  readonly elapsed: DeltaT;
  /** 更新前的状态(空壳)。 */
  readonly previous: TState;
  /** 更新后的状态(空壳)。 */
  readonly next: TState;
  /** 本次更新的载荷(空壳)。 */
  readonly payload: TPayload;
}

/**
 * **更新式的输入**。
 *
 * ★ 时间输入**只有** `elapsed` 一个 —— 没有轮数、没有次数、没有真实时钟
 * (判定 1.4 / B4;C2「零轮次计数」)。
 */
export interface UpdateInput<TPayload, TState> {
  /** 由两个时刻相减得出的 `Δt`(判定 1.2 / B2)。 */
  readonly elapsed: DeltaT;
  /** 更新前的状态(空壳)。 */
  readonly state: TState;
  /** 触发这次更新的刺激(空壳)。 */
  readonly stimulus: TPayload;
}

/**
 * **更新式的形状(空壳)** —— 阶段 0 不提供任何实现。
 *
 * 它的签名把 B4 钉死:时间信息只能从 `input.elapsed` 进来。
 */
export type UpdateForm<TPayload, TState> = (
  input: UpdateInput<TPayload, TState>,
) => StateUpdate<TPayload, TState>;

/**
 * **持久化记录的最小骨架**。
 *
 * ★ 判定 1.7 / B7:任何“多久一次”都必须能从记录里还原出 `Δt`。
 * 所以记录里**必须**有 `at`;两条记录之间即可相减得 `Δt`,**跨停机也一样**
 * —— 因为这里没有任何“运行了几个轮次”的计数。
 */
export interface StateRecord<TState> {
  /** 该记录发生的时刻(**必填**)。 */
  readonly at: Timestamp;
  /** 当时的状态(空壳)。 */
  readonly state: TState;
}

/**
 * 由**两条记录**还原它们之间的 `Δt`(判定 1.7 / B7:`Δt` 一定取得回来)。
 */
export function elapsedBetweenRecords<TState>(
  from: StateRecord<TState>,
  to: StateRecord<TState>,
): DeltaT {
  return DeltaT.between(from.at, to.at);
}
