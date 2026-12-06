/**
 * adapters/ui-api-wired-signal-bridge.ts —— 真入口的**唯一装配** `createSignalBridge`：
 * 装配（`createWiredMain`）→ 入队一条外部事件 → `pump()` 抽干 → 从片区读回产物。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：本件只做编排；结算装配在 `ui-api-wired-bridge-settlement.ts`、
 * 模块登记在 `ui-api-wired-bridge-modules.ts`、一次运行在 `ui-api-wired-bridge-run.ts`。
 * 日志、顺序与错误分支逐字未改（`S2`／`X2`／`R3` 的注释随段保留）。
 */

import { CURSOR_FILE, createWiredMain, type CachePort, type TriggerWiringOptions, type WiredMain } from '../core/main.js';
import { installSubconsciousIo } from '../core/subconscious/state-file.js';
import { installTurnLanding, landingFromMainIo } from '../core/trace-store.js';
import type { DueSettlement } from '../core/modules/due-settlement.js';
import type { HeartbeatBeatPorts } from '../core/modules/heartbeat-beat.js';
import { createProductTrigger } from './trigger-wire.js';
import { createChecklistDesk } from './checklist-wire.js';
import { stampTimeSource } from './turn-time-stamp.js';
import { createDiskCachePort } from './ui-api-wired-events.js';
import { selfActWiringOf } from './ui-api-wired-self-act.js';
import { createSettlementAssemblyOf, settlementInjectionOf, type SettlementAssembly } from './ui-api-wired-bridge-settlement.js';
import { b29ExtraOf, modulePortsOf, triggersOf, type ModulePortsRef } from './ui-api-wired-bridge-modules.js';
import { bridgeRunOf } from './ui-api-wired-bridge-run.js';
import { turnChainWiringOf } from './ui-api-wired-turn-chain.js';
import { MAIN_CACHE_ROOT, PRODUCT_DIARY_DIR, PRODUCT_SETTLEMENT_ROOT, PRODUCT_TURNS_DIR } from './ui-api-wired-constants.js';
import type { SignalBridge, SignalBridgeConfig } from './ui-api-wired-bridge-types.js';

/** 建 main（`createWiredMain`）：五类落点、七键触发器、六段片区、结算挂载点与心跳端口在这一处装齐。 */
function createBridgeMainOf(input: {
  readonly config: SignalBridgeConfig;
  readonly cache: CachePort;
  readonly cacheRoot: string;
  readonly triggers: TriggerWiringOptions;
  readonly settlementRun: DueSettlement;
  readonly heartbeatPorts: HeartbeatBeatPorts | undefined;
}): WiredMain {
  return createWiredMain({
    clock: input.config.clock,
    cache: input.cache,
    cacheRoot: input.cacheRoot,
    cursorFile: input.config.cursorFile ?? CURSOR_FILE,
    // 〔H35·F2〕main 的五类落点**同一处装齐**：`artifacts` 三格（账本根／轮档目录／日记目录）由本层注入，
    // main 侧已无 `?? CURSOR_FILE`／`?? CACHE_ROOT` 自定位（〔H35·F1〕）。不注入 ⇒ main 建得起来，
    // 但任何 `io.write*` 入队时当场抛并点名——所以产品装配在这里给死，不留「静默不可落盘」。
    artifacts: {
      root: input.config.settlementRoot ?? PRODUCT_SETTLEMENT_ROOT,
      turnsDir: PRODUCT_TURNS_DIR,
      diaryDir: PRODUCT_DIARY_DIR,
    },
    triggers: input.triggers,
    // 〔H35·F5〕**六段片区**（wall→appraisal→emotion→affection→expression→speech→turn-write）的喂入参＋端口。
    // 改前这一格没装 ⇒ 段模块进门就是空能力集：六片恒 `missing`（R3 遗留）。现在是**同一条桥**（`/turn` 与三条
    // 生命周期路由）都带着它；数从断面／数据件来、端口接产品实现，逐项出处见上方「六段片区」小节。
    turnChain: turnChainWiringOf({ cache: input.cache, clock: input.config.clock, log: input.config.log }),
    // `X2`：产品装配也开严格模式——将来谁再少传一个键，**建库当场抛**，不留给深层 notes／receipts 去露。
    strictTriggers: true,
    // `S2`：**挂载点**——`pump()` 每条信号派发之前先 `run(now)`（到期结算：跨日→日记→巩固→合并→侵蚀→入睡/复苏）。
    settlement: { run: (now: number) => input.settlementRun.run(now) },
    // 〔H42·V4〕**心跳档一拍的端口**（只在这条桥带 `config.heartbeat` 时给）：
    // 给了 ⇒ `s14.time` 的监听者是**实现体** `heartbeat-beat`（不再是自己结算的第二执行器）；
    // 不给 ⇒ 仍是 `time-step` 的 `unimplemented` 回执（`/tick` 那条桥）。**不是** `TRIGGER_WIRING_KEYS` 的键。
    ...(input.heartbeatPorts === undefined ? {} : { timeStep: input.heartbeatPorts }),
  });
}

