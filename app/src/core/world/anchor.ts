/**
 * core/world/anchor.ts —— **一行锚点**与**重建**（`世界系统.md` §5.1 表 L423–L424）
 *
 * 依据（逐字）：
 * - L423 表行「| 持久化 | **只需一行锚点**:`(段序号 k₀, 起始小时 h₀, 天气 w₀)` |」
 * - L424 表行「| 重建 | 从锚点向前推到当前小时——**最多几十次迭代** |」
 * - L427–L430「读锚点 → 从 812 开始按种子推演 → 得到覆盖这三天的一个天气段序列」
 * - `世界预设库.md` L132「| **`k₀`** | 常数 0 |」／L133「| **`h₀`** | 用户选的起始时刻 + `season_hint` 共同定 |」
 *
 * ## 本件落「结构」、不落「取值」
 * - 段时长／段天气**照 §5.1 原式**（`./segment.ts`，不在此重写式子）；
 * - 转移矩阵 `#62` **无值**（`参数清单.md` L327 ⚠️）⇒ `rowFor === null` 时由 `segmentWeather` **真抛**；
 * - 「**最多几十次迭代**」不是可落常数（资产只给措辞）⇒ 上限由**调用方传** `maxIterations`，
 *   超限**真抛**（本件**不发明**任何迭代上限）。
 */
import { WEATHER_NAMES, W0_STEP } from '../shared/weather.js';
import { segmentDurationHours, segmentWeather } from './segment.js';
import type { WeatherTransitionWeights } from './segment.js';

/** **一行锚点** `(k₀, h₀, w₀)`（L423 逐字三字段；不含任何其它字段）。 */
export interface SegmentAnchor {
  /** 段序号 `k₀`（`世界预设库.md` L132「常数 0」）。 */
  readonly k0: number;
  /** 起始小时 `h₀`（L133：用户选的起始时刻 ＋ `season_hint` 共同定 ⇒ 由调用方给）。 */
  readonly startHour: number;
  /** 段天气 `w₀`（L134：`PRNG(种子, 0, "wx")` 在 `climate` 权重下抽 ⇒ 由 `initialWeather` 给）。 */
  readonly w0: string;
}

/** 重建出来的一段（序号 ＋ 起始小时 ＋ 该段时长 ＋ 该段天气）。 */
export interface RebuiltSegment {
  readonly k: number;
  readonly startHour: number;
  readonly hours: number;
  readonly weather: string;
}

/** 重建的输入（`rowFor`/`maxIterations`/`hoursAhead` 都由调用方给；本件不设默认值）。 */
export interface RebuildInput {
  readonly anchor: SegmentAnchor;
  readonly seed: string;
  /** 从锚点向前推的**小时数**（墙钟 → 增量的折算属事件入口／调用方，锚点不带日期）。 */
  readonly hoursAhead: number;
  /** 取「上一段那一行」转移权重；**矩阵 `#62` 无值** ⇒ 传 `null` 即真抛。 */
  readonly rowFor: ((previous: string) => WeatherTransitionWeights) | null;
  /** 迭代上限（L424「最多几十次迭代」的具体数**未载** ⇒ 由调用方给，不在此发明）。 */
  readonly maxIterations: number;
}

const isUint = (value: number): boolean => Number.isInteger(value) && value >= 0;

/** 校验锚点三字段（`k₀` 只认 L132 的常数 0；`w₀` 只认七名）。 */
export function assertSegmentAnchor(anchor: SegmentAnchor): void {
  if (anchor.k0 !== W0_STEP) {
    throw new Error(`段序号 k₀ 只认世界预设库.md L132 的常数 ${String(W0_STEP)}，收到 ${String(anchor.k0)}`);
  }
  if (!isUint(anchor.startHour)) throw new Error(`起始小时 h₀ 必须是 ≥0 的整数，收到 ${String(anchor.startHour)}`);
  if (!WEATHER_NAMES.includes(anchor.w0 as (typeof WEATHER_NAMES)[number])) {
    throw new Error(`段天气 w₀ 必须是七名之一（世界标签库.md L13「集合不许增删」），收到 ${anchor.w0}`);
  }
}

/** **重建**（L424）：从 `(k₀, h₀, w₀)` 逐段向前推，直到覆盖 `h₀ + hoursAhead`。 */
export function rebuildSegments(input: RebuildInput): readonly RebuiltSegment[] {
  assertSegmentAnchor(input.anchor);
  if (!isUint(input.hoursAhead)) throw new Error(`向前推的小时数必须 ≥0 的整数，收到 ${String(input.hoursAhead)}`);
  if (!Number.isInteger(input.maxIterations) || input.maxIterations < 1) {
    throw new Error(`迭代上限必须由调用方给正整数（L424「最多几十次迭代」未载具体数），收到 ${String(input.maxIterations)}`);
  }
  const { anchor, seed } = input;
  const limitHour = anchor.startHour + input.hoursAhead;
  const out: RebuiltSegment[] = [];
  let k = anchor.k0;
  let startHour = anchor.startHour;
  let weather = anchor.w0;
  for (;;) {
    const hours = segmentDurationHours(seed, k);
    out.push({ k, startHour, hours, weather });
    startHour += hours;
    if (startHour >= limitHour) return out;
    if (out.length >= input.maxIterations) {
      throw new Error(`重建超过调用方给的迭代上限 ${String(input.maxIterations)}（L424 只说「最多几十次迭代」，具体上限未载）`);
    }
    k += 1;
    weather = segmentWeather(seed, k, weather, input.rowFor === null ? null : input.rowFor(weather));
  }
}
