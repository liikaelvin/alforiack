/**
 * adapters/ui-api-wired-bridge-settlement.ts —— 建桥时的「到期结算」装配：
 * 注入表与来源读数、落盘口后接（`main.io.writeText`）、`jobs.beat`／`jobs.timer` 的驱动入参、
 * 五个 runner 与 `jobRunners`。
 *
 * 从 `ui-api-wired.ts` 的 `createSignalBridge` 内联段按职责拆出；判据、顺序与错误文案逐字未改。
 */

import { markTurnPhase } from './turn-progress.js';
import { proactiveRate, type ProactiveRateConfig } from '../core/proactive-rate.js';
import { LIFECYCLE_PARAMS_FILE, loadLifecycleParams } from '../core/hibernate.js';
import { loadDayCut } from '../core/diary/trigger.js';
import { PRODUCT_SUBCONSCIOUS_STATE_FILE } from '../core/subconscious/product-wire.js';
import { settleDayBoundaryFile } from '../core/subconscious/erode-settle.js';
import { mergeInterruptedScenes } from '../core/subconscious/merge.js';
import { settleSleepFile } from '../core/subconscious/sleep-settle-file.js';
import { SLEEP_PARAMS_FILE, loadSleepParams } from '../core/subconscious/sleep-params.js';
import { SNAPSHOT_FILE, readSnapshotRaw } from '../core/snapshot.js';
import { readDerivedSnapshot } from '../core/derive/derived-read.js';
import { createDiaryVault } from './diary-vault.js';
import { assertSeparateStorageDomain } from '../core/diary/backup-invisibility.js';
import { clearedState, deliverPending, queueOpenings, settleAtEntry, withSettleState } from './entry-pipeline.js';
import { openOnCross } from './heartbeat-tick.js';
import {
  createDueSettlement,
  type DueSettlement,
  type SettlementIo,
  type SettlementState,
} from '../core/modules/due-settlement.js';
import type { HeartbeatBeatPorts } from '../core/modules/heartbeat-beat.js';
import type { JobRunner, JobRunnerKey, WiredMain } from '../core/main.js';
import type { DayCut } from '../core/scheduler.js';
import { PROACTIVE_CONFIG_FILE, PROACTIVE_MEMORY_FILE, proactiveAxesOfSnapshot, readRateMemory } from './proactive-refresh.js';
import { isPlainObject, readDataFile } from './ui-api-wired-self-act.js';
import {
  PRODUCT_DIARY_DIR,
  PRODUCT_MEMORY_FILE,
  PRODUCT_SETTLEMENT_ROOT,
  PRODUCT_VAULT_DIR,
  SETTLEMENT_INJECTION_KEYS,
  assertSettlementInjections,
  type SettlementInjectionKey,
  type SettlementInjectionReadout,
} from './ui-api-wired-constants.js';
import type { SignalBridgeConfig } from './ui-api-wired-bridge-types.js';

/** 九格注入表的形状（`settlementInjectionOf` 的产出；`createDueSettlement` 直接展开它）。 */
export interface SettlementInjectionTable {
  readonly root: string;
  readonly cacheRoot: string;
  readonly dayCut: ReturnType<typeof loadDayCut>;
  readonly lifecycleParams: ReturnType<typeof loadLifecycleParams>;
  readonly memoryFile: string;
  readonly subconsciousFile: string;
  readonly mergeInterruptedScenes: typeof mergeInterruptedScenes;
  readonly settleDayBoundaryFile: typeof settleDayBoundaryFile;
  readonly settleSleepFile: typeof settleSleepFile;
  readonly sleepParams: ReturnType<typeof loadSleepParams>;
  readonly diaryDir: string;
}

/**
 * 〔H35·F2〕九格**先装成一张表、断言齐了再交出去**（顺序与原文一致）：
 * - 装：`root`／`cacheRoot`／`memoryFile`／`subconsciousFile`／`diaryDir` 是**装配侧的产品落点**
 *   （模块侧已无缺省，缺即抛）；`dayCut`／`lifecycleParams` 是**数据件读后注入**；两个实现体交引用。
 * - 断言：`assertSettlementInjections` 缺任一格 ⇒ **建桥这一句之前就抛**并点名（可判据、可负控制）。
 */
