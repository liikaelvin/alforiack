/**
 * adapters/ui-api-wired-bridge-types.ts —— 建桥的公开形状（入口模块规格／桥配置／报文／桥对象）。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：只有类型（无运行期代码）；`createSignalBridge` 的配置与
 * 生命周期路由的报文形状都在这里，字段与注释与原文逐字相同。
 */

import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { Signal, SignalId } from '../core/events.js';
import type { DialogueCompose, WiredMain } from '../core/main.js';
import type { DueSettlement } from '../core/modules/due-settlement.js';
import type { IdleSpeechFrame } from '../core/idle/prompt.js';
import type { BlankWiringConfig } from './blank-wire.js';
import type { SettlementInjectionReadout } from './ui-api-wired-constants.js';
import type { ExternalEvent } from './ui-api-wired-events.js';
import type { SelfActInjection, SelfActWiringReadout } from './ui-api-wired-self-act.js';
/** 入口自己的模块（`p2` 只用到 `id`／`on`／`run` 三样；`requires`／`provides` 空桩＝如实「还没声明」）。 */
export interface SignalModuleSpec {
  readonly id: string;
  readonly on: readonly SignalId[];
  readonly run: (context: SignalModuleContext) => Promise<Record<string, unknown>> | Record<string, unknown>;
  /**
   * 〔量速·一轮算三遍的修法〕**这条承载信号到底该不该跑本模块**。
   * 分派按**承载信号**（`turn.open`）挂：心跳 tick／自主行动也走 `turn.open`，
   * 不分青红皂白就跑 ⇒ 一条用户消息会把整轮算 2–3 遍（实测 25s 里有 18s 花在重复计算上）。
   * 给了 `matches` 且为 `false` ⇒ 本模块这一拍**什么都不做**（不写片区、不出话）。
   */
  readonly matches?: (signal: Signal) => boolean;
}

/**
 * 〔turn.post〕**模块能用的写口**（装配侧给，永远指向同一个 `main.io`）。
 *
 * 为什么要有这一格：整理那一拍要把「边界标记／缺口」落回断面，而落盘只许走**一处**
 * （`main.io.writeText('snapshot', …)`，`WRITE_ACTIONS` 仍恰 5 条）。模块自己拿不到 `main.io`
 * （`main.io` 在 `createSignalBridge` 里建好），故由装配侧在这一格里交给它——与
 * `heartbeat-beat` 的 `ports.writeText` 是同一种后接手法（内存里转交，不新开写入口）。
 */
export interface SignalModulePorts {
  /** 断面写口（`main.io.writeText('snapshot', …)`；`.tmp`→`rename`→回读校验仍是那一套）。 */
  readonly writeSnapshot: (path: string, text: string) => { readonly chars: number };
  /**
   * 〔双泵·单写者〕**后台边界写口**（`main.io.writeText('state', <边界件>, …)`）。
   *
   * 为什么后台不写断面：断面**只有前台一个写者**（`docs/plan-call-chain.md` v2 §2.2 第 3 条）。
   * 后台整理把「边界＋缺口」写进自己的 `state/tidy-boundary.json`；前台下一轮开头读它，
   * 并进那一轮**唯一一次** snapshot 写。写口仍是 `main.io`（不新开第二条写盘），`WRITE_ACTIONS` 不变。
   */
  readonly writeTidyBoundary: (text: string) => { readonly chars: number };
  /**
   * 〔creed.post〕**信念链待处理标记的写口**（`main.io.writeText('state', state/creed-pending.json, …)`）。
   *
   * 与 `writeTidyBoundary` 同一种后接手法（内存里转交，**不新开写入口**、`WRITE_ACTIONS` 仍恰 5 条）：
   * 整理那一拍写「哪些桩待跑」，creed 拍跑完一个桩就把它从 `pending` 挪进 `done`。
   */
  readonly writeCreedPending: (text: string) => { readonly chars: number };
}

/** 模块 `run` 的上下文（`now`＝本拍 main 的 `roundAt`；`ports` 见 {@link SignalModulePorts}）。 */
export interface SignalModuleContext {
  readonly signal: Signal;
  readonly now: number;
  /** 写口（装配侧给；没接上（直连 `createWiredMain` 的自跑）⇒ 缺席，模块须如实抛，不静默跳过）。 */
  readonly ports?: SignalModulePorts;
}

