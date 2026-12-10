/**
 * core/charter/ledger.ts —— 〔B0〕**run 台账：`state.json` ＋ `steps.jsonl`（纯形状＋读写，路径可注入）**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` §三.2：
 * - `charter-runs/<runId>/state.json`：这一轮跑到第几步、当前尝试、失败原因；
 * - `charter-runs/<runId>/steps.jsonl`：每成功一步追加一行（stepId、状态、产出文件、时间、尝试次数）；
 * - 重启时扫未完成的 run：从最后一条成功 step 的下一步接着跑。
 *
 * ## 三句话
 * 1. **只往后接**：`steps.jsonl` 一行一次尝试，永不改写、永不重排（改就重写整个文件了）。
 * 2. **`state.json` 是索引，`steps.jsonl` 是事实**：续跑位置**只**由最后一条 `ok` 行算出来，
 *    `state.json` 丢了也能续（读数里会标 `stateFromLedger`）。
 * 3. **路径全部注入**：`runsDir` 是参数，测试指 `_tmp/**`，产品指 `app/runtime/charter-runs`；
 *    本件不硬编码任何落点，也不取时钟（`at` 由调用方给）。
 *
 * ## 本件不做什么
 * 不判业务、不决定失败怎么办（那是章程的 `onError`，调度器只执行）、不重试。
 */

import { join } from 'node:path';

import { NODE_IO, readJsonFile, writeJsonFileAtomic } from './atomic.js';
import type { CharterAtomicWrite, CharterIo } from './atomic.js';

/** 台账状态文件的版本（形状变化才动；与章程 `version` 无关）。 */
export const CHARTER_STATE_VERSION = 1;

/** `steps.jsonl` 行版本。 */
export const CHARTER_STEP_LINE_VERSION = 1;

/**
 * 一轮的状态（`state.json` 的全部内容）。
 * - `running`：这一轮还在走；
 * - `completed`：全部步骤 ok；
 * - `blocked`：某步失败停下（含**重试用尽**），等下一次 `run` 再试；
 * - `skipped-batch`：某步 `skip-batch` 跳过，整轮停下等下一批；
 * - `failed`：**契约破坏**（模块抛异常／回形状不对），不是业务失败。
 */
export type RunStatus = 'running' | 'completed' | 'blocked' | 'skipped-batch' | 'failed';

export interface RunState {
  readonly stateVersion: number;
  readonly runId: string;
  readonly charterId: string;
  readonly charterVersion: number;
  readonly params: Readonly<Record<string, unknown>>;
  readonly status: RunStatus;
  /** 当前（或最后）一步的 id；跑完 ⇒ `null`。 */
  readonly currentStepId: string | null;
  /** 当前步的下标（跑完 ＝ 步数）。 */
  readonly currentStepIndex: number;
  /** 当前步在本轮里已用掉的尝试次数（0 ＝ 还没发过请求）。 */
  readonly attempt: number;
  readonly lastErrorCode: string | null;
  readonly startedAt: number;
  readonly updatedAt: number;
}

/** 一行台账的状态：`ok` 成功／`failed` 用尽失败／`retry` 失败将重试／`skipped` 跳过等下一批。 */
export type StepLineStatus = 'ok' | 'failed' | 'retry' | 'skipped';

