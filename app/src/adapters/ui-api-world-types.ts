/**
 * adapters/ui-api-world-types.ts —— **世界两维读回的"型"**（`task-177`）
 *
 * 单独一个文件只为**不与 `ui-api.ts` 成环**（`ui-api.ts` 要用它，它又要被 `ui-api-world.ts` 用）。
 * **没有任何运行时代码**：只有两个类型。
 */

import type { WorldSelection } from '../core/compile/world.js';
import type { ArchiveInput } from '../types/archive.js';

/**
 * 初始化会话（**内存态**；由调用方持有，服务层不落全局）。
 * ⚠️ 本型**仍从 `ui-api.ts` 再导出**（既有调用方 `cli/mobile-client-smoke.ts`／`cli/ui-shell.ts`
 * 是从 `ui-api.js` 取它的）⇒ **导出位置不许换**。
 */
export interface InitSession {
  archive: ArchiveInput | null;
  compileFingerprint: string | null;
  confirmedAtEpochSeconds: number | null;
  /**
   * **世界两维的选择**（`task-172`；`S1b`）——**可选字段**。
   * ⚠️ **必须可选**：`cli/mobile-client-smoke.ts` 等既有构造点**不在本单写域**，按老形状
   *    `{archive, compileFingerprint, confirmedAtEpochSeconds}` 构造会话 ⇒ 加必填字段会**编译不过**。
   * 语义：**只是承载**（`team/spec-world-params.md` §1 注：世界与那 29 项**并列、互不干涉**）；
   * **不参与任何计算**（不进 `compileChain` 的输入、不改指纹、不进任何公式）。
   * `task-177`：本字段仍是**进程内存**（重启不留）——**持久化落在既有的 `statePath` 那份文件里**
   *   （顶层键 `world`；由 `POST /init/confirm` 写、`GET /init/world` 在会话没有时读回）。
   */
  world?: WorldSelection | null;
  /**
   * **世界种子**（`初始化清单.md` L78「用户填,或随机」）——`POST /init/archive` 的 `body.world.seed` 带来，
   * `POST /init/confirm` 那一刻随**世界形状**一起落进 `statePath` 的 `world` 块。可选（缺 ⇒ 落 `''`＋`seedSource:'random'`）；
   * **本件不抽随机**（core 零 `Math.random`），随机那一档由初始化侧抽好再给。
   */
  worldSeed?: string | null;
  /**
   * **编译回执**（`B` 单新增；可选）——`POST /init/compile` 当场把 `{fingerprint, outputKeys, outputBytes}` 记在这里，
   * 供 `GET /init/state`（确认后的只读快照）与 `GET /init/compose` 读**同一份**。
   * 为什么另开一个字段而不复用 `compileFingerprint`：指纹只是摘要的一部分，`outputKeys`／`outputBytes`
   * 原先**只出现在 `/init/compile` 的响应里**（A 单 §4：确认后读不回）。旧字段一字未动，旧调用方不必改。
   */
  compileSummary?: { readonly fingerprint: string; readonly outputKeys: readonly string[]; readonly outputBytes: number } | null;
  /**
   * 〔R50〕**`/init/profile` 当次算出的那一份**（可选；`POST`／`GET /init/profile` 成功后由
   * `adapters/ui-api-r37.ts` 存进来）。`POST /init/confirm` 拿它落进断面 `initParams` 块
   * （`core/init/init-params.ts`）——**只搬不算**：落盘的就是这里这一份，逐位可对。
   * - 缺（本次确认前没走 `/init/profile`）⇒ 不落盘、如实回 `written:false`，
   *   **不拿 `classId` 现算一份顶替**（那会变成「另一份参数」）。
   * - 字段可选：既有构造点（`cli/mobile-client-smoke.ts` 等，不在本单写域）按老形状构造会话不会被打破。
   */
  initProfile?: ProfileResponse | null;
}

/** 〔R50〕`/init/profile` 的返回体（＝`adapters/init-profile.ts:ProfileResponse`；这里只取类型，不成环）。 */
export type ProfileResponse = import('./init-profile.js').ProfileResponse;

/** 世界两维读回的**来源**（读数要能分辨"会话里的"还是"盘上留的"）。 */
export type WorldReadSource = 'session' | 'state-file' | 'none';

/** 世界两维读回的结论（`GET /init/world` 的四件读数）。 */
export interface WorldRead {
  readonly stored: boolean;
  readonly world: WorldSelection | null;
  readonly source: WorldReadSource;
  /** 内存会话里此刻有没有（`task-172` 的旧读数；**盘上读回不算**）。 */
  readonly carriedInSession: boolean;
  readonly reason: string | null;
}
