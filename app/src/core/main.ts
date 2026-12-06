/**
 * core/main.ts —— **main 骨架：只做神经，不做业务**（A3）
 *
 * ## 五件套（本件就是这五件的实现，别的都不做）
 * 1. **信号清单**：在 `core/events.ts`（16 段＋3 生命周期）；本件只认 id，不认业务。
 * 2. **分派表**：`id → [模块 id…]`，由各模块登记的 `on[]` **反向**生成（不手写第二份表）。
 * 3. **单写队列**：所有落缓存的动作**只有一个写手**（`createWriteQueue`）——处理器只交 `patch`，
 *    由本件按信号序逐个写；同时只允许写**自己片区**（`patch.owner` 必须等于模块 id，否则抛）。
 * 4. **游标**：`signals/cursor.json`（原子写＋回读校验），记「最后处理完的那条信号」；
 *    `seq <= 游标` 的信号一律跳过（不重复处理）。
 *    〔H39·FB·B1〕**号不从游标推**：游标只是「处理到哪儿」，号由**号发生器**（`seq.json`，见 `SEQ_SCHEMA` 段）
 *    独立推进、发号前先落盘 ⇒ 失败轮的号**不复用**（改前 `nextSeq = cursor.seq + 1`，失败后重启必撞号）。
 * 5. **阻塞门**：本地道串行（`local: 'serial'`，写死）、云端道可并行（`cloud: 'parallel' | 'serial'`，开关）。
 *
 * ## 订正（S1，2026-10-29）：本地道「一段跑完就落盘」
 * 改前：一条信号的所有处理器跑完，才把全部 `patch` 一次性交给写队列——
 * 于是**下一段读不到上一段刚写的片区**（跨段交接不可能，8 段只能挤在一个模块里）。
 * 改后：本地道（串行）每跑完一个处理器就 `await writers.drain()` 再跑下一个 ⇒ 段与段**只经缓存片区交接**；
 * 写仍然只经单写队列、仍然一件一件按序、游标仍在本条信号全部落完之后才前移。
 * 云端并行道保持原样（处理器之间本就无先后，产出收齐后一次落盘）。
 * 附带的事实（如实记）：串行道中途某段抛错时，**它前面几段的产出已经在盘上**（游标不前进，重放会重跑）。
 * 〔H39·FB·B6〕这条事实现在**可读**：`PumpReport.landed` 回交「本轮已落盘片区」，`pump().error` 里也带上它
 * （改前只报「丢弃 N 件未落盘的写活」，对已落盘的那几片一字未报）。
 *
 * ## 〔H39·FE〕「重算」的口径：**同一 main 上没有原地重算**，重算＝**隔离装配**
 * 判据（`app/reports/h39-E.md` ②-1／E5）要求「同一 (上次锚点, now) 算两遍，`data` 指纹逐字相同」，
 * 问的是「重算入口在哪」。本件如实答：**不存在原地重算入口**——这不是漏做，是下面三条机制的直接结果：
 * - `takeSeq`（见 `〔H39·FB·B1〕`）**从不复用号**：显式给旧号也只发号、不推进发生器；新号由 `seq.json` 前推；
 * - `pump` 对 `seq <= cursor.seq` 的信号**一律跳过**（本文件五件套第 4 条）⇒ 旧号重放不会重生任何片区；
 * - `advanceCursor` **只前移**（连同 `at` 的倒流判据，见 `〔H39·FD·D-2〕`）⇒ 游标不会退回上一轮。
 * ⇒ 「把上一轮再算一遍」只能靠**两条隔离装配**（两次 `createMain`），三条前提缺一条就测不出幂等：
 * 1. **落点各自独立**：`cursorFile`／`cacheRoot` 指到两份干净副本（`seqFile` 由 `cursorFile` 同目录推出，
 *    副本里自带）。同一份副本跑第二遍＝**新一轮**（号前移、片区追加），不是重算；
 * 2. **固定时刻**：两遍给**同一个 `pump({roundAt})`**（及同一个 `enqueue({roundAt})`）。活墙钟下 `trace.at`／
 *    `data.at` 逐轮变，「跑两遍比字」必红——那不是不幂等的证据（对照读数见 `h39-E.md` E4）；
 *    〔B-30〕时间自这一条起**只从入口给**（main 内 0 读钟）：先取好 `roundAt`，再喂给 `enqueue`／`pump`；
 * 3. **`stepTrace: null`**（或落副本）：`steps.jsonl` 是只能追加的日志面，重算若用缺省 recorder
 *    就会往产品 trace 里多写一行（见 `core/trace/step-trace.ts` 文件头的「重算时落点」）。
 * 比的是 **`data` 层**：`trace`／`created` 不入比（字段语义见 `core/cache/types.ts`）。
 * 可执行的两件：`app/scripts/run-chain-sample.mjs`（一条链跑一遍，落一份干净副本）＋
 * `app/scripts/fingerprint.mjs`（两层指纹＋差异键路径）。
 * 〔H39·FE〕**「锚点」这一半在本链上落成 `signal.trace.at`＋`now`**：8 段的入参不含 `anchor` 一格
 * （见 `core/turn-segment-bodies.ts` 文件头）⇒ 本判据只能按「同一信号时刻＋同一处理时刻」执行。
 * 这是**口径缺口**（`h39-E.md` E7 判「无法判定」），在此明写，不掩盖。
 *
 * ## 模块接口契约（《参数与接口契约（原规格文件已删，以此处为准）》 §4 的落地面）
 * `{ id, on[], requires[], provides[], handle({signal, cache, now}) → {patch, emits} }`
 * - `id`＝**也是它的缓存片区名**（一个模块只能写 `patch.owner === id` 的片区）；
 * - `on[]`＝听哪些信号（必须是 `SIGNAL_IDS` 里的）；
 * - `requires[]`／`provides[]`＝输入／输出清单（**本批不校验内容**：参数登记表归 A1，本件只立形状）；
 *   〔`H33·A4` 订正 2026-10-30〕**这一行之外加一格**：`createWiredMain` 建库时按 `checkAssembly`
 *   核对**交接面**（`cache:`／`emit:` 两个命名空间）两端有没有主、以及 `jobRunners` 有没有空槽；
 *   缺 ⇒ **拒启并点名**（不是警告）。自由文字／`signal:`／`turnSegments.`／`port:` 不在这一格内（见 `AssemblyReport`）；
 * - `handle` 可同步可异步；**不许自己写盘**——写盘只在写队列里发生（模块自身 I/O 由 D1 清除）。
 *
 * ## 缓存是真落盘的（P1 补齐；**订正**原先「零落盘业务」那一行）
 * - **缺省端口＝落盘端口**：`MainDeps.cache` 不传时，本件自建 `core/cache/disk-port.ts` 的端口，片区落
 *   `app/runtime/cache/<owner>.json`（原子写＋写后回读校验）；传了就按传的来（自测可换内存端口）。
 * - **每信号后落盘**：写活经单写队列 `drain()` 返回时，该轮片区已在盘上；随后**过期清理**再前移游标
 *   ——**游标只在本条信号的数据都落完之后才走**。
 * - **过期清理不靠端口自觉**（订正：原先 `cache.expire?.(now)` 是可选调用，端口不实现就静默跳过）：
 *   1. 端口实现了 `expire` ⇒ 用端口的（端口知道自己的存储怎么清）；
 *   2. 端口**没实现** `expire`（产品入口 `adapters/ui-api.ts` 自带的那个端口就是这样）⇒ 本件**自己扫**：
 *      用同一口钟与同一 `maxAge`（缺省 7 天）建一个落盘端口，清 `sweepRoot` 整个目录；
 *      〔H35·F1 订正〕`sweepRoot`＝**注入的 `deps.cacheRoot`（唯一来源）**；旧文「⇒ 端口自报的 `root` ⇒
 *      `CACHE_ROOT`」两档已删（后者就是自定位，已按 F1 清掉）；`rootSource` 因此恒为 `'cacheRoot'`。
 *      ⚠️ 若端口把自己的存储搬到别处且**不自报根**，本件仍按注入的根扫——`PumpReport.sweeps[].via='main-disk'`／
 *      `root`／`rootVerified` 如实记下清的是哪个目录、本轮片区是否真在那里（不假装清到了）。
 *   每条信号的清理读数进 `PumpReport.sweeps`（`seq/now/via/root/dropped/owners/written`），可被入口级判据读。
 * - **持久层只写三类**（改前）：断面（`core/snapshot.ts`）、记忆库（`adapters/memory-store.ts`）、归档 `turns/`
 *   （`core/trace-store.ts`）；模块只交 `patch`，自己不许写盘。
 *   〔H35·F1 订正〕`turns/`、`root/state.json`、`root/steps.jsonl`、`root/diary/*`、`diary/*.md`、游标
 *   **全部收口到 `main.io`**（见下节）；其它三类（断面／记忆库）不在本批写域内，仍归各自件。
 *
 * ## 并发写：单进程独占（P1 补齐，口径来自核验方退单）
 * 片区写入与游标写入都走 `core/cache/lock.ts` 的**跨进程锁**：
 * - 同一片区／同一游标被另一个**活着的**进程持有时，本次写入**真报错**（`[cache] 并发写被拒：…`），
 *   由 `pump` 折成 `stopped='error'`（不静默丢条目、不等待）；
 * - 游标**只前移**：写之前先读盘，盘上 `seq` 更大（别的进程已前进）⇒ 采纳盘上的，不踩回去。
 *
 * ## 〔H35·F1〕落盘收口：**main 自己负责这五类持久件的写出**（2026-10-29）
 * - **五类落点全由装配注入**（`MainDeps.cursorFile`／`MainDeps.cacheRoot`／`MainDeps.artifacts.{root,turnsDir,diaryDir}`）：
 *   本件**没有** `?? CURSOR_FILE`／`?? CACHE_ROOT` 这类自定位，缺一格 ⇒ `requireInjected` **抛并点名**
 *   （`MissingMainInjectionError.field`＝缺的是哪一格），不回退默认值、不自己读配置。
 * - **单一写队列**：`main.io`（`MainIo`）只**排队**，真正的写发生在 `drain()`——按入队序、一件一件、原子写
 *   （`.tmp` → `rename` → 回读逐字校验）；一次 `pump()` 的最后一步统一 `drain()`，**游标最后落**
 *   ⇒ 「游标前移」永远等价于「这条信号要落的东西都已经在盘上」。
 * - **落盘清单可读**：`io.entries()` 回交每次写的 `{kind, path, chars, seq}`（`kind` 取 `cursor`／`state`／`step`／
 *   `diary`／`turn`）——核验/仪器不用猜文件在哪，也不用反推写了没写。
 * - **本批不做**：不改模块侧（`core/modules/**`、`core/subconscious/**` 的写盘点由 F3／F4 收口）——
 *   本件只把「往哪写、按什么顺序写、谁来写」这一格立起来；模块侧命中数见 `app/reports/h35-main-io.md`。
 *
 * ## 本批明确不做（免得被看成已通）
 * - **零业务**：本件没有一个算式、没有一个字段名、没有默认业务值。
 * - **零入口接线**：`adapters/**`、`cli/**` 的接线归 P2；本件只提供 `register／enqueue／pump` 这组口。
 * - **零定时**：没有定时器、没有轮询（与 `core/event/entry.ts` 同口径：没人来叫，就什么也不发生）。
 *
 * ## 数值纪律
 * 本件**没有任何数值常量**参与判定：序号只做 `+1`，时钟只取 `epochSeconds`，队列无上限、无超时。
 * 唯一「看起来像数」的是 `seq` 的起点 `0`——它是**游标的初始位置**（还没处理过任何信号），不是业务值。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import type { ClockSource } from '../ports/clock.js';
import { installClockSource } from './clock-holder.js';
import { CACHE_MAX_AGE_SECONDS, createDiskCachePort, type CacheSweep } from './cache/disk-port.js';
import { withFileLock } from './cache/lock.js';
import {
  SIGNAL_IDS,
  createSignalQueue,
  isSignalId,
  signalOf,
  signalSpecOf,
  type CacheTrace,
  type EnqueueRequest,
  type Signal,
  type SignalId,
} from './events.js';
// ── 〔B-31〕**请求队列**：按发起时刻（`roundAt`）排队、串行、一次一个（`submitRequest`＋`pumpRequests`）──
// 本件只借它的「谁先谁后、一次几个」；信号怎么跑仍是本件既有的 `enqueue`＋`pump`（那两处的口径零改动）。
import {
  createRequestQueue,
  type FullReading,
  type LateRequestReading,
  type QueuedRequest,
  type RequestQueueReceipt,
  type RequestQueueTicket,
} from './request-queue.js';
// ── `T8`：七单的接线层（触发器批统一接入）────────────────────────────────────────
// 这四条 import 都**不含业务**：本件只把「谁听什么、谁产出什么」接进分派表与作业口，
// 判定仍各自留在他单（`lifecycle.ts`／`hibernate.ts`／`self-act.ts`／`scheduler.ts`）。
// 四个件对 main 的依赖都是 `import type`（已核）⇒ 运行时无环。
import { LIFECYCLE_MODULE_ID, readLifecycleState } from './lifecycle.js';
import {
  hibernateModule,
  WORLD_REPLY_SIGNAL,
  type CatchUpValues,
  type DriftStep,
  type LifecycleParams,
  type ShockJudge,
} from './hibernate.js';
import {
  EMPTY_INTENT_STATE,
  decideIntent,
  intentEmitOf,
  type IntentSnapshot,
  type IntentState,
  type IntentTopic,
  type SelfActConfig,
} from './self-act.js';
import type { ProactiveAxes, RateMemory } from './proactive-rate.js';
// `F2`：日记的**触发＋登记**（`app.open` 上判「日切欠账＋空闲≥3 分钟」→ 补写一天；
// **无论写没写都落一条 `kind=diary`**）。本 import 只是接线，判定全在 `core/diary/trigger.ts`。
import { DIARY_TRIGGER_MODULE_ID, createDiaryTriggerModule, type DiaryTriggerOptions } from './diary/trigger.js';
// `S1`：设计 8 段（壁→评价→情绪→感情→表达→说话→写回→记忆）各自一个**注册模块**。
// 本层只登记与排序；段落体、交接契约、链断判定全在 `core/modules/**`
// （`turn-segments.ts` ＝ 8 段本体；`turn-chain.ts` ＝ 登记形状＋链尾守卫）。
import { TURN_CHAIN_GUARD_ID, createTurnChainSpecs, type TurnChainOptions } from './modules/turn-chain.js';
// 〔H42·V4〕**心跳档一拍并进 main**：`s14.time` 的监听者在注入端口时是**实现体**
//   （`createHeartbeatBeatSpec`），没注入时仍是 `unimplemented` 回执（`timeStepModule`）。
//   端口（结算／开口／队列／交付／断面写口）由装配点给 ⇒ 模块层不 import `adapters/**`。
import { createHeartbeatBeatSpec, type HeartbeatBeatPorts } from './modules/heartbeat-beat.js';
// `S2`：到期结算的 runner 词汇表（`jobRunners` 的键集＝调度器作业 id ＋ 这五个）。
// 本层只借它的**名字与调用形状**（`import` 里没有业务）：五个 runner 的实现体全在
// `core/modules/due-settlement.ts`，判定归 `core/diary/**`／`core/memory/**`／`core/subconscious/**`／
// `core/hibernate.ts`；本层只负责「作业口能把它们叫起来」。
import { SETTLEMENT_RUNNER_IDS, type SettlementCall, type SettlementRunnerId } from './modules/due-settlement.js';
// `S3`：逐步 trace（每模块／每结算步一行，追加落 `app/runtime/trace/steps.jsonl`）。
// 本层只负责「什么时候记一行」；行的形状、落盘（单次 append、坏行可读）与读口全在 `core/trace/step-trace.ts`。
import { STEP_TRACE_FILE, createStepTrace, settlementStepRows, type StepRow, type StepTrace } from './trace/step-trace.js';
// 〔R45·G1〕**只增行日志按大小分片**（单文件 8 MiB 封顶；读口跨分片按序拼全）。
// 只用于结算账本的 `steps.jsonl`（`MainIo.appendStep` 与 `writeText('step', …, 'append')` 两处写口）；
// 其余 append 面（潜意识链日志／`time-trace.jsonl`／倒流证据）保持单文件不变。
import { appendShardedLine, appendShardedText, utcDayKey } from './sharded-log.js';
import { canonicalize, fnv1a64 } from './compile/fingerprint.js';
import { TIME_TRACE_FILE_NAME, sealTimeTrace, type TimeTraceSink, type TraceHasher } from './world/time-trace.js';
// 〔H49·U1〕**支持库条目：产出 → 消费者登记表**（`team/spec-support-graph.md` §5 U1）。
// 数据与纯判据全在 `core/support-consumers.ts`；本层只加这一处 import ＋ 建库末尾一处调用 ＋ 泵里一处本轮判据，
// 符合 `team/spec-main-boundary.md` §2「加插件＝加支持库条目，不动执行层」。
import {
  ARTIFACT_READERS,
  PRODUCED_ARTIFACTS,
  assertConsumers,
  checkConsumers,
  checkRoundReceipts,
} from './support-consumers.js';
// 〔H110〕**支持库目录**（`core/support-catalog.ts`）：本层只从它取两张**值恒等**的字面表
// （`TRIGGER_SIGNAL_IDS`／`TRIGGER_WIRING_KEYS`）。目录是数据表＋类型，零调用；调用点一处未动。
import { SUPPORT_ACTIONS, SUPPORT_TRIGGER_SIGNAL_IDS, SUPPORT_TRIGGER_WIRING_KEYS } from './support-catalog.js';
import { SUPPORT_BINDINGS, registerSupportEntries } from './support-dispatch.js';
import {
  JOB_IDS,
  timer as schedulerTimer,
  // 〔H39·FA〕心跳档改名为 `beat`：`jobs.beat` 是**时间节拍**（按心跳间隔回填拍子），
  // 不是「定时器」——日历定时是 `jobs.timer`（日切／周／月／生日／年节／欠账）。`tick` 一词不再表示时间。
  beat as schedulerBeat,
  type BeatInput,
  type BeatResult,
  type JobCall,
  type JobId,
  type TimerInput,
  type TimerResult,
} from './scheduler.js';

/** 原子写要用的 `rename`：`adapters/node-builtins.d.ts` 未声明（同 `core/snapshot.ts` 的补声明，可合并）。 */
declare module 'node:fs' {
  export function renameSync(from: string, to: string): void;
}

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

/** 写队列里的一件活：谁要写（`moduleId`）、写谁的片区（`owner`，必须同 `moduleId`）、写什么、带哪条 trace。 */
export interface WriteJob {
  readonly moduleId: string;
  readonly owner: string;
  readonly data: Readonly<Record<string, unknown>>;
  readonly trace: CacheTrace;
}

export interface WriteQueue {
  /** 入队一件写活；`owner !== moduleId` ⇒ **同步抛**（越界不许进队列）。返回该件的完成 Promise。 */
  readonly enqueue: (job: WriteJob) => Promise<void>;
  /** 等队列排空；若有写失败 ⇒ 抛**第一件**失败的原错（不吞）。 */
  readonly drain: () => Promise<void>;
  readonly pending: () => number;
}

/**
 * **单写队列**：所有 `cache.write` 都经这里，一件一件按入队序执行（前一件的 `write` 返回后，下一件才开始）。
 * 于是「两个模块同时算完」也不会出现交错写；失败只记第一件，`drain` 时抛出（不静默当成功）。
 *
 * 〔H39·FB·B8〕**写失败点名到模块**（审计 `h39-B.md` B8：改前只把端口原话存进 `firstError`，
 * `[main] 写队列失败` 这一层没有模块 id，`pump().error` 里看不出是谁写不成）。
 * 改后：捕获时**当场包一层**——模块 id／片区 owner／信号 seq 全部进原文，端口原话**原样**接在后面（不吞、不改写原因）。
 */
export function createWriteQueue(cache: CachePort): WriteQueue {
  let tail: Promise<void> = Promise.resolve();
  let waiting = 0;
  let firstError: unknown = null;
  const enqueue = (job: WriteJob): Promise<void> => {
    if (job.owner !== job.moduleId) {
      throw new Error(`越界写：模块「${job.moduleId}」只能写自己的片区，patch.owner=「${job.owner}」（写队列拒收，不代它转手）`);
    }
    waiting += 1;
    const run = tail.then(() => {
      try {
        cache.write(job.owner, job.data, job.trace);
      } catch (error) {
        if (firstError === null) {
          const message = error instanceof Error ? error.message : String(error);
          firstError = new Error(
            `写队列失败：模块「${job.moduleId}」写片区「${job.owner}」没落成`
              + `（信号 seq=${String(job.trace.seq)}／trigger=${job.trace.trigger}）：${message}`,
          );
        }
      } finally {
        waiting -= 1;
      }
    });
    tail = run;
    return run;
  };
  const drain = async (): Promise<void> => {
    await tail;
    if (firstError !== null) {
      const error = firstError;
      firstError = null;
      throw error instanceof Error ? error : new Error(`写队列失败：${String(error)}`);
    }
  };
  return { enqueue, drain, pending: () => waiting };
}

/** 游标版本（文件里带 `schema`，读时对不上 ⇒ 抛，不静默当新游标）。 */
export const CURSOR_SCHEMA = 'signals-cursor/1';
/** 游标的产品路径（工作区根相对；`team/spec-time-traceability.md` 的「落盘可续」）。 */
export const CURSOR_FILE = 'app/runtime/signals/cursor.json';

/**
 * **游标**：最后处理完的那条信号。`seq=0`／`signal=null`／`at=null`＝**还没处理过任何信号**（起点，不是业务值）。
 */
export interface Cursor {
  readonly schema: typeof CURSOR_SCHEMA;
  readonly seq: number;
  readonly signal: SignalId | null;
  readonly at: number | null;
}

