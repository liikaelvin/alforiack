/**
 * core/main-pump.ts —— **泵本体**（前台／后台共用）：分派顺序、本地串行／云端并行两条道、
 * 单写队列落盘、游标只前移、过期清理与时间贯穿读数；后台泵不推游标。
 */
import { existsSync } from 'node:fs';
import { utcDayKey } from './sharded-log.js';
import { sealTimeTrace } from './shared/time-trace.js';
import { checkRoundReceipts, assertConsumers } from './support-consumers.js';
import { settlementStepRows, type StepRow } from './trace/step-trace.js';
import { handlerCacheOf, type CachePort, type EmitRequest } from './main-contract.js';
import { roundAtOf } from './main-errors.js';
import { asSweep, readOutput } from './main-dispatch.js';
import { appendLineAtomic } from './main-io-atomic.js';
import { drainIo, enqueueIo } from './main-io-build.js';
import { enqueueSignal } from './main-enqueue.js';
import { cursorAfter, readCursor, writeCursor, type Cursor, type CursorAtRollback } from './main-cursor.js';
import { withFileLock } from './cache/lock.js';
import type { Signal, SignalId, SignalQueue } from './events.js';
import type { MainRuntime } from './main-runtime.js';
import type { ProcessedSignal, PumpOptions, PumpReport, SweepReceipt, TimeTraceReceipt } from './main-types.js';

/** 一轮泵的累计读数（拆件前是 `pumpBody` 里的几个局部变量）。 */
interface PumpRun {
  readonly processed: ProcessedSignal[];
  readonly sweeps: SweepReceipt[];
  readonly rollbacksMark: number;
  timeTraceReceipt: TimeTraceReceipt | null;
  readonly landedOwners: string[];
  readonly pendingOwners: string[];
}

/** 一条信号的运行态（拆件前是 `pumpBody` 内层循环里的局部变量）。 */
interface SignalRun {
  readonly signal: Signal;
  readonly now: number;
  readonly seq: number;
  readonly signalName: string;
  readonly signalAt: number;
  readonly listeners: readonly string[];
  readonly ioEntriesMark: number;
  readonly handlerCache: CachePort;
  wrote: number;
  readonly wroteOwners: string[];
  readonly emitted: SignalId[];
  readonly pendingEmits: { readonly moduleId: string; readonly emit: EmitRequest }[];
}

/** 记一行（`module` 必须非空；`wrote=null`＝这步不写片区；`ms` 恒 `0`：泵里只有一个时刻）。 */
function traceRow(
  rt: MainRuntime,
  seq: number,
  signal: string,
  at: number,
  module: string,
  step: StepRow['step'],
  wrote: number | null,
  error: string | null,
): void {
  rt.trace?.record({ seq, signal, at, module, step, ms: 0, wrote, error });
}

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** 一条信号落完之后清过期：端口清就用端口，端口不会就自扫（读数一律回交，不按「该清」假设）。 */
function sweepAfter(rt: MainRuntime, seq: number, now: number, wroteOwners: readonly string[]): SweepReceipt {
  if (rt.portExpire !== null) {
    const readout = asSweep(rt.portExpire(now));
    return {
      seq, now, via: 'port', root: rt.sweepRoot,
      dropped: readout === null ? null : readout.dropped,
      owners: readout === null ? [] : [...readout.owners],
      written: readout === null ? [] : [...readout.written],
      exempt: readout === null ? [] : [...readout.exempt],
      foreign: readout === null ? [] : [...readout.foreign],
      rootVerified: null,
    };
  }
  const readout = rt.sweeper!.expire(now);
  // 本轮写过的片区是否真在这个根下（端口把存储搬到别处 ⇒ 这里会 false，读数照实报）
  const verified = wroteOwners.length === 0
    ? null
    : wroteOwners.every((owner) => existsSync(`${rt.sweepRoot.replace(/[\\/]+$/u, '')}/${owner}.json`));
  return {
    seq, now, via: 'main-disk', root: rt.sweepRoot,
    dropped: readout.dropped, owners: [...readout.owners], written: [...readout.written],
    exempt: [...readout.exempt],
    foreign: [...readout.foreign],
    rootVerified: verified,
  };
}

