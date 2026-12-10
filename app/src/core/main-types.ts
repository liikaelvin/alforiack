/**
 * core/main-types.ts —— main 的**对外读数类型面**：阻塞门／处理完的信号／泵读数／清理与时间贯穿读数／`Main` 口。
 */
import type { Cursor, CursorAtRollback } from './main-cursor.js';
import type { CachePort, ModuleContract, RegisteredModule } from './main-contract.js';
import type { MainIo } from './main-io-types.js';
import type { EnqueueRequest, Signal, SignalId } from './events.js';
import type {
  FullReading,
  LateRequestReading,
  RequestQueueReceipt,
  RequestQueueTicket,
} from './request-queue.js';
import type {
  MainRequest,
  MainRequestReceipt,
  MainRequestSignalReceipt,
  RequestPumpReport,
} from './main-request-types.js';
import type { StepTrace } from './trace/step-trace.js';

/**
 * **阻塞门**：本地道一律串行（同一条信号的处理器按分派序逐个 `await`）；
 * 云端道＝开关（`'parallel'` 并行 / `'serial'` 也串行）。信号之间**永远按入队序**（FIFO），不并行——
 * 这样游标永远只有「前一条已处理完」这一个含义。
 */
export interface GatePolicy {
  readonly local: 'serial';
  readonly cloud: 'serial' | 'parallel';
}

/** 缺省门：本地串行、云端并行（派单口径「本地串行/云端并行先留开关」）。 */
export const GATE_DEFAULT: GatePolicy = { local: 'serial', cloud: 'parallel' };

/** 一条处理完的信号（留档用）：谁听了、写了几个片区、排出了哪些新信号。 */
export interface ProcessedSignal {
  readonly seq: number;
  readonly id: SignalId;
  readonly modules: readonly string[];
  readonly wrote: number;
  readonly emits: readonly SignalId[];
}

export interface PumpReport {
  readonly processed: readonly ProcessedSignal[];
  /** `drained`＝队列空；`maxSteps`＝到上限（队列里还有）；`error`＝某处抛了（游标**没有**前移）。 */
  readonly stopped: 'drained' | 'maxSteps' | 'error';
  readonly error: string | null;
  readonly cursor: Cursor;
  readonly remaining: number;
  /** 每条信号处理完之后的过期清理读数（一条信号一条；顺序＝处理序）。 */
  readonly sweeps: readonly SweepReceipt[];
  /** 本轮已处理的倒流证据（本条信号一条；见 `advanceCursor`）。 */
  readonly cursorRollbacks: readonly CursorAtRollback[];
  /**
   * 〔H39·FD·D-4〕**时间贯穿只增件**的读数（`null`＝本次 pump 没走过信号）。
   * 件在 `<游标同目录>/time-trace.jsonl`：每条信号一行 `{atEpochSeconds, source, actor, prevFingerprint, entryHash}`，
   * 锚点（`lastAppliedAnchorAt`）／条数（`entryCount`）／链头（`chainHead`）由账本现读现算，不另存一份可被覆盖的状态。
   */
  readonly timeTrace: TimeTraceReceipt | null;
  /**
   * 〔H39·FB·B6〕**本轮已落盘的片区清单**（按落盘先后；同片区只记一次）。
   * `stopped='error'` 时这一格就是「停在哪儿」的物证：**非空 ⇒ 本轮不是原子的**（前面几段已在盘上、
   * 回滚不在本件做——回滚要写前快照，与「只追加」冲突，归所有者裁定）。
   */
  readonly landed: readonly string[];
}

/**
 * 一次过期清理的读数（**不自证「清干净了」**，只报「扫了哪里、丢了几条、重写了哪几个文件」）。
 * `via='port'`＝端口自己清的；`via='main-disk'`＝端口没实现 `expire`，本件自扫 `root`。
 */
