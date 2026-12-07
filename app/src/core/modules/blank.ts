/**
 * core/modules/blank.ts —— **空白结算的处理器**（`world.blank.begin` / `world.blank.end`）〔B-29 ⑤⑥〕
 *
 * ## 〔TASK-OFFLINE-GAP-ABSENCE〕所有者 2026-12-07 改主意
 * 「去掉『补演』，软件下线再上线之间的这几天，记忆只记『当天没有对话内容，对方不在』。」
 * ⇒ 本模块不再「补演」任何东西：两条通知齐了 ⇒ 判跨度 ⇒ **按天**把「对方不在」交给注入的写口。
 *
 * ## 它在主链上的位置
 * ```
 * ④ 空白通知：app.open 入队前 ⇒ 读 lastSeenAt(t1) 与 now(t2) ⇒ 各发一条 world.blank.begin/end
 * ⑤ 空窗记账：settleBlank 注册成 world.blank.* 的处理器                    ← 本件
 * ```
 * 本件只做两件事：**攒两条通知**（各自带着自己的 `at`）→ **两条齐了就叫一次 `settleBlank`**，
 * 再把「该记哪几天」逐天交给写口（写口＝装配侧；本件不碰盘、不取钟、不调模型）。
 *
 * ## 没材料就不跑（不编、不猜）
 * 两条通知缺 `at`／同刻／条数不对 ⇒ `settleBlank` 真抛（不按到达顺序、不按 0 顶）。
 * 写口写入失败 ⇒ 逐条进读数（`recorded[]` 里 `written:false` ＋ reason），不假装写了。
 *
 * ## 产物
 * - 写自己片区 `blank`（一条 `patch`）：两条通知、这次结算的跨度／指纹／**按天记录的笔数**；
 * - **不发 `emits`**：旧补演会发 `world.sleep`／`world.wake`（那是「补演出来的作息事件」）——
 *   现在不补演，这两条信号只由**真实世界事件**发（`core/absence/action.ts:SCHEDULE_SIGNALS` 仍是它们的名字）。
 *
 * ## 不做什么
 * 不读钟、不调模型、不写 `turns/`／`memory.json`（写口是注入的）、不设阈值
 * （5 天在数据件 `lifecycle-params.json:blankGapCoarsenDays`，只作读数）。
 */
import { BLANK_AT_KEY, BLANK_SIGNALS, settleBlank, type BlankSettlement } from '../absence/blank-settle.js';
import type { LifecycleParams } from '../hibernate.js';
import type { Patch, RegisteredModule } from '../main.js';

/** 本模块的片区名（＝模块 id）。 */
export const BLANK_MODULE_ID = 'blank';
/** 片区数据 schema。 */
export const BLANK_STATE_SCHEMA = 'blank/v1';

/** 两条通知的 `id`（**同值**由 `core/absence/blank-settle.ts:BLANK_SIGNALS` 给，本件不另写一份字面）。 */
export const BLANK_ON = [BLANK_SIGNALS.begin, BLANK_SIGNALS.end] as const;

/**
 * 〔TASK-ABSENCE-DAY-COLLAPSE〕**零事件日扫描的回执**（写口给的；本件只搬，不解释）。
 * 判定是「整日历日零事件」，合并由 `core/absence/day.ts` 做；写口在 `adapters/absence-day-wire.ts`。
 */
export interface AbsenceScanReceipt {
  readonly judged: number;
  readonly absentDays: number;
  readonly spans: readonly { readonly id: string; readonly from: string; readonly to: string; readonly days: number; readonly landed: 'added' | 'exists' }[];
  readonly gaps: readonly string[];
}

/** 一次结算的读数（片区里那份；只搬 `settleBlank` 的产出与写口回执，不加工）。 */
export interface BlankSettlementReading {
  readonly fingerprint: string;
  readonly mode: '空窗';
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
  readonly days: number;
  readonly thresholdDays: number;
  readonly notes: readonly string[];
  /** 这次结算窗口里判过的整天数 ／ 其中零事件的天数（扫描回执）。 */
  readonly judgedDays: number;
  readonly absentDays: number;
  /** 合并后写出的记录（写口回执原文）。 */
  readonly spans: AbsenceScanReceipt['spans'];
}

