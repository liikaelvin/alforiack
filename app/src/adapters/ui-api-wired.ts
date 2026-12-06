/**
 * adapters/ui-api-wired.ts —— **真入口的唯一装配**（`C1`：真入口统一到 `createWiredMain`）
 *
 * ## 改前（`v-chain3` 的 C1 条件：世界消息在真实运行里进不来）
 * 运行入口有两条**各起一套装配**的路：
 * 1. `adapters/ui-api.ts` 的 `createSignalBridge`：`createMain` ＋ **手写**登记一个 `turn` 模块
 *    （`core/main.ts` 的七单触发器**一个都没接**：`lifecycle`／`hibernate`／`dialogue`／`self-act` 全不在分派表里）；
 * 2. 没产出时**回退旧路**（入口直连 `runSnapshotTurn`＋`composeReplyFromReadings`）——旧路与本装配**并存**。
 * ⇒ `createWiredMain` 只在产品装配那一层通，真实运行的 HTTP／CLI 入口**不走它**，`world.said` 折到的承载信号
 * 上**没有**对话模块 ⇒ 「世界消息在真实运行里进不来」。
 *
 * ## 改后（本件就是那条唯一的路）
 * - **`createSignalBridge`**：`createMain` → **`createWiredMain`**。入队的每条外部事件都走同一套装配
 *   （`lifecycle`／`hibernate`／`dialogue`／入口自己的模块）；`dialogue` 的出话体由入口注入（本层不产话）。
 * - **`buildSignalRoutes`**：三条生命周期 `GET`（`/app/open`／`/app/close`／`/tick`）用**同一个** `createSignalBridge`；
 *   `/app/open` 可以带宿主给的 `lastSeenAt`／`deadlineEpochSeconds` ⇒ `hibernate` 产出的世界消息**当场**排进对话链
 *   ⇒ `dialogue` 模块出话 ⇒ 片区 `dialogue` 里读得到那句话（**回执随响应回交**，不假装有回应）。
 * - **旧路已删**：本文件与 `ui-api.ts` 里**没有**「没产出就回退入口直连 pipeline」的分支了；
 *   `createMain` 也不再被入口直接调用（`createWiredMain` 内部用）。
 *
 * ## 本件**不做**的
 * - 不产话、不调模型（出话体 `DialogueCompose` 由入口注入）；
 * - 不写判定（`hibernate`／`lifecycle` 的阈值全在各自单与数据件）；
 * - 不自造截止时刻／不自造 `lastSeenAt`（宿主经查询参数给；不给 ⇒ 那一条按缺项如实报错）。
 * - 写入口集不变：本文件的三条路由**全是 `GET`**（`WRITE_ACTIONS` 一字未动）。
 */

// 〔H37b〕日记保险库的密钥＝**世界种子倒序派生**（种子从既有状态文件读）⇒ 本层不再需要任何
// 「钥文件路径／环境变量」入口（H37 那条 `env[...]` 已随本单删除）。
import { env, stderr } from 'node:process';
import { existsSync, readFileSync } from 'node:fs';
// 〔scribe.post〕抄写轮：与时段整理**同一 tick 并发**起跑（独立会话／独立端口＝独立闸位；不 await）。
import { buildScribeMaterials } from './scribe-wire.js';
import { runScribeInProduct } from './scribe-inproduct.js';
import { createHostHttpGet, createHostHttpPost } from './http-post.js';
// 〔动作反馈〕阶段通道（日切写日记时标 `diarizing`）。
import { markTurnPhase } from './turn-progress.js';
import { judgeOnce } from './wall-judge-cache.js';
import {
  CURSOR_FILE,
  DIALOGUE_MODULE_ID,
  SELF_ACT_MODULE_ID,
  TIME_STEP_MODULE_ID,
  createWiredMain,
  isTriggerSignalId,
  type CachePort,
  type DialogueCompose,
  type JobRunner,
  type JobRunnerKey,
  type TriggerModuleSpec,
  type TriggerWiringOptions,
  type WiredMain,
} from '../core/main.js';
import { registerSupportEntries, SUPPORT_BINDINGS } from '../core/support-dispatch.js';
// `S2`（`h27`）：**到期结算**——五个 runner 与「每个信号处理之前先结账」的挂载点。
// 本文件只负责**装配**（落点／驱动入参／`jobRunners` 注入）；判定与文案全在
// `core/modules/due-settlement.ts` 与其引用的既有件里（本层不写任何阈值）。
import {
  SETTLEMENT_RUNNER_IDS,
  createDueSettlement,
  type DueSettlement,
  type SettlementIo,
  type SettlementRunReport,
  type SettlementState,
} from '../core/modules/due-settlement.js';
import { proactiveRate, type ProactiveAxes, type ProactiveRateConfig } from '../core/proactive-rate.js';
import { isSignalId, type Signal, type SignalId } from '../core/events.js';
import { entryOf } from '../core/cache/types.js';
// ── 〔B-29〕主链装配的六个新口（每一格都有出处；本层只接线） ─────────────────────────────────
// ② 触发器：`createWiredMain` 之后 ⇒ `createTriggerRunner`（唯一时间源；见 `adapters/trigger-wire.ts`）。
import { createProductTrigger } from './trigger-wire.js';
// 检查单：每轮 pump 的清单／打勾／漏项报警／轨迹（支持库＋落点；见 `adapters/checklist-wire.ts`）。
import { createChecklistDesk } from './checklist-wire.js';
// ⑤ 空白结算（`settleBlank` 的处理器 ＋ 它要的 `CatchUpState` 读口）。
import { createProductBlankModule } from './blank-wire.js';
import type { BlankWiringConfig } from './blank-wire.js';
// ⑦ 作息事件 ⇒ 动作留痕（既有写口 `recordScheduleAction`）。
import { recordScheduleAction } from './absence-wire.js';
// ③ 自主行动处理器 ＋ 它的写口（轮档／日记／回顾材料）＋ B-33 的三个口（行为条件／今天几篇／时机两腿）。
import { createIdleCycleModule } from '../core/modules/idle-cycle.js';
import {
  diariesTodayOf,
  rateMemoryOf,
  readIdleReviewBlocks,
  readSelfActBehaviorConfig,
  selfActGateOf,
  writeIdleDiary,
  writeIdleMessages,
} from './idle-wire.js';
import { localDayKeyOf } from '../core/idle/behaviors.js';
import { createScheduleActionModule } from '../core/modules/schedule-action.js';
import type { IdleSpeechFrame } from '../core/idle/prompt.js';
import { openPartition, readPartition } from '../core/cache/partition.js';
import { LIFECYCLE_PARAMS_FILE, loadLifecycleParams } from '../core/hibernate.js';
// 〔R2／h34〕模块不自己找依赖 ⇒ 这些实现体／数据件读取**由装配侧**取好再注入（缺一格，模块抛并点名）。
import { loadDayCut } from '../core/diary/trigger.js';
import { mergeInterruptedScenes } from '../core/subconscious/merge.js';
import { PRODUCT_SUBCONSCIOUS_STATE_FILE } from '../core/subconscious/product-wire.js';
import { settleDayBoundaryFile } from '../core/subconscious/erode-settle.js';
// 〔H96·sd〕睡眠驱动的两格：结算实现体＋数据件读后对象（模块侧不自己找依赖，仍由本层注入）。
import { settleSleepFile } from '../core/subconscious/sleep-settle-file.js';
import { SLEEP_PARAMS_FILE, loadSleepParams } from '../core/subconscious/sleep-params.js';
// 〔H36·T1〕潜意识层的**写口**（模块层不碰 `node:fs` ⇒ 由本层把 `main.io` 装上去；缺装 ⇒ 模块抛并点名）。
import { installSubconsciousIo } from '../core/subconscious/state-file.js';
import { SNAPSHOT_FILE, readSnapshot, readSnapshotRaw } from '../core/snapshot.js';
import { readDerivedSnapshot } from '../core/derive/derived-read.js';
// 〔H35·F5〕六段片区（wall→appraisal→emotion→expression→speech→turn-write）的**装配侧喂入参＋端口**：
// 数只从断面／数据件／既有实现体来，端口接的都是产品实现（逐项出处见下方「六段片区」小节的文件头表）。
// 〔H179 v4〕旧六维评价（`core/appraisal.ts`）在本适配层**已无调用点**：评价改七个数（`core/appraisal-delta.ts`），
// 情绪改九维（`core/emotion9.ts`）。本import随退役一并移除（不保留「有导入没调用」的假接线）。
import { createSemanticFilterFromModel } from '../core/protection/dimension-wall.js';
import { emotionValues, loadEmotionKernelCoefficients } from '../core/numeric/appraisal-emotion.js';
import { affectionBaseSeedOf } from '../core/init/snapshot-emotion.js';
import { presetOf, restingOf, type Pole } from '../core/init/preset-gen.js';
import { expressionBaselineFrom } from '../core/derive/expression-baseline.js';
import { derivedRowsLive } from '../core/derive/live-derived.js';
import { composeReplyFromReadings } from '../core/reply.js';
import { DEFAULT_CONSTRAINT } from '../core/injection.js';
import { TURN_SEGMENT_SCHEMA, type TurnChainOptions } from '../core/modules/turn-chain.js';
import type { FeedEmotion } from './snapshot-params.js';
import { presetParams } from './preset-feed.js';
// 〔H35·F5〕产品模型口：与 cli 入口（`cli/ui-shell.ts`／`cli/debug-page.ts`／`app/scripts/check-routes.mjs`）
// **同一个实现**（`cli/product-model.ts:createProductModel`，懒建、第一次 complete 才连端点、不读桩）。
// ⚠️ 这一行是 adapters → cli 的方向（仓内此前没有先例）：理由是「产品模型口的唯一实现落在 cli/」，
// 而 `app/scripts/*` 与产品入口都从那里取；若要消除这个方向，应把该实现搬进 adapters（不在本单写域）。
import { createProductModel } from '../cli/product-model.js';
// 〔H35·F3〕轮档落盘口：`core/trace-store.ts` 只交数据，真写由 `main.io.writeTurn` 入队（本层是唯一装配点）。
import { installTurnLanding, landingFromMainIo, turnLandingReadout } from '../core/trace-store.js';
// 〔R48〕**时间源留痕**：钟带 `timeSource()` 能力时（＝开发者模式那只被偏移过的钟）往轮档追加三格；
// 产品默认钟没有这个能力 ⇒ `stampTimeSource` 原样返回同一个对象 ⇒ 落盘字节与改前逐字相同。
// ⚠️ 方向：产品只依赖这个**中性件**（`adapters/turn-time-stamp.ts`），**不 import** `adapters/dev-window.ts`
//    —— 把观察窗那三个文件整件删掉，本文件照样编译（契约 §二「面：代码」）。
import { stampTimeSource } from './turn-time-stamp.js';
import {
  selfActConfigOf,
  type IntentSnapshot,
  type IntentTopic,
  type SelfActConfig,
} from '../core/self-act.js';
import { PROACTIVE_CONFIG_FILE, PROACTIVE_MEMORY_FILE, proactiveAxesOfSnapshot, readMemoryRows, readRateMemory } from './proactive-refresh.js';
// 〔H37／H37b〕**日记备份的唯一实现体**：本层把「落到哪个独立目录 + 种子从哪个状态文件来」装成端口注入结算件。
// 适配器不自己找落点、不读环境（`diary-vault.ts` 只收 `dir` 与 `statePath`），装配的决定留在本层。
import { createDiaryVault } from './diary-vault.js';
// 〔H37〕备份与日记正文必须**不同域**（`日记系统.md` L264／L271）：装配时用既有纯函数核一遍结构。
// ⚠️ 这是**结构性断言**（两个字符串不相等），不是「备份没进注入／检索」的证据——那条由核验方自己 grep。
import { assertSeparateStorageDomain } from '../core/diary/backup-invisibility.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { ServiceRoute } from './local-service.js';
// 〔H42·V4〕**心跳档一拍并进 main**：一拍本体在 `core/modules/heartbeat-beat.ts`（模块层不许 import 适配层），
// 它要的库函数在这里取好、经 `HeartbeatBeatPorts` 注进 `createWiredMain({ timeStep })`。
// 本层因此是「谁调哪个库」的唯一决定点，模块只做编排（与 `due-settlement.ts` 用 core 库同一分工）。
import type { HeartbeatBeatPorts } from '../core/modules/heartbeat-beat.js';
import { clearedState, deliverPending, queueOpenings, settleAtEntry, withSettleState } from './entry-pipeline.js';
import { openOnCross } from './heartbeat-tick.js';

/** 缓存根（一个片区＝一个文件 `<owner>.json`；形状见 `core/cache/partition.ts`）。 */
export const MAIN_CACHE_ROOT = 'app/runtime/cache';
/**
 * 〔R2／h34〕结算账本根（工作区根相对）＝**装配侧决定的产品落点**。
 * 模块侧已无缺省（`core/modules/due-settlement.ts` 的 `DEFAULT_SETTLEMENT_ROOT` 已删，缺 `root` 即抛）
 * ⇒ 这一格由本层给；自跑／仪器仍可经 `config.settlementRoot` 指到临时目录。
 * 该路径不是本层新造：`app/runtime/settlement/` 已是既有落点，`app/scripts/soak.mjs` 同此路径。
 */
export const PRODUCT_SETTLEMENT_ROOT = 'app/runtime/settlement';
/**
 * 〔R2／h34〕记忆库落点（工作区根相对）＝**装配侧决定的产品落点**，
 * 与 `app/data/refresh-config.json` 的 `memoryFile` 同值（模块侧已无缺省）。
 */
export const PRODUCT_MEMORY_FILE = 'app/runtime/memory.json';
/**
 * 〔H39·FC〕**记忆段（链上第 8 段 `memory-write`）为什么仍然没被喂**——三格入参逐格写「缺依据在哪」。
 *
 * 依据：审计 `h39-C.md:16`（①-2）与 `:40`（第 2 项）：本层 `inputs` 只喂 `wall`／`emotion`／`affection`／`expression`
 * 四格，`memory-write` 一格都没有 ⇒ 该段在真盘三轮**全 `missing`**，守卫 `notProduced` 恒非空；
 * 审计同时写明「来源须是真实记忆库件／已批表，**不许发明 id**」。
 *
 * 本单逐格查证的结果：**三格都拿不到有依据的值**（下面每条带出处）。按「不自定数值／不自造 id」的纪律，
 * 本层**不注入**、也不拿缺字段的数组冒充 `MemoryEntry[]`；改成在装配点把缺什么**具名**交出来
 * （`memoryWriteInjectionBlockers()` → 建桥时一行日志；段体自己的 `gaps` 只有「调用方未给」这一句，看不出为什么）。
 * ⇒ 该段仍是 `missing`，但「为什么缺」现在有装配面的读数；补值属所有者裁定（见 `app/reports/h39-FC.md` §③ 待归属 3）。
 */
export const MEMORY_WRITE_INJECTION_BLOCKERS: readonly string[] = [
  'library：产品记忆库 `app/runtime/memory.json` 的条目是 legacy 形状（`id`／`text`／`useCount`／`useEpochSeconds`／'
    + '`memoryType`／`quote`／`pending`），缺 `MemoryEntry` 必填的 `createdAtEpochSeconds`／`lastUsedAtEpochSeconds`／'
    + '`activation`（该文件自己的 `pending` 就写着「写入时刻推不出」「统一初始激活值未标定」；形状见 '
    + '`src/types/memory.ts` 的 `MemoryEntry`，初始化侧同一条见 `src/core/init/memory-seed.ts` 的 `PENDING_*`）'
    + ' ⇒ 拿它当 `library` 就是拿缺字段的数组冒充 `MemoryEntry[]`（本层不这么干）',
  'id：**没有权威来源**。产品写入口只从调用方拿 `id`（`src/core/memory/handlers/memory.ts` 的 `inputs.id`）；'
    + '`mem-seed-N` 是初始化种子号（`src/core/init/memory-seed.ts` 的 `SEED_ID_PREFIX`），不是写入号；'
    + '入口这一层手里只有 `messageId`（消息身份，不是记忆 id 命名空间）⇒ 自造 id 被审计明文禁止（`h39-C.md:40`）',
  'initialActivation：**统一初始激活值未标定**。`初始化清单.md` L392「统一初始激活值的数（标定期）」；'
    + '`app/data/preset-library.json` 的 `initialActivation: null` ＋ `activationStatus: 数值待标定`；'
    + '`src/core/init/memory-seed.ts` 的 `PENDING_ACTIVATION` 同一句 ⇒ 本层不取数（不自定数值）',
];
/** 上面那份缺口的**只读副本**（装配点／判据读它；防止调用方改到常量本身）。 */
export function memoryWriteInjectionBlockers(): readonly string[] { return [...MEMORY_WRITE_INJECTION_BLOCKERS]; }
/**
 * 〔H35·F2〕日记正文落点（工作区根相对）＝**装配侧决定的产品落点**。
 * **搬家不新造**：字面值与 `core/memory/diary-write.ts` 原常量 `RUNTIME_DIARY_DIR` 逐字相同
 * （`app/runtime/diary`）；模块侧那一格按 F4 删自定位后，本层是唯一来源。
 */
