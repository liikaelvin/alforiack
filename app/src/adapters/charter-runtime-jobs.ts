/**
 * adapters/charter-runtime-jobs.ts —— 常驻章程 runtime 的公共形状：活／信号／读数／接口
 *
 * 只有类型与两个台账 `params` 键名；不含任何实现（实现见 `charter-runtime-context.ts` 及其调用方）。
 */

import type { CharterDefinition, CharterHandler, CharterIo, RunStatus } from '../core/charter/index.js';
import type { MemoryTidyPegNode } from '../core/charter/memory-tidy.js';
import type { Llm } from '../ports/llm.js';
import type { SourceLine } from '../core/memory/record.js';
import type { CharterRuntimeTidyRoundReading } from './charter-runtime.js';

/** runtime 要的注入项（路径／时钟／io／模型端口都可换：自检一律指到 `_tmp/**`）。 */
export interface CharterRuntimeOptions {
  /** run 台账根目录（产品：`app/runtime/charter-runs`；自检：`_tmp/**`）。 */
  readonly runsDir?: string;
  readonly io?: CharterIo;
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly log?: (message: string) => void;
  /** 整理章程里两个要模型的步骤只经这个端口说话（§五「模型仍在 adapters」）；不注入 ⇒ tidy 活**拒收**。 */
  readonly llm?: Llm;
  /** `memory-write` 的词元抽取（缺省与 B1 同款）。 */
  readonly tokensOf?: (line: SourceLine) => readonly string[];
  /** 〔cutover〕常驻维护 loop 的扫描间隔（毫秒；0／省略 ⇒ 不起定时器，自检默认不起）。 */
  readonly maintenanceIntervalMs?: number;
}

/** `charter.memory-write` 的一件活（记录 → 块 → 索引链引用）。 */
export interface CharterRuntimeWriteJob {
  readonly kind: 'memory-write';
  readonly runId: string;
  readonly atEpochSeconds: number;
  readonly recordLines: readonly string[];
  /** 落点覆盖（省略＝产品落点）。 */
  readonly recordsDir?: string;
  readonly storeFile?: string;
  readonly indexFile?: string;
}

/** `charter.daypart-tidy` 的一件活（整理挂桩：`tidy.plan` → `peg.index`，不产摘要／不判期待／不判信念）。 */
export interface CharterRuntimeTidyJob {
  readonly kind: 'memory-tidy';
  readonly runId: string;
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly pegs: readonly MemoryTidyPegNode[];
  readonly topicStoreFile?: string;
  readonly indexFile?: string;
}

/** `charter.memory-expectation` 的一件活（期待独立链：只读块原文，不读桩）。 */
export interface CharterRuntimeExpectationJob {
  readonly kind: 'memory-expectation';
  readonly runId: string;
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly deadlineEpochSeconds: number;
  readonly topicStoreFile?: string;
  readonly chainFile?: string;
  readonly paramsFile?: string;
}

/** `charter.memory-belief` 的一件活（信念汇总 ＋ 结账；继承无损事实，细节回源）。 */
export interface CharterRuntimeBeliefJob {
  readonly kind: 'memory-belief';
  readonly runId: string;
  readonly atEpochSeconds: number;
  readonly deadlineEpochSeconds: number;
  readonly topicStoreFile?: string;
  readonly indexFile?: string;
  readonly chainFile?: string;
  readonly beliefStoreFile?: string;
  readonly paramsFile?: string;
  readonly readingsFile?: string;
}

/** 一轮三条链的入队入参（打包完成后由 `ui-api.ts` 交进来）。 */
export interface CharterRuntimeTidyRoundInput {
  /** 这一轮的组 id（三条 run 各带 `-peg`／`-exp`／`-bel` 后缀，互不覆盖台账）。 */
  readonly roundId: string;
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly deadlineEpochSeconds: number;
  readonly pegs: readonly MemoryTidyPegNode[];
  /** 先入队哪条（`'peg-first'` 缺省）；两条互不依赖，顺序不改变判据。 */
  readonly order?: 'peg-first' | 'expectation-first';
  readonly topicStoreFile?: string;
  readonly indexFile?: string;
  readonly chainFile?: string;
  readonly beliefStoreFile?: string;
  readonly paramsFile?: string;
  readonly readingsFile?: string;
}

