/**
 * core/event/anchor.ts —— **事件驱动锚点**（`lastAppliedAnchor`）
 *
 * ## 原为 tick、现为事件驱动（2026-10-15 所有者裁定）
 * 旧口径：时间从锚点起**按 tick 累加**（`tick = 1 小时`，`app/src/core/world/world.ts` 旧 L20）。
 * 裁定后：**tick 的概念删掉**（`rebuild-blueprint.md` §5 第 2 条）—— 推进只发生在**事件到达**时，
 * 且只推一次：`lastAppliedAnchor ← now`（**只增**）。
 *
 * ## 静默（无事件期间）
 * 本文件**不读真实钟、不设定时器、不轮询**：两个函数都是**纯函数**，
 * 只有调用方（事件入口）拿到真实时刻后才可能被调用。
 */

import { DeltaT } from '../time.js';
import type { Timestamp } from '../../types/time.js';

/**
 * **上次已结算的时刻**（真实 epoch 秒）—— `rebuild-blueprint.md` §1(a) 的「不可变锚点」。
 *
 * 它就是 `Timestamp`（判别字段一致）：**不另造一个时间形状**，
 * 于是「只能由两个时刻相减得出 `Δt`」这条约束（`../time.ts` 的 `DeltaT.between`）原样保留。
 */
export type AppliedAnchor = Timestamp;

/**
 * **推进锚点：只增**。
 *
 * - `now ≥ previous` ⇒ 返回 `now`（正常推进）；
 * - `now < previous`（时间倒流／乱序事件）⇒ **原样返回 `previous`**，即**不推进、不倒扣**。
 *
 * ⚠️ 这里**不填任何兜底数值**：倒流时就是「不动」，不是「补上一个默认增量」。
 */
export function advanceAnchor(previous: AppliedAnchor, now: AppliedAnchor): AppliedAnchor {
  return now.epochSeconds >= previous.epochSeconds ? now : previous;
}

/**
 * **事件到达时的 `Δt`**：`now − previous`。
 *
 * 换算**只有一条路** —— 走 `DeltaT.between`（`../time.ts` L60），
 * 因此本文件里**不存在**「次数 × 常数」这类第二个入口。
 */
export function elapsedSinceAnchor(previous: AppliedAnchor, now: AppliedAnchor): DeltaT {
  return DeltaT.between(previous, now);
}

/** 事件给世界的一格输入（**形状与 `types/world.ts` 的 `WorldEventInput` 同构**）。 */
export interface EventStep {
  readonly atEpochSeconds: number;
  readonly elapsedSeconds: number;
}

/**
 * **把一串事件时刻推成锚点链**：每个事件带自己的真实时刻与 `Δt`。
 *
 * - **锚点只增**：走 `advanceAnchor`（倒流不倒扣）；
 * - **`Δt` 走唯一换算入口** `DeltaT.between`（锚点 → 本事件时刻）；
 * - **无事件 ⇒ 空数组**（**不拒绝、不补**；空窗口的 R9 判定在世界侧 `assertEvents`）；
 * - **时刻倒流 ⇒ 抛错**：**不改写成别的时刻**（那等于替事件编一个它没有的时间），
 *   与 `advanceAnchor` 的「倒流＝不推进」分居两层：观测层拒绝，锚点层不动；
 * - **纯函数**：不读钟、不设定时器 —— 时刻由调用方（事件入口）给。
 *
 * ⚠️ 为什么这条链**不在世界侧**：世界不许 import 角色侧模块
 * （`app/selfcheck/lib/import-graph.mjs` 把 `core/**`（除 world/perception）归为角色侧）
 * ⇒ 锚点链在**事件入口／宿主侧**算好，`Δt` 作为数据传进世界。
 */
export function advanceEventChain(initialEpochSeconds: number, eventEpochSeconds: readonly number[]): readonly EventStep[] {
  let anchor: AppliedAnchor = { __kind: 'timestamp', epochSeconds: initialEpochSeconds };
  const out: EventStep[] = [];
  for (const [index, at] of eventEpochSeconds.entries()) {
    if (at < anchor.epochSeconds) {
      throw new Error(`事件时刻必须只增:事件[${String(index)}]=${String(at)} 早于上次结算 ${String(anchor.epochSeconds)}(不替事件改时刻)`);
    }
    const now: AppliedAnchor = { __kind: 'timestamp', epochSeconds: at };
    const advanced = advanceAnchor(anchor, now);
    out.push({ atEpochSeconds: advanced.epochSeconds, elapsedSeconds: elapsedSinceAnchor(anchor, advanced).seconds });
    anchor = advanced;
  }
  return out;
}
