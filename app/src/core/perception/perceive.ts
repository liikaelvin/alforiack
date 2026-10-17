/**
 * core/perception/perceive.ts —— **感知层**(世界与角色之间的**中性翻译者**)
 *
 * 出处:`team/spec-stage4.md` §1(**中性翻译者**)、§3 第 7 条(中性:不带情绪判断)、
 * §5(世界内不得出现读取情绪/感情/记忆/判断角色的路径)。
 *
 * ## 产出
 * 附录 §8 相位 A 行所载的三项:**环境描述 · 调制信号 · 注意到的事件**
 * (`team/spec-stage3-appendix.md` §8)。
 *
 * ⚠️ **桩 · 形状未转述**(Lead 裁定 3;登记=「阶段 4 收尾前必补转述」):感知层的「**六步**」细节(spec §3 第 5 条:形状已有、**细节待按行核**)
 *   —— 本文件**只做中性搬运**,**不发明**六步的内容。
 *
 * ## 中性约束(本文件逐条守住)
 * - **不导入角色侧**(情绪/感情/记忆…):只用 `types/world.ts` 的形状;
 * - **不产生判断**:输出里没有"好/坏"、没有情绪标签,只有**环境事实**与**中性调制**;
 * - **纯函数**:无时钟、无随机。
 */

import { SHAPE_STUB } from '../world/world.js';
import type { PerceptionObservation, WorldObservation } from '../../types/world.js';

/** 本层的**桩状态标注**(形状未转述;见 ../world/world.js 的 SHAPE_STUB)。 */
export const PERCEPTION_SHAPE_STATUS = SHAPE_STUB;

/** 中性调制信号:只表达**环境量**,不表达角色状态(如"光照""温差"这类可由世界推出的量不在此发明)。 */
export interface NeutralModulation {
  /** 本次事件的天气类别(环境事实)。 */
  readonly weather: string;
  /** **与上次结算的 `Δt`(秒)** —— 原为「tick」,现为事件驱动的真实时间差(2026-10-15 所有者裁定)。 */
  readonly elapsedSeconds: number;
  /** 本次事件的事件条数(**计数**是环境事实,不是判断)。 */
  readonly eventCount: number;
}

/**
 * 把一个**世界事件观察**翻成中性观察。
 *
 * 原为 tick、现为事件驱动（2026-10-15 所有者裁定）:入参由 `WorldTick` 改名为
 * `WorldObservation`,并带上**真实 `Δt`**(`elapsedSeconds`);函数名同步由 `perceiveTick`
 * 改为 `perceiveObservation`(旧名里的「tick」是被删的那档刻度)。
 */
export function perceiveObservation(observation: WorldObservation): PerceptionObservation {
  const modulation: NeutralModulation = {
    weather: observation.weather,
    elapsedSeconds: observation.elapsedSeconds,
    eventCount: observation.events.length,
  };
  return {
    environment: `时刻=${observation.atEpochSeconds};Δt=${observation.elapsedSeconds};天气=${observation.weather}`,
    modulation: { ...modulation },
    noticedEvents: [...observation.events],
  };
}

/** 把**一段事件窗口**翻成中性观察序列。 */
export function perceiveWindow(observations: readonly WorldObservation[]): readonly PerceptionObservation[] {
  return observations.map((observation) => perceiveObservation(observation));
}