export function settlementInjectionOf(config: SignalBridgeConfig, cacheRoot: string): {
  readonly table: SettlementInjectionTable;
  readonly wiring: readonly SettlementInjectionReadout[];
} {
  const table = {
    // 〔R2／h34〕账本根**无条件注入**：模块侧已删 `DEFAULT_SETTLEMENT_ROOT` ⇒ 这一格由装配侧给死
    // （产品落点是装配的决定，不是模块的缺省）；自跑／仪器仍可经 `config.settlementRoot` 指到临时目录。
    // ⚠️ 这里**不许**改回「模块自己找依赖」：缺注入只许在装配层补，模块侧口径不动。
    root: config.settlementRoot ?? PRODUCT_SETTLEMENT_ROOT,
    cacheRoot,
    // 〔R2／h34〕模块不自己找依赖 ⇒ 装配侧把数据件读好、把实现体交进来（缺任何一格，模块抛并点名）。
    // 日切口径（`app/data/refresh-config.json` 的 `dayCut`）／生命周期参数（`LIFECYCLE_PARAMS_FILE`）
    // 都在装配侧读；`mergeInterruptedScenes`／`settleDayBoundaryFile` 是既有实现体，交引用不交默认值。
    dayCut: loadDayCut(),
    lifecycleParams: loadLifecycleParams(),
    memoryFile: PRODUCT_MEMORY_FILE,
    // 潜意识状态文件同一条：产品落点由装配侧决定（调用方给了就用，没给就用产品状态文件常量）。
    subconsciousFile: config.subconsciousFile ?? PRODUCT_SUBCONSCIOUS_STATE_FILE,
    mergeInterruptedScenes,
    settleDayBoundaryFile,
    // 〔H96·sd〕睡眠驱动的两格：长睡眠结算的实现体（交引用）＋睡眠参数（数据件读后注入）。
    // `sleep-params.ts:loadSleepParams()` 缺键／非法 ⇒ 这里就抛并点名（含带 `gap` 的占位值，见该件 _meta）。
    settleSleepFile,
    sleepParams: loadSleepParams(SLEEP_PARAMS_FILE),
    // 〔H35·F2〕日记落点：由**本层**决定（`PRODUCT_DIARY_DIR` 与原模块常量逐字同值），不再读模块常量。
    diaryDir: PRODUCT_DIARY_DIR,
  } satisfies Record<SettlementInjectionKey, unknown>;
  assertSettlementInjections(table);
  return { table, wiring: settlementWiringOf(table, config) };
}

/** 九格注入的来源表（`config`／`product-constant`／`data-file`／`impl`；核验不用猜）。 */
function settlementWiringOf(
  table: SettlementInjectionTable,
  config: SignalBridgeConfig,
): readonly SettlementInjectionReadout[] {
  return SETTLEMENT_INJECTION_KEYS.map((key): SettlementInjectionReadout => {
    if (key === 'dayCut') return { key, source: 'data-file', from: 'app/data/refresh-config.json:dayCut' };
    if (key === 'lifecycleParams') return { key, source: 'data-file', from: LIFECYCLE_PARAMS_FILE };
    if (key === 'mergeInterruptedScenes') return { key, source: 'impl', from: 'core/subconscious/merge.ts:mergeInterruptedScenes' };
    if (key === 'settleDayBoundaryFile') return { key, source: 'impl', from: 'core/subconscious/erode-settle.ts:settleDayBoundaryFile（H96·sd 起为死注入：erosion runner 已退役）' };
    // 〔H96·sd〕睡眠驱动的两格来源（核验不用猜）：实现体交引用；参数走数据件。
    if (key === 'settleSleepFile') return { key, source: 'impl', from: 'core/subconscious/sleep-settle-file.ts:settleSleepFile' };
    if (key === 'sleepParams') return { key, source: 'data-file', from: SLEEP_PARAMS_FILE };
    if (key === 'root' && config.settlementRoot !== undefined) return { key, source: 'config', from: config.settlementRoot };
    if (key === 'subconsciousFile' && config.subconsciousFile !== undefined) return { key, source: 'config', from: config.subconsciousFile };
    return { key, source: 'product-constant', from: String(table[key]) };
  });
}

/** 结算与心跳两格的「后接」写口引用：main 建好之前来写 ⇒ 抛并点名（不兜底直写）。 */
export interface BridgeIoRefs {
  readonly settlementIo: SettlementIo;
  readonly heartbeatWriteText: (file: string, text: string) => { readonly chars: number };
  /** main 建好立刻接上（settlement 与 heartbeat 两格同一时刻，顺序与原文一致）。 */
  connect(io: WiredMain['io']): void;
}

/**
 * 〔H36·T2〕**结算的落盘口**：与潜意识层（`installSubconsciousIo`）同一条铁律——模块层不碰 `node:fs` 写口，
 * 真写由 `main.io.writeText` 收口。`createDueSettlement` 必须先建（main 的 `settlement.run` 由它给），
 * 故这里用一格「后接」引用；main 建好立刻接上，没接上就来写 ⇒ 抛并点名（不兜底、不排队等 drain）。
 */
