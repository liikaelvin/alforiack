/**
 * core/main-wired.ts —— **造一个接了七单触发器的 main**（`createMain` 原样不动；本件＝建 main ＋ 登记 ＋ 回交接线表）。
 *
 * 七个模块各自留在他单，这里只按 T1 §7 的注册清单接：`lifecycle`（T2，支持库扩展点）／`hibernate`（T6）／
 * 世界消息的对话模块 `dialogue`（`R2`）／`self-act`（T5）／入口的 `turn`（`options.extra`）／
 * `scheduler`（T4）**不进分派表**（口径 0.2：作业由 main 自己跑）。
 * 登记冲突（id 重复）⇒ 由 `main.register` **当场抛**，本层不替它去重。
 */
import { LIFECYCLE_MODULE_ID, readLifecycleState } from './lifecycle.js';
import { JOB_IDS, beat as schedulerBeat, timer as schedulerTimer, type JobCall } from './scheduler.js';
import { ARTIFACT_READERS, PRODUCED_ARTIFACTS, assertConsumers, checkConsumers } from './support-consumers.js';
import { TRIGGER_WIRING_KEYS, assertTriggerWiringKeys, missingTriggerWiringKeys, unlistedTriggerWiringKeys, type TriggerWiringOptions } from './main-trigger-options.js';
import type { JobRunner, JobRunnerKey, JobReceipt } from './main-job-types.js';
import { TRIGGER_CARRIER, TRIGGER_SIGNAL_IDS, carrierOfSignal, isTriggerSignalId } from './main-trigger-signals.js';
import { buildCarrierDispatch, buildTriggerDispatch, worldReplyWiringOf } from './main-trigger-wire.js';
import { roundAtOf } from './main-errors.js';
import { assertAssembly, checkAssembly, type AssemblyReport } from './main-assembly.js';
import { createMain } from './main-run.js';
import { buildWiredSpecs, registerWiredSpecs, type WiredSpecs } from './main-wired-register.js';
import type { MainDeps } from './main-deps.js';
import type { Main } from './main-types.js';
import type { TriggerModuleSpec, TriggerWiringReport, WiredMain } from './main-trigger-types.js';
import type { HeartbeatBeatPorts } from './modules/heartbeat-beat.js';
import type { TurnChainOptions } from './modules/turn-chain.js';

/** `S2`（`h27`）：**到期结算的挂载形状**（本层只认 `run(now)`，不 import 实现，免得 main 与 runner 互相绑死）。 */
export interface DueSettlementHook {
  readonly run: (now: number) => unknown;
}

/** `createWiredMain` 的入参面（`MainDeps` ＋ 触发器／8 段链／结算／时间步入参）。 */
export type WiredMainDeps = MainDeps & {
  readonly triggers?: TriggerWiringOptions;
  /** `X2`：`true` ⇒ 建库前先 `assertTriggerWiringKeys`（少传一个键当场抛，不再静默半接线）。 */
  readonly strictTriggers?: boolean;
  /** `S1`：8 段链的挂载选项（不是 `triggers` 的必填键，键集一字未动）。 */
  readonly turnChain?: TurnChainOptions;
  /** `S2`（`h27`）：到期结算——不给 ⇒ 不挂（挂载点见 `MainDeps.beforeSignal`）。 */
  readonly settlement?: DueSettlementHook;
  /** 〔H42·V4〕`s14.time` 的实现体端口；不给 ⇒ 仍登记 `unimplemented` 回执。 */
  readonly timeStep?: HeartbeatBeatPorts;
};

/** 装配层注入的「模块层函数」（`main.ts` 是唯一允许值 import 模块层的文件，故这几样由它转交）。 */
export interface WiredGlue {
  readonly createTurnChainSpecs: (options: TurnChainOptions) => readonly TriggerModuleSpec[];
  readonly createHeartbeatBeatSpec: (ports: HeartbeatBeatPorts) => TriggerModuleSpec;
  readonly turnChainGuardId: string;
  readonly runnerKeys: readonly string[];
}

/** 作业收据账（`lastReceipts()` 读它；`runCalls` 追加）。 */
interface ReceiptBox {
  rows: JobReceipt[];
}

/**
 * 造一个接了七单触发器的 main：先建 main（结算钩子按口径接上），再判键集、建 specs、登记、装配自检。
 * 缺一格 ⇒ `assertAssembly`／`assertConsumers` 当场抛并点名（不是警告）。
 */
