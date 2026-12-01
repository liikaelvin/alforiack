/**
 * core/modules/schedule-action.ts —— **作息事件 ⇒ 动作留痕**（`world.sleep` / `world.wake`）〔B-29 ⑦〕
 *
 * ## 它在主链上的位置
 * ```
 * ⑦ sleep/wake 处理器 ＋ 日记写口 ⇒ recordScheduleAction（absence-wire:98）
 * ```
 * 世界侧说「她睡了／她醒了」（`#57`）⇒ 记忆侧只接收并记账（`#66` ②）。本件就是**接收侧**：
 * 它只听那两条既有信号，把「哪一条、哪一刻」交给注入的写口（产品实现＝`adapters/absence-wire.ts:recordScheduleAction`），
 * 写口自己负责「同一动作同一刻只一条」（幂等）与写后回读。
 *
 * ## 为什么写口是注入的（而不是本件 import）
 * `core/**` 不许碰盘（写口在 `adapters/**`）。本件只认一个结构口
 * `(input:{signalId,at}) => 回执`，产品实现交进来；**没注入写口 ⇒ 建模块时抛**（不静默记账、不假装写了）。
 *
 * ## 时刻口径
 * - 优先 `payload.at`（空白结算里那一行的时刻——补演说的是「那时该睡／该醒」）；
 * - 没给 ⇒ `signal.trace.at`（触发器／入队给的时刻）；
 * - 两者都没有 ⇒ `trace.at` 是必填的数（`Signal.trace.at` 恒为有限数），不会走到「编一个时刻」。
 * 本件**不读钟**：动作留痕的时刻永远是「那件事发生的那一刻」，不是「写它的那一刻」。
 *
 * ## 日记那一半
 * 「写日记 ⇒ 落一条 `写了日记。`」由**日记写口自己**完成（`core/memory/diary-write.ts` 在一次落盘里写两行：
 * 日记条目 ＋ 动作记录，`_tmp` 外的既有实现，B-24 已接线）。本件不重复写、不改那条链——
 * 于是「三句动作」的两个来源（日志：日记写口；作息：本件）都汇到同一个写口 `appendAbsenceAction`（按 id 幂等）。
 */
import type { Patch, RegisteredModule } from '../main.js';
import type { ActionKind } from '../absence/action.js';

/** 本模块的片区名（＝模块 id）。 */
export const SCHEDULE_ACTION_MODULE_ID = 'schedule-action';
/** 片区数据的 schema。 */
export const SCHEDULE_ACTION_SCHEMA = 'schedule-action/v1';

/** 一次动作留痕的回执（与 `appendAbsenceAction` 同形；本件只认这三格）。 */
export interface ScheduleActionReceipt {
  readonly written: boolean;
  readonly action: ActionKind | null;
  readonly reason: string;
  readonly receipt: { readonly id: string; readonly text: string; readonly landed: 'added' | 'exists' } | null;
}

/** 注入面：唯一的口（产品实现＝`adapters/absence-wire.ts:recordScheduleAction`）。 */
export interface ScheduleActionDeps {
  readonly record: (input: { readonly signalId: string; readonly at: number }) => ScheduleActionReceipt;
}

/** 片区数据（一条 patch 的 `data`）。 */
export interface ScheduleActionData {
  readonly schema: typeof SCHEDULE_ACTION_SCHEMA;
  readonly signal: string;
  readonly at: number;
  readonly written: boolean;
  readonly action: string | null;
  readonly reason: string;
  readonly receipt: { readonly id: string; readonly text: string; readonly landed: string } | null;
}

/**
 * **造作息事件处理器**（`on:['world.sleep','world.wake']`）。
 * @throws 缺 `record`（建库当场抛：没有写口就没有「记忆侧记账」这件事）
 */
export function createScheduleActionModule(deps: ScheduleActionDeps): RegisteredModule {
  if (typeof deps.record !== 'function') throw new Error('[schedule-action] 缺注入 record（动作留痕写到哪：adapters/absence-wire.ts:recordScheduleAction）');
  return {
    id: SCHEDULE_ACTION_MODULE_ID,
    on: ['world.sleep', 'world.wake'],
    requires: ['signal.payload.at', 'signal.trace.at'],
    provides: [`cache:${SCHEDULE_ACTION_MODULE_ID}.last`],
    handle({ signal }) {
      const rawAt = signal.payload['at'];
      const at = typeof rawAt === 'number' && Number.isFinite(rawAt) ? rawAt : signal.trace.at;
      const receipt = deps.record({ signalId: signal.id, at });
      const data: ScheduleActionData = {
        schema: SCHEDULE_ACTION_SCHEMA,
        signal: signal.id,
        at,
        written: receipt.written,
        action: receipt.action,
        reason: receipt.reason,
        receipt: receipt.receipt === null ? null : { id: receipt.receipt.id, text: receipt.receipt.text, landed: receipt.receipt.landed },
      };
      const patch: Patch = { owner: SCHEDULE_ACTION_MODULE_ID, data: data as unknown as Readonly<Record<string, unknown>> };
      return { patch: [patch], emits: [] };
    },
  };
}