/** `steps.jsonl` 的一行（一次尝试）。 */
export interface StepLine {
  readonly lineVersion: number;
  readonly at: number;
  readonly runId: string;
  readonly stepId: string;
  readonly stepIndex: number;
  readonly attempt: number;
  readonly status: StepLineStatus;
  /** 这次尝试真正落盘的产出文件（`ok` 时非空）。 */
  readonly outputs: readonly string[];
  readonly errorCode: string | null;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter] ${message}`);
}

const RUN_STATUSES: readonly RunStatus[] = Object.freeze(['running', 'completed', 'blocked', 'skipped-batch', 'failed']);
const LINE_STATUSES: readonly StepLineStatus[] = Object.freeze(['ok', 'failed', 'retry', 'skipped']);

/** `runId` 要当目录名用 ⇒ 只许安全字符（不许 `..`／分隔符，不许空）。 */
const SAFE_RUN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u;

/** 校验 `runId`（要拼路径，先挡住穿越与分隔符）。 */
export function assertRunId(runId: unknown): string {
  if (typeof runId !== 'string' || !SAFE_RUN_ID.test(runId) || runId.includes('..')) {
    fail(`runId=${JSON.stringify(runId)} 不能当台账目录名（只许 [A-Za-z0-9._-]，且不含 '..'）`);
  }
  return runId;
}

/** 这一轮的台账目录（`<runsDir>/<runId>`）。 */
export function runDirOf(runsDir: string, runId: string): string {
  return join(runsDir, assertRunId(runId));
}

export function stateFileOf(runDir: string): string {
  return join(runDir, 'state.json');
}

export function stepsFileOf(runDir: string): string {
  return join(runDir, 'steps.jsonl');
}

/** 造一份新状态（`start` 用；不读盘、不取时钟）。 */
export function newRunState(init: {
  readonly runId: string;
  readonly charterId: string;
  readonly charterVersion: number;
  readonly params: Readonly<Record<string, unknown>>;
  readonly at: number;
}): RunState {
  return Object.freeze({
    stateVersion: CHARTER_STATE_VERSION,
    runId: init.runId,
    charterId: init.charterId,
    charterVersion: init.charterVersion,
    params: Object.freeze({ ...init.params }),
    status: 'running',
    currentStepId: null,
    currentStepIndex: 0,
    attempt: 0,
    lastErrorCode: null,
    startedAt: init.at,
    updatedAt: init.at,
  });
}

/** 校验并冻住一份读到的状态（版本/字段不对 ⇒ 抛并点名文件）。 */
export function parseRunState(raw: unknown, source: string): RunState {
  if (!isPlainObject(raw)) fail(`${source} 须为对象（拿到 ${JSON.stringify(raw)}）`);
  if (raw.stateVersion !== CHARTER_STATE_VERSION) {
    fail(`${source} 的 stateVersion=${JSON.stringify(raw.stateVersion)} 与代码里的 ${CHARTER_STATE_VERSION} 不符`);
  }
  if (typeof raw.runId !== 'string' || typeof raw.charterId !== 'string') fail(`${source} 缺 runId／charterId`);
  if (typeof raw.charterVersion !== 'number' || !Number.isInteger(raw.charterVersion)) {
    fail(`${source} 的 charterVersion 须为整数（拿到 ${JSON.stringify(raw.charterVersion)}）`);
  }
  if (!isPlainObject(raw.params)) fail(`${source} 的 params 须为对象`);
  const status = raw.status;
  if (typeof status !== 'string' || !RUN_STATUSES.includes(status as RunStatus)) {
    fail(`${source} 的 status=${JSON.stringify(status)} 不在 ${RUN_STATUSES.join('／')} 之内`);
  }
  if (raw.currentStepId !== null && typeof raw.currentStepId !== 'string') {
    fail(`${source} 的 currentStepId 须为字符串或 null`);
  }
  for (const key of ['currentStepIndex', 'attempt', 'startedAt', 'updatedAt'] as const) {
    if (typeof raw[key] !== 'number' || !Number.isInteger(raw[key] as number) || (raw[key] as number) < 0) {
      fail(`${source} 的 ${key} 须为非负整数（拿到 ${JSON.stringify(raw[key])}）`);
    }
  }
  if (raw.lastErrorCode !== null && typeof raw.lastErrorCode !== 'string') {
    fail(`${source} 的 lastErrorCode 须为字符串或 null`);
  }
  return Object.freeze({
    stateVersion: CHARTER_STATE_VERSION,
    runId: raw.runId,
    charterId: raw.charterId,
    charterVersion: raw.charterVersion as number,
    params: Object.freeze({ ...(raw.params as Record<string, unknown>) }),
    status: status as RunStatus,
    currentStepId: (raw.currentStepId as string | null) ?? null,
    currentStepIndex: raw.currentStepIndex as number,
    attempt: raw.attempt as number,
    lastErrorCode: (raw.lastErrorCode as string | null) ?? null,
    startedAt: raw.startedAt as number,
    updatedAt: raw.updatedAt as number,
  });
}

/** 读状态（缺文件 ⇒ `null`；坏文件 ⇒ 抛，不当空、不清空）。 */
export function readRunState(runDir: string, io: CharterIo = NODE_IO): RunState | null {
  const file = stateFileOf(runDir);
  const raw = readJsonFile(file, io);
  if (raw === null) return null;
  return parseRunState(raw, file);
}

/** 原子写状态（`.tmp`→`rename`→回读逐字校验）。 */
export function writeRunState(runDir: string, state: RunState, io: CharterIo = NODE_IO): CharterAtomicWrite {
  return writeJsonFileAtomic(stateFileOf(runDir), state, io);
}

/** 追加一行台账（只往后接；写完 fsync）。 */
export function appendStepLine(runDir: string, line: StepLine, io: CharterIo = NODE_IO): StepLine {
  if (!io.existsSync(runDir)) io.mkdirSync(runDir);
  io.appendFileSync(stepsFileOf(runDir), `${JSON.stringify(line)}\n`);
  return line;
}

/** 校验并冻住一行台账。 */
export function parseStepLine(raw: unknown, source: string): StepLine {
  if (!isPlainObject(raw)) fail(`${source} 须为对象（拿到 ${JSON.stringify(raw)}）`);
  if (raw.lineVersion !== CHARTER_STEP_LINE_VERSION) {
    fail(`${source} 的 lineVersion=${JSON.stringify(raw.lineVersion)} 与代码里的 ${CHARTER_STEP_LINE_VERSION} 不符`);
  }
  if (typeof raw.runId !== 'string' || typeof raw.stepId !== 'string') fail(`${source} 缺 runId／stepId`);
  if (typeof raw.status !== 'string' || !LINE_STATUSES.includes(raw.status as StepLineStatus)) {
    fail(`${source} 的 status=${JSON.stringify(raw.status)} 不在 ${LINE_STATUSES.join('／')} 之内`);
  }
  for (const key of ['at', 'attempt'] as const) {
    if (typeof raw[key] !== 'number' || !Number.isInteger(raw[key] as number)) {
      fail(`${source} 的 ${key} 须为整数（拿到 ${JSON.stringify(raw[key])}）`);
    }
  }
  if (typeof raw.stepIndex !== 'number' || !Number.isInteger(raw.stepIndex) || raw.stepIndex < 0) {
    fail(`${source} 的 stepIndex 须为非负整数（拿到 ${JSON.stringify(raw.stepIndex)}）`);
  }
  const outputs = raw.outputs;
  if (outputs !== undefined && !Array.isArray(outputs)) fail(`${source} 的 outputs 须为数组`);
  if (raw.errorCode !== null && raw.errorCode !== undefined && typeof raw.errorCode !== 'string') {
    fail(`${source} 的 errorCode 须为字符串或 null`);
  }
  return Object.freeze({
    lineVersion: CHARTER_STEP_LINE_VERSION,
    at: raw.at as number,
    runId: raw.runId,
    stepId: raw.stepId,
    stepIndex: raw.stepIndex,
    attempt: raw.attempt as number,
    status: raw.status as StepLineStatus,
    outputs: Object.freeze(((outputs as unknown[] | undefined) ?? []).map((item) => String(item))),
    errorCode: (raw.errorCode as string | null | undefined) ?? null,
  });
}

/** 读全部台账行（缺文件 ⇒ 空；坏行 ⇒ 抛并点行号，不跳过）。 */
export function readStepLines(runDir: string, io: CharterIo = NODE_IO): readonly StepLine[] {
  const file = stepsFileOf(runDir);
  if (!io.existsSync(file)) return Object.freeze([]);
  const text = io.readFileSync(file);
  const lines: StepLine[] = [];
  const chunks = text.split('\n');
  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index] ?? '';
    if (chunk.trim() === '') continue;
    let raw: unknown;
    try {
      raw = JSON.parse(chunk) as unknown;
    } catch (error) {
      fail(`${file} 第 ${index + 1} 行不是 JSON（${(error as Error).message}）⇒ 台账坏了，不猜`);
    }
    lines.push(parseStepLine(raw, `${file} 第 ${index + 1} 行`));
  }
  return Object.freeze(lines);
}

/** 续跑下标＝**最后一条 `ok` 行的下一步**（没有 `ok` ⇒ 0）。 */
export function resumeIndexOf(lines: readonly StepLine[]): number {
  let index = 0;
  for (const line of lines) if (line.status === 'ok') index = Math.max(index, line.stepIndex + 1);
  return index;
}

/** 某一步在本 run 里已经记过的尝试次数（`ok`／`failed`／`retry`／`skipped` 行都算一次尝试）。 */
export function attemptsOfStep(lines: readonly StepLine[], stepId: string): number {
  return lines.filter((line) => line.stepId === stepId).length;
}

/** 最后一条 `ok` 行的产出（`prev` 链的下钻起点；没有 ⇒ 空）。 */
export function lastOkOutputs(lines: readonly StepLine[]): readonly string[] {
  let outputs: readonly string[] = Object.freeze([]);
  for (const line of lines) if (line.status === 'ok') outputs = line.outputs;
  return outputs;
}
