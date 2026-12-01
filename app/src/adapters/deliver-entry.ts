/**
 * adapters/deliver-entry.ts —— **两入口的送达同形**（`w-deliver`）
 *
 * `/turn` 与 CLI 的区别只在宿主外壳；**交付字段与次序只有一个出处**＝`entry-pipeline.ts` 的 `deliverPending`
 * （`{at, text, memoryId}` 数组、按 `at` 升序）。本件把「入口配送」串成一步：
 * `settleAtEntry`（结算＋判断，**纯算、不调模型**）→ `deliverPending`（甲案：不丢、不并、不改时间）
 * → `clearDelivered`（交付后清空，落回**同一份断面**；落盘仍由调用方走既有 `writeSnapshot` ⇒ 写入口仍恰 5 条）。
 * 缺配置文件 ⇒ **降级为「未做」并写明原因**：队列原样留在断面里（下次重试、不丢事件），整轮对话不受影响。
 */
import type { Snapshot } from '../core/snapshot.js';
import type { ClockSource } from '../ports/clock.js';
import { clearedState, deliverPending, settleAtEntry, withSettleState, type DeliveryItem, type EntrySettleRun } from './entry-pipeline.js';

/** 一次入口配送的证据：结算读数（`null`＝没结成）、交付清单（两入口同形）、依据／降级说明。 */
export interface EntryDelivery {
  readonly settle: EntrySettleRun | null;
  readonly pendingEvents: readonly DeliveryItem[];
  readonly note: string;
}

/** 入口配送：结算是**读**、结果写断面；`snapshotFile` 只给自跑换路径用（缺省＝单一事实源那份）。 */
export function deliverAtEntry(clock: ClockSource, snapshotFile?: string): EntryDelivery {
  try {
    const settle = settleAtEntry({ clock, ...(snapshotFile === undefined ? {} : { snapshotFile }) });
    return { settle, pendingEvents: deliverPending(settle.pending), note: settle.reason };
  } catch (error) {
    return { settle: null, pendingEvents: [], note: `送达未做（结算不可用 ⇒ 队列原样留着）：${(error as Error).message}` };
  }
}

/** 交付后清空队列：在**本轮写回后的断面**上盖结算状态（`lastRefreshAt` 取结算那一次的值；空队列＝已送达）。 */
export function clearDelivered(after: Snapshot, delivery: EntryDelivery): Snapshot {
  return delivery.settle === null ? after : withSettleState(after, clearedState(delivery.settle.state));
}