export function bridgeIoOf(): BridgeIoRefs {
  let settlementIoRef: WiredMain['io'] | null = null;
  const settlementIo: SettlementIo = {
    writeText: (kind, file, text, mode) => {
      const io = settlementIoRef;
      if (io === null) {
        throw new Error('[ui-api-wired] 缺注入 DueSettlementOptions.io：main.io.writeText 还没接上'
          + '（main 建好之前不许落盘）⇒ 不写半步（不兜底直写、不拿默认值顶）');
      }
      return io.writeText(kind, file, text, mode);
    },
  };
  // 〔H42·V4〕**心跳档一拍的断面写口**（`core/modules/heartbeat-beat.ts` 的 `ports.writeText`）：
  // 与上面 `settlementIo` 同一条时序理由（端口要先于 main 建好，main 建好立刻接上）与同一条铁律
  // （模块层不碰 `node:fs` 写口，真写＝`main.io.writeText`，kind 用既有的 `'snapshot'`）。
  // 没接上就来写 ⇒ 当场抛并点名（不兜底直写）。
  let heartbeatIoRef: WiredMain['io'] | null = null;
  const heartbeatWriteText = (file: string, text: string): { readonly chars: number } => {
    const io = heartbeatIoRef;
    if (io === null) {
      throw new Error('[ui-api-wired] 缺注入心跳拍的断面写口：main.io.writeText 还没接上'
        + '（main 建好之前不许落盘）⇒ 不写半步（不兜底直写）');
    }
    return io.writeText('snapshot', file, text);
  };
  return {
    settlementIo,
    heartbeatWriteText,
    connect: (io) => { settlementIoRef = io; heartbeatIoRef = io; },
  };
}

/**
 * 〔H42·V4〕**心跳档一拍的端口**（`config.heartbeat` 给了才装）。
 * 逐格来源：`settle`＝`entry-pipeline.settleAtEntry`（`core/refresh.ts:settle` ＋ `shouldInitiate`）、
 * `open`＝`heartbeat-tick.openOnCross`（唯一调模型处）、`queue`／`deliver`／`withState`／`clear`＝
 * `entry-pipeline.ts` 同名函数（甲案：不丢不并不改时间、交付后清空）、`writeText`＝本层的后接转交器。
 * 人设每次开口时现取（`persona()`），缺 ⇒ `''`（那一支如实不开口，不代人设）。
 */
export function heartbeatPortsOf(
  config: SignalBridgeConfig,
  beat: NonNullable<SignalBridgeConfig['heartbeat']>,
  writeText: (file: string, text: string) => { readonly chars: number },
): HeartbeatBeatPorts {
  const snapshotFile = beat.snapshotFile ?? SNAPSHOT_FILE;
  return {
    snapshotFile,
    settle: (at: number) => settleAtEntry({
      clock: config.clock,
      at,
      snapshotFile,
      ...(beat.refreshConfigFile === undefined ? {} : { refreshConfigFile: beat.refreshConfigFile }),
    }),
    open: (run, at, deadline) => openOnCross(run, {
      ...(beat.llm === undefined ? {} : { llm: beat.llm }),
      persona: beat.persona === undefined ? '' : beat.persona(),
      ...(beat.memoryFile === undefined ? {} : { memoryFile: beat.memoryFile }),
      ...(deadline === null ? {} : { deadline: { __kind: 'timestamp', epochSeconds: deadline } }),
    }, at),
    queue: queueOpenings,
    deliver: deliverPending,
    withState: withSettleState,
    clear: clearedState,
    writeText,
    ...(beat.display === undefined ? {} : { display: beat.display }),
  };
}

/** 结算装配的产物：结算体、作业表、心跳端口与两格后接写口。 */
export interface SettlementAssembly {
  readonly run: DueSettlement;
  readonly jobRunners: Partial<Record<JobRunnerKey, JobRunner>>;
  readonly heartbeatPorts: HeartbeatBeatPorts | undefined;
  readonly io: BridgeIoRefs;
}

