/**
 * core/numeric/window-stats.ts —— **情绪滑动窗口的五量**(边际 ＋ 形状)
 *
 * ## 出处(直接量出)
 * - `感情更新机制.md` **L112–114**「最近 N 轮(N = 20–30)或 24 小时,**取较长者**」;
 * - `感情更新机制.md` **L143–145**(`win_mean`／`win_freq`／`win_trend`)与 **L159–160**(`win_peak`／`win_recovery`);
 * - `感情更新机制.md` **L162–164**(均值看强度、频率看出现得多不多,两者都要);
 * - `感情更新机制.md` **L204–205**「两维未进入统计:`emo_disgust` 厌恶、`emo_surprise` 惊讶。**这是有意的**」;
 * - `感情更新机制.md` **L291–292**「时基:**轮**」;
 * - `参数清单.md` **L167**(窗口大小已载)／**L170**「形状有了,**判定的线还没有**」。
 *
 * ## 与 `./dynamics.js` 的关系(不合并)
 * `dynamics.js` 是**无状态标量一步**;本文件是**有状态的滑窗聚合**。两者是生产者／消费者关系,
 * 窗口历史**不许塞进** `dynamics.js`(spec-fix-mememo §2)。
 *
 * ## 数值纪律(R9)
 * 五量的**形状**已载;**四条判定线**(`win_freq` 的「某水平」、`win_trend` 的升/降死区、
 * `win_recovery` 的「低位」与「峰值后多少轮内回落」)未载 ⇒ 配置里传 `null` 时
 * **返回 `undetermined`(带原因),不补默认值**(依据 `参数清单.md` L170)。
 */

import { resolved, undetermined, undeterminedBecause, undeterminedWithReason } from './undetermined.js';
import type { TrendState, WindowConfig, WindowSample, WindowStats } from '../../types/emotion.js';
import type { Resolved } from '../../types/numeric.js';

/**
 * **窗口统计的八维**(逐维各一个统计量)。
 * 八维口径出处:`感情更新机制.md` L204–205 —— 情绪**十维**里
 * 「两维未进入统计:`emo_disgust` 厌恶、`emo_surprise` 惊讶。这是**有意的**」。
 */
export const WINDOW_DIMENSIONS: readonly string[] = [
  'emo_joy',
  'emo_approach',
  'emo_acceptance',
  'emo_sadness',
  'emo_distance',
  'emo_fear',
  'emo_anger',
];
// 〔H179 v4〕原第 8 项「期待」随所有者定稿摘除 ⇒ 本表**现为 7 维**；
// 「恰 8 维」的旧判据待所有者另定一维补入（本件不自造替代维）。

/**
 * ⚠️ **待所有者裁定(资产未载,本文件不自造)**:L204–205 只说「两维未进入统计」,
 * **没有点名**其余八维是哪八维。上表是**建议值**(按 L263–270 驱动表里出现的情绪维:
 * 喜悦／趋近／接纳／悲伤／疏离／恐惧／愤怒 ＋ **期待**),它**必须**由所有者裁定后才算定论;
 * 判据 C7 只钉「恰 8 维、不含 `emo_disgust`／`emo_surprise`」。
 */
export const WINDOW_DIMENSIONS_NOTE =
  '八维名单＝**建议值**(L204–205 只给「两维未进入统计」,没点名其余八维)⇒ 待所有者裁定。';

/** `win_trend` 的三态(资产 L145「在升、在降、还是稳」)。 */
export const TREND_STATES: readonly TrendState[] = ['rising', 'falling', 'stable'];

/** 空窗口的理由(不是数值:是**样本不足**;不许用 0 顶)。 */
const EMPTY_WINDOW = '窗口内没有样本(窗口外的样本不计入;不许用 0/默认值顶替)';

function dimensionValues(samples: readonly WindowSample[], dim: string): readonly number[] {
  const out: number[] = [];
  for (const sample of samples) {
    const value = sample.values[dim];
    if (typeof value === 'number' && Number.isFinite(value)) out.push(value);
  }
  return out;
}

/**
 * **取窗口**＝「最近 N 轮或 24 小时,**取较长者**」(L114)。
 * 判据:保留 `roundIndex >= 最新轮 − N` 的样本,或 `atEpochSeconds >= 最新时刻 − 24h` 的样本
 * ⇒ 两者**取并集之外**,取**样本更多的那一侧**(并集＝按时间取,交集＝按轮取;
 * 「取较长者」在这里落地为**并集**(跨度更长、样本不少于任一侧))。
 */