export function createWiredMainImpl(deps: WiredMainDeps, glue: WiredGlue): WiredMain {
  const main = createMainWithSettlement(deps);
  const options = deps.triggers ?? {};
  // `X2`：**先判键集，再建库**——少传即红（仅在显式 strict 时抛；缺省如实记读数）。
  if (deps.strictTriggers === true) assertTriggerWiringKeys(options, 'createWiredMain');
  const missingTriggerKeys = missingTriggerWiringKeys(options);
  const unlistedTriggerKeys = unlistedTriggerWiringKeys(options);
  const wired: WiredSpecs = buildWiredSpecs(deps, options, main, glue);
  const registered = registerWiredSpecs(main, wired.support, wired.specs, wired.notes);
  const jobRunners = options.jobRunners ?? {};
  const assemblyReport = checkWiredAssembly(wired.specs, registered, jobRunners, glue.runnerKeys);
  assertAssembly(assemblyReport, 'createWiredMain');
  // ── 〔H49·U1〕**产出 → 消费者登记自检**：缺消费者／悬空读 ⇒ 同样拒启并点名 ────────────────────
  // 分工不重叠：`checkAssembly` 判 `cache:`／`emit:` 的片区边；本判据判**落盘件的读者**。
  assertConsumers(checkConsumers({ artifacts: PRODUCED_ARTIFACTS, readers: ARTIFACT_READERS }).gaps, 'createWiredMain');
  const receipts: ReceiptBox = { rows: [] };
  const trigger = createTriggerHandler(main);
  return {
    ...main,
    trigger,
    wiring: () => wiringReportOf(wired.specs, registered, missingTriggerKeys, unlistedTriggerKeys, jobRunners),
    assembly: () => assemblyReport,
    jobs: createJobsApi(jobRunners, receipts),
  };
}

/** 结算钩子：挂了之后 `pump()` 每条信号派发之前先 `run(now)` 一次（口径见 `MainDeps.beforeSignal`）。 */
function createMainWithSettlement(deps: WiredMainDeps): Main {
  if (deps.settlement === undefined) return createMain(deps);
  return createMain({
    ...deps,
    beforeSignal: (_signal, now) => {
      // 结算内部自己兜错（`DueSettlement.run` 不抛）；这里不吞不该吞的错：真抛了就按「本次信号不派发」处理。
      // `S3`：**把结算的回报原样交回去**——`pump()` 靠它把五个 runner／两个驱动拆成逐步 trace 行。
      return deps.settlement!.run(now);
    },
  });
}

/** `H33·A4` 启动自检：输入只取「已登记模块的声明面 ＋ runner 表 ＋ 键表」三样；键表由调用方给。 */
function checkWiredAssembly(specs: readonly TriggerModuleSpec[], registered: ReturnType<typeof registerWiredSpecs>, jobRunners: Readonly<Record<string, unknown>>, runnerKeys: readonly string[]): AssemblyReport {
  return checkAssembly({
    modules: specs.map((spec, index) => ({
      id: spec.id,
      requires: [...(spec.requires ?? [])],
      provides: [...(spec.provides ?? [])],
      carriers: [...(registered[index]?.carriers ?? [])],
    })),
    runners: jobRunners,
    runnerKeys,
  });
}

/** `wiring()`：接线报告面（`specs`／`registered` 现算，不另造第二张表）。 */
function wiringReportOf(
  specs: readonly TriggerModuleSpec[],
  registered: ReturnType<typeof registerWiredSpecs>,
  missingTriggerKeys: ReturnType<typeof missingTriggerWiringKeys>,
  unlistedTriggerKeys: readonly string[],
  jobRunners: Readonly<Record<string, unknown>>,
): TriggerWiringReport {
  return {
    signals: [...TRIGGER_SIGNAL_IDS],
    carriers: { ...TRIGGER_CARRIER },
    modules: [...registered],
    dispatch: buildTriggerDispatch(specs),
    carrierDispatch: buildCarrierDispatch(registered),
    carrierOnly: registered
      .filter((row) => row.listens.every((name) => !isTriggerSignalId(name)))
      .map((row) => ({ id: row.id, carriers: [...row.carriers] })),
    worldReply: worldReplyWiringOf(registered),
    jobs: [...JOB_IDS],
    triggerKeys: [...TRIGGER_WIRING_KEYS],
    missingTriggerKeys: [...missingTriggerKeys],
    unlistedTriggerKeys: [...unlistedTriggerKeys],
    jobRunnerKeys: Object.keys(jobRunners),
  };
}