/** 造出结算装配；main 建好后由调用方 `io.connect(main.io)` 接上两格写口。 */
export function createSettlementAssemblyOf(
  config: SignalBridgeConfig,
  table: SettlementInjectionTable,
): SettlementAssembly {
  const io = bridgeIoOf();
  const heartbeatPorts = config.heartbeat === undefined
    ? undefined
    : heartbeatPortsOf(config, config.heartbeat, io.heartbeatWriteText);
  // 〔H37／H37b／H62〕**日记备份端口**（`ports/diary-backup.ts` 的产品实现）：
  // - 落点＝本层常量 `PRODUCT_VAULT_DIR`（独立于 `PRODUCT_DIARY_DIR`，装配时用既有纯函数核一遍两域不等）；
  // - 钥＝**建档那一步**因 `POST /init/confirm` 派生的初始化件（`PRODUCT_VAULT_DIR/vault-init.log`）；
  //   本层只给落点目录，**不传状态文件路径、也不派生**（H62：入口不再各自传 statePath 派钥）；
  //   **建桥这一步不取钥**（缺件不许把四入口变成启动即红），取钥在第一次真要写备份时
  //   （`VaultNotInitializedError`，点名初始化件路径与「先完成建档初始化」）；
  // - 没有环境变量钥、没有调用方给的钥文件、没有默认密钥值 ⇒ 钥来源唯一（初始化件）；
  // - 这是**可选注入格**（不进 `SETTLEMENT_INJECTION_KEYS` 的必填九格）。
  assertSeparateStorageDomain({
    diaryStore: PRODUCT_DIARY_DIR,
    backupStore: PRODUCT_VAULT_DIR,
    memoryRetrieval: PRODUCT_MEMORY_FILE,
  });
  const diaryVault = createDiaryVault({ dir: PRODUCT_VAULT_DIR });
  const settlementRun = createDueSettlementOf(config, table, io.settlementIo, diaryVault);
  // 调度器三个作业 id ⇒ **触发一次到期结算链**（不声称「等于某一步」：`settle`／`compress`／`diary`
  // 与结算的五个 runner 不是同一套词汇，硬映射就会造假；这里只把「作业到点」变成「结算跑一遍」）。
  // 〔2026-12-08〕`creed-rearrange`（信条重排）已删：memory-v2 把「信条」并进概念级钩子，不再单独重排。
  const chainRunner: JobRunner = (call) => { settlementRun.runChain(call.dueAt); };
  const jobRunners: Partial<Record<JobRunnerKey, JobRunner>> = {
    settle: chainRunner,
    compress: chainRunner,
    diary: chainRunner,
    ...settlementRun.jobRunners,
  };
  return { run: settlementRun, jobRunners, heartbeatPorts, io };
}

/** 造结算体（`createDueSettlement` 的两个驱动入参也在这里装好）。 */
function createDueSettlementOf(
  config: SignalBridgeConfig,
  table: SettlementInjectionTable,
  io: SettlementIo,
  backup: ReturnType<typeof createDiaryVault>,
): DueSettlement {
  const settlementRun = createDueSettlement({
    // 〔动作反馈〕日切写日记时把阶段报给页面通道（`adapters/turn-progress.ts`）；本层只转交，不认识 UI。
    onDiaryPhase: (phase) => { markTurnPhase(phase, Math.floor(Date.now() / 1000)); },
    ...table,
    /**
     * 〔H36·T2〕**结算模块的落盘口**（`core/modules/due-settlement.ts:SettlementIo`）。
     * 时序原因必须「后接」：`createDueSettlement` 要先于 `createWiredMain`（main 的 `settlement.run` 由它给），
     * 而 `main.io` 那时还不存在 ⇒ 这里交一格转交器，main 一建好立刻接上。
     * - 真写＝`main.io.writeText`（`.tmp`→`rename`→回读校验，同步、失败即抛）；
     * - 没接上就来写 ⇒ 当场抛并点名（不兜底直写、不排队列等 drain）；
     * - kind 只用既有分类（`state`／`step`／`diary`／`memory`），**不新增产品写入口**。
     */
    io,
    // 〔H37〕备份端口（可选格；缺钥匙在 append 那一刻抛，不在建桥时抛）。
    backup,
    drivers: {
      // 〔H39·FA〕**心跳档**（`jobs.beat`）：驱动入参见 `beatDriverOf`。
      beat: (now, state) => beatDriverOf(config)(now, state),
      // `jobs.timer`（日历定时）：日切口径＝settlement 自己那份（数据件严格读）；周起始**由宿主给**。
      timer: (now, state) => timerDriverOf(config, settlementRun.dayCut)(now, state),
    },
  });
  return settlementRun;
}

