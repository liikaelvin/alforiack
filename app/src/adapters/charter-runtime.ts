/**
 * adapters/charter-runtime.ts —— 〔B3 接口／B4 起停＋续跑〕**常驻章程 runtime 的 start／stop／enqueue**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md`：
 * - §二「调度器：按章程发请求、收信号、记台账、重启后续跑」＋「章程随 `serve.js` 起停」；
 * - §七「进程：调度器随 `serve.js` 起停；关窗杀后端 ⇒ 下次 `/app/open` 按台账续跑」；
 * - §三.2「重启时扫未完成的 run：从最后一条成功 step 的下一步接着跑」；
 * - §四「换件验收：加一本新章程＋一个新模块，调度器一行不改，能跑」；
 * - §十 B3（接口）／B4（`serve.ts` 接到这里 ＋ 断电续跑判据）。
 *
 * ## 〔B5b〕三条独立链的编排：挂桩＋期待各自入队，信念等两者都**完成**才入队
 * `enqueueTidyRound` 把一轮拆成**三条独立链、三份台账**：
 * ```text
 * 打包完成 ─┬─ enqueue(memory-tidy)        ── charter.daypart-tidy（tidy.plan → peg.index）
 *           └─ enqueue(memory-expectation) ── charter.memory-expectation（expectation.continue，不读 peg）
 *                    两条都完成（顺序无关；`order` 可换；〔B6·YEL-1〕没完成的不算）
 *                          └─ enqueue(memory-belief) ── charter.memory-belief（belief.round → chain.settle）
 * ```
 * 〔B6·YEL-1〕「两条都**完成**」按 `recordOutcome` 的依赖账逐条扣：只有 `completed` 才把那一份从欠账里划掉；
 * `blocked`／`failed`／`skipped-batch` **不删欠账、不触发信念**，逐条记进 `status().blockedRounds` ＋ 日志。
 * **信念活先备好、不进队列**，直到依赖账清零才排队。断电续跑时，被捞回的前置链会把它那一轮账
 * **重新挂上**（`resumeFromJournal`），于是「重启后信念仍只在两条前置都完成之后跑」这条口径不因断电而松。
 *
 * ## 它是什么
 * 一份**常驻**的章程运行器：
 * - **能力表常驻**：B1／B2 的十个能力（`memory.record.append`…`memory.chain.expire`）在 runtime 建起来时
 *   **注册一次**，进程活着就不再动（§四「章程调能力，不调模块名」）；
 * - **章程实例按 run 造**：同一本 `charter.memory-write` 每轮都要一份带 `runId`／路径的实例
 *   （`memoryWriteCharterOf(input)`），而调度器 `registerCharter` 对同 id 重复注册**会抛**——
 *   所以每个 run 用一个**共享同一张能力表**的调度器（`createCharterScheduler({registry})`）。
 *   能力表不重、台账不串：台账路径仍按 `runsDir`＋`runId` 各自分开。
 * - **enqueue 只排队，不跑**：`start()` 起泵后按入队顺序**一个一个**跑（不并发：台账／数据件都是单写者）；
 *   `stop()` 停收新活、等在飞那一拍收尾后返回；队里剩下的**留在队里**（不静默丢，下次 `start()` 接着跑）。
 *
 * ## 〔B4〕断电续跑：台账里的 `params.job` 就是「这一轮该跑什么」
 * 每件活入队时，runtime 把它**连同一个 runId 一起**写进台账的 `params.job`（调度器 `start` 落 `state.json`）。
 * ⇒ 进程被杀在半路（`state.json` 停在 `running`）之后，新的 runtime `start()` 会扫 `runsDir`：
 * 读到 `status='running'` 的 run，带 `params.job` 就**按台账把同一件活重新排队**；不带（tidy／maintain 直跑路径）
 * 就按章程从 `state.params` ＋ 计划件重建（`resumeJobFromLedgerState`）；
 * 续跑位置仍由调度器按最后一条 `ok` 行算（`resumeIndexOf`），模块按 `(runId, stepId)` 幂等 ⇒ 不丢不重。
 * 只捞 `running`（半路断的）；`blocked`／`skipped-batch` **不自动重试**——那是等下一次显式 `run`，本件不发明策略。
 * 台账坏了／重建不出来／runId 对不上 ⇒ 记进 `status().resumeSkipped`（点名，不静默清）。
 *
 * ## 〔B5c．N-1〕入队即写台账：停服窗口里还在队里的活不会丢
 * 改前：活只在内存队列里，`scheduler.start` 才第一次落 `state.json` ⇒ 进程在「已入队、还没起跑」这段死掉，
 * 这件活**没有任何落盘痕迹**，重启也捞不回来。
 * 改后：`enqueue`／`enqueueTidyRound` 在**把活推进队列之前**先落一份 `state.json`（`status:'running'`、
 * `params.job` ＝这件活的 JSON 副本、`currentStepIndex:0`），于是重启时 `resumeFromJournal` 按台账原样捞回。
 * 已有台账（真跑过／上次断点）⇒ **不覆盖**（续跑位置仍由最后一条 `ok` 行算）。
 * 取消失败的活不会永远重排：`runJob` 的 catch 里若台账仍停在「一步都没开始」，就把状态改成 `failed`
 * 并记 `runtime-error:`（点名，不静默、不无限重试）。
 *
 * 三条链里**信念那件也在入队时就落台账**（`roundId-bel`），但不进队列：它只在依赖账清零时入队。
 * 断电后如果两条前置已 completed、信念还没跑 ⇒ 重启直接把它排上；前置没完成 ⇒ 留在账上等它们跑完
 * （`remainingOfRound` 从三份台账现读，不靠内存）。
 *
 * ## 〔B5c．N-4〕runId 不撞：时间 ＋ 台账最大号 ＋ 随机兜底（不用进程内计数器）
 * `uniqueCharterRunIdOf` 只认三样东西：**时刻**、**盘上台账里的最大序号**、**随机后缀**。
 * 进程内计数器一重启就从 1 重来，同一秒重启 ⇒ 撞上已有目录（本轮 review 记的 N-4）。
 *
 * ## 〔B5c．N-5〕停服兜底：`stopCharterRuntimeWithin`
 * `stop()` 要等在飞那一拍收尾；模型调用卡住时它会无限等。`stopCharterRuntimeWithin` 给等待设上限
 * （超时 ⇒ 回 `timedOut:true` ＋ 此刻读数，由 `serve.ts` 报一行并退出，**不挂死进程**）；
 * 在飞／队里的活都已在台账／队列里，下次起服务续跑。
 *
 * ## 〔B4〕legacy／charter 二选一硬闸
 * `memoryRuntimeGateOf(env)` 返回 `'legacy'` 或 `'charter'`；`MEMORY_RUNTIME=v2|charter` 与
 * `MEMORY_RUNTIME_LEGACY=1` **同时开 ⇒ 抛**（双跑即错，不静默选一个）。`serve.ts` 启动第一件事就是过这道闸。
 *
 * ## 〔B4〕换件：`registerCapability` ＋ `kind:'custom'`
 * 新能力经 `registerCapability` 挂进同一张常驻能力表；新章程随一件 `kind:'custom'` 的活进来
 * （`job.charter` 是它自己的 `CharterDefinition`）。`core/charter/**` 一行不改 ⇒ 这就是 §四 的换件验收口径。
 *
 * ## 本件不做什么
 * 不起定时器（触发点归 `serve.ts` 与各入口）、不判断业务、不选步骤、不重试（失败处理写在章程里）、
 * 不碰 `product/**`／`app/runtime/**` 之外的落点（`runsDir` 可注入，自检指 `_tmp/**`）。
 */

import { join } from 'node:path';
import { env } from 'node:process';

// 本项目 tsconfig 不带 Node/DOM lib（只认得显式 import 的 API）；维护 loop 只用这两个全局定时器。
declare function setInterval(handler: () => void, timeout: number): { unref?: () => void };
declare function clearInterval(interval: unknown): void;

import { NODE_IO, newRunState, readCharterOutput, readRunState, runDirOf, stateFileOf, writeRunState } from '../core/charter/index.js';
import type { CharterDefinition, CharterHandler, CharterIo, RunOutcome, RunState, RunStatus } from '../core/charter/index.js';
import { createCharterScheduler } from '../core/charter/scheduler.js';
import { MEMORY_MAINTAIN_CHARTER_ID, MEMORY_MAINTAIN_CHARTER_VERSION, memoryMaintainCharterOf } from '../core/charter/memory-maintain.js';
import type { MemoryMaintainCharterInput } from '../core/charter/memory-maintain.js';
import { MEMORY_BELIEF_CHARTER_ID, MEMORY_BELIEF_CHARTER_VERSION, memoryBeliefCharterOf } from '../core/charter/memory-belief.js';
import type { MemoryBeliefCharterInput } from '../core/charter/memory-belief.js';
import { MEMORY_EXPECTATION_CHARTER_ID, MEMORY_EXPECTATION_CHARTER_VERSION, memoryExpectationCharterOf } from '../core/charter/memory-expectation.js';
import type { MemoryExpectationCharterInput } from '../core/charter/memory-expectation.js';
import { MEMORY_TIDY_CHARTER_ID, MEMORY_TIDY_CHARTER_VERSION, MEMORY_TIDY_STEP_IDS, memoryTidyCharterOf } from '../core/charter/memory-tidy.js';
import type { MemoryTidyCharterInput, MemoryTidyPegNode } from '../core/charter/memory-tidy.js';
import { MEMORY_WRITE_CHARTER_ID, MEMORY_WRITE_CHARTER_VERSION, memoryWriteCharterOf, memoryWriteFilesOf } from '../core/charter/memory-write.js';
import type { MemoryWriteCharterInput } from '../core/charter/memory-write.js';
import type { Llm } from '../ports/llm.js';
import { CHARTER_RUNS_DIR, createCharterWire } from './charter-wire.js';
import {
  MEMORY_TIDY_INDEX_FILE,
  MEMORY_TIDY_TOPIC_STORE_FILE,
  MEMORY_TIDY_CHAIN_FILE,
  MEMORY_TIDY_BELIEF_STORE_FILE,
  MEMORY_TIDY_PARAMS_FILE,
  MEMORY_TIDY_BELIEF_READINGS_FILE,
  memoryTidyCharterEnabled,
  registerMemoryBeliefCapabilities,
  registerMemoryExpectationCapabilities,
  registerMemoryMaintainCapabilities,
  registerMemoryTidyCapabilities,
} from './charter-memory-tidy-wire.js';
import { MEMORY_WRITE_INDEX_FILE, MEMORY_WRITE_RECORDS_DIR, MEMORY_WRITE_STORE_FILE, registerMemoryWriteCapabilities } from './charter-memory-write-wire.js';
import type { SourceLine } from '../core/memory/record.js';

