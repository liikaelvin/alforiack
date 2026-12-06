/**
 * core/world/segment.ts —— **段式**（段时长 ＋ 段天气转移；纯函数）
 *
 * 出处（逐字，`世界系统.md` §5.1 的伪码块 L410–L412）：
 * - L410「# 天气由 时间 决定,不由 调用顺序 决定」
 * - L411「段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )        # 1–6 小时」
 * - L412「段天气(k) = 加权抽取( PRNG(全局种子, k, "wx"), 段天气(k-1) )   # 马尔可夫」
 * - L415「**关键性质:同一个 k,永远得到同一个结果。**」
 * - L419 表行「| 时长 | 1–6 小时(**由种子决定**) |」
 * - L421 表行「| 转移 | 加权随机(不是每段独立抽样,避免"晴→晴→晴"过久) |」
 *
 * ## 本件落「结构」、不落「取值」（B 类）
 * - 段时长：**式子逐字落**（`1 + floor(u * 6)`），`u` 由 `(种子, k, "dur")` 子流派生
 *   （{@link createPrngForStep}；`"dur"` 是资产 L411 逐字给的**域名**，不是本件自定）。
 * - 段天气转移：**形参落**（`段天气(k-1)`）＋**整函数级钩子**：`#62` 天气转移概率矩阵 7×7
 *   **无值**（`参数清单.md` L326／L327 标 ⚠️；见 `app/reports/chain-3-world.md` 的 `B2｜无值`）
 *   ⇒ 矩阵未接入时**真抛**（R9：不真空通过、不静默退化成「每段独立抽样」）。
 * - **本文件不设任何权重默认值、不发明任何系数**。
 */

import { createPrngForStep } from '../shared/prng.js';
import { WEATHER_NAMES, assertWeatherVocabulary, selectWeather } from '../shared/weather.js';
import type { WeatherWeight } from '../shared/weather.js';
import { DAYPART_NAMES } from '../shared/daypart.js';

/** 段时长的**下限/上限小时数**（`世界系统.md` L411 逐字的 `1` 与 `6`；L419「1–6 小时」）。 */
export const SEGMENT_HOURS_MIN = 1;
export const SEGMENT_HOURS_MAX = 6;

/** 段时长式的**取值范围宽度**（式子里 `floor(u * 6)` 的乘数；逐字取自 L411）。 */
export const SEGMENT_DURATION_SPAN = SEGMENT_HOURS_MAX;

/** 段时长的**域名**（`世界系统.md` L411 逐字 `"dur"`；不含引号）。 */
export const DUR_DOMAIN = 'dur';

/** 天气侧的**域名**（`世界系统.md` L412 逐字 `"wx"`；与 `weather.ts` 的 `WX_DOMAIN` 同源）。 */
export const WX_STEP_DOMAIN = 'wx';

/**
 * **段时长式**（`世界系统.md` L411）：`1 + floor(u * 6)`。
 *
 * `u` ＝ 该段 `(种子, k, "dur")` 子流的 `nextFloat()`（同一个 k 恒得同一结果，L415）；
 * 输出＝**整数小时**，落 `1–6`（L419 表行的区间，由式子**推出**、不是另设的夹取）。
 * `u` 越界（非 `[0,1)`）⇒ 抛错（不自夹、不兜底）。
 */
export function segmentDurationHours(seed: string, step: number): number {
  const u = createPrngForStep(seed, step, DUR_DOMAIN).nextFloat();
  if (!(u >= 0 && u < 1)) {
    throw new Error(`段时长式的 PRNG 输出必须落在 [0,1),收到 ${String(u)}（世界系统.md L411）`);
  }
  return SEGMENT_HOURS_MIN + Math.floor(u * SEGMENT_DURATION_SPAN);
}

/** 转移权重的形状（**未取值**：矩阵 `#62` 无值 ⇒ 调用方在它落地前不可能给出一行）。 */
export interface WeatherTransitionWeights {
  /** 出边起点＝上一段天气（`段天气(k-1)`；`世界系统.md` L412）。 */
  readonly from: string;
  /** 该行的出边权重表（过渡到哪几名各多少）——**数值未载 ⇒ 由调用方给**。 */
  readonly weights: readonly WeatherWeight[];
}

