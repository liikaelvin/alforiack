/**
 * core/support-catalog.ts —— **main 的支持库目录**（H110：把「main 现在实际在做的动作」显式化）
 *
 * ## 这一件是什么／不是什么
 * - **是**：`app/reports/h47-support-draft.md` 那 54 条动作（S01–S17／P01–P17／L01–L07／V01–V13）的
 *   机器可读形态——数据表＋类型，**编号逐条沿用 h47，不重编号、不合并、不新增**。
 * - **不是**：新设计。本件零调用、零 IO、零副作用；`main.ts` 的调用顺序与判据一字未改。
 *   唯一被 `main.ts` 取用的东西是两张**值恒等**的字面表（见文件末 `SUPPORT_TRIGGER_*`）。
 *
 * ## 位点为什么是文本锚点而不是行号
 * h47 的行号是「读数时点」的快照（h47 记 `main.ts` 2539 行／`3cc9485c…`；现盘 2603 行／`838bb8c8…`），
 * 现在**整批失效**。故每条 `anchor.text` 是 `main.ts` 里的**原样句**（逐字子串），`anchor.line` 只是
 * 记录本件成文时读到的行号，**不作判据**（会随改动漂移）。机检仪器：`app/scripts/h110-support-lib.mjs anchors`。
 *
 * ## `gaps` 一栏
 * 指向 `h47-support-draft.md` §2 的三栏缺口（A＝写了但没实现／B＝实现了但不在目录里／C＝该有但没有）。
 * 它**不新增条目**，只在既有条目上挂一个指认；本件对 A1–A4／B1–B5／C1–C5 共 14 条的挂法是作者判断
 * （h47 原文按「缺什么」写，不按条目编号写），读法见 `app/reports/h110-support-lib.md`。
 *
 * ## 纪律
 * - 只 `import type`（`check-layers` L-R5：值 import `main.ts` 成环即红）；
 * - 不写 `readFileSync`／`Date.now`／`process`；不抛错，只有 `supportEntryById` 查无时抛并点名；
 * - 不碰 `core/index.ts`（不新增再导出）。
 */
import type { MainIoKind } from './main.js'; import { REQUEST_SUPPORT_ACTIONS } from './support-catalog-request.js';

/** 四类动作（`team/spec-main-boundary.md:15-20` 的口径，顺序即该表顺序）。 */
export type SupportClass = 'dispatch' | 'persist' | 'lifecycle' | 'validate';

/** 编号沿用 h47（S01…S17／P01…P17／L01…L07／V01…V13），不重编号。 */
export type SupportId = `S${number}` | `P${number}` | `L${number}` | `V${number}`;

/** 落盘类别的取值域＝`main.ts:MainIoKind`（本件只引用，不改它的口径）。 */
type SupportIoKind = MainIoKind;

/** 位点：`file`＋原样句；`line` 是读数、非判据。 */
export interface SupportAnchor {
  readonly file: string;
  readonly text: string;
  readonly line: number;
}

/** 一条动作。字段与 h47 §1 的列一一对应（「信号/触发 → 调用哪些模块 → 顺序与等待 → 产出落到哪 → 谁消费 → 生命周期 → 校验 → 代码位点」）。 */
export interface SupportEntry {
  readonly id: SupportId;
  readonly class: SupportClass;
  readonly trigger: string;
  readonly calls: readonly string[];
  /** 与 `team/spec-support-graph.md:7` 同一取值：同步／`await`／排队／并行；不自造第五值。 */
  readonly order: 'sync' | 'await' | 'queue' | 'parallel';
  /** `cache:<owner>` / `io:<kind>:<path>` / null（`<kind>` ∈ {@link SupportIoKind}）。 */
  readonly landsAt: string | null;
  readonly consumedBy: readonly string[];
  readonly lifetime: string;
  readonly check: string;
  readonly anchor: SupportAnchor;
  /** 指向 `h47-support-draft.md` §2 的 A／B／C 编号（可选；不新增条目的理由）。 */
  readonly gaps?: readonly string[];
  /** **扩展点白名单**（可选）：只有处理者由 `core/support-dispatch.ts` 按 binding 登记的条目才加；54 条历史动作一律不加。 */
  readonly extensible?: true;
}

const MAIN = 'app/src/core/main.ts';

/** 造一条（只为让下面 54 行短一点；无副作用）。 */
const entry = (row: SupportEntry): SupportEntry => row;

