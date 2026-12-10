/**
 * core/modules/heartbeat-beat.ts —— **心跳档的一拍（beat）作为 `main` 的模块**（H42·V4）
 *
 * ## 为什么有这个文件
 * 审计（`h39-A.md:16-19`）点名 `GET /heartbeat` 是「**第三条不经过 main 的入口**」：`adapters/ui-api-heartbeat.ts`
 * 自己 `settleAtEntry` → `writeSnapshot`，整跳无 `seq`、不 `pump`；H39 只把它**登记**成常量
 * （`adapters/ui-api-all.ts:SECOND_EXECUTOR_ROUTES`）⇒ 登记不等于收归（`h39-V.md:19`／`:45` 第 4 项）。
 *
 * 本件把这一拍**搬进 main 的模块层**：`s14.time` 的监听者不再只落一条 `status='unimplemented'` 回执
 * （`core/main.ts:timeStepModule`），而是**真跑一拍**。跑的位置决定了口径：
 * - **触发**：`/heartbeat` 只把请求翻成 `s14.time` 信号（`main.enqueue`），处理由 `pump()` 派发到本模块；
 * - **号**：这一拍在 `PumpReport.processed[].seq` 里看得见（无号的一拍＝没经过 main）；
 * - **落盘**：断面写回走 `writeSnapshot(..., ports.writeText)`，其中 `writeText` 由装配点接到
 *   `main.io.writeText('snapshot', …)`（与 `/turn` 的断面写同一实现、同一本 `io.entries()` 账）。
 *
 * ## 为什么算法不在这里（如实申报）
 * 结算（`core/refresh.ts:settle` 的区间事件回放）、开口生成（`adapters/proactive-open.ts`）、
 * 队列／交付（`adapters/entry-pipeline.ts`）是**库函数**，不是触发器：它们与 `core/modules/due-settlement.ts`
 * 用 `core/diary/**`／`core/memory/**` 是同一分工。本件只做**编排**（读载荷 → 结算 → 判断有无穿越 →
 * 开口 → 排队 → 交付 → 写回 → 交回执），库函数经 `HeartbeatBeatPorts` **由装配注入**。
 * 为什么用端口而不是 import：`app/scripts/check-layers.mjs` 不判「模块→适配层」，但判据 ★V4-3
 * （`grep -rn "^import .*from '.*adapters/" app/src/core/modules`）要求 **0 命中**；且模块层碰 `node:fs` 写口
 * 是既有铁律（`core/main.ts` 文件头）⇒ 本件不 import 任何 `adapters/**`，只认结构类型。
 *
 * ## 不做（边界）
 * - 不判「该不该跳」（可见性闸／间隔）——那是 `adapters/heartbeat-gate.ts` 的纯函数，仍留在入口；
 * - 不读钟：本拍的 `at` 由入口在**同一次**读钟后放进载荷（`payload.at`）；载荷没给才用 `pump` 的 `now`
 *   （`/tick` 这条旧入口就这样），两者都**只读一次**（A③ 同拍同源）；
 * - 不发明数值：阈值／间隔／日切全部来自被注入的库函数各自的既有来源。
 */
import type { Patch, Handler, TriggerModuleSpec } from '../main.js';
import type { ProactiveDecision } from '../proactive.js';
import type { RefreshEvent, RefreshState, SettleResult } from '../refresh.js';
import { writeSnapshot, type Snapshot } from '../snapshot.js';

/** 本模块的 id ＝缓存片区名（回执落 `app/runtime/cache/heartbeat-beat.json`）。 */
export const HEARTBEAT_BEAT_MODULE_ID = 'heartbeat-beat';

/** 入口结算的读数（结构与 `adapters/entry-pipeline.ts:EntrySettleRun` 逐格同形；此处只声明，不 import 适配层）。 */
export interface HeartbeatSettleRun {
  readonly before: Snapshot;
  readonly state: RefreshState;
  readonly settled: SettleResult;
  readonly decision: ProactiveDecision;
  readonly threshold: number | null;
  readonly open: boolean;
  readonly pending: readonly RefreshEvent[];
  readonly reason: string;
}

/** 「真开口」那一刻生成的一条（`adapters/proactive-open.ts:OpeningLine` 的同形）。 */
export interface HeartbeatOpeningLine {
  readonly at: number;
  readonly text: string;
  readonly memoryId?: string;
}

/** 队列里的一条（`adapters/entry-pipeline.ts:QueuedEvent` 的同形：事件 ＋ 可选的记忆来源）。 */
export type HeartbeatQueuedEvent = RefreshEvent & { readonly memoryId?: string };

/** 交付清单的一条（`adapters/entry-pipeline.ts:DeliveryItem` 的同形）。 */
export interface HeartbeatDeliveryItem {
  readonly at: number;
  readonly text: string;
  readonly memoryId: string | null;
}

