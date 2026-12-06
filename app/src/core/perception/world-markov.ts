/**
 * core/perception/world-markov.ts —— **马尔可夫段天气序列**（纯函数 ＋ 缓存）
 *
 * 依据（逐字，`世界系统.md` §5.1）：
 * - L410「# 天气由 时间 决定,不由 调用顺序 决定」
 * - L412「段天气(k) = 加权抽取( PRNG(全局种子, k, "wx"), 段天气(k-1) )   # 马尔可夫」
 * - L415「**关键性质:同一个 k,永远得到同一个结果。**」
 * - L421 表行「| 转移 | 加权随机(不是每段独立抽样,避免"晴→晴→晴"过久) |」
 * - L423／L424「只需一行锚点」「从锚点向前推到当前小时——**最多几十次迭代**」
 * - `世界预设库.md` L134「`w₀` 初始天气 ｜ `PRNG(种子, 0, "wx")` 在 `climate` 权重下抽」
 *
 * ## 相邻关系表：**无资产出处 ⇒ 团队构造·可调**
 * `参数清单.md` L351「| 62 | **天气转移概率矩阵** | 7 × 7 | 框架 | ⚠️ |」——矩阵无值；
 * 全仓检索 `天气转移|转移概率|晴→` 未见任何相邻表。故 {@link WEATHER_ADJACENCY} 只写
 * **「下一段的候选集合」**（相邻＝可及，**不含任何概率数值**），并标
 * {@link WEATHER_ADJACENCY_STATUS}。表里含自身（`晴→晴` 合法），避免过速翻转。
 *
 * ## 不做什么
 * - **不设权重默认值**：`weights` 由调用方给（自然维；人文维**不碰权重**）。本件只做抽取。
 * - **不重写段时长**：段时长归 `../world/segment.ts`（`segmentDurationHours`）；本件按段序号 k 迭代。
 * - **不缓存成事实源**：缓存只按 `(seed, weights)` 复用前 k 段；删缓存重算逐字相同（L415）。
 */

import { createPrngForStep } from '../shared/prng.js';
import { WEATHER_NAMES, assertWeatherVocabulary, initialWeather, selectWeather } from '../shared/weather.js';
import type { WeatherName, WeatherWeight } from '../shared/weather.js';
import { WX_STEP_DOMAIN } from '../world/segment.js';

/** 相邻关系表的状态（**无资产出处**；数值待所有者裁）。 */
export const WEATHER_ADJACENCY_STATUS = '团队构造·可调（#62 转移矩阵无值：参数清单.md L351 ⚠️）';

/** 相邻候选表（对称；含自身）。**团队构造·可调**，不含概率。 */
export const WEATHER_ADJACENCY: Readonly<Record<WeatherName, readonly WeatherName[]>> = {
  晴: ['晴', '多云', '雾'],
  多云: ['晴', '多云', '雨', '雾', '雪', '阴'],
  雨: ['多云', '雨', '雾', '风暴'],
  雾: ['晴', '多云', '雨', '雾'],
  雪: ['多云', '雪', '阴', '风暴'],
  风暴: ['雨', '雪', '风暴', '阴'],
  阴: ['多云', '雪', '风暴', '阴'],
};

/** 已算出的前缀（键＝`seed ＋ 逐字权重表`）；只作缓存，不是事实源。 */
const CACHE = new Map<string, readonly WeatherName[]>();

function cacheKey(seed: string, weights: readonly WeatherWeight[]): string {
  return JSON.stringify([seed, weights.map((entry) => [entry.name, entry.weight])]);
}

/**
 * **段天气序列** `[w₀ … w_upToK]`：从锚点（`k₀ = 0`）逐段迭代，每段只在
 * `段天气(k-1)` 的**相邻候选**里按 `weights` 加权抽取（子流 `PRNG(seed, k, "wx")`）。
 *
 * - 同一 `(seed, weights, upToK)` ⇒ 逐字同输出（L415）；`w₀` 走 `initialWeather`（`k = 0`）。
 * - 候选行的权重＝`weights` 里落在 {@link WEATHER_ADJACENCY}[上一段] 的那些（**不改权重值**）。
 * - `upToK` 非 ≥0 整数、权重表不合七名 ⇒ 抛错（不兜底、不夹取）。
 * - 返回**冻结**数组；缓存命中直接切片，不在外部可变。
 */
export function weatherSequence(seed: string, weights: readonly WeatherWeight[], upToK: number): readonly WeatherName[] {
  if (typeof seed !== 'string' || seed.length === 0) {
    throw new Error(`缺种子（seed）：段天气由「每世界种子 ⊕ 段序号」派生（世界系统.md L420），收到 ${String(seed)}`);
  }
  if (!Number.isInteger(upToK) || upToK < 0) {
    throw new Error(`upToK（要推到第几段）必须是 ≥0 的整数，收到 ${String(upToK)}`);
  }
  assertWeatherVocabulary(weights);

  const key = cacheKey(seed, weights);
  const cached = CACHE.get(key) ?? [];
  const seq: WeatherName[] = cached.slice() as WeatherName[];
  if (seq.length === 0) seq.push(initialWeather(seed, weights) as WeatherName);

  const byName = new Map(weights.map((entry) => [entry.name, entry.weight]));
  for (let k = seq.length; k <= upToK; k += 1) {
    const previous = seq[k - 1] as WeatherName;
    const adjacent = WEATHER_ADJACENCY[previous];
    const row = WEATHER_NAMES.filter((name) => adjacent.includes(name));
    const chosen = selectWeather(
      createPrngForStep(seed, k, WX_STEP_DOMAIN).nextFloat(),
      row.map((name) => ({ name, weight: byName.get(name) as number })),
    );
    seq.push(chosen as WeatherName);
  }

  if (seq.length > cached.length) CACHE.set(key, Object.freeze(seq));
  return Object.freeze(seq.slice(0, upToK + 1));
}
