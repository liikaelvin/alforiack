/**
 * core/charter/scheduler.ts —— 〔B0〕**调度器：按章程顺序发请求、收信号、记台账、重启续跑**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` §二（四个角色）／§三（断电保底）／§五（试点）／§十 B0：
 * 「Scheduler：start(runId, charterId, params)／run；顺序执行；失败按章程 onError 动作走，写台账；
 *   不自己发明策略」。
 *
 * ## 它是什么
 * 一本章程＝一张**写死的步骤表**；调度器只做四件事：
 * ```
 * ① 按顺序把一步的「请求」交给能力实现（能力表里查；查不到就拒，不猜）
 * ② 收到信号 ⇒ 成功就往 `steps.jsonl` 追加一行，再走下一步
 * ③ 失败 ⇒ **只执行章程给的 onError 动作**（block／retry／silent-retry／skip-batch），不判断业务
 * ④ 重启 ⇒ 从最后一条 `ok` 行的下一步接着跑（`resumeIndexOf`）
 * ```
 *
 * ## 它不是什么
 * - 不判断「这一步该不该做」、不选路、不改步骤顺序、不拼参数（参数逐字来自章程）；
 * - 不补全路径（`inputs`／`outputs` 原样交给模块）；
 * - 不当业务失败的裁判：模块回 `failed` 是业务失败；模块**抛异常**／回形状不对是**契约破坏**，
 *   台账记一行 `failed`、状态置 `failed`，然后把异常照抛给调用方（不猜重试）。
 *
 * ## 幂等
 * 调度器层：已 `completed` 的 run 再 `run` ⇒ 直接回 `completed`，不发请求（读数 `executed: []`）。
 * 模块层：断电重跑会重新发同一步请求，模块按 `(runId, stepId)` 判「产出已在且版本对」就不重写
 * （`output.ts:isCharterOutputOf`）。两层加起来＝不丢整段、不重复写。
 */

import { assertKnownCapabilities, maxAttemptsOf, validateCharter, validateResponse } from './contract.js';
import type { CharterDefinition, CharterRequest, CharterResponse, CharterStep } from './contract.js';
import { NODE_IO } from './atomic.js';
import type { CharterIo } from './atomic.js';
import {
  appendStepLine,
  assertRunId,
  attemptsOfStep,
  CHARTER_STEP_LINE_VERSION,
  newRunState,
  readRunState,
  readStepLines,
  resumeIndexOf,
  runDirOf,
  stateFileOf,
  writeRunState,
} from './ledger.js';
import type { RunState, RunStatus, StepLine, StepLineStatus } from './ledger.js';
import type { CharterCapabilityRegistry } from './registry.js';

/** 调度器的注入口（全部有缺省；测试只换 `io`／`now`／`sleep`）。 */
export interface CharterSchedulerOptions {
  readonly registry: CharterCapabilityRegistry;
  /** run 台账根目录（产品：`app/runtime/charter-runs`；测试：`_tmp/**`）。 */
  readonly runsDir: string;
  readonly io?: CharterIo;
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
  /** 只记事实（哪一轮哪一步成功/失败），**不**记判断。 */
  readonly log?: (message: string) => void;
}

/** 一轮跑完（或停下）的读数。 */
export interface RunOutcome {
  readonly runId: string;
  readonly charterId: string;
  readonly status: RunStatus;
  /** 这次调用前台账里已有行 ⇒ 是续跑（不是从零开始）。 */
  readonly resumed: boolean;
  /** 这次调用里成功的步骤 id（顺序）。 */
  readonly executed: readonly string[];
  /** 这次调用里发出去的请求总数（含重试）。 */
  readonly attempts: number;
  /** 停在哪一步（`completed` ⇒ `null`）。 */
  readonly stoppedAtStepId: string | null;
  readonly errorCode: string | null;
  /** 本次调用后的状态文件落点（读数用）。 */
  readonly stateFile: string;
}

