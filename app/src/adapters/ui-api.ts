/**
 * adapters/ui-api.ts —— **UI 接口面（只转发）**（`task-107`）
 *
 * ## 定位（照 `task-107` 第 4 条）
 * 本文件**不实现任何业务规则**：每条路由**只把请求转到盘上已有的函数／常量**，
 * 并在 `LANDS_ON` 里写明**落到哪（文件＋行号）**（供机检 ④ 逐条核）。
 *
 * ## 逐条"落到哪／为什么"
 * | 端点 | 落到 | 类别 |
 * |---|---|---|
 * | `GET /present/self`（C1） | `core/shell/presentation.ts` L24／L33＋`core/shell/trace.ts` L70＋`core/plugin/host.ts` `listMounted` | **接口缺**（逻辑在、没暴露）⇒ 包一层 |
 * | `GET /plugins`（D2） | `core/plugin/host.ts` `listMounted()` | **接口缺** ⇒ 包一层 |
 * | `GET /state/self`（B2） | `adapters/file-inputs.ts` L143 `readStateFile` | **接口缺** ⇒ 包一层 |
 * | `GET /init/type`（A3） | `./init-status.ts` 的 `typeRouteHandler`（**降级**：从 `preset-library.json` 选型，不判类型） | **B 单降级**（G-008 规则未载；所有者口头认可） |
 * | `GET /init/conversion`（A5） | `./init-status.ts` 的 `conversionRouteHandler`（**降级**：只给结论、硬标未实现） | **B 单降级**（G-012；所有者口头认可） |
 * | `GET /init/compose`（A6） | `./init-status.ts` 的 `composeOf`（**真实现**：已编译结果 → 「她将成为谁」摘要） | **B 单实现**（钳制界 G-019 仍未载 ⇒ 不给上限结论） |
 * | `GET /init/state`（B 单新增） | `./init-state.ts` 的 `buildInitStateRoute`（确认后**只读快照**） | **B 单新增**（A 单 §4：confirm 后缺读回） |
 * | `GET /init/irreversible-notice`（A8） | 冻结件文本（**只读常量**＋引用与哈希） | **接口缺** ⇒ 只读常量 |
 * | `GET /init/radar`（A9／A4 形状） | `core/compile/param-ranges.ts` L52＋`core/compile/attachment.ts` L34 | **接口缺** ⇒ 包一层（**只给六组＋位置＋标签，不给内部区间数值**） |
 * | `GET /init/world`（`task-172`） | **只读会话承载** `InitSession.world`（`task-164` 的 S1b 世界两维） | **只加承载**：取不到会话 ⇒ 如实 `stored:false,world:null`；**不参与任何计算** |
 *
 * ## `task-172`（R-031：改前 → 改后）
 * - **改前**：世界两维（`env_nature`／`env_civ`）**挑完就丢**（只做必选门与可见拒绝，`wiredIntoSession=false`）。
 * - **改后**：两维**并入既有的"写档案"输入**（`POST /init/archive` 的**可选** `world`）⇒ 落到**既有会话承载**
 *   `InitSession.world`；新增**只读**回读 `GET /init/world`；`POST /init/confirm` 回显两维。
 * - **为什么选这条承载（最小改动）**：① **不加写入口**（`WRITE_ACTIONS` 仍恰 5 ⇒ 不碰"恰 5 条"断言）；
 *   ② **不新建状态文件**；③ `world` **可选** ⇒ 既有调用方**一字不改、编译照过**；
 *   ④ **不参与计算**：世界**不进** `compileChain` 的输入、**不改**产物指纹、**不进**任何公式。
 *
 * ## `task-177`（R-031：改前 → 改后；**世界两维持久化**）
 * - **改前**：两维只活在**进程内存** ⇒ **重启即丢**（`GET /init/world` 读回 `stored:false`）。
 * - **改后**：`POST /init/confirm` 那一刻把两维**并进既有 `statePath`**（新增顶层键 `world`；
 *   `world-persist.ts`）⇒ **换一个进程**再 `GET /init/world` 也读得回（读回落 `world-store.ts`）；
 *   **仍不新增写入口**（恰 5）、**不新建状态文件**、**不改既有接口语义**；`GET /init/world` **仍只读**
 *   （会话优先、其次盘上；都没有 ⇒ 如实 `stored:false,world:null`，**不发明值、不抛**）。
 * - **仍不参与任何计算**：`chain.ts` 只吃 `archive`／`extraction`／`registry`／`independentSetCount`
 *   ⇒ 带／不带世界的产物指纹**逐字相同**（机检实跑核）。
 *
 * ## 〔H53〕（R-031：改前 → 改后；**从零冷启把状态文件造出来**）
 * - **改前**：`POST /init/confirm` 只走 `world-persist.ts` 的"就地改既有文件"一支；`statePath` 指向不存在的路径时
 *   它**当场抛**「不新建状态文件」⇒ 四连的 ③ 500，紧接着 `/turn` 也 500（两处原文见
 *   `app/reports/h53-zero.md` §1／`_tmp/h53/run/probe-before-fix.json`）。
 * - **改后**：`statePath` **不存在**时，`adapters/state-bootstrap.ts` 在同一个 `/init/confirm` 里用**本次初始化
 *   已产出的输入与状态**（`expressionBaselineFrom`＋断面 `character.emotion`）把那份文件造出来，然后才写 `world` 键；
 *   种子**先解析一次**（`resolveWorldSeedFromText`）供断面与状态文件共用，避免「两处两个种子」的老坑。
 * - **不动的**：`WRITE_ACTIONS` 仍恰 5 条（**无新写入口**）、世界两维的守卫（`validateWorld`）一条不改、
 *   `readStateFile`／`diary-vault` 的读侧守卫一条不改；**文件已存在**时与原代码走**同一个调用**（暖盘行为逐字不变）。
 *
 * ## `fix-radar`（C2；R-031：改前 → 改后）
 * - **改前**：`groupOf` 末行 `return '动力学'` 是**兜底**（任何落空的 index 静默归入 `动力学`），
 *   且 `依恋机制` 写成 `22–24` ⇒ 参数表 `21`（`appr_asem_weight`）也落进兜底 ⇒
 *   `动力学` 里塞的是 **#21**，而参数表 `动力学` 组**只到 #20** ⇒ 「动力学」组 `items` 恒为 `[]`。
 * - **改后**：组的 index 范围**逐字对齐** `app/data/parameters.json` 的 `group` 字段（`GROUP_INDEX_RANGES`）；
 *   **取消兜底组**（落不进任何范围**当场抛**）；空组在 `data.groups[].zeroNote` **如实标注**、
 *   `figure` 里该组**画「0 项（见「零项注」）」**（C2：**如实画 0 项，不偷填**）。
 * - **不改的**：`WRITE_ACTIONS` 仍恰 5 条（**无新写入口**）；`items` 仍只给 `position: null` ＋标签
 *   （**不给内部区间数值**）；`PARAM_RANGE_BANDS`／`GAPS`／`ENUMS` 三桶**一字未动**。
 *
 * ## `p2`（R-031：改前 → 改后；**产品入口接 main**）
 * - **改前**：`POST /turn` 在**入口里直连** `runSnapshotTurn`＋`composeReplyFromReadings`（`core/main.ts` 的信号队列
 *   与缓存端口**一处未用**）；`app.open`／`app.close`／`tick` 三个生命周期事件**在入口上根本没有落点**。
 * - **改后**：入口把请求翻成**信号**交给 `createWiredMain(...).pump()`（`C1` 起；改前是裸 `createMain`）——`/turn`＝`user.said`，另三条＝`buildSignalRoutes`
 *   的三个 GET 口；一轮的**算**（读断面 → 1→16 段 → 出话 → 组装）搬进 `main` 端登记的模块 `turn` 的 `handle`，
 *   模块**只交 patch**（落 `app/runtime/cache/turn.json`），**断面落盘仍由入口做**（`writeSnapshot`）。
 * - **降级（`C1` 起已删除）**：改前「main 路没产出 ⇒ 回退旧路（入口直连 `turnBody`）」的分支**已删**——
 *   装配没产出就是这一轮没跑成（当场抛）。见本文件头上方的 `C1` 段。
 * - **不改的**：`WRITE_ACTIONS` 仍恰 5 条（**无新写入口**；新增的三条是 `GET`）；`readings` 等既有响应字段逐字保留
 *   （只**补**一个 `signal` 块说明这一轮走了哪条路）。
 *
 * ## `T3`（R-031：改前 → 改后；**对话入口带上 who 与唯一 messageId**）
 * - **改前**：`POST /turn` 把一句话翻成 `user.said` 时只带 `{sentence, deadlineEpochSeconds}`——
 *   日志／缓存条目里**看不出这句话是谁说的**，也**没有 id** ⇒ 客户端重发（网络重试／页面重放）会**再跑一整轮**
 *   （重读断面、再调一次模型、再写一次断面）。
 * - **改后**：入口先向 `./user-said.ts` 领两样——`who={speaker:'user', kind:'user'}`（小抄唯一出处）与
 *   **唯一 `messageId`**（调用方带就用它，不带就现造）；两样都随信号载荷与片区条目落盘。
 *   同一 `messageId` 的第二条请求**不跑一轮**：只回 `duplicate:true` 并回放上一轮的回复（盘上有据时）。
 *   判据两处（`user-said.ts:claimMessage`）：**先**片区凭据（跨停机也认得出）、**后**进程内台账（还没落盘时也拦得住）。
 * - **降级路（`C1` 起已删除）**：改前「main 路没产物 ⇒ 回退入口直连 pipeline ＋ 补一条同形条目」的那一段**已删**；
 *   去重凭据现在只有一处来源（片区条目），与「走了哪条路」无关这件事**不再需要**（只剩一条路）。
 * - **不改的**：`WRITE_ACTIONS` 仍恰 5 条；`signal`／`readings`／`response` 等既有字段语义逐字保留
 *   （只**补** `messageId`／`who`／`messageIdSource`／`duplicate` 四个字段）。
 *
 * ## `C1`（R-031：改前 → 改后；**真入口统一到 `createWiredMain`，旧路径删除**）
 * - **改前**：本文件的 `createSignalBridge` 自己 `createMain` ＋**手写**登记 `turn` 模块——`core/main.ts` 的触发器批
 *   （`lifecycle`／`hibernate`／`dialogue`／`self-act`）**一个都不在分派表里**；且「装配没产出」时**回退旧路**
 *   （入口直连 `runSnapshotTurn`＋`composeReplyFromReadings`）——两条路并存。⇒ 产品装配 `createWiredMain` 那层通，
 *   **真实运行的 HTTP／CLI 入口不走它**，`world.said` 折到的承载信号上没有对话模块，「世界消息在真实运行里进不来」。
 * - **改后**：装配本体搬到 `./ui-api-wired.ts`，`createSignalBridge` 一律走 **`createWiredMain`**（入口模块作为
 *   `triggers.extra`，世界消息的出话体 `dialogue.compose` 由入口注入）；**旧路删除**（没有 `fallback:` 分支）；
 *   `/turn` 与 CLI 都用同一个 `createSignalBridge`。
 * - **不改的**：`WRITE_ACTIONS` 仍恰 5 条（新增／改动的信号路由全是 `GET`）；`signal`／`readings`／`response` 等
 *   既有字段语义逐字保留（只把 `signal.path` 从 `main:pump`／`fallback:legacy-direct` 改成 `wired-main:pump`）。
 */

// `fix-radar`（C2）：**组层**（组的 index 范围／分组／图）落在同目录 `radar-groups.ts`（400 行红线）。
// `B`：`/init/radar` 的**装配**搬去 `./ui-api-radar.ts`（位置＝当前草稿真值；无草稿 ⇒ null＋reason）。
//   ⇒ 本文件不再直接用 `groupViews`／`radarFigure`／`assertGroupRangesCover`／`PARAM_RANGE_*`／`ATTACHMENT_*`。
import { buildRadarRoute } from './ui-api-radar.js';
// 〔memory-v2·R10〕插队一句话：窗口登记处（进程内）＋ 队列语义（core 纯件）。
import { openSteerWindow, pushSteer, steerWindowState } from './steer-bus.js';
// 〔memory-v2·R13〕「被想起」只剩下**次数**（旧「加分」作废）：次数记在计数器文件里，
//   `loadRecallBonusParams`（旧加分口径）已随 R13 停用——不再 import（数据件 `recall-bonus.json` 留着不删）。
import { recordRecallHits } from './recall-hits-file.js';
// `B`：`/init/type` 的 handler 搬去 `./init-status.ts`（降级：从预设库选型）⇒ 本文件只用 `LANDS_ON` 那行**字符串**做证据表，
//   语句层不再需要 `PROTOTYPE_LIBRARY_GAP`（该常量的消费点已随 handler 移到 `init-status.ts`）。
// `task-172`：世界两维（S1b）的**承载**与校验（**只承载、不计算**）。
// 〔R77〕`RETIRED_WORLD_SHAPE`：建档页只剩「与现实同步 是／否」后，两维取**废止占位**（数据键位不删）。
import { RETIRED_WORLD_SHAPE, validateWorld, type WorldSelection } from '../core/compile/world.js';
// 〔契约〕前后端唯一契约（`t-mx1p6yga-7rcpbx` 第 2 步）：`/turn` 的请求形状从这里取。
import type { TurnRequestBody } from '../core/ui-contract.js';
import { OBSERVATION_PROFILE, type PluginHost } from '../core/plugin/index.js';
import { presentExpression, presentedLabels } from '../core/shell/presentation.js';
import { traceReadings } from '../core/shell/trace.js';
// 【C 类第三批 · 改动③】此处原有一句 `import { diarySummary } from '../core/diary/library.js';`——
// `task-139` 把「她自己的东西」三条只读路由拆去 `ui-api-self.ts` 后，**本文件不再使用它**（文件内 0 处调用）。
// 留着的唯一效果是让人以为「日记读入口挂在本文件」（`design-code-diary.md` L27 引的即此句）⇒ **已摘掉**。
// 日记／记忆／关系三条读入口的真实落点＝`./ui-api-self.ts` 的 `buildSelfRoutes`（`diarySummary(config.diaryLibrary)`）。
import { THRESHOLD_KIND, activationOf, memoryCount } from '../core/memory/library.js';
import type { DiaryEntry, MemoryConfig, MemoryEntry } from '../types/memory.js';
import { readStateFile } from './file-inputs.js';
import { buildTurnFeed, readWindowFeedBody, readWorldFeedBody } from './turn-feed.js';
// `U5`：入口接**公共编排** `runPipeline`（`core/pipeline.ts` 1→16 段）；本目录只组装入参、不取数值。
import { actDataOf, pipelineReading, readPipelineBlocks, type EntryInitProducts } from './entry-pipeline.js';
// 〔R71·#39〕感情推动幅度表的装载口（入口侧读一次、校验一次，经 `deps.impulseTable` 交给 s7）。
// 〔R81·⑤〕产品路径改用 `impulseTableOrNull`：**文件不在 ⇒ 这一格不出传**（腿不启用、不陪葬整轮 /turn）；
// 文件在而形状坏 ⇒ 装载口照旧抛（坏表不冒充「未载」）。
import { impulseAxesOrGap, impulseTableOrNull } from './affection-impulse-wire.js';
// 〔DECISIONS #81〕认知层便签的落盘口。原来这里还取「窗口 → s5 自我行为事件」，随工作块一并删除。
// 〔R69〕认知层「她怎么看自己」读口（`app/runtime/cognition.json` 的 `slots.self` → 一行；空槽 ⇒ null）。
import { selfViewOfFile } from './cognition-read.js';
// 〔R67〕**语言经验表（认知层）的装载口**：表＝`app/runtime/cognition-lexicon.json`（不在则用出生自带的 seed），
//   两件工具（查说法／记说法）与本装配点读**同一张表**（不新建第二份存储）。
//   为什么在入口读：`core/pipeline.ts` 只吃对象、`main` 侧不读盘 ⇒ 读盘属装配侧（与 `actDataOf` 同一先例）。
import { loadLexiconLayer } from './lexicon-store.js';
// 〔H93·cw〕**觉醒度注入**的类型面：切点／边界／两保底时长／本轮测量值**全部由调用方给**（`core/numeric/awareness.ts` 口径）。
// 产品侧**没有真实数值来源**（L80「未定」）⇒ 本入口不给 ⇒ `PipelineResult.awareness` 恒 `not-injected`
// ⇒ `core/reply.ts` 的六档静默闸不触发 ⇒ **行为与改前逐字相同**。给了 ⇒ 才判「回不回」。
import type { PipelineAwarenessDeps, PipelineCognitionDeps } from '../core/pipeline.js';
// `snap-wire`（§五）：入口接**断面**——回合开始读 `app/runtime/snapshot.json` 作输入，回合结束把 `readings` 写回同一文件。
import { runSnapshotTurn, withSnapshotView } from './snapshot-entry.js';
// `w-deliver`：`/turn` 与 CLI 的**送达同形**——同一个 `deliverPending` 出处（字段＝`{at, text, memoryId}`、按 `at` 升序）。
import { clearDelivered, deliverAtEntry } from './deliver-entry.js';
// `T3`（对话入口）：`user.said` 的 **`who`＋唯一 `messageId`＋防重发** 只有一份出处（`./user-said.ts`）。
//   本件只接线：领 id → 判重发 → 把 `who`／`messageId` 放进信号载荷与片区条目。
import { MESSAGE_LEDGER, USER_WHO, claimMessage, messageIdOf, userSaidPayload, type MessageIdSource, type UserWho } from './user-said.js';
import { SNAPSHOT_FILE, mergeSnapshot, readSnapshot, writeSnapshot, type Snapshot } from '../core/snapshot.js';
// 〔权限〕用户直写窗口：建档完成（断面落盘）即关闭（`/init/archive`、`/init/render*`）。
import { assertUserWriteOpen } from '../core/init/write-window.js';
// **H12·W（回合末真接线）**：把**新系统**的回合末写入真的接上——写入口唯一份在
// `core/subconscious/turn-write.ts`（判据不在此复制），产品默认值（落盘路径／情境标记／缺口申报）
// 唯一份在 `core/subconscious/product-wire.ts`。改前这一格在 `EntryPipelineDeps` 里被**类型上排除**，
// 产品链上 `wireTurnEnd` 一次都没执行（`h11` 诊断：20 轮 `/turn` 全 200、库文件一个字没写）。
import { wireTurnEndWithReply } from '../core/subconscious/turn-write.js';
// 〔R2／h34〕出话之后那一笔同样要注入成长参数／情绪十维表（模块不自己读数据件）。
import { loadGrowthParams } from '../core/memory/growth.js';
import { loadEmotionDimensions } from '../core/prompt/render.js';
import { PRODUCT_SUBCONSCIOUS_LOG_FILE, PRODUCT_SUBCONSCIOUS_STATE_FILE, PRODUCT_WIRE_INTERRUPTED, PRODUCT_WIRE_SLEEP, productScopesOf, productSubconsciousDeps } from '../core/subconscious/product-wire.js';
// `C1`：入口→**信号**→`createWiredMain(...).pump()`——装配本体与缓存端口搬去 `./ui-api-wired.ts`（本件只接线）。
import type { DialogueCompose } from '../core/main.js';
import type { SignalId } from '../core/events.js';
import { readPartition } from '../core/cache/partition.js';
import { MAIN_CACHE_ROOT, PRODUCT_VAULT_DIR, CREED_PENDING_FILE, CREED_PENDING_SCHEMA, CREED_POST_PARTITION, TIDY_BOUNDARY_FILE, TIDY_BOUNDARY_SCHEMA, TURN_PARTITION, TURN_POST_PARTITION, createSignalBridge, creedPendingProgress, defaultSignalLog, gatedLlm, readCreedPending, roundTripData, signalForEvent, startBackgroundPostTurn, type CreedPendingItem, type CreedPendingRecord, type SignalModulePorts, type SignalModuleSpec, type TidyBoundaryRecord } from './ui-api-wired.js';
// 〔B-29 ①〕建档时刻 ⇒ `cache/lifecycle.json:lastSeenAt`（与断面 `at` 同一个数；写口是缓存层既有的 `openPartition`）。
import { seedLifecycleLastSeenAt } from './lifecycle-seed-wire.js';
// `U2`：统一调用层的装配侧接线（模型名／毫秒源／记录写口；本件只把入口已有的值递进去，不编名字）。
import { promptEnvOf } from './prompt-env.js';
// 〔R18〕表达层两段的断面取数口（静息值＋上轮十维）：/turn 是**唯一**接线点，取数在回合开始前一次。
import { expressionStateOfSnapshot } from './expression-state.js';
// 〔R56〕称呼两栏的接线（建档写／真轮次读）：前者进档案区块 `relation_anchor`，后者进认知层。
import { RELATION_ANCHOR_BLOCK, addressFrameOf, archiveWithFrame, writeIAmWhoAtArchive } from './address-frame-wire.js';
import { readAddressFields } from '../core/init/address-fields.js';
// `task-177`：世界两维的**落盘与读回**（随既有 `/init/confirm` 写进既有 `statePath`）——
// **不新增写入口**（见文件头 `task-177` 段）；〔H53〕冷启那一路的补建见文件头 `〔H53〕` 段（`state-bootstrap.ts`）。
// `f1`（**写域外·越界申报**）：确认那一步把断面补成「输入与状态」齐（`at`／`world` 四项／`character`），
//   只补输入与状态、派生一条不写；实现与「先算后写」的自检在 `core/init/init-snapshot-complete.ts`。
import { completeInitSnapshot } from '../core/init/init-snapshot-complete.js';
// 〔R50〕**初始化参数落盘**：`/init/profile` 当次算出的那一份 ⇒ 确认那一刻写进断面顶层 `initParams`
//   （形状／读写口唯一份＝`core/init/init-params.ts`；落盘走既有 `mergeSnapshot`，**不新增写入口**）。
import { initParamsOfProfile, initParamsOfSnapshot, writeInitParams } from '../core/init/init-params.js';
// 〔R50〕**窗口统计的接线**：样本＝断面 `character.windowHistory`（每轮末追加一条），四量逐维调既有
//   `winMean／winFreq／winPeak／winRecovery`（`core/numeric/window-stats.ts`）；两根未载的线继续留 null。
import { appendWindowSample, readWindowHistory, windowReadingsOf } from './window-readings.js';
// 〔R110·B-37／E-1〕**沉淀腿的接线口**：窗口样本（与窗口读数**同源**：同一个 `readWindowHistory`）→
//   `samplesFromWindow` → `sedimentOf`（`windowDays`／权重取 `settle-map.json`，端点取 #39 幅度表）；
//   `nowMs`＝**本轮 `roundAt`**（#67）；缺窗口／缺映射件／缺端点 ⇒ 读数点名「沉淀无输入（缺 X）」，`settle` 交 `null`。
import { sedimentWireOf } from './sediment-wire.js';
// 〔R62〕**四根线＝四个函数**：自变量从断面现读（承诺／易感度／恢复速度／静息），算式在
//   `core/numeric/window-lines.ts`、常量在 `app/data/window-lines.json`（标「团队构造·待分布校准」）。
//   窗口判定 ⇒ 逐感情维「窗口统计值」⇒ §9.3 偏移量腿（`windowStat`）⇒ 感情出现**被事件推动**的 Δ。
import { affectionWindowStatOfSnapshot, windowLinesOfSnapshot } from './window-lines-wire.js';
// 〔R62〕**抖动／基线两层分离的第二道闸**（断面级：基线块这一轮不许变）。
import { assertAxesUnchanged, assertBaseUnchanged, assertSnapshotBaseUnchanged, baseBlocksOf } from '../core/numeric/base-layer.js';
import type { SnapshotBaseBlocks } from '../types/base-layer.js';
// 〔R68〕**底色回写**：升核／换核算出的新基座真的落盘（只放行 `ascension`／`core-swap`；抖动那一轮 `null`）。
//   写的是**既有**顶层 `initParams.affectionBase`（R50 的块），不建第二份存储；读侧派生视图认这一格。
import { applyBaseWriteback, writeBaseBack } from './base-writeback.js';
// 〔R109〕**13 轴回写**：升核／换核算出的轴当前值落 `initParams.axisValues`（与底色同一套闸、同一轮写、不建第二份存储）。
import { axisValuesOfSnapshot, writeAxesBack } from './axis-writeback.js';
import type { AxisWriteBack } from './creed-induction-wire.js';
// 〔R68〕**人格参数供给**：`initParams.personaAxes`（R50 落盘）⇒ 增益链吃的 `per_*`；缺就报缺、不拿中性值顶。
import { personaParamsOfInitAxes } from '../core/init/persona-params.js';
import { readSnapshotRaw } from '../core/snapshot.js';
// 〔R58〕**短期窗口＝未整理段**（边界＝断面 `character.lastTidyAt`）＋**时段收尾整理链的调用点**：
//   窗口取样走 `window-boundary.ts`；整理链接线走 `daypart-tidy-wire.ts`（`closeDaypartAndPersist`
//   此前在产品侧 0 调用点）。两件都只加「取样／调用」，算式与链内逻辑一行未改。
import { readTidyBoundary } from './window-boundary.js';
import { boundaryOfSnapshot, closeDaypartOnBoundary, eventsFromTurnRecords, type DaypartTidyWireReading } from './daypart-tidy-wire.js';
// 〔R60〕**两条缺口链的接线点**（都在本入口，次序写在这里，别的层不各接一份）：
//   ① 信念链：整理链（R58 已接的 `closeDaypartOnBoundary`）成功之后，对**本时段整理出来的条目**跑
//      征兆 → 推荐 → 选举 → 立住 → 升核心 → 成长（`creed-induction-wire.ts`，判据与算式一行未改）；
//   ② 期待链：回合**开始**判兑现并算渴望（驱动值送进 s7 的 `driverValues`）、回合**结束**把她的话与
//      本轮整理出来的摘要识别成期待（`expectation-wire.ts`）。
import { runCreedInduction, type AffectionWriteBack, type CreedInductionReading } from './creed-induction-wire.js';
import { advanceExpectations, expectationAxesOfSnapshot, recordExpectations, recordPromises, EXPECTATION_MEMORY_FILE, type ExpectationAdvanceReading, type ExpectationRecordReading } from './expectation-wire.js';
import { daypartKeyOf } from '../core/subconscious/daypart.js';
import { loadTidyPegTable, loadTidyPromptBody, type TidyAskModelRequest } from '../core/memory/topic-agent.js';
import { loadTokenDictionary, posByForm } from '../core/subconscious/token-dictionary.js';
// `f1`（同一处越界申报）：初始化那份记忆库（`memory-library.json`）→ **产品读口** `app/runtime/memory.json`。
import { ensureInitProductMemory } from '../core/init/init-product-memory.js';
import { buildWorldRoute, persistWorldAtConfirm } from './ui-api-world.js';
// 〔H53〕**冷启补建状态文件**：`statePath` 从零不存在时，`world-persist.ts` 的「读既有文件」那一支会当场抛
//   （`不新建状态文件`），而 `/turn` 的注入状态只从那份文件读 ⇒ 四连的 ③④ 恒 500。本件补的是
//   **缺失的创建路径**（只在那份文件不存在时跑；文件在 ⇒ 一个字不写），不是放宽任何检查。
import { bootstrapStateAtConfirm } from './state-bootstrap.js';
// 〔H53〕冷启那一路要**先解析一次种子**（断面与状态文件共用同一个），不写盘。
import { resolveWorldSeedFromText } from '../core/init/world-seed.js';
// 〔H62〕**建档＝保险库初始化**：种子落盘之后把「目录＋密钥派生」落成软件低层的初始化件
//   （`PRODUCT_VAULT_DIR/vault-init.log`，形状与判定在 `core/init/vault-init.ts`）。
//   两个入口（HTTP／CLI）此后都不再传状态文件路径派钥（`adapters/diary-vault.ts` 从该件取钥）。
import { initializeVaultAtConfirm } from './vault-init-store.js';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
// `w2`（初始化接线）：`/init` 族＝`presetOf(bits)`＋`applyGain` 产草稿、预览给 26 实值＋3 待定、「确认」＝`confirmDraft` 一次原子提升
//   （实现在 `./init-preset.ts`，只为行数；**不新增写入口**——草稿写／丢、提升寄在既有 archive／restart／confirm 上）。
import { buildPresetPreviewRoute, discardPresetDraft, draftPositionsOf, presetPaths, promoteAtConfirm, writePresetDraftFromBody } from './init-preset.js';
// `B`：初始化三态的**实现**搬去 `./init-status.ts`（type 降级／conversion 降级／compose 真实现），
//   `GET /init/state`（确认后的只读快照）搬去 `./init-state.ts`；本文件只留接线（行数与职责）。
import { conversionRouteHandler, typeRouteHandler, type CompileReceipt } from './init-status.js';
import { buildInitExtraRoutes } from './ui-api-init-extra.js';
export { compileReceiptOf } from './ui-api-init-extra.js';
// `task-182`／A3：世界门拒绝时**把细分码带进 HTTP 响应体**（走既有 `code` 字段，不新造信封）。
import { worldRefusalError } from './world-refusal-code.js';
import type { InitSession, WorldRead } from './ui-api-world-types.js';
import { createHash } from 'node:crypto';

import { compileChain, validateArchive } from '../core/compile/chain.js';
import { createSemanticFilterFromModel } from '../core/protection/dimension-wall.js';
import { DEFAULT_CONSTRAINT } from '../core/injection.js';
// `U4-b`：出话改由**新链**（`runPipeline` 的读数 → 一次模型调用）；旧链 `runTurn` 只留作 `body.legacyTurn` 对照。
import { composeReplyFromReadings } from '../core/reply.js';
import { readPreferences } from './product-preferences.js';
// 〔R77〕**世界行（位置／天气／时段）每轮按现实重算**：同步＝是 ⇒ 城市＋现实天气；不同步 ⇒ 种子＋马尔可夫链、不报地名
//   （`team/DECISIONS-xinyun.md` §41）。取数口只读盘（`wx-reality.json`／状态文件 `world.seed`·`world.sync`），**不触网**。
import { turnWorldLineOf } from './world-line-of-turn.js';
// 〔R78〕**抓取接在写入侧**：`/turn` 开头那一步 refresh-if-stale（读 TTL／缺失／无 location ⇒ `syncOnce` ⇒ 写回
//   `wx-reality.json`）。取数口（`world-line-of-turn.ts`）仍**只读盘、不触网**；抓取只在本目录（core 零 import）。
import { refreshWxAtTurnStart, type WxRefreshAssembly, type WxRefreshReading } from './wx-refresh.js';
import { runTurn } from '../core/turn.js';
import type { ServiceRoute } from './local-service.js';
import type { ArchiveInput } from '../types/archive.js';
import type { ExtractionRecord, ParameterSpec } from '../types/evidence.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
// 〔R94〕检索循环：记忆切片从产品记忆库映射（`tokens` 缺则按既有分词器现抽），轮档每轮一份。
import { PRODUCT_MEMORY_FILE } from './ui-api-wired.js';
import { readMemoryEntriesForRetrieval, readMemoryLibrary, writeMemoryEntries } from './memory-store.js';
import type { MemoryEntry as RetrievalMemoryEntry } from '../core/retrieval-tools.js';
import { RetrievalArchive } from '../core/retrieval-loop.js';
// 〔DECISIONS #81〕**找人**：装配门铃端口（读档案索引取会话 id；每轮现读、缺口只记读数不阻断）。
import { handoffPortOf } from './handoff-wire.js';
// 〔R99〕连发：按记号拆条（纯函数；条数由模型定）＋节奏参数装载口（数据件）。
import { MULTI_MESSAGE_MAX, joinMessages, splitMessages } from '../core/multi-message.js';
import { argv, cwd, env, stderr } from 'node:process';
import { loadChatPacing } from './chat-pacing.js';
// 〔量速·可见〕这一轮她现在做到哪一步（进程内只读；页面轮询 GET /turn/state 显示）。
import { currentTurnPhase, emitTextDelta, emitToolBlock, markTurnPhase } from './turn-progress.js';
// 〔UI-逻辑〕**聊天记录**：这一轮说过的话落一行（一档案一份 `app/runtime/chat-log.json`）。
//   写口是函数（不是路由）⇒ `WRITE_ACTIONS` 一字未动（仍恰 5 条）；读侧＝`GET /chat/log`。
import { appendChatLines, readChatLines } from './chat-log-wire.js';
// 〔DECISIONS #81〕她去请教的那位回话了没有／她正在等：一枚 pending 状态，只给页面看。
import { clearHandoffPending, handoffPendingExpiredOf, readHandoffPending, writeHandoffPending } from './handoff-pending.js';
import { HANDOFF_REPLY_PREFIX } from '../core/handoff.js';
// 〔日志块〕提示词里的对话日志（纯函数在 core；本层只负责取料与格式化时刻）。
//   〔摘要行／断裂行／folded〕取料口与排版的分工见 `buildPromptLogBlock`（本件里的唯一组装点）：
//   断裂行算术＝`fillGaps`、窗口＝`windowedLogOf`（〔memory-v2〕7 天滚动且先切窗后补断行），都在 core（纯函数），本层只搬数据。
import { actionLabelsOf, assertDaypartNameOfKey, daypartLabelOfKey, LOG_RECALL_LINES, TAMPERED_MEMORY_PREFIX } from '../core/prompt/log-block.js';
import { buildTurnBase } from '../core/prompt/layers.js';
import { buildPromptBlocksFromRuntime } from './prompt-layers-wire.js';
import { expressionSectionsOf } from '../core/expression/prompt-sections.js';
// 〔日志块〕已整理时段的**摘要读口**＝话题库（桩结点／未成条池／太泛池三池同形：`segmentId`＋`summary`＋`at`）。
//   只读一次盘；坏文件／缺桩表 ⇒ `readTopicStore` 抛 ⇒ 组装那层整体退成「这块不出现」（不编、不打死这一轮）。
import { readTopicStore, writeTopicStore, TOPIC_STORE_FILE } from './topic-store-file.js';
// 〔memory-v2·R9-part2〕按块开窗（纯函数；块键→该段原句，见 `core/memory/recall-window.ts`）。
import { recallWindowOf } from '../core/memory/recall-window.js';
// 〔memory-v2 覆盖版·T5 接线〕整理之后（R3 挂桩写索引／R6-R7 期待／R4-R5 信念）＋ 出话前（R14 涌现／R15 再记忆）：
//   纯函数在 core（`daypart-close-tidy.ts:pegIndexWritesOf`／`segmentLineFactsOf`、`recall-emergence.ts`），
//   各段自己的 wire 负责各自落点；本层只做**编排与写口**（不新增第二套存储）。
import { pegIndexWritesOf, segmentLineFactsOf } from '../core/memory/daypart-close-tidy.js';
import { withChainRefOf, withPegOf, withRecallHitOf, type MemoryIndex } from '../core/memory/index-store.js';
import type { MemoryBlock } from '../core/memory/blockchain.js';
import type { ExpectationChain } from '../core/memory/expectation-chain.js';
import {
  emptyRecallLinkStore,
  fromRecallLinkDiskShape,
  recallEmergenceOf,
  recallEmergenceParamsOf,
  recallLinkStoreToDiskShape,
  rememberAgainOf,
  type RecallEmergenceReading,
  type RecallLinkStore,
} from '../core/memory/recall-emergence.js';
import { extractTokens } from '../core/memory/token-index.js';
import { loadBeliefParams, readBeliefStore, runBeliefRound } from './belief-wire.js';
import {
  EXPECTATION_CHAIN_STORE_FILE,
  chainOfTopicOf,
  expireChainsInStore,
  judgeExpectationPoints,
  readExpectationChainStore,
  settleClosedChains,
  writeExpectationChainStore,
} from './expectation-chain-wire.js';
import { readMemoryIndex, writeMemoryIndex } from './memory-index-file.js';
import { projectChainForRead } from './forget-wire.js';
import type { ForgetProjectionReading } from './forget-wire.js';
import { mergePreviousPeriods, type MergePreviousPeriodsReading } from './merge-wire.js';
import type { Timestamp } from '../types/time.js';
// 〔B3〕**同步回忆／遗忘支持库**（只读：投影／按块开窗／涌现三定位＋再记忆纯读数）。
//   flag（`MEMORY_RUNTIME=v2|charter`）开时，`/turn` 的「涌现」与「按块回忆」的**读侧**全走这一层；
//   不设／`legacy` ⇒ 下面 `memoryV2EmergenceWireOf` 与 `projectChainForRead`／`recallWindowOf` 原路照跑。
import { emergenceRecallOf, recallBlockOf } from '../core/memory/read-support.js';
import type { RecallWindowReading } from '../core/memory/recall-window.js';
import { charterRuntimeEnabledNow, enqueueCharterSignal, residentCharterRuntime, uniqueCharterRunIdOf } from './charter-runtime.js';
import { CHARTER_RUNS_DIR } from './charter-wire.js';
// 〔每轮时间快照〕一行的**唯一出处**＝`core/prompt/turn-reminder.ts:buildTurnReminder`（纯函数，不读钟）：
//   时刻由本层给（本轮 `roundAt`×1000，main 给的，不读墙钟），轮次由本层数（当前时段已聊轮数＋1）。
import { buildTurnReminder } from '../core/prompt/turn-reminder.js';
import { productSalienceWithKeyframes } from './salience-product.js';
import { installCognitionLexicon } from '../core/cognition-lexicon-holder.js';
import { judgeOnce } from './wall-judge-cache.js';
import { buildTitlePrompt, readTitle } from '../core/conversation-title.js';
import { buildArchive, planImport, readArchive } from '../core/history-archive.js';
import { CHAT_LOG_FILE, CHAT_LOG_MAX_LINES, CHAT_LOG_SCHEMA } from './chat-log-wire.js';
import { appendFileSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * 〔提示词分层·可观测〕进程实例指纹（模块加载时生成一次）。
 * 用途：响应/文件里带上它，就能判断「这句话是不是同一个进程答的」——
 * 旧服务进程一直占着端口时，新 dist 根本没被加载，读数当然不出现。
 */
const UI_API_INSTANCE: string = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
import { backupAndTruncateTurns, stampTurnFileNowText, RUNTIME_TURNS_DIR } from './turn-assembly.js';
// 〔memory-v2·N2／R7〕行式剧本：工具调用一发生就写一行 `角色[工作：<工具标识>]`（发点收在本件，
// 不塞进 `turn-progress.ts`——那个文件逐字写着「只读：本件不写盘」，纪律不动）。
import { appendRecordLines } from './memory-record-file.js';
// 〔工具直通车〕她这一轮可以带工具块（先读后写）；执行器与便签 port 都在这里接。
import { executeTools, parseToolCalls, stripToolBlocks } from '../core/tools/model-tools.js';
import { createNoteToolPort } from './note-tool-port.js';
import { createCognitionSlotPort } from './cognition-slot-port.js';
import { createDiaryPort } from './diary-port.js';
import { NOTE_TOOL_SPECS } from './tool-turn.js';
import { runToolAction } from './tool-action.js';
// 〔数据层〕唯一写入口：写者鉴权 + 时刻由请求带 + 结构校验 + 原子落盘（`core/persist/store.ts`）。
import { writeDocument } from '../core/persist/store.js';
// 〔B1〕章程式记忆写链（`charter.memory-write`：记录 → 块 → 索引链引用）。默认 legacy：
//   `MEMORY_RUNTIME` 不设／`legacy` ⇒ 下面那条 `appendRecordLines` 原路照跑，一个字不变。
import { memoryWriteCharterEnabled, runMemoryWriteCharter } from './charter-memory-write-wire.js';
// 〔B2／B5b〕章程式整理／维护（三条独立链：`charter.daypart-tidy` 整理挂桩、`charter.memory-expectation`
//   期待（不读桩）、`charter.memory-belief` 信念汇总＋结账；`charter.memory-maintain` 合并/过期）。
//   同一个 flag（`MEMORY_RUNTIME=v2|charter`）开新路径；不设／`legacy` ⇒ 下面 `memoryV2TidyWireOf` 与
//   `mergePreviousPeriods` 原路照跑，一个字不变。
import {
  memoryMaintainMergeReadingOf,
  memoryTidyEnqueuedReadingOf,
  memoryTidyReadingOf,
  runMemoryMaintainCharter,
  runMemoryTidyThreeChains,
} from './charter-memory-tidy-wire.js';
import {
  analysisRecordLineOf,
  herRecordLineOf,
  RECORD_ANALYSIS_GAP_LINE,
  userRecordLineOf,
  workRecordLineOf,
} from '../core/memory/record.js';

/**
 * **服务端"静态读动作"清单**（`task-131` 消歧：**它与"服务端 GET 路由集"不是同一个集合**）。
 *
 * ⚠️ **同名不同物，读的人注意**：
 * - **本常量**＝**手写的静态清单**（`/health` 与"她自己的东西"之前那 9 条；**不含**后加的
 *   `GET /self/diary`／`GET /self/memory`／`GET /self/relation`／**`GET /pair/qr`**）；
 * - **服务端真正的 GET 路由集** ＝ 运行时由 `buildUiRoutes`／`buildSelfRoutes`／`buildPairRoutes`
 *   装配出来的那些（**权威以路由表为准**；本清单只是**旧快照**，仅供"写入口/读入口"的对照）。
 * ⇒ **判"服务端有没有某条 GET"时，一律查路由表，不要查本常量**（`task-130` 复核因此一度误判）。
 */
export const READ_ACTIONS: readonly string[] = [
  'GET /health',
  'GET /present/self',
  'GET /plugins',
  'GET /state/self',
  'GET /init/type',
  'GET /init/conversion',
  'GET /init/compose',
  'GET /init/irreversible-notice',
  'GET /init/radar',
];

/**
 * **动作全集**：**写**动作（**只允许两个既定动作**：初始化「写档案／确认」＋「对话一轮」）。
 * - `POST /init/archive`＝初始化：**写档案**（既定①）
 * - `POST /init/compile`＝初始化内部步骤（**编译**：不改她、只本地算，属初始化环节）
 * - `POST /init/confirm`＝初始化：**确认**（既定②）
 * - `POST /init/restart`＝初始化内部步骤（**重来**：**确认后拒绝**；属初始化环节，不是新写入口）
 * - `POST /turn`＝**对话一轮**（既定②之外的既定动作）
 */
export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];

/**
 * 〔H39·FA〕**`/turn` 的旧链旁路登记**（`h39-A.md:21` 要求「须登记」）。
 *
 * 事实：`POST /turn` 的 `runTurnRound` 里，`body.legacyTurn === true` 时仍会跑旧链 `runTurn`，
 * 结果经 `replySource='legacy:runTurn'` 回交。它**不是**第三条触发器入口：请求仍从 main 的那一条派发进来
 * （`triggers.extra` 的 `turn` 模块），也不新增写入口（`WRITE_ACTIONS` 一字未动）。
 * 但它**绕开了**新链的读数（`runPipeline` 的六片区 produced／id），所以这一条必须在代码里有名字，
 * 不能只活在注释里。开关参数就是请求体里的这个键；没有默认值（不给＝走新链）。
 */
export const LEGACY_TURN_BYPASS = {
  /** 请求体里触发旧链的键（`true` 才跑旧链；其余一律走新链）。 */
  param: 'legacyTurn',
  /** 旁路发生在哪一层：`/turn` 的 main 派发之内（不是独立入口）。 */
  scope: 'inside-main-dispatch',
  /** 响应里回交的口径键（供核验方认出这一轮是旧链出的）。 */
  readout: 'replySource=legacy:runTurn',
} as const;

/**
 * 初始化会话（**内存态**；由调用方持有，服务层不落全局）。
 * `task-177`：**型搬去 `ui-api-world-types.ts`**（只为不与世界那条路由成环），
 * **导出位置不变**（既有调用方仍从 `ui-api.js` 取它）。
 */
export type { InitSession, WorldRead } from './ui-api-world-types.js';

/** **落到哪**（机检 ④ 的证据表：路径 ＋ 行号 ＋ 该行应含的符号）。 */
export const LANDS_ON: readonly { readonly endpoint: string; readonly file: string; readonly line: number; readonly symbol: string }[] = [
  { endpoint: 'GET /present/self', file: 'app/src/core/shell/presentation.ts', line: 24, symbol: 'presentExpression' },
  { endpoint: 'GET /present/self', file: 'app/src/core/shell/presentation.ts', line: 33, symbol: 'presentedLabels' },
  { endpoint: 'GET /present/self', file: 'app/src/core/shell/trace.ts', line: 70, symbol: 'traceReadings' },
  { endpoint: 'GET /plugins', file: 'app/src/core/plugin/host.ts', line: 180, symbol: 'listMounted' },
  { endpoint: 'GET /plugins', file: 'app/src/core/plugin/host.ts', line: 132, symbol: 'MountedPlugin' },
  { endpoint: 'GET /state/self', file: 'app/src/adapters/file-inputs.ts', line: 143, symbol: 'readStateFile' },
  { endpoint: 'GET /init/type', file: 'app/src/core/compile/prototypes.ts', line: 29, symbol: 'PROTOTYPE_LIBRARY_GAP' },
  // `B`：`/init/type` 的**降级实现**落到哪（不再判类型，改为从数据件选型）。
  { endpoint: 'GET /init/type', file: 'app/src/adapters/init-status.ts', line: 78, symbol: 'typeRouteHandler' },
  // `B`：`/init/conversion` 的**降级实现**（只给结论、硬标未实现）。
  { endpoint: 'GET /init/conversion', file: 'app/src/adapters/init-status.ts', line: 110, symbol: 'conversionRouteHandler' },
  // `B`：`/init/compose` 的**真实现**（把已编译结果组成「她将成为谁」的摘要）。
  { endpoint: 'GET /init/compose', file: 'app/src/adapters/init-status.ts', line: 187, symbol: 'composeOf' },
  // `B`：`/init/state`（确认后的只读快照）。
  { endpoint: 'GET /init/state', file: 'app/src/adapters/init-state.ts', line: 155, symbol: 'buildInitStateRoute' },
  // `B`：`/init/radar` 的**位置来源**（当前草稿的真实值；无草稿 ⇒ null ＋ reason）。
  { endpoint: 'GET /init/radar', file: 'app/src/adapters/init-preset.ts', line: 108, symbol: 'draftPositionsOf' },
  { endpoint: 'GET /init/radar', file: 'app/src/adapters/radar-groups.ts', line: 110, symbol: 'groupViews' },
  { endpoint: 'GET /init/radar', file: 'app/src/core/compile/param-ranges.ts', line: 52, symbol: 'PARAM_RANGE_BANDS' },
  { endpoint: 'GET /init/radar', file: 'app/src/core/compile/attachment.ts', line: 34, symbol: 'ATTACHMENT_TYPE_NAMES' },
  // `task-177`：世界两维的**读回落到哪**——会话优先、其次**既有 `statePath`**（重启后仍读得回）。
  { endpoint: 'GET /init/world', file: 'app/src/adapters/ui-api-world.ts', line: 45, symbol: 'resolveWorldRead(config.session, config.statePath)' },
];

// ⚠️ `fix-radar`（C2）：**组层**（组的 index 范围／分组／图）按职责搬到 `./radar-groups.ts`
//    ——只为 `ui-api.ts` 不越 400 行红线（`check-code-health` ①）；**语义一字未改**。
export interface UiApiConfig {
  /** 插件宿主（D2／C1 的"装了什么"来源）。 */
  readonly host: PluginHost;
  /** 状态快照文件（B2）；**由宿主给**，不在服务层写死路径。 */
  readonly statePath: string;
  /** 冻结件引用与哈希（A8；**由调用方给**，服务层不发明文本）。 */
  readonly irreversibleNotice: { readonly text: string; readonly frozenFile: string; readonly frozenSha256: string };
  /**
   * 初始化会话（`task-172`：**可选**，只被 `GET /init/world` 用）。
   * ⚠️ **必须可选**：`buildUiRoutes` 的既有调用方（如 `app/src/cli/stage107.ts`）**不在本单写域**，
   *    它们不传 session ⇒ 该路由如实回 `{stored:false, world:null}`（**不报错、不发明值**）。
   */
  readonly session?: InitSession;
  /** `w2`：草稿与断面文件（**都可选**；不给 ⇒ 断面＝既有 `SNAPSHOT_FILE`、草稿＝其同目录 `draft.json`，推导见 `init-preset.ts` 的 `draftPathOf`，**团队构造**）。 */
  readonly draftPath?: string;
  readonly snapshotPath?: string;
  /**
   * `C1`：缓存片区目录（**可选**；缺省＝`MAIN_CACHE_ROOT`＝`app/runtime/cache`）。
   * 装配（`createSignalBridge`）与服务层读片区（`/turn` 的去重凭据）**共用这一个根**；
   * 自测／换盘时指到别处 ⇒ 不靠近真实运行时目录。
   */
  readonly cacheRoot?: string;
  /** `p2`：信号日志的去处（可选；不给 ⇒ 写标准错误）。CLI 传 `stdout`，服务进程不传。 */
  readonly log?: (line: string) => void;
  /**
   * 〔H93·cw〕**觉醒度注入**（可选；见 `core/pipeline.ts:PipelineAwarenessDeps`）：给 ⇒ 本轮算一次六档读数，
   * 出话层据此判「回不回」（档 4–6 ⇒ 一个字不回、不调模型）。
   * **不给 ⇒ 不判觉醒度**（`PipelineResult.awareness` 为 `not-injected`，行为与改前逐字相同）：
   * 产品侧没有真实数值来源（切点／两保底时长「未定」，`team/spec-clarity.md` L80）⇒ 本入口**一个数都不填**，
   * 只把这格**穿透**给调用方（自测／夹具／日后接上生物钟那一路用）。
   */
  readonly awareness?: PipelineAwarenessDeps;
  /**
   * 〔H94·cw2〕**认知层注入**（可选；见 `core/pipeline.ts:PipelineCognitionDeps`）：给 ⇒ 本轮给「说话」侧产一段
   * 认知**材料**（当前引用的条目原文；只读记忆、只给材料不给结论）。
   * **不给 ⇒ 本轮没有认知段**（行为与改前逐字相同）：认知层**无持久化**（`core/cognition/index.ts:28`「状态由调用方持有」），
   * 产品侧没有「当前引用」的落点 ⇒ 本入口**不造状态**，只把这格**穿透**给调用方（夹具／日后接上选取那一路用）。
   * 给了但形状／槽位不对 ⇒ `core/cognition/material.ts` 抛并点名（本入口不兜底）。
   */
  readonly cognition?: PipelineCognitionDeps;
  /**
   * 〔H254〕**初始化侧产出的两份不变值**（`core/init/runtime-params.ts:runtimeParamsOf` 的
   * `resting`（静息十维，含人格端点表逐格系数修正）／`affectionBase`（感情基础六维，同一式）。
   * 给 ⇒ 入口把它们装进快照（`emotion.resting`／`affection.resting`），段 6 的静息水平与段 7 的感情基线就用这一份；
   * **不给 ⇒ 与改前逐字相同**（静息仍由 `adapters/preset-feed.ts:presetParams` 那条腿给）。
   * 本入口**不造这两份值、也不读初始化数据件**：值的唯一来路是初始化侧一次性产出（`loadInitParams → compileProfile →
   * runtimeParamsOf`），因为 P1–P7 的极性现无断面字段（`app/reports/h253-init.md`「未决」）——只有那份档案知道。
   */
  readonly initProducts?: EntryInitProducts;
  /**
   * 〔R78〕**`/turn` 开头的现实同步抓取**（写入侧）。
   * - **不给 ⇒ 不抓**（门禁／既有脚本保持零外网）；给了 ⇒ 每轮按 TTL 判一次（缺失／≥900 秒／无 location 才抓）。
   * - `timeoutMs` **必填**（`weather-reality.ts` 文件头「数值纪律」）：缺 ⇒ 本拍不抓、`readings.wxRefresh.skipped`
   *   点名（不发明默认值；`/turn` 也不许因此 500）。
   * - `fetchText`／两端点可注入 ⇒ 判据不依赖真网络。
   */
  readonly wxRefresh?: WxRefreshAssembly;
  /**
   * 〔H76／R78〕**用户开关**：是否同步现实天气（缺省＝开，口径在 `./ui-api-wx.ts` 的
   * `readWeatherSyncSetting`／`WEATHER_SYNC_DEFAULT`）。
   * - `false` ⇒ `/app/open`／`/tick` 的读数块照出但**零外网**（全走本地马尔可夫／种子），
   *   **`/turn` 开头那一步也不抓**（`readings.wxRefresh.skipped` 点名）；
   * - 缺省／`true` ⇒ 现行为。本入口只**转发**，判定只在 `./ui-api-wx.ts` 一处。
   */
  readonly weatherSync?: boolean;
}

/** **写动作**所需的额外注入（`task-112`；**只有写路由用** ⇒ 读路由的既有配置不变）。 */
export interface UiWriteApiConfig extends UiApiConfig {
  /** 编译所需的两份既有输入（**由调用方从 `app/data/**` 读出**）。 */
  readonly extraction: ExtractionRecord;
  readonly registry: readonly ParameterSpec[];
  readonly independentSetCount: number;
  /** 初始化会话（**调用方持有**）。 */
  readonly session: InitSession;
  /** 对话一轮所需的两个端口（**由调用方注入**；core 不碰真实定时器）。 */
  readonly llm: Llm;
  readonly clock: ClockSource;
  /**
   * 〔R94〕**检索循环接线**（`core/retrieval-loop.ts` 的两段编排挂进 `/turn` 的出话路）。
   * - 不给 ⇒ `/turn` 与改前逐字相同（一次模型调用、不检索、不判「查不查」）。
   * - 给了 ⇒ 出话＝`phase 'first'`（她给结构化请求 `{need,queries,why}`）→（`need=true`）检索 →
   *   `phase 'after-retrieval'`（带帧说台词）；`need=false` ⇒ 第二段提示词逐字＝改前那一份；
   *   任一段失败 ⇒ **降级为 need=false 那条路**（不 500）；读数落 `readings.retrievalLoop`。
   */
  readonly retrievalLoop?: {
    /** `'model'`（缺省）＝她决定；`'forced-off'` ＝人为令 `need=false`（R93 的 ④ 读法口；C 组用它）。 */
    readonly decision?: 'model' | 'forced-off';
    /** 记忆库落点（缺省＝产品读口 `app/runtime/memory.json`）。 */
    readonly memoryFile?: string;
    /** 直接注入的检索切片（仪器／夹具用；给了就**不读盘**）。 */
    readonly memories?: readonly RetrievalMemoryEntry[];
  };
  /**
   * 〔DECISIONS #81〕**找人**的通道装配（门铃薄桥）。只在检索循环开着时才可能进链（`handoff` 挂在循环入参上）。
   * - **不给** ⇒ 缺省口径：`http://127.0.0.1:19390` ＋ `archives/index.json`（每轮现读）；
   * - 索引不在／当前档案没配 `handoffSessionId` ⇒ **不接**（她那行按普通台词留在对话里，不猜一个会话）；
   * - `disabled: true` ⇒ 完全不接（离线判据与"改前逐字相同"的对照用它）；
   * - 缺口只进 stderr 一行读数（`[handoff] …`），**不阻断这一轮**、不 500。
   */
  readonly handoff?: {
    readonly disabled?: boolean;
    readonly baseUrl?: string;
    readonly archivesIndexFile?: string;
    readonly token?: string;
  };
}

/** 造 UI 接口的路由表（**全是只读**；无任何写入口）。 */
export function buildUiRoutes(config: UiApiConfig): readonly ServiceRoute[] {
  const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
  return [
    {
      method: 'GET',
      path: '/present/self',
      handler: () =>
        json({
          note: 'C1「她此刻的样子」＝只读聚合；来源限定＝表达断面＋痕迹＋装了什么（**未新增任何写入口**）',
          expression: presentExpression(OBSERVATION_PROFILE),
          labels: presentedLabels(presentExpression(OBSERVATION_PROFILE)),
          trace: traceReadings(config.host.traceLedger()),
          installed: config.host.listMounted(),
        }),
    },
    {
      method: 'GET',
      path: '/plugins',
      handler: () => json({ note: 'D2：名称＋是否启用（可含版本号；本实现无版本字段 ⇒ 不显示）', list: config.host.listMounted(), loadCount: config.host.loadCount() }),
    },
    {
      method: 'GET',
      path: '/state/self',
      handler: (request) => json({ note: 'B2：状态读出（落到既有 readStateFile）', path: String(request.query['path'] ?? config.statePath), state: readStateFile(String(request.query['path'] ?? config.statePath)) }),
    },
    {
      method: 'GET',
      path: '/init/type',
      // `B`：**降级**（所有者口头认可）——不做判定，改为「从 `app/data/preset-library.json` 选一个类型」。
      handler: (request) => json(typeRouteHandler(request.query)),
    },
    {
      method: 'GET',
      path: '/init/conversion',
      // `B`：**降级**（所有者口头认可）——只给结论不给公式，并**硬标未实现**（G-012）。
      handler: () => json(conversionRouteHandler()),
    },
    // `B`：`/init/compose`（真实现）＋ `GET /init/state`（确认后只读快照）——装配搬去 `./ui-api-init-extra.ts`，
    //   只为 `buildUiRoutes` 不越「单函数 ≤ 80 行」（`check-code-health` ②）。
    ...buildInitExtraRoutes(config),
    {
      method: 'GET',
      path: '/init/irreversible-notice',
      handler: () => json({ note: 'A8：不可逆提示（只读常量；引用以冻结件＋哈希为准）', text: config.irreversibleNotice.text, frozenFile: config.irreversibleNotice.frozenFile, frozenSha256: config.irreversibleNotice.frozenSha256, frozenNote: '所引＝**2026-10-13 重冻版**（`task-105` 解冻→按乙重写 C5→重新冻结；`T-293`）；本机实测与 `T-293` 记的前缀一致' }),
    },
    // `B`：`/init/radar`（位置＝当前草稿真值；无草稿 ⇒ null＋reason）——装配搬去 `./ui-api-radar.ts`。
    buildRadarRoute(config),
    // ⚠️ `task-159`：**`/mobile` 不在这里挂**——它属"唯一权威组合" `ui-api-all.ts` 的 **mobile 组**
    //    （`task-156` 曾挂在这里 ⇒ 与 `buildAllRoutes` 重复挂载；现在只留一处权威定义）。
    // `task-177`：**`GET /init/world`**（只读；会话优先、其次既有 `statePath`）——**拆到 `ui-api-world.ts`**
    //    （只为行数；语义一字未改）。
    buildWorldRoute({ ...(config.session === undefined ? {} : { session: config.session }), statePath: config.statePath }),
    // `w2`：**`GET /init/preview`**（七屏 4 的预览：`presetOf(bits)`＋`applyGain`；**只读**、不落盘、无写入口）。
    buildPresetPreviewRoute(config),
  ];
}

/** **写动作**（`task-112`）：**只这五条**，且**都在既定动作之内**（见 `WRITE_ACTIONS` 的注释）。 */
export function buildWriteRoutes(config: UiWriteApiConfig): readonly ServiceRoute[] {
  const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
  return [
    // 〔⑥ 历史导出〕把聊天记录成对折成「轮」，按 chat-demo 的 archive schema 交出（不写盘）。
    {
      method: 'GET',
      path: '/history/export',
      handler: () => {
        const read = readChatLines({});
        const turns: { n: number; sentence: string; replies: string[]; at: number }[] = [];
        let pendingUser: { n: number; sentence: string; replies: string[]; at: number } | null = null;
        for (const line of read.lines) {
          if (line.who === 'user') {
            if (pendingUser !== null) turns.push(pendingUser); // 上一句没人回：也成一轮（回复为空）
            pendingUser = { n: turns.length + 1, sentence: line.text, replies: [], at: line.at * 1000 };
          } else if (pendingUser !== null) {
            pendingUser.replies.push(line.text);
          }
        }
        if (pendingUser !== null) turns.push(pendingUser);
        const archive = buildArchive({ turns, exportedAt: config.clock.now().epochSeconds * 1000 });
        return json({ ...archive, gaps: read.gaps });
      },
    },
    // 〔⑥ 历史导入〕先校验、再出计划（强制备份）、最后覆盖聊天记录；导入前把现有记录复制到 history-backups。
    {
      method: 'POST',
      path: '/history/import',
      handler: (request) => {
        const body = (request.body ?? {}) as { archive?: unknown };
        const read = readArchive(body.archive);
        if (read.archive === null) throw new Error('导入被拒：' + String(read.reason));
        const existing = readChatLines({}).lines.length;
        const plan = planImport({ existingTurns: existing, incomingTurns: read.turnCount });
        const stamp = String(config.clock.now().epochSeconds);
        const backupDir = join('product/state/history-backups', 'import-before-' + stamp);
        mkdirSync(backupDir, { recursive: true });
        if (existsSync(CHAT_LOG_FILE)) writeFileSync(join(backupDir, 'chat-log.json'), readFileSync(CHAT_LOG_FILE, 'utf8'), 'utf8');
        const lines: { at: number; who: 'user' | 'her'; text: string }[] = [];
        for (const turn of read.archive.turns) {
          lines.push({ at: Math.floor(turn.at / 1000), who: 'user', text: turn.sentence });
          for (const reply of turn.replies) lines.push({ at: Math.floor(turn.at / 1000), who: 'her', text: reply });
        }
        writeFileSync(CHAT_LOG_FILE, JSON.stringify({ schema: CHAT_LOG_SCHEMA, lines: lines.slice(-CHAT_LOG_MAX_LINES) }, null, 2), 'utf8');
        return json({ plan, backupDir, written: lines.length });
      },
    },

    // 〔③ 会话标题〕给一次小模型调用起个标题；模型不给就退回规则兜底（不编内容）。
    {
      method: 'POST',
      path: '/history/title',
      handler: async (request) => {
        const body = (request.body ?? {}) as { firstUser?: unknown; firstReply?: unknown };
        const firstUser = typeof body.firstUser === 'string' ? body.firstUser : '';
        const firstReply = typeof body.firstReply === 'string' ? body.firstReply : '';
        if (firstUser.trim() === '') throw new Error('body.firstUser 必填');
        let modelTitle: string | null = null;
        try {
          const deadline = { __kind: 'timestamp' as const, epochSeconds: config.clock.now().epochSeconds + 30 };
          const text = await config.llm.complete({
            system: buildTitlePrompt({ firstUser, firstReply }),
            messages: [{ role: 'user', content: '现在给标题。' }],
            deadline,
          });
          modelTitle = typeof text === 'string' ? text : null;
        } catch (error) {
          stderr.write(`[title] 模型没给标题：${error instanceof Error ? error.message : String(error)}
`);
        }
        return json(readTitle(modelTitle, firstUser));
      },
    },
    {
      method: 'POST',
      path: '/init/archive',
      handler: (request) => {
        /* 〔权限〕建档完成（断面已落盘）⇒ 用户的直接写窗口已关闭 */
        assertUserWriteOpen();
        const body = (request.body ?? {}) as { blocks?: unknown; world?: unknown; preset?: unknown; archive?: unknown; prose?: unknown; relation?: unknown };
        const blocks = body.blocks;
        if (typeof blocks !== 'object' || blocks === null) throw new Error('body.blocks 必填');
        const [selection, worldCheck, worldSeed] = readWorldFromBody(body.world);
        // 〔R56〕**称呼两栏**（可选段 `relation:{taIsWho, iAmWho}`；省略 ⇒ 与改前逐字相同）：
        // 前者并进档案区块 `relation_anchor`；后者写成**认知层条目**（不进档案）。两侧都可空。
        const addressFields = readAddressFields(body.relation);
        const blocksWithFrame = archiveWithFrame(blocks as Record<string, unknown>, addressFields) as unknown as Record<string, unknown>;
        const iAmWhoWrite = writeIAmWhoAtArchive(addressFields);
        // 校验通过后才写入（含"省略 world"的既有路径）。
        const archive = { blocks: blocksWithFrame } as unknown as ArchiveInput;
        config.session.archive = archive;
        // 〔提示词分层〕把不可变生理事实单独落成稳定件；name/self_claim 可改，不收。
        // 写走唯一入口（core/persist/store.ts）：写者 system、时刻由入口这只钟给、结构校验 + 原子写。
        try { writeStableIdentity(blocksWithFrame, config.clock.now().epochSeconds); } catch (error) {
          stderr.write(`[stable-identity] 写入失败：${error instanceof Error ? error.message : String(error)}\n`);
        }
        /* 〔人格区块落盘〕`trait`／`drive`／`self_concept_seed`／`safe_rules` 是建档页填的散文，
         * 此前只参与校验、**编译完就丢了**（实测：填了性格与驱动，死档案里一个字都没有）。
         * 这里原样落一份，提示词从它读（换行一条一行，不概括、不改写）。 */
        try {
          const personaRows: Record<string, unknown> = {};
          for (const key of ['trait', 'drive', 'self_concept_seed', 'safe_rules', 'notice_whitelist', 'address_terms']) {
            const value = blocksWithFrame[key];
            if (typeof value === 'string' && value.trim() !== '') personaRows[key] = value.trim();
            else if (Array.isArray(value) && value.length > 0) personaRows[key] = value.filter((row): row is string => typeof row === 'string' && row.trim() !== '');
          }
          if (Object.keys(personaRows).length > 0) {
            writeDocument({
              file: 'app/runtime/persona-blocks.json',
              schema: 'persona-blocks/v1',
              writers: ['system'],
              stampSchema: false,
              validate: (doc) => (typeof doc['blocks'] === 'object' && doc['blocks'] !== null ? null : 'blocks 必须是对象'),
            }, { writer: 'system', at: config.clock.now().epochSeconds, action: 'replace', doc: { schema: 'persona-blocks/v1', blocks: personaRows } });
          }
        } catch (error) {
          stderr.write(`[persona-blocks] 写入失败：${error instanceof Error ? error.message : String(error)}\n`);
        }
        if (selection !== null) config.session.world = selection;
        if (worldSeed !== null) config.session.worldSeed = worldSeed;
        // `w2`：**可选** `preset` 段（`{bits:"LRLR…", gains:"S1:1,…"}`）⇒ 产草稿（可无限覆盖）；省略 ⇒ 与改前逐字相同。
        // `B` 返工：同一段里可**原样携带**死档案表单 `archive` 与散文 `prose`（确认要三样；只搬不造、校验留给确认）。
        const preset = writePresetDraftFromBody(presetPaths(config).draftPath, body.preset, { ...(body.archive === undefined ? {} : { archive: body.archive }), ...(body.prose === undefined ? {} : { prose: body.prose }) });
        return json({
          note: '初始化①：写档案（**既定动作**）', written: true, archiveCheck: validateArchive(archive), world: worldCheck, preset,
          // 〔R56〕两栏落点逐条回交（前者在档案区块、后者在认知层；后者**不在**档案里 —— 见字段 `blocksRelationAnchor`）。
          addressFrame: {
            fields: addressFields,
            blocksRelationAnchor: (blocksWithFrame[RELATION_ANCHOR_BLOCK] as readonly string[] | undefined) ?? null,
            cognition: iAmWhoWrite,
            belongs: { taIsWho: '档案（区块 relation_anchor）', iAmWho: '认知层（条目「他认为我是…」；不进档案、不进心云、不进桩）' },
          },
        });
      },
    },
    {
      method: 'POST',
      path: '/init/compile',
      handler: () => {
        if (config.session.archive === null) throw new Error('尚未写档案（POST /init/archive）');
        const output = compileChain({ archive: config.session.archive, extraction: config.extraction, registry: config.registry, independentSetCount: config.independentSetCount });
        const text = JSON.stringify(output);
        const fingerprint = createHash('sha256').update(text, 'utf8').digest('hex');
        config.session.compileFingerprint = fingerprint;
        // `B`：**同一份编译回执**留在会话里——`GET /init/state` 与 `/init/compose` 都读它（不重算、不复述两份）。
        const outputKeys = Object.keys(output as unknown as Record<string, unknown>);
        config.session.compileSummary = { fingerprint, outputKeys, outputBytes: text.length };
        return json({ note: '初始化步骤：编译（**本地程序**；不改她）', fingerprint, archiveCheck: validateArchive(config.session.archive), outputKeys, outputBytes: text.length });
      },
    },
    { method: 'POST', path: '/init/confirm', handler: (request) => confirmHandler(config, request) },
    {
      method: 'POST',
      path: '/init/restart',
      // ★ `R1`：**本路由自持响应信封**（`raw` ＋ `contentType`，仍 HTTP 200）。
      //   病根：服务层对所有成功路由统一包成 `{ "code":"ok", result:{…} }`（`local-service.ts` 的转发口径），
      //   于是「确认后拒绝」这条**业务拒绝**被埋进 `result` 里，响应**主码仍是 `ok`**
      //   （实测原文 `{"code":"ok","result":{"code":"frozen-cannot-restart",…}}`）⇒ 读主码的一方看到"假成功"。
      //   改后：拒绝＝`200` ＋ 主码 `frozen-cannot-restart` ＋ `reason`（**不是 500**，业务拒绝不是故障）；
      //   `result` 里那份**逐字保留**（既有客户端读 `result.code`／`result.note`／`result.restarted` 的照旧能读）。
      //   **确认前**那一支的信封由本件自己拼成与改前**逐字相同**的 `{"code":"ok","result":{…}}`（字节不变）。
      //   ⚠️ 不新增写入口（`WRITE_ACTIONS` 一字未动）、不改判据（仍只看会话 `confirmedAtEpochSeconds`）。
      raw: true,
      contentType: 'application/json; charset=utf-8',
      handler: () => {
        if (config.session.confirmedAtEpochSeconds !== null) {
          const note = '重来＝初始化环节内部动作；**确认后拒绝**（冻结件 C2）';
          return JSON.stringify({
            code: 'frozen-cannot-restart',
            reason: `已确认（confirmedAtEpochSeconds=${String(config.session.confirmedAtEpochSeconds)}）⇒ 重来被拒：断面与会话状态一字未动（冻结件 C2）`,
            restarted: false,
            result: { note, restarted: false, code: 'frozen-cannot-restart' },
          });
        }
        config.session.archive = null;
        config.session.compileFingerprint = null;
        // `w2`：**重来＝丢草稿**（「点确认之前无限次数反悔」；缺草稿不算错）——仍不新增写入口。
        return JSON.stringify({
          code: 'ok',
          result: { note: '重来＝初始化环节内部动作（**确认前**）', restarted: true, code: 'restarted', draft: discardPresetDraft(presetPaths(config).draftPath) },
        });
      },
    },
    { method: 'POST', path: '/turn', handler: (request) => turnHandler(config, request) },
    { method: 'POST', path: '/feedback', handler: (request) => feedbackHandler(config, request) },
    /**
     * 〔memory-v2·R10〕**插队一句话**（DSH 语义：不打断在飞的那次调用，进下一次调用的上下文）。
     *
     * 请求体 `{ text }`；收下 ⇒ 200 `{accepted:true, pending, windowId}`；
     * 没有在跑的一轮 ⇒ **409** `{accepted:false, reason:'no-window'}`（不静默吞掉用户的话）；
     * 空串 ⇒ 400 `{accepted:false, reason:'empty'}`。
     * 只排队、不进库：这一轮结束时窗口关闭，没被取走的话就随窗口一起丢掉（不会隔夜生效）。
     */
    {
      method: 'POST',
      path: '/turn/steer',
      handler: async (request) => {
        const body = request.body;
        const text = body !== null && typeof body === 'object' ? (body as Record<string, unknown>)['text'] : undefined;
        const reading = pushSteer(text, config.clock.now().epochSeconds * 1000);
        const state = steerWindowState();
        if (reading.reason === 'no-window') {
          return {
            status: 409,
            body: {
              ok: false,
              code: 'no-turn-in-flight',
              reason: '这一轮已经说完（或还没开始）⇒ 这句没递进去；下一轮再发一次',
              result: { accepted: false, reason: 'no-window', pending: 0, windowId: null },
            },
          };
        }
        if (!reading.accepted) {
          return {
            status: 400,
            body: {
              ok: false,
              code: 'steer-empty',
              reason: 'text 为空（或不是字符串）⇒ 没有可递的话',
              result: { accepted: false, reason: 'empty', pending: state.pending, windowId: state.id },
            },
          };
        }
        return {
          status: 200,
          body: { ok: true, result: { accepted: true, reason: null, pending: reading.pending, windowId: reading.windowId } },
        };
      },
    },
  ];
}

/**
 * 把 `body.world` 读成一次世界选择（`task-172`；**省略它 ⇒ 行为与改前逐字相同**）。
 *
 * 〔R77〕**两维必选门已废止**（`team/DECISIONS-xinyun.md` §41）：建档页只剩「与现实同步 是／否」，
 * 于是本函数接受两种体：
 * - **新体**：带 `sync`（布尔）⇒ 两维**不再由用户挑**：落盘用 `RETIRED_WORLD_SHAPE` 那对**废止占位**
 *   （数据键位不删；`shapeOf` 仍要它们来驱动潮汐／事件，见 `core/compile/world.ts` 的注）。
 * - **旧体**：带 `nature`／`civ` ⇒ 原样按两维校验（老调用方／判据不改一行）。
 * 两者都不完整 ⇒ 抛（可见拒绝，码仍是那三个 `world-required-*`）。
 */
function readWorldFromBody(raw: unknown): [WorldSelection | null, { provided: boolean; ok: boolean | null; code: string | null; missing: readonly string[]; message: string | null }, string | null] {
  const empty = { provided: false, ok: null, code: null, missing: [] as readonly string[], message: null };
  if (raw === undefined || raw === null) return [null, empty, null];
  const asRecord = raw as { nature?: unknown; civ?: unknown; description?: unknown; seed?: unknown; sync?: unknown };
  const syncGiven = typeof asRecord.sync === 'boolean' ? asRecord.sync : null;
  const natureGiven = typeof asRecord.nature === 'string' && asRecord.nature !== '' ? asRecord.nature : null;
  const civGiven = typeof asRecord.civ === 'string' && asRecord.civ !== '' ? asRecord.civ : null;
  // 〔R77〕新体：只给了开关 ⇒ 两维取废止占位（**不是**「用户挑了某一类」）。
  const candidate: WorldSelection = syncGiven !== null && natureGiven === null && civGiven === null
    ? {
      nature: RETIRED_WORLD_SHAPE.nature,
      civ: RETIRED_WORLD_SHAPE.civ,
      description: typeof asRecord.description === 'string' ? asRecord.description : '',
      sync: syncGiven,
    }
    : {
      nature: natureGiven,
      civ: civGiven,
      description: typeof asRecord.description === 'string' ? asRecord.description : '',
      ...(syncGiven === null ? {} : { sync: syncGiven }),
    };
  const verdict = validateWorld(candidate);
  if (!verdict.ok) {
    // `task-182`／A3：细分码随错误信封透出（`code`），**文案保持改前那句**（reason 不变）。
    throw worldRefusalError(verdict.code, `世界两维必选（S1b）：${String(verdict.message)}`);
  }
  const seed = typeof asRecord.seed === 'string' && asRecord.seed.trim() !== '' ? asRecord.seed : null;
  return [candidate, { provided: true, ok: verdict.ok, code: verdict.code, missing: verdict.missing, message: verdict.message }, seed];
}

/** **`POST /init/confirm`**（既定动作；`task-177`：世界两维**在此落盘**，见 `ui-api-world.ts`）。 */
/** 反馈写路由（**不并进 `WRITE_ACTIONS`**：那五条是业务写口，这条是采集口）。 */
export const FEEDBACK_WRITE_ACTIONS: readonly string[] = ['POST /feedback'];

/**
 * **`POST /feedback` —— 用户体验改进计划**（所有者 2026-12-05）
 *
 * 一句话：「这句不对」⇒ 把**原句 ＋ 她的回复 ＋ 时刻**追加进 `app/runtime/feedback.jsonl`。
 * - **只留在本机**：不联网、不上传、不写进记忆与提示词；
 * - 不判断对错、不改任何状态（纯采集，供以后训练判行／表达）；
 * - 空内容 ⇒ 抛（不记空条目）。
 */
function feedbackHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): unknown {
  const body = request.body as { userText?: unknown; herText?: unknown; note?: unknown } | null;
  const userText = typeof body?.userText === 'string' ? body.userText.trim() : '';
  const herText = typeof body?.herText === 'string' ? body.herText.trim() : '';
  const note = typeof body?.note === 'string' ? body.note.trim() : '';
  if (userText === '' && herText === '' && note === '') throw new Error('[feedback] 内容为空：至少要有原句、她的回复或备注之一');
  const record = { at: config.clock.now().epochSeconds, userText, herText, note };
  mkdirSync('app/runtime', { recursive: true });
  appendFileSync(join('app/runtime', 'feedback.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
  return { note: '记下了（只留在本机）', written: true, at: record.at };
}

function confirmHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): unknown {
  if (config.session.archive === null) throw new Error('尚未写档案');
  const at = Number((request.body as { atEpochSeconds?: unknown } | null)?.atEpochSeconds ?? 0);
  // ★ `w2`：**「确认」＝一次原子提升**——草稿 → 断面（`confirmDraft`：`.tmp` → `rename` → 回读逐字校验），
  //   失败即抛（缺 `classId` 等）⇒ 不留"已确认但没落下"；草稿不在 ⇒ 如实 `promoted:false`（**不为老数据发明 classId**）。
  const paths = presetPaths(config);
  const preset = promoteAtConfirm(paths.draftPath, paths.snapshotPath);
  // ★ `task-177`：**先落盘再置确认时间**（落盘失败 ⇒ 可见报错，**不留下"已确认但没落盘"**）；
  //   会话里没挑过世界 ⇒ **什么都不写**（保持改前行为）。
  // 〔H53〕**冷启**（`statePath` 从零不存在）：原路 `persistWorldAtConfirm` 读不到既有文件当场抛
  //   ⇒ 这里先**不写**，改在断面补全之后用 `bootstrapStateAtConfirm` 造出那份文件、再用**同一个种子**写 `world`。
  //   文件存在（暖盘／重跑）⇒ 与原代码**同一个调用、同一个位置**，行为一字未改。
  const coldState = !existsSync(config.statePath);
  const coldSeed = coldState && config.session.world !== null && config.session.world !== undefined
    ? resolveWorldSeedFromText(config.session.worldSeed)
    : null;
  let worldPersisted = coldState ? null : persistWorldAtConfirm(config.session, config.statePath);
  // ★ `f1`（**写域外·越界申报**，见 `app/reports/f1-init-snapshot.md` §写域）：确认这一步此前只把**身份**
  //   （`schema`／`classId`／`preset`）提升进断面，`at`／`world` 四项／`character`（输入与状态）一概没落 ⇒
  //   紧接着 `POST /turn` 必 500（`[derive/snapshot-view] 缺 at（epoch 秒）…`，原文见 `app/reports/e2e2-s012.md` §4.1）。
  //   这里调 `core/init/init-snapshot-complete.ts` 的**一个函数**把它补齐；该函数**先跑派生视图自检**
  //   （算得出全部派生才落盘，否则抛错点名缺哪个字段），且**只写输入与状态**（派生一条不写）。
  //   落盘仍走既有原子写口 `core/snapshot.ts:mergeSnapshot` —— **不新增写入口**（`WRITE_ACTIONS` 仍恰 5 条）。
  //   创生时刻 `at`：调用方给了就用调用方的；没给 ⇒ 用**入口的时钟端口**（确认那一刻的时刻读数），不造常数。
  const resolvedAt = Number.isFinite(at) && at > 0 ? at : config.clock.now().epochSeconds;
  // 会话里没有世界两维（`/init/archive` 未带 `world`）⇒ **不补、不默认某一自然／人文**：如实标 `completed:false`
  // ＋原因。此时断面仍只有身份（`/turn` 会报缺 `at`／`world`，原文同 `app/reports/e2e2-s012.md` §4.1）。
  const initSnapshot = config.session.world === null || config.session.world === undefined
    ? {
      completed: false,
      reason: '会话里没有世界两维（POST /init/archive 未带 world）⇒ 断面 world 四项无从给起，本件不默认某一自然／人文；断面仍只有身份（/turn 会报缺 at／world）',
    }
    : {
      completed: true,
      reading: completeInitSnapshot({
        snapshotPath: paths.snapshotPath,
        atEpochSeconds: resolvedAt,
        // 〔H52〕种子**只解析一次**：`worldPersisted.seed` 就是刚落进状态文件的那个（与盘上 `world.seed`
        // 逐字同一个非空值）；断面不再自己抽第二次随机。改前这里传 `session.worldSeed ?? ''`，
        // 断面抽到随机值而状态文件落空串 ⇒ `/turn` 的日记保险库判「缺种子」500。
        world: { nature: config.session.world.nature ?? '', civ: config.session.world.civ ?? '', seed: coldSeed?.value ?? worldPersisted?.seed.value ?? '' },
        ...(coldSeed !== null ? { resolvedSeed: coldSeed } : worldPersisted === null ? {} : { resolvedSeed: worldPersisted.seed }),
      }, { readMemoryLibrary }),
    };
  // 〔H53〕**冷启那一路**：断面补全之后（`character.emotion`／`classId` 已在盘上），按既有派生出口造出状态文件，
  //   再用**上面同一个种子**走同一条世界落盘路径（`persistWorldToStateFile`，`validateWorld` 照旧）。
  //   文件本来就在 ⇒ `stateBootstrap.created === false`、本块一次都不进（暖盘行为一字未改）。
  let stateBootstrap: ReturnType<typeof bootstrapStateAtConfirm> | null = null;
  if (coldState && initSnapshot.completed && coldSeed !== null) {
    stateBootstrap = bootstrapStateAtConfirm({ statePath: config.statePath, snapshotPath: paths.snapshotPath });
    worldPersisted = persistWorldAtConfirm(config.session, config.statePath, coldSeed);
  }
  // 〔H62·所有者裁定〕**保险库初始化挪进建档**：「日记备份属软件低层，跟角色建档一起初始化」
  //   ⇒ 在种子**已解析并落盘之后**，把「目录＋密钥派生」落成低层初始化件（`vault-init-store.ts`）：
  //   - 暖盘：用 `worldPersisted.seed.value`（刚落进状态文件的那个种子）；冷启：同一格已被
  //     `persistWorldAtConfirm(…, coldSeed)` 换成 `coldSeed` 的落盘结果 ⇒ **两条路取的是同一份已落盘种子**；
  //   - 会话里没有世界 ⇒ `worldPersisted === null` ⇒ **不写件、不造种子**，回执如实给 `initialized:false` ＋原因；
  //   - 写失败 ⇒ **抛**（`/init/confirm` 可见报错；不留下「已确认但保险库没初始化」）。
  const vaultSeedValue = worldPersisted?.seed.value ?? null;
  const vaultInit = vaultSeedValue === null
    ? {
      initialized: false as const,
      reason: '会话里没有世界两维（POST /init/archive 未带 world）⇒ 没有可派生的种子 ⇒ 不写初始化件（本件不抽随机种子、不兜底派生）',
    }
    : initializeVaultAtConfirm({ dir: PRODUCT_VAULT_DIR, statePath: config.statePath, seed: vaultSeedValue, at: resolvedAt });
  // ★ `f1`（同一处越界申报）：初始化那份记忆落在**兄弟名** `memory-library.json`，而**产品读口**是
  //   `app/runtime/memory.json` ⇒ `/turn` 在「刷新主动表达率」这步真抛「缺文件（不补默认值）」。
  //   这里把初始化**已经产出的**条目按 `id` **合并写**进产品读口（已存在 ⇒ 一个字不写）；写口仍是既有
  //   `adapters/memory-store.ts:writeMemoryEntries`，**不新增写入口**、不造条目。
  //   ⚠️ 只在**真补全发生过**（`completed:true`，即这一步确实提升了断面＋记忆库）时才落：`promoted:false`
  //   （草稿不在／老数据）与「没有世界两维」两条现状**保持改前行为**（`/init/confirm` 仍 200，不因本件返 500）。
  const productMemory = initSnapshot.completed ? ensureInitProductMemory({ snapshotPath: paths.snapshotPath, atSeconds: config.clock.now().epochSeconds }, { readMemoryLibrary, writeMemoryEntries }) : null;
  // 〔R50·①〕**初始化参数落盘**（断面顶层 `initParams`，与既有 `classId`／`preset` 并排）：
  //   写进去的就是 `POST/GET /init/profile` **当次**算出的那一份（`session.initProfile`，由 `ui-api-r37.ts` 存），
  //   本处**一个数都不现算**（不拿 `classId` 现算一份顶替：那会是另一份参数）。落盘走 `mergeSnapshot` 并逐位回读。
  const initProfile = config.session.initProfile ?? null;
  const initParams = initProfile === null
    ? {
      written: false as const,
      reason: '本次确认前没走 `/init/profile`（会话里没有当次算出的那一份）⇒ 不落盘；不拿 classId 现算一份顶替（那会变成另一份参数）',
    }
    : initSnapshot.completed
      ? { written: true as const, reading: writeInitParams(paths.snapshotPath, initParamsOfProfile(initProfile, resolvedAt)) }
      : {
        written: false as const,
        reason: '断面这一步没补全（会话里没有世界两维 ⇒ `completed:false`）⇒ 不落初始化参数：断面仍是只有身份的那一份',
      };
  // 〔B-29 ①〕**建档 ⇒ 时间轴起点**：断面落完（`completed:true`）之后，把**同一个** `at`（`resolvedAt`）
  // 写进 `cache/lifecycle.json` 的台账 `lastSeenAt`。改前这条轴起点恒 `null`、只由第一次 `app.open` 写
  // ⇒ 「建档的 t0」与「离线判定的起点」是两个互不相干的数（`docs/CHAIN-CODE.md` §二-①）。
  // 写口仍是缓存层的既有 `openPartition`（不新增业务写入口；`WRITE_ACTIONS` 一字未动）。
  const lifecycleSeed = initSnapshot.completed
    ? seedLifecycleLastSeenAt({ at: resolvedAt, cacheRoot: config.cacheRoot ?? MAIN_CACHE_ROOT, trigger: 'init.confirm' })
    : {
      written: false as const,
      at: resolvedAt,
      path: '',
      reason: '断面这一步没补全（会话里没有世界两维 ⇒ `completed:false`）⇒ 不播种时间轴起点（不拿一个断面里没有的时刻顶上）',
      lastSeenAt: null,
    };
  config.session.confirmedAtEpochSeconds = Number.isFinite(at) && at > 0 ? at : 0;
  return {
    note: '初始化②：确认（**既定动作**；**确认后不可改**）',
    confirmedAtEpochSeconds: config.session.confirmedAtEpochSeconds,
    compileFingerprint: config.session.compileFingerprint,
    // `task-172`：确认时**回显**两维（选完 → 会话 → 确认那一刻仍在）；`task-177`：＋**落盘证据**。
    world: config.session.world ?? null,
    worldPersisted: worldPersisted?.write ?? null,
    // `f1`：断面的**输入与状态**补全读数（补了哪几格／几维／派生几条／写入前后自检读数）。
    initSnapshot,
    // 〔R50·①〕**初始化参数落盘读数**（断面顶层 `initParams`：写了哪几格、回读是否逐位相等；没写则给原因）。
    initParams,
    // 〔H53〕冷启补建状态文件的读数（`created:false` ＝ 文件本来就在、一个字没写；暖盘路径恒 `null`）。
    stateBootstrap,
    // 〔H62〕**保险库初始化读数**（建档那一步落定的初始化件：路径／`at`／`seedSha256`／`keySha256`／字节数）；
    //   没有世界 ⇒ `initialized:false` ＋原因（不造种子）。
    vaultInit,
    // `f1`：产品读口记忆库的落盘读数（已存在 ⇒ `existed:true`、未写一个字节）。
    productMemory,
    // 〔B-29 ①〕建档时刻 ⇒ `cache/lifecycle.json:lastSeenAt`（读数的回读也在里面：写没写成不靠信）。
    lifecycleSeed,
    // `w2`：确认那一步的**提升回执**（落到哪个断面、提了 `classId`＋26 值＋3 待定）；`promoted:false` 时给原因。
    preset,
    snapshotPath: paths.snapshotPath,
    irreversibleNotice: config.irreversibleNotice,
  };
}

/** `/turn` 那一轮**模块交回的数据**（＝落 `app/runtime/cache/turn.json` 的条目 `data`；全部 JSON 可存）。 */
interface TurnBundleData {
  /** `T3`：这条用户消息的**唯一 id**（同一 id 的第二条请求不再跑一轮）。 */
  readonly messageId: string;
  /** `T3`：这句话**谁说的**（小抄：用户＝`{speaker:'user', kind:'user'}`）。 */
  readonly who: UserWho;
  /** `T3`：id 是调用方带的（`body`）还是入口造的（`minted`）。 */
  readonly messageIdSource: MessageIdSource;
  readonly reply: { readonly text: string; readonly refusal: boolean; readonly used: readonly string[]; readonly gaps: readonly string[] };
  /**
   * 〔用户体验改进计划〕这一轮**当时**的判行读数（七行为／力度／确定性／表达情绪 ＋ 谁判的）。
   * 由 `runTurnRound` 从 `pipeline.result.readings.s5.value` 搬出来——**记录当时的判断**，
   * 不是训练时重判（重判是同一个模型再猜一遍，标签会被污染）。
   */
  readonly judged?: {
    readonly act?: unknown;
    readonly force?: unknown;
    readonly certainty?: unknown;
    readonly emotion?: unknown;
    readonly actJudgedBy?: unknown;
  };
  /** 〔⑤〕供应商拦截归入次元壁：她的台词为空，这一格是给页面画的系统提示（不是她的话）。 */
  readonly refusalNotice?: string;
  /**
   * 〔R99〕**连发拆出来的几条**（逐条呈现用）：条数由模型定（模型写了几段 `[[msg]]` 就是几条），
   * 代码不按长度切；≤ `MULTI_MESSAGE_MAX`（超出把末尾并进最后一条）；空回复 ⇒ `[]`。
   * `reply.text` 是这几条用换行相接的同一段话（记号已不在正文里）⇒ 一轮只算一次 turn。
   */
  readonly messages: readonly string[];
  readonly replySource: string;
  /**
   * 〔memory-v2·R6〕本轮收到的**思维链全文**（`delta.reasoning_content`）。
   * - 只用于落 `角色[分析]` 行（§9.1），**不进台词、不给页面、不进提示词**（§10.6）；
   * - 空串 ⇒ 这一轮没收到（调用方落 `角色[分析]（缺）` 并记 gap，§9.3）；
   * - 旧缓存里没有这一格 ⇒ 读作空串（不编）。
   */
  readonly reasoningText?: string;
  readonly pendingEvents: readonly { readonly at: number; readonly text: string; readonly memoryId: string | null }[];
  readonly pendingEventsNote: string;
  /** 本轮**之后**的断面（已盖交付／结算状态）。**写盘归入口的持久层**，模块自己不碰盘。 */
  readonly snapshot: Snapshot;
  /**
   * 〔R68〕**底色回写**（`null` ＝这一轮核心集没变／基座没给 ⇒ 一格不写）。
   * 非空 ⇒ 持久层在断面落盘之后调 `base-writeback.ts:writeBaseBack`，写进顶层 `initParams.affectionBase`。
   */
  readonly initParamsBase: AffectionWriteBack | null;
  /**
   * 〔R109〕**13 轴回写**（`null` ＝这一轮核心集没变／初始值没给 ⇒ 一格不写）。
   * 非空 ⇒ 持久层在断面落盘之后调 `axis-writeback.ts:writeAxesBack`，写进顶层 `initParams.axisValues`
   * （**初始值 `axes` 一个字不动**）。
   */
  readonly initParamsAxes: AxisWriteBack | null;
  /** 响应里的 `readings` 块（旧链对照时的 `sections/world/window` 也在里面）。 */
  readonly readings: Readonly<Record<string, unknown>>;
  /**
   * 〔turn.post〕**这一轮排给「下一拍」的整理**（`null` ＝这一轮不在时段边界上，没东西可排）。
   * 整理（时段收尾＋整理后信念链）不在本轮等待路径上：入口把它交 `startBackgroundPostTurn`（后台队列＋setImmediate），
   * 由**下一次 `/turn`** 开跑前那一拍（`enqueue('turn.post')` ＋ 单独一次 `pump()`）处理。
   * 载荷必须**可 JSON 序列化**（它要进信号 `payload` 与片区）。
   */
  readonly postTurn: TurnPostPlan | null;
}

/**
 * 〔turn.post〕**一次整理的排期载荷**（纯数据；`runTurnRound` 排、`postTurnWork` 用）。
 *
 * 为什么要序列化整份：整理那一拍是**另一条信号**、另一个请求里的 pump —— `runTurnRound` 的闭包活不到那时，
 * 所以「上一段是哪一段、上一轮几时、模型预算多长、成长要的那几格参数」必须随载荷带走（不重读、不猜）。
 */
interface TurnPostPlan {
  /** 载荷类型（`matches` 只认自己那一条；将来加别的「回合之后」活计也不会串）。 */
  readonly kind: 'daypart-tidy';
  /** 排期时刻（epoch 秒＝本轮的 `roundAt`；只作读数，不参与判据）。 */
  readonly scheduledAt: number;
  /**
   * 宿主给这一轮的长度预算（秒）＝`deadlineEpochSeconds − roundAt`。
   * 整理那一拍的模型调用用它换算成**那一拍的绝对截止时刻**（`now + budgetSeconds`）——
   * **不新造数值**，只是把宿主给的同一条预算接到新的「现在」上（原样的绝对时刻到下一拍已经过期）。
   */
  readonly budgetSeconds: number;
  /** 本轮的时刻（epoch 秒；与整理触发点同一个钟口径）。 */
  readonly atEpochSeconds: number;
  /** 要收尾的那一段的时段键（`daypartKeyOf`）。 */
  readonly closingDaypartKey: string;
  /** 本轮落在的时段键（读数：两键不同才叫跨段）。 */
  readonly nowDaypartKey: string;
  /** 上一段最后一次对话的时刻（epoch 毫秒；整理链的空闲判据用）。 */
  readonly lastTurnAtMilliseconds: number;
  /** 上一段的轮数（整理链的 minTurns 判据用）。 */
  readonly daypartTurns: number;
  /** 本轮 s5 的推动量（信念链的输入；缺 ⇒ 只判表态／对方强情绪）。 */
  readonly pushes: CreedPushes;
  /** 信念链要的初始化那几格（断面 `initParams`；读不到 ⇒ `null`，信念链按缺项走）。 */
  readonly initParams: {
    readonly affectionBase: CreedAffectionBase;
    readonly axes: CreedInitAxes;
    readonly axisValues?: CreedAxisValues;
  } | null;
  /** 回合开始时断面里的基座块（`baseBlocksOf`）：整理那一拍写盘前要拿它再对一次账（R68 的同一道闸）。 */
  readonly baseBefore: SnapshotBaseBlocks | null;
}

type CreedInput = Parameters<typeof runCreedInduction>[0];
type CreedPushes = CreedInput['pushes'];
type CreedAffectionBase = NonNullable<CreedInput['affectionBase']>;
type CreedInitAxes = NonNullable<CreedInput['initAxes']>;
type CreedAxisValues = NonNullable<CreedInput['axisValues']>;

/** `/turn` 那一轮**该算的东西**（不含 `messageId`／`who`：那三样是「哪一条消息」的身份，归入口）。 */
type TurnRound = Omit<TurnBundleData, 'messageId' | 'who' | 'messageIdSource'>;

/** 请求体里 `/turn` 认的键（其余键不参与本轮）。 */
type TurnBodyInput = {
  readonly sentence?: unknown;
  readonly deadlineEpochSeconds?: unknown;
  readonly world?: unknown;
  readonly window?: unknown;
  readonly pipeline?: unknown;
  readonly legacyTurn?: unknown;
  /** 〔契约〕这句是谁说的（`user` 缺省／`teacher`＝门铃推回的成品；见 `core/ui-contract.ts:TurnRequestBody`）。 */
  readonly from?: unknown;
  /** 〔④ 编辑／重生成／继续〕三个可选项；给一个就按那个动作重跑（见 `core/conversation-edit.ts`）。 */
  readonly editOf?: unknown;
  readonly regenerateOf?: unknown;
  readonly continueOf?: unknown;
} | null;

// 〔契约〕`core/ui-contract.ts:TurnRequestBody` 里每一格，这里都认（编译期查：漏一格就报型）。
// 只在类型层断言，不产生运行时代码、不改行为。
type TurnBodyObject = NonNullable<TurnBodyInput>;
type _TurnBodyAcceptsContract = TurnBodyObject extends Partial<Record<keyof TurnRequestBody, unknown>> ? true : never;
const _turnBodyContractOk: _TurnBodyAcceptsContract = true;

/** `buildPromptLogBlock` 的入参：产品路径只给 `nowSeconds`，两个 `file` 只给自验／夹具换盘用。 */
export interface PromptLogBlockInput {
  /** 当前时刻（epoch 秒）：当前时段的时段键由它算（不另读钟）。 */
  readonly nowSeconds: number;
  /** 聊天记录文件（缺省＝`chat-log-wire.ts:CHAT_LOG_FILE`，即 `app/runtime/chat-log.json`）。 */
  readonly chatFile?: string;
  /** 话题库文件（缺省＝`topic-store-file.ts:TOPIC_STORE_FILE`，与数据件 `app/data/topic-store-file.json:file` 同值）。 */
  readonly topicStoreFile?: string;
  /** 读失败时的可见落点（缺省静默；调用方可传 stderr）。 */
  readonly log?: (message: string) => void;
  /** 当前轮次（给了就在记忆区最后一行标出来；不给 ⇒ 不标）。 */
  readonly turn?: number;
  /** 剧本目录（缺省 `app/runtime/records`）：块头右半边的动作从这里的 `角色[工作：…]` 行推导。 */
  readonly recordsDir?: string;
  /**
   * 〔所有者 2026-12-05〕**最后一条消息标注当前用户信息**：
   * 例 `（现在跟你说话的人：阿明）`；不知道名字就写「还没告诉你名字」。给了才印。
   */
  readonly userLine?: string;
}

/**
 * 〔memory-v2·C1 修复〕**V2 块优先的日志块**：库里有 `blocks[]` 时，不再绕回旧
 * `pegs/unpegged/tooGenericPool` 的摘要（样本里 summary 为空会误判成「想不起来了」）。
 *
 * 只做两件事：
 * - 块头：`label｜level｜N 条`（同 level 只取最新一块，避免跨级重复占 token）；
 * - 当前时段原文：chat-log 里与 now 同一 daypart 的行。
 * 折叠区只给块头，正文仍需检索；这与 memory-v2 的展示口径一致。
 */
export function v2LogBlockOf(input: PromptLogBlockInput, store: ReturnType<typeof readTopicStore>['store'], rows: ReturnType<typeof readChatLines>['lines'], startedAtText: string): string | null {
  const raw = (store as unknown as Record<string, unknown>)['blocks'];
  if (!Array.isArray(raw)) return null;
  const blocks = raw.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object' && !Array.isArray(item));
  if (blocks.length === 0) return null;

  const entryAtOf = (block: Record<string, unknown>): number => {
    const entries = Array.isArray(block['entries']) ? block['entries'] : [];
    return Math.max(0, ...entries.map((entry) => {
      if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return 0;
      const n = (entry as Record<string, unknown>)['at'];
      return typeof n === 'number' && Number.isFinite(n) ? n : 0;
    }));
  };
  // 折叠＝有块落在最近 7 天窗口之外；只给一句“有记忆被折叠”，不再逐块摆块头。
  const windowStart = input.nowSeconds - 7 * 86400;
  const hasFolded = blocks.some((block) => entryAtOf(block) > 0 && entryAtOf(block) < windowStart);
  const lastAt = Math.max(0, ...blocks.map((block) => entryAtOf(block)));

  const nowKey = daypartKeyOf(input.nowSeconds).key;

  /* 〔所有者 2026-12-05〕**块头＝区块天头上的代码输出格式**：`时段 ｜ 她做过的事`。
   * 右半边只收「聊天／写日记／写便签／询问 DSH 专家」；整理者与改认知这类内部动作**不进块头**。
   * 动作来源＝**剧本行**（`records/YYYY-MM-DD.md` 里的 `角色[工作：…]`）——真库的块没有 `types` 字段。 */
  const actionsBySeg = (() => {
    const out = new Map<string, Set<string>>();
    const dir = input.recordsDir ?? 'app/runtime/records';
    try {
      for (const name of readdirSync(dir)) {
        if (!/^\d{4}-\d{2}-\d{2}\.md$/u.test(name)) continue;
        for (const rawLine of readFileSync(join(dir, name), 'utf8').split(/\r?\n/u)) {
          const line = rawLine.trim();
          if (line === '') continue;
          const match = /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\s+(.*)$/u.exec(line);
          if (match === null) continue;
          const stamp = new Date(`${match[1].replace(' ', 'T')}+08:00`).getTime();
          if (!Number.isFinite(stamp)) continue;
          const seg = daypartKeyOf(Math.floor(stamp / 1000)).key;
          const body = match[2] ?? '';
          const set = out.get(seg) ?? new Set<string>();
          if (body.startsWith('用户：') || body.startsWith('角色：')) set.add('聊天');
          const work = /^角色\[工作：([^\]]+)\]/u.exec(body);
          if (work !== null) {
            /* 工具标识 → 她做过的事：**规则只在一处**（`actionLabelsOf`），这里不再重复一套映射。 */
            for (const label of actionLabelsOf([work[1] ?? ''], false)) set.add(label);
          }
          if (set.size > 0) out.set(seg, set);
        }
      }
    } catch { /* 剧本目录不在 ⇒ 只剩聊天（不编动作） */ }
    return out;
  })();
  /* 〔篡改即崩〕块的时段名必须在档位表里（表外的只可能是有人改了记忆）——不兜底、不跳过。 */
  for (const block of blocks) {
    const seg = typeof block['seg'] === 'string' ? block['seg'] : '';
    /* 只有「时段」块的段键带时段名；天／周／月／年块的键是日期或周期（没有时段名）。 */
    if (block['level'] === '时段') assertDaypartNameOfKey(seg, '块');
  }
  const ordered = [...blocks].sort((a, b) => entryAtOf(a) - entryAtOf(b));
  const blockLines: string[] = [];
  for (const block of ordered) {
    const seg = typeof block['seg'] === 'string' ? block['seg'] : '';
    const tools = Array.isArray(block['types']) ? block['types'].filter((t): t is string => typeof t === 'string') : [];
    /* 那个时段有没有聊天行：按 chat-log 的时段键对（不猜、不按块内容反推） */
    const hasChat = rows.some((row) => daypartKeyOf(row.at).key === seg) || (actionsBySeg.get(seg)?.has('聊天') ?? false);
    const fromRecords = [...(actionsBySeg.get(seg) ?? [])].filter((label) => label !== '聊天');
    const actions = [...new Set([...actionLabelsOf(tools, hasChat), ...fromRecords])];
    if (actions.length === 0) continue; // 只有内部动作的块：不印（它不是"她做过的事"）
    const label = daypartLabelOfKey(seg).label;
    blockLines.push(`${label} ｜ ${actions.join(' · ')}`);
  }

  /* 未整理：lastAt 之后的原文，**每段带时段头**，时间自然顺到现在 */
  const untidied = rows.filter((row) => row.at > lastAt);
  const currentLines: string[] = [];
  let lastKey = '';
  for (const row of untidied) {
    const key = daypartKeyOf(row.at).key;
    if (key !== lastKey) { currentLines.push(daypartLabelOfKey(key).label); lastKey = key; }
    currentLines.push(`${row.who === 'her' ? '她' : '你'}：${row.text}`);
  }

  const lines: string[] = [`对话开始于[${startedAtText}]`];
  if (hasFolded) lines.push('', ...LOG_RECALL_LINES);
  if (blockLines.length > 0) lines.push('', ...blockLines);
  if (currentLines.length > 0) lines.push('', ...currentLines);
  if (input.turn !== undefined) lines.push('', `（当前轮次：第 ${String(input.turn)} 轮）`);
  if (input.userLine !== undefined && input.userLine !== '') lines.push('', input.userLine);
  return lines.join('\n');
}

/** 稳定身份件：只收初始化里**不可变**的生理事实；name/self_claim 可改，不收。 */
export function stableIdentityOfBlocks(blocks: Record<string, unknown>): Record<string, string> | null {
  const identity = typeof blocks['identity'] === 'string' ? blocks['identity'] : '';
  const pick = (label: string): string | null => {
    const prefix = `${label}：`;
    const line = identity.split('\n').find((row) => row.startsWith(prefix));
    if (line === undefined) return null;
    const value = line.slice(prefix.length).trim();
    return value === '' ? null : value;
  };
  const out: Record<string, string> = {};
  const sex = pick('生理性别'); if (sex !== null) out['sex'] = sex;
  const race = pick('种族'); if (race !== null) out['race'] = race;
  const bornAt = pick('创生日期'); if (bornAt !== null) out['bornAt'] = bornAt;
  const age = pick('创生年龄'); if (age !== null) out['ageAtBirth'] = age;
  /* 外貌两种来源：独立区块 `appearance`，或 identity 散文里的「生理外貌：…」行。
   * 建档页填的是后者（实测：只填 identity 时 appearance 整段丢了）。 */
  const appearanceBlock = typeof blocks['appearance'] === 'string' && blocks['appearance'].trim() !== '' ? blocks['appearance'].trim() : null;
  const appearanceLine = pick('生理外貌') ?? pick('外貌');
  const appearance = appearanceBlock ?? appearanceLine;
  if (appearance !== null) out['appearance'] = appearance;
  return Object.keys(out).length === 0 ? null : out;
}

function writeStableIdentity(blocks: Record<string, unknown>, at: number): void {
  const fields = stableIdentityOfBlocks(blocks);
  if (fields === null) return;
  const result = writeDocument({
    file: STABLE_IDENTITY_FILE,
    schema: 'stable-identity/v1',
    writers: ['system'],
    validate: (doc) => (typeof doc['fields'] === 'object' && doc['fields'] !== null ? null : 'fields 必须是对象'),
  }, { writer: 'system', at, action: 'replace', doc: { source: 'init/archive blocks.identity', fields } });
  if (!result.ok) throw new Error(result.reason ?? '未知原因');
}

/**
 *
 * ## 取料口（设计 `docs/proposal/prompt-log.md` §四·3「摘要行来源与取料口」的落地选择）
 * - **已整理时段**＝话题库（`app/runtime/topic-store.json`）：桩结点 `pegs[].entries`、
 *   未成条池 `unpegged.items`、太泛池 `tooGenericPool.items` **三池同形**（`segmentId`／`summary`／`at`），
 *   三条都读（摘要落在哪个池都是「还活着的摘要」；池里没有的，就是真没了 ⇒ 到时候靠时间差出断裂行）。
 * - **时段键是推导的**（库里没有这个字段，只有 `at`）：
 *   ① 先在 `rawRecords` 里按 `segmentId` 取该段**最早一句对话的时刻**（`sentences[].t`，epoch 秒）——
 *      这是「那段对话发生在什么时候」的唯一一手事实，`daypartKeyOf(t)` 直接给时段键；
 *   ② 该段没有原始记录（旧库／句子没带 `t`）⇒ 退回条目自带的 `at`（**整理时刻**，epoch 毫秒 ÷1000）；
 *      这一档只保证「大致那一天」，注释在此点明**是推导**，不是库里的字段。
 * - **当前时段**＝聊天记录里与 `nowSeconds` 同一个时段键的那些行（原文，不摘要）。
 *
 * ## 组装（三件纯函数都在 core）
 * `fillGaps`（断裂行算术：相邻存活记录之间差出整日 ⇒ `summary:null`）→ `foldToWindow`
 * （超过 16 行 ⇒ 折走最老的，`folded:true`）→ `buildPromptLog`（排版）。
 *
 * ## 纪律
 * - **读不到就整块不出现**（返回 `null`）：不编摘要、不摆空串、不打死这一轮（`/turn` 照常说话）；
 * - **无墓碑、不新增存储**：只读两个既有文件，断裂行全靠时间差算；
 * - **忘记必须明说**：没摘要的时段摆「想不起来了。」（`gapLineOf`），不许留空、不许编。
 */
export function buildPromptLogBlock(input: PromptLogBlockInput): string | null {
  try {
    const rows = readChatLines(input.chatFile === undefined ? { limit: 200 } : { file: input.chatFile, limit: 200 }).lines;
    const first = rows[0];
    // 没有聊天记录 ⇒ 这块不出现（新档案；不是空串、不占位）。
    if (first === undefined) return null;
    const at = new Date(first.at * 1000);
    const two = (n: number): string => (n < 10 ? `0${String(n)}` : String(n));
    const startedAtText = `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`;
    const nowKey = daypartKeyOf(input.nowSeconds).key;
    const currentLabel = daypartLabelOfKey(nowKey).label;
    const currentLines = rows
      .filter((row) => daypartKeyOf(row.at).key === nowKey)
      .map((row) => `${row.who === 'her' ? '她' : '你'}：${row.text}`);

    // ① 段 → 该段最早一句对话的时刻（epoch 秒；推导见上面「时段键是推导的」①）
    const store = readTopicStore(input.topicStoreFile ?? TOPIC_STORE_FILE).store;
    // 〔memory-v2·C1 修复〕有 V2 块 ⇒ 直接走块头＋当前原文；不再把空摘要误判成断裂行。
    /* 〔杀旧链·所有者 2026-12-05〕**只有块链一条路**：没有块就没有记忆区这一块。
     * 旧的「摘要行／pegs／断裂行算术／窗口折叠」（buildPromptLog 那条）整条删掉——
     * 它会在有块时也静默参与（摘要为空就判「想不起来了」），是最典型的"偷偷用旧链"。 */
    const v2Block = v2LogBlockOf(input, store, rows, startedAtText);
    if (v2Block !== null) return v2Block;
    input.log?.('[prompt-log] 没有块链（blocks 为空）⇒ 记忆区这一块不出现（不走旧的摘要/断裂行那条）');
    return null;
  } catch (error) {
    /* 〔篡改即崩〕记忆里的时段名不在档位表 ⇒ 抛出去（这一轮失败），**不许**吞成「这块不出现」。 */
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes(TAMPERED_MEMORY_PREFIX)) throw error;
    // 读不到（聊天记录没了／话题库坏了／桩表找不到）⇒ 这一块整体不出现：不编、不顶空串进提示词。
    // 但缺口必须可见：调用方给了 log 就留一行（默认仍静默，保持旧行为）。
    input.log?.(`[prompt-log] 日志块读失败：${message}`);
    return null;
  }
}

/**
 * 〔memory-v2·R7〕**工具块 ＋ 一行剧本**：谁要发工具块，就在这里发。
 *
 * 为什么包一层：`turn-progress.ts:emitToolBlock` 的文件头逐字写着「只读：本件不写盘」，
 * 那一条纪律不动；而所有者 2026-11-30 要求（`docs/memory-v2.md` §9.3 硬需求 2）
 * 「`memory.tidy`／`worker.dispatch`／`handoff`／写日记／检索命中，都要在当轮剧本里留一行
 * （带工具标识），不能只当页面动画」。
 * ⇒ 发块与落行在这一个出口配平：**发块的地方必然留行**，不需要每个调用点各记一次。
 *
 * 纪律：
 * - 只在 `started` 落行（一次调用一行；`done`／`failed` 是同一件事的收尾，不重复记）；
 * - 落行失败**不影响发块**（页面照旧）；失败原因写进 `log`，不抛给这一轮。
 */
function emitToolBlockAndRecord(input: {
  readonly tool: string;
  readonly status: 'started' | 'done' | 'failed';
  readonly result?: string;
  readonly atEpochSeconds: number;
  readonly log?: (message: string) => void;
}): void {
  emitToolBlock({
    tool: input.tool,
    status: input.status,
    ...(input.result === undefined ? {} : { result: input.result }),
    atEpochSeconds: input.atEpochSeconds,
  });
  if (input.status !== 'started') return;
  try {
    appendRecordLines({ atEpochSeconds: input.atEpochSeconds, lines: [workRecordLineOf(input.tool)] });
  } catch (error) {
    input.log?.(`[memory-record] 工作行没落上（${input.tool}）：${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * 〔每轮时间快照〕**本时段已聊轮数 ＋ 1**（`buildTurnReminder` 的 `turnIndex`；本件只数、不造）。
 *
 * 口径＝**既有读聊天记录的那一处**（`chat-log-wire.ts:readChatLines`，与提示词日志块同一个取料口）：
 * 与 `atSeconds` 落在**同一个时段键**（`daypartKeyOf`）里的那些 `who:'user'` 行＝他这一时段说过几轮。
 * 本轮那一条**还没写**（写口在出话之后）⇒ ＋1 就是本轮自己。
 *
 * 读不出（抛）⇒ 返回 `null`（⇒ 时间行只写日期／星期／时段，不写轮次；不拿 0／1 顶一句假的「本时段第 1 轮」）。
 */
export function daypartTurnIndexOf(atSeconds: number, input: { readonly chatFile?: string } = {}): number | null {
  try {
    const read = readChatLines(input.chatFile === undefined ? {} : { file: input.chatFile });
    const key = daypartKeyOf(atSeconds).key;
    const rounds = read.lines.filter((row) => row.who === 'user' && daypartKeyOf(row.at).key === key).length;
    return rounds + 1;
  } catch {
    return null;
  }
}

/**
 * 一轮的**算**：读断面 → 1→16 段 → 出话 → 组装。**不写盘**（断面落盘归入口的持久层）。
 *
 * `C1`：本函数**只被两处**调用，且两处都在**同一套装配**（`createWiredMain`）里：
 * 1. `POST /turn` 的 `turn` 模块（作为 `triggers.extra` 登记）；
 * 2. 世界消息的出话体 `worldDialogueComposeOf`（`world.said` 的 `dialogue` 模块）。
 * ⇒ 「用户说的」与「世界说的」走的是**同一个实现**，不是两份各写一遍。
 *
 * 〔R110·B-37〕`roundAt`（epoch 秒）**必填**：两处调用点都从 main 的 `handle({now})`／`DialogueCompose`
 * 的 `now` 原样转进来（#67：时间只从触发器来，本函数不另读钟）。目前**只有沉淀腿**用它
 * （`sedimentWireOf(..., roundAt*1000)`）；`feed` 的窗口／世界时间戳仍是入口钟——两源**尚未收敛**，
 * 见上面 `H39·FA·A③` 那段交代（本单不顺手改那一路）。
 */
async function runTurnRound(
  config: UiWriteApiConfig,
  input: { readonly sentence: string; readonly deadlineEpochSeconds: number; readonly body: TurnBodyInput; readonly roundAt: number; readonly fromTeacher?: boolean },
): Promise<TurnRound> {
  const { sentence, deadlineEpochSeconds, body, roundAt } = input;
  // 〔DECISIONS #81〕群聊：这句是**她去请教的那位**说的（门铃推回来的成品），不是用户说的。
  const fromTeacher = input.fromTeacher === true;
  /** 给她看的版本：教师回话加前缀（`（我找的人回话了）`），她自己知道这是谁说的。 */
  const sentenceForModel = fromTeacher ? `${HANDOFF_REPLY_PREFIX}${sentence}` : sentence;
  if (typeof roundAt !== 'number' || !Number.isFinite(roundAt)) throw new Error(`[turn] roundAt 必填（epoch 秒；时间只从触发器来，#67；收到 ${String(roundAt)}）`);

  // 〔① 时间快照〕这一轮的「此刻」一行：只在这里算一次（时刻＝roundAt，不读墙钟；轮次＝当前时段已聊轮数＋1）。
  const reminderTurnIndex = daypartTurnIndexOf(roundAt);
  const turnReminder = reminderTurnIndex === null
    ? buildTurnReminder({ at: roundAt * 1000 })
    : buildTurnReminder({ at: roundAt * 1000, turnIndex: reminderTurnIndex });
  // 〔分段计时〕把一轮的耗时摊开（只加读数，不改行为）。
  const phaseT0 = Date.now();
  const markPhase = (name: string): void => { stderr.write(`[turn-phase] ${name}=${String(Date.now() - phaseT0)}ms\n`); };

  // 〔唯一真值〕把带字典的档位表装进端口：零参数读也会拿到同一份（不再有「空表版本」）。
  installCognitionLexicon(() => productSalienceWithKeyframes());

  const state = readStateFile(config.statePath);
  // 〔④ 编辑／重生成／继续〕给了一个就按那个动作走：先把要重来的轮档备份再截断（不静默丢档）。
  {
    const pick = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null);
    const editOf = pick(body?.editOf);
    const regenerateOf = pick(body?.regenerateOf);
    const continueOf = pick(body?.continueOf);
    const fromTurn = editOf ?? regenerateOf ?? null;
    if (continueOf !== null) {
      // 继续生成要"把她已说出口的话当开头"，我们的模型口没有 prefill ⇒ 明说做不到，不假装能。
      throw new Error('[turn] 继续生成暂不支持：模型口没有 prefill（要等流式／prefill 落地）');
    }
    if (fromTurn !== null) {
      const truncated = backupAndTruncateTurns(RUNTIME_TURNS_DIR, fromTurn, 'product/state/turn-backups');
      stderr.write(`[turn-edit] fromTurn=${String(fromTurn)} 备份=${String(truncated.backedUp.length)} 删=${String(truncated.removed.length)} → ${truncated.backupDir}\n`);
    }
  }
  // 〔双泵·并发闸〕**前台一轮的模型调用走 `source:'turn'`**（前台优先；后台整理拿 `post`）。
  // 这一轮里模型调用是 2 段（请求段＋出话段、串行）⇒ 任一时刻只占 1 个并发位。
  const turnLlm = gatedLlm(config.llm, 'turn', config.log);
  const worldFeed = readWorldFeedBody(body?.world);
  const windowFeed = readWindowFeedBody(body?.window);
  // ★ **本单（甲案 S4）**：入口**喂真值**——世界两维读回（会话／状态文件）＋ 调用方种子／权重、
  //   窗口轮数 ＋ 状态文件里的情绪逐维；组装点在 `./turn-feed.ts`（本件只做一次拼装入参）。
  //   省略 `body.world`／`body.window` ⇒ 两样都 `undefined` ⇒ 与改前**逐字相同**（不跑那两步）。
  // 〔H39·FA·A③〕**这个时间戳是谁的钟（交代，不假装已收敛到 main）**：`atEpochSeconds` 取**入口钟**
  // （`config.clock`，本轮在这里读第一次），供 `turn-feed` 组窗口步／世界两维。它**不是** main 的 `now`
  // （`core/main.ts:pump()` 每条信号读的那个）——`/turn` 一轮里，入口钟与 main 的 `now` 是两个源。
  // 收敛办法＝把 pump 的 `now` 交给入口（`triggers.extra` 的 `turn` 模块拿到的是 `handle({now})`），但那要
  // 改 `runTurnRound` 的签名与它在 `turn` 模块里的调用点，且 `writeSnapshot`／`deliverAtEntry` 两处也要同一个
  // `now`（一处不漏才叫同源）⇒ 属**架构口径**，本单只登记（见报告 `h39-FA.md` ②6）。
  const feed = buildTurnFeed({
    statePath: config.statePath,
    // 〔R58〕断面文件（窗口边界 `character.lastTidyAt` 在这份里，不在状态文件里）。
    snapshotPath: config.snapshotPath ?? SNAPSHOT_FILE,
    session: config.session,
    state,
    atEpochSeconds: config.clock.now().epochSeconds,
    ...(worldFeed === undefined ? {} : { world: worldFeed }),
    ...(windowFeed === undefined ? {} : { window: windowFeed }),
  });
  const turnInput = {
    archive: config.session.archive as never,
    state,
    sentence,
    constraint: DEFAULT_CONSTRAINT,
    deadline: { __kind: 'timestamp' as const, epochSeconds: deadlineEpochSeconds },
    ...(feed.window === undefined ? {} : { window: feed.window }),
  };
  // 〔R50·①〕**从断面读回初始化参数**（顶层 `initParams`）：
  //   读得到 ⇒ 本轮把「初始化那一刻算出的那套人格参数」交给 s6 动力学（P1／P2 轴位＋静息十维）与段 6／7 的基线；
  //   读不到（旧断面／本次确认前没走 `/init/profile`）⇒ **一格不传**，行为与改前逐字相同（不拿 classId 现算一份）。
  //   ⚠️ 这两格原来是产品路径的**永久空档**：`config.initProducts`／`dynamicsParams` 全仓无人填（R49 `decay.md` §1）。
  const snapshotFile = config.snapshotPath ?? SNAPSHOT_FILE;
  const initParamsRead = initParamsOfSnapshot(snapshotFile);
  // 〔R68〕**人格半边**：增益链（`core/pipeline.ts:1234` 的 `deps.personaParams`）要的是 `per_*` 参数值，
  //   落盘的那一份是 `initParams.personaAxes`（`P1`…`P5` 轴位 t∈[0,1]）。对照表只有一处
  //   （`core/init/persona-params.ts` ← `preset-axis.json`）；**缺就报缺**：某项没有轴位就不供那一项，
  //   增益链会把它记成「参数 per_xxx 无值」，**不拿 0.5 中性值顶**（顶了「冷淡型」与「黏人型」就又推得一样多）。
  const personaSupply = personaParamsOfInitAxes(initParamsRead.params === null ? null : initParamsRead.params.personaAxes);
  const personaWire = Object.keys(personaSupply.params).length === 0 ? {} : { personaParams: personaSupply.params };
  const initWire = initParamsRead.params === null
    ? {}
    : {
      dynamicsParams: { axes: initParamsRead.params.personaAxes, resting: initParamsRead.params.resting },
      initProducts: { resting: initParamsRead.params.resting, affectionBase: initParamsRead.params.affectionBase } satisfies EntryInitProducts,
    };
  // 〔R50·②〕**窗口样本**（断面 `character.windowHistory`；还没跑过一轮 ⇒ 空数组 ⇒ 四量未定，缺省不当 0）。
  // 〔R58〕同一份原始断面里读**整理边界**（`character.lastTidyAt`）：本轮窗口只取「未整理段」。
  const snapshotRawBefore = readSnapshotRaw(snapshotFile);
  const windowHistoryBefore = readWindowHistory(snapshotRawBefore);
  const tidyBoundaryBefore = readTidyBoundary(snapshotRawBefore);
  // 〔R62〕**四根线＝四个函数**：自变量从断面现读（承诺／易感度／恢复速度／静息），常量只在
  //   `app/data/window-lines.json`。缺自变量 ⇒ `lineWire.set===null` ＋ 点名，窗口五量照旧 `undetermined`。
  const lineWire = windowLinesOfSnapshot(snapshotRawBefore);
  // 〔R62〕**回合开始时的窗口判定**（样本＝上一轮为止的未整理段；不含本轮）⇒ 逐感情维的「窗口统计值」。
  //   这是 §9.3 偏移量腿的输入：`(窗口统计值 − 当前值) × 0.03`，与回归腿（0.02）各落各的。
  const windowBeforeReadings = windowReadingsOf(windowHistoryBefore, {
    windowRounds: windowFeed?.windowRounds ?? null,
    windowHours: windowFeed?.windowHours ?? null,
    levels: windowFeed?.levels ?? null,
    boundary: tidyBoundaryBefore,
    ...(lineWire.set === null ? {} : { windowLines: lineWire.set }),
  });
  const affectionCurrentBefore = (() => {
    const character = snapshotRawBefore === null ? undefined : snapshotRawBefore['character'];
    const affection = typeof character === 'object' && character !== null && !Array.isArray(character) ? (character as Record<string, unknown>)['affection'] : undefined;
    if (typeof affection !== 'object' || affection === null || Array.isArray(affection)) return null;
    const out: Record<string, number> = {};
    for (const [dim, value] of Object.entries(affection as Record<string, unknown>)) if (typeof value === 'number' && Number.isFinite(value)) out[dim] = value;
    return out;
  })();
  const windowStatWire = affectionWindowStatOfSnapshot(windowBeforeReadings.verdicts, affectionCurrentBefore);
  // 〔R110·B-37／E-1〕**沉淀腿（一轮只算一次）**：① 窗口样本＝上面 `readWindowHistory(snapshotRawBefore)` 的**同一份**
  //   （与窗口读数同源，不另开存储）；② `samplesFromWindow`；③ `sedimentOf`（`windowDays`／权重取 `settle-map.json`、
  //   端点取 #39 表）；④ 交出的就是感情六维 `settle_d`，经快照 `affectionSettle` 落到 s7 的 `affectionStep`
  //   （目标 `base → base + settle_d`）。**nowMs＝本轮 `roundAt`**（#67：main 的 `handle({now})` 给的同一个数，
  //   本函数不另读钟）。缺窗口／缺 settle-map／缺端点 ⇒ `settle:null` ＋ 读数点名缺什么（不按 0 顶、不顶均衡）。
  const sedimentWire = sedimentWireOf(windowHistoryBefore, roundAt * 1000);
  // 〔R62〕**两层分离的比对面**：基线取「视图补全后的内存断面」（`runSnapshotTurn` 内部用的就是同一份视图，
  //   见 `snapshot-entry.ts:withSnapshotView`）——盘上不落 `character.affectionBase`，拿原始盘上件比会漏。
  const baseBeforeView = snapshotRawBefore === null
    ? null
    : baseBlocksOf(withSnapshotView(readSnapshot(snapshotFile, config.clock), snapshotRawBefore) as unknown as Record<string, unknown>);
  // ★ **U4-b（入口切换）**：先实跑公共编排 `runPipeline` 的 1→16 段（世界／窗口沿用上面已喂的真值；
  //   产品侧暂无来源的段输入由调用方经 `body.pipeline` 直通，不给 ⇒ 该段 `missing` 并写明缺哪项），
  //   再让**新链** `composeReplyFromReadings` 用它的读数**出话**。默认**不调**旧链 `runTurn`。
  //   `snap-wire`：改由**断面**驱动——读文件（缺＝初始断面）→ 跑 → 把 readings 写回该文件；`body.pipeline` 只覆盖显式给的段。
  // ★ **`w-deliver`**：回合开始＝一次观测——先**结算**（纯算、不调模型）再**交付**；字段与次序跟 CLI 用**同一个出处**
  //   （`entry-pipeline.ts` 的 `deliverPending`）⇒ 两入口同形；交付后清空＝甲案（不丢、不并、不改时间）。
  const deliverT0 = Date.now();
  const delivery = deliverAtEntry(config.clock);
  stderr.write(`[turn-phase] deliver=${String(Date.now() - deliverT0)}ms\n`);
  // ★ **U2 统一调用层接线（§3.6）**：模型名取自入口既有读点（`DSH_API_MODEL_NAME`／`DSH_LOCAL_MODEL_GGUF`；
  //   本配置里没有模型名字段，故不新增字段、不编名字）；毫秒源＝本入口的钟桥（`epochSeconds*1000`）；
  //   记录落 `config.cacheRoot ?? MAIN_CACHE_ROOT` 的 `prompts` 片区（与 `C1` 去重凭据同一个根）。
  //   模型名为空 ⇒ `null` ⇒ `semantic`／`compose` 两处各自原路照旧（与改前逐字相同）；
  //   `appraisal` 不跟它走（见下方 F1：`llm` 恒给、只有 `prompts` 可选）。
  const promptEnv = promptEnvOf({
    cacheRoot: config.cacheRoot ?? MAIN_CACHE_ROOT,
    nowMilliseconds: () => config.clock.now().epochSeconds * 1000,
  });
  // ★ **H12·W 回合末真接线（第 0 步：产品默认值）** ────────────────────────────────────────────
  // 情境标记**从断面取**（`天光`／`天气`／`断面`／`地点`／`聚落` —— 有哪格取哪格；在场者／地点／活动无来源 ⇒ 不造，
  // 缺口逐条写在 `core/subconscious/product-wire.ts:PRODUCT_WIRE_MISSING_FACTS` 与 `app/reports/h12-wire.md`）。
  // 读的是**本轮 runPipeline 将要读的同一份断面文件**（`config.snapshotPath ?? SNAPSHOT_FILE`），只读、不改。
  const wireWorld = readSnapshot(config.snapshotPath ?? SNAPSHOT_FILE, config.clock).world;
  // 〔R18〕**表达层两段的断面**：必须在 `runSnapshotTurn` 之前取——`prevLevels` 要的是**回合开始前**的当前值
  // （跑完那一轮断面已被写回；读晚了「上轮」就成了「本轮」）。取不到 ⇒ `gaps` 里点名，出话层把两段留空、回复照常。
  const expressionState = expressionStateOfSnapshot(config.snapshotPath ?? SNAPSHOT_FILE);
  /* 〔R56／R57〕**称呼三行**：关系两侧＋只存的两样（用户的名字／「你怎么称呼TA」标签）。—— 贯通链的最后一跳：
     关系锚点读**会话档案区块** `relation_anchor`；她那侧读**认知层条目原文**（`app/runtime/cognition.json`）；
     用户的名字读 `archive.user_name`；希望她怎么称呼读 `blocks.identity` 的「你怎么称呼TA：」行（已有字段，不另存）。
     都可缺 ⇒ 表达层照 spec 写单边／「你们还不认识」／不写候选行。取不到**不阻断**：读数记进 gaps。 */
  const addressFrameReading = addressFrameOf(config.session.archive ?? null);
  const addressFrameNotes = addressFrameReading.notes;
  const expressionStateWithAddress = {
    ...expressionState,
    addressFrame: {
      taIsWho: addressFrameReading.taIsWho,
      ...(addressFrameReading.iAmWho === undefined ? {} : { iAmWho: addressFrameReading.iAmWho }),
      ...(addressFrameReading.userName === undefined ? {} : { userName: addressFrameReading.userName }),
      ...(addressFrameReading.desiredAddresses === undefined ? {} : { desiredAddresses: addressFrameReading.desiredAddresses }),
    },
  };
  // 回合末第一笔（用户句）的入参：`stateFile`／`logFile`／`scopes` 全在这里，**真的塞进 `PipelineDeps.subconscious`**
  // （无它 ⇒ `core/pipeline.ts` 的 `deps.subconscious === undefined` 分支 ⇒ 写入口一次都不执行，这正是 h11 的根因）。
  const subconsciousWire = productSubconsciousDeps(wireWorld);
  // 〔DECISIONS #81〕原来这里每轮取「窗口 → s5 自我行为事件」；工作块摘出后这条路已删。
  // 〔R69〕**自我认知一行**（`team/spec-her-tools.md:34` 的 `self`；本单简报③）：每轮现读 `app/runtime/cognition.json`
  // 的 `slots.self`（经 `identity-current.ts:readCurrentIdentity` 的只读投影）⇒ 改了它，下一轮提示词就跟着变。
  // 空槽 ⇒ `null` ⇒ 整行不渲染（不写「未填」）。**读坏了不静默**：缺口写进本轮 `reply.gaps`，说话照常。
  let selfViewLine: string | null = null;
  let selfViewGap: string | null = null;
  try {
    selfViewLine = selfViewOfFile().line;
  } catch (error) {
    selfViewGap = `认知层自我认知读不出（${error instanceof Error ? error.message : String(error)}）⇒ 本轮提示词不带「你觉得自己是…」那一行（不写未填）`;
  }
  // 〔R67〕**语言经验表的装配点**（`core/pipeline.ts:1147` 的 `deps.cognitionLayer` 此前产品路径从不传 ⇒ 0 消费者）：
  // - 来源＝表文件（不在则 seed）；**空表 ⇒ 空层**（lookup 全 miss、读数一格不多、不报错、不造条目）；
  // - 坏条目 ⇒ `validateState` 装载期**抛并点名**（不默认弱、不静默跳过）；
  // - 每轮读一次（不是进程启动读一次）：她刚「记说法」写进表，这一轮就该能被 s5 查到。
  const lexiconLayer = loadLexiconLayer();
  const nowSeconds = config.clock.now().epochSeconds;
  // 〔R60·②〕**期待链：回合开始**——拿他这一轮的话判兑现（到期前他做了 ⇒ 满足；没做 ⇒ 未满足），
  //   再按期待台账算一次渴望（两阶段：抗议 → 绝望）。`status:'missing'`（一条期待都没有）⇒
  //   **不送驱动值**（s7 把 `aff_longing` 记进 `skipped`，理由「无可算输入」——不是 0）。
  //   〔R87〕同时**结账**：新定论（兑现／失约）⇒ 一笔信任位移送进 s7（`expectationTrust`）＋一条原始记录写进心云；
  //   只悬着 ⇒ 信任 Δ=0（不送），渴望照旧升。
  //   失败**不静默**：错误原文进本轮读数 `expectation.gap`（这条链不断整轮 `/turn`：回复照常出）。
  const expectationAt = nowSeconds * 1000;
  // 〔cutover〕charter 模式下期待**生产**只由新链负责；旧 wire 不再识别原话/摘要。
  const expectationCharterMode = memoryWriteCharterEnabled();
  // 〔B-38〕**19 个期待链参数由人格轴现算**：八根轴从本轮断面读（五根感情维＋三根性格轴）。
  //   缺轴 ⇒ 抛并点名，错误原文进下面的 `expectationGap`（缺轴不许按 0.5 顶、也不许断整轮 /turn）。
  const expectationAxesOf = (): Parameters<typeof advanceExpectations>[0]['axes'] => expectationAxesOfSnapshot(snapshotRawBefore);
  let expectationAdvance: ExpectationAdvanceReading | null = null;
  let expectationPromise: ExpectationRecordReading | null = null;
  let expectationGap: string | null = null;
  try {
    // ⓪ 他那句话里带承诺性措辞 ⇒ 记一条**明示**期待（先记账再判兑现：新承诺当轮还没到期，不会被当场判掉）。
    //   charter 模式下旧生产停写：新期待链是唯一生产，旧台账由链单向投影。
    if (!expectationCharterMode) {
      expectationPromise = recordPromises({ sentence, at: expectationAt, axes: expectationAxesOf() });
    }
    // 〔R87〕结账记忆的落点在这里**点明**（心云 `app/runtime/memory.json`）：不点明就一笔都不写
    // （自检／夹具直接调 `advanceExpectations` 时不会灌进真心云）。
    expectationAdvance = advanceExpectations({ sentence, at: expectationAt, axes: expectationAxesOf(), memoryFile: EXPECTATION_MEMORY_FILE });
  } catch (error) {
    expectationGap = `期待链（回合开始）失败：${error instanceof Error ? error.message : String(error)}`;
  }
  // 〔R81·⑤〕**缺表不许抛掉整个 /turn**：`impulseTableOrNull()` 只在「文件不在」时退成 `table:null`（合法的「未载」），
  //   下一格据此**不出传** ⇒ s7 的 `impulse.why` 写「幅度表未载」＋原话进 `gaps`；文件在而形状坏 ⇒ 它照旧抛。
  const impulseLoad = impulseTableOrNull();
  // 〔B-40〕**档宽的两根轴**（易感度 P1／承诺 `aff_commitment`）：档宽改派生量后，s7 的档数要按**她自己的档宽**算。
  //   缺轴（本工作区真断面没走过 `/init/profile` ⇒ 没有 `initParams.personaAxes.P1`）⇒ **两态**：不 500、不编中位人；
  //   缺口原话原样进本件读数 `affectionImpulse.axesWhy`，s7 的 `impulse.stepWidthWhy` 会如实点名「她的档宽未算」，不拿中位人冒充她。
  const impulseAxesLoad = impulseAxesOrGap(snapshotRawBefore);
  const pipeline = await runSnapshotTurn(
    // 段 15 的语义判据＝**同一份**产品模型端口（与 `runTurn` 里 `deps.semantic ?? createSemanticFilterFromModel(llm)` 同源）。
    // 断面文件＝调用方给的 `config.snapshotPath`（缺省＝既有 `SNAPSHOT_FILE`：不传就与改前逐字相同）——
    //   该字段本就是「断面文件」的注入点（见 `UiApiConfig.snapshotPath`），自测/换盘时不必再靠近真实断面。
    {
      clock: config.clock,
      // 〔档位表〕带关键帧库的那一份（适配层读语料建好；core 不读盘）
      salienceReading: productSalienceWithKeyframes(),
      // 〔计时〕段间耗时打到 stderr（只读数，不改行为）
      ...({ onSegmentTiming: (id: string, ms: number) => { stderr.write(`[pipe-seg] ${id}=${String(ms)}ms\n`); } } as unknown as Record<string, never>),
      semantic: (() => {
      const filter = createSemanticFilterFromModel(turnLlm, deadlineEpochSeconds, promptEnv ?? undefined);
      return {
        judge: async (request) => {
          stderr.write('[wall-judge] source=pipeline\n');
          return await judgeOnce(`wall:${request.payload}`, Date.now(), () => filter.judge(request));
        },
      };
    })(),
      ...(config.snapshotPath === undefined ? {} : { snapshotFile: config.snapshotPath }),
      // **U2**：段 5 的评价调用也走统一层（`deps.appraisal` 是既有槽位）。
      // **F1**：可选项只有 `prompts`（`core/pipeline.ts:450` 只在给了时才 spread）；`llm` 恒给——
      // 改前 env 无模型名（`promptEnv===null`）⇒ 整个 `appraisal` 槽位被摘掉 ⇒ s5 无 dims ⇒ s6 missing
      // ⇒ 回合缓存 `pushes`／`composed` 空 ⇒ `core/trace-store.ts:85` 写入校验抛 ⇒ `POST /turn` 500。
      appraisal: { llm: turnLlm, ...(promptEnv === null ? {} : { prompts: promptEnv }) },
      // **H12·W**：写入口真的接上（改前这一格被 `EntryPipelineDeps` 的类型 `Pick` 排除，产品链上从不执行）。
      subconscious: subconsciousWire,
      // 〔H93·cw〕觉醒度的注入**只穿透**：调用方给了才用（切点／边界／两保底时长／本轮测量值全由它给）。
      // 不给（产品默认）⇒ 上一行的 `Pick` 之外这一格缺席 ⇒ `core/pipeline.ts` 走 `not-injected`
      // ⇒ 出话层不判「回不回」⇒ 与改前逐字相同。本行**不填任何数**。
      ...(config.awareness === undefined ? {} : { awareness: config.awareness }),
      // 〔H94·cw2〕认知层的注入**只穿透**：调用方给了才用（`CognitionState`＋槽位全由它给）。
      // 不给（产品默认）⇒ 这一格缺席 ⇒ `core/pipeline.ts` 不产认知段 ⇒ 提示词与改前逐字相同。
      ...(config.cognition === undefined ? {} : { cognition: config.cognition }),
      // 〔H254〕初始化侧那两份值**只穿透**：给了才用（`entry-pipeline.ts:withInitProducts` 装进快照），
      // 不给 ⇒ 快照原样、段 6 的静息仍由 `preset-feed` 那条腿给 ⇒ 与改前逐字相同。本行不填任何数。
      ...(config.initProducts === undefined ? {} : { initProducts: config.initProducts }),
      // 〔R77〕**这一轮的世界行**：从盘上那条现实天气记录／状态文件的种子现算，再交回管道当 s4 的世界断面
      // ⇒ 提示词第七段「她所在之处」就是这一行（同步＝是含城市名与实际天气；不同步只有天气与时段两段）。
      // 〔R116〕**改前那种「她所处」的措辞已删**（`team/DECISIONS-xinyun.md` #54）：她不在任何天气里。
      // R77 原文留档在 `app/reports/REVIEW-R116-weather-clarify.md`。
      // 〔R117〕**人称改第三人称**（所有者逐字：「用户的位置和天气」）⇒ 世界行只描述用户：
      // 「用户的位置：<city>；用户的天气：<weather>；现在：<时段>」（见 `_tmp/r117/line.md`）。
      // 取数口永不抛；拿不到线（没有种子又没有记录）⇒ 返回 null ⇒ 不改写断面（不拿假值顶）。
      worldLine: (): string | null => {
        try {
          const reading = turnWorldLineOf({
            clock: config.clock,
            cacheRoot: config.cacheRoot ?? MAIN_CACHE_ROOT,
            statePath: config.statePath,
          });
          return reading.line === null ? null : reading.line.text;
        } catch {
          return null;
        }
      },
      // 〔R02〕**s5 走 act 档（产品口径）**：`team/spec-emotion-chain-v2.md` §1「句子先判成行为、行为直接查矩阵
      // 得推动量；评价六维在主链上标为过时」。改前这一格被 `EntryPipelineDeps` 的类型 `Pick` 排除 ⇒
      // `core/pipeline.ts:1048` 的 `if (deps.actDelta === true)` 在产品路径上恒假 ⇒ 判行／矩阵／感受／增益／期待
      // 五段一次都不执行（只有 `scripts/h237-*`／`h251-*` 仪器在跑）。此处**只开开关、装箱数据件**：
      // - `actData`：装载口＝`entry-pipeline.ts:actDataOf()`（懒加载一次；缺文件／形状不符 ⇒ 装载即抛）；
      // - 感受层的状态（`actFeel`）由 `runSnapshotTurn` 从断面组装（本行不填任何数）。
      actDelta: true,
      actData: actDataOf(),
      // 〔R71·#39〕**感情推动幅度表**（`app/data/affection-impulse.json`）：给了 ⇒ s7 用「本轮行为＋力度」
      // 查出该事件的逐感情维幅度，作为**又一条染色**落进 `affectionStep`（读数 `s7.value.step.impulse`）。
      // 装载即校验（缺事件／缺格／非有限数 ⇒ 抛并点名）；这条腿与「回归量／漂移量／冲击位移」并列，互不替代。
      // 〔R81·⑤〕**文件不在 ⇒ 这一格缺席**（`table:null`）：s7 记「幅度表未载」＋ gap，Δ 只剩回归／漂移腿。
      ...(impulseLoad.table === null ? {} : { impulseTable: impulseLoad.table }),
      // 〔B-40〕档宽的轴：**只在轴齐时**才传（缺轴 ⇒ 这一格缺席 ⇒ s7 按中位人那一档记档数并点名缺什么）。
      ...(impulseAxesLoad.axes === null ? {} : { impulseAxes: impulseAxesLoad.axes }),
      // 〔R67〕**语言经验表进评价层**：`core/pipeline.ts` 的 s5 在判行前先 `lookup` 一次——
      // 强命中 ⇒ 用该条的读数参与推动（有 `effect.emotion` 直接给推动量，只有 `style` 则压成 0 推动），
      // 弱命中 ⇒ 只记 `cognitionWeakHint`（**不产生推动**，既有口径不改）。
      cognitionLayer: lexiconLayer,
      // 〔R50·①〕**初始化参数接线**（读得到断面 `initParams` 才有这两格）：
      //   `dynamicsParams` ⇒ s6 走「按 Δt 的指数回落」那条分支（P1＝β 刚度、P2＝λ 回落、resting＝十维基线）；
      //   `initProducts` ⇒ 段 6 的静息与段 7 的感情基线用初始化侧那一份（逐维含人格端点表系数）。
      ...initWire,
      // 〔R68〕**增益的人格半边**（`deps.personaParams` ← `initParams.personaAxes`）：供上了才传；
      //   一项都没供上 ⇒ 不传这一格（增益链把四根性格轴逐条记成「参数 per_xxx 无值」，
      //   读数见 s5 的 `actPush.modulation.skipped`——**缺就报缺，不拿中性值顶**）。
      ...personaWire,
    },
    // `W5`：**世界形状**随 `feed` 进快照（形状⇒状态由 `worldAt` 每轮刷新；注入只收段 4 的感知文本）。
    // 〔R60〕驱动维的值（`aff_longing`）随快照进 s7：有值才传，缺（无可算输入）⇒ 一格不传。
    {
      ...turnInput,
      feed,
      // 〔R62〕**窗口判定 ⇒ 感情推动**（§9.3 偏移量腿的输入）：只有「持续偏高＋未被安抚」两条件在某一情绪维
      // 同时成立、且落到她的感情区间上时才有值；没有（或四根线缺参数）⇒ 一格不传（s7 的 `drift.applied=false`
      // 并带原话 gap，回归腿照旧）——不拿当前值／基线顶。
      ...(windowStatWire.stat === null ? {} : { windowStat: windowStatWire.stat }),
      // 〔R110·B-37／E-1〕**沉淀层的落点偏移**（六维）：算出了才传；缺输入（`settle:null`）⇒ 一格不传
      // ⇒ s7 的 `step.settle.applied=false` 并带原话「沉淀层没给这一轮的 settle」（目标仍是 `base`，不按 0 顶）。
      ...(sedimentWire.settle === null ? {} : { affectionSettle: sedimentWire.settle }),
      ...readPipelineBlocks(body?.pipeline),
      ...(expectationAdvance?.driverValues === null || expectationAdvance?.driverValues === undefined
        ? {}
        : { driverValues: expectationAdvance.driverValues }),
      // 〔R87〕**期待结账的信任位移**：有（新定论且位移非零）才传；没有（悬着／没结账）⇒ 一格不传
      // ⇒ s7 的 `step.expectation.applied=false` 并带原话「这一轮没有期待结账」（不按 0 顶）。
      ...(expectationAdvance?.trustDelta === null || expectationAdvance?.trustDelta === undefined
        ? {}
        : { expectationTrust: expectationAdvance.trustDelta }),
    },
  );

  // 〔① 时间快照〕按轮存档：把这一行写进本轮回合文件（回放历史时用它，而不是"现在"）。
  {
    const turnNo = typeof pipeline.after.turn === 'number' ? pipeline.after.turn : null;
    if (turnNo !== null) {
      const stamped = stampTurnFileNowText(RUNTIME_TURNS_DIR, turnNo, turnReminder);
      stderr.write(`[turn-reminder] 轮档 ${stamped.path}：${stamped.written ? '已写' : stamped.gap ?? '未写'}\n`);
    }
  }
  // 旧链：**只在 `body.legacyTurn === true` 下运行**（保留作切换前后对照；不再决定默认输出）。
  // 〔H39·FA〕**旁路登记**（`h39-A.md:21` 要求登记）：这是 `/turn` **同一条 main 派发之内**的旧实现分支
  // （`triggers.extra` 的 `turn` 模块 → `runTurnRound`），**不是**第三条不经过 main 的入口；它不另建 main、
  // 不另写盘（落盘仍由本入口的 `writeSnapshot` 与 `main.io` 收口），但它**绕开了**新链的读数（`runPipeline`）。
  // 保留理由：切换前后的对照（`replySource` 回交 `legacy:runTurn`）——`LEGACY_TURN_BYPASS` 把这一条写成机读。
  const legacy = body?.legacyTurn === true ? await runTurn({ llm: turnLlm, clock: config.clock }, turnInput) : undefined;
  // 读侧材料：**跑管道时组好的那同一份**（`PipelineResult.memoryMaterial`）——评价（s5）与说话吃同一个对象。
  // **无材料时显式传 `null`**（不静默走旧路；旧路只在 `body.legacyTurn` 对照里出现）。
  const memoryMaterial = pipeline.result.memoryMaterial;
  // 〔H93·cw〕**六档静默闸的接线点**（改前这一格不传 ⇒ `core/reply.ts` 恒按 `not-injected` 处理 ⇒ 闸从未生效）：
  // 把本轮 **`PipelineResult.awareness`**（带外读数，`runPipeline` 每轮都给）原样交给出话层；
  // 未注入时它是 `status:'not-injected'` ⇒ 判定 `responds:true` ⇒ 行为与改前逐字相同。
  // 睡着（档 4–6）时出话层**早退**：`text:''`、`request:null`、不调模型，`gaps` 里带 `silent:<reason>`（机读）。
  const awarenessReply = pipeline.result.awareness ?? null;
  // 〔R64〕`constraint` 用**产品默认那一串**（`core/injection.ts:DEFAULT_CONSTRAINT`＝「只输出台词（她说了什么），
  // 不要解释、不要旁白。」＋推演原则），与本轮 `turnInput.constraint`（`:731`）同一个来源。改前这里写的是
  // 截断的 `'只输出台词'`（无「不要解释、不要旁白」）⇒ 即便第 ④ 块真用上调用方文本，禁令也不在。
  // 〔R94〕**检索循环的接线**（`core/retrieval-loop.ts` 的两段编排挂进出话路；本单第一条纪律）：
  // - 记忆切片：产品读口 `app/runtime/memory.json` → `memory-store.ts:readMemoryEntriesForRetrieval`
  //   （`tokens` 缺则按既有分词器现抽，与 `retrieval-tool.ts` 同一支口径；**不造条目、不补位**）；
  // - 轮档：每轮一份 `RetrievalArchive`（R93 的唯一出处），本轮那一笔随读数交出去；
  // - 不给 `config.retrievalLoop` ⇒ 这一格都不建，`/turn` 与改前逐字相同（一次模型调用、不检索）。
  const retrievalMemo = config.retrievalLoop === undefined
    ? null
    : { file: config.retrievalLoop.memoryFile ?? PRODUCT_MEMORY_FILE };
  const retrievalLibrary = config.retrievalLoop === undefined
    ? null
    : config.retrievalLoop.memories === undefined
      ? readMemoryEntriesForRetrieval(retrievalMemo?.file ?? PRODUCT_MEMORY_FILE)
      : { entries: config.retrievalLoop.memories as readonly RetrievalMemoryEntry[], sourceNote: '调用方注入的检索切片（仪器／夹具；未读盘）', gaps: [] as readonly string[] };
  const retrievalArchive = config.retrievalLoop === undefined ? null : new RetrievalArchive();
  // 〔memory-v2·R6〕**思维链收料**：出话层每来一段 `reasoning` 就交到这里（不拼进台词、不进页面）。
  //   本轮末了写一行 `角色[分析]：…`；一点都没收到 ⇒ 写 `角色[分析]（缺）`（§9.3「收不到就写缺并记 gap，不编」）。
  let reasoningText = '';
  const onReasoning = (text: string): void => { reasoningText += text; };
  // 〔日志块〕提示词里的对话日志（取料＋组装都在 `buildPromptLogBlock`：聊天记录 ＋ 话题库摘要；
  //   排版／断裂行算术／窗口折叠归 `core/prompt/log-block.ts`）。读不到 ⇒ `null` ⇒ 这一块不出现。
  /* 当前轮次：断面上是「上一轮」，所以这一轮＝turn+1（不另读钟、不另计数） */
  const logTurn = (() => {
    const raw = readSnapshotRaw(config.snapshotPath ?? SNAPSHOT_FILE);
    const prev = raw === null ? undefined : raw['turn'];
    return typeof prev === 'number' ? prev + 1 : undefined;
  })();
  /* 最后一条消息的「当前用户信息」：名字从会话档案取（没有就如实说没告诉名字）。 */
  const logUserLine = (() => {
    const archive = config.session.archive as { readonly user_name?: unknown } | null | undefined;
    const raw = archive === null || archive === undefined ? undefined : archive.user_name;
    const name = typeof raw === 'string' ? raw.trim() : '';
    return name === '' ? '（当前对话者尚未告知姓名）' : `（当前对话者：${name}）`;
  })();
  const logBlock = buildPromptLogBlock({
    nowSeconds: feed.readings.atEpochSeconds,
    ...(logTurn === undefined ? {} : { turn: logTurn }),
    userLine: logUserLine,
    log: (message) => { stderr.write(`${message}\n`); },
  });
  const sayLog = (config as { readonly log?: (message: string) => void }).log;
  sayLog?.(`[prompt-log] ${logBlock === null ? 'none' : `${String(logBlock.split('\n').length)} 行／${String(logBlock.length)} 字`}`);
  // 兜底读数：config.log 没配时，至少让 stderr 留一行（不然这条整块在盘上无从核对）。
  stderr.write(`[prompt-log] ${logBlock === null ? 'none' : `${String(logBlock.split('\n').length)} 行／${String(logBlock.length)} 字`}\n`);
  // 〔每轮时间快照〕「此刻」一行在函数入口处算好（`turnReminder`），这里只引用，不重算。
  markPhase('pipeline');
  // 〔DECISIONS #81〕**找人端口**：每轮现读档案索引（共享数据文件，不留内存版本）。
  // 没配／索引不在 ⇒ `null` ⇒ 出话层不认 `〔找人〕` 那几行（诚实：她那行留在对话里，不静默丢）；
  // 缺口（读不到／坏 JSON／没配会话）由 `handoffPortOf` 写一行 `[handoff] …` 读数，不阻断这一轮。
  const handoffPort = config.handoff?.disabled === true
    ? null
    : handoffPortOf({
      ...(config.handoff?.baseUrl === undefined ? {} : { baseUrl: config.handoff.baseUrl }),
      ...(config.handoff?.archivesIndexFile === undefined ? {} : { archivesIndexFile: config.handoff.archivesIndexFile }),
      ...(config.handoff?.token === undefined ? {} : { token: config.handoff.token }),
    }, (line) => { stderr.write(`${line}\n`); });
  // 〔memory-v2·R10〕**开一个插队窗口**：这一轮进行中，页面可以把用户的话塞进来（`POST /turn/steer`）。
  // 窗口只活到这一轮结束（`close()` 在下面）；上一轮若异常没关，`open()` 会先把它关掉。
  const steerWindow = openSteerWindow();
  // 〔memory-v2 覆盖版·R14／R15／R13〕**出话之前的记忆装配：涌现 ⇒ 再记忆**（本件是唯一接线点）。
  //   三定位（内容／当前信念／活跃期待）⇒ 命中就把那段原文**原样追加**成新区块（带 `originRef` 账），
  //   命中**只记次数**（旧「被想起加分」已作废）。展示层（提示词里怎么摆）不归本单 ⇒ 这里不改进提示词。
  //   失败**不打死这一轮**：原话进读数（`memoryV2Emergence.gap`），出话照旧。
  let memoryV2Emergence: MemoryV2EmergenceWireReading | null = null;
  let memoryV2EmergenceGap: string | null = null;
  // 〔B3〕同一个 flag（`MEMORY_RUNTIME=v2|charter`）：「涌现」在 flag 开时走**同步支持库**
  //   （`core/memory/read-support.ts:emergenceRecallOf`：投影＋三定位＋再记忆纯读数；只读），
  //   写侧（R15 再记忆落块／R13 记次数）仍是同一套 adapter 写口——见 `applyCharterEmergenceRecallOf`。
  //   不设／`legacy` ⇒ 下面 `memoryV2EmergenceWireOf` 原路照跑，一个字不变。
  const memoryRecallCharter = charterRuntimeEnabledNow();
  try {
    if (memoryRecallCharter) {
      memoryV2Emergence = applyCharterEmergenceRecallOf({
        queryText: sentence,
        at: feed.readings.atEpochSeconds,
        log: (line: string) => { stderr.write(`${line}\n`); },
      });
    } else {
      memoryV2Emergence = memoryV2EmergenceWireOf({
        queryText: sentence,
        at: feed.readings.atEpochSeconds,
        log: (line: string) => { stderr.write(`${line}\n`); },
      });
    }
  } catch (error) {
    memoryV2EmergenceGap = `记忆 V2（涌现／再记忆）失败：${error instanceof Error ? error.message : String(error)}`;
    stderr.write(`[memory-v2] ${memoryV2EmergenceGap}\n`);
  }
  // 〔提示词分层·实验〕`PRODUCT_LAYERS_V1=1` 时，用分层器覆盖 system；默认关，旧路逐字不变。
  //   只覆盖 system，messages 仍由 reply 原路生成；先验结构，不先改检索循环。
  //   读数：不止 stderr 一行——同一个对象随本轮 `readings.promptLayers` 回给入口（可核对「到底送没送」）。
  type PromptLayersReading = {
    readonly flag: string;
    readonly applied: boolean;
    readonly blocks: number;
    readonly stableHash: string;
    readonly gaps: readonly string[];
    readonly systemChars: number;
    readonly systemSha256: string;
    /** 进程实例指纹（同一进程内不变；多开/旧进程占端口时用来对账）。 */
    readonly instance: string;
    /** 这个进程的 cwd 与入口文件（判断「跑的是哪份 dist、哪个运行目录」）。 */
    readonly cwd: string;
    readonly entry: string | null;
    /** `PRODUCT_LAYERS_V1` 的**原始值**（带空白/CR 时这里看得见）。 */
    readonly flagRaw: string;
    /** 分层上下文（状态/动作/涌现）的字数：system 与 context 已拆开，这里给可核对的量。 */
    readonly contextChars?: number;
    /** 分段标记：entry → layer-built／layer-failed → reply-sent → reply-done（定位「卡在哪一步」）。 */
    readonly marks: readonly string[];
    /** 分层构建失败时的原文（不静默）。 */
    readonly error?: string;
    readonly inputTokens?: number;
    readonly outputTokens?: number;
    readonly cacheReadInputTokens?: number;
  };
  let layeredSystem: string | undefined;
  let layeredContext: string | undefined;
  let promptLayersReading: PromptLayersReading | null = null;
  if (legacy === undefined && String(env['PRODUCT_LAYERS_V1'] ?? '').trim() === '1') {
    // 〔可观测〕先落一条「入口已到」的读数：哪怕后面构建/出话失败，也能在响应或缓存里看到走到了哪一步，
    // 而不是只有 stderr。默认关（未设 flag）⇒ 这一格完全不出现，响应形状与改前相同。
    promptLayersReading = {
      flag: '1',
      applied: false,
      blocks: 0,
      stableHash: '',
      gaps: [],
      systemChars: 0,
      systemSha256: '',
      instance: UI_API_INSTANCE,
      cwd: cwd(),
      entry: argv[1] ?? null,
      flagRaw: String(env['PRODUCT_LAYERS_V1'] ?? ''),
      marks: ['entry'],
    };
    try {
      /* 〔表达层〕把「她此刻」「她和他之间」两段人话算出来交给分层（数字在状态层，人话在最前面）。
       * 缺料（静息/断面/读不到）⇒ 空串，不拿 0.5 顶、不阻断这一轮。 */
      const expressionParts = ((): { readonly mood: string; readonly advice: string } => {
        try {
          /* 读数在 pipeline 里是 `{status, value}` 包装（同 `reply.ts:valueOf`）：先解包再取 levels。 */
          const raw = pipeline.result.readings['s6'];
          const s6 = (raw !== undefined && typeof raw === 'object' && 'value' in raw ? (raw as { value?: unknown }).value : raw) as { levels?: Record<string, number>; values?: Record<string, number>; status?: string } | undefined;
          if (s6 !== undefined && s6.status !== undefined && s6.status !== 'produced') return { mood: '', advice: '' };
          const levels = s6?.levels ?? s6?.values;
          if (levels === undefined || Object.keys(levels).length === 0) return { mood: '', advice: '' };
          const sections = expressionSectionsOf({
            levels: levels as never,
            restingLevels: (expressionState.restingLevels ?? {}) as never,
            ...(expressionState.prevLevels === undefined ? {} : { prevLevels: expressionState.prevLevels as never }),
            ...(expressionState.truthDims === undefined ? {} : { truthDims: expressionState.truthDims }),
            addressFrame: {
              taIsWho: addressFrameReading.taIsWho,
              ...(addressFrameReading.iAmWho === undefined ? {} : { iAmWho: addressFrameReading.iAmWho }),
              ...(addressFrameReading.userName === undefined ? {} : { userName: addressFrameReading.userName }),
              ...(addressFrameReading.desiredAddresses === undefined ? {} : { desiredAddresses: addressFrameReading.desiredAddresses }),
            },
          });
          /* 〔对事／对人分节〕情绪对事、关系状态对人：两节各带标题，不混成一段。 */
          const moodParts = [
            sections.first.trim() === '' ? '' : `当前感受\n${sections.first.trim()}`,
            sections.second.trim() === '' ? '' : `关系状态\n${sections.second.trim()}`,
          ].filter((part) => part !== '');
          return { mood: moodParts.join('\n\n'), advice: sections.advice.trim() };
        } catch (error) {
          stderr.write(`[expression] 表达层没渲染：${error instanceof Error ? error.message : String(error)}\n`);
          return { mood: '', advice: '' };
        }
      })();
      /* 〔表达建议放最后〕「当前感受」是状态 ⇒ 进状态层（`expressionText`）；
       * 「你和他之间」是**该怎么说话的建议** ⇒ 挪到最后、贴在用户这句旁边（`logBlock` 末尾）。 */
      const layered = buildPromptBlocksFromRuntime({
        nowSeconds: feed.readings.atEpochSeconds,
        queryText: sentence,
        ...(logBlock === null ? {} : { logBlock }),
        ...(expressionParts.mood === '' ? {} : { expressionText: expressionParts.mood }),
        ...(expressionParts.advice === '' ? {} : { adviceText: expressionParts.advice }),
      });
      const stableBase = buildTurnBase(layered.blocks.filter((block) => block.layer === 'stable'));
      const contextBase = buildTurnBase(layered.blocks.filter((block) => block.layer !== 'stable'));
      layeredSystem = stableBase.system === '' ? undefined : stableBase.system;
      layeredContext = contextBase.system === '' ? undefined : contextBase.system;
      promptLayersReading = {
        flag: '1',
        applied: false,
        blocks: layered.blocks.length,
        stableHash: stableBase.stableHash,
        gaps: layered.gaps,
        // 这里是「覆盖前」的稳定层；真的送出去那一刻由 reply 的 onPrompt 回填。
        systemChars: stableBase.system.length,
        systemSha256: createHash('sha256').update(stableBase.system, 'utf8').digest('hex'),
        contextChars: contextBase.system.length,
        instance: UI_API_INSTANCE,
        cwd: cwd(),
        entry: argv[1] ?? null,
        flagRaw: String(env['PRODUCT_LAYERS_V1'] ?? ''),
        marks: ['entry', 'layer-built'],
      };
      stderr.write(`[prompt-layers] blocks=${String(layered.blocks.length)} chars=${String(stableBase.system.length)} stable=${stableBase.stableHash.slice(0, 12)} gaps=${String(layered.gaps.length)}\n`);
      for (const gap of layered.gaps) stderr.write(`[prompt-layers-gap] ${gap}\n`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      promptLayersReading = { ...promptLayersReading, marks: ['entry', 'layer-failed'], error: message };
      stderr.write(`[prompt-layers] 未生成：${message}\n`);
    }
  }
  /**
   * 〔多步·工具直通车〕她能用的工具交给**出话层**：说话那次调用就带 tools，
   * 模型可以在出话的同时调工具（core/tool-steps 收口：调用 → 结果 → 再调）。
   * 参考 `@deepseek-ai/dsh-agent-loop`：调用与结果都是这一轮里的事实，不再另起「事后工具回合」。
   */
  /* 〔行动步骤〕出话之前先跑一次「要不要动工具」（照 DSH：行动与说话分开）。
   * 她的说话提示词是「只输出台词」，模型因此不敢在台词里写工具块 ⇒ 嘴上说记了、系统里没有。
   * 行动步骤带 tools、短提示词、**不说话**，执行完再走到出话。 */
  const toolAt0 = config.clock.now().epochSeconds;
  const toolAction = await runToolAction({
    at: toolAt0,
    sentence,
    llm: config.llm,
    note: createNoteToolPort(toolAt0),
    cognition: createCognitionSlotPort(toolAt0, 'app/runtime/cognition.json'),
    diary: createDiaryPort(toolAt0),
  });
  if (toolAction.calls > 0 || toolAction.gap !== null) {
    stderr.write(`[tool-action] 调用 ${String(toolAction.calls)} 条；成功 ${String(toolAction.results.filter((row) => row.ok).length)} 条${toolAction.gap === null ? '' : `；缺口：${toolAction.gap}`}\n`);
  }

  const toolExecutor = (() => {
    const toolAt = config.clock.now().epochSeconds;
    const note = createNoteToolPort(toolAt);
    const self = createCognitionSlotPort(toolAt, 'app/runtime/cognition.json');
    return {
      specs: NOTE_TOOL_SPECS,
      execute: (calls: readonly { readonly id: string; readonly name: string; readonly arguments: string }[]) =>
        calls.map((call) => {
          let args: Readonly<Record<string, unknown>> = {};
          try {
            const parsed: unknown = JSON.parse(call.arguments === '' ? '{}' : call.arguments);
            if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) args = parsed as Record<string, unknown>;
          } catch {
            return { id: call.id, name: call.name, ok: false, content: '参数不是合法 JSON，没有执行。' };
          }
          const [one] = executeTools([{ tool: call.name, args }], { at: toolAt, note, cognition: self, diary: createDiaryPort(toolAt) });
          if (one === undefined) return { id: call.id, name: call.name, ok: false, content: '执行器没给结果。' };
          return {
            id: call.id,
            name: call.name,
            ok: one.ok,
            content: one.ok ? `已执行 ${call.name}：${JSON.stringify(one.result)}` : `没做成：${one.reason ?? '未知原因'}`,
          };
        }),
    };
  })();

  const replyBase = legacy === undefined
    ? await composeReplyFromReadings(pipeline.result.readings, turnLlm, { archive: config.session.archive as never, sentence: sentenceForModel, constraint: DEFAULT_CONSTRAINT }, {      memoryMaterial, awareness: awarenessReply, expression: expressionStateWithAddress,
      ...(layeredSystem === undefined ? {} : { systemPrompt: layeredSystem }),
      /* 〔行动步骤回灌〕她刚用工具做过的事要回到她眼前，否则这一轮可能「只调了工具、不说话」。
       * 照 DSH 的口径：工具结果属于会话事实，下一步（这里＝说话）看得见。 */
      ...((): { readonly contextPrompt?: string } => {
        const actionLine = toolAction.results.filter((row) => row.ok).map((row) => {
          const payload = row.result;
          if (payload !== null && payload !== undefined && typeof payload === 'object') {
            const record = payload as Record<string, unknown>;
            if (typeof record['name'] === 'string') return `你把对自己的称呼改成了「${record['name']}」`;
            if (typeof record['id'] === 'string') return `你写或改了一条便签（id=${record['id']}）`;
          }
          return `你用工具做了一件事（${row.tool}）`;
        }).join('；');
        const merged = [layeredContext ?? '', actionLine === '' ? '' : `（你刚用工具做过：${actionLine}）`]
          .filter((part) => part.trim() !== '').join('\n\n');
        return merged === '' ? {} : { contextPrompt: merged };
      })(),
      ...(selfViewLine === null ? {} : { selfView: selfViewLine }),
      ...(promptEnv === null ? {} : { prompts: promptEnv }),
      now: turnReminder,
      // 〔流式〕增量直接进块通道（页面逐字显示）；没有 `stream` 实现时 reply 会自动退回整段。
      /* 〔多步〕工具随这一轮说话一起开放 */
      tools: toolExecutor,
      onDelta: (delta: string) => { emitTextDelta(delta, roundAt); },
      // 〔memory-v2·R6〕思维链：只收料、不显示（§10.6）；本轮末落 `角色[分析]` 行。
      onReasoning,
      // 〔DECISIONS #81〕**找人**：只送不等；回话由门铃推回产品入口（用户消息同一条路径）。
      // ⚠️ 它**不挂在检索循环上**：产品现状没开循环，挂在里面等于永不生效（这一格就是被"没接上"钉住的那一处）。
      // 台词里 `〔找人〕…` 那几行 → 送出去 → 从台词里剔掉（三条出话路都生效）。
      ...(handoffPort === null ? {} : { handoff: handoffPort }),
      ...(config.retrievalLoop === undefined || retrievalLibrary === null || retrievalArchive === null
        ? {}
        : {
          retrievalLoop: {
            turn: typeof pipeline.after.turn === 'number' ? pipeline.after.turn : 0,
            ...(config.retrievalLoop.decision === undefined ? {} : { decision: config.retrievalLoop.decision }),
            memories: retrievalLibrary.entries,
            // 检索的「现在」＝本轮起点（与清晰／时间两路同一个钟；不另取钟、不造值）。
            memoryOptions: { now: feed.readings.atEpochSeconds },
            archive: retrievalArchive,
            // 〔memory-v2·R9-part2〕**按块开窗**：她按块键翻（`2026-11-29#睡前`）时直接交出那一段的原句。
            //   取料＝话题库（同一口径的 `recallWindowOf`，纯函数）；读不到 ⇒ `null`，由循环给诚实回执。
            // 〔memory-v2 覆盖版·R9／R13〕**按块开窗走索引**：块给原文（`topic-store.json` 的 v8 块链），
            //   挂桩／情绪／标记／被想起次数从 `memory-index.json` 读（可变数据只在索引，块里没有）。
            //   命中**只记次数**：旧「被想起加分」（`bonus`／`hitCounts`）已按 R13 作废，传了也不影响任何分数。
            blockRecall: (seg: string) => {
              try {
                const store = readTopicStore(TOPIC_STORE_FILE).store;
                const index = readMemoryIndex().index;
                // 〔memory-v2 覆盖版·R9–R11〕**读之前先投影**：5/30 天、挂桩、Like、闭合期待链
                //   决定这一条还剩什么；块一个字节不改（投影只产出新块）。
                const chainParams = loadBeliefParams('app/data/belief-params.json');
                const chains = readExpectationChainStore(chainParams, EXPECTATION_CHAIN_STORE_FILE).chains;
                // 〔B3〕flag 开 ⇒ 读侧全走同步支持库（`read-support.ts:recallBlockOf`＝投影 ＋ 按块开窗，
                //   同一份纯函数、只读）；默认／`legacy` ⇒ 下面那个 else 臂里 `projectChainForRead` ＋
                //   `recallWindowOf` 两行逐字照跑。
                let projected: ForgetProjectionReading;
                let reading: RecallWindowReading;
                if (memoryRecallCharter) {
                  const support = recallBlockOf({
                    chain: store.blocks ?? [],
                    index,
                    chains,
                    now: config.clock.now().epochSeconds,
                    seg,
                  });
                  projected = support.projection;
                  reading = support.recall;
                } else {
                  projected = projectChainForRead({
                    chain: store.blocks ?? [],
                    index,
                    chains,
                    now: config.clock.now().epochSeconds,
                  });
                  reading = recallWindowOf({ chain: projected.chain, index, seg });
                }
                if (projected.forgotten > 0 || projected.tokensOnly > 0) {
                  stderr.write(`[memory-recall] 遗忘投影：kept=${String(projected.kept)} tokensOnly=${String(projected.tokensOnly)} forgotten=${String(projected.forgotten)}（${JSON.stringify(projected.bases)}）\n`);
                }
                if (reading.entries.length > 0) {
                  try {
                    const written = recordRecallHits(reading.entries.map((entry) => entry.ref), undefined, config.clock.now().epochSeconds * 1000);
                    stderr.write(`[memory-recall] 命中记账 ${String(written.refs.length)} 条（键数 ${String(written.before)}→${String(written.after)}）\n`);
                  } catch (error) {
                    stderr.write(`[memory-recall] 命中记账失败（不影响这次回忆）：${error instanceof Error ? error.message : String(error)}\n`);
                  }
                }
                return {
                  entries: reading.entries.map((entry) => ({ ref: entry.ref, text: entry.text })),
                  chars: reading.chars,
                  orderedBy: reading.orderedBy,
                  gaps: reading.gaps,
                };
              } catch (error) {
                stderr.write(`[memory-recall] 按块开窗失败（${seg}）：${error instanceof Error ? error.message : String(error)}\n`);
                return null;
              }
            },
            // 〔memory-v2·R10〕**插队一句话**：每次模型调用前取一次（DSH 语义：不打断在飞的那次，
            //   原话作为一条 user 消息进下一跳）。窗口没开／没插 ⇒ 空数组 ⇒ 与改前逐字相同。
            steer: (max?: number) => steerWindow.drain(max),
          },
        }),
      // 〔动作反馈〕她真的去查记忆了才报 `recalling`（查完回 `thinking`）——事实级，不按时间猜。
      onPhase: (phase) => { markTurnPhase(phase, config.clock.now().epochSeconds); },
      // 〔日志块〕对话日志：首行＋当前时段正文（摘要行/断裂行等整理产物可读时再接）。
      ...(logBlock === null ? {} : { log: logBlock }),
      // 〔留档〕最终 system 的字数与是否含日志块首行（只读读数；不打印内容、不写盘）。
      onPrompt: (system) => {
        // 〔提示词分层·可验证〕真正送进模型的那一份 system 回填读数（含 now／找人段）；
        // 没开分层（`promptLayersReading === null`）⇒ 一格都不记，响应与改前逐字相同。
        if (promptLayersReading !== null) {
          promptLayersReading = {
            ...promptLayersReading,
            applied: true,
            systemChars: system.length,
            systemSha256: createHash('sha256').update(system, 'utf8').digest('hex'),
            marks: promptLayersReading.marks.includes('reply-sent')
              ? promptLayersReading.marks
              : [...promptLayersReading.marks, 'reply-sent'],
          };
        }
        stderr.write(`[prompt-dump] chars=${String(system.length)} hasLog=${String(system.includes('对话开始于'))} hasRecall=${String(system.includes('memory.recall'))} hasHandoff=${String(system.includes('〔找人〕'))}\n`);
        // 〔每轮时间快照〕读数（装配层打、不写盘）：**这一行原文**＋它是否真在 system 末尾。
        stderr.write(`[turn-reminder] ${turnReminder}${system.endsWith(turnReminder) ? '' : '（未进 system 末尾）'}\n`);
      },
    })
    : { text: legacy.response, request: legacy.request, refusal: legacy.refusal !== null, used: ['旧链 runTurn'], gaps: [] as readonly string[] };
  // 〔提示词分层·可观测〕出话回来了：把最后一段标记补上（没 happened 到 reply-sent ⇒ 这一轮根本没送话，
  // 例如世界拒绝／睡眠闸；有 reply-sent 才是「分层 system 真进了模型」）。
  if (promptLayersReading !== null && !promptLayersReading.marks.includes('reply-done')) {
    promptLayersReading = { ...promptLayersReading, marks: [...promptLayersReading.marks, 'reply-done'] };
  }
  // 〔提示词分层·量测〕把最后一次模型调用的 usage 并进本轮分层读数（没有 takeUsage 就不记）。
  if (promptLayersReading !== null) {
    const usage = turnLlm.takeUsage?.() ?? null;
    if (usage !== null) {
      promptLayersReading = {
        ...promptLayersReading,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        ...(usage.cacheReadInputTokens === undefined ? {} : { cacheReadInputTokens: usage.cacheReadInputTokens }),
      };
    }
  }
  // 〔提示词分层·可观测〕落一份盘上读数：响应与文件两处可对照。
  // 若响应里看不到 `promptLayers` 而文件在 ⇒ 是响应/外层/另一个进程的问题；文件也不在 ⇒ 这轮代码没走到这里。
  if (promptLayersReading !== null) {
    try {
      const file = 'app/runtime/prompt-layers.json';
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify({ schema: 'prompt-layers/1', atEpochSeconds: roundAt, reading: promptLayersReading }, null, 2), 'utf8');
    } catch (error) {
      stderr.write(`[prompt-layers] 读数落盘失败：${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
  // 〔memory-v2·R10〕这一轮说完 ⇒ 关窗（此后 `/turn/steer` 一律 409，不再收话）。
  steerWindow.close();
  // 〔DECISIONS #81〕找人：这一轮真送出去了 ⇒ 写一枚「等待老师回应」；对面回推（`from:'teacher'`）⇒ 清掉。
  // 写不成**不影响这一轮**（页面顶多少一个等待提示）。
  if (fromTeacher) {
    clearHandoffPending();
  } else if (handoffPort !== null && replyBase.used.includes('handoff')) {
    try {
      writeHandoffPending({ sessionId: handoffPort.sessionId, atEpochSeconds: roundAt });
    } catch (error) {
      stderr.write(`[handoff] 等待状态没写上：${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
  // 〔R69〕自我认知读不出 ⇒ 缺口进本轮读数（`gaps` 与其它缺口同一个出口；说话不被它阻断）。
  markPhase('reply');
  // 〔DECISIONS #81〕找人读数（一行、只报事实）：端口在不在、这一轮真送出去没有、缺口是什么。
  stderr.write(`[handoff] port=${handoffPort === null ? 'none' : handoffPort.sessionId} used=${replyBase.used.includes('handoff') ? 'yes' : 'no'} gaps=${replyBase.gaps.filter((line) => line.startsWith('handoff')).join('｜') || '-'}\n`);
  const replyWithSelfView = selfViewGap === null ? replyBase : { ...replyBase, gaps: [...replyBase.gaps, selfViewGap] };
  // 〔R99〕**连发拆条**（这一处是唯一拆点）：
  // - 条数**由模型定**（模型写了几段 `[[msg]]` 就是几条；不写 ⇒ 整段一条），代码不按长度切；
  // - `messages` 是逐条呈现用的数组（≤ `MULTI_MESSAGE_MAX`，超出把末尾并进最后一条）；
  // - `reply.text` 换成「拆出来的几条用换行相接」的同一段话 ⇒ 落盘／心云／期待识别都只吃这一份，
  //   **一轮只算一次 turn**（条数不增加任何计数）；记号不留在正文里。
  const messages = splitMessages(replyWithSelfView.text);
  // 〔⑤〕服务商拒绝：她的台词为空、提示单列一格（页面据此画系统提示，不冒充她说话）。
  const refusalNotice = replyWithSelfView.refusalNotice ?? null;
  // 〔DECISIONS #81〕她有时会把我们给她的那枚前缀当成台词抄出来（实测：「（我找的人回话了）2026-11-24…」）。
  // 那枚前缀是**我们**的标记、不是她的话 ⇒ 只在这一轮（教师回推）把句首那一段剥掉。
  const echoStripped = (() => {
    if (!fromTeacher) return { text: replyWithSelfView.text, messages };
    const strip = (one: string): string => {
      const trimmed = one.replace(/^\s+/u, '');
      if (!trimmed.startsWith(HANDOFF_REPLY_PREFIX)) return one;
      return trimmed.slice(HANDOFF_REPLY_PREFIX.length).replace(/^[：:，,\s]+/u, '');
    };
    const strippedMessages = messages.map(strip);
    return { text: strip(replyWithSelfView.text), messages: strippedMessages };
  })();
  const reply = messages.length === 0 ? replyWithSelfView : { ...replyWithSelfView, text: joinMessages(echoStripped.messages) };
  // ★ **H12·W 回合末真接线（第二笔：她的话）** ─────────────────────────────────────────────────
  // 她的话**只有在出话之后**才存在（回复在 `runPipeline` 之后由 `composeReplyFromReadings` 出）⇒ 同一个回合末再写一笔。
  // 判据唯一份仍在 `core/subconscious/turn-write.ts`（本件不重实现：去重、入库、结算、原子写、失败抛都在那儿）。
  // - `now` 用**第一笔的 `now`**（`pipeline.result.subconscious.now`）：`(text, t, speaker)` 去重键因此逐字相同，
  //   用户句在第二笔里按 `duplicate` 跳过，**不会重复入库**；第一笔没接上（`undefined`）时退回本入口的钟。
  // - 情境标记／中断布尔与第一笔取**同一份**（`productScopesOf(wireWorld)` 与 `product-wire.ts` 的 `PRODUCT_WIRE_INTERRUPTED`）；
  //   〔H96·sd〕**日界数不再传**：产品侧不声明日界（结算轴＝长睡眠事件，不是这里）。
  // - **写失败 ⇒ 抛**（本件不 catch）⇒ `/turn` 当轮 500；静默吞掉就是这次事故的成因（H12 简报第 4 条）。
  const turnEndWrite = wireTurnEndWithReply({
    stateFile: PRODUCT_SUBCONSCIOUS_STATE_FILE,
    now: pipeline.result.subconscious?.now ?? config.clock.now().epochSeconds,
    userSentence: sentence,
    herWords: reply.text,
    scopes: productScopesOf(wireWorld),
    interrupted: PRODUCT_WIRE_INTERRUPTED,
    // 〔H96·sd〕**不再传 `dayBoundariesCrossed`**：日界已退出产品链（该格已改可选；产品侧不声明日界数）。
    // 结算触发＝长睡眠事件（`core/modules/due-settlement.ts` 的 `sleep-settle` runner，事件源＝结算账本 `state.sleep`）。
    // 本轮「被打进材料的意群」已由第一笔随 `shadowReading` 记过（本入口没接影子读取 ⇒ 第一笔的空数组就是事实），
    // 第二笔再记一次等于把同一批计数翻倍 ⇒ 这里显式给空数组（不是「不知道」）。
    activatedThisRound: [],
    // 审计日志与第一笔**同一个落点**：一行一轮变成「一行一笔」（同 `at` 两行＝同一轮的两句话）。
    logFile: PRODUCT_SUBCONSCIOUS_LOG_FILE,
    // 〔R2／h34〕成长参数／情绪十维表：装配侧读好注入（缺 ⇒ 模块抛并点名）。
    growthParams: loadGrowthParams(),
    emotionDimensions: loadEmotionDimensions(),
    // 〔H92·sl 订正〕**睡眠事实**（唯一注入口＝`product-wire.ts:PRODUCT_WIRE_SLEEP`）：
    // 产品侧没有「入睡时刻／本次睡眠已过秒数」的来源、也没有段表与长睡眠判据（文档未载）⇒ 该常量为 `null`
    // ⇒ 这里**什么都不传** ⇒ 结算走原路、清理整段不发生（＝与改前逐字相同）。
    // 谁日后接上睡眠来源，只改 `product-wire.ts` 那一处，不动本行（本行不填任何自造的数）。
    ...(PRODUCT_WIRE_SLEEP === null ? {} : { sleep: PRODUCT_WIRE_SLEEP }),
  });
  // ⚠️ **这里不写盘**：交回的是「本轮之后该写成什么样」（`snapshot`），落盘由入口在同一处做
  //    （`writeSnapshot`，写入口仍恰 5 条）——模块只算、持久层才写。
  //
  // 〔R50·②〕**窗口样本＋四量实读**：
  //   样本＝本轮断面里的 `character.emotion` 十维当前值（状态，不造）；追加进 `character.windowHistory`（写盘由入口做），
  //   四量逐维调 core 既有函数（`winMean／winFreq／winPeak／winRecovery`）——四条判定线仍是 `null`（未载），
  //   出得来的量（`win_mean`／`win_peak`）先算出来，出不来的一维一句原因（「卡在哪根线」）。
  const windowSampleValues: Record<string, number> = {};
  for (const [dim, value] of Object.entries(pipeline.after.character.emotion ?? {})) {
    if (typeof value === 'number' && Number.isFinite(value)) windowSampleValues[dim] = value;
  }
  const roundIndexOf = typeof pipeline.after.turn === 'number' ? pipeline.after.turn : (windowHistoryBefore.at(-1)?.roundIndex ?? 0) + 1;
  const windowHistoryAfter = Object.keys(windowSampleValues).length === 0
    ? windowHistoryBefore
    : appendWindowSample(windowHistoryBefore, { roundIndex: roundIndexOf, atEpochSeconds: feed.readings.atEpochSeconds, values: windowSampleValues });
  const windowReadings = windowReadingsOf(windowHistoryAfter, {
    windowRounds: windowFeed?.windowRounds ?? null,
    windowHours: windowFeed?.windowHours ?? null,
    levels: windowFeed?.levels ?? null,
    // 〔R58〕边界＝上次整理完成时刻 ⇒ 进统计的样本只取未整理段（N 与 24h 不再截断）。
    boundary: tidyBoundaryBefore,
    // 〔R62〕四根线（四函数的实读）⇒ 四量与两条读法第一次有值；缺自变量 ⇒ 不传（与改前逐字相同）。
    ...(lineWire.set === null ? {} : { windowLines: lineWire.set }),
  });
  // 〔调用链·turn.post〕**时段收尾整理 ＋ 整理后信念链 ⇒ 挪出本轮的等待路径**
  //   病根（`docs/plan-call-chain.md`）：改前这两段排在 `return` 之前 ⇒ 跨时段那轮实测 `roundTrip=119971ms`，
  //   用户在等它跑完；而 ① pipeline ＋ ② 出话通常只有 10–20 秒。
  //   改法：这里**只判「该不该整理」并排期**（纯数据，不调模型、不读盘），出话／断面落盘／聊天记录做完就 return；
  //   真干活在**下一次 `/turn` 开跑前那一拍**（`enqueue('turn.post')` ⇒ 单独一次 `main.pump()`，
  //   由入口登记的 `turn.post` 模块跑 `postTurnWork`）。不引入第二套调度、不改队列语义（同时刻仍只有一个泵）。
  //   触发点不变：本轮时刻落在的时段键 与 **上一回合**（断面里最后一条窗口样本）不同 ⇒ 上一段已结束。
  const previousSample = windowHistoryBefore.at(-1);
  const closingDaypartKey = previousSample === undefined ? null : daypartKeyOf(previousSample.atEpochSeconds).key;
  const lastTurnAtMilliseconds = previousSample === undefined ? null : previousSample.atEpochSeconds * 1000;
  const nowDaypartKey = daypartKeyOf(feed.readings.atEpochSeconds).key;
  const postTurn: TurnPostPlan | null = closingDaypartKey === null || lastTurnAtMilliseconds === null || closingDaypartKey === nowDaypartKey
    ? null
    : ((): TurnPostPlan => {
      // 推动量＝本轮 s5 的推动量读数（`pushMerged ?? delta`；缺 ⇒ 只判表态／对方强情绪）。
      // **在本轮取**（只有本轮有 s5 读数），随载荷带走 ⇒ 整理那一拍不重算 s5。
      const s5Read = pipeline.result.readings['s5'];
      const s5Value = s5Read?.status === 'produced' ? s5Read.value as Record<string, unknown> : undefined;
      const pushOf = s5Value?.pushMerged ?? s5Value?.delta;
      const pushes = typeof pushOf === 'object' && pushOf !== null
        ? { self: pushOf as Readonly<Record<string, number>> }
        : { self: {} as Readonly<Record<string, number>> };
      return {
        kind: 'daypart-tidy' as const,
        scheduledAt: roundAt,
        // 宿主给的这一轮长度预算（秒），接到「下一拍」的现在上：原样的绝对截止时刻到下一拍已经过期。
        // **不新造数值**——长度就是宿主给的那一条（`deadlineEpochSeconds − roundAt`）。
        budgetSeconds: Math.max(1, deadlineEpochSeconds - roundAt),
        atEpochSeconds: feed.readings.atEpochSeconds,
        closingDaypartKey,
        nowDaypartKey,
        lastTurnAtMilliseconds,
        daypartTurns: windowHistoryBefore.filter((sample) => daypartKeyOf(sample.atEpochSeconds).key === closingDaypartKey).length,
        pushes,
        initParams: initParamsRead.params === null
          ? null
          : {
            affectionBase: initParamsRead.params.affectionBase,
            axes: initParamsRead.params.axes,
            ...(initParamsRead.params.axisValues === undefined ? {} : { axisValues: initParamsRead.params.axisValues }),
          },
        baseBefore: baseBeforeView,
      };
    })();
  // 〔R60·②〕**期待链：回合结束（原话这一腿）**——把她这一轮的话识别成期待（幂等：id 已存在就跳）。
  //   「刚说完就兑现」不会被同一轮记成满足（兑现只在**下一轮开始**判）⇒ 两阶段的形状不被压平。
  //   ⚠️ **摘要那一腿随整理一起挪到了下一拍**（`postTurnWork`）：本轮整理还没发生，摘要不存在；
  //   这里不假装「没有摘要」，也不留一条空记录。
  let expectationRecord: ExpectationRecordReading | null = null;
  try {
    if (!expectationCharterMode) {
      expectationRecord = recordExpectations({
        texts: reply.text.trim() === '' ? [] : [{ text: reply.text, source: '原话' as const }],
        at: expectationAt,
        // 〔B-38〕同一轮里「这个人」只有一份：人格轴取**本轮开始时**的断面（与回合开始那次判兑现同一份）。
        axes: expectationAxesOf(),
      });
    }
  } catch (error) {
    expectationGap = `${expectationGap === null ? '' : `${expectationGap}；`}期待链（回合结束）失败：${error instanceof Error ? error.message : String(error)}`;
  }
  const afterWithHistory: Snapshot = {
    ...clearDelivered(pipeline.after, delivery),
    character: { ...clearDelivered(pipeline.after, delivery).character, windowHistory: windowHistoryAfter.map((sample) => ({ roundIndex: sample.roundIndex, atEpochSeconds: sample.atEpochSeconds, values: { ...sample.values } })) },
  };
  // 〔R68／turn.post〕**成长与底色回写已随信念链挪到下一拍** ⇒ 这一轮不会成长：
  //   `affectionWrite` 恒 `null`（这一轮一个字都不写基座），成长轮那半条闸与回写搬进 `postTurnWork`
  //   （同一个 `applyBaseWriteback`／`writeBaseBack`／`assertBaseUnchanged`，不是第二套）。
  const affectionWrite: AffectionWriteBack | null = null;
  // 〔R62〕**两层分离的第二道闸（断面级）**：这一轮没成长 ⇒ 基线块一格都不许变
  //   （`character.affectionBase` 与 `initParams.affectionBase` 都比；当前值 `character.affection` 可以变）。
  assertSnapshotBaseUnchanged(baseBeforeView, baseBlocksOf(afterWithHistory as unknown as Record<string, unknown>), '回合末写盘前（抖动轮：基线一格不许变）');
  return {
    /* 〔用户体验改进计划〕**当时**的判行读数（不是事后重判）：从 pipeline 内存结果搬出来，
     * 供 `/turn` 出口的采集口原样记录。缺 ⇒ 不出现这一格。 */
    ...(() => {
      const s5 = (pipeline.result.readings as unknown as { s5?: { value?: Record<string, unknown> } }).s5?.value;
      if (s5 === undefined) return {};
      return { judged: { act: s5['judgedAct'], force: s5['judgedForce'], certainty: s5['judgedCertainty'], emotion: s5['actEmotion'], actJudgedBy: s5['actJudgedBy'] } };
    })(),
    // `w-deliver`：本轮到此时应送达的那批——**与 CLI 打印同形**（`{at, text, memoryId}` 数组，按 `at` 升序）。
    pendingEvents: delivery.pendingEvents,
    pendingEventsNote: delivery.note,
    snapshot: afterWithHistory,
    // 〔R68〕**基座写回交给持久层**：这一格非空 ⇒ `postTurn` 在断面落盘之后把它写进顶层 `initParams.affectionBase`
    //   （既有块＋既有原子写 `writeInitParams`；写后逐位回读）。抖动轮／没升核 ⇒ `null`（一个字不写）。
    initParamsBase: affectionWrite,
    // 〔R109〕13 轴回写交给持久层（与底色同一轮、同一个 `initParams` 块；抖动轮 ⇒ 这一格是 `null`）。
    // 〔turn.post〕成长挪到下一拍 ⇒ 这一轮恒 `null`；真回写在 `postTurnWork` 里（同一个 `writeAxesBack`）。
    initParamsAxes: null,
    /** 〔turn.post〕本轮排给**后台泵**的整理（`null`＝不在时段边界上）；入口据此 `startBackgroundPostTurn`。 */
    postTurn,
    reply: { text: reply.text, refusal: reply.refusal, used: reply.used, gaps: reply.gaps },
    ...(refusalNotice === null ? {} : { refusalNotice }),
    // 〔R99〕连发：逐条呈现用的那一份（长度＝模型分的条数，≤`MULTI_MESSAGE_MAX`；空回复 ⇒ `[]`）。
    messages,

    // 这句话**谁出的**：默认＝新链（`runPipeline` 的读数 → 一次模型调用）；旧链只在 `body.legacyTurn` 下出。
    replySource: legacy === undefined ? 'pipeline:composeReplyFromReadings' : 'legacy:runTurn',
    // 〔memory-v2·R6〕思维链（只给落 `角色[分析]` 行用；空串＝没收到）。
    reasoningText,
    readings: {
      // 〔提示词分层·实验〕`PRODUCT_LAYERS_V1=1` 时的机读读数（flag 关 ⇒ 这一格不出现，响应形状与改前相同）。
      ...(promptLayersReading === null ? {} : { promptLayers: promptLayersReading }),
      feed: feed.readings,
      // 〔R50·②〕**窗口四量实读**（样本＝断面 `character.windowHistory`；四量逐维调 core 既有函数，
      //   判定线仍 `null` ⇒ 出得来的先给、出不来的点名「卡在哪根线」；没有任何样本时四量全 `undetermined`）。
      //   键名用 `windowStats`：旧链（`body.legacyTurn`）那块读数的键叫 `window`（形状不同），两者不抢同一格。
      windowStats: windowReadings,
      // 〔调用链·turn.post〕**时段收尾整理**：这一轮**只报「已排期」**（`null` ＝不在时段边界上，没东西可排）：
      //   真结果不在本轮（整理已挪到下一拍）——它在**下一次 `/turn`** 的 `readings.turnPost` 里，
      //   或直接从 `turn.post` 片区读（`app/runtime/cache/turn.post.json`）。读数不丢，只晚一拍。
      daypartTidy: postTurn === null ? null : {
        /** 机读口径：这一格现在是「排期」而不是「结果」。 */
        status: 'scheduled' as const,
        scheduled: true,
        closingDaypartKey: postTurn.closingDaypartKey,
        nowKey: postTurn.nowDaypartKey,
        daypartTurns: postTurn.daypartTurns,
        scheduledAt: postTurn.scheduledAt,
        why: '整理（时段收尾＋整理后信念链）不在本轮的等待路径上：已排给下一拍的 turn.post（同一条泵），'
          + '真结果在下一次 /turn 的 readings.turnPost 里（也落 turn.post 片区）。',
      },
      /**
       * 〔turn.post〕**上一拍排下的整理、这一拍跑完后到底是什么结果**（`null` ＝还没跑过／没排过）。
       * 直接从 `turn.post` 片区的最后一条搬回来（不重算）：`daypartTidy`（成／跳／败＋gap）＋
       * `creed`（信念链走到哪一步）＋ 三个写盘回执（断面标记／底色／13 轴）。
       */
      turnPost: (() => {
        const entries = readPartition(config.cacheRoot ?? MAIN_CACHE_ROOT, TURN_POST_PARTITION);
        const last = entries.at(-1);
        if (last === undefined) return null;
        return { seq: last.trace.seq, at: last.trace.at, trigger: last.trace.trigger, owner: last.owner, data: last.data };
      })(),
      // 〔R62〕**四根线（四个函数）与「窗口统计值」的读数**（都只报实读，不另算）：
      // - `windowLines`：四根线的自变量与值（承诺n／频率线／死区／落点逐维函数／轮数）＋常量件的状态
      //   （`团队构造·待分布校准`）；缺自变量 ⇒ `set:null` ＋ 点名缺哪一项；
      // - `windowStat`：窗口判定 ⇒ 逐感情维的「窗口统计值」（§9.3 偏移量腿的输入）＋ 每维方向与驱动维；
      //   没有一维同时成立两条件 ⇒ `stat:null` ＋ 原话（s7 只走回归腿）。
      windowLines: { set: lineWire.set === null ? null : lineWire.set.readings, reason: lineWire.reason, sources: lineWire.sources },
      // 〔R71·#39／R83〕**感情推动幅度表（行为推动腿）的读数**：从 s7 的段值里原样搬出来（不重算）——
      // 行为（七行为之一，直接是表的行键）／代表力度／力度换算／逐维幅度／档数／被 3 档上限钳住的维／表里无依据而不落值的维；
      // 没装表或本轮没走 act 档 ⇒ `applied:false` ＋ 原话（不拿 0 顶）。
      affectionImpulse: (() => {
        const s7Reading = pipeline.result.readings?.['s7'];
        const value = s7Reading === undefined || s7Reading.status !== 'produced' ? undefined : s7Reading.value as {
          readonly impulseLeg?: unknown;
          readonly step?: { readonly impulse?: unknown; readonly expectation?: unknown };
        } | undefined;
        const leg = value?.impulseLeg;
        const step = value?.step?.impulse;
        // 〔R87〕期待结账腿的读数（同一处搬，不重算）：`applied`／逐维位移／没发生的原话。
        const expectation = value?.step?.expectation;
        return {
          leg: leg ?? null,
          step: step ?? null,
          expectation: expectation ?? null,
          // 〔B-40〕档宽的两根轴（易感度／承诺）：`null` ⇒ 她的档宽算不出来（`axesWhy` 给原话；s7 的
          //   `impulse.stepWidthWhy` 会写「按中位人那一档」——**不是**把中位人冒充成她）。
          axes: impulseAxesLoad.axes,
          axesWhy: impulseAxesLoad.why,
          why: s7Reading === undefined || s7Reading.status !== 'produced'
            ? 's7 本轮没有产出 ⇒ 行为推动腿没有读数（点见 s7 的 missing）'
            : value?.impulseLeg === undefined
              ? 's7 的段值里没有 impulseLeg（本件以外的调用路径）'
              : null,
        };
      })(),
      // 〔R90〕**矩阵位移（情感 → 情绪推动）的读数**：从 s5 的段值里**原样搬出来**（不重算、不改写）——
      // 作用了 ⇒ `applied:true` ＋ 逐格读数（dim／S／端点 e／p／位移 d）；
      // 未作用 ⇒ `applied:false` ＋ `why`（原话点名未载／缺格／缺端点／读法维缺值，走的是客观位移）；
      // 本段没跑（没给 `actFeel`／认知层接管／状态缺项）⇒ `applied:false` ＋ `why` 说清是哪一种。
      feelMatrix: (() => {
        const s5Reading = pipeline.result.readings?.['s5'];
        const value = s5Reading === undefined || s5Reading.status !== 'produced' ? undefined : s5Reading.value as { readonly feelMatrix?: unknown; readonly feelMatrixNotRun?: unknown; readonly feelNotRun?: unknown } | undefined;
        if (value?.feelMatrix !== undefined && typeof value.feelMatrix === 'object' && value.feelMatrix !== null) {
          return { applied: true, ...(value.feelMatrix as Record<string, unknown>), why: null };
        }
        return {
          applied: false,
          why: typeof value?.feelMatrixNotRun === 'string'
            ? value.feelMatrixNotRun
            : s5Reading === undefined || s5Reading.status !== 'produced'
              ? 's5 本轮没有产出 ⇒ 感受层（含矩阵位移）没有读数（点见 s5 的 missing）'
              : typeof value?.feelNotRun === 'string'
                ? `感受这一段本轮没跑：${value.feelNotRun}`
                : 's5 的段值里没有 feelMatrix／feelMatrixNotRun（本件以外的调用路径）',
        };
      })(),
      windowStat: {
        stat: windowStatWire.stat,        perDim: windowStatWire.reading === null ? null : windowStatWire.reading.perDim,
        note: windowStatWire.reading === null ? null : windowStatWire.reading.note,
        reason: windowStatWire.reason,
        /** 判定所依据的那一段窗口（回合开始时，不含本轮）。 */
        basedOn: { samples: windowBeforeReadings.storedSamples, verdicts: windowBeforeReadings.verdicts === null ? null : windowBeforeReadings.verdicts.map((row) => ({ dim: row.dim, sustainedHigh: row.sustainedHigh, unsoothed: row.unsoothed, pushed: row.pushed })) },
      },
      // 〔R110·B-37／E-1〕**沉淀腿的读数**（原样交 `sediment-wire` 的实读，不重算）：
      // - `settle`：六维落点偏移（`null`＝这一轮没有输入 ⇒ s7 目标仍是 `base`）；`skipped` 逐条点名缺什么；
      // - `nowMs`：本轮 `roundAt`（毫秒）：核对「窗口末端用的是哪个现在」；
      // - `windowDays`／`included`／`excluded`：窗口天数（数据件）与进出窗口的逐轮读数（排除理由原文）；
      // - `occupancy`／`shares`／`dev`／`weightedDev`／`endpoints`：②③④⑥ 的中间量（便于逐格对上）；
      // - `empty`：窗口里一格占用都没有 ⇒ settle 全 0 是**算出来的**（不是补 0）。
      sediment: {
        settle: sedimentWire.settle,
        skipped: [...sedimentWire.skipped],
        nowMs: sedimentWire.nowMs,
        windowDays: sedimentWire.windowDays,
        windowSamples: sedimentWire.windowSamples,
        included: sedimentWire.included,
        excluded: sedimentWire.excluded.map((row) => ({ ...row })),
        empty: sedimentWire.empty,
        occupancy: sedimentWire.occupancy,
        shares: sedimentWire.shares,
        dev: sedimentWire.dev,
        weightedDev: sedimentWire.weightedDev,
        endpoints: sedimentWire.endpoints === null ? null : Object.fromEntries(Object.entries(sedimentWire.endpoints).map(([dim, row]) => [dim, { value: row.value, act: row.act, cell: row.cell, why: row.why }])),
        sources: { ...sedimentWire.sources },
      },
      // 〔R60〕**两条缺口链的读数**（都只报事实，不另算）：
      // - `creed`：信念链**这一轮不跑**（它同属整理链，一起挪到下一拍）；本轮只报「已排期」，
      //   真结果（走到哪一步／立住／落选／升核心／成长的原文＋底色回写）在**下一次 `/turn`** 的
      //   `readings.turnPost.data.creed` 里；
      // - `expectation`：回合开始的兑现判定 ＋ 渴望读数（三态；`missing`＝无可算输入，不是 0）＋ 回合结束新记的期待。
      // 〔creed.post·拆链〕**信念链是独立后台任务**：整理那一拍只把待处理的桩登记进
      //   `state/creed-pending.json`，信念链由 `creed.post` 的后台拍跑（每拍最多 1 个桩）。
      //   这里如实报「本轮不跑信念链」；走到哪一步看下一列 `creedProgress` 与 creed.post 片区。
      creed: postTurn === null
        ? { ran: false, scheduled: false, gap: null, why: '本轮不在时段边界上 ⇒ 没有整理、也没有信念链待处理登记' }
        : {
          ran: false,
          scheduled: true,
          gap: null,
          why: '信念链已拆成独立后台任务 creed.post：整理那一拍只登记待处理的桩（不调信念模型），'
            + '后台每拍取最多 1 个桩跑完整链；真结果在 creed.post 片区与 app/runtime/readings/creed-induction.jsonl。',
        },
      /**
       * 〔creed.post〕**信念链的进度一格**：`{pegs, done, pending}` —— 登记过的桩数／已跑完的／还没跑的。
       * 数据只从 `state/creed-pending.json` 读（那一格是唯一的进度事实源），**不写进提示词**、不新增路由。
       */
      creedProgress: (() => {
        try {
          return { ...creedPendingProgress(readCreedPending()) };
        } catch (error) {
          return {
            pegs: 0,
            done: 0,
            pending: 0,
            gap: `信念链标记读不动（不当作没有待处理）：${error instanceof Error ? error.message : String(error)}`,
          };
        }
      })(),
      expectation: {
        advance: expectationAdvance === null ? null : {
          fulfilled: expectationAdvance.fulfilled,
          missed: expectationAdvance.missed,
          pending: expectationAdvance.pending,
          records: expectationAdvance.records,
          longing: {
            status: expectationAdvance.longing.status,
            value: expectationAdvance.longing.value,
            phase: expectationAdvance.longing.phase,
            samples: expectationAdvance.longing.samples,
            satisfiedRatio: expectationAdvance.longing.satisfiedRatio,
            satisfiedStreak: expectationAdvance.longing.satisfiedStreak,
            missedStreak: expectationAdvance.longing.missedStreak,
            why: expectationAdvance.longing.why,
          },
          driverValues: expectationAdvance.driverValues,
          // 〔R87〕**结账 ⇒ 信任**的读数：逐条贡献＋位移＋账本自留统计＋原话理由＋写进心云的那一笔。
          trust: {
            applied: expectationAdvance.trust.applied,
            delta: expectationAdvance.trust.delta,
            reason: expectationAdvance.trust.why,
            items: expectationAdvance.trust.items.map((item) => ({ id: item.id, what: item.what, kind: item.kind, weight: item.weight, state: item.state, contribution: item.contribution })),
            stats: expectationAdvance.trust.stats,
          },
          trustDelta: expectationAdvance.trustDelta,
          memory: expectationAdvance.memory,
          readingsFile: expectationAdvance.readingsFile,
        },
        promise: expectationPromise === null ? null : {
          created: expectationPromise.created.map((record) => ({ id: record.id, what: record.what, dueAt: record.dueAt, kind: record.kind, weight: record.weight, hits: record.hits })),
          skipped: expectationPromise.skipped,
          records: expectationPromise.records,
          readingsFile: expectationPromise.readingsFile,
        },
        record: expectationRecord === null ? null : {
          created: expectationRecord.created.map((record) => ({ id: record.id, what: record.what, dueAt: record.dueAt, source: record.source, kind: record.kind, weight: record.weight, hits: record.hits })),
          skipped: expectationRecord.skipped,
          promoted: expectationRecord.promoted,
          records: expectationRecord.records,
          readingsFile: expectationRecord.readingsFile,
        },
        gap: expectationGap,
      },
      /**
       * 〔memory-v2 覆盖版·R14／R15／R13〕**出话前那一段的记忆装配读数**（涌现 → 再记忆 → 记次数）。
       * 展示层（提示词里怎么摆）不归本单 ⇒ 这里只报读数：三定位各几条／再记忆有没有追加／记了几条被回忆。
       */
      memoryV2Emergence: memoryV2Emergence === null
        ? { ran: false, gap: memoryV2EmergenceGap }
        : {
          ran: true,
          gap: memoryV2EmergenceGap,
          threshold: memoryV2Emergence.emergence.threshold,
          counts: { ...memoryV2Emergence.emergence.counts },
          hits: memoryV2Emergence.emergence.hits.map((hit) => ({
            kind: hit.kind,
            entryRef: hit.entryRef,
            similarity: hit.similarity,
            peg: hit.peg,
            recallCount: hit.recallCount,
            chainRefs: hit.chainRefs,
          })),
          droppedByBudget: memoryV2Emergence.emergence.droppedByBudget,
          rememberAgain: memoryV2Emergence.rememberAgain === null ? null : { ...memoryV2Emergence.rememberAgain },
          recallHits: memoryV2Emergence.recallHits,
          linkFile: memoryV2Emergence.linkFile,
          gaps: memoryV2Emergence.gaps,
        },
      // 〔R50·①〕**初始化参数接线读数**（读得到才给）：告诉读数方这一轮用了哪一份、缺什么。
      initParams: {
        path: 'initParams（断面顶层；R50）',
        present: initParamsRead.params !== null,
        reason: initParamsRead.reason,
        wired: initParamsRead.params === null ? [] : ['deps.dynamicsParams（P1/P2 轴位＋静息十维）', 'deps.initProducts（静息十维＋感情基线六维）', 'deps.personaParams（增益的人格半边；R68）'],
        source: initParamsRead.params === null ? null : initParamsRead.params.source,
      },
      // 〔R68〕**人格半边供给读数**：供上了哪几项 `per_*`、哪几项缺（缺项**不进** `params`，不拿中性值顶）。
      //   增益链那边的对照读数在 s5 的 `actPush.modulation`（`applied`／`skipped`）——两边合起来能验「同句不同人 ⇒ 不同推动量」。
      personaParams: {
        source: personaSupply.source,
        supplied: Object.keys(personaSupply.params),
        values: personaSupply.params,
        missing: personaSupply.missing,
      },
      // 新链出话用了哪几段读数／缺哪几段（缺即不出话，见 `core/reply.ts`）。
      // 〔R24〕**多两格只读读数**（不改判据、不改提示词）：表达层两段的原文与缺口。`core/reply.ts` 的
      // `expressionPrompt`／`expressionGap` 注释本来就写明「自验与 `/turn` 读数用」——这里是它落地的唯一一处；
      // OpenAI 兼容端点（`adapters/openai-api.ts`）靠它回交「这次用的是哪两段提示词」。
      reply: { refusal: reply.refusal, used: reply.used, gaps: reply.gaps, expressionPrompt: reply.expressionPrompt ?? '', expressionGap: reply.expressionGap ?? [] },
      // 〔R94〕**检索循环的读数**（两段编排的实况：她查了什么、命中／未命中、模型调用 1 或 2、降级原因、
      // 每段提示词的 sha／字数）。不接循环（没给 `config.retrievalLoop`）⇒ `null`（不摆空对象）。
      retrievalLoop: config.retrievalLoop === undefined || reply.retrieval === undefined
        ? null
        : {
          ...reply.retrieval,
          library: {
            file: retrievalMemo?.file ?? null,
            entries: retrievalLibrary === null ? 0 : retrievalLibrary.entries.length,
            note: retrievalLibrary === null ? '未接检索循环' : retrievalLibrary.sourceNote,
            gaps: retrievalLibrary === null ? [] : retrievalLibrary.gaps,
          },
          /** 轮档（R93 的唯一出处；本轮那一笔）。 */
          record: retrievalArchive === null ? null : retrievalArchive.latest(),
        },
      // 〔R57〕称呼的取数读数（四样各从哪来、候选怎么标、「／」外的缺口）：只读，不改提示词。
      addressFrame: { notes: addressFrameNotes },
      // `U5` 段读数：有产几段／缺哪几段／每段缺什么（下游读得到＝同一份 `readings` 逐段回交）。
      pipeline: pipelineReading(pipeline.result),
      // 〔DECISIONS #81〕`readings.selfAct` 已随自我行为那一路删除（工作块摘出）。
      // **H12·W**：回合末写入（新系统）的读数——只报**事实**（加了哪几句／库里现在多少条）；
      // 判据仍是**文件系统**读数（mtime／`store.details` 计数），本块不是判据（核验方自读文件，不看这块）。
      subconscious: {
        stateFile: turnEndWrite.stateFile,
        now: turnEndWrite.now,
        added: turnEndWrite.added.map((item) => ({ speaker: item.speaker, sentenceId: item.sentenceId })),
        skipped: turnEndWrite.skipped.length,
        detailCount: turnEndWrite.detailCount,
        senseGroupCount: turnEndWrite.senseGroupCount,
        pointCount: turnEndWrite.pointCount,
        firstWrite: pipeline.result.subconscious === undefined ? null : {
          now: pipeline.result.subconscious.now,
          added: pipeline.result.subconscious.added.length,
          detailCount: pipeline.result.subconscious.detailCount,
        },
      },
      // `snap-wire`：这一轮读的断面与写回的断面（`app/runtime/snapshot.json`；四消费者读同一份）。
      snapshot: {
        file: pipeline.write.path,
        turn: { before: pipeline.before.turn, after: pipeline.after.turn },
        at: pipeline.after.at === null ? null : pipeline.after.at.epochSeconds,
        gaps: pipeline.after.gaps,
      },
      // 旧链的注入断面读数只在 `body.legacyTurn` 下才有（默认路径不跑旧链）。
      ...(legacy === undefined ? {} : {
        sections: Object.keys((legacy.injection as unknown as { sections: Record<string, unknown> }).sections),
        world: legacy.world === undefined ? null : { nature: legacy.world.nature, civ: legacy.world.civ, weather: legacy.world.weather, daypart: legacy.world.daypart, section: legacy.world.section },
        window: legacy.window === undefined ? null : { samples: legacy.window.samples.length, stats: legacy.window.stats.status, effects: legacy.window.effects.status, helplessness: legacy.window.helplessness.status },
      }),
    },
  };
}

/**
 * 〔R99〕**重发回放**：缓存条目里带了 `messages` 就原样回放；R99 之前落的旧条目没有这一格
 * ⇒ 按同一规则（`core/multi-message.ts:splitMessages`）从 `reply.text` 拆一次，**不另造条数**。
 */
function replayMessagesOf(previous: TurnBundleData): readonly string[] {
  const raw = (previous as unknown as { readonly messages?: unknown }).messages;
  if (Array.isArray(raw)) return Object.freeze(raw.filter((item): item is string => typeof item === 'string'));
  return splitMessages(previous.reply.text, MULTI_MESSAGE_MAX);
}

/**
 * 〔双泵·单写者〕**读后台边界件**（`state/tidy-boundary.json`）。
 *
 * - 文件不在 ⇒ `null`（一次都没整理过，**不是错误**）；
 * - 有文件但形状坏（`schema` 不符／字段类型不对）⇒ **抛**（坏块不静默当「没有边界」）。
 *
 * 谁写谁读：后台泵写（`postTurnWork` 末尾，经 `main.io.writeText('state', …)`）；
 * 前台 `/turn` 每轮开头读一次，并进那一轮**唯一一次** snapshot 写。
 */
function readTidyBoundaryFile(file: string): TidyBoundaryRecord | null {
  if (!existsSync(file)) return null;
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`[turn.post] 边界件坏 JSON（${file}）：${(error as Error).message}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`[turn.post] 边界件不是 JSON 对象（${file}）：${JSON.stringify(parsed)}`);
  }
  const record = parsed as Record<string, unknown>;
  if (record['schema'] !== TIDY_BOUNDARY_SCHEMA) {
    throw new Error(`[turn.post] 边界件 schema 不对（${file}）：${JSON.stringify(record['schema'])}（应为 ${TIDY_BOUNDARY_SCHEMA}）`);
  }
  const at = record['at'];
  const atEpochSeconds = record['atEpochSeconds'];
  const daypartKey = record['daypartKey'];
  const gap = record['gap'];
  const patch = record['patch'];
  if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`[turn.post] 边界件 at 不是有限数（${file}）：${JSON.stringify(at)}`);
  if (typeof atEpochSeconds !== 'number' || !Number.isFinite(atEpochSeconds)) throw new Error(`[turn.post] 边界件 atEpochSeconds 不是有限数（${file}）：${JSON.stringify(atEpochSeconds)}`);
  if (typeof daypartKey !== 'string') throw new Error(`[turn.post] 边界件 daypartKey 不是字符串（${file}）：${JSON.stringify(daypartKey)}`);
  if (gap !== null && typeof gap !== 'string') throw new Error(`[turn.post] 边界件 gap 不是字符串也不是 null（${file}）：${JSON.stringify(gap)}`);
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) throw new Error(`[turn.post] 边界件 patch 不是对象（${file}）：${JSON.stringify(patch)}`);
  return Object.freeze({
    schema: TIDY_BOUNDARY_SCHEMA,
    at,
    atEpochSeconds,
    daypartKey,
    gap: gap === null ? null : gap,
    patch: patch as Record<string, unknown>,
  });
}

/** 深合并（对象递归、其余整段替换；`undefined` 跳过）——只用于边界件的补丁累积。 */
function deepPatchMerge(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const old = merged[key];
    const bothObjects = typeof value === 'object' && value !== null && !Array.isArray(value)
      && typeof old === 'object' && old !== null && !Array.isArray(old);
    merged[key] = bothObjects
      ? deepPatchMerge(old as Record<string, unknown>, value as Record<string, unknown>)
      : value;
  }
  return merged;
}

/**
 * 〔双泵·单写者〕**前台把后台的补丁并进本轮断面对象**（在**那唯一一次** `writeSnapshot` 之前）。
 *
 * 只并 `character` 那几格（`lastTidyAt`／`lastTidyGap`／`affectionBase`）——它们都是 `writeSnapshot` 的
 * `ordered()` 会搬的键；`initParams` 补丁走它自己的写口（见 `turnHandler` 里那一行）。
 */
function withTidyBoundary(snapshot: Snapshot, boundary: TidyBoundaryRecord | null): { readonly snapshot: Snapshot; readonly applied: readonly string[] } {
  if (boundary === null) return { snapshot, applied: [] };
  const characterPatch = boundary.patch['character'];
  if (typeof characterPatch !== 'object' || characterPatch === null || Array.isArray(characterPatch)) {
    return { snapshot, applied: [] };
  }
  const patch = characterPatch as Record<string, unknown>;
  const character = snapshot.character as unknown as Record<string, unknown>;
  const applied: string[] = [];
  // **只进不退**：后台的边界／缺口**不比断面现有的更新**就不并（`writeSnapshot` 是合并写 ⇒
  // 不并这一格 = 盘上旧值原样保留）。这样「前台这一轮已经带着更新的边界」时不会被后台的旧值盖回去。
  const newer = (key: string, atOf: (raw: unknown) => number | null): boolean => {
    if (patch[key] === undefined) return false;
    const incomingAt = atOf(patch[key]);
    const currentAt = atOf(character[key]);
    if (incomingAt === null) return false;
    return currentAt === null || incomingAt >= currentAt;
  };
  const atOfStamp = (raw: unknown): number | null => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    const at = (raw as Record<string, unknown>)['at'];
    return typeof at === 'number' && Number.isFinite(at) ? at : null;
  };
  const next: Record<string, unknown> = { ...character };
  // `lastTidyAt`（边界）与 `lastTidyGap`（缺口）都按 `at` 比：只在「进来的一份不旧」时并。
  if (newer('lastTidyAt', atOfStamp)) { next['lastTidyAt'] = patch['lastTidyAt']; applied.push('lastTidyAt'); }
  // `lastTidyGap` 可能是显式 `null`（整理成功 ⇒ 缺口消掉）：`null` 恒并（它没有 `at` 可比）。
  if (patch['lastTidyGap'] === null) { next['lastTidyGap'] = null; applied.push('lastTidyGap'); }
  else if (newer('lastTidyGap', atOfStamp)) { next['lastTidyGap'] = patch['lastTidyGap']; applied.push('lastTidyGap'); }
  if (applied.length === 0) return { snapshot, applied: [] };
  return {
    snapshot: { ...snapshot, character: next as Snapshot['character'] },
    applied,
  };
}

/**
 * 〔creed.post〕**整理这一拍只置标记**：把「本次整理动到过的桩」登记进 `state/creed-pending.json`。
 *
 * ## 为什么是标记而不是直接跑
 * 信念链（①②③④⑤⑥）一轮要几次模型调用；跟整理挤在同一拍里 ⇒ 一拍有多长全看信念链。
 * 现在整理只写这份标记（纯数据、不调模型），信念链交给独立后台任务 `creed.post`（{@link creedTick}）。
 *
 * ## 标记怎么写（幂等）
 * - 上一拍**还没跑完**的桩原样保留（它们的输入在标记里，不能凭空重造）；
 * - 本次登记到的桩**覆盖**同名旧项（用这一拍最新的 `pushes`／`initParams`／`baseBefore`）；
 * - `pegs` 是累计登记过的桩（去重、保序），`done` 是已跑完的，`pending` 是还没跑的。
 *
 * @throws 标记件坏形状（`readCreedPending` 抛）⇒ 抛给调用方（不静默覆盖一份读不动的标记）
 */
function registerCreedPending(input: {
  readonly plan: TurnPostPlan;
  /** 这一拍的时刻（epoch 毫秒）。 */
  readonly at: number;
  /** 本次整理动到的桩（可为空：空 ⇒ 不写标记，只记一行读数）。 */
  readonly pegs: readonly string[];
  readonly write: (text: string) => { readonly chars: number };
  readonly log: (line: string) => void;
}): { readonly registered: readonly string[]; readonly pending: number; readonly chars: number } {
  const fresh = [...new Set(input.pegs)];
  const previous = readCreedPending();
  if (fresh.length === 0) {
    input.log('[creed.post] 本次整理没有动到桩 ⇒ 不置标记（信念链这一轮没有待处理的桩）');
    return { registered: [], pending: previous === null ? 0 : previous.pending.length, chars: 0 };
  }
  const kept = (previous === null ? [] : previous.pending).filter((item) => !fresh.includes(item.peg));
  const added: CreedPendingItem[] = fresh.map((peg) => Object.freeze({
    peg,
    at: input.at,
    // 宿主给那一轮的预算随标记带走：creed 拍把它接到**自己那一拍**的现在上（原样绝对时刻早过期）。
    budgetSeconds: input.plan.budgetSeconds,
    pushes: input.plan.pushes as unknown as Record<string, unknown>,
    initParams: input.plan.initParams as unknown as Record<string, unknown> | null,
    baseBefore: input.plan.baseBefore as unknown as Record<string, unknown> | null,
  }));
  const pending = [...kept, ...added];
  const record: CreedPendingRecord = Object.freeze({
    schema: CREED_PENDING_SCHEMA,
    at: input.at,
    pegs: [...new Set([...(previous === null ? [] : previous.pegs), ...fresh])],
    done: previous === null ? [] : previous.done,
    pending,
    gap: previous === null ? null : previous.gap,
  });
  const written = input.write(`${JSON.stringify(record, null, 2)}\n`);
  input.log(`[creed.post] 已置标记 ${CREED_PENDING_FILE}：登记 ${String(fresh.length)} 个桩（${fresh.join('／')}）；`
    + `待处理共 ${String(pending.length)} 个；chars=${String(written.chars)}`
    + '（信念链不在这拍跑：交给独立后台任务 creed.post，每拍最多 1 个桩）');
  return { registered: fresh, pending: pending.length, chars: written.chars };
}

/**
 * 〔turn.post〕**「回合之后」那一拍：原来排在 `/turn` `return` 之前的 ③④ 两段，原样搬到这里跑。**
 *
 * ## 搬了什么（一行算式都没改）
 * - ③ 时段收尾整理：仍调 `closeDaypartOnBoundary`（它内部是 `closeDaypartAndPersist` → `tidyDaypartSegments`，
 *   两条链的逻辑行一个字没动）；区别只有两处：
 *   ① `now` 用**这一拍**的时刻（`context.now`＝main 的 `roundAt`），不再是上一轮的入口钟；
 *   ② 〔双泵·v2〕`persist:false` ⇒ **边界标记／缺口不再写断面**：本函数把它们收进
 *   `state/tidy-boundary.json`（`ports.writeTidyBoundary`，仍走 `main.io`）。
 * - ④ 信念链：**已拆成独立后台任务 `creed.post`**（〔拆链〕）。本函数只把「本次整理动到的桩」登记进
 *   `state/creed-pending.json`（纯数据，不调信念模型）；完整链（①②③④⑤⑥）由 `creedTick` 每拍跑 1 个桩。
 * - 底色／13 轴回写：仍用 `applyBaseWriteback`／`writeBaseBack`／`writeAxesBack`，写前仍过
 *   `assertSnapshotBaseUnchanged` ＋ `assertBaseUnchanged` 那两道闸（R68／R109 的同一套，不是第二套）。
 * - 期待链的**摘要那一腿**：跟着摘要一起搬过来（摘要这一拍才存在）；原话那一腿仍在 `/turn` 里。
 *
 * ## 〔双泵·单写者〕为什么后台一个字都不写断面
 * 断面只有前台一个写者（`docs/plan-call-chain.md` v2 §2.2 第 3 条）。原来后台经 `writeSnapshot` 改断面，
 * 现在改成「记进边界件、由前台并进下一轮那一次 snapshot 写」：
 * - `character.lastTidyAt`／`lastTidyGap`（边界与缺口）⇒ 边界件 `patch.character`；
 * - `initParams`（成长那轮的新基座／13 轴当前值）⇒ 边界件 `patch.initParams`，前台用
 *   `writeInitParams` 并在同一轮（**紧接断面写之后、前台自己那两条回写之前**）落盘。
 * ⚠️ **仍留在后台的一处如实登记**：`writeBaseBack`／`writeAxesBack` 写的是断面文件的
 * `initParams` 块（`core/init/init-params.ts:writeInitParams` 的原子写），**不是** `writeSnapshot` 这条写口；
 * 它们与前台 `/turn` 用的是同一套（R68／R109 的闸不变），本单不改这条口径。
 *
 * ## 幂等与失败（照旧）
 * - 同一时段重复跑 ⇒ 先读边界件：`daypartKey` 相等即跳过（`skipped`，一次模型调用都不发）；
 *   `closeDaypartOnBoundary` 自己那道（断面 `character.lastTidyAt.daypartKey`）照旧跑，两闸独立；
 * - 整理抛错 ⇒ 边界件落 `gap`（`时段收尾失败：<原因>`）＋ 补丁 `character.lastTidyGap`，
 *   **标记不动**，未整理段原样留着；
 * - 本函数的错误**不吞**：抛出去由 main 折成 `stopped='error'`，后台泵把 `postError` 记进日志。
 *
 * ## 阶段反馈
 * `markTurnPhase('tidying', …, 'post')` ⇒ 页面上她「在整理记忆」（页面显示逻辑不变）；
 * 跑完**只在阶段仍属于后台时**回到 `idle`（前台若已经开跑，不抢它的阶段）。
 */
async function postTurnWork(
  config: UiWriteApiConfig,
  plan: TurnPostPlan,
  context: { readonly now: number; readonly ports: SignalModulePorts },
): Promise<Record<string, unknown>> {
  const startedAt = Date.now();
  const log = config.log ?? defaultSignalLog;
  const snapshotFile = config.snapshotPath ?? SNAPSHOT_FILE;
  const nowSeconds = context.now;
  const at = Math.floor(nowSeconds * 1000);
  // 〔双泵·并发闸〕后台整理这一段是 `source:'post'`：前台一有调用就让位（闸见 `ui-api-wired.ts`）。
  const postLlm = gatedLlm(config.llm, 'post', log);
  // 〔双泵·单写者〕后台的断面补丁（收完整件后一次写进边界件；不写断面）。
  const patch: { character: Record<string, unknown>; initParams: Record<string, unknown> } = { character: {}, initParams: {} };
  const previousBoundary = readTidyBoundaryFile(TIDY_BOUNDARY_FILE);
  // 这一拍的模型预算＝宿主给那一轮的长度（`TurnPostPlan.budgetSeconds`）。
  // 〔2026-11-29〕**不再整段共用一个绝对截止时刻**：整理要连打十来枪，共用一个时钟 ⇒ 打到一半就
  //   `deadline-exceeded(发起前即已过期)`（实测 #8…#17 连报 10 次，摘要没写成还把库写空）。
  //   现在每一次模型调用各自从“发起的那一刻”起算（`perCallSeconds`），单枪超时只废那一枪。
  const perCallSeconds = Math.max(60, Math.min(120, plan.budgetSeconds));
  // 〔双泵·阶段〕**来源标 `post`**：页面据此显示「她在整理记忆」，且不会把前台那一轮标成整理。
  markTurnPhase('tidying', nowSeconds, 'post');
  emitToolBlockAndRecord({ tool: 'memory.tidy', status: 'started', atEpochSeconds: nowSeconds, log });
  log(`[turn.post] 起：收尾时段=${plan.closingDaypartKey}（上一轮 at=${String(plan.lastTurnAtMilliseconds)}ms／${String(plan.daypartTurns)} 轮；`
    + `本轮已在 ${plan.nowDaypartKey}；预算=${String(plan.budgetSeconds)}s）`);
  // 幂等（第一道闸，读的是**后台自己的**边界件，不读断面）：同一时段已经整理过 ⇒ 一次模型调用都不发。
  const alreadyTidied = previousBoundary !== null && previousBoundary.daypartKey === plan.closingDaypartKey;
  // ── ③ 时段收尾整理（这一步会调模型） ────────────────────────────────────────────────
  let daypartTidy: DaypartTidyWireReading;
  try {
    if (alreadyTidied) {
      const skipped = `同一时段已整理（后台边界件 daypartKey=${String(previousBoundary?.daypartKey)}）⇒ 跳过，不重复整理`;
      log(`[turn.post] 不整理：${skipped}`);
      daypartTidy = Object.freeze({
        called: false, skipped, nowKey: plan.nowDaypartKey, boundaryBefore: boundaryOfSnapshot(snapshotFile),
        chain: null, tidied: false, markerAt: null, gap: null, patch: null,
      });
    } else {
      const event = eventsFromTurnRecords('app/runtime/turns', plan.closingDaypartKey);
      if (event === null) {
        // 上一段在回合档里一句都没有 ⇒ 没有可整理的东西（记缺口，不假装整理过）。
        const gap = `时段收尾失败：上一段（${plan.closingDaypartKey}）在回合档 app/runtime/turns 里没有回合（无可整理的事件）`;
        log(`[turn.post] ${gap}`);
        daypartTidy = Object.freeze({
          called: false, skipped: gap, nowKey: plan.nowDaypartKey, boundaryBefore: boundaryOfSnapshot(snapshotFile),
          chain: null, tidied: false, markerAt: null, gap,
          patch: { character: { lastTidyGap: { at, gap } } },
        });
      } else {
        const { body } = loadTidyPromptBody();
        const pegs = loadTidyPegTable();
        const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));
        // 模型口＝本入口同一个 `Llm` 端口（闸包在外面，`source:'post'`；截止时刻＝这一拍的现在 ＋ 宿主给的同一段预算）。
        const askModel = async (request: TidyAskModelRequest): Promise<string> => postLlm.complete({
          system: request.prompt,
          messages: [{ role: 'user', content: request.prompt }],
          // 〔2026-11-29〕**每次调用各自起算**（见上面 `perCallSeconds` 的注释）。
          deadline: { __kind: 'timestamp' as const, epochSeconds: Math.floor(Date.now() / 1000) + perCallSeconds },
        });
        daypartTidy = await closeDaypartOnBoundary({
          snapshotPath: snapshotFile,
          now: at,
          lastTurnAt: plan.lastTurnAtMilliseconds,
          daypartTurns: plan.daypartTurns,
          closingDaypartKey: plan.closingDaypartKey,
          events: [event],
          askModel,
          posOf,
          promptBody: body,
          pegs,
          // 〔双泵·单写者〕`persist:false` ⇒ 标记／缺口**不写断面**，只回 `patch`；本函数把它们收进边界件，
          // 由前台下一轮并进那一轮唯一一次 snapshot 写（断面只有前台一个写者）。
          persist: false,
        });
      }
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const gap = `时段收尾失败：${reason}`;
    log(`[turn.post] ${gap}`);
    daypartTidy = Object.freeze({
      called: false, skipped: gap, nowKey: plan.nowDaypartKey, boundaryBefore: boundaryOfSnapshot(snapshotFile),
      chain: null, tidied: false, markerAt: null, gap,
      patch: { character: { lastTidyGap: { at, gap } } },
    });
  }
  // 〔双泵·单写者〕整理这一段要落进断面的东西，**只收进补丁**（不写断面）：
  // - 成功 ⇒ 标记 ＋ 缺口清空（`lastTidyAt` 前进、`lastTidyGap: null`）；
  // - 失败／无内容 ⇒ 缺口（标记不动：未整理段原样留到下一时段）。
  const tidyPatch = daypartTidy.patch;
  if (tidyPatch !== null) {
    const tidyCharacter = tidyPatch['character'];
    if (typeof tidyCharacter === 'object' && tidyCharacter !== null) Object.assign(patch.character, tidyCharacter as Record<string, unknown>);
    const tidyInitParams = tidyPatch['initParams'];
    if (typeof tidyInitParams === 'object' && tidyInitParams !== null) Object.assign(patch.initParams, tidyInitParams as Record<string, unknown>);
  }
  log(`[turn-timing] tidy=${String(Date.now() - startedAt)}ms（turn.post：整理 closing=${plan.closingDaypartKey}`
    + ` called=${String(daypartTidy.called)} tidied=${String(daypartTidy.tidied)} markerAt=${String(daypartTidy.markerAt)}${daypartTidy.gap === null ? '' : ` gap=${daypartTidy.gap}`}）`);
  // 整理这一段结束（成或败）⇒ **只在阶段仍属后台时**回到空闲（前台若已开跑，不抢它的阶段）。
  if (currentTurnPhase().source === 'post') markTurnPhase('idle', nowSeconds, 'post');
  // ── ④ 信念链：**不在这拍跑**（〔拆链〕整理只做整理） ─────────────────────────────────
  //   改前：整理成之后紧接着 `runCreedInduction`（①②③④⑤⑥ 一口气跑完）⇒ 这一拍有多长全看信念链。
  //   现在：凡「本次整理动到过、且新条目落在本段」的桩，**登记进 `state/creed-pending.json`**（只置标记，
  //   不调模型）；信念链是独立后台任务 `creed.post`（`creedTick`）：每拍读标记、取**最多 1 个桩**跑完整链，
  //   跑完把该桩从 `pending` 挪进 `done`。待处理为空 ⇒ creed 拍什么都不做（不发模型请求）。
  let creedPending: { readonly registered: readonly string[]; readonly pending: number; readonly chars: number } | null = null;
  let creedGap: string | null = null;
  const tidyChain = daypartTidy.chain;
  // 〔cutover〕charter 模式下旧 creed 链停写：信念由 `charter.memory-belief` 负责，不再置 creed 标记。
  const memoryCharter = memoryWriteCharterEnabled();
  if (!memoryCharter && daypartTidy.tidied && tidyChain !== null) {
    try {
      creedPending = registerCreedPending({
        plan,
        at,
        pegs: (tidyChain.persisted?.readBack.pegs ?? [])
          .filter((node) => node.entries.some((entry) => entry.segmentId === plan.closingDaypartKey))
          .map((node) => node.peg),
        write: (text) => context.ports.writeCreedPending(text),
        log,
      });
    } catch (error) {
      creedGap = `信念链标记没置上：${error instanceof Error ? error.message : String(error)}`;
      log(`[creed.post] ${creedGap}`);
    }
  }
  // ── 〔memory-v2 覆盖版·R3／R4／R5／R6／R7〕**整理之后的第二段**（本件是唯一接线点） ────────────
  //   挂桩写索引（R3；块一字不动）→ 期待段点（R6，整理者判「事件」）→ 信念门（R4，代码判）→
  //   汇总该桩全部条目（R5，模型）→ 闭合链随信念产出一并结账（R7）。
  //   失败只记读数（不吞整拍、不改边界标记）：这一段是**加**上去的，整理本身已经落完了。
  let memoryV2Tidy: MemoryV2TidyWireReading | null = null;
  let memoryV2Gap: string | null = null;
  if (daypartTidy.tidied && tidyChain !== null) {
    try {
      const readBackPegs = tidyChain.persisted?.readBack.pegs ?? [];
      const tidyPegs = readBackPegs
        .filter((node) => node.entries.some((entry) => entry.segmentId === plan.closingDaypartKey))
        .map((node) => ({
          peg: node.peg,
          topic: node.topic,
          entries: node.entries.map((entry) => ({ segmentId: entry.segmentId, sentences: entry.sentences })),
        }));
      if (memoryCharter) {
        // 〔B5b〕**三条独立链**：整理挂桩（`charter.daypart-tidy`）与期待（`charter.memory-expectation`）
        // 各自一本章程、各自一份台账，**互不读对方的产物**（期待连索引都不读）；两条都到终态后才跑
        // 信念（`charter.memory-belief`：继承 peg／ref／索引＋链 id／状态／段点 refs，细节回源块原文）。
        // - 装了常驻 runtime（`serve.ts` 的 charter 模式）⇒ 只入队、不 await（读数按各自台账落盘）；
        // - 没装（脚本／自检直调）⇒ 直跑一轮三条链，读数仍是原来那个形状（页面不受影响）。
        const deadlineEpochSeconds = Math.floor(Date.now() / 1000) + perCallSeconds;
        const runtime = residentCharterRuntime();
        if (runtime !== null) {
          // 〔B5c．N-4〕runId 不用进程内计数器（一重启就从 1 重来 ⇒ 同一秒重启会撞上盘上已经跑过的那一轮）：
          // 时刻 ＋ 台账最大号 ＋ 随机兜底，见 `charter-runtime.ts:uniqueCharterRunIdOf`。
          const roundId = uniqueCharterRunIdOf({
            prefix: 'tr',
            atEpochSeconds: nowSeconds,
            runsDir: runtime.statusOf().runsDir,
          });
          const round = runtime.enqueueTidyRound({
            roundId,
            seg: plan.closingDaypartKey,
            atEpochSeconds: nowSeconds,
            deadlineEpochSeconds,
            pegs: tidyPegs,
          });
          memoryV2Tidy = memoryTidyEnqueuedReadingOf({ seg: plan.closingDaypartKey, runIds: round.runIds });
          log(`[memory-v2] 三条链已入队（${roundId}）：挂桩 ${round.runIds.peg}／期待 ${round.runIds.expectation}；`
            + '信念等两条都到终态后入队');
        } else {
          const run = await runMemoryTidyThreeChains({
            // 〔B5c．N-4〕直跑这条路也自己给 roundId（同上：时间 ＋ 台账最大号 ＋ 随机，不碰进程内计数器）。
            roundId: uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: nowSeconds, runsDir: CHARTER_RUNS_DIR }),
            seg: plan.closingDaypartKey,
            atEpochSeconds: nowSeconds,
            deadlineEpochSeconds,
            pegs: tidyPegs,
            llm: postLlm,
            log,
          });
          memoryV2Tidy = memoryTidyReadingOf(run);
          const stopped = [
            ['挂桩', run.peg.outcome],
            ['期待', run.expectation.outcome],
            ['信念', run.belief.outcome],
          ].filter(([, outcome]) => (outcome as { readonly status: string }).status !== 'completed');
          if (stopped.length > 0) {
            memoryV2Gap = `三条链（${run.roundId}）有链没跑完：`
              + stopped.map(([name, outcome]) => {
                const stoppedOutcome = outcome as { readonly status: string; readonly stoppedAtStepId: string | null; readonly errorCode: string | null };
                return `${name as string} 停在 '${stoppedOutcome.stoppedAtStepId ?? '（未知）'}'（状态 ${stoppedOutcome.status}；`
                  + `错误码 ${stoppedOutcome.errorCode ?? '无'}）`;
              }).join('；')
              + ' ⇒ 读数来自已落盘的步骤';
            log(`[memory-v2] ${memoryV2Gap}`);
          }
        }
      } else {
        memoryV2Tidy = await memoryV2TidyWireOf({
          seg: plan.closingDaypartKey,
          at: nowSeconds,
          llm: postLlm,
          deadline: { __kind: 'timestamp' as const, epochSeconds: Math.floor(Date.now() / 1000) + perCallSeconds },
          pegs: tidyPegs,
          log,
        });
      }
    } catch (error) {
      memoryV2Gap = `记忆 V2（挂桩／期待／信念）失败：${error instanceof Error ? error.message : String(error)}`;
      log(`[memory-v2] ${memoryV2Gap}`);
    }
  }
  // ── 〔memory-v2 覆盖版·R16〕**周期收尾合并**（上一日／周／月／年 → 新区块；原块保留） ──────────
  //   只在时段收尾这拍跑；没有源块／已经合过 ⇒ 该层不写盘（读数如实）。
  let memoryV2Merge: MergePreviousPeriodsReading | null = null;
  let memoryV2MergeGap: string | null = null;
  try {
    if (memoryCharter) {
      // 〔B2〕章程路线：合并 ＋ 期待链过期两步（`core/charter/memory-maintain.ts` 写死）。
      const runId = uniqueCharterRunIdOf({ prefix: 'mt', atEpochSeconds: nowSeconds, runsDir: CHARTER_RUNS_DIR });
      const runtime = residentCharterRuntime();
      if (runtime !== null) {
        // 〔cutover〕维护章程也进常驻队列：与三条链同一套台账/续跑，不再在 turn.post 里直接 await。
        const queued = runtime.enqueue({ kind: 'memory-maintain', runId, nowEpochSeconds: nowSeconds });
        log(`[memory-v2] 维护章程已入队（${runId}；队列 ${String(queued.queueLength)} 件）`);
      } else {
        const run = await runMemoryMaintainCharter({ nowEpochSeconds: nowSeconds, runId, log });
        memoryV2Merge = memoryMaintainMergeReadingOf(run);
        if (memoryV2Merge === null) {
          memoryV2MergeGap = `维护章程（${run.runId}）没跑成合并那一步（状态 ${run.outcome.status}；`
            + `错误码 ${run.outcome.errorCode ?? '无'}）⇒ 本拍合并读数不可用`;
          log(`[memory-v2] ${memoryV2MergeGap}`);
        }
      }
    } else {
      memoryV2Merge = mergePreviousPeriods({ now: nowSeconds });
    }
    if (memoryV2Merge !== null) {
      log(`[memory-v2] 周期合并：${String(memoryV2Merge.merged)} 块落了新块；`
        + memoryV2Merge.levels.map((level) => `${level.level}×${String(level.mergedBlocks)}/${String(level.entries)} 条${level.reasons.length === 0 ? '' : `（${level.reasons.join(',')}）`}`).join('｜'));
    }
  } catch (error) {
    memoryV2MergeGap = `记忆 V2（周期合并）失败：${error instanceof Error ? error.message : String(error)}`;
    log(`[memory-v2] ${memoryV2MergeGap}`);
  }
  // ── 期待链：**摘要那一腿**（与 `/turn` 里原话那一腿同一个出口；摘要这一拍才存在） ────────────
  let expectationRecord: ExpectationRecordReading | null = null;
  let expectationGap: string | null = null;
  try {
    const tidySummaries = (tidyChain?.persisted?.readBack.pegs ?? [])
      .flatMap((node) => node.entries)
      .filter((entry) => entry.segmentId === plan.closingDaypartKey)
      .map((entry) => ({ text: entry.summary, source: '摘要' as const }));
    if (tidySummaries.length > 0 && !memoryCharter) {
      expectationRecord = recordExpectations({
        texts: tidySummaries,
        at,
        // 人格轴取**这一拍**的断面（整理已经落完；与 `/turn` 用同一个读口，不另算一份）。
        axes: expectationAxesOfSnapshot(readSnapshotRaw(snapshotFile) ?? {}),
      });
    }
  } catch (error) {
    expectationGap = `期待链（摘要）失败：${error instanceof Error ? error.message : String(error)}`;
    log(`[turn.post] ${expectationGap}`);
  }
  log(`[turn-timing] total=${String(Date.now() - startedAt)}ms（turn.post：整理＋信念链＋回写；不含本轮用户对话）`);
  // ── 〔双泵·单写者〕**收口：把这一拍要交代给断面的东西写进边界件**（不写断面） ──────────────
  // 标记只有「整理成功」才前进（失败／跳过 ⇒ 原样保留，未整理段留到下一时段继续尝试）。
  const tidiedNow = daypartTidy.tidied;
  const mergedPatch = deepPatchMerge(previousBoundary?.patch ?? {}, {
    ...(Object.keys(patch.character).length === 0 ? {} : { character: patch.character }),
    ...(Object.keys(patch.initParams).length === 0 ? {} : { initParams: patch.initParams }),
  });
  const boundaryRecord: TidyBoundaryRecord = {
    schema: TIDY_BOUNDARY_SCHEMA,
    at: tidiedNow ? at : (previousBoundary?.at ?? 0),
    atEpochSeconds: tidiedNow ? Math.floor(at / 1000) : (previousBoundary?.atEpochSeconds ?? 0),
    daypartKey: tidiedNow ? plan.closingDaypartKey : (previousBoundary?.daypartKey ?? ''),
    gap: tidiedNow ? null : (daypartTidy.gap ?? null),
    patch: mergedPatch,
  };
  emitToolBlockAndRecord({ tool: 'memory.tidy', status: daypartTidy.gap === null || daypartTidy.tidied ? 'done' : 'failed', ...(daypartTidy.gap === null ? {} : { result: daypartTidy.gap }), atEpochSeconds: nowSeconds, log });
  const boundaryWrite = context.ports.writeTidyBoundary(`${JSON.stringify(boundaryRecord, null, 2)}\n`);
  log(`[turn.post] 边界件已写 ${TIDY_BOUNDARY_FILE}：at=${String(boundaryRecord.at)} daypartKey=${boundaryRecord.daypartKey === '' ? '（还没整理过）' : boundaryRecord.daypartKey}`
    + ` gap=${boundaryRecord.gap === null ? '无' : boundaryRecord.gap} 补丁键=${Object.keys(mergedPatch).join(',') || '（无）'} chars=${String(boundaryWrite.chars)}`
    + '（后台不写断面：前台下一轮读它并进那一轮唯一一次 snapshot 写）');
  return roundTripData({
    kind: plan.kind,
    scheduledAt: plan.scheduledAt,
    ranAt: nowSeconds,
    closingDaypartKey: plan.closingDaypartKey,
    nowDaypartKey: plan.nowDaypartKey,
    daypartTidy: {
      called: daypartTidy.called,
      skipped: daypartTidy.skipped,
      nowKey: daypartTidy.nowKey,
      boundaryBefore: daypartTidy.boundaryBefore,
      tidied: daypartTidy.tidied,
      markerAt: daypartTidy.markerAt,
      gap: daypartTidy.gap,
      chain: daypartTidy.chain === null ? null : {
        tidy: daypartTidy.chain.reading.tidy,
        why: daypartTidy.chain.reading.why,
        tidied: daypartTidy.chain.tidied,
        pegs: daypartTidy.chain.write === null ? null : daypartTidy.chain.write.pegs,
        entries: daypartTidy.chain.write === null ? null : daypartTidy.chain.write.entries,
      },
    },
    // 〔拆链〕信念链**不在这拍跑**：这里只报「登记了什么」（`null`＝这一拍没登记：整理没成／没动到桩／标记没置上）。
    // 真结果（走到哪一步／立住／落选／升核心／成长＋底色回写）在独立后台任务 `creed.post` 的片区
    // （`app/runtime/cache/creed.post.json`）与读数 `app/runtime/readings/creed-induction.jsonl` 里。
    creed: {
      ran: false,
      scheduled: creedPending !== null && creedPending.pending > 0,
      gap: creedGap,
      registered: creedPending === null ? [] : creedPending.registered,
      pending: creedPending === null ? null : creedPending.pending,
      pendingFile: CREED_PENDING_FILE,
      why: '信念链已拆成独立后台任务 creed.post：整理这一拍只把待处理的桩登记进 state/creed-pending.json（不调信念模型）；'
        + '后台每拍取最多 1 个桩跑完整链（①②③④⑤⑥），读数见 creed.post 片区与 creed-induction.jsonl。',
    },
    expectation: {
      record: expectationRecord === null ? null : {
        created: expectationRecord.created.map((record) => ({ id: record.id, what: record.what, dueAt: record.dueAt, source: record.source, kind: record.kind, weight: record.weight, hits: record.hits })),
        skipped: expectationRecord.skipped,
        promoted: expectationRecord.promoted,
        records: expectationRecord.records,
        readingsFile: expectationRecord.readingsFile,
      },
      gap: expectationGap,
    },
    // 〔memory-v2 覆盖版·T5〕整理之后那一段的读数（挂桩写了几条 ref／段点／信念调用与落地／结账）。
    memoryV2: memoryV2Tidy === null
      ? { ran: false, gap: memoryV2Gap }
      : {
        ran: true,
        gap: memoryV2Gap,
        seg: memoryV2Tidy.seg,
        blockId: memoryV2Tidy.blockId,
        pegWrites: memoryV2Tidy.pegWrites,
        indexWritten: memoryV2Tidy.indexWritten,
        chains: { ...memoryV2Tidy.chains },
        belief: memoryV2Tidy.belief === null ? null : { ...memoryV2Tidy.belief },
        settled: memoryV2Tidy.settled,
        gaps: memoryV2Tidy.gaps,
      },
    // 〔memory-v2 覆盖版·R16〕周期合并读数（没合 ⇒ merged=0；gap 如实）。
    memoryV2Merge: memoryV2Merge === null
      ? { ran: false, gap: memoryV2MergeGap }
      : {
        ran: true,
        gap: memoryV2MergeGap,
        merged: memoryV2Merge.merged,
        levels: memoryV2Merge.levels.map((level) => ({
          level: level.level,
          mergedBlocks: level.mergedBlocks,
          entries: level.entries,
          reasons: level.reasons,
        })),
      },
  }) as Record<string, unknown>;
}

/**
 * 〔双泵·后台单段〕**进程级「同一时刻只有一个整理段」闸**（跨请求生效，不只同一套 main）。
 *
 * ## 为什么光靠 main 里那条串行不够
 * 「后台泵一次一个」是 **per-main** 的（`core/main.ts:pumpBackground` 的 `backgroundChain`），而产品侧
 * **每个 HTTP 请求各建一套 main**（`createSignalBridge` 随请求结束而消失）⇒ 两个请求同时进来时，
 * 两条后台泵在两个 main 上**并行**跑，于是可能出现两个整理段同时跑：
 * - 整理已是**单跑直采**（`runs=1`；投票机退役，见 R4）⇒ 每段只调一次模型；
 * - 两段都读改写话题库／未成条池／太泛池（`topic-store.json` 是「读盘 → 合并 → 原子写」）⇒ **后写覆盖前写**（丢更新）。
 *
 * 本闸把「整理段」收成**全进程一个**：后来者排队等前一个跑完再进场。排队期间**不调模型、不写盘**。
 * 排到之后**重新读一次边界件**（幂等闸在 `postTurnWork` 开头）⇒ 同一个时段被排两次时，第二个直接
 * `skipped`（一次模型调用都不发），这也是本闸最省的收场。
 *
 * ## 它不管什么
 * 不管前台：`/turn` 照常并发（前台优先已在模型闸里）；也不管「同 main 上的前台泵」——
 * 那是 `core/main.ts` 的 `mainPumpActive`。本闸只串**整理段**。
 */
let tidySlotTail: Promise<void> = Promise.resolve();
/** 还没收场的整理段数（正在跑＋正在排；读数用：日志据此写「前面还有几个整理段」）。 */
let tidySlotPending = 0;

/** 进程级整理段闸：拿不到就排队；`body` 抛错也一定归还（不会把后面的整理段永远卡住）。 */
async function withTidySlot<T>(log: (line: string) => void, body: () => Promise<T>): Promise<T> {
  // 先同步记账（`ahead` 是本段进场**之前**还没收场的段数；`0`＝不用等）
  const ahead = tidySlotPending;
  tidySlotPending += 1;
  const previous = tidySlotTail;
  let release!: () => void;
  tidySlotTail = new Promise<void>((resolve) => { release = resolve; });
  if (ahead > 0) log(`[turn.post] 整理段排队：前面还有 ${String(ahead)} 个整理段没跑完（后台同一时刻只跑一个段；前台不受影响）`);
  try {
    await previous.catch(() => undefined);
    return await body();
  } finally {
    tidySlotPending -= 1;
    release();
  }
}

/**
 * 〔turn.post〕**入口登记的整理模块**（`on:['turn.post']`）。
 *
 * `matches` 沿用既有手法只认自己那一条：载荷 `kind === 'daypart-tidy'` 才跑（别的「回合之后」活计
 * 将来挂在同一个信号上也不会被这里顺手跑掉）。没拿到写口（自跑直连 `createWiredMain`）⇒ 当场抛，
 * 不静默跳过（断面标记该落却没落，比抛错更难查）。
 *
 * 〔双泵·后台单段〕整段套在 {@link withTidySlot} 里：**全进程同一时刻只有一个整理段**（理由见该件注释）。
 */
function turnPostModuleSpec(config: UiWriteApiConfig): SignalModuleSpec {
  return {
    id: TURN_POST_PARTITION,
    on: ['turn.post'],
    matches: (signal) => signal.payload['kind'] === 'daypart-tidy',
    run: async ({ signal, now, ports }) => {
      const plan = signal.payload as unknown as TurnPostPlan;
      if (plan.kind !== 'daypart-tidy') throw new Error(`[turn.post] 载荷 kind 不是 daypart-tidy：${String(plan.kind)}（不猜、不顺手跑）`);
      if (ports === undefined) throw new Error('[turn.post] 没有边界写口（`SignalModulePorts.writeTidyBoundary` 未注入）⇒ 整理结果无处落盘（后台不写断面），整拍不跑');
      return withTidySlot(config.log ?? defaultSignalLog, () => postTurnWork(config, plan, { now, ports }));
    },
  };
}

/**
 * 〔creed.post〕**一个桩最多几次模型调用**（成本闸）。
 *
 * 数字来自信念链自己的形状（`team/spec-creed-induction.md` §二）：②推荐 1 次、③选举 1 次、
 * ⑥成长 1 次 = **3 次**。超了就不再发（推荐／选举自带重试，重试次数由 `app/data/creed.json` 的
 * `maxAttempts` 管；本闸只保证「一个桩不会在后台无限打模型」）。
 */
export const CREED_POST_MODEL_CALLS_PER_PEG = 3;

/**
 * 〔creed.post〕**进程级「同一时刻只跑一个桩」闸**（跨请求生效）。
 *
 * 与 `withTidySlot` 同一个理由与同一个手法：产品侧每个 HTTP 请求各建一套 main
 * （`pumpBackground` 的串行只在 per-main 内成立），两个请求的 creed 拍会并行；本闸把它们收成
 * **全进程一个桩**（排队期间不调模型、不写标记）。这也是成本闸的「后台同一时刻只跑一个桩」那一条。
 */
let creedSlotTail: Promise<void> = Promise.resolve();
let creedSlotPending = 0;

async function withCreedSlot<T>(log: (line: string) => void, body: () => Promise<T>): Promise<T> {
  const ahead = creedSlotPending;
  creedSlotPending += 1;
  const previous = creedSlotTail;
  let release!: () => void;
  creedSlotTail = new Promise<void>((resolve) => { release = resolve; });
  if (ahead > 0) log(`[creed.post] 信念链桩排队：前面还有 ${String(ahead)} 个桩没跑完（后台同一时刻只跑一个桩；前台不受影响）`);
  try {
    await previous.catch(() => undefined);
    return await body();
  } finally {
    creedSlotPending -= 1;
    release();
  }
}

/**
 * 〔creed.post〕**一拍信念链**：读标记 ⇒ 取**最多 1 个桩** ⇒ 跑完整链（①②③④⑤⑥）⇒ 更新标记与读数。
 *
 * ## 判据与算式一行未改
 * 链本体仍只有 `runCreedInduction` 一个实现（`adapters/creed-induction-wire.ts`）：`detectOmen`／
 * `recommendClaim`／`electClaim`／`applyElection`／`promoteCore`／`growCreedOnAscension` 的调用顺序与
 * 参数、阈值、计票、升核心门槛全部照旧；本函数只负责**从哪一拍出发、跑哪个桩、跑完记账**。
 *
 * ## 输入从哪来（不重读、不猜）
 * 整理那一拍登记标记时把那一拍才有的读数**随标记带走**：`pushes`（s5 推动量）／`initParams`
 * （`affectionBase`／`axes`／`axisValues`）／`baseBefore`（R68 写前对账用的基座块）／`budgetSeconds`。
 * 本函数只用标记里的这几格——不重算 s5、也不发明默认值（缺项按缺项走，链自己会点名）。
 *
 * ## 成本与写盘
 * - 每桩最多 {@link CREED_POST_MODEL_CALLS_PER_PEG} 次模型调用（超了抛给链的调用点，链记 error 读数继续）；
 * - 模型口仍是 `gatedLlm(config.llm, 'post')`：全局并发 2、前台优先、后台自上限 1（既有机制，未改）；
 * - 底色／13 轴回写（`writeBaseBack`／`writeAxesBack`＋R68／R109 的两道闸）随这一拍走——
 *   原来它们就跟着信念链在后台跑，拆链后跟着走才不丢成长结果；
 * - 无论成／败，该桩都从 `pending` 挪进 `done`（失败原文进 `gap`）：**不自动重跑**同一个桩
 *   （否则一个坏桩会把后台拍永远占住）。
 */
async function creedTick(
  config: UiWriteApiConfig,
  context: { readonly now: number; readonly ports: SignalModulePorts },
): Promise<Record<string, unknown>> {
  const startedAt = Date.now();
  const log = config.log ?? defaultSignalLog;
  const snapshotFile = config.snapshotPath ?? SNAPSHOT_FILE;
  const record = readCreedPending();
  // 待处理为空 ⇒ 这一拍**什么都不做**（不发模型请求、不写标记，只留一行读数）。
  if (record === null || record.pending.length === 0) {
    log(`[creed.post] 这一拍：待处理为空 ⇒ 什么都不做（不发模型请求）${record === null ? '；标记件不在（一次都没登记过）' : `；done=${String(record.done.length)}`}`);
    return roundTripData({
      kind: 'creed-tick',
      ran: false,
      peg: null,
      at: Math.floor(context.now * 1000),
      modelCalls: 0,
      done: record === null ? 0 : record.done.length,
      pending: record === null ? 0 : record.pending.length,
      why: record === null ? '标记件不在（一次都没登记过 ⇒ 没有待处理）' : '标记里的待处理为空 ⇒ 没有待跑的桩',
    }) as Record<string, unknown>;
  }
  const item = record.pending[0];   // ← **最多 1 个桩**
  const at = Math.floor(context.now * 1000);
  const pushes = item.pushes as unknown as CreedPushes | null;
  const initParams = item.initParams as unknown as {
    readonly affectionBase: CreedAffectionBase;
    readonly axes: CreedInitAxes;
    readonly axisValues?: CreedAxisValues;
  } | null;
  const baseBefore = item.baseBefore as unknown as SnapshotBaseBlocks | null;
  // 截止时刻＝这一拍的现在 ＋ 宿主给那一轮的长度（登记时随标记带走；不新造数值）。
  // 用墙钟与模型口自己的截止检查同源（`cli/product-model.ts` 的 `nowMilliseconds` 也是墙钟）。
  const deadlineEpochSeconds = Math.floor(Date.now() / 1000) + item.budgetSeconds;
  const postLlm = gatedLlm(config.llm, 'post', log);
  let calls = 0;
  let creedInduction: CreedInductionReading | null = null;
  let creedGap: string | null = null;
  log(`[creed.post] 这一拍：跑桩 ${item.peg}（登记 at=${String(item.at)}ms；待处理 ${String(record.pending.length)} 个；预算 ${String(item.budgetSeconds)}s）`);
  try {
    creedInduction = await runCreedInduction({
      now: at,
      askModel: async (request) => {
        calls += 1;
        if (calls > CREED_POST_MODEL_CALLS_PER_PEG) {
          throw new Error(`[creed.post] 本桩模型调用已到上限 ${String(CREED_POST_MODEL_CALLS_PER_PEG)} 次 ⇒ 不再发（成本闸）`);
        }
        return postLlm.complete({
          system: request.prompt,
          messages: [{ role: 'user', content: request.prompt }],
          deadline: { __kind: 'timestamp' as const, epochSeconds: deadlineEpochSeconds },
        });
      },
      ...(pushes === null ? {} : { pushes }),
      // 这一拍只跑**登记进来的那个桩**（整理动过的桩）；别的桩留给各自的登记。
      pegIds: [item.peg],
      ...(initParams === null ? {} : { affectionBase: initParams.affectionBase }),
      // 〔R109〕13 轴：初始值（`axes`）＋ 当前值（`axisValues`；旧断面没有这一格 ⇒ 不给）。
      ...(initParams === null ? {} : { initAxes: initParams.axes }),
      ...(initParams === null || initParams.axisValues === undefined ? {} : { axisValues: initParams.axisValues }),
    });
  } catch (error) {
    creedGap = `信念链失败：${error instanceof Error ? error.message : String(error)}`;
    log(`[creed.post] ${creedGap}`);
  }
  // ── 底色／13 轴回写（与 `/turn` 同一套闸、同一个写口；原样随信念链走） ──────────────
  let baseWriteback: ReturnType<typeof writeBaseBack> | null = null;
  let axesWriteback: ReturnType<typeof writeAxesBack> | null = null;
  let basePatchDelta: Readonly<Record<string, number>> | null = null;
  if (creedInduction !== null) {
    const affectionWrite = creedInduction.affectionWrite;
    if (affectionWrite !== null) {
      try {
        const before = readSnapshot(snapshotFile, config.clock);
        // ① 改写**之前**那一份必须与回合开始逐位相同（第二道闸照旧跑，只是比的是改写前）；
        assertSnapshotBaseUnchanged(
          baseBefore,
          baseBlocksOf(withSnapshotView(before, readSnapshotRaw(snapshotFile) ?? {}) as unknown as Record<string, unknown>),
          '整理后写盘前（成长轮：改写前的基线必须与回合开始一致）',
        );
        const applied = applyBaseWriteback(before, affectionWrite);
        // ② 改写**之后**那一份必须逐维等于成长算出的那一份（成长以外一个字都不许改基座）。
        assertBaseUnchanged(
          affectionWrite.after,
          baseBlocksOf(applied.snapshot as unknown as Record<string, unknown>)?.affectionBase ?? {},
          '整理后写盘前（成长轮：只许成长改基座）',
        );
        // 〔双泵·单写者〕**这里不写断面**：新基座落**既有**顶层 `initParams.affectionBase`（下一行），
        // 读侧派生视图（`core/derive/snapshot-view.ts`）拿它当 `character.affectionBase`。
        basePatchDelta = applied.delta;
        // `initParams` 块走它自己的写口（`writeInitParams`，与前台 `/turn` 同一套，R68 的闸不变）。
        baseWriteback = writeBaseBack(snapshotFile, affectionWrite);
      } catch (error) {
        creedGap = `${creedGap === null ? '' : `${creedGap}；`}底色回写失败：${error instanceof Error ? error.message : String(error)}`;
        log(`[creed.post] ${creedGap}`);
      }
    }
    if (creedInduction.axesWrite !== null) {
      try {
        axesWriteback = writeAxesBack(snapshotFile, creedInduction.axesWrite);
      } catch (error) {
        creedGap = `${creedGap === null ? '' : `${creedGap}；`}13 轴回写失败：${error instanceof Error ? error.message : String(error)}`;
        log(`[creed.post] ${creedGap}`);
      }
    }
  }
  // ── 记账：该桩从 `pending` 挪进 `done`（成／败都挪：失败原文进 gap，不把后台拍永远占住） ──
  const next: CreedPendingRecord = Object.freeze({
    schema: CREED_PENDING_SCHEMA,
    at: record.at,
    pegs: record.pegs,
    done: [...record.done, item.peg],
    pending: record.pending.slice(1),
    gap: creedGap,
  });
  const written = context.ports.writeCreedPending(`${JSON.stringify(next, null, 2)}\n`);
  log(`[creed.post] 标记已更新 ${CREED_PENDING_FILE}：桩 ${item.peg} ⇒ done（待处理剩 ${String(next.pending.length)} 个；chars=${String(written.chars)}）`);
  log(`[turn-timing] creed=${String(Date.now() - startedAt)}ms（creed.post：桩 ${item.peg}；模型调用 ${String(calls)} 次`
    + `（上限 ${String(CREED_POST_MODEL_CALLS_PER_PEG)}）；待处理剩 ${String(next.pending.length)}）`);
  return roundTripData({
    kind: 'creed-tick',
    ran: true,
    peg: item.peg,
    at,
    modelCalls: calls,
    gap: creedGap,
    pending: next.pending.length,
    done: next.done.length,
    creed: creedInduction === null ? null : {
      wrote: creedInduction.wrote,
      steps: creedInduction.steps,
      standing: creedInduction.standing,
      guesses: creedInduction.guesses,
      promotedNew: creedInduction.promotedNew,
      growth: creedInduction.growth,
      affectionRecompute: creedInduction.affectionRecompute,
      affectionDelta: creedInduction.affectionDelta,
      affectionWrite: creedInduction.affectionWrite,
      basePatchDelta,
      readingsFile: creedInduction.readingsFile,
    },
    baseWriteback,
    axesWriteback,
  }) as Record<string, unknown>;
}

/**
 * 〔creed.post〕**入口登记的信念链模块**（`on:['creed.post']`）。
 *
 * `matches` 只认自己那一条（载荷 `kind === 'creed-tick'`）；没拿到标记写口（自跑直连 `createWiredMain`）
 * ⇒ 当场抛，不静默跳过（跑完一个桩却没记账＝下一拍会重跑它）。
 * 整段套在 {@link withCreedSlot} 里：**全进程同一时刻只跑一个桩**（成本闸那一条）。
 */
function creedPostModuleSpec(config: UiWriteApiConfig): SignalModuleSpec {
  return {
    id: CREED_POST_PARTITION,
    on: ['creed.post'],
    matches: (signal) => signal.payload['kind'] === 'creed-tick',
    run: async ({ signal, now, ports }) => {
      if (signal.payload['kind'] !== 'creed-tick') throw new Error(`[creed.post] 载荷 kind 不是 creed-tick：${String(signal.payload['kind'])}（不猜、不顺手跑）`);
      if (ports === undefined) throw new Error('[creed.post] 没有标记写口（`SignalModulePorts.writeCreedPending` 未注入）⇒ 跑完的桩无处记账，整拍不跑');
      return withCreedSlot(config.log ?? defaultSignalLog, () => creedTick(config, { now, ports }));
    },
  };
}

/**
 * **`POST /turn`**（既定动作：**对话一轮**；状态从既有 `readStateFile(config.statePath)` 来）。
 *
 * `C1`：这一轮**只从统一装配里跑**——请求翻成 `user.said` ⇒ `createWiredMain` 的 `pump()` ⇒ 入口自己的模块 `turn`
 * 处理（跑 `runTurnRound`）⇒ 交 patch 落片区 `app/runtime/cache/turn.json` ⇒ 入口从片区读回本轮产物、**由入口写断面**。
 * **旧路已删**：改前「装配没产出 ⇒ 回退入口直连 `runSnapshotTurn`＋`composeReplyFromReadings`」的分支不在了；
 * 装配没产出就是**这一轮没跑成**（当场抛，带泵的原始错误），不再有一条并存的第二条路。
 */
async function turnHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): Promise<unknown> {
  if (config.session.archive === null) throw new Error('尚未写档案');
  const body = request.body as TurnBodyInput;
  const sentence = String(body?.sentence ?? '');
  if (sentence === '') throw new Error('body.sentence 必填');
  // 〔DECISIONS #81〕这句是谁说的：缺省 `user`（他）；`teacher`＝门铃把她请教的那位的话推回来了。
  // - 给页面：记成第三个角色（群聊），不是"用户说的"；
  // - 给她：句首加 `（我找的人回话了）`（`core/handoff.ts:HANDOFF_REPLY_PREFIX`），她知道这是谁说的；
  // - 顺手把「等待老师回应」那枚状态清掉。
  const fromTeacher = (body as { readonly from?: unknown } | undefined)?.from === 'teacher';
  // 〔DECISIONS #81〕超时保底（只这一条）：上一枚 pending 已经等满 180 秒 ⇒ 开新一轮时清掉，
  // 不留“气泡没了、状态还在盘上”的半截态（界面那行提示由 `/chat/log` 报一次 `handoffExpired`）。
  if (!fromTeacher && handoffPendingExpiredOf(readHandoffPending(), Math.round(Date.now() / 1000))) clearHandoffPending();
  // ★ 2026-10-16 所有者裁定「所有时间严格与现实同步」:原写法 `now.epochSeconds + 60` 是
  //   **凭空造一个 60 秒预算**(固定步长)——已删。超时秒数**文档未载 ⇒ 不发明默认值**
  //   (`core/turn.ts` L60–66 同口径:截止时刻＝**宿主给的绝对时刻**,core 由两时刻相减得预算)。
  const deadlineEpochSeconds = Number(body?.deadlineEpochSeconds);
  if (!Number.isFinite(deadlineEpochSeconds) || deadlineEpochSeconds <= 0) {
    throw new Error('body.deadlineEpochSeconds 必填(绝对截止时刻由宿主给;不发明默认值)');
  }
  const log = config.log ?? defaultSignalLog;
  // 〔量速〕整轮起跑时刻（下面各段各打一行 `[turn-timing]`，用来把 30 秒拆开看）
  const turnStartedAt = Date.now();
  // ── `T3`：先给这条用户消息定 `who` 与唯一 `messageId`，再判是不是**重发**（都没落下之前不跑任何一轮） ──
  //   `who`＝小抄里的用户那一条（唯一出处 `./user-said.ts:USER_WHO`）；`messageId`＝调用方带（重发时同一个）／入口造。
  const who: UserWho = USER_WHO;
  const message = messageIdOf(body);
  const messageId = message.messageId;
  // `C1`：片区根由调用方给（缺省＝`MAIN_CACHE_ROOT`）；去重凭据与装配读的是**同一个根**。
  const cacheRoot = config.cacheRoot ?? MAIN_CACHE_ROOT;
  const claim = claimMessage({ messageId, entries: readPartition(cacheRoot, TURN_PARTITION) });
  if (claim.duplicate) {
    // 同一 `messageId` 只处理一次：**不读断面、不跑 1→16 段、不调模型、不写断面**，直接回放上一轮的产物。
    log(`[user.said] 去重命中（${claim.where}）：messageId=${messageId} 已处理过 ⇒ 本轮不再跑；回放上一轮产物${claim.previous === null ? '（盘上无条目 ⇒ 只回 duplicate 标记）' : ''}`);
    const previous = claim.previous === null ? null : (claim.previous.data as unknown as TurnBundleData);
    return {
      note: '**对话一轮**（去重：同一 messageId 只处理一次）',
      duplicate: true,
      messageId,
      who: { ...who },
      messageIdSource: message.source,
      // 盘上有据 ⇒ 客户端重发拿回**同一句**回答（幂等）；进程内台账拦住但盘上还没落 ⇒ 这次没有产物，如实给 `null`。
      response: previous === null ? null : previous.reply.text,
      // 〔R99〕连发：重发回放同一批条数（旧缓存没有这一格 ⇒ 按同一规则从原文拆，绝不另造一条）。
      messages: previous === null ? [] : replayMessagesOf(previous),
      pacing: loadChatPacing(),
      pendingEvents: previous === null ? [] : previous.pendingEvents,
      pendingEventsNote: previous === null ? '本次是重复投递，上一轮产物尚未落盘 ⇒ 没有可回放的内容' : previous.pendingEventsNote,
      replySource: previous === null ? null : previous.replySource,
      readings: previous === null ? null : previous.readings,
      signal: { event: 'user.said', signal: null, seq: null, path: `dedupe:${claim.where}`, messageId, who: { ...who }, steps: [] },
    };
  }
  // ── 〔R78〕**写入侧的抓**：`/turn` 处理开头 refresh-if-stale（在跑任何一段之前，也在世界行取数之前） ──
  // 为什么在这里而不是在取数口里：R77 定死了「取数口只读盘、不触网」；抓归写入侧，且**只有这一处**。
  // 永不抛（网络／配置问题只进 `readings.wxRefresh` 与一行 gap）；
  // 〔R80〕**两个 TTL 分开**（天气 `weatherTtlSeconds`／定位 `locationTtlSeconds`，都只来自 `app/data/wx-refresh.json`）：
  //   一次 `/turn` 可能只刷天气（不动 IP），也可能两个都刷；城市变⇒发一条 `{kind:'location-changed',…}` 事件。
  // 事件走**既有事件入口**：这里传进去的 `log`（＝`config.log ?? defaultSignalLog`，与 `createSignalBridge` 同一条流）。
  // 重复投递（上面那一支）**不抓**：回放上一轮产物，不因重发打外网。
  const wxRefresh: WxRefreshReading = await refreshWxAtTurnStart({
    clock: config.clock,
    cacheRoot,
    statePath: config.statePath,
    ...(config.weatherSync === undefined ? {} : { weatherSync: config.weatherSync }),
    ...(config.wxRefresh === undefined ? {} : { wxRefresh: config.wxRefresh }),
    log,
  });
  log(`[turn-timing] wx=${String(Date.now() - turnStartedAt)}ms（fetches=${String(wxRefresh.fetches.total)}）`);
  // ── `C1`：**只走统一装配**（`user.said` 入队 → `pump()` → 模块 `turn` 处理 → 交 patch 落片区） ──
  // `T3`：领到的 id 是**在跑之前**占住的（占住才挡得住并发重发）；这一轮**没跑成**（抛）⇒ 把 id **退回**，
  //   否则客户端拿同一个 id 重试会被当成「已处理」而永远拿回 `response:null`——「防重发」不该吃掉「重试」。
  try {
    // 〔量速·可见〕这一轮开跑（页面据此显示「她在想」）
    markTurnPhase('thinking', config.clock.now().epochSeconds);
    // 〔量速〕一轮的耗时拆在哪里：起跑 / 桥跑完（含全部段落与模型调用）/ 落盘完，各打一行读数。
    const timingStart = Date.now();
    const bridge = createSignalBridge({
      clock: config.clock,
      log,
      cacheRoot,
      // 〔H62〕保险库的钥来自**建档那一步**写的初始化件（`PRODUCT_VAULT_DIR/vault-init.log`）⇒
      // 这条桥**不再传状态文件路径**（改前把 `config.statePath` 透传给保险库当种子来源，H62 起整格已删）。
      // 世界消息的出话体：与这一轮**同一个实现**（`runTurnRound`），只是那句话由世界说。
      dialogue: worldDialogueComposeOf(config),
      // 入口自己的模块 `turn`：作为 `createWiredMain` 的 `triggers.extra` 登记（不再另起一份分派表）。
      module: {
        id: TURN_PARTITION,
        on: [signalForEvent('user.said')],
        // 〔量速〕只认「这一次请求」的那条信号：承载信号 `turn.open` 上还挂着心跳／自主行动，
        // 不筛就会一条消息算两三遍（实测一轮 25s 里约 18s 是重复计算）。
        matches: (signal) => signal.payload['messageId'] === messageId,
        run: async ({ now }) => {
          // 〔量速〕这一格只包「算这一轮」的那一段（1→16 段 ＋ 出话），不含泵的其它模块。
          const roundStart = Date.now();
          const round = await runTurnRound(config, { sentence, deadlineEpochSeconds, body, roundAt: now, fromTeacher });
          log(`[turn-timing] roundTrip=${String(Date.now() - roundStart)}ms`);
          return roundTripData({
            // `T3`：这条消息的**身份**（id＋谁说的）随产物一起落片区 ⇒ 换一个进程也认得出「这条已经处理过」。
            messageId,
            who: { ...who },
            messageIdSource: message.source,
            // 〔R110·B-37〕`now`＝main 的 `handle({now})`，即本轮 `roundAt`（#67）——原样转给沉淀腿当「现在」。
            ...round,
          });
        },
      },
      // 〔turn.post〕**整理那一拍**：同一条桥上再登记一个模块（不是第二张分派表）。
      // 〔creed.post〕**信念链那一拍**：同一个登记处再挂一个模块（整理只置标记，信念链自己跑——
      //   每拍最多 1 个桩，见 `creedTick`；不是第二张分派表、不是第二套调度）。
      modules: [turnPostModuleSpec(config), creedPostModuleSpec(config)],
    });
    // `T3`：信号载荷里**必须**带 `who` 与 `messageId`（`userSaidPayload` 是唯一写法）。
    const run = await bridge.run({ event: 'user.said', payload: userSaidPayload({ sentence, deadlineEpochSeconds, messageId, messageIdSource: message.source }) });
    log(`[turn-timing] bridge=${String(Date.now() - timingStart)}ms`);
    // 旧路已删：装配没产出＝这一轮没跑成（当场抛，带泵的原始错误；不静默回退第二条路）。
    if (run.data === null) throw new Error(`统一装配没产出本轮产物（${run.error ?? `片区 ${TURN_PARTITION} 无条目`}）`);
    const bundle = run.data as unknown as TurnBundleData;
    // 〔turn.post · 双泵 v2〕**整理交给后台**：出话之后立刻把它入**后台队列**并 `setImmediate` 起后台泵
    // （`startBackgroundPostTurn`：**不 await**）⇒ 本轮的 `total` 里不再有整理。
    // v1 的「存进进程内待办、等下一次 `/turn` 开跑前 await 一拍」已删：那让用户第二轮替上一轮买单。
    if (bundle.postTurn !== null) {
      startBackgroundPostTurn({
        main: bridge.main,
        plan: bundle.postTurn as unknown as Record<string, unknown>,
        roundAt: config.clock.now().epochSeconds,
        log,
        skipCreed: memoryWriteCharterEnabled(),
      });
      log(`[turn.post] 已交后台：收尾时段=${bundle.postTurn.closingDaypartKey}（本轮在 ${bundle.postTurn.nowDaypartKey}；`
        + `${String(bundle.postTurn.daypartTurns)} 轮）⇒ 后台泵 setImmediate 起跑，本轮不等待（total 里不含整理）`);
    } else {
      log('[turn.post] 本轮不在时段边界上 ⇒ 没有整理任务（整理不跑）');
    }
    // 〔DECISIONS #81〕工作块已整体摘出：产品侧不再有「派活／进度单／工作日志」这条链。
    // 她要办的事走「三方交接」（她 → 档案指定的 DSH 会话 → 回话作为一条消息进她的对话），
    // 规格见 `team/spec-work-detach.md`。
    const io = bridge.main.io;
    const snapshotPath = config.snapshotPath ?? SNAPSHOT_FILE;
    // ── 〔双泵·单写者〕**前台读一次后台边界件，并进本轮唯一一次 snapshot 写** ───────────────────
    // 后台（整理那一拍）不写断面：它把 `character.lastTidyAt`／`lastTidyGap`／`affectionBase` 收进
    // `state/tidy-boundary.json` 的 `patch` 里；这里读一次并进**本轮这一份**断面对象，随下面那一次
    // `writeSnapshot` 一起落盘 ⇒ 任何时刻断面只有一个写者。
    const tidyBoundaryRead = ((): { readonly record: TidyBoundaryRecord | null; readonly error: string | null } => {
      try {
        return { record: readTidyBoundaryFile(TIDY_BOUNDARY_FILE), error: null };
      } catch (error) {
        // 边界件坏了**不阻断这一轮**（它不是本轮产物）：如实记一行，断面这一轮不并它（下次修好再并）。
        const message = error instanceof Error ? error.message : String(error);
        log(`[turn.post] 边界件读不了 ⇒ 本轮断面不并它（${message}）`);
        return { record: null, error: message };
      }
    })();
    const boundaryApplied = withTidyBoundary(bundle.snapshot, tidyBoundaryRead.record);
    // 持久层写盘（断面）：仍只在这一处、仍走同一个写口 `writeSnapshot`。
    // 〔H39·FC〕**但这一格不再自己落盘**（审计 `h39-C.md:33` 反例①：`ui-api.ts:758-759` → `core/snapshot.ts:126-127`
    // `writeFileSync/renameSync`）：断面文本交给这条桥的 `main.io.writeText('snapshot', …)`
    // ⇒ 与轮档／结算／潜意识同一套原子写（`.tmp`→`rename`→回读校验）与同一本落盘账（`io.entries()` 里看得到）。
    // 写口仍是既有的那一个函数（不新增写入口；`WRITE_ACTIONS` 仍恰 5 条）。
    markTurnPhase('saving', config.clock.now().epochSeconds);
    writeSnapshot(boundaryApplied.snapshot, snapshotPath, (path, text) => io.writeText('snapshot', path, text));
    if (tidyBoundaryRead.record !== null) {
      log(`[turn.post] 前台已并入后台边界：daypartKey=${tidyBoundaryRead.record.daypartKey === '' ? '（还没整理过）' : tidyBoundaryRead.record.daypartKey}`
        + ` 并入格=${boundaryApplied.applied.join(',') || '（无）'}（与断面同一次写）`);
    }
    // 〔双泵·单写者〕**后台边界件里的 `initParams` 补丁**（后台整理那一拍算出、但后台不自己写断面）：
    // 走它自己的写口 `writeInitParams`（与上面两条回写同一套原子写），只并边界件点到的那几格。
    const boundaryInitParams = ((): ReturnType<typeof writeInitParams> | null => {
      const initPatch = tidyBoundaryRead.record?.patch['initParams'];
      if (typeof initPatch !== 'object' || initPatch === null || Array.isArray(initPatch)) return null;
      const keys = Object.keys(initPatch);
      if (keys.length === 0) return null;
      const current = initParamsOfSnapshot(snapshotPath);
      if (current.params === null) {
        log(`[turn.post] 边界件有 initParams 补丁（${keys.join(',')}），但断面没有顶层 initParams 块 ⇒ 不落盘（不建第二份存储）：${current.reason ?? '原因未知'}`);
        return null;
      }
      // 只并边界件给的格（`affectionBase`／`axisValues`）；其余键原样抄回。
      const merged = { ...current.params, ...(initPatch as Record<string, unknown>) } as unknown as typeof current.params;
      const written = writeInitParams(snapshotPath, merged);
      log(`[turn.post] 前台已并入后台 initParams 补丁：${keys.join(',')}（verified=${String(written.verified)}）`);
      return written;
    })();
    // 〔R68〕**底色回写落盘**（紧接断面落盘之后、同一轮）：只在成长这一轮发生（`initParamsBase !== null`）。
    //   写的是**既有**顶层 `initParams.affectionBase`（`writeInitParams`：原子写＋写后逐位回读）；
    //   抖动轮 ⇒ 这一格是 `null` ⇒ 一个字不写（R62 的基线禁写原样保留）。
    const baseWriteback = bundle.initParamsBase === null
      ? null
      : writeBaseBack(snapshotPath, bundle.initParamsBase);
    // 〔R109〕**13 轴回写落盘**（同一条持久层、同一轮）：只在升核／换核那一轮发生（`initParamsAxes !== null`）。
    //   写 `initParams.axisValues`（当前值）；**初始值 `axes` 一个字不动**。
    //   抖动轮 ⇒ 这一格是 `null` ⇒ 一个字不写，并在下面按值核一遍「13 轴一格没动」（负控制会真红）。
    const axisBefore = axisValuesOfSnapshot(snapshotPath);
    const axesWriteback = bundle.initParamsAxes === null
      ? null
      : writeAxesBack(snapshotPath, bundle.initParamsAxes);
    if (bundle.initParamsAxes === null) {
      assertAxesUnchanged(
        axisBefore ?? {},
        axisValuesOfSnapshot(snapshotPath) ?? {},
        '回合末写盘后（抖动轮：13 轴当前值一格不许变）',
      );
    }
    /**
     * 〔工具直通车〕她这一轮回复里可以带工具块（`[[tool]]{json}[[/tool]]`）。
     * 顺序＝解析 → 先读后写执行（写者 model:character，只认便签四个动作）→ 从她的话里剥掉工具块。
     * 执行失败只影响那一条（结果逐条进读数），不让整轮 500：她的话照旧说出口。
     */
    const toolRun = ((): { readonly messages: readonly string[]; readonly response: string; readonly reading: Record<string, unknown> } => {
      const at = config.clock.now().epochSeconds;
      /* 只解析**完整回复**这一份：`bundle.messages` 是它拆出来的几条，两份都解会把同一次调用执行两遍 */
      const parts = [bundle.reply.text];
      const calls: { tool: string; args: Readonly<Record<string, unknown>> }[] = [];
      const rejected: string[] = [];
      for (const part of parts) {
        const parsed = parseToolCalls(part);
        calls.push(...parsed.calls);
        rejected.push(...parsed.rejected);
      }
      const results = calls.length === 0 ? [] : executeTools(calls, { at, note: createNoteToolPort(at), cognition: createCognitionSlotPort(at, 'app/runtime/cognition.json'), diary: createDiaryPort(at) });
      const messages = bundle.messages.map((text) => stripToolBlocks(text)).filter((text) => text !== '');
      const response = stripToolBlocks(bundle.reply.text);
      if (calls.length > 0) {
        log(`[tools] 调用 ${String(calls.length)} 条；成功 ${String(results.filter((row) => row.ok).length)} 条；拒绝 ${String(results.filter((row) => !row.ok).length + rejected.length)} 条`);
        /* 〔块头取料〕成功的那几条在剧本里落一行（带 type，块头才能区分写便签/写日记）。 */
        results.forEach((row, index) => {
          if (!row.ok) return;
          const args = calls[index]?.args ?? {};
          const kind = typeof args['type'] === 'string' ? args['type'] : '';
          emitToolBlockAndRecord({
            tool: kind === '' ? row.tool : `${row.tool}:${kind}`,
            status: 'started',
            atEpochSeconds: at,
            log,
          });
        });
      }
      return {
        messages,
        response,
        reading: {
          calls: calls.length,
          rejected,
          results: results.map((row) => ({ tool: row.tool, ok: row.ok, reason: row.reason })),
        },
      };
    })();

    // 〔UI-逻辑〕**聊天记录**：把这一轮的「他说的」＋「她说出来的几条」追加进本档案的聊天记录。
    //   - 为什么在这里：断面／轮档都落完之后、返回之前，**同一轮同一刻**；不另开写入口（`WRITE_ACTIONS` 未动）。
    //   - 写不成**不让整轮 500**：话已经说出口了，丢一行记录不该把这一轮判成失败；如实进读数与日志。
    const chatLog = ((): { readonly written: number; readonly total: number; readonly file: string } | { readonly gap: string } => {
      try {
        const written = appendChatLines({
          at: config.clock.now().epochSeconds,
          // 〔DECISIONS #81〕群聊三个角色：他说的／她说的／她请教的那位说的（后者不记成"用户说的"）。
          ...(fromTeacher ? { teacher: sentence } : { user: sentence }),
          her: toolRun.messages,
        });
        return { written: written.written, total: written.total, file: written.file };
      } catch (error) {
        const gap = `聊天记录没落上：${error instanceof Error ? error.message : String(error)}`;
        log(`[user.said] ${gap}（这一轮照旧返回；页面这一屏不受影响）`);
        return { gap };
      }
    })();
    // 〔memory-v2·N2〕**行式剧本**：同一刻把这一轮写成行（§9.1 的记录语法）。
    //   - 行序照 §9.1 的样子：`用户：` → `角色[分析]：` → `角色：…`（工作行在工具真被调的那一瞬自己写）；
    //   - 〔R6〕思维链一点都没收到 ⇒ 写 `角色[分析]（缺）`（§9.3：不编、要点名）；
    //   - 与聊天记录同一次、同一刻落，写不成同样不让整轮 500（不编、不补空行）。
    // 〔B1〕`MEMORY_RUNTIME=charter`（＝B0 的 `v2` 同一个开关，见 `charter-memory-write-wire.ts`）时，
    //   记录写入**改走章程**（`charter.memory-write`：记录 → 块 → 索引链引用，每步先原子写再回信号）；
    //   默认（不设／`legacy`）仍走下面这段 `appendRecordLines`，**逐字不变**。
    //   已知边界：本点每轮触发 ⇒ 同段第一轮就落块（`packIntoChain` 同段只打一次包），同段后续轮次的行
    //   只进剧本、不再进块。正确的打包投递点是时段收尾（B2／B4 的 tidy 链）——那里用同一本章程，
    //   靠调度器 `run(runId)` 从台账续跑第 2／3 步；B1 只落写链，不改触发位置。
    const analysisLine = (typeof bundle.reasoningText === 'string' ? bundle.reasoningText : '').trim() === ''
      ? RECORD_ANALYSIS_GAP_LINE
      : analysisRecordLineOf(bundle.reasoningText ?? '');
    type MemoryRecordReadout = {
      readonly file: string;
      readonly lines: number;
      readonly chars: number;
      readonly analysisChars: number;
      /** 〔B1〕flag 开时的章程读数（runId／三步是否全过／三步产出封套的 body）；legacy ⇒ 没有这一格。 */
      readonly charter?: {
        readonly runId: string;
        readonly status: string;
        readonly executed: readonly string[];
        readonly record: unknown;
        readonly block: unknown;
        readonly index: unknown;
      };
    } | { readonly gap: string };
    // 〔B1／B4〕这一轮要落的行（两个分支同一份来源；legacy 那支也用它，行序逐字不变）。
    const memoryRecordLines = [
      // 群聊里「她请教的那位说的」不是用户说的 ⇒ 不记成 `用户：`（与聊天记录同一口径）。
      ...(fromTeacher ? [] : [userRecordLineOf(sentence)]),
      analysisLine,
      /* 〔工具块不落记忆〕`bundle.messages` 是模型原文（可能带 `[[tool]]…[[/tool]]`）；
       * 记忆记录只收台词——不剥就会被 `[memory-record]` 判成「行类型不认识」而整笔失败。 */
      ...bundle.messages.map((line) => stripToolBlocks(line)).filter((line) => line.trim() !== '').map((line) => herRecordLineOf(line)),
    ];
    const memoryRecord = memoryWriteCharterEnabled()
      ? await (async (): Promise<MemoryRecordReadout> => {
        // 〔B4〕**常驻 runtime 在（`serve.ts` 在 charter 模式装过）⇒ 这一处只做信号翻译**：
        //   把这一轮翻成一条 `memory-write` 信号交给调度器**排队**，立刻返回——不 await 跑完、不直接写盘。
        //   落盘在章程能力里，由常驻泵按入队顺序跑；断电后按台账 `params.job` 续跑（`charter-runtime.ts`）。
        //   runtime 不在（脚本／自检直接调本入口）⇒ 走下面 B1 的同一条直跑路径，一个字不变。
        const resident = residentCharterRuntime();
        if (resident !== null) {
          try {
            const queued = enqueueCharterSignal({
              kind: 'memory-write',
              atEpochSeconds: config.clock.now().epochSeconds,
              recordLines: memoryRecordLines,
            }, resident);
            return {
              file: '',
              lines: 0,
              chars: 0,
              analysisChars: (bundle.reasoningText ?? '').trim().length,
              charter: {
                runId: queued.runId,
                status: 'queued',
                executed: [],
                record: null,
                block: null,
                index: null,
              },
            };
          } catch (error) {
            const gap = `章程写链没排上队：${error instanceof Error ? error.message : String(error)}`;
            log(`[memory-record] ${gap}（这一轮照旧返回）`);
            return { gap };
          }
        }
        try {
          const run = await runMemoryWriteCharter({
            atEpochSeconds: config.clock.now().epochSeconds,
            recordLines: memoryRecordLines,
          });
          const body = (run.record ?? {}) as { readonly recordsFile?: unknown; readonly appended?: unknown; readonly chars?: unknown };
          return {
            file: typeof body.recordsFile === 'string' ? body.recordsFile : '',
            lines: typeof body.appended === 'number' ? body.appended : 0,
            chars: typeof body.chars === 'number' ? body.chars : 0,
            analysisChars: (bundle.reasoningText ?? '').trim().length,
            charter: {
              runId: run.runId,
              status: run.outcome.status,
              executed: run.outcome.executed,
              record: run.record,
              block: run.block,
              index: run.index,
            },
          };
        } catch (error) {
          const gap = `章程写链没跑成：${error instanceof Error ? error.message : String(error)}`;
          log(`[memory-record] ${gap}（这一轮照旧返回）`);
          return { gap };
        }
      })()
      : ((): MemoryRecordReadout => {
        try {
          const written = appendRecordLines({
            atEpochSeconds: config.clock.now().epochSeconds,
            lines: memoryRecordLines,
          });
          return { ...written, analysisChars: (bundle.reasoningText ?? '').trim().length };
        } catch (error) {
          const gap = `剧本没落上：${error instanceof Error ? error.message : String(error)}`;
          log(`[memory-record] ${gap}（这一轮照旧返回）`);
          return { gap };
        }
      })();
    log(`[turn-timing] total=${String(Date.now() - turnStartedAt)}ms（含模型、落盘、聊天记录）`);
    return {
      note: '**对话一轮**（既定动作）',
      // `T3`：这两个字段是本批硬口径要的那两样（`who={speaker:'user',kind:'user'}`、唯一 `messageId`）。
      duplicate: false,
      messageId,
      who: { ...who },
      messageIdSource: message.source,
      response: toolRun.response,
      // 〔R99〕连发：`messages`＝这一轮逐条呈现的几条（模型分的条数）；`pacing`＝数据件里的节奏参数
      //   （`app/data/chat-pacing.json`，团队构造·待确认）。前端逐条弹＋按字数加延迟，全发完才解锁输入。
      messages: toolRun.messages,
      // 〔⑤〕供应商拦截（归入次元壁）：她的台词为空，这里带一句系统提示；页面画提示条，不当她的话。
      ...(bundle.refusalNotice === null || bundle.refusalNotice === undefined ? {} : { refusalNotice: bundle.refusalNotice }),
      pacing: loadChatPacing(),
      pendingEvents: bundle.pendingEvents,
      pendingEventsNote: bundle.pendingEventsNote,
      replySource: bundle.replySource,
      // 〔R68〕写盘回执并进读数（`written`／`reason`／`key`／`chars`／`verified`）——读数里看得到「到底写没写、写哪儿」。
      // 〔R78〕**这一轮的世界侧抓取读数**（`refreshed`／`fetches{geo,weather}`／`observedAt` 前后／`gap`）：
      //   「按 TTL 抓／不抓」「IP 只抓一次」「断网回退」三件事都靠这一格逐轮可核。
      // 〔UI-逻辑〕聊天记录回执（`written`／`total`／`file`；写不成 ⇒ `gap` 一句话，这一轮照旧成功）。
      readings: {
        ...bundle.readings,
        wxRefresh,
        baseWriteback,
        axesWriteback,
        chatLog,
        // 〔工具直通车〕这一轮她调了什么、成没成（失败只留痕，不改这一轮成败）
        tools: toolRun.reading,
        // 〔memory-v2·N2〕**行式剧本回执**（`file`／`lines`／`chars`；写不成 ⇒ `gap` 一句话）。
        memoryRecord,
        // 〔双泵·单写者〕**后台边界件的本轮读数**（读了什么、并了哪几格、initParams 补丁写没写）——
        // 「后台不写断面、前台并进那一次写」这条口径在读数里可核，不用猜。
        tidyBoundary: {
          file: TIDY_BOUNDARY_FILE,
          read: tidyBoundaryRead.record === null
            ? null
            : {
              at: tidyBoundaryRead.record.at,
              atEpochSeconds: tidyBoundaryRead.record.atEpochSeconds,
              daypartKey: tidyBoundaryRead.record.daypartKey,
              gap: tidyBoundaryRead.record.gap,
              patchKeys: Object.keys(tidyBoundaryRead.record.patch),
            },
          error: tidyBoundaryRead.error,
          mergedSnapshotKeys: boundaryApplied.applied,
          initParamsWrite: boundaryInitParams,
        },
      },
      // `C1`：这一轮**走了哪条路**——现在只有一条：统一装配的 `main:pump`（旧路已删，不再有 `fallback:` 分支）。
      // 〔用户体验改进计划·所有者 2026-12-05〕加入后**自动**留样本：原话 ＋ 系统判断 ＋ 她的回复。
      // 「跟用户没关系」：不采身份、不上传、不进提示词、不改任何状态，只写本机 `app/runtime/experience.jsonl`。
      // 未加入（默认）⇒ 一个字不写。
      ...(() => {
        try {
          if (readPreferences().experienceProgram !== true) return {};
          appendFileSync(join('app/runtime', 'experience.jsonl'), `${JSON.stringify({
            at: config.clock.now().epochSeconds,
            sentence,
            response: bundle.reply.text,
            /* 〔当时〕的判行：七行为／力度／确定性／表达情绪 ＋ 谁判的（本地／模型）。
             * 由 `runTurnRound` 从 pipeline 的 s5 读数搬出来（`bundle.judged`），**不是训练时重判**。 */
            judged: bundle.judged ?? null,
          })}\n`, 'utf8');
          return {};
        } catch (error) {
          log(`[experience] 样本没落下：${error instanceof Error ? error.message : String(error)}`);
          return {};
        }
      })(),
      // 〔turn.post〕`postSteps` 是**另一次 pump** 里处理的整理信号（与 `steps` 里那条 `user.said` 不同拍）；
      //   `postError` 是整理那一拍自己的失败原文（`null`＝没跑／没出错；不影响本轮出话）。
      signal: { event: 'user.said', signal: run.signal, seq: run.seq, path: 'wired-main:pump', messageId, who: { ...who }, steps: run.steps, postSteps: run.postSteps ?? [], postError: run.postError ?? null },
    };
  } catch (error) {
    MESSAGE_LEDGER.release(messageId);
    log(`[user.said] 本轮没跑成（${error instanceof Error ? error.message : String(error)}）⇒ 退回 id ${messageId}（同一 id 可重试）`);
    throw error;
  } finally {
    // 〔量速·可见〕无论成没成，这一轮都结束了（页面据此把「她在想」那行收掉）
    markTurnPhase('idle', config.clock.now().epochSeconds);
  }
}

/** **「她自己的东西」三条只读呈现的配置**（`task-122`；**全部 GET、无写入口**）。 */
// ── `C1`：入口 → **信号** → `createWiredMain(...).pump()`（**唯一**一条路；旧路「装配没产出就直连 pipeline」已删） ──
// 装配本体（`createSignalBridge`／`buildSignalRoutes`／缓存端口／外部事件折法／`dialogue` 出话体的注入点）在本目录
// `./ui-api-wired.ts`：**一处装配**，真实运行的 HTTP 入口与 CLI 入口都从那里取（不再各自 `createMain` ＋手写模块）。

export {
  EXTERNAL_EVENTS,
  EVENT_SIGNALS,
  MAIN_CACHE_ROOT,
  TURN_PARTITION,
  buildSignalRoutes,
  createDiskCachePort,
  createSignalBridge,
  defaultSignalLog,
  roundTripData,
  signalForEvent,
} from './ui-api-wired.js';
export type {
  BridgeRun,
  BridgeStep,
  ExternalEvent,
  SignalBridge,
  SignalBridgeConfig,
  SignalModuleSpec,
  SignalRouteConfig,
} from './ui-api-wired.js';

/**
 * `C1`／`R2`：**世界消息的出话体**——与 `POST /turn` 那条链**同一个实现**
 * （`runTurnRound`：`runSnapshotTurn` 跑 1→16 段 → `composeReplyFromReadings` 出话），只是这句话由**世界**说。
 *
 * - 入参已由装配归一（`dialogueRequestOf`：与 `user.said` 逐字段同形：`sentence`／`who`／`replyWho`／
 *   `deadlineEpochSeconds`／`worldKind`）；
 * - 截止时刻**必须**由宿主给（`/app/open?deadlineEpochSeconds=…`）——缺 ⇒ 当场抛（本层不自造预算）；
 * - 出话体返回空文本 ⇒ `dialogue` 模块当场抛（空文本不算回应，不替她编一句）；
 * - **不写盘**：断面落盘仍由管线／入口各自既有的那一处做（不新增写入口）。
 */
export function worldDialogueComposeOf(config: UiWriteApiConfig): DialogueCompose {
  return async ({ request, now }) => {
    if (config.session.archive === null) throw new Error('世界消息进对话链：尚未写档案（不替她编一句）');
    const deadline = request.deadlineEpochSeconds;
    if (deadline === null) throw new Error('世界消息进对话链：缺宿主给的截止时刻（/app/open?deadlineEpochSeconds=…；本层不自造预算）');
    // 〔R110·B-37〕`now`＝`DialogueCompose` 的 `now`（main 的 `handle({now})`，即本轮 `roundAt`）——转给沉淀腿当「现在」。
    const round = await runTurnRound(config, { sentence: request.sentence, deadlineEpochSeconds: deadline, body: null, roundAt: now });
    return { text: round.reply.text, used: [...round.reply.used], gaps: [...round.reply.gaps] };
  };
}

/* ───────────── 〔R24〕OpenAI 兼容端点的**唯一内部入口** ───────────── */

/** 〔R24〕一轮的读数（`/v1/chat/completions` 要回交的那几格；形状**取自** `turnHandler` 的既有返回）。 */
export interface OpenAiTurnReadout {
  /** 这一轮的消息 id（`/turn` 的 `messageId`：同一 id 只处理一次，防重发靠它）。 */
  readonly messageId: string;
  /** `true`＝这条消息此前已处理过，本轮回放上一轮产物（不重跑、不重复写档）。 */
  readonly duplicate: boolean;
  /** 她这一轮说的话（空串＝这一轮没出话；原因在 `readings.reply`）。 */
  readonly response: string;
  /** 这句话走的是哪条路（产品只有一条：`pipeline:composeReplyFromReadings`）。 */
  readonly replySource: string;
  readonly readings: {
    /** 出话层读数（含〔R24〕新增的 `expressionPrompt`／`expressionGap`：表达层两段原文与缺口）。 */
    readonly reply: {
      readonly refusal: boolean;
      readonly used: readonly string[];
      readonly gaps: readonly string[];
      readonly expressionPrompt: string;
      readonly expressionGap: readonly string[];
    };
  };
}

/**
 * 〔R24〕**把一轮对话包给 OpenAI 兼容端点**：内部**不新写说话逻辑**——就是 `POST /turn` 的同一个
 * `turnHandler`（同一条 `createSignalBridge` → `main.pump()` → `runTurnRound` 链：装状态 → 表达层两段 →
 * 调底层模型 → 写回轮档/断面）。本函数只把未定型的返回**收窄成读数**，一个字段都不另算。
 *
 * - 截止时刻**必须由调用方（宿主）给**（与 `/turn` 同口径：`core/turn.ts` 不发明预算）；
 * - 失败（装配没产出／写档失败等）**原样抛**（与 `/turn` 一样折成 500，不吞、不编一句）。
 */
export async function turnForOpenAi(
  config: UiWriteApiConfig,
  input: { readonly sentence: string; readonly deadlineEpochSeconds: number },
): Promise<OpenAiTurnReadout> {
  const raw = await turnHandler(config, { body: { sentence: input.sentence, deadlineEpochSeconds: input.deadlineEpochSeconds } });
  const body = raw as {
    readonly messageId?: unknown;
    readonly duplicate?: unknown;
    readonly response?: unknown;
    readonly replySource?: unknown;
    readonly readings?: { readonly reply?: { readonly refusal?: unknown; readonly used?: unknown; readonly gaps?: unknown; readonly expressionPrompt?: unknown; readonly expressionGap?: unknown } } | null;
  };
  const reply = body.readings?.reply ?? {};
  const strings = (value: unknown): readonly string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
  return {
    messageId: typeof body.messageId === 'string' ? body.messageId : '',
    duplicate: body.duplicate === true,
    response: typeof body.response === 'string' ? body.response : '',
    replySource: typeof body.replySource === 'string' ? body.replySource : '',
    readings: {
      reply: {
        refusal: reply.refusal === true,
        used: strings(reply.used),
        gaps: strings(reply.gaps),
        expressionPrompt: typeof reply.expressionPrompt === 'string' ? reply.expressionPrompt : '',
        expressionGap: strings(reply.expressionGap),
      },
    },
  };
}

// ── `task-139` 拆分：按域拆出后**再导出**，保持**既有导出名与形状不变**
export { buildSelfRoutes } from './ui-api-self.js';
export type { SelfViewConfig } from './ui-api-self.js';
export { PAIR_QR_FIELDS, buildPairRoutes } from './ui-api-pair.js';
export type { PairRouteConfig } from './ui-api-pair.js';



// ═════════════════════════════════════════════════════════════════════════════
// 〔memory-v2 覆盖版·T5〕两段接线点（本层是**唯一的 I/O 编排**；判据与算式都在 core／各自 wire）
//
// ① **整理成功之后**（`postTurnWork` 调 `memoryV2TidyWireOf`）：
//    R3 挂桩 ⇒ 只写索引（块哈希前后相同）；R6／R7 期待段点（整理者判事件）⇒ 接链／闭合；
//    R4 代码门 ⇒ R5 模型汇总该桩全部条目 ⇒ 信念（替换留痕）⇒ 闭合链随信念产出结账（R7）。
// ② **出话之前**（`/turn` 调 `memoryV2EmergenceWireOf`）：
//    R14 涌现三定位（内容／当前信念／活跃期待）⇒ R15 再记忆**只追加原文**（带 `originRef` 账）
//    ⇒ R13 命中只记次数（**不加分**：旧「被想起加分」作废）。
//
// 纪律：不新增第二套存储（块链＝`topic-store.json`、可变数据＝`memory-index.json`、
// 信念＝`beliefs.json`、链＝`expectation-chains.json`、链接账＝`recall-links.json`，全是 §7 的既有落点）。
// ═════════════════════════════════════════════════════════════════════════════

/** 整理出来的一个桩（`topic-store.ts:TidyPegNode` 的只读投影）。 */
export interface MemoryV2PegNode {
  readonly peg: string;
  readonly topic: string;
  readonly entries: readonly { readonly segmentId: string; readonly sentences: readonly number[] }[];
}

/** 〔R3／R4／R6／R7〕「整理成功之后」那一段的入参。 */
export interface MemoryV2TidyWireInput {
  /** 本段时段键（`YYYY-MM-DD#时段`；块 `seg` 与桩 `entries[].segmentId` 是同一个键）。 */
  readonly seg: string;
  /** 本段时刻（epoch **秒**；只作写盘临时名与段点／信念的时刻，不读系统钟）。 */
  readonly at: number;
  readonly llm: Llm;
  readonly deadline: Timestamp;
  /** 本段整理出来的桩。 */
  readonly pegs: readonly MemoryV2PegNode[];
  readonly topicStoreFile?: string;
  readonly indexFile?: string;
  readonly paramsFile?: string;
  readonly beliefStoreFile?: string;
  readonly readingsFile?: string;
  readonly chainFile?: string;
  readonly log?: (line: string) => void;
}

/** 〔R3／R4／R6／R7〕那一段的读数（逐项读数，不概括）。 */
export interface MemoryV2TidyWireReading {
  readonly seg: string;
  readonly blockId: string | null;
  readonly blockHash: string | null;
  /** 落进索引的挂桩写单条数。 */
  readonly pegWrites: number;
  readonly indexWritten: boolean;
  readonly chains: {
    readonly topics: readonly string[];
    readonly points: number;
    readonly closed: readonly string[];
    readonly expired: readonly string[];
    readonly gaps: readonly string[];
  };
  readonly belief: {
    readonly calls: number;
    readonly created: readonly string[];
    readonly replaced: readonly string[];
    readonly kept: readonly string[];
    readonly settleChainIds: readonly string[];
    readonly errors: readonly string[];
  } | null;
  readonly settled: readonly string[];
  readonly gaps: readonly string[];
}

/** 缺省落点（与各 wire 的数据件同一份；本层不另立路径）。 */
export const STABLE_IDENTITY_FILE = 'app/runtime/identity.json';
const MEMORY_V2_INDEX_FILE = 'app/runtime/memory-index.json';
const MEMORY_V2_LINK_FILE = 'app/runtime/recall-links.json';
const MEMORY_V2_EMERGENCE_PARAMS = 'app/data/recall-emergence.json';
const MEMORY_V2_BELIEF_PARAMS = 'app/data/belief-params.json';
const MEMORY_V2_BELIEF_FILE = 'app/runtime/beliefs.json';

/**
 * **整理之后那一段**（R3／R4／R5／R6／R7）。
 *
 * 顺序是判据的一部分：
 * 1. 先读块链与本段那一块（没有块 ⇒ 挂桩无处可指，点名进 `gaps`，不猜 ref）；
 * 2. R3 挂桩 ⇒ `core/memory/daypart-close-tidy.ts:pegIndexWritesOf` 出写单 ⇒ `index-store.ts:withPegOf` 落索引
 *    （**块一字不动**：本函数从不写块）；
 * 3. R6 期待段点：逐桩主题判一次（`expectation-chain-wire.ts:judgeExpectationPoints`；模型判「事件」），
 *    先按 R8 废弃 30 天无活动的整链；
 * 4. R4 信念门 ＋ R5 汇总：`belief-wire.ts:runBeliefRound`（代码门挡在前：四条信号一条都没有的桩**一次模型都不调**）；
 * 5. R7 闭合链随信念产出结账（`settleClosedChains`）。
 *
 * 任何一步失败都**只记进读数**，不吞整段、不编结果。
 */
export async function memoryV2TidyWireOf(input: MemoryV2TidyWireInput): Promise<MemoryV2TidyWireReading> {
  const log = input.log ?? defaultSignalLog;
  const topicStoreFile = input.topicStoreFile ?? TOPIC_STORE_FILE;
  const indexFile = input.indexFile ?? MEMORY_V2_INDEX_FILE;
  const paramsFile = input.paramsFile ?? MEMORY_V2_BELIEF_PARAMS;
  const beliefStoreFile = input.beliefStoreFile ?? 'app/runtime/beliefs.json';
  const chainFile = input.chainFile ?? EXPECTATION_CHAIN_STORE_FILE;
  const gaps: string[] = [];
  // 数值闸唯一出处＝`app/data/belief-params.json`（信念与期待链共用同一份 `daySeconds`／`expiryDays`）。
  const params = loadBeliefParams(paramsFile);
  const blocks: readonly MemoryBlock[] = readTopicStore(topicStoreFile).store.blocks ?? [];
  const block: MemoryBlock | null = blocks.find((seen) => seen.seg === input.seg) ?? null;
  if (block === null) gaps.push(`本段（${input.seg}）在块链里没有块 ⇒ 挂桩无处可指（打包没落？）`);

  // ── ① R3 挂桩 ⇒ 只写索引 ──────────────────────────────────────────────────
  let index: MemoryIndex = readMemoryIndex(indexFile).index;
  const pegWrites = pegIndexWritesOf({ seg: input.seg, pegs: input.pegs, blockEntries: block?.entries ?? [] });
  for (const gap of pegWrites.gaps) gaps.push(gap);
  for (const write of pegWrites.writes) index = withPegOf(index, write.ref, write.peg);
  let indexWritten = false;
  if (pegWrites.writes.length > 0) {
    writeMemoryIndex(indexFile, index);
    indexWritten = true;
  }
  log(`[memory-v2] 挂桩写索引：${String(pegWrites.writes.length)} 条 ref（段 ${input.seg}；块 ${block === null ? '（无）' : block.id}）`);

  // ── ② R6／R7 期待段点（整理者判「事件」；先按 R8 废弃整链） ──────────────────
  const chainStore = readExpectationChainStore(params, chainFile);
  const facts = block === null ? [] : segmentLineFactsOf(block.entries);
  const expired = expireChainsInStore({ now: input.at, params, file: chainFile, at: input.at });
  let chains: readonly ExpectationChain[] = expired.chains;
  const topics: string[] = [];
  const closed: string[] = [];
  const chainGaps: string[] = [];
  let points = 0;
  for (const node of input.pegs) {
    if (topics.includes(node.topic)) continue;
    topics.push(node.topic);
    try {
      const judged = await judgeExpectationPoints({
        llm: input.llm,
        deadline: input.deadline,
        topic: node.topic,
        chain: chainOfTopicOf(chains, node.topic),
        lines: facts,
        at: input.at,
        params,
      });
      if (judged.chain === null) continue;
      const chain = judged.chain;
      chains = Object.freeze([...chains.filter((seen) => seen.id !== chain.id), chain]) as readonly ExpectationChain[];
      points += judged.points.length;
      if (judged.closed) closed.push(chain.id);
    } catch (error) {
      chainGaps.push(`期待段点（${node.topic}）没判成：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (points > 0 || closed.length > 0 || expired.written) {
    writeExpectationChainStore(
      chainFile,
      Object.freeze({ kind: chainStore.kind, version: chainStore.version, chains }) as typeof chainStore,
      input.at,
      params,
    );
  }

  // ── ③ R4 信念门 ⇒ R5 模型汇总 ───────────────────────────────────────────────
  let belief: MemoryV2TidyWireReading['belief'] = null;
  let settled: readonly string[] = [];
  try {
    const round = await runBeliefRound({
      llm: input.llm,
      at: input.at,
      deadline: input.deadline,
      index,
      blocks,
      chains,
      params,
      store: readBeliefStore(beliefStoreFile),
      storeFile: beliefStoreFile,
      ...(input.readingsFile === undefined ? {} : { readingsFile: input.readingsFile }),
    });
    belief = Object.freeze({
      calls: round.calls,
      created: round.created,
      replaced: Object.freeze(round.replaced.map((item) => item.peg)),
      kept: round.kept,
      settleChainIds: round.settleChainIds,
      errors: Object.freeze(round.errors.map((item) => `${item.peg}：${item.error}`)),
    });
    // ── ④ R7 闭合链随信念产出一并结账 ─────────────────────────────────────────
    if (round.settleChainIds.length > 0) {
      const settleReading = settleClosedChains({ chainIds: round.settleChainIds, chains, at: input.at, params });
      if (settleReading.settled.length > 0) {
        chains = settleReading.chains;
        writeExpectationChainStore(
          chainFile,
          Object.freeze({ kind: chainStore.kind, version: chainStore.version, chains }) as typeof chainStore,
          input.at,
          params,
        );
        settled = settleReading.settled;
      }
    }
  } catch (error) {
    gaps.push(`信念门没跑成：${error instanceof Error ? error.message : String(error)}`);
  }
  log(`[memory-v2] 信念／期待：过门 ${String(belief?.calls ?? 0)} 次模型调用；`
    + `段点 ${String(points)}（闭合 ${String(closed.length)}）；结账 ${String(settled.length)}；失败 ${String((belief?.errors ?? []).length + chainGaps.length)}`);

  return Object.freeze({
    seg: input.seg,
    blockId: block === null ? null : block.id,
    blockHash: block === null ? null : block.hash,
    pegWrites: pegWrites.writes.length,
    indexWritten,
    chains: Object.freeze({
      topics: Object.freeze(topics) as readonly string[],
      points,
      closed: Object.freeze(closed) as readonly string[],
      expired: expired.expired,
      gaps: Object.freeze(chainGaps) as readonly string[],
    }),
    belief,
    settled: Object.freeze([...settled]) as readonly string[],
    gaps: Object.freeze(gaps) as readonly string[],
  });
}

/** 读 JSON（缺文件 ⇒ `undefined`；坏 JSON ⇒ 抛，不静默当空）。 */
function readMemoryV2Json(file: string): unknown {
  if (!existsSync(file)) return undefined;
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`[memory-v2] ${file}：解析失败（${error instanceof Error ? error.message : String(error)}）`);
  }
}

/** 读再记忆链接账（缺文件 ⇒ 空账；坏形状 ⇒ `fromRecallLinkDiskShape` 抛，不静默丢链接）。 */
function readRecallLinkFile(file: string): RecallLinkStore {
  const raw = readMemoryV2Json(file);
  if (raw === undefined) return emptyRecallLinkStore();
  return fromRecallLinkDiskShape(raw, file);
}

/** 写再记忆链接账（原子写：`.tmp` → rename；临时名用注入的 `at`，不读系统钟）。 */
function writeRecallLinkFile(file: string, store: RecallLinkStore, at: number): RecallLinkStore {
  if (!Number.isFinite(at)) throw new Error(`[memory-v2] 写链接账的 at 须为有限数：${JSON.stringify(at)}`);
  const shaped = recallLinkStoreToDiskShape(store);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${join(dirname(file), `.recall-links-${String(at)}-${String(Math.trunc(Math.random() * 1e6))}`)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(shaped, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
  return shaped;
}

/** 〔R14／R15／R13〕出话前那一段的入参。 */
export interface MemoryV2EmergenceWireInput {
  /** 她这一轮要回的那句话（用户这一轮说的话）。 */
  readonly queryText: string;
  /** 本轮时刻（epoch **秒**）。 */
  readonly at: number;
  /** 查询词元（tokenizer 的产物；缺省由本层用 `extractTokens` 现抽）。 */
  readonly tokens?: readonly string[];
  readonly topicStoreFile?: string;
  readonly indexFile?: string;
  readonly paramsFile?: string;
  readonly beliefStoreFile?: string;
  readonly chainFile?: string;
  readonly linkFile?: string;
  readonly emergenceParamsFile?: string;
  readonly log?: (line: string) => void;
}

/** 〔R14／R15／R13〕出话前那一段的读数。 */
export interface MemoryV2EmergenceWireReading {
  readonly emergence: RecallEmergenceReading;
  readonly rememberAgain: {
    readonly appended: boolean;
    readonly reason: string;
    readonly seg: string;
    readonly blockId: string | null;
    readonly packedRefs: readonly string[];
    readonly gaps: readonly string[];
  } | null;
  /** 记了一次被回忆的条目条数（R13：只记次数，不加分）。 */
  readonly recallHits: number;
  readonly linkFile: string;
  readonly indexWritten: boolean;
  readonly gaps: readonly string[];
}

/**
 * 〔B3〕**charter 路线的涌现 ＝ 再记忆**（`MEMORY_RUNTIME=v2|charter` 才走这里；legacy 走
 * `memoryV2EmergenceWireOf`，一个字不变）。
 *
 * 分工写死：
 * - **读侧全在 `core/memory/read-support.ts`**（`emergenceRecallOf`：投影 → 三定位 → 可见命中 →
 *   可再记忆命中 → `rememberAgainOf` 纯读数 → 该记哪些次数）；本函数不重算任何重合／遗忘判据；
 * - **写侧仍是同一套 adapter 写口**（`writeTopicStore`／`writeMemoryIndex`／`writeRecallLinkFile`；
 *   索引改动用 `index-store.ts:withChainRefOf`／`withRecallHitOf`）——写口只有一套，算法零重复；
 * - 落盘顺序与 legacy 那条逐字同序：先追加块与链引用（R15），再写链接账，最后记次数（R13）。
 *
 * 失败**不吞**：读不到参数件／块链坏 ⇒ 抛给调用方（`/turn` 里那圈 `try/catch` 记 `gap`，这一轮照旧出话）。
 */
function applyCharterEmergenceRecallOf(input: {
  readonly queryText: string;
  readonly at: number;
  readonly log: (line: string) => void;
}): MemoryV2EmergenceWireReading {
  const params = loadBeliefParams(MEMORY_V2_BELIEF_PARAMS);
  const rawEmergenceParams = readMemoryV2Json(MEMORY_V2_EMERGENCE_PARAMS);
  if (rawEmergenceParams === undefined) throw new Error('[memory-v2] 读不到涌现参数件（阈值来源必须可查）');
  const loaded = readTopicStore(TOPIC_STORE_FILE);
  const blocks: readonly MemoryBlock[] = loaded.store.blocks ?? [];
  let index: MemoryIndex = readMemoryIndex(MEMORY_V2_INDEX_FILE).index;
  const beliefs = readBeliefStore(MEMORY_V2_BELIEF_FILE).beliefs;
  const chains = readExpectationChainStore(params, EXPECTATION_CHAIN_STORE_FILE).chains;
  const links = readRecallLinkFile(MEMORY_V2_LINK_FILE);
  // ① 读侧：全在支持库（只读；返回「该追加什么、该记哪些次数」的读数）。
  const support = emergenceRecallOf({
    queryText: input.queryText,
    chain: blocks,
    index,
    beliefs,
    chains,
    links: links.links,
    now: input.at,
    params: recallEmergenceParamsOf(rawEmergenceParams),
    tokensOf: (text: string) => extractTokens(text),
  });
  const gaps: string[] = [...support.gaps];

  // ② R15 再记忆：按支持库给的纯读数落盘（原文追加；`seg-taken` 之类如实报，不硬来）。
  const remember = support.rememberAgain;
  const again: MemoryV2EmergenceWireReading['rememberAgain'] = Object.freeze({
    appended: remember.appended,
    reason: remember.reason,
    seg: remember.seg,
    blockId: remember.block === null ? null : remember.block.id,
    packedRefs: remember.packedRefs,
    gaps: remember.gaps,
  });
  let appended = false;
  if (remember.appended && remember.block !== null) {
    const block = remember.block;
    writeTopicStore(TOPIC_STORE_FILE, Object.freeze({ ...loaded.store, blocks: remember.chain }));
    for (const ref of remember.packedRefs) {
      const entry = block.entries.find((seen) => seen.ref === ref);
      if (entry === undefined) continue;
      index = withChainRefOf(index, ref, { blockId: block.id, seg: remember.seg, at: entry.at });
    }
    writeRecallLinkFile(MEMORY_V2_LINK_FILE, remember.links, input.at);
    appended = true;
  }

  // ③ R13 命中：只记次数（不加分；完全遗忘的不计——支持库已经过滤掉）。
  for (const ref of support.recallHitRefs) index = withRecallHitOf(index, ref);
  const indexWritten = support.recallHitRefs.length > 0 || appended;
  if (indexWritten) writeMemoryIndex(MEMORY_V2_INDEX_FILE, index);
  input.log(`[memory-v2] 涌现（支持库 ${support.kind}）：命中 ${String(support.emergence.hits.length)}`
    + `（条目 ${String(support.emergence.counts.entry)}／信念 ${String(support.emergence.counts.chain)}`
    + `／期待 ${String(support.emergence.counts.point)}）；`
    + `再记忆 ${remember.appended ? `已追加 ${String(remember.packedRefs.length)} 条` : `未追加(${remember.reason})`}；`
    + `记次数 ${String(support.recallHitRefs.length)} 条`);

  return Object.freeze({
    emergence: support.emergence,
    rememberAgain: again,
    recallHits: support.recallHitRefs.length,
    linkFile: MEMORY_V2_LINK_FILE,
    indexWritten,
    gaps: Object.freeze(gaps) as readonly string[],
  });
}

/**
 * **出话之前的涌现 ＝ 再记忆**（R14／R15；展示层不在本单范围——提示词里怎么摆归
 * 卡片 `t-mwzy6h11-ya3thm`，本函数只做记忆子系统内部的事）。
 *
 * - 三定位：内容重合→条目；与**当前**信念重合→链式；与 **open 且未过期**期待重合→段点；
 * - 命中 ⇒ R15 再记忆：**原文**追加为新区块（`recall-emergence.ts:rememberAgainOf` → T1 的 `packSegmentOf`＋`appendBlock`），
 *   带 `originRef` 账；该时段已有块 ⇒ `reason:'seg-taken'` 如实报（已知设计冲突，见 T4 报告）；
 * - R13：命中**只记次数**（索引 `recallCount`），**不加任何分**。
 */
export function memoryV2EmergenceWireOf(input: MemoryV2EmergenceWireInput): MemoryV2EmergenceWireReading {
  const log = input.log ?? defaultSignalLog;
  const topicStoreFile = input.topicStoreFile ?? TOPIC_STORE_FILE;
  const indexFile = input.indexFile ?? MEMORY_V2_INDEX_FILE;
  const paramsFile = input.paramsFile ?? MEMORY_V2_BELIEF_PARAMS;
  const beliefStoreFile = input.beliefStoreFile ?? 'app/runtime/beliefs.json';
  const chainFile = input.chainFile ?? EXPECTATION_CHAIN_STORE_FILE;
  const linkFile = input.linkFile ?? MEMORY_V2_LINK_FILE;
  const gaps: string[] = [];
  if (input.queryText.trim() === '') throw new Error('[memory-v2] queryText 不许为空（不编查询）');
  const params = loadBeliefParams(paramsFile);
  const rawEmergenceParams = readMemoryV2Json(input.emergenceParamsFile ?? MEMORY_V2_EMERGENCE_PARAMS);
  if (rawEmergenceParams === undefined) throw new Error(`[memory-v2] 读不到涌现参数件（阈值来源必须可查）`);
  const emergenceParams = recallEmergenceParamsOf(rawEmergenceParams);
  const loaded = readTopicStore(topicStoreFile);
  const blocks: readonly MemoryBlock[] = loaded.store.blocks ?? [];
  let index: MemoryIndex = readMemoryIndex(indexFile).index;
  const beliefs = readBeliefStore(beliefStoreFile).beliefs;
  const chains = readExpectationChainStore(params, chainFile).chains;
  const links = readRecallLinkFile(linkFile);
  const tokens = input.tokens === undefined
    ? extractTokens(input.queryText)
    : input.tokens;
  // 〔memory-v2 覆盖版·R9–R11〕涌现也走同一份遗忘投影：完全遗忘的不再被想起来；
  //   只剩词元的条目不再把清空前的原文重新写回去（只读展示仍给词元）。
  const projected = projectChainForRead({ chain: blocks, index, chains, now: input.at });
  const emergence = recallEmergenceOf({
    query: Object.freeze({ text: input.queryText, tokens: Object.freeze([...tokens]) as readonly string[] }),
    blocks: projected.chain,
    index,
    beliefs,
    chains,
    links: links.links,
    params: emergenceParams,
    tokensOf: (text: string) => extractTokens(text),
    now: input.at,
  });
  for (const gap of emergence.gaps) gaps.push(gap);
  if (projected.forgotten > 0 || projected.tokensOnly > 0) {
    log(`[memory-v2] 涌现前的遗忘投影：kept=${String(projected.kept)} tokensOnly=${String(projected.tokensOnly)} forgotten=${String(projected.forgotten)}`);
  }
  const forgotten = new Set(projected.forgottenRefs);
  const tokensOnly = new Set(projected.tokensOnlyRefs);
  const refsOfHit = (hit: RecallEmergenceReading['hits'][number]): readonly string[] =>
    hit.originRefs.length > 0 ? hit.originRefs : [hit.entryRef];
  const visibleHits = emergence.hits.filter((hit) => refsOfHit(hit).every((ref) => !forgotten.has(ref)));
  const rememberHits = visibleHits.filter((hit) => refsOfHit(hit).every((ref) => !tokensOnly.has(ref)));

  // ── R15 再记忆：只追加原文 ─────────────────────────────────────────────────
  let again: MemoryV2EmergenceWireReading['rememberAgain'] = null;
  let appendedBlockId: string | null = null;
  if (rememberHits.length > 0) {
    const remember = rememberAgainOf({ chain: blocks, hits: rememberHits, at: input.at, existingLinks: links.links });
    for (const gap of remember.gaps) gaps.push(gap);
    again = Object.freeze({
      appended: remember.appended,
      reason: remember.reason,
      seg: remember.seg,
      blockId: remember.block === null ? null : remember.block.id,
      packedRefs: remember.packedRefs,
      gaps: remember.gaps,
    });
    if (remember.appended && remember.block !== null) {
      const block = remember.block;
      appendedBlockId = block.id;
      writeTopicStore(topicStoreFile, Object.freeze({ ...loaded.store, blocks: remember.chain }));
      for (const ref of remember.packedRefs) {
        const entry = block.entries.find((seen) => seen.ref === ref);
        if (entry === undefined) continue;
        index = withChainRefOf(index, ref, { blockId: block.id, seg: remember.seg, at: entry.at });
      }
      writeRecallLinkFile(linkFile, remember.links, input.at);
    }
  }

  // ── R13 命中：只记次数（不加分；完全遗忘的不计） ───────────────────────────
  const refs = new Set<string>();
  for (const hit of visibleHits) {
    for (const ref of hit.originRefs) if (ref !== '') refs.add(ref);
    if (hit.entryRef !== '') refs.add(hit.entryRef);
  }
  for (const ref of refs) index = withRecallHitOf(index, ref);
  const indexWritten = refs.size > 0 || appendedBlockId !== null;
  if (indexWritten) writeMemoryIndex(indexFile, index);
  log(`[memory-v2] 涌现：命中 ${String(emergence.hits.length)}（条目 ${String(emergence.counts.entry)}／信念 ${String(emergence.counts.chain)}／期待 ${String(emergence.counts.point)}）；`
    + `再记忆 ${again === null ? '（无命中）' : `${again.appended ? '已追加' : `未追加(${again.reason})`}`}；记次数 ${String(refs.size)} 条`);

  return Object.freeze({
    emergence,
    rememberAgain: again,
    recallHits: refs.size,
    linkFile,
    indexWritten,
    gaps: Object.freeze(gaps) as readonly string[],
  });
}
