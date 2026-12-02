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

import { NODE_IO, readCharterOutput, readRunState, runDirOf, stateFileOf } from '../core/charter/index.js';
import type { CharterDefinition, CharterHandler, CharterIo, RunOutcome, RunState, RunStatus } from '../core/charter/index.js';
import { createCharterScheduler } from '../core/charter/scheduler.js';
import { MEMORY_MAINTAIN_CHARTER_ID, memoryMaintainCharterOf } from '../core/charter/memory-maintain.js';
import type { MemoryMaintainCharterInput } from '../core/charter/memory-maintain.js';
import { MEMORY_TIDY_CHARTER_ID, MEMORY_TIDY_STEP_IDS, memoryTidyCharterOf } from '../core/charter/memory-tidy.js';
import type { MemoryTidyCharterInput, MemoryTidyPegNode } from '../core/charter/memory-tidy.js';
import { MEMORY_WRITE_CHARTER_ID, memoryWriteCharterOf, memoryWriteFilesOf } from '../core/charter/memory-write.js';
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

/** `charter.daypart-tidy` 的一件活（整理 → 挂桩 → 期待 → 信念 → 结账）。 */
export interface CharterRuntimeTidyJob {
  readonly kind: 'memory-tidy';
  readonly runId: string;
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly deadlineEpochSeconds: number;
  readonly pegs: readonly MemoryTidyPegNode[];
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

/** 队里的一件活（四种；`kind` 不认识 ⇒ `enqueue` 点名拒绝，不猜）。 */
export type CharterRuntimeJob = CharterRuntimeWriteJob | CharterRuntimeTidyJob | CharterRuntimeMaintainJob | CharterRuntimeCustomJob;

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
  /** 〔B4〕扫到但**没**捞的 runId（台账坏了／没带 `params.job`／runId 对不上；点名，不静默清）。 */
  readonly resumeSkipped: readonly string[];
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
  /** 入队（**不跑**）；`kind` 不认识／tidy 活没有 llm 端口 ⇒ 抛并点名（不猜、不静默丢）。 */
  enqueue(job: CharterRuntimeJob): CharterRuntimeEnqueueReading;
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
  'memory-maintain': MEMORY_MAINTAIN_CHARTER_ID,
});

/** 认得的 `kind`（`custom` 是换件入口，不是内建章程）。 */
const KNOWN_KINDS: readonly CharterRuntimeJob['kind'][] = Object.freeze([
  'memory-write', 'memory-tidy', 'memory-maintain', 'custom',
] as CharterRuntimeJob['kind'][]);

/** 一件活用哪本内建章程（`custom` ⇒ 用它自己带的那本）。 */
const charterIdOf = (job: CharterRuntimeJob): string =>
  (job.kind === 'custom' ? job.charter.id : KIND_OF_CHARTER[job.kind]);