export interface SignalBridgeConfig {
  readonly clock: ClockSource;
  readonly log: (line: string) => void;
  /**
   * 入口自己的模块（例：`turn`）——作为 `createWiredMain` 的 `triggers.extra` 登记
   * （**不再**在装配外面另起一份分派表）。不给 ⇒ 这条信号上只有触发器批那几个模块。
   */
  readonly module?: SignalModuleSpec;
  /**
   * 〔turn.post〕除 `module` 之外**还要在同一条桥上登记的**入口模块（例：整理那一拍的 `turn.post`）。
   * 与 `module` 同一个登记处（`triggers.extra`），不是第二张分派表。
   *
   * ⚠️ 〔双泵·v2〕登记≠开跑：整理不再由本桥的 `run()` 抽干，而由入口在 `/turn` **返回之后**
   * 调 `startBackgroundPostTurn(...)`（后台队列 ＋ `setImmediate`，不 await）。v1 的
   * `postTurn?: boolean`（开跑前 `await` 一拍卖整理）已删——那正是「用户替上一轮买单」的成因。
   */
  readonly modules?: readonly SignalModuleSpec[];
  /**
   * 世界消息的**出话体**（`world.said` 的 `dialogue` 模块用它；与 `user.said` 那条链**同一个实现**）。
   * 不给 ⇒ 建库时由 `createWiredMain` 当场抛（点名缺什么，不静默半接线）。
   */
  readonly dialogue: DialogueCompose;
  /**
   * 世界消息进对话链时**宿主给的绝对截止时刻**（epoch 秒）——转给 `hibernate` 的两条世界提示。
   * 不给 ⇒ 那一条 emit 不带该键，对话链按「缺截止时刻」如实报错（本层不自造预算）。
   */
  readonly worldDeadlineEpochSeconds?: number;
  /** 缓存根（缺省＝`MAIN_CACHE_ROOT`）；同时交代给 `createMain` 的过期清理根（同一目录）。 */
  readonly cacheRoot?: string;
  readonly cursorFile?: string;
  /** 泵完之后另外**读回哪几个片区**（例：`['dialogue']`）——读数进 `BridgeRun.readouts`，不塞进 `data`。 */
  readonly readouts?: readonly string[];
  /**
   * `R3`：自主行动的来源（缺省＝按真实数据件装：`buildSelfActWiring({})`）。
   * 显式给 `false` ＝**明确关掉**（接线读数写「调用方显式关掉」，不再是产品默认）。
   */
  readonly selfAct?: SelfActInjection | false;
  /**
   * `S2`：**到期结算账本根**（装配侧缺省＝`PRODUCT_SETTLEMENT_ROOT`；模块侧无缺省，缺 `root` 即抛）。
   * 自跑／仪器指到临时目录；产品用 `PRODUCT_SETTLEMENT_ROOT`。
   */
  readonly settlementRoot?: string;
  /**
   * `S2`：日历定时的**周起始**（0＝周日 … 6＝周六）——**由宿主给**（`/app/open?weekStartDay=…`）。
   * 本层与数据件都**没有**这个值的登记 ⇒ 不给就不调 `jobs.timer`，读数里点名叫宿主补（不发明周起始）。
   */
  readonly weekStartDay?: number;
  /**
   * `S2`：潜意识状态文件（`erosion` runner 的落点；缺省＝`core/subconscious/product-wire.ts` 的产品路径）。
   * **只给自跑／门禁／仪器换路径**：把它们指到 `_tmp/**`，跑测试就不会碰真实 `app/runtime/subconscious/state.json`。
   */
  readonly subconsciousFile?: string;
  /**
   * 〔H42·V4〕**心跳档一拍的注入**（只给 `GET /heartbeat` 那条桥）。
   * - 给了 ⇒ 这条桥的 `s14.time` 监听者是**实现体**（`core/modules/heartbeat-beat.ts:createHeartbeatBeatSpec`）：
   *   结算 → 判断 → 有 `proactive_cross` 才开口 → 甲案交付 → 断面经 `main.io.writeText('snapshot', …)` 写回；
   *   端口（结算／开口／队列／交付／写口）由本层装，人设／模型／路径由这一格给。
   * - 不给 ⇒ 仍是 `timeStepModule()` 的 `status='unimplemented'` 回执（口径不变；`/tick` 那条桥就是这一态）。
   * `llm`／`persona` 只在「真开口」那一刻被用到；缺 ⇒ 那一支**如实不开口**（不代人设、不编一句）。
   */
  readonly heartbeat?: {
    readonly llm?: Llm;
    readonly persona?: () => string;
    readonly snapshotFile?: string;
    readonly refreshConfigFile?: string;
    readonly heartbeatConfigFile?: string;
    readonly memoryFile?: string;
    readonly display?: (line: string) => void;
  };
  /**
   * 〔B-29 ③〕**空闲循环的三个端口**（可选；缺 `ask` ⇒ 模块如实记 `status:'skipped'`＋「模型口未注入」）：
   * - `ask`：一次模型调用（"那一格"正文 ⇒ 她的回话）；
   * - `speech`：把"那一格"装回**总提示词**（现成实现＝`core/idle/prompt.ts:idleSpeechFactoryOf`；
   *   它的材料来自说话段那一份，装配归 B-28 的后续单 ⇒ 本层**不自造**一份提示词骨架）；
   * - `materials`：迭代 1 的回顾材料（缺省＝`adapters/idle-wire.ts:readIdleReviewBlocks()` 的三块）。
   * 写盘口（轮档／日记／查期待）**本层给**：全走既有写口（`writeIdleMessages`／`writeIdleDiary`／
   * `lookupIdleExpectations`），不新增写入口。
   */
  readonly idle?: {
    readonly ask?: (prompt: string, speech?: IdleSpeechFrame, at?: number) => Promise<string> | string;
    readonly speech?: (cell: string, index: number) => IdleSpeechFrame;
    readonly materials?: () => string | null;
    /** 轮档落点（缺省＝产品轮档目录）；「她说的话」写这里（`origin:'idle'`）。 */
    readonly turnsDir?: string;
    /** 记忆库落点（缺省＝产品记忆库）；日记走既有日记写口。 */
    readonly memoryFile?: string;
    /** 日记目录（缺省＝产品日记目录）。 */
    readonly diaryDir?: string;
    /** 认知层文件（缺省＝`app/runtime/cognition.json`）；回顾材料用。 */
    readonly cognitionFile?: string;
    /**
     * **已废止**〔B-33〕：迭代上限不再可注入——所有者 `DECISIONS #70⑤` 逐字「有几个候选行为就问几次」，
     * 上限＝候选数（`core/idle/behaviors.ts:behaviorCapOf`）。留这一格只为旧调用方编译得过；传了也不读。
     */
    readonly maxIterations?: number;
  };
  /**
   * 〔B-29 ⑤〕**空白结算的材料覆盖**（只给判据／自跑；产品路径不传 ⇒ 从断面与数据件严格读，
   * 缺哪一路就记 `skipped` 并点名，见 `adapters/blank-wire.ts`）。
   */
  readonly blank?: BlankWiringConfig;
  /** 〔B-29〕检查单轨迹的落点（缺省＝`app/runtime/trace/checklist.jsonl`；自跑指到 `_tmp/**`）。 */
  readonly checklistTraceFile?: string;
  /** 〔B-29〕逐步 trace 的读点（缺省＝`core/trace/step-trace.ts:STEP_TRACE_FILE`；自跑与上一条同根）。 */
  readonly stepTraceFile?: string;
}

