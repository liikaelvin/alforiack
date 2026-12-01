/**
 * core/catchup/blank.ts —— **冬眠：世界只发两条带时间戳的通知**（`DECISIONS #60`）
 *
 * ## 所有者定稿（逐字）
 * 「冬眠只通过世界发送两个通知：一个带着上一次的时间戳。一个带着当前时间戳。但是两个通知在现实世界
 * 几乎同时发送。」「就是 5 天。」「补演我再强调一遍，是事后诸葛亮。冬眠是后面才知道的。」
 *
 * ## 本件落地的三条硬规矩
 * 1. **两条通知**：`world.blank.begin`（带 `t1`）与 `world.blank.end`（带 `t2`），
 *    载荷各带自己的 `at`（epoch 秒）。**时长只读载荷**——本件不看到达顺序、不看到达间隔。
 * 2. **判时长只读载荷** ⇒ {@link blankGapOf} 把两条载荷按 `at` 排序再取差；把两条通知的**到达顺序对调**
 *    不影响任何结论（验收 ④ 就是证明这条）。
 * 3. **空 ≠ 闲**：本件只在「软件关闭后回来」这一刻被调用（入口拿两条通知来）；空闲期间的事件
 *    （触发器／回合／心跳）**不经过本件** ⇒ 空闲不产生补演记录（`#60`「空闲…有东西在更新；关闭软件，我们无从下手」）。
 *
 * ## 两个分支
 * - `t2 − t1 ≤ 阈值` ⇒ **补演**（正常）：交给 `run.ts:catchUp`，逐时刻补执行；
 * - `t2 − t1 > 阈值` ⇒ **冬眠**：**粗化结算**——连续量仍按闭式一次算，离散动作**合并成一次**（醒来一次整理），
 *   不逐段补（「算力手段，不是睡眠的一种」`#58`）。
 *
 * 阈值（5 天）**只在数据件里**：`app/data/lifecycle-params.json` 的 `blankGapCoarsenDays`
 * （`source` 标「所有者裁定 #60」），本件无默认值、无兜底。
 */

import { continuousReadingOf } from './continuous.js';
import { catchUp, catchUpPlan, fingerprintOf } from './run.js';
import { MOMENT_KINDS } from './types.js';
import type { CatchUpMoment, CatchUpResult, CatchUpState, ContinuousReading, MomentKind } from './types.js';
import type { LifecycleParams } from '../hibernate.js';

/** 两条通知的信号 id（＝`core/events.ts:SIGNAL_IDS` 里新加的两条；同值由自测比对）。 */
export const BLANK_SIGNALS = Object.freeze({
  begin: 'world.blank.begin',
  end: 'world.blank.end',
} as const);

/** 两种结局（`补演`＝正常；`冬眠`＝粗化结算）。 */
export const BLANK_MODES = ['补演', '冬眠'] as const;

/** 结局名。 */
export type BlankMode = (typeof BLANK_MODES)[number];

/** 载荷里唯一被认的键。 */
export const BLANK_AT_KEY = 'at';

function fail(message: string): never {
  throw new Error(`[catchup/blank] ${message}`);
}

const isFinite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** 一条世界通知（形状＝`main.ts` 的入队请求：`id` ＋ 载荷）。 */
export interface BlankNotification {
  readonly id: string;
  readonly payload: Readonly<Record<string, unknown>>;
}

/** 一条通知的载荷时刻（**只认 `at`**；缺／非数／非整数 ⇒ 抛，不按到达顺序或 0 顶）。 */
export function blankAtOf(notification: BlankNotification): number {
  if (typeof notification.id !== 'string' || notification.id === '') fail('通知必须有非空 id（不猜是哪一条）');
  const at = notification.payload[BLANK_AT_KEY];
  if (!isFinite(at)) {
    fail(`通知「${notification.id}」的载荷缺 ${BLANK_AT_KEY} 或缺一个有限数（收到 ${JSON.stringify(at) ?? 'undefined'}）：` +
      '判时长只读载荷时间戳，不许靠事件先后推断（#60）');
  }
  if (!Number.isInteger(at)) fail(`通知「${notification.id}」的 ${BLANK_AT_KEY} 必须是整数秒：${String(at)}`);
  return at;
}

