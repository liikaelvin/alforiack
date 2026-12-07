# 团队规格：支持库装配图（谁接谁／谁等谁／产出给谁）

- **标级**：**团队构造 · 文档未载 · 由代码清点；非规格、非裁定**。与 `team/spec-main-boundary.md` 冲突时以该件为准，冲突项上报 Lead（本单不裁定）。
- **来源**：只读清点 8 件源码（未跑起 main，运行态一律不声称）；动作编号沿用 `app/reports/h47-support-draft.md` 的 S／P／L／V 体系，本文**不重编号、不复述**其正文，只在边里注「见 H47 S10」这类指认。
- **指纹（16 位 sha256／行数，读取时点＝本单成文前一次）**：`main.ts` 3cc9485c8c9e2200／2539；`ui-api-wired.ts` edf78750fbabf316／1349；`ui-api.ts` 74b2b11c640825a5／868；`cli/main.ts` 238f01aa357c3cb4／579；`turn-chain.ts` 99a854ab2e53331e／406；`turn-segment-bodies.ts` ad33cb5364866c66／344；`events.ts` 83878140f7de57ca／232；`refresh.ts` 5404f8b530a6528e／182。
- **引文口径**：每条带 `文件:行` ＋ 原样句；正文引文与 `_tmp/h48/graph/citations.json` **同源**（都由 `_tmp/h48/graph/build.mjs` 从 `spec.json` 抽取）。
- **节点命名**：`N`＝执行层内环（`createMain`），`A`＝装配外环（`createWiredMain` 与入口桥），`K`＝校验点。「等不等」只取四值：**同步／`await`／排队／并行**。

## §1 节点

