/**
 * `ui-api-config.ts` —— **UI 接口面的配置与动作清单**（从 `ui-api.ts` 按职责拆出）。
 *
 * 只放"入口拿什么、服务端认哪些动作"的声明与常量；路由装配在 `ui-api-routes-*.ts`。
 */

import { type PluginHost } from '../core/plugin/index.js';
import { presentExpression, presentedLabels } from '../core/shell/presentation.js';
import { traceReadings } from '../core/shell/trace.js';
import { readStateFile } from './file-inputs.js';
import { type EntryInitProducts } from './entry-pipeline.js';
// 〔H93·cw〕**觉醒度注入**的类型面：切点／边界／两保底时长／本轮测量值**全部由调用方给**（`core/numeric/awareness.ts` 口径）。
// 产品侧**没有真实数值来源**（L80「未定」）⇒ 本入口不给 ⇒ `PipelineResult.awareness` 恒 `not-injected`
// ⇒ `core/reply.ts` 的六档静默闸不触发 ⇒ **行为与改前逐字相同**。给了 ⇒ 才判「回不回」。
import type { PipelineAwarenessDeps, PipelineCognitionDeps } from '../core/pipeline.js';
import { SNAPSHOT_FILE } from '../core/snapshot.js';
import { MAIN_CACHE_ROOT, createSignalBridge } from './ui-api-wired.js';
import { draftPositionsOf } from './init-preset.js';
import { conversionRouteHandler, typeRouteHandler } from './init-status.js';
import type { InitSession } from './ui-api-world-types.js';
import { type WxRefreshAssembly } from './wx-refresh.js';
import { runTurn } from '../core/turn.js';
import type { ExtractionRecord, ParameterSpec } from '../types/evidence.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { MemoryEntry as RetrievalMemoryEntry } from '../core/retrieval-tools.js';
import { stderr } from 'node:process';

import { buildUiRoutes } from './ui-api-routes-read.js';
import { runTurnRound } from './ui-api-turn-round.js';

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
