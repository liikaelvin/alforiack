/**
 * core/main-run.ts —— `createMain` 的**总装**：只做神经，不做业务。
 * 1. 建运行态（游标／号发生器／缓存与清理／队列／落盘口／分派表）；
 * 2. 提供 register／enqueue／pump（前台＋后台）／请求队列这组口；
 * 3. `pump` 的语义原样留在 `main-pump.ts`（分派序、游标、原子写都不在这里另写一份）。
 */
import { existsSync, readFileSync } from 'node:fs';
import { CACHE_MAX_AGE_SECONDS, createDiskCachePort } from './cache/disk-port.js';
import { installClockSource } from './clock-holder.js';
import { createSignalQueue, type EnqueueRequest } from './events.js';
import { createRequestQueue } from './request-queue.js';
import { createStepTrace } from './trace/step-trace.js';
import { canonicalize, fnv1a64 } from './shared/fingerprint.js';
import { TIME_TRACE_FILE_NAME, type TimeTraceSink, type TraceHasher } from './shared/time-trace.js';
import { appendRawAtomic } from './main-io-atomic.js';
import { createMainIo, type MainIoState } from './main-io-build.js';
import { createWriteQueue } from './main-write-queue.js';
import { assertModule, buildDispatch, sweepRootOf } from './main-dispatch.js';
import { CURSOR_ROLLBACK_FILE_NAME, readCursor, type Cursor, type CursorAtRollback } from './main-cursor.js';
import { SEQ_FILE_NAME, readSeqState, siblingOf, type SeqState } from './main-seq.js';
import { requireInjected, requireRoundAtValue } from './main-errors.js';
import { enqueueSignal } from './main-enqueue.js';
import { GATE_DEFAULT, type GatePolicy, type Main } from './main-types.js';
import type { MainDeps } from './main-deps.js';
import type { MainRequestSignal } from './main-request-types.js';
import type { MainRuntime } from './main-runtime.js';
import type { RegisteredModule } from './main-contract.js';
import { pumpBackgroundOf, runPump } from './main-pump.js';
import { pumpRequests, submitRequest } from './main-requests.js';

/** 缓存与过期清理这一组只读格（端口不会清时 main 自扫同一根）。 */
interface CacheRuntime {
  readonly cache: ReturnType<typeof createDiskCachePort> | MainRuntime['cache'];
  readonly portExpire: MainRuntime['portExpire'];
  readonly sweepRoot: string;
  readonly selfMaxAge: number;
  readonly sweeper: MainRuntime['sweeper'];
  readonly sweepVia: MainRuntime['sweepVia'];
}

/** 游标／号发生器／时间贯穿这一组格（构造时各读一次）。 */
interface CursorRuntime {
  readonly cursor: Cursor;
  readonly seqFile: string;
  readonly seqState: SeqState;
  readonly lastSweep: null;
  readonly cursorRollbackFile: string;
  readonly timeTraceFile: string;
  readonly timeTraceSink: TimeTraceSink;
  readonly timeTraceHasher: TraceHasher;
  readonly cursorRollbacks: CursorAtRollback[];
}

/** 阻塞门：本地道写死串行，云端道只在两档里。 */
function gateOf(provided: GatePolicy | undefined): GatePolicy {
  const gate = provided ?? GATE_DEFAULT;
  if (gate.local !== 'serial') throw new Error(`阻塞门的本地道只有 'serial' 一档：${String(gate.local)}`);
  if (!(gate.cloud === 'serial' || gate.cloud === 'parallel')) throw new Error(`阻塞门的云端道只能是 'serial' 或 'parallel'：${String(gate.cloud)}`);
  return gate;
}

