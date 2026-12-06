/**
 * core/main-trigger-signals.ts —— **触发器名 ↔ 承载信号**：7 条触发器名的折表与收窄，
 * 以及「这条信号说的是哪个触发器事件」；不含任何判定。
 */
import { isSignalId, type CacheTrace, type SignalId } from './events.js';
import { SUPPORT_TRIGGER_SIGNAL_IDS } from './support-catalog.js';

/* ══════════════════════════════════════════════════════════════════════════════════
 * `T8` · 触发器批的统一接入（七单 → 分派表／作业口）
 *
 * ## 这一层做什么、不做什么
 * - **做**：把七单的**信号名**与**模块**接进 `createMain` 的分派表；把**后台作业**接成「main 自己跑」的口；
 *   按 `TRG-S01…S07`（`team/spec-triggers.md` §2）逐条登记，并回交一张**信号 → 处理器**的表供核验读。
 * - **不做**：不写任何判定（入睡阈值、补演上限、冷却、闸门、去重键全在各自单与数据件里）；
 *   本层只有「名字映射」「绑定」「搬运」三件事，零阈值、零业务常量。
 *
 * ## 7 条触发器信号现在怎么走（**这是本版的事实**，不写成「已进 SIGNAL_IDS」）
 * `core/events.ts` 的 `SIGNAL_IDS` 是既有 19 条（16 段＋3 生命周期），**本单写域不含 `events.ts`**
 * ⇒ 7 条触发器信号**尚未在清单里**；本层按 `adapters/ui-api.ts:EVENT_SIGNALS` 的**同一折法**把触发器名
 * 折到清单里已有的承载信号上（触发器名原样进 `payload.event` 与 `trace.trigger`，日志／缓存里都看得到）：
 *
 * | 触发器名 | 承载信号（现在） | 清单收录同名后 |
 * |---|---|---|
 * | `app.open`／`user.said`／`agent.said`／`plugin.said`／`world.said`／`intent` | `turn.open` | 自动改用同名 id（`carrierOfSignal` 先判 `isSignalId`） |
 * | `app.close` | `turn.close` | 同上 |
 *
 * ⇒ **未决项（写域外）**：等 `core/events.ts` 的 `SIGNAL_IDS`＋`SIGNAL_REGISTER` 同集追加这 7 条之后，
 *   本层**一行不改**就会改用同名信号、游标里记的也是同名 id（折表自动让位）。
 *
 * ## 交给模块的信号长什么样
 * 承载信号先入队（`turn.open` 等），分派时**把触发器名冒充 `id`** 递给「按名字监听」的模块
 * （例：`hibernateModule().on === ['app.open','app.close']` 按名字判 `signal.id`）。
 * 只对**自己监听的那个名字**动手：承载信号被别的事件用掉（`turn.open` 但事件是 `user.said`）⇒ 该模块原样返回空产出。
 *
 * ## 后台作业不是信号（已定口径 0.2）
 * 结算／压缩／日记／信条重排**不进队列**：`WiredMain.jobs.timer()`／`WiredMain.jobs.beat()` 调 `core/scheduler.ts` 拿到作业清单后
 * **由本层当场跑**（执行体由调用方注入；没注入 ⇒ 如实记 `unrun`＋缺什么，不假装跑过）。
 * 幂等靠调用方回灌的 `state.fired`（`scheduler.ts` 的口径）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 触发器信号清单（7 条，名字归 `team/spec-triggers.md` §2；类型由名字定：6 条 `message` ＋ 1 条 `intent`）。
 *  〔H110〕**值改由支持库目录给**（`core/support-catalog.ts` 的 `SUPPORT_TRIGGER_SIGNAL_IDS`，逐字同值）；
 *  本行仍是 `as const` 同名的导出面，`type TriggerSignalId` 的类型链一字未动。 */
export const TRIGGER_SIGNAL_IDS: typeof SUPPORT_TRIGGER_SIGNAL_IDS = SUPPORT_TRIGGER_SIGNAL_IDS;
export type TriggerSignalId = (typeof TRIGGER_SIGNAL_IDS)[number];

/** 是不是触发器名（收窄；未知串一律 false，不猜）。 */
export function isTriggerSignalId(value: unknown): value is TriggerSignalId {
  return typeof value === 'string' && (TRIGGER_SIGNAL_IDS as readonly string[]).includes(value);
}

/**
 * **折表**：触发器名 → 清单里已有的承载信号（与 `adapters/ui-api.ts:EVENT_SIGNALS` 同一折法；
 * 那一份归入口、本件不 import 适配层——两处同值时以 `events.ts` 的同名信号为最终形态）。
 */
export const TRIGGER_CARRIER: Readonly<Record<TriggerSignalId, SignalId>> = {
  'app.open': 'turn.open',
  'app.close': 'turn.close',
  'user.said': 'turn.open',
  'agent.said': 'turn.open',
  'plugin.said': 'turn.open',
  'world.said': 'turn.open',
  intent: 'turn.open',
};

/** 触发器名 → 承载信号：清单收录同名 id 后**优先用同名**（本函数不另立清单）。未知名 ⇒ 抛。 */
export function carrierOfSignal(name: string): SignalId {
  if (isSignalId(name)) return name;
  if (isTriggerSignalId(name)) return TRIGGER_CARRIER[name];
  throw new Error(`未知信号名：${JSON.stringify(name)}（既不在 SIGNAL_IDS，也不在 TRIGGER_SIGNAL_IDS；不猜、不自动登记）`);
}

/**
 * 这条信号说的是**哪个触发器事件**：先看 `payload.event`（入口把外部事件原名放这里），
 * 再看 `trace.trigger`（`createSignalBridge` 也是这么留档的）。都不是触发器名 ⇒ `null`（不是触发器事件）。
 */
export function triggerNameOf(signal: {
  readonly payload: Readonly<Record<string, unknown>>;
  readonly trace: CacheTrace;
}): TriggerSignalId | null {
  const event = signal.payload['event'];
  if (isTriggerSignalId(event)) return event;
  return isTriggerSignalId(signal.trace.trigger) ? signal.trace.trigger : null;
}
