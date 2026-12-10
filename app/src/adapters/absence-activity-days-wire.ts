/**
 * adapters/absence-activity-days-wire.ts —— **活动日账本的读写口**（`core/absence/activity-days.ts` 的落盘侧）
 *
 * ## 为什么单独一个文件
 * 〔TASK-ABSENCE-RETENTION〕缺勤判定的三处事件来源都会被保留策略删（轮档留 50、聊天记录留 500 行），
 * 记录被删过的日子会被误判成「零事件」⇒ 凭空记一笔缺勤。账本把「这一天有过事件」这件事**提前**写进
 * `app/runtime/absence-activity-days.json`（只增不删、不归任何清理策略管），判定时再拿它对一遍。
 *
 * ## 落盘口径
 * - 位置：`app/runtime/absence-activity-days.json`（跟她别的运行态件同一层，不进仓）；
 * - 原子写：先写 `<file>.tmp` 再 rename 覆盖（半份文件不会上台）；
 * - 坏文件**不删不覆盖**（读不出来就只用空的判，并把原因交回调用方记 gap）——账本被手改坏时宁可少判，
 *   不可把历史一笔抹掉；
 * - 日键由 `core/refresh.ts:dayKeyAt` 给（与缺勤扫描同一个日切点；本件不另发明日边界）。
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dayKeyAt } from '../core/refresh.js';
import type { DayCut } from '../core/scheduler.js';
import {
  activityDaysText,
  emptyActivityDays,
  noteActivityDay,
  parseActivityDays,
  type ActivityDayLedger,
} from '../core/absence/activity-days.js';

/** 缺省落点（产品运行态；不进仓）。 */
export const ABSENCE_ACTIVITY_DAYS_FILE = 'app/runtime/absence-activity-days.json';

/** 读结果：`exists:false` ⇒ 还没有账本（不是错）。 */
export interface ActivityDayLedgerRead {
  readonly ledger: ActivityDayLedger;
  readonly exists: boolean;
  readonly problems: readonly string[];
}

/** 读账本（缺文件 ⇒ 空账本；坏文件 ⇒ 空账本 ＋ problems，**不动盘**）。 */
export function readActivityDayLedger(file: string = ABSENCE_ACTIVITY_DAYS_FILE): ActivityDayLedgerRead {
  if (!existsSync(file)) return { ledger: emptyActivityDays(), exists: false, problems: [] };
  try {
    const raw: unknown = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
    const parsed = parseActivityDays(raw);
    return { ledger: parsed.ledger, exists: true, problems: parsed.problems };
  } catch (error) {
    return { ledger: emptyActivityDays(), exists: true, problems: [`账本读不出来（${error instanceof Error ? error.message : String(error)}）`] };
  }
}

/** 写账本（原子：tmp → rename；空账本也照写，形状稳定）。 */
export function writeActivityDayLedger(ledger: ActivityDayLedger, file: string = ABSENCE_ACTIVITY_DAYS_FILE): void {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, activityDaysText(ledger), 'utf8');
  renameSync(tmp, file);
}

/**
 * **记一次活动**（把一个事件时刻换算成日键，合并进账本）。
 * 严格版：读盘／写盘出错就抛（缺勤扫描侧接住后记进 gap，不静默当写成了）。
 * @returns 这次记的是哪一天
 */
export function recordActivityAt(input: { readonly at: number; readonly cut: DayCut; readonly file?: string }): { readonly dayKey: string; readonly written: boolean } {
  const file = input.file ?? ABSENCE_ACTIVITY_DAYS_FILE;
  const dayKey = dayKeyAt(input.at, input.cut);
  const before = readActivityDayLedger(file);
  const next = noteActivityDay(before.ledger, { dayKey, at: input.at });
  writeActivityDayLedger(next, file);
  return { dayKey, written: true };
}

/**
 * **记一次活动（不打断调用方）**：给回合写盘这条路用 —— 账本写不进去不该让这一轮说话失败。
 * 失败只回 `{ ok:false, gap }`，由调用方按自己的方式留痕（回合回执里看得见）。
 */
export function recordActivityAtBestEffort(input: { readonly at: number; readonly cut: DayCut; readonly file?: string }): { readonly ok: boolean; readonly dayKey: string | null; readonly gap: string | null } {
  try {
    const done = recordActivityAt(input);
    return { ok: true, dayKey: done.dayKey, gap: null };
  } catch (error) {
    return { ok: false, dayKey: null, gap: error instanceof Error ? error.message : String(error) };
  }
}
