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


// ── 按职责拆出后**再导出**：对外名字与形状一个字不变（实现只在各自模块里一份）。 ──
export { compileReceiptOf } from './ui-api-init-extra.js';
/**
 * 初始化会话（**内存态**；由调用方持有，服务层不落全局）。
 * `task-177`：**型搬去 `ui-api-world-types.ts`**（只为不与世界那条路由成环），
 * **导出位置不变**（既有调用方仍从 `ui-api.js` 取它）。
 */
export type { InitSession, WorldRead } from './ui-api-world-types.js';

export { READ_ACTIONS, LEGACY_TURN_BYPASS, LANDS_ON, type UiApiConfig, type UiWriteApiConfig } from './ui-api-config.js';

// 〔为什么它留在这里〕写入口清单是**对外的契约数**（`check-code-health` ⑥ 在 `adapters/ui-api.ts` 上
// 数它；「写入口恰 5 条」是硬判据）。拆分后其余常量搬去 `ui-api-config.ts`，这一条仍留在出口文件，
// 判据与数法都不用动。
/**
 * **动作全集**：**写**动作（**只允许两个既定动作**：初始化「写档案／确认」＋「对话一轮」）。
 * - `POST /init/archive`＝初始化：**写档案**（既定①）
 * - `POST /init/compile`＝初始化内部步骤（**编译**：不改她、只本地算，属初始化环节）
 * - `POST /init/confirm`＝初始化：**确认**（既定②）
 * - `POST /init/restart`＝初始化内部步骤（**重来**：**确认后拒绝**；属初始化环节，不是新写入口）
 * - `POST /turn`＝**对话一轮**（既定②之外的既定动作）
 */
export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
export { buildUiRoutes } from './ui-api-routes-read.js';
export { buildWriteRoutes } from './ui-api-routes-write.js';
export { FEEDBACK_WRITE_ACTIONS } from './ui-api-feedback.js';
export { buildPromptLogBlock, v2LogBlockOf, type PromptLogBlockInput } from './ui-api-prompt-log.js';
export { stableIdentityOfBlocks, STABLE_IDENTITY_FILE } from './ui-api-stable-identity.js';
export { daypartTurnIndexOf } from './ui-api-turn-shared.js';
export { CREED_POST_MODEL_CALLS_PER_PEG } from './ui-api-creed-post.js';
export { worldDialogueComposeOf, turnForOpenAi, type OpenAiTurnReadout } from './ui-api-turn-openai.js';
export { memoryV2TidyWireOf, type MemoryV2PegNode, type MemoryV2TidyWireInput, type MemoryV2TidyWireReading } from './ui-api-memory-v2-tidy.js';
export { memoryV2EmergenceWireOf, type MemoryV2EmergenceWireInput, type MemoryV2EmergenceWireReading } from './ui-api-memory-v2-emergence.js';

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

// ── `task-139` 拆分：按域拆出后**再导出**，保持**既有导出名与形状不变**
// 【C 类第三批 · 改动③】此处原有一句 `import { diarySummary } from '../core/diary/library.js';`——
// `task-139` 把「她自己的东西」三条只读路由拆去 `ui-api-self.ts` 后，**本文件不再使用它**（文件内 0 处调用）。
// 留着的唯一效果是让人以为「日记读入口挂在本文件」（`design-code-diary.md` L27 引的即此句）⇒ **已摘掉**。
// 日记／记忆／关系三条读入口的真实落点＝`./ui-api-self.ts` 的 `buildSelfRoutes`（`diarySummary(config.diaryLibrary)`）。
export { buildSelfRoutes } from './ui-api-self.js';
export type { SelfViewConfig } from './ui-api-self.js';
export { PAIR_QR_FIELDS, buildPairRoutes } from './ui-api-pair.js';
export type { PairRouteConfig } from './ui-api-pair.js';
