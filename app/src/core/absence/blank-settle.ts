/**
 * core/absence/blank-settle.ts —— **两条空白通知 ⇒ 一次「空窗记账」**（`DECISIONS #60`；〔TASK-OFFLINE-GAP-ABSENCE〕改）
 *
 * ## 所有者口径（2026-12-07 改主意，逐字）
 * 「去掉『补演』，软件下线再上线之间的这几天，记忆只记『当天没有对话内容，对方不在』。」
 * ⇒ 旧的两条分支（`补演`／`冬眠`）**都不再演**：本件只判空窗跨度并**按天**给出缺席记录。
 *
 * ## 落地的硬规矩
 * 1. **两条通知**：`world.blank.begin`（带 `t1`）与 `world.blank.end`（带 `t2`），载荷各带自己的 `at`；
 *    时长只读载荷（不看到达顺序、不看到达间隔）。
 * 2. **不补演**：不枚举空窗里的时刻、不补执行动作、不生成她的生活事件；`catchUpMaxDays`／`gapDays`／
 *    `catchupContentMinItems` 这三条旧补演参数**不再有消费点**（数据键留着，行为不用）。
 * 3. **按天记**：`absenceDaysOf` 给「每天一条」，文案唯一（`action.ts:ACTION_TRACES.absence`）。
 * 4. **阈值只作读数**：`blankGapCoarsenDays` 仍读出来放进读数（谁都能照它解释这段空窗有多长），
 *    但**不再分流**——长短空窗一个处置：只记缺席、不演。
 */
import { absenceDaysOf, type AbsenceDay } from './gap.js';
import type { LifecycleParams } from '../hibernate.js';

/** 两条通知的信号 id（＝`core/events.ts:SIGNAL_IDS` 里那两条；同值由自测比对）。 */
export const BLANK_SIGNALS = Object.freeze({
  begin: 'world.blank.begin',
  end: 'world.blank.end',
} as const);

/** 载荷里唯一被认的键。 */
export const BLANK_AT_KEY = 'at';

function fail(message: string): never {
  throw new Error(`[absence/blank-settle] ${message}`);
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

/** 空白跨度读数（按载荷时间戳排序后取差；到达顺序只作留档）。`mode` 恒「空窗」（旧两分支已退役）。 */
export interface BlankGapReading {
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
  readonly days: number;
  readonly thresholdDays: number;
  readonly mode: '空窗';
  readonly reason: string;
  readonly arrivalMatchesPayload: boolean;
}

/**
 * **两条通知 ⇒ 空白跨度**（只读载荷；到达顺序对调结果逐位相同）。
 * @throws 通知条数 ≠ 2／缺时刻／时刻非整数／两条同一时刻（同刻无法定先后，不猜）
 */
export function blankGapOf(input: {
  readonly notifications: readonly BlankNotification[];
  readonly params: LifecycleParams;
}): BlankGapReading {
  const notifications = input.notifications;
  if (notifications.length !== 2) {
    fail(`空白只有两条通知（#60「只通过世界发送两个通知」），收到 ${String(notifications.length)} 条：不猜第 3 条从哪来`);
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
  return {
    from, to, seconds, days, thresholdDays, mode: '空窗',
    reason: `空窗 ${days.toFixed(6)} 天（阈值 ${String(thresholdDays)} 天只作读数，不再分流）⇒ 按天记「当天没有对话内容，对方不在」，不补演`,
    arrivalMatchesPayload: atFirst <= atSecond,
  };
}

/** 一次空白结算的产物：跨度 ＋ 按天的缺席记录 ＋ 指纹（同一对通知重算逐位相同）。 */
export interface BlankSettlement {
  readonly gap: BlankGapReading;
  readonly days: readonly AbsenceDay[];
  readonly fingerprint: string;
  readonly notes: readonly string[];
}

/**
 * **两条通知 ⇒ 一次空窗记账**：不补演、不粗化、只给「该记哪几天」。
 * 到达顺序只进 `notes`（留档），不进任何判定。
 */
export function settleBlank(input: {
  readonly notifications: readonly BlankNotification[];
  readonly params: LifecycleParams;
}): BlankSettlement {
  const gap = blankGapOf({ notifications: input.notifications, params: input.params });
  const days = absenceDaysOf({ from: gap.from, to: gap.to, daySeconds: input.params.daySeconds });
  return {
    gap,
    days,
    fingerprint: `blank:${String(gap.from)}:${String(gap.to)}:${String(days.length)}`,
    notes: [
      `到达顺序与载荷顺序${gap.arrivalMatchesPayload ? '一致' : '相反'}：判时长只读载荷时间戳（#60），到达顺序不参与判定`,
      `按天记缺席 ${String(days.length)} 天（每天一条「${days[0]?.text ?? ''}」）；不补演、不演生活事件`,
    ],
  };
}
