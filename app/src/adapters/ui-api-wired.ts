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


/* ══════════════════════════════════════════════════════════════════════════════════
 * 拆分后的**汇总出口**：实现按职责搬进下面这些件，外部仍从 `ui-api-wired.js` 取同名。
 * - `ui-api-wired-constants.ts`：产品落点常量＋到期结算注入契约
 * - `ui-api-wired-events.ts`：外部事件折法＋默认日志＋JSON 往返＋盘上缓存端口
 * - `ui-api-wired-bridge-types.ts`：入口模块规格／桥配置／报文／桥对象（纯类型）
 * - `ui-api-wired-self-act.ts`：自主行动接线（`buildSelfActWiring`）
 * - `ui-api-wired-turn-post.ts`：`turn.post` 边界件＋`creed.post` 待处理标记
 * - `ui-api-wired-model-gate.ts`：进程级模型并发闸
 * - `ui-api-wired-background.ts`：后台泵／抄写轮／`startBackgroundPostTurn`
 * - `ui-api-wired-turn-chain.ts`：六段片区装配（`turnChainWiringOf`）
 * - `ui-api-wired-bridge-settlement.ts`：到期结算装配（注入表／来源读数／驱动入参）
 * - `ui-api-wired-bridge-modules.ts`：入口模块与 B-29 三只处理器登记
 * - `ui-api-wired-bridge-run.ts`：建桥后的一次「入队→泵→读数」（`run`）
 * - `ui-api-wired-signal-bridge.ts`：`createSignalBridge` 编排（唯一装配）
 * - `ui-api-wired-routes.ts`：三条生命周期路由（`buildSignalRoutes`）
 * ══════════════════════════════════════════════════════════════════════════════════ */

export * from './ui-api-wired-constants.js';
export * from './ui-api-wired-events.js';
export * from './ui-api-wired-bridge-types.js';
export * from './ui-api-wired-self-act.js';
export * from './ui-api-wired-turn-post.js';
export * from './ui-api-wired-model-gate.js';
export * from './ui-api-wired-background.js';
export * from './ui-api-wired-turn-chain.js';
export * from './ui-api-wired-bridge-settlement.js';
export * from './ui-api-wired-bridge-modules.js';
export * from './ui-api-wired-bridge-run.js';
export * from './ui-api-wired-signal-bridge.js';
export * from './ui-api-wired-routes.js';