export interface SweepReceipt {
  readonly seq: number;
  readonly now: number;
  readonly via: 'port' | 'main-disk';
  /** 扫的目录：〔H35·F1〕恒为**注入的 `cacheRoot`**（旧的 `端口自报 root`／`CACHE_ROOT` 两档已删）。 */
  readonly root: string;
  /** 丢掉的条目数（端口没回交读数 ⇒ `null`，不填 0 冒充「没丢」）。 */
  readonly dropped: number | null;
  readonly owners: readonly string[];
  readonly written: readonly string[];
  /**
   * 本轮写过的片区**是否真在 `root` 下**（只在 `via='main-disk'` 且本轮写过东西时有值）：
   * `false`＝端口把存储搬到了别处、又没自报根 ⇒ **本次扫的不是它写的地方**（如实标出，不假装清到了）。
   */
  readonly rootVerified: boolean | null;
  /**
   * 〔H39·FD·D-1〕按性质**免于按龄删除**的片区及容量读数（`entries`／`chars`；不是阈值）。
   * `[]` 且 `dropped=0` ＝「扫了，没有片区被豁免，也确实没东西过期」；
   * 非空 ⇒ **这些片区的条目一条都不会被按龄清掉**（证据／时间锚点）。
   */
  readonly exempt: readonly { readonly owner: string; readonly entries: number; readonly chars: number }[];
  /**
   * 〔R78〕同目录里**不是片区**的兄弟件文件名（`core/cache/disk-port.ts:FOREIGN_CACHE_FILES` 在册；
   * 例：`wx-reality.json`／`wx-inertia.json`）。清理时被跳过 ⇒ 在这里点名，别让「`owners` 里没有它」被读成「没有它」。
   */
  readonly foreign: readonly string[];
}

/**
 * 〔H39·FD·D-4〕一条信号的**时间贯穿读数**（只增件的落盘结果；`core/world/time-trace.ts` 的 `sealTimeTrace` 回交）。
 * `anchorAt`／`entryCount`／`chainHead` 是**账本现读现算**的结果，不是另存的状态文件。
 */
export interface TimeTraceReceipt {
  /** 落盘文件（`<游标同目录>/time-trace.jsonl`）。 */
  readonly file: string;
  /** 本条信号号。 */
  readonly seq: number;
  /** 本条信号时刻（原样：倒流的时刻也照记，只是不推进锚点）。 */
  readonly at: number;
  /** 本条留痕的链指纹。 */
  readonly entryHash: string;
  /** 落盘后账本上的锚点（`max(atEpochSeconds)`，只增）。 */
  readonly anchorAt: number;
  /** 落盘后账本条数（只增）。 */
  readonly entryCount: number;
  /** 落盘后的链头（末条 `entryHash`）。 */
  readonly chainHead: string;
  /** `true`＝本条时刻早于已应用锚点（倒流：照记、不推进）。 */
  readonly rewound: boolean;
}

export interface PumpOptions {
  /**
   * 〔B-30〕**本轮的时刻**（epoch 秒）＝触发器这一拍读到的那一次钟（`TriggerTick.at`）。
   *
   * 它是 `pump` 里**唯一**的「现在几点」：每条信号的 `handle({now})`、`deps.beforeSignal(signal, now)`、
   * io 分片日键、过期清理阈值全用它。**必填**——缺／非有限数 ⇒ `pump` 当场抛并点名
   * （`MissingRoundAtError`）；main 内不再有第二口钟（#67「时间就是从触发器给的」）。
   */
  readonly roundAt: number;
  /**
   * 本次最多处理几条信号（**不给＝一直跑到队列空**）。
   * ⚠️ 没有默认上限：给上限只是为了「分片跑／自测」，本件不替你定一个数。
   */
  readonly maxSteps?: number;
}

