/**
 * adapters/diary-read.ts —— **日记的只读取料口**（`diary.read` 工具的数据源）
 *
 * 口径：只读 `app/runtime/diary/<YYYY-MM-DD>.md`（日切与 `diary-port.ts:createDiaryPort` 的同一落点），
 * 把每篇文件变成 `types/memory.ts:DiaryEntry` 的形状，交给 core 的 `searchDiary` 做匹配。
 * **不新造检索算法**：匹配仍归 `core/retrieval-tools.ts:searchDiary`。
 *
 * - 缺目录 ⇒ 空库（还没写过日记，不是错误）；
 * - 坏文件 ⇒ 如实抛（读口不吞，调用方那一轮记缺口）；
 * - 封存：本件不读封存表（产品现状没有封存落点）⇒ `sealedDates: []`，不假装有。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DiaryEntry } from '../types/memory.js';

/** 产品日记落点（与 `diary-port.ts` 缺省同值）。 */
export const DIARY_READ_DIR = 'app/runtime/diary';

const DAY_FILE = /^\d{4}-\d{2}-\d{2}\.md$/u;

/** 一篇日记文件 → 正文（去掉 `# 日期` 标题行；其余原样，含时段小标题）。 */
function bodyOf(raw: string, date: string): string {
  const text = raw.replace(/^\uFEFF/u, '');
  const lines = text.split(/\r?\n/u);
  if (lines.length > 0 && lines[0].trim() === `# ${date}`) lines.shift();
  return lines.join('\n').trim();
}

/** 读一趟日记库（缺目录 ⇒ 空；坏文件 ⇒ 抛）。 */
export function readDiarySource(dir: string = DIARY_READ_DIR): { readonly entries: readonly DiaryEntry[]; readonly sealedDates: readonly string[] } {
  if (!existsSync(dir)) return { entries: [], sealedDates: [] };
  const files = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && DAY_FILE.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  const entries: DiaryEntry[] = [];
  for (const file of files) {
    const date = file.slice(0, 'YYYY-MM-DD'.length);
    const text = bodyOf(readFileSync(join(dir, file), 'utf8'), date);
    if (text === '') continue;
    entries.push({
      date,
      state: '有内容',
      author: '她',
      text,
      trace: '',
      inferred: false,
      backfilled: false,
    });
  }
  return { entries, sealedDates: [] };
}
