/**
 * core/perception/world-line.ts —— **世界行的两种模式**（位置／天气／时段；纯函数）
 *
 * ## 出处（逐字）
 * - `team/DECISIONS-xinyun.md` §41：「世界简化到：存在性剥离。我们不虚构身体，不创造存在。她能知道自己
 *   当前的位置和天气还有时间段就足够了。」「如果用户选择不，就直接种子加马尔可夫链随机天气就好。」
 * - R77 派单 §三·②：世界行只写「位置／天气／时段」两种模式（**R116 前的原文见 `_tmp/r116/line.md`；
 *   R116 那一版的措辞见 `app/reports/REVIEW-R116-weather-clarify.md`**，本件不复述那两版已废的措辞）。
 * - 〔R116〕`team/DECISIONS-xinyun.md` #54（「天气对她自己无意义：她知道，但无从感受」）：改前那两句用的是
 *   **她所处**的说法 ⇒ 她不在任何地方、没有身体，世界里没有那个词 ⇒ 世界行从此只报**他的处境**（第二人称那句）。
 * - 〔R117〕**改人称（所有者逐字）**：「提示词里面先把处境改一下人称：用户的位置和天气。」
 *   ⇒ 世界行改成**第三人称、逐段标注**：
 *   `用户的位置：<city>；用户的天气：<weather>；现在：<daypart>`
 *   无城市 ⇒ 去掉位置那一段；缺天气 ⇒ 不写天气那一段（**不编**）。整行只描述**用户**：
 *   不写第二人称的处境、不写**她自己的**所在地与环境（判据见 `app/scripts/r117-readouts.mjs`）。
 *
 * ## 为什么落在感知层（不是 `core/world/**`）
 * `core/world/**` 是**世界内部**：它只产世界事实（天气／时段／潮汐／月相），不产给角色看的句子。
 * 把世界事实翻成「一行可读的环境文本」原本就属感知层（`./perceive.ts` 的 `describe(world)` 同一分工）；
 * 且仓内不变量 INV-034／035 规定「只有感知层读世界」——角色侧（`core/prompt/**`）要这一行时只经感知层拿，
 * 不直连 `core/world/**`。
 *
 * ## 三条口径（别读成别的）
 * 1. **不虚构**：没有城市就**不出现任何地名**（空串／空白的 `city` 视同没有）；没有天气就**不写那一段**；
 * 2. **时段永远＝现实**：本件只把给定段名搬进句子，不产时段、不改时段（时段由 `core/world/daypart.ts` 现算）；
 * 3. **天气名只认七名**：给了天气但不在 `WEATHER_NAMES` 里 ⇒ 真抛（**不许新造名字**，同 `core/world/weather.ts` 的
 *    「集合不许增删」）。
 *
 * ## 不做
 * 不读时钟、不读盘、不取随机；不写「自然／人文／它像／她的日子」（那两维已按 §41 废止，见
 * `app/data/parameters.json` 里 `env_nature`／`env_civ` 的 `status:'废止'`）。
 */

import { DAYPART_NAMES, type DaypartName } from '../shared/daypart.js';
import { WEATHER_NAMES, type WeatherName } from '../shared/weather.js';

/** 世界行的两种模式（`sync`＝与现实同步；`offline`＝不同步，走种子＋马尔可夫链）。 */
export const WORLD_LINE_MODES = ['sync', 'offline'] as const;
export type WorldLineMode = (typeof WORLD_LINE_MODES)[number];

/** 世界行的入参：三样（位置／天气／时段），位置只在同步模式下、且**只认真的拿到的城市名**。 */
export interface WorldLineInput {
  /** 与现实同步？`true` ⇒ 位置与天气来自现实；`false` ⇒ 天气来自马尔可夫链、**位置不报**。 */
  readonly sync: boolean;
  /** 同步模式下用户所在地的城市（`adapters/weather-reality.ts:WxLocation.city`）。空／缺 ⇒ 不报地名。 */
  readonly city?: string | null;
  /**
   * 七名之一（同步＝现实天气；不同步＝马尔可夫链那一格）。
   * 〔R117〕**缺**（`undefined`／`null`／空串）⇒ 天气那一段不写（不编）；给了但不在七名内 ⇒ 真抛。
   */
  readonly weather?: string | null;
  /** 八段之一（**永远＝现实时段**）。 */
  readonly daypart: string;
}

/** 世界行的产出（`text` 进提示词／表达层；其余是读数）。 */
export interface WorldLine {
  readonly mode: WorldLineMode;
  readonly text: string;
  /** 句中真的报了的地名（没报 ⇒ `null`；**不报**不等于「未知」）。 */
  readonly place: string | null;
  /** 句中真的报了天气（缺天气 ⇒ `null`，此时那一段没写）。 */
  readonly weather: WeatherName | null;
  readonly daypart: DaypartName;
}

/** 城市名的守卫：非字符串／空白 ⇒ 视为没有（不拿「未知城市」之类的字顶位）。 */
function cityOf(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

/** 天气名的守卫：缺 ⇒ `null`（不写那一段）；给了但不在七名内 ⇒ 真抛（不许新造名字）。 */
function weatherOf(raw: string | null | undefined): WeatherName | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  if (!(WEATHER_NAMES as readonly string[]).includes(raw)) {
    throw new Error(`世界行的天气必须是七名之一（不许新造名字，世界标签库.md L13）：${String(raw)}；七名为 ${WEATHER_NAMES.join('／')}`);
  }
  return raw as WeatherName;
}

/**
 * **造一行世界行**（纯函数：同一入参逐字同输出）。
 *
 * ```
 * 有城市 且有天气 ⇒ 「用户的位置：<city>；用户的天气：<weather>；现在：<daypart>」
 * 只有天气        ⇒ 「用户的天气：<weather>；现在：<daypart>」
 * 只有位置        ⇒ 「用户的位置：<city>；现在：<daypart>」
 * 两样都没有      ⇒ 「现在：<daypart>」
 * ```
 *
 * 〔R117〕**人称**：整行只描述用户（第三人称逐段标注），不写她的位置／她的天气，也不写第二人称的处境说法。
 * 「同步=是但没有城市」＝拿不到定位 ⇒ **不报地名**：那是「不虚构位置」，不是失败。
 */
export function worldLineOf(input: WorldLineInput): WorldLine {
  if (!(DAYPART_NAMES as readonly string[]).includes(input.daypart)) {
    throw new Error(`世界行的时段必须是八段之一（世界系统.md L526–L533）：${String(input.daypart)}；八段为 ${DAYPART_NAMES.join('／')}`);
  }
  const daypart = input.daypart as DaypartName;
  const weather = weatherOf(input.weather);
  const place = input.sync ? cityOf(input.city) : null;
  // 〔R117〕逐段标注：缺哪样就不写哪一段（不编）；整行只讲用户，不讲她。
  const segments: string[] = [];
  if (place !== null) segments.push(`用户的位置：${place}`);
  if (weather !== null) segments.push(`用户的天气：${weather}`);
  segments.push(`现在：${daypart}`);
  return {
    mode: input.sync ? 'sync' : 'offline',
    text: segments.join('；'),
    place,
    weather,
    daypart,
  };
}