/** `WiredMain.trigger`：名字 → 承载信号；`app.open` 入队前先读一片台账、必要时补两条空白通知。 */
function createTriggerHandler(main: Main): WiredMain['trigger'] {
  return (name, triggerOptions) => {
    const carrier = carrierOfSignal(name);
    // 〔B-30〕本轮的 `roundAt` 必须先过校验：三条入队口（blank.begin／blank.end／carrier）共用它。
    const roundAtIn = roundAtOf(triggerOptions);
    const payload: Record<string, unknown> = { ...(triggerOptions.payload ?? {}), event: name };
    // ── `T2` → `T6` 的交接面（`lifecycle.ts:LIFECYCLE_WIRING.restartHandoff`）──────────────────────────
    // 「打开前最后在场」只有在打开那条信号之前读得到；台账还没写过 ⇒ 两个键都不给（不判入睡）。
    if (name === 'app.open') {
      const prior = readLifecycleState(main.cache.read(LIFECYCLE_MODULE_ID));
      if (payload['prevLastSeenAt'] === undefined) payload['prevLastSeenAt'] = prior.lastSeenAt;
      if (payload['lastSeenAt'] === undefined && prior.lastSeenAt !== null) payload['lastSeenAt'] = prior.lastSeenAt;
      if (payload['lastCloseAt'] === undefined && prior.lastCloseAt !== null) payload['lastCloseAt'] = prior.lastCloseAt;
      if (payload['openId'] === undefined) payload['openId'] = prior.openId;
      // ── 〔B-29 ④〕**空白通知**：`app.open` 入队**之前**，把「上一次在场（t1）」与「此刻（t2）」各发一条
      // `world.blank.begin` / `world.blank.end`（既有两条 id，不新造）。t1＝台账里的 `lastSeenAt`；t2＝调用方给的 `at`。
      // `at` 没给 或 台账没有历史 ⇒ **两条都不发**（没有两个时刻就判不出空白，不拿 0 或此刻顶上去）。
      const t1 = prior.lastSeenAt;
      const t2 = triggerOptions.at;
      if (typeof t1 === 'number' && Number.isFinite(t1) && typeof t2 === 'number' && Number.isFinite(t2) && t2 > t1) {
        main.enqueue({ id: 'world.blank.begin', trigger: 'app.open', roundAt: roundAtIn, at: t1, payload: { at: t1, event: 'world.blank.begin', prevLastSeenAt: t1 } });
        main.enqueue({ id: 'world.blank.end', trigger: 'app.open', roundAt: roundAtIn, at: t2, payload: { at: t2, event: 'world.blank.end', openedAt: t2 } });
      }
    }

    return main.enqueue({
      id: carrier,
      trigger: triggerOptions.trigger ?? name,
      payload,
      roundAt: roundAtIn,
      ...(triggerOptions.at === undefined ? {} : { at: triggerOptions.at }),
    });
  };
}

/** `WiredMain.jobs`：拿到作业清单后**当场跑**；没注入执行体的记 `unrun`（不假装跑过）。 */
function createJobsApi(jobRunners: Partial<Record<JobRunnerKey, JobRunner>>, box: ReceiptBox): WiredMain['jobs'] {
  const runCalls = (calls: readonly JobCall[]): readonly JobReceipt[] => runJobCalls(jobRunners, box, calls);
  return {
    timer: (input) => {
      const result = schedulerTimer(input);
      return { ...result, receipts: runCalls(result.calls) };
    },
    beat: (input) => {
      const result = schedulerBeat(input);
      return { ...result, receipts: runCalls(result.calls) };
    },
    lastReceipts: () => [...box.rows],
  };
}

/** 跑一批作业调用并回交收据（`run`／`unrun`／`error` 三态；失败只记这一条，不抛）。 */
function runJobCalls(jobRunners: Partial<Record<JobRunnerKey, JobRunner>>, box: ReceiptBox, calls: readonly JobCall[]): readonly JobReceipt[] {
  const fresh: JobReceipt[] = [];
  for (const call of calls) {
    const runner = jobRunners[call.job];
    if (runner === undefined) {
      fresh.push({ job: call.job, cause: call.cause, idempotencyKey: call.idempotencyKey, dueAt: call.dueAt, status: 'unrun', detail: `没注入作业执行体（${call.job}）⇒ 本拍只排不跑（不假装跑过）；派单理由：${call.detail}` });
      continue;
    }
    try {
      runner(call);
      fresh.push({ job: call.job, cause: call.cause, idempotencyKey: call.idempotencyKey, dueAt: call.dueAt, status: 'run', detail: call.detail });
    } catch (error) {
      fresh.push({ job: call.job, cause: call.cause, idempotencyKey: call.idempotencyKey, dueAt: call.dueAt, status: 'error', detail: error instanceof Error ? error.message : String(error) });
    }
  }
  box.rows = [...box.rows, ...fresh];
  return fresh;
}