| id | 职责 | 输入 → 输出 | 读哪个片区／文件 | 写哪个 | 证据（`文件:行`｜原样句） |
|---|---|---|---|---|---|
| N01 | 入队口：一次外部请求变一条信号，同步返回 | `EnqueueRequest` → `Signal` | 内存游标 `cursor.seq` | 内存队列（不落盘） | `main.ts:1164`｜const enqueue = (request: EnqueueRequest): Signal => { |
| N02 | 查信号清单：未知名当场抛，不自动登记 | 信号名字符串 → `SignalSpec` | `SIGNAL_IDS` 清单 | 无 | `main.ts:1165`｜signalSpecOf(request.id); // 未知信号 ⇒ 抛（带原串）；清单外的 id 不自动登记 |
| N03 | 取号（身份证）：锁内先落盘再发号 | 显式号或 `undefined` → `seq` | `seq.json` | `seq.json` | `main.ts:1153`｜const takeSeq = (explicit: number | undefined): number => |
| N04 | FIFO 队列：信号之间永不并行 | `Signal` → 队尾 | 无 | 内存队列 | `main.ts:1175`｜queue.push(signal); |
| N05 | 泵：唯一把队列抽干的地方 | `{maxSteps?}` → `PumpReport` | 队列／分派表 | 经写队列与 `io` | `main.ts:1179`｜const pump = async (options: PumpOptions = {}): Promise<PumpReport> => { |
| N06 | 旧号跳过：`seq` 即「处理到哪儿」的定义 | `signal.trace.seq` → 不处理 | 游标 | 无 | `main.ts:1213`｜if (signal.trace.seq <= cursor.seq) continue; |
| N07 | 每条信号只读一次钟，分派给钩子／handle／落盘 | 钟 → `now` | `deps.clock` | 无 | `main.ts:1225`｜const now = deps.clock.now().epochSeconds; |
| N08 | 派发前钩子（到期结算的挂载点） | `(signal, now)` → 结算读数 | 钩子自己的 steps | 钩子自己写 | `main.ts:1239`｜hookOut = await deps.beforeSignal(signal, now); |
| N09 | 云端并行道：监听者之间无先后，产出收齐再一次性落盘 | 监听者列表 → `handled[]` | 各模块读口 | 写队列 | `main.ts:1276`｜const settled = await Promise.all( |
| N10 | 本地串行道：按分派序逐个 `await`，段与段只经片区交接 | 信号 → `output` | `cache` 只读切片 | 写队列 | `main.ts:1300`｜const output = readOutput(id, await handlers.get(id)!({ signal, cache: handlerCache, now })); |
| N11 | 段后立即排空写队列（下一段读得到上一段） | 写活 → 落盘 | — | `cache/<owner>.json` | `main.ts:1302`｜await writers.drain(); |
| N12 | 给处理器的缓存切片：只有读口，没有写口 | `CachePort` → `CacheReadPort` | `cache` | 无（写被摘掉） | `main.ts:254`｜export function handlerCacheOf(cache: CachePort): CacheReadPort { |
| N13 | 产出校验：形状／越界 patch／清单外 emit | `HandlerOutput` → 已校验 `{patch,emits}` | 无 | 无 | `main.ts:879`｜function readOutput(moduleId: string, output: HandlerOutput): { |
| N14 | 单写队列：一件一件按入队序写，失败只记第一件 | `WriteJob` → `Promise` | — | `cache.write(owner,…)` | `main.ts:298`｜export function createWriteQueue(cache: CachePort): WriteQueue { |
| N15 | 落盘后清过期；端口优先，端口不会就自扫 | `(seq,now,wroteOwners)` → `SweepReceipt` | `cacheRoot` | `cacheRoot` 过期片区 | `main.ts:1318`｜lastSweep = sweepAfter(signal.trace.seq, now, wroteOwners); |
| N16 | 时间贯穿：本条信号的真实时刻追加进只增件 | `signal.trace` → 回执 | — | `time-trace.jsonl` | `main.ts:1324`｜const sealed = sealTimeTrace({ |
| N17 | 前移游标：只前移，盘上更远采纳盘上的 | `Signal` → 排进 `io` 队列 | `cursorFile` | `cursorFile` | `main.ts:1344`｜advanceCursor(signal); |
| N18 | 统一落盘收口：按入队序逐件原子写 | — → `MainIoReceipt[]` | — | 五类落点 | `main.ts:1345`｜drainIo(); |
| N19 | 模块产出 `emits` 追加到队尾（递归排下一轮） | `pendingEmits` → 新信号 | — | 内存队列 | `main.ts:1347`｜for (const { moduleId, emit } of pendingEmits) { |
| N20 | 本条信号出错：丢弃未落盘写活（不回滚已落的） | — → 丢弃件数 | — | 无 | `main.ts:1358`｜const dropped = ioQueue.length; |
| N21 | 逐步留痕：每步一行（模块、耗时、写片数、错） | 一步 → 一行 | — | `steps.jsonl` | `main.ts:963`｜const traceRow = (seq: number, signal: string, at: number, module: string, step: StepRow['step'], startedAt: number, wrote: number | null, error: string | null): void => { |
| N22 | 登记模块：先校验后入表，再重建分派表 | `RegisteredModule` → 无 | `modules[]` | `modules[]`／`handlers`／`dispatchText` | `main.ts:1138`｜const register = (module: RegisteredModule): void => { |
| N23 | 模块契约校验（id／on[]／requires／provides／handle） | `RegisteredModule` → 通过或抛 | 无 | 无 | `main.ts:846`｜function assertModule(module: RegisteredModule): void { |
| N24 | 落点现取：缺一格当场抛并点名 | — → `MainArtifacts` | `deps.artifacts` | 无 | `main.ts:975`｜const artifactsNow = (): MainArtifacts => ({ |
| N25 | 注入格取用：不读配置文件、不拼默认值 | 值 → 值或抛 | 无 | 无 | `main.ts:510`｜function requireInjected<T>(value: T | null | undefined, field: string): T { |
| N26 | 单件原子写（`.tmp`→`rename`→回读复核） | `(kind,path,text)` → 回执 | — | 注入写链给的路径 | `main.ts:993`｜const ioWrite = (kind: MainIoKind, path: string, text: string): MainIoReceipt => |
| N27 | `s14.time` 的监听者二选一：实现体或 `unimplemented` 回执 | `deps.timeStep` → 模块 | 端口 | 各自片区 | `main.ts:2440`｜const module = injected === undefined ? timeStepModule() : createHeartbeatBeatSpec(injected); |
| A01 | 建「接了七单触发器的 main」：建库→登记→装配自检→回交接线表 | `MainDeps`＋`triggers` → `WiredMain` | — | 内存装配表 | `main.ts:2340`｜export function createWiredMain(deps: MainDeps & { |
| A02 | 严格模式：建库前先判键集（产品装配开） | `triggers` → 通过或抛 | — | 无 | `main.ts:2379`｜if (deps.strictTriggers === true) assertTriggerWiringKeys(options, 'createWiredMain'); |
| A03 | 必填键清单（顺序即报告顺序），由类型断言钉死 | — → 清单 | `TriggerWiringOptions` 接口 | 无 | `main.ts:1755`｜export const TRIGGER_WIRING_KEYS = ['lifecycle', 'hibernate', 'dialogue', 'selfInitiate', 'diary', 'extra', 'jobRunners'] as const; |
| A04 | 登记 `lifecycle`（`app.open`／`app.close` 上记在场） | 模块声明 → spec | — | 片区 `lifecycle` | `main.ts:2384`｜if (options.lifecycle !== false) { |
| A05 | 登记 `hibernate`（回溯入睡＋补演＋两条世界提示） | `hibernate` 配置 → spec | — | 片区 `hibernate` | `main.ts:2389`｜if (options.hibernate !== false) { |
| A06 | 登记世界消息的对话模块（出话体由入口注入） | `{compose}` → spec | — | 片区 `dialogue` | `main.ts:2396`｜if (options.dialogue !== false) { |
| A07 | 登记 `self-initiate`（主动开口判据在它自己） | 配置＋断面读口 → spec | 断面／记忆库 | 片区 `self-initiate` | `main.ts:2404`｜if (options.selfInitiate !== undefined && options.selfInitiate !== false) { |
| A08 | 登记日记触发（`app.open` 上判欠账与空闲） | 日切口径／写入体 → spec | 数据件 | 片区 `diary-trigger` | `main.ts:2410`｜if (options.diary !== false) { |
| A09 | 把 8 段＋链尾守卫逐个登记（在 `diary` 之后、入口 `turn` 之前） | `TurnChainOptions` → 9 个 spec | — | 各段片区 | `main.ts:2425`｜for (const spec of createTurnChainSpecs(deps.turnChain ?? {})) { |
| A10 | 登记入口自己给的模块（例：`turn`） | `TriggerModuleSpec[]` → spec | — | 该模块片区 | `main.ts:2431`｜for (const extra of options.extra ?? []) { |
| A11 | 逐个 `register`（撞 id 由 `N22` 当场抛） | spec → 已登记 | — | `modules[]` | `main.ts:2449`｜main.register(wired); |
| A12 | 装配自检：requires 无提供者／provides 无人消费／runner 空 | 声明面＋runner 表 → `AssemblyReport` | 无（纯函数） | 无 | `main.ts:2456`｜const assemblyReport = checkAssembly({ |
| A13 | 缺口即拒启，一次带全（不只报第一条） | `AssemblyReport` → 通过或抛 | — | 无 | `main.ts:2466`｜assertAssembly(assemblyReport, 'createWiredMain'); |
| A14 | 触发器入队口：名字折承载信号，事件原名进载荷与 trace | 触发器名 → `Signal` | `TRIGGER_CARRIER` | 经 `N01` 入队 | `main.ts:2486`｜const trigger: WiredMain['trigger'] = (name, triggerOptions = {}) => { |
| A15 | `app.open` 入队**前**先读一片台账塞载荷（离线时长用） | — → 载荷键 | 片区 `lifecycle` | 无（读在入队前） | `main.ts:2494`｜const prior = readLifecycleState(main.cache.read(LIFECYCLE_MODULE_ID)); |
| A16 | 名字折表：先判清单，再查触发器折表，未知名抛 | 名字 → `SignalId` | 两张清单 | 无 | `main.ts:1473`｜export function carrierOfSignal(name: string): SignalId { |
| A17 | 触发器名 → 承载信号（6 条 `message` 折到 `turn.open`，1 条 `intent` 同折） | 名 → `SignalId` | — | 无 | `main.ts:1462`｜export const TRIGGER_CARRIER: Readonly<Record<TriggerSignalId, SignalId>> = { |
| A18 | 触发器清单 7 条（名字归 `team/spec-triggers.md`） | — → 清单 | — | 无 | `main.ts:1442`｜export const TRIGGER_SIGNAL_IDS = [ |
| A19 | 日历档作业：拿清单**当场跑**，不进信号队列 | `TimerInput` → `TimerResult`＋收据 | 调度器 | 执行体自己 | `main.ts:2529`｜const result = schedulerTimer(input); |
| A20 | 作业执行体查找：没注入就记 `unrun`（不假装跑过） | `JobCall` → `JobReceipt` | `jobRunners` | 执行体自己 | `main.ts:2471`｜const runner = jobRunners[call.job]; |
| A21 | 入口桥：装配 → 入队一条外部事件 → `pump()` → 从片区读回 | `SignalBridgeConfig` → `SignalBridge` | — | 经 `N01`／`N05` | `ui-api-wired.ts:906`｜export function createSignalBridge(config: SignalBridgeConfig): SignalBridge { |
| A22 | 桥里触发器名走 `trigger()`（承载信号＋`payload.event` 由装配给） | 外部事件 → `Signal` | — | 无 | `ui-api-wired.ts:1202`｜? main.trigger(request.event, { payload }) |
| A23 | 桥里其余事件走 `enqueue()`（折到既有信号，事件名原样留档） | 外部事件 → `Signal` | — | 无 | `ui-api-wired.ts:1203`｜: main.enqueue({ id: signalForEvent(request.event), trigger: request.event, payload }); |
| A24 | 桥把队列抽干（唯一 `pump()` 调用面之一） | — → `PumpReport` | — | 无 | `ui-api-wired.ts:1205`｜const report = await main.pump(); |
| A25 | 三条生命周期入口：`GET /app/open`／`/app/close`／`/tick` | 请求 → 响应 | — | 经 `A21` | `ui-api-wired.ts:1262`｜export function buildSignalRoutes(config: SignalRouteConfig): readonly ServiceRoute[] { |
| A26 | 外部事件 → 信号折表（`tick` 折 `s14.time`） | 事件名 → `SignalId` | — | 无 | `ui-api-wired.ts:257`｜export const EVENT_SIGNALS: Readonly<Record<ExternalEvent, SignalId>> = { |
| A27 | 外部事件清单 4 条 | — → 清单 | — | 无 | `ui-api-wired.ts:253`｜export const EXTERNAL_EVENTS = ['user.said', 'app.open', 'app.close', 'tick'] as const; |
| A28 | 产品装配也开严格模式（键少一个建库即抛） | `strictTriggers` → 布尔 | — | 无 | `ui-api-wired.ts:1149`｜strictTriggers: true, |
| A29 | 轮档落盘口装在装配处（四入口同一套写链） | `main.io` → 落地端口 | — | `turns/<turn>.json` | `ui-api-wired.ts:1167`｜installTurnLanding( |
| A30 | 调度器四个作业 id 都折成「结算跑一遍」 | `JobCall` → 结算 | — | 结算自己写 | `ui-api-wired.ts:1110`｜const chainRunner: JobRunner = (call) => { settlementRun.runChain(call.dueAt); }; |
| A31 | 心跳档端口：给了才是实现体，不给仍是 `unimplemented` | `heartbeatPorts` → `deps.timeStep` | — | 无 | `ui-api-wired.ts:1155`｜...(heartbeatPorts === undefined ? {} : { timeStep: heartbeatPorts }), |
| A32 | 世界消息出话体由入口注入（缺它建库抛，见 A06） | `config.dialogue` → `compose` | — | 无 | `ui-api-wired.ts:1123`｜dialogue: { compose: config.dialogue }, |
| A33 | `POST /turn` 路由（一回合的入口） | 请求 → `turnHandler` | — | 经 `A34` | `ui-api.ts:416`｜{ method: 'POST', path: '/turn', handler: (request) => turnHandler(config, request) }, |
| A34 | `/turn` 与三条生命周期路由**共用**一个造桥函数 | — → `SignalBridge` | — | 无 | `ui-api.ts:759`｜const bridge = createSignalBridge({ |
| A35 | CLI 同一条桥（不是第三条入口） | — → `SignalBridge` | — | 无 | `cli/main.ts:514`｜const bridge = createSignalBridge({ |
| A36 | 造 8 段＋守卫的 spec 列表（按链序返回） | `TurnChainOptions` → spec[] | `TURN_SEGMENTS` | 无 | `turn-chain.ts:367`｜export function createTurnChainSpecs(options: TurnChainOptions = {}): readonly TriggerModuleSpec[] { |
| A37 | 8 段 id 的唯一清单（链序） | — → 清单 | — | 无 | `turn-segment-bodies.ts:44`｜export const TURN_SEGMENT_IDS = [ |
| A38 | 链尾守卫：核对本条信号 8 段片区齐全，缺谁报谁 | `cache` 读 → patch | 8 个段片区 | 片区 `turn-chain` | `turn-chain.ts:290`｜function guardHandle(): TriggerModuleSpec['handle'] { |
| A39 | 段 handle：相邻上游不合格 ⇒ 链断抛并点名 | 上游片区 → 抛 | 上游片区 | 无 | `turn-chain.ts:234`｜throw new Error(chainBreakMessage({ id: spec.id, label: spec.label }, prevId, prevRead, seq)); |
| A40 | 清单信号 19 条（16 段＋3 生命周期），顺序＝清单序 | — → 清单 | — | 无 | `events.ts:62`｜export const SIGNAL_IDS = [ |
| A41 | `s5.appraise` 是**唯一**云端道信号 | 信号声明 → `lane` | — | 无 | `events.ts:109`｜id: 's5.appraise', title: '评价', emitter: '上游模块 emits', lane: 'cloud', |
| A42 | `emits` 真正入队的那一句（队尾） | emit → `Signal` | — | 内存队列 | `main.ts:1348`｜enqueue({ id: emit.id, trigger: emit.trigger ?? `emit:${moduleId}` |
| A43 | 游标写：带跨进程锁 | 游标 → 盘 | `cursorFile` | `cursorFile` | `main.ts:1132`｜withFileLock(cursorFile, () => { writeCursor(written, cursorFile); }); |
| A44 | 倒流证据：`at` 倒流不生效但留证（只增） | 倒流读数 → 一行 | — | `cursor-at-rollback.jsonl` | `main.ts:1129`｜enqueueIo(() => ({ kind: 'cursor-rollback', path: cursorRollbackFile, chars: appendLineAtomic(cursorRollbackFile, line), seq: signal.trace.seq })); |

## §2 边

| id | 谁 → 谁 | 传什么 | 顺序 | 等不等 | 失败怎么办 | 证据 |
|---|---|---|---|---|---|---|
| E01 | 入口（`A14`／`A22`／`A23`）→ `N01` | 信号 id＋`trigger`＋`payload` | 先查清单、再取号、后入队 | **同步**（入队即返回信号） | 未知名当场抛，不入队、不写盘 | `main.ts:1165`｜signalSpecOf(request.id); // 未知信号 ⇒ 抛（带原串）；清单外的 id 不自动登记 |
| E02 | `N01` → `N03` → `N04` | 号（`seq`） | 取号在入队前 | **同步**＋文件锁 | 锁被占或盘上读写失败 ⇒ 抛，本条不入队 | `main.ts:1153`｜const takeSeq = (explicit: number | undefined): number => |
| E03 | `N04` → `N05` → 分派表 → 监听者 | 信号 → 模块 id 列表 | 按 `seq` 出队 | **`await`**（`pump` 是 async） | 处理抛 ⇒ 本条 `stopped='error'` | `main.ts:1300`｜const output = readOutput(id, await handlers.get(id)!({ signal, cache: handlerCache, now })); |
| E04 | `N05` → `N08`（到期结算） | `(signal, now)` | **在监听者之前** | **`await`** | 钩子抛 ⇒ 本条不派发，折成 error | `main.ts:1239`｜hookOut = await deps.beforeSignal(signal, now); |
| E05 | `N05` → handler → `N13` | 模块产出 `{patch,emits}` | handle 返回后立刻校验 | **同步**（纯函数） | 形状坏／越界／清单外 emit ⇒ 抛，本条 error | `main.ts:879`｜function readOutput(moduleId: string, output: HandlerOutput): { |
| E06 | `N13` → `N14` | 一条 patch（`owner`＋`data`＋`trace`） | 按 patch 序入队 | **排队**（不 `await` 落盘） | `owner≠moduleId` ⇒ 入队前同步抛 | `main.ts:303`｜if (job.owner !== job.moduleId) { |
| E07 | `N14` → `cache.write(owner)` | 片区整片数据 | 严格按入队序，一件一件 | **`await`**（`drain` 等全部） | 只记第一件失败，`drain` 时抛；后续件不再写 | `main.ts:298`｜export function createWriteQueue(cache: CachePort): WriteQueue { |
| E08 | 段 n → 段 n+1（8 段链） | 上游片区里**本信号 seq** 那条记录 | 登记序＝链序，逐段执行 | **`await`**＋**段后 `drain`**（下一段读得到） | 上游不合格 ⇒ 链断抛并点名上游模块 | `turn-chain.ts:234`｜throw new Error(chainBreakMessage({ id: spec.id, label: spec.label }, prevId, prevRead, seq)); |
| E09 | 第 8 段 → `A38` 守卫 | 8 片是否齐（含 status／out 键） | 守卫排在 8 段之后 | **`await`** | 缺谁报谁（三型分别成句） | `turn-chain.ts:290`｜function guardHandle(): TriggerModuleSpec['handle'] { |
| E10 | `N13.emits` → `A42` → `N04` | 新信号 id＋载荷 | 本条处理完、游标 drain **之后**排到队尾 | **排队**（下一轮 `pump` 才处理） | 清单外 emit ⇒ 抛（不自动登记） | `main.ts:1348`｜enqueue({ id: emit.id, trigger: emit.trigger ?? `emit:${moduleId}` |
| E11 | 产物落盘 → `N17` 游标 | 游标读数 | 游标排在**本条所有产物之后** | **排队**（同一 `io` 队列，先进先写） | 上游某件抛 ⇒ 游标不前移，本条 error | `main.ts:1344`｜advanceCursor(signal); |
| E12 | `N17` → `N18` → `cursorFile` | 游标全文 | `drainIo` 内按入队序 | **同步**（`drainIo` 内即刻写）＋跨进程锁 | 写失败 ⇒ 抛，游标不前移 | `main.ts:1132`｜withFileLock(cursorFile, () => { writeCursor(written, cursorFile); }); |
| E13 | `N05` → `N15` → `cacheRoot` | 过期判据（`now`＋maxAge） | 落盘后、时间贯穿前 | **同步** | 读数形状不对记 `null`，不假装清了 | `main.ts:1318`｜lastSweep = sweepAfter(signal.trace.seq, now, wroteOwners); |
| E14 | `N05` → `N16` → `time-trace.jsonl` | 信号真实时刻＋触发串 | 产物已落、游标未前移**之间** | **同步** | 写不成 ⇒ 本条 error、游标不前移 | `main.ts:1324`｜const sealed = sealTimeTrace({ |
| E15 | 全部落盘口 → `N18` → `N26` | 一件落盘（kind／path／text） | 每条信号**最后一步**统一收口 | **同步**（`drainIo` 不是 async） | 某件抛 ⇒ 丢队列、游标不前移、报「已落 N 片」 | `main.ts:1345`｜drainIo(); |
| E16 | `A19`／`jobs.beat` → 调度器 → `A20` | 作业清单＋收据 | 拿到清单**当场跑**（不进信号队列） | **同步** | 没注入执行体 ⇒ 记 `unrun`；执行体抛 ⇒ 记 `error` | `main.ts:2471`｜const runner = jobRunners[call.job]; |
| E17 | `A12` → `A13` | `AssemblyReport` | 登记完、建库末尾 | **同步** | 有缺口 ⇒ 拒启，一次带全 | `main.ts:2466`｜assertAssembly(assemblyReport, 'createWiredMain'); |
| E18 | 入口（`A25`／`A33`／`A34`／`A35`）→ `A21` → `A24` → `N05` | 外部事件＋载荷 | 先建库（含自检），再入队，后抽干 | **`await`** | 任一步失败折进 `BridgeRun.error`（无回退旧路） | `ui-api-wired.ts:1205`｜const report = await main.pump(); |
| E19 | `N09` 并行道的监听者 → `cache` | 各模块产出 | 段间**无先后**，收齐后一次性落盘 | **并行**（`Promise.all`） | 任一抛 ⇒ `Promise.all` 整体失败，本条 error | `main.ts:1276`｜const settled = await Promise.all( |

## §3 触发器→入口→节点链

**口径先钉死**：本单原文要「五类信号各自走哪条链」，但仓内**无此清单**、也没有这个词条 —— 「五类信号」所指**无法判定**。仓里的三套「五」都不是它：`refresh.ts` 的五类是**结算事件**（`export const REFRESH_EVENT_KINDS = ['day_rollover', 'memory_recall_drop', 'consolidation', 'proactive_cross', 'emotion_settle'] as const;`，`refresh.ts:14`），`main.ts` 提的「五类」是**落盘落点**（`* ## 〔H35·F1〕落盘收口：**main 自己负责这五类持久件的写出**（2026-10-29）`，`main.ts:80`）。⇒ 「五类信号」所指**无法判定**；下面按**代码里真实存在、各自有清单的入口类别**逐类给链。

| # | 类别（计数出处） | 走哪条链 |
|---|---|---|
| C1 | 外部事件 **4** 条（`export const EXTERNAL_EVENTS = ['user.said', 'app.open', 'app.close', 'tick'] as const;`，`ui-api-wired.ts:253`） | `GET`／`POST` 请求 → `A25`／`A34`／`A35` → `A21` → 名单里是触发器名的走 `A22`、其余（`tick`）走 `A23` → `A26` 折到 `s14.time` → `N01` → `N05` |
| C2 | 触发器名 **7** 条（`export const TRIGGER_SIGNAL_IDS = [`，`main.ts:1442`） | `A14` → `A16` 判清单 → `A17` 折表（6 条 `message`＋1 条 `intent`）→ `turn.open`／`turn.close` → `N01` → `N05` |
| C3 | 清单信号 **19** 条（`export const SIGNAL_IDS = [`，`events.ts:62`；注释写明 19＝16 段＋3 生命周期） | 只有两个来源：入口（C1／C2）与模块 `emits`（C5）；到 `N05` 后按 `on[]` 反推的分派表派发 |
| C4 | 对话事件 **2** 条（`export const DIALOGUE_EVENTS = ['user.said', 'world.said'] as const;`） | `user.said`／`world.said` **同一条链**：都折到承载信号 `turn.open`，派发给同一批段模块（`A09` 的 8 段＋守卫） |
| C5 | `emits` 递归（清单内，无独立计数） | `N13` 校验 → `A42` 入队队尾 → 下一轮 `N05`；**不重入当前信号** |
| C6 | 后台作业（**不是信号**） | `* ## 后台作业不是信号（已定口径 0.2）`（`main.ts:1435`）：`A19`／`jobs.beat` 拿作业清单**当场跑**，不进队列、不占 `seq` |

## §4 校验点（哪里核身份证、哪里缺即停）

| id | 校验点 | 判什么 | 缺了怎么办 | 证据 |
|---|---|---|---|---|
| K01 | 入队查名 | 信号名必须在 `SIGNAL_IDS` | **缺即停**：抛，带原串，不自动登记 | `main.ts:1165`｜signalSpecOf(request.id); // 未知信号 ⇒ 抛（带原串）；清单外的 id 不自动登记 |
| K02 | 登记去重 | 模块 id 必须唯一（一片区一写手） | **缺即停**：重复 id 抛 | `main.ts:1140`｜if (handlers.has(module.id)) throw new Error(`模块 id 重复登记：「${module.id}」（一个片区只有一个写手） |
| K03 | 模块契约 | id 非空／`on[]` 非空且在清单／`requires`／`provides` 无空项／有 `handle` | **缺即停**：抛 | `main.ts:846`｜function assertModule(module: RegisteredModule): void { |
| K04 | 产出越界 | `patch.owner` 必须等于本模块 id | **缺即停**：抛（不代写、不转手） | `main.ts:886`｜if (item.owner !== moduleId) throw new Error(`越界 patch：模块「${moduleId}」只能写自己的片区，实际写了「${item.owner}」（不代写、不转手） |
| K05 | emit 清单 | `emits[].id` 必须在清单里 | **缺即停**：抛（不自动登记） | `main.ts:894`｜if (!isSignalId(emit.id)) throw new Error(`模块「${moduleId}」试图排一条清单外的信号「${emit.id}」（不自动登记） |
| K06 | 写队列越界 | `job.owner === job.moduleId` | **缺即停**：入队前同步抛 | `main.ts:303`｜if (job.owner !== job.moduleId) { |
| K07 | 注入格 | `cursorFile`／`cacheRoot`／`artifacts.*` 必须由装配给 | **缺即停**：抛 `MissingMainInjectionError` 并点名 | `main.ts:510`｜function requireInjected<T>(value: T | null | undefined, field: string): T { |
| K08 | 键集 | `TRIGGER_WIRING_KEYS` 七键少一即红（`strictTriggers` 时抛） | **缺即停**：点名缺哪几个 | `main.ts:2379`｜if (deps.strictTriggers === true) assertTriggerWiringKeys(options, 'createWiredMain'); |
| K09 | 装配自检 | requires 无提供者／provides 无人消费／runner 空 | **缺即停**：**拒启**，一次带全 | `main.ts:2466`｜assertAssembly(assemblyReport, 'createWiredMain'); |
| K10 | 身份证（`seq`） | `seq <= cursor.seq` 即视为已处理 | 跳过（不重写、不重排），`processed` 里缺这一条 | `main.ts:1213`｜if (signal.trace.seq <= cursor.seq) continue; |
| K11 | 段链与链尾 | 第 n 段前核第 n−1 段本 `seq` 记录；守卫核 8 片齐全 | **缺即停**：链断／缺段各自抛并点名 | `turn-chain.ts:234`｜throw new Error(chainBreakMessage({ id: spec.id, label: spec.label }, prevId, prevRead, seq)); |
| K12 | 阻塞门值域 | `gate.local` 只有 `'serial'` 一档 | **缺即停**：建库即抛 | `main.ts:939`｜if (gate.local !== 'serial') throw new Error(`阻塞门的本地道只有 'serial' 一档 |

## §5 不可确定的边（找不到证据的，写「无法判定」，不猜）

| id | 边 | 缺哪份证据 ⇒ 结论 |
|---|---|---|
| U1 | 产出 → **消费者** | `main` 里**没有**「产出→消费者」登记表（`checkAssembly` 只判 requires/provides 有没有人接，不记落盘件的读者）；`turns/*.json` 的读者只能静态看到装配侧 `installTurnLanding(`（`ui-api-wired.ts:1167`）。运行态谁读 ⇒ **无法判定** |
| U2 | 作业 → **真执行体** | `A20` 只保证「没注入就记 `unrun`」（`main.ts:2471`）；仓内作业执行体「只有类型、没有实现」在 `TIME_STEP_MISSING_INPUTS` 一类里也是同一情形（`export const TIME_STEP_MISSING_INPUTS = [`，`main.ts:2078`）。产品装配把四个 id 折成结算（`const chainRunner: JobRunner = (call) => { settlementRun.runChain(call.dueAt); };`），但结算五个 runner 的运行时产出 ⇒ **无法判定** |
| U3 | 插件 → **新增条目** | 所有者要「加插件＝加支持库条目」（`team/spec-main-boundary.md:27`），仓内**没有**「新增条目要动哪几处」的清单，只有 `N22` 与 `A03` 两个散点 ⇒ 扩展点的完整接线面 **无法判定** |
| U4 | 生命周期 → **删除／轮转／保留期** | `main` 只有「过期清理」一档（`N15`）；`steps.jsonl`／`turns/*`／`diary/*` 无删除路径，保留期是所有者口径（`app/reports/h47-support-draft.md:109`）⇒ **无法判定** |
| U5 | `s14.time` → 真实现 | 实现体取决于入口是否给 `deps.timeStep`（`...(heartbeatPorts === undefined ? {} : { timeStep: heartbeatPorts }),`，`ui-api-wired.ts:1155`）；只读源码无法确认产品路径下 `heartbeatPorts` 是否恒给 ⇒ **无法判定**（未跑运行时） |
| U6 | 云端并行道是否被走到 | `s5.appraise` 是唯一 cloud 信号（`id: 's5.appraise', title: '评价', emitter: '上游模块 emits', lane: 'cloud',`，`events.ts:109`），但并行分支还要求 `gate.cloud==='parallel'`；产品装配未在本单核对 `gate` 注入值 ⇒ 该分支会不会真走 **无法判定** |
| U7 | 对话链出话 | 出话体由入口注入（`dialogue: { compose: config.dialogue },`，`ui-api-wired.ts:1123`）；`config.dialogue` 是否真产话、缺它时是抛（`A06`）还是走别的分支 ⇒ 运行态**无法判定** |

## §6 末节：这张图能不能直接当执行层输入

**结论：不通过**（不能直接当执行层输入）。图本体覆盖面**部分通过**：内环（入队／取号／泵／派发／写队列／落盘／游标／清理）与外环（登记序／入口桥／自检／8 段链＋守卫）都已逐条落到 `文件:行`＋原样句，且同一批引文有 `citations.json` 可机检；但缺三样，执行层拿它施工会各写一份：

1. **产出 → 消费者登记表**（§5 U1）：现在只有静态读者，没有「谁接下一棒」的登记；
2. **删除／轮转／保留期条目**（§5 U4）：生命周期只有过期清理一档，`steps`／`turns`／`diary` 无删除路径；
3. **插件新增条目的接线清单**（§5 U3）：`register`＋`TRIGGER_WIRING_KEYS`＋`checkAssembly` 三处没有落成一张「加一条要动哪几处」的表。

**上报 Lead（本单不裁定）**：① 标级与 `team/spec-main-boundary.md` 的关系（该件是所有者设计，本件是团队清点）；② U3／U4 两项归所有者口径；③ 「五类信号」这一提法在仓内无此清单（无对应词条），是否需要所有者给一份正式信号分类。

---

## §7 〔TASK-PROTOCOL-REQUEST-20261207〕外部请求：三条新条目（登记在支持库，不是新模块）

口径（所有者 2026-12-07）：外部不直接动文件，只发标准请求；本机校验后执行；**版本冲突由调度器等待依赖版本对齐**，
不用 `ifVersion`／文件锁。三条都落在 `core/support-catalog.ts`（id 接在各自类末尾，不重编号、不动旧条目）：

| id | 类 | 做什么 | 实现位点（`anchor`） | 机检 |
|---|---|---|---|---|
| `S18` | dispatch | 请求带 `requires`（`seq`／`cursor`／`cache:<owner>`／`file:<相对路径>`）⇒ 等到版本对齐再执行；超 deadline ⇒ `dependency-timeout`；退避等待、不忙轮询 | `core/request-dispatch.ts`（`const waitFor = async (`） | `check-request-protocol.mjs` R4 |
| `V14` | validate | 外部请求准入：`{id,actor,op,target,payload,requires,idempotencyKey,deadline}`；**无文件路径**；target/op 白名单；只读目标禁写 | `core/request-protocol.ts`（`export function validateRequest`） | 同上 R2／R3 |
| `L08` | lifecycle | 请求审计（actor/id/ok/code/waited/idempotent，最近 200 条）＋幂等键 | `core/request-dispatch.ts`（`const record = …`） | 同上 R5 |

**运行期等待的真实入口**：`POST /request`（`adapters/request-route.ts`）与出话前的依赖等待
（`adapters/ui-api-turn-reply.ts`：等 `file:memory.json` 对齐；对齐即放行，超时只记 gap、不阻断这一轮）。
**不动写入口**：请求只翻成既有工具调用（`edit_cognition`／三件只读工具），写仍落原来那 5 条。

> 注：`h110-support-lib.mjs anchors` 的 54 条历史锚点指向已拆件的 `core/main.ts`（现 250 行），
> 这批在拆件后本就解不出（本次未动）；新增三条能解出。