/** `charter.memory-maintain` 的一件活（周期合并 → 期待链过期）。 */
export interface CharterRuntimeMaintainJob {
  readonly kind: 'memory-maintain';
  readonly runId: string;
  readonly nowEpochSeconds: number;
  readonly topicStoreFile?: string;
  readonly chainFile?: string;
  readonly paramsFile?: string;
}

/**
 * 〔B4〕**换件用的一件活**：一本**新**章程（`job.charter` 自带步骤表）＋它的参数。
 * 它用到的新能力由 `registerCapability` 挂进常驻能力表；`core/charter/**` 一行不改（§四 换件验收）。
 */
export interface CharterRuntimeCustomJob {
  readonly kind: 'custom';
  readonly runId: string;
  /** 这本新章程的定义（`scheduler.registerCharter` 同款形状；校验／未知能力拒绝都在调度器那侧）。 */
  readonly charter: CharterDefinition;
  /** 交给 `scheduler.start` 的参数（JSON 可序列化；会连 job 一起进台账 `params`）。 */
  readonly params?: Readonly<Record<string, unknown>>;
}

/** 队里的一件活（六种；`kind` 不认识 ⇒ `enqueue` 点名拒绝，不猜）。 */
export type CharterRuntimeJob =
  | CharterRuntimeWriteJob
  | CharterRuntimeTidyJob
  | CharterRuntimeExpectationJob
  | CharterRuntimeBeliefJob
  | CharterRuntimeMaintainJob
  | CharterRuntimeCustomJob;

/**
 * 〔B4〕**入口信号**：`ui-api.ts` 在 charter 模式只把一轮翻译成这条信号交给常驻 runtime，
 * **不自己写盘**。路径不给就按 runtime 的产品落点（与 legacy 同一套落点）。
 */
export interface CharterMemoryWriteSignal {
  readonly kind: 'memory-write';
  readonly atEpochSeconds: number;
  readonly recordLines: readonly string[];
  readonly recordsDir?: string;
  readonly storeFile?: string;
  readonly indexFile?: string;
}

/** 〔B4〕信号（本批只有写链这一条：它是 `/turn` 之后要落的那一件）。 */
export type CharterRuntimeSignal = CharterMemoryWriteSignal;

/** 〔B4〕`enqueueCharterSignal` 的读数（比 `enqueue` 多一个**由 runtime 算出的 runId**）。 */
export interface CharterSignalReading {
  readonly accepted: boolean;
  readonly runId: string;
  readonly queueLength: number;
  readonly position: number;
}

/** 一件活跑完的读数（`RunOutcome` 的同形投影；`runtime-error` 是本件自己记的「没跑起来」）。 */
export interface CharterRuntimeOutcome {
  readonly kind: CharterRuntimeJob['kind'];
  readonly runId: string;
  readonly charterId: string;
  readonly status: RunStatus;
  readonly executed: readonly string[];
  readonly attempts: number;
  readonly stoppedAtStepId: string | null;
  readonly errorCode: string | null;
  readonly stateFile: string;
}

/**
 * 〔B6·YEL-1〕**这一轮为什么没跑信念**的点名读数（一行一件事，不概括、不猜）。
 *
 * 来源有三处，语义同一条：前置链没有 `completed` ⇒ 欠账不划掉、信念不入队。
 * - `recordOutcome`：这一拍跑完的前置链是 `blocked`／`failed`／`skipped-batch`；
 * - `remainingOfRoundAtResume`：续跑扫台账时，前置那份台账停在 `blocked`／`failed`／`skipped-batch`；
 * - `resumeFromJournal`：台账的章程版本与代码不一致（旧 v1 五步台账）⇒ 不许静默按新两步表标 `completed`，
 *   这次不排它，`status` 记 `stale-version`。
 */
export interface CharterRoundBlockReading {
  /** 这一轮的组 id（台账名认不出 `-peg`／`-exp`／`-bel` 后缀 ⇒ `null`）。 */
  readonly roundId: string | null;
  /** 被点名的那份台账／那件活。 */
  readonly runId: string;
  /** 那份台账是哪条链（旧五步台账认不出 ⇒ `null`）。 */
  readonly kind: CharterRuntimeJob['kind'] | null;
  /** 台账状态；`stale-version`＝台账的章程版本 ≠ 代码版本（旧五步台账）。 */
  readonly status: RunStatus | 'stale-version';
  readonly errorCode: string | null;
  /** 人读的原因（不参与判断）：为什么信念没入队／这轮为什么没续跑。 */
  readonly reason: string;
}