/** 片区数据（两条通知的攒法 ＋ 最近一次结算）。 */
export interface BlankPartitionData {
  readonly schema: typeof BLANK_STATE_SCHEMA;
  readonly pending: { readonly begin: number | null; readonly end: number | null };
  readonly arrival: readonly string[];
  readonly received: number;
  readonly lastSettlement: BlankSettlementReading | null;
  readonly skipped: { readonly reason: string; readonly gaps: readonly string[] } | null;
}

/** 注入面。 */
export interface BlankModuleDeps {
  /** 生命周期参数（`core/hibernate.ts:loadLifecycleParams()` 的产出；`blankGapCoarsenDays`／`daySeconds` 在里面）。**必给**。 */
  readonly params: LifecycleParams;
  /** 写口：**零事件日扫描＋连续合并**（产品实现＝`adapters/blank-wire.ts` → `absence-day-wire.scanAbsenceDays`）。**必给**。 */
  readonly scanAbsence: (window: { readonly from: number; readonly to: number }) => AbsenceScanReceipt;
}

/** 一条通知的载荷时刻（缺／非整数 ⇒ 退回信号时刻；与 `blank.ts:blankAtOf` 同一口径，本件不另定）。 */
function atOfNotification(signal: { readonly id: string; readonly payload: Readonly<Record<string, unknown>> }, fallback: number): number {
  const raw = signal.payload[BLANK_AT_KEY];
  if (typeof raw === 'number' && Number.isFinite(raw) && Number.isInteger(raw)) return raw;
  // 载荷没给合法 `at`：退回信号自己的时刻（`trace.at`，也是触发器给的数）——这是**如实**的次优，
  // 不是编一个时刻：信号时刻就是那条通知被发出／入队的时刻，片区里会记下「用的是哪一个」。
  return fallback;
}

/** `settleBlank` 的产出 ⇒ 片区读数（只搬）。 */
function readingOf(settlement: BlankSettlement, scan: AbsenceScanReceipt): BlankSettlementReading {
  return {
    fingerprint: settlement.fingerprint,
    mode: settlement.gap.mode,
    from: settlement.gap.from,
    to: settlement.gap.to,
    seconds: settlement.gap.seconds,
    days: settlement.gap.days,
    thresholdDays: settlement.gap.thresholdDays,
    notes: [...settlement.notes, settlement.gap.reason, '缺勤判定＝整日历日零事件；连续多日合并成一条（TASK-ABSENCE-DAY-COLLAPSE）'],
    judgedDays: scan.judged,
    absentDays: scan.absentDays,
    spans: scan.spans,
  };
}

/** 片区空态（没有历史）。 */
export const EMPTY_BLANK_DATA: BlankPartitionData = Object.freeze({
  schema: BLANK_STATE_SCHEMA,
  pending: { begin: null, end: null },
  arrival: [],
  received: 0,
  lastSettlement: null,
  skipped: null,
});

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 片区数据读回（坏形状 ⇒ 从空态起，不猜）。 */
export function readBlankData(raw: Readonly<Record<string, unknown>> | null): BlankPartitionData {
  if (!isObj(raw)) return EMPTY_BLANK_DATA;
  const pending = isObj(raw['pending']) ? raw['pending'] : {};
  return {
    schema: BLANK_STATE_SCHEMA,
    pending: {
      begin: Number.isFinite(pending['begin']) ? (pending['begin'] as number) : null,
      end: Number.isFinite(pending['end']) ? (pending['end'] as number) : null,
    },
    arrival: Array.isArray(raw['arrival']) ? (raw['arrival'] as readonly unknown[]).filter((row): row is string => typeof row === 'string') : [],
    lastSettlement: (raw['lastSettlement'] ?? null) as BlankSettlementReading | null,
    skipped: (raw['skipped'] ?? null) as BlankPartitionData['skipped'],
    received: typeof raw['received'] === 'number' && Number.isFinite(raw['received']) ? raw['received'] : 0,
  };
}