export interface Main {
  readonly register: (module: RegisteredModule) => void;
  readonly modules: () => readonly ModuleContract[];
  /** 分派表（`id → [模块 id…]`）：由已登记模块的 `on[]` 反向生成；没人听的信号是空数组。 */
  readonly dispatchTable: () => Readonly<Record<SignalId, readonly string[]>>;
  /** 入队一条信号（序号按游标续；`at` 不给 ⇒ 取本轮 `roundAt`；`roundAt` 必填，缺 ⇒ 抛）。 */
  readonly enqueue: (request: EnqueueRequest) => Signal;
  /** 抽干队列（`roundAt` 必填：本轮的时刻由触发器给，缺 ⇒ 抛）。 */
  readonly pump: (options: PumpOptions) => Promise<PumpReport>;
  /**
   * 〔双泵·后台队列〕**入队一条后台信号**（形状与 `enqueue` 同）：进的是**第二条队列**，
   * 只由 {@link pumpBackground} 抽干。序号仍从号发生器取（与前台共用一本号，不复用），
   * 但后台信号**不推游标、不参与重放判定**（游标只归前台，见 `docs/plan-call-chain.md` v2 §2.2）。
   */
  readonly enqueueBackground: (request: EnqueueRequest) => Signal;
  /**
   * 〔双泵·后台队列〕**抽干后台队列**：一次一个后台泵（同一 main 上串行），且
   * **同一 main 上前台泵在跑 ⇒ 后台泵先等它跑完**（前台优先，不抢 io 与游标）。
   *
   * 与 `pump` 的差别只有三处，其余（模块分派／落盘／过期清理／时间贯穿）逐字相同：
   * - 从**后台队列**取信号；
   * - **跳过** `seq <= cursor.seq` 这条重放判据（后台信号号可能落在游标之后）；
   * - **不调用** `advanceCursor`（游标只归前台；后台失败就记自己的账，下次再试）。
   */
  readonly pumpBackground: (options: PumpOptions) => Promise<PumpReport>;
  /** 后台队列里还剩几条（读数用）。 */
  readonly backgroundPending: () => number;
  /**
   * 〔B-31〕**入队一个请求**（`{roundAt, signals}`）：**只排队、不执行**；回交一张票（第几条／到达序／发起时刻）。
   * 队列满 ⇒ 抛 `RequestQueueFullError`（red，点名容量与被拒的那一条；不静默丢、不顶掉队里的）。
   */
  readonly submitRequest: (request: MainRequest) => RequestQueueTicket;
  /**
   * 〔B-31〕**抽干请求队列**：按 `roundAt` 升序（同刻按到达序）**串行**跑——一次只跑一个请求
   * （每条请求＝「把它的信号入队」＋「`pump({roundAt})` 抽干」），跑完再取下一个；已有一次抽干在跑 ⇒ 本调用加入它，
   * **不并发跑第二轮**。迟到请求照跑（读数在 `late`／收据的 `late`）。
   */
  readonly pumpRequests: () => Promise<RequestPumpReport>;
  /** 〔B-31〕请求队列读数（容量／出处／在队条数／水位／迟到／拒收／收据／`dropped` 恒 0）。 */
  readonly requestQueue: () => {
    readonly capacity: number;
    readonly capacitySource: string;
    readonly pending: number;
    readonly watermark: number | null;
    readonly processedWatermark: number | null;
    readonly late: readonly LateRequestReading[];
    readonly full: readonly FullReading[];
    readonly receipts: readonly RequestQueueReceipt<unknown, unknown>[];
    readonly dropped: number;
  };
  readonly cursor: () => Cursor;
  readonly pending: () => number;
  /** 本件实际在用的缓存端口（落盘端口时带 `root`／`fileOf`／`entries`，供报告与核验取路径）。 */
  readonly cache: CachePort;
  /** 过期清理走哪条路、扫哪个根（`via`／`root` 同 `SweepReceipt`；`maxAge=null`＝端口自清、阈值本件不知道）。 */
  readonly storage: {
    readonly via: 'port' | 'main-disk';
    readonly root: string;
    readonly maxAge: number | null;
    /** `root` 是怎么定下来的：调用方给的／端口自报的／缺省假定（`default` 时本件只是**猜**它扫到了地方）。 */
    readonly rootSource: 'cacheRoot' | 'port.root' | 'default';
  };
  /** 最近一条信号的清理读数（没跑过 ⇒ `null`）。 */
  readonly lastSweep: () => SweepReceipt | null;
  /**
   * `S3`（`h27`）：本进程的逐步 trace 写手（`null`＝组装时明确关掉）。
   * 核验方读 `rows()`／`failures()` 就知道「记了几行、有没有行没记上」——不靠猜。
   */
  readonly stepTrace: StepTrace | null;
  /**
   * 〔H35·F1〕**落盘口**：五类持久件（cursor／state／steps／diary／turns）的唯一写手。
   * 装配点（`createWiredMain` 的调用方）把要落的件排进来，main 在一条信号的最后一步统一 `drain()`；
   * `entries()` 是**实际写了哪些路径**的清单（核验不猜）。
   */
  readonly io: MainIo;
}