export const INITIAL_CURSOR: Cursor = { schema: CURSOR_SCHEMA, seq: 0, signal: null, at: null };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读游标：**缺文件 ⇒ 起点**（还没跑过，不是错误）；坏 JSON／坏 `schema`／`seq` 非非负整数 ⇒ 抛。 */
export function readCursor(file: string = CURSOR_FILE): Cursor {
  if (!existsSync(file)) return INITIAL_CURSOR;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`游标 JSON 坏（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isObject(parsed)) throw new Error(`游标不是 JSON 对象（${file}）`);
  if (parsed['schema'] !== CURSOR_SCHEMA) throw new Error(`游标 schema 不是 ${CURSOR_SCHEMA}（${file}）：${String(parsed['schema'])}`);
  const seq = parsed['seq'];
  if (typeof seq !== 'number' || !Number.isInteger(seq) || seq < 0) throw new Error(`游标 seq 必须为非负整数（${file}）：${String(seq)}`);
  const signal = parsed['signal'];
  if (!(signal === null || isSignalId(signal))) throw new Error(`游标 signal 既不是 null 也不在信号清单里（${file}）：${JSON.stringify(signal)}`);
  const at = parsed['at'];
  if (!(at === null || (typeof at === 'number' && Number.isFinite(at)))) throw new Error(`游标 at 必须为 null 或有限数（${file}）：${String(at)}`);
  return { schema: CURSOR_SCHEMA, seq, signal, at };
}

/** 写游标：**原子写**（`.tmp` → `rename`）＋ 回读**逐字校验**；不一致 ⇒ 抛。 */
export function writeCursor(cursor: Cursor, file: string = CURSOR_FILE): void {
  const text = `${JSON.stringify(cursor, null, 2)}\n`;
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  if (cut > 0 && !existsSync(file.slice(0, cut))) mkdirSync(file.slice(0, cut), { recursive: true });
  writeFileSync(`${file}.tmp`, text, 'utf8');
  renameSync(`${file}.tmp`, file);
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`游标写后校验不一致（${file}）：落盘 ${String(back.length)} 字符 ≠ 待写 ${String(text.length)} 字符`);
}

/** 处理完一条信号之后的新游标（`signal`／`at` 原样留档，便于对账）。 */
export function cursorAfter(signal: Signal): Cursor {
  return { schema: CURSOR_SCHEMA, seq: signal.trace.seq, signal: signal.id, at: signal.trace.at };
}

/**
 * 〔H39·FD·D-2〕**倒流被拒的一条证据**：信号的 `at` 早于盘上已记的游标时刻 ⇒ 游标 `at` 不后退。
 * 落到 `<游标同目录>/cursor-at-rollback.jsonl`（一行一条，追加），并进 `PumpReport.cursorRollbacks`。
 */
export interface CursorAtRollback {
  /** 本条信号号。 */
  readonly seq: number;
  /** 本条信号 id。 */
  readonly signal: SignalId;
  /** 本条信号声明的时刻（**未被采纳**，原样留证）。 */
  readonly signalAt: number;
  /** 盘上游标的号。 */
  readonly cursorSeq: number;
  /** 盘上游标的时刻（**保留在游标上的那个值**）。 */
  readonly cursorAt: number;
}

/** 倒流证据的文件名（与游标同目录；游标文件是注入的，故这里只放文件名）。 */
export const CURSOR_ROLLBACK_FILE_NAME = 'cursor-at-rollback.jsonl';

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * 〔H39·FB·B1〕**号发生器**：信号号与游标解耦（一份文件，只往前推）
 *
 * ## 改前（审计 `h39-B.md` B1，`main.ts:806`／`:865`／`:867`）
 * `let nextSeq = cursor.seq + 1;`，而游标**只在整轮落完之后**才前移（`advanceCursor`）⇒
 * 一轮失败后重启，`nextSeq` 又回到 `cursor.seq + 1`，**同一个号被发第二次**
 * （实跑 R8：失败轮 `seq=302`／`cursor=0`，重启后新 main 取到 `seq=1`，盘上却留着 `seq=302` 的条目）。
 * 「一轮一个唯一号」在「失败＋重启」这条路上不成立。
 *
 * ## 改后（本段）
 * 号**不再由游标推出**：`<号发生器文件>` 里存 `next`（下一个可用号），**发号前先落盘**——
 * 崩在发号之后也不会把同一个号再用一次（号只增，失败轮的号**不复用**）。
 * 号发生器文件：`MainDeps.seqFile` 注入优先；没注入 ⇒ 取**注入的 `cursorFile` 的同目录 + `seq.json`**
 * （从注入的落点推出来，不是自定位；与游标分文件，故两件事互不覆盖）。
 * 缺文件（老仓没有这份）⇒ `next = 游标 seq + 1`（迁移口径：与改前同一个起点，此后独立推进）。
 * 显式给号（重放旧号）不推进发生器、也不回退发生器（`seq` 仍然只增）。
 * ══════════════════════════════════════════════════════════════════════════════════════════════ */

/** 号发生器文件的版本串（读时对不上 ⇒ 抛，不静默当新文件）。 */
export const SEQ_SCHEMA = 'signals-seq/1';
/** 号发生器文件名（缺省与游标同目录；`MainDeps.seqFile` 可覆盖成任意路径）。 */
export const SEQ_FILE_NAME = 'seq.json';

/** 号发生器的状态：`next` ＝**下一个可用号**。 */
export interface SeqState {
  readonly schema: typeof SEQ_SCHEMA;
  readonly next: number;
}

/** 由另一个落点推同目录下的兄弟文件（不留自定位：`base` 是调用方注入的路径）。 */
function siblingOf(file: string, name: string): string {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  return cut >= 0 ? `${file.slice(0, cut + 1)}${name}` : name;
}

/**
 * 读号发生器：**缺文件 ⇒ `{ next: floor }`**（`floor` ＝迁移起点，由调用方按游标给）；
 * 坏 JSON／坏 `schema`／`next` 非非负整数 ⇒ 抛。盘上号**低于** `floor` ⇒ 取 `floor`
 * （游标已越过它 ⇒ 那些号已经用掉了，发生器不许把号发回去）。
 */
export function readSeqState(file: string, floor: number): SeqState {
  if (!existsSync(file)) return { schema: SEQ_SCHEMA, next: floor };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`号发生器 JSON 坏（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isObject(parsed)) throw new Error(`号发生器不是 JSON 对象（${file}）`);
  if (parsed['schema'] !== SEQ_SCHEMA) throw new Error(`号发生器 schema 不是 ${SEQ_SCHEMA}（${file}）：${String(parsed['schema'])}`);
  const next = parsed['next'];
  if (typeof next !== 'number' || !Number.isInteger(next) || next < 0) throw new Error(`号发生器 next 必须为非负整数（${file}）：${String(next)}`);
  return { schema: SEQ_SCHEMA, next: Math.max(next, floor) };
}

/** 写号发生器：**原子写**（`.tmp` → `rename`）＋ 回读**逐字校验**；不一致 ⇒ 抛（同 `writeCursor` 手法）。 */
export function writeSeqState(state: SeqState, file: string): void {
  const text = `${JSON.stringify(state, null, 2)}\n`;
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  if (cut > 0 && !existsSync(file.slice(0, cut))) mkdirSync(file.slice(0, cut), { recursive: true });
  writeFileSync(`${file}.tmp`, text, 'utf8');
  renameSync(`${file}.tmp`, file);
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`号发生器写后校验不一致（${file}）：落盘 ${String(back.length)} 字符 ≠ 待写 ${String(text.length)} 字符`);
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔H35·F1〕**落盘收口**：五类持久件由 main 写（原子写 · 单一写队列）
 *
 * ## 为什么收在 main（口径，不是本件自定）
 * 之前「谁写的谁自己找路径」：`core/trace-store.ts` 直接写 `app/runtime/turns/*`、
 * `core/memory/diary-write.ts` 直接写 `app/runtime/diary/*`、`core/modules/due-settlement.ts` 直接写
 * `root/state.json`／`root/steps.jsonl`／`root/diary/*`，`main.ts` 自己 `?? CURSOR_FILE`／`?? CACHE_ROOT`。
 * 于是「一条信号到底落了哪些盘」没有单一收口点，游标前移也证明不了「数据已经在盘上」。
 * 现在：**落点由装配注入 → 写入排进 main 的单队列 → 一条信号的最后一步统一 drain**。
 *
 * ## 队列语义（可判据）
 * - `io.write*(...)` **只入队**（同步返回，不落盘）；`io.drain()` 按入队序执行、逐件原子写、回交 `MainIoReceipt`；
 * - 写失败 ⇒ **原样上抛**（由 `pump` 折成 `stopped='error'`，游标不前移）；已写成的件不回滚、不假装没写；
 * - `steps.jsonl` 是**追加语义**：主会把旧文读完再整份原子重写（单写手 ⇒ 不存在并发追加丢行；见 `appendLineAtomic`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 「缺注入」的抛错标记（与 `core/modules/due-settlement.ts` 同一前缀口径，便于装配侧/判据逐字识别）。 */
const MISSING_INJECTION_MARK = '[main] 缺注入 ';

/**
 * 〔H35·F1〕**缺注入 ⇒ 抛，点名缺哪一格**（不兜底、不读配置文件、不拼默认值）。
 * `field` 只用于报错点名，不参与逻辑。
 */
export class MissingMainInjectionError extends Error {
  /** 缺的是哪一格（`MainDeps.<键>`）。 */
  readonly field: string;
  constructor(message: string, field: string) {
    super(message);
    this.name = 'MissingMainInjectionError';
    this.field = field;
  }
}

function requireInjected<T>(value: T | null | undefined, field: string): T {
  if (value === undefined || value === null) {
    throw new MissingMainInjectionError(
      MISSING_INJECTION_MARK + field + '：main 不自己找依赖（不读配置文件／不拼默认值／不取常量兜底）⇒ '
        + '必须由装配方注入；缺它这一步不跑半步（点名即止，不拿空值顶）',
      field,
    );
  }
  return value;
}

/** 〔B-30〕「缺本轮时刻」的抛错标记（判据／负控制逐字识别用）。 */
const MISSING_ROUND_AT_MARK = '[main] 缺 roundAt ';

/**
 * 〔B-30〕**公开口没给本轮时刻 ⇒ 抛，点名缺在哪一处**（#67「时间就是从触发器给的」）。
 *
 * `field` 只用于报错点名（例：`pump.roundAt`／`enqueue.roundAt`／`MainIo 分片日键`），不参与逻辑。
 * 与 `MissingMainInjectionError` 分开：那不是「装配漏了一格端口」，是「这一轮没有时刻」。
 */
export class MissingRoundAtError extends Error {
  /** 缺的是哪一处（`pump.roundAt`／`enqueue.roundAt`／`Main.io` 的分片日键）。 */
  readonly field: string;
  constructor(message: string, field: string) {
    super(message);
    this.name = 'MissingRoundAtError';
    this.field = field;
  }
}

/**
 * 〔B-30〕**校验入口给的本轮时刻**：有限数才收；缺／`null`／非数／`NaN`／`Infinity` ⇒ 抛并点名。
 * 本件**不读钟、不取 0、不拿 `at` 顶**——时间只有一条来路（触发器）。
 */
export function roundAtOf(options: { readonly roundAt?: unknown } | null | undefined): number {
  const value = options === null || options === undefined ? undefined : options.roundAt;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new MissingRoundAtError(
      MISSING_ROUND_AT_MARK + 'pump.roundAt：这一轮的时刻由触发器给（`TriggerTick.at`）⇒ '
        + `缺／非有限数不跑半步（收到 ${String(value)}）；本件不读钟、不拿 0 或上一次的时刻顶`,
      'pump.roundAt',
    );
  }
  return value;
}

/** 〔B-30〕`EnqueueRequest.roundAt` 的同一套校验（点名落在 `enqueue.roundAt`）。 */
export function roundAtOfEnqueue(request: { readonly roundAt?: unknown }): number {
  const value = request.roundAt;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new MissingRoundAtError(
      MISSING_ROUND_AT_MARK + 'enqueue.roundAt：这一轮的时刻由触发器给（`TriggerTick.at`）⇒ '
        + `缺／非有限数不入队半步（收到 ${String(value)}）；本件不读钟`,
      'enqueue.roundAt',
    );
  }
  return value;
}

/**
 * 〔H35·F1〕main 的**产物落点**（`root/state.json`、`root/steps.jsonl`、`root/diary/<day>.json`、
 * `<turnsDir>/<turn>.json`、`<diaryDir>/<day>.md`）。三格都**必注入**（缺 ⇒ 抛并点名）。
 */
export interface MainArtifacts {
  /** 结算账本根：`<root>/state.json`、`<root>/steps.jsonl`、`<root>/diary/<day>.json`。 */
  readonly root: string;
  /** 轮档目录：`<turnsDir>/<turn>.json`（`turn` 由调用方给，本件不发明编号）。 */
  readonly turnsDir: string;
  /** 日记正文目录：`<diaryDir>/<day>.md`。 */
  readonly diaryDir: string;
}

/** 〔H35·F1〕五类落点的**实际路径**（由注入的根拼出；读口给判据核「到底写哪」）。 */
export interface MainIoPaths {
  readonly cursorFile: string;
  readonly cacheRoot: string;
  readonly root: string;
  readonly turnsDir: string;
  readonly diaryDir: string;
}

/**
 * 一次落盘属于哪一类（`cursor` 只有 main 自己写；其余可由装配点经 `main.io` 排进来）。
 *
 * 〔H36·T1〕**新扩三类**（内部落盘分类，**不是**产品写入口——`WRITE_ACTIONS` 仍恰 5 条）：
 * - `'memory'`：潜意识层状态文件 `state.json`（整份原子写；原直写在 `subconscious/state-file.ts`）；
 * - `'wire-log'`：回合末接线审计日志 `wire.log`（一行一笔，追加语义）；
 * - `'shadow-log'`：影子读取日志（一行一轮，追加语义）。
 * 三类都走 `MainIo.writeText`（**同步**：写失败当场抛，调用方这一轮就报错，不拖到 drain）。
 *
 * 〔H39·FC〕**再扩一类**：`'snapshot'`＝断面文件 `app/runtime/snapshot.json`（`/turn` 那一轮的持久层写盘）。
 * 改前它由 `core/snapshot.ts:126-128` 自己 `writeFileSync`／`renameSync`（审计 `h39-C.md:33` 反例①），
 * 现改由**装配点**把这一格接到 `main.io.writeText` ⇒ 断面与其余持久件共用同一个原子写实现（`.tmp`→`rename`→回读校验）。
 * 分类只是**内部落盘读数**，不是产品写入口（`WRITE_ACTIONS` 仍恰 5 条）。
 */
export type MainIoKind = 'cursor' | 'cursor-rollback' | 'state' | 'step' | 'diary' | 'turn' | 'memory' | 'wire-log' | 'shadow-log' | 'snapshot';

/** 一次落盘的读数（`chars`＝落盘字符数；`seq`＝这次写发生在第几条信号上，`null`＝非信号期）。 */
export interface MainIoReceipt {
  readonly kind: MainIoKind;
  readonly path: string;
  readonly chars: number;
  readonly seq: number | null;
}

/**
 * 〔H35·F1〕**main 的落盘口**：只排队、由 main 在一条信号的最后一步统一 `drain()`。
 * - `writeState` → `<root>/state.json`（整份原子写）
 * - `appendStep` → `<root>/steps.jsonl`（追加一行；实际是「读旧文＋追加」后整份原子写）
 * - `writeDiaryLedger` → `<root>/diary/<day>.json`（结算账本，一天一篇）
 * - `writeDiaryText` → `<diaryDir>/<day>.md`（日记正文）
 * - `writeTurn` → `<turnsDir>/<turn>.json`（轮档）
 * - 〔H36·T1〕`writeText(kind, path, text, mode?)` → **同步**原子写（`memory`／`wire-log`／`shadow-log` 三类
 *   由潜意识层的注入写口调用；不排队，写失败当场抛）
 * 每一格都先解析注入根：**缺注入 ⇒ 入队时当场抛并点名**（不拖到 drain、不静默丢）。
 */
export interface MainIo {
  /** 五类落点的实际路径（缺 `artifacts` 注入 ⇒ 抛并点名）。 */
  readonly paths: () => MainIoPaths;
  readonly writeState: (value: unknown) => void;
  readonly appendStep: (row: unknown) => void;
  readonly writeDiaryLedger: (day: string, value: unknown) => void;
  readonly writeDiaryText: (day: string, text: string) => void;
  readonly writeTurn: (turn: number | string, value: unknown) => void;
  /**
   * 〔H36·T1〕**同步原子写**（**不入队**）：给「写失败必须当场让这一轮报错」的写链（潜意识层四件）用。
   * - 与排队口共用同一个原子写实现（`writeTextAtomic`：`.tmp` → `rename` → 回读逐字校验），失败 ⇒ 抛；
   * - `mode='append'`：读旧文＋追加原文后整份原子重写（单写手 ⇒ 不并发追加；调用方给的 `text` 原样追加，不补换行）；
   * - 回执即读数（`kind`／`path`／`chars`／`seq`），并计入 `entries()`（与排队落盘的读数同一本账）。
   * - `path` 由**装配点注入的写链**给定（本件不发明路径）；空串 ⇒ 抛并点名。
   */
  readonly writeText: (kind: MainIoKind, path: string, text: string, mode?: 'overwrite' | 'append') => MainIoReceipt;
  /** 队列里还排着几件没落。 */
  readonly pending: () => number;
  /**
   * 〔H39·FB·B2〕**当前正在处理的信号号**（不在信号期 ⇒ `null`）。
   * 给「要把信号号写进缓存条目 `trace.seq`」的件用（`core/trace-store.ts` 的落盘端口）；
   * `null` 明确表示「此刻不属于任何信号」——调用方不许拿轮号之类顶上去。
   */
  readonly seqOf: () => number | null;
  /** 排空队列（按入队序、逐件原子写）；返回**本次**新落的件（历史全部在 `entries()` 里）。 */
  readonly drain: () => readonly MainIoReceipt[];
  /** 累计落盘清单（只读副本；判据/仪器读这个）。 */
  readonly entries: () => readonly MainIoReceipt[];
}

/** 路径的父目录（无分隔符 ⇒ 空串＝当前目录，不建目录）。 */
function parentDirOf(file: string): string {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  return cut > 0 ? file.slice(0, cut) : '';
}

/**
 * **原子写文本**（`.tmp` → `rename` → 回读逐字校验）：与 `core/cache/atomic.ts:writeJsonAtomic` 同一手法，
 * 只是内容是原样文本（`steps.jsonl` 追加、日记正文都要它）。失败 ⇒ 清掉 `.tmp` 后原样上抛。
 */