/**
 * 新路径 flag 的两个字面量（与 B1／B2 **同一份**判据，本件不新造开关）。
 * - `'v2'`：`charter-wire.ts:CHARTER_RUNTIME_FLAG`（B0 的口径）；
 * - `'charter'`：B1／B2／B3 派单原文的字面量。
 * 其余任何值（含不设／`legacy`／`1`／`on`）一律 legacy。B4 的 legacy 闸也读这一个函数。
 */
export const CHARTER_RUNTIME_FLAG_VALUES: readonly string[] = Object.freeze(['v2', 'charter']);

/** 新路径开关（默认关；转调 B1 的判据，避免第三份「哪些值算开」的规则）。 */
export function charterRuntimeEnabledNow(envTable: Readonly<Record<string, string | undefined>> = env): boolean {
  return memoryTidyCharterEnabled(envTable);
}

/**
 * 〔B4〕**legacy 的显式开关名**（为了让「二选一硬闸」有一个可测的「两边都开」入口）。
 * 只认 `'1'`；不设／其它值 ⇒ 没开。它只在 `memoryRuntimeGateOf` 里用：**与 `MEMORY_RUNTIME=v2|charter`
 * 同时开 ⇒ 抛**（禁止双跑）。产品不设它。
 */
export const MEMORY_RUNTIME_LEGACY_SWITCH = 'MEMORY_RUNTIME_LEGACY';

/** 〔B4〕这一次进程该走哪条路（**只有两种**；没有「都走」）。 */
export type MemoryRuntimeMode = 'legacy' | 'charter';

/** 〔B4〕硬闸读数（只报事实；判断过不了就抛，不返回第三种模式）。 */
export interface MemoryRuntimeGateReading {
  readonly mode: MemoryRuntimeMode;
  /** `MEMORY_RUNTIME` 的原文（未设 ⇒ `null`）。 */
  readonly flag: string | null;
  /** `MEMORY_RUNTIME_LEGACY` 的原文（未设 ⇒ `null`）。 */
  readonly legacySwitch: string | null;
}

const textOrNull = (value: string | undefined): string | null =>
  (value === undefined || value.trim() === '' ? null : value.trim());

/**
 * 〔B4〕**legacy／charter 二选一硬闸**。
 * - 只认 B1／B2 那一份判据（`charterRuntimeEnabledNow`）算 charter 是否开；
 * - `MEMORY_RUNTIME_LEGACY=1` 与它**同时开 ⇒ 抛**（消息点名两个变量：禁止双跑，不静默选一边）；
 * - 其余一律 `'legacy'`（默认路径，行为逐字不变）。
 */
export function memoryRuntimeGateOf(envTable: Readonly<Record<string, string | undefined>> = env): MemoryRuntimeGateReading {
  const flag = textOrNull(envTable.MEMORY_RUNTIME);
  const legacySwitch = textOrNull(envTable[MEMORY_RUNTIME_LEGACY_SWITCH]);
  const charterOn = charterRuntimeEnabledNow(envTable);
  const legacyOn = legacySwitch === '1';
  if (charterOn && legacyOn) {
    throw new Error(`[charter-runtime] 硬闸：MEMORY_RUNTIME=${flag ?? '（未设）'} 与 ${MEMORY_RUNTIME_LEGACY_SWITCH}=1`
      + ' 同时开 ⇒ legacy 与 charter 只能二选一（禁止双跑；不静默选一边）。');
  }
  return Object.freeze({ mode: charterOn ? 'charter' as MemoryRuntimeMode : 'legacy' as MemoryRuntimeMode, flag, legacySwitch });
}

/** 〔B4〕只要模式（过不了硬闸就抛；`serve.ts` 与自检都调这一个）。 */
export function memoryRuntimeModeNow(envTable: Readonly<Record<string, string | undefined>> = env): MemoryRuntimeMode {
  return memoryRuntimeGateOf(envTable).mode;
}

/**
 * 〔B4〕**进程级常驻 runtime 的句柄**：`serve.ts` 在 `MEMORY_RUNTIME=charter` 时装一个，
 * `ui-api.ts` 的入口读它决定「只翻译信号入队」还是「走原来的直跑路径」。
 * 装第二个（未先卸）⇒ 抛：同一进程只许一个常驻 runtime（台账单写者）。
 */
let residentRuntime: CharterRuntime | null = null;

export function installCharterRuntime(runtime: CharterRuntime | null): void {
  if (runtime !== null && residentRuntime !== null && residentRuntime !== runtime) {
    throw new Error('[charter-runtime] 已装着一个常驻 runtime ⇒ 拒绝装第二个（台账／数据件单写者，双跑即错）');
  }
  residentRuntime = runtime;
}

/** 读常驻句柄（没装 ⇒ `null`：脚本／自检直接调 `ui-api` 时就不装，走原路）。 */
export function residentCharterRuntime(): CharterRuntime | null {
  return residentRuntime;
}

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

