/**
 * core/main-trigger-types.ts —— 触发器接线的**类型面**（模块 spec／接线读数）与带触发器的 `WiredMain` 口。
 */
import type { Signal, SignalId } from './events.js';
import type { Handler } from './main-contract.js';
import type { Main } from './main-types.js';
import type { AssemblyReport } from './main-assembly.js';
import type { JobReceipt } from './main-job-types.js';
import type { TriggerWiringKey } from './main-trigger-options.js';
import type { TriggerSignalId } from './main-trigger-signals.js';
import type { BeatInput, BeatResult, JobId, TimerInput, TimerResult } from './scheduler.js';

/**
 * 一个「按触发器名监听」的模块（形状同 `RegisteredModule`，但 `on[]` 里可以写**还没进清单**的名字）。
 * `id` 仍是它的缓存片区名（一个片区只有一个写手，这条不放宽）。
 */
export interface TriggerModuleSpec {
  readonly id: string;
  readonly on: readonly string[];
  readonly requires?: readonly string[];
  readonly provides?: readonly string[];
  readonly handle: Handler;
}

/** 接线读数的一行：这个模块听哪些名字、因此挂在哪些承载信号上。 */
export interface TriggerModuleReport {
  readonly id: string;
  /** 模块自己声明的监听名（触发器名或清单 id，原样）。 */
  readonly listens: readonly string[];
  /** 实际登记进分派表的承载信号（现在是折后的 id；清单收录同名后＝同名）。 */
  readonly carriers: readonly SignalId[];
  readonly note: string;
}

/** 接线总表：核验方按这张表对 `team/spec-triggers.md` §2 逐条核 `who` 与消费者。 */
export interface TriggerWiringReport {
  readonly signals: readonly TriggerSignalId[];
  readonly carriers: Readonly<Record<TriggerSignalId, SignalId>>;
  readonly modules: readonly TriggerModuleReport[];
  /** 逐个触发器名 → **声明的**监听模块 id（模块自己 `on[]` 里写了这个名字）。 */
  readonly dispatch: Readonly<Record<TriggerSignalId, readonly string[]>>;
  /**
   * 逐个触发器名 → **真分派**的模块 id（＝主分派表里该承载信号上挂着的模块，含只按承载信号监听的
   * `lifecycle`——它按 `payload.event`／`trace.trigger` 自己认事件）。核验方看这张表才是「谁会被叫起来」。
   */
  readonly carrierDispatch: Readonly<Record<TriggerSignalId, readonly string[]>>;
  /** 只听承载信号、不听触发器名的模块（例：`lifecycle` 的 `on=['turn.open','turn.close']`）。 */
  readonly carrierOnly: readonly { readonly id: string; readonly carriers: readonly SignalId[] }[];
  /**
   * `R2`：**世界消息进对话链之后谁来接**的读数（只看登记结果，**不假装有人接**）。
   * - `carrier`：`world.said` 折到的承载信号；
   * - `listeners`：该承载信号上挂着的模块（真分派）；
   * - `dialogueListeners`：其中**声明了对话事件**（`user.said`／`world.said`）或按承载信号监听、因此会跑「出话」的模块；
   *   `[]` ⇒ 世界消息进链后没人接（＝K2 ② 的告别那一半「无法判定」的成因，本表把它显式报出来）。
   */
  readonly worldReply: {
    readonly event: string;
    readonly carrier: SignalId;
    readonly listeners: readonly string[];
    readonly dialogueListeners: readonly string[];
  };
  /** 作业清单（不进分派表，见口径 0.2）。 */
  readonly jobs: readonly JobId[];
  /**
   * `X2`：**装配键集读数**——本层要求的 `triggers` 必填键（来源＝接口 `TriggerWiringOptions`，见
   * `TRIGGER_WIRING_KEYS`）。核验方看这一行就知道「这一套装配该交代哪几个键」。
   */
  readonly triggerKeys: readonly TriggerWiringKey[];
  /**
   * `X2`：**这一套装配实际没交代的键**（空 ＝ 齐全）。非空 ⇒ 该键走的是接口注释里的「缺省／不挂」分支，
   * 不是明确决定——此前这类缺口在盘上完全静默（`M2`：`jobRunners`／`selfAct`／`diary`／`hibernate.*`）。
   */
  readonly missingTriggerKeys: readonly TriggerWiringKey[];
  /** `X2`：给了但**不在接口里**的键（多传不判红，只报出来，防手滑拼错）。 */
  readonly unlistedTriggerKeys: readonly string[];
  /**
   * `S2`（`h27`）：**实际注册进 `jobRunners` 的键**（空数组＝`h26` P0-1 的旧病：到期作业全 `unrun`）。
   * 由 `options.jobRunners` 的键现取，不手写第二份清单。
   */
  readonly jobRunnerKeys: readonly string[];
}

/** 带触发器的 main：`Main` 的全部能力 ＋ 触发器入队口 ＋ 作业口 ＋ 接线表。 */
export interface WiredMain extends Main {
  /** 入队一条**触发器事件**（名字 → 承载信号；名字原样进 `payload.event` 与 `trace.trigger`）。 */
  readonly trigger: (name: TriggerSignalId, options: {
    readonly payload?: Readonly<Record<string, unknown>>;
    readonly trigger?: string;
    /**
     * 〔B-30〕**本轮的时刻**（必填）：触发器这一拍读到的那一次钟（`TriggerTick.at`）。
     * 由本层原样交给 `main.enqueue({roundAt})`；缺／非有限数 ⇒ 抛并点名（不读钟）。
     */
    readonly roundAt: number;
    /** 这条事件自己发生的时刻（可早于 `roundAt`）；不给 ⇒ 取 `roundAt`。 */
    readonly at?: number;
  }) => Signal;
  readonly wiring: () => TriggerWiringReport;
  /**
   * `H33·A4`：**装配自检读数**（建库时已经核对过一次；`gaps` 非空时根本走不到这里——`createWiredMain`
   * 当场抛了）。给判据／报告读，不必再算一遍：`requires` 无提供者／`provides` 无人消费／`runner` 空
   * 三样全在这一格里。
   */
  readonly assembly: () => AssemblyReport;
  readonly jobs: {
    /** 日历定时（跨天／周／月／生日／年节／欠账）：拿到作业清单后**当场跑**。 */
    readonly timer: (input: TimerInput) => TimerResult & { readonly receipts: readonly JobReceipt[] };
    /** **心跳档**一拍：同上（节律由 `core/heartbeat.ts` 判，本层不重算）。〔H39·FA〕原 `jobs.tick`，改名理由见 `core/scheduler.ts` 文件头。 */
    readonly beat: (input: BeatInput) => BeatResult & { readonly receipts: readonly JobReceipt[] };
    readonly lastReceipts: () => readonly JobReceipt[];
  };
}