export function selectWindow(
  samples: readonly WindowSample[],
  config: Pick<WindowConfig, 'windowRounds' | 'windowHours'>,
): readonly WindowSample[] {
  if (samples.length === 0) return [];
  let latestRound = samples[0].roundIndex;
  let latestEpochSeconds = samples[0].atEpochSeconds;
  for (const sample of samples) {
    if (sample.roundIndex > latestRound) latestRound = sample.roundIndex;
    if (sample.atEpochSeconds > latestEpochSeconds) latestEpochSeconds = sample.atEpochSeconds;
  }
  const roundFloor = latestRound - config.windowRounds;
  const epochFloor = latestEpochSeconds - config.windowHours * 3600;
  return samples.filter((sample) => sample.roundIndex >= roundFloor || sample.atEpochSeconds >= epochFloor);
}

/** **窗口内均值**(逐维;只算窗口内、有该维取值的样本)。 */
export function winMean(samples: readonly WindowSample[], dim: string): Resolved<number> {
  const values = dimensionValues(samples, dim);
  if (values.length === 0) return undeterminedBecause<number>(`${EMPTY_WINDOW}(维=${dim})`);
  let sum = 0;
  for (const value of values) sum += value;
  return resolved(sum / values.length);
}

/**
 * **窗口内频率**(逐维;占比,分母＝**窗口内轮数** L144)。
 * `level` 未提供(未载的「某水平」)⇒ `undetermined`。
 */
export function winFreq(samples: readonly WindowSample[], dim: string, level: number | null | undefined): Resolved<number> {
  if (typeof level !== 'number' || !Number.isFinite(level)) return undetermined<number>('emo.window_freq_level');
  if (samples.length === 0) return undeterminedBecause<number>(EMPTY_WINDOW);
  const hit = samples.filter((sample) => {
    const value = sample.values[dim];
    return typeof value === 'number' && Number.isFinite(value) && value >= level;
  }).length;
  return resolved(hit / samples.length);
}

/**
 * **趋势**(逐维,三态):比较窗口内该维**首个有效值**与**末个有效值**,
 * 差值绝对值 ≤ `epsilon` ⇒ `stable`,否则升／降。
 * `epsilon`(死区)未载 ⇒ 传 `null` ⇒ `undetermined`。
 */
export function winTrend(samples: readonly WindowSample[], dim: string, epsilon: number | null | undefined): Resolved<TrendState> {
  if (typeof epsilon !== 'number' || !Number.isFinite(epsilon)) {
    return undeterminedBecause<TrendState>('win_trend 的升/降死区未载(`参数清单` L170「形状有了,判定的线还没有」)⇒ 传 null 即未定');
  }
  const values = dimensionValues(samples, dim);
  const first = values[0];
  const last = values[values.length - 1];
  if (first === undefined || last === undefined) return undeterminedBecause<TrendState>(`${EMPTY_WINDOW}(维=${dim})`);
  const delta = last - first;
  if (Math.abs(delta) <= epsilon) return resolved<TrendState>('stable');
  return resolved<TrendState>(delta > 0 ? 'rising' : 'falling');
}

/** **峰值**(逐维:窗口内最大强度 L159)。 */
export function winPeak(samples: readonly WindowSample[], dim: string): Resolved<number> {
  const values = dimensionValues(samples, dim);
  if (values.length === 0) return undeterminedBecause<number>(`${EMPTY_WINDOW}(维=${dim})`);
  let peak = values[0];
  for (const value of values) if (value > peak) peak = value;
  return resolved(peak);
}

/**
 * **回落**(逐维,布尔 L160「峰值之后**是否降回低位**」)⇒ **需要峰值 ＋ 峰后至少一轮**:
 * ① 峰值**存在**;② 峰值之后仍有样本;③ **末个有效值** ≤ `lowBand(peak)`;
 * ④ **回落发生在峰值后 `recoveryRounds` 轮之内**(时基＝轮,L291–292)。
 * `lowBand`／`recoveryRounds` 未载 ⇒ 传 `null` ⇒ `undetermined`(不补默认值)。
 */