/** 调度器。 */
export interface CharterScheduler {
  /** 加载章程（校验版本＋点名未知能力）；id 重复 ⇒ 抛。 */
  registerCharter(charter: unknown, source?: string): CharterDefinition;
  charterOf(charterId: string): CharterDefinition | undefined;
  /** 开一轮（`runId` 已有台账 ⇒ 视为续跑，不重置）。 */
  start(runId: string, charterId: string, params?: Readonly<Record<string, unknown>>): Promise<RunOutcome>;
  /** 从台账续跑（没有台账 ⇒ 抛，不猜）。 */
  run(runId: string): Promise<RunOutcome>;
  /** 只读：当前状态（没有台账 ⇒ `null`）。 */
  stateOf(runId: string): RunState | null;
}

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter] ${message}`);
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise<void>((resolve) => {
    if (ms <= 0) {
      resolve();
      return;
    }
    setTimeout(() => { resolve(); }, ms);
  });

/** 建调度器（不建目录、不读盘；第一次写台账时才落盘）。 */
export function createCharterScheduler(options: CharterSchedulerOptions): CharterScheduler {
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());
  const sleep = options.sleep ?? defaultSleep;
  const log = options.log ?? ((): void => { /* 缺省不记 */ });
  const runsDir = options.runsDir;
  const charters = new Map<string, CharterDefinition>();

  const charterOrThrow = (charterId: string): CharterDefinition => {
    const charter = charters.get(charterId);
    if (charter === undefined) {
      const known = charters.size === 0 ? '（无）' : [...charters.keys()].join('、');
      return fail(`章程 '${charterId}' 未加载（已加载：${known}）⇒ 拒绝执行，不猜章程。`);
    }
    return charter;
  };

  const saveState = (dir: string, state: RunState): RunState => {
    writeRunState(dir, state, io);
    return state;
  };

  const lineOf = (
    state: RunState,
    step: CharterStep,
    stepIndex: number,
    attempt: number,
    status: StepLineStatus,
    outputs: readonly string[],
    errorCode: string | null,
    at: number,
  ): StepLine => Object.freeze({
    lineVersion: CHARTER_STEP_LINE_VERSION,
    at,
    runId: state.runId,
    stepId: step.id,
    stepIndex,
    attempt,
    status,
    outputs: Object.freeze([...outputs]),
    errorCode,
  });

  /** 发一次请求；模块抛异常／回形状不对 ⇒ 契约破坏（记 failed 行、状态 failed、照抛）。 */
  const invoke = async (
    dir: string,
    state: RunState,
    step: CharterStep,
    stepIndex: number,
    attempt: number,
  ): Promise<CharterResponse> => {
    const handler = options.registry.handlerOf(step.capability);
    const request: CharterRequest = Object.freeze({
      runId: state.runId,
      stepId: step.id,
      capability: step.capability,
      params: step.params,
      inputs: step.inputs,
      outputs: step.outputs,
    });
    const at = now();
    let response: unknown;
    try {
      response = await handler(request);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      appendStepLine(dir, lineOf(state, step, stepIndex, attempt, 'failed', [], 'handler-threw', at), io);
      saveState(dir, { ...state, status: 'failed', attempt, lastErrorCode: 'handler-threw', updatedAt: at });
      fail(`章程 '${state.charterId}' 第 ${stepIndex + 1} 步 '${step.id}' 的处理器抛了（能力 '${step.capability}'）：${message}`);
    }
    try {
      return validateResponse(response, `章程 '${state.charterId}' 第 ${stepIndex + 1} 步 '${step.id}'`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      appendStepLine(dir, lineOf(state, step, stepIndex, attempt, 'failed', [], 'bad-response', at), io);
      saveState(dir, { ...state, status: 'failed', attempt, lastErrorCode: 'bad-response', updatedAt: at });
      return fail(message);
    }
  };

  const outcome = (
    state: RunState,
    resumed: boolean,
    executed: readonly string[],
    attempts: number,
    errorCode: string | null,
  ): RunOutcome => Object.freeze({
    runId: state.runId,
    charterId: state.charterId,
    status: state.status,
    resumed,
    executed: Object.freeze([...executed]),
    attempts,
    stoppedAtStepId: state.status === 'completed' ? null : state.currentStepId,
    errorCode,
    stateFile: stateFileOf(runDirOf(runsDir, state.runId)),
  });

  const run = async (runId: string): Promise<RunOutcome> => {
    const id = assertRunId(runId);
    const dir = runDirOf(runsDir, id);
    const loaded = readRunState(dir, io);
    if (loaded === null) fail(`run '${id}' 没有台账（${dir}）⇒ 先 start，不猜状态。`);
    const state0 = loaded as RunState;
    const charter = charterOrThrow(state0.charterId);
    if (charter.version !== state0.charterVersion) {
      fail(`run '${id}' 的章程 '${charter.id}' 版本变了（台账 ${state0.charterVersion} ≠ 代码 ${charter.version}）`
        + ' ⇒ 停下等人处理，不半截换章程。');
    }
    const lines0 = readStepLines(dir, io);
    const resumed = lines0.length > 0;
    if (state0.status === 'completed') {
      log(`[charter] run ${id} 已 completed ⇒ 不再发请求（幂等重跑不重复）`);
      return outcome(state0, resumed, [], 0, null);
    }

    let state = state0;
    const executed: string[] = [];
    let attempts = 0;
    let index = resumeIndexOf(lines0);

    if (index >= charter.steps.length) {
      state = saveState(dir, {
        ...state,
        status: 'completed',
        currentStepId: null,
        currentStepIndex: charter.steps.length,
        attempt: 0,
        lastErrorCode: null,
        updatedAt: now(),
      });
      return outcome(state, resumed, executed, attempts, null);
    }

    for (; index < charter.steps.length; index += 1) {
      const step = charter.steps[index] as CharterStep;
      const priorAttempts = attemptsOfStep(readStepLines(dir, io), step.id);
      const maxAttempts = maxAttemptsOf(step.onError);
      state = saveState(dir, {
        ...state,
        status: 'running',
        currentStepId: step.id,
        currentStepIndex: index,
        attempt: priorAttempts,
        lastErrorCode: null,
        updatedAt: now(),
      });

      let succeeded = false;
      let lastErrorCode: string | null = null;
      let lastOutputs: readonly string[] = Object.freeze([]);

      for (let local = 1; local <= maxAttempts; local += 1) {
        const attempt = priorAttempts + local;
        attempts += 1;
        const response = await invoke(dir, state, step, index, attempt);
        if (response.status === 'ok') {
          const at = now();
          appendStepLine(dir, lineOf(state, step, index, attempt, 'ok', response.outputs, null, at), io);
          state = saveState(dir, { ...state, attempt, lastErrorCode: null, updatedAt: at });
          executed.push(step.id);
          succeeded = true;
          break;
        }
        lastErrorCode = response.errorCode ?? 'unknown';
        lastOutputs = response.outputs;
        const more = local < maxAttempts;
        const at = now();
        if (more) {
          // `retry` 记账可复盘；`silent-retry` 只更新 state.attempt，不追加中间行。
          if (step.onError.action === 'retry') {
            appendStepLine(dir, lineOf(state, step, index, attempt, 'retry', response.outputs, lastErrorCode, at), io);
          }
          state = saveState(dir, { ...state, attempt, lastErrorCode, updatedAt: at });
          await sleep(step.onError.backoffMs ?? 0);
          continue;
        }
        // 用尽：动作决定停法（写死在章程，调度器不选）
        if (step.onError.action === 'skip-batch') {
          appendStepLine(dir, lineOf(state, step, index, attempt, 'skipped', lastOutputs, lastErrorCode, at), io);
          state = saveState(dir, {
            ...state,
            status: 'skipped-batch',
            attempt,
            lastErrorCode,
            updatedAt: at,
          });
          log(`[charter] run ${id} 停在 '${step.id}'（skip-batch，等下一批）`);
          return outcome(state, resumed, executed, attempts, lastErrorCode);
        }
        appendStepLine(dir, lineOf(state, step, index, attempt, 'failed', lastOutputs, lastErrorCode, at), io);
        state = saveState(dir, {
          ...state,
          // 用尽即阻塞（含重试用尽）：停下、留台账、等下一次 run；`failed` 只留给契约破坏。
          status: 'blocked',
          attempt,
          lastErrorCode,
          updatedAt: at,
        });
        log(`[charter] run ${id} 停在 '${step.id}'（${step.onError.action}，错误码 ${lastErrorCode}）`);
        return outcome(state, resumed, executed, attempts, lastErrorCode);
      }

      if (!succeeded) {
        // 理论上到不了（循环里必返回）；留一行防御，不当正常分支。
        return fail(`run '${id}' 第 ${index + 1} 步 '${step.id}' 没得到结果也没停下（调度器内部错误）`);
      }
    }

    state = saveState(dir, {
      ...state,
      status: 'completed',
      currentStepId: null,
      currentStepIndex: charter.steps.length,
      attempt: 0,
      lastErrorCode: null,
      updatedAt: now(),
    });
    log(`[charter] run ${id} completed（${executed.length} 步）`);
    return outcome(state, resumed, executed, attempts, null);
  };

  const scheduler: CharterScheduler = {
    registerCharter(charter, source = 'charter'): CharterDefinition {
      const definition = validateCharter(charter, source);
      const existing = charters.get(definition.id);
      if (existing !== undefined) {
        return fail(`章程 id 重复：'${definition.id}'（已加载版本 ${existing.version}；不静默覆盖）`);
      }
      assertKnownCapabilities(definition, (capability) => options.registry.has(capability), options.registry.names());
      charters.set(definition.id, definition);
      return definition;
    },
    charterOf(charterId): CharterDefinition | undefined {
      return charters.get(charterId);
    },
    async start(runId, charterId, params = {}): Promise<RunOutcome> {
      const id = assertRunId(runId);
      const charter = charterOrThrow(charterId);
      const dir = runDirOf(runsDir, id);
      const at = now();
      const existing = readRunState(dir, io);
      if (existing === null) {
        saveState(dir, newRunState({ runId: id, charterId: charter.id, charterVersion: charter.version, params, at }));
        log(`[charter] run ${id} 开台账（章程 ${charter.id} v${charter.version}）`);
      } else if (existing.charterId !== charter.id) {
        fail(`run '${id}' 已有台账，章程是 '${existing.charterId}'，不是 '${charter.id}' ⇒ 拒绝混跑。`);
      }
      return run(id);
    },
    async run(runId): Promise<RunOutcome> {
      return run(runId);
    },
    stateOf(runId): RunState | null {
      return readRunState(runDirOf(runsDir, assertRunId(runId)), io);
    },
  };
  return scheduler;
}
