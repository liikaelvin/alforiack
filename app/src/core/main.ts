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

/**
 * ## 拆件后的本件职责（`TASK-STRUCTURE-SUPPORT-20261206` 批次二第 5 项）
 *
 * 本件＝**汇总出口**：按职责把原 3137 行拆成同目录的 `main-*.ts`，这里只留
 * 1. **模块层职能的两个值转交**：`main.ts` 是唯一允许值 import `core/modules/**` 的文件（`check-layers` 的 L-R4）；
 * 2. **对外契约**：把拆出的名字按原样 re-export（`createMain`／`createWiredMain`／类型／`CURSOR_*`／`SEQ_*`／
 *    `TRIGGER_*`／`JOB_*`／`STUB_MODULES`／`assertAssembly` 相关……一个不少、一个不多）；
 * 3. **`JOB_RUNNER_KEYS`／`createWiredMain` 的装配入口**（它们要把模块层函数交给 `main-wired.ts`）。
 *
 * 职责分件（每件头部一句话写职责）：
 * - `main-contract`／`main-write-queue`／`main-cursor`／`main-seq`／`main-errors`／`main-shared`：契约、单写队列、游标、号发生器、抛错；
 * - `main-io-types`／`main-io-atomic`／`main-io-build`：落盘口的类型面、原子写、`MainIo` 装配；
 * - `main-types`／`main-request-types`／`main-deps`：读数类型面、请求类型面、注入面；
 * - `main-dispatch`：登记校验／分派表／产出校验／清理读数；
 * - `main-runtime`／`main-run`／`main-enqueue`／`main-pump`／`main-requests`：运行态、总装、入队领号、泵本体、请求队列；
 * - `main-stubs`／`main-trigger-*`／`main-dialogue*`／`main-self-act`／`main-time-step`／`main-assembly`：空桩、触发器接线、对话、自主行动、时间步、装配自检；
 * - `main-wired`／`main-wired-register`：`createWiredMain` 的编排与登记清单。
 *
 * **行为未改**：分派序、`processed[]` 形状、游标／序号／原子写、`wiring()`／`assembly()` 读数、
 * `beforeSignal`／`enqueue`／`jobRunners` 语义都按原实现逐句搬；`createWiredMain` 里支持库扩展点那 4 行一字未改。
 */
import { createTurnChainSpecs, TURN_CHAIN_GUARD_ID } from './modules/turn-chain.js';
import { createHeartbeatBeatSpec } from './modules/heartbeat-beat.js';
import { SETTLEMENT_RUNNER_IDS } from './modules/due-settlement.js';
import { JOB_IDS } from './scheduler.js';
import { createWiredMainImpl, type WiredMainDeps } from './main-wired.js';
import type { JobRunnerKey } from './main-job-types.js';
import type { WiredMain } from './main-trigger-types.js';

/* ── 对外契约：以下名字与原 `main.ts` 逐一对应（拆件后只换文件，不改名字） ───────────────────── */

export type {
  CachePort,
  Patch,
  EmitRequest,
  CacheReadPort,
  HandlerContext,
  HandlerOutput,
  Handler,
  ModuleContract,
  RegisteredModule,
} from './main-contract.js';
export { handlerCacheOf } from './main-contract.js';

export type { WriteJob, WriteQueue } from './main-write-queue.js';
export { createWriteQueue } from './main-write-queue.js';

export {
  CURSOR_SCHEMA,
  CURSOR_FILE,
  INITIAL_CURSOR,
  CURSOR_ROLLBACK_FILE_NAME,
  readCursor,
  writeCursor,
  cursorAfter,
} from './main-cursor.js';
export type { Cursor, CursorAtRollback } from './main-cursor.js';

export { SEQ_SCHEMA, SEQ_FILE_NAME, readSeqState, writeSeqState } from './main-seq.js';
export type { SeqState } from './main-seq.js';

export {
  MissingMainInjectionError,
  MissingRoundAtError,
  roundAtOf,
  roundAtOfEnqueue,
} from './main-errors.js';

export type { MainArtifacts, MainIoPaths, MainIoKind, MainIoReceipt, MainIo } from './main-io-types.js';

export { GATE_DEFAULT } from './main-types.js';
export type { GatePolicy, ProcessedSignal, PumpReport, SweepReceipt, TimeTraceReceipt, PumpOptions, Main } from './main-types.js';

export type {
  MainRequestSignal,
  MainRequest,
  MainRequestSignalReceipt,
  MainRequestReceipt,
  RequestPumpReport,
  RequestQueueInjection,
} from './main-request-types.js';

export type { MainDeps } from './main-deps.js';

export { createMain } from './main-run.js';

export { stubModule, STUB_MODULES } from './main-stubs.js';

export {
  TRIGGER_SIGNAL_IDS,
  isTriggerSignalId,
  TRIGGER_CARRIER,
  carrierOfSignal,
  triggerNameOf,
} from './main-trigger-signals.js';
export type { TriggerSignalId } from './main-trigger-signals.js';

export { DIALOGUE_EVENTS, isDialogueEvent, dialogueRequestOf } from './main-dialogue.js';
export type { DialogueEvent, DialogueRequest } from './main-dialogue.js';

export type {
  TriggerModuleSpec,
  TriggerModuleReport,
  TriggerWiringReport,
  WiredMain,
} from './main-trigger-types.js';

export type { JobReceipt, JobRunner, JobRunnerKey } from './main-job-types.js';

export {
  TRIGGER_WIRING_KEYS,
  missingTriggerWiringKeys,
  unlistedTriggerWiringKeys,
  assertTriggerWiringKeys,
} from './main-trigger-options.js';
export type { TriggerWiringOptions, TriggerWiringKey } from './main-trigger-options.js';

export { SELF_ACT_MODULE_ID } from './main-self-act.js';

export { DIALOGUE_MODULE_ID } from './main-dialogue-module.js';
export type { DialogueReply, DialogueCompose } from './main-dialogue-module.js';

export { TIME_STEP_MODULE_ID, TIME_STEP_MISSING_INPUTS } from './main-time-step.js';

export { checkAssembly, assertAssembly } from './main-assembly.js';
export type { AssemblyGap, AssemblyModuleDecl, AssemblyRunnerReadout, AssemblyReport } from './main-assembly.js';

export type { DueSettlementHook } from './main-wired.js';

/**
 * `jobRunners` 的**全部合法键**（顺序＝报告顺序：调度器四件在前、到期结算五件在后）。
 * 核验方按这张表核「注册了哪几个键」——表由两份清单拼成，不手写第二份。
 * 〔拆件〕值仍在 `main.ts`：这是唯一允许值 import `core/modules/**` 的文件。
 */
export const JOB_RUNNER_KEYS: readonly JobRunnerKey[] = [...JOB_IDS, ...SETTLEMENT_RUNNER_IDS];

/**
 * 造一个接了七单触发器的 main（`createMain` 原样不动；实现见 `main-wired.ts`，本函数只转交
 * 模块层职能：8 段链、心跳实现体与 runner 键表）。
 */
export function createWiredMain(deps: WiredMainDeps): WiredMain {
  return createWiredMainImpl(deps, {
    createTurnChainSpecs,
    createHeartbeatBeatSpec,
    turnChainGuardId: TURN_CHAIN_GUARD_ID,
    runnerKeys: JOB_RUNNER_KEYS,
  });
}