/**
 * **造空白结算模块**（登记进 main 的 `specs`：`on:['world.blank.begin','world.blank.end']`）。
 * @throws 缺 `params`／`recordDay`（建库当场抛，不带半套登记跑）
 */
export function createBlankModule(deps: BlankModuleDeps): RegisteredModule {
  if (typeof deps.scanAbsence !== 'function') throw new Error('[blank] 缺注入 scanAbsence（零事件日判定＋连续合并写到哪：装配侧给写口）');
  if (deps.params === undefined || typeof deps.params !== 'object') throw new Error('[blank] 缺注入 params（lifecycle-params：daySeconds／5 天阈值在那里）');
  return {
    id: BLANK_MODULE_ID,
    on: [...BLANK_ON],
    requires: ['signal.payload.at', 'signal.trace.at'],
    provides: [`cache:${BLANK_MODULE_ID}.lastSettlement`],
    handle({ signal, cache }) {
      const prior = readBlankData(cache.read(BLANK_MODULE_ID));
      const at = atOfNotification(signal, signal.trace.at);
      const isBegin = signal.id === BLANK_SIGNALS.begin;
      const pending = isBegin ? { begin: at, end: prior.pending.end } : { begin: prior.pending.begin, end: at };
      const arrival = [...prior.arrival, `${signal.id}@${String(at)}`].slice(-4);
      const patch = (data: BlankPartitionData): { readonly patch: readonly Patch[] } =>
        ({ patch: [{ owner: BLANK_MODULE_ID, data: data as unknown as Readonly<Record<string, unknown>> }] });

      if (pending.begin === null || pending.end === null) {
        // 只有一条：攒着，等另一条（不猜跨度、不拿信号时刻顶另一侧）。
        return patch({ ...prior, schema: BLANK_STATE_SCHEMA, pending, arrival, received: prior.received + 1, skipped: null });
      }

      // 同一对通知不重复结算（幂等：重放／重复 app.open 不会把同一段空窗记两遍）。
      const from = Math.min(pending.begin, pending.end);
      const to = Math.max(pending.begin, pending.end);
      if (prior.lastSettlement !== null && prior.lastSettlement.from === from && prior.lastSettlement.to === to) {
        return patch({
          ...prior,
          schema: BLANK_STATE_SCHEMA,
          pending,
          arrival,
          received: prior.received + 1,
          skipped: { reason: `同一对通知已结算过（from=${String(from)}／to=${String(to)}，指纹 ${prior.lastSettlement.fingerprint}）⇒ 不重复记账`, gaps: [] },
        });
      }

      try {
        const settlement = settleBlank({ notifications: [
          { id: BLANK_SIGNALS.begin, payload: { [BLANK_AT_KEY]: pending.begin } },
          { id: BLANK_SIGNALS.end, payload: { [BLANK_AT_KEY]: pending.end } },
        ], params: deps.params });
        /* 〔TASK-ABSENCE-DAY-COLLAPSE〕不再逐天写：按「整日历日零事件」判，连续多日合并成一条。 */
        const scan = deps.scanAbsence({ from: settlement.gap.from, to: settlement.gap.to });
        return patch({
          ...prior,
          schema: BLANK_STATE_SCHEMA,
          pending,
          arrival,
          received: prior.received + 1,
          lastSettlement: readingOf(settlement, scan),
          skipped: null,
        });
      } catch (error) {
        // 通知坏（缺时刻／同刻）⇒ 如实记 skipped，不抛穿这一拍（下一对通知照旧能结算）。
        return patch({
          ...prior,
          schema: BLANK_STATE_SCHEMA,
          pending,
          arrival,
          received: prior.received + 1,
          skipped: { reason: `空窗结算失败：${error instanceof Error ? error.message : String(error)}`, gaps: [] },
        });
      }
    },
  };
}
