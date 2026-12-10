/**
 * core/memory/natural-forgetting.ts —— **遗忘度随时间上升**（单条位移的骨架）
 * （资产 `记忆系统.md` **L215·L319·L510·L705**）
 *
 * ## 出处（原样句）
 * - L215（表行）「**遗忘度** ｜ **0–100**,随时间上升」
 * - L319「每条记忆的**遗忘度**按艾宾浩斯曲线随时间上升。」
 * - L510「├─ 自然衰减:所有记忆的遗忘度按时间上升」
 * - L705「7. **真实时间参与。** 遗忘度基于真实时间戳计算,**不依赖对话轮次**。」
 * - 判定出处：`design-code-memory.md` 表行（「遗忘度 0–100 ＋ 超阈值(如 70)进模糊状态」）；
 *   `design-code-pending-master.md` MEM 片「L214·L318~L320︱N｜遗忘度 0–100 ＋ 超阈值(如 70)进模糊状态｜/」。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`oblivion.ts` 只做**模糊判定**（`fuzzyState`）；「随时间上升」这条**单调方向**没有任何写点
 *   —— 调用方可以拿着 `fuzzyState` 把遗忘度**往下传**而不被发现。
 *
 * ## 数值纪律（R9）
 * - **不算曲线值**：L319 只说「按艾宾浩斯曲线」，**曲线的三参（F_max／t_c／α）不在本文件**
 *     ⇒ 每条位移一律**由调用方传入**（`forgettingAt`）；
 * - 时间基＝**epoch 秒**（L705：「基于真实时间戳计算,**不依赖对话轮次**」），**本文件不引入 tick**；
 * - 缺「时间基」⇒ `undetermined`（**不按 0 / 不按上一轮顶**）；越界（出 L215 的 0–100）⇒ **抛错**。
 */

import { FORGETTING_MAX, FORGETTING_MIN } from './oblivion.js';
import { undeterminedBecause } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 单调方向声明（资产 L215／L319／L510 原样句）。 */
export const NATURAL_FORGETTING_DIRECTION = '遗忘度随时间上升(0–100)(L215/L319/L510)';
/** 时间基声明（资产 L705 原样句）。 */
export const FORGETTING_TIME_BASIS = '遗忘度基于真实时间戳计算,不依赖对话轮次';

/** 单条记忆的遗忘度读数（**不是**曲线形状：形状由调用方的 `forgettingAt` 给）。 */
export interface ForgettingSample {
  readonly entryId: string;
  readonly atEpochSeconds: number;
  readonly forgetting: number;
}

/** 单调判定的结果（**只报方向**，不替所有者裁「上升多少算合法」）。 */
export interface ForgettingMonotonicity {
  readonly previous: ForgettingSample;
  readonly next: ForgettingSample;
  readonly nonDecreasing: boolean;
  readonly direction: string;
  readonly timeBasis: string;
}

/**
 * 比较**同一时刻推进后**的两条读数。
 * - `next` 缺席 ⇒ `undetermined`（没拿到下一读数，不许当成「没上升」）；
 * - `next.atEpochSeconds < previous.atEpochSeconds` ⇒ **抛错**（时刻倒流：L705 的真实时间是单向的）；
 * - 否则如实报 `nonDecreasing`（**小于**＝false —— 那是「遗忘度下降」，属 L338 巩固那条的另一条通路，本文件不替它说话）。
 */
export function forgettingMonotonicity(
  previous: ForgettingSample,
  next: ForgettingSample | undefined,
): Resolved<ForgettingMonotonicity> {
  if (next === undefined) {
    return undeterminedBecause('下一读数未由调用方给出(L319 的曲线形状不在本文件)⇒ 方向不得代判,也不许按「没上升」顶');
  }
  if (!Number.isFinite(next.atEpochSeconds) || !Number.isFinite(previous.atEpochSeconds)) {
    throw new Error('时间基必须是有限数(资产 L705:基于真实时间戳计算)');
  }
  if (next.atEpochSeconds < previous.atEpochSeconds) {
    throw new Error(`时刻倒流:${String(next.atEpochSeconds)} < ${String(previous.atEpochSeconds)}(资产 L705 的时间基是单向的)`);
  }
  return {
    status: 'resolved',
    value: {
      previous,
      next,
      nonDecreasing: next.forgetting >= previous.forgetting,
      direction: NATURAL_FORGETTING_DIRECTION,
      timeBasis: FORGETTING_TIME_BASIS,
    },
  };
}

/** 校验一条读数在资产 L215 的值域内（越界 ⇒ **抛错**，不静默夹住）。 */
export function requireForgettingRange(sample: ForgettingSample): ForgettingSample {
  if (!Number.isFinite(sample.forgetting) || sample.forgetting < FORGETTING_MIN || sample.forgetting > FORGETTING_MAX) {
    throw new Error(`遗忘度必须在 ${String(FORGETTING_MIN)}–${String(FORGETTING_MAX)}(资产 L215),收到 ${String(sample.forgetting)}`);
  }
  return sample;
}
