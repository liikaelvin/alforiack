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
/** 本层的**桩状态标注**(形状未转述;见 ../world/world.js 的 SHAPE_STUB)。 */
export const PERCEPTION_SHAPE_STATUS = SHAPE_STUB;
/** 把**一个世界 tick** 翻成中性观察。 */
export function perceiveTick(tick) {
    const modulation = {
        weather: tick.weather,
        eventCount: tick.events.length,
    };
    return {
        environment: `时刻=${tick.atEpochSeconds};天气=${tick.weather}`,
        modulation: { ...modulation },
        noticedEvents: [...tick.events],
    };
}
/** 把**一段窗口**翻成中性观察序列。 */
export function perceiveWindow(ticks) {
    return ticks.map((tick) => perceiveTick(tick));
}