/** 段天气转移的**未取值标记**（系数未定处一律带这枚；`参数清单.md` L327 · `#62` 标 ⚠️）。 */
export const TRANSITION_MATRIX_STATUS = '未取值：#62 天气转移概率矩阵 7×7 无值（参数清单.md L327 ⚠️）';

/**
 * **段天气(k)**（`世界系统.md` L412）：`加权抽取( PRNG(种子,k,"wx"), 段天气(k-1) )`。
 *
 * 形状三件（逐字落在签名上）：
 * ① 子流＝`createPrngForStep(seed, step, "wx")`（L412 的 `PRNG(种子,k,"wx")`）；
 * ② **`段天气(k-1)` 是形参**（`previous`；L412）——`k₀` 时由 {@link initialWeather} 给出 `w₀`；
 * ③ **加权抽取按上一段那一行**：转移矩阵 `#62` **无值** ⇒ {@link WeatherTransitionWeights}
 *    未接入时**抛**。**不**退化成「每段独立抽样」（L421 表行明写「不是每段独立抽样」）。
 */
export function segmentWeather(
  seed: string,
  step: number,
  previous: string,
  transition: WeatherTransitionWeights | null,
): string {
  if (!WEATHER_NAMES.includes(previous as (typeof WEATHER_NAMES)[number])) {
    throw new Error(`段天气(k-1) 必须是七名之一(世界标签库.md L13「集合不许增删」),收到 ${previous}`);
  }
  if (transition === null) {
    throw new Error(`段天气转移权重未接入 —— ${TRANSITION_MATRIX_STATUS}`);
  }
  if (transition.from !== previous) {
    throw new Error(`转移用错行:上一段天气＝${previous},权重表给的是 ${transition.from}(世界系统.md L412 的 段天气(k-1))`);
  }
  // 与 `world.ts` 的调用链同序：天气侧**先跑类别守卫**，再抽（「集合不许增删」，`世界标签库.md` L13）。
  assertWeatherVocabulary(transition.weights);
  return selectWeather(createPrngForStep(seed, step, WX_STEP_DOMAIN).nextFloat(), transition.weights);
}

/**
 * **天气 7 × 昼夜 8 ＝ 56 组合**（`世界系统.md` §5.3 L480–L500；L500 逐字
 * 「**组合数是 7 × 8 = 56 种。** 这个量适合**模板化描述**,不需要模型。」；L482「两者是**独立变量**」）。
 *
 * 两半都取**已在册的常数**（本件不新增取值）：七名＝`./weather.ts` `WEATHER_NAMES`
 * （`世界系统.md` L454–460 逐行）、八段＝`./daypart.ts` `DAYPART_NAMES`（`世界系统.md` L526–L533 逐行）；
 * `56` ＝ `7 × 8` 的**乘积本身**，不是本件自定的数。键形 `天气×段名` 与既有 `worldCombos()` 同形。
 *
 * ⚠️ **只枚举组合与「可描述」这一形状，不生成任何描述文本**：`percept_env` 的生成式**未载**
 * （`世界系统.md` L501；见 `app/reports/chain-5-merge.md` ③8 的「-6」）⇒ 描述层不在本件。
 * 归类说明：本件属**世界系统**片（`design-code-world-system.md` 的「§5.3 两维枚举」），
 * 故落 `core/world/**`；落 `core/compile/world.ts` 会越 `check-invariants-world.mjs` 的 INV-034／035。
 */
export const ATMOSPHERE_COMBO_COUNT = WEATHER_NAMES.length * DAYPART_NAMES.length;

/** **56 组合**的键表（顺序＝天气外层、昼夜内层；**只是枚举，不是默认值、不含任何数值**）。 */
export function worldAtmosphereCombos(): readonly string[] {
  const out: string[] = [];
  for (const weather of WEATHER_NAMES) {
    for (const daypart of DAYPART_NAMES) out.push(`${weather}×${daypart}`);
  }
  return out;
}
