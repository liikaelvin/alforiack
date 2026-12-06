/**
 * core/tools/recall-tools.ts —— **三件只读检索工具**（`memory.recall`／`cognition.read`／`diary.read`）
 *
 * 口径（`TASK-AGENT-TOOLS-20261206` T2–T4）：
 * - 只做**入口与结果形状**；匹配仍归 `core/retrieval-tools.ts`（`searchMemory`／`searchDiary`／
 *   `readCognitionLayer`／`readCognitionPart`），不重写检索算法；
 * - `memory.recall` 入参 `keyword`（可多词空格分隔）；回执 3000 字预算，超了明说「没展开」；
 * - `cognition.read` 入参 `part`（`self`／`about-him`／`notes`；省略＝全部）；**只读、无 `work`**；
 * - `diary.read` 入参 `from`／`to`／`keyword`；只读；无命中 ⇒ 空 ＋ 一句「没找到」；
 * - 数据由 `ToolContext.retrieval` 注入（本件不读盘）；没注入 ⇒ 如实返空并点名。
 *
 * 「多跳＝多次工具调用」：本件是单次调用；步数上限仍归 `core/tool-steps.ts:TOOL_STEP_LIMIT`（默认 3）。
 */
import type { LlmToolSpec } from '../../types/llm.js';
import type { BlockRecallReading, ToolContext, ToolDefinition } from './registry.js';
import type { ToolResult } from './model-tools.js';
import type { CognitionReadView } from '../cognition/work-notes.js';
import { searchableEntries } from '../diary/library.js';
import {
  cognitionPartOf, partOfCognitionView, readCognitionLayer, readCognitionPart,
  searchDiary, searchMemory,
} from '../retrieval-tools.js';
import type { CognitionPart, RetrievalHit, RetrievalResult } from '../retrieval-tools.js';
import { missReceipt } from '../retrieval-round.js';
import { isBlockKeyOf } from '../memory/recall-window.js';

/**
 * 单次工具回执的字数上限（所有者 2026-11-25：「单轮回执总量 3000 字」）。
 * 〔T2 收口〕检索旁路退役后**这里是唯一一份**（旧 `retrieval-loop.ts:MAX_RECEIPT_CHARS` 已删）；
 * 回执超了明说「还有几条没展开」，不静默截断。
 */
export const TOOL_RECEIPT_BUDGET_CHARS = 3000;

const charCount = (text: string): number => [...text].length;
const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** 工具没拿到数据源时的统一回执（诚实空，不编）。 */
function unavailable(tool: string, reason: string, keyword = ''): ToolResult {
  return {
    ok: false,
    tool,
    reason,
    result: { hits: [], empty: true, emptyReason: reason, code: 'library-empty' },
    content: missReceipt(keyword === '' ? [] : [keyword], reason),
  };
}

/** 命中回执：逐条原文，超过 3000 字就停并写清「还有几条没展开」。 */
function receiptOf(label: string, result: RetrievalResult): string {
  if (result.empty) return missReceipt([result.query], result.emptyReason ?? '检索执行了但没有命中');
  const head = `[${label}] 关键词「${result.query}」命中 ${String(result.hits.length)} 条：`;
  const lines: string[] = [head];
  let used = charCount(head);
  let shown = 0;
  for (const hit of result.hits) {
    const line = `${String(shown + 1)}. [${hit.id}] ${hit.text}`;
    if (used + charCount(line) + 1 > TOOL_RECEIPT_BUDGET_CHARS) break;
    lines.push(line);
    used += charCount(line) + 1;
    shown += 1;
  }
  if (shown < result.hits.length) {
    lines.push(`（回执到 ${String(TOOL_RECEIPT_BUDGET_CHARS)} 字上限：还有 ${String(result.hits.length - shown)} 条这次没展开；换关键词再查一次）`);
  }
  return lines.join('\n');
}

/**
 * 〔memory-v2·R9-part2〕**整段翻**的回执：关键词长得像时段键（`2026-11-29#睡前`）时，
 * 直接给那一段的原句（不是摘要）。同一份 3000 字预算，超了同样明说。
 */
