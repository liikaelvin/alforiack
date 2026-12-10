/**
 * core/world/weather.ts —— **天气抽取**(种子 ＋ 权重;**确定性**)
 *
 * 出处:`team/spec-stage4.md` §3 第 1／2 条:锚点含「**种子映射**」与「**天气权重**」;
 * 「随机事件**每小时**独立由种子抽取」。
 *
 * ⚠️ **每类地方的天气权重数值＝世界预设库内容 ⇒ 仍挂起**(spec §8.2:触发＝接入真实锚点时);
 *   ⇒ 权重**一律由调用方传入**(夹具测试输入),本文件**不把任何权重当默认值用**。
 *   本文件落的是**资产常数**(不是预设权重):七名与**静态概率**
 *   (`世界系统.md` L454–460;`参数清单.md` L330 · #66)。
 *
 * ## 口径(两条,别读成别的)
 * 1. **名字集合与顺序是常数,不许增删**(`世界标签库.md` L13)⇒ 见 {@link assertWeatherVocabulary};
 *    预设**只改权重**,不改名、不改序、不增删。
 * 2. **`selectWeather` 的签名一字不改**(先 `uniform`、后 `weights`,回类别名)⇒ 类别守卫**不外挂在它身上**:
 *    它同时被**事件**权重表调用(`world.ts` `advance`),把「七种天气」的守卫套到事件表上＝张冠李戴。
 *    ⇒ 天气侧在调用点**先跑** `assertWeatherVocabulary`,再调 `selectWeather`。
 */

import { createPrngForStep } from './prng.js';

/**
 * 七种天气(**逐字**;顺序＝`世界系统.md` L454–460 逐行)——
 * 「**集合不许增删** —— 七种天气是世界系统 §5.2 的常数,预设只改权重。」(`世界标签库.md` L13)。
 */
export const WEATHER_NAMES = ['晴', '多云', '雨', '雾', '雪', '风暴', '阴'] as const;

/** 天气类别名(由 `WEATHER_NAMES` 推导的**字面量联合**,防 `string` 宽化)。 */
export type WeatherName = (typeof WEATHER_NAMES)[number];

/** 七种天气的**静态概率**(`世界系统.md` L454–460 第二列;`参数清单.md` L330 · #66 同值)。 */
export const WEATHER_STATIC_PERCENT: Readonly<Record<WeatherName, number>> = {
  晴: 35,
  多云: 25,
  雨: 15,
  雾: 10,
  雪: 5,
  风暴: 5,
  阴: 5,
};

/** 天气类别**条数**不变量(守卫用;＝`WEATHER_NAMES.length`)。 */
export const WEATHER_SET_SIZE = WEATHER_NAMES.length;

/** 静态概率**合计**不变量(`世界系统.md` L454–460 七行之和＝100)。 */
export const WEATHER_PERCENT_SUM = 100;

/** 一个天气类别及其权重(权重值由调用方给)。 */
export interface WeatherWeight {
  readonly name: string;
  readonly weight: number;
}

/** 静态概率表 → `WeatherWeight[]`(`name` 用**逐字中文名**;序＝`WEATHER_NAMES`)。 */
export function weatherStaticWeights(): readonly WeatherWeight[] {
  return WEATHER_NAMES.map((name) => ({ name, weight: WEATHER_STATIC_PERCENT[name] }));
}

/**
 * **「集合不许增删」守卫**(`世界标签库.md` L13):
 * ① 条数＝{@link WEATHER_SET_SIZE};② 名字**逐字且顺序一致**(`join('|')` 比对,防「集合相等」掩盖顺序);
 * ③ 空表仍先抛(R9:不真空通过)。
 * **只核名字集合与顺序、放行 `weight` 数值**(「预设只改权重」)。
 */
export function assertWeatherVocabulary(weights: readonly WeatherWeight[]): void {
  if (weights.length !== WEATHER_SET_SIZE) {
    throw new Error(`天气类别集合不许增删:应为 ${String(WEATHER_SET_SIZE)} 种,收到 ${String(weights.length)}`);
  }
  const seen = weights.map((entry) => entry.name).join('|');
  const canon = WEATHER_NAMES.join('|');
  if (seen !== canon) {
    throw new Error(`天气类别集合不许增删(名字或顺序):应逐字为 ${canon},收到 ${seen}`);
  }
  const total = weights.reduce((acc, entry) => acc + entry.weight, 0);
  if (!(total > 0)) {
    throw new Error(`天气权重合计必须为正,收到 ${total}`);
  }
}

/** `w₀` 的段序号＝`k₀`(`世界预设库.md` L132「常数 0」;**逐字取自资产,非本件自定**)。 */
export const W0_STEP = 0;

/** 天气侧的**域**名(`世界预设库.md` L134 `PRNG(种子, 0, "wx")`;逐字,不含引号)。 */
export const WX_DOMAIN = 'wx';

/**
 * **初始天气 `w₀`**(补 `design-code-pending-master.md` L80 的 `WP L134｜P｜落点 /` 空白)。
 *
 * 依据(逐字):
 * - `世界预设库.md` L132「| **`k₀`** | 常数 0 |」
 * - `世界预设库.md` L134「| **`w₀` 初始天气** | `PRNG(种子, 0, "wx")` 在 `climate` 权重下抽 |」
 *
 * ⇒ 第 {@link W0_STEP} 段(＝`k₀`)、域 {@link WX_DOMAIN}(逐字 `"wx"`)的子流抽**一次**。
 * 流由 {@link createPrngForStep} 派生(「同一个 k,永远得到同一个结果」,`世界系统.md` L415);
 * 类别守卫**先跑**(与 `world.ts` 的调用链同序:先 {@link assertWeatherVocabulary} 再 {@link selectWeather})。
 * **权重一律由调用方传入**(预设库数值仍挂起,见文件头 ⚠️),本函数**不设任何权重默认值**。
 */
export function initialWeather(seed: string, weights: readonly WeatherWeight[]): string {
  assertWeatherVocabulary(weights);
  return selectWeather(createPrngForStep(seed, W0_STEP, WX_DOMAIN).nextFloat(), weights);
}

/**
 * 按累计权重在给定权重表里选一项(签名＝原样,一字未改)。
 * **本函数只做「表非空 ＋ 合计为正」两检**——事件权重等**其它类别**的表也走它;
 * **天气类别集合守卫在 {@link assertWeatherVocabulary},由天气侧调用点先跑**。
 */
export function selectWeather(uniform: number, weights: readonly WeatherWeight[]): string {
  if (weights.length === 0) {
    throw new Error('天气权重表为空 —— 拒绝继续(R9:世界预设库数值已挂起,权重须由调用方传入)');
  }
  const total = weights.reduce((acc, entry) => acc + entry.weight, 0);
  if (!(total > 0)) {
    throw new Error(`天气权重合计必须为正,收到 ${total}`);
  }
  let threshold = uniform * total;
  for (const entry of weights) {
    threshold -= entry.weight;
    if (threshold < 0) {
      return entry.name;
    }
  }
  return weights[weights.length - 1].name;
}
