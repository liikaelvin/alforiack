/**
 * core/modules/blank.ts —— **空白结算的处理器**（`world.blank.begin` / `world.blank.end`）〔B-29 ⑤⑥〕
 *
 * ## 它在主链上的位置（所有者方案逐字）
 * ```
 * ④ 空白通知：app.open 入队前 ⇒ 读 lastSeenAt(t1) 与 now(t2) ⇒ 各发一条 world.blank.begin/end   ← core/main.ts:trigger
 * ⑤ 补演：settleBlank 注册成 world.blank.* 的处理器                                          ← 本件
 * ⑥ 内容闸：⑤ 接上后自动生效（noop 不写盘）                                                  ← core/catchup/**
 * ```
 * 本件只做两件事：**攒两条通知**（各自带着自己的 `at`）→ **两条齐了就叫一次 `settleBlank`**。
 * 判时长、判补演／冬眠、内容闸、闭式连续量全在既有件 `core/catchup/**`：本件**不重算、不发明**。
 *
 * ## 判时长只读载荷（`DECISIONS #60`）
 * 两条通知的到达顺序不参与任何判定：本件把两个 `at` 原样交给 `settleBlank`（它按 `at` 排序取差）。
 * 到达顺序只写进片区读数（`arrival`），供人看。
 *
 * ## 没材料就不跑（不编、不猜）
 * `settleBlank` 要一份 **t1 时刻的 `CatchUpState`**（作息区间／期待账本／情绪衰减输入／遗忘三参／觉醒惯性）；
 * 这些由**装配注入**的 `stateOf()` 提供（产品实现见 `adapters/blank-wire.ts`：从断面与数据件严格读，
 * 缺哪一路就回 `gaps`）。`gaps` 非空 ⇒ 本件记一条 `skipped`（点名叫缺什么），**不拿 0 顶、不跳过不记账**。
 *
 * ## 产物
 * - 写自己片区 `blank`（一条 `patch`）：两条通知、这次结算的跨度／结局／内容闸计数／逐行动作（含跳过理由）；
 * - **`emits`**：`settleBlank` 里过闸且真执行、且既有处理器给出信号名的那几行（`world.sleep`／`world.wake`）
 *   由本件**交给 main 追加队尾**——它们是「世界侧那两条作息事件」的既有名字（`core/absence/action.ts:SCHEDULE_SIGNALS`），
 *   本件不新造信号、不自己发。⑦ 的处理器（`core/modules/schedule-action.ts`）接住它们并落动作留痕。
 *
 * ## 不做什么
 * 不读钟（`at` 全从载荷／信号上来）、不调模型、不写 `turns/`、不写 `memory.json`、不设阈值
 * （5 天在数据件 `lifecycle-params.json:blankGapCoarsenDays`，由装配读好交给 `settleBlank`）。
 */
import { BLANK_AT_KEY, BLANK_SIGNALS, settleBlank, type BlankSettlement } from '../catchup/blank.js';
import type { CatchUpState, CatchUpResult } from '../catchup/types.js';
import type { LifecycleParams } from '../hibernate.js';
import type { EmitRequest, Patch, RegisteredModule } from '../main.js';

/** 本模块的片区名（＝模块 id）。 */
export const BLANK_MODULE_ID = 'blank';
/** 片区数据 schema。 */
export const BLANK_STATE_SCHEMA = 'blank/v1';

/** 两条通知的 `id`（**同值**由 `core/catchup/blank.ts:BLANK_SIGNALS` 给，本件不另写一份字面）。 */
export const BLANK_ON = [BLANK_SIGNALS.begin, BLANK_SIGNALS.end] as const;

/** `stateOf()` 的回执：给得出就 `state`，给不出就逐条 `gaps`（**不拿 0 顶**）。 */
export interface BlankStateReading {
  /** t1 时刻的补演状态；`null`＝材料不足（不跑，`gaps` 点名缺什么）。 */
  readonly state: CatchUpState | null;
  readonly gaps: readonly string[];
}

/** 一次结算的读数（片区里那份；只搬 `settleBlank` 的产出，不加工）。 */
export interface BlankSettlementReading {
  readonly fingerprint: string;
  readonly mode: '补演' | '冬眠';
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
  readonly days: number;
  readonly thresholdDays: number;
  readonly notes: readonly string[];
  /** 内容闸计数（`补演` 有；`冬眠` 时为 `null`——粗化结算不过逐时刻的闸）。 */
  readonly gate: null | { readonly executed: number; readonly noop: number; readonly tidyCount: number; readonly noopRows: number };
  /** 逐行动作（含跳过理由与闸结论）。 */
  readonly actions: readonly { readonly at: number; readonly kind: string; readonly gate: string; readonly applied: boolean; readonly signal: string | null; readonly detail: string }[];
  /** 冬眠分支的合并动作数（`补演` 时 `null`）。 */
  readonly mergedActions: number | null;
}

