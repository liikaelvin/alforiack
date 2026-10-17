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
}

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
