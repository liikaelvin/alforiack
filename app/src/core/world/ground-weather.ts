/**
 * core/world/ground-weather.ts —— **`ground` 与天气／温度的联动**（`世界标签库.md` L34／L91；零 import、零数值）
 *
 * 依据（逐字）：
 * - `世界标签库.md` L34「**`ground`** —— 开阔地面:由住所下方延伸至水边;质地随天气变(干燥时是散的,潮湿时是实的)。」
 * - `世界标签库.md` L91「**`ground`** —— 开阔地面:长期覆着东西;踩上去的声音随温度变。」
 *
 * 只落**联动关系的形式**（"随什么变" ＋ 两态字面）。**不落**「哪种天气 ⇒ 哪种质地」的映射、
 * 也不落任何声音／质地的度量——资产未载该映射 ⇒ 一律不发明。
 */

/** L34 逐字片段：质地随**天气**变（含括注两态）。 */
export const GROUND_TEXTURE_RULE = '质地随天气变(干燥时是散的,潮湿时是实的)。';

/** L91 逐字片段：声音随**温度**变。 */
export const GROUND_SOUND_RULE = '踩上去的声音随温度变。';

/** L34 括注里的两态字面（不增不删）。 */
export const GROUND_TEXTURE_BY_MOISTURE: Readonly<Record<string, string>> = { 干燥: '散的', 潮湿: '实的' };

/** 落点（承 `./nature-visuals.ts` 的 `NATURE_VISUAL_LANDINGS.ground`）。 */
export const GROUND_WEATHER_LANDING = '§4.2 开阔地面';

/** 联动条款缺项时抛的错。 */
export class GroundWeatherError extends Error {}

/** 剥 Markdown 记号（与机检同口径）。 */
const norm = (text: string): string => String(text).replace(/[*_`\s|]/g, '');

/** **质地联动守卫**（L34）：须含「质地」「随天气变」与两态字面；缺任一项 ⇒ **真抛**。 */
export function assertGroundWeatherRule(rule: string): void {
  const text = norm(rule);
  for (const needle of ['质地', '随天气变', '散的', '实的']) {
    if (!text.includes(needle)) {
      throw new GroundWeatherError(`质地条款缺「${needle}」（世界标签库.md L34「${GROUND_TEXTURE_RULE}」）`);
    }
  }
}

/** **声音联动守卫**（L91）：须含「声音」「随温度变」；缺任一项 ⇒ **真抛**。 */
export function assertGroundSoundRule(rule: string): void {
  const text = norm(rule);
  for (const needle of ['声音', '随温度变']) {
    if (!text.includes(needle)) {
      throw new GroundWeatherError(`声音条款缺「${needle}」（世界标签库.md L91「${GROUND_SOUND_RULE}」）`);
    }
  }
}