/**
 * 前移游标（**只前移**）：先读盘，盘上更远就采纳盘上的（别的进程已前进，不踩回去），
 * 否则**排进落盘队列**；真正的写由 `pump` 的最后一步 `drainIo()` 做（带跨进程锁；
 * 同一游标被别的活进程持有 ⇒ 抛，由 `pump` 折成 `error`）。
 * 〔H39·FD·D-2〕`at` 也按「只前进」判；拒收不是静默的（倒流证据进 `cursorRollbacks` 并落盘）。
 */
function advanceCursor(rt: MainRuntime, signal: Signal): boolean {
  const onDisk = readCursor(rt.cursorFile);
  if (onDisk.seq > signal.trace.seq) {
    rt.cursor = onDisk;
    return false;
  }
  const next = cursorAfter(signal);
  // 〔H39·FD·D-2〕`at` 倒流（信号时刻早于盘上已记的时刻）⇒ 不推进、只留证
  const rewound = onDisk.at !== null && next.at !== null && next.at < onDisk.at;
  const written: Cursor = rewound ? { ...next, at: onDisk.at } : next;
  const text = `${JSON.stringify(written, null, 2)}\n`;
  if (rewound) {
    const line = JSON.stringify({
      seq: signal.trace.seq,
      signal: signal.id,
      signalAt: signal.trace.at,
      cursorSeq: onDisk.seq,
      cursorAt: onDisk.at,
      reason: 'at-rollback: 信号时刻早于盘上游标时刻 ⇒ 游标 at 不后退（判据④ 倒流不生效）',
    });
    const evidence: CursorAtRollback = { seq: signal.trace.seq, signal: signal.id, signalAt: signal.trace.at, cursorSeq: onDisk.seq, cursorAt: onDisk.at as number };
    rt.cursorRollbacks.push(evidence);
    enqueueIo(rt.ioState, () => ({ kind: 'cursor-rollback', path: rt.cursorRollbackFile, chars: appendLineAtomic(rt.cursorRollbackFile, line), seq: signal.trace.seq }));
  }
  enqueueIo(rt.ioState, () => {
    withFileLock(rt.cursorFile, () => { writeCursor(written, rt.cursorFile); });
    rt.cursor = written;
    return { kind: 'cursor', path: rt.cursorFile, chars: text.length, seq: signal.trace.seq };
  });
  return true;
}

function newPumpRun(rt: MainRuntime): PumpRun {
  return {
    processed: [],
    sweeps: [],
    rollbacksMark: rt.cursorRollbacks.length,
    timeTraceReceipt: null,
    landedOwners: [],
    pendingOwners: [],
  };
}

/** 写队列排空成功一次 ⇒ 把「这次排进去的片区」记成已落盘（drain 抛错时这些片区没落成，不进清单）。 */
function markLanded(run: PumpRun): void {
  for (const owner of run.pendingOwners) if (!run.landedOwners.includes(owner)) run.landedOwners.push(owner);
  run.pendingOwners.length = 0;
}

function pumpReport(rt: MainRuntime, run: PumpRun, activeQueue: SignalQueue, stopped: PumpReport['stopped'], error: string | null): PumpReport {
  return {
    processed: run.processed,
    stopped,
    error,
    cursor: rt.cursor,
    remaining: activeQueue.size(),
    sweeps: run.sweeps,
    cursorRollbacks: rt.cursorRollbacks.slice(run.rollbacksMark),
    timeTrace: run.timeTraceReceipt,
    landed: [...run.landedOwners],
  };
}

