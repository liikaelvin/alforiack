/**
 * core/memory/topic-agent-line-prompt.ts —— 提示词：v9 规则正文的取料（markdown 取段／文件定位／按进程缓存）与输入拼装。
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { fail } from './topic-agent-shared.js';
import type { ThemeContext } from './theme-of-event.js';
import { TOPIC_DIRECT_MAX, type TopicLibraryRow } from './topic-agent-line.js';

// ─────────────────────────────────────────────────────────────────────────────
// ② 提示词（规则正文从 `prompts/topic-merge.v1.md` 读；代码里不再内联一份）
// ─────────────────────────────────────────────────────────────────────────────

/** 提示词正文的数据件路径（单一事实源；相对仓根）。 */
export const TOPIC_AGENT_PROMPT_PATH = 'prompts/topic-merge.v8.md';
/** 正文所在小节标题（该小节下第一个围栏块＝提示词正文，逐字取用、不加工）。 */
export const TOPIC_AGENT_PROMPT_SECTION = '## 一、提示词正文';

/** 从 markdown 取「## 一、提示词正文」小节下的第一个围栏块正文（缺件／空正文一律抛）。 */
export function extractPromptBody(markdown: string): string {
  if (typeof markdown !== 'string') fail(`提示词文件内容须为字符串：${JSON.stringify(markdown)}`);
  const sectionAt = markdown.indexOf(TOPIC_AGENT_PROMPT_SECTION);
  if (sectionAt < 0) fail(`提示词文件缺小节「${TOPIC_AGENT_PROMPT_SECTION}」：${TOPIC_AGENT_PROMPT_PATH}`);
  const openAt = markdown.indexOf('```', sectionAt + TOPIC_AGENT_PROMPT_SECTION.length);
  if (openAt < 0) fail(`提示词文件「${TOPIC_AGENT_PROMPT_SECTION}」小节下没有围栏块：${TOPIC_AGENT_PROMPT_PATH}`);
  const bodyAt = openAt + 3;
  const closeAt = markdown.indexOf('```', bodyAt);
  if (closeAt < 0) fail(`提示词文件的围栏块没有收尾：${TOPIC_AGENT_PROMPT_PATH}`);
  const body = markdown.slice(bodyAt, closeAt).replace(/^[\r\n]+/u, '').trim();
  if (body === '') fail(`提示词正文是空的：${TOPIC_AGENT_PROMPT_PATH}`);
  return body;
}

/** 提示词文件绝对路径：从 cwd 起向上找 ≤4 层（跟仓根相对路径约定走）；找不到就抛并列出试过的路径。 */
export function topicMergePromptFile(): string {
  const candidates: string[] = [];
  let base = cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    candidates.push(join(base, TOPIC_AGENT_PROMPT_PATH));
    base = join(base, '..');
  }
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  return fail(`找不到提示词文件 ${TOPIC_AGENT_PROMPT_PATH}（试过：${candidates.join('｜')}）`);
}

let promptBodyCache: string | null = null;

/**
 * 读 v9 提示词规则正文（首次读盘后按进程缓存；正文是发布的规则，不是热配置）。
 * @deprecated〔H303〕v9 链已从产品路径摘掉（改用文件末尾的 v19 整理链 `tidySegment`）；保留本件只为回退，产品不再调用。
 */
export function loadTopicMergePrompt(): string {
  if (promptBodyCache !== null) return promptBodyCache;
  const file = topicMergePromptFile();
  promptBodyCache = extractPromptBody(readFileSync(file, 'utf8'));
  return promptBodyCache;
}

/**
 * 甲里一条线渲染成一行：`- ts:1｜名字｜各段：B#1 摘要；B#2 摘要`
 * 〔H291〕每段前是**它在本线上的编号**（`entry.eventId`）——模型要说「接在哪一段之后」，就得先看见这个编号。
 * 取料仍按 `topicLibraryOf`（最近 5 条，段 id 与摘要一一对应）。
 */
function libraryLines(rows: readonly TopicLibraryRow[]): string[] {
  if (rows.length === 0) return ['（话题库是空的）'];
  return rows.map((row) => {
    const segments = row.recentSummaries.length === 0
      ? '（还没有段）'
      : row.recentSummaries.map((summary, index) => `${row.recentEntryIds[index] ?? ''} ${summary}`).join('；');
    return `- ${row.id}｜${row.name}｜各段：${segments}`;
  });
}

/**
 * 云端提示词 ＝ **规则正文（`prompts/topic-merge.v1.md` 逐字）** ＋ 本次输入（甲：话题线清单／乙：对话段原文）。
 * @deprecated〔H303〕v9 链已从产品路径摘掉（改用文件末尾的 v19 整理链 `tidySegment`）；保留本件只为回退，产品不再调用。
 *
 * `retryErrors` 非空时，把上一次的不通过原因原样写回（带具体错误重下）。
 * 规则文字只住在那份 markdown 里；本函数只拼输入，不再复述任何判定规则。
 */
export function buildTopicPrompt(
  eventId: string,
  context: ThemeContext,
  rows: readonly TopicLibraryRow[],
  retryErrors: readonly string[] = [],
  daypartKey?: string,
): string {
  // 〔H285 订正〕句子必须带说话人：段数据里本就有 `speaker`，之前渲染时丢了它，
  // 导致摘要 25/32 错在"主语错位"（把她的台词记成他说的）。渲染成「他：」「她：」。
  // 〔H285 订正·视角〕这是**她的**记忆，读的人也是她：
  //   她说的 ⇒ 「我」；他说的 ⇒ 「他」。第一人称只有一个含义，主语不会再错位。
  const speakerLabel = (speaker: unknown): string => {
    if (speaker === 'her') return '我';
    if (speaker === 'user') return '他';
    return '旁白';
  };
  const sentenceLines = context.sentences.map((sentence, index) => `${String(index + 1)}. ${speakerLabel((sentence as { speaker?: unknown }).speaker)}：${sentence.text}`);
  const parts: string[] = [
    loadTopicMergePrompt(),
    '',
    '本次输入',
    daypartKey === undefined ? `本次对话段：${eventId}` : `本次对话段：${eventId}（时段 ${daypartKey}）`,
    `【甲】现有话题线清单（每条：编号｜名字｜各段；每段前是这一段在本线上的编号）：`,
    ...libraryLines(rows),
    `【乙】对话段原文（共 ${String(context.sentenceCount)} 句${context.truncated ? `；超过 ${String(TOPIC_DIRECT_MAX)} 句，已截断为前 2＋后 2` : ''}）：`,
    ...sentenceLines,
  ];
  if (retryErrors.length > 0) {
    parts.push(`上一次回复没通过校验：${retryErrors.join('；')}。请按规则重下，摘要只用对话段原文里出现过的词重写，只回一行 JSON。`);
  }
  return parts.join('\n');
}