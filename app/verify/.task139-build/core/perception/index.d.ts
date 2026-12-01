/**
 * core/perception —— **感知层**(阶段 4;中性翻译者)
 *
 * ⚠️ 与 `../world/` 同理:**刻意不进入 `core/index.js` 这口桶**
 *    (角色侧若 import 那口桶就会传递触及世界侧)。
 *    ⇒ 角色侧**只允许**经本桶的类型接触世界产出的形状。
 *
 * 出处:`team/spec-stage4.md` §1／§3 第 7 条／§4「入」。
 */
export { perceiveTick, perceiveWindow } from './perceive.js';
export type { NeutralModulation } from './perceive.js';
