/**
 * core/world —— **世界系统**(阶段 4;纯代码)
 *
 * ⚠️ **本目录刻意不进入 `core/index.js` 这口桶**:角色侧若 import 那口桶,
 *    就会**传递地把世界拉进角色侧**(= spec §4「入」方向的那条边)。
 *    ⇒ 世界只经**自己的桶**(`./index.js`)被世界侧与 CLI 使用;
 *      角色侧只允许经**感知层产出的类型**(`../perception/`、`../../types/world.js`)接触它。
 *
 * 出处:`team/spec-stage4.md` §1／§4。
 */
export { createPrng, seedToState } from './prng.js';
export type { Prng } from './prng.js';
export { selectWeather } from './weather.js';
export type { WeatherWeight } from './weather.js';
export { SHAPE_STUB, SHAPE_STUB_REGISTERED_AS, TICK_SECONDS, ZERO_TOKEN_SCOPE, runWorld, windowDeclaration, } from './world.js';
export type { WorldRunInputs } from './world.js';