/** 台账 `params` 里放 job 的那一格名（B4 的续跑凭它把活重新造出来）。 */
export const CHARTER_RUN_JOB_PARAM = 'job';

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
    const deadlineEpochSeconds = raw['deadlineEpochSeconds'];
    const pegs = raw['pegs'];
    if (typeof seg !== 'string' || !isFiniteNumber(atEpochSeconds)
      || !isFiniteNumber(deadlineEpochSeconds) || !Array.isArray(pegs)) return null;
    if (!pegs.every((peg) => isPlainObject(peg) && typeof peg['peg'] === 'string')) return null;
    return Object.freeze({
      kind: 'memory-tidy' as const,
      runId,
      seg,
      atEpochSeconds,
      deadlineEpochSeconds,
      pegs: Object.freeze(pegs as unknown[]) as readonly MemoryTidyPegNode[],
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
 * 〔B6〕从**缺 `params.job` 的直跑台账**把活重建出来（只认 B2 的 tidy／maintain 两本；其余 ⇒ `null`）。
 * B1 的写链走常驻 runtime 的 `enqueue`，台账里带 `params.job`，用不到这里；tidy／maintain 是
 * `ui-api.ts` 里 `await runMemoryTidyCharter`／`runMemoryMaintainCharter` 直跑，台账只写自己的那几格
 * （tidy＝`{seg, atEpochSeconds}`，maintain＝`{nowEpochSeconds}`）。这里按章程从「台账参数 ＋ 计划件」把活找回来：
 * - maintain：`nowEpochSeconds` 就在 `state.params` 里，直接重建（落点用产品缺省，与直跑调用一致）；
 * - tidy：`seg`／`atEpochSeconds` 在 `state.params` 里，`pegs` 从计划件 `outputs/tidy.plan.json` 的 body 读回，
 *   `deadlineEpochSeconds` 此刻重发（见 `RESUME_LLM_BUDGET_SECONDS`）。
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
    const deadlineEpochSeconds = Math.floor(now() / 1000) + RESUME_LLM_BUDGET_SECONDS;
    return Object.freeze({
      kind: 'memory-tidy' as const,
      runId: name,
      seg,
      atEpochSeconds,
      deadlineEpochSeconds,
      pegs: Object.freeze(pegs as unknown[]) as readonly MemoryTidyPegNode[],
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

/** 建一份常驻 runtime（不建目录、不读盘；第一次写台账时调度器自己落盘）。 */
export function createCharterRuntime(options: CharterRuntimeOptions = {}): CharterRuntime {
  const runsDir = options.runsDir ?? CHARTER_RUNS_DIR;
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());
  const log = options.log ?? ((): void => { /* 缺省不记 */ });

  // ① 能力表常驻：B1 的 3 个 ＋ B2 的 7 个（注册一次；重名会抛，不静默覆盖）。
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
  registerMemoryTidyCapabilities(base, {
    io,
    now,
    ...(options.llm === undefined ? {} : { llm: options.llm }),
  });
  registerMemoryMaintainCapabilities(base, { io, now });
  /** 常驻能力表里**现取**的能力名（换件新挂的能力这就能看见，不另存一份会发霉的快照）。 */
  const capabilitiesOf = (): readonly string[] => Object.freeze([...base.registry.names()]);
  const charters = Object.freeze([MEMORY_WRITE_CHARTER_ID, MEMORY_TIDY_CHARTER_ID, MEMORY_MAINTAIN_CHARTER_ID] as readonly string[]);

  const queue: CharterRuntimeJob[] = [];
  const outcomes: CharterRuntimeOutcome[] = [];
  let running = false;
  let pumping = false;
  let inFlight: string | null = null;
  let completed = 0;
  let failed = 0;
  let resumed: readonly string[] = Object.freeze([]);
  let resumeSkipped: readonly string[] = Object.freeze([]);
  const idleWaiters: (() => void)[] = [];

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
  });

  const recordOutcome = (outcome: CharterRuntimeOutcome): void => {
    outcomes.push(outcome);
    if (outcome.status === 'completed') completed += 1;
    else if (outcome.status === 'failed' || outcome.status === 'blocked') failed += 1;
    log(`[charter-runtime] ${outcome.kind} ${outcome.runId} ⇒ ${outcome.status}`
      + `（跑了 ${outcome.executed.length} 步；${outcome.errorCode === null ? '无错误码' : outcome.errorCode}）`);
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
    /** 台账 `params`：章程自己的那几格 ＋ **这件活的 JSON 副本**（B4 续跑凭它把活重新造出来）。 */
    const journaled = (params: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> => Object.freeze({
      ...params,
      [CHARTER_RUN_JOB_PARAM]: journalSpecOf(job),
    });
    try {
      if (job.kind === 'memory-write') {
        const input: MemoryWriteCharterInput = {
          runId: job.runId,
          runsDir,
          recordsDir: job.recordsDir ?? MEMORY_WRITE_RECORDS_DIR,
          storeFile: job.storeFile ?? MEMORY_WRITE_STORE_FILE,
          indexFile: job.indexFile ?? MEMORY_WRITE_INDEX_FILE,
          atEpochSeconds: job.atEpochSeconds,
          recordLines: job.recordLines,
        };
        scheduler.registerCharter(memoryWriteCharterOf(input), `${charterId}:${job.runId}`);
        const outcome = await scheduler.start(job.runId, charterId, journaled({
          atEpochSeconds: input.atEpochSeconds,
          seg: memoryWriteFilesOf(input).seg,
        }));
        recordOutcome(outcomeOf(job.kind, job.runId, outcome));
        return;
      }
      if (job.kind === 'memory-tidy') {
        const input: MemoryTidyCharterInput = {
          runId: job.runId,
          runsDir,
          seg: job.seg,
          atEpochSeconds: job.atEpochSeconds,
          deadlineEpochSeconds: job.deadlineEpochSeconds,
          pegs: job.pegs,
          topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
          indexFile: job.indexFile ?? MEMORY_TIDY_INDEX_FILE,
          chainFile: job.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
          beliefStoreFile: job.beliefStoreFile ?? MEMORY_TIDY_BELIEF_STORE_FILE,
          paramsFile: job.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
          readingsFile: job.readingsFile ?? MEMORY_TIDY_BELIEF_READINGS_FILE,
        };
        scheduler.registerCharter(memoryTidyCharterOf(input), `${charterId}:${job.runId}`);
        const outcome = await scheduler.start(job.runId, charterId, journaled({
          atEpochSeconds: input.atEpochSeconds,
          seg: input.seg,
        }));
        recordOutcome(outcomeOf(job.kind, job.runId, outcome));
        return;
      }
      if (job.kind === 'custom') {
        // 〔B4〕换件：章程随活进来（`core/charter/**` 一行不改），能力由 `registerCapability` 事先挂好。
        scheduler.registerCharter(job.charter, `custom:${job.runId}`);
        const outcome = await scheduler.start(job.runId, job.charter.id, journaled(job.params ?? {}));
        recordOutcome(outcomeOf(job.kind, job.runId, outcome));
        return;
      }
      const input: MemoryMaintainCharterInput = {
        runId: job.runId,
        runsDir,
        nowEpochSeconds: job.nowEpochSeconds,
        topicStoreFile: job.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
        chainFile: job.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
        paramsFile: job.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
      };
      scheduler.registerCharter(memoryMaintainCharterOf(input), `${charterId}:${job.runId}`);
      const outcome = await scheduler.start(job.runId, charterId, journaled({ nowEpochSeconds: input.nowEpochSeconds }));
      recordOutcome(outcomeOf(job.kind, job.runId, outcome));
    } catch (error) {
      // 「没跑起来」（章程拒收／台账写不进／未知能力）不猜重试：记一条 `failed`，原因点名，泵继续跑下一件。
      const detail = error instanceof Error ? error.message : String(error);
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
      // 〔B6〕直跑路径（tidy／maintain）不写 `params.job`：缺 `job` 时按章程重建；`job` 在但形状不对仍走原口径（skip，不猜）。
      const rawJob = state.params[CHARTER_RUN_JOB_PARAM];
      const job = rawJob === undefined
        ? resumeJobFromLedgerState(name, state, runsDir, io, now)
        : charterRuntimeJobFromJournal(rawJob);
      if (job === null || job.runId !== name) {
        skipped.push(name);
        continue;
      }
      queue.push(job);
      inQueue.add(name);
      queued.push(name);
    }
    return { queued, skipped };
  };

  const start = async (): Promise<CharterRuntimeStatus> => {
    if (!running) {
      running = true;
      const picked = resumeFromJournal();
      resumed = Object.freeze(picked.queued);
      resumeSkipped = Object.freeze(picked.skipped);
      log(`[charter-runtime] start（台账 ${runsDir}；能力 ${String(capabilitiesOf().length)} 个；章程 ${String(charters.length)} 本；`
        + `从台账捞回 ${String(picked.queued.length)} 件${picked.skipped.length === 0 ? '' : `；跳过 ${picked.skipped.join('、')}`}）`);
    }
    ensurePump();
    return statusOf();
  };

  const stop = async (): Promise<CharterRuntimeStatus> => {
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
    if (job.kind === 'memory-tidy' && options.llm === undefined) {
      fail(`tidy 活（${job.runId}）要模型，但 runtime 没注入 llm 端口 ⇒ 拒收（不假装成功、不空跑一条 blocked 台账）。`);
    }
    if (job.kind === 'custom' && (job.charter === null || typeof job.charter !== 'object')) {
      fail(`custom 活（${job.runId}）必须自带一本章程（job.charter）；不猜章程。`);
    }
    // 排队位置在**起泵之前**算死（泵会立刻把它取走，所以不能报「现在还剩几件」）。
    const position = queue.length;
    queue.push(job);
    ensurePump();
    return Object.freeze({ accepted: true, queueLength: position + 1, position });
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

  return Object.freeze({ start, stop, enqueue, registerCapability, statusOf, whenIdle });
}