/** 空白跨度读数（**按载荷时间戳排序后**取差；到达顺序只作留档）。 */
export interface BlankGapReading {
  /** 上一次的时间戳（两条载荷里较早的那个）。 */
  readonly from: number;
  /** 当前时间戳（较晚的那个）。 */
  readonly to: number;
  readonly seconds: number;
  readonly days: number;
  readonly thresholdDays: number;
  readonly mode: BlankMode;
  /** 结局理由（带两个时间戳与阈值，能照着复算）。 */
  readonly reason: string;
  /** 到达顺序与载荷顺序是否一致（**只作留档**，不参与任何判定）。 */
  readonly arrivalMatchesPayload: boolean;
}

/**
 * **两条通知 ⇒ 空白跨度与结局**。
 * 两条都必须带 `at`；本件按 `at` 排序（不看到达顺序）⇒ 到达顺序对调**结果逐位相同**。
 * @throws 通知条数 ≠ 2／缺时刻／时刻非整数／两条同一时刻（同刻无法定先后，不猜）
 */
export function blankGapOf(input: {
  readonly notifications: readonly BlankNotification[];
  readonly params: LifecycleParams;
}): BlankGapReading {
  const notifications = input.notifications;
  if (notifications.length !== 2) {
    fail(`冬眠只有两条通知（#60「只通过世界发送两个通知」），收到 ${String(notifications.length)} 条：不猜第 3 条从哪来`);
  }
  const first = notifications[0] as BlankNotification;
  const second = notifications[1] as BlankNotification;
  const atFirst = blankAtOf(first);
  const atSecond = blankAtOf(second);
  if (atFirst === atSecond) fail(`两条通知的 ${BLANK_AT_KEY} 相同（${String(atFirst)}）：同刻无法定哪个是上一次，不猜`);
  const from = Math.min(atFirst, atSecond);
  const to = Math.max(atFirst, atSecond);
  const thresholdDays = input.params.blankGapCoarsenDays;
  if (!isFinite(thresholdDays) || !(thresholdDays > 0)) {
    fail(`阈值必须为正有限数（数据件 lifecycle-params.json 的 blankGapCoarsenDays）：收到 ${String(thresholdDays)}`);
  }
  const seconds = to - from;
  const days = seconds / input.params.daySeconds;
  const mode: BlankMode = days <= thresholdDays ? '补演' : '冬眠';
  return {
    from,
    to,
    seconds,
    days,
    thresholdDays,
    mode,
    reason: mode === '补演'
      ? `空白 ${days.toFixed(6)} 天 ≤ 阈值 ${String(thresholdDays)} 天 ⇒ **补演**（把 (t1, t2] 快速捋一遍；小空白可以补上）`
      : `空白 ${days.toFixed(6)} 天 > 阈值 ${String(thresholdDays)} 天 ⇒ **冬眠**（粗化结算：连续量闭式一次算、离散动作合并成一次「醒来整理」，不逐段补）`,
    arrivalMatchesPayload: atFirst <= atSecond,
  };
}

/** 粗化结算里的**唯一一个**离散动作（「醒来一次整理」）。 */
export interface MergedAction {
  readonly kind: '醒来整理';
  readonly at: number;
  /** 若逐段补，会补上多少个离散动作（对照读数；本件**不**逐段补）。 */
  readonly wouldBeStepwise: number;
  /** 逐类吞并的时刻数（不逐段补，但**仍逐类记账**：不许跳过而不记账）。 */
  readonly swallowed: Readonly<Record<MomentKind, number>>;
  readonly detail: string;
}