/** 缓存端口与过期清理：端口负责就交给端口；端口没这个口子 ⇒ 本件自建落盘端口自扫（不静默跳过）。 */
function buildCacheRuntime(deps: MainDeps, cacheRoot: string): CacheRuntime {
  // 缺省＝落盘端口：条目的 `created` 与 `trace.at` 同源（〔H39·FB·B3〕端口不再自取钟，`DiskCacheDeps` 已无 `now` 一格）
  const cache = deps.cache ?? createDiskCachePort({
    root: cacheRoot,
    ...(deps.cacheMaxAge === undefined ? {} : { maxAge: deps.cacheMaxAge }),
  });
  const portExpire: ((now: number) => unknown) | null = typeof cache.expire === 'function' ? (now: number) => cache.expire!(now) : null;
  const sweepTarget = sweepRootOf(deps);
  const sweepRoot = sweepTarget.root;
  const selfMaxAge = deps.cacheMaxAge ?? CACHE_MAX_AGE_SECONDS;
  const sweeper = portExpire === null
    ? createDiskCachePort({ root: sweepRoot, maxAge: selfMaxAge })
    : null;
  const sweepVia: 'port' | 'main-disk' = portExpire === null ? 'main-disk' : 'port';
  return { cache, portExpire, sweepRoot, selfMaxAge, sweeper, sweepVia };
}

/** 游标、号发生器与时间贯穿只增件：落点全从注入的 `cursorFile` 推兄弟路径（不留自定位）。 */
function buildCursorRuntime(deps: MainDeps, cursorFile: string): CursorRuntime {
  const cursor: Cursor = readCursor(cursorFile);
  // 〔H39·FB·B1〕**号发生器**与游标解耦：号从这份文件来，不从游标推（见 `SEQ_SCHEMA` 那一段）
  const seqFile = deps.seqFile ?? siblingOf(cursorFile, SEQ_FILE_NAME);
  const seqState: SeqState = readSeqState(seqFile, cursor.seq + 1);
  /** 〔H39·FD·D-2〕倒流证据的落点：与注入的游标**同目录**（从注入落点推兄弟路径，不留自定位）。 */
  const cursorRollbackFile = siblingOf(cursorFile, CURSOR_ROLLBACK_FILE_NAME);
  /** 〔H39·FD·D-4〕时间贯穿只增件：与游标同目录的 `time-trace.jsonl`（从注入落点推出，不自定位）。 */
  const timeTraceFile = siblingOf(cursorFile, TIME_TRACE_FILE_NAME);
  /** 只增件的写口：**读旧账 → 追加一行**，两处都走既有原子写（不新开写入口）。 */
  const timeTraceSink: TimeTraceSink = {
    readText: (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null),
    appendText: (file, text) => { appendRawAtomic(file, text); },
  };
  const timeTraceHasher: TraceHasher = { canonicalize, hashBody: fnv1a64 };
  /** 〔H39·FD·D-2〕本进程收到的倒流证据（只增；`pump` 按本轮起止切片回交）。 */
  const cursorRollbacks: CursorAtRollback[] = [];
  return { cursor, seqFile, seqState, lastSweep: null, cursorRollbackFile, timeTraceFile, timeTraceSink, timeTraceHasher, cursorRollbacks };
}