/** 泵完之后的一条处理读数（来自 `PumpReport.processed`）。 */
export interface BridgeStep {
  readonly seq: number;
  readonly id: string;
  readonly modules: readonly string[];
  readonly wrote: number;
  readonly emits: readonly string[];
}

/** 一次「翻译→入队→泵」的读数：`data`＝`module` 那个片区的最新条目；`readouts`＝另外点名的片区。 */
export interface BridgeRun {
  readonly event: string;
  readonly signal: string | null;
  readonly seq: number | null;
  readonly steps: readonly BridgeStep[];
  /**
   * 〔turn.post · v1 遗留形状〕**恒为空数组**：v1 时是「进桥前先 `await` 一拍卖掉上一轮排下的整理」的读数；
   * v2 已把整理挪到 **`/turn` 返回之后**的后台泵（`startBackgroundPostTurn`）⇒ 本拍不再有整理信号。
   * 字段保留只为报文形状不突变（页面／脚本读它读到的是「这一拍没有整理」）。
   */
  readonly postSteps?: readonly BridgeStep[];
  /** 〔turn.post · v1 遗留形状〕**恒为 `null`**（理由同上一条：整理不在本拍）。 */
  readonly postError?: string | null;
  readonly data: Record<string, unknown> | null;
  readonly readouts: Readonly<Record<string, Record<string, unknown> | null>>;
  readonly error: string | null;
  /**
   * `S2`：**本次的到期结算读数**（每条信号处理之前跑的那一次）——跨过几天、五个 runner 各写了什么、
   * `jobs.timer`（日历档）／`jobs.beat`（心跳档）的调用与收据。不塞进 `data`（它不是某个模块的片区）。
   */
  readonly settlement: {
    readonly crossedDays: readonly string[];
    readonly steps: readonly { readonly runner: string; readonly status: string; readonly ms: number; readonly reason: string; readonly gaps: readonly string[] }[];
    readonly drivers: readonly { readonly driver: string; readonly status: string; readonly calls: readonly string[]; readonly receipts: readonly string[]; readonly reason: string }[];
    readonly error: string | null;
  } | null;
}

export interface SignalBridge {
  /** 这一次运行真正在用的装配（`createWiredMain` 的产物，含 `wiring()` 接线表）。 */
  readonly main: WiredMain;
  /** `R3`：自主行动这一路的接线读数（挂没挂、为什么）——随三条生命周期路由的 `wiring` 块回交。 */
  readonly selfAct: SelfActWiringReadout;
  /** `S2`：到期结算的装配体（`jobRunners` 非空；`state()`／`lastRun()` 是账本读数）。 */
  readonly settlement: DueSettlement;
  /** 〔H35·F2〕九格注入的来源读数（每格的值从哪来；缺格时这里根本到不了——建桥就抛了）。 */
  readonly settlementWiring: readonly SettlementInjectionReadout[];
  readonly run: (request: { readonly event: ExternalEvent; readonly payload?: Readonly<Record<string, unknown>> }) => Promise<BridgeRun>;
}
