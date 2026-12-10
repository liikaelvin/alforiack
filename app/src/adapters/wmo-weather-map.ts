/**
 * adapters/wmo-weather-map.ts —— **WMO `weather_code` → 七种天气**的映射表（集中一处）
 *
 * ## 为什么在适配层、为什么不进 core
 * - 所有者口径：「限适配层，不污染 core」⇒ 表落这里，**不碰** `core/world/weather.ts`。
 * - 七名与顺序是 core 的**资产常数**（`世界系统.md` L454–460；`世界标签库.md` L13「集合不许增删」）⇒
 *   本件**不新增第八名**、不改序、不把「未知码」兜底成某一类；七名从 `core/world/weather.ts` **取用**，不另抄一份。
 *
 * ## 依据（如实标注：**团队对码表的分组读法，资产原文未载**）
 * WMO 4677 的 `weather_code` 分组语义（open-meteo 用它，`current.weather_code` 为整数）：
 * | 码 | WMO 原文（英文） | 本表落点 | 读法 |
 * |---|---|---|---|
 * | 0 | Clear sky | 晴 | 无云 |
 * | 1 | Mainly clear | 晴 | 云量最少的一档 |
 * | 2 | Partly cloudy | 多云 | 有云 |
 * | 3 | Overcast | 阴 | **完全遮蔽**——七名里与它逐字对得上的只有「阴」 |
 * | 45／48 | Fog／Depositing rime fog | 雾 | 雾与雾凇同组 |
 * | 51／53／55／56／57 | Drizzle（轻／中／密／冻毛毛雨） | 雨 | 毛毛雨并入「雨」（七名无「毛毛雨」） |
 * | 61／63／65／66／67 | Rain（小／中／大／冻雨） | 雨 | |
 * | 71／73／75／77 | Snow fall／Snow grains | 雪 | |
 * | 80／81／82 | Rain showers | 雨 | 阵性降水并入「雨」 |
 * | 85／86 | Snow showers | 雪 | |
 * | 95／96／99 | Thunderstorm（±冰雹） | 风暴 | 雷暴＝七名里的「风暴」 |
 *
 * ★ **这是团队读法**：资产（`世界系统.md`／`世界标签库.md`）只给七个名字与静态概率，**没有**任何 WMO 映射原文
 *   ⇒ 本表不能宣称「资产规定」。分组落到哪一名属团队裁定，登记在 `app/reports/h74-weather-sync.md` §五。
 *
 * ## 不兜底（与 `core/world/weather.ts` 同一条纪律：不把任何值当默认值用）
 * `0–99` 里 **WMO 4677 未定义**的码（如 4–44、46–47、49–50、58–60…）**不映射**：`weatherOfCode` 对它们**真抛**。
 * 「未知码 ⇒ 晴」＝猜；本件不猜，也让下游无法把猜出来的天气当成观测值。
 */

import { WEATHER_NAMES } from '../core/shared/weather.js';
import type { WeatherName } from '../core/shared/weather.js';

/** WMO 4677 里**有定义**的 `weather_code`（本表覆盖的域；升序、逐字，28 个）。 */
export const WMO_DEFINED_CODES: readonly number[] = [
  0, 1, 2, 3,
  45, 48,
  51, 53, 55, 56, 57,
  61, 63, 65, 66, 67,
  71, 73, 75, 77,
  80, 81, 82,
  85, 86,
  95, 96, 99,
];

/** WMO 码 → 七名之一（**只有已定义码**；表外码查不到 ⇒ 调用方须用 {@link weatherOfCode}）。 */
export const WMO_TO_WEATHER: Readonly<Record<number, WeatherName>> = {
  0: '晴',
  1: '晴',
  2: '多云',
  3: '阴',
  45: '雾',
  48: '雾',
  51: '雨',
  53: '雨',
  55: '雨',
  56: '雨',
  57: '雨',
  61: '雨',
  63: '雨',
  65: '雨',
  66: '雨',
  67: '雨',
  71: '雪',
  73: '雪',
  75: '雪',
  77: '雪',
  80: '雨',
  81: '雨',
  82: '雨',
  85: '雪',
  86: '雪',
  95: '风暴',
  96: '风暴',
  99: '风暴',
};

/** 码域（WMO 4677 的取值是 0–99；越界即非法输入，不是「未知但可用」）。 */
export const WMO_CODE_MIN = 0;
export const WMO_CODE_MAX = 99;

/** 该码在 WMO 4677 里是否**有定义**（有定义 ⇔ 本表有落点）。 */
export function isDefinedWmoCode(code: number): boolean {
  return Object.prototype.hasOwnProperty.call(WMO_TO_WEATHER, code);
}

/**
 * **取码对应的天气**（唯一出口）。非法输入**一律真抛**：
 * - 非整数／越出 `0–99` ⇒「非法码」；
 * - `0–99` 内但 WMO 未定义 ⇒「未定义码」（**不兜底**）。
 */
export function weatherOfCode(code: number): WeatherName {
  if (!Number.isInteger(code) || code < WMO_CODE_MIN || code > WMO_CODE_MAX) {
    throw new Error(`WMO weather_code 必须是 ${String(WMO_CODE_MIN)}–${String(WMO_CODE_MAX)} 的整数，收到 ${String(code)}`);
  }
  if (!isDefinedWmoCode(code)) {
    throw new Error(`WMO weather_code=${String(code)} 在 WMO 4677 里未定义 ⇒ 不映射（本表不兜底、不猜）`);
  }
  return WMO_TO_WEATHER[code];
}

/**
 * **自检**（供 `app/scripts/h74-wx-check.mjs` 调）：表与域两边**互相闭合**，且值只在七名内。
 * 任一条不成立 ⇒ 真抛（不真空通过）。
 */
export function assertMapCoversDomain(): void {
  const mapped = Object.keys(WMO_TO_WEATHER).map(Number).sort((a, b) => a - b);
  const defined = [...WMO_DEFINED_CODES].sort((a, b) => a - b);
  if (mapped.join('|') !== defined.join('|')) {
    throw new Error(`映射表的键与 WMO 已定义码集不一致：表=${mapped.join(',')}；域=${defined.join(',')}`);
  }
  for (const code of defined) {
    const weather = WMO_TO_WEATHER[code];
    if (!(WEATHER_NAMES as readonly string[]).includes(weather)) {
      throw new Error(`码 ${String(code)} 落到了七名之外：「${String(weather)}」（世界标签库.md L13）`);
    }
  }
  // 域内**未定义**的码必须真抛（负控制：证明「不兜底」不是注释）
  for (let code = WMO_CODE_MIN; code <= WMO_CODE_MAX; code += 1) {
    if (defined.includes(code)) continue;
    let threw = false;
    try {
      weatherOfCode(code);
    } catch {
      threw = true;
    }
    if (!threw) throw new Error(`码 ${String(code)} 未定义却取到了值 ⇒ 兜底了（本表不许兜底）`);
  }
}