export const SUPPORT_ACTIONS: readonly SupportEntry[] = [...REQUEST_SUPPORT_ACTIONS,
  /* ── 1 调度（S）────────────────────────────────────────────────────────── */
  entry({
    id: 'S01', class: 'dispatch',
    trigger: '任何 main.enqueue(request)',
    calls: ['enqueue'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['pump'],
    lifetime: '泵完即空（内存队列）',
    check: '无',
    anchor: { file: "app/src/core/main-run.ts", text: "function enqueueInto(rt: MainRuntime, request: EnqueueRequest", line: 189 },
  }),
  entry({
    id: 'S02', class: 'dispatch',
    trigger: 'enqueue 里未知信号名',
    calls: ['signalSpecOf'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['调用方（抛在入队前）'],
    lifetime: '—',
    check: '有：缺项即停（带原串，不自动登记）',
    anchor: { file: "app/src/core/main-enqueue.ts", text: "signalSpecOf(request.id); // 未知信号 ⇒ 抛（带原串）；清单外的 id 不自动登记", line: 37 },
  }),
  entry({
    id: 'S03', class: 'dispatch',
    trigger: '每条信号取号',
    calls: ['withFileLock', 'readSeqState', 'writeSeqState'],
    order: 'sync',
    landsAt: 'io:cursor:<seqFile>',
    consumedBy: ['signal.trace.seq', 'steps.jsonl 行'],
    lifetime: '只增不减',
    check: '有：锁内重读发生器（两边取大者）',
    anchor: { file: "app/src/core/main-enqueue.ts", text: "export function takeSeq(rt: MainRuntime, explicit: number | undefined): number {", line: 17 },
  }),
  entry({
    id: 'S04', class: 'dispatch',
    trigger: '入队后入队列入队',
    calls: ['createSignalQueue', 'queue.push'],
    order: 'queue',
    landsAt: null,
    consumedBy: ['pump 的 while (queue.size() > 0)'],
    lifetime: 'shift 出队即消失',
    check: '—',
    anchor: { file: "app/src/core/main-enqueue.ts", text: "queue.push(signal);", line: 42 },
  }),
  entry({
    id: 'S05', class: 'dispatch',
    trigger: '触发器名（app.open 等 7 个）',
    calls: ['carrierOfSignal'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['wireTriggerModule', 'checkAssembly'],
    lifetime: '—',
    check: '有：未知名抛（先判 SIGNAL_IDS 再查折表）',
    anchor: { file: "app/src/core/main-trigger-signals.ts", text: "if (isTriggerSignalId(name)) return TRIGGER_CARRIER[name];", line: 69 },
  }),
  entry({
    id: 'S06', class: 'dispatch',
    trigger: '任何 on[]',
    calls: ['buildDispatch'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['pump 的 listeners'],
    lifetime: 'register 时重建',
    check: '—（由模块自己声明的 on[] 反推，不手写第二份）',
    anchor: { file: "app/src/core/main-dispatch.ts", text: "export function buildDispatch(modules: readonly RegisteredModule[]): Readonly<Record<SignalId, readonly string[]>> {", line: 30 },
  }),
  entry({
    id: 'S07', class: 'dispatch',
    trigger: 'main.register(module)',
    calls: ['assertModule'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['modules[]', 'handlers', 'dispatchText'],
    lifetime: '进程内常驻',
    check: '有：重复 id 抛（先校验后入表）',
    anchor: { file: "app/src/core/main-run.ts", text: "function registerModule(rt: MainRuntime, module: RegisteredModule): void {", line: 181 },
    gaps: ['A2', 'C4'],
    extensible: true,
  }),
  entry({
    id: 'S08', class: 'dispatch',
    trigger: '泵到一条旧号信号',
    calls: ['pump'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['PumpReport.processed（缺这一条）'],
    lifetime: '—',
    check: '有：seq <= cursor.seq 即跳过',
    anchor: { file: "app/src/core/main-pump.ts", text: "if (!background && signal.trace.seq <= rt.cursor.seq) continue;", line: 179 },
  }),
  entry({
    id: 'S09', class: 'dispatch',
    trigger: '每条信号',
    calls: ['roundAt（pump 入口给的本轮时刻）'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['beforeSignal', '各 handle', '落盘条目'],
    lifetime: '本条信号内有效',
    check: '—（main 内 0 读钟：一轮只有一个时刻，来自触发器）',
    anchor: { file: "app/src/core/main-pump.ts", text: "const now = rt.roundAt!;", line: 202 },
  }),
  entry({
    id: 'S10', class: 'dispatch',
    trigger: '派发前',
    calls: ['deps.beforeSignal', 'DueSettlement.run', 'settlementStepRows'],
    order: 'await',
    landsAt: null,
    consumedBy: ['settlementStepRows 拆行入 steps.jsonl'],
    lifetime: '—',
    check: '有：抛即停（本条不派发）',
    anchor: { file: "app/src/core/main-pump.ts", text: "hookOut = await rt.deps.beforeSignal(signal, now);", line: 252 },
  }),
  entry({
    id: 'S11', class: 'dispatch',
    trigger: "lane==='cloud' && gate.cloud==='parallel'",
    calls: ['Promise.all', 'handlers'],
    order: 'parallel',
    landsAt: 'cache:<owner>',
    consumedBy: ['handled[]'],
    lifetime: '—',
    check: '有：任一抛 ⇒ 整条 error',
    anchor: { file: "app/src/core/main-pump.ts", text: "if (signal.lane === 'cloud' && rt.gate.cloud === 'parallel') {", line: 281 },
  }),
  entry({
    id: 'S12', class: 'dispatch',
    trigger: '本地道（缺省）',
    calls: ['handlers', 'readOutput', 'writers.drain'],
    order: 'await',
    landsAt: 'cache:<owner>',
    consumedBy: ['下一段（读得到上一段）'],
    lifetime: '—',
    check: '有：段抛即停',
    anchor: { file: "app/src/core/main-pump.ts", text: "for (const id of sr.listeners) {", line: 301 },
    gaps: ['B4'],
  }),
  entry({
    id: 'S13', class: 'dispatch',
    trigger: '模块产出 emits',
    calls: ['enqueue'],
    order: 'queue',
    landsAt: null,
    consumedBy: ['下一轮 pump'],
    lifetime: '本条处理完、游标 drain 之后才追加到队尾',
    check: '有：清单外 emit 抛（V05）',
    anchor: { file: "app/src/core/main-pump.ts", text: "const emitRequest = { id: emit.id, trigger: emit.trigger ?? `emit:${moduleId}`, roundAt: now", line: 354 },
  }),
  entry({
    id: 'S14', class: 'dispatch',
    trigger: 'main.jobs.timer(input)／jobs.beat(input)',
    calls: ['schedulerTimer', 'schedulerBeat', 'runCalls'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['receipts', 'lastReceipts()'],
    lifetime: '—',
    check: '有：没注入执行体记 unrun（不假装跑过）',
    anchor: { file: "app/src/core/main-wired.ts", text: "const result = schedulerTimer(input);", line: 181 },
    gaps: ['A3'],
  }),
  entry({
    id: 'S15', class: 'dispatch',
    trigger: "trigger('app.open')",
    calls: ['readLifecycleState', 'main.cache.read'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['hibernate 模块（payload.prevLastSeenAt 等）'],
    lifetime: '—',
    check: '有：台账没写过就不给键（不编离线时长）',
    anchor: { file: "app/src/core/main-wired.ts", text: "const prior = readLifecycleState(main.cache.read(LIFECYCLE_MODULE_ID));", line: 150 },
    gaps: ['B5'],
  }),
  entry({
    id: 'S16', class: 'dispatch',
    trigger: '登记 s14.time 的监听者',
    calls: ['createHeartbeatBeatSpec', 'timeStepModule'],
    order: 'sync',
    landsAt: 'cache:s14.time',
    consumedBy: ['wiring()'],
    lifetime: '—',
    check: '有：缺端口就如实记 unimplemented 回执',
    anchor: { file: "app/src/core/main-wired-register.ts", text: "const module = injected === undefined ? timeStepModule() : glue.createHeartbeatBeatSpec(injected);", line: 111 },
    gaps: ['A1'],
  }),
  entry({
    id: 'S17', class: 'dispatch',
    trigger: '建库',
    calls: ['createTurnChainSpecs'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['各段片区', '链尾守卫'],
    lifetime: '—',
    check: '有：守卫核对 8 段片区齐全（turn-chain.ts:367）',
    anchor: { file: "app/src/core/main-wired-register.ts", text: "for (const spec of glue.createTurnChainSpecs(deps.turnChain ?? {})) {", line: 89 },
    gaps: ['C3'],
  }),

  /* ── 2 落盘（P）────────────────────────────────────────────────────────── */
  entry({
    id: 'P01', class: 'persist',
    trigger: '任何文本落盘',
    calls: ['writeTextAtomic'],
    order: 'sync',
    landsAt: 'io:<kind>:<path>',
    consumedBy: ['io.entries()'],
    lifetime: '.tmp 失败即删',
    check: '有：写后不一致即抛（V08）',
    anchor: { file: "app/src/core/main-io-atomic.ts", text: "export function writeTextAtomic(file: string, text: string): number {", line: 22 },
  }),
  entry({
    id: 'P02', class: 'persist',
    trigger: '父目录不存在',
    calls: ['mkdirSync'],
    order: 'sync',
    landsAt: 'io:<kind>:<父目录>',
    consumedBy: ['写实现'],
    lifetime: '永不删目录',
    check: '—',
    anchor: { file: "app/src/core/main-io-atomic.ts", text: "if (parent !== '' && !existsSync(parent)) mkdirSync(parent, { recursive: true });", line: 24 },
  }),
  entry({
    id: 'P03', class: 'persist',
    trigger: '追加一行',
    calls: ['appendLineAtomic', 'writeTextAtomic'],
    order: 'sync',
    landsAt: 'io:step:<root>/steps.jsonl',
    consumedBy: ['steps.jsonl', '倒流证据'],
    lifetime: '只增',
    check: '单写手 ⇒ 不并发追加',
    anchor: { file: "app/src/core/main-io-atomic.ts", text: "function appendLineAtomic(file: string, line: string): number {", line: 39 },
  }),
  entry({
    id: 'P04', class: 'persist',
    trigger: '追加原文（带自己的换行）',
    calls: ['appendRawAtomic'],
    order: 'sync',
    landsAt: 'io:<kind>:<path>',
    consumedBy: ['潜意识两份日志', 'time-trace.jsonl'],
    lifetime: '只增',
    check: '—（不补换行）',
    anchor: { file: "app/src/core/main-io-atomic.ts", text: "function appendRawAtomic(file: string, text: string): number {", line: 49 },
  }),
  entry({
    id: 'P05', class: 'persist',
    trigger: 'io.writeState／appendStep／writeDiary*／writeTurn',
    calls: ['enqueueIo'],
    order: 'queue',
    landsAt: null,
    consumedBy: ['drainIo()'],
    lifetime: '出错时整队丢弃（L05）',
    check: '—（只入队、不落盘、同步返回）',
    anchor: { file: "app/src/core/main-io-build.ts", text: "export function enqueueIo(state: MainIoState, job: () => MainIoReceipt): void {", line: 65 },
  }),
  entry({
    id: 'P06', class: 'persist',
    trigger: 'drainIo()',
    calls: ['drainIo'],
    order: 'sync',
    landsAt: 'io:<kind>:<path>',
    consumedBy: ['ioEntries'],
    lifetime: '—',
    check: '有：某件抛 ⇒ 后面不再写、原样上抛',
    anchor: { file: "app/src/core/main-io-build.ts", text: "export function drainIo(state: MainIoState): readonly MainIoReceipt[] {", line: 70 },
  }),
  entry({
    id: 'P07', class: 'persist',
    trigger: '结算账本',
    calls: ['ioWrite'],
    order: 'queue',
    landsAt: 'io:state:<root>/state.json',
    consumedBy: ['due-settlement 一类读者'],
    lifetime: '覆盖写，不清理',
    check: '—',
    anchor: { file: "app/src/core/main-io-build.ts", text: "enqueueIo(state, () => ioWrite(state, 'state', `${root}/state.json`, jsonText(value)));", line: 131 },
  }),
  entry({
    id: 'P08', class: 'persist',
    trigger: '逐步 trace',
    calls: ['ioWrite', 'appendLineAtomic'],
    order: 'queue',
    landsAt: 'io:step:<root>/steps.jsonl',
    consumedBy: ['判据', '报告'],
    lifetime: '追加，无保留期',
    check: '—',
    anchor: { file: "app/src/core/main-io-build.ts", text: "const written = appendShardedLine(file, JSON.stringify(row), { day: shardDayOf(host) });", line: 137 },
    gaps: ['C5'],
  }),
  entry({
    id: 'P09', class: 'persist',
    trigger: '日记账本',
    calls: ['ioWrite'],
    order: 'queue',
    landsAt: 'io:diary:<root>/diary/<day>.json',
    consumedBy: ['main.io.writeDiaryLedger 的注入方'],
    lifetime: '覆盖写',
    check: '—',
    anchor: { file: "app/src/core/main-io-build.ts", text: "enqueueIo(state, () => ioWrite(state, 'diary', `${dir}/${day}.json`, jsonText(value)));", line: 143 },
  }),
  entry({
    id: 'P10', class: 'persist',
    trigger: '日记正文',
    calls: ['ioWrite'],
    order: 'queue',
    landsAt: 'io:diary:<diaryDir>/<day>.md',
    consumedBy: ['core/memory/diary-write.ts'],
    lifetime: '覆盖写',
    check: '—（末尾补换行）',
    anchor: { file: "app/src/core/main-io-build.ts", text: "enqueueIo(state, () => ioWrite(state, 'diary', `${dir}/${day}.md`, text.endsWith('\\n') ? text : `${text}\\n`));", line: 147 },
  }),
  entry({
    id: 'P11', class: 'persist',
    trigger: '轮档',
    calls: ['ioWrite'],
    order: 'queue',
    landsAt: 'io:turn:<turnsDir>/<turn>.json',
    consumedBy: ['adapters/ui-api-wired.ts'],
    lifetime: '无删除路径',
    check: 'turn 编号由调用方给',
    anchor: { file: "app/src/core/main-io-build.ts", text: "enqueueIo(state, () => ioWrite(state, 'turn', `${dir}/${String(turn)}.json`, jsonText(value)));", line: 151 },
  }),
  entry({
    id: 'P12', class: 'persist',
    trigger: 'io.writeText(kind,path,text,mode)',
    calls: ['writeTextAtomic', 'appendRawAtomic'],
    order: 'sync',
    landsAt: 'io:<kind>:<注入写链给的路径>',
    consumedBy: ['断面', '潜意识层'],
    lifetime: '—（同步口：不排队、当场写、当场回执）',
    check: '有：空路径抛（V09）',
    anchor: { file: "app/src/core/main-io-build.ts", text: "const chars = mode === 'append' ? appendRawAtomic(path, text) : writeTextAtomic(path, text);", line: 115 },
  }),
  entry({
    id: 'P13', class: 'persist',
    trigger: '片区 patch',
    calls: ['createWriteQueue', 'cache.write'],
    order: 'await',
    landsAt: 'cache:<owner>',
    consumedBy: ['下一段', '下一轮'],
    lifetime: '—',
    check: '有：越界写同步抛（V06）',
    anchor: { file: "app/src/core/main-write-queue.ts", text: "export function createWriteQueue(cache: CachePort): WriteQueue {", line: 32 },
  }),
  entry({
    id: 'P14', class: 'persist',
    trigger: '游标前移',
    calls: ['withFileLock', 'writeCursor'],
    order: 'queue',
    landsAt: 'io:cursor:<cursorFile>',
    consumedBy: ['重启', '别的进程'],
    lifetime: '只前移',
    check: '有：跨进程锁，持有即抛',
    anchor: { file: "app/src/core/main-pump.ts", text: "withFileLock(rt.cursorFile, () => { writeCursor(written, rt.cursorFile); });", line: 123 },
  }),
  entry({
    id: 'P15', class: 'persist',
    trigger: '时间贯穿',
    calls: ['sealTimeTrace'],
    order: 'sync',
    landsAt: 'io:step:<游标同目录>/time-trace.jsonl',
    consumedBy: ['世界层现读现算'],
    lifetime: '只增',
    check: '有：写不成 ⇒ 本条 error、游标不前移',
    anchor: { file: "app/src/core/main-pump.ts", text: "const sealed = sealTimeTrace({", line: 319 },
  }),
  entry({
    id: 'P16', class: 'persist',
    trigger: '任何 io.write*',
    calls: ['artifactsNow'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['五类写口'],
    lifetime: '—（用时就取，不缓存）',
    check: '有：缺一格当场抛并点名',
    anchor: { file: "app/src/core/main-io-build.ts", text: "function artifactsNow(host: MainIoHost): MainArtifacts {", line: 34 },
  }),
  entry({
    id: 'P17', class: 'persist',
    trigger: '每条信号造缓存切片',
    calls: ['handlerCacheOf'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['各模块 handle'],
    lifetime: '本条信号内',
    check: '有：模块拿不到写口',
    anchor: { file: "app/src/core/main-contract.ts", text: "export function handlerCacheOf(cache: CachePort): CacheReadPort {", line: 86 },
    gaps: ['B1'],
  }),

  /* ── 3 生命周期（L）────────────────────────────────────────────────────── */
  entry({
    id: 'L01', class: 'lifecycle',
    trigger: '每条信号落盘后',
    calls: ['sweepAfter'],
    order: 'sync',
    landsAt: 'cache:<cacheRoot 过期片区>',
    consumedBy: ['PumpReport.sweeps'],
    lifetime: '清过期（端口优先，端口不会就本件自扫）',
    check: '有：读数形状不对记 null（不假装清了）',
    anchor: { file: "app/src/core/main-pump.ts", text: "rt.lastSweep = sweepAfter(rt, seq, now, sr.wroteOwners);", line: 233 },
    gaps: ['C1'],
  }),
  entry({
    id: 'L02', class: 'lifecycle',
    trigger: 'advanceCursor(signal)',
    calls: ['readCursor', 'cursorAfter'],
    order: 'sync',
    landsAt: 'io:cursor:<cursorFile>',
    consumedBy: ['重启判据'],
    lifetime: '只前移',
    check: '—（盘上更远就采纳盘上的）',
    anchor: { file: "app/src/core/main-pump.ts", text: "function advanceCursor(rt: MainRuntime, signal: Signal): boolean {", line: 98 },
  }),
  entry({
    id: 'L03', class: 'lifecycle',
    trigger: '信号 at 早于盘上游标 at',
    calls: ['enqueueIo', 'appendLineAtomic'],
    order: 'queue',
    landsAt: 'io:cursor-rollback:<同目录>/cursor-at-rollback.jsonl',
    consumedBy: ['判据④', 'PumpReport.cursorRollbacks'],
    lifetime: '只增',
    check: '有：倒流不生效且留证',
    anchor: { file: "app/src/core/main-pump.ts", text: "enqueueIo(rt.ioState, () => ({ kind: 'cursor-rollback', path: rt.cursorRollbackFile, chars: appendLineAtomic(rt.cursorRollbackFile, line), seq: signal.trace.seq }));", line: 120 },
    gaps: ['B2'],
  }),
  entry({
    id: 'L04', class: 'lifecycle',
    trigger: 'pump 退出',
    calls: ['pump 的 finally'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['ioEntries[].seq'],
    lifetime: '—（退出后 ioSeq=null，之后的写活不冒用最后一条信号的号）',
    check: '—',
    anchor: { file: "app/src/core/main-pump.ts", text: "rt.ioState.seq = null;", line: 195 },
  }),
  entry({
    id: 'L05', class: 'lifecycle',
    trigger: '本条信号出事',
    calls: ['ioQueue.length = 0'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['error 原文里的「丢弃 N 件」'],
    lifetime: '立即丢（不留到下一轮）',
    check: '有：丢弃并记数',
    anchor: { file: "app/src/core/main-pump.ts", text: "const dropped = rt.ioState.queue.length;", line: 186 },
  }),
  entry({
    id: 'L06', class: 'lifecycle',
    trigger: '过期判据',
    calls: ['deps.cacheMaxAge', 'CACHE_MAX_AGE_SECONDS'],
    order: 'sync',
    landsAt: 'cache:<cacheRoot>',
    consumedBy: ['storage() 读数'],
    lifetime: '保留期只有片区这一档',
    check: '—',
    anchor: { file: "app/src/core/main-run.ts", text: "const selfMaxAge = deps.cacheMaxAge ?? CACHE_MAX_AGE_SECONDS;", line: 72 },
  }),
  entry({
    id: 'L07', class: 'lifecycle',
    trigger: '本轮已有片区落盘后出错',
    calls: ['landedOwners', 'report'],
    order: 'sync',
    landsAt: '已写文件',
    consumedBy: ['PumpReport.error'],
    lifetime: '—（不回滚，只点名「本轮已落盘 N 个片区」）',
    check: '—',
    anchor: { file: "app/src/core/main-pump.ts", text: "const landedText = run.landedOwners.length === 0", line: 189 },
    gaps: ['B3', 'C2'],
  }),

  /* ── 4 校验（V）────────────────────────────────────────────────────────── */
  entry({
    id: 'V01', class: 'validate',
    trigger: '构造 createMain 取注入格',
    calls: ['requireInjected'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['createMain 各注入点'],
    lifetime: '—',
    check: '有：缺即抛并点名叫停（不读配置文件、不拼默认值）',
    anchor: { file: "app/src/core/main-errors.ts", text: "function requireInjected<T>(value: T | null | undefined, field: string): T {", line: 22 },
    gaps: ['A4'],
  }),
  entry({
    id: 'V02', class: 'validate',
    trigger: 'gate 值域',
    calls: ['createMain'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['createMain'],
    lifetime: '—',
    check: "有：gate.local 只有 'serial' 一档，否则抛",
    anchor: { file: "app/src/core/main-run.ts", text: "if (gate.local !== 'serial') throw new Error(`阻塞门的本地道只有 'serial' 一档：${String(gate.local)}`);", line: 57 },
  }),
  entry({
    id: 'V03', class: 'validate',
    trigger: 'register(module)',
    calls: ['assertModule'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['register'],
    lifetime: '—',
    check: '有：id 非空／on[] 非空且在清单／requires|provides 无空项／有 handle',
    anchor: { file: "app/src/core/main-dispatch.ts", text: "function assertModule(module: RegisteredModule): void {", line: 12 },
  }),
  entry({
    id: 'V04', class: 'validate',
    trigger: 'handle 产出',
    calls: ['readOutput'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['pump 的写队列入队'],
    lifetime: '—',
    check: '有：只能写自己片区，越界 patch 抛',
    anchor: { file: "app/src/core/main-dispatch.ts", text: "if (item.owner !== moduleId) throw new Error(`越界 patch：模块「${moduleId}」只能写自己的片区，实际写了「${item.owner}」（不代写、不转手）`);", line: 52 },
  }),
  entry({
    id: 'V05', class: 'validate',
    trigger: 'emits 项',
    calls: ['readOutput', 'isSignalId'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['enqueueEmits'],
    lifetime: '—',
    check: '有：清单外信号抛（不自动登记）',
    anchor: { file: "app/src/core/main-dispatch.ts", text: "if (!isSignalId(emit.id)) throw new Error(`模块「${moduleId}」试图排一条清单外的信号「${emit.id}」（不自动登记）`);", line: 60 },
  }),
  entry({
    id: 'V06', class: 'validate',
    trigger: '写队列 enqueue',
    calls: ['createWriteQueue'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['enqueuePatches'],
    lifetime: '—',
    check: '有：owner !== moduleId 同步抛',
    anchor: { file: "app/src/core/main-write-queue.ts", text: "if (job.owner !== job.moduleId) {", line: 37 },
  }),
  entry({
    id: 'V07', class: 'validate',
    trigger: 'pump({maxSteps})',
    calls: ['pump'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['pump'],
    lifetime: '—',
    check: '有：必须正整数，否则抛',
    anchor: { file: "app/src/core/main-pump.ts", text: "if (maxSteps !== undefined && (!Number.isInteger(maxSteps) || maxSteps <= 0)) throw new Error(", line: 171 },
  }),
  entry({
    id: 'V08', class: 'validate',
    trigger: '原子写完成',
    calls: ['writeTextAtomic'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['writeTextAtomic'],
    lifetime: '—',
    check: '有：回读逐字不一致即抛',
    anchor: { file: "app/src/core/main-io-atomic.ts", text: "if (back !== text) throw new Error(`[main] 写后校验不一致（${file}）：落盘 ${String(back.length)} 字符", line: 34 },
  }),
  entry({
    id: 'V09', class: 'validate',
    trigger: 'io.writeText 收到空路径',
    calls: ['io.writeText'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['调用方'],
    lifetime: '—',
    check: '有：抛 MissingMainInjectionError，半步不写',
    anchor: { file: "app/src/core/main-io-build.ts", text: "if (typeof path !== 'string' || path === '') {", line: 100 },
  }),
  entry({
    id: 'V10', class: 'validate',
    trigger: '建 createWiredMain',
    calls: ['assertTriggerWiringKeys'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['createWiredMain'],
    lifetime: '—',
    check: '有：仅 strictTriggers===true 时先判键集再建库，七键缺一即点名',
    anchor: { file: "app/src/core/main-wired.ts", text: "if (deps.strictTriggers === true) assertTriggerWiringKeys(options, 'createWiredMain');", line: 65 },
  }),
  entry({
    id: 'V11', class: 'validate',
    trigger: '装配自检 checkAssembly',
    calls: ['checkAssembly'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['assertAssembly'],
    lifetime: '—',
    check: '有：requires 无提供者／provides 无人消费／runner 空 ⇒ 拒绝启动',
    anchor: { file: "app/src/core/main-wired.ts", text: "return checkAssembly({", line: 102 },
  }),
  entry({
    id: 'V12', class: 'validate',
    trigger: 'createWiredMain 拿到 assemblyReport',
    calls: ['assertAssembly'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['createWiredMain 的返回'],
    lifetime: '—',
    check: '有：拒启发生在返回之前，一次带全',
    anchor: { file: "app/src/core/main-wired.ts", text: "assertAssembly(assemblyReport, 'createWiredMain');", line: 72 },
  }),
  entry({
    id: 'V13', class: 'validate',
    trigger: '对话链 emit',
    calls: ['assertDialogueEmit', 'dialogueRequestOf'],
    order: 'sync',
    landsAt: null,
    consumedBy: ['wireTriggerModule'],
    lifetime: '—',
    check: '有：缺正文／缺「谁说的」当场抛（入队前）',
    anchor: { file: "app/src/core/main-dialogue.ts", text: "function assertDialogueEmit(moduleId: string, emit: EmitRequest): void {", line: 83 },
  }),
];

export const SUPPORT_CLASSES: readonly SupportClass[] = ['dispatch', 'persist', 'lifecycle', 'validate'];

const countOf = (c: SupportClass): number => SUPPORT_ACTIONS.filter((row) => row.class === c).length;

/** 条目计数（四类＋总数；由表本身现算，不手写第二份）。 */
export const SUPPORT_ENTRY_COUNT: { readonly dispatch: number; readonly persist: number; readonly lifecycle: number; readonly validate: number; readonly total: number } = {
  dispatch: countOf('dispatch'),
  persist: countOf('persist'),
  lifecycle: countOf('lifecycle'),
  validate: countOf('validate'),
  total: SUPPORT_ACTIONS.length,
};

/** 取某一类的条目（纯函数，不抛；未知类给空表）。 */
export function supportEntriesOf(c: SupportClass): readonly SupportEntry[] {
  return SUPPORT_ACTIONS.filter((row) => row.class === c);
}

/** 按编号取一条；**查无 ⇒ 抛并点名**（不返回 undefined，不猜）。 */
export function supportEntryById(id: string): SupportEntry {
  const hit = SUPPORT_ACTIONS.find((row) => row.id === id);
  if (hit === undefined) {
    throw new Error(`支持库目录里没有编号「${id}」（编号沿用 h47：S01–S17／P01–P17／L01–L07／V01–V13；不自动登记）`);
  }
  return hit;
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * 执行层取用的两张**值恒等**字面表（`main.ts` 从这里取，值逐字不变）
 *
 * 为什么只有这两张：它们是 `main.ts` 里唯一「纯字面、无逻辑、可整表搬走且值恒等」的表
 * （`TRIGGER_SIGNAL_IDS` 7 条／`TRIGGER_WIRING_KEYS` 7 键）；其余动作是调用点，搬它＝重排调用序，
 * 与本单「不改行为」相冲突（见 `PLAN-run-mw30tare-73wp.md` §2 Q1／§5 D3）。
 * `main.ts` 侧仍是 `as const` 同名导出，类型链（`TriggerSignalId`／`TriggerWiringKey`）一字未动。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 触发器信号清单（7 条；对应 `SUPPORT_ACTIONS` 的 S05／V10 那一族动作的取值域）。 */
export const SUPPORT_TRIGGER_SIGNAL_IDS = [
  'app.open',
  'app.close',
  'user.said',
  'agent.said',
  'plugin.said',
  'world.said',
  'intent',
] as const;

/** `triggers` 的必填键清单（7 键；**顺序即报告顺序**）。 */
export const SUPPORT_TRIGGER_WIRING_KEYS = ['lifecycle', 'hibernate', 'dialogue', 'selfAct', 'diary', 'extra', 'jobRunners'] as const;