/** 泵本体：`target` 决定「从哪条队列取」与「动不动游标」。 */
async function pumpBody(
  rt: MainRuntime,
  activeQueue: SignalQueue,
  background: boolean,
  options: PumpOptions,
): Promise<PumpReport> {
  // 〔B-30〕**进门先验这一轮的时刻**：缺／非有限数 ⇒ 抛并点名（不读钟、不拿 0 或上一次的时刻顶）。
  rt.roundAt = roundAtOf(options);
  const maxSteps = options.maxSteps;
  if (maxSteps !== undefined && (!Number.isInteger(maxSteps) || maxSteps <= 0)) throw new Error(`pump maxSteps 必须是正整数：${String(maxSteps)}`);
  const run = newPumpRun(rt);
  try {
    while (activeQueue.size() > 0) {
      if (maxSteps !== undefined && run.processed.length >= maxSteps) return pumpReport(rt, run, activeQueue, 'maxSteps', null);
      const signal = activeQueue.shift()!;
      // 重启／重放再入队的旧信号：游标已经越过它 ⇒ 跳过（不重复写、不重复排）
      // 〔双泵〕**只有前台泵**走这条判据：后台信号不参与重放判定（游标只归前台）。
      if (!background && signal.trace.seq <= rt.cursor.seq) continue;
      await pumpOneSignal(rt, run, signal, background);
    }
    return pumpReport(rt, run, activeQueue, 'drained', null);
  } catch (error) {
    // 〔H35·F1〕本条信号出事时，队列里**没落成**的写活一律丢弃——丢了几件写进 `error` 原文，不静默。
    // 〔H39·FB·B6〕再补一格「本轮已落盘片区」：非空 ⇒ 本轮不是原子的（这些写入不回滚）。
    const dropped = rt.ioState.queue.length;
    rt.ioState.queue.length = 0;
    const reason = error instanceof Error ? error.message : String(error);
    const landedText = run.landedOwners.length === 0
      ? '本轮一个片区都没落盘'
      : `本轮已落盘 ${String(run.landedOwners.length)} 个片区：${run.landedOwners.join('／')}（本轮不原子：这些写入不回滚）`;
    return pumpReport(rt, run, activeQueue, 'error', `${reason}（${landedText}；另丢弃 ${String(dropped)} 件未落盘的写活，游标未前移）`);
  } finally {
    // 泵退出后不再属于某条信号：之后排进来的写活 `seq` 记 `null`（不冒用最后一条信号的号）。
    rt.ioState.seq = null;
  }
}

/** 一条信号走完：派发前钩子 → 分派 → 落盘 → 清理 → 时间贯穿 → 游标 → 收据核对 → 排出新信号。 */
async function pumpOneSignal(rt: MainRuntime, run: PumpRun, signal: Signal, background: boolean): Promise<void> {
  // 〔B-30〕一条信号一个时刻：`now` 取本轮 `roundAt`（main 内 0 读钟）
  const now = rt.roundAt!;
  const seq = signal.trace.seq;
  const signalName = signal.id as string;
  // 〔H39·FD〕本条信号的**真实时刻**：逐步 trace 的每一行都记它。
  const signalAt = signal.trace.at;
  // 〔H35·F1〕本条信号里排进来的写活，读数都记这个号（不另取钟、不另编号）。
  rt.ioState.seq = seq;
  // 〔R45·G1〕分片名的日期标签与 `now` 同源（本轮的 `roundAt`），不另读钟。
  rt.ioState.dayKey = utcDayKey(now);
  // 〔H49·U1〕本条信号的落盘收据起点：`ioEntries.slice(mark)` 就是「本条信号真落了哪些件」。
  const ioEntriesMark = rt.ioState.entries.length;
  await runBeforeSignal(rt, signal, now, seq, signalName, signalAt);
  const sr: SignalRun = {
    signal,
    now,
    seq,
    signalName,
    signalAt,
    listeners: rt.dispatchText[signal.id],
    ioEntriesMark,
    handlerCache: handlerCacheOf(rt.cache) as unknown as CachePort,
    wrote: 0,
    wroteOwners: [],
    emitted: [],
    pendingEmits: [],
  };
  await dispatchListeners(rt, run, sr);
  // 单写队列排空之后才前移游标：游标 =「这条信号的数据真的都落完了」
  await rt.writers.drain();
  markLanded(run);
  // 本条信号落盘后清过期：端口不会清就自扫（读数进 sweeps，清的是哪个根一并记）
  rt.lastSweep = sweepAfter(rt, seq, now, sr.wroteOwners);
  run.sweeps.push(rt.lastSweep);
  // 〔H39·FD·D-4〕时间贯穿落盘：位置＝「产物已落、游标未前移」之间（写不成 ⇒ 本条 error、游标不前移）。
  run.timeTraceReceipt = sealSignalTimeTrace(rt, signal);
  // 〔H35·F1〕最后一步统一收口：产物写活先排、游标最后排，然后一次 drain。
  // 〔双泵〕后台泵不推游标（游标只归前台）。
  const cursorAdvanced = background ? false : advanceCursor(rt, signal);
  drainIo(rt.ioState);
  assertRoundReceipts(rt, sr, cursorAdvanced);
  // emits 追加到队尾（本次已入队的所有信号之后）；〔双泵〕后台信号的 emits 回后台队列。
  enqueuePendingEmits(rt, sr, now, background);
  run.processed.push({ seq: signal.trace.seq, id: signal.id, modules: [...sr.listeners], wrote: sr.wrote, emits: sr.emitted });
}

