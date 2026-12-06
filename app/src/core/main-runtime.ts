/**
 * core/main-runtime.ts —— **main 的运行态**（一个 main 的全部可变格与共享句柄的唯一载体）：
 * 游标／号发生器／缓存与清理／两条信号队列／请求队列／单写队列／落盘口／已登记模块与分派表。
 * 拆件前这些格都是 `createMain` 的局部变量；搬进本类型只为让各职责件共用同一份状态，语义未改。
 */
import type { createDiskCachePort } from './cache/disk-port.js';
import type { SignalId, SignalQueue } from './events.js';
import type { RequestQueue } from './request-queue.js';
import type { StepTrace } from './trace/step-trace.js';
import type { TimeTraceSink, TraceHasher } from './shared/time-trace.js';
import type { CachePort, Handler, RegisteredModule } from './main-contract.js';
import type { WriteQueue } from './main-write-queue.js';
import type { Cursor, CursorAtRollback } from './main-cursor.js';
import type { SeqState } from './main-seq.js';
import type { MainDeps } from './main-deps.js';
import type { GatePolicy, SweepReceipt } from './main-types.js';
import type { MainIo } from './main-io-types.js';
import type { MainIoState } from './main-io-build.js';
import type { MainRequestSignal } from './main-request-types.js';

/** 过期清理用的落盘端口（端口不自清时由 main 自扫，见 `sweepAfter`）。 */
export type SweeperPort = ReturnType<typeof createDiskCachePort>;

/** 一个 main 的全部运行态；字段赋值点＝拆件前 `createMain` 的局部变量声明点。 */
export interface MainRuntime {
  readonly deps: MainDeps;
  readonly cursorFile: string;
  readonly cacheRoot: string;
  /** 本轮的 `roundAt`（`pump` 进门写入；`null`＝不在泵里，写活按缺注入处理）。 */
  roundAt: number | null;
  readonly gate: GatePolicy;
  readonly cache: CachePort;
  readonly portExpire: ((now: number) => unknown) | null;
  readonly sweepRoot: string;
  readonly selfMaxAge: number;
  readonly sweeper: SweeperPort | null;
  readonly sweepVia: 'port' | 'main-disk';
  readonly trace: StepTrace | null;
  readonly queue: SignalQueue;
  readonly backgroundQueue: SignalQueue;
  readonly requestQueue: RequestQueue<MainRequestSignal>;
  readonly writers: WriteQueue;
  readonly ioState: MainIoState;
  readonly io: MainIo;
  readonly modules: RegisteredModule[];
  readonly handlers: Map<string, Handler>;
  dispatchText: Readonly<Record<SignalId, readonly string[]>>;
  cursor: Cursor;
  readonly seqFile: string;
  seqState: SeqState;
  lastSweep: SweepReceipt | null;
  readonly cursorRollbackFile: string;
  readonly timeTraceFile: string;
  readonly timeTraceSink: TimeTraceSink;
  readonly timeTraceHasher: TraceHasher;
  readonly cursorRollbacks: CursorAtRollback[];
  mainPumpActive: number;
  readonly mainPumpIdleWaiters: (() => void)[];
  backgroundChain: Promise<unknown>;
}