/** 一轮三条链的入队读数（只报排了什么；结果按各自台账落盘）。 */
export interface CharterRuntimeTidyRoundReading {
  readonly accepted: boolean;
  readonly roundId: string;
  /**
   * 三条链的 runId。
   * 〔B6·YEL-4〕`belief: null` **只表示「`enqueueTidyRound` 返回这一刻还没到信念入队时点」**——
   * 信念要等两条前置都 `completed` 才由依赖账入队。它是**时点语义**，不是「信念没入队」的自证：
   * 无论实现怎么错，这个字段在这里都是 `null`。要证明「信念还没排队」请读 `queued`（只有两条前置）、
   * `status().lastOutcomes`（没有 memory-belief）与信念台账的 `steps.jsonl`（还没有 ok 行）。
   */
  readonly runIds: { readonly peg: string; readonly expectation: string; readonly belief: string | null };
  /** 这一拍真正进了队列的 runId（信念不在里面：它由依赖账入队）。 */
  readonly queued: readonly string[];
  readonly position: number;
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

/** 统一抛法（同仓风格：前缀标模块；不合形状即抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[charter-runtime] ${message}`);
}

const KIND_OF_CHARTER: Readonly<Record<Exclude<CharterRuntimeJob['kind'], 'custom'>, string>> = Object.freeze({
  'memory-write': MEMORY_WRITE_CHARTER_ID,
  'memory-tidy': MEMORY_TIDY_CHARTER_ID,
  'memory-expectation': MEMORY_EXPECTATION_CHARTER_ID,
  'memory-belief': MEMORY_BELIEF_CHARTER_ID,
  'memory-maintain': MEMORY_MAINTAIN_CHARTER_ID,
});

/** 章程 id → 活的 kind（`custom` 不在内建表里 ⇒ `null`：它的版本随活落盘）。 */
const KIND_OF_CHARTER_ID: Readonly<Record<string, Exclude<CharterRuntimeJob['kind'], 'custom'>>> = Object.freeze(
  Object.fromEntries(Object.entries(KIND_OF_CHARTER).map(([kind, charterId]) => [
    charterId,
    kind as Exclude<CharterRuntimeJob['kind'], 'custom'>,
  ])) as Record<string, Exclude<CharterRuntimeJob['kind'], 'custom'>>,
);

/** 认得的 `kind`（`custom` 是换件入口，不是内建章程）。 */
const KNOWN_KINDS: readonly CharterRuntimeJob['kind'][] = Object.freeze([
  'memory-write', 'memory-tidy', 'memory-expectation', 'memory-belief', 'memory-maintain', 'custom',
] as CharterRuntimeJob['kind'][]);

/**
 * 〔B5c．N-1〕内建章程各自的 `version`（**章程模块自己导出的那个常量**，本件不另写一份数）。
 * 入队即写台账要用它写 `state.json:charterVersion`：写错的话续跑会被调度器判「版本变了」而拒跑。
 */
const CHARTER_VERSION_OF_KIND: Readonly<Record<Exclude<CharterRuntimeJob['kind'], 'custom'>, number>> = Object.freeze({
  'memory-write': MEMORY_WRITE_CHARTER_VERSION,
  'memory-tidy': MEMORY_TIDY_CHARTER_VERSION,
  'memory-expectation': MEMORY_EXPECTATION_CHARTER_VERSION,
  'memory-belief': MEMORY_BELIEF_CHARTER_VERSION,
  'memory-maintain': MEMORY_MAINTAIN_CHARTER_VERSION,
});

/** 一件活用哪本内建章程（`custom` ⇒ 用它自己带的那本）。 */
const charterIdOf = (job: CharterRuntimeJob): string =>
  (job.kind === 'custom' ? job.charter.id : KIND_OF_CHARTER[job.kind]);

/**
 * 〔B6·YEL-6〕**章程 id → 代码里的当前版本**（续跑扫台账时用来认「旧版本台账」）。
 * 表里只放内建章程；`custom` 没有代码侧的版本可对（它的版本随 `job.charter` 一起落盘）。
 */
const CHARTER_VERSION_OF_ID: Readonly<Record<string, number>> = Object.freeze({
  [MEMORY_WRITE_CHARTER_ID]: MEMORY_WRITE_CHARTER_VERSION,
  [MEMORY_TIDY_CHARTER_ID]: MEMORY_TIDY_CHARTER_VERSION,
  [MEMORY_EXPECTATION_CHARTER_ID]: MEMORY_EXPECTATION_CHARTER_VERSION,
  [MEMORY_BELIEF_CHARTER_ID]: MEMORY_BELIEF_CHARTER_VERSION,
  [MEMORY_MAINTAIN_CHARTER_ID]: MEMORY_MAINTAIN_CHARTER_VERSION,
});

/** 一件活用哪一本章程的版本号（`custom` ⇒ 它自带的那本；内建 ⇒ 章程模块导出的常量）。 */
const charterVersionOf = (job: CharterRuntimeJob): number =>
  (job.kind === 'custom' ? job.charter.version : CHARTER_VERSION_OF_KIND[job.kind]);

/** 台账 `params` 里放 job 的那一格名（B4 的续跑凭它把活重新造出来）。 */
export const CHARTER_RUN_JOB_PARAM = 'job';

/**
 * 〔B5e·RED-1〕台账 `params` 里放「一轮三条链」完整规格的那一格名。
 * 三份台账不是一次原子写的：崩溃落在第 2 份（期待）上时，盘上只剩挂桩那份。把这轮规格随每一份台账
 * 一起落盘（`round` 键），续跑时凭任一份就能把缺的挂桩／期待按同一轮**原样重建**（含调用方给的路径）。
 */
export const CHARTER_ROUND_SPEC_PARAM = 'round';

/**
 * 〔B6〕续跑时给「还要调模型的那几步」重发的单枪预算（秒）。
 * tidy 的 `deadlineEpochSeconds` 是原始请求那一刻的墙钟预算（`ui-api.ts` 里 `Date.now()/1000 + perCallSeconds`），
 * 台账 `params` 里没存（直跑只写 `{seg, atEpochSeconds}`）、计划件里也没有 ⇒ 追不回；
 * 续跑等于**此刻**重新发模型请求，所以按「单枪预算」的上限（`ui-api.ts` 的 `Math.min(120, …)`）给 120s——
 * 这不是业务默认值，只是给重发的模型请求一个超时上限，不决定任何章程步骤。
 */
const RESUME_LLM_BUDGET_SECONDS = 120;

/** `params.job` 的一份 JSON 副本（台账是 JSON 文件 ⇒ 只存可序列化的字段，不存函数／类）。 */
function journalSpecOf(job: CharterRuntimeJob): Readonly<Record<string, unknown>> {
  return JSON.parse(JSON.stringify(job)) as Record<string, unknown>;
}

/** 一轮三条链入参的一份 JSON 副本（随三份台账各自落盘，续跑重建用）。 */
function roundSpecOf(input: CharterRuntimeTidyRoundInput): Readonly<Record<string, unknown>> {
  return JSON.parse(JSON.stringify(input)) as Record<string, unknown>;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/**
 * 从台账 `params.job` 把那一件活重新造出来（**校验形状**：不对 ⇒ `null`，由调用方记 `resumeSkipped`）。
 * 只认 `KNOWN_KINDS`；只还原 JSON 里存过的字段（路径／时刻／行文本／悬挂桩／参数）。
 */
export function charterRuntimeJobFromJournal(raw: unknown): CharterRuntimeJob | null {
  if (!isPlainObject(raw)) return null;
  const kind = raw['kind'];
  const runId = raw['runId'];
  if (typeof kind !== 'string' || !KNOWN_KINDS.includes(kind as CharterRuntimeJob['kind'])) return null;
  if (typeof runId !== 'string' || runId.trim() === '') return null;
  const optionalText = (key: string): string | undefined => {
    const value = raw[key];
    return typeof value === 'string' && value !== '' ? value : undefined;
  };
  if (kind === 'memory-write') {
    const atEpochSeconds = raw['atEpochSeconds'];
    const recordLines = raw['recordLines'];
    if (!isFiniteNumber(atEpochSeconds) || !Array.isArray(recordLines)) return null;
    if (!recordLines.every((line) => typeof line === 'string')) return null;
    return Object.freeze({
      kind: 'memory-write' as const,
      runId,
      atEpochSeconds,
      recordLines: Object.freeze([...recordLines]) as readonly string[],
      ...(optionalText('recordsDir') === undefined ? {} : { recordsDir: optionalText('recordsDir') as string }),
      ...(optionalText('storeFile') === undefined ? {} : { storeFile: optionalText('storeFile') as string }),
      ...(optionalText('indexFile') === undefined ? {} : { indexFile: optionalText('indexFile') as string }),
    });
  }
  if (kind === 'memory-tidy') {
    const seg = raw['seg'];
    const atEpochSeconds = raw['atEpochSeconds'];
    const pegs = raw['pegs'];
    if (typeof seg !== 'string' || !isFiniteNumber(atEpochSeconds) || !Array.isArray(pegs)) return null;
    if (!pegs.every((peg) => isPlainObject(peg) && typeof peg['peg'] === 'string')) return null;
    return Object.freeze({
      kind: 'memory-tidy' as const,
      runId,
      seg,
      atEpochSeconds,
      pegs: Object.freeze(pegs as unknown[]) as readonly MemoryTidyPegNode[],
      ...(optionalText('topicStoreFile') === undefined ? {} : { topicStoreFile: optionalText('topicStoreFile') as string }),
      ...(optionalText('indexFile') === undefined ? {} : { indexFile: optionalText('indexFile') as string }),
    });
  }
  if (kind === 'memory-expectation') {
    const seg = raw['seg'];
    const atEpochSeconds = raw['atEpochSeconds'];
    const deadlineEpochSeconds = raw['deadlineEpochSeconds'];
    if (typeof seg !== 'string' || !isFiniteNumber(atEpochSeconds) || !isFiniteNumber(deadlineEpochSeconds)) return null;
    return Object.freeze({
      kind: 'memory-expectation' as const,
      runId,
      seg,
      atEpochSeconds,
      deadlineEpochSeconds,
      ...(optionalText('topicStoreFile') === undefined ? {} : { topicStoreFile: optionalText('topicStoreFile') as string }),
      ...(optionalText('chainFile') === undefined ? {} : { chainFile: optionalText('chainFile') as string }),
      ...(optionalText('paramsFile') === undefined ? {} : { paramsFile: optionalText('paramsFile') as string }),
    });
  }
  if (kind === 'memory-belief') {
    const atEpochSeconds = raw['atEpochSeconds'];
    const deadlineEpochSeconds = raw['deadlineEpochSeconds'];
    if (!isFiniteNumber(atEpochSeconds) || !isFiniteNumber(deadlineEpochSeconds)) return null;
    return Object.freeze({
      kind: 'memory-belief' as const,
      runId,
      atEpochSeconds,
      deadlineEpochSeconds,
      ...(optionalText('topicStoreFile') === undefined ? {} : { topicStoreFile: optionalText('topicStoreFile') as string }),
      ...(optionalText('indexFile') === undefined ? {} : { indexFile: optionalText('indexFile') as string }),
      ...(optionalText('chainFile') === undefined ? {} : { chainFile: optionalText('chainFile') as string }),
      ...(optionalText('beliefStoreFile') === undefined ? {} : { beliefStoreFile: optionalText('beliefStoreFile') as string }),
      ...(optionalText('paramsFile') === undefined ? {} : { paramsFile: optionalText('paramsFile') as string }),
      ...(optionalText('readingsFile') === undefined ? {} : { readingsFile: optionalText('readingsFile') as string }),
    });
  }
  if (kind === 'memory-maintain') {
    const nowEpochSeconds = raw['nowEpochSeconds'];
    if (!isFiniteNumber(nowEpochSeconds)) return null;
    return Object.freeze({
      kind: 'memory-maintain' as const,
      runId,
      nowEpochSeconds,
      ...(optionalText('topicStoreFile') === undefined ? {} : { topicStoreFile: optionalText('topicStoreFile') as string }),
      ...(optionalText('chainFile') === undefined ? {} : { chainFile: optionalText('chainFile') as string }),
      ...(optionalText('paramsFile') === undefined ? {} : { paramsFile: optionalText('paramsFile') as string }),
    });
  }
  // custom：整本定义随台账存过，原样取回（形状校验交给调度器 `registerCharter`）。
  const charter = raw['charter'];
  if (!isPlainObject(charter) || typeof charter['id'] !== 'string') return null;
  const params = raw['params'];
  if (params !== undefined && !isPlainObject(params)) return null;
  return Object.freeze({
    kind: 'custom' as const,
    runId,
    charter: charter as unknown as CharterDefinition,
    ...(params === undefined ? {} : { params: Object.freeze({ ...(params as Record<string, unknown>) }) }),
  });
}

/**
 * 〔B6〕从**缺 `params.job` 的直跑台账**把活重建出来（认 tidy／expectation／belief／maintain 四本；其余 ⇒ `null`）。
 * B1 的写链走常驻 runtime 的 `enqueue`，台账里带 `params.job`，用不到这里；其余几本是 `ui-api.ts`
 * 直跑（`runMemoryTidyThreeChains`／`runMemoryMaintainCharter`）写下的台账，只写自己的那几格
 * （tidy＝`{seg, atEpochSeconds}`，expectation＝`{seg, atEpochSeconds}`，belief＝`{atEpochSeconds}`，
 * maintain＝`{nowEpochSeconds}`）。这里按章程从「台账参数 ＋ 计划件」把活找回来：
 * - maintain：`nowEpochSeconds` 就在 `state.params` 里，直接重建（落点用产品缺省，与直跑调用一致）；
 * - tidy：`seg`／`atEpochSeconds` 在 `state.params` 里，`pegs` 从计划件 `outputs/tidy.plan.json` 的 body 读回；
 * - expectation／belief：参数够了就能重建；要模型的截止时刻此刻重发（见 `RESUME_LLM_BUDGET_SECONDS`）。
 * 找不回（参数缺／计划件坏）⇒ 返回 `null`，由调用方记 `resumeSkipped`（点名，不静默清、不猜）。
 */
function resumeJobFromLedgerState(
  name: string,
  state: RunState,
  runsDir: string,
  io: CharterIo,
  now: () => number,
): CharterRuntimeJob | null {
  const params = state.params;
  if (state.charterId === MEMORY_MAINTAIN_CHARTER_ID) {
    const nowEpochSeconds = params['nowEpochSeconds'];
    if (!isFiniteNumber(nowEpochSeconds)) return null;
    return Object.freeze({ kind: 'memory-maintain' as const, runId: name, nowEpochSeconds });
  }
  if (state.charterId === MEMORY_TIDY_CHARTER_ID) {
    const seg = params['seg'];
    const atEpochSeconds = params['atEpochSeconds'];
    if (typeof seg !== 'string' || seg.trim() === '' || !isFiniteNumber(atEpochSeconds)) return null;
    const planFile = join(runDirOf(runsDir, name), 'outputs', `${MEMORY_TIDY_STEP_IDS.plan}.json`);
    let pegs: unknown = null;
    try {
      const envelope = readCharterOutput(planFile, io);
      if (envelope !== null && isPlainObject(envelope.body)) pegs = envelope.body['pegs'];
    } catch {
      return null; // 计划件坏 ⇒ 找回不了，交给调用方记 resumeSkipped（不静默、不猜）
    }
    if (!Array.isArray(pegs)
      || !pegs.every((peg) => isPlainObject(peg) && typeof peg['peg'] === 'string'
        && typeof peg['topic'] === 'string' && Array.isArray(peg['entries']))) {
      return null;
    }
    return Object.freeze({
      kind: 'memory-tidy' as const,
      runId: name,
      seg,
      atEpochSeconds,
      pegs: Object.freeze(pegs as unknown[]) as readonly MemoryTidyPegNode[],
    });
  }
  if (state.charterId === MEMORY_EXPECTATION_CHARTER_ID) {
    const seg = params['seg'];
    const atEpochSeconds = params['atEpochSeconds'];
    if (typeof seg !== 'string' || seg.trim() === '' || !isFiniteNumber(atEpochSeconds)) return null;
    return Object.freeze({
      kind: 'memory-expectation' as const,
      runId: name,
      seg,
      atEpochSeconds,
      deadlineEpochSeconds: Math.floor(now() / 1000) + RESUME_LLM_BUDGET_SECONDS,
    });
  }
  if (state.charterId === MEMORY_BELIEF_CHARTER_ID) {
    const atEpochSeconds = params['atEpochSeconds'];
    if (!isFiniteNumber(atEpochSeconds)) return null;
    return Object.freeze({
      kind: 'memory-belief' as const,
      runId: name,
      atEpochSeconds,
      deadlineEpochSeconds: Math.floor(now() / 1000) + RESUME_LLM_BUDGET_SECONDS,
    });
  }
  return null;
}

/**
 * 〔B4〕把一条入口信号翻成队里的一件活（**runId 由内容算**：同一时刻同一批行 ⇒ 同一个 runId，
 * 于是「同一条信号被投两次」落到同一份台账上，由调度器／模块的幂等兜住，不会重复写）。
 */
export function memoryWriteRunIdOf(signal: CharterMemoryWriteSignal): string {
  let hash = 0x811c9dc5;
  const text = `${String(signal.atEpochSeconds)}\u0000${signal.recordLines.join('\u0000')}`;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `mw-${String(signal.atEpochSeconds)}-${hash.toString(36)}`;
}

/**
 * 〔B5c．N-4〕**造一个不撞的 runId**：时刻 ＋ 台账里的最大序号 ＋（极端情况下的）随机后缀。
 *
 * 为什么不许用进程内计数器（review 记的 N-4）：`runSeq += 1` 一重启就从 1 重来，
 * 「同一秒里崩掉再起」⇒ 新的 `tr-<at>-1` 撞上盘上已经跑过的那一轮，台账／数据件被当续跑。
 * 这里只认三样东西：
 * - `atEpochSeconds`（时间）；
 * - `runsDir` 里 `<prefix>-<at>-<n>`（含 `-peg`／`-exp`／`-bel` 三条链）的**最大 n** ⇒ 下一个从 `n+1` 起；
 * - 还撞（比如另一个进程同时造）⇒ 末尾加随机十六进制，仍然不同。
 *
 * `prefix`／`atEpochSeconds` 都要能当目录名（`assertRunId` 同一套字符表）。
 */
export interface CharterRunIdSeed {
  /** 台账目录名的前缀（`tr`＝一轮三条链；`mt`＝维护章程）。 */
  readonly prefix: string;
  readonly atEpochSeconds: number;
  /** run 台账根目录（产品：`app/runtime/charter-runs`；自检：`_tmp/**`）。 */
  readonly runsDir: string;
  readonly io?: CharterIo;
  /** 还要额外避开的 id（调用方自己知道的占用；缺省空）。 */
  readonly taken?: readonly string[];
  /** 随机后缀的出处（自检注入确定性值；缺省 `Math.random`）。 */
  readonly random?: () => number;
}

/** 台账目录名里 `<prefix>-<at>-<n>` 的那一段（三条链后缀可选）。 */
const RUN_ID_SEQ_PATTERN_OF = (prefix: string, atEpochSeconds: number): RegExp =>
  new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}-${String(atEpochSeconds)}-(\\d+)(?:-(?:peg|exp|bel))?$`, 'u');

/** 一轮的 runId 会带这三个后缀（撞车要连三条链一起看）。 */
const roundChainSuffixesOf = (): readonly string[] => [
  TIDY_CHAIN_RUN_SUFFIXES.peg, TIDY_CHAIN_RUN_SUFFIXES.expectation, TIDY_CHAIN_RUN_SUFFIXES.belief,
];

export function uniqueCharterRunIdOf(seed: CharterRunIdSeed): string {
  const prefix = seed.prefix;
  if (typeof prefix !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/u.test(prefix) || prefix.includes('..')) {
    throw new Error(`[charter-runtime] runId 前缀=${JSON.stringify(prefix)} 不能当台账目录名（只许 [A-Za-z0-9._-]，且不含 '..'）`);
  }
  if (!Number.isInteger(seed.atEpochSeconds)) {
    throw new Error(`[charter-runtime] runId 的 atEpochSeconds 须为整数秒（拿到 ${JSON.stringify(seed.atEpochSeconds)}）`);
  }
  const io = seed.io ?? NODE_IO;
  const at = seed.atEpochSeconds;
  const names = io.listSync(seed.runsDir);
  const pattern = RUN_ID_SEQ_PATTERN_OF(prefix, at);
  let maxSeq = 0;
  for (const name of names) {
    const matched = pattern.exec(name);
    if (matched !== null) maxSeq = Math.max(maxSeq, Number(matched[1]));
  }
  const taken = new Set(seed.taken ?? []);
  const occupied = (candidate: string): boolean =>
    taken.has(candidate)
    || names.includes(candidate)
    || roundChainSuffixesOf().some((suffix) => names.includes(`${candidate}${suffix}`));
  for (let offset = 1; offset <= 1000; offset += 1) {
    const candidate = `${prefix}-${String(at)}-${String(maxSeq + offset)}`;
    if (!occupied(candidate)) return candidate;
  }
  // 一千个序号都被占：加随机后缀兜底（仍然带时刻与最大号，肉眼可读）。
  const random = seed.random ?? Math.random;
  const hex = Math.floor(random() * 0x1000_0000).toString(16).padStart(6, '0');
  return `${prefix}-${String(at)}-${String(maxSeq + 1)}-${hex}`;
}

/** 信号 → 活（不排队、不跑：纯翻译）。 */
export function charterRuntimeJobOfSignal(signal: CharterRuntimeSignal): CharterRuntimeJob {
  if (signal === null || typeof signal !== 'object') throw new Error(`[charter-runtime] 信号须为对象：${JSON.stringify(signal)}`);
  if (signal.kind !== 'memory-write') throw new Error(`[charter-runtime] 不认识的信号 kind＝${JSON.stringify((signal as { readonly kind?: unknown }).kind)}`);
  if (!isFiniteNumber(signal.atEpochSeconds)) throw new Error(`[charter-runtime] 信号的 atEpochSeconds 须为数字：${JSON.stringify(signal.atEpochSeconds)}`);
  if (!Array.isArray(signal.recordLines) || signal.recordLines.length === 0) {
    throw new Error('[charter-runtime] 信号的 recordLines 须为非空数组（空轮不发信号，不空跑一条台账）');
  }
  return Object.freeze({
    kind: 'memory-write' as const,
    runId: memoryWriteRunIdOf(signal),
    atEpochSeconds: signal.atEpochSeconds,
    recordLines: Object.freeze([...signal.recordLines]) as readonly string[],
    ...(signal.recordsDir === undefined ? {} : { recordsDir: signal.recordsDir }),
    ...(signal.storeFile === undefined ? {} : { storeFile: signal.storeFile }),
    ...(signal.indexFile === undefined ? {} : { indexFile: signal.indexFile }),
  });
}

/**
 * 〔B4〕**入口信号 → 常驻 runtime 的队列**（`ui-api.ts` 在 charter 模式只调这一个：不写盘、不 await）。
 * 没装常驻 runtime ⇒ 抛并点名（不偷偷退回直跑写盘：那样就成了双路径）。
 */
export function enqueueCharterSignal(
  signal: CharterRuntimeSignal,
  runtime: CharterRuntime | null = residentCharterRuntime(),
): CharterSignalReading {
  if (runtime === null) {
    throw new Error('[charter-runtime] 没有常驻 runtime ⇒ 信号没处排队（本件不退回直跑写盘；先 installCharterRuntime／start）');
  }
  const job = charterRuntimeJobOfSignal(signal);
  const reading = runtime.enqueue(job);
  return Object.freeze({ accepted: reading.accepted, runId: job.runId, queueLength: reading.queueLength, position: reading.position });
}

/** 一轮三条链的 runId 后缀（与 `charter-memory-tidy-wire.ts:memoryTidyChainRunIdsOf` 同一份口径）。 */
const TIDY_CHAIN_RUN_SUFFIXES = Object.freeze({ peg: '-peg', expectation: '-exp', belief: '-bel' } as const);

/** 从一条链的 runId 反推它属于哪一轮（不认识的后缀 ⇒ `null`）。 */
function tidyRoundIdOfRunId(runId: string): string | null {
  for (const suffix of [TIDY_CHAIN_RUN_SUFFIXES.peg, TIDY_CHAIN_RUN_SUFFIXES.expectation, TIDY_CHAIN_RUN_SUFFIXES.belief]) {
    if (runId.endsWith(suffix)) return runId.slice(0, -suffix.length);
  }
  return null;
}

/** 建一份常驻 runtime（不建目录、不读盘；第一次写台账时调度器自己落盘）。 */
export function createCharterRuntime(options: CharterRuntimeOptions = {}): CharterRuntime {
  const runsDir = options.runsDir ?? CHARTER_RUNS_DIR;
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());
  const log = options.log ?? ((): void => { /* 缺省不记 */ });

  // ① 能力表常驻：B1 的 3 个 ＋ B5b 的三条链 5 个 ＋ maintain 2 个（注册一次；重名会抛，不静默覆盖）。
  const base = createCharterWire({
    runsDir,
    io,
    now,
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    log,
  });
  registerMemoryWriteCapabilities(base, {
    io,
    now,
    ...(options.tokensOf === undefined ? {} : { tokensOf: options.tokensOf }),
  });
  const llmHandlers = {
    io,
    now,
    ...(options.llm === undefined ? {} : { llm: options.llm }),
  };
  registerMemoryTidyCapabilities(base, llmHandlers);
  registerMemoryExpectationCapabilities(base, llmHandlers);
  registerMemoryBeliefCapabilities(base, llmHandlers);
  registerMemoryMaintainCapabilities(base, { io, now });
  /** 常驻能力表里**现取**的能力名（换件新挂的能力这就能看见，不另存一份会发霉的快照）。 */
  const capabilitiesOf = (): readonly string[] => Object.freeze([...base.registry.names()]);
  const charters = Object.freeze([
    MEMORY_WRITE_CHARTER_ID,
    MEMORY_TIDY_CHARTER_ID,
    MEMORY_EXPECTATION_CHARTER_ID,
    MEMORY_BELIEF_CHARTER_ID,
    MEMORY_MAINTAIN_CHARTER_ID,
  ] as readonly string[]);

  const queue: CharterRuntimeJob[] = [];
  const outcomes: CharterRuntimeOutcome[] = [];
  let running = false;
  let pumping = false;
  let inFlight: string | null = null;
  let completed = 0;
  let failed = 0;
  let resumed: readonly string[] = Object.freeze([]);
  let resumeSkipped: readonly string[] = Object.freeze([]);
  let maintenanceTimer: ReturnType<typeof setInterval> | null = null;
  const idleWaiters: (() => void)[] = [];

  /**
   * 〔B6·YEL-1／YEL-6〕**为什么没跑信念／没续跑**的点名表（`runId:状态` 去重，只留事实与原因）。
   * 不加判断、不重试：这里记下来的每一条都在告诉人「哪一份台账没完成、欠账还留着」。
   */
  const roundBlocks = new Map<string, CharterRoundBlockReading>();
  const noteRoundBlock = (reading: CharterRoundBlockReading): void => {
    roundBlocks.set(`${reading.runId}:${reading.status}`, Object.freeze(reading));
    log(`[charter-runtime] 点名：${reading.runId}（${reading.status}）⇒ ${reading.reason}`);
  };

  /**
   * 〔B5b／B6〕**一轮三条链的依赖账**：`roundId → 还没完成的前置链`。
   * 挂桩与期待各自独立入队（顺序随便），两条都**完成**后**才**入队信念（信念只在这张账里产生）。
   * 〔YEL-1〕只有 `completed` 才从 `remaining` 里划掉；`blocked`／`failed`／`skipped-batch` 留欠账并点名。
   */
  const rounds = new Map<string, {
    readonly runIds: { readonly peg: string; readonly expectation: string; readonly belief: string };
    readonly beliefJob: CharterRuntimeBeliefJob;
    readonly remaining: Set<'memory-tidy' | 'memory-expectation'>;
    beliefEnqueued: boolean;
  }>();
  const roundIdOfRun = new Map<string, string>();

  /**
   * 一件活 → 那本内建章程的实例入参（**唯一出处**：`runJob` 与「入队即写台账」都用这几个，
   * 免得台账里的 `params` 与实际起跑用的入参分成两份写法、日后各走各的）。
   */
  const inputOfMemoryWrite = (job: CharterRuntimeWriteJob): MemoryWriteCharterInput => ({
    runId: job.runId,
    runsDir,
    recordsDir: job.recordsDir ?? MEMORY_WRITE_RECORDS_DIR,
    storeFile: job.storeFile ?? MEMORY_WRITE_STORE_FILE,
    indexFile: job.indexFile ?? MEMORY_WRITE_INDEX_FILE,
    atEpochSeconds: job.atEpochSeconds,
    recordLines: job.recordLines,
  });
  const inputOfTidy = (job: CharterRuntimeTidyJob): MemoryTidyCharterInput => ({
    runId: job.runId,
    runsDir,
    seg: job.seg,
    atEpochSeconds: job.atEpochSeconds,
    pegs: job.pegs,
    topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
    indexFile: job.indexFile ?? MEMORY_TIDY_INDEX_FILE,
  });
  const inputOfExpectation = (job: CharterRuntimeExpectationJob): MemoryExpectationCharterInput => ({
    runId: job.runId,
    runsDir,
    seg: job.seg,
    atEpochSeconds: job.atEpochSeconds,
    deadlineEpochSeconds: job.deadlineEpochSeconds,
    topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
    chainFile: job.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
    paramsFile: job.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
  });
  const inputOfBelief = (job: CharterRuntimeBeliefJob): MemoryBeliefCharterInput => ({
    runId: job.runId,
    runsDir,
    atEpochSeconds: job.atEpochSeconds,
    deadlineEpochSeconds: job.deadlineEpochSeconds,
    indexFile: job.indexFile ?? MEMORY_TIDY_INDEX_FILE,
    topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
    chainFile: job.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
    beliefStoreFile: job.beliefStoreFile ?? MEMORY_TIDY_BELIEF_STORE_FILE,
    paramsFile: job.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
    readingsFile: job.readingsFile ?? MEMORY_TIDY_BELIEF_READINGS_FILE,
  });
  const inputOfMaintain = (job: CharterRuntimeMaintainJob): MemoryMaintainCharterInput => ({
    runId: job.runId,
    runsDir,
    nowEpochSeconds: job.nowEpochSeconds,
    topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
    chainFile: job.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
    paramsFile: job.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
  });

  /** 一轮三条链的 runId 与三件活（`enqueueTidyRound` 与续跑重建共用这一份口径）。 */
  const tidyRoundJobsOf = (input: CharterRuntimeTidyRoundInput): {
    readonly runIds: { readonly peg: string; readonly expectation: string; readonly belief: string };
    readonly peg: CharterRuntimeTidyJob;
    readonly expectation: CharterRuntimeExpectationJob;
    readonly belief: CharterRuntimeBeliefJob;
  } => {
    const runIds = Object.freeze({
      peg: `${input.roundId}-peg`,
      expectation: `${input.roundId}-exp`,
      belief: `${input.roundId}-bel`,
    });
    const peg: CharterRuntimeTidyJob = Object.freeze({
      kind: 'memory-tidy' as const,
      runId: runIds.peg,
      seg: input.seg,
      atEpochSeconds: input.atEpochSeconds,
      pegs: input.pegs,
      ...(input.topicStoreFile === undefined ? {} : { topicStoreFile: input.topicStoreFile }),
      ...(input.indexFile === undefined ? {} : { indexFile: input.indexFile }),
    });
    const expectation: CharterRuntimeExpectationJob = Object.freeze({
      kind: 'memory-expectation' as const,
      runId: runIds.expectation,
      seg: input.seg,
      atEpochSeconds: input.atEpochSeconds,
      deadlineEpochSeconds: input.deadlineEpochSeconds,
      ...(input.topicStoreFile === undefined ? {} : { topicStoreFile: input.topicStoreFile }),
      ...(input.chainFile === undefined ? {} : { chainFile: input.chainFile }),
      ...(input.paramsFile === undefined ? {} : { paramsFile: input.paramsFile }),
    });
    const belief: CharterRuntimeBeliefJob = Object.freeze({
      kind: 'memory-belief' as const,
      runId: runIds.belief,
      atEpochSeconds: input.atEpochSeconds,
      deadlineEpochSeconds: input.deadlineEpochSeconds,
      ...(input.topicStoreFile === undefined ? {} : { topicStoreFile: input.topicStoreFile }),
      ...(input.indexFile === undefined ? {} : { indexFile: input.indexFile }),
      ...(input.chainFile === undefined ? {} : { chainFile: input.chainFile }),
      ...(input.beliefStoreFile === undefined ? {} : { beliefStoreFile: input.beliefStoreFile }),
      ...(input.paramsFile === undefined ? {} : { paramsFile: input.paramsFile }),
      ...(input.readingsFile === undefined ? {} : { readingsFile: input.readingsFile }),
    });
    return Object.freeze({ runIds, peg, expectation, belief });
  };

  /** 台账 `params` 里**章程自己那几格**（与改前逐字相同；`params.job` 由 `journaledParamsOf` 另加）。 */
  const charterParamsOf = (job: CharterRuntimeJob): Readonly<Record<string, unknown>> => {
    if (job.kind === 'memory-write') {
      const input = inputOfMemoryWrite(job);
      return Object.freeze({ atEpochSeconds: input.atEpochSeconds, seg: memoryWriteFilesOf(input).seg });
    }
    if (job.kind === 'memory-tidy') {
      const input = inputOfTidy(job);
      return Object.freeze({ atEpochSeconds: input.atEpochSeconds, seg: input.seg });
    }
    if (job.kind === 'memory-expectation') {
      const input = inputOfExpectation(job);
      return Object.freeze({
        atEpochSeconds: input.atEpochSeconds,
        seg: input.seg,
        deadlineEpochSeconds: input.deadlineEpochSeconds,
      });
    }
    if (job.kind === 'memory-belief') {
      const input = inputOfBelief(job);
      return Object.freeze({ atEpochSeconds: input.atEpochSeconds, deadlineEpochSeconds: input.deadlineEpochSeconds });
    }
    if (job.kind === 'memory-maintain') return Object.freeze({ nowEpochSeconds: job.nowEpochSeconds });
    return Object.freeze({ ...(job.params ?? {}) });
  };

  /** 台账 `params` ＝ 章程那几格 ＋ **这件活的 JSON 副本**（〔B4〕续跑凭 `params.job` 把活重新造出来）。 */
  const journaledParamsOf = (job: CharterRuntimeJob): Readonly<Record<string, unknown>> => Object.freeze({
    ...charterParamsOf(job),
    [CHARTER_RUN_JOB_PARAM]: journalSpecOf(job),
  });

  /**
   * 〔B5c．N-1〕**入队即写台账**：把这件活先落成一份 `state.json`（`status:'running'`、`currentStepIndex:0`、
   * `params.job`），再让它进队列。这样「已入队、还没起跑」这段被断电／停服切断时，重启能按台账捞回来。
   *
   * 已经有台账（真跑过／上次断点）⇒ **不覆盖**：续跑位置仍由最后一条 `ok` 行算，绝不用「待跑」状态盖掉进度。
   */
  const journalPendingJob = (job: CharterRuntimeJob, extraParams?: Readonly<Record<string, unknown>>): void => {
    const dir = runDirOf(runsDir, job.runId);
    if (io.existsSync(stateFileOf(dir))) return;
    writeRunState(dir, newRunState({
      runId: job.runId,
      charterId: charterIdOf(job),
      charterVersion: charterVersionOf(job),
      params: extraParams === undefined
        ? journaledParamsOf(job)
        : Object.freeze({ ...journaledParamsOf(job), ...extraParams }),
      at: now(),
    }), io);
  };

  /**
   * 〔B5c．N-1〕一件活**一步都没起跑**就失败（章程拒收／未知能力／写盘失败）⇒ 把那份「入队即写」的台账
   * 从 `running` 改成 `failed` 并点名原因。为什么不留着 `running`：那会让重启后的续跑无限重排一件
   * 根本跑不起来的活，把真问题藏起来（点名、不猜重试、不无限重排）。
   * 已经跑过一步（`currentStepId` 非空／下标非 0）⇒ **不动**：进度归调度器，本件不覆盖。
   */
  const markNotStartedFailed = (job: CharterRuntimeJob, detail: string): void => {
    try {
      const dir = runDirOf(runsDir, job.runId);
      if (!io.existsSync(stateFileOf(dir))) return;
      const state = readRunState(dir, io);
      if (state === null || state.status !== 'running' || state.currentStepId !== null || state.currentStepIndex !== 0) return;
      writeRunState(dir, {
        ...state,
        status: 'failed',
        lastErrorCode: `runtime-error: ${detail}`,
        updatedAt: now(),
      }, io);
    } catch (error) {
      // 台账写不进不是「活没跑」的原因 ⇒ 只记一行，不掩盖原始错误。
      log(`[charter-runtime] ${job.runId} 没跑起来，且台账改不成 failed：${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const statusOf = (): CharterRuntimeStatus => Object.freeze({
    running,
    pumping,
    inFlight,
    queued: queue.length,
    completed,
    failed,
    runsDir,
    capabilities: capabilitiesOf(),
    charters,
    lastOutcomes: Object.freeze(outcomes.slice(-20)) as readonly CharterRuntimeOutcome[],
    resumed,
    resumeSkipped,
    blockedRounds: Object.freeze([...roundBlocks.values()]) as readonly CharterRoundBlockReading[],
  });

  const recordOutcome = (outcome: CharterRuntimeOutcome): void => {
    outcomes.push(outcome);
    if (outcome.status === 'completed') completed += 1;
    else if (outcome.status === 'failed' || outcome.status === 'blocked') failed += 1;
    log(`[charter-runtime] ${outcome.kind} ${outcome.runId} ⇒ ${outcome.status}`
      + `（跑了 ${outcome.executed.length} 步；${outcome.errorCode === null ? '无错误码' : outcome.errorCode}）`);
    // 〔B5b／B6·YEL-1〕一条前置链跑完 ⇒ 记账；只有**完成**才划掉欠账，两条都完成了才入队信念（顺序无关）。
    const roundId = roundIdOfRun.get(outcome.runId);
    if (roundId === undefined) return;
    const round = rounds.get(roundId);
    if (round === undefined) return;
    if (outcome.kind !== 'memory-tidy' && outcome.kind !== 'memory-expectation') return;
    if (outcome.status === 'completed') {
      round.remaining.delete(outcome.kind);
    } else {
      // 前置没办成（blocked／failed／skipped-batch）⇒ 欠账不划掉、信念不入队，点名留给人看见。
      noteRoundBlock({
        roundId,
        runId: outcome.runId,
        kind: outcome.kind,
        status: outcome.status,
        errorCode: outcome.errorCode,
        reason: `前置链没有 completed（${outcome.status}）⇒ 信念不入队，欠账留着（${round.remaining.size} 条里删不掉这一条）`,
      });
    }
    log(`[charter-runtime] 三条链（${roundId}）：${outcome.kind} 到 ${outcome.status}；`
      + `还剩 ${String(round.remaining.size)} 条前置链`);
    if (round.remaining.size > 0 || round.beliefEnqueued) return;
    round.beliefEnqueued = true;
    queue.push(round.beliefJob);
    log(`[charter-runtime] 三条链（${roundId}）：挂桩与期待都 completed ⇒ 入队信念 ${round.beliefJob.runId}`);
  };

  const outcomeOf = (kind: CharterRuntimeJob['kind'], runId: string, outcome: RunOutcome): CharterRuntimeOutcome => Object.freeze({
    kind,
    runId,
    charterId: outcome.charterId,
    status: outcome.status,
    executed: Object.freeze([...outcome.executed]) as readonly string[],
    attempts: outcome.attempts,
    stoppedAtStepId: outcome.stoppedAtStepId,
    errorCode: outcome.errorCode,
    stateFile: outcome.stateFile,
  });

  /** 跑一件活（每件活一个调度器：章程实例按 run 造，能力表共用）。 */
  const runJob = async (job: CharterRuntimeJob): Promise<void> => {
    const scheduler = createCharterScheduler({
      registry: base.registry,
      runsDir,
      io,
      now,
      ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
      log,
    });
    const charterId = charterIdOf(job);
    try {
      if (job.kind === 'memory-write') {
        const input = inputOfMemoryWrite(job);
        scheduler.registerCharter(memoryWriteCharterOf(input), `${charterId}:${job.runId}`);
        const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(job));
        recordOutcome(outcomeOf(job.kind, job.runId, outcome));
        return;
      }
      if (job.kind === 'memory-tidy') {
        const input = inputOfTidy(job);
        scheduler.registerCharter(memoryTidyCharterOf(input), `${charterId}:${job.runId}`);
        const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(job));
        recordOutcome(outcomeOf(job.kind, job.runId, outcome));
        return;
      }
      if (job.kind === 'memory-expectation') {
        const input = inputOfExpectation(job);
        scheduler.registerCharter(memoryExpectationCharterOf(input), `${charterId}:${job.runId}`);
        const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(job));
        recordOutcome(outcomeOf(job.kind, job.runId, outcome));
        return;
      }
      if (job.kind === 'memory-belief') {
        const input = inputOfBelief(job);
        scheduler.registerCharter(memoryBeliefCharterOf(input), `${charterId}:${job.runId}`);
        const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(job));
        recordOutcome(outcomeOf(job.kind, job.runId, outcome));
        return;
      }
      if (job.kind === 'custom') {
        // 〔B4〕换件：章程随活进来（`core/charter/**` 一行不改），能力由 `registerCapability` 事先挂好。
        scheduler.registerCharter(job.charter, `custom:${job.runId}`);
        const outcome = await scheduler.start(job.runId, job.charter.id, journaledParamsOf(job));
        recordOutcome(outcomeOf(job.kind, job.runId, outcome));
        return;
      }
      const input = inputOfMaintain(job);
      scheduler.registerCharter(memoryMaintainCharterOf(input), `${charterId}:${job.runId}`);
      const outcome = await scheduler.start(job.runId, charterId, journaledParamsOf(job));
      recordOutcome(outcomeOf(job.kind, job.runId, outcome));
    } catch (error) {
      // 「没跑起来」（章程拒收／台账写不进／未知能力）不猜重试：记一条 `failed`，原因点名，泵继续跑下一件。
      const detail = error instanceof Error ? error.message : String(error);
      markNotStartedFailed(job, detail);
      recordOutcome(Object.freeze({
        kind: job.kind,
        runId: job.runId,
        charterId,
        status: 'failed' as RunStatus,
        executed: Object.freeze([] as string[]) as readonly string[],
        attempts: 0,
        stoppedAtStepId: null,
        errorCode: `runtime-error: ${detail}`,
        stateFile: stateFileOf(runDirOf(runsDir, job.runId)),
      }));
    }
  };

  const resolveIdle = (): void => {
    if (pumping) return;
    while (idleWaiters.length > 0) {
      const waiter = idleWaiters.shift();
      if (waiter !== undefined) waiter();
    }
  };

  const pump = async (): Promise<void> => {
    try {
      while (running && queue.length > 0) {
        const job = queue.shift();
        if (job === undefined) break;
        inFlight = job.runId;
        await runJob(job);
        inFlight = null;
      }
    } finally {
      inFlight = null;
      pumping = false;
      resolveIdle();
    }
  };

  const ensurePump = (): void => {
    if (pumping || !running || queue.length === 0) return;
    pumping = true;
    void pump();
  };

  /**
   * 〔B5c〕**续跑时从台账现读一轮的依赖账**。
   * 〔B6·YEL-1〕**只有 `completed` 算办成**（与 `recordOutcome` 同一口径）：`blocked`／`failed`／`skipped-batch`
   * 都留在「还欠着」里，并记进 `status().blockedRounds` 点名——绝不因为「到终态了」就放信念跑。
   *
   * 读不动／没有台账 ⇒ **当作没完成**（宁可让信念等着，也不抢在缺前置的情况下跑）——点名的做法在
   * `resumeFromJournal` 里（这条信念会进 `resumeSkipped` 并记一行日志）；台账还在 `running` 的交给续跑主循环，
   * 不在这里点名（它不是失败，是还没跑完）。
   */
  const remainingOfRoundAtResume = (roundId: string): Set<'memory-tidy' | 'memory-expectation'> => {
    const remaining = new Set<'memory-tidy' | 'memory-expectation'>(['memory-tidy', 'memory-expectation']);
    const settle = (kind: 'memory-tidy' | 'memory-expectation', runId: string): void => {
      try {
        const state = readRunState(runDirOf(runsDir, runId), io);
        if (state === null) return; // 没有台账 ⇒ 留在欠账里（RED-1 的补账会补，主循环会捞）
        if (state.status === 'completed') {
          remaining.delete(kind);
          return;
        }
        if (state.status === 'running') return; // 还没跑完：主循环会续跑，不点名成失败
        noteRoundBlock({
          roundId,
          runId,
          kind,
          status: state.status,
          errorCode: state.lastErrorCode,
          reason: `台账停在 ${state.status}（不是 completed）⇒ 前置没办成，信念不入队（欠账留着）`,
        });
      } catch {
        /* 台账坏了 ⇒ 留在「还欠着」里；不猜它跑完过 */
      }
    };
    settle('memory-tidy', `${roundId}${TIDY_CHAIN_RUN_SUFFIXES.peg}`);
    settle('memory-expectation', `${roundId}${TIDY_CHAIN_RUN_SUFFIXES.expectation}`);
    return remaining;
  };

  /**
   * 〔B5c．N-1〕**续跑时的信念活**：优先按信念那份台账里的 `params.job` 原样取回（入队即写的那份，
   * 路径／截止时刻都跟当初一模一样）；台账还没写／坏了 ⇒ 按被捞回来的这条前置链的字段重建（改前口径）。
   */
  const beliefJobOfRoundAtResume = (
    roundId: string,
    resumedJob: CharterRuntimeTidyJob | CharterRuntimeExpectationJob | CharterRuntimeBeliefJob,
  ): CharterRuntimeBeliefJob => {
    const beliefRunId = `${roundId}${TIDY_CHAIN_RUN_SUFFIXES.belief}`;
    try {
      const state = readRunState(runDirOf(runsDir, beliefRunId), io);
      const rawJob = state === null ? undefined : state.params[CHARTER_RUN_JOB_PARAM];
      if (rawJob !== undefined) {
        const journaled = charterRuntimeJobFromJournal(rawJob);
        if (journaled !== null && journaled.kind === 'memory-belief') return journaled;
      }
    } catch {
      /* 台账坏了 ⇒ 走下面的重建（不静默：那条信念会带着重建出来的字段跑） */
    }
    const base = { kind: 'memory-belief' as const, runId: beliefRunId, atEpochSeconds: resumedJob.atEpochSeconds };
    if (resumedJob.kind === 'memory-tidy') {
      return Object.freeze({
        ...base,
        deadlineEpochSeconds: Math.floor(now() / 1000) + RESUME_LLM_BUDGET_SECONDS,
        ...(resumedJob.topicStoreFile === undefined ? {} : { topicStoreFile: resumedJob.topicStoreFile }),
        ...(resumedJob.indexFile === undefined ? {} : { indexFile: resumedJob.indexFile }),
      });
    }
    if (resumedJob.kind === 'memory-expectation') {
      return Object.freeze({
        ...base,
        deadlineEpochSeconds: resumedJob.deadlineEpochSeconds,
        ...(resumedJob.topicStoreFile === undefined ? {} : { topicStoreFile: resumedJob.topicStoreFile }),
        ...(resumedJob.chainFile === undefined ? {} : { chainFile: resumedJob.chainFile }),
        ...(resumedJob.paramsFile === undefined ? {} : { paramsFile: resumedJob.paramsFile }),
      });
    }
    return Object.freeze({
      ...base,
      deadlineEpochSeconds: resumedJob.deadlineEpochSeconds,
      ...(resumedJob.topicStoreFile === undefined ? {} : { topicStoreFile: resumedJob.topicStoreFile }),
      ...(resumedJob.indexFile === undefined ? {} : { indexFile: resumedJob.indexFile }),
      ...(resumedJob.chainFile === undefined ? {} : { chainFile: resumedJob.chainFile }),
      ...(resumedJob.beliefStoreFile === undefined ? {} : { beliefStoreFile: resumedJob.beliefStoreFile }),
      ...(resumedJob.paramsFile === undefined ? {} : { paramsFile: resumedJob.paramsFile }),
      ...(resumedJob.readingsFile === undefined ? {} : { readingsFile: resumedJob.readingsFile }),
    });
  };

  /**
   * 〔B5e·RED-1〕**从台账把一轮三条链的规格读回来**（形状不对 ⇒ `null`，由调用方跳过／点名）。
   * 这是「三份台账不是一次原子写」的恢复锚：任一份带 `round` 的台账都足以重建整轮。
   */
  const roundSpecFromState = (state: RunState): CharterRuntimeTidyRoundInput | null => {
    const raw = state.params[CHARTER_ROUND_SPEC_PARAM];
    if (!isPlainObject(raw)) return null;
    const roundId = raw['roundId'];
    const seg = raw['seg'];
    const atEpochSeconds = raw['atEpochSeconds'];
    const deadlineEpochSeconds = raw['deadlineEpochSeconds'];
    const pegs = raw['pegs'];
    if (typeof roundId !== 'string' || roundId.trim() === '' || typeof seg !== 'string' || seg.trim() === ''
      || !isFiniteNumber(atEpochSeconds) || !isFiniteNumber(deadlineEpochSeconds) || !Array.isArray(pegs)) {
      return null;
    }
    const optionalText = (key: string): string | undefined => {
      const value = raw[key];
      return typeof value === 'string' && value !== '' ? value : undefined;
    };
    const topicStoreFile = optionalText('topicStoreFile');
    const indexFile = optionalText('indexFile');
    const chainFile = optionalText('chainFile');
    const beliefStoreFile = optionalText('beliefStoreFile');
    const paramsFile = optionalText('paramsFile');
    const readingsFile = optionalText('readingsFile');
    return Object.freeze({
      roundId,
      seg,
      atEpochSeconds,
      deadlineEpochSeconds,
      pegs: pegs as readonly MemoryTidyPegNode[],
      ...(topicStoreFile === undefined ? {} : { topicStoreFile }),
      ...(indexFile === undefined ? {} : { indexFile }),
      ...(chainFile === undefined ? {} : { chainFile }),
      ...(beliefStoreFile === undefined ? {} : { beliefStoreFile }),
      ...(paramsFile === undefined ? {} : { paramsFile }),
      ...(readingsFile === undefined ? {} : { readingsFile }),
    });
  };

  /**
   * 〔B4／B6〕**扫台账捞未完成的 run**（断电续跑）：捞 `state.status === 'running'` 的——
   * 带 `params.job` 的按 `params.job` 重建（B1 写链）；缺 `params.job` 的（tidy／maintain 直跑路径）
   * 按章程从 `state.params` ＋ 计划件重建（`resumeJobFromLedgerState`）。
   * 已经在队列里／正在飞的跳过（不重复排）；重建不出来／`job.runId` 与目录名对不上 ⇒ 记 `resumeSkipped`（不静默清）。
   * `blocked`／`skipped-batch` 一律不动：那要等显式 `run`，本件不发明策略。
   */
  const resumeFromJournal = (): { readonly queued: readonly string[]; readonly skipped: readonly string[] } => {
    const queued: string[] = [];
    const skipped: string[] = [];
    const inQueue = new Set(queue.map((job) => job.runId));

    // 〔B5e·RED-1〕先补一轮里缺的前置台账：三份台账不是一次原子写的，崩溃落在「期待那份」上时盘上只剩挂桩。
    // 扫所有 running 台账里随活落盘的 `round` 规格，缺哪一份（挂桩／期待／信念）就按同一轮**原样重建并补写**，
    // 这样下面的主循环能像「三份都在」一样把它们捞回来排上，而不是把这一轮的期待链与信念静默丢掉。
    const roundSpecs = new Map<string, CharterRuntimeTidyRoundInput>();
    for (const name of io.listSync(runsDir)) {
      if (typeof name !== 'string' || name.trim() === '' || name.includes('..')) continue;
      let state: RunState | null = null;
      try {
        state = readRunState(runDirOf(runsDir, name), io);
      } catch {
        continue;
      }
      if (state === null || state.status !== 'running') continue;
      const spec = roundSpecFromState(state);
      if (spec !== null) roundSpecs.set(spec.roundId, spec);
    }
    for (const spec of roundSpecs.values()) {
      const jobs = tidyRoundJobsOf(spec);
      for (const job of [jobs.peg, jobs.expectation, jobs.belief]) {
        journalPendingJob(job, { [CHARTER_ROUND_SPEC_PARAM]: roundSpecOf(spec) });
      }
    }

    for (const name of io.listSync(runsDir)) {
      if (typeof name !== 'string' || name.trim() === '' || name.includes('..') || name === '') continue;
      if (inQueue.has(name) || inFlight === name) continue;
      let state: RunState | null = null;
      try {
        state = readRunState(runDirOf(runsDir, name), io);
      } catch {
        skipped.push(name);
        continue;
      }
      if (state === null || state.status !== 'running') continue;
      // 〔B6·YEL-6〕旧版本台账不许按新步骤表续跑：版本闸在调度器里会抛，但那样会把「这一轮怎么没跑」
      // 记成一次 failed 运行；这里先在续跑扫描里点名——旧 v1 五步台账（停在 belief.round／chain.settle）不排，
      // 也绝不静默标 completed（那等于把 belief／settle 两步悄悄跳过）。
      const codeVersion = CHARTER_VERSION_OF_ID[state.charterId] as number | undefined;
      if (codeVersion !== undefined && state.charterVersion !== codeVersion) {
        skipped.push(name);
        noteRoundBlock({
          roundId: tidyRoundIdOfRunId(name),
          runId: name,
          kind: KIND_OF_CHARTER_ID[state.charterId] ?? null,
          status: 'stale-version',
          errorCode: state.lastErrorCode,
          reason: `台账是章程 v${String(state.charterVersion)}（旧步骤表），代码是 v${String(codeVersion)}`
            + ' ⇒ 不按新表续跑，更不许静默标 completed；留给人处理',
        });
        continue;
      }
      // 〔B6〕直跑路径（tidy／maintain）不写 `params.job`：缺 `job` 时按章程重建；`job` 在但形状不对仍走原口径（skip，不猜）。
      const rawJob = state.params[CHARTER_RUN_JOB_PARAM];
      const job = rawJob === undefined
        ? resumeJobFromLedgerState(name, state, runsDir, io, now)
        : charterRuntimeJobFromJournal(rawJob);
      if (job === null || job.runId !== name) {
        skipped.push(name);
        continue;
      }
      // 〔B5c〕一轮三条链：续跑时**从三份台账现读**依赖账（不靠内存里那张表）。
      // - 前置（挂桩／期待）各自入队，谁 **completed** 就扣谁（〔B6·YEL-1〕blocked／failed／skipped-batch 不扣）；
      // - 信念只在前置都完成之后入队：前置没完成 ⇒ 这次不排它（留账上，前置跑完由 `recordOutcome` 排上），
      //   并记进 `resumeSkipped` 点名「这次没排它」，不静默。
      const roundIdOfJob = (job.kind === 'memory-tidy' || job.kind === 'memory-expectation' || job.kind === 'memory-belief')
        ? tidyRoundIdOfRunId(job.runId)
        : null;
      if (roundIdOfJob !== null
        && (job.kind === 'memory-tidy' || job.kind === 'memory-expectation' || job.kind === 'memory-belief')) {
        if (!rounds.has(roundIdOfJob)) {
          rounds.set(roundIdOfJob, {
            runIds: Object.freeze({
              peg: `${roundIdOfJob}${TIDY_CHAIN_RUN_SUFFIXES.peg}`,
              expectation: `${roundIdOfJob}${TIDY_CHAIN_RUN_SUFFIXES.expectation}`,
              belief: `${roundIdOfJob}${TIDY_CHAIN_RUN_SUFFIXES.belief}`,
            }),
            beliefJob: beliefJobOfRoundAtResume(roundIdOfJob, job),
            remaining: remainingOfRoundAtResume(roundIdOfJob),
            beliefEnqueued: false,
          });
          for (const suffix of roundChainSuffixesOf()) {
            roundIdOfRun.set(`${roundIdOfJob}${suffix}`, roundIdOfJob);
          }
        }
        const round = rounds.get(roundIdOfJob);
        if (job.kind === 'memory-belief' && round !== undefined && round.remaining.size > 0) {
          const waiting = [...round.remaining].join('、');
          skipped.push(name);
          log(`[charter-runtime] 续跑：信念 ${name} 的前置链还没 completed（还差 ${waiting}）⇒ 这次不排它，`
            + '等前置跑完由依赖账入队');
          continue;
        }
      }
      queue.push(job);
      inQueue.add(name);
      queued.push(name);
    }
    return { queued, skipped };
  };

  const maintenanceIntervalMs = options.maintenanceIntervalMs ?? 0;
  const start = async (): Promise<CharterRuntimeStatus> => {
    if (!running) {
      running = true;
      const picked = resumeFromJournal();
      resumed = Object.freeze(picked.queued);
      resumeSkipped = Object.freeze(picked.skipped);
      log(`[charter-runtime] start（台账 ${runsDir}；能力 ${String(capabilitiesOf().length)} 个；章程 ${String(charters.length)} 本；`
        + `从台账捞回 ${String(picked.queued.length)} 件${picked.skipped.length === 0 ? '' : `；跳过 ${picked.skipped.join('、')}`}）`);
    }
    if (maintenanceIntervalMs > 0 && maintenanceTimer === null) {
      // 〔cutover〕有界维护 loop：只扫 `running` 台账（崩溃/半路），不自动重试 blocked；
      // 定时器 unref，不阻止进程退出；stop() 清掉。
      maintenanceTimer = setInterval(() => {
        if (!running) return;
        try {
          const picked = resumeFromJournal();
          if (picked.queued.length > 0) {
            resumed = Object.freeze([...resumed, ...picked.queued]);
            log(`[charter-runtime] 维护 loop 捞回 ${String(picked.queued.length)} 件（${picked.queued.join('、')}）`);
          }
          ensurePump();
        } catch (error) {
          log(`[charter-runtime] 维护 loop 扫描失败（不吞后续）：${error instanceof Error ? error.message : String(error)}`);
        }
      }, maintenanceIntervalMs);
      maintenanceTimer.unref?.();
    }
    ensurePump();
    return statusOf();
  };

  const stop = async (): Promise<CharterRuntimeStatus> => {
    if (maintenanceTimer !== null) {
      clearInterval(maintenanceTimer);
      maintenanceTimer = null;
    }
    if (running) {
      running = false;
      log(`[charter-runtime] stop（收尾在飞的那一拍；队列里还剩 ${String(queue.length)} 件）`);
    }
    if (pumping) {
      await new Promise<void>((resolve) => { idleWaiters.push(resolve); });
    }
    return statusOf();
  };

  const enqueue = (job: CharterRuntimeJob): CharterRuntimeEnqueueReading => {
    if (job === null || typeof job !== 'object') fail(`入队须为对象：${JSON.stringify(job)}`);
    const kind = (job as { readonly kind?: unknown }).kind;
    if (typeof kind !== 'string' || !KNOWN_KINDS.includes(kind as CharterRuntimeJob['kind'])) {
      fail(`不认识的活的 kind＝${JSON.stringify(kind)}（本 runtime 只认 ${KNOWN_KINDS.join('／')}）⇒ 拒收，不猜章程。`);
    }
    if (typeof job.runId !== 'string' || job.runId.trim() === '') fail(`runId 须为非空字符串：${JSON.stringify(job.runId)}`);
    if ((job.kind === 'memory-expectation' || job.kind === 'memory-belief') && options.llm === undefined) {
      fail(`${job.kind} 活（${job.runId}）要模型，但 runtime 没注入 llm 端口 ⇒ 拒收（不假装成功、不空跑一条 blocked 台账）。`);
    }
    if (job.kind === 'custom' && (job.charter === null || typeof job.charter !== 'object')) {
      fail(`custom 活（${job.runId}）必须自带一本章程（job.charter）；不猜章程。`);
    }
    // 排队位置在**起泵之前**算死（泵会立刻把它取走，所以不能报「现在还剩几件」）。
    const position = queue.length;
    // 〔B5c．N-1〕**先落台账、再进队列**：这一步之后，这件活即使一毫秒都没跑也被记在盘上，
    // 重启时 `resumeFromJournal` 能把它捞回来（写不进 ⇒ 抛，不入队：不假装收下了）。
    journalPendingJob(job);
    queue.push(job);
    ensurePump();
    return Object.freeze({ accepted: true, queueLength: position + 1, position });
  };

  /**
   * 〔B5b〕**打包完成后入队一轮三条链**：挂桩（`charter.daypart-tidy`）与期待（`charter.memory-expectation`）
   * **各自一件活、各自一本章程、各自一份台账**，顺序可换（`order`）；两条都**完成**后，
   * 由 `recordOutcome` 的记账**才**把信念（`charter.memory-belief`）入队。
   *
   * 信念活在这里就备好（`beliefJob`），但**不排队**：它只在依赖账清零时进队列。
   */
  const enqueueTidyRound = (input: CharterRuntimeTidyRoundInput): CharterRuntimeTidyRoundReading => {
    if (input === null || typeof input !== 'object') fail(`一轮三条链须为对象：${JSON.stringify(input)}`);
    if (typeof input.roundId !== 'string' || input.roundId.trim() === '') fail(`roundId 须为非空字符串：${JSON.stringify(input.roundId)}`);
    if (rounds.has(input.roundId)) fail(`roundId ${JSON.stringify(input.roundId)} 已经入过队（同一轮不重复入队；重跑走 runId 幂等）`);
    if (options.llm === undefined) {
      fail(`三条链（${input.roundId}）里有两条要模型，但 runtime 没注入 llm 端口 ⇒ 拒收（不假装成功）`);
    }
    const { runIds, peg: pegJob, expectation: expectationJob, belief: beliefJob } = tidyRoundJobsOf(input);
    rounds.set(input.roundId, {
      runIds,
      beliefJob,
      remaining: new Set(['memory-tidy', 'memory-expectation']),
      beliefEnqueued: false,
    });
    roundIdOfRun.set(runIds.peg, input.roundId);
    roundIdOfRun.set(runIds.expectation, input.roundId);
    roundIdOfRun.set(runIds.belief, input.roundId);
    const order = input.order ?? 'peg-first';
    const position = queue.length;
    // 〔B5c．N-1〕**三件活全部先落台账、再进队列**（信念那件也落：它不进队列，但「这一轮有它」要留痕）。
    // 于是「停服窗口里刚入队、一条都没跑」的这一轮，重启后三份台账都在：前置各自续跑，信念按依赖账跟上。
    // 〔B5e·RED-1〕每份台账都随活落一份**整轮规格**（`round` 键）：三份不是一次原子写，崩溃夹在中间时，
    // 续跑凭任一份就能把缺的挂桩／期待**原样补回来**（含调用方给的路径），这一轮不会静默丢因果。
    const roundSpec = roundSpecOf(input);
    journalPendingJob(pegJob, { [CHARTER_ROUND_SPEC_PARAM]: roundSpec });
    journalPendingJob(expectationJob, { [CHARTER_ROUND_SPEC_PARAM]: roundSpec });
    journalPendingJob(beliefJob, { [CHARTER_ROUND_SPEC_PARAM]: roundSpec });
    // 两条链各自入队（顺序可换：它们互不读对方的产物）。信念不在这里排队。
    for (const job of order === 'expectation-first' ? [expectationJob, pegJob] : [pegJob, expectationJob]) {
      queue.push(job);
    }
    log(`[charter-runtime] 三条链（${input.roundId}）：入队 ${order === 'expectation-first' ? '期待 → 挂桩' : '挂桩 → 期待'}`
      + `；信念 ${runIds.belief} 等两条都完成`);
    ensurePump();
    return Object.freeze({
      accepted: true,
      roundId: input.roundId,
      runIds: Object.freeze({ peg: runIds.peg, expectation: runIds.expectation, belief: null }),
      queued: Object.freeze([pegJob.runId, expectationJob.runId]) as readonly string[],
      position,
    });
  };

  /** 〔B4〕换件：往常驻能力表里挂一个新能力（重名 ⇒ `registry.register` 抛，不静默覆盖）。 */
  const registerCapability = (name: string, handler: CharterHandler): void => {
    base.registry.register(name, handler);
    log(`[charter-runtime] 换件：挂上能力 '${name}'（现共 ${String(base.registry.names().length)} 个；调度器一行未改）`);
  };

  const whenIdle = (): Promise<readonly CharterRuntimeOutcome[]> => {
    if (!pumping && queue.length === 0) return Promise.resolve(Object.freeze([...outcomes]) as readonly CharterRuntimeOutcome[]);
    return new Promise<readonly CharterRuntimeOutcome[]>((resolve) => {
      idleWaiters.push(() => { resolve(Object.freeze([...outcomes]) as readonly CharterRuntimeOutcome[]); });
    });
  };

  return Object.freeze({ start, stop, enqueue, enqueueTidyRound, registerCapability, statusOf, whenIdle });
}

