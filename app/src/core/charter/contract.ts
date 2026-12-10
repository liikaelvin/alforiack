/**
 * core/charter/contract.ts —— 〔B0〕**章程契约：形状与校验（纯函数，零 I/O）**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` §二（目标形状）／§三（断电保底）／§四（新支持库吃得下的条件）／§十 B0：
 * 「章程定义：id/version/steps，每步固定 {id, capability, params, inputs, outputs, onError}；无运行时决策」；
 * 「模块接口：registry capability → handler；请求 {runId,stepId,capability,params,inputs,outputs}；
 *   响应 {status,outputs,errorCode?,retryable?}；未知 capability／版本加载时抛并点名」。
 *
 * ## 三句话
 * 1. **章程是代码里的固定步骤表**：顺序、读哪些文件、写哪些文件、失败怎么办，全部写死；
 *    章程里没有「看情况」，也没有分支表达式 —— 调度器不做运行时决策（见 `scheduler.ts`）。
 * 2. **加载时就把错挑出来**：版本不受支持、步骤 id 重复、`retry` 没写 `maxAttempts`、
 *    用到没注册的能力 ⇒ 当场抛，并**点名**（章程 id／第几步／能力名），不静默跳过。
 * 3. **请求/响应形状固定**：模块之间不传对象、不互相调用；只收请求、写声明过的文件、回信号。
 *
 * ## 本件不做什么
 * 不读盘、不取时钟、不重试、不认识任何具体能力（`memory.pack` 之类只是字符串）。
 * 具体能力在 `registry.ts` 注册，I/O 在 `atomic.ts`／`ledger.ts`，执行在 `scheduler.ts`。
 */

/** 契约版本（形状变化才动；与章程自身的 `version` 是两件事）。 */
export const CHARTER_CONTRACT_VERSION = 1;

/**
 * 本代码认的章程版本（加载时逐条对；不在表里 ⇒ 抛并点名）。
 * 〔B6·YEL-6〕加 2：`charter.daypart-tidy` 从五步表变两步表（拆链）后版本升到 2；
 * 1 仍留着读/校验此前落盘的 v1 章程与台账（续跑是否真的能跑，由 `charter-runtime.ts` 的版本闸逐条判）。
 */
export const SUPPORTED_CHARTER_VERSIONS: readonly number[] = Object.freeze([1, 2]);

/** 章程写死的失败处理动作（`docs/plan-memory-v2-mainline.md` §三.5）。 */
export type CharterOnErrorAction = 'block' | 'retry' | 'silent-retry' | 'skip-batch';

/** 全部合法动作（校验用；顺序与文档一致）。 */
export const CHARTER_ON_ERROR_ACTIONS: readonly CharterOnErrorAction[] = Object.freeze([
  'block',
  'retry',
  'silent-retry',
  'skip-batch',
]);

/**
 * 一步的失败处理。
 * - `block`：失败即停，等下一次 `run`（人／下一批）再试；
 * - `retry`：重试，**每次失败都往 steps.jsonl 记一行 `retry`**（可复盘），用尽后仍按 `block` 停；
 * - `silent-retry`：同上，但**中间失败不记行**（只在 `state.json` 留当前尝试数），只记最终成败；
 * - `skip-batch`：失败即跳过这一步，整轮停下（`skipped-batch`），等下一批一起再试。
 */
export interface CharterOnError {
  readonly action: CharterOnErrorAction;
  /** `retry`／`silent-retry` 必填：总尝试次数（≥1；1 等于不重试）。 */
  readonly maxAttempts?: number;
  /** 两次尝试之间的等待毫秒（≥0；缺省 0）。 */
  readonly backoffMs?: number;
}

/** 章程的一步：能力名 ＋ 参数 ＋ 检查对象（读哪些／写哪些文件）＋ 失败处理。 */
export interface CharterStep {
  readonly id: string;
  readonly capability: string;
  readonly params: Readonly<Record<string, unknown>>;
  /** 声明要读的文件（路径原样交给模块；调度器不解析、不补全）。 */
  readonly inputs: readonly string[];
  /** 声明要写的文件（路径原样交给模块；产出带 `at/runId/stepId/prev`，见 `output.ts`）。 */
  readonly outputs: readonly string[];
  readonly onError: CharterOnError;
}

/** 一本章程：代码模块，不是 JSON/YAML（§九）。 */
export interface CharterDefinition {
  readonly id: string;
  readonly version: number;
  readonly steps: readonly CharterStep[];
}

