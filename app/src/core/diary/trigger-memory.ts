/**
 * core/diary/trigger-memory.ts —— **记忆库 → 两个日期集**（D1 的欠账锚点来源）
 *
 * ## 为什么要有这一件
 * 改前「欠账」只认本片区台账（`app/runtime/cache/diary.json`）：**台账为空时首个观测日＝今天 ⇒ 永远无欠账 ⇒ 永不补写**
 * （产品 E2E 里只见 `diary/skipped`、从没产出过日记文件，正是这条）。简报 D1 的欠账口径是
 * 「**昨天有记忆但没有 `ok` 日记**」——所以「有记忆」这件事必须从记忆库读，而不是从日记台账猜。
 *
 * ## 读什么（都是**事实**，不是判定）
 * - `memoryDates`：记忆条目／碎片上载明的时刻（`at`／`firstAt`／`lastAt`／`when`）落到的日键 ⇒ **那天有记忆**；
 * - `writtenDates`：其中 `kind='diary'` 条目的 `when` 落到的日键 ⇒ **那天已写过日记**
 *   （台账 7 天过期也不丢锚点）。
 *
 * ## 纪律
 * - **只读**记忆库，本件不写它；日记条目由 `core/memory/diary-write.ts` 写（写入口不新增）。
 * - **不猜**：文件不存在 ⇒ 两集皆空（＝还没有记忆，不是错）；文件在但读不了／`entries`／`atoms` 不是数组 ⇒ **抛**。
 * - **不缓存**：`app/src/adapters/node-builtins.d.ts` 只声明了 `readFileSync`／`existsSync`（无 `statSync`），
 *   拿不到 mtime 就无法安全失效缓存 ⇒ 每次现读现解（`app/runtime/memory.json` 32 KB，开销可忽略）。
 * - **行级容错**：单行不是对象 ⇒ 跳过（不因为一条坏行让整天判不出）；字段不是有限正数 ⇒ 该字段不算时刻。
 */
import { existsSync, readFileSync } from 'node:fs';
import { dayKey } from './library.js';
import { DIARY_ENTRY_KIND, type DiaryDayCut } from './trigger-ledger.js';

/** 记忆库文件（与 `core/refresh-config.ts:REFRESH_CONFIG_FILE` 同一种相对路径口径；**只读**）。 */
export const DIARY_MEMORY_FILE = 'app/runtime/memory.json';

/** 记忆里能当「时刻」用的字段（记忆条目 `at`／`firstAt`／`lastAt`，日记条目另有 `when`）。 */
const MEMORY_TIME_KEYS = ['at', 'firstAt', 'lastAt', 'when'] as const;

/** 从记忆库两列（`entries[]`／`atoms[]`）读出的两个日期集（都是事实读出，不是判定）。 */
export interface DiaryMemoryDates {
  /** 有记忆的日键（任一时刻字段落在这一天）——**「昨天有记忆」的判据来源**。 */
  readonly memoryDates: readonly string[];
  /** `kind='diary'` 条目 `when` 落到的日键——**「已写过日记」**（台账过期也不丢锚点）。 */
  readonly writtenDates: readonly string[];
}

/** 记忆库行 → 两个日期集（纯函数；非对象行直接不理，不抛）。 */
export function scanMemoryRows(rows: readonly unknown[], dayCut: DiaryDayCut): DiaryMemoryDates {
  const memory = new Set<string>();
  const written = new Set<string>();
  for (const row of rows) {
    if (typeof row !== 'object' || row === null || Array.isArray(row)) continue;
    const bag = row as Readonly<Record<string, unknown>>;
    const isDiary = bag['kind'] === DIARY_ENTRY_KIND;
    for (const key of MEMORY_TIME_KEYS) {
      const value = bag[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue;
      const date = dayKey(value, dayCut.offsetHours, dayCut.splitHour);
      memory.add(date);
      if (isDiary) written.add(date);
    }
  }
  const sorted = (set: Set<string>): readonly string[] => [...set].sort((left, right) => left.localeCompare(right));
  return { memoryDates: sorted(memory), writtenDates: sorted(written) };
}

/**
 * 从记忆库文件读两个日期集。**文件不存在 ⇒ 两集皆空**（＝还没有任何记忆，不是错）；
 * 文件在但读不了／不是对象／`entries`／`atoms` 都不是数组 ⇒ **抛**（不静默当空集）。
 */
export function scanMemoryFile(file: string, dayCut: DiaryDayCut): DiaryMemoryDates {
  if (!existsSync(file)) return { memoryDates: [], writtenDates: [] };
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`记忆库读不了（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`记忆库不是合法 JSON（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error(`记忆库不是对象（${file}）`);
  const bag = parsed as Readonly<Record<string, unknown>>;
  const rows: unknown[] = [];
  const columns: readonly string[] = ['entries', 'atoms'];
  for (const column of columns) {
    const value = bag[column];
    if (value === undefined) continue;
    if (!Array.isArray(value)) throw new Error(`记忆库 ${file} 的 ${column} 不是数组`);
    rows.push(...value);
  }
  return scanMemoryRows(rows, dayCut);
}
