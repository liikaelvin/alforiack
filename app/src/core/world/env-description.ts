/**
 * core/world/env-description.ts —— **环境描述层**（`世界系统.md` §5.2 L452–L478）
 *
 * 依据（逐字）：
 * - L476「**理论只要求一件事:每种天气有一条可读的环境描述。**」
 * - L468–L478「【示例】以下属于某个具体角色的实例，不是理论的一部分。」
 *   ⇒ **描述文本是角色实例、不是理论** ⇒ 本件**不写任何描述文本**，文本一律由调用方传入。
 * - L478「**天气变化不通知角色。** 她自己注意到天气变了，或者没注意到。」
 *   ⇒ 本件只落「**取一条可读描述**」，不落任何通知／注入行为。
 * - L502–L504「**调制不在世界层产生,在感知层产生。**」⇒ 本件只有文本，无调制、无数值。
 *
 * 洞（本件只补形状）：「**每种天气一条**」＝**七名逐个不缺、不增、逐字同序**，
 * 缺一条／多一条／空文本都**真抛**（R9：不真空通过、不静默填占位串）。
 */
import { WEATHER_NAMES, WEATHER_SET_SIZE } from '../shared/weather.js';

/** 理论只要求的**那一条**（L476 逐字；留作出处锚）。 */
export const ENV_DESCRIPTION_RULE = '理论只要求一件事:每种天气有一条可读的环境描述。';

/** 一条环境描述：**天气名**（七名之一）＋ **该世界的文本**（角色实例，由调用方给）。 */
export interface WeatherDescription {
  readonly weather: string;
  /** 该世界这一种天气长什么样（**本件不产生任何文本**）。 */
  readonly text: string;
}

/** **「每种天气一条」守卫**：条数＝七、名字逐字同序、文本非空（`世界系统.md` L476）。 */
export function assertWeatherDescriptions(entries: readonly WeatherDescription[]): void {
  if (entries.length !== WEATHER_SET_SIZE) {
    throw new Error(`每种天气必须有一条环境描述（L476）：应为 ${String(WEATHER_SET_SIZE)} 条，收到 ${String(entries.length)}`);
  }
  const seen = entries.map((entry) => entry.weather).join('|');
  if (seen !== WEATHER_NAMES.join('|')) {
    throw new Error(`环境描述的天气名须逐字同序（世界标签库.md L13「集合不许增删」）：应为 ${WEATHER_NAMES.join('|')}，收到 ${seen}`);
  }
  const blank = entries.find((entry) => typeof entry.text !== 'string' || entry.text.trim().length === 0);
  if (blank !== undefined) {
    throw new Error(`天气「${blank.weather}」的描述为空 —— 「一条**可读**的环境描述」不成立（L476）`);
  }
}

/** **取该天气的一条可读描述**（先跑守卫，再取；未在册的天气名真抛）。 */
export function describeWeather(weather: string, entries: readonly WeatherDescription[]): string {
  assertWeatherDescriptions(entries);
  const hit = entries.find((entry) => entry.weather === weather);
  if (hit === undefined) {
    throw new Error(`天气「${weather}」不在七名里（世界标签库.md L13「集合不许增删」）`);
  }
  return hit.text;
}
