/**
 * core/numeric/wake-accumulator.ts —— **E（唤醒能量）跨轮累积**的唯一接线点（H93·cw）
 *
 * ## 出处（逐条对行）
 * - `team/spec-clarity.md` **L141–L147**（§5·六·二）：「睡着时每来一条刺激 ⇒ 评价层给唤醒价值 `v`；
 *   `E += v`（累积）；`E ≥ 当前档门槛 ⇒ 跳一档（醒一层），E 归零」；
 * - 同件 **L99–L104**（§5·五·二）：「遭一次刺激：`E += 该刺激强度`」「**「叫几次才醒」＝E 攒到门槛的次数**」；
 * - 同件 **L139**：「**只有睡着时才给这个值**」⇒ 档 1–3 传 E 是**契约违例**，不是缺项；
 * - 同件 **L159–L162**（§5·六·四）：「没醒 ⇒ 没听见」「醒了 ⇒ 那一条及之后她听见了」。
 *
 * ## 本件只做三件（**不复制算式**）
 * 1. `accumulateWake`：一次刺激 ⇒ 累积 · 跳档 · 读数；
 * 2. `accumulateWakeSeries`：同一档连续多次刺激 ⇒ 逐步读数（判据③要的就是这串）；
 * 3. `wakeAwakened`：跳档后**是否已经醒了**（档 1–3＝醒着）——纯读数，不改判定。
 *
 * **「跳一档、E 归零、不结转」的算式只有一份**，在 `awareness.ts:wakeEnergyStep`（L462–L482）：
 * 本件**只累积状态并转交**，一行算式都不复制。门槛缺项／档 1–3 传 E／`v ∉ [0,1]` 的抛错也由那里发出，
 * 本件**不吞、不改写文案**（只补一层「状态形状」校验，见文件末失败面）。
 *
 * ## 状态归调用方持有（本件**不持久化**）
 * `WakeAccumulatorState` 是**调用方手里的两个数**（当前档 ＋ 已攒 E）：本件不读盘、不写盘、不读时钟、
 * 不取随机、不 import 任何端口（`H89` 先例：跨轮量由调用方内存持有）。⇒ **本件不负责「跨重启还记得」**。
 *
 * ## 失败面（全部**抛**，逐条具名）
 * | 类 | 判据 |
 * |---|---|
 * | 状态形状 | `state` 不是对象／`band` 不是 1–6 的整数／`energy` 非有限或 < 0 |
 * | 门槛／值域 | 沿用 `wakeEnergyStep`：门槛缺项或非正／`v ∉ [0,1]`／档 1–3 传 E（醒着不给唤醒价值） |
 * | 序列 | `values` 不是数组／含非有限数（逐项由 `wakeEnergyStep` 校验，本件只查数组本身） |
 */

import {
  isAwarenessBand,
  isSleepingBand,
  wakeEnergyStep,
  type AwarenessBand,
  type WakeEnergyStep,
  type WakeEnergyThresholds,
} from './awareness.js';

/** 调用方持有的累积状态：当前档 ＋ 已攒 E（**不是**全局能量，见 `awareness.ts` 七段口径）。 */
export interface WakeAccumulatorState {
  readonly band: AwarenessBand;
  readonly energy: number;
}

/** 一次刺激后的读数（＝`wakeEnergyStep` 的原样读数 ＋ 本轮累积过程）。 */
export interface WakeAccumulation extends WakeEnergyStep {
  /** 本轮评价层给的唤醒价值 `v`（L137，∈[0,1]）。 */
  readonly value: number;
  /** 本轮之前已攒的 E。 */
  readonly energyBefore: number;
  /** `energyBefore + value`（与门槛比较的那个数；跳了也照实报，便于对账）。 */
  readonly accumulated: number;
  /** 跳档后是否**已经醒了**（跃迁出的档 1–3）；`false` ＝仍在入睡档。 */
  readonly awake: boolean;
}

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** 状态形状：坏 ⇒ **抛**并点名（不猜档、不把缺 E 当 0）。 */
export function assertWakeState(state: WakeAccumulatorState): void {
  if (typeof state !== 'object' || state === null) {
    throw new Error(`[wake] 累积状态必须是 {band, energy} 对象：${JSON.stringify(state)}`);
  }
  if (!isAwarenessBand(state.band)) {
    throw new Error(`[wake] 累积状态的档位不是 1–6：${String(state.band)}（六档见 spec-clarity L53–L60）`);
  }
  if (!isNum(state.energy) || state.energy < 0) {
    throw new Error(`[wake] 累积状态的已攒 E 必须是非负有限数：${String(state.energy)}（不把缺值当 0）`);
  }
}

/**
 * 一次刺激 ⇒ `E += v`；达门槛 ⇒ 跳一档、E 归零（**算式在 `wakeEnergyStep`，本件不复制**）。
 * 失败面见文件头：档 1–3 传 E 由 `wakeEnergyStep` 抛（L139「只有睡着时才给这个值」）。
 */
export function accumulateWake(
  state: WakeAccumulatorState,
  value: number,
  thresholds: WakeEnergyThresholds,
): WakeAccumulation {
  assertWakeState(state);
  const step = wakeEnergyStep({ band: state.band, energy: state.energy, value, thresholds });
  return {
    ...step,
    value,
    energyBefore: state.energy,
    accumulated: state.energy + value,
    awake: !isSleepingBand(step.band),
  };
}

/**
 * 同一档连续多次刺激 ⇒ 逐步读数（判据③的「E 序列」就是本函数的产出）。
 * 每一步的状态都来自上一步的 `{band, energy}`（**跳档后按新档的门槛算**，不是按起飞档）。
 */
export function accumulateWakeSeries(
  state: WakeAccumulatorState,
  values: readonly number[],
  thresholds: WakeEnergyThresholds,
): readonly WakeAccumulation[] {
  if (!Array.isArray(values)) throw new Error(`[wake] 刺激序列必须是数组：${JSON.stringify(values)}`);
  const out: WakeAccumulation[] = [];
  let current: WakeAccumulatorState = state;
  for (const value of values) {
    const step = accumulateWake(current, value, thresholds);
    out.push(step);
    current = { band: step.band, energy: step.energy };
  }
  return out;
}

/** 读数的**单值摘要**（`E:0.2→0.55→0（跳档 5→4）`；给报告与日志用，不参与判定）。 */
export function describeAccumulation(steps: readonly WakeAccumulation[]): string {
  if (steps.length === 0) return '（无刺激）';
  return steps
    .map((step) => (step.jumped
      ? `E ${String(step.energyBefore)}→${String(step.accumulated)} ≥ 门槛 ${String(step.threshold)} ⇒ 跳档 ${String(step.band + 1)}→${String(step.band)}，E 归零`
      : `E ${String(step.energyBefore)}→${String(step.energy)}（门槛 ${String(step.threshold)}，未达）`))
    .join('｜');
}
