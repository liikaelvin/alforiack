/**
 * core/main-contract.ts —— main 的**模块接口契约**（缓存端口／处理器／登记模块）：
 * 只立形状，不碰业务；`handlerCacheOf` 是交给处理器的只读切片（不带 write）。
 */
import type { CacheTrace, Signal, SignalId } from './events.js';

/**
 * **缓存端口**（本件只依赖这四个动作，不知道缓存内部怎么存）。
 * `core/cache/**`（A2）提供同形实现：条目 `{trace, owner, created, data}`、只许 owner 写自己片区、
 * 原子写、按年龄丢弃；`core/cache/disk-port.ts` 把 A2 接成这个端口并**真落盘**。
 * 本件**自带**一层「越界即抛」的守卫（`createWriteQueue`），两层都不放宽。
 */
export interface CachePort {
  /** 读某片区（没有该片区 ⇒ `null`，**不是** `{}`：空片区与没写过不是一回事）。 */
  readonly read: (owner: string) => Readonly<Record<string, unknown>> | null;
  /** 写某片区（**只由写队列调**；`owner` 越界在写队列那层就抛，不该走到这里）。 */
  readonly write: (owner: string, data: Readonly<Record<string, unknown>>, trace: CacheTrace) => void;
  /**
   * 每条信号写完后按年龄清过期。**实现它＝端口对清理负责**；不实现 ⇒ 由本件自扫
   * （见文件头「过期清理不靠端口自觉」）。`now` 为该条的钟（epoch 秒），判据由端口自己定
   * （落盘端口＝`now - created > maxAge`）。返回值若形如 `CacheSweep` 会被折进 `PumpReport.sweeps`。
   */
  readonly expire?: (now: number) => unknown;
}

/** 一次 patch＝一个片区的整片新数据（`owner` 必须是写它的模块自己的 id）。 */
export interface Patch {
  readonly owner: string;
  readonly data: Readonly<Record<string, unknown>>;
}

/** 处理器要求「再排一条信号」（追加到队尾；序号与时刻由 main 给）。 */
export interface EmitRequest {
  readonly id: string;
  /** 触发者留档；不给 ⇒ `emit:<模块 id>`。 */
  readonly trigger?: string;
  readonly payload?: Readonly<Record<string, unknown>>;
}

/**
 * 〔H39·FC〕**交给处理器的缓存切片**：只有读口（`read`／`expire`），**没有 `write`**。
 *
 * 为什么单列一格：审计 `h39-C.md:33` 第 ③ 条反例——`HandlerContext.cache` 把整个 `CachePort`（含 `write`）
 * 交给处理器，模块层于是**结构上**持有写通道（现 0 处调用，但道口在）。写只经 `createWriteQueue`（越界即抛）、
 * 落盘只经 `main.io` ⇒ 处理器这一侧不该看见 `write`。改后运行时由 `handlerCacheOf(cache)` 交这一份。
 *
 * ⚠️ **如实申报的类型边界**：`HandlerContext.cache` 的**静态类型仍是 `CachePort`**，收窄只到**运行时**
 * （这一格不带 `write` 函数）。原因是唯一把 `context.cache` 显式标成 `CachePort` 的代码在
 * `core/hibernate.ts:767`（`const cache: CachePort = context.cache;`），该文件不在本单写域 ⇒
 * 静态收窄要等它改成 `CacheReadPort`（见 `app/reports/h39-FC.md` §③ 待归属 1）。
 */
export interface CacheReadPort {
  /** 读某片区（没有该片区 ⇒ `null`，**不是** `{}`：空片区与没写过不是一回事）。 */
  readonly read: (owner: string) => Readonly<Record<string, unknown>> | null;
  /** 过期清理口（端口实现才有；判据同 `CachePort.expire`）。 */
  readonly expire?: (now: number) => unknown;
}

/** `handle` 的入参（**只有这三样**：信号、缓存端口、此刻）。 */
export interface HandlerContext {
  readonly signal: Signal;
  /** 〔H39·FC〕见 `CacheReadPort`：**运行时这一格只有读口**（`write` 不在；静态类型收窄待 `core/hibernate.ts:767`）。 */
  readonly cache: CachePort;
  /**
   * 本信号的处理时刻（epoch 秒）：〔B-30〕＝**本轮的 `roundAt`**（触发器给的那一次读钟），不是这条信号自己的
   * `trace.at`。main 内不读钟；同一轮里每条信号拿到的是**同一个数**。
   */
  readonly now: number;
}

/** `handle` 的产出：要写什么（`patch`）＋ 要谁接着动（`emits`）。两者都可缺省（＝这一步不写、不再排）。 */
export interface HandlerOutput {
  readonly patch?: readonly Patch[];
  readonly emits?: readonly EmitRequest[];
}

export type Handler = (context: HandlerContext) => HandlerOutput | Promise<HandlerOutput>;

/**
 * 〔H39·FC〕**处理器看得见的那一份缓存**：`read`（＋端口的 `expire`，若端口有），**不带 `write`**。
 * - 单点构造：`pump()` 每条信号只造一次，两条道（本地串行／云端并行）共用同一份；
 * - `as unknown as CachePort` 的强制转换只为一件事：`HandlerContext.cache` 的静态类型暂时仍是 `CachePort`
 *   （收窄理由见 `CacheReadPort` 的申报）；**没有第二个地方**造这一份；
 * - 谁在处理器里调 `cache.write` ⇒ 运行时 `TypeError`（不是静默写盘）＋ 报错点名模块（写队列那层不受影响）。
 */
export function handlerCacheOf(cache: CachePort): CacheReadPort {
  const readOnly: CacheReadPort = {
    read: (owner) => cache.read(owner),
    ...(typeof cache.expire === 'function' ? { expire: (now: number) => cache.expire!(now) } : {}),
  };
  return readOnly;
}

/** 模块接口契约（见文件头）。`handle` 与契约同体，免得契约与实现对不上。 */
export interface ModuleContract {
  readonly id: string;
  readonly on: readonly SignalId[];
  readonly requires: readonly string[];
  readonly provides: readonly string[];
}

export interface RegisteredModule extends ModuleContract {
  readonly handle: Handler;
}
