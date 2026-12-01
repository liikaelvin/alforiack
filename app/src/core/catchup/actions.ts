/**
 * core/catchup/actions.ts —— **离散动作按时间顺序补执行**（#59 ②「有的动作要补上」）
 *
 * ## 纪律：复用既有处理器，**不许新造第二套**
 * | 时刻 | 复用的既有件 | 本件做的事 |
 * |---|---|---|
 * | 作息醒来 | 世界侧事件（`DECISIONS #57`：`world.wake` 由世界发） | 只**记账**＋把要发的信号名写进读数（**不自己接线**，接线归装配层） |
 * | 作息入睡 | 同上（`world.sleep`） | 同上 |
 * | 时段边界 | `memory/daypart-close-tidy.ts:shouldTidyAtDaypartEnd`（跨时段／空闲≥15min／轮数≥3 三条前置） | 跑既有的**判定**，把「该整理／为什么不整理」逐条记账（不调模型、不写盘） |
 * | 期待到期 | `expectation-relapse.ts:judgeRelapse`（等钱／落空／被顶掉的唯一判据） | 跑既有判定，记账 verdict 与推动量 |
 * | 睡眠巩固 | `memory/sleep-consolidation.ts:simulateSleepConsolidation` | 跑既有两支动作；**门槛与倍率没注入 ⇒ `applied=false` ＋ 理由**（不代拟门槛） |
 *
 * ## 「不许跳过而不记账」
 * 每一个时刻都会得到一行 {@link CatchUpActionRow}。没做成（缺注入／前置不满足）⇒ `applied=false`，
 * `detail` 必须写清为什么——这正是 `team/spec-dispatch-architecture.md:37`「必须有『跳过理由』…记 why，不静默」。
 */

import { shouldTidyAtDaypartEnd } from '../memory/daypart-close-tidy.js';
import { judgeRelapse } from '../expectation-relapse.js';
import { simulateSleepConsolidation } from '../memory/sleep-consolidation.js';
import type { MemoryEntry } from '../../types/memory.js';
import type { ActionOutcome, CatchUpMoment, CatchUpState, MomentKind } from './types.js';

/** 一次动作的上下文（时刻 ＋ 补演跨度 ＋ t1 时刻的状态）。 */
export interface ActionContext {
  readonly moment: CatchUpMoment;
  readonly from: number;
  readonly to: number;
  readonly state: CatchUpState;
}

/** 处理器形状（`moment`／`state` 由 `run.ts` 逐行喂）。 */
export type ActionHandler = (context: ActionContext) => ActionOutcome;

/** 五类时刻各一个处理器。 */
export type CatchUpHandlers = Readonly<Record<MomentKind, ActionHandler>>;

/**
 * **睡眠巩固的两道注入缝**（`sleep-consolidation.ts` 明写「门槛／倍率文档未载 ⇒ 由调用方给」）：
 * 没注入 ⇒ `applied=false` ＋ 理由，**不选一个默认门槛、不选一个默认倍率**。
 */
export interface SleepConsolidationInjection {
  readonly library: readonly MemoryEntry[];
  readonly isHighIntensity: (entry: MemoryEntry) => boolean;
  readonly strengthenFactor: number;
  readonly attenuateFactor: number;
}

/** 默认处理器集的注入面（全部可选；缺 ⇒ 对应动作如实记「没做成」）。 */
export interface ActionDeps {
  readonly sleepConsolidation?: SleepConsolidationInjection;
  /** 时段整理判定的两条覆盖（`daypartTurns`／`lastSeenAt` 优先取这里，其次取 `state`）。 */
  readonly daypartTurns?: number;
  readonly lastSeenAt?: number | null;
}

/** 醒来／睡下的记账（#57：两条事实事件由**世界**发；本件只把信号名交出去，不自己注册分派）。 */
const ledger = (kind: '醒来' | '入睡', signal: string): ActionHandler => (context) => ({
  applied: true,
  detail: `${kind}记账：${context.moment.detail}；要发的信号＝${signal}（#57「世界侧说『她睡了/她醒了』，记忆侧只接收并记账」；接线归装配层，本件不发）`,
  produced: 1,
  signal,
});