/** 冬眠的粗化读数。 */
export interface CoarsenedReading {
  readonly mode: '冬眠';
  readonly continuous: ContinuousReading;
  /** 恰一个（合并成一次）。 */
  readonly mergedActions: readonly MergedAction[];
  readonly wouldBeStepwise: number;
  readonly moments: readonly CatchUpMoment[];
  readonly key: string;
  readonly fingerprint: string;
  readonly gaps: readonly string[];
}

/** 一次空白结算的产物（两条分支二选一，另一个字段恒 `null`）。 */
export interface BlankSettlement {
  readonly gap: BlankGapReading;
  readonly catchup: CatchUpResult | null;
  readonly coarsened: CoarsenedReading | null;
  readonly fingerprint: string;
  readonly notes: readonly string[];
}

/** 逐类计数（`MOMENT_KINDS` 全列，缺的写 0 —— 结构性计数，不是业务数值）。 */
function countByKind(moments: readonly CatchUpMoment[]): Record<MomentKind, number> {
  const counts = Object.fromEntries(MOMENT_KINDS.map((kind) => [kind, 0])) as Record<MomentKind, number>;
  for (const moment of moments) counts[moment.kind] += 1;
  return counts;
}

/**
 * **冬眠：粗化结算**（`#60`「时间长了，我们就引入了冬眠这一机制」）。
 * - 连续量：仍按 `Δt` 闭式**一次算**（同一份 `continuousReadingOf`，不另造第二套）；
 * - 离散动作：**合并成一次**「醒来整理」（醒来时刻＝`to`，即人回来那一刻）；不逐段补；
 * - 但**逐类记账**：若逐段补会是多少个（`wouldBeStepwise`）＋逐类分布（`swallowed`）。
 */
export function coarsenBlank(input: {
  readonly from: number;
  readonly to: number;
  readonly state: CatchUpState;
}): CoarsenedReading {
  const plan = catchUpPlan({ from: input.from, to: input.to, state: input.state });
  const continuous = continuousReadingOf({ from: input.from, to: input.to, moments: plan.moments, continuous: input.state.continuous });
  const swallowed = countByKind(plan.moments);
  const merged: MergedAction = {
    kind: '醒来整理',
    at: input.to,
    wouldBeStepwise: plan.moments.length,
    swallowed,
    detail: '醒来一次整理（冬眠＝算力手段，不是睡眠的一种 #58）：把整段空白里的离散动作合并成一次；' +
      `逐类：${MOMENT_KINDS.map((kind) => `${kind}×${String(swallowed[kind])}`).join('／')}`,
  };
  const product = { from: input.from, to: input.to, continuous, mergedActions: [merged], moments: plan.moments };
  return {
    mode: '冬眠',
    continuous,
    mergedActions: [merged],
    wouldBeStepwise: plan.moments.length,
    moments: plan.moments,
    key: `hibernate-blank:${String(input.from)}:${String(input.to)}`,
    fingerprint: fingerprintOf(product),
    gaps: [...plan.gaps, ...continuous.gaps],
  };
}

/**
 * **两条通知 ⇒ 一次结算**（`补演` 或 `冬眠`，二选一）。
 * 到达顺序只进 `notes`（留档），**不进任何判定**：把两条通知对调，`fingerprint` 逐位不变（验收 ④）。
 */
export function settleBlank(input: {
  readonly notifications: readonly BlankNotification[];
  readonly state: CatchUpState;
  readonly params: LifecycleParams;
}): BlankSettlement {
  const gap = blankGapOf({ notifications: input.notifications, params: input.params });
  const notes = [
    `到达顺序与载荷顺序${gap.arrivalMatchesPayload ? '一致' : '相反'}：判时长只读载荷时间戳（#60），到达顺序不参与判定`,
  ];
  if (gap.mode === '冬眠') {
    const coarsened = coarsenBlank({ from: gap.from, to: gap.to, state: input.state });
    return { gap, catchup: null, coarsened, fingerprint: coarsened.fingerprint, notes };
  }
  const catchup = catchUp(gap.from, gap.to, input.state);
  return { gap, catchup, coarsened: null, fingerprint: catchup.fingerprint, notes };
}