/** 片区数据（一条 patch 的 `data`）。 */
export interface BlankPartitionData {
  readonly schema: typeof BLANK_STATE_SCHEMA;
  /** 最近收到的两条通知各自的时间戳（`null`＝这一侧还没收到）。 */
  readonly pending: { readonly begin: number | null; readonly end: number | null };
  /** 到达顺序（只作留档，不参与判定）。 */
  readonly arrival: readonly string[];
  /** 最近一次结算（`null`＝两条还没齐）。 */
  readonly lastSettlement: BlankSettlementReading | null;
  /** 这一拍为什么没结算（`null`＝结算了）。 */
  readonly skipped: { readonly reason: string; readonly gaps: readonly string[] } | null;
  /** 累计读到的通知条数（读数用）。 */
  readonly received: number;
}

/** 注入面：`params`（数据件读好）＋ `stateOf`（t1 时刻的样子；产品实现见 `adapters/blank-wire.ts`）。 */
export interface BlankModuleDeps {
  /** 生命周期参数（`core/hibernate.ts:loadLifecycleParams()` 的产出；`blankGapCoarsenDays` 在里面）。**必给**。 */
  readonly params: LifecycleParams;
  /** t1 时刻的补演状态；给不出 ⇒ 回 `{state:null, gaps}`（本件记 `skipped`，不猜）。**必给**。 */
  readonly stateOf: () => BlankStateReading;
}

/** 一条通知的载荷时刻（缺／非整数 ⇒ 抛；与 `blank.ts:blankAtOf` 同一口径，本件不另定）。 */
function atOfNotification(signal: { readonly id: string; readonly payload: Readonly<Record<string, unknown>> }, fallback: number): number {
  const raw = signal.payload[BLANK_AT_KEY];
  if (typeof raw === 'number' && Number.isFinite(raw) && Number.isInteger(raw)) return raw;
  // 载荷没给合法 `at`：退回信号自己的时刻（`trace.at`，也是触发器给的数）——这是**如实**的次优，
  // 不是编一个时刻：信号时刻就是那条通知被发出／入队的时刻，片区里会记下「用的是哪一个」。
  return fallback;
}

/** `settleBlank` 的产出 ⇒ 片区读数（只搬）。 */
function readingOf(settlement: BlankSettlement): BlankSettlementReading {
  const catchup: CatchUpResult | null = settlement.catchup;
  const actions = catchup === null
    ? (settlement.coarsened === null ? [] : settlement.coarsened.mergedActions.map((row) => ({
      at: row.at,
      kind: row.kind,
      gate: '（冬眠不逐段过闸）',
      applied: true,
      signal: null as string | null,
      detail: row.detail,
    })))
    : catchup.actions.map((row) => ({
      at: row.at,
      kind: row.kind,
      gate: row.gate,
      applied: row.outcome.applied,
      signal: row.outcome.signal,
      detail: row.outcome.detail,
    }));
  return {
    fingerprint: settlement.fingerprint,
    mode: settlement.gap.mode,
    from: settlement.gap.from,
    to: settlement.gap.to,
    seconds: settlement.gap.seconds,
    days: settlement.gap.days,
    thresholdDays: settlement.gap.thresholdDays,
    notes: [...settlement.notes, settlement.gap.reason],
    gate: catchup === null
      ? null
      : { executed: catchup.gate.executed, noop: catchup.gate.noop, tidyCount: catchup.gate.tidyCount, noopRows: catchup.gate.noopRows.length },
    actions,
    mergedActions: settlement.coarsened === null ? null : settlement.coarsened.mergedActions.length,
  };
}

