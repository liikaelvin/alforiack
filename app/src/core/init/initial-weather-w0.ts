/**
 * core/init/initial-weather-w0.ts —— §3.2 表行「初始天气 `w₀`」：**由种子与预设推**
 *
 * 出处（原样句）：`初始化清单.md` L81「| **初始天气 `w₀`** | 由种子与预设推 |」／
 * L76「| 要写的 | 说明 |」／L37「| **二 · 她的世界** | **世界锚点 `(k₀, h₀, w₀)`** | **种子 + 预设库** | ❌ **无人管** |」。
 *
 * 状态如实登记：对账格 `design-code-pending-master.md` IL 行写「`L81`︱N｜§3.2 初始天气 w₀｜/」＝**未见**；
 * 波4 切片 `design-code-init-list.md` 记「未见：天气只由权重抽取（`core/world/weather.ts:19–31`），**无初值入口、无 `w₀` 常量**」。
 * `core/init/start-time-anchor.ts` 只在注释里把「`w₀` 属 L81 那一格」划出去，**未落该格**。
 *
 * 口径：L81 只写「由种子与预设推」——**推法资产未载** ⇒ 本件**不给式子、不给天气名、不给权重**
 * （天气集合与权重归 `core/world/**`，**他单写域：本件只读、不导入**）。
 * 本件落的是**"两样输入都必须到齐"**这条形状：缺种子／缺预设 ⇒ **真抛**。
 * **不是写入口**：无 I/O、不落盘；写入仍只走既有 5 条（`adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
 */

/** L81 的格名（**逐字**）。 */
export const INITIAL_WEATHER_LABEL = '初始天气 `w₀`';

/** L81「由…推」的两样输入（**逐字**两词：种子、预设）。本件不收第三样。 */
export const INITIAL_WEATHER_INPUTS = ['种子', '预设'] as const;
export type InitialWeatherInput = (typeof INITIAL_WEATHER_INPUTS)[number];

/** L81 的「推」—— 只作**文字**登记（原文一字不改），本件不据此写任何算式。 */
export const INITIAL_WEATHER_RULE = '由种子与预设推';

/** 推 `w₀` 时的输入：两样各是一个**原样值**（种子字符串／预设名），取值由上游给，本件不产生。 */
export interface InitialWeatherSource {
  readonly seed: string;
  readonly preset: string;
}

/**
 * 校验 `w₀` 的推导输入。四条各自**真抛**：
 * 非对象／`seed` 空或非字符串／`preset` 空或非字符串／两样都齐但多带了别的键（多一样输入＝第二种推法）。
 * **不校验推出来的天气值**：L81 未给式子，本件不裁结果。
 */
export function assertInitialWeatherSource(source: InitialWeatherSource): InitialWeatherSource {
  if (source === null || typeof source !== 'object') {
    throw new Error(`初始天气须由两样推：初始化清单.md L81「${INITIAL_WEATHER_RULE}」`);
  }
  if (typeof source.seed !== 'string' || source.seed.trim() === '') {
    throw new Error(`推 w₀ 缺「种子」：初始化清单.md L81「${INITIAL_WEATHER_RULE}」（L78 种子是用户填的初始化输入）`);
  }
  if (typeof source.preset !== 'string' || source.preset.trim() === '') {
    throw new Error(`推 w₀ 缺「预设」：初始化清单.md L81「${INITIAL_WEATHER_RULE}」（L79 预设库给出一套天气集合）`);
  }
  for (const got of Object.keys(source)) {
    if (!['seed', 'preset'].includes(got)) {
      throw new Error(`推 w₀ 的输入只有那两样，多出「${got}」：初始化清单.md L81「${INITIAL_WEATHER_RULE}」`);
    }
  }
  return source;
}