export const PRODUCT_DIARY_DIR = 'app/runtime/diary';
/**
 * 〔H37〕**日记保险库落点**（工作区根相对）＝装配侧决定的产品落点。
 * 与日记正文**不同域**（`日记系统.md` L271「**独立的加密存储**」／L264「它有自己的存储域」）：
 * 落 `app/runtime/.vault/`（点号目录：不与 `app/runtime/diary/**` 混放，也不进任何注入／检索面）。
 * 文件名与密文格式全在适配器侧（`adapters/diary-vault.ts`：单文件 `vault.log`、AES-256-GCM）——
 * **本层只给这一个目录字符串**，不自定位、不猜钥匙在哪（〔H37b〕密钥＝世界种子倒序派生，本层只把状态文件路径交给适配器）。
 */
export const PRODUCT_VAULT_DIR = 'app/runtime/.vault';
/**
 * 〔H35·F2〕轮档落点（`<turnsDir>/<turn>.json`）＝装配侧决定的产品落点。
 * 字面值与 `adapters/turn-assembly.ts:RUNTIME_TURNS_DIR` 逐字相同（`app/runtime/turns`）；
 * 〔H35·F1〕main 的 `MainDeps.artifacts.turnsDir` 由本层注入，模块侧不再自己找路径。
 */
export const PRODUCT_TURNS_DIR = 'app/runtime/turns';
/** `/turn` 的缓存片区名：本轮的产物落 `app/runtime/cache/turn.json`。 */
export const TURN_PARTITION = 'turn';

/**
 * 〔H35·F2〕`createDueSettlement` 的**注入面**（与 `core/modules/due-settlement.ts:DueSettlementOptions`
 * 上的必注入键同名同序；键集不是本层发明——逐条对应 `requireInjected(...)` 的点名串）。
 * 〔H96·sd〕**九格 → 十一格**：追加 `settleSleepFile`（长睡眠结算实现体）与 `sleepParams`
 * （`app/data/sleep-params.json` 读后注入）。`settleDayBoundaryFile` 仍在表里但已是**死注入**
 * （`erosion` runner 退役，模块侧不再有调用点）——保留只为不动这张表的既有契约。
 */
export const SETTLEMENT_INJECTION_KEYS = [
  'root',
  'cacheRoot',
  'dayCut',
  'lifecycleParams',
  'memoryFile',
  'subconsciousFile',
  'mergeInterruptedScenes',
  'settleDayBoundaryFile',
  'diaryDir',
  'settleSleepFile',
  'sleepParams',
] as const;
export type SettlementInjectionKey = (typeof SETTLEMENT_INJECTION_KEYS)[number];

/**
 * 〔H35·F2〕**装配侧缺注入 ⇒ 启动即抛并点名**（不回退默认值、不自读配置）。
 * 与模块侧的 `MissingInjectionError` 分开：这一条是「装配自己少装了一格」，
 * 抛在建桥那一句之前，因此**启动即可见**（不拖到第一次跨日结算）。
 */
export class MissingWiredInjectionError extends Error {
  /** 缺的是哪一格（`createDueSettlement.<键>`）。 */
  readonly field: string;
  /** 这一批里**所有**缺的格（一次报全，免得挤牙膏式重跑）。 */
  readonly missing: readonly string[];
  constructor(missing: readonly SettlementInjectionKey[]) {
    const fields = missing.map((key) => `createDueSettlement.${key}`);
    super(
      `[ui-api-wired] 缺注入 ${fields.join('／')}：装配点（本文件）必须把 createDueSettlement 的九格装齐；`
        + '缺格不跑半步、不拿默认值顶、不回头让模块自读配置',
    );
    this.name = 'MissingWiredInjectionError';
    this.field = fields[0] ?? '';
    this.missing = fields;
  }
}

/**
 * 〔H35·F2〕九格齐不齐：缺任一格 ⇒ 抛 `MissingWiredInjectionError` 并**一次点名全部**缺格。
 * 判据（`_tmp/h35b/**`）与装配点走**同一个函数**——少一格就真抛，不是只在报告里写。
 */
export function assertSettlementInjections(
  resolved: Readonly<Partial<Record<SettlementInjectionKey, unknown>>>,
): void {
  const missing = SETTLEMENT_INJECTION_KEYS.filter((key) => {
    const value = resolved[key];
    return value === undefined || value === null;
  });
  if (missing.length > 0) throw new MissingWiredInjectionError(missing);
}

/** 〔H35·F2〕九格注入的**来源读数**（每格的值从哪来；随三条生命周期路由的响应回交，核验不用猜）。 */
export interface SettlementInjectionReadout {
  readonly key: SettlementInjectionKey;
  /** `config`＝调用方注入／`product-constant`＝装配侧产品常量／`data-file`＝数据件读后注入／`impl`＝实现体引用。 */
  readonly source: 'config' | 'product-constant' | 'data-file' | 'impl';
  /** 数据件／实现体的具体出处（没有就写 `null`，不填占位字串）。 */
  readonly from: string | null;
}


/**
 * 四个**外部事件**（产品入口上能观测到的动作名）。
 *
 * ⚠️ `tick` **不是** `SIGNAL_IDS` 的元素、也**不是** `core/main.ts:TRIGGER_SIGNAL_IDS` 的名字：
 *    `tick` 折到既有信号 `s14.time`（`EVENT_SIGNALS`）；其余三条（`user.said`／`app.open`／`app.close`）
 * 〔H39·FA〕`tick` 在这里**只是个外部事件名**（宿主按它发请求 / 判据按 `GET /tick` 探测），其语义是
 *    **心跳档的一拍**（时间节拍）。代码内的档位／驱动／函数名一律叫 `beat`；事件名沿用旧契约，改名要动
 *    `app/scripts/check-routes.mjs`／`check-wiring.ts`（写域外）⇒ 已登记为待归属。
 *    是触发器名，直接走 `WiredMain.trigger()`（承载信号与折法归 `core/main.ts:TRIGGER_CARRIER`，本件不另立表）。
 */
export const EXTERNAL_EVENTS = ['user.said', 'app.open', 'app.close', 'tick'] as const;
export type ExternalEvent = (typeof EXTERNAL_EVENTS)[number];

/** 外部事件 → 既有信号（**只给不是触发器名的那些**；已收窄的触发器名走 `trigger()`，不经本表）。 */
export const EVENT_SIGNALS: Readonly<Record<ExternalEvent, SignalId>> = {
  'user.said': 'turn.open',
  'app.open': 'turn.open',
  'app.close': 'turn.close',
  tick: 's14.time',
};

/** 外部事件 → 信号 id：清单里若有同名信号**优先用它**（本函数不另立清单）。 */
export function signalForEvent(event: string): SignalId {
  if (isSignalId(event)) return event;
  const mapped = (EVENT_SIGNALS as Readonly<Record<string, SignalId | undefined>>)[event];
  if (mapped === undefined) throw new Error(`未知外部事件：${JSON.stringify(event)}（可用：${EXTERNAL_EVENTS.join('／')}）`);
  return mapped;
}

/** 默认信号日志：写标准错误（服务进程的日志流）；CLI 显式传 `stdout`。 */
export const defaultSignalLog = (line: string): void => { stderr.write(`${line}\n`); };

/** 一次 JSON 往返（缓存条目本来就是 JSON；两条路拿到的形状由此**同一个来源**）。 */
export const roundTripData = (value: unknown): Record<string, unknown> => JSON.parse(JSON.stringify(value)) as Record<string, unknown>;

/**
 * **盘上缓存端口**（`core/main.ts` 的 `CachePort` 实现）：
 * - 读＝该片区**最新一条**条目的 `data`（片区文件不存在 ⇒ `null`，**不是** `{}`）；
 * - 写＝**追加**一条条目：`{trace, owner, created, data}`，`created`＝本条信号的时刻 `trace.at`（**不另读钟**）。
 * 过期丢弃（>7 天）不在这里做——本端口不实现 `expire` ⇒ `core/main.ts` 按它的口径**自扫**（`via='main-disk'`）。
 */
export function createDiskCachePort(root: string = MAIN_CACHE_ROOT): CachePort {
  return {
    read: (owner) => {
      const all = readPartition(root, owner);
      const last = all.length === 0 ? null : all[all.length - 1];
      return last === null ? null : (last.data as Readonly<Record<string, unknown>>);
    },
    write: (owner, data, trace) => {
      openPartition(root, owner).put(entryOf({ trigger: trace.trigger, at: trace.at, seq: trace.seq, owner, created: trace.at, data }));
    },
  };
}

/** 入口自己的模块（`p2` 只用到 `id`／`on`／`run` 三样；`requires`／`provides` 空桩＝如实「还没声明」）。 */
export interface SignalModuleSpec {
  readonly id: string;
  readonly on: readonly SignalId[];
  readonly run: (context: SignalModuleContext) => Promise<Record<string, unknown>> | Record<string, unknown>;
  /**
   * 〔量速·一轮算三遍的修法〕**这条承载信号到底该不该跑本模块**。
   * 分派按**承载信号**（`turn.open`）挂：心跳 tick／自主行动也走 `turn.open`，
   * 不分青红皂白就跑 ⇒ 一条用户消息会把整轮算 2–3 遍（实测 25s 里有 18s 花在重复计算上）。
   * 给了 `matches` 且为 `false` ⇒ 本模块这一拍**什么都不做**（不写片区、不出话）。
   */
  readonly matches?: (signal: Signal) => boolean;
}

/**
 * 〔turn.post〕**模块能用的写口**（装配侧给，永远指向同一个 `main.io`）。
 *
 * 为什么要有这一格：整理那一拍要把「边界标记／缺口」落回断面，而落盘只许走**一处**
 * （`main.io.writeText('snapshot', …)`，`WRITE_ACTIONS` 仍恰 5 条）。模块自己拿不到 `main.io`
 * （`main.io` 在 `createSignalBridge` 里建好），故由装配侧在这一格里交给它——与
 * `heartbeat-beat` 的 `ports.writeText` 是同一种后接手法（内存里转交，不新开写入口）。
 */
export interface SignalModulePorts {
  /** 断面写口（`main.io.writeText('snapshot', …)`；`.tmp`→`rename`→回读校验仍是那一套）。 */
  readonly writeSnapshot: (path: string, text: string) => { readonly chars: number };
  /**
   * 〔双泵·单写者〕**后台边界写口**（`main.io.writeText('state', <边界件>, …)`）。
   *
   * 为什么后台不写断面：断面**只有前台一个写者**（`docs/plan-call-chain.md` v2 §2.2 第 3 条）。
   * 后台整理把「边界＋缺口」写进自己的 `state/tidy-boundary.json`；前台下一轮开头读它，
   * 并进那一轮**唯一一次** snapshot 写。写口仍是 `main.io`（不新开第二条写盘），`WRITE_ACTIONS` 不变。
   */
  readonly writeTidyBoundary: (text: string) => { readonly chars: number };
  /**
   * 〔creed.post〕**信念链待处理标记的写口**（`main.io.writeText('state', state/creed-pending.json, …)`）。
   *
   * 与 `writeTidyBoundary` 同一种后接手法（内存里转交，**不新开写入口**、`WRITE_ACTIONS` 仍恰 5 条）：
   * 整理那一拍写「哪些桩待跑」，creed 拍跑完一个桩就把它从 `pending` 挪进 `done`。
   */
  readonly writeCreedPending: (text: string) => { readonly chars: number };
}

