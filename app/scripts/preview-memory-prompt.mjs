#!/usr/bin/env node
/**
 * app/scripts/preview-memory-prompt.mjs —— **只读预览：提示词里的记忆块改前／改后**（不进 gate）
 *
 * 为什么有这个脚本：所有者只看**体验与读数**（`docs/handoff-memory-v2.md` §九）。
 * 记忆 v2 的 C 批（提示词读法换代）落地后，过去那些时段在提示词里只剩「块头行」，
 * 而块里目前没有工具标识（旧数据）⇒ 印「其它」。**光讲道理看不出丢了什么**，
 * 所以这里拿**真库**（`app/runtime/topic-store.json` ＋ `app/runtime/chat-log.json`）
 * 把改前／改后两版提示词段落并排打出来，一并给出「检索打开后能拿回多少字」的读数。
 *
 * ## 它**不**做什么
 * - **只读**：不写 `app/runtime/**`、不改任何数据件（产物只写 `_tmp/memory-preview/`）；
 * - **不判红**：这是给人看的读数，不是判据（所以**不进 gate**）；
 * - **不发明**：改前的样子严格照旧渲染口径（摘要行 ≤30 字 + 断裂行 + 当前时段原句）；
 *   改后的样子**直接调用**现役 `core/prompt/log-block.ts` 的 `buildPromptLog`（不是另写一份）。
 *
 * 用法：`node app/scripts/preview-memory-prompt.mjs [--store <file>] [--chat <file>]`
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'memory-preview');
fs.mkdirSync(OUT, { recursive: true });

const logBlock = await import(dist('core/prompt/log-block.js'));
const daypart = await import(dist('core/subconscious/daypart.js'));

const argOf = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] !== undefined ? process.argv[index + 1] : fallback;
};
// **默认真库**：产品跑的是 `product/app/runtime/`（`docs/handoff-memory-v2.md` §二），不是开发副本
// `app/runtime/`。要量开发副本就显式给 `--store app/runtime/topic-store.json`。
const pick = (primary, fallback) => (fs.existsSync(primary) ? primary : fallback);
const STORE = argOf('--store', pick('product/app/runtime/topic-store.json', 'app/runtime/topic-store.json'));
const CHAT = argOf('--chat', pick('product/app/runtime/chat-log.json', 'app/runtime/chat-log.json'));

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));

/* ── 取料（与 `adapters/ui-api.ts:buildPromptLogBlock` 同一口径）──────────────── */

const store = readJson(STORE);
const chat = readJson(CHAT);
const rows = Array.isArray(chat.lines) ? chat.lines : [];
const conversations = new Map();
for (const record of store.rawRecords ?? []) {
  for (const sentence of record.sentences ?? []) {
    if (typeof sentence.t !== 'number' || !Number.isFinite(sentence.t)) continue;
    const seen = conversations.get(record.segmentId);
    if (seen === undefined || sentence.t < seen) conversations.set(record.segmentId, sentence.t);
  }
}
const stored = [
  ...(store.pegs ?? []).flatMap((node) => node.entries ?? []),
  ...(store.unpegged?.items ?? []),
  ...(store.tooGenericPool?.items ?? []),
];
const byKey = new Map();
for (const entry of stored) {
  const atSeconds = conversations.get(entry.segmentId) ?? entry.at / 1000;
  const key = daypart.daypartKeyOf(atSeconds).key;
  const summary = typeof entry.summary === 'string' ? entry.summary.trim() : '';
  const row = byKey.get(key) ?? { at: atSeconds, summaries: [] };
  if (atSeconds < row.at) row.at = atSeconds;
  if (summary !== '') row.summaries.push(summary);
  byKey.set(key, row);
}

const lastAt = rows.length === 0 ? Math.floor(Date.now() / 1000) : rows[rows.length - 1].at;
const nowSeconds = lastAt;
const nowKey = daypart.daypartKeyOf(nowSeconds).key;
const currentLines = rows.filter((row) => daypart.daypartKeyOf(row.at).key === nowKey).map((row) => `${row.who === 'her' ? '她' : '你'}：${row.text}`);

const daypartsOld = [...byKey.entries()].map(([key, row]) => {
  const labels = logBlock.daypartLabelOfKey(key);
  return { key, label: labels.label, dayLabel: labels.dayLabel, summary: row.summaries.length === 0 ? null : row.summaries.join('；') };
});

/* ── 改前（C 批之前）：摘要行 ─────────────────────────────────────────────── */

const startedAtText = rows.length === 0 ? '（没有聊天记录）' : new Date(rows[0].at * 1000).toISOString().slice(0, 19).replace('T', ' ');
const oldLines = [`对话开始于[${startedAtText}]`];
{
  const filled = logBlock.fillGaps(daypartsOld, nowKey);
  if (filled.length > 0) {
    oldLines.push('');
    for (const item of filled) {
      oldLines.push(item.summary === null || item.summary.trim() === '' ? logBlock.gapLineOf(item.dayLabel ?? item.label) : logBlock.summaryLineOf(item));
    }
  }
  const currentLabel = logBlock.daypartLabelOfKey(nowKey).label;
  if (currentLines.length > 0) {
    oldLines.push('');
    oldLines.push(currentLabel);
    oldLines.push(...currentLines);
  }
}

/* ── 改后（现在）：块头行 ＋ 7 天窗口 ─────────────────────────────────────── */

