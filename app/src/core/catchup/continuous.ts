/**
 * core/catchup/continuous.ts —— **连续量按闭式一次算**（#59 ①「有的地方可以用时间差直接算」）
 *
 * ## 复用既有件（不新造第二套）
 * - **情绪衰减**：`core/numeric/decay.ts:decayCurveClosedForm`（同一条更新式的闭式解；逐步迭代是另一条路，
 *   本件**不走**——走它就会把 `Δ` 的舍入积累成漂移，见验收 ① 的两算对照）。
 * - **遗忘**：`core/numeric/consolidation-curve.ts:forgettingByCurve(elapsedSeconds)`（PO-18 三参曲线）。
 * - **觉醒度**：只有**睡眠惯性余量**这一项随 `Δt` 变（`core/numeric/awareness.ts:inertiaResidual`）；
 *   `主体`／三项偏移是当场定值 ⇒ 本件不复算，读数里登记为 gap（不假装算过整条觉醒度）。
 * - **沉淀占用**：`core/numeric/sediment.ts:occupancyOf` ＋ `sharesOf`（十维占用＝Σ 情绪×Δt；
 *   采样点就是枚举出来的时刻，每个点的情绪由闭式一次算出，**不逐步推进状态**）。
 *
 * ## 一个不算「闭式」的地方要写清
 * `decay.ts` 明写「速率 ↔ 真实时间的换算依据**未取得**」⇒ 「`Δt` 折成多少步」由调用方给
 * （`EmotionDecayInput.stepSeconds`），本件**不发明**该换算，缺／非正 ⇒ 抛。
 *
 * ## 本件不读钟、不读盘、不设定时器；所有时刻由调用方给（`from`／`to`）。
 */

import { decayCurveClosedForm } from '../numeric/decay.js';
import { FORGETTING_SCALE_MAX, forgettingByCurve } from '../numeric/consolidation-curve.js';
import { inertiaResidual } from '../numeric/awareness.js';
import { occupancyOf, sharesOf } from '../numeric/sediment.js';
import { EMOTION10 } from '../emotion10.js';
import type { ContinuousInputs, ContinuousReading, EmotionDecayInput } from './types.js';

function fail(message: string): never {
  throw new Error(`[catchup/continuous] ${message}`);
}

const isFinite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** 校验「`Δt` 折成多少步」的换算（缺／非正 ⇒ 抛：这是调用方必须给的换算，本件不发明）。 */
export function requireStepSeconds(emotion: EmotionDecayInput): number {
  const stepSeconds = emotion.stepSeconds;
  if (!isFinite(stepSeconds) || !(stepSeconds > 0)) {
    fail(`「Δt 折成多少步」的换算 stepSeconds 必须是正有限数（decay.ts：速率↔真实时间的换算依据未取得 ⇒ 由调用方给），收到 ${String(stepSeconds)}`);
  }
  return stepSeconds;
}

/** `Δt`（秒）⇒ 步数（向下取整；不足一步也算 0 步，不四舍五入）。 */
export function stepsOf(elapsedSeconds: number, stepSeconds: number): number {
  if (!isFinite(elapsedSeconds) || elapsedSeconds < 0) fail(`跨度必须是非负有限秒数：${String(elapsedSeconds)}`);
  if (!isFinite(stepSeconds) || !(stepSeconds > 0)) fail(`stepSeconds 必须是正有限数：${String(stepSeconds)}`);
  return Math.floor(elapsedSeconds / stepSeconds);
}

/** 一维闭式：`n` 步后的**偏移**；速率未定 ⇒ `null`（不按 0 顶）。 */
function deviationAfter(emotion: EmotionDecayInput, dim: string, steps: number): number | null {
  const deviation = emotion.deviations[dim];
  if (!isFinite(deviation)) return null;
  const curve = decayCurveClosedForm({ deviation, rate: emotion.rates[dim], steps, variant: emotion.variant });
  if (curve.status !== 'resolved') return null;
  const series = curve.value;
  const last = series[series.length - 1];
  if (!isFinite(last)) fail(`闭式解末项不是有限数（${dim}）：${String(last)}`);
  return last;
}

/** 某一时刻的十维情绪值（＝静息 ＋ 偏移）；任一维算不了 ⇒ `null`（不补 0、不猜）。 */
export function emotionAt(input: {
  readonly from: number;
  readonly at: number;
  readonly emotion: EmotionDecayInput;
}): Readonly<Record<string, number>> | null {
  const stepSeconds = requireStepSeconds(input.emotion);
  if (!isFinite(input.at) || input.at < input.from) fail(`采样时刻必须 ≥ from：at=${String(input.at)} from=${String(input.from)}`);
  const steps = stepsOf(input.at - input.from, stepSeconds);
  const values: Record<string, number> = {};
  for (const dim of EMOTION10) {
    const deviation = deviationAfter(input.emotion, dim, steps);
    const resting = input.emotion.resting[dim];
    if (deviation === null || !isFinite(resting)) return null;
    values[dim] = resting + deviation;
  }
  return values;
}