/**
 * 一拍要的外部能力：**全部由装配点注入**（本件不 import `adapters/**`、不碰 `node:fs` 写口）。
 *
 * | 端口 | 来源（产品装配） | 为什么在这一格 |
 * |---|---|---|
 * | `settle` | `adapters/entry-pipeline.ts:settleAtEntry` | 入口结算（`core/refresh.ts:settle` ＋ `shouldInitiate`） |
 * | `open` | `adapters/heartbeat-tick.ts:openOnCross` | 唯一调模型处（有 `proactive_cross` 才走） |
 * | `queue`／`deliver`／`withState`／`clear` | `adapters/entry-pipeline.ts` 同名函数 | 甲案（不丢不并不改时间、交付后清空） |
 * | `writeText` | `main.io.writeText`（`kind='snapshot'`；后接引用） | 断面落盘与其余持久件共用同一原子写与同一本账 |
 * | `snapshotFile` | 装配配置的断面路径 | 本件不自定位文件 |
 */
export interface HeartbeatBeatPorts {
  readonly snapshotFile: string;
  readonly settle: (at: number) => HeartbeatSettleRun;
  readonly open: (run: HeartbeatSettleRun, at: number, deadline: number | null) => Promise<{ readonly lines: readonly HeartbeatOpeningLine[]; readonly note: string }>;
  readonly queue: (pending: readonly HeartbeatQueuedEvent[], lines: readonly HeartbeatOpeningLine[]) => readonly HeartbeatQueuedEvent[];
  readonly deliver: (queued: readonly HeartbeatQueuedEvent[]) => readonly HeartbeatDeliveryItem[];
  readonly withState: (snapshot: Snapshot, state: RefreshState) => Snapshot;
  readonly clear: (state: RefreshState) => RefreshState;
  readonly writeText: (path: string, text: string) => { readonly chars: number };
  readonly display?: (line: string) => void;
}

/** 载荷里的 `at`：入口若已为本拍读过钟就带上（同拍同源）；没给 ⇒ 用 `pump` 的 `now`。非数 ⇒ 抛（不补）。 */
const beatAtOf = (payload: Readonly<Record<string, unknown>>, now: number): number => {
  const raw = payload['at'];
  if (raw === undefined || raw === null) return now;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new Error(`心跳拍载荷的 at 不是有限数：${JSON.stringify(raw) ?? 'undefined'}（不补默认值）`);
  }
  return raw;
};

/** 载荷里的 `deadlineEpochSeconds`（开口那一路的截止时刻）：没给 ⇒ `null`（那一支如实说缺，不代填）。 */
const deadlineOfPayload = (payload: Readonly<Record<string, unknown>>): number | null => {
  const raw = payload['deadlineEpochSeconds'];
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new Error(`心跳拍载荷的 deadlineEpochSeconds 不是有限数：${JSON.stringify(raw) ?? 'undefined'}（不补默认值）`);
  }
  return raw;
};

/**
 * 造 `s14.time` 的**实现体**（`createWiredMain({ timeStep })` 登记它；不注入 ⇒ 仍走 `timeStepModule` 的
 * `unimplemented` 回执，见 `core/main.ts`）。
 *
 * 一拍：`settle` → 有 `proactive_cross` 才 `open` → `queue` → `deliver` → 有东西要落才 `writeSnapshot`。
 * **不吞错**：任何一步抛都往上抛，由 `pump` 折成 `stopped='error'`（游标不前进，入口据此 500 并点名）。
 */
export function createHeartbeatBeatSpec(ports: HeartbeatBeatPorts): TriggerModuleSpec {
  const handle: Handler = async ({ signal, now }) => {
    const at = beatAtOf(signal.payload, now);
    const deadline = deadlineOfPayload(signal.payload);
    const run = ports.settle(at);
    const crosses = run.settled.events.filter((event) => event.kind === 'proactive_cross');
    const opened = crosses.length === 0
      ? { lines: [] as readonly HeartbeatOpeningLine[], note: '无 proactive_cross ⇒ 不开口（结算／判断 0 次模型调用）' }
      : await ports.open(run, at, deadline);
    const queued = ports.queue(run.state.pendingEvents, opened.lines);
    const delivered = ports.deliver(queued);
    for (const item of delivered) ports.display?.(`${item.memoryId ?? '—'}｜${String(item.at)}｜${item.text}`);
    const wrote = run.settled.prepared || delivered.length > 0
      ? writeSnapshot(ports.withState(run.before, ports.clear({ ...run.state, pendingEvents: queued })), ports.snapshotFile, ports.writeText).path
      : null;
    const patch: Patch = {
      owner: HEARTBEAT_BEAT_MODULE_ID,
      data: {
        status: 'beat',
        at,
        signalSeq: signal.trace.seq,
        signalAt: signal.trace.at,
        settled: run.settled.reason,
        cross: crosses.length,
        delivered: delivered.map((item) => ({ at: item.at, text: item.text, memoryId: item.memoryId })),
        modelCalls: opened.lines.length,
        wrote,
        note: opened.note,
        reason: run.reason,
      },
    };
    return { patch: [patch], emits: [] };
  };
  return {
    id: HEARTBEAT_BEAT_MODULE_ID,
    on: ['s14.time'],
    requires: [],
    provides: [`cache:${HEARTBEAT_BEAT_MODULE_ID}`],
    handle,
  };
}