/** 建一个 main 的全部运行态（`io` 要拿到运行态取本轮时刻，故先搭壳再挂落盘口）。 */
function buildMainRuntime(deps: MainDeps): MainRuntime {
  const cursorFile = requireInjected(deps.cursorFile, 'MainDeps.cursorFile');
  const cacheRoot = requireInjected(deps.cacheRoot, 'MainDeps.cacheRoot');
  /**
   * 〔B-18〕本进程那一只钟：`MainDeps.clock` 缺 ⇒ 当场抛并点名（不取系统时间）。
   * 〔B-30〕本件**只把它登记出去，自己不读它**（main 内读钟 0 处）。
   */
  const clock = requireInjected(deps.clock, 'MainDeps.clock');
  installClockSource(clock, 'createMain');
  const cacheRuntime = buildCacheRuntime(deps, cacheRoot);
  // `S3`：逐步 trace 的写手（**缺省件**——不传就记；`null`＝明确不记）。
  const trace = deps.stepTrace === undefined ? createStepTrace() : deps.stepTrace;
  const ioState: MainIoState = { queue: [], entries: [], seq: null, dayKey: '' };
  let rt!: MainRuntime;
  rt = {
    deps,
    cursorFile,
    cacheRoot,
    roundAt: null,
    gate: gateOf(deps.gate),
    ...cacheRuntime,
    trace,
    queue: createSignalQueue(),
    /**
     * 〔双泵·后台队列〕第二条队列：只装后台信号。分队列之后前台泵的语义（FIFO／单泵／游标）一行不改。
     */
    backgroundQueue: createSignalQueue(),
    /** 〔B-31〕请求队列：只管「谁先谁后、一次几个」；信号怎么跑仍是 `enqueue`＋`pump`。 */
    requestQueue: createRequestQueue<MainRequestSignal>({
      ...(deps.requestQueue?.capacity === undefined ? {} : { capacity: deps.requestQueue.capacity }),
      ...(deps.requestQueue?.capacitySource === undefined ? {} : { capacitySource: deps.requestQueue.capacitySource }),
      ...(deps.requestQueue?.stamp === undefined ? {} : { stamp: deps.requestQueue.stamp }),
    }),
    writers: createWriteQueue(cacheRuntime.cache),
    ioState,
    io: createMainIo({
      deps,
      cursorFile,
      cacheRoot,
      requireRoundAt: (where) => requireRoundAtValue(rt.roundAt, where),
      state: ioState,
    }),
    modules: [],
    handlers: new Map(),
    dispatchText: buildDispatch([]),
    ...buildCursorRuntime(deps, cursorFile),
    mainPumpActive: 0,
    mainPumpIdleWaiters: [],
    backgroundChain: Promise.resolve(),
  };
  return rt;
}

/** 造 main：只拿到「钟」与「缓存端口」两样能力，别的一概不给（模块不许自己读盘／读写）。 */
export function createMain(deps: MainDeps): Main {
  const rt = buildMainRuntime(deps);
  return {
    register: (module) => { registerModule(rt, module); },
    modules: () => rt.modules.map((module) => ({ id: module.id, on: [...module.on], requires: [...module.requires], provides: [...module.provides] })),
    dispatchTable: () => rt.dispatchText,
    enqueue: (request) => enqueueInto(rt, request, rt.queue),
    pump: (options) => runPump(rt, 'main', options),
    enqueueBackground: (request) => enqueueInto(rt, request, rt.backgroundQueue),
    pumpBackground: (options) => pumpBackgroundOf(rt, options),
    backgroundPending: () => rt.backgroundQueue.size(),
    submitRequest: (request) => submitRequest(rt, request),
    pumpRequests: () => pumpRequests(rt),
    requestQueue: () => rt.requestQueue.readout(),
    cursor: () => rt.cursor,
    pending: () => rt.queue.size(),
    cache: rt.cache,
    storage: { via: rt.sweepVia, root: rt.sweepRoot, maxAge: rt.sweeper === null ? null : rt.selfMaxAge, rootSource: 'cacheRoot' },
    lastSweep: () => rt.lastSweep,
    stepTrace: rt.trace,
    io: rt.io,
  };
}

/** 登记一个模块：id 非空且不重复、`on[]` 合法、`handle` 是函数；分派表随之现算。 */
function registerModule(rt: MainRuntime, module: RegisteredModule): void {
  assertModule(module);
  if (rt.handlers.has(module.id)) throw new Error(`模块 id 重复登记：「${module.id}」（一个片区只有一个写手）`);
  rt.modules.push(module);
  rt.handlers.set(module.id, module.handle);
  rt.dispatchText = buildDispatch(rt.modules);
}

function enqueueInto(rt: MainRuntime, request: EnqueueRequest, queue: MainRuntime['queue']): ReturnType<Main['enqueue']> {
  return enqueueSignal(rt, request, queue);
}