/** 期待到期：跑既有的落空判定。 */
const expectationDue: ActionHandler = (context) => {
  const id = context.moment.ref;
  const expectation = context.state.expectations.find((item) => item.id === id);
  if (expectation === undefined) {
    return { applied: false, detail: `期待到期：清单里找不到 id=${String(id)} 的期待（不猜内容）⇒ 只记账`, produced: 0, signal: null };
  }
  const verdict = judgeRelapse({ expectations: [expectation], now: context.moment.at });
  const reading = verdict.verdicts[0];
  if (reading === undefined) {
    return { applied: false, detail: '期待到期：既有判定没有给出这一条的 verdict（不猜）', produced: 0, signal: null };
  }
  return {
    applied: reading.state !== 'pending',
    detail: `期待到期（既有 judgeRelapse，now=${String(context.moment.at)}）：state=${reading.state}；${reading.reason}`,
    produced: reading.state === 'pending' ? 0 : 1,
    signal: null,
  };
};

/** 睡眠巩固：跑既有的两支动作；门槛／倍率没注入 ⇒ 不做并写清理由。 */
const sleepConsolidate = (deps: ActionDeps): ActionHandler => (context) => {
  const injection = deps.sleepConsolidation;
  if (injection === undefined) {
    return {
      applied: false,
      detail: '睡眠巩固：没注入「高情感强度」判据与强化／衰减倍率（`sleep-consolidation.ts` 明写这两个数文档未载 ⇒ 由调用方给）⇒ 本次不跑（不代拟门槛、不代拟倍率）',
      produced: 0,
      signal: null,
    };
  }
  const result = simulateSleepConsolidation({
    library: injection.library,
    isHighIntensity: injection.isHighIntensity,
    strengthenFactor: injection.strengthenFactor,
    attenuateFactor: injection.attenuateFactor,
  });
  if (result.outcome.status !== 'resolved') {
    return { applied: false, detail: `睡眠巩固：既有件判 undetermined（${result.outcome.reason}）`, produced: 0, signal: null };
  }
  const outcome = result.outcome.value;
  return {
    applied: true,
    detail: `睡眠巩固（既有 simulateSleepConsolidation）：强化 ${String(outcome.strengthenedIds.length)} 条／衰减 ${String(outcome.attenuatedIds.length)} 条／不动 ${String(outcome.untouchedIds.length)} 条`,
    produced: outcome.changes.length,
    signal: null,
  };
};

/** 时段边界处理器（工厂：需要 `deps` 里可能覆盖的轮数／最后在场）。 */
const daypartTidyOf = (deps: ActionDeps): ActionHandler => (context) => {
  const nowSeconds = context.moment.at;
  const lastSeenAt = deps.lastSeenAt ?? context.state.lastSeenAt ?? context.from;
  const turns = deps.daypartTurns ?? context.state.daypartTurns ?? 0;
  if (lastSeenAt > nowSeconds) {
    return {
      applied: false,
      detail: `时段边界 ${String(context.moment.ref)}：最后在场 ${String(lastSeenAt)} 晚于边界时刻 ${String(nowSeconds)}（时间倒流）⇒ 不判、不整理`,
      produced: 0,
      signal: null,
    };
  }
  const reading = shouldTidyAtDaypartEnd({ now: nowSeconds * 1000, lastTurnAt: lastSeenAt * 1000, daypartTurns: turns });
  return {
    applied: reading.tidy,
    detail: `时段边界 ${String(context.moment.ref)}（既有 shouldTidyAtDaypartEnd）：${reading.why}` +
      '；整理**本体**（调模型写盘）归既有时段整理链，本件只补「该整理的时刻」与判定记账 ⇒ produced 恒 0（不把判定当产物）',
    produced: 0,
    signal: null,
  };
};

/** 默认处理器集（五类齐；缺注入的动作一律 `applied=false` ＋ 理由，**不静默跳过**）。 */
export function defaultHandlers(deps: ActionDeps = {}): CatchUpHandlers {
  return {
    作息醒来: ledger('醒来', 'world.wake'),
    作息入睡: ledger('入睡', 'world.sleep'),
    时段边界: daypartTidyOf(deps),
    期待到期: expectationDue,
    睡眠巩固: sleepConsolidate(deps),
  };
}

/** 供 `run.ts` 用的默认集合（无注入）。 */
export const DEFAULT_HANDLERS: CatchUpHandlers = defaultHandlers();