/** main 建好之后把三路写口接上（顺序与原文一致：轮档落盘 → 结算/心跳后接 → 潜意识 → 作业绑定 → 模块写口）。 */
function installBridgeIoOf(
  main: WiredMain,
  input: {
    readonly config: SignalBridgeConfig;
    readonly settlement: SettlementAssembly;
    readonly modulePorts: ModulePortsRef;
  },
): void {
  // 〔H35·F3〕**轮档落盘口装在这一处**（`/turn` 与三条生命周期路由都经本函数建桥 ⇒ 四入口同一套装配）：
  // `core/trace-store.ts` 不再自己写 `app/runtime/turns/*`，只把这一轮排进 `main.io.writeTurn`；
  // 真写（`.tmp`→`rename`→回读校验）发生在 `pump()` 每条信号的**最后一步** `drainIo()`（铁律 1：落盘只在 main 收口）。
  // - **不装 `drain`**：模块不代 main 排空队列 ⇒「最后一步统一收口」不被模块抢先；
  // - **`'strict'`**：本后再有谁绕过装配（没拿到端口）⇒ `TurnLandingError` 当场抛并点名，不回退旧写口；
  // - `turnsDir` 取 `main.io.paths()` 的注入值，与调用方目录对不上时 `trace-store` 抛（不写岔历史）。
  // 〔H39·FA·A③〕**这个时间戳是谁的钟（交代，不假装已收敛）**：轮档条目的 `at/created` 取**装配钟**
  // （`config.clock`，一次落盘读一次），不是本信号 pump 里那个 `now`（`core/main.ts:pump()` 的 `roundAt`，〔B-30〕起由触发器给）。
  // 收敛办法＝让 `landingFromMainIo` 的取时闭包改吃 pump 交下来的 `now`，但那要改 `core/trace-store.ts` 的端口签名
  // （`landingFromMainIo(io, now)`），该件不在本单写域 ⇒ **待归属**（见报告 `h39-FA.md` ②6）。
  installTurnLanding(
    landingFromMainIo({
      paths: main.io.paths,
      // 〔R48〕落盘前**只**做一格留痕（`timeSource`／`offsetSeconds`／`atReal`）；不改产品算出的任何值。
      writeTurn: (turn, value) => main.io.writeTurn(turn, stampTimeSource(value, input.config.clock)),
    }, () => input.config.clock.now().epochSeconds),
    'strict',
  );
  // 〔H36·T1〕**潜意识层的写口装在这一处**（与上一条同一理由：`/turn` 与三条生命周期路由都经本函数建桥）：
  // `subconscious/{state-file,turn-write,shadow-read,erode-settle}.ts` 不再各自 `node:fs` 写盘，只把
  // 「写到哪、写什么原文」交给这三格；真写＝`main.io.writeText`（`.tmp`→`rename`→回读校验，失败抛）。
  // - 三格各对 `MainIoKind` 的一个新分类（`memory`／`wire-log`／`shadow-log`），回执带 kind／path／chars／seq；
  // - 与 `installTurnLanding` 的差别只有一处：这里是**同步**写（写失败要让这一轮当场 500，不能排在队列里等 drain）；
  // - 没装 ⇒ 模块抛 `MissingSubconsciousIoError` 并点名（不兜底、不回退直写）。
  // 〔H36·T2〕结算的落盘口接上（`settlementIo` 的转交目标）：此后任何一次结算写盘都落 `main.io.writeText`，
  // 与 `/turn`／生命周期路由共用同一个写实现与同一本 `io.entries()` 账。
  input.settlement.io.connect(main.io);
  installSubconsciousIo({
    writeMemoryState: (file, text) => main.io.writeText('memory', file, text),
    appendWireLog: (file, text) => main.io.writeText('wire-log', file, text, 'append'),
    appendShadowLog: (file, text) => main.io.writeText('shadow-log', file, text, 'append'),
  });
  input.settlement.run.bindJobs(main.jobs);
  // 〔turn.post〕模块写口接上（此后整理那一拍落断面走 `main.io.writeText('snapshot', …)`，与 `/turn` 同一个实现）。
  input.modulePorts.connect(main.io);
}

/**
 * **造一条入口→信号→`createWiredMain` 的桥**：装配（`createWiredMain`）→ 入队一条外部事件 → `pump()` 抽干 →
 * 从片区读回产物。**不抛**：任何一步失败都折进 `BridgeRun.error`，由调用方当场报错（**没有回退旧路**）。
 * 日志三行（入队／逐条处理／泵完），`trigger` 里带外部事件原名。
 */