export function winRecovery(
  samples: readonly WindowSample[],
  dim: string,
  lowBand: ((peak: number) => number) | null | undefined,
  recoveryRounds: number | null | undefined,
): Resolved<boolean> {
  if (typeof lowBand !== 'function') {
    return undeterminedBecause<boolean>('win_recovery 的「低位」判据未载(`参数清单` L170)⇒ 传 null 即未定');
  }
  if (typeof recoveryRounds !== 'number' || !Number.isFinite(recoveryRounds)) {
    return undeterminedBecause<boolean>('win_recovery 的「峰值后多少轮内回落」未载(`参数清单` L170)⇒ 传 null 即未定');
  }
  const peak = winPeak(samples, dim);
  if (peak.status === 'undetermined') return undeterminedWithReason<boolean>(peak.reason);
  const valid = samples.filter((sample) => typeof sample.values[dim] === 'number');
  const last = valid[valid.length - 1];
  if (last === undefined) return undeterminedWithReason<boolean>(EMPTY_WINDOW);
  if (valid.length < 2) return resolved(false);
  let after: (typeof valid)[number] | undefined;
  for (let index = valid.length - 1; index >= 0; index -= 1) {
    const value = valid[index].values[dim];
    if (value === peak.value) {
      after = valid.slice(index + 1)[0];
      break;
    }
  }
  if (after === undefined) return resolved(false);
  const roundsAfterPeak = last.roundIndex - after.roundIndex;
  if (roundsAfterPeak > recoveryRounds) return resolved(false);
  return resolved(last.values[dim] <= lowBand(peak.value));
}

/**
 * **逐维取五个单量**(组装自五个单量函数;**检索/诊断用**)。
 *
 * ⚠️ 这里**只组装**、**不再算第二遍**:五个量各自出自 `winMean`／`winFreq`／`winTrend`／
 * `winPeak`／`winRecovery`(**一个一个都是可被独立复算的函数**);
 * 任一量未定 ⇒ 整体 `undetermined`(原样上抛原因)。
 */
export function windowStatsForDimension(
  samples: readonly WindowSample[],
  dim: string,
  config: WindowConfig,
): Resolved<{
  readonly dim: string;
  readonly win_mean: number;
  readonly win_freq: number;
  readonly win_trend: TrendState;
  readonly win_peak: number;
  readonly win_recovery: boolean;
}> {
  const window = selectWindow(samples, config);
  const mean = winMean(window, dim);
  if (mean.status === 'undetermined') return undeterminedWithReason(mean.reason);
  const freq = winFreq(window, dim, config.freqLevelByDim === null ? null : config.freqLevelByDim[dim]);
  if (freq.status === 'undetermined') return undeterminedWithReason(freq.reason);
  const trend = winTrend(window, dim, config.trendEpsilon);
  if (trend.status === 'undetermined') return undeterminedWithReason(trend.reason);
  const peak = winPeak(window, dim);
  if (peak.status === 'undetermined') return undeterminedWithReason(peak.reason);
  // 〔R62〕③ 落点线是**逐维**的（静息逐维不同）⇒ 有逐维函数就用它；没有 ⇒ 与改前逐字相同。
  const lowBand = config.recoveryLowBandByDim?.[dim] ?? config.recoveryLowBand;
  const recovery = winRecovery(window, dim, lowBand, config.recoveryRounds);
  if (recovery.status === 'undetermined') return undeterminedWithReason(recovery.reason);
  return resolved({
    dim,
    win_mean: mean.value,
    win_freq: freq.value,
    win_trend: trend.value,
    win_peak: peak.value,
    win_recovery: recovery.value,
  });
}

/**
 * **一次算完五量**(逐维;维度名单＝`WINDOW_DIMENSIONS` 的八维)。
 *
 * 任一条判定线缺失 ⇒ **整体 `undetermined`**(原样上抛原因;不补默认值、不用 0 顶)。
 */
export function computeWindowStats(samples: readonly WindowSample[], config: WindowConfig): Resolved<WindowStats> {
  const window = selectWindow(samples, config);
  const win_mean: Record<string, number> = {};
  const win_freq: Record<string, number> = {};
  const win_trend: Record<string, TrendState> = {};
  const win_peak: Record<string, number> = {};
  const win_recovery: Record<string, boolean> = {};
  for (const dim of WINDOW_DIMENSIONS) {
    const per = windowStatsForDimension(window, dim, config);
    if (per.status === 'undetermined') return undeterminedWithReason<WindowStats>(per.reason);
    win_mean[dim] = per.value.win_mean;
    win_freq[dim] = per.value.win_freq;
    win_trend[dim] = per.value.win_trend;
    win_peak[dim] = per.value.win_peak;
    win_recovery[dim] = per.value.win_recovery;
  }
  return resolved<WindowStats>({
    win_mean,
    win_freq,
    win_trend,
    win_peak,
    win_recovery,
    dims: WINDOW_DIMENSIONS,
  });
}