/** runtime 的读数（只报事实，不判断）。 */
export interface CharterRuntimeStatus {
  /** `start()` 过且还没 `stop()`。 */
  readonly running: boolean;
  /** 泵是否在转（队列空了就停；`start()`／`enqueue()` 会重新起泵）。 */
  readonly pumping: boolean;
  /** 正在跑的那一轮（`null`＝没有在飞）。 */
  readonly inFlight: string | null;
  readonly queued: number;
  readonly completed: number;
  readonly failed: number;
  readonly runsDir: string;
  /** 常驻能力表里的能力名（注册一次，进程内不再变）。 */
  readonly capabilities: readonly string[];
  /** 本 runtime 认的章程 id。 */
  readonly charters: readonly string[];
  /** 最近几轮读数（最多保留 20 条；读数用，不参与判断）。 */
  readonly lastOutcomes: readonly CharterRuntimeOutcome[];
  /** 〔B4〕最近一次 `start()` 从台账里捞回来排队的 runId（断电续跑的读数）。 */
  readonly resumed: readonly string[];
  /**
   * 〔B4〕扫到但**这次没排进队**的 runId（台账坏了／没带 `params.job`／runId 对不上；
   * 〔B5c〕还包括「前置链还没 completed ⇒ 这次不排」的信念活——它会在前置跑完后由依赖账入队）。
   * 一律点名，不静默清、不猜。
   */
  readonly resumeSkipped: readonly string[];
  /**
   * 〔B6·YEL-1／YEL-6〕**点名「这一轮为什么没跑信念／为什么没续跑」**（逐条，不概括）。
   * 只有 `completed` 的前置才算办成；`blocked`／`failed`／`skipped-batch` 与旧版本台账都会出现在这里。
   */
  readonly blockedRounds: readonly CharterRoundBlockReading[];
}

/** `enqueue` 的读数。 */
export interface CharterRuntimeEnqueueReading {
  readonly accepted: boolean;
  /** 入队那一刻的队列长度（含这一件；泵可能紧接着就把它取走，故不报「现在还剩几件」）。 */
  readonly queueLength: number;
  /** 这件活排在第几位（0 ＝ 入队那一刻的下一个）。 */
  readonly position: number;
}

/** 常驻 runtime（`start`／`stop`／`enqueue`／读数 ＋ 〔B4〕换件用的 `registerCapability`）。 */
export interface CharterRuntime {
  /** 起泵（幂等：已在跑就原样返回当前读数）；首次 `start()` 先扫台账捞未完成的 run。 */
  start(): Promise<CharterRuntimeStatus>;
  /** 停收新活 ＋ 等在飞那一拍收尾（队里剩下的留在队里，不静默丢）。 */
  stop(): Promise<CharterRuntimeStatus>;
  /** 入队（**不跑**）；`kind` 不认识／要模型的活没有 llm 端口 ⇒ 抛并点名（不猜、不静默丢）。 */
  enqueue(job: CharterRuntimeJob): CharterRuntimeEnqueueReading;
  /**
   * 〔B5b〕入队一轮三条链：挂桩与期待各自一件活（顺序可换），两条都**完成**后**才**入队信念。
   * 只排队、不 await（读数按各自台账落盘）。
   */
  enqueueTidyRound(input: CharterRuntimeTidyRoundInput): CharterRuntimeTidyRoundReading;
  /** 〔B4〕换件：往常驻能力表里挂一个新能力（重名 ⇒ 抛，不静默覆盖）。 */
  registerCapability(name: string, handler: CharterHandler): void;
  /** 读数（不读盘、不改状态）。 */
  statusOf(): CharterRuntimeStatus;
  /** 等队列跑空（自检／B4 停服前用；不是业务接口）。 */
  whenIdle(): Promise<readonly CharterRuntimeOutcome[]>;
}

/** 台账 `params` 里放 job 的那一格名（B4 的续跑凭它把活重新造出来）。 */
export const CHARTER_RUN_JOB_PARAM = 'job';

/**
 * 〔B5e·RED-1〕台账 `params` 里放「一轮三条链」完整规格的那一格名。
 * 三份台账不是一次原子写的：崩溃落在第 2 份（期待）上时，盘上只剩挂桩那份。把这轮规格随每一份台账
 * 一起落盘（`round` 键），续跑时凭任一份就能把缺的挂桩／期待按同一轮**原样重建**（含调用方给的路径）。
 */
export const CHARTER_ROUND_SPEC_PARAM = 'round';
