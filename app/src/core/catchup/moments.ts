/**
 * core/catchup/moments.ts —— **枚举 `(t1, t2]` 内「该发生的时刻」**（#59 ①）
 *
 * 四类（按 #59 逐字）：
 * 1. **作息边界** ⇒ 睡／醒来（`schedule.ts:wakeSleepMomentsIn`，清醒区间＝用户使用时段）；
 * 2. **时段边界**（八段：00/05/08/11/14/17/19/22；`schedule.ts:daypartBoundaryMomentsIn`）；
 * 3. **期待到期**：期待自带兑现窗口（`core/expectation-relapse.ts:windowOf`，按原文时间词取）⇒
 *    到期时刻＝`at + windowSeconds`；远期词（窗口 `null`）**没有到期时刻** ⇒ 不排、不发明期限；
 * 4. **睡眠巩固**（若区间内有「醒来」）：醒来那一刻做一次（#58「整理＝醒来那一刻做」）。
 *
 * 排序：`at` 升序；同一时刻按 `MOMENT_KIND_ORDER`（结构量，不是可调数值）＋ `ref` 字典序 ⇒
 * **与插入顺序／枚举顺序无关**（幂等的前提；#59「补演顺序＝时间顺序」）。
 *
 * 本件**不执行**任何动作：只给清单（执行在 `run.ts`）。
 */

import { windowOf } from '../expectation-relapse.js';
import { MOMENT_KIND_ORDER } from './types.js';
import { daypartBoundaryMomentsIn, wakeSleepMomentsIn } from './schedule.js';
import type { CatchUpMoment, CatchUpState } from './types.js';

const isFinite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function fail(message: string): never {
  throw new Error(`[catchup/moments] ${message}`);
}

/** 枚举读数：清单 ＋ 排不出某类时刻时的**如实理由**（不静默跳过）。 */
export interface EnumerateReading {
  readonly moments: readonly CatchUpMoment[];
  readonly gaps: readonly string[];
}

/** 同一时刻内的固定先后（`at` → 种类序 → `ref` → `detail`），保证排序与插入顺序无关。 */
export function compareMoments(left: CatchUpMoment, right: CatchUpMoment): number {
  if (left.at !== right.at) return left.at - right.at;
  const kindDelta = MOMENT_KIND_ORDER[left.kind] - MOMENT_KIND_ORDER[right.kind];
  if (kindDelta !== 0) return kindDelta;
  const leftRef = left.ref ?? '';
  const rightRef = right.ref ?? '';
  if (leftRef !== rightRef) return leftRef < rightRef ? -1 : 1;
  if (left.detail === right.detail) return 0;
  return left.detail < right.detail ? -1 : 1;
}

/** **期待到期时刻**（复用 `windowOf`：按原文时间词取窗口；远期词 ⇒ 无到期时刻，记 gap 不排）。 */
export function expectationDueMomentsIn(input: {
  readonly from: number;
  readonly to: number;
  readonly expectations: CatchUpState['expectations'];
}): { readonly moments: readonly CatchUpMoment[]; readonly gaps: readonly string[] } {
  const { from, to } = input;
  if (!isFinite(from) || !isFinite(to) || to < from) fail(`补演跨度不合法：from=${String(from)} to=${String(to)}`);
  const moments: CatchUpMoment[] = [];
  const gaps: string[] = [];
  const seen = new Set<string>();
  for (const expectation of input.expectations) {
    if (typeof expectation.id !== 'string' || expectation.id === '') fail('期待必须有非空 id（不猜是哪一条）');
    if (!isFinite(expectation.at)) fail(`期待「${expectation.id}」的 at 必须是有限数：${String(expectation.at)}`);
    if (seen.has(expectation.id)) fail(`期待 id 重复：${expectation.id}（同一条只排一次，重复 id 不猜归属）`);
    seen.add(expectation.id);
    const window = windowOf(expectation.text);
    if (window.seconds === null) {
      gaps.push(`期待「${expectation.id}」是远期词（${window.label}）⇒ 没有到期时刻，不按时间排（#59 不发明期限）`);
      continue;
    }
    const dueAt = expectation.at + window.seconds;
    if (!(dueAt > from && dueAt <= to)) continue;
    moments.push({
      at: dueAt,
      kind: '期待到期',
      ref: expectation.id,
      detail: `期待到期（「${window.label}」窗口 ${String(window.seconds)} 秒；原文：${expectation.text}）`,
    });
  }
  return { moments, gaps };
}

/**
 * **睡眠巩固时刻**：区间内每一个「醒来」之后（同一时刻、排在「作息醒来」之后）做一次。
 * 没有醒来 ⇒ 没有巩固（#58「整理＝醒来那一刻做」，不看这段睡了多久）。
 */
export function sleepConsolidationMomentsOf(wakeMoments: readonly CatchUpMoment[]): readonly CatchUpMoment[] {
  return wakeMoments
    .filter((moment) => moment.kind === '作息醒来')
    .map((moment) => ({
      at: moment.at,
      kind: '睡眠巩固' as const,
      ref: null,
      detail: `睡眠巩固（醒来那一刻做一次；#58「整理＝醒来那一刻做，不看这段睡了多久」）`,
    }));
}

/**
 * **枚举 `(t1, t2]` 内的全部该发生的时刻**（四类齐，时间升序）。
 * @throws 跨度不合法（非整数秒／倒流）—— 时间单调前进，倒流不补演
 */
export function enumerateMoments(input: {
  readonly from: number;
  readonly to: number;
  readonly state: CatchUpState;
}): EnumerateReading {
  const { from, to, state } = input;
  if (!Number.isInteger(from) || !Number.isInteger(to)) {
    fail(`补演时刻必须是整数秒（epoch 秒）：from=${String(from)} to=${String(to)}`);
  }
  if (!(to >= from)) fail(`补演跨度必须非负：t2=${String(to)} 早于 t1=${String(from)}（时间单调前进，倒流不补演）`);
  const utcOffsetHours = state.continuous.utcOffsetHours;
  const gaps: string[] = [];

  const wakeSleep = wakeSleepMomentsIn({ from, to, window: state.wake, utcOffsetHours });
  if (state.wake === null) {
    gaps.push('作息区间无依据（`state.wake=null`：在场样本不足或覆盖全天）⇒ 不排作息边界，也不排睡眠巩固（不按 24 小时猜一张作息表）');
  }
  const daypart = daypartBoundaryMomentsIn({ from, to, utcOffsetHours });
  const due = expectationDueMomentsIn({ from, to, expectations: state.expectations });
  for (const gap of due.gaps) gaps.push(gap);
  const consolidation = sleepConsolidationMomentsOf(wakeSleep);

  const moments = [...wakeSleep, ...daypart, ...due.moments, ...consolidation].sort(compareMoments);
  return { moments, gaps };
}

/** 幂等键（同一 `(t1, t2]` ⇒ 同键；只作留档与重跑识别，不参与指纹）。 */
export function catchUpKeyOf(from: number, to: number): string {
  return `catchup:${String(from)}:${String(to)}`;
}