/** `S2`：到期结算在每个信号处理之前先跑一遍；`S3`：钩子跑多久、回交了哪几步都在这里落行。 */
async function runBeforeSignal(rt: MainRuntime, signal: Signal, now: number, seq: number, signalName: string, signalAt: number): Promise<void> {
  if (rt.deps.beforeSignal === undefined) return;
  let hookOut: unknown;
  try {
    hookOut = await rt.deps.beforeSignal(signal, now);
  } catch (error) {
    traceRow(rt, seq, signalName, signalAt, 'due-settlement', 'settle', null, errorText(error));
    throw error;
  }
  // 整体一步＋钩子回交的逐步读数（五个 runner／两个驱动各一行）。回交形状不对 ⇒ 只留整体那一行。
  const detail = settlementStepRows({ seq, signal: signalName, at: signalAt, report: hookOut });
  if (detail.length === 0) traceRow(rt, seq, signalName, signalAt, 'due-settlement', 'settle', null, null);
  else for (const row of detail) rt.trace?.record(row);
}

/** 把本条信号派给各监听模块：本地道「一段跑完就落盘」，云端并行道「产出收齐后一次落盘」。 */
async function dispatchListeners(rt: MainRuntime, run: PumpRun, sr: SignalRun): Promise<void> {
  const { signal, now } = sr;
  /** 把一份已校验产出里的 patch 交给单写队列（`await writers.drain()` 由调用点负责）。 */
  const enqueuePatches = (moduleId: string, output: ReturnType<typeof readOutput>): void => {
    for (const item of output.patch) {
      void rt.writers.enqueue({ moduleId, owner: item.owner, data: item.data, trace: signal.trace });
      sr.wrote += 1;
      sr.wroteOwners.push(item.owner);
      run.pendingOwners.push(item.owner);
    }
  };
  const enqueueEmits = (moduleId: string, output: ReturnType<typeof readOutput>): void => {
    for (const emit of output.emits) {
      sr.emitted.push(emit.id);
      sr.pendingEmits.push({ moduleId, emit });
    }
  };
  if (signal.lane === 'cloud' && rt.gate.cloud === 'parallel') {
    // 云端道并行：处理器之间**没有先后**（各自的片区互不依赖）⇒ 产出先收齐，再一次性落盘。
    const settled = await Promise.all(
      sr.listeners.map(async (id) => {
        try {
          const output = readOutput(id, await rt.handlers.get(id)!({ signal, cache: sr.handlerCache, now }));
          traceRow(rt, sr.seq, sr.signalName, sr.signalAt, id, 'handle', output.patch.length, null);
          return { moduleId: id, output };
        } catch (error) {
          traceRow(rt, sr.seq, sr.signalName, sr.signalAt, id, 'handle', 0, errorText(error));
          throw error;
        }
      }),
    );
    for (const item of settled) { enqueuePatches(item.moduleId, item.output); enqueueEmits(item.moduleId, item.output); }
    await rt.writers.drain();
    markLanded(run);
    return;
  }
  // 本地道串行：**一段跑完就落盘，下一段读得到上一段刚写的片区**（段与段只经缓存交接）。
  for (const id of sr.listeners) {
    try {
      const output = readOutput(id, await rt.handlers.get(id)!({ signal, cache: sr.handlerCache, now }));
      enqueuePatches(id, output);
      await rt.writers.drain();
      // 〔H39·FB·B6〕这一段真落上了才记账：drain 抛错时不会走到这里（不假装落上了）
      markLanded(run);
      enqueueEmits(id, output);
      traceRow(rt, sr.seq, sr.signalName, sr.signalAt, id, 'handle', output.patch.length, null);
    } catch (error) {
      traceRow(rt, sr.seq, sr.signalName, sr.signalAt, id, 'handle', 0, errorText(error));
      throw error;
    }
  }
}

