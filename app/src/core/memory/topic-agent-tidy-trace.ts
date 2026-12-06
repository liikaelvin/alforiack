/**
 * core/memory/topic-agent-tidy-trace.ts —— 读数：库的树打印（桩／未成条池／太泛池，纯函数）。
 */

import { fail, isRecord } from './topic-agent-shared.js';
import { tidyCompressSeqs, type TidyPegTable } from './topic-agent-tidy-data.js';
import { tooGenericPoolOf, type TidyStore } from './topic-agent-tidy-store.js';

/**
 * 树打印（读数用，纯函数）：全部桩（36 个全列，空桩也列）＋各自 entries（按时间升序），另列未成条池与太泛池。
 * 桩标题＝`桩 id ＋ 定义句`；未成条池按 `at` 升序，带池级 `expireAt`；太泛池逐条带 `expireAt`（H312）。
 */
export function tidyTraceMarkdown(store: TidyStore, table: TidyPegTable): string {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`tidyTraceMarkdown.store 须为库：${JSON.stringify(store)}`);
  if (!isRecord(table) || !Array.isArray(table.faces)) fail('tidyTraceMarkdown.table 须为桩表');
  const lines: string[] = [];
  const byPeg = new Map(store.pegs.map((node) => [node.peg, node]));
  const stamp = (at: number): string => (at > 0 ? new Date(at).toISOString() : '—');
  for (const face of table.faces) {
    lines.push(`## 面 ${face.id}｜${face.name}（${face.poles[0]} ⇄ ${face.poles[1]}）`, '');
    for (const peg of face.pegs) {
      const node = byPeg.get(peg.id);
      const entries = node === undefined ? [] : [...node.entries].sort((a, b) => (a.at - b.at) || a.segmentId.localeCompare(b.segmentId));
      lines.push(`### ${peg.id}｜${peg.topic}`);
      lines.push('');
      if (entries.length === 0) {
        lines.push('（空桩：本批没有 entry）', '');
        continue;
      }
      lines.push(`entries ${String(entries.length)} 条：`, '');
      for (const entry of entries) {
        lines.push(`- ${stamp(entry.at)}｜${entry.segmentId}｜句 ${tidyCompressSeqs(entry.sentences)}｜ties=${String(entry.ties)}｜${entry.summary}`);
      }
      lines.push('');
    }
  }
  const pool = [...store.unpegged.items].sort((a, b) => (a.at - b.at) || a.segmentId.localeCompare(b.segmentId));
  lines.push('## 未成条池（不落桩、不进检索）', '');
  lines.push(`- 条数：${String(pool.length)}`);
  lines.push(`- 池级 expireAt：${stamp(store.unpegged.expireAt)}（＝最近一条 at + 1 小时）`);
  lines.push('');
  for (const item of pool) {
    lines.push(`- ${stamp(item.at)}｜${item.segmentId}｜句 ${tidyCompressSeqs(item.sentences)}｜${item.summary}`);
  }
  const genericItems = tooGenericPoolOf(store).items;
  lines.push('', '## 太泛池（H312：三跑打平／接不上任何桩 ⇒ 太泛；不落桩、不进检索、1 小时 DDL 真删）', '');
  lines.push(`- 条数：${String(genericItems.length)}`);
  lines.push('');
  for (const item of genericItems) {
    const runs = item.runs.map((run) => `${run.face === '' ? '—' : run.face}／${run.peg === '' ? '—' : run.peg}（ties=${String(run.ties)}）`).join('｜');
    lines.push(`- ${stamp(item.at)}｜到期 ${stamp(item.expireAt)}｜${item.segmentId}｜群 ${item.groupKey}｜三跑：${runs}｜${item.summary}`);
  }
  return lines.join('\n');
}