export function createSignalBridge(config: SignalBridgeConfig): SignalBridge {
  const cacheRoot = config.cacheRoot ?? MAIN_CACHE_ROOT;
  const cache = createDiskCachePort(cacheRoot);
  const spec = config.module;
  // `X2`：**七键全交代**（必填键集＝`core/main.ts:TriggerWiringOptions`，清单 `TRIGGER_WIRING_KEYS`，判据 `app/scripts/check-wiring.ts`）。
  // 改前这里只给 `dialogue`／`hibernate`／`extra` 三键，`lifecycle`／`selfAct`／`diary`／`jobRunners` 靠「不传」——
  // 接口里「不传」与「明确关掉」长得一样 ⇒ 作业全 `unrun`、T5 不挂、日记只登记不写，全程静默（`M2`）。
  // 现在每个键都显式给；**没有实现体的一律显式关掉（`false`／`{}`），不再靠不传**。
  // 值不是新口径：`lifecycle`／`hibernate`／`diary` 的缺省分支本来就等于「挂＋无注入」，这里只是把它写明；
  // `R3`：`selfAct` 不再是常量——见 `buildSelfActWiring`（按数据件＋断面＋记忆库装；装不出才 false 并记原因）；
  // `jobRunners` 仓内只有类型没有实现体 ⇒ 显式空表（作业仍记 `unrun`，但收据 `detail` 会写「没注入作业执行体」，
  // 不再静默）。`hibernate` 的两个子注入缝（`driftStep`／`shockJudge`）同样无实现体，故只交代顶层键与截止时刻。
  // `R3`：`selfAct` 改成**按真实能力装**——三样输入各回各的真来源（数据件／断面派生读口／记忆库条目，
  // 见 `buildSelfActWiring`）。同话题窗走三步取数（注入 → 数据件同名键 → 已授权的冷却窗），取不到才 `false`，
  // 原因一律写进 `bridge.selfAct.reason`；不再是「一律 false」的常量。
  const selfAct = selfActWiringOf(config.selfAct);
  // ── `S2`（`h27`）：**到期结算** ───────────────────────────────────────────────────────────
  // 五个 runner（`diary-write`／`consolidate`／`merge`／`erosion`／`hibernate`）由 `createDueSettlement`
  // 实现；本层只装三样：①落点（账本根＝`settlementRoot`／缓存根＝同一个 `cacheRoot`）②`jobs.timer`（日历档）／
  // `jobs.beat`（心跳档）的**入参装配**（`drivers`；缺依据就抛，settlement 折成 `error` 读数并点名）③把它们塞进
  // `triggers.jobRunners`（这一格此前恒空 → `h26` P0-1 的成因）。
  const settlementInjection = settlementInjectionOf(config, cacheRoot);
  const settlement = createSettlementAssemblyOf(config, settlementInjection.table);
  // ── 〔B-29〕**主链装配（八处接线里的 ③⑤⑦ ＋ ②）** ────────────────────────────────────────
  const b29Extra = b29ExtraOf(config, selfAct.value);
  const modulePorts = modulePortsOf();
  const triggers = triggersOf({
    config,
    spec,
    modulePortsOf: modulePorts.portsOf,
    b29Extra,
    selfActValue: selfAct.value,
    jobRunners: settlement.jobRunners,
  });
  const main = createBridgeMainOf({
    config,
    cache,
    cacheRoot,
    triggers,
    settlementRun: settlement.run,
    heartbeatPorts: settlement.heartbeatPorts,
  });
  installBridgeIoOf(main, { config, settlement, modulePorts });
  // ── 〔B-29 ②〕**`createWiredMain` 之后 ⇒ `createTriggerRunner`** ──────────────────────────────
  // 位置就是简报给的那一处（紧跟 main 建好）：触发器是**唯一时间源**，`fire()` 读一次钟 ⇒ 到期请求
  // （带 `at`）⇒ `main.enqueue`。本层把这一次读钟的 `at` 交给 `main.trigger(..., {at})`，
  // 于是 ④ 的 t2（空白结束时刻）与 ③ 的空闲判定用的都是**同一个数**，不在入口另读一次钟。
  const b29Trigger = createProductTrigger(main, {
    clock: config.clock,
    ...(config.log === undefined ? {} : { log: config.log }),
  });
  // ── 〔B-29〕**检查单**：每轮 pump 的清单／打勾／漏项报警／轨迹（落 `app/runtime/trace/checklist.jsonl`） ──
  const b29Checklist = createChecklistDesk(main, {
    ...(config.checklistTraceFile === undefined ? {} : { file: config.checklistTraceFile }),
    ...(config.stepTraceFile === undefined ? {} : { stepsFile: config.stepTraceFile }),
    ...(config.log === undefined ? {} : { log: config.log }),
  });
  const run = bridgeRunOf({
    config,
    cache,
    main,
    spec,
    trigger: b29Trigger,
    checklist: b29Checklist,
    settlement: settlement.run,
    readoutOwners: config.readouts ?? [],
  });
  return { main, selfAct: selfAct.readout, settlement: settlement.run, settlementWiring: settlementInjection.wiring, run };
}