/** 片区空态（没有历史）。 */
export const EMPTY_BLANK_DATA: BlankPartitionData = {
  schema: BLANK_STATE_SCHEMA,
  pending: { begin: null, end: null },
  arrival: [],
  lastSettlement: null,
  skipped: null,
  received: 0,
};

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读片区（坏形状 ⇒ 抛：不静默从空态起——那会把上一对通知丢了）。 */
export function readBlankData(raw: Readonly<Record<string, unknown>> | null): BlankPartitionData {
  if (raw === null) return EMPTY_BLANK_DATA;
  if (raw['schema'] !== BLANK_STATE_SCHEMA) throw new Error(`[blank] 片区 schema 不符：${JSON.stringify(raw['schema'])}（期望 ${BLANK_STATE_SCHEMA}）`);
  const pending = isObj(raw['pending']) ? raw['pending'] : {};
  const epochOrNull = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
  return {
    schema: BLANK_STATE_SCHEMA,
    pending: { begin: epochOrNull(pending['begin']), end: epochOrNull(pending['end']) },
    arrival: Array.isArray(raw['arrival']) ? (raw['arrival'] as readonly unknown[]).filter((row): row is string => typeof row === 'string') : [],
    lastSettlement: (raw['lastSettlement'] ?? null) as BlankSettlementReading | null,
    skipped: (raw['skipped'] ?? null) as BlankPartitionData['skipped'],
    received: typeof raw['received'] === 'number' && Number.isFinite(raw['received']) ? raw['received'] : 0,
  };
}

/**
 * **造空白结算模块**（登记进 main 的 `specs`：`on:['world.blank.begin','world.blank.end']`）。
 * @throws 缺 `params`／`stateOf`（建库当场抛，不带半套登记跑）
 */
export function createBlankModule(deps: BlankModuleDeps): RegisteredModule {
  if (typeof deps.stateOf !== 'function') throw new Error('[blank] 缺注入 stateOf（t1 时刻的补演状态从哪来：装配侧读断面与数据件）');
  if (deps.params === undefined || typeof deps.params !== 'object') throw new Error('[blank] 缺注入 params（lifecycle-params：5 天冬眠阈值在那里）');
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
      const patch = (data: BlankPartitionData, emits: readonly EmitRequest[] = []): { readonly patch: readonly Patch[]; readonly emits: readonly EmitRequest[] } =>
        ({ patch: [{ owner: BLANK_MODULE_ID, data: data as unknown as Readonly<Record<string, unknown>> }], emits });

      if (pending.begin === null || pending.end === null) {
        // 只有一条：攒着，等另一条（不猜跨度、不拿信号时刻顶另一侧）。
        return patch({ ...prior, schema: BLANK_STATE_SCHEMA, pending, arrival, received: prior.received + 1, skipped: null });
      }

      // 同一对通知不重复结算（幂等：重放／重复 app.open 不会把同一段空白补两遍、也不会重发作息事件）。
      const from = Math.min(pending.begin, pending.end);
      const to = Math.max(pending.begin, pending.end);
      if (prior.lastSettlement !== null && prior.lastSettlement.from === from && prior.lastSettlement.to === to) {
        return patch({
          ...prior,
          schema: BLANK_STATE_SCHEMA,
          pending,
          arrival,
          received: prior.received + 1,
          skipped: { reason: `同一对通知已结算过（from=${String(from)}／to=${String(to)}，指纹 ${prior.lastSettlement.fingerprint.slice(0, 16)}…）⇒ 不重复补演、不重发作息事件`, gaps: [] },
        });
      }

      const reading = deps.stateOf();
      if (reading.state === null) {
        return patch({
          ...prior,
          schema: BLANK_STATE_SCHEMA,
          pending,
          arrival,
          received: prior.received + 1,
          skipped: {
            reason: '补演材料不足 ⇒ 不调 settleBlank（不拿 0 顶、不按 24 小时猜作息）：缺什么见 gaps',
            gaps: [...reading.gaps],
          },
        });
      }

      const settlement = settleBlank({
        notifications: [
          { id: BLANK_SIGNALS.begin, payload: { [BLANK_AT_KEY]: pending.begin } },
          { id: BLANK_SIGNALS.end, payload: { [BLANK_AT_KEY]: pending.end } },
        ],
        state: reading.state,
        params: deps.params,
      });
      const lastSettlement = readingOf(settlement);
      // ⑦ 的世界侧作息事件：只把「过闸且真执行」的那几行交出去（信号名由既有处理器给，本件不造名）。
      const emits: EmitRequest[] = settlement.catchup === null
        ? []
        : settlement.catchup.actions
          .filter((row) => row.gate === 'executed' && row.outcome.applied && row.outcome.signal !== null)
          .map((row) => ({
            id: row.outcome.signal as string,
            trigger: `blank:${String(row.kind)}`,
            payload: { [BLANK_AT_KEY]: row.at, blankKey: settlement.fingerprint, blankKind: row.kind },
          }));
      return patch({
        ...prior,
        schema: BLANK_STATE_SCHEMA,
        pending,
        arrival,
        received: prior.received + 1,
        lastSettlement,
        skipped: null,
      }, emits);
    },
  };
}