/** 〔H39·FA〕心跳档的驱动入参：唤醒取断面派生量、率取 `core/proactive-rate.ts`、档位取数据件（缺就抛）。 */
function beatDriverOf(config: SignalBridgeConfig) {
  return (now: number, settlementState: SettlementState) => {
    /* 〔2026-12-09 所有者〕自主开口＝后续更新（不阻塞第一阶段）⇒ 数据件里关着就整拍不跑，
     * 读数记「未放出」而不是每轮刷一条 error（缺的是断面 `initParams.expressionAxes.E1`，见 _meta.gaps B-39）。 */
    const gate = readDataFile(PROACTIVE_CONFIG_FILE);
    if (gate['enabled'] === false) {
      return { skipReason: '自主开口未放出（后续更新）：app/data/proactive-config.json 的 enabled=false ⇒ 本拍不调 jobs.beat，也不读人格轴（缺 E1 的报错因此不再出现）' };
    }
    const read = readDerivedSnapshot(SNAPSHOT_FILE);
    const arousal = read.snapshot.character.derived?.['arousal'];
    if (typeof arousal !== 'number' || !Number.isFinite(arousal)) {
      throw new Error('心跳按唤醒分档，但断面缺 character.derived.arousal（不补默认值）');
    }
    const raw = readDataFile(PROACTIVE_CONFIG_FILE);
    const heartbeatConfig = raw['heartbeat'];
    if (!isPlainObject(heartbeatConfig)) throw new Error(`${PROACTIVE_CONFIG_FILE} 缺 heartbeat 段（心跳无档位；不发明默认档）`);
    const rate = proactiveRate({
      snapshot: read.snapshot,
      memory: readRateMemory(PROACTIVE_MEMORY_FILE),
      now,
      config: raw as unknown as ProactiveRateConfig,
      // 〔B-39〕四根人格轴由断面原文现读（缺 ⇒ 抛并点名；不按 0.5 顶）。
      axes: proactiveAxesOfSnapshot(readSnapshotRaw(SNAPSHOT_FILE)),
    }).rate;
    return {
      now,
      // 上一拍：结算账本的持久化键仍叫 `lastTickAt`（跑批器 `app/scripts/soak.mjs:267` 直写它，写域外 ⇒ 待归属），
      // 到 `core/scheduler.ts` 的 `BeatInput` 这一层就叫 `lastBeatAt`（「tick 不当时间用」）。
      lastBeatAt: settlementState.lastTickAt,
      arousal,
      rate,
      heartbeatConfig: heartbeatConfig as unknown as { readonly bands: readonly { readonly name: string; readonly arousalUpTo: number; readonly intervalMs: number }[]; readonly rateFallback: { readonly threshold: number | null; readonly intervalMs: number }; readonly downgradeCooldownMs: number },
      heartbeatState: settlementState.heartbeat,
    };
  };
}

/** 〔H39·FA〕日历档的驱动入参：`weekStartDay` 必须由宿主给（数据件无此登记，本层不发明）。 */
/**
 * 周起始：宿主没给就读数据件（`app/data/calendar-config.json`）。
 *
 * 〔2026-12-09〕改前只有 `/turn` 那条装配读它，`/app/open` 那条**一格都没给** ⇒ 每拍 `jobs.timer=error`
 * 「缺 weekStartDay」——日历档（日切／周／生日／年节／欠账）因此永不触发。两条入口现在同一口径；
 * 数据件也读不到才照旧报缺（不发明默认值）。
 */
function weekStartDayOfDataFile(): number | undefined {
  try {
    const raw = readDataFile('app/data/calendar-config.json');
    const value = isPlainObject(raw) ? raw['weekStartDay'] : undefined;
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6 ? value : undefined;
  } catch {
    return undefined;
  }
}

function timerDriverOf(config: SignalBridgeConfig, dayCut: DayCut) {
  return (now: number, settlementState: SettlementState) => {
    const weekStartDay = config.weekStartDay ?? weekStartDayOfDataFile();
    if (weekStartDay === undefined) {
      throw new Error('缺 weekStartDay（周起始 0–6）：宿主没给，数据件 app/data/calendar-config.json 也读不到 ⇒ 本层不发明');
    }
    if (!Number.isInteger(weekStartDay) || weekStartDay < 0 || weekStartDay > 6) {
      throw new Error(`weekStartDay 必须是 0–6 的整数（收到 ${String(weekStartDay)}）`);
    }
    return {
      now,
      // 〔H39·FA〕日历档的「上次跑点」＝`TimerInput.lastTimerAt`（原字段名 `lastTickAt`，与本档语义不合已改）。
      lastTimerAt: settlementState.lastTimerAt,
      cut: dayCut,
      weekStartDay,
      // 生日／年节表：数据件里**没有条目** ⇒ 传空表并在读数里记 gap（不假装「确实没有生日」）。
      calendar: { birthdays: [], festivals: [] },
      debts: [],
      state: { fired: settlementState.fired },
    };
  };
}