/** 派给模块的请求（形状固定；多一个字段都不带，模块不许猜）。 */
export interface CharterRequest {
  readonly runId: string;
  readonly stepId: string;
  readonly capability: string;
  readonly params: Readonly<Record<string, unknown>>;
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
}

/** 模块回的信号状态。 */
export type CharterResponseStatus = 'ok' | 'failed';

/** 模块回的信号。失败**必须带** `errorCode`（台账要可判、可重试判断要有依据）。 */
export interface CharterResponse {
  readonly status: CharterResponseStatus;
  /** 本次真正落到盘上的产出文件（`ok` 时至少要含声明过的产出；`failed` 时可为空）。 */
  readonly outputs: readonly string[];
  readonly errorCode?: string;
  readonly retryable?: boolean;
}

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isInteger = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter] ${message}`);
}

/** 一步允许的总尝试次数（写死在章程里；`block`／`skip-batch` 恒为 1）。 */
export function maxAttemptsOf(onError: CharterOnError): number {
  if (onError.action === 'retry' || onError.action === 'silent-retry') return onError.maxAttempts ?? 1;
  return 1;
}

const validateOnError = (raw: unknown, where: string): CharterOnError => {
  if (!isPlainObject(raw)) fail(`${where} 的 onError 须为对象（拿到 ${JSON.stringify(raw)}）`);
  const action = raw.action;
  if (typeof action !== 'string' || !CHARTER_ON_ERROR_ACTIONS.includes(action as CharterOnErrorAction)) {
    fail(`${where} 的 onError.action=${JSON.stringify(action)} 不在 ${CHARTER_ON_ERROR_ACTIONS.join('／')} 之内`);
  }
  const typed = action as CharterOnErrorAction;
  const maxAttempts = raw.maxAttempts;
  const backoffMs = raw.backoffMs;
  if (typed === 'retry' || typed === 'silent-retry') {
    if (!isInteger(maxAttempts) || (maxAttempts as number) < 1) {
      fail(`${where} 的 onError.action='${typed}' 必须写死 maxAttempts（整数 ≥1；拿到 ${JSON.stringify(maxAttempts)}）`);
    }
  } else if (maxAttempts !== undefined && (!isInteger(maxAttempts) || (maxAttempts as number) < 1)) {
    fail(`${where} 的 onError.maxAttempts=${JSON.stringify(maxAttempts)} 不合法（整数 ≥1）`);
  }
  if (backoffMs !== undefined && (!isInteger(backoffMs) || (backoffMs as number) < 0)) {
    fail(`${where} 的 onError.backoffMs=${JSON.stringify(backoffMs)} 不合法（整数 ≥0）`);
  }
  return Object.freeze({
    action: typed,
    ...(maxAttempts === undefined ? {} : { maxAttempts: maxAttempts as number }),
    ...(backoffMs === undefined ? {} : { backoffMs: backoffMs as number }),
  });
};

const stringsOf = (raw: unknown, where: string): readonly string[] => {
  if (raw === undefined) return Object.freeze([]);
  if (!Array.isArray(raw)) fail(`${where} 须为字符串数组（拿到 ${JSON.stringify(raw)}）`);
  return Object.freeze(
    (raw as unknown[]).map((item, index) => {
      if (!isNonEmptyString(item)) fail(`${where}[${index}] 须为非空字符串（拿到 ${JSON.stringify(item)}）`);
      return item;
    }),
  );
};

const validateStep = (raw: unknown, index: number, charterId: string): CharterStep => {
  const where = `章程 '${charterId}' 第 ${index + 1} 步`;
  if (!isPlainObject(raw)) fail(`${where} 须为对象（拿到 ${JSON.stringify(raw)}）`);
  if (!isNonEmptyString(raw.id)) fail(`${where} 缺 id（非空字符串）`);
  const stepId = raw.id;
  const at = `章程 '${charterId}' 第 ${index + 1} 步 '${stepId}'`;
  if (!isNonEmptyString(raw.capability)) fail(`${at} 缺 capability（非空字符串，形如 'memory.pack'）`);
  const capability = raw.capability;
  const params = raw.params;
  if (params !== undefined && !isPlainObject(params)) fail(`${at} 的 params 须为对象（拿到 ${JSON.stringify(params)}）`);
  return Object.freeze({
    id: stepId,
    capability,
    params: Object.freeze({ ...((params as Record<string, unknown> | undefined) ?? {}) }),
    inputs: stringsOf(raw.inputs, `${at} 的 inputs`),
    outputs: stringsOf(raw.outputs, `${at} 的 outputs`),
    onError: validateOnError(raw.onError, at),
  });
};

/**
 * 校验并冻结一本章程（`unknown` 进，`CharterDefinition` 出；错就抛）。
 *
 * 校验项：id 非空、version 在支持表里、steps 非空、步骤 id 不重复、
 * 每步 capability 非空、params 是对象、inputs/outputs 是字符串数组、
 * `retry`／`silent-retry` 写了 `maxAttempts`、`backoffMs` ≥0。
 */
export function validateCharter(input: unknown, source = 'charter'): CharterDefinition {
  if (!isPlainObject(input)) fail(`${source} 须为对象（拿到 ${JSON.stringify(input)}）`);
  if (!isNonEmptyString(input.id)) fail(`${source} 缺 id（非空字符串）`);
  const id = input.id;
  if (!isInteger(input.version) || (input.version as number) < 1) {
    fail(`章程 '${id}' 的 version=${JSON.stringify(input.version)} 不合法（正整数）`);
  }
  const version = input.version as number;
  if (!SUPPORTED_CHARTER_VERSIONS.includes(version)) {
    fail(`章程 '${id}' 的 version=${version} 不受支持（支持：${SUPPORTED_CHARTER_VERSIONS.join('、')}）`
      + ' ⇒ 加载时点名拒绝，不猜新写法。');
  }
  const steps = input.steps;
  if (!Array.isArray(steps) || steps.length === 0) fail(`章程 '${id}' 的 steps 须为非空数组（拿到 ${JSON.stringify(steps)}）`);
  const seen = new Set<string>();
  const parsed = (steps as unknown[]).map((raw, index) => {
    const step = validateStep(raw, index, id);
    if (seen.has(step.id)) fail(`章程 '${id}' 的步骤 id 重复：'${step.id}'`);
    seen.add(step.id);
    return step;
  });
  return Object.freeze({ id, version, steps: Object.freeze(parsed) });
}

/**
 * 加载时点名拒绝「章程用到系统没有的能力」（§四「未知项明确拒绝」）。
 * `isKnown` 由注册表给（`registry.ts`），本件不认识任何具体能力。
 */
export function assertKnownCapabilities(
  charter: CharterDefinition,
  isKnown: (capability: string) => boolean,
  knownNames: readonly string[] = [],
): CharterDefinition {
  charter.steps.forEach((step, index) => {
    if (isKnown(step.capability)) return;
    const registered = knownNames.length === 0 ? '（无）' : knownNames.join('、');
    fail(`章程 '${charter.id}' 第 ${index + 1} 步 '${step.id}' 用到未知能力 '${step.capability}'`
      + `（已注册：${registered}）⇒ 加载时点名拒绝，不静默跳过。`);
  });
  return charter;
}

/** 校验模块回的信号（形状错 ⇒ 抛；形状错不算业务失败，不当成可重试）。 */
export function validateResponse(input: unknown, where: string): CharterResponse {
  if (!isPlainObject(input)) fail(`${where} 回的信号须为对象（拿到 ${JSON.stringify(input)}）`);
  const status = input.status;
  if (status !== 'ok' && status !== 'failed') {
    fail(`${where} 回的 status=${JSON.stringify(status)} 不在 'ok'／'failed' 之内`);
  }
  const outputs = input.outputs;
  if (outputs !== undefined && !Array.isArray(outputs)) {
    fail(`${where} 回的 outputs 须为字符串数组（拿到 ${JSON.stringify(outputs)}）`);
  }
  const parsedOutputs = (outputs as unknown[] | undefined ?? []).map((item, index) => {
    if (!isNonEmptyString(item)) fail(`${where} 回的 outputs[${index}] 须为非空字符串（拿到 ${JSON.stringify(item)}）`);
    return item;
  });
  const errorCode = input.errorCode;
  if (errorCode !== undefined && !isNonEmptyString(errorCode)) {
    fail(`${where} 回的 errorCode 须为非空字符串（拿到 ${JSON.stringify(errorCode)}）`);
  }
  const retryable = input.retryable;
  if (retryable !== undefined && typeof retryable !== 'boolean') {
    fail(`${where} 回的 retryable 须为布尔（拿到 ${JSON.stringify(retryable)}）`);
  }
  if (status === 'failed' && errorCode === undefined) {
    fail(`${where} 回 failed 但没带 errorCode（台账要可判，不猜失败原因）`);
  }
  return Object.freeze({
    status,
    outputs: Object.freeze(parsedOutputs),
    ...(errorCode === undefined ? {} : { errorCode }),
    ...(retryable === undefined ? {} : { retryable }),
  });
}