/** 〔H39·FD·D-4〕本条信号的真实时刻追加进只增件；锚点／条数／链头由账本现读现算。 */
function sealSignalTimeTrace(rt: MainRuntime, signal: Signal): TimeTraceReceipt {
  const sealed = sealTimeTrace({
    hash: rt.timeTraceHasher,
    sink: rt.timeTraceSink,
    file: rt.timeTraceFile,
    atEpochSeconds: signal.trace.at,
    source: signal.trace.trigger,
    actor: '系统',
  });
  return {
    file: rt.timeTraceFile,
    seq: signal.trace.seq,
    at: signal.trace.at,
    entryHash: sealed.entry.entryHash,
    anchorAt: sealed.state.lastAppliedAnchorAt,
    entryCount: sealed.state.entryCount,
    chainHead: sealed.state.chainHead,
    rewound: sealed.rewound,
  };
}

/** 〔H49·U1〕R4：本条该写的落盘件，写了没有；缺口 ⇒ 抛（被泵折成 `stopped='error'` 并点名）。 */
function assertRoundReceipts(rt: MainRuntime, sr: SignalRun, cursorAdvanced: boolean): void {
  assertConsumers(
    checkRoundReceipts({
      seq: sr.seq,
      receipts: rt.ioState.entries.slice(sr.ioEntriesMark),
      exemptions: cursorAdvanced ? [] : ['signals-cursor'],
    }),
    `pump(信号 seq=${String(sr.seq)}、id=${sr.signalName})`,
  );
}

/** 本条 emit 的 `roundAt` ＝本轮的时刻（`now`）；后台信号的 emits 回后台队列（两条队列各管各的）。 */
function enqueuePendingEmits(rt: MainRuntime, sr: SignalRun, now: number, background: boolean): void {
  for (const { moduleId, emit } of sr.pendingEmits) {
    const emitRequest = { id: emit.id, trigger: emit.trigger ?? `emit:${moduleId}`, roundAt: now, ...(emit.payload === undefined ? {} : { payload: emit.payload }) };
    enqueueSignal(rt, emitRequest, background ? rt.backgroundQueue : rt.queue);
  }
}

/** 〔双泵〕同一 main 上的「前台优先」闸：前台泵在跑 ⇒ 后台泵先等它跑完。 */
async function waitMainPumpIdle(rt: MainRuntime): Promise<void> {
  while (rt.mainPumpActive > 0) await new Promise<void>((resolve) => { rt.mainPumpIdleWaiters.push(resolve); });
}

function leaveMainPump(rt: MainRuntime): void {
  rt.mainPumpActive -= 1;
  if (rt.mainPumpActive > 0) return;
  for (const resolve of rt.mainPumpIdleWaiters.splice(0)) resolve();
}

/**
 * 泵入口（前台／后台共用）：`main`＝主队列＋游标＋重放判据；`background`＝后台队列、不跳过游标、不推游标。
 */
export async function runPump(rt: MainRuntime, target: 'main' | 'background', options: PumpOptions): Promise<PumpReport> {
  const background = target === 'background';
  const activeQueue = background ? rt.backgroundQueue : rt.queue;
  if (background) await waitMainPumpIdle(rt);
  else rt.mainPumpActive += 1;
  try {
    return await pumpBody(rt, activeQueue, background, options);
  } finally {
    if (!background) leaveMainPump(rt);
  }
}

/** 后台泵：一次一个（同一 main 上串行；前一次没跑完 ⇒ 本次排队等它），且前台泵在跑时先让路。 */
export function pumpBackgroundOf(rt: MainRuntime, options: PumpOptions): Promise<PumpReport> {
  const next = rt.backgroundChain.then(() => runPump(rt, 'background', options), () => runPump(rt, 'background', options));
  rt.backgroundChain = next.then(() => undefined, () => undefined);
  return next;
}