function blockReceiptOf(seg: string, reading: BlockRecallReading): string {
  const head = `[心云·整段] 时段键「${seg}」翻出 ${String(reading.entries.length)} 条原句（按${reading.orderedBy === 'score' ? '分数' : '时间'}排）：`;
  if (reading.entries.length === 0) {
    const why = reading.gaps.join('；');
    return missReceipt([seg], why === '' ? '这一段没有可读的原句' : `这一段没有可读的原句：${why}`);
  }
  const lines: string[] = [head];
  let used = charCount(head);
  let shown = 0;
  for (const entry of reading.entries) {
    const line = `${String(shown + 1)}. [${entry.ref}] ${entry.text}`;
    if (used + charCount(line) + 1 > TOOL_RECEIPT_BUDGET_CHARS) break;
    lines.push(line);
    used += charCount(line) + 1;
    shown += 1;
  }
  if (shown < reading.entries.length) {
    lines.push(`（回执到 ${String(TOOL_RECEIPT_BUDGET_CHARS)} 字上限：还有 ${String(reading.entries.length - shown)} 条这次没展开）`);
  }
  return lines.join('\n');
}

/* ───────────────────────── 一、memory.recall ───────────────────────── */

const MEMORY_RECALL_SPEC: LlmToolSpec = {
  type: 'function',
  function: {
    name: 'memory.recall',
    description: '查心云：按关键词检索你经历过的事（说过的、发生过的）。也可以只给一个时段键（如 2026-11-29#睡前）整段翻那一段的原句。只读；查不到就是没有，不补位、不编。',
    parameters: {
      type: 'object',
      properties: {
        keyword: { type: 'string', description: '关键词（可多词，空格分隔）；也可以是时段键（2026-11-29#睡前）' },
      },
      required: ['keyword'],
    },
  },
};

/** 查心云：复用 `searchMemory`（六路配分、命中只看关键词）；多跳＝多次调用；时段键走按块开窗。 */
function executeMemoryRecall(call: { readonly args: Readonly<Record<string, unknown>> }, context: ToolContext): ToolResult {
  const tool = 'memory.recall';
  const keyword = textOf(call.args['keyword']);
  if (context.retrieval === undefined) return unavailable(tool, '记忆库未注入（检索口没接上）⇒ 这次查不了，不编内容', keyword);
  /* 〔memory-v2·R9-part2〕时段键 ⇒ 整段翻（**同一份取料口**，不换检索算法）；没接按块开窗 ⇒ 照常按关键词查。 */
  const blockRecall = context.retrieval.blockRecall;
  if (blockRecall !== undefined && isBlockKeyOf(keyword)) {
    const reading = blockRecall(keyword);
    if (reading === null) return unavailable(tool, '时段键没读出这一段（库里找不到这一段；不补位）', keyword);
    return {
      ok: true,
      tool,
      reason: null,
      result: { keyword, block: true, refs: reading.entries.map((entry) => entry.ref), hits: reading.entries, empty: reading.entries.length === 0, gaps: reading.gaps },
      content: blockReceiptOf(keyword, reading),
    };
  }
  const result = searchMemory(keyword, context.retrieval.memories(), context.retrieval.memoryOptions?.() ?? {});
  return {
    ok: true,
    tool,
    reason: null,
    result: { keyword, hits: result.hits, empty: result.empty, emptyReason: result.emptyReason, code: result.code },
    content: receiptOf('心云', result),
  };
}

/* ───────────────────────── 二、cognition.read ───────────────────────── */

const COGNITION_READ_SPEC: LlmToolSpec = {
  type: 'function',
  function: {
    name: 'cognition.read',
    description: '查认知层：你怎么看自己（self）、你怎么看他（about-him）、你贴的便签（notes）。只读；省略 part 就是全部。',
    parameters: {
      type: 'object',
      properties: {
        part: {
          type: 'string',
          enum: ['self', 'about-him', 'notes'],
          description: '只取一块（省略＝全部）；也可以给数组同时取多块',
        },
      },
      required: [],
    },
  },
};