const daypartsNew = daypartsOld.map((item) => ({ key: item.key, label: item.label, dayLabel: item.dayLabel, summary: item.summary }));
// 〔R1b〕与 `/turn` 走**同一支**：先按 7 天窗切，只在窗内补断裂行（窗外折叠成那两行占位）。
const window = logBlock.windowedLogOf(daypartsNew, nowKey, nowSeconds);
const newBlock = logBlock.buildPromptLog({
  startedAtText,
  dayparts: window.dayparts,
  currentLabel: window.dayparts.length === 0 ? '' : logBlock.daypartLabelOfKey(nowKey).label,
  currentLines,
  folded: window.folded,
});

/* ── 读数：检索打开后能拿回多少字 ─────────────────────────────────────────── */

const sentenceChars = (store.rawRecords ?? []).reduce(
  (sum, record) => sum + (record.sentences ?? []).reduce((inner, sentence) => inner + String(sentence.text ?? '').length, 0), 0);
const sentenceCount = (store.rawRecords ?? []).reduce((sum, record) => sum + (record.sentences ?? []).length, 0);
const summaryChars = daypartsOld.reduce((sum, item) => sum + (item.summary ?? '').length, 0);
const entriesCount = stored.length;
const chainOk = Array.isArray(store.blocks) ? store.blocks.length : 0;

/* ── 若她此刻按块回忆：会拿到什么（R9-part1 的真库演示）────────────────────── */

const recallWindow = await import(dist('core/memory/recall-window.js'));
// 挑**能展开出东西**的最近一块来演示（最近那块可能只有空条目：迁移来的太泛池条目 sentences 为空）。
const keysDesc = [...byKey.keys()].sort().reverse();
let newestKey = keysDesc[0] ?? null;
let recall = newestKey === null ? null : recallWindow.recallWindowOf({ store, seg: newestKey });
for (const key of keysDesc) {
  const reading = recallWindow.recallWindowOf({ store, seg: key });
  if (reading.entries.length > 0) {
    newestKey = key;
    recall = reading;
    break;
  }
}
const recallHeading = newestKey === null ? '；库里没有块' : `，块键 ${newestKey}`;
const recallLines = recall === null ? ['（库里没有任何块，无从展开）'] : [...recallWindow.recallWindowLinesOf(recall)];

const report = [
  '# 提示词里的记忆块：改前／改后（只读预览）',
  '',
  `> 真库：\`${STORE}\`；聊天记录：\`${CHAT}\`（${String(rows.length)} 行）。现在＝${nowKey}。`,
  '> 本文件是**给人看的读数**，不是判据；不写 `app/runtime/**`。',
  '',
  '## 一、改前（C 批之前：每时段一行摘要，≤30 字）',
  '',
  '```text',
  ...oldLines,
  '```',
  '',
  '## 二、改后（现在：块头行；旧数据没有工具标识 ⇒ 印「其它」）',
  '',
  '```text',
  ...newBlock.split('\n'),
  '```',
  '',
  '## 三、读数',
  '',
  `| 项 | 值 |`,
  `|---|---|`,
  `| 提示词里的记忆行字数（改前） | ${String(oldLines.join('\n').length)} |`,
  `| 提示词里的记忆行字数（改后） | ${String(newBlock.length)} |`,
  `| 库里的时段块数 | ${String(daypartsOld.length)} |`,
  `| 7 天窗口下界 | ${window.windowStartDayKey} |`,
  `| 窗外（更早）的块数 | ${String(window.outside)} |`,
  `| 库里条目数 | ${String(entriesCount)} |`,
  `| 原始记录句数／字数 | ${String(sentenceCount)} 句／${String(sentenceChars)} 字 |`,
  `| 摘要字数合计 | ${String(summaryChars)} |`,
  `| 库里的哈希块数 | ${String(chainOk)}（0＝R2 未落块） |`,
  '',
  '## 四、这份读数说明了什么',
  '',
  `1. **改后确实没有摘要句了**（验收 §七-1）——但过去时段的细节**也随摘要一起从提示词里消失**，` +
  `提示词里字数从 ${String(oldLines.join('\n').length)} 降到 ${String(newBlock.length)}。`,
  `2. 她**还能拿回来**的原料在库里：${String(sentenceCount)} 句原句／${String(sentenceChars)} 字（原始记录）——` +
  '但这要**检索打开**（R9-part2）并由她自己在对话里发起回忆，否则读不到。',
  '3. 块头右侧现在是「其它」：因为库里**没有工具标识**（工作行还没归到时段，见 `docs/memory-v2-open-questions.md` ⑧）。',
  '',
  `## 五、若她此刻按块回忆（R9-part1 的真库演示${recallHeading}）`,
  '',
  '```text',
  ...recallLines,
  '```',
  '',
  recall === null
    ? '（库里没有任何「时段块」，所以无从展开。）'
    : `读数：找到 ${String(recall.entries.length)} 句／${String(recall.chars)} 字；`
      + `排序口径 \`${recall.orderedBy}\`（库里没有 score ⇒ 按时间新→旧，**不假装有分**）；`
      + `被预算（12 条／120 字，§七-2）裁掉 ${String(recall.droppedByBudget)} 条；`
      + `缺口 ${String(recall.gaps.length)} 条。`,
  '',
  '> 这一段就是「检索打开之后她会拿到什么」——**现在检索是关着的**（`ui-api-wired` 没传 `retrievalLoop`），',
  '> 所以她自己在对话里还调不到；上面只是函数层在真库上的结果。',
  '',
].join('\n');

fs.writeFileSync(path.join(OUT, 'prompt-before-after.md'), report, 'utf8');
console.log(report);
