/**
 * core/main-deps.ts —— `createMain` 的**注入面**（钟／缓存／游标／号发生器／产物落点／门／钩子／逐步 trace）。
 */
import type { ClockSource } from '../ports/clock.js';
import type { Signal } from './events.js';
import type { CachePort } from './main-contract.js';
import type { GatePolicy } from './main-types.js';
import type { MainArtifacts } from './main-io-types.js';
import type { RequestQueueInjection } from './main-request-types.js';
import type { StepTrace } from './trace/step-trace.js';

export interface MainDeps {
  readonly clock: ClockSource;
  /**
   * 〔B-31〕**请求队列设置**（可选）：上限（产品侧由装配读 `app/data/request-queue.json` 注入）、
   * 上限出处（读数用）、观测时钟（只写收据时刻）。
   * 不注入 ⇒ 上限取 `core/request-queue.ts:DEFAULT_REQUEST_QUEUE_CAPACITY`（与数据件同值的兜底）、
   * 收据的 `startedAt`／`finishedAt` 为 `null`（本件不为此读钟——〔B-30〕main 内 0 读钟）。
   */
  readonly requestQueue?: RequestQueueInjection;
  /**
   * 缓存端口（**可选**）：不传 ⇒ 自建落盘端口（`<cacheRoot>/<owner>.json`，原子写＋按龄清过期）。
   * 传了就用传的（自测／分片跑换内存端口或换目录）。
   */
  readonly cache?: CachePort;
  /**
   * 〔H35·F1〕缓存片区目录——**必注入**（缺 ⇒ `createMain` 当场抛并点名 `MainDeps.cacheRoot`）。
   * 删掉了旧的 `deps.cacheRoot ?? CACHE_ROOT` 自定位：产品落点是**装配的决定**，不是 main 的缺省。
   */
  readonly cacheRoot?: string;
  /** 缓存条目最长存活秒数（只在 `cache` 缺省时生效；缺省＝7 天，见 `disk-port.ts`）。 */
  readonly cacheMaxAge?: number;
  /**
   * 〔H35·F1〕游标文件——**必注入**（缺 ⇒ `createMain` 当场抛并点名 `MainDeps.cursorFile`）。
   * 删掉了旧的 `deps.cursorFile ?? CURSOR_FILE` 自定位；`CURSOR_FILE` 只是装配侧可用的产品路径常量。
   */
  readonly cursorFile?: string;
  /**
   * 〔H39·FB·B1〕**号发生器文件**（存下一个可用信号号；与游标解耦，见 `SEQ_SCHEMA` 那一段）。
   * 不注入 ⇒ 取注入的 `cursorFile` **同目录**下的 `seq.json`（从注入落点推兄弟路径，不自定位）。
   */
  readonly seqFile?: string;
  /**
   * 〔H35·F1〕**产物落点**（`root/state.json`、`root/steps.jsonl`、`root/diary/*`、`turns/*.json`、`diary/*.md`）。
   * 三格必注入：读到/入队到哪一格，就在那一格**当场抛并点名**（`MainDeps.artifacts.<键>`）。
   * 注：不注入 `artifacts` 时 main 仍可建（只跑缓存与游标），但任何产物落盘都会抛——不是静默跳过。
   */
  readonly artifacts?: MainArtifacts;
  readonly gate?: GatePolicy;
  /**
   * `S2`（`h27`）**每条信号处理之前**的钩子——到期结算就挂在这里
   * （`createWiredMain({settlement})` 把 `DueSettlement.run` 接上）。
   *
   * 口径：`pump()` 在**派发本条信号之前**调一次；`now` ＝本轮 `roundAt`（〔B-30〕main 不读钟），
   * 与本次派发用的是**同一个数**。钩子抛错 ⇒ 本条信号**不派发**、`stopped='error'`、游标不前移（与处理器抛错同口径）。
   *
   * `S3`（`h27`）追加：钩子的**返回值会被当读数读一次**（`unknown`，不参与判定）——到期结算回交的
   * `SettlementRunReport` 就靠这一格进逐步 trace（见 `core/trace/step-trace.ts:settlementStepRows`）。
   * 返回 `void` 的旧钩子照样可用（结构上可赋值）。
   */
  readonly beforeSignal?: (signal: Signal, now: number) => unknown;
  /**
   * `S3`（`h27`）：**逐步 trace**（每模块／每结算步一行，落 `app/runtime/trace/steps.jsonl`）。
   * - **不传** ⇒ 用缺省件（`createStepTrace()`，路径 `STEP_TRACE_FILE`）；
   * - `null` ⇒ **明确不记**（自测想安静时给 `null`，不是「不传」）；
   * - 传自己的 recorder ⇒ 落到别处（仪器／判据用）。
   *
   * 〔H39·FE〕**重算装配必须给 `null`**（或自己的 recorder 落副本）：`steps.jsonl` 只追加，
   * 用缺省件重算一遍就多一行，判据「算两遍」当场被自己的留痕打破。理由见文件头「重算口径」。
   */
  readonly stepTrace?: StepTrace | null;
}