function writeTextAtomic(file: string, text: string): number {
  const parent = parentDirOf(file);
  if (parent !== '' && !existsSync(parent)) mkdirSync(parent, { recursive: true });
  const tmp = `${file}.tmp`;
  try {
    writeFileSync(tmp, text, 'utf8');
    renameSync(tmp, file);
  } catch (error) {
    try { if (existsSync(tmp)) rmSync(tmp); } catch { /* 清理失败不掩盖原始错误 */ }
    throw new Error(`[main] 原子写失败（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`[main] 写后校验不一致（${file}）：落盘 ${String(back.length)} 字符 ≠ 待写 ${String(text.length)} 字符`);
  return text.length;
}

/** **原子追加一行**：读旧文 → 追加 → 整份原子重写（单写手 ⇒ 不并发追加；坏行不影响旧行可读）。 */
function appendLineAtomic(file: string, line: string): number {
  const previous = existsSync(file) ? readFileSync(file, 'utf8') : '';
  return writeTextAtomic(file, `${previous}${line}\n`);
}

/**
 * **原子追加原文**（`MainIo.writeText(mode='append')` 的实现）：读旧文 → 接上调用方给的原文 → 整份原子重写。
 * 与 `appendLineAtomic` 的差别只有一处：**本函数不补换行**（调用方的文本自己带 `\n`；
 * 潜意识链的两份日志都是「一行一笔、行尾自带 `\n`」⇒ 逐字保持改前字节）。
 */
function appendRawAtomic(file: string, text: string): number {
  const previous = existsSync(file) ? readFileSync(file, 'utf8') : '';
  return writeTextAtomic(file, `${previous}${text}`);
}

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

/**
 * 〔B-31〕**一条请求里的信号**（`{id, trigger, at?, payload?, seq?}`）：形状与 `EnqueueRequest` 同义，
 * 只少了 `roundAt`——请求的 `roundAt` 是**整条请求**的（这一轮何时发起），不是每条信号的缺省。
 */
export interface MainRequestSignal {
  readonly id: string;
  readonly trigger: string;
  readonly payload?: Readonly<Record<string, unknown>>;
  /** 显式序号（仅重放用）。 */
  readonly seq?: number;
  /** 这条信号自己发生的时刻（可早于请求的 `roundAt`；不给 ⇒ 取请求的 `roundAt`）。 */
  readonly at?: number;
}

/**
 * 〔B-31〕**一个请求**＝`{ roundAt, signals }`（`DECISIONS #69`：「实际上的时序是由请求发起的时间排队保证的。」）。
 *
 * - `roundAt`：**发起时刻**（触发器这一拍读到的钟）——队列的排序键，也是本轮 `pump({roundAt})` 的处理时刻；
 * - `signals`：这一轮要跑的若干条信号（顺序＝入队顺序；`emits` 追加在其后，仍是既有的 `pump` 规则）；
 * - **不是**「按 `signal.at` 排序」：那是「这条信号发生在何时」，与「这一轮何时发起」是两个值（〔B-30〕）。
 */
export interface MainRequest {
  readonly roundAt: number;
  readonly signals: readonly MainRequestSignal[];
}

/** 〔B-31〕一条请求跑完之后回交的信号读数（真正发下去的号在这里，入队时还没有）。 */
export interface MainRequestSignalReceipt {
  readonly id: string;
  readonly seq: number;
  readonly at: number;
}

/** 〔B-31〕一条请求的**收据**（＝队列收据 ＋ 本件跑出来的东西）。 */
export interface MainRequestReceipt {
  /** 第几条入队请求（1 起）。 */
  readonly index: number;
  /** 到达序（同 `index`）。 */
  readonly arrival: number;
  /** 发起时刻（排序键）。 */
  readonly roundAt: number;
  /** 开始跑的观测时刻（装配注入了 `stamp` 才有；否则 `null`——main 不为它读钟）。 */
  readonly startedAt: number | null;
  /** 跑完的观测时刻（同上）。 */
  readonly finishedAt: number | null;
  /** 提交时是否迟到（`roundAt < 提交时已见最大 roundAt`）。 */
  readonly late: boolean;
  /** 提交时已见的最大发起时刻。 */
  readonly watermarkAtSubmit: number | null;
  /** 本条请求真发出去的信号（`id`／`seq`／`at`）。 */
  readonly signals: readonly MainRequestSignalReceipt[];
  /** 本条的泵读数（一次请求＝一次 `pump`）。 */
  readonly report: PumpReport | null;
  /** 本条是否跑成（`false` ⇒ `error` 有原文；队列不因此停，下一条照跑）。 */
  readonly ok: boolean;
  readonly error: string | null;
}

/** 〔B-31〕一次 `pumpRequests()` 的整包读数。 */
export interface RequestPumpReport {
  /** 本轮抽干跑过的请求收据（**按跑的顺序**）。 */
  readonly receipts: readonly MainRequestReceipt[];
  /** 迟到读数（red 级报警；`roundAt` 早于已见水位 ⇒ 仍补跑）。 */
  readonly late: readonly LateRequestReading[];
  /** 队列满的拒收读数（负控制读它；拒收＝没入队，不是丢）。 */
  readonly full: readonly FullReading[];
  /** 队列上限与它的出处（数据件 `app/data/request-queue.json`）。 */
  readonly capacity: number;
  readonly capacitySource: string;
  /** 抽干之后的队里还剩几条、已见／已跑完的最大发起时刻。 */
  readonly pending: number;
  readonly watermark: number | null;
  readonly processedWatermark: number | null;
  /** 恒 `0`：本件不丢请求。 */
  readonly dropped: number;
  /** 本次抽干里跑失败的条数（`ok=false`）。 */
  readonly failed: number;
}

/** 〔B-31〕装配可注入的请求队列设置（上限／出处／观测时钟；都不给 ⇒ 兜底容量、收据时刻为 `null`）。 */
export interface RequestQueueInjection {
  /** 上限（条）：产品侧由装配读数据件 `app/data/request-queue.json` 后注入。 */
  readonly capacity?: number;
  /** 上限的出处（读数原样带出）。 */
  readonly capacitySource?: string;
  /** 观测时钟（只写收据的 `startedAt`／`finishedAt`，不参与排序／判定）。 */
  readonly stamp?: () => number;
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

export interface MainDeps {
  readonly clock: ClockSource;
  /**
   * 〔B-31〕**请求队列设置**（可选）：上限（产品侧由装配读 `app/data/request-queue.json` 注入）、
   * 上限出处（读数用）、观测时钟（只写收据时刻）。
   * 不注入 ⇒ 上限取 `core/request-queue.ts:DEFAULT_REQUEST_QUEUE_CAPACITY`（与数据件同值的兜底）、
   * 收据的 `startedAt`／`finishedAt` 为 `null`（本件不为此读钟——〔B-30〕main 内 0 读钟）。
   */
  readonly requestQueue?: RequestQueueInjection;
  /**
   * 缓存端口（**可选**）：不传 ⇒ 自建落盘端口（`<cacheRoot>/<owner>.json`，原子写＋按龄清过期）。
   * 传了就用传的（自测／分片跑换内存端口或换目录）。
   */
  readonly cache?: CachePort;
  /**
   * 〔H35·F1〕缓存片区目录——**必注入**（缺 ⇒ `createMain` 当场抛并点名 `MainDeps.cacheRoot`）。
   * 删掉了旧的 `deps.cacheRoot ?? CACHE_ROOT` 自定位：产品落点是**装配的决定**，不是 main 的缺省。
   */
  readonly cacheRoot?: string;
  /** 缓存条目最长存活秒数（只在 `cache` 缺省时生效；缺省＝7 天，见 `disk-port.ts`）。 */
  readonly cacheMaxAge?: number;
  /**
   * 〔H35·F1〕游标文件——**必注入**（缺 ⇒ `createMain` 当场抛并点名 `MainDeps.cursorFile`）。
   * 删掉了旧的 `deps.cursorFile ?? CURSOR_FILE` 自定位；`CURSOR_FILE` 只是装配侧可用的产品路径常量。
   */
  readonly cursorFile?: string;
  /**
   * 〔H39·FB·B1〕**号发生器文件**（存下一个可用信号号；与游标解耦，见 `SEQ_SCHEMA` 那一段）。
   * 不注入 ⇒ 取注入的 `cursorFile` **同目录**下的 `seq.json`（从注入落点推兄弟路径，不自定位）。
   */
  readonly seqFile?: string;
  /**
   * 〔H35·F1〕**产物落点**（`root/state.json`、`root/steps.jsonl`、`root/diary/*`、`turns/*.json`、`diary/*.md`）。
   * 三格必注入：读到/入队到哪一格，就在那一格**当场抛并点名**（`MainDeps.artifacts.<键>`）。
   * 注：不注入 `artifacts` 时 main 仍可建（只跑缓存与游标），但任何产物落盘都会抛——不是静默跳过。
   */
  readonly artifacts?: MainArtifacts;
  readonly gate?: GatePolicy;
  /**
   * `S2`（`h27`）**每条信号处理之前**的钩子——到期结算就挂在这里
   * （`createWiredMain({settlement})` 把 `DueSettlement.run` 接上）。
   *
   * 口径：`pump()` 在**派发本条信号之前**调一次；`now` ＝本轮 `roundAt`（〔B-30〕main 不读钟），
   * 与本次派发用的是**同一个数**。钩子抛错 ⇒ 本条信号**不派发**、`stopped='error'`、游标不前移（与处理器抛错同口径）。
   *
   * `S3`（`h27`）追加：钩子的**返回值会被当读数读一次**（`unknown`，不参与判定）——到期结算回交的
   * `SettlementRunReport` 就靠这一格进逐步 trace（见 `core/trace/step-trace.ts:settlementStepRows`）。
   * 返回 `void` 的旧钩子照样可用（结构上可赋值）。
   */
  readonly beforeSignal?: (signal: Signal, now: number) => unknown;
  /**
   * `S3`（`h27`）：**逐步 trace**（每模块／每结算步一行，落 `app/runtime/trace/steps.jsonl`）。
   * - **不传** ⇒ 用缺省件（`createStepTrace()`，路径 `STEP_TRACE_FILE`）；
   * - `null` ⇒ **明确不记**（自测想安静时给 `null`，不是「不传」）；
   * - 传自己的 recorder ⇒ 落到别处（仪器／判据用）。
   *
   * 〔H39·FE〕**重算装配必须给 `null`**（或自己的 recorder 落副本）：`steps.jsonl` 只追加，
   * 用缺省件重算一遍就多一行，判据「算两遍」当场被自己的留痕打破。理由见文件头「重算口径」。
   */
  readonly stepTrace?: StepTrace | null;
}

/** 登记校验：id 非空且不重复、`on[]` 每条都在清单里且不重复、`requires/provides` 非空串、`handle` 是函数。 */
function assertModule(module: RegisteredModule): void {
  if (typeof module.id !== 'string' || module.id.trim() === '') throw new Error('模块必须给非空 id（id 同时是它的缓存片区名）');
  if (!Array.isArray(module.on) || module.on.length === 0) throw new Error(`模块「${module.id}」的 on[] 为空：不监听任何信号的处理器不是处理器（不登记）`);
  const seen = new Set<string>();
  for (const id of module.on) {
    if (!isSignalId(id)) throw new Error(`模块「${module.id}」监听未知信号「${String(id)}」（必须取自 SIGNAL_IDS，不自动登记）`);
    if (seen.has(id)) throw new Error(`模块「${module.id}」重复监听「${id}」（不静默去重）`);
    seen.add(id);
  }
  for (const key of ['requires', 'provides'] as const) {
    const list = module[key];
    if (!Array.isArray(list)) throw new Error(`模块「${module.id}」的 ${key} 必须是数组（空桩写 []，不写 undefined）`);
    for (const item of list) if (typeof item !== 'string' || item.trim() === '') throw new Error(`模块「${module.id}」的 ${key} 里有空项`);
  }
  if (typeof module.handle !== 'function') throw new Error(`模块「${module.id}」缺 handle（契约必须有 handle）`);
}

/** 分派表：每个信号 id 都出现在表里（没人听＝`[]`），表由 `on[]` 反向生成，不手写。 */
function buildDispatch(modules: readonly RegisteredModule[]): Readonly<Record<SignalId, readonly string[]>> {
  const table: Partial<Record<SignalId, string[]>> = {};
  for (const id of SIGNAL_IDS) table[id] = [];
  for (const module of modules) for (const id of module.on) table[id]!.push(module.id);
  return table as Readonly<Record<SignalId, readonly string[]>>;
}

/** 校验过的一条 emit（`id` 已收窄为清单里的信号）。 */
interface CheckedEmit {
  readonly id: SignalId;
  readonly trigger?: string;
  readonly payload?: Readonly<Record<string, unknown>>;
}

/** 校验一个 `handle` 产出：形状对不对、`patch` 有没有越界、`emits` 是不是清单里的信号。 */
function readOutput(moduleId: string, output: HandlerOutput): { readonly patch: readonly Patch[]; readonly emits: readonly CheckedEmit[] } {
  if (output === null || typeof output !== 'object') throw new Error(`模块「${moduleId}」的 handle 返回值不是对象：${JSON.stringify(output)}`);
  const patch = output.patch ?? [];
  if (!Array.isArray(patch)) throw new Error(`模块「${moduleId}」的 patch 不是数组`);
  for (const item of patch) {
    if (item === null || typeof item !== 'object') throw new Error(`模块「${moduleId}」的 patch 项不是 {owner,data}：${JSON.stringify(item)}`);
    if (typeof item.owner !== 'string' || item.owner.trim() === '') throw new Error(`模块「${moduleId}」的 patch 项缺 owner`);
    if (item.owner !== moduleId) throw new Error(`越界 patch：模块「${moduleId}」只能写自己的片区，实际写了「${item.owner}」（不代写、不转手）`);
    if (item.data === null || typeof item.data !== 'object' || Array.isArray(item.data)) throw new Error(`模块「${moduleId}」的 patch.data 必须是对象（片区整片数据）`);
  }
  const emits = output.emits ?? [];
  if (!Array.isArray(emits)) throw new Error(`模块「${moduleId}」的 emits 不是数组`);
  const checked: CheckedEmit[] = [];
  for (const emit of emits) {
    if (emit === null || typeof emit !== 'object' || typeof emit.id !== 'string') throw new Error(`模块「${moduleId}」的 emits 项缺 id`);
    if (!isSignalId(emit.id)) throw new Error(`模块「${moduleId}」试图排一条清单外的信号「${emit.id}」（不自动登记）`);
    checked.push({ id: emit.id, ...(emit.trigger === undefined ? {} : { trigger: emit.trigger }), ...(emit.payload === undefined ? {} : { payload: emit.payload }) });
  }
  return { patch, emits: checked };
}

/** 把一个未知返回值**当读数看**：形如 `CacheSweep` 才取；否则 `null`（不把「返回了个东西」当「清了」。） */
function asSweep(value: unknown): CacheSweep | null {
  if (value === null || typeof value !== 'object') return null;
  const box = value as { readonly owners?: unknown; readonly dropped?: unknown; readonly written?: unknown; readonly exempt?: unknown; readonly foreign?: unknown };
  if (!Array.isArray(box.owners) || !Array.isArray(box.written)) return null;
  const dropped = typeof box.dropped === 'number' ? box.dropped : null;
  if (dropped === null) return null;
  // 〔R78〕兄弟件读数：只认字符串项（读不懂的项不认，也不把它当成「没有」）
  const foreign: string[] = [];
  if (Array.isArray(box.foreign)) {
    for (const item of box.foreign) if (typeof item === 'string') foreign.push(item);
  }
  // 〔H39·FD·D-1〕豁免读数：形状不对 ⇒ 一条不认（不把「读不懂」当成「没有豁免」）
  const exempt: { readonly owner: string; readonly entries: number; readonly chars: number }[] = [];
  if (Array.isArray(box.exempt)) {
    for (const item of box.exempt) {
      if (item === null || typeof item !== 'object') continue;
      const row = item as { readonly owner?: unknown; readonly entries?: unknown; readonly chars?: unknown };
      if (typeof row.owner !== 'string' || typeof row.entries !== 'number' || typeof row.chars !== 'number') continue;
      exempt.push({ owner: row.owner, entries: row.entries, chars: row.chars });
    }
  }
  return { owners: box.owners as readonly string[], dropped, written: box.written as readonly string[], exempt, foreign };
}

/**
 * 过期清理要扫哪个目录：**只认注入的 `cacheRoot`**（〔H35·F1〕删掉 `CACHE_ROOT` 缺省那一档）。
 * 端口既不自报根、又没实现 `expire` 时，本件仍按注入的根自扫——`rootSource` 恒为 `'cacheRoot'`
 * （不再有「`default`＝本件只是猜」的状态；要给别的根就注入别的 `cacheRoot`）。
 */
function sweepRootOf(deps: MainDeps): { readonly root: string; readonly source: 'cacheRoot' } {
  return { root: requireInjected(deps.cacheRoot, 'MainDeps.cacheRoot'), source: 'cacheRoot' };
}

/**
 * 造 main：只拿到「钟」与「缓存端口」两样能力，别的一概不给（模块不许自己读盘／读写）。
 * `cache` 不传 ⇒ 自建落盘端口（片区落 `<cacheRoot>/<owner>.json`，原子写）。
 * 游标在构造时读一次（`readCursor`），之后每处理完一条信号写一次（**只前移**，且带跨进程锁）。
 * 〔H35·F1〕`cursorFile`／`cacheRoot` **必注入**（缺 ⇒ 当场抛并点名），不再有 `?? 常量` 自定位。
 */
export function createMain(deps: MainDeps): Main {
  const cursorFile = requireInjected(deps.cursorFile, 'MainDeps.cursorFile');
  const cacheRoot = requireInjected(deps.cacheRoot, 'MainDeps.cacheRoot');
  /**
   * 〔B-18〕**本进程那一只钟**：`MainDeps.clock` 缺 ⇒ 当场抛并点名（不取系统时间）。
   * 建库这一刻把它登记进 `core/clock-holder.ts` ⇒ 手上没有钟的 core 件（`due-settlement` 的步骤耗时、
   * `salience-wire` 的装配耗时、`archive-form` 的「今天」）读到的**是同一只钟**，不是各自的系统时间。
   *
   * 〔B-30〕注意：本件**只把它登记出去，自己不读它**（main 内读钟 0 处，判据见 `_tmp/b30/strip.md`）。本件的时间只有一条来路——
   * `pump({roundAt})`／`enqueue({roundAt})` 由触发器给（#67）。
   */
  const clock = requireInjected(deps.clock, 'MainDeps.clock');
  installClockSource(clock, 'createMain');
  /**
   * 〔B-30〕**本轮的时钟格**：`pump` 进门时把 `options.roundAt` 写进来，出泵不保留「上一轮的时刻」以外的语义
   * （`null`＝还没跑过一轮）。`io` 的分片日键缺省就取它——不在泵里的写没有「现在几点」，按缺注入处理（抛并点名）。
   */
  let roundAt: number | null = null;
  /** 取本轮的 `roundAt`；不在泵里（`null`）⇒ 抛并点名（不拿系统钟顶）。 */
  const requireRoundAt = (where: string): number => {
    if (roundAt === null) {
      throw new MissingRoundAtError(
        MISSING_ROUND_AT_MARK + where + '：main 的时间只有一条来路——本轮 `roundAt`（触发器给）⇒ '
          + '不在 `pump({roundAt})` 里就没有「现在几点」；本件不读钟、不拿 0 或上一次的时刻顶',
        where,
      );
    }
    return roundAt;
  };
  const gate = deps.gate ?? GATE_DEFAULT;
  if (gate.local !== 'serial') throw new Error(`阻塞门的本地道只有 'serial' 一档：${String(gate.local)}`);
  if (!(gate.cloud === 'serial' || gate.cloud === 'parallel')) throw new Error(`阻塞门的云端道只能是 'serial' 或 'parallel'：${String(gate.cloud)}`);

  // 缺省＝落盘端口：条目的 `created` 与 `trace.at` 同源（〔H39·FB·B3〕端口不再自取钟，`DiskCacheDeps` 已无 `now` 一格）
  const cache: CachePort = deps.cache ?? createDiskCachePort({
    root: cacheRoot,
    ...(deps.cacheMaxAge === undefined ? {} : { maxAge: deps.cacheMaxAge }),
  });
  // 过期清理：端口负责就交给端口；端口没这个口子 ⇒ 本件自建落盘端口自扫（不静默跳过）
  const portExpire: ((now: number) => unknown) | null = typeof cache.expire === 'function' ? (now: number) => cache.expire!(now) : null;
  const sweepTarget = sweepRootOf(deps);
  const sweepRoot = sweepTarget.root;
  const selfMaxAge = deps.cacheMaxAge ?? CACHE_MAX_AGE_SECONDS;
  const sweeper = portExpire === null
    ? createDiskCachePort({ root: sweepRoot, maxAge: selfMaxAge })
    : null;
  const sweepVia: 'port' | 'main-disk' = portExpire === null ? 'main-disk' : 'port';
  // `S3`：逐步 trace 的写手（**缺省件**——不传就记；`null`＝明确不记）。`record` 从不抛，
  // 盘写失败记进 `trace.failures()`（观测失败不该把泵带崩，但也不假装记上了：读数留在 recorder 上）。
  const trace: StepTrace | null = deps.stepTrace === undefined ? createStepTrace() : deps.stepTrace;
  /**
   * 记一行（`module` 必须非空；`wrote=null`＝这步不写片区）。
   * 〔H39·FD〕`at`＝本步所属信号的**真实时刻**（`signal.trace.at`）；不在信号期没有行可记，故这里要求实数。
   * 〔B-30〕`ms` 恒 `0`：泵内只有一个时刻（`roundAt`），差不出耗时（要耗时＝装配再注入一格毫秒源）。
   */
  const traceRow = (seq: number, signal: string, at: number, module: string, step: StepRow['step'], wrote: number | null, error: string | null): void => {
    // 〔B-30〕`ms` 恒 0：一轮只有一个时刻（`roundAt`），泵里没有第二口钟可比 ⇒ 差不出「一步跑了多久」。
    // 这是**读数**不是阈值（`step-trace.ts` 的口径）；要恢复耗时＝装配再注入一格毫秒源，本单不做。
    trace?.record({ seq, signal, at, module, step, ms: 0, wrote, error });
  };
  const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));
  const queue = createSignalQueue();
  /**
   * 〔双泵·后台队列〕**第二条队列**：只装后台信号（产品侧＝`turn.post` 的整理）。
   *
   * 为什么另起一条而不是共用：共用 ⇒ 两个泵同时 `shift()` 时「同一信号被谁拿」不确定、顺序乱
   * （`docs/plan-call-chain.md` v2 §2.1 第一行）。分队列之后，前台泵的语义（FIFO／单泵／游标）
   * **一行不改**，后台泵只碰自己这一条。
   */
  const backgroundQueue = createSignalQueue();
  /**
   * 〔B-31〕**请求队列**（`core/request-queue.ts`）：一个请求＝`{roundAt, signals}`。
   * 它只管「谁先谁后、一次几个」；信号怎么跑仍是下面的 `enqueue`＋`pump`（那两处口径零改动）。
   * 上限／出处／观测时钟由装配注入（`MainDeps.requestQueue`）；不注入 ⇒ 兜底容量（见 `request-queue.ts`）。
   */
  const requestQueue = createRequestQueue<MainRequestSignal>({
    ...(deps.requestQueue?.capacity === undefined ? {} : { capacity: deps.requestQueue.capacity }),
    ...(deps.requestQueue?.capacitySource === undefined ? {} : { capacitySource: deps.requestQueue.capacitySource }),
    ...(deps.requestQueue?.stamp === undefined ? {} : { stamp: deps.requestQueue.stamp }),
  });
  const writers = createWriteQueue(cache);
  /* ── 〔H35·F1〕**单一落盘队列**（五类持久件的唯一写手；`pump` 每条信号最后一步统一 drain） ── */
  const ioQueue: (() => MainIoReceipt)[] = [];
  const ioEntries: MainIoReceipt[] = [];
  /** 当前正在处理的信号号（`null`＝不在信号期）；写读数的 `seq` 取它，不另取钟。 */
  let ioSeq: number | null = null;
  /**
   * 〔R45·G1〕本条信号的 UTC 日键（`YYYY-MM-DD`）：**随本轮的 `roundAt` 在同一次取值里来**（`pump` 的 `now`），
   * 只给分片名当日期标签用，不参与日切／结算的日键判定（那是 `core/refresh.ts:dayKeyAt` 的口径）。
   * 不在信号期（`''`）⇒ 首次建片那一刻取本轮的 `roundAt`（见 `shardDayOf`；不在泵里 ⇒ 抛并点名，不读钟）。
   */
  let ioDayKey = '';
  /** 产物落点：**用时就取**，缺一格当场抛并点名（不拖到 drain、不兜底）。 */
  const artifactsNow = (): MainArtifacts => ({
    root: requireInjected(deps.artifacts?.root, 'MainDeps.artifacts.root'),
    turnsDir: requireInjected(deps.artifacts?.turnsDir, 'MainDeps.artifacts.turnsDir'),
    diaryDir: requireInjected(deps.artifacts?.diaryDir, 'MainDeps.artifacts.diaryDir'),
  });
  const jsonText = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
  /**
   * 〔R45·G1〕**结算账本 `steps.jsonl` 的路径**（＝`<artifacts.root>/steps.jsonl`，与 `due-settlement` 的
   * `stepsFile` 同一格：装配侧 `settlementRoot ?? PRODUCT_SETTLEMENT_ROOT` ＝ `artifacts.root`）。
   * 本层用它判断「这次 append 是不是那条巨型只增日志」——只对它分片，别的 append 面一字不动。
   */
  const settlementStepsPathOf = (): string => `${artifactsNow().root}/steps.jsonl`;
  const slashNorm = (p: string): string => p.split('\\').join('/');
  const isSettlementStepsPath = (path: string): boolean => slashNorm(path) === slashNorm(settlementStepsPathOf());
  /**
   * 分片日期标签：信号期用 `ioDayKey`（同一次 `roundAt`）；不在信号期 ⇒ 建片这一刻取本轮 `roundAt` 并记住。
   * 〔B-30〕**不读钟**：`roundAt` 不在（`pump` 之外）⇒ 抛并点名（不拿系统日期顶）。
   */
  const shardDayOf = (): string => {
    if (ioDayKey === '') ioDayKey = utcDayKey(requireRoundAt('MainIo 分片日键'));
    return ioDayKey;
  };
  /** 入队一件（同步返回）；`job` 在 drain 时按入队序执行。 */
  const enqueueIo = (job: () => MainIoReceipt): void => { ioQueue.push(job); };
  /** 排空：按入队序逐件原子写，读数列进 `ioEntries`；某件抛 ⇒ 原样上抛（后面的不再写）。 */
  const drainIo = (): readonly MainIoReceipt[] => {
    const fresh: MainIoReceipt[] = [];
    while (ioQueue.length > 0) {
      const receipt = ioQueue.shift()!();
      fresh.push(receipt);
      ioEntries.push(receipt);
    }
    return fresh;
  };
  const ioWrite = (kind: MainIoKind, path: string, text: string): MainIoReceipt =>
    ({ kind, path, chars: writeTextAtomic(path, text), seq: ioSeq });
  const io: MainIo = {
    paths: () => {
      const artifacts = artifactsNow();
      return { cursorFile, cacheRoot, root: artifacts.root, turnsDir: artifacts.turnsDir, diaryDir: artifacts.diaryDir };
    },
    writeState: (value) => {
      const root = artifactsNow().root;
      enqueueIo(() => ioWrite('state', `${root}/state.json`, jsonText(value)));
    },
    appendStep: (row) => {
      const file = settlementStepsPathOf();
      // 〔R45·G1〕结算步只增日志：**按大小分片**（8 MiB/片），写口仍是「读当前分片＋整份原子重写＋回读校验」。
      enqueueIo(() => {
        const written = appendShardedLine(file, JSON.stringify(row), { day: shardDayOf() });
        return { kind: 'step', path: written.path, chars: written.chars, seq: ioSeq };
      });
    },
    writeDiaryLedger: (day, value) => {
      const dir = `${artifactsNow().root}/diary`;
      enqueueIo(() => ioWrite('diary', `${dir}/${day}.json`, jsonText(value)));
    },
    writeDiaryText: (day, text) => {
      const dir = artifactsNow().diaryDir;
      enqueueIo(() => ioWrite('diary', `${dir}/${day}.md`, text.endsWith('\n') ? text : `${text}\n`));
    },
    writeTurn: (turn, value) => {
      const dir = artifactsNow().turnsDir;
      enqueueIo(() => ioWrite('turn', `${dir}/${String(turn)}.json`, jsonText(value)));
    },
    // 〔H36·T1〕**同步口**：不排队、当场原子写、当场回执（潜意识层四件的唯一落盘口）。
    // 与排队口同一套写实现 ⇒ 「`.tmp`→`rename`→回读校验」只有一份；失败原样抛（调用方这一轮即报错）。
    writeText: (kind, path, text, mode) => {
      if (typeof path !== 'string' || path === '') {
        throw new MissingMainInjectionError(
          MISSING_INJECTION_MARK + 'MainIo.writeText.path：写入路径由装配点注入的写链给定（模块不拼路径）⇒ '
            + '空路径不写半步（点名即止）',
          'MainIo.writeText.path',
        );
      }
      // 〔R45·G1〕结算账本的 append 走**分片写口**（同一份原子写实现；`path` 回交的是真正写进去的那个分片）。
      // 其余 append 面（潜意识链日志／`time-trace.jsonl`／倒流证据）仍是单文件 `appendRawAtomic`，一字不动。
      if (mode === 'append' && isSettlementStepsPath(path)) {
        const written = appendShardedText(path, text, { day: shardDayOf() });
        const sharded: MainIoReceipt = { kind, path: written.path === '' ? path : written.path, chars: written.chars, seq: ioSeq };
        ioEntries.push(sharded);
        return sharded;
      }
      const chars = mode === 'append' ? appendRawAtomic(path, text) : writeTextAtomic(path, text);
      const receipt: MainIoReceipt = { kind, path, chars, seq: ioSeq };
      ioEntries.push(receipt);
      return receipt;
    },
    pending: () => ioQueue.length,
    drain: drainIo,
    entries: () => [...ioEntries],
    // 〔H39·FB·B2〕当前信号号（不在信号期 ⇒ null）：轮档片区条目据此填 `trace.seq`，不许拿轮号顶
    seqOf: () => ioSeq,
  };
  const modules: RegisteredModule[] = [];
  const handlers = new Map<string, Handler>();
  let dispatchText: Readonly<Record<SignalId, readonly string[]>> = buildDispatch(modules);
  let cursor: Cursor = readCursor(cursorFile);
  // 〔H39·FB·B1〕**号发生器**与游标解耦：号从这份文件来，不从游标推（见 `SEQ_SCHEMA` 那一段）
  const seqFile = deps.seqFile ?? siblingOf(cursorFile, SEQ_FILE_NAME);
  let seqState: SeqState = readSeqState(seqFile, cursor.seq + 1);
  let lastSweep: SweepReceipt | null = null;
  /** 〔H39·FD·D-2〕倒流证据的落点：与注入的游标**同目录**（从注入落点推兄弟路径，不留自定位）。 */
  const cursorRollbackFile = siblingOf(cursorFile, CURSOR_ROLLBACK_FILE_NAME);
  /**
   * 〔H39·FD·D-4〕**时间贯穿只增件**的落点：与注入的游标同目录的 `time-trace.jsonl`（从注入落点推出，不自定位）。
   * 它**不是**第二套状态：锚点／条数／链头都由这一份追加式账本现读现算（见 `core/world/time-trace.ts`）。
   */
  const timeTraceFile = siblingOf(cursorFile, TIME_TRACE_FILE_NAME);
  /**
   * 〔H39·FD·D-4〕只增件的写口：**读旧账 → 追加一行**，两处都走本文件既有的原子写
   * （`readFileSync`／`appendLineAtomic`）⇒ 不新开写入口，也不另造第二个 `.tmp`→`rename`。
   */
  const timeTraceSink: TimeTraceSink = {
    readText: (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null),
    appendText: (file, text) => { appendRawAtomic(file, text); },
  };
  const timeTraceHasher: TraceHasher = { canonicalize, hashBody: fnv1a64 };
  /** 〔H39·FD·D-2〕本进程收到的倒流证据（只增；`pump` 按本轮起止切片回交）。 */
  const cursorRollbacks: CursorAtRollback[] = [];

  /** 一条信号落完之后清过期：端口清就用端口，端口不会就自扫（读数一律回交，不按「该清」假设）。 */
  const sweepAfter = (seq: number, now: number, wroteOwners: readonly string[]): SweepReceipt => {
    if (portExpire !== null) {
      const readout = asSweep(portExpire(now));
      return {
        seq, now, via: 'port', root: sweepRoot,
        dropped: readout === null ? null : readout.dropped,
        owners: readout === null ? [] : [...readout.owners],
        written: readout === null ? [] : [...readout.written],
        exempt: readout === null ? [] : [...readout.exempt],
        foreign: readout === null ? [] : [...readout.foreign],
        rootVerified: null,
      };
    }
    const readout = sweeper!.expire(now);
    // 本轮写过的片区是否真在这个根下（端口把存储搬到别处 ⇒ 这里会 false，读数照实报）
    const verified = wroteOwners.length === 0
      ? null
      : wroteOwners.every((owner) => existsSync(`${sweepRoot.replace(/[\\/]+$/u, '')}/${owner}.json`));
    return {
      seq, now, via: 'main-disk', root: sweepRoot,
      dropped: readout.dropped, owners: [...readout.owners], written: [...readout.written],
      exempt: [...readout.exempt],
      foreign: [...readout.foreign],
      rootVerified: verified,
    };
  };

  /**
   * 前移游标（**只前移**）：先读盘，盘上更远就采纳盘上的（别的进程已前进，不踩回去），
   * 否则**排进落盘队列**；真正的写由 `pump` 的最后一步 `drainIo()` 做（带跨进程锁；
   * 同一游标被别的活进程持有 ⇒ 抛，由 `pump` 折成 `error`）。
   * 〔H35·F1〕游标排在本条信号所有产物**之后** ⇒ 「游标前移」＝「本条要落的都已落盘」。
   *
   * 〔H39·FD·D-2〕**`at` 也按「只前进」判**（改前只比 `seq`，`at` 原样留档 ⇒ 倒流照样落盘生效）：
   * - 盘上 `at` 更大 ⇒ **采纳盘上的 `at`**（同 `seq` 待遇），信号的真实 `at` 不写进游标；
   * - 拒收不是静默的：记一条**倒流证据**（`PumpReport.cursorRollbacks` ＋ 追加 `<游标同目录>/cursor-at-rollback.jsonl` 一行，
   *   落盘走同一个写队列、排在游标之前 ⇒ 证据先落、游标后落）；
   * - `seq`／`signal` 照本条信号写（这条信号确实处理完了；`seq` 的单调由 `takeSeq` 那一段保证）。
   * 判定权只在这里：`cursorAfter`（{@link cursorAfter}）只负责按信号落档，不做判定（审计 `h39-D.md` ②-2）。
   *
   * 〔H49·U1〕**回报「这次到底排了游标写没有」**：`false`＝盘上更远、采纳盘上的（本条不重写游标）。
   * 这是 `support-consumers.ts` 里 `signals-cursor.mayBeAbsent` 说的那条判据本身，不是新开关。
   */
  const advanceCursor = (signal: Signal): boolean => {
    const onDisk = readCursor(cursorFile);
    if (onDisk.seq > signal.trace.seq) {
      cursor = onDisk;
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
      cursorRollbacks.push(evidence);
      enqueueIo(() => ({ kind: 'cursor-rollback', path: cursorRollbackFile, chars: appendLineAtomic(cursorRollbackFile, line), seq: signal.trace.seq }));
    }
    enqueueIo(() => {
      withFileLock(cursorFile, () => { writeCursor(written, cursorFile); });
      cursor = written;
      return { kind: 'cursor', path: cursorFile, chars: text.length, seq: signal.trace.seq };
    });
    return true;
  };

  const register = (module: RegisteredModule): void => {
    assertModule(module);
    if (handlers.has(module.id)) throw new Error(`模块 id 重复登记：「${module.id}」（一个片区只有一个写手）`);
    modules.push(module);
    handlers.set(module.id, module.handle);
    dispatchText = buildDispatch(modules);
  };

  /**
   * 〔H39·FB·B1〕**领一个号**：显式给号（重放）就按给的用；否则取发生器当前值。
   * - **先落盘再发号**：崩在发号之后，重启也不会把这个号再用一次（失败轮的号不复用）；
   * - 锁内**重读**发生器（别的进程可能已推进），`std::max` 口径＝两边取大者，谁也不把号发回去；
   * - 显式给的旧号（`< 盘上 next`）只发不推进：它与游标的关系仍由 `pump` 的 `seq <= cursor.seq` 那一条管。
   * 〔H39·FE〕发号面因此**不构成重算入口**：旧号发得出去，但 `pump` 会把它当已处理跳过（见文件头「重算口径」）。
   */
  const takeSeq = (explicit: number | undefined): number =>
    withFileLock(seqFile, () => {
      const onDisk = readSeqState(seqFile, cursor.seq + 1);
      const wanted = explicit ?? onDisk.next;
      if (wanted < onDisk.next) { seqState = onDisk; return wanted; }
      const advanced: SeqState = { schema: SEQ_SCHEMA, next: wanted + 1 };
      writeSeqState(advanced, seqFile);
      seqState = advanced;
      return wanted;
    });

  const enqueue = (request: EnqueueRequest): Signal => {
    signalSpecOf(request.id); // 未知信号 ⇒ 抛（带原串）；清单外的 id 不自动登记
    /**
     * 〔H39·FA·A③〕**读钟交代 ①（入队这一处）**：`signal.trace.at`＝这条信号的业务时刻，来源**只两样**：
     * 调用方显式给的 `request.at`，否则本轮的 `request.roundAt`。**本层不读钟**（〔B-30〕）。
     * 与下面 `pump()` 里那一处分工：这里是「这事件发生在何时」，那里是「处理它时 now 是多少」；
     * 两个值都会交给模块（`signal.trace.at` 与 `handle({now})`），**本层不替任何模块另取钟**。
     */
    const requestRoundAt = roundAtOfEnqueue(request);
    const at = request.at ?? requestRoundAt;
    const seq = takeSeq(request.seq);
    const signal = signalOf({ id: request.id, trigger: request.trigger, seq, at, ...(request.payload === undefined ? {} : { payload: request.payload }) });
    queue.push(signal);
    return signal;
  };

  /**
   * 〔双泵〕**后台入队**：形状与 `enqueue` 逐字相同（同一套校验、同一本号发生器），只有一处差别——
   * 信号进 `backgroundQueue`，只由 `pumpBackground` 抽干（`pump`／游标／重放判定都碰不到它）。
   */
  const enqueueBackground = (request: EnqueueRequest): Signal => {
    signalSpecOf(request.id);
    const requestRoundAt = roundAtOfEnqueue(request);
    const at = request.at ?? requestRoundAt;
    const seq = takeSeq(request.seq);
    const signal = signalOf({ id: request.id, trigger: request.trigger, seq, at, ...(request.payload === undefined ? {} : { payload: request.payload }) });
    backgroundQueue.push(signal);
    return signal;
  };

  /**
   * 〔双泵〕**同一 main 上的「前台优先」闸**：前台泵在跑 ⇒ 后台泵先等它跑完。
   *
   * 为什么放在 main 里而不是只靠模型并发闸：前台与后台共用 `ioEntries`／`ioSeq`／`ioQueue` 这几格
   * （落盘只许一处 ⇒ 不能给后台另开一套）。两支同时跑会让「这条写活属于哪条信号」的标号串台，
   * 且前台出错时的「丢弃未落盘写活」会把后台排着的写活一起丢掉。产品侧每个请求各自建一套 main
   * ⇒ 跨 main 的真并发不受这条影响（那才是双泵要的并发）；同 main 上则前台优先。
   */
  let mainPumpActive = 0;
  const mainPumpIdleWaiters: (() => void)[] = [];
  const waitMainPumpIdle = async (): Promise<void> => {
    while (mainPumpActive > 0) await new Promise<void>((resolve) => { mainPumpIdleWaiters.push(resolve); });
  };
  const leaveMainPump = (): void => {
    mainPumpActive -= 1;
    if (mainPumpActive > 0) return;
    for (const resolve of mainPumpIdleWaiters.splice(0)) resolve();
  };

  /**
   * 泵本体（前台／后台共用，`target` 决定「从哪条队列取」与「动不动游标」）：
   * - `main`：现有语义**一行不改**（FIFO、跳过 `seq <= cursor.seq`、`advanceCursor`）；
   * - `background`：取后台队列、**不跳过**游标判据、**不推**游标。
   */
  const runPump = async (target: 'main' | 'background', options: PumpOptions): Promise<PumpReport> => {
    const background = target === 'background';
    const activeQueue = background ? backgroundQueue : queue;
    if (background) await waitMainPumpIdle();
    else mainPumpActive += 1;
    try {
      return await pumpBody(activeQueue, background, options);
    } finally {
      if (!background) leaveMainPump();
    }
  };

  const pumpBody = async (
    activeQueue: ReturnType<typeof createSignalQueue>,
    background: boolean,
    options: PumpOptions,
  ): Promise<PumpReport> => {
    // 〔B-30〕**进门先验这一轮的时刻**：缺／非有限数 ⇒ 抛并点名（不读钟、不拿 0 或上一次的时刻顶）。
    roundAt = roundAtOf(options);
    const maxSteps = options.maxSteps;
    if (maxSteps !== undefined && (!Number.isInteger(maxSteps) || maxSteps <= 0)) throw new Error(`pump maxSteps 必须是正整数：${String(maxSteps)}`);
    const processed: ProcessedSignal[] = [];
    const sweeps: SweepReceipt[] = [];
    /** 〔H39·FD·D-2〕本轮起点（`report` 只回交本轮的倒流证据）。 */
    const rollbacksMark = cursorRollbacks.length;
    /** 〔H39·FD·D-4〕本轮最后一条时间贯穿读数（`null`＝本轮没走到留痕那一步）。 */
    let timeTraceReceipt: TimeTraceReceipt | null = null;
    /** 〔H39·FB·B6〕本轮已落盘的片区（按落盘先后，去重）＋排队中还没落成的片区。 */
    const landedOwners: string[] = [];
    const pendingOwners: string[] = [];
    /**
     * 写队列排空成功一次 ⇒ 把「这次排进去的片区」记成已落盘。
     * ⚠️ 只记**排空成功之后**的：`writers.drain()` 抛错时这些片区没落成，不进清单（不假装落上了）。
     */
    const markLanded = (): void => {
      for (const owner of pendingOwners) if (!landedOwners.includes(owner)) landedOwners.push(owner);
      pendingOwners.length = 0;
    };
    const report = (stopped: PumpReport['stopped'], error: string | null): PumpReport =>
      ({
        processed, stopped, error, cursor, remaining: activeQueue.size(), sweeps,
        cursorRollbacks: cursorRollbacks.slice(rollbacksMark),
        timeTrace: timeTraceReceipt,
        landed: [...landedOwners],
      });
    try {
      while (activeQueue.size() > 0) {
        if (maxSteps !== undefined && processed.length >= maxSteps) return report('maxSteps', null);
        const signal = activeQueue.shift()!;
        // 重启／重放再入队的旧信号：游标已经越过它 ⇒ 跳过（不重复写、不重复排）
        // 〔H39·FE〕**这一行就是「同一 main 上没有原地重算」的判据面**：旧号重放不重生片区
        // （重算＝两条隔离装配，见文件头「重算口径」）；不是静默兜底，而是「处理到哪儿」的定义。
        // 〔双泵〕**只有前台泵**走这条判据：后台信号不参与重放判定（游标只归前台，见 `Main.pumpBackground`）。
        if (!background && signal.trace.seq <= cursor.seq) continue;
        const listeners = dispatchText[signal.id];
        // 〔B-30〕一条信号一个时刻：`now` 取本轮 `roundAt`（main 内 0 读钟）
        /**
         * 〔H39·FA·A③〕**唯一 `now` 的交代 ②（每条信号这一处）**：本信号处理期间的**唯一** `now`。
         * 去向三处、全在这里分派，模块不再自己读钟：
         * 1. `deps.beforeSignal(signal, now)` —— 到期结算与两个作业驱动（`jobs.timer`／`jobs.beat`）拿的就是它；
         * 2. 模板块的 `handle({now})`；
         * 3. 落盘条目的 `created`（写队列用本信号的 `trace.at`／本处 `now`，见 `io` 的收据）。
         * 〔B-30〕**`now` ＝ `roundAt`（本轮的时刻，触发器给）**，不是 `signal.trace.at`：一条补演信号
         * （`world.blank.begin` 的 `at` 是 17 小时前）若拿自己的时刻当「现在」，到期结算会被喂一个过去的
         * 时刻（心跳判「钟回拨」）。「这事件发生在何时」与「处理它时 now 是多少」从这一条起是两个值。
         */
        const now = roundAt;
        const seq = signal.trace.seq;
        const signalName = signal.id as string;
        // 〔H39·FD〕本条信号的**真实时刻**：逐步 trace 的每一行都记它（步骤留痕不再缺时间戳）
        const signalAt = signal.trace.at;
        // 〔H35·F1〕本条信号里排进来的写活，读数都记这个号（不另取钟、不另编号）。
        ioSeq = seq;
        // 〔R45·G1〕分片名的日期标签与 `now` 同源（本轮的 `roundAt`），不另读钟。
        ioDayKey = utcDayKey(now);
        /**
         * 〔H49·U1〕**本条信号的落盘收据起点**（R4 用）：`ioEntries` 在这里的游标之前都属于前面的信号。
         * 之后无论是同步写口（`io.writeText`）还是排队口（`drainIo`），收据都落进 `ioEntries` ⇒
         * `ioEntries.slice(mark)` 就是「本条信号真落了哪些件」（O(1) 记账，不扫全表）。
         */
        const ioEntriesMark = ioEntries.length;
        // `S2`：**到期结算在每个信号处理之前**先跑一遍（钩子由装配注入；不给＝不挂，读数见
        // `DueSettlement` 的回报）。抛错 ⇒ 本条信号不派发、折成 `stopped='error'`（由外层 catch 接）。
        // `S3`：钩子**跑多久**、回交了哪几步，都在这里落行（结算步也是「一步」）。
        if (deps.beforeSignal !== undefined) {
          let hookOut: unknown;
          try {
            hookOut = await deps.beforeSignal(signal, now);
          } catch (error) {
            traceRow(seq, signalName, signalAt, 'due-settlement', 'settle', null, errorText(error));
            throw error;
          }
          // 整体一步＋钩子回交的逐步读数（五个 runner／两个驱动各一行）。
          // 回交形状不对 ⇒ 只留整体那一行（不猜、不补 0）。
          const detail = settlementStepRows({ seq, signal: signalName, at: signalAt, report: hookOut });
          if (detail.length === 0) traceRow(seq, signalName, signalAt, 'due-settlement', 'settle', null, null);
          else for (const row of detail) trace?.record(row);
        }
        const emitted: SignalId[] = [];
        const pendingEmits: { readonly moduleId: string; readonly emit: EmitRequest }[] = [];
        const wroteOwners: string[] = [];
        let wrote = 0;
        /** 〔H39·FC〕交给处理器的缓存切片（**只有读口**；见 `CacheReadPort`／`handlerCacheOf`）：每条信号造一次，两条道共用。 */
        const handlerCache = handlerCacheOf(cache) as unknown as CachePort;
        /** 本条信号上每个监听者的**已校验**产出（顺序＝分派序）。 */
        const handled: { readonly moduleId: string; readonly output: ReturnType<typeof readOutput> }[] = [];
        /** 把一份已校验产出里的 patch 交给单写队列（`await writers.drain()` 由调用点负责）。 */
        const enqueuePatches = (moduleId: string, output: ReturnType<typeof readOutput>): void => {
          for (const item of output.patch) {
            void writers.enqueue({ moduleId, owner: item.owner, data: item.data, trace: signal.trace });
            wrote += 1;
            wroteOwners.push(item.owner);
            pendingOwners.push(item.owner);
          }
        };
        const enqueueEmits = (moduleId: string, output: ReturnType<typeof readOutput>): void => {
          for (const emit of output.emits) {
            emitted.push(emit.id);
            pendingEmits.push({ moduleId, emit });
          }
        };
        if (signal.lane === 'cloud' && gate.cloud === 'parallel') {
          // 云端道并行：处理器之间**没有先后**（各自的片区互不依赖）⇒ 产出先收齐，再一次性落盘。
          // `S3`：并行道也逐模块落一行（〔B-30〕`ms` 恒 0：泵里没有第二口钟可比）。
          const settled = await Promise.all(
            listeners.map(async (id) => {
              try {
                const output = readOutput(id, await handlers.get(id)!({ signal, cache: handlerCache, now }));
                traceRow(seq, signalName, signalAt, id, 'handle', output.patch.length, null);
                return { moduleId: id, output };
              } catch (error) {
                traceRow(seq, signalName, signalAt, id, 'handle', 0, errorText(error));
                throw error;
              }
            }),
          );
          handled.push(...settled);
          for (const item of handled) { enqueuePatches(item.moduleId, item.output); enqueueEmits(item.moduleId, item.output); }
          await writers.drain();
          markLanded();
        } else {
          // 本地道串行：**一段跑完就落盘，下一段读得到上一段刚写的片区**（段与段只经缓存交接，S1）。
          // 写仍只经单写队列、仍一件一件按序；变的是「落盘时机」＝处理器的产出不再攒到本条信号末尾才写。
          // `S3`：每段一行（`wrote`＝这段写出的片数；〔B-30〕`ms` 恒 0，理由同上一处）。
          for (const id of listeners) {
            try {
              const output = readOutput(id, await handlers.get(id)!({ signal, cache: handlerCache, now }));
              enqueuePatches(id, output);
              await writers.drain();
              // 〔H39·FB·B6〕这一段真落上了才记账：drain 抛错时不会走到这里（不假装落上了）
              markLanded();
              enqueueEmits(id, output);
              handled.push({ moduleId: id, output });
              traceRow(seq, signalName, signalAt, id, 'handle', output.patch.length, null);
            } catch (error) {
              traceRow(seq, signalName, signalAt, id, 'handle', 0, errorText(error));
              throw error;
            }
          }
        }
        // 单写队列排空之后才前移游标：游标 =「这条信号的数据真的都落完了」
        await writers.drain();
        markLanded();
        // 本条信号落盘后清过期：端口不会清就自扫（读数进 sweeps，清的是哪个根一并记）
        lastSweep = sweepAfter(signal.trace.seq, now, wroteOwners);
        sweeps.push(lastSweep);
        // 〔H39·FD·D-4〕**时间贯穿落盘**：本条信号的真实时刻追加进只增件（放磁盘上，不只活在内存里）。
        // 位置＝「产物已落、游标未前移」之间：证据写不成 ⇒ 本条 `stopped='error'`、游标不前移（不静默）。
        // `source` 用信号自己的触发串（原样，不改写）；`actor` 恒取 `系统` —— 落这条的是系统（main），
        // 触发串是自由文本（`events.ts:209` 只要求非空）⇒ 本件**不编一张「触发串→使用者/宿主」的对照表**（那是自定口径）。
        const sealed = sealTimeTrace({
          hash: timeTraceHasher,
          sink: timeTraceSink,
          file: timeTraceFile,
          atEpochSeconds: signal.trace.at,
          source: signal.trace.trigger,
          actor: '系统',
        });
        timeTraceReceipt = {
          file: timeTraceFile,
          seq: signal.trace.seq,
          at: signal.trace.at,
          entryHash: sealed.entry.entryHash,
          anchorAt: sealed.state.lastAppliedAnchorAt,
          entryCount: sealed.state.entryCount,
          chainHead: sealed.state.chainHead,
          rewound: sealed.rewound,
        };
        // 〔H35·F1〕**最后一步统一收口**：产物写活先排、游标最后排，然后一次 drain ——
        // 队列为空时 drain 是空操作；有活就按入队序逐件原子写（写失败 ⇒ 本条 `stopped='error'`，游标不前移）。
        // 〔双泵〕**后台泵不推游标**（游标只归前台）：后台信号照常落盘，但不写 `signals/cursor.json`。
        const cursorAdvanced = background ? false : advanceCursor(signal);
        drainIo();
        // ── 〔H49·U1〕**R4：本条该写的落盘件，写了没有** ──────────────────────────────────
        // 判据本体在 `support-consumers.ts:checkRoundReceipts`（纯函数）；这里只交「本条信号的收据」＋
        // 「由运行态事实给出的具名豁免」。缺口 ⇒ 抛（被下面的 catch 折成本条信号的 `stopped='error'` 并点名，
        // **不静默跳过**：这条信号的 error 原文里就带产出 id 与 seq）。
        // 豁免只有一条：`signals-cursor` 的 `mayBeAbsent`（盘上游标已被别的进程前移 ⇒ `advanceCursor` 回报 `false`）。
        assertConsumers(
          checkRoundReceipts({
            seq,
            receipts: ioEntries.slice(ioEntriesMark),
            exemptions: cursorAdvanced ? [] : ['signals-cursor'],
          }),
          `pump(信号 seq=${String(seq)}、id=${signalName})`,
        );
        // emits 追加到队尾（本次已入队的所有信号之后）
        // 〔B-30〕本条 emit 的 `roundAt` ＝本轮的时刻（`now`）；`at` 不给 ⇒ 取 `roundAt`（改前是「读一次钟」，读数不变）。
        // 〔双泵〕后台信号的 emits 回**后台队列**（不自作主张塞回前台：两条队列各管各的）。
        for (const { moduleId, emit } of pendingEmits) {
          const emitRequest: EnqueueRequest = { id: emit.id, trigger: emit.trigger ?? `emit:${moduleId}`, roundAt: now, ...(emit.payload === undefined ? {} : { payload: emit.payload }) };
          if (background) enqueueBackground(emitRequest);
          else enqueue(emitRequest);
        }
        processed.push({ seq: signal.trace.seq, id: signal.id, modules: [...listeners], wrote, emits: emitted });
      }
      return report('drained', null);
    } catch (error) {
      // 〔H35·F1〕本条信号出事时，队列里**没落成**的写活一律丢弃（不留到下一轮、不给重放留半截）——
      // 丢了几件写进 `error` 原文，不静默；游标不前移（重放会重跑）。
      // 〔H39·FB·B6〕**再补一格「本轮已落盘片区」**：改前只说丢了几件，对「前半轮已经写进盘里的片区」一字未报
      // （审计 `h39-B.md` B6：R2 读数里 `wall.json` 已有 `seq=102` 一条，error 却不提）。
      const dropped = ioQueue.length;
      ioQueue.length = 0;
      const reason = error instanceof Error ? error.message : String(error);
      const landedText = landedOwners.length === 0
        ? '本轮一个片区都没落盘'
        : `本轮已落盘 ${String(landedOwners.length)} 个片区：${landedOwners.join('／')}（本轮不原子：这些写入不回滚）`;
      return report('error', `${reason}（${landedText}；另丢弃 ${String(dropped)} 件未落盘的写活，游标未前移）`);
    } finally {
      // 泵退出后不再属于某条信号：之后排进来的写活 `seq` 记 `null`（不冒用最后一条信号的号）。
      ioSeq = null;
    }
  };

  /** 前台泵（语义与改前逐字相同：主队列＋游标＋重放判据）。 */
  const pump = (options: PumpOptions): Promise<PumpReport> => runPump('main', options);
  /**
   * 后台泵：**一次一个**（同一 main 上串行；前一次没跑完 ⇒ 本次排队等它），
   * 且**前台泵在跑时先让路**（见 `runPump` 的同一 main 闸）。
   */
  let backgroundChain: Promise<unknown> = Promise.resolve();
  const pumpBackground = (options: PumpOptions): Promise<PumpReport> => {
    const next = backgroundChain.then(() => runPump('background', options), () => runPump('background', options));
    backgroundChain = next.then(() => undefined, () => undefined);
    return next;
  };

  /**
   * 〔B-31〕一条请求的**内部执行回报**：进队列收据的 `result`，由 `pumpRequests` 拼成公开收据。
   * 失败**不抛给队列**（队列要继续跑下一条，不能因为一条请求炸了就停摆），失败原文留在 `error`。
   */
  const executeRequest = async (request: QueuedRequest<MainRequestSignal>): Promise<{
    readonly signals: readonly MainRequestSignalReceipt[];
    readonly report: PumpReport | null;
    readonly ok: boolean;
    readonly error: string | null;
  }> => {
    const signals: MainRequestSignalReceipt[] = [];
    let report: PumpReport | null = null;
    try {
      // 一条请求＝一轮：先把这一轮的若干条信号**按给的顺序**入队（`roundAt` 取整条请求的发起时刻），
      // 再一次 `pump({roundAt})` 抽干。信号自己的 `at` 原样过手（可早于 `roundAt`），**不参与排队**。
      for (const signal of request.signals) {
        const queued = enqueue({
          id: signal.id,
          trigger: signal.trigger,
          roundAt: request.roundAt,
          ...(signal.at === undefined ? {} : { at: signal.at }),
          ...(signal.payload === undefined ? {} : { payload: signal.payload }),
          ...(signal.seq === undefined ? {} : { seq: signal.seq }),
        });
        signals.push({ id: queued.id as string, seq: queued.trace.seq, at: queued.trace.at });
      }
      report = await pump({ roundAt: request.roundAt });
    } catch (caught) {
      return { signals, report, ok: false, error: errorText(caught) };
    }
    return { signals, report, ok: report.stopped !== 'error', error: report.stopped === 'error' ? report.error : null };
  };

  /**
   * 〔B-31〕**入队一个请求**（`{roundAt, signals}`）：只排队、不执行，回交一张票（第几条／到达序／发起时刻）。
   *
   * 进门先验两样（都在入队之前，**不占号、不占位**）：
   * - `roundAt` 是有限数（〔B-30〕时间只有一条来路：触发器给；本件不读钟、不拿 0 顶）；
   * - 每条信号的 `id` 在清单里（`signalSpecOf` 未知 ⇒ 抛带原串）。
   * 队列满 ⇒ `RequestQueueFullError`（red，点名容量／队里条数／被拒的是哪一条），**不静默丢**。
   */
  const submitRequest = (request: MainRequest): RequestQueueTicket => {
    const value = request.roundAt;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new MissingRoundAtError(
        MISSING_ROUND_AT_MARK + 'submitRequest.roundAt：这一轮的发起时刻由触发器给（`TriggerTick.at`）⇒ '
          + `缺／非有限数不入队半步（收到 ${String(value)}）；本件不读钟、不拿 0 或上一次的时刻顶`,
        'submitRequest.roundAt',
      );
    }
    if (!Array.isArray(request.signals)) {
      throw new Error('[main] 请求的 signals 必须是数组（可以是空数组＝这一轮没有信号）：' + JSON.stringify(request.signals));
    }
    for (const signal of request.signals) signalSpecOf(signal.id);
    return requestQueue.enqueue({ roundAt: value, signals: request.signals });
  };

  /**
   * 〔B-31〕**抽干请求队列**：按 `roundAt` 升序（同刻按到达序，稳定）**串行**跑，一次只跑一个请求；
   * 跑完再取下一个。已有一次抽干在跑 ⇒ 本调用**加入**它（不并发跑第二轮）——串行判据在 `core/request-queue.ts`
   * 的 `run()` 里，本件只在执行体里做「一条请求＝入队它的信号＋一次 pump」。
   *
   * 读数：`receipts` 按**跑的顺序**（每条带队列收据的 `startedAt`／`finishedAt`／`late`／信号的真实 `seq`／泵读数）；
   * `late` 是这一轮里迟到请求的 red 级报警（**仍补跑**）；`full` 是队列满的拒收读数（拒收＝没入队，不是丢）。
   */
  const pumpRequests = async (): Promise<RequestPumpReport> => {
    /** 本次抽干前已跑了多少条（抽干后只回交这一轮跑过的收据）。 */
    const mark = requestQueue.receipts().length;
    await requestQueue.run(executeRequest);
    const fresh = requestQueue.receipts().slice(mark);
    const receipts: MainRequestReceipt[] = fresh.map((receipt) => {
      const detail = receipt.result as {
        readonly signals: readonly MainRequestSignalReceipt[];
        readonly report: PumpReport | null;
        readonly ok: boolean;
        readonly error: string | null;
      } | null;
      return {
        index: receipt.index,
        arrival: receipt.arrival,
        roundAt: receipt.roundAt,
        startedAt: receipt.startedAt,
        finishedAt: receipt.finishedAt,
        late: receipt.late,
        watermarkAtSubmit: receipt.watermarkAtSubmit,
        signals: detail === null ? [] : detail.signals,
        report: detail === null ? null : detail.report,
        ok: detail === null ? false : detail.ok,
        error: detail === null ? '[main] 请求队列回交的收据里没有本次执行回报（不猜结果）' : detail.error,
      };
    });
    const freshIndexes = new Set(fresh.map((receipt) => receipt.index));
    const readout = requestQueue.readout();
    return {
      receipts,
      late: readout.late.filter((row) => freshIndexes.has(row.index)),
      full: readout.full,
      capacity: readout.capacity,
      capacitySource: readout.capacitySource,
      pending: readout.pending,
      watermark: readout.watermark,
      processedWatermark: readout.processedWatermark,
      dropped: readout.dropped,
      failed: receipts.filter((receipt) => !receipt.ok).length,
    };
  };

  return {
    register,
    modules: () => modules.map((module) => ({ id: module.id, on: [...module.on], requires: [...module.requires], provides: [...module.provides] })),
    dispatchTable: () => dispatchText,
    enqueue,
    pump,
    enqueueBackground,
    pumpBackground,
    backgroundPending: () => backgroundQueue.size(),
    submitRequest,
    pumpRequests,
    requestQueue: () => requestQueue.readout(),
    cursor: () => cursor,
    pending: () => queue.size(),
    cache,
    storage: { via: sweepVia, root: sweepRoot, maxAge: sweeper === null ? null : selfMaxAge, rootSource: sweepTarget.source },
    lastSweep: () => lastSweep,
    stepTrace: trace,
    io,
  };
}

/**
 * **空桩模块**：形状齐全、`handle` 什么都不做（`{patch: [], emits: []}`）。
 * `requires`／`provides` 留空数组＝**老实说「还没声明」**（D1 接线时按参数登记表补；本批不自造）。
 */
export function stubModule(spec: { readonly id: string; readonly on: readonly SignalId[] }): RegisteredModule {
  return { id: spec.id, on: [...spec.on], requires: [], provides: [], handle: () => ({ patch: [], emits: [] }) };
}

/**
 * 六个业务模块的**空桩**（只有 id 与所听的信号；**没有一处业务**）。
 * id 与派单 D1 的六件一一对应：评价／情绪／感情／表达／记忆／日记。
 */
export const STUB_MODULES: readonly RegisteredModule[] = [
  stubModule({ id: 'appraisal', on: ['s5.appraise'] }),
  stubModule({ id: 'emotion', on: ['s6.emotion'] }),
  stubModule({ id: 'affection', on: ['s7.affection'] }),
  stubModule({ id: 'memory', on: ['s8.memory-write', 's9.memory-read', 's10.forget'] }),
  stubModule({ id: 'expression', on: ['s11.expression'] }),
  stubModule({ id: 'diary', on: ['s13.diary'] }),
];

/* ══════════════════════════════════════════════════════════════════════════════════
 * `T8` · 触发器批的统一接入（七单 → 分派表／作业口）
 *
 * ## 这一层做什么、不做什么
 * - **做**：把七单的**信号名**与**模块**接进 `createMain` 的分派表；把**后台作业**接成「main 自己跑」的口；
 *   按 `TRG-S01…S07`（`team/spec-triggers.md` §2）逐条登记，并回交一张**信号 → 处理器**的表供核验读。
 * - **不做**：不写任何判定（入睡阈值、补演上限、冷却、闸门、去重键全在各自单与数据件里）；
 *   本层只有「名字映射」「绑定」「搬运」三件事，零阈值、零业务常量。
 *
 * ## 7 条触发器信号现在怎么走（**这是本版的事实**，不写成「已进 SIGNAL_IDS」）
 * `core/events.ts` 的 `SIGNAL_IDS` 是既有 19 条（16 段＋3 生命周期），**本单写域不含 `events.ts`**
 * ⇒ 7 条触发器信号**尚未在清单里**；本层按 `adapters/ui-api.ts:EVENT_SIGNALS` 的**同一折法**把触发器名
 * 折到清单里已有的承载信号上（触发器名原样进 `payload.event` 与 `trace.trigger`，日志／缓存里都看得到）：
 *
 * | 触发器名 | 承载信号（现在） | 清单收录同名后 |
 * |---|---|---|
 * | `app.open`／`user.said`／`agent.said`／`plugin.said`／`world.said`／`intent` | `turn.open` | 自动改用同名 id（`carrierOfSignal` 先判 `isSignalId`） |
 * | `app.close` | `turn.close` | 同上 |
 *
 * ⇒ **未决项（写域外）**：等 `core/events.ts` 的 `SIGNAL_IDS`＋`SIGNAL_REGISTER` 同集追加这 7 条之后，
 *   本层**一行不改**就会改用同名信号、游标里记的也是同名 id（折表自动让位）。
 *
 * ## 交给模块的信号长什么样
 * 承载信号先入队（`turn.open` 等），分派时**把触发器名冒充 `id`** 递给「按名字监听」的模块
 * （例：`hibernateModule().on === ['app.open','app.close']` 按名字判 `signal.id`）。
 * 只对**自己监听的那个名字**动手：承载信号被别的事件用掉（`turn.open` 但事件是 `user.said`）⇒ 该模块原样返回空产出。
 *
 * ## 后台作业不是信号（已定口径 0.2）
 * 结算／压缩／日记／信条重排**不进队列**：`WiredMain.jobs.timer()`／`WiredMain.jobs.beat()` 调 `core/scheduler.ts` 拿到作业清单后
 * **由本层当场跑**（执行体由调用方注入；没注入 ⇒ 如实记 `unrun`＋缺什么，不假装跑过）。
 * 幂等靠调用方回灌的 `state.fired`（`scheduler.ts` 的口径）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 触发器信号清单（7 条，名字归 `team/spec-triggers.md` §2；类型由名字定：6 条 `message` ＋ 1 条 `intent`）。
 *  〔H110〕**值改由支持库目录给**（`core/support-catalog.ts` 的 `SUPPORT_TRIGGER_SIGNAL_IDS`，逐字同值）；
 *  本行仍是 `as const` 同名的导出面，`type TriggerSignalId` 的类型链一字未动。 */
export const TRIGGER_SIGNAL_IDS: typeof SUPPORT_TRIGGER_SIGNAL_IDS = SUPPORT_TRIGGER_SIGNAL_IDS;
export type TriggerSignalId = (typeof TRIGGER_SIGNAL_IDS)[number];

/** 是不是触发器名（收窄；未知串一律 false，不猜）。 */
export function isTriggerSignalId(value: unknown): value is TriggerSignalId {
  return typeof value === 'string' && (TRIGGER_SIGNAL_IDS as readonly string[]).includes(value);
}

/**
 * **折表**：触发器名 → 清单里已有的承载信号（与 `adapters/ui-api.ts:EVENT_SIGNALS` 同一折法；
 * 那一份归入口、本件不 import 适配层——两处同值时以 `events.ts` 的同名信号为最终形态）。
 */
export const TRIGGER_CARRIER: Readonly<Record<TriggerSignalId, SignalId>> = {
  'app.open': 'turn.open',
  'app.close': 'turn.close',
  'user.said': 'turn.open',
  'agent.said': 'turn.open',
  'plugin.said': 'turn.open',
  'world.said': 'turn.open',
  intent: 'turn.open',
};

/** 触发器名 → 承载信号：清单收录同名 id 后**优先用同名**（本函数不另立清单）。未知名 ⇒ 抛。 */
export function carrierOfSignal(name: string): SignalId {
  if (isSignalId(name)) return name;
  if (isTriggerSignalId(name)) return TRIGGER_CARRIER[name];
  throw new Error(`未知信号名：${JSON.stringify(name)}（既不在 SIGNAL_IDS，也不在 TRIGGER_SIGNAL_IDS；不猜、不自动登记）`);
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * `R2` · **信号 → 对话链**那一段（世界消息与用户发言走**同一条**链、**同一形状**的入参）
 *
 * ## 这一段补的是什么
 * 改前：`user.said` 的载荷（`sentence`／`who`／`deadlineEpochSeconds`）只有入口
 * （`adapters/user-said.ts:userSaidPayload`）那一份写法，`main.ts` 侧**不认、不校验**；
 * 世界消息（`core/hibernate.ts:worldReplyOf` 产出）进链时没有任何一处能证明「它的入参和用户那句一样」。
 * 改后：两个事件共用**一个**入参形状（`DialogueRequest`），由本函数**一次**读出来；缺 `sentence`／缺 `who`
 * ⇒ **当场抛**（不排一条空回合，也不替它编一句）。
 *
 * ## 不做
 * 不产话、不调模型、不写记忆：产出回复仍归登记在承载信号上的对话模块（入口给）；本段只保证「同一链、同一入参」。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 对话链认的两个事件：用户说的（`user.said`）与世界说的（`world.said`）——**同一条链**。 */
export const DIALOGUE_EVENTS = ['user.said', 'world.said'] as const;
export type DialogueEvent = (typeof DIALOGUE_EVENTS)[number];

/** 是不是对话事件（收窄；未知串一律 false，不猜）。 */
export function isDialogueEvent(value: unknown): value is DialogueEvent {
  return typeof value === 'string' && (DIALOGUE_EVENTS as readonly string[]).includes(value);
}

/** 对话链的**唯一入参形状**（`user.said` 与 `world.said` 逐字段同义；来源见 `R2` 段注释）。 */
export interface DialogueRequest {
  readonly event: DialogueEvent;
  /** 这句话（世界消息＝世界那条提示的**逐字原文**；用户消息＝用户打的那句）。 */
  readonly sentence: string;
  /** 谁说的（用户＝`{speaker:'user',kind:'user'}`；世界＝`{speaker:'world',kind:'world'}`）。 */
  readonly from: { readonly speaker: string | null; readonly kind: string | null };
  /** 她的回应记进记忆时的 `who`（世界消息那条＝`{speaker:'她',kind:'role'}`；用户那条没有这个键）。 */
  readonly replyWho: { readonly speaker: string; readonly kind: string } | null;
  /** 宿主给的**绝对**截止时刻（epoch 秒）；缺 ⇒ `null`（不发明预算）。 */
  readonly deadlineEpochSeconds: number | null;
  /** 世界消息的类型（`sleep`／`wake`）；用户消息 ⇒ `null`。 */
  readonly worldKind: string | null;
}

const textOrNull = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/**
 * 一条对话信号 → `DialogueRequest`。**缺关键项就抛**（点名缺什么，不排空回合）：
 * - 事件不在 `DIALOGUE_EVENTS` ⇒ 抛；
 * - `sentence` 不是非空串 ⇒ 抛（世界消息与用户那句都必须有正文）；
 * - `who` 不是对象或 `speaker` 不是非空串 ⇒ 抛（「谁说的」不许缺）。
 */
export function dialogueRequestOf(input: {
  readonly event: DialogueEvent;
  readonly payload: Readonly<Record<string, unknown>>;
}): DialogueRequest {
  const { event, payload } = input;
  const sentence = textOrNull(payload['sentence']);
  if (sentence === null) throw new Error(`对话链入参缺正文：${event}.sentence 不是非空串（不排空回合、不替它编一句）`);
  const whoRaw = payload['who'];
  const who = (typeof whoRaw === 'object' && whoRaw !== null && !Array.isArray(whoRaw)) ? whoRaw as Readonly<Record<string, unknown>> : null;
  const speaker = who === null ? null : textOrNull(who['speaker']);
  if (speaker === null) throw new Error(`对话链入参缺「谁说的」：${event}.who.speaker 不是非空串`);
  const replyRaw = payload['replyWho'];
  const replyBox = (typeof replyRaw === 'object' && replyRaw !== null && !Array.isArray(replyRaw)) ? replyRaw as Readonly<Record<string, unknown>> : null;
  const replySpeaker = replyBox === null ? null : textOrNull(replyBox['speaker']);
  const replyKind = replyBox === null ? null : textOrNull(replyBox['kind']);
  const rawDeadline = payload['deadlineEpochSeconds'];
  if (rawDeadline !== undefined && (typeof rawDeadline !== 'number' || !Number.isFinite(rawDeadline) || rawDeadline <= 0)) {
    throw new Error(`对话链入参 ${event}.deadlineEpochSeconds 若是给了，必须是正的有限数（收到 ${JSON.stringify(rawDeadline)}）`);
  }
  return {
    event,
    sentence,
    from: { speaker, kind: who === null ? null : textOrNull(who['kind']) },
    replyWho: replySpeaker === null || replyKind === null ? null : { speaker: replySpeaker, kind: replyKind },
    deadlineEpochSeconds: typeof rawDeadline === 'number' ? rawDeadline : null,
    worldKind: textOrNull(payload['worldKind']),
  };
}

/** 一条 emit 若是对话事件，就按**同一入参形状**校验（缺正文 ⇒ 抛，不排空回合）。 */
function assertDialogueEmit(moduleId: string, emit: EmitRequest): void {
  if (!isDialogueEvent(emit.id)) return;
  try {
    dialogueRequestOf({ event: emit.id, payload: emit.payload ?? {} });
  } catch (error) {
    throw new Error(`模块「${moduleId}」排的对话信号「${emit.id}」入参不成立：${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * 这条信号说的是**哪个触发器事件**：先看 `payload.event`（入口把外部事件原名放这里），
 * 再看 `trace.trigger`（`createSignalBridge` 也是这么留档的）。都不是触发器名 ⇒ `null`（不是触发器事件）。
 */
export function triggerNameOf(signal: {
  readonly payload: Readonly<Record<string, unknown>>;
  readonly trace: CacheTrace;
}): TriggerSignalId | null {
  const event = signal.payload['event'];
  if (isTriggerSignalId(event)) return event;
  return isTriggerSignalId(signal.trace.trigger) ? signal.trace.trigger : null;
}

/**
 * 一个「按触发器名监听」的模块（形状同 `RegisteredModule`，但 `on[]` 里可以写**还没进清单**的名字）。
 * `id` 仍是它的缓存片区名（一个片区只有一个写手，这条不放宽）。
 */
export interface TriggerModuleSpec {
  readonly id: string;
  readonly on: readonly string[];
  readonly requires?: readonly string[];
  readonly provides?: readonly string[];
  readonly handle: Handler;
}

/** 接线读数的一行：这个模块听哪些名字、因此挂在哪些承载信号上。 */
export interface TriggerModuleReport {
  readonly id: string;
  /** 模块自己声明的监听名（触发器名或清单 id，原样）。 */
  readonly listens: readonly string[];
  /** 实际登记进分派表的承载信号（现在是折后的 id；清单收录同名后＝同名）。 */
  readonly carriers: readonly SignalId[];
  readonly note: string;
}

/** 接线总表：核验方按这张表对 `team/spec-triggers.md` §2 逐条核 `who` 与消费者。 */
export interface TriggerWiringReport {
  readonly signals: readonly TriggerSignalId[];
  readonly carriers: Readonly<Record<TriggerSignalId, SignalId>>;
  readonly modules: readonly TriggerModuleReport[];
  /** 逐个触发器名 → **声明的**监听模块 id（模块自己 `on[]` 里写了这个名字）。 */
  readonly dispatch: Readonly<Record<TriggerSignalId, readonly string[]>>;
  /**
   * 逐个触发器名 → **真分派**的模块 id（＝主分派表里该承载信号上挂着的模块，含只按承载信号监听的
   * `lifecycle`——它按 `payload.event`／`trace.trigger` 自己认事件）。核验方看这张表才是「谁会被叫起来」。
   */
  readonly carrierDispatch: Readonly<Record<TriggerSignalId, readonly string[]>>;
  /** 只听承载信号、不听触发器名的模块（例：`lifecycle` 的 `on=['turn.open','turn.close']`）。 */
  readonly carrierOnly: readonly { readonly id: string; readonly carriers: readonly SignalId[] }[];
  /**
   * `R2`：**世界消息进对话链之后谁来接**的读数（只看登记结果，**不假装有人接**）。
   * - `carrier`：`world.said` 折到的承载信号；
   * - `listeners`：该承载信号上挂着的模块（真分派）；
   * - `dialogueListeners`：其中**声明了对话事件**（`user.said`／`world.said`）或按承载信号监听、因此会跑「出话」的模块；
   *   `[]` ⇒ 世界消息进链后没人接（＝K2 ② 的告别那一半「无法判定」的成因，本表把它显式报出来）。
   */
  readonly worldReply: {
    readonly event: string;
    readonly carrier: SignalId;
    readonly listeners: readonly string[];
    readonly dialogueListeners: readonly string[];
  };
  /** 作业清单（不进分派表，见口径 0.2）。 */
  readonly jobs: readonly JobId[];
  /**
   * `X2`：**装配键集读数**——本层要求的 `triggers` 必填键（来源＝接口 `TriggerWiringOptions`，见
   * `TRIGGER_WIRING_KEYS`）。核验方看这一行就知道「这一套装配该交代哪几个键」。
   */
  readonly triggerKeys: readonly TriggerWiringKey[];
  /**
   * `X2`：**这一套装配实际没交代的键**（空 ＝ 齐全）。非空 ⇒ 该键走的是接口注释里的「缺省／不挂」分支，
   * 不是明确决定——此前这类缺口在盘上完全静默（`M2`：`jobRunners`／`selfAct`／`diary`／`hibernate.*`）。
   */
  readonly missingTriggerKeys: readonly TriggerWiringKey[];
  /** `X2`：给了但**不在接口里**的键（多传不判红，只报出来，防手滑拼错）。 */
  readonly unlistedTriggerKeys: readonly string[];
  /**
   * `S2`（`h27`）：**实际注册进 `jobRunners` 的键**（空数组＝`h26` P0-1 的旧病：到期作业全 `unrun`）。
   * 由 `options.jobRunners` 的键现取，不手写第二份清单。
   */
  readonly jobRunnerKeys: readonly string[];
}

/** 一次作业收据：`run`＝执行体跑过；`unrun`＝没注入执行体（如实记缺什么）；`error`＝执行体抛了。 */
export interface JobReceipt {
  readonly job: JobId;
  readonly cause: string;
  readonly idempotencyKey: string;
  readonly dueAt: number;
  readonly status: 'run' | 'unrun' | 'error';
  readonly detail: string;
}

/**
 * 作业执行体（由调用方注入：结算／压缩／日记／信条重排各自的实现归他单，本层只调用）。
 *
 * ── `S2`（`h27`）追加：**键集与调用形状都放宽一格**，旧键一字未动 ─────────────────────────
 * 改前：只有调度器那四个 `JobId`（`settle`／`compress`／`diary`／`creed-rearrange`）；
 * 到期结算的五个 runner（`diary-write`／`consolidate`／`merge`／`erosion`／`hibernate`，
 * 见 `core/modules/due-settlement.ts`）**无处登记** ⇒ 产品装配只能传空表，作业恒 `unrun`（`h26` P0-1）。
 * 改后：`JobRunnerKey = JobId | SettlementRunnerId`；调用形状取
 * `SettlementCall`（字段与 `JobCall` 同义且更宽：`job` 并集、`cause` 为 `string`），
 * 故**旧的 `JobCall` 照样可传**（结构上可赋值），本层 `runCalls` 一行未改。
 */
export type JobRunner = (call: SettlementCall) => void;

/** `jobRunners` 的键：调度器的作业 id ＋ 到期结算的五个 runner id。 */
export type JobRunnerKey = JobId | SettlementRunnerId;

/**
 * `jobRunners` 的**全部合法键**（顺序＝报告顺序：调度器四件在前、到期结算五件在后）。
 * 核验方按这张表核「注册了哪几个键」——表由两份清单拼成，不手写第二份。
 */
export const JOB_RUNNER_KEYS: readonly JobRunnerKey[] = [...JOB_IDS, ...SETTLEMENT_RUNNER_IDS];

export interface TriggerWiringOptions {
  /** `lifecycle`（T2）：缺省**挂**（它只写自己片区、永不 emits）。 */
  readonly lifecycle?: boolean;
  /** `hibernate`（T6）：缺省**挂**；两个注入缝（漂移步／冲击判据）原样转发，没给就按 T6 的口径记 `undetermined`。 */
  readonly hibernate?: false | {
    readonly params?: LifecycleParams;
    readonly values?: CatchUpValues;
    readonly driftStep?: DriftStep;
    readonly shockJudge?: ShockJudge;
    readonly shockValues?: Readonly<Record<string, unknown>>;
    /**
     * `R2`：世界消息进对话链时**宿主给的绝对截止时刻**（epoch 秒；同 `user.said` 的 `deadlineEpochSeconds`）。
     * 不给 ⇒ 那一条 emit 不带这个键 ⇒ 对话链按「缺截止时刻」如实报错（本层不自造预算）。
     */
    readonly replyDeadlineEpochSeconds?: number;
  };
  /**
   * `R2`：**世界消息的对话模块**（登记归本层＝产品装配；出话体由入口注入，本层不产话）。
   * - `{compose}` ⇒ 登记模块 `dialogue`（`on:['world.said']`）：世界消息经 `dialogueRequestOf` 归一
   *   （与 `user.said` 逐字段同形），交给**同一个** `compose` 产出回应文本并写进片区 `dialogue`；
   * - `false` ⇒ 明确不登记（此时接线报告的 `worldReply.dialogueListeners` 为空，**如实报出**，不假装有人接）；
   * - **不给 ⇒ 建库时抛**（产品装配缺世界对话模块即是缺陷，不静默半接线）。
   */
  readonly dialogue?: false | { readonly compose: DialogueCompose };
  /**
   * `self-act`（T5）：**不给就不挂**（它要的 `config`／断面／话题都是调用方口径；
   * 其中 `topicRepeatWindowMinutes` 数据件里还没有 ⇒ 本层不自定）。
   */
  readonly selfAct?: false | {
    readonly config: SelfActConfig;
    readonly snapshot: () => IntentSnapshot;
    readonly topics: () => readonly IntentTopic[];
    /**
     * 〔B-33〕**时间腿**的输入（记忆面）。给了 ⇒ `decideIntent` 真算 `timeLeg`；
     * 不给 ⇒ 时间腿恒 0（＝「没有记忆可淡」这句事实，不是把腿删掉）。`#70②`「两条腿：情绪腿 ＋ 时间腿」。
     */
    readonly memory?: () => readonly RateMemory[];
    /** 〔B-39〕四根人格轴（缺 ⇒ `decideIntent` 抛；本层不按 0.5 顶）。 */
    readonly axes: () => ProactiveAxes;
  };
  /** 入口自己的模块（例：`turn`，它已由 `createSignalBridge` 登记在裸 `main` 上；这里给同形状时会撞 id 检查）。 */
  readonly extra?: readonly TriggerModuleSpec[];
  /**
   * `F2`：**日记的触发＋登记**（`core/diary/trigger.ts`）。
   * - 缺省 ⇒ **挂**（`app.open` 上判欠账与空闲，无论写没写都往片区 `diary` 落一条 `kind=diary`）；
   * - `false` ⇒ 明确不挂（此时 `app.open` 上**没有任何日记登记**，要自己承担）；
   * - 注入项（日切口径／写入体／空闲门槛／已写日期来源）原样转发；**没给的就按判不出／写不了如实登记**，
   *   本层不造默认值、不代它补写。
   */
  readonly diary?: false | DiaryTriggerOptions;
  /** 作业执行体（`job → 执行`）；没给的那个作业记 `unrun`。 */
  readonly jobRunners?: Partial<Record<JobRunnerKey, JobRunner>>;
}

/**
 * ══════════════════════════════════════════════════════════════════════════════════════════════
 * `X2` · **装配键集断言**（`M2`：`createSignalBridge` 的 `triggers` 少传 4 类键，全程静默）
 *
 * ## 为什么要有这一条
 * `M2` 的病根不是某处写错，而是**「没传」和「明确关掉」长得一样**：接口里每个键都标 `?`，
 * 于是 `triggers: { dialogue }` 这种半接线既过类型检查、也不报错——`jobRunners` 缺 ⇒ 到期作业全 `unrun`、
 * `selfAct` 缺 ⇒ T5 不挂、`diary` 缺 `writeDiary` ⇒ 只登记不写、`hibernate` 缺 `driftStep`／`shockJudge`
 * ⇒ 补演/冲击恒 `undetermined`，四条后果都只在深层的 notes／receipts 里露一点。
 *
 * ## 口径（三条，写死在这里，不按调用方口味调）
 * 1. **唯一来源＝上面的接口**：清单 `TRIGGER_WIRING_KEYS` 与 `keyof TriggerWiringOptions` 用**类型断言**
 *    钉死（`_TRIGGER_WIRING_KEYS_EXHAUSTIVE`）——接口里增删一个键而不同步改清单 ⇒ `tsc` 直接红。
 *    清单不是本层凭印象手写的第二份真相。
 * 2. **判的是「有没有交代」，不是「值好不好」**：键不存在、或值是 `undefined` ⇒ 记**没交代**；
 *    显式给 `false` ⇒ **算交代**（接口里 `false` 的语义本来就是「明确关掉」）。本层不替调用方补值、不造默认实现。
 * 3. **多传可、少传红**：不在清单里的键**不判红**（只作为 `unlistedTriggerKeys` 报出来，防拼错）；
 *    清单里的键少一个即红——`assertTriggerWiringKeys` 抛错并点名缺哪几个。
 *
 * ## 何时抛
 * `assertTriggerWiringKeys` 由调用方显式调用；`createWiredMain` 只在 `strictTriggers === true` 时当场抛。
 * **产品装配已开严格模式**：`adapters/ui-api-wired.ts:createSignalBridge` 把七个键逐条交代齐（没有实现体的
 * 显式给 `false`／`{}`），并传 `strictTriggers: true` ⇒ 产品三条生命周期路由建库时缺一个键就**当场抛**。
 * `strictTriggers` 的缺省仍是 `false`：本层不替调用方补值，也不替调用方定「该不该挂」；缺省路径只**如实报**
 * （`wiring().missingTriggerKeys`，随 `/tick`（外部路由名，未改）／`/app/open`／`/app/close` 三条路由的 `wiring` 块回交）。
 * ══════════════════════════════════════════════════════════════════════════════════════════════
 */

/** `triggers` 的必填键清单（**顺序即报告顺序**；内容由类型断言与接口钉死，见上）。
 *  〔H110〕**值改由支持库目录给**（`core/support-catalog.ts` 的 `SUPPORT_TRIGGER_WIRING_KEYS`，逐字同值且同序）；
 *  `type TriggerWiringKey` 与下面的 `_TRIGGER_WIRING_KEYS_EXHAUSTIVE` 类型断言一字未动。 */
export const TRIGGER_WIRING_KEYS: typeof SUPPORT_TRIGGER_WIRING_KEYS = SUPPORT_TRIGGER_WIRING_KEYS;
export type TriggerWiringKey = (typeof TRIGGER_WIRING_KEYS)[number];

/** 接口有、清单漏（增键未同步）：非 `never` ⇒ 下面那行类型断言编译不过。 */
type TriggerWiringKeyMissingFromList = Exclude<keyof TriggerWiringOptions, TriggerWiringKey>;
/** 清单有、接口没有（删键未同步／拼错）：同上。 */
type TriggerWiringKeyNotInInterface = Exclude<TriggerWiringKey, keyof TriggerWiringOptions>;
const _TRIGGER_WIRING_KEYS_EXHAUSTIVE:
  [TriggerWiringKeyMissingFromList, TriggerWiringKeyNotInInterface] extends [never, never] ? true : never = true;

/** 这一套 `triggers` 里**没交代**的必填键（空数组＝齐全）。纯读，不改传入对象。 */
export function missingTriggerWiringKeys(provided: TriggerWiringOptions | undefined): readonly TriggerWiringKey[] {
  const object: TriggerWiringOptions = provided ?? {};
  const missing: TriggerWiringKey[] = [];
  for (const key of TRIGGER_WIRING_KEYS) {
    if (object[key] === undefined) missing.push(key);
  }
  return missing;
}

/** 这一套 `triggers` 里给了、但**不在接口里**的键（多传不判红，只报出来）。 */
export function unlistedTriggerWiringKeys(provided: TriggerWiringOptions | undefined): readonly string[] {
  const declared = new Set<string>(TRIGGER_WIRING_KEYS);
  return Object.keys(provided ?? {}).filter((key) => !declared.has(key));
}

/** **少传即红**：缺一个键就抛，点名缺哪几个、已给哪些、怎么算「明确关掉」。 */
export function assertTriggerWiringKeys(provided: TriggerWiringOptions | undefined, where = 'createWiredMain'): void {
  const missing = missingTriggerWiringKeys(provided);
  if (missing.length === 0) return;
  const given = Object.keys(provided ?? {});
  const gaveText = given.length === 0 ? '（空）' : given.join('／');
  throw new Error(
    `${where} 的 triggers 少传键：${missing.join('／')}（必填键集＝${TRIGGER_WIRING_KEYS.join('／')}，`
      + `来源＝接口 TriggerWiringOptions；已给＝${gaveText}；要明确关掉请给 false，不要不传）`,
  );
}

/** 带触发器的 main：`Main` 的全部能力 ＋ 触发器入队口 ＋ 作业口 ＋ 接线表。 */
export interface WiredMain extends Main {
  /** 入队一条**触发器事件**（名字 → 承载信号；名字原样进 `payload.event` 与 `trace.trigger`）。 */
  readonly trigger: (name: TriggerSignalId, options: {
    readonly payload?: Readonly<Record<string, unknown>>;
    readonly trigger?: string;
    /**
     * 〔B-30〕**本轮的时刻**（必填）：触发器这一拍读到的那一次钟（`TriggerTick.at`）。
     * 由本层原样交给 `main.enqueue({roundAt})`；缺／非有限数 ⇒ 抛并点名（不读钟）。
     */
    readonly roundAt: number;
    /** 这条事件自己发生的时刻（可早于 `roundAt`）；不给 ⇒ 取 `roundAt`。 */
    readonly at?: number;
  }) => Signal;
  readonly wiring: () => TriggerWiringReport;
  /**
   * `H33·A4`：**装配自检读数**（建库时已经核对过一次；`gaps` 非空时根本走不到这里——`createWiredMain`
   * 当场抛了）。给判据／报告读，不必再算一遍：`requires` 无提供者／`provides` 无人消费／`runner` 空
   * 三样全在这一格里。
   */
  readonly assembly: () => AssemblyReport;
  readonly jobs: {
    /** 日历定时（跨天／周／月／生日／年节／欠账）：拿到作业清单后**当场跑**。 */
    readonly timer: (input: TimerInput) => TimerResult & { readonly receipts: readonly JobReceipt[] };
    /** **心跳档**一拍：同上（节律由 `core/heartbeat.ts` 判，本层不重算）。〔H39·FA〕原 `jobs.tick`，改名理由见 `core/scheduler.ts` 文件头。 */
    readonly beat: (input: BeatInput) => BeatResult & { readonly receipts: readonly JobReceipt[] };
    readonly lastReceipts: () => readonly JobReceipt[];
  };
}

/** `self-act` 的片区名（＝模块 id ＝缓存片区）。 */export const SELF_ACT_MODULE_ID = 'self-act';

/** 片区数据 → 自主行动状态（缺档＝空白；形状坏 ⇒ 抛，不猜）。 */
function intentStateOf(raw: Readonly<Record<string, unknown>> | null): IntentState {
  if (raw === null) return EMPTY_INTENT_STATE;
  const lastIntentAt = raw['lastIntentAt'];
  if (!(lastIntentAt === null || (typeof lastIntentAt === 'number' && Number.isFinite(lastIntentAt)))) {
    throw new Error(`自主行动片区坏：lastIntentAt 必须是 null 或有限数（${JSON.stringify(lastIntentAt) ?? 'undefined'}）`);
  }
  const topics = raw['topics'];
  if (!Array.isArray(topics)) throw new Error(`自主行动片区坏：topics 必须是数组（${JSON.stringify(topics) ?? 'undefined'}）`);
  const rows = topics.map((row: unknown) => {
    if (row === null || typeof row !== 'object') throw new Error('自主行动片区坏：topics 里有一项不是对象');
    const topicKey = (row as Readonly<Record<string, unknown>>)['topicKey'];
    const at = (row as Readonly<Record<string, unknown>>)['at'];
    if (typeof topicKey !== 'string' || topicKey === '' || typeof at !== 'number' || !Number.isFinite(at)) {
      throw new Error(`自主行动片区坏：topics 项必须是 {topicKey:非空串, at:有限数}（${JSON.stringify(row)}）`);
    }
    return { topicKey, at };
  });
  return { lastIntentAt, topics: rows };
}

/** 自主行动状态 → 片区数据（只搬，不改）。 */
function toIntentData(state: IntentState, lastReason: string | null): Readonly<Record<string, unknown>> {
  return { lastIntentAt: state.lastIntentAt, topics: state.topics.map((row) => ({ topicKey: row.topicKey, at: row.at })), lastReason };
}

/** `self-act` 的模块本体（T5 的纯判定 ＋ 「打开后冷却起算」这一条硬口径）。 */
function selfActModule(options: {
  readonly config: SelfActConfig;
  readonly snapshot: () => IntentSnapshot;
  readonly topics: () => readonly IntentTopic[];
  readonly memory?: () => readonly RateMemory[];
  /** 〔B-39〕四根人格轴（由装配点现取；缺 ⇒ 判定抛，不按 0.5 顶）。 */
  readonly axes: () => ProactiveAxes;
}): TriggerModuleSpec {
  return {
    id: SELF_ACT_MODULE_ID,
    // 名字监听：`app.open`（冷却起算，口径 0.7）＋ `s7.affection`（T1 §7：自主行动挂在感情段之后判）
    on: ['app.open', 's7.affection'],
    requires: ['app/data/lifecycle-params.json:proactiveCooldownMinutes', 'app/data/proactive-config.json:heartbeat.rateFallback.threshold', 'snapshot:character.emotion+emotionResting+derived', 'topics（调用方指认的料）'],
    provides: [`cache:${SELF_ACT_MODULE_ID}.lastIntentAt`, 'emit:intent'],
    handle({ signal, cache, now }) {
      const prior = intentStateOf(cache.read(SELF_ACT_MODULE_ID));
      const name = signal.id as unknown as string;
      if (name === 'app.open') {
        // 口径 0.7「打开后 10 分钟内不主动」：打开这一刻把冷却起点压在现在（冷却长度由数据件给，本层不写数）。
        const next: IntentState = { lastIntentAt: now, topics: [] };
        return { patch: [{ owner: SELF_ACT_MODULE_ID, data: toIntentData(next, `打开即起算冷却：lastIntentAt=${String(now)}（冷却 ${String(options.config.proactiveCooldownMinutes)} 分钟，来自数据件）`) }], emits: [] };
      }
      const decision = decideIntent({
        snapshot: options.snapshot(), topics: options.topics(), state: prior, now, config: options.config,
        axes: options.axes(),
        // 两条腿都要算（`#70②`）：记忆给不出 ⇒ 不传，时间腿恒 0（不拿别的数顶）。
        ...(options.memory === undefined ? {} : { memory: options.memory() }),
      });
      const emit = intentEmitOf(decision);
      const patch = [{ owner: SELF_ACT_MODULE_ID, data: toIntentData(decision.nextState, decision.reason) }];
      return emit === null
        ? { patch, emits: [] }
        : { patch, emits: [{ id: emit.id, trigger: emit.trigger, payload: { ...emit.payload } }] };
    },
  };
}

/**
 * 把一个「按名字监听」的模块包成 main 能登记的模块：`on[]` 换成承载信号，`handle` 里按事件名过滤＋改名。
 * **不吞错**：未知名字在登记时当场抛（`carrierOfSignal`）；模块 handle 抛的错照样往上抛（由 `pump` 折成 `stopped='error'`）。
 */
function wireTriggerModule(spec: TriggerModuleSpec): RegisteredModule {
  const carriers: SignalId[] = [];
  for (const name of spec.on) {
    const carrier = carrierOfSignal(name);
    if (!carriers.includes(carrier)) carriers.push(carrier);
  }
  if (carriers.length === 0) throw new Error(`模块「${spec.id}」的 on[] 为空：不监听任何信号的处理器不是处理器（不登记）`);
  const foldOutput = (output: HandlerOutput): HandlerOutput => {
    const emits = output.emits ?? [];
    // `R2`：对话链的入参**在入队前**就校验（缺正文／缺「谁说的」⇒ 当场抛，不排空回合）
    for (const emit of emits) assertDialogueEmit(spec.id, emit);
    return {
      ...(output.patch === undefined ? {} : { patch: output.patch }),
      emits: emits.map((emit) => {
        const carrier = carrierOfSignal(emit.id);
        if (carrier === emit.id) return emit;
        // 触发器名当 emits 用（例：T5 的 `intent`）⇒ 折到承载信号，名字进 payload.event（不丢、不改）
        return { id: carrier, trigger: emit.trigger ?? `emit:${spec.id}`, payload: { ...(emit.payload ?? {}), event: emit.id } };
      }),
    };
  };
  const handle: Handler = (context) => {
    const name = triggerNameOf(context.signal);
    // 两种监听写法都认：① 按**触发器名**（`hibernate` 的 `on=['app.open','app.close']`）；
    // ② 按**承载信号 id**（`lifecycle` 的 `on=['turn.open','turn.close']`——它自己按事件名分派）。
    const byName = name !== null && spec.on.includes(name);
    const byCarrier = spec.on.includes(context.signal.id);
    if (!byName && !byCarrier) return { patch: [], emits: [] };
    // 按名字监听的模块看到的是**触发器名**（它按名字判 `signal.id`）；按承载信号监听的模块看到原信号。
    const signal: Signal = byName ? { ...context.signal, id: name as unknown as SignalId } : context.signal;
    const output = spec.handle({ signal, cache: context.cache, now: context.now });
    return output instanceof Promise ? output.then(foldOutput) : foldOutput(output);
  };
  return {
    id: spec.id,
    on: carriers,
    requires: [...(spec.requires ?? [])],
    provides: [...(spec.provides ?? [])],
    handle,
  };
}

/** 建一张「触发器名 → 模块 id」的表（由各模块自己声明的 `on[]` 反推，不手写第二份）。 */
function buildTriggerDispatch(specs: readonly TriggerModuleSpec[]): Readonly<Record<TriggerSignalId, readonly string[]>> {
  const table: Partial<Record<TriggerSignalId, string[]>> = {};
  for (const name of TRIGGER_SIGNAL_IDS) table[name] = [];
  for (const spec of specs) for (const name of spec.on) if (isTriggerSignalId(name)) table[name]!.push(spec.id);
  return table as Readonly<Record<TriggerSignalId, readonly string[]>>;
}

/** 建一张「触发器名 → 真分派模块 id」的表：该名字的承载信号上挂着谁（折后的 ids，含只按承载信号监听的模块）。 */
function buildCarrierDispatch(registered: readonly TriggerModuleReport[]): Readonly<Record<TriggerSignalId, readonly string[]>> {
  const table: Partial<Record<TriggerSignalId, string[]>> = {};
  for (const name of TRIGGER_SIGNAL_IDS) {
    const carrier = carrierOfSignal(name);
    table[name] = registered.filter((row) => row.carriers.includes(carrier)).map((row) => row.id);
  }
  return table as Readonly<Record<TriggerSignalId, readonly string[]>>;
}

/**
 * `R2`：世界消息进对话链之后的接线读数（见 `TriggerWiringReport.worldReply`）。
 * `dialogueListeners` ＝ 承载信号上挂着的模块里，**声明了对话事件**的那些（它们会跑「出话」那一步）；
 * 声明「按承载信号监听」而不声明事件的模块（例：只 `on=['turn.open']` 的入口模块）本函数**不替它认**——
 * 它会不会出话由它自己判，本表不打包票（宁可报少，不报多）。
 */
function worldReplyWiringOf(registered: readonly TriggerModuleReport[]): TriggerWiringReport['worldReply'] {
  const carrier = carrierOfSignal(WORLD_REPLY_SIGNAL);
  const listeners = registered.filter((row) => row.carriers.includes(carrier)).map((row) => row.id);
  const dialogueListeners = registered
    .filter((row) => row.carriers.includes(carrier) && row.listens.some((name) => isDialogueEvent(name)))
    .map((row) => row.id);
  return { event: WORLD_REPLY_SIGNAL, carrier, listeners, dialogueListeners };
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * `R2` · **世界消息的对话模块**（登记归本层＝产品装配；出话体由入口注入）
 *
 * 改前：`world.said` 只在 `core/hibernate.ts` 里被**排出来**，产品装配（本函数）**没有登记任何** `world.said`
 * 的对话模块 ⇒ 世界消息（入睡／复苏）排进链后没人接，回应永远产不出（核验方 `v-chain2` ④ 的成因）。
 * 改后：本层登记模块 `dialogue`（`on:['world.said']`）——
 * - 入参先经 `dialogueRequestOf` 归一，**与 `user.said` 逐字段同一形状**（`sentence`／`who`／`replyWho`／
 *   `deadlineEpochSeconds`／`worldKind`）；
 * - 再交给**入口注进来的同一个出话体**（`DialogueCompose`）产出回应文本——`user.said` 那条链用的也是它；
 * - 回应写进自己片区 `dialogue`（一个片区一个写手）。
 *
 * **不做**：不产话、不调模型、不编一句、不自造截止时刻——出话体缺就**不建**（当场抛，点名缺什么）；
 * 出话体返回空文本 ⇒ 当场抛（空文本不算回应）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 对话模块的 id ＝ 它的缓存片区名（`patch.owner` 必须是它）。 */
export const DIALOGUE_MODULE_ID = 'dialogue';

/** 一次出话的产出：**要说的话**（非空）＋ 用了哪几段／缺哪几段（本层只转述，不补默认值）。 */
export interface DialogueReply {
  readonly text: string;
  readonly used?: readonly string[];
  readonly gaps?: readonly string[];
}

/**
 * **出话体**（`user.said` 与 `world.said` 用**同一个函数实例**＝同一条链）：由入口注入
 * （产品入口的 `/turn` 链＝`runSnapshotTurn` ＋ `composeReplyFromReadings`）。本层不产话、不调模型。
 */
export type DialogueCompose = (input: {
  readonly request: DialogueRequest;
  readonly signal: Signal;
  readonly now: number;
  readonly cache: CachePort;
}) => Promise<DialogueReply> | DialogueReply;

/** 世界消息 → 回应的模块（按**触发器名**监听 `world.said`；折叠与分派归本层）。 */
function worldDialogueModule(options: { readonly compose: DialogueCompose }): TriggerModuleSpec {
  return {
    id: DIALOGUE_MODULE_ID,
    on: [WORLD_REPLY_SIGNAL],
    requires: ['sentence', 'who', 'replyWho', 'deadlineEpochSeconds', 'dialogue.compose（入口注入的出话体）'],
    provides: ['reply:text', `cache:${DIALOGUE_MODULE_ID}.text`],
    handle: async ({ signal, cache, now }) => {
      // 与 `user.said` 同一处归一：缺正文／缺「谁说的」⇒ 当场抛（不排空回合）
      const request = dialogueRequestOf({ event: 'world.said', payload: signal.payload });
      // ── `X3`（总表 `M5`：`/app/open` 200 但世界消息链断，且**看不见**） ──────────────────────────
      // 改前：宿主没给截止时刻时，这里**抛** ⇒ 整拍 `stopped='error'`、世界消息那条 emit 永久丢掉，
      //       而 HTTP 仍是 200（只有一句 `error` 字符串）⇒ 静默断。
      // 改后：**当场拒收**并往本片区落一条显式回执（`status:'refused'` ＋ `code` ＋ 缺什么 ＋ 怎么补），
      //       不抛 ⇒ 泵不停、游标前移；拒绝在 `/app/open` 的 `readouts.dialogue` 里读得到。
      // 口径不变：**不自造截止时刻**（数值没有依据 ⇒ 不发明，交宿主给）。
      if (request.deadlineEpochSeconds === null) {
        return {
          patch: [{
            owner: DIALOGUE_MODULE_ID,
            data: {
              event: request.event,
              worldKind: request.worldKind,
              sentence: request.sentence,
              from: { ...request.from },
              replyWho: request.replyWho === null ? null : { ...request.replyWho },
              deadlineEpochSeconds: null,
              status: 'refused',
              code: 'world-reply-deadline-missing',
              reason: '世界消息进对话链：缺宿主给的截止时刻（本层不自造预算）',
              supplyWith: '/app/open?deadlineEpochSeconds=<宿主给的绝对截止时刻，epoch 秒>',
              at: now,
            },
          }],
          emits: [],
        };
      }
      const reply = await options.compose({ request, signal, now, cache });
      const text = typeof reply.text === 'string' ? reply.text.trim() : '';
      if (text === '') {
        throw new Error(`对话链「${DIALOGUE_MODULE_ID}」：出话体对世界消息（${request.worldKind ?? '类型未给'}）返回空文本 ⇒ 不算回应（不替她编一句）`);
      }
      return {
        patch: [{
          owner: DIALOGUE_MODULE_ID,
          data: {
            event: request.event,
            worldKind: request.worldKind,
            sentence: request.sentence,
            from: { ...request.from },
            replyWho: request.replyWho === null ? null : { ...request.replyWho },
            deadlineEpochSeconds: request.deadlineEpochSeconds,
            text,
            used: [...(reply.used ?? [])],
            gaps: [...(reply.gaps ?? [])],
          },
        }],
        emits: [],
      };
    },
  };
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * `X3`（总表 `M11`）· **`s14.time` 的时间步监听者**
 *
 * 改前：`s14.time` 在 `core/events.ts` 有定义、在 `adapters/ui-api-wired.ts:EVENT_SIGNALS` 有折法
 *   （外部事件 `tick` → 承载信号 `s14.time`；事件名是外部契约，本单未改），但**装配里没有任何模块监听它** ⇒ `GET /tick` 答 200、`modules=[]`、`wrote=0`、
 *   什么都不做（A 单的 S2）——**静默空转**：看不出"这一拍没做事"是因为没人听。
 * 改后：本模块**在场**（无条件登记），每拍往自己片区 `time-step` 落一条**显式回执**：
 *   `status:'unimplemented'` ＋ `code` ＋ `needs[]`（还缺哪几样入参）＋ 为什么本层做不了。
 *   ⇒ `/tick` 的 `steps[].modules` 不再为空、`wrote≥1`、片区里有可核的拒绝记录。
 *
 * 口径：**不发明**任何数值/节律。心跳节拍（arousal／rate／heartbeatConfig）归 `adapters/heartbeat-tick.ts`（导出名 `runHeartbeatBeat`）
 * 与其数据件，日历定时归 `core/scheduler.ts:timer`，四个作业执行体归 `triggers.jobRunners`——
 * 这些都没有实现体／入参在本层 ⇒ 本模块**只如实报缺**，不假装跑过（与 `jobs.*.receipts` 的 `unrun` 口径同向）。
 *
 * 〔H42·V4〕**上面这条「本层没有实现体」现在只对「未注入端口」的装配成立**：
 * `createWiredMain({ timeStep })` 注入了 `HeartbeatBeatPorts` ⇒ 登记的是
 * `core/modules/heartbeat-beat.ts:createHeartbeatBeatSpec`（**真跑一拍**：结算 → 判断 → 开口 → 甲案交付 →
 * 断面经 `main.io` 写回，整拍有 `seq`）。`GET /heartbeat` 因此不再是「main 之外的第二执行器」；
 * 未注入的桥（如 `/tick` 那条）仍落 `status='unimplemented'` 回执，口径不变（见 `app/reports/h42-V4.md`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */
export const TIME_STEP_MODULE_ID = 'time-step';

/** 时间步**还缺**的入参（逐条点名；空＝本层已能真跑）。来源＝各自归属单，本层不替它们取值。
 *  〔H42·V4〕第一条（心跳档入参）在 `createWiredMain({ timeStep })` 注入端口时**已提供** ⇒ 那时的监听者是
 *  `heartbeat-beat` 模块（见 `core/modules/heartbeat-beat.ts`），本清单只用于**未注入**的回执。 */
export const TIME_STEP_MISSING_INPUTS = [
  '心跳档一拍的能力：结算／开口／队列／交付／断面写口（归装配 `createWiredMain({ timeStep })` 注入；缺 ⇒ 本层只留回执，实现体见 core/modules/heartbeat-beat.ts）',
  '日历定时入参：dayCut／weekStartDay／calendar／debts／schedulerState（归 core/scheduler.ts:timer 的调用方）',
  '作业执行体：triggers.jobRunners 里的 settle／compress／diary／creed-rearrange（仓内只有类型、无实现体）',
] as const;

function timeStepModule(): TriggerModuleSpec {
  return {
    id: TIME_STEP_MODULE_ID,
    on: ['s14.time'],
    requires: [...TIME_STEP_MISSING_INPUTS],
    provides: [`cache:${TIME_STEP_MODULE_ID}.status`],
    handle({ now }) {
      return {
        patch: [{
          owner: TIME_STEP_MODULE_ID,
          data: {
            signal: 's14.time',
            status: 'unimplemented',
            code: 'time-step-unimplemented',
            at: now,
            reason: '本层没有时间步的实现体：这一拍没做事（改前这里是「没有模块监听」，无声；现在每拍留一条回执）',
            needs: [...TIME_STEP_MISSING_INPUTS],
          },
        }],
        emits: [],
      };
    },
  };
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * `H33·A4` · **装配自检**（main 启动时核对 requires／provides／runner；缺 ⇒ 拒启并点名）
 *
 * ## 它挡什么
 * 所有者裁定「产品是链式的：所有启动与交接必须走 main；不准一个函数去关联另一个函数」。
 * 病根是「模块写了，但装配里没人接」——此前这种缺口**只在盘上静默**：`requires` 里的上游没人产出、
 * `emits` 出的信号没人听、`jobRunners` 里少一格（到期作业全 `unrun`，`h26` P0-1）。
 *
 * ## 三格判据（缺任何一格 ⇒ `createWiredMain` **当场抛**，不是警告）
 * 1. **`requires` 有提供者**：`cache:`／`emit:` 两个命名空间的每条需求，都必须有模块提供它。
 *    - `cache:<owner>`／`cache:<owner>.<field>` 的提供者＝在 `provides` 里**逐字声明过它**的模块；
 *      片区级的 `cache:<owner>` 另认**片区写手**（`id === owner`，因为 `patch.owner` 必须等于模块 id）。
 *      **字段级不认「id 撞上就算」**：模块还在、但没声明这一格 ⇒ 消费者仍算没人供（负控靠这条真红）；
 *    - `emit:<name>` 的提供者＝`provides` 里有这条的模块。
 * 2. **`provides` 有人消费**：同一条边从**产出方**看一遍。
 *    - `emit:<name>` ⇒ 承载信号（`carrierOfSignal`）上必须**挂着至少一个模块**（没人听＝发出去就掉地上），
 *      未知信号名同样算缺口；
 *    - `cache:` ⇒ 本链里没人 `require` 时不拒启，只记进 `terminal`：片区的读方可能**在仓外**
 *      （route／判据／人读盘），机器判不了「它在盘上没人要」；
 *      〔**此处缺依据、报回**：若判定方要求这一维也拒启，得先给出「哪些 provides 是终点」的登记表，本层不自造。〕
 *      **〔H51〕这条读数的两级分列**（只改读数，不改判定语义；`terminal` 仍是两级并集、仍不拒启）：
 *      - `regionTerminal`＝**整片区没人读**：该 `cache:<owner>.<field>` 的整片区 `cache:<owner>`
 *        在本链里一个整片区读者都没有（读方只可能在仓外）——`h50` 判定的「片区级零消费者」；
 *      - `fieldTerminal`＝**片区有人整片读、这一格没人逐字读**：`cache:<owner>` 有整片区读者，
 *        但没有任何模块 `requires` 这个 `.<field>`——`h50` 判定的「字段级零消费者」。
 *      为什么必须分两级：旧读法让整片区需求顶替逐字段需求（`cache:wall` 存在 ⇒ `cache:wall.decision`
 *      算已消费），于是「字段没人读」在启动自检里**结构性看不见**。分列只是把这条缝露出来，
 *      不新增白名单、不把任何一档塞进 `gaps`（塞进去＝`createWiredMain` 当场拒启＝造红）。
 * 3. **每个 runner 非空**：`JOB_RUNNER_KEYS`（＝调度器四件＋结算五件，由常量现取，不手写第二份）里的
 *    每一个键都必须是函数。少一格／不是函数 ⇒ 缺口，点名那个键。
 *
 * ## 不判的（如实记，不假装判过）
 * `signal:`／`turnSegments.`／`port:` 是**信号载荷**或**入口注入的能力口**，不是模块间交接；
 * 自由文字（`'sentence'`、`'app/data/*.json:…'` 这类）机器无法解析 ⇒ 只记进 `unaddressed` 计数，
 * 不当缺口。`port:` 缺注入的处置归 `modules/turn-chain.ts` 文件头的 A2 收窄口径（段自己点名 `missing`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 一条装配缺口。`owner`＝模块 id（前两类）或 runner 键（第三类）。 */
export interface AssemblyGap {
  readonly kind: 'require-unprovided' | 'provide-unconsumed' | 'runner-empty';
  readonly owner: string;
  readonly item: string;
  readonly detail: string;
}

/** 自检要看的一个**已登记**模块（只有声明面；`handle` 不进来）。 */
export interface AssemblyModuleDecl {
  readonly id: string;
  readonly requires: readonly string[];
  readonly provides: readonly string[];
  /** 这个模块实际挂在哪些**承载信号**上（`wireTriggerModule` 的折叠结果；判 `emit:` 有没有人听要用）。 */
  readonly carriers: readonly SignalId[];
}

/** runner 一格的读数（期望／真给了／缺了什么，逐项点名）。 */
export interface AssemblyRunnerReadout {
  readonly expected: readonly string[];
  readonly present: readonly string[];
  readonly missing: readonly string[];
  readonly notFunction: readonly string[];
  /** 给了但不在 `JOB_RUNNER_KEYS` 里的键（多传不判红，只报出来，防手滑拼错）。 */
  readonly unlisted: readonly string[];
}

/** 装配自检读数（`createWiredMain` 建库时算一次，`assembly()` 读回）。 */
export interface AssemblyReport {
  readonly modules: readonly string[];
  /** `cache:`／`emit:` 两类＝机器能判的交接面（另外两类计数见 `unaddressed`）。 */
  readonly handoff: {
    readonly requires: readonly string[];
    readonly provides: readonly string[];
    /** 有声明但**机器判不了**的条目（`signal:`／`turnSegments.`／`port:`／自由文字）：只报数，不拒启。 */
    readonly unaddressed: readonly { readonly module: string; readonly item: string }[];
  };
  /** `cache:` 产出里**本链没人 require** 的那些（读方可能在仓外）——只报，不拒启。＝下面两级并集。 */
  readonly terminal: readonly { readonly module: string; readonly item: string }[];
  /** 〔H51〕`terminal` 之一级：**整片区**在本链里没有整片区读者（读方只可能在仓外）。 */
  readonly regionTerminal: readonly { readonly module: string; readonly item: string }[];
  /** 〔H51〕`terminal` 之一级：整片区有读者、但**这一格字段**没有任何逐字读者（旧读法被片区级需求顶掉）。 */
  readonly fieldTerminal: readonly { readonly module: string; readonly item: string }[];
  readonly runners: AssemblyRunnerReadout;
  /** 非空 ⇒ 拒启（`assertAssembly` 抛）；空 ⇒ 装配齐。 */
  readonly gaps: readonly AssemblyGap[];
}

/** 交接面的命名空间（只有这两类是「装配方必须接通」的；其余不判，理由见上方 A4 段落）。 */
const HANDOFF_NAMESPACES: readonly string[] = ['cache', 'emit'];

/** 条目的命名空间（`cache:x` ⇒ `'cache'`；没有冒号 ⇒ `null`）。 */
function namespaceOf(item: string): string | null {
  const at = item.indexOf(':');
  if (at <= 0) return null;
  return item.slice(0, at);
}

/** `cache:<owner>`／`cache:<owner>.<field>` ⇒ `<owner>`（片区写手＝模块 id）。 */
function cacheOwnerOf(item: string): string {
  const rest = item.slice('cache:'.length);
  const dot = rest.indexOf('.');
  return (dot < 0 ? rest : rest.slice(0, dot)).trim();
}

/** 谁提供这一条（`cache:` 认「片区写手 id」与逐字声明；`emit:` 只认逐字声明）。没有 ⇒ `null`。 */
function providerOfAssembly(modules: readonly AssemblyModuleDecl[], item: string): string | null {
  const declarer = modules.find((module) => module.provides.includes(item));
  if (declarer !== undefined) return declarer.id;
  if (namespaceOf(item) === 'cache') {
    // 片区级 `cache:<owner>`：写手就是 id 为 `<owner>` 的模块（片区只能由它自己写，见 `patch.owner` 校验）。
    // **字段级 `cache:<owner>.<field>` 不认「id 撞上就算」**：模块还在、但没在 provides 里声明这一格
    // ⇒ 消费者照样没人供（A4 负控「删掉一条 provides」必须真红，靠的就是这一条）。
    const rest = item.slice('cache:'.length);
    if (!rest.includes('.')) {
      const writer = modules.find((module) => module.id === rest.trim());
      if (writer !== undefined) return writer.id;
    }
  }
  return null;
}

/**
 * **装配自检**（纯函数：不读盘、不读钟、不抛）。逐条算出缺口，由 `assertAssembly` 决定拒启。
 * 输入只三样：已登记模块的声明面、runner 表、runner 键表（键表由调用方给 `JOB_RUNNER_KEYS`，本函数不自立）。
 */
export function checkAssembly(input: {
  readonly modules: readonly AssemblyModuleDecl[];
  readonly runners: Readonly<Record<string, unknown>>;
  readonly runnerKeys: readonly string[];
}): AssemblyReport {
  const modules = input.modules;
  const gaps: AssemblyGap[] = [];
  const addressedRequires: string[] = [];
  const addressedProvides: string[] = [];
  const unaddressed: { module: string; item: string }[] = [];
  const terminal: { module: string; item: string }[] = [];
  const regionTerminal: { module: string; item: string }[] = [];
  const fieldTerminal: { module: string; item: string }[] = [];

  // ── 第 1 格：requires 有提供者 ─────────────────────────────────────────────────────
  for (const module of modules) {
    for (const item of module.requires) {
      const space = namespaceOf(item);
      if (space === null || !HANDOFF_NAMESPACES.includes(space)) {
        unaddressed.push({ module: module.id, item });
        continue;
      }
      addressedRequires.push(item);
      if (providerOfAssembly(modules, item) === null) {
        gaps.push({
          kind: 'require-unprovided',
          owner: module.id,
          item,
          detail: space === 'cache'
            ? `没有任何已登记模块写片区「${cacheOwnerOf(item)}」，也没人逐字声明提供它`
            : '没有任何已登记模块在 provides 里声明产出它',
        });
      }
    }
  }

  // ── 第 2 格：provides 有人消费（从产出方看同一条边） ──────────────────────────────
  for (const module of modules) {
    for (const item of module.provides) {
      const space = namespaceOf(item);
      if (space === null || !HANDOFF_NAMESPACES.includes(space)) {
        unaddressed.push({ module: module.id, item });
        continue;
      }
      addressedProvides.push(item);
      if (space === 'cache') {
        const owner = cacheOwnerOf(item);
        // 〔H51〕两级读者分开算，**不互相顶替**：
        //   整片区条目 `cache:<owner>`（无 `.`）只认整片区读者；字段条目 `cache:<owner>.<field>` 只认逐字读者。
        const regionItem = !item.slice('cache:'.length).includes('.');
        const exactReaders = modules.filter((other) => other.id !== module.id && other.requires.includes(item));
        const regionReaders = modules.filter((other) => other.id !== module.id && other.requires.includes(`cache:${owner}`));
        const consumed = regionItem ? regionReaders.length > 0 : exactReaders.length > 0;
        if (consumed) continue;
        const row = { module: module.id, item };
        terminal.push(row);
        // 整片区条目：整片区没人读 ⇒ 片区级；字段条目：整片区有读者 ⇒ 字段级，否则仍是片区级。
        if (regionItem || regionReaders.length === 0) regionTerminal.push(row);
        else fieldTerminal.push(row);
        continue;
      }
      const name = item.slice('emit:'.length).trim();
      let carrier: SignalId | null = null;
      try {
        carrier = carrierOfSignal(name);
      } catch {
        carrier = null;
      }
      if (carrier === null) {
        gaps.push({ kind: 'provide-unconsumed', owner: module.id, item, detail: '产出的名字既不是 SIGNAL_IDS 也不是 TRIGGER_SIGNAL_IDS 里的信号 ⇒ 无处可听' });
        continue;
      }
      const listeners = modules.filter((other) => other.carriers.includes(carrier));
      if (listeners.length === 0) {
        gaps.push({ kind: 'provide-unconsumed', owner: module.id, item, detail: `承载信号「${carrier}」上没挂任何模块 ⇒ 排出去没人接` });
      }
    }
  }

  // ── 第 3 格：每个 runner 非空 ─────────────────────────────────────────────────────
  const expected = [...input.runnerKeys];
  const present = expected.filter((key) => typeof input.runners[key] === 'function');
  const missing = expected.filter((key) => input.runners[key] === undefined);
  const notFunction = expected.filter((key) => input.runners[key] !== undefined && typeof input.runners[key] !== 'function');
  const unlisted = Object.keys(input.runners).filter((key) => !expected.includes(key));
  for (const key of missing) {
    gaps.push({ kind: 'runner-empty', owner: key, item: key, detail: '没注入执行体（这个键在 JOB_RUNNER_KEYS 里；缺 ⇒ 该作业到期恒 unrun，永远不跑）' });
  }
  for (const key of notFunction) {
    gaps.push({ kind: 'runner-empty', owner: key, item: key, detail: `给的不是函数（${typeof input.runners[key]}）⇒ 与没给同效` });
  }

  return {
    modules: modules.map((module) => module.id),
    handoff: { requires: addressedRequires, provides: addressedProvides, unaddressed },
    terminal,
    regionTerminal,
    fieldTerminal,
    runners: { expected, present, missing, notFunction, unlisted },
    gaps,
  };
}

/** 读数非空 ⇒ **拒启**并逐条点名（`Error` 一次带全，不逐条抛、不只报第一条）。 */
export function assertAssembly(report: AssemblyReport, where: string): void {
  if (report.gaps.length === 0) return;
  const lines = report.gaps.map((gap) => {
    if (gap.kind === 'require-unprovided') return `  · requires 无提供者：模块「${gap.owner}」要「${gap.item}」——${gap.detail}`;
    if (gap.kind === 'provide-unconsumed') return `  · provides 无人消费：模块「${gap.owner}」产出「${gap.item}」——${gap.detail}`;
    return `  · runner 空：键「${gap.item}」——${gap.detail}`;
  });
  throw new Error(
    `[main] 装配自检不通过：${where} **拒绝启动**（缺 ${String(report.gaps.length)} 项，不是警告）\n${lines.join('\n')}`,
  );
}

/**
 * **造一个接了七单触发器的 main**（`createMain` 原样不动；本函数＝建 main ＋ 登记 ＋ 回交接线表）。
 *
 * 七个模块各自留在他单，这里只按 T1 §7 的注册清单接：`lifecycle`（T2）／`hibernate`（T6）／
 * 世界消息的对话模块 `dialogue`（`R2`：登记在本层，出话体 `triggers.dialogue.compose` 由入口注入）／
 * `self-act`（T5）／入口的 `turn`（T3，用 `options.extra` 给）／`scheduler`（T4）**不进分派表**（口径 0.2：作业由 main 自己跑）。
 * 登记冲突（id 重复）⇒ 由 `main.register` **当场抛**，本层不替它去重。
 */
/**
 * `S2`（`h27`）：**到期结算的挂载形状**。`core/modules/due-settlement.ts:DueSettlement` 满足它
 * （本层只认 `run(now)`，不 import 它的实现，免得 main 与 runner 互相绑死）。
 * 口径：**每个信号处理之前**跑一次；抛错即本次信号不派发（读数在调用方自己的 steps 里）。
 */
export interface DueSettlementHook {
  readonly run: (now: number) => unknown;
}

export function createWiredMain(deps: MainDeps & {
  readonly triggers?: TriggerWiringOptions;
  /**
   * `X2`：`true` ⇒ 建库前先 `assertTriggerWiringKeys`（少传一个键当场抛，不再静默半接线）。
   * 缺省 `false`＝只**如实报**（`wiring().missingTriggerKeys`），理由见上方 `X2` 段落末尾。
   */
  readonly strictTriggers?: boolean;
  /**
   * `S1`：8 段链的挂载选项（**不是** `triggers` 的必填键，键集一字未动）。
   * 缺省＝全挂、无端口注入（需要模型口的两段记 `missing` 并点名，不发明实现）；
   * `omit` **只给判据做负控制**（注销一段 ⇒ 链在下一段／链尾守卫处真报错并点名）。
   */
  readonly turnChain?: TurnChainOptions;
  /**
   * `S2`（`h27`）：**到期结算**——不给 ⇒ 不挂（`h26` P0-1 的旧状态）。
   * 挂了之后 `pump()` **每条信号派发之前**先 `run(now)` 一次（挂载点见 `MainDeps.beforeSignal`）。
   */
  readonly settlement?: DueSettlementHook;
  /**
   * 〔H42·V4〕**`s14.time` 的实现体端口**（心跳档一拍）。给了 ⇒ 登记
   * `core/modules/heartbeat-beat.ts:createHeartbeatBeatSpec`（真跑一拍、整拍有 `seq`、断面经 `main.io` 写回）；
   * 不给 ⇒ 仍登记 `timeStepModule()` 的 `unimplemented` 回执（口径不变，见 `TIME_STEP_MISSING_INPUTS`）。
   * **不是** `triggers` 的必填键：键集（`TRIGGER_WIRING_KEYS`）一字未动，本格只决定「这条信号谁去处理」。
   */
  readonly timeStep?: HeartbeatBeatPorts;
}): WiredMain {
  const main = deps.settlement === undefined
    ? createMain(deps)
    : createMain({
      ...deps,
      beforeSignal: (_signal, now) => {
        // 结算内部自己兜错（`DueSettlement.run` 不抛）；这里不吞不该吞的错：真抛了就按「本次信号不派发」处理。
        // `S3`：**把结算的回报原样交回去**——`pump()` 靠它把五个 runner／两个驱动拆成逐步 trace 行
        // （在此之前这个箭头带花括号，返回值被吞掉，trace 只剩「结算整体一步」）。
        return deps.settlement!.run(now);
      },
    });
  const options = deps.triggers ?? {};
  // `X2`：**先判键集，再建库**——少传即红（仅在显式 strict 时抛；缺省如实记读数）。
  if (deps.strictTriggers === true) assertTriggerWiringKeys(options, 'createWiredMain');
  const missingTriggerKeys = missingTriggerWiringKeys(options);
  const unlistedTriggerKeys = unlistedTriggerWiringKeys(options);
  const specs: TriggerModuleSpec[] = [];
  const notes = new Map<string, string>();
  // 〔TASK-SUPPORT-GAPS·H1〕登记走支持库扩展点（目录 S07＋SUPPORT_BINDINGS）；报告面仍由 specs 现算，不另造第二张表。
  const support = registerSupportEntries(main, SUPPORT_BINDINGS, SUPPORT_ACTIONS, options);
  specs.push(...support.active.map((b) => { notes.set(b.id, b.note ?? ''); return { id: b.module.id, on: [...b.module.on], requires: [...b.module.requires], provides: [...b.module.provides], handle: b.module.handle }; }));
  if (options.hibernate !== false) {
    const config = options.hibernate === undefined ? {} : options.hibernate;
    const module = hibernateModule(config);
    specs.push({ id: module.id, on: [...module.on], requires: [...module.requires], provides: [...module.provides], handle: module.handle });
    notes.set(module.id, `T6：按触发器名监听 app.open／app.close；回溯入睡＋补演＋两条世界提示。注入缝 driftStep=${config.driftStep === undefined ? '未给（补演 wait 段记 undetermined）' : '已给'}／shockJudge=${config.shockJudge === undefined ? '未给（复苏冲击记 undetermined）' : '已给'}。`);
  }
  // `R2`：**世界消息的对话模块**——登记归产品装配（本函数）；出话体由入口注入。
  if (options.dialogue !== false) {
    if (options.dialogue === undefined) {
      throw new Error(`createWiredMain 缺世界消息对话模块的出话体（triggers.dialogue.compose）：${WORLD_REPLY_SIGNAL} 进链后没人出话（要显式关掉请给 triggers.dialogue=false）`);
    }
    const module = worldDialogueModule({ compose: options.dialogue.compose });
    specs.push(module);
    notes.set(module.id, `R2：世界消息的对话模块（on:['${WORLD_REPLY_SIGNAL}']）——入参经 dialogueRequestOf 归一（与 user.said 逐字段同形），交出话体产回应文本并写片区 ${DIALOGUE_MODULE_ID}；不产话、不调模型。`);
  }
  if (options.selfAct !== undefined && options.selfAct !== false) {
    const module = selfActModule(options.selfAct);
    specs.push(module);
    notes.set(module.id, 'T5：app.open 起算冷却（口径 0.7）＋ s7.affection 后判是否开口；开口则 emits intent（折到 turn.open，名字进 payload.event）。');
  }
  // `F2`：**日记的触发＋登记**——缺省挂（`app.open` 上每次都落一条 `kind=diary`；无欠账不写）。
  if (options.diary !== false) {
    const config: DiaryTriggerOptions = options.diary === undefined ? {} : options.diary;
    const module = createDiaryTriggerModule(config);
    specs.push(module);
    const cut = config.dayCut === undefined || config.dayCut === null
      ? '读 app/data/refresh-config.json 的 dayCut（严格读，缺字段即抛）'
      : `注入（offsetHours=${String(config.dayCut.offsetHours)}／splitHour=${String(config.dayCut.splitHour)}）`;
    const writer = config.writeDiary === undefined || config.writeDiary === null
      ? '未注入（欠账只登记不写，理由写进 reason）'
      : '已注入';
    notes.set(module.id, `F2：app.open 上判「日切欠账＋空闲≥3 分钟」→ 补写一天；**无论写没写都往片区 ${DIARY_TRIGGER_MODULE_ID} 落一条 kind=diary**（ok／skipped＋reason）。日切口径=${cut}；写入体=${writer}。`);
  }
  // `S1`：**8 段各自是一个模块**——登记在 `diary` 之后、入口 `turn`（`options.extra`）之前。
  // 分派表因此看得见每一段；`pump()` 的 `processed[].modules` 就是 8 段的真实执行序
  // （`turn` 还在表里，但它不再是 8 段的**唯一**载体：段与段之间只经缓存片区交接）。
  for (const spec of createTurnChainSpecs(deps.turnChain ?? {})) {
    specs.push(spec);
    notes.set(spec.id, spec.id === TURN_CHAIN_GUARD_ID
      ? 'S1：链尾守卫——核对本条信号（user.said）上 8 段的片区记录是否齐全；缺谁报谁（注销任一段必红）。'
      : 'S1：设计 8 段之一（wall／appraisal／emotion／affection／expression／speech／turn-write／memory-write）；只做自己那段，经片区交接；上游缺记录 ⇒ 报上游模块名。');
  }
  for (const extra of options.extra ?? []) {
    specs.push(extra);
    notes.set(extra.id, '入口给的模块（本层只按名字接线，不替它判）。');
  }
  // `X3`（`M11`）：`s14.time` 必须有人在听——**没有实现体也要在场并如实报「本拍没做事」**，不许静默空转。
  // 〔H42·V4〕注入了 `deps.timeStep` 端口 ⇒ 登记的是**实现体**（`heartbeat-beat`：真跑一拍、有 seq、
  //   断面经 `main.io` 写回），**不再**登记 `unimplemented` 回执模块（同一个信号只留一个监听者，不叠两份）。
  {
    const injected = deps.timeStep;
    const module = injected === undefined ? timeStepModule() : createHeartbeatBeatSpec(injected);
    specs.push(module);
    notes.set(module.id, injected === undefined
      ? `X3（M11）：\`s14.time\` 的时间步监听者；**本层无实现体**（缺 ${String(TIME_STEP_MISSING_INPUTS.length)} 类入参）⇒ 每拍落一条 \`status=unimplemented\` 的回执，不静默空转。`
      : 'H42·V4：`s14.time` 的时间步监听者是**实现体**（心跳档一拍：结算 → 判断 → 有 proactive_cross 才开口 → 甲案交付 → 断面经 main.io 写回）；端口由装配注入，整拍在 pump 里跑、有 seq。');
  }
  const registered: TriggerModuleReport[] = [];
  for (const spec of specs) {
    const wired = wireTriggerModule(spec);
    if (!support.active.some((b) => b.module.id === spec.id)) main.register(wired);
    registered.push({ id: spec.id, listens: [...spec.on], carriers: [...wired.on], note: notes.get(spec.id) ?? '' });
  }
  const jobRunners = options.jobRunners ?? {};
  // ── `H33·A4` · **启动自检**：装配缺一格 ⇒ 拒启并点名（不是警告）──────────────────────────
  // 输入只取「已登记模块的声明面 ＋ runner 表 ＋ 键表」三样；键表由 `JOB_RUNNER_KEYS` 现取，不手写第二份。
  // 缺口 ⇒ `assertAssembly` 当场抛（含逐条点名），于是**不完整的装配根本建不起来**。
  const assemblyReport = checkAssembly({
    modules: specs.map((spec, index) => ({
      id: spec.id,
      requires: [...(spec.requires ?? [])],
      provides: [...(spec.provides ?? [])],
      carriers: [...(registered[index]?.carriers ?? [])],
    })),
    runners: jobRunners,
    runnerKeys: JOB_RUNNER_KEYS,
  });
  assertAssembly(assemblyReport, 'createWiredMain');
  // ── 〔H49·U1〕**产出 → 消费者登记自检**：缺消费者／悬空读 ⇒ 同样拒启并点名 ────────────────────
  // 位置：紧挨 `assertAssembly` 之后、**同一次建库、同一处**（不在别处各判一半）。
  // 分工不重叠：`checkAssembly` 判 `cache:`／`emit:` 的片区边（谁交给谁），本判据判**落盘件的读者**
  // （`team/spec-support-graph.md:143` 的 U1 原文：「checkAssembly 只判 requires/provides 有没有人接，
  // **不记落盘件的读者**」）。缺口 ⇒ `assertConsumers` 一次带全并抛（不给 `strict` 开关）。
  assertConsumers(checkConsumers({ artifacts: PRODUCED_ARTIFACTS, readers: ARTIFACT_READERS }).gaps, 'createWiredMain');
  let receipts: JobReceipt[] = [];
  const runCalls = (calls: readonly JobCall[]): readonly JobReceipt[] => {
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
    receipts = [...receipts, ...fresh];
    return fresh;
  };
  const trigger: WiredMain['trigger'] = (name, triggerOptions) => {
    const carrier = carrierOfSignal(name);
    // 〔B-30〕本轮的 `roundAt` 必须先过校验：三条入队口（blank.begin／blank.end／carrier）共用它。
    const roundAtIn = roundAtOf(triggerOptions);
    const payload: Record<string, unknown> = { ...(triggerOptions.payload ?? {}), event: name };
    // ── `T2` → `T6` 的交接面（`lifecycle.ts:LIFECYCLE_WIRING.restartHandoff`）──────────────────────────
    // 「打开前最后在场」只有**在打开那条信号之前**读得到：同一个 pump 里 `lifecycle` 会把 `lastSeenAt` 改写成本刻。
    // 故本层在入队 `app.open` 时先读一片台账，把原值塞进载荷（T6 读 `payload.lastSeenAt`；`prevLastSeenAt` 是权威名）。
    // 台账还没写过 ⇒ 两个键都不给（T6 的口径：`lastSeenAt=null` ⇒ 离线时长无依据，不判入睡）。
    if (name === 'app.open') {
      const prior = readLifecycleState(main.cache.read(LIFECYCLE_MODULE_ID));
      if (payload['prevLastSeenAt'] === undefined) payload['prevLastSeenAt'] = prior.lastSeenAt;
      if (payload['lastSeenAt'] === undefined && prior.lastSeenAt !== null) payload['lastSeenAt'] = prior.lastSeenAt;
      if (payload['lastCloseAt'] === undefined && prior.lastCloseAt !== null) payload['lastCloseAt'] = prior.lastCloseAt;
      if (payload['openId'] === undefined) payload['openId'] = prior.openId;
      // ── 〔B-29 ④〕**空白通知**：`app.open` 入队**之前**，把「上一次在场（t1）」与「此刻（t2）」各发一条
      // `world.blank.begin` / `world.blank.end`（`core/events.ts:84-85` 既有两条，不新造 id）。
      // 两条各自带自己的 `at` 当载荷 ⇒ 下游 `core/catchup/blank.ts:blankGapOf` 只读载荷判时长（#60）。
      // 时刻口径（**本层不读钟**）：t1 ＝ 台账里的 `lastSeenAt`（上面刚读的那一片）；t2 ＝ **调用方给的 `at`**
      // （触发器 `tick()` 那一次读钟的结果，见 `adapters/trigger-wire.ts`）。`at` 没给 或 台账没有历史 ⇒
      // **两条都不发**：没有两个时刻就判不出空白，不拿 0 或此刻顶上去（下游会记 skipped，不静默）。
      // 〔B-30〕两条信号的 `at` 是**它们自己发生的时刻**（begin 是 17 小时前），而 `roundAt` 才是「这一轮跑在
      // 什么时候」——两条入队都带 `roundAt: roundAtIn`，于是 `pump` 的处理时刻仍是「现在」，不判钟回拨。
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
  return {
    ...main,
    trigger,
    wiring: () => ({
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
    }),
    assembly: () => assemblyReport,
    jobs: {
      timer: (input) => {
        const result = schedulerTimer(input);
        return { ...result, receipts: runCalls(result.calls) };
      },
      beat: (input) => {
        const result = schedulerBeat(input);
        return { ...result, receipts: runCalls(result.calls) };
      },
      lastReceipts: () => [...receipts],
    },
  };
}
