/**
 * core/memory/topic-agent-line.ts —— 取料：v9 话题线数据结构 ＋ 云端视图（`topicLibraryOf`／`topicContextOf`）。
 */

import { themeContextOf, type EventSentence, type ThemeContext } from './theme-of-event.js';

import { fail, isRecord } from './topic-agent-shared.js';

// ─────────────────────────────────────────────────────────────────────────────
// 参数（与 `app/data/topic-line-schema.json` 及简报同值；自检 T1 逐项比对）
// ─────────────────────────────────────────────────────────────────────────────

/** 数据件路径（只作指针；本件不读文件）。 */
export const TOPIC_LINE_SCHEMA_PATH = 'app/data/topic-line-schema.json';
/** 线的 id 前缀（身份靠 id，名字可迭代）。 */
export const TOPIC_LINE_ID_PREFIX = 'ts:';
/** 喂给云端的每条线「最近 N 条摘要」。 */
export const TOPIC_LINE_RECENT_SUMMARIES = 5;
/** 提示词版本（读数挂载点；H291 起＝v8 三动作版）。 */
export const TOPIC_AGENT_PROMPT_VERSION = 'h291-v8';
/** 模型调用上限（简报硬要求 ≥300）。 */
export const TOPIC_AGENT_MAX_TOKENS = 400;
/** 采样温度。 */
export const TOPIC_AGENT_TEMPERATURE = 0;
/** 思考链开关（简报硬要求必带：不带会空回复）。 */
export const TOPIC_AGENT_THINKING = Object.freeze({ type: 'disabled' as const });
/** 摘要字数上限（简报逐字 ≤25 字）。 */
export const TOPIC_SUMMARY_MAX_CHARS = 25;
/** 改名理由字数上限（H280 与提示词同值 ≤40 字）。 */
export const TOPIC_RENAME_WHY_MAX_CHARS = 40;
/** 决策理由字数上限（H280 与提示词同值 ≤40 字）。 */
export const TOPIC_WHY_MAX_CHARS = 40;
/** 线名字数上限（团队构造·可调：简报只说「要具体」，本件给一个可校验上界，超了不拦内容只登记）。 */
export const TOPIC_NAME_MAX_CHARS = 12;
/** 虚词表（简报逐字：东西／事情／时候／那个）；线名不得是这些。 */
export const TOPIC_VIRTUAL_WORDS = Object.freeze(['东西', '事情', '时候', '那个'] as const);
/** 一次对话段最多尝试次数＝首次 ＋ 2 次重下（简报逐字 ≤2 次）。 */
export const TOPIC_AGENT_MAX_ATTEMPTS = 3;
/** 对话段直接喂给模型的最大句数：**不设上限**（H285 订正：整段喂）。此常量保留仅为兼容旧读数。 */
export const TOPIC_DIRECT_MAX = Number.POSITIVE_INFINITY;

// ─────────────────────────────────────────────────────────────────────────────
// 数据结构（与 `app/data/topic-line-schema.json` 逐项对应）
// ─────────────────────────────────────────────────────────────────────────────

/** 话题线上的一个 entry：一条摘要（不是「主旨」，没有第二层）。 */
export interface TopicLineEntry {
  readonly eventId: string;
  readonly summary: string;
  /** epoch 毫秒。 */
  readonly at: number;
}

/** 一次改名记录（只追加，旧名不丢）。 */
export interface TopicNameChange {
  readonly from: string;
  readonly to: string;
  /** epoch 毫秒。 */
  readonly at: number;
  /** 改名理由（云端 renameWhy，≤40 字）。 */
  readonly why: string;
}

/** 一条话题线＝一串摘要。 */
export interface TopicLine {
  readonly id: string;
  readonly name: string;
  readonly nameHistory: readonly TopicNameChange[];
  readonly entries: readonly TopicLineEntry[];
  readonly firstAt: number;
  readonly lastAt: number;
  readonly hits: number;
  /** 〔H286〕岔口：这条支线从哪条线的哪一段之后分出来（新线才带，旧线不动）。 */
  readonly branchFrom?: TopicLineRef;
  /** 〔H286〕汇合：这条线由哪两条（或更多）线的哪一段之后汇成（新线才带，旧线不动）。 */
  readonly mergeFrom?: readonly TopicLineRef[];
}

/**
 * 〔H286〕指针：`lineId` 的 `afterEntryId` 这一段之后。
 * `afterEntryId` ＝那个段落在该线上的 entry 的 `eventId`（线的段身份就用对话段号，不再造第二套编号）。
 */
export interface TopicLineRef {
  readonly lineId: string;
  readonly afterEntryId: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// 云端调用口（注入：网络与密钥都在调用方，本件不碰）
// ─────────────────────────────────────────────────────────────────────────────

/** 模型调用请求（本件造请求、调用方执行）。 */
export interface AskTopicModelRequest {
  readonly eventId: string;
  readonly prompt: string;
  readonly promptVersion: string;
  readonly thinking: { readonly type: 'disabled' };
  readonly maxTokens: number;
  readonly temperature: number;
  /** 第几次（1＝首次，2／3＝带错误重下）。 */
  readonly attempt: number;
}

/** 模型调用注入（返回模型原文；解析与校验都归本件）。 */
export type AskTopicModel = (request: AskTopicModelRequest) => Promise<string> | string;

// ─────────────────────────────────────────────────────────────────────────────
// ① 取料：话题库视图 ＋ 对话段（截断口径）
// ─────────────────────────────────────────────────────────────────────────────

/** 喂给云端的一条线的视图：id ＋ 名字 ＋ 最近 N 条摘要（**不带**别的，避免把本地口径漏给模型）。 */
export interface TopicLibraryRow {
  readonly id: string;
  readonly name: string;
  readonly recentSummaries: readonly string[];
  /** 〔H286〕与 `recentSummaries` 一一对应的段编号（＝entry.eventId），岔口／并线要按它说「从哪一段之后」。 */
  readonly recentEntryIds: readonly string[];
}

/** 取料：话题库 → 云端视图（取最近 `TOPIC_LINE_RECENT_SUMMARIES` 条摘要，按线上顺序给）。 */
export function topicLibraryOf(lines: readonly TopicLine[]): readonly TopicLibraryRow[] {
  if (!Array.isArray(lines)) fail(`topicLibraryOf.lines 须为数组：${JSON.stringify(lines)}`);
  const typed: readonly TopicLine[] = lines as readonly TopicLine[];
  return Object.freeze(typed.map((line) => {
    const tail = line.entries.slice(-TOPIC_LINE_RECENT_SUMMARIES);
    return Object.freeze({
      id: line.id,
      name: line.name,
      recentSummaries: Object.freeze(tail.map((entry) => entry.summary)),
      recentEntryIds: Object.freeze(tail.map((entry) => entry.eventId)),
    });
  }));
}

/** 一个对话段（事件；提事开／兑现关）。 */
export interface TopicSegment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  /** 归并时刻（epoch 毫秒）；缺省用 `mergeTopicLines.now`。 */
  readonly at?: number;
}

/** 取料：对话段 → 喂模型的句子视图（≤6 句全给；超长取首 2 末 2 并标 truncated）。 */
export function topicContextOf(segment: Pick<TopicSegment, 'sentences'>): ThemeContext {
  if (!isRecord(segment) || !Array.isArray(segment.sentences)) {
    fail(`topicContextOf.segment.sentences 须为数组：${JSON.stringify(segment)}`);
  }
  return themeContextOf(segment.sentences);
}