/** `part`：单值／数组／缺省（＝全部）；不认识 ⇒ 抛（由注册表收成失败结果，点名合法值）。 */
function cognitionPartsOf(value: unknown): readonly CognitionPart[] | null {
  if (value === undefined || value === null || value === '') return null;
  const raw: readonly unknown[] = Array.isArray(value) ? value : [value];
  const parts: CognitionPart[] = [];
  for (const item of raw) {
    const part = cognitionPartOf(item);
    if (part !== null && !parts.includes(part)) parts.push(part);
  }
  return parts.length === 0 ? null : parts;
}

/** 查认知层：复用 `readCognitionLayer`／`readCognitionPart`；`work` 已随 #81 删除，本件不返回它。 */
function executeCognitionRead(call: { readonly args: Readonly<Record<string, unknown>> }, context: ToolContext): ToolResult {
  const tool = 'cognition.read';
  if (context.retrieval === undefined) return unavailable(tool, '认知层未注入（读口没接上）⇒ 这次读不到，不编内容');
  let parts: readonly CognitionPart[] | null;
  try {
    parts = cognitionPartsOf(call.args['part']);
  } catch (error) {
    return { ok: false, tool, reason: error instanceof Error ? error.message : String(error), result: null };
  }
  const source = context.retrieval.cognition();
  const input = { side: source.side, now: context.deps.at, self: source.self, aboutHim: source.aboutHim };
  const view: Partial<CognitionReadView> = parts === null
    ? readCognitionLayer(input)
    : Object.assign({}, ...parts.map((part) => readCognitionPart(input, part)));
  const notes = view.notes ?? [];
  const empty = (view.self ?? null) === null && (view.aboutHim ?? null) === null && notes.length === 0;
  const emptyReason = empty
    ? `认知层没有可读内容（part=${parts === null ? '全部' : parts.join('／')}）⇒ 如实空，不编一句`
    : null;
  return {
    ok: true,
    tool,
    reason: null,
    result: { part: parts === null ? '全部' : parts.join('／'), view, empty, emptyReason },
    content: JSON.stringify({ part: parts === null ? '全部' : parts.join('／'), ...view }, null, 2),
  };
}

/* ───────────────────────── 三、diary.read ───────────────────────── */

const DIARY_READ_SPEC: LlmToolSpec = {
  type: 'function',
  function: {
    name: 'diary.read',
    description: '查日记：你自己写下的过去（一条条带日期）。可按日期区间（from／to）和关键词（keyword）查。只读；没找到就说没找到。',
    parameters: {
      type: 'object',
      properties: {
        from: { type: 'string', description: '起始日期 YYYY-MM-DD（含）' },
        to: { type: 'string', description: '结束日期 YYYY-MM-DD（含）' },
        keyword: { type: 'string', description: '关键词（可多词，空格分隔）' },
      },
      required: [],
    },
  },
};

const DATE_FORM = /^\d{4}-\d{2}-\d{2}$/u;

/** 区间过滤（`YYYY-MM-DD` 字典序即日期序；from／to 都含）。 */
function inRange(entry: { readonly date: string }, from: string, to: string): boolean {
  return (from === '' || entry.date >= from) && (to === '' || entry.date <= to);
}

/** 查日记：关键词走 `searchDiary`；只给区间就直接按日期列出（入口形状，不另造打分）。 */
function executeDiaryRead(call: { readonly args: Readonly<Record<string, unknown>> }, context: ToolContext): ToolResult {
  const tool = 'diary.read';
  const from = textOf(call.args['from']);
  const to = textOf(call.args['to']);
  const keyword = textOf(call.args['keyword']);
  for (const [label, value] of [['from', from], ['to', to]] as const) {
    if (value !== '' && !DATE_FORM.test(value)) {
      return { ok: false, tool, reason: `${label}「${value}」不是 YYYY-MM-DD`, result: null };
    }
  }
  if (context.retrieval === undefined) return unavailable(tool, '日记库未注入（读口没接上）⇒ 这次读不到，不编内容', keyword);
  const source = context.retrieval.diary();
  const inWindow = source.entries.filter((entry) => inRange(entry, from, to));
  const sealed = source.sealedDates ?? [];
  let result: RetrievalResult;
  if (keyword !== '') {
    result = searchDiary(keyword, inWindow, sealed);
    if (result.empty) result = { ...result, emptyReason: `${result.emptyReason ?? '没有命中'}（范围：${rangeLabel(from, to)}）` };
  } else if (from !== '' || to !== '') {
    const rows = searchableEntries(inWindow, sealed).flatMap((entry): RetrievalHit[] => (
      entry.text.trim() === '' ? [] : [{ id: entry.date, text: entry.text, meta: { date: entry.date, state: entry.state, author: entry.author } }]
    ));
    result = rows.length === 0
      ? { tool: 'diary', query: rangeLabel(from, to), hits: [], empty: true, emptyReason: `日记里 ${rangeLabel(from, to)} 没有可读的篇目`, code: 'no-hits' }
      : { tool: 'diary', query: rangeLabel(from, to), hits: rows, empty: false, emptyReason: null, code: null };
  } else {
    return { ok: true, tool, reason: null, result: { hits: [], entries: [], empty: true, emptyReason: 'from／to／keyword 一个都没给 ⇒ 不知道翻哪一段', code: 'query-empty' }, content: missReceipt([], 'from／to／keyword 一个都没给 ⇒ 不知道翻哪一段') };
  }
  const entries = result.hits.map((hit) => ({ date: hit.id, text: hit.text }));
  /* 〔T4〕无命中 ⇒ 回执里**明确一句「没找到」**（不是只有「没有相关内容」这种书面话；模型要能照实说）。 */
  const content = result.empty ? `没找到。${receiptOf('日记', result)}` : receiptOf('日记', result);
  return {
    ok: true,
    tool,
    reason: null,
    result: { hits: result.hits, entries, empty: result.empty, emptyReason: result.emptyReason, code: result.code },
    content,
  };
}

/** 区间的人话（空侧写「至」）。 */
function rangeLabel(from: string, to: string): string {
  if (from !== '' && to !== '') return `${from} 到 ${to}`;
  if (from !== '') return `${from} 起`;
  if (to !== '') return `到 ${to}`;
  return '（没给区间）';
}

/* ───────────────────────── 三条定义 ───────────────────────── */

const MEMORY_RECALL_PROMPT = [
  '查心云',
  '  读    你经历过的事：说过的、发生过的',
  '  写    —',
  '  意思  过去的细节在它那里。按关键词找，找不到就是没有',
].join('\n');

const COGNITION_READ_PROMPT = [
  '查认知层',
  '  读    你怎么看自己 · 你怎么看他 · 你贴的便签',
  '  写    —',
  '  意思  这里放的是你自己的判断与私人的话，不是发生过的事',
].join('\n');

const DIARY_READ_PROMPT = [
  '查日记',
  '  读    你自己写下的过去，一条条带日期',
  '  写    —',
  '  意思  你写过的记述；过去的不改',
].join('\n');

/** 三件只读工具（注册表条目）。 */
export const memoryRecallDefinition: ToolDefinition = {
  id: 'memory.recall',
  schema: MEMORY_RECALL_SPEC,
  permission: 'read',
  failure: '查不到就如实空（不按最近条目补位、不编）',
  promptLine: MEMORY_RECALL_PROMPT,
  promptOrder: 1,
  execute: executeMemoryRecall,
};

export const cognitionReadDefinition: ToolDefinition = {
  id: 'cognition.read',
  schema: COGNITION_READ_SPEC,
  permission: 'read',
  failure: '读不到就如实空（不编一句）',
  promptLine: COGNITION_READ_PROMPT,
  promptOrder: 2,
  execute: executeCognitionRead,
};

export const diaryReadDefinition: ToolDefinition = {
  id: 'diary.read',
  schema: DIARY_READ_SPEC,
  permission: 'read',
  failure: '没找到就说没找到（不编）',
  promptLine: DIARY_READ_PROMPT,
  promptOrder: 3,
  execute: executeDiaryRead,
};
