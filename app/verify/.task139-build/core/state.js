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
/**
 * 由**两条记录**还原它们之间的 `Δt`(判定 1.7 / B7:`Δt` 一定取得回来)。
 */
export function elapsedBetweenRecords(from, to) {
    return DeltaT.between(from.at, to.at);
}
