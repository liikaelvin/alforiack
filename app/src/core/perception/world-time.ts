/**
 * core/perception/world-time.ts —— **天气／时辰**（按段；零 `Math.random`）
 *
 * 依据（逐字，`世界系统.md`）：
 * - L410「# 天气由 时间 决定,不由 调用顺序 决定」
 * - L411「段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )」／L412「段天气(k) = 加权抽取( PRNG(种子,k,"wx"), 段天气(k-1) )」
 * - L415「**关键性质:同一个 k,永远得到同一个结果。**」
 * - L420 表行「| 随机源 | **每世界种子 ⊕ 段序号**(不是运行时 `random()`) |」
 * - L522–L533 昼夜八段表；L517「| 时区 | 默认 UTC+8 |」
 *
 * ## 本件只做两件事，不自造任何数值
 * 1. {@link weatherAt}：**段序号 `k`** ＋ 调用方给的权重 → 该段的天气名；
 * 2. {@link daypartAt}：`now` → 八段之一。
 *
 * ## 订正（2026-10-18，所有者裁定「天气按段」）—— **旧口径已删**
 * 旧口径把「真实时刻 `now`」直接当段序号（`createPrngForStep(seed, now, "wx")`）。按 L420，
 * 随机源是**段序号**，而段序号只能由「锚点（她的创生日）＋前 k 段时长」推出（见 `./world-segments.ts` 的
 * `segmentOf`）。⇒ 本件**不再收 `now` 当段号**：`weatherAt` 的第二个形参就是 `k`，
 * 「某时刻 → 第几段」由调用方用 `segmentOf(now, seed, anchor)` 归好再传进来。
 *
 * 权重属世界预设内容 ⇒ **一律由调用方传入**（16 条世界的 `climate`；`app/data/world-library.json`），
 * 本件不内置、不兜底。
 */
import { createPrngForStep } from '../shared/prng.js';
import { assertWeatherVocabulary, selectWeather } from '../shared/weather.js';
import type { WeatherWeight } from '../shared/weather.js';
import { daypartOf } from '../shared/daypart.js';
import type { DaypartName } from '../shared/daypart.js';
// 天气侧的域：唯一份在 `../world/segment.ts`（`世界系统.md` L412 逐字 `"wx"`），本件不另立常数。
import { WX_STEP_DOMAIN } from '../world/segment.js';

/**
 * **某一段的天气**：`加权抽取( PRNG(seed, segmentIndex, "wx"), weights )`。
 *
 * - 确定性子：同一 `(weights, segmentIndex, seed)` ⇒ 同一名字（L415）。
 * - 段内不变：同一段内的任意时刻都归到同一个 `k`（`./world-segments.ts`）⇒ 天气逐字相同。
 * - 七名集合与顺序**先跑守卫**（`世界标签库.md` L13「集合不许增删」）；
 *   `segmentIndex` 非「≥0 的整数」时由 `createPrngForStep` **真抛**（不自行取整、不兜底）。
 * - 马尔可夫（L412 的后半「段天气(k-1)」）由 `./world-markov.ts` 落在本原语之上；本件只抽**单段**。
 */
export function weatherAt(weights: readonly WeatherWeight[], segmentIndex: number, seed: string): string {
  assertWeatherVocabulary(weights);
  return selectWeather(createPrngForStep(seed, segmentIndex, WX_STEP_DOMAIN).nextFloat(), weights);
}

/**
 * **某时刻的时辰**（八段之一；L522–L533）——直接复用 `../world/daypart.ts` 的墙上时刻换算
 * （UTC+8，L517），本件不重算、不加第二条取整口径。
 */
export function daypartAt(now: number): DaypartName {
  return daypartOf(now);
}