/* ── 〔B5c．N-5〕停服兜底：等收尾，但有上限，绝不挂死 ──────────────────────── */

/**
 * 停服时最多等 `stop()` 多久（毫秒）。这是一个**等待上限**，不是业务数值：
 * 在飞的模型调用可能长达 `ui-api.ts` 的单枪预算，本件不替它定业务超时，只给「进程别永远不退」一个界。
 */
export const DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS = 15_000;

/** 停服兜底的读数：`timedOut:true` ⇒ 到点还没收尾（读数按此刻状态给，进程该走了）。 */
export interface CharterShutdownReading {
  readonly timedOut: boolean;
  readonly status: CharterRuntimeStatus;
}

/**
 * 〔B5c．N-5〕**停服兜底**：调 `stop()` 等它收尾，但最多等 `timeoutMs`。
 *
 * 为什么需要：`stop()` 要等在飞那一拍跑完；模型端口卡住（网络／端点不吭声）时它永远不 resolve，
 * `serve.ts` 的 SIGINT 就会挂死在那里——用户按了 Ctrl+C 也退不掉。
 * 到点 ⇒ 回 `{timedOut:true, status: <此刻读数>}`，由调用方报一行并退出；
 * 在飞的活与队里剩下的活都已在台账里，下次起服务按台账续跑，不丢。
 *
 * `stop()` 自己的异常不在这里吞：`stop()` 拒了 ⇒ 本函数也拒（由调用方报错退出）。
 */
export async function stopCharterRuntimeWithin(
  runtime: Pick<CharterRuntime, 'stop' | 'statusOf'>,
  timeoutMs: number = DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS,
): Promise<CharterShutdownReading> {
  if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error(`[charter-runtime] 停服等待上限须为正数（毫秒；拿到 ${JSON.stringify(timeoutMs)}）`);
  }
  let timer: unknown = null;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => { resolve('timeout'); }, timeoutMs);
  });
  const stopped = runtime.stop().then(
    (status) => ({ ok: true as const, status }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  const raced = await Promise.race([stopped, timeout]);
  if (timer !== null) (globalThis as unknown as { clearTimeout: (id: unknown) => void }).clearTimeout(timer);
  if (raced === 'timeout') return Object.freeze({ timedOut: true, status: runtime.statusOf() });
  if (!raced.ok) throw raced.error;
  return Object.freeze({ timedOut: false, status: raced.status });
}