/** 沉淀采样点：`from` ＋ 区间内**去重后的**时刻（同一时刻只采一次；顺序＝时间顺序）。 */
function sampleInstantsOf(from: number, moments: readonly { readonly at: number }[]): readonly number[] {
  const instants = new Set<number>([from]);
  for (const moment of moments) if (moment.at > from) instants.add(moment.at);
  return [...instants].sort((left, right) => left - right);
}

/**
 * **一次算完**：补演跨度 `(from, to]` 上的全部连续量。
 * `moments` 只用于沉淀的**采样时刻**（每个时刻的情绪由闭式一次算出），不参与任何逐步推进。
 */
export function continuousReadingOf(input: {
  readonly from: number;
  readonly to: number;
  readonly moments: readonly { readonly at: number }[];
  readonly continuous: ContinuousInputs;
}): ContinuousReading {
  const { from, to, continuous } = input;
  if (!isFinite(from) || !isFinite(to)) fail(`跨度两端必须是有限数：from=${String(from)} to=${String(to)}`);
  if (!(to >= from)) fail(`跨度必须非负：t2=${String(to)} 早于 t1=${String(from)}`);
  const elapsedSeconds = to - from;
  const stepSeconds = requireStepSeconds(continuous.emotion);
  const steps = stepsOf(elapsedSeconds, stepSeconds);
  const gaps: string[] = [];

  const emotionDeviation: Record<string, number> = {};
  const emotion: Record<string, number> = {};
  const undetermined: string[] = [];
  for (const dim of EMOTION10) {
    const deviation = deviationAfter(continuous.emotion, dim, steps);
    const resting = continuous.emotion.resting[dim];
    if (deviation === null || !isFinite(resting)) {
      undetermined.push(dim);
      continue;
    }
    emotionDeviation[dim] = deviation;
    emotion[dim] = resting + deviation;
  }
  if (undetermined.length > 0) {
    gaps.push(`情绪衰减有 ${String(undetermined.length)} 维没有速率（${undetermined.join('／')}）⇒ 该维不出现（不按 0 顶；速率值归「emo.decay_rate」）`);
  }

  const forgetting = forgettingByCurve(continuous.forgettingCurve, elapsedSeconds);
  const retention = FORGETTING_SCALE_MAX - forgetting;

  const awakenedSeconds = continuous.awarenessInertia.awakenedSecondsAtT1 + elapsedSeconds;
  const awarenessInertiaResidual = inertiaResidual({
    shape: continuous.awarenessInertia.shape,
    initialResidual: continuous.awarenessInertia.initialResidual,
    horizonSeconds: continuous.awarenessInertia.horizonSeconds,
    rateSeconds: continuous.awarenessInertia.rateSeconds,
    awakenedSeconds,
  });
  gaps.push('觉醒度只算随 Δt 变的那一项（睡眠惯性余量）；主体与三项偏移是当场定值 ⇒ 不在补演里复算（不假装算出整条觉醒度）');

  const sampleInstants = sampleInstantsOf(from, input.moments);
  const samples: { atMs: number; emotion: Readonly<Record<string, number>> }[] = [];
  for (const instant of sampleInstants) {
    const values = emotionAt({ from, at: instant, emotion: continuous.emotion });
    if (values === null) break;
    samples.push({ atMs: instant * 1000, emotion: values });
  }
  let sedimentOccupancy: Readonly<Record<string, number>> = {};
  let sedimentShares: Readonly<Record<string, number>> = {};
  let sedimentEmpty = true;
  if (samples.length !== sampleInstants.length) {
    gaps.push('沉淀占用算不了：有维度的情绪值算不出来（缺速率／缺静息值）⇒ 整条不出现（不拿别的数顶）');
  } else {
    const occupancy = occupancyOf(samples, to * 1000, continuous.sedimentWindowDays);
    const share = sharesOf(occupancy.occupancy);
    sedimentOccupancy = occupancy.occupancy;
    sedimentShares = share.shares;
    sedimentEmpty = share.empty;
  }

  return {
    elapsedSeconds,
    steps,
    emotionDeviation,
    emotion,
    undeterminedDims: undetermined,
    forgetting,
    retention,
    awarenessInertiaResidual,
    awarenessAwakenedSeconds: awakenedSeconds,
    sedimentOccupancy,
    sedimentShares,
    sedimentEmpty,
    sedimentSampleCount: samples.length,
    gaps,
  };
}