/** 模块 `run` 的上下文（`now`＝本拍 main 的 `roundAt`；`ports` 见 {@link SignalModulePorts}）。 */
export interface SignalModuleContext {
  readonly signal: Signal;
  readonly now: number;
  /** 写口（装配侧给；没接上（直连 `createWiredMain` 的自跑）⇒ 缺席，模块须如实抛，不静默跳过）。 */
  readonly ports?: SignalModulePorts;
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * `R3` · **自主行动（T5）的接线**：`selfAct` 不再是一个写死的 `false`
 *
 * ## 改前（缺陷）
 * `triggers.selfAct` 硬写 `false` ⇒ `core/main.ts` 不登记模块 `self-act` ⇒ **`intent` 信号永远产不出**，
 * 「自主行动可达」在真实入口上不成立（核验方 `V` ③ 的一半）。
 *
 * ## 改后（本段）
 * 三样输入**各回各的真来源**，装配时按真实能力决定挂不挂：
 * - `config`：`app/data/lifecycle-params.json`（`proactiveCooldownMinutes`）＋ `app/data/proactive-config.json`
 *   （率的两腿与 `heartbeat.rateFallback.threshold`）经 `core/self-act.ts:selfActConfigOf` 装出；
 * - `snapshot`：**每次判定现取**——经派生读口 `readDerivedSnapshot`（派生块现算、不落盘），供情绪偏离与矛盾张力；
 * - `topics`（料）：**每次判定现取**记忆库条目（`adapters/proactive-refresh.ts:readMemoryRows`，键 `entries`／`memories`），
 *   一条记忆＝一个话题；空库 ⇒ 空表 ⇒ `decideIntent` 给「无料可提」的原因（不编料）。
 *
 * ## ⚠️ 同话题窗（`topicRepeatWindowMinutes`）：数据件仍无条目 ⇒ 由**本入口注入**已授权的数（不新增数值）
 * `core/self-act.ts` 的 `topicRepeatWindowMinutes`（同话题窗口）**在 `app/data/lifecycle-params.json` 里没有条目**
 * （多份报告与 `team/spec-triggers.md:TRG-G02` 登记同一缺口；数据件写域不在本单）。但「自主行动可达」是所有者本批硬口径，
 * 而缺这一格曾使模块**根本不登记** ⇒ `intent` 在产品口径下产不出。故取数顺序写成三步、**每个数都有出处**：
 * 1. 调用方注入（自跑／仪器换值用）；
 * 2. `lifecycle-params.json` 的同名键（`{value,…}` 信封或裸数）——数据件补上后**自动优先**，本层不改；
 * 3. 同文件**已授权的** `proactiveCooldownMinutes`（本批派单硬口径「自主行动冷却 10 分钟」）⇒ 口径＝
 *    「同一话题在冷却窗内不重复」（`team/spec-proactive.md` §3 硬约束「同一件事不许重复主动提」的最保守落地）。
 *    **本层不发明任何数**：用的是数据件里已有的值；来源写进读数 `topicRepeatWindowMinutesSource`，别处不会误当所有者值。
 * 三步都取不到（数据件缺冷却键／非正数）⇒ 仍**不登记**并在 `reason` 里点名（不静默半接线、不拿别的数顶）。
 * ⚠️ 待所有者裁：`topicRepeatWindowMinutes` 的**独立**取值（长于冷却窗时为更紧的去重）。定了只改数据件键，不动代码。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 自主行动判定要的三样（`config` 装配时定；`snapshot`／`topics` 每次判定现取）。 */
export interface SelfActSources {
  readonly config: SelfActConfig;
  readonly snapshot: () => IntentSnapshot;
  readonly topics: () => readonly IntentTopic[];
  /** 〔B-39〕四根人格轴（现取；缺 ⇒ 判定抛，不按 0.5 顶）。 */
  readonly axes: () => ProactiveAxes;
}

/** 装配自主行动时可换的来源（只给自跑／测试换路径；产品装配用缺省值）。 */
export interface SelfActInjection {
  readonly memoryFile?: string;
  readonly snapshotFile?: string;
  readonly lifecycleParamsFile?: string;
  readonly proactiveConfigFile?: string;
  /**
   * 同话题窗口（分钟）——缺省走三步取数（见上「同话题窗」）：注入 → `lifecycle-params.json` 同名键 →
   * 同文件已授权的 `proactiveCooldownMinutes`（口径＝冷却窗内不重复同一话题）。
   */
  readonly topicRepeatWindowMinutes?: number;
}

/** 自主行动的接线读数（随 `/tick`／`/app/open`／`/app/close` 的 `wiring` 块回交）。 */
export interface SelfActWiringReadout {
  /** 是否登记了模块 `self-act`（`false` ⇒ `intent` 产不出，`reason` 写为什么）。 */
  readonly registered: boolean;
  readonly reason: string;
  /** 记忆库条目数（读不到 ⇒ `null`，不填 0 冒充空库）。 */
  readonly memoryRows: number | null;
  /** 本次用的同话题窗口（三步都取不到 ⇒ `null`）。 */
  readonly topicRepeatWindowMinutes: number | null;
  /** 这个窗从哪来（`null`＝没取到）——「数据件条目／入口推导」在读数里分开，不给后续核验留歧义。 */
  readonly topicRepeatWindowMinutesSource: string | null;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读一份数据件（缺／坏 JSON ⇒ 抛，不静默当空）。 */
const readDataFile = (file: string): Record<string, unknown> => {
  let text: string;
  try {
    text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  } catch (error) {
    throw new Error(`自主行动装配读不了数据件（${file}）：${(error as Error).message}`);
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!isPlainObject(parsed)) throw new Error('不是 JSON 对象');
    return parsed;
  } catch (error) {
    throw new Error(`自主行动装配读到坏数据件（${file}）：${(error as Error).message}`);
  }
};

/** 数据件的两种写法（裸数／`{value, source|gap}` 信封）⇒ 取数（缺 ⇒ `undefined`，不补）。 */
const unwrapValue = (raw: unknown): unknown => (isPlainObject(raw) ? raw['value'] : raw);

/**
 * 矛盾张力取哪个派生键：`core/self-act.ts` 明写「两种拼写都在仓里出现过」
 * （`compile/derived-current.ts` 用 `emo_ambivalence`，盘上断面用 `ambivalence`）⇒ 按**断面里实际有的那个**指认，
 * 两个都没有 ⇒ 抛（不猜键名、不以 0 顶）。
 */
const TENSION_DERIVED_KEYS = ['emo_ambivalence', 'ambivalence'] as const;

function tensionDerivedKeyOf(snapshotFile: string): string {
  const read = readDerivedSnapshot(snapshotFile);
  const derived = (read.snapshot.character as unknown as Record<string, unknown>)['derived'];
  if (!isPlainObject(derived)) {
    throw new Error(`断面 ${snapshotFile} 的 character.derived 读不到（矛盾张力要从它取；不以 0 顶、不猜键名）`);
  }
  const key = TENSION_DERIVED_KEYS.find((name) => typeof derived[name] === 'number');
  if (key === undefined) {
    throw new Error(`断面 ${snapshotFile} 的 character.derived 里没有 ${TENSION_DERIVED_KEYS.join('／')} 任一个（实有键：${Object.keys(derived).join('／')}）`);
  }
  return key;
}

/** 记忆库条目 → 料（一条记忆＝一个话题；`topicKey` 用条目 id，跨拍稳定）。 */
function topicsOf(memoryFile: string): readonly IntentTopic[] {
  return readMemoryRows(memoryFile).map((row): IntentTopic => ({
    topicKey: row.id,
    topicLabel: row.text === '' ? row.id : row.text,
    source: 'memory',
  }));
}

/** 同话题窗一格的取值 ＋ **出处**（`source` 进读数，不让人把入口推导误当数据件条目）。 */
interface WindowPick {
  readonly minutes: number;
  readonly source: string;
}

/**
 * 同话题窗的三步取数（见文件头「同话题窗」）：注入 → 数据件同名键 → 已授权的 `proactiveCooldownMinutes`。
 * **只搬数据件里已有的数**，不新增任何数值；三步都取不到 ⇒ `null`（调用方据此不登记并报原因）。
 */
function pickTopicRepeatWindow(
  injection: SelfActInjection,
  lifecycle: Readonly<Record<string, unknown>>,
): WindowPick | null {
  const usable = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
  if (injection.topicRepeatWindowMinutes !== undefined) {
    if (!usable(injection.topicRepeatWindowMinutes)) return null;
    return { minutes: injection.topicRepeatWindowMinutes, source: '调用方注入（自跑／仪器）' };
  }
  const own = unwrapValue(lifecycle['topicRepeatWindowMinutes']);
  if (usable(own)) return { minutes: own, source: 'app/data/lifecycle-params.json 的 topicRepeatWindowMinutes' };
  const cooldown = unwrapValue(lifecycle['proactiveCooldownMinutes']);
  if (usable(cooldown)) {
    return {
      minutes: cooldown,
      source: '入口推导：app/data/lifecycle-params.json 的 proactiveCooldownMinutes（同话题窗数据件无条目 ⇒ 口径＝冷却窗内不重复同一话题；未新增数值）',
    };
  }
  return null;
}

/**
 * 装出 `triggers.selfAct`：能装则装（`value` 是模块选项），装不出则 `value=false` 并把原因写清。
 * **不抛**：数据件读不了／断面读不了都折成 `registered:false`＋`reason`（三条生命周期路由照常 200，
 * 缺口在 `wiring.selfAct` 里读得到，不静默）。
 */
export function buildSelfActWiring(injection: SelfActInjection = {}): {
  readonly value: TriggerWiringOptions['selfAct'];
  readonly readout: SelfActWiringReadout;
} {
  const memoryFile = injection.memoryFile ?? PROACTIVE_MEMORY_FILE;
  const snapshotFile = injection.snapshotFile ?? SNAPSHOT_FILE;
  const readMemoryCount = (): number | null => {
    try {
      return readMemoryRows(memoryFile).length;
    } catch {
      return null;
    }
  };
  try {
    const lifecycle = readDataFile(injection.lifecycleParamsFile ?? LIFECYCLE_PARAMS_FILE);
    const proactive = readDataFile(injection.proactiveConfigFile ?? PROACTIVE_CONFIG_FILE);
    const picked = pickTopicRepeatWindow(injection, lifecycle);
    if (picked === null) {
      return {
        value: false,
        readout: {
          registered: false,
          reason: '同话题窗取不到数（缺依据）：调用方没注入、app/data/lifecycle-params.json 没有 topicRepeatWindowMinutes、'
            + '同文件的 proactiveCooldownMinutes 也不是正数 ⇒ 自主行动模块不登记（不发明数值、不拿别的键顶替；补上同名键即自动优先）',
          memoryRows: readMemoryCount(),
          topicRepeatWindowMinutes: null,
          topicRepeatWindowMinutesSource: null,
        },
      };
    }
    const window = picked.minutes;
    const tensionKey = tensionDerivedKeyOf(snapshotFile);
    const config = selfActConfigOf({ lifecycle, proactive, topicRepeatWindowMinutes: window, tensionDerivedKey: tensionKey });
    return {
      value: {
        config,
        snapshot: (): IntentSnapshot => ({ character: readDerivedSnapshot(snapshotFile).snapshot.character }),
        topics: (): readonly IntentTopic[] => topicsOf(memoryFile),
        // 〔B-33〕时间腿的输入（记忆面）；`#70②`「两条腿：情绪腿 ＋ 时间腿」，不给就只有一条腿。
        memory: () => rateMemoryOf(memoryFile),
        // 〔B-39〕五个派生量的自变量：四根人格轴（缺 ⇒ 判定抛并点名，不按 0.5 顶）。
        axes: () => proactiveAxesOfSnapshot(readSnapshotRaw(snapshotFile)),
      },
      readout: {
        registered: true,
        reason: `已登记：张力键 ${tensionKey}；料＝记忆库 ${memoryFile} 的条目；同话题窗 ${String(window)} 分钟（来源：${picked.source}）`,
        memoryRows: readMemoryCount(),
        topicRepeatWindowMinutes: window,
        topicRepeatWindowMinutesSource: picked.source,
      },
    };
  } catch (error) {
    return {
      value: false,
      readout: {
        registered: false,
        reason: `自主行动装配失败（如实报，不静默半接线）：${error instanceof Error ? error.message : String(error)}`,
        memoryRows: readMemoryCount(),
        topicRepeatWindowMinutes: null,
        topicRepeatWindowMinutesSource: null,
      },
    };
  }
}

export interface SignalBridgeConfig {
  readonly clock: ClockSource;
  readonly log: (line: string) => void;
  /**
   * 入口自己的模块（例：`turn`）——作为 `createWiredMain` 的 `triggers.extra` 登记
   * （**不再**在装配外面另起一份分派表）。不给 ⇒ 这条信号上只有触发器批那几个模块。
   */
  readonly module?: SignalModuleSpec;
  /**
   * 〔turn.post〕除 `module` 之外**还要在同一条桥上登记的**入口模块（例：整理那一拍的 `turn.post`）。
   * 与 `module` 同一个登记处（`triggers.extra`），不是第二张分派表。
   *
   * ⚠️ 〔双泵·v2〕登记≠开跑：整理不再由本桥的 `run()` 抽干，而由入口在 `/turn` **返回之后**
   * 调 `startBackgroundPostTurn(...)`（后台队列 ＋ `setImmediate`，不 await）。v1 的
   * `postTurn?: boolean`（开跑前 `await` 一拍卖整理）已删——那正是「用户替上一轮买单」的成因。
   */
  readonly modules?: readonly SignalModuleSpec[];
  /**
   * 世界消息的**出话体**（`world.said` 的 `dialogue` 模块用它；与 `user.said` 那条链**同一个实现**）。
   * 不给 ⇒ 建库时由 `createWiredMain` 当场抛（点名缺什么，不静默半接线）。
   */
  readonly dialogue: DialogueCompose;
  /**
   * 世界消息进对话链时**宿主给的绝对截止时刻**（epoch 秒）——转给 `hibernate` 的两条世界提示。
   * 不给 ⇒ 那一条 emit 不带该键，对话链按「缺截止时刻」如实报错（本层不自造预算）。
   */
  readonly worldDeadlineEpochSeconds?: number;
  /** 缓存根（缺省＝`MAIN_CACHE_ROOT`）；同时交代给 `createMain` 的过期清理根（同一目录）。 */
  readonly cacheRoot?: string;
  readonly cursorFile?: string;
  /** 泵完之后另外**读回哪几个片区**（例：`['dialogue']`）——读数进 `BridgeRun.readouts`，不塞进 `data`。 */
  readonly readouts?: readonly string[];
  /**
   * `R3`：自主行动的来源（缺省＝按真实数据件装：`buildSelfActWiring({})`）。
   * 显式给 `false` ＝**明确关掉**（接线读数写「调用方显式关掉」，不再是产品默认）。
   */
  readonly selfAct?: SelfActInjection | false;
  /**
   * `S2`：**到期结算账本根**（装配侧缺省＝`PRODUCT_SETTLEMENT_ROOT`；模块侧无缺省，缺 `root` 即抛）。
   * 自跑／仪器指到临时目录；产品用 `PRODUCT_SETTLEMENT_ROOT`。
   */
  readonly settlementRoot?: string;
  /**
   * `S2`：日历定时的**周起始**（0＝周日 … 6＝周六）——**由宿主给**（`/app/open?weekStartDay=…`）。
   * 本层与数据件都**没有**这个值的登记 ⇒ 不给就不调 `jobs.timer`，读数里点名叫宿主补（不发明周起始）。
   */
  readonly weekStartDay?: number;
  /**
   * `S2`：潜意识状态文件（`erosion` runner 的落点；缺省＝`core/subconscious/product-wire.ts` 的产品路径）。
   * **只给自跑／门禁／仪器换路径**：把它们指到 `_tmp/**`，跑测试就不会碰真实 `app/runtime/subconscious/state.json`。
   */
  readonly subconsciousFile?: string;
  /**
   * 〔H42·V4〕**心跳档一拍的注入**（只给 `GET /heartbeat` 那条桥）。
   * - 给了 ⇒ 这条桥的 `s14.time` 监听者是**实现体**（`core/modules/heartbeat-beat.ts:createHeartbeatBeatSpec`）：
   *   结算 → 判断 → 有 `proactive_cross` 才开口 → 甲案交付 → 断面经 `main.io.writeText('snapshot', …)` 写回；
   *   端口（结算／开口／队列／交付／写口）由本层装，人设／模型／路径由这一格给。
   * - 不给 ⇒ 仍是 `timeStepModule()` 的 `status='unimplemented'` 回执（口径不变；`/tick` 那条桥就是这一态）。
   * `llm`／`persona` 只在「真开口」那一刻被用到；缺 ⇒ 那一支**如实不开口**（不代人设、不编一句）。
   */
  readonly heartbeat?: {
    readonly llm?: Llm;
    readonly persona?: () => string;
    readonly snapshotFile?: string;
    readonly refreshConfigFile?: string;
    readonly heartbeatConfigFile?: string;
    readonly memoryFile?: string;
    readonly display?: (line: string) => void;
  };
  /**
   * 〔B-29 ③〕**空闲循环的三个端口**（可选；缺 `ask` ⇒ 模块如实记 `status:'skipped'`＋「模型口未注入」）：
   * - `ask`：一次模型调用（"那一格"正文 ⇒ 她的回话）；
   * - `speech`：把"那一格"装回**总提示词**（现成实现＝`core/idle/prompt.ts:idleSpeechFactoryOf`；
   *   它的材料来自说话段那一份，装配归 B-28 的后续单 ⇒ 本层**不自造**一份提示词骨架）；
   * - `materials`：迭代 1 的回顾材料（缺省＝`adapters/idle-wire.ts:readIdleReviewBlocks()` 的三块）。
   * 写盘口（轮档／日记／查期待）**本层给**：全走既有写口（`writeIdleMessages`／`writeIdleDiary`／
   * `lookupIdleExpectations`），不新增写入口。
   */
  readonly idle?: {
    readonly ask?: (prompt: string, speech?: IdleSpeechFrame, at?: number) => Promise<string> | string;
    readonly speech?: (cell: string, index: number) => IdleSpeechFrame;
    readonly materials?: () => string | null;
    /** 轮档落点（缺省＝产品轮档目录）；「她说的话」写这里（`origin:'idle'`）。 */
    readonly turnsDir?: string;
    /** 记忆库落点（缺省＝产品记忆库）；日记走既有日记写口。 */
    readonly memoryFile?: string;
    /** 日记目录（缺省＝产品日记目录）。 */
    readonly diaryDir?: string;
    /** 认知层文件（缺省＝`app/runtime/cognition.json`）；回顾材料用。 */
    readonly cognitionFile?: string;
    /**
     * **已废止**〔B-33〕：迭代上限不再可注入——所有者 `DECISIONS #70⑤` 逐字「有几个候选行为就问几次」，
     * 上限＝候选数（`core/idle/behaviors.ts:behaviorCapOf`）。留这一格只为旧调用方编译得过；传了也不读。
     */
    readonly maxIterations?: number;
  };
  /**
   * 〔B-29 ⑤〕**空白结算的材料覆盖**（只给判据／自跑；产品路径不传 ⇒ 从断面与数据件严格读，
   * 缺哪一路就记 `skipped` 并点名，见 `adapters/blank-wire.ts`）。
   */
  readonly blank?: BlankWiringConfig;
  /** 〔B-29〕检查单轨迹的落点（缺省＝`app/runtime/trace/checklist.jsonl`；自跑指到 `_tmp/**`）。 */
  readonly checklistTraceFile?: string;
  /** 〔B-29〕逐步 trace 的读点（缺省＝`core/trace/step-trace.ts:STEP_TRACE_FILE`；自跑与上一条同根）。 */
  readonly stepTraceFile?: string;
}

/** 泵完之后的一条处理读数（来自 `PumpReport.processed`）。 */
export interface BridgeStep {
  readonly seq: number;
  readonly id: string;
  readonly modules: readonly string[];
  readonly wrote: number;
  readonly emits: readonly string[];
}

/** 一次「翻译→入队→泵」的读数：`data`＝`module` 那个片区的最新条目；`readouts`＝另外点名的片区。 */
export interface BridgeRun {
  readonly event: string;
  readonly signal: string | null;
  readonly seq: number | null;
  readonly steps: readonly BridgeStep[];
  /**
   * 〔turn.post · v1 遗留形状〕**恒为空数组**：v1 时是「进桥前先 `await` 一拍卖掉上一轮排下的整理」的读数；
   * v2 已把整理挪到 **`/turn` 返回之后**的后台泵（`startBackgroundPostTurn`）⇒ 本拍不再有整理信号。
   * 字段保留只为报文形状不突变（页面／脚本读它读到的是「这一拍没有整理」）。
   */
  readonly postSteps?: readonly BridgeStep[];
  /** 〔turn.post · v1 遗留形状〕**恒为 `null`**（理由同上一条：整理不在本拍）。 */
  readonly postError?: string | null;
  readonly data: Record<string, unknown> | null;
  readonly readouts: Readonly<Record<string, Record<string, unknown> | null>>;
  readonly error: string | null;
  /**
   * `S2`：**本次的到期结算读数**（每条信号处理之前跑的那一次）——跨过几天、五个 runner 各写了什么、
   * `jobs.timer`（日历档）／`jobs.beat`（心跳档）的调用与收据。不塞进 `data`（它不是某个模块的片区）。
   */
  readonly settlement: {
    readonly crossedDays: readonly string[];
    readonly steps: readonly { readonly runner: string; readonly status: string; readonly ms: number; readonly reason: string; readonly gaps: readonly string[] }[];
    readonly drivers: readonly { readonly driver: string; readonly status: string; readonly calls: readonly string[]; readonly receipts: readonly string[]; readonly reason: string }[];
    readonly error: string | null;
  } | null;
}

export interface SignalBridge {
  /** 这一次运行真正在用的装配（`createWiredMain` 的产物，含 `wiring()` 接线表）。 */
  readonly main: WiredMain;
  /** `R3`：自主行动这一路的接线读数（挂没挂、为什么）——随三条生命周期路由的 `wiring` 块回交。 */
  readonly selfAct: SelfActWiringReadout;
  /** `S2`：到期结算的装配体（`jobRunners` 非空；`state()`／`lastRun()` 是账本读数）。 */
  readonly settlement: DueSettlement;
  /** 〔H35·F2〕九格注入的来源读数（每格的值从哪来；缺格时这里根本到不了——建桥就抛了）。 */
  readonly settlementWiring: readonly SettlementInjectionReadout[];
  readonly run: (request: { readonly event: ExternalEvent; readonly payload?: Readonly<Record<string, unknown>> }) => Promise<BridgeRun>;
}

/** 入口模块 → 触发器批的模块形状（`on[]` 里的名字按 `core/main.ts:carrierOfSignal` 折到承载信号）。 */
function asTriggerModule(spec: SignalModuleSpec, portsOf: () => SignalModulePorts | null): TriggerModuleSpec {
  return {
    id: spec.id,
    on: [...spec.on],
    requires: [],
    provides: [],
    handle: async ({ signal, now }) => {
      // 〔量速〕不是这一拍的活 ⇒ 原样交空（不写片区、不出话、不调模型）
      if (spec.matches !== undefined && !spec.matches(signal)) return { patch: [], emits: [] };
      const ports = portsOf();
      const context: SignalModuleContext = { signal, now, ...(ports === null ? {} : { ports }) };
      return { patch: [{ owner: spec.id, data: await spec.run(context) }], emits: [] };
    },
  };
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔调用链·turn.post〕**「回合之后」那一拍：把整理挪出 `/turn` 的等待路径**
 *
 * ## 病根
 * `runTurnRound` 里「时段收尾整理（跨段那轮实测 ~120s）＋ 整理后信念链」排在 `return` **之前**
 * ⇒ 用户得等它跑完才拿到回复（实测 `roundTrip=119971ms`，`docs/plan-call-chain.md`）。
 *
 * ## 改法（v2：**后台泵**，见 `docs/plan-call-chain.md` v2 §2.3–2.4）
 * - `/turn` 出话＋断面落盘＋聊天记录完成后就返回；
 * - 返回之后入口调 `startBackgroundPostTurn(...)`：整理进 **main 的后台队列**（`enqueueBackground`）＋
 *   `setImmediate` 起 **`pumpBackground`**，**不 await** ⇒ 整理不占这一轮的等待路径；
 * - 后台泵**不推游标**、不参与重放判定；后台只写自己的文件（话题库／池／`state/tidy-boundary.json`），
 *   断面仍只有前台一个写者（前台下一轮读边界件，并进那一轮唯一一次 snapshot 写）。
 *
 * ## v1 为什么不成立（已推翻，留档）
 * v1 把排期存在本层进程内待办表里，由**下一次 `/turn` 开跑前** `await main.pump()` 跑掉 ⇒
 * 用户第二轮替上一轮买单：实测第 2 轮 `total=184331ms`，其中 `tidy=157719ms`。
 *
 * ## 为什么 v2 不需要那张进程内表
 * 每次 HTTP 请求都**新建**一套 `createSignalBridge`（main 的内存队列随请求结束而消失），
 * 所以 v2 把「排期 → 信号 → 后台泵」三件事都放在**同一个请求的闭包里**（`bridge.main` 仍活着，
 * 后台泵跑完才释放）—— 跨请求不需要任何共享台账。
 *
 * ## 边界
 * 只有 `/turn` 那条桥登记并起后台泵（整理那一拍要用入口的配置：模型口／断面路径／会话档案）。
 * 其它路由（`/tick`／`/app/open`／`/app/close`）不登记 `turn.post`（不假装能跑）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** `turn.post` 的片区名（与信号同 id：模块只写自己的片区）。 */
export const TURN_POST_PARTITION = 'turn.post';

/**
 * 〔双泵·单写者〕**后台边界件**：`state/tidy-boundary.json`（产品运行目录是 `product/` ⇒ 真落
 * `product/state/tidy-boundary.json`；与 `product/state/logs`／`window-url.txt` 同一层）。
 *
 * 为什么要有这个文件：整理挪到后台之后，后台**不能再写断面**（断面只有前台一个写者）。
 * 后台把自己的结果（上次整理到哪／这次的缺口／要并进断面的那点东西）写进这里；
 * 前台下一轮开头读一次，并进那一轮唯一一次 snapshot 写。
 *
 * 形状（`TidyBoundaryRecord`）：
 * ```json
 * { "schema": "tidy-boundary/1", "at": 1764…000, "atEpochSeconds": 1764…, "daypartKey": "2026-…-#深夜",
 *   "gap": "时段收尾失败：…" | null,
 *   "patch": { "character": { "lastTidyAt": …, "lastTidyGap": … } } }
 * ```
 */
export const TIDY_BOUNDARY_FILE = 'state/tidy-boundary.json';
/** 边界件的 schema（坏形状**抛**，不静默当「没有边界」）。 */
export const TIDY_BOUNDARY_SCHEMA = 'tidy-boundary/1';

/** 后台写、前台读的那一份边界件的形状（`patch` 是「要并进断面的补丁」）。 */
export interface TidyBoundaryRecord {
  readonly schema: typeof TIDY_BOUNDARY_SCHEMA;
  /** 上次整理成功的时刻（epoch 毫秒）；一次都没整理过 ⇒ `0`。 */
  readonly at: number;
  /** 同上（epoch 秒）。 */
  readonly atEpochSeconds: number;
  /** 上次整理成功的时段键（幂等键）；一次都没整理过 ⇒ `''`。 */
  readonly daypartKey: string;
  /** 最近一次整理的失败／跳过原因（`null`＝没有缺口）。 */
  readonly gap: string | null;
  /** 待并进断面的补丁（前台下一轮并进那一轮唯一一次 snapshot 写）。 */
  readonly patch: Record<string, unknown>;
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔creed.post〕**信念链的待处理标记**（`state/creed-pending.json`）
 *
 * ## 为什么要有这个文件
 * 信念链（征兆→推荐→选举→计票→升核心→成长）原来**跟着整理那一拍**跑（`postTurnWork` 的 ④）。
 * 它一轮要花好几次模型调用、还要跑完整条链，跟整理挤在同一拍里 ⇒ 一拍到底跑多久全看信念链。
 * 现在拆开：整理**只置标记**（哪些桩要跑、跑它们要哪几格输入），信念链有自己的后台信号
 * `creed.post`，**每拍最多取 1 个桩**跑完整链，跑完把该桩挪进 `done`。
 *
 * ## 形状（`CreedPendingRecord`）
 * ```json
 * { "schema": "creed-pending/1", "at": 1764…000,
 *   "pegs": ["m-x"], "done": [], "gap": null,
 *   "pending": [{ "peg": "m-x", "at": 1764…000, "budgetSeconds": 60,
 *                 "pushes": {...}, "initParams": {...}, "baseBefore": {...} }] }
 * ```
 * - `pegs`：**登记过的桩**（按登记顺序去重，累计）；`done`：已跑完的桩；`pending`：还没跑的（每项带齐
 *   那一拍才有的输入——`pushes`／`initParams`／`baseBefore` 是**整理那一拍**的读数，跨拍不会再有）；
 * - `at`：这份标记最后一次**登记**的时刻（epoch 毫秒）；
 * - `gap`：最近一次 creed 拍的失败／跳过原文（`null`＝没有缺口）。
 *
 * ## 写口
 * 写仍走 `main.io.writeText('state', …)`（模块经 `SignalModulePorts.writeCreedPending` 拿到；
 * 与 `writeTidyBoundary` 同一种后接手法：内存里转交，**不新开写入口**、`WRITE_ACTIONS` 仍恰 5 条）。
 * 文件落在既有 `state/` 目录（产品运行目录是 `product/` ⇒ 真落 `product/state/creed-pending.json`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 〔creed.post〕待处理标记的落点（与 `state/tidy-boundary.json` 同一层、同一个 `state` 类写口）。 */
export const CREED_PENDING_FILE = 'state/creed-pending.json';
/** 标记的 schema（坏形状**抛**，不静默当「没有待处理」）。 */
export const CREED_PENDING_SCHEMA = 'creed-pending/1';
/** `creed.post` 的片区名（与信号同 id：模块只写自己的片区）。 */
export const CREED_POST_PARTITION = 'creed.post';

/** 〔creed.post〕一个待处理的桩（**输入随标记带走**：整理那一拍才有的读数，下一拍不再重算）。 */
export interface CreedPendingItem {
  readonly peg: string;
  /** 登记时刻（epoch 毫秒＝整理那一拍的时刻；只作读数与留档）。 */
  readonly at: number;
  /** 宿主给那一轮的预算（秒）——creed 拍换算成**自己这一拍**的绝对截止时刻。 */
  readonly budgetSeconds: number;
  /** 这一桩的推动量（`TurnPostPlan.pushes` 原样；`null`＝登记时没有）。 */
  readonly pushes: Record<string, unknown> | null;
  /** 断面 `initParams` 那三格（`affectionBase`／`axes`／`axisValues`；`null`＝登记时没有）。 */
  readonly initParams: Record<string, unknown> | null;
  /** 回合开始时断面里的基座块（R68 的写前对账要用；`null`＝登记时没有）。 */
  readonly baseBefore: Record<string, unknown> | null;
}

/** 〔creed.post〕标记的磁盘形状（见上面注释）。 */
export interface CreedPendingRecord {
  readonly schema: typeof CREED_PENDING_SCHEMA;
  readonly at: number;
  readonly pegs: readonly string[];
  readonly done: readonly string[];
  readonly pending: readonly CreedPendingItem[];
  readonly gap: string | null;
}

/** 标记文件的读写读数（`/turn` 的 `creedProgress` 一格用它算）。 */
export interface CreedPendingProgress {
  /** 登记过的桩数（累计）。 */
  readonly pegs: number;
  /** 已跑完的桩数。 */
  readonly done: number;
  /** 还没跑的桩数（`0` ⇒ 后台 creed 拍什么都不做：一次模型请求都不发）。 */
  readonly pending: number;
}

/**
 * **读待处理标记**（模块与 `/turn` 的读数共用）。
 *
 * - 文件不在 ⇒ `null`（一次都没登记过，**不是错误**）；
 * - 有文件但形状坏（schema 不符／字段类型不对）⇒ **抛**（坏标记不静默当「没有待处理」）。
 */
export function readCreedPending(file: string = CREED_PENDING_FILE): CreedPendingRecord | null {
  if (!existsSync(file)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`[creed.post] 标记件坏 JSON（${file}）：${(error as Error).message}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`[creed.post] 标记件不是 JSON 对象（${file}）：${JSON.stringify(parsed)}`);
  }
  const record = parsed as Record<string, unknown>;
  if (record['schema'] !== CREED_PENDING_SCHEMA) {
    throw new Error(`[creed.post] 标记件 schema 不对（${file}）：${JSON.stringify(record['schema'])}（应为 ${CREED_PENDING_SCHEMA}）`);
  }
  const at = record['at'];
  if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`[creed.post] 标记件 at 不是有限数（${file}）：${JSON.stringify(at)}`);
  const stringsOf = (key: 'pegs' | 'done'): readonly string[] => {
    const raw = record[key];
    if (!Array.isArray(raw)) throw new Error(`[creed.post] 标记件 ${key} 不是数组（${file}）：${JSON.stringify(raw)}`);
    raw.forEach((value, index) => {
      if (typeof value !== 'string' || value === '') throw new Error(`[creed.post] 标记件 ${key}[${String(index)}] 不是非空串（${file}）`);
    });
    return Object.freeze([...(raw as string[])]);
  };
  const rawPending = record['pending'];
  if (!Array.isArray(rawPending)) throw new Error(`[creed.post] 标记件 pending 不是数组（${file}）：${JSON.stringify(rawPending)}`);
  const pending = rawPending.map((raw: unknown, index: number): CreedPendingItem => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`[creed.post] 标记件 pending[${String(index)}] 不是对象（${file}）`);
    const item = raw as Record<string, unknown>;
    if (typeof item['peg'] !== 'string' || item['peg'] === '') throw new Error(`[creed.post] 标记件 pending[${String(index)}].peg 不是非空串（${file}）`);
    if (typeof item['at'] !== 'number' || !Number.isFinite(item['at'])) throw new Error(`[creed.post] 标记件 pending[${String(index)}].at 不是有限数（${file}）`);
    if (typeof item['budgetSeconds'] !== 'number' || !Number.isFinite(item['budgetSeconds']) || item['budgetSeconds'] <= 0) {
      throw new Error(`[creed.post] 标记件 pending[${String(index)}].budgetSeconds 不是正数（${file}）`);
    }
    const objectOf = (key: 'pushes' | 'initParams' | 'baseBefore'): Record<string, unknown> | null => {
      const value = item[key];
      if (value === null || value === undefined) return null;
      if (typeof value !== 'object' || Array.isArray(value)) throw new Error(`[creed.post] 标记件 pending[${String(index)}].${key} 不是对象（${file}）`);
      return Object.freeze({ ...(value as Record<string, unknown>) });
    };
    return Object.freeze({
      peg: item['peg'],
      at: item['at'],
      budgetSeconds: item['budgetSeconds'],
      pushes: objectOf('pushes'),
      initParams: objectOf('initParams'),
      baseBefore: objectOf('baseBefore'),
    });
  });
  const gap = record['gap'];
  if (gap !== null && typeof gap !== 'string') throw new Error(`[creed.post] 标记件 gap 不是字符串也不是 null（${file}）：${JSON.stringify(gap)}`);
  return Object.freeze({
    schema: CREED_PENDING_SCHEMA,
    at,
    pegs: stringsOf('pegs'),
    done: stringsOf('done'),
    pending: Object.freeze(pending),
    gap: gap === null ? null : gap,
  });
}

/** 标记 → `/turn` 读数那一格（`{pegs, done, pending}`；文件不在 ⇒ 三个 0）。 */
export function creedPendingProgress(record: CreedPendingRecord | null): CreedPendingProgress {
  return Object.freeze({
    pegs: record === null ? 0 : record.pegs.length,
    done: record === null ? 0 : record.done.length,
    pending: record === null ? 0 : record.pending.length,
  });
}

/** 读标记的**待处理条数**（读不动 ⇒ `null`＋原因；给后台拍的循环判「还有没有活」用）。 */
function creedPendingCountOf(log: (line: string) => void): number | null {
  try {
    const record = readCreedPending();
    return record === null ? 0 : record.pending.length;
  } catch (error) {
    log(`[creed.post] 标记件读不动 ⇒ 这一拍不跑信念链（不猜、不当作没有待处理）：${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔双泵·模型并发闸〕**全局同时最多 2 个模型调用，前台优先**
 *
 * ## 这两个数是怎么定的（不是拍脑袋）
 * - **前台一轮**：模型调用是 **2 段**（`core/pipeline.ts` 的请求段 ＋ 出话段），同一轮里是**串行**的
 *   ⇒ 前台一轮在任一时刻只占 **1** 个并发位；
 * - **后台整理**：**单跑直采**（`runs=1`，所有者 2026-11-29；投票机已退役），且 `tidyDaypartSegments` 是
 *   「逐段 × 3 跑投票」、**单段内串行**（一个段跑完 3 次才换下一个段）
 *   ⇒ 后台在任一时刻也只占 **1** 个并发位，但它一跑就是几分钟；
 * - 取 **2**：一「前台轮」＋一「后台整理段」正好各占一位 ⇒ 双泵要的并发成立，且
 *   第三个调用（例如前台第二轮、或整理的第 4 次跑）会**排队**，不出现 3 个以上同时在跑。
 * - **后台另有一条自己的上限 1**（`MODEL_POST_CONCURRENCY_LIMIT`）：「后台同一时刻只处理一个整理段」
 *   这条要求**由本闸自己兜底**，不依赖调用方是否套了 `ui-api.ts:withTidySlot`——
 *   两道闸都在：`withTidySlot` 串整段（避免两段各自「读盘→合并→原子写」话题库丢更新），
 *   本闸串**调用**（避免两个段哪怕越过 withTidySlot 也同时打模型）。两道都是纯计数，不互相等待。
 *
 * ## 前台优先怎么落实
 * 后台**不排队抢位**：只有在「没有任何前台调用在跑、也没有前台在等、且没有别的整理段在跑」时才拿位；
 * 前台要么立刻拿位（有空闲），要么**插到所有后台等待者前面**。⇒ 后台不会把前台饿死，
 * 前台最多等一个**已经在跑**的后台调用（在跑的不能抢占，这是硬边界）。
 * 后台每次拿不到位都会打一行 `[model-gate] wait …（原因）`：让路这件事在日志里可见，不用猜。
 *
 * ## 只包产品模型口**外面**一层
 * 不改 `ports/llm.ts` 的 `complete` 语义（拒绝仍只有一种表示：Promise reject），
 * 只在装配侧把同一个 `Llm` 包一层闸再交给调用方（`gatedLlm(llm, 'turn'|'post')`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 全局并发上限（条）：前台一轮 1 位＋后台整理段 1 位（见上面「这两个数是怎么定的」）。 */
export const MODEL_CONCURRENCY_LIMIT = 2;
/** 后台并发上限（条）：**同一时刻只有一个整理段**（逐段投票本身串行；这条防的是两个段并跑）。 */
export const MODEL_POST_CONCURRENCY_LIMIT = 1;
/** 模型调用的来源（前台一轮＝`turn`；后台整理＝`post`）。 */
export type ModelCallSource = 'turn' | 'post';

/** 闸的读数（日志／自验读它，不靠猜）。 */
export interface ModelGateReadout {
  readonly limit: number;
  /** 后台上限（＝{@link MODEL_POST_CONCURRENCY_LIMIT}）。 */
  readonly postLimit: number;
  readonly running: number;
  readonly turn: number;
  readonly post: number;
  readonly waitingTurn: number;
  readonly waitingPost: number;
}

interface ModelGateState {
  turnRunning: number;
  postRunning: number;
  readonly turnWaiters: (() => void)[];
  readonly postWaiters: (() => void)[];
}

/** 进程级单例（跨请求／跨 main 生效：产品每次请求各建一套 main，闸必须只有一份）。 */
const MODEL_GATE: ModelGateState = { turnRunning: 0, postRunning: 0, turnWaiters: [], postWaiters: [] };

/** 闸的当前读数（`running` 是**真的在跑**的调用数；超上限只可能来自没走闸的调用方）。 */
export function modelGateReadout(): ModelGateReadout {
  return {
    limit: MODEL_CONCURRENCY_LIMIT,
    postLimit: MODEL_POST_CONCURRENCY_LIMIT,
    running: MODEL_GATE.turnRunning + MODEL_GATE.postRunning,
    turn: MODEL_GATE.turnRunning,
    post: MODEL_GATE.postRunning,
    waitingTurn: MODEL_GATE.turnWaiters.length,
    waitingPost: MODEL_GATE.postWaiters.length,
  };
}

/** 后台拿不到位的原因（只用于日志；顺序＝先看前台，再看后台自己）。 */
function postWaitReason(): string {
  if (MODEL_GATE.turnRunning > 0) return `前台在跑 ${String(MODEL_GATE.turnRunning)} 个调用`;
  if (MODEL_GATE.turnWaiters.length > 0) return `前台在等 ${String(MODEL_GATE.turnWaiters.length)} 个调用`;
  if (MODEL_GATE.postRunning > 0) return '已有一个整理段在跑（后台同一时刻只跑一个段）';
  return '上限已满';
}

/** 让位：先放前台（所有等着的、直到上限），再在「没有前台在跑／在等、也没有别的整理段在跑」时放后台。 */
function releaseModelSlot(source: ModelCallSource): void {
  if (source === 'turn') MODEL_GATE.turnRunning -= 1;
  else MODEL_GATE.postRunning -= 1;
  while (MODEL_GATE.turnWaiters.length > 0 && MODEL_GATE.turnRunning + MODEL_GATE.postRunning < MODEL_CONCURRENCY_LIMIT) {
    const next = MODEL_GATE.turnWaiters.shift()!;
    MODEL_GATE.turnRunning += 1;
    next();
  }
  while (
    MODEL_GATE.postWaiters.length > 0
    && MODEL_GATE.turnRunning + MODEL_GATE.postRunning < MODEL_CONCURRENCY_LIMIT
    && MODEL_GATE.turnRunning === 0
    && MODEL_GATE.turnWaiters.length === 0
    && MODEL_GATE.postRunning < MODEL_POST_CONCURRENCY_LIMIT
  ) {
    const next = MODEL_GATE.postWaiters.shift()!;
    MODEL_GATE.postRunning += 1;
    next();
  }
}

/**
 * 拿一个并发位（`source` 决定优先级）。
 * - `turn`：有槽就当场拿；没槽就排进前台队（同队 FIFO）；
 * - `post`：**只有**「没有前台在跑、没有前台在等、没有别的整理段在跑、且有槽」才拿；
 *   否则排进后台队。拿不到就打一行 `wait`（后台让路在日志里可见）。
 */
function acquireModelSlot(source: ModelCallSource, log?: (line: string) => void): Promise<void> {
  const running = MODEL_GATE.turnRunning + MODEL_GATE.postRunning;
  if (source === 'turn') {
    if (running < MODEL_CONCURRENCY_LIMIT) {
      MODEL_GATE.turnRunning += 1;
      return Promise.resolve();
    }
    log?.(`[model-gate] wait source=turn running=${String(running)}/${String(MODEL_CONCURRENCY_LIMIT)}`
      + `（上限已满 ⇒ 排队；位一空先放前台）`);
    return new Promise<void>((resolve) => { MODEL_GATE.turnWaiters.push(resolve); });
  }
  if (
    running < MODEL_CONCURRENCY_LIMIT
    && MODEL_GATE.turnRunning === 0
    && MODEL_GATE.turnWaiters.length === 0
    && MODEL_GATE.postRunning < MODEL_POST_CONCURRENCY_LIMIT
  ) {
    MODEL_GATE.postRunning += 1;
    return Promise.resolve();
  }
  log?.(`[model-gate] wait source=post running=${String(running)}/${String(MODEL_CONCURRENCY_LIMIT)}`
    + `（${postWaitReason()} ⇒ 让路，不抢前台）`);
  return new Promise<void>((resolve) => { MODEL_GATE.postWaiters.push(resolve); });
}

/**
 * **把产品模型口包一层闸**（不改 `complete` 的语义：入参原样、结果原样、失败原样 reject）。
 * 每次调用（前台一段、后台一跑）各拿一次位，退出时无论成／败都归还。
 */
export function gatedLlm(llm: Llm, source: ModelCallSource, log?: (line: string) => void): Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } {
  const model: Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } = {
    complete: async (request) => {
      await acquireModelSlot(source, log);
      const readout = modelGateReadout();
      log?.(`[model-gate] acquire source=${source} running=${String(readout.running)}/${String(readout.limit)}`
        + `（turn=${String(readout.turn)} post=${String(readout.post)}/${String(readout.postLimit)}`
        + ` 等=${String(readout.waitingTurn)}/${String(readout.waitingPost)}）`);
      try {
        return await llm.complete(request);
      } finally {
        releaseModelSlot(source);
        const after = modelGateReadout();
        log?.(`[model-gate] release source=${source} running=${String(after.running)}/${String(after.limit)}`
          + `（turn=${String(after.turn)} post=${String(after.post)}）`);
      }
    },
  };
  // 〔用量〕保留内层的 takeUsage（门禁包装不吞掉 token 读数）。
  model.takeUsage = () => {
    const reporter = llm as unknown as { takeUsage?: () => { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null };
    return reporter.takeUsage?.() ?? null;
  };
  // 〔流式〕有流式实现就**透传**（同样过闸、同样算一次调用）；没有就不加这格，调用方自动退回整段。
  if (typeof llm.stream === 'function') {
    const inner = llm.stream.bind(llm);
    model.stream = async (request, onDelta) => {
      await acquireModelSlot(source, log);
      try {
        return await inner(request, onDelta);
      } finally {
        releaseModelSlot(source);
      }
    };
  }
  return model;
}

/**
 * **把一份排期好的整理交给后台泵**（`/turn` 出话＋落盘＋聊天记录之后调，**不 await**）。
 *
 * ## 与 v1 的差别（本单要修的正是这一点）
 * v1 把它存进进程内待办，由**下一次 `/turn` 开跑前**那一拍 `await pump()` 处理
 * ⇒ 用户第二轮替上一轮买单（实测第 2 轮 `total=184331ms`，其中 `tidy=157719ms`）。
 * 现在：**入后台队列** ⇒ `setImmediate` 起后台泵 ⇒ 立刻返回；`/turn` 的 `total` 里不再有整理。
 *
 * ## 三件事各归各（`docs/plan-call-chain.md` v2 §2.2）
 * - 后台信号进 `main.enqueueBackground`（**第二条队列**），`main.pumpBackground` 抽干；
 * - 后台**不推游标**、不参与重放判定（`main.pumpBackground` 内保证）；
 * - 后台只写自己的文件（话题库／池／`state/tidy-boundary.json`），**不写断面**；
 *   断面由前台下一轮读边界件后并进**那一轮唯一一次** snapshot 写。
 *
 * 失败**不抛给调用方**（这一轮用户对话已经返回了）：错误原文进日志，后台泵自己记这笔账。
 */
/**
 * `setImmediate` 的**声明**（只用它的语义：把这一拍排到本轮的微任务之后，不 await）。
 *
 * 为什么在这里声明：`app/` 没有 `@types/node`（`app/tsconfig.json` 的 `types: []`），
 * Node 内置只用 `adapters/node-builtins.d.ts` 里**逐个声明的那几个**；该件不在本单写域，
 * 所以在这里就地声明要用的这一个（运行期它就是 Node 的全局，不需要 import）。
 */
declare const setImmediate: (task: () => void) => unknown;

/**
 * 〔creed.post〕**一次后台会话最多跑几拍**（成本闸：每拍 ≤1 个桩；这条上界只防「标记里堆了几十个桩」
 * 把一次后台会话拖成没完没了 —— 剩下的原样留给下一次整理之后的会话）。
 */
export const CREED_POST_TICKS_PER_SESSION = 5;

/** 后台会话里的一条读数（整理那一拍 ＋ 每一拍信念链各一行）。 */
function logBackgroundPump(request: { readonly log: (line: string) => void }, tag: string, report: {
  readonly processed: readonly { readonly seq: number; readonly id: string; readonly modules: readonly string[]; readonly wrote: number }[];
  readonly stopped: string;
  readonly error: string | null;
  readonly remaining: number;
}): void {
  for (const step of report.processed) {
    request.log(`${tag} 后台泵：seq=${String(step.seq)} 信号=${step.id}`
      + ` 模块=${step.modules.length === 0 ? '（无监听）' : step.modules.join('→')} 写片区=${String(step.wrote)}`);
  }
  if (report.stopped === 'error') request.log(`${tag} 后台泵出错（不拖累已返回的那一轮）：${String(report.error)}`);
  else request.log(`${tag} 后台泵结束：处理 ${String(report.processed.length)} 条，队列余 ${String(report.remaining)} 条`);
}

/**
 * **后台会话**（`setImmediate` 起跑，`/turn` 不 await）：
 *
 * ① **整理那一拍**（`turn.post`：时段收尾整理，逻辑行一个字没动）；
 * ② **信念链的后台拍**（`creed.post`，〔拆链〕）：整理只把「哪些桩待跑」写进 `state/creed-pending.json`，
 *    本会话在整理之后**逐拍**读标记：每拍入一条 `creed.post`、由它取**最多 1 个桩**跑完整链
 *    （①②③④⑤⑥）、跑完把该桩从 `pending` 挪进 `done`。
 *
 * ## 为什么至少跑一拍、最后一拍是「空拍」
 * - 待处理为空 ⇒ 那一拍**什么都不做**（`creedTick` 只读标记、不发模型请求、写一条「无待处理」读数）；
 * - 处理完最后一个桩之后再跑一拍空拍：这就是「连续两拍只处理 1 个桩」的当场证据（幂等／可控）。
 * - 上限 {@link CREED_POST_TICKS_PER_SESSION} 拍：成本闸（每拍 ≤1 桩；桩多了留给下一次会话）。
 *
 * ## 不阻塞前台
 * 整段都在后台泵里（`pumpBackground`），`/turn` 早已返回；模型调用走 `gatedLlm(..., 'post')`
 * （全局并发仍 2、前台优先、后台自带上限 1：见 `MODEL_POST_CONCURRENCY_LIMIT`）。
 */
async function runBackgroundSession(request: {
  readonly main: WiredMain;
  readonly roundAt: number;
  readonly log: (line: string) => void;
  /** 〔cutover〕true ⇒ 旧 `creed.post` 信念链停写（charter 模式由 `charter.memory-belief` 负责）。 */
  readonly skipCreed?: boolean;
}): Promise<void> {
  // ── ① 整理那一拍 ────────────────────────────────────────────────────────────────
  try {
    const report = await request.main.pumpBackground({ roundAt: request.roundAt });
    logBackgroundPump(request, '[turn.post]', report);
  } catch (error) {
    request.log(`[turn.post] 后台泵抛出（不拖累已返回的那一轮）：${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  if (request.skipCreed === true) {
    request.log('[creed.post] charter 模式：旧信念链停写（信念由 charter.memory-belief 负责）');
    return;
  }
  // ── ② 信念链的后台拍（整理之后；每拍最多 1 个桩） ────────────────────────────────
  let pending = creedPendingCountOf(request.log);
  if (pending === null) return;
  request.log(`[creed.post] 信念链后拍起：待处理 ${String(pending)} 个桩（每拍最多跑 1 个；上限 ${String(CREED_POST_TICKS_PER_SESSION)} 拍）`);
  let tick = 0;
  while (tick < CREED_POST_TICKS_PER_SESSION) {
    const hadPending = pending > 0;
    tick += 1;
    const queued = request.main.enqueueBackground({
      id: CREED_POST_PARTITION,
      trigger: 'creed.post:background',
      roundAt: request.roundAt,
      at: request.roundAt,
      payload: { kind: 'creed-tick', tick },
    });
    request.log(`[creed.post] 第 ${String(tick)} 拍：已入后台队列 seq=${String(queued.trace.seq)}`
      + `（${hadPending ? `待处理 ${String(pending)} 个桩，这一拍最多跑 1 个` : '待处理为空 ⇒ 这一拍什么都不做，不发模型请求'}）`);
    try {
      const report = await request.main.pumpBackground({ roundAt: request.roundAt });
      logBackgroundPump(request, '[creed.post]', report);
    } catch (error) {
      request.log(`[creed.post] 后台泵抛出（不拖累已返回的那一轮）：${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    pending = creedPendingCountOf(request.log);
    if (pending === null) return;
    request.log(`[creed.post] 第 ${String(tick)} 拍收：待处理剩 ${String(pending)} 个桩`);
    if (!hadPending) break;          // 已经是一拍空拍 ⇒ 读数够了，收场
    if (pending === 0) continue;     // 再跑一拍空拍（「连续两拍只处理 1 个桩」的当场证据）
  }
  if (pending > 0) {
    request.log(`[creed.post] 还剩 ${String(pending)} 个桩没跑（本次后台会话到上限 ${String(CREED_POST_TICKS_PER_SESSION)} 拍）`
      + ' ⇒ 原样留在标记里，留给下一次整理之后的后台会话');
  }
}

/**
 * 〔scribe.post〕**起一轮抄写**（所有者 2026-11-28 口径：与时段整理**同一时间跑、并发**）：
 *
 * - **同一 tick**：本函数在 `startBackgroundPostTurn` 的 `setImmediate` 里、整理**起跑之前**调用，
 *   它**同步返回**（内部自己起 Promise）⇒ 整理那一拍一个字都不用等它（抄写慢不慢与整理无关）；
 * - **独立**：第二个插件实例（`dsh-xinyun-scribe`，19389，preset `scribe`）＝独立会话／独立闸位，
 *   不占前台那条排队、也不占前台的模型位；
 * - **失败只留一行读数**：`.catch` 全部收进日志，**不冒泡**到后台会话（整理结果不受影响）。
 *
 * 环境变量（与 worker 同风格，缺省指向 19389）：`PRODUCT_SCRIBE_URL`／`PRODUCT_SCRIBE_TOKEN`。
 */
export function startScribePostTick(request: {
  readonly plan: Readonly<Record<string, unknown>> | null;
  readonly roundAt: number;
  readonly log: (line: string) => void;
}): void {
  try {
    const materials = buildScribeMaterials({ plan: request.plan });
    // 〔2026-11-28 订正〕抄写**产品内驱动**：不派 HTTP、不碰 DSH、不需要重启（所有者原话：抄写跟 DSH 没有丝毫关系）。
    const llm = gatedLlm(createProductModel({ nowMilliseconds: () => request.roundAt * 1000 }), 'post', request.log);
    request.log(`[scribe.post] 已起跑（产品内驱动；材料：对话 ${String(materials.dialogue.length)} 行、`
      + `摘要 ${materials.summary === null ? '无' : '有'}）`);
    void runScribeInProduct(
      {
        llm,
        tableFile: 'app/runtime/cognition-lexicon.json',
        nowMilliseconds: () => request.roundAt * 1000,
        log: request.log,
      },
      { dialogue: materials.dialogue.map((line) => `${line.who === 'user' ? '用户' : '她'}：${line.text}`), summary: materials.summary },
    ).then((reading) => {
      request.log(`[scribe.post] 读数：rounds=${String(reading.rounds)} 写入=${String(reading.written)} `
        + `拒=${String(reading.rejected.length)}${reading.gap === null ? '' : ` 原因=${reading.gap}`}`);
    }).catch((error: unknown) => {
      request.log(`[scribe.post] 抄写轮异常（不影响整理）：${error instanceof Error ? error.message : String(error)}`);
    });
  } catch (error) {
    request.log(`[scribe.post] 抄写轮没起来（不影响整理）：${error instanceof Error ? error.message : String(error)}`);
  }
}

export function startBackgroundPostTurn(request: {
  readonly main: WiredMain;
  readonly plan: Readonly<Record<string, unknown>>;
  /** 这一拍的时刻（epoch 秒；由入口的钟给，本层不读钟）。 */
  readonly roundAt: number;
  readonly log: (line: string) => void;
  /** 〔cutover〕true ⇒ 旧 `creed.post` 信念链停写（charter 模式由 `charter.memory-belief` 负责）。 */
  readonly skipCreed?: boolean;
}): Signal {
  const signal = request.main.enqueueBackground({
    id: TURN_POST_PARTITION,
    trigger: 'turn.post:background',
    roundAt: request.roundAt,
    at: request.roundAt,
    payload: request.plan,
  });
  request.log(`[turn.post] 已入后台队列 seq=${String(signal.trace.seq)}（roundAt=${String(request.roundAt)}）`
    + ' ⇒ `/turn` 本轮回完立刻返回，后台泵 setImmediate 起跑（**不 await**；整理不占本轮等待路径）');
  setImmediate(() => {
    // 〔scribe.post〕抄写轮：**同一 tick、并发**起跑（同步返回 ⇒ 下面的整理不用等它；失败只留读数）。
    startScribePostTick({ plan: request.plan, roundAt: request.roundAt, log: request.log });
    void runBackgroundSession({ main: request.main, roundAt: request.roundAt, log: request.log, ...(request.skipCreed === undefined ? {} : { skipCreed: request.skipCreed }) }).catch((error: unknown) => {
      request.log(`[turn.post] 后台会话抛出（不拖累已返回的那一轮）：${error instanceof Error ? error.message : String(error)}`);
    });
  });
  return signal;
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔H35·F5〕**六段片区的装配侧注入**（`TurnChainOptions.inputs` ＋ `TurnChainOptions.ports`）
 *
 * ## 判据（本单冻结）
 * 跑一轮（`/turn` 与三条生命周期路由都经 `createSignalBridge`）后，六个段各自的片区
 * （`<cacheRoot>/<段 id>.json`）**非空且 `status` 不是 `missing`**、`out` 有实际内容；
 * 每段片区里的 `reads`（`core/modules/turn-chain.ts` 写入）记着它**从上游片区读到的**。
 *
 * ## 本层只做装配：入参逐个有出处（没有一项是本层自拟的数／自造的类别）
 * | 段 | 入参 | 来源（唯一实现） |
 * |---|---|---|
 * | wall | `category`／`passphrase` | 载荷 `payload.wall.*`；载荷没声明类别 ⇒ `'其它'`（**产品口径**：`core/turn.ts:367` 与 `core/pipeline.ts:543` 的 `input.wall?.category ?? '其它'`，本层不自造第三类） |
 * | emotion | `emotionDims[维] = {s,current,resting,bounds,beta,gain,rate}` | `s` ← `core/numeric/appraisal-emotion.ts:emotionValues`（评价六维**从 appraisal 片区现读**）；`current` ← 断面 `character.emotion`；`resting`／`bounds`／`rate`／`beta`／`gain` ← `adapters/preset-feed.ts:presetParams`（＝`core/init/preset-gen.ts:restingOf` ＋ `app/data/approved-values-stage3.json` ＋ `core/compile/param-ranges.ts`） |
 * | affection | `resting`（六维 `aff_*`） | `core/init/snapshot-emotion.ts:affectionBaseSeedOf`（＝`preset-gen/v8:affectionBaseOf`，断面 `character.affectionBase` 的同一出口）。**当前情绪不在这里给**：由上游 `emotion` 片区的 `values` 交接（下游读上游） |
 * | expression | `baseline`（五标量＋句长区间＋称呼） | `core/derive/expression-baseline.ts:expressionBaselineFrom(preset.values, resting)`（与断面派生视图 `snapshot-view.ts` 同一个出口） |
 * | speech | 出话体 | `core/reply.ts:composeReplyFromReadings`（与 `/turn` 同一个出话实现）；材料＝本链**上游各段片区的产出**（`emotion.values`／`affection.after`／`expression.profile`）＋`derivedRowsLive` 现算的 s3 三量＋载荷给的截止时刻；档案 ← 断面 `character.archive`（`core/derive/live-persona.ts` 现算 persona） |
 * | turn-write | （不喂） | 只按上游片区组装写回载荷（段体自己的职责） |
 *
 * ## 端口
 * - `wallSemantic` ← `core/protection/dimension-wall.ts:createSemanticFilterFromModel`（真模型口；截止＝载荷的绝对时刻，
 *   载荷没给 ⇒ 这一拍**不接模型**（判 `未接线`，壁按 fail-closed 拒），不自造秒数）；
 * - `appraise` ← `core/appraisal.ts:appraise`（与 `/turn` 的段 5 同一个实现）；
 * - `compose` ← 见上表 speech 一行。
 *
 * ## 缺什么会怎样（不静默、不顶）
 * - 断面文件不在／缺 `classId` ⇒ **只喂 wall**，其余段照旧 `missing` 并各自点名缺项；原因写进信号日志
 *   （`[turn-chain] 六段入参：…`），不发明 classId、不按 0 顶情绪；
 * - 递参不足（`presetParams` 的 gaps）⇒ 情绪段这一拍 `missing`，gaps 里点名（段体职责）；
 * - 出话体的上游不全／没有截止时刻 ⇒ `compose` 返回空串 ⇒ 说话段记 `missing`（「出话体的返回文本」那条 gap）。
 *
 * ## 本层**不做**的
 * 不写任何片区（写＝段模块经 main 的补丁）、不写盘、不落轮档（那是 `main.io` 的活）、不改段体一个字。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 〔H35·F5〕本拍（一条信号）的上下文：`inputs()` 每段进来时记一次；端口在同一个闭包里读**同一份**（不跨拍复用）。 */
interface TurnChainBeat {
  readonly seq: number;
  readonly now: number;
  readonly payload: Readonly<Record<string, unknown>>;
  /** 断面事实（每拍读一次；断面在两拍之间会被入口写回 ⇒ 不跨拍沿用）。 */
  readonly facts: TurnChainFacts | null;
}

/** 〔H35·F5〕断面事实（取不到的项一律 `null` ＋一条 `notes`；不补值）。 */
interface TurnChainFacts {
  readonly emotion: Readonly<Record<string, number>>;
  readonly archive: Readonly<Record<string, string>> | undefined;
  /** 情绪逐维的静息／区间／衰减率／β／k（`presetParams` 的产出；递参不足 ⇒ `null`）。 */
  readonly emotionFeed: FeedEmotion | null;
  /** 感情基线六维 `aff_*`（断面 `character.affectionBase` 的产出；取不到 ⇒ `null`）。 */
  readonly affectionResting: Readonly<Record<string, number>> | null;
  /** 表达基线（五标量＋句长区间＋称呼；取不到 ⇒ `null`）。 */
  readonly expressionBaseline: ReturnType<typeof expressionBaselineFrom>['profile'] | null;
  /** 这一拍取数时遇到的缺口（只进日志；段体的 gaps 自有其口径）。 */
  readonly notes: readonly string[];
}

const plainRecordOf = (value: unknown): Readonly<Record<string, unknown>> | null =>
  (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : null);
const finiteNumberOf = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** 载荷里的**宿主给的绝对截止时刻**（epoch 秒）；没有 ⇒ `null`（本层不发明秒数）。 */
function deadlineOfPayload(payload: Readonly<Record<string, unknown>>): number | null {
  return finiteNumberOf(payload['deadlineEpochSeconds']);
}

/**
 * 壁的类别：载荷声明（`payload.wall.category`）优先；没声明 ⇒ `'其它'`。
 * 依据＝**产品既有口径**（不是本层新定）：`core/turn.ts:367`／`core/pipeline.ts:543` 的
 * `input.wall?.category ?? '其它'`——普通一句话仍要过壁，类别按「其它」。
 */
function wallCategoryOf(payload: Readonly<Record<string, unknown>>): '世界法则级' | '其它' {
  const wall = plainRecordOf(payload['wall']);
  return (wall === null ? undefined : wall['category']) === '世界法则级' ? '世界法则级' : '其它';
}

/** 某段片区在**本信号**上的 `out`（`schema`／`seq`／`segment` 任一不符 ⇒ `null`：不跨信号复用、不猜）。 */
function chainOutOf(cache: CachePort, owner: string, seq: number): Readonly<Record<string, unknown>> | null {
  const data = cache.read(owner);
  if (data === null) return null;
  if (data['schema'] !== TURN_SEGMENT_SCHEMA) return null;
  if (data['seq'] !== seq || data['segment'] !== owner) return null;
  return plainRecordOf(data['out']);
}

/** 断面 → 这一拍的事实（缺文件／缺 classId ⇒ `gap`，**不默认一类**）。 */
function turnChainFactsOf(snapshotFile: string): { readonly facts: TurnChainFacts } | { readonly gap: string } {
  const raw = readSnapshotRaw(snapshotFile);
  if (raw === null) {
    return { gap: `断面文件不在（${snapshotFile}；缺文件＝初始断面：没有 classId／character ⇒ 静息值、当前情绪、档案都无从取；不默认一类、不按 0 顶）` };
  }
  const classId = raw['classId'];
  if (typeof classId !== 'string' || classId === '') {
    return { gap: `断面缺 classId（${snapshotFile}）：本层不默认任何一类（重新初始化见 adapters/preset-feed.ts:classIdError）` };
  }
  const bits = classId.split('') as readonly Pole[];
  const snapshot = readSnapshot(snapshotFile);
  const emotion = snapshot.character.emotion ?? {};
  const preset = presetOf(bits);
  const notes: string[] = [];
  let emotionFeed: FeedEmotion | null = null;
  try {
    const feed = presetParams(preset, emotion);
    emotionFeed = feed.emotion ?? null;
    if (emotionFeed === null) notes.push(`情绪递参不足（${feed.gaps.join('；')}）⇒ 情绪段这一拍记 missing（段体点名）`);
  } catch (error) {
    notes.push(`情绪递参抛错：${error instanceof Error ? error.message : String(error)}`);
  }
  let affectionResting: Readonly<Record<string, number>> | null = null;
  try {
    affectionResting = affectionBaseSeedOf(bits);
  } catch (error) {
    notes.push(`感情基线取不到（affectionBaseOf）：${error instanceof Error ? error.message : String(error)}`);
  }
  let expressionBaseline: TurnChainFacts['expressionBaseline'] = null;
  try {
    expressionBaseline = expressionBaselineFrom(preset.values, restingOf(bits).resting).profile;
  } catch (error) {
    notes.push(`表达基线取不到（expressionBaselineFrom）：${error instanceof Error ? error.message : String(error)}`);
  }
  return {
    facts: { emotion, archive: snapshot.character.archive, emotionFeed, affectionResting, expressionBaseline, notes },
  };
}

/** 〔H35·F5〕装配点要的那三样（缓存读口／钟／日志）；快照文件由本层给产品常量（调用方要换盘走 `chdir`，与既有件同口径）。 */
export interface TurnChainFeedDeps {
  readonly cache: CachePort;
  readonly clock: ClockSource;
  readonly log: (line: string) => void;
  /** 断面文件（缺省＝`core/snapshot.ts:SNAPSHOT_FILE`，与 `/turn` 读同一个文件）。 */
  readonly snapshotFile?: string;
}

/**
 * 〔H35·F5〕造 `createTurnChainSpecs` 的挂载选项（`inputs` ＋ `ports`）。
 * 建桥时装一次；`inputs()` 每段进来刷新本拍上下文，`ports` 读同一个闭包（不读模块、不自定位）。
 */
export function turnChainWiringOf(deps: TurnChainFeedDeps): TurnChainOptions {
  const snapshotFile = deps.snapshotFile ?? SNAPSHOT_FILE;
  // 产品模型口：懒建（构造不发请求）；`/turn` 那条链本来就要调模型，这里只是把同一个口交给段 2／段 6。
  // 〔双泵·并发闸〕**包一层闸再交出去**：这一路是**前台**（用户那一轮里的段调用）⇒ `source:'turn'`；
  // 与后台整理共用一个进程级闸（`MODEL_CONCURRENCY_LIMIT`=2、前台优先）。
  const llm = gatedLlm(createProductModel({ nowMilliseconds: () => deps.clock.now().epochSeconds * 1000 }), 'turn', deps.log);
  /** 评价→情绪 的系数（`app/data/eval-emo-coefficients.json`）：读一次、用完留住（单进程只读一次盘）。 */
  let coefficients: ReturnType<typeof loadEmotionKernelCoefficients> | null = null;
  const coefficientsOf = (): ReturnType<typeof loadEmotionKernelCoefficients> => {
    if (coefficients === null) coefficients = loadEmotionKernelCoefficients();
    return coefficients;
  };
  let beat: TurnChainBeat | null = null;
  let factsCache: { readonly seq: number; readonly facts: TurnChainFacts | null } | null = null;

  /** 本拍事实：同一 `seq` 只读一次断面（段是逐段进来的，8 段共用一个拍）。 */
  const factsOf = (seq: number): TurnChainFacts | null => {
    if (factsCache !== null && factsCache.seq === seq) return factsCache.facts;
    const read = turnChainFactsOf(snapshotFile);
    const facts = 'facts' in read ? read.facts : null;
    if (facts === null) deps.log(`[turn-chain] 六段入参：${(read as { readonly gap: string }).gap} ⇒ 只喂壁的类别，其余段记 missing（不发明值）`);
    else if (facts.notes.length > 0) deps.log(`[turn-chain] 六段入参缺口：${facts.notes.join('｜')}`);
    factsCache = { seq, facts };
    return facts;
  };

  const ports: NonNullable<TurnChainOptions['ports']> = {
    // 壁的语义过滤：与 `/turn` 的 s15 同一个实现（`createSemanticFilterFromModel`），截止＝宿主给的绝对时刻。
    wallSemantic: {
      judge: async (request) => {
        const deadline = beat === null ? null : deadlineOfPayload(beat.payload);
        if (deadline === null) return '未接线';
        stderr.write('[wall-judge] source=turn-chain\n');
        return await judgeOnce(`wall:${request.payload}`, Date.now(), () => createSemanticFilterFromModel(llm, deadline).judge(request));
      },
    },
    // 评价：〔H179 v4〕旧六维端口**已退役**（评价改七个数、情绪改九维 ⇒ 本链的段 2 如实记 missing，
    // 不在这里重建一套六维实现；产品路径见 `core/pipeline.ts` 的段 5／段 6）。
    // 说话：`/turn` 的出话实现（`composeReplyFromReadings`），材料＝本链上游各段片区在本信号上的产出。
    compose: async ({ sentence }) => {
      const current = beat;
      if (current === null) return { text: '' };
      const emotionOut = chainOutOf(deps.cache, 'emotion', current.seq);
      const affectionOut = chainOutOf(deps.cache, 'affection', current.seq);
      const expressionOut = chainOutOf(deps.cache, 'expression', current.seq);
      const values = emotionOut === null ? null : (plainRecordOf(emotionOut['values']) as Readonly<Record<string, number>> | null);
      const after = affectionOut === null ? null : (plainRecordOf(affectionOut['after']) as Readonly<Record<string, number>> | null);
      const profile = expressionOut === null ? null : plainRecordOf(expressionOut['profile']);
      const deadline = deadlineOfPayload(current.payload);
      if (values === null || after === null || profile === null || deadline === null) {
        deps.log(
          `[turn-chain] 说话段：上游片区不全或缺截止时刻（emotion=${values === null ? '无' : '有'}／affection=${after === null ? '无' : '有'}`
            + `／expression=${profile === null ? '无' : '有'}／deadline=${deadline === null ? '无' : String(deadline)}）⇒ 本段无产出（不出话、不编一句）`,
        );
        return { text: '' };
      }
      const derived = derivedRowsLive({ values });
      if (derived.status !== 'rows') {
        deps.log(`[turn-chain] 说话段：s3 三量现算缺输入（${derived.missing.join('；')}）⇒ 本段无产出`);
        return { text: '' };
      }
      const readings: Readonly<Record<string, { readonly status: 'produced'; readonly value: unknown }>> = {
        s3: { status: 'produced', value: derived.rows },
        s6: { status: 'produced', value: { values } },
        s7: { status: 'produced', value: { step: { after } } },
        s11: { status: 'produced', value: { profile } },
        s14: { status: 'produced', value: { deadline: { __kind: 'timestamp' as const, epochSeconds: deadline } } },
      };
      const reply = await composeReplyFromReadings(readings, llm, {
        // 档案＝断面 `character.archive`（六字段形状；`core/derive/live-persona.ts:personaOfArchive` 现算 persona）。
        archive: current.facts === null ? {} : (current.facts.archive ?? {}),
        sentence,
        constraint: DEFAULT_CONSTRAINT,
      });
      return { text: reply.text };
    },
  };

  const inputs: NonNullable<TurnChainOptions['inputs']> = ({ seq, now, payload }) => {
    const facts = factsOf(seq);
    beat = { seq, now, payload, facts };
    const injection: Record<string, Record<string, unknown>> = {
      // 段 1：类别／口令（载荷声明；没声明 ⇒ 产品口径「其它」，见本节文件头）。
      wall: {
        category: wallCategoryOf(payload),
        ...((): Record<string, string> => {
          const wall = plainRecordOf(payload['wall']);
          const passphrase = wall === null ? undefined : wall['passphrase'];
          return typeof passphrase === 'string' && passphrase !== '' ? { passphrase } : {};
        })(),
      },
    };
    if (facts === null) return injection;
    // 段 3：情绪逐维——`s`（评价六维的推动量）从**上游 appraisal 片区**现读现算（下游读上游）。
    const feed = facts.emotionFeed;
    if (feed !== null) {
      const appraisalOut = chainOutOf(deps.cache, 'appraisal', seq);
      const appraisalDims = appraisalOut === null ? null : plainRecordOf(appraisalOut['dims']);
      if (appraisalDims !== null) {
        const push = emotionValues(appraisalDims as Readonly<Record<string, number>>, coefficientsOf());
        const rows: Record<string, Record<string, unknown>> = {};
        for (const [dim, readout] of Object.entries(push)) {
          if (readout.status !== 'resolved') { deps.log(`[turn-chain] 情绪维「${dim}」推动量未定：${readout.reason}`); continue; }
          const current = feed.current[dim];
          const resting = feed.resting[dim];
          const bounds = feed.bounds[dim];
          const rate = feed.decayRate[dim];
          if (current === undefined || resting === undefined || bounds === undefined || rate === undefined) {
            deps.log(`[turn-chain] 情绪维「${dim}」断面／已批表缺一项（current=${String(current)}／resting=${String(resting)}／bounds=${String(bounds)}／rate=${String(rate)}）⇒ 不喂该维`);
            continue;
          }
          rows[dim] = { s: readout.value, current, resting, bounds: [bounds[0], bounds[1]], beta: feed.beta, gain: feed.gain, rate };
        }
        if (Object.keys(rows).length > 0) injection['emotion'] = { emotionDims: rows };
      } else {
        deps.log(`[turn-chain] 情绪段：appraisal 片区没有本信号（seq=${String(seq)}）的 dims ⇒ 本拍不喂推动量（段体点名缺项）`);
      }
    }
    // 段 4：感情静息六维（当前情绪由上游 emotion 片区交接，本层不另给）。
    if (facts.affectionResting !== null) injection['affection'] = { resting: facts.affectionResting };
    // 段 5：表达基线（五标量＋句长区间＋称呼）。
    if (facts.expressionBaseline !== null) injection['expression'] = { baseline: facts.expressionBaseline };
    return injection;
  };

  return { inputs, ports };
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
  const selfAct = config.selfAct === false
    ? {
      value: false as TriggerWiringOptions['selfAct'],
      readout: {
        registered: false,
        reason: '调用方显式关掉（createSignalBridge 的 selfAct:false）',
        memoryRows: null,
        topicRepeatWindowMinutes: null,
        topicRepeatWindowMinutesSource: null,
      } as SelfActWiringReadout,
    }
    : buildSelfActWiring(config.selfAct ?? {});
  // ── `S2`（`h27`）：**到期结算** ───────────────────────────────────────────────────────────
  // 五个 runner（`diary-write`／`consolidate`／`merge`／`erosion`／`hibernate`）由 `createDueSettlement`
  // 实现；本层只装三样：①落点（账本根＝`settlementRoot`／缓存根＝同一个 `cacheRoot`）②`jobs.timer`（日历档）／
  // `jobs.beat`（心跳档）的**入参装配**（`drivers`；缺依据就抛，settlement 折成 `error` 读数并点名）③把它们塞进
  // `triggers.jobRunners`（这一格此前恒空 → `h26` P0-1 的成因）。
  //
  // 〔H35·F2〕九格**先装成一张表、断言齐了再交出去**：
  // - 装：`root`／`cacheRoot`／`memoryFile`／`subconsciousFile`／`diaryDir` 是**装配侧的产品落点**
  //   （模块侧已无缺省，缺即抛）；`dayCut`／`lifecycleParams` 是**数据件读后注入**；两个实现体交引用。
  // - 断言：`assertSettlementInjections` 缺任一格 ⇒ **建桥这一句之前就抛**并点名（可判据、可负控制）。
  const settlementInjectionTable = {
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
  assertSettlementInjections(settlementInjectionTable);
  const settlementWiring: readonly SettlementInjectionReadout[] = SETTLEMENT_INJECTION_KEYS.map((key): SettlementInjectionReadout => {
    if (key === 'dayCut') return { key, source: 'data-file', from: 'app/data/refresh-config.json:dayCut' };
    if (key === 'lifecycleParams') return { key, source: 'data-file', from: LIFECYCLE_PARAMS_FILE };
    if (key === 'mergeInterruptedScenes') return { key, source: 'impl', from: 'core/subconscious/merge.ts:mergeInterruptedScenes' };
    if (key === 'settleDayBoundaryFile') return { key, source: 'impl', from: 'core/subconscious/erode-settle.ts:settleDayBoundaryFile（H96·sd 起为死注入：erosion runner 已退役）' };
    // 〔H96·sd〕睡眠驱动的两格来源（核验不用猜）：实现体交引用；参数走数据件。
    if (key === 'settleSleepFile') return { key, source: 'impl', from: 'core/subconscious/sleep-settle-file.ts:settleSleepFile' };
    if (key === 'sleepParams') return { key, source: 'data-file', from: SLEEP_PARAMS_FILE };
    if (key === 'root' && config.settlementRoot !== undefined) return { key, source: 'config', from: config.settlementRoot };
    if (key === 'subconsciousFile' && config.subconsciousFile !== undefined) return { key, source: 'config', from: config.subconsciousFile };
    return { key, source: 'product-constant', from: String(settlementInjectionTable[key]) };
  });
  // 〔H36·T2〕**结算的落盘口**：与潜意识层（`installSubconsciousIo`）同一条铁律——模块层不碰 `node:fs` 写口，
  // 真写由 `main.io.writeText` 收口。差别只有一处：`createDueSettlement` 必须先建（main 的 `settlement.run`
  // 由它给），故这里用一格「后接」引用；main 建好立刻接上，没接上就来写 ⇒ 抛并点名（不兜底、不排队等 drain）。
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
  /**
   * 〔H42·V4〕**心跳档一拍的端口**（`config.heartbeat` 给了才装）。
   * 逐格来源：`settle`＝`entry-pipeline.settleAtEntry`（`core/refresh.ts:settle` ＋ `shouldInitiate`）、
   * `open`＝`heartbeat-tick.openOnCross`（唯一调模型处）、`queue`／`deliver`／`withState`／`clear`＝
   * `entry-pipeline.ts` 同名函数（甲案：不丢不并不改时间、交付后清空）、`writeText`＝本层的后接转交器。
   * 人设每次开口时现取（`persona()`），缺 ⇒ `''`（那一支如实不开口，不代人设）。
   */
  const heartbeatPorts: HeartbeatBeatPorts | undefined = config.heartbeat === undefined ? undefined : (() => {
    const beat = config.heartbeat;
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
      writeText: heartbeatWriteText,
      ...(beat.display === undefined ? {} : { display: beat.display }),
    };
  })();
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
  const settlementRun = createDueSettlement({
    // 〔动作反馈〕日切写日记时把阶段报给页面通道（`adapters/turn-progress.ts`）；本层只转交，不认识 UI。
    onDiaryPhase: (phase) => { markTurnPhase(phase, Math.floor(Date.now() / 1000)); },
    ...settlementInjectionTable,
    /**
     * 〔H36·T2〕**结算模块的落盘口**（`core/modules/due-settlement.ts:SettlementIo`）。
     * 时序原因必须「后接」：`createDueSettlement` 要先于 `createWiredMain`（main 的 `settlement.run` 由它给），
     * 而 `main.io` 那时还不存在 ⇒ 这里交一格转交器，main 一建好立刻接上（见下方 `settlementIoRef = main.io`）。
     * - 真写＝`main.io.writeText`（`.tmp`→`rename`→回读校验，同步、失败即抛）；
     * - 没接上就来写 ⇒ 当场抛并点名（不兜底直写、不排队列等 drain）；
     * - kind 只用既有分类（`state`／`step`／`diary`／`memory`），**不新增产品写入口**。
     */
    io: settlementIo,
    // 〔H37〕备份端口（可选格；缺钥匙在 append 那一刻抛，不在建桥时抛）。
    backup: diaryVault,
    drivers: {
      // 〔H39·FA〕**心跳档**（`jobs.beat`，原 `drivers.tick`／`jobs.tick`）：唤醒取断面派生量 `character.derived.arousal`、
      // 率取 `core/proactive-rate.ts`、档位取 `app/data/proactive-config.json` 的 `heartbeat` 段；**缺任何一项就抛**（不补默认档位）。
      beat: (now, settlementState: SettlementState) => {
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
      },
      // `jobs.timer`（日历定时）：日切口径＝settlement 自己那份（数据件严格读）；周起始**由宿主给**。
      timer: (now, settlementState: SettlementState) => {
        if (config.weekStartDay === undefined) {
          throw new Error('缺 weekStartDay（周起始 0–6）：宿主经查询参数 ?weekStartDay=… 给；数据件无此登记，本层不发明');
        }
        if (!Number.isInteger(config.weekStartDay) || config.weekStartDay < 0 || config.weekStartDay > 6) {
          throw new Error(`weekStartDay 必须是 0–6 的整数（收到 ${String(config.weekStartDay)}）`);
        }
        return {
          now,
          // 〔H39·FA〕日历档的「上次跑点」＝`TimerInput.lastTimerAt`（原字段名 `lastTickAt`，与本档语义不合已改）。
          lastTimerAt: settlementState.lastTimerAt,
          cut: settlementRun.dayCut,
          weekStartDay: config.weekStartDay,
          // 生日／年节表：数据件里**没有条目** ⇒ 传空表并在读数里记 gap（不假装「确实没有生日」）。
          calendar: { birthdays: [], festivals: [] },
          debts: [],
          state: { fired: settlementState.fired },
        };
      },
    },
  });
  // 调度器四个作业 id ⇒ **触发一次到期结算链**（不声称「等于某一步」：`settle`／`compress`／`creed-rearrange`
  // 与结算的五个 runner 不是同一套词汇，硬映射就会造假；这里只把「作业到点」变成「结算跑一遍」）。
  const chainRunner: JobRunner = (call) => { settlementRun.runChain(call.dueAt); };
  const jobRunners: Partial<Record<JobRunnerKey, JobRunner>> = {
    settle: chainRunner,
    compress: chainRunner,
    diary: chainRunner,
    'creed-rearrange': chainRunner,
    ...settlementRun.jobRunners,
  };
  // ── 〔B-29〕**主链装配（八处接线里的 ③⑤⑦ ＋ ②）** ────────────────────────────────────────
  // 纪律：三只处理器**登记进同一个分派表**（`triggers.extra`；不另起第二份装配、不改 main 的登记口径）。
  const b29Extra: TriggerModuleSpec[] = [];
  // ⑤ 补演：`settleBlank` 注册成 `world.blank.*` 的处理器（⑥ 内容闸随它自动生效——闸在 `catchup/run.ts` 里）。
  b29Extra.push(createProductBlankModule({ ...(config.blank ?? {}), ...(config.log === undefined ? {} : { log: config.log }) }));
  // ⑦ 作息事件 ⇒ 动作留痕：`world.sleep`／`world.wake` 的处理器（写口＝既有 `recordScheduleAction`）。
  b29Extra.push(createScheduleActionModule({
    record: ({ signalId, at }) => recordScheduleAction({
      signalId,
      at,
      memoryFile: config.idle?.memoryFile ?? PRODUCT_MEMORY_FILE,
    }),
  }));
  // ③ 自主行动：`turn.open` 上的 `self-act` 请求 ⇒ **状态腿判时机**（无固定间隔）＋ `runIdleCycle`（上限＝候选数）。
  {
    const idle = config.idle ?? {};
    const turnsDir = idle.turnsDir ?? PRODUCT_TURNS_DIR;
    const diaryDir = idle.diaryDir ?? PRODUCT_DIARY_DIR;
    const memoryFile = idle.memoryFile ?? PRODUCT_MEMORY_FILE;
    const cognitionFile = idle.cognitionFile ?? 'app/runtime/cognition.json';
    /** 轮档切片（断面四样：情绪水平／派生量／天气／时段；缺就是缺——写盘时会点名，不按 0 顶）。 */
    const sliceOf = (): { emotion: Readonly<Record<string, number>>; derived: Readonly<Record<string, number>>; weather: string | null; daypart: string | null } => {
      const read = readDerivedSnapshot(SNAPSHOT_FILE, config.clock);
      const emotion = (read.snapshot.character.emotion ?? {}) as unknown as Readonly<Record<string, number>>;
      const derived = (read.snapshot.character.derived ?? {}) as unknown as Readonly<Record<string, number>>;
      return { emotion, derived, weather: read.snapshot.world.weather ?? null, daypart: read.snapshot.world.daypart ?? null };
    };
    // 时机来源＝`selfAct` 那份接线（config／snapshot／topics）；它没接上 ⇒ 就**不登记**这个模块（不静默半接线）。
    const selfActValue = selfAct.value;
    if (selfActValue === false || selfActValue === undefined) {
      config.log?.('[main] 自主行动模块不登记：selfAct 接线未就绪（原因见 wiring.selfAct.reason；不拿固定间隔顶替）');
    } else {
      try {
        const behaviorConfig = readSelfActBehaviorConfig();
        b29Extra.push(createIdleCycleModule({
          // 时机：两条腿（时间腿／情绪腿）＋ 闸门；**没有秒数**（DECISIONS #70③「不要固定间隔」）。
          selfActGate: selfActGateOf({
            snapshot: selfActValue.snapshot,
            memory: () => rateMemoryOf(memoryFile),
            config: selfActValue.config,
            axes: selfActValue.axes,
          }),
          behaviors: behaviorConfig,
          // 今天写过几篇日记（判据＝当天那份 `<dayKey>.md`；数不出来就抛，不按 0 顶）
          diariesToday: (at) => diariesTodayOf({ at, config: behaviorConfig, diaryDir }),
          ...(idle.ask === undefined ? {} : { ask: idle.ask }),
          ...(idle.speech === undefined ? {} : { speech: idle.speech }),
          ...(idle.materials === undefined
            ? { materials: () => readIdleReviewBlocks({ cognitionFile, memoryFile, diaryDir }).map((block) => `【${block.title}】\n${block.text}`).join('\n\n') }
            : { materials: idle.materials }),
          perform: async (reply, at) => {
            // 她要「说」⇒ 走既有轮档写口（`origin:'idle'` 由 `idleTurnRecordOf` 打）；她要「写日记」⇒ 走既有日记写口。
            if (reply.action === 'message') {
              writeIdleMessages({ messages: reply.messages, turnsDir, atEpochSeconds: at, slice: sliceOf() });
              return;
            }
            if (reply.action === 'diary') {
              // 日键与「每天最多一篇」的判据**同一个口径**（当地日键，偏移来自 self-act-config.json），
              // 不另用 UTC 日——否则跨日的两篇会互相看不见。
              const dayNumber = localDayKeyOf(at, behaviorConfig.diary.dayOffsetHours);
              const dayKey = new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);
              await writeIdleDiary({ dayKey, text: reply.diary, fresh: [], memoryFile, diaryDir, dayEndSeconds: at });
            }
          },
        }));
      } catch (error) {
        // 行为条件读不到（数据件缺／坏）⇒ 不登记并如实记原因（不拿默认值顶、不假装跑得起来）。
        config.log?.(`[main] 自主行动模块不登记：${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
  // 〔turn.post〕**模块写口**（后接：main 建好立刻接上，见下面 `moduleIoRef = main.io`）：
  // 模块（整理那一拍）要落断面，而落盘只许走 `main.io` 这一处 ⇒ 这里把那个口转交出去，不新开写入口。
  let moduleIoRef: WiredMain['io'] | null = null;
  const modulePortsOf = (): SignalModulePorts | null => {
    const io = moduleIoRef;
    if (io === null) return null;
    return {
      writeSnapshot: (path: string, text: string) => io.writeText('snapshot', path, text),
      writeTidyBoundary: (text: string) => io.writeText('state', TIDY_BOUNDARY_FILE, text),
      // 〔creed.post〕同一个 `state` 类写口、同一个 `main.io`：只多一个落点（既有 `state/` 目录），
      // 不开第二条写盘链、不加写动作。
      writeCreedPending: (text: string) => io.writeText('state', CREED_PENDING_FILE, text),
    };
  };
  const triggers: TriggerWiringOptions = {
    lifecycle: true,
    hibernate: {
      ...(config.worldDeadlineEpochSeconds === undefined ? {} : { replyDeadlineEpochSeconds: config.worldDeadlineEpochSeconds }),
    },
    dialogue: { compose: config.dialogue },
    selfAct: selfAct.value,
    diary: {},
    extra: [
      ...(spec === undefined ? [] : [asTriggerModule(spec, modulePortsOf)]),
      ...(config.modules ?? []).map((extra) => asTriggerModule(extra, modulePortsOf)),
      ...b29Extra,
    ],
    // `S2`：**不再是空表**——调度器四件＋结算五件；收据里出现 `unrun` 就说明这里漏了键。
    jobRunners,
  };
  const main = createWiredMain({
    clock: config.clock,
    cache,
    cacheRoot,
    cursorFile: config.cursorFile ?? CURSOR_FILE,
    // 〔H35·F2〕main 的五类落点**同一处装齐**：`artifacts` 三格（账本根／轮档目录／日记目录）由本层注入，
    // main 侧已无 `?? CURSOR_FILE`／`?? CACHE_ROOT` 自定位（〔H35·F1〕）。不注入 ⇒ main 建得起来，
    // 但任何 `io.write*` 入队时当场抛并点名——所以产品装配在这里给死，不留「静默不可落盘」。
    artifacts: {
      root: config.settlementRoot ?? PRODUCT_SETTLEMENT_ROOT,
      turnsDir: PRODUCT_TURNS_DIR,
      diaryDir: PRODUCT_DIARY_DIR,
    },
    triggers,
    // 〔H35·F5〕**六段片区**（wall→appraisal→emotion→affection→expression→speech→turn-write）的喂入参＋端口。
    // 改前这一格没装 ⇒ 段模块进门就是空能力集：六片恒 `missing`（R3 遗留）。现在是**同一条桥**（`/turn` 与三条
    // 生命周期路由）都带着它；数从断面／数据件来、端口接产品实现，逐项出处见上方「六段片区」小节。
    turnChain: turnChainWiringOf({ cache, clock: config.clock, log: config.log }),
    // `X2`：产品装配也开严格模式——将来谁再少传一个键，**建库当场抛**，不留给深层 notes／receipts 去露。
    strictTriggers: true,
    // `S2`：**挂载点**——`pump()` 每条信号派发之前先 `run(now)`（到期结算：跨日→日记→巩固→合并→侵蚀→入睡/复苏）。
    settlement: { run: (now: number) => settlementRun.run(now) },
    // 〔H42·V4〕**心跳档一拍的端口**（只在这条桥带 `config.heartbeat` 时给）：
    // 给了 ⇒ `s14.time` 的监听者是**实现体** `heartbeat-beat`（不再是自己结算的第二执行器）；
    // 不给 ⇒ 仍是 `time-step` 的 `unimplemented` 回执（`/tick` 那条桥）。**不是** `TRIGGER_WIRING_KEYS` 的键。
    ...(heartbeatPorts === undefined ? {} : { timeStep: heartbeatPorts }),
  });
  registerSupportEntries(main, SUPPORT_BINDINGS);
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
      writeTurn: (turn, value) => main.io.writeTurn(turn, stampTimeSource(value, config.clock)),
    }, () => config.clock.now().epochSeconds),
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
  settlementIoRef = main.io;
  // 〔H42·V4〕心跳档一拍的断面写口接上（此后这一拍的断面写回落 `main.io.writeText('snapshot', …)`）。
  heartbeatIoRef = main.io;
  installSubconsciousIo({
    writeMemoryState: (file, text) => main.io.writeText('memory', file, text),
    appendWireLog: (file, text) => main.io.writeText('wire-log', file, text, 'append'),
    appendShadowLog: (file, text) => main.io.writeText('shadow-log', file, text, 'append'),
  });
  settlementRun.bindJobs(main.jobs);
  // 〔turn.post〕模块写口接上（此后整理那一拍落断面走 `main.io.writeText('snapshot', …)`，与 `/turn` 同一个实现）。
  moduleIoRef = main.io;
  const readoutOwners = config.readouts ?? [];
  /** `S2`：结算读数降到回交形状（只搬，不改）。 */
  const settlementReadoutOf = (report: SettlementRunReport | null): BridgeRun['settlement'] => report === null ? null : ({
    crossedDays: [...report.crossedDays],
    steps: report.steps.map((step) => ({ runner: step.runner, status: step.status, ms: step.ms, reason: step.reason, gaps: [...step.gaps] })),
    drivers: report.drivers.map((driver) => ({ driver: driver.driver, status: driver.status, calls: [...driver.calls], receipts: [...driver.receipts], reason: driver.reason })),
    error: report.error,
  });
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
  const run = async (request: { readonly event: ExternalEvent; readonly payload?: Readonly<Record<string, unknown>> }): Promise<BridgeRun> => {
    const payload = request.payload ?? {};
    try {
      // 〔B-29 ②〕**先敲一拍触发器**：唯一时间源读一次钟，到期请求（带 `at`）先入队；
      // 本次读到的 `at` 也就是这一拍所有「现在几点」的唯一来源（不再第二次读钟）。
      const fire = b29Trigger.fire();
      // ── 〔turn.post · v2〕**这里不再抽干整理** ─────────────────────────────────────────
      // v1（已推翻）：进桥时先把「上一轮排下的整理」`await main.pump()` 跑掉 ⇒ 用户替上一轮买单
      // （实测第 2 轮 `total=184331ms`，其中 tidy=157719ms，见 `docs/plan-call-chain.md` §〇）。
      // v2：整理由入口在 `/turn` **返回之后**交给后台泵（`startBackgroundPostTurn`：后台队列＋`setImmediate`，不 await）。
      // ⇒ 本拍只剩「本轮的用户对话」，报文里不再有 `turn.post` 那一拍。
      const postSteps: BridgeStep[] = [];
      const postError: string | null = null;
      // 本拍没有「预跑整理」，触发器排的行全部由本拍处理（清单口径不变）。
      const triggerRowsHandledInPost = false;
      // 触发器名（`user.said`／`app.open`／`app.close`）走 `trigger()`：承载信号＋`payload.event` 由装配给；
      // 其余（现只有外部事件 `tick`＝心跳档一拍）走 `enqueue()`：折到既有信号，事件名原样进 `trigger` 留档。
      // 〔B-30〕`roundAt: fire.at` ＝「这一轮跑在什么时候」（`pump` 的处理时刻就是它）；`at` 也取同一个数。
      const signal = isTriggerSignalId(request.event)
        ? main.trigger(request.event, { payload, at: fire.at, roundAt: fire.at })
        : main.enqueue({ id: signalForEvent(request.event), trigger: request.event, payload, at: fire.at, roundAt: fire.at });
      config.log(`[main] 入队 外部事件 ${request.event} ⇒ 信号 ${signal.id} seq=${String(signal.trace.seq)} lane=${signal.lane}（装配=createWiredMain；at=${String(fire.at)}／roundAt=${String(fire.at)} 由触发器给）`);
      // 〔turn.post〕本次触发器排的那几行若已在上面那一拍泵过 ⇒ 这里不再列进本拍清单
      //   （否则检查单会把它们判成「本拍没处理」而报假红；这不是放宽判据，是清单跟着拍次走）。
      const b29Known = [...(triggerRowsHandledInPost ? [] : fire.rows.map((row) => ({ id: row.carrier as string, trace: { seq: row.seq, at: row.at } }))), { id: signal.id as string, trace: { seq: signal.trace.seq, at: signal.trace.at } }];
      const report0 = await main.pump({ roundAt: fire.at });
      // 〔B-29 检查单〕起飞前清单 ＋ 落地打勾 ＋ 漏项报警 ＋ 轨迹（每一条处理过的信号一行）。
      b29Checklist.close({ report: report0, signals: b29Known });
      // ── 〔B-29 ③〕**回合末一拍**：这一轮的事做完之后再敲一次触发器（同一个唯一时间源）——
      // 判到「距上次活动已满阈值」就发一条**带时间戳的空闲请求**（`self-act`，承载 `turn.open`），
      // 分派表把它交给 `core/modules/idle-cycle.ts`（闸＋循环）。**没有定时器**：这一拍由「有人用过软件」带出来。
      const tailFire = b29Trigger.fire();
      let report = report0;
      if (tailFire.rows.length > 0) {
        const tailKnown = tailFire.rows.map((row) => ({ id: row.carrier as string, trace: { seq: row.seq, at: row.at } }));
        // 〔B-30〕回合末这一拍的时刻＝`tailFire.at`（第二次读钟的结果）；main 不自己读。
        report = await main.pump({ roundAt: tailFire.at });
        b29Checklist.close({ report, signals: tailKnown });
      }
      const settlement = settlementReadoutOf(settlementRun.lastRun());
      if (settlement !== null) {
        const chain = settlement.steps.map((step) => `${step.runner}=${step.status}`).join('→');
        const drivers = settlement.drivers.map((driver) => `jobs.${driver.driver}=${driver.status}(${String(driver.calls.length)} 调用/${String(driver.receipts.length)} 收据)`).join(' ');
        config.log(`[main] 到期结算：跨日=${settlement.crossedDays.length === 0 ? '无' : settlement.crossedDays.join(',')} 链=${chain === '' ? '（无步）' : chain} 驱动=${drivers === '' ? '（无）' : drivers}`);
      }
      const steps: BridgeStep[] = report.processed.map((item) => ({
        seq: item.seq, id: item.id, modules: [...item.modules], wrote: item.wrote, emits: [...item.emits],
      }));
      for (const step of steps) {
        config.log(`[main] 处理 seq=${String(step.seq)} 信号=${step.id} 模块=${step.modules.length === 0 ? '（无监听）' : step.modules.join('→')} 写片区=${String(step.wrote)} 再排=${step.emits.length === 0 ? '无' : step.emits.join(',')}`);
      }
      const readouts: Record<string, Record<string, unknown> | null> = {};
      for (const owner of readoutOwners) readouts[owner] = cache.read(owner);
      if (report.stopped === 'error') {
        config.log(`[main] 泵停：error=${String(report.error)}（游标未前移：seq=${String(report.cursor.seq)}）`);
        return { event: request.event, signal: signal.id, seq: signal.trace.seq, steps, data: null, readouts, error: String(report.error), settlement };
      }
      const data = spec === undefined ? null : cache.read(spec.id);
      config.log(`[main] 泵完 处理=${String(steps.length)} 游标 seq=${String(report.cursor.seq)} 信号=${String(report.cursor.signal)} 片区=${spec === undefined ? '（无入口模块）' : `${spec.id}:${data === null ? '无条目' : '有产物'}`}`);
      return { event: request.event, signal: signal.id, seq: signal.trace.seq, steps, data, readouts, error: null, settlement, postSteps, postError };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      config.log(`[main] 入队/泵失败：${message}`);
      return { event: request.event, signal: null, seq: null, steps: [], data: null, readouts: {}, error: message, settlement: settlementReadoutOf(settlementRun.lastRun()) };
    }
  };
  return { main, selfAct: selfAct.readout, settlement: settlementRun, settlementWiring, run };
}

export interface SignalRouteConfig {
  readonly clock: ClockSource;
  readonly log?: (line: string) => void;
  /** 世界消息的出话体（见 `SignalBridgeConfig.dialogue`）；本组路由**必须**有它，否则装配建不起来。 */
  readonly dialogue: DialogueCompose;
  /** 缓存片区根（缺省＝`MAIN_CACHE_ROOT`；与 `/turn` 那一路共用同一个根，自测时可指到别处）。 */
  readonly cacheRoot?: string;
  /** `R3`：自主行动的来源（缺省＝按真实数据件装；`false` ＝明确关掉，读数写清）。 */
  readonly selfAct?: SelfActInjection | false;
  /** `S2`：到期结算账本根（装配侧缺省＝`PRODUCT_SETTLEMENT_ROOT`；自跑／门禁指到 `_tmp/**`）。 */
  readonly settlementRoot?: string;
  /**
   * 〔H74〕**现实同步读数口**（可选）。给 ⇒ `/app/open`／`/tick` 的响应体多一块 `weatherReality`；
   * 不给 ⇒ 响应**逐字不变**（`check-routes.mjs` 自搓配置、不给这一格 ⇒ 门禁**不触网**）。
   * 产出形状与降级口径由 `./ui-api-wx.ts` 负责；本层只转调、不判天气、不造数值。
   */
  readonly weatherReality?: () => unknown;
}

/** 〔H74〕转调现实同步读数口：**读数口的失败不换 500**（`check-routes` R4「零 500」）⇒ 降级为一块「推算」读数。 */
export async function weatherRealityBlockOf(readout: () => unknown): Promise<unknown> {
  try {
    return await readout();
  } catch (error) {
    return { source: '推算', reason: `现实同步读数失败：${error instanceof Error ? error.message : String(error)}` };
  }
}

/**
 * **生命周期事件的入口**（`GET /app/open`／`GET /app/close`／`GET /tick`）：把请求翻成信号交给
 * **同一个** `createWiredMain` 装配去处理。
 * - 三条都是 `GET`：**不动 `WRITE_ACTIONS`**（仍恰 5 条），也不新增业务落盘；
 * - `/app/open` 可带宿主给的 `lastSeenAt`（离线判定用）与 `deadlineEpochSeconds`（世界消息进对话链的截止时刻）；
 *   两者**都不给默认值**（缺 ⇒ 该链路按缺项如实报错或如实不判入睡）；
 * - **世界消息的回应随响应回交**：`dialogueListeners`／`worldReply` 两块直接来自 `WiredMain.wiring()` 与片区
 *   `dialogue` 的读回 —— 「世界说了话 ⇒ 有人接吗」在真实入口上看得见，而不是只在报告里。
 * - **`X2` 键集读数也随响应回交**：`wiring.triggerKeys`／`missingTriggerKeys`／`unlistedTriggerKeys`
 *   直接来自 `WiredMain.wiring()`——「这套装配该交代哪几个键、实际没交代哪几个」在真实入口上看得见。
 */
export function buildSignalRoutes(config: SignalRouteConfig): readonly ServiceRoute[] {
  const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
  const log = config.log ?? defaultSignalLog;
  const entries: readonly { readonly method: 'GET'; readonly path: string; readonly event: ExternalEvent; readonly note: string }[] = [
    { method: 'GET', path: '/app/open', event: 'app.open', note: 'app.open＝打开应用（开一轮＋启动回溯：可能产出入睡／复苏两条世界消息，经同一装配进对话链）' },
    { method: 'GET', path: '/app/close', event: 'app.close', note: 'app.close＝关掉应用（收一轮；hibernate 只保存最后在场）' },
    // 〔H39·FA〕**路由名与事件名保留 `tick`**：它们是外部契约（判据 `app/scripts/check-routes.mjs:122` 的探测表、
    // `check-wiring.ts` 的 P4／P5 都以 `GET /tick` 为键，改判据不在本单写域）⇒ 改名登记为待归属。
    // 语义注明：这是**心跳档的一拍**（时间节拍，**不是**定时器），折到既有信号 `s14.time`。
    { method: 'GET', path: '/tick', event: 'tick', note: '心跳档一拍（时间节拍；折到既有信号 s14.time。路由名／事件名沿用旧契约）' },
  ];
  return entries.map((entry) => ({
    method: entry.method,
    path: entry.path,
    handler: async (request) => {
      const lastSeenAt = Number(request.query['lastSeenAt']);
      const deadline = Number(request.query['deadlineEpochSeconds']);
      const hasDeadline = Number.isFinite(deadline) && deadline > 0;
      // `S2`：`weekStartDay` 由**宿主**给（数据件无登记）⇒ 不给就照实记「缺这一格」，不发明周起始。
      const weekStartRaw = Number(request.query['weekStartDay']);
      const hasWeekStart = Number.isInteger(weekStartRaw) && weekStartRaw >= 0 && weekStartRaw <= 6;
      const bridge = createSignalBridge({
        clock: config.clock,
        log,
        dialogue: config.dialogue,
        // `X3`（`M11`）：`/tick` 也要把时间步片区读回来——「这一拍做了什么／为什么没做」在响应里看得见。
        // `R3`：`self-act` 片区也读回——「自主行动这一拍判了什么／为什么没开口（无料可提等）」在响应里看得见。
        readouts: [DIALOGUE_MODULE_ID, TIME_STEP_MODULE_ID, SELF_ACT_MODULE_ID],
        ...(config.cacheRoot === undefined ? {} : { cacheRoot: config.cacheRoot }),
        ...(config.settlementRoot === undefined ? {} : { settlementRoot: config.settlementRoot }),
        ...(hasDeadline ? { worldDeadlineEpochSeconds: deadline } : {}),
        ...(hasWeekStart ? { weekStartDay: weekStartRaw } : {}),
        ...(config.selfAct === undefined ? {} : { selfAct: config.selfAct }),
      });
      const run = await bridge.run({
        event: entry.event,
        payload: entry.event === 'app.open' && Number.isFinite(lastSeenAt) ? { lastSeenAt } : {},
      });
      const wiring = bridge.main.wiring();
      // 〔H74〕现实同步读数（只在装配给了 `weatherReality` 时出现；不给 ⇒ 响应体逐字不变）。
      const weatherReality = config.weatherReality === undefined ? undefined : await weatherRealityBlockOf(config.weatherReality);
      return json({
        note: entry.note,
        ...(weatherReality === undefined ? {} : { weatherReality }),
        ...run,
        /**
         * 装配的接线读数——**来自 `createWiredMain`，不是本层另写一张表**：
         * - `worldReply`：世界消息折到哪、谁会被叫起来；
         * - `triggerKeys`／`missingTriggerKeys`／`unlistedTriggerKeys`（`X2`）：这套装配该交代哪几个键、
         *   实际**没交代**哪几个、多传了哪些。缺键由此在**真实入口**上看得见，而不是只在离线判据里。
         */
        wiring: {
          worldReply: wiring.worldReply,
          triggerKeys: [...wiring.triggerKeys],
          missingTriggerKeys: [...wiring.missingTriggerKeys],
          unlistedTriggerKeys: [...wiring.unlistedTriggerKeys],
          /** `R3`：自主行动这一路挂没挂、为什么、几条料（`registered:false` 时 `reason` 点名缺哪一格）。 */
          selfAct: bridge.selfAct,
          /**
           * `S2`：**`jobRunners` 的键**（空表＝`h26` P0-1 的旧病；现在应是调度器四件＋结算五件）
           * ＋结算账本的落点与状态（`lastSettledDay`／`sleep`／`heartbeat`）——到期结算跑没跑在这里读得到。
           */
          jobRunners: Object.keys(bridge.settlement.jobRunners),
          settlement: {
            root: bridge.settlement.root,
            stateFile: bridge.settlement.stateFile,
            state: bridge.settlement.state(),
            /** 〔H35·F2〕九格注入的来源表（`config`／`product-constant`／`data-file`／`impl`）——缺格时建桥就抛，到不了这里。 */
            injections: [...bridge.settlementWiring],
            /** 〔H35·F1／F2〕main 的五类落点实际路径（`io.paths()` 由注入根拼出，核验不用猜写哪）。 */
            ioPaths: bridge.main.io.paths(),
          },
          /**
           * 〔H35·F3〕**轮档落盘归属读数**（`core/trace-store.ts` 的模块级台账，不是本层另记一份）：
           * `installed`／`policy` 读装配款；`landedByMain`／`landedByLegacy` 读「轮档交给 main 落了几轮／
           * 还有几轮走旧写口」——产品路径上后者恒 0，`POST /turn` 之后 `GET /tick` 就能看到这两个数涨。
           */
          turnLanding: turnLandingReadout(),
          /**
           * 〔H35·F3〕**这条桥的 main 已排空的落盘收据**（`kind='turn'` 即轮档由 main 写出）。
           * 生命周期路由的桥与 `/turn` 的桥不是同一个实例 ⇒ 这里只看得到本桥自己的收据。
           */
          ioEntries: [...bridge.main.io.entries()],
        },
      });
    },
  }));
}
