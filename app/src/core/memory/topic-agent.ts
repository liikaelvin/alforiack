/**
 * core/memory/topic-agent.ts —— 〔H278·ta〕**话题归并交云端**（取料 → 调用 → 校验 → 重试 → 落库）
 *
 * > 〔H303·tidy〕**本件的现行入口是文件末尾的 v19 整理链**（`tidySegment`：段 → 若干摘要 →
 * > 面／桩／并列数／不成条 → 桩 or 未成条池）。下面 H278–H291 的 v9 链（三动作／话题线 `ts:`／
 * > 十六母题）**保留并标 `deprecated`，只为回退**：产品路径不再调用它，末节注释逐条写明。
 * > 数据件：桩表 `app/data/motifs.json`（motifs/v3）、提示词 `prompts/topic-merge.v19.md`、
 * > 落库形状 `app/data/topic-store-schema.json`。
 *
 * ## 口径（所有者裁定，H278 简报逐字）
 * 「彻底把话题归并交给云端，这是最好的选择。」「还要允许话题发展：话题名称可以迭代，形散而神不散。」
 * 「主旨没必要存在，直接：对话段，摘要归入话题线（话题是一条线）。」「得让模型结构化输出。」
 * 「让模型先读话题库再归并，归不进去就看新话题重不重要，不重要的就不归了，等着被删。」
 *
 * ## 最终形状（本地只负责取料、校验、落库）
 * ```
 * 天 → 时段 → 对话段（事件） → 云端：读话题库 → 三选一 + 写摘要 → 话题线（一条线 ＝ 一串摘要）
 * ```
 * 「主旨」这个概念**不存在**：摘要就是话题线上的 entry。
 *
 * ## 数据结构
 * 唯一形状事实源＝`app/data/topic-line-schema.json`；本件的 `TopicLine`／`TopicLineEntry`／`TopicNameChange`
 * 是它的运行时类型副本（`app/scripts/h278-topic-agent-check.mjs` T1 逐项比对）。
 * **线的身份靠 id**（`ts:` 前缀）；名字可迭代，改名留痕（`nameHistory` 只追加，旧名不丢）。
 * **不做任何字面相似度计算**（θ 已废弃，`app/data/topic-merge.json` 里标 deprecated，不物理删）。
 *
 * ## 云端一次调用的形状
 * 输入：① 现有话题库（每条线：id ＋ 名字 ＋ 各段摘要，每段前是它在本线里的编号）
 * ② 本次的一个对话段（原文，整段喂）。输出只回一行 JSON（字段名以提示词正文为准）：
 * `{"choice":"接已有|开新线|不落线","lineId":"ts:…","afterEventId":"…","renamedTo":"…","lineName":"…","summary":"≤25字","why":"≤40字"}`
 * （H280 起：`why`／`renamedWhy` 上限 40 字，与提示词同值；H291 起：JSON 键是 `choice`，字段按 choice 取用，见下。）
 * 旧口径的 `action` 键与中英动作名（落线／开线／岔口／并线／merge／new／branch／join／drop）仍被归一收下。
 *
 * ## 〔H286〕五个动作 ＋ 两个指针（所有者裁定逐字）
 * 「允许拆分或者合并。但是我们只看后来的，不管从前的。就像是铁轨的岔路口或者合并。
 * 记下合并或者分岔口就行，保证一条链能从头到尾。」「归入话题线不在乎隔了多长时间。唯一的限制是遗忘。」
 * ```
 * 开线    从头开始                                        → new      （无指针）
 * 落线    接到某条线后面（只能接在它之前的线后；距离不限）  → merge    （lineId）
 * 岔口    从某条线的某一点分出去，走新支线                 → branch   （branchFrom: lineId ＋ afterEntryId）
 * 并线    两条线是同一件事的两头，汇成一条                 → join     （mergeFrom: ≥2 × {lineId, afterEntryId}）
 * 不落线  过渡／应答／确认，不成线                         → drop     （无指针）
 * ```
 * **历史不可重写**：旧线旧 entry 一字不动；新线只加指针（`branchFrom`／`mergeFrom`）。
 * **指针必须指向真实存在的线与段**（否则 ② 拦下）。**时间距离不进任何判据**：查询表里没有「隔了多久」。
 * 「段编号」＝ entry 的 `eventId`（每条 entry 由哪个对话段来，全局唯一，见 `app/data/topic-line-schema.json`）。
 *
 * ## 〔H291〕三动作 ＋ 必填 `afterEventId`（所有者裁定逐字）
 * 「用词语完全丧失了事件级别的关联。那就这样：不分什么岔或者合并了。」
 * ```
 * 接已有  接到某条线上的**某一段事件**之后（lineId ＋ afterEventId，两样都必填）  → merge
 * 开新线  自成一条                                                        → new
 * 不落线  过渡、应答、确认，不成线                                          → drop
 * ```
 * **判据从「这条线牵挂什么」压回到「你接在哪一件具体的事后面」**：`afterEventId` 是那一段事件在该线上的
 * 编号（`entry.eventId`），必须在该线上真实存在（② 拦）。
 * **分岔／合并停止产出**：`branch`／`join` 仍留在 `TopicAction` 里（旧数据与 `traceLine` 仍认这两个指针），
 * 但 ① 不再收它们——`branchFrom`／`mergeFrom` 保留在 schema 里，模型不再产出。
 * **牵挂（spirit）退出判据**：`app/data/topic-line-schema.json` 里标 `deprecated`，本件不读、不写、不校验。
 *
 * **提示词规则正文＝`prompts/topic-merge.v8.md`（单一事实源）**：本件不内联一份规则，`buildTopicPrompt`
 * 只把「甲：现有话题线清单（每条线逐段带编号）／乙：对话段原文」这类**输入**拼在正文后面（见 §②）。旧口径
 * `merge|new|drop` 与旧中文名（落线／开线）仍被 `validateTopicAction` 当同义词收（旧调用方不因此红），内部口径不变。
 *
 * ## 本地 loop
 * ```
 * 取料 → 逐段调云端 → 结构化校验 → 通过则落库 / 不通过带具体错误重下（≤2 次）→ 仍失败进 pending
 * ```
 * 结构化校验（**必做，逐条给读数**；H280 起按 action 分派，不再一刀切）：
 * ```
 * ① action ∈ {接已有, 开新线, 不落线}（旧口径 merge/new/drop 与 落线／开线 作同义词收；岔口／并线 ⇒ 拦，说明已停止产出）
 * ② 接到哪：接已有 lineId 须存在于当前清单（骗不了）**且 afterEventId 须是该线上真实存在的段**；
 *    带 renamedTo 时非空、非虚词、renamedWhy 非空且 ≤40 字
 * ③ 开新线：lineName 必填且非空、非虚词表、且不在现有线名里（避免绕开 ② 变相归并）
 * ④ 接已有／开新线：summary 必填、≤25 字；不落线忽略 summary（why 才是必填）
 * ⑤ 不落线：why 必填且 ≤40 字；其余动作忽略 why
 * ⑥ 事实校验：**summary 存在时**才执行（`fact-check.ts:checkFactFaithfulness`：只查数字与时间／专名与实体／动作对象；
 *    语义生长一律放行。H284 起取代旧的「逐内容词二元组重叠 ≥0.5」，旧函数保留并标 `deprecated`）；不落线无 summary ⇒ 不适用
 * ```
 * （读数固定六条、编号固定 ①…⑥：既有自检按位取读数，扩指针校验折进 ②，不另开第七条。）
 * 校验不过 ⇒ 错误原文写回下一次提示词（「上一次回复没通过校验：…」），总次数 ≤ `TOPIC_AGENT_MAX_ATTEMPTS`；
 * 仍不过 ⇒ 该对话段进 `pending`（**不用规则版顶、不字面相似度兜底**），下一个时段带进 queue 再来。
 *
 * ## 纪律
 * - **每轮零云端不变**：本件不自造网络、不读密钥、不含端点；`askTopicModel` 由调用方注入（只在时段收尾整理那一步调）。
 * - 纯函数＋注入：不读时钟／环境／随机；入参不动，返回冻结新对象；注入缺失／形状不对一律抛（不兜底）。
 * - **唯一例外（H279 所有者裁定）**：提示词规则正文从 `prompts/topic-merge.v8.md` 读（单一事实源，禁止在代码里
 *   再内联一份），因此 `loadTopicMergePrompt()` 会**只读一次**该文件并按进程缓存；除此之外本件不碰盘。
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import {
  checkFactFaithfulness,
  type FactFinding,
  type PosTable,
} from './fact-check.js';
import {
  bigramsOf,
  normalizeForCompare,
  themeContextOf,
  type ContentWordsOf,
  type EventSentence,
  type ThemeContext,
} from './theme-of-event.js';
// 〔H330〕**「群」不再是闸门**：所有者裁定「我们给出来的应该是一堆没分类的原始记录。而且不要求摘要
// 覆盖全部细节」⇒ 机械句群（H305／H322）从产品链退出（`segment-clauses.ts` 标 deprecated，只留读数）。
// 这里保留它的类型与渲染函数，只为「显式注入句群」的旧调用路径（`buildTidyPrompt.clauseGroups`，缺省不传）。
import { clauseRangeLabel, parseClauseSplitParams, type ClauseGroup, type ClauseSplitParams } from './segment-clauses.js';
// 〔取料口统一〕提示词路径解析与信念链共用一个实现（先 cwd/相对路径，再逐级上溯 ≤4 层）。
// 本件是 core 的取料口（`check-layers.mjs` 的扫描面是 `core/*.ts`／`core/modules/**`／`core/subconscious/**`）；
// 〔deps-fix〕取料口已整体搬到 `core/prompt/prompt-files.ts`，core 不再反向 import 适配层。
import { resolvePromptFile } from '../prompt/prompt-files.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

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

// ─────────────────────────────────────────────────────────────────────────────
// ③ 解析 ＋ 结构化校验（六条，逐条给读数）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 动作的内部口径。
 * 〔H291〕模型产出三种：`merge`（接已有）／`new`（开新线）／`drop`（不落线）。
 * `branch`（分岔）／`join`（合并）**停止产出**：仍在联合类型里，因为旧数据里带 `branchFrom`／`mergeFrom`
 * 指针的线仍要被 `traceLine`／`normalizeLines` 认出来；校验 ① 已不再收这两个动作。
 */
export type TopicAction = 'merge' | 'new' | 'drop' | 'branch' | 'join';

/** 模型可以产出的动作（① 只认这三个）。 */
export const TOPIC_PRODUCIBLE_ACTIONS: readonly TopicAction[] = Object.freeze(['merge', 'new', 'drop']);

/** 通过校验后的规范化动作（字段齐、类型对）。 */
export interface NormalizedTopicAction {
  readonly action: TopicAction;
  readonly topicId: string | null;
  readonly topicName: string | null;
  readonly summary: string;
  readonly renameTo: string | null;
  readonly renameWhy: string | null;
  readonly why: string | null;
  /** 〔H291〕接已有：承接的那一段事件在该线上的编号（必填，② 拦）。 */
  readonly afterEventId: string | null;
  /** 〔H286〕岔口指针（H291 起模型不再产出；旧数据仍可能有）。 */
  readonly branchFrom: TopicLineRef | null;
  /** 〔H286〕汇合指针（H291 起模型不再产出；旧数据仍可能有）。 */
  readonly mergeFrom: readonly TopicLineRef[] | null;
}

/** 单条校验读数。 */
export interface TopicCheckReading {
  /** ①…⑥，与简报逐条对应。 */
  readonly id: '①' | '②' | '③' | '④' | '⑤' | '⑥';
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

/** 一次云端回复的校验结果（`ok` 时才带 `action`）。 */
export interface TopicActionValidation {
  readonly ok: boolean;
  readonly checks: readonly TopicCheckReading[];
  /** 不通过的具体错误（原样写回下一次提示词）。 */
  readonly errors: readonly string[];
  readonly action: NormalizedTopicAction | null;
}

/**
 * 解析：只认一行 JSON 对象（多行／空／坏 JSON／非对象 ⇒ 直接给解析错误）。
 * @deprecated〔H303〕v9 链已从产品路径摘掉（改用文件末尾的 v19 整理链 `tidySegment`）；保留本件只为回退，产品不再调用。
 */
export type ParsedTopicReply =
  | { readonly ok: true; readonly raw: Record<string, unknown> }
  | { readonly ok: false; readonly why: string };

export function parseTopicReply(raw: string): ParsedTopicReply {
  if (typeof raw !== 'string') return { ok: false, why: `回复不是字符串：${JSON.stringify(raw)}` };
  const text = raw.trim();
  if (text === '') return { ok: false, why: '空回复' };
  if (text.includes('\n')) return { ok: false, why: `不是一行（${String(text.split('\n').length)} 行）` };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, why: `JSON 坏：${error instanceof Error ? error.message : String(error)}` };
  }
  if (!isRecord(value)) return { ok: false, why: `JSON 不是对象：${text.slice(0, 80)}` };
  return { ok: true, raw: value };
}

/** ① 认的动作集＝三个（`branch`／`join` 停止产出，见 `TopicAction` 注释）。 */
const ACTIONS: readonly TopicAction[] = TOPIC_PRODUCIBLE_ACTIONS;

/** 停止产出的动作（① 拦下时用这段原文说明：字段保留、停止产出）。 */
export const TOPIC_RETIRED_ACTIONS: readonly TopicAction[] = Object.freeze(['branch', 'join']);
export const TOPIC_RETIRED_ACTION_NOTE = '分岔／合并已停止产出（branchFrom／mergeFrom 字段保留在 schema 里，模型不再产出）';

/**
 * 入参边界的同义词归一：提示词让模型用中文三选一（接已有／开新线／不落线）与 `lineId`／`lineName`／
 * ` renamedTo` 三个字段名；内部口径（`TopicAction`／`topicId`／…）不变。旧调用方与旧自检的英文口径、
 * 旧中文名（落线／开线）照收；岔口／并线只保留英文别名用于给出「已停止产出」的明确读数。
 */
const ACTION_ALIASES: Readonly<Record<string, TopicAction>> = Object.freeze({
  merge: 'merge',
  new: 'new',
  drop: 'drop',
  branch: 'branch',
  join: 'join',
  '岔口': 'branch',
  '并线': 'join',
  '分岔': 'branch',
  '合并': 'join',
  '接已有': 'merge',
  '落线': 'merge',
  '开新线': 'new',
  '开线': 'new',
  '不落线': 'drop',
});

const FIELD_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  lineId: 'topicId',
  lineName: 'topicName',
  renamedTo: 'renameTo',
  renamedWhy: 'renameWhy',
  // 〔H291〕承接位置的同义写法（宽容收，规范键只有一个）：afterEventId。
  afterEvent: 'afterEventId',
  afterEntryId: 'afterEventId',
  'after': 'afterEventId',
});

/** 指针归一：接受 {lineId, afterEntryId}，也接受 {line, after}／{lineId, after} 这类同义写法（都归一成规范键）。 */
function normalizeRef(raw: unknown): TopicLineRef | null {
  if (!isRecord(raw)) return null;
  const lineId = trimmedOrNull(raw.lineId ?? raw.line ?? raw.topicId);
  const afterEntryId = trimmedOrNull(raw.afterEntryId ?? raw.after ?? raw.entryId ?? raw.eventId);
  if (lineId === null || afterEntryId === null) return null;
  return Object.freeze({ lineId, afterEntryId });
}

function normalizeCandidate(candidate: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...candidate };
  for (const [alias, canonical] of Object.entries(FIELD_ALIASES)) {
    if (out[canonical] === undefined && out[alias] !== undefined) out[canonical] = out[alias];
  }
  // 〔H291〕动作键：v8 正文用 `choice`，旧口径用 `action`；两个键都收，归一成内部 `action`。
  if (out.action === undefined && out.choice !== undefined) out.action = out.choice;
  const rawAction = typeof out.action === 'string' ? (out.action as string).trim() : '';
  const mapped = ACTION_ALIASES[rawAction];
  if (mapped !== undefined) out.action = mapped;

  // 〔H286〕岔口：接受嵌套 branchFrom，也接受「lineId ＋ afterEntryId」平铺写法（两者只差一层壳）。
  if (out.branchFrom === undefined) {
    const flat = normalizeRef({ lineId: out.lineId, afterEntryId: out.afterEntryId });
    if (flat !== null) out.branchFrom = flat;
  }
  // 〔H286〕并线：mergeFrom 归一成规范键数组（≥2 条才留；不足交给 ② 拦）。
  if (Array.isArray(out.mergeFrom)) {
    const refs = out.mergeFrom.map((raw) => normalizeRef(raw)).filter((ref): ref is TopicLineRef => ref !== null);
    out.mergeFrom = refs;
  }
  return out;
}

function normalizeRefs(value: unknown): readonly TopicLineRef[] | null {
  if (!Array.isArray(value)) return null;
  const refs = value.map((raw) => normalizeRef(raw)).filter((ref): ref is TopicLineRef => ref !== null);
  return refs.length === value.length && refs.length > 0 ? Object.freeze(refs) : null;
}


function isVirtualWord(name: string): boolean {
  return (TOPIC_VIRTUAL_WORDS as readonly string[]).includes(name);
}

function trimmedOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function lineById(lines: readonly TopicLine[], id: string): TopicLine | null {
  for (const line of lines) if (line.id === id) return line;
  return null;
}

/**
 * **旧编造校验（⑥）——`deprecated`（H284 起不再被调用，保留便于对照）**。
 *
 * @deprecated（H284）实词逐字或字二元组重叠 ≥0.5 的判据把语义生长判成编造，属误杀；
 * 现役判据是 `fact-check.ts:checkFactFaithfulness`。本函数保留便于新旧对照，运行时不再调用。
 *
 * 判据：摘要里除虚词／标点外的每个实词，必须逐字出现于该对话段原文，或字二元组包含度 ≥ 0.5。
 * 被取代原因（所有者裁定逐字）：「这个程度的校验不该存在。事实性的校验没问题，但是语义生长是正常的。」
 * 它把同义替换／概括／抽象／换说法一并判成编造，现役判据是 `fact-check.ts:checkFactFaithfulness`。
 */
export function checkSummaryFaithfulness(
  summary: string,
  texts: readonly string[],
  contentWordsOf: ContentWordsOf,
): { readonly ok: boolean; readonly offenders: readonly string[]; readonly checked: readonly string[]; readonly coverage: number } {
  if (typeof summary !== 'string') fail(`checkSummaryFaithfulness.summary 须为字符串：${JSON.stringify(summary)}`);
  if (!Array.isArray(texts) || texts.some((text) => typeof text !== 'string')) {
    fail(`checkSummaryFaithfulness.texts 须为字符串数组：${JSON.stringify(texts)}`);
  }
  if (typeof contentWordsOf !== 'function') fail(`缺注入 contentWordsOf（实词取法由调用方注入）：${JSON.stringify(contentWordsOf)}`);
  const normalizedTexts = texts.map((text) => normalizeForCompare(text));
  const words = contentWordsOf([summary]);
  if (!Array.isArray(words)) fail(`contentWordsOf 须返回数组：${JSON.stringify(words)}`);
  const checked: string[] = [];
  const offenders: string[] = [];
  for (const word of words) {
    const normalizedWord = normalizeForCompare(word.w);
    if (normalizedWord === '') continue;
    // 虚词表里的词不参与编造校验（它们本就抽象；但线名仍不许用）。
    if (isVirtualWord(word.w)) continue;
    checked.push(word.w);
    if (normalizedTexts.some((text) => text.includes(normalizedWord))) continue;
    const wordGrams = bigramsOf(word.w);
    const textGrams = new Set<string>();
    for (const text of normalizedTexts) for (const gram of bigramsOf(text)) textGrams.add(gram);
    let shared = 0;
    for (const gram of wordGrams) if (textGrams.has(gram)) shared += 1;
    const overlap = wordGrams.size === 0 ? 0 : shared / wordGrams.size;
    if (overlap >= 0.5) continue;
    offenders.push(word.w);
  }
  const summaryGrams = bigramsOf(summary);
  const allTextGrams = new Set<string>();
  for (const text of normalizedTexts) for (const gram of bigramsOf(text)) allTextGrams.add(gram);
  let totalShared = 0;
  for (const gram of summaryGrams) if (allTextGrams.has(gram)) totalShared += 1;
  return Object.freeze({
    ok: offenders.length === 0,
    offenders: Object.freeze(offenders),
    checked: Object.freeze(checked),
    coverage: summaryGrams.size === 0 ? 0 : totalShared / summaryGrams.size,
  });
}

function check(
  id: TopicCheckReading['id'],
  name: string,
  ok: boolean,
  detail: string,
): TopicCheckReading {
  return Object.freeze({ id, name, ok, detail });
}

/**
 * **结构化校验**：六条逐条判，读数一条不落（`app/scripts/h278-topic-agent-check.mjs` 逐条造反例）。
 * @deprecated〔H303〕v9 链已从产品路径摘掉（改用文件末尾的 v19 整理链 `tidySegment`）；保留本件只为回退，产品不再调用。
 *
 * `texts` 是该对话段**全部**句子原文（校验面不截断：截断只影响喂模型，不影响「原文里有没有」）。
 */
export function validateTopicAction(
  candidate: Record<string, unknown>,
  lines: readonly TopicLine[],
  texts: readonly string[],
  posOf: PosTable,
): TopicActionValidation {
  if (!isRecord(candidate)) fail(`validateTopicAction.candidate 须为对象：${JSON.stringify(candidate)}`);
  const checks: TopicCheckReading[] = [];
  const errors: string[] = [];
  /** 中文五选一／lineId 三个字段名先归一到内部口径（旧英文口径照收）。 */
  const value = normalizeCandidate(candidate);

  // ① action ∈ {接已有, 开新线, 不落线}（merge／new／drop 与旧中文名 落线／开线 作同义词；
  //    岔口／并线已停止产出，落到这里即拦下并给出明确读数）
  const rawAction = typeof value.action === 'string' ? value.action.trim() : '';
  const action = (ACTIONS as readonly string[]).includes(rawAction) ? (rawAction as TopicAction) : null;
  const retired = (TOPIC_RETIRED_ACTIONS as readonly string[]).includes(rawAction);
  const reportedAction = candidate.action ?? candidate.choice ?? null;
  checks.push(check(
    '①', 'action ∈ {接已有,开新线,不落线}', action !== null,
    action !== null
      ? `action=${action}（收到 ${JSON.stringify(reportedAction)}）`
      : retired
        ? `action=${rawAction} 已停止产出：${TOPIC_RETIRED_ACTION_NOTE}`
        : `action=${JSON.stringify(reportedAction)} 不在三选一里`,
  ));
  if (action === null) {
    errors.push(retired
      ? `① ${rawAction} 已停止产出：${TOPIC_RETIRED_ACTION_NOTE}；只回 接已有／开新线／不落线`
      : `① action 必须是 接已有／开新线／不落线 之一，收到 ${JSON.stringify(reportedAction)}`);
  }

  const summary = trimmedOrNull(value.summary);
  const topicId = trimmedOrNull(value.topicId);
  const topicName = trimmedOrNull(value.topicName);
  const renameTo = trimmedOrNull(value.renameTo);
  const renameWhy = trimmedOrNull(value.renameWhy);
  const why = trimmedOrNull(value.why);
  /** 〔H291〕接已有：承接的那一段事件在该线上的编号。 */
  const afterEventId = trimmedOrNull(value.afterEventId);

  // ② 接到哪：接已有要 lineId ＋ afterEventId（两样都指向真实存在的线与段）；带 renameTo 时副条件齐。
  let linkOk = true;
  const linkDetails: string[] = [];
  const entryExists = (line: TopicLine, afterEntryId: string): boolean =>
    line.entries.some((entry) => entry.eventId === afterEntryId);

  if (action === 'merge') {
    const known = topicId === null ? null : lineById(lines, topicId);
    if (topicId === null) {
      linkOk = false;
      linkDetails.push('缺 lineId');
    } else if (known === null) {
      linkOk = false;
      linkDetails.push(`lineId=${JSON.stringify(topicId)} 不在当前清单（现有 ${String(lines.length)} 条：${lines.map((line) => line.id).join('／') || '空'}）`);
    } else {
      linkDetails.push(`lineId=${topicId} 存在于清单（${known.name}）`);
      if (afterEventId === null) {
        linkOk = false;
        linkDetails.push('缺 afterEventId（须指名承接的那一段事件）');
      } else if (!entryExists(known, afterEventId)) {
        linkOk = false;
        linkDetails.push(`afterEventId=${JSON.stringify(afterEventId)} 不是 ${topicId} 上的段（该线段编号：${known.entries.map((entry) => entry.eventId).join('／') || '空'}）`);
      } else {
        linkDetails.push(`承接位置＝${topicId} 的 ${afterEventId} 之后（线与段都存在）`);
      }
    }
    // 空串＝没给（输出模板里字段常驻，模型用 "" 表示「标题照旧」）；给了非空名字才要求 renamedWhy。
    if (renameTo !== null) {
      if (isVirtualWord(renameTo)) {
        linkOk = false;
        linkDetails.push(`renamedTo=${JSON.stringify(renameTo)} 是虚词`);
      } else if (renameTo.length > TOPIC_NAME_MAX_CHARS) {
        linkOk = false;
        linkDetails.push(`renamedTo ${String(renameTo.length)} 字 > ${String(TOPIC_NAME_MAX_CHARS)} 字`);
      }
      if (renameWhy === null) {
        linkOk = false;
        linkDetails.push('给了 renamedTo 却没给 renamedWhy');
      } else if (renameWhy.length > TOPIC_RENAME_WHY_MAX_CHARS) {
        linkOk = false;
        linkDetails.push(`renamedWhy ${String(renameWhy.length)} 字 > ${String(TOPIC_RENAME_WHY_MAX_CHARS)} 字`);
      }
    }
  } else {
    linkDetails.push('本条不接指针，不适用');
  }
  checks.push(check('②', '接到哪：接已有的 lineId ＋ afterEventId 必须指向真实存在的线与段', linkOk, linkDetails.join('；')));
  if (!linkOk) errors.push(`② ${linkDetails.filter((detail) => !detail.includes('不适用')).join('；')}`);

  // ③ 开新线：topicName 非空、非虚词、不在现有线名里
  const creating = action === 'new';
  let newOk = true;
  const newDetails: string[] = [];
  if (!creating) {
    newDetails.push('本条不建新线，不适用');
  } else if (topicName === null) {
    newOk = false;
    newDetails.push('缺 lineName');
  } else if (isVirtualWord(topicName)) {
    newOk = false;
    newDetails.push(`lineName=${JSON.stringify(topicName)} 在虚词表（${TOPIC_VIRTUAL_WORDS.join('／')}）`);
  } else if (topicName.length > TOPIC_NAME_MAX_CHARS) {
    newOk = false;
    newDetails.push(`lineName ${String(topicName.length)} 字 > ${String(TOPIC_NAME_MAX_CHARS)} 字`);
  } else if (lines.some((line) => line.name === topicName)) {
    newOk = false;
    newDetails.push(`lineName=${JSON.stringify(topicName)} 已是现有线名（该归线就别开线）`);
  } else {
    newDetails.push(`lineName=${topicName}`);
  }
  checks.push(check('③', '开新线：lineName 非空、非虚词、不在现有线名里', newOk, newDetails.join('；')));
  if (!newOk) errors.push(`③ ${newDetails.filter((detail) => !detail.includes('不适用')).join('；')}`);

  // ④ summary：**接已有／开新线**必填、≤25 字；不落线忽略 summary（该动作的必填字段是 why）。
  const summaryApplicable = action === 'merge' || action === 'new';
  let summaryOk = true;
  let summaryDetail: string;
  if (action === 'drop') {
    summaryDetail = '本条是 不落线，summary 不适用（忽略）';
  } else if (action === null) {
    summaryDetail = 'action 未定，不判 summary（由①拦）';
  } else {
    summaryOk = summary !== null && summary.length <= TOPIC_SUMMARY_MAX_CHARS;
    summaryDetail = summary === null
      ? '缺 summary／summary 为空'
      : `${String(summary.length)} 字${summaryOk ? '' : ` > ${String(TOPIC_SUMMARY_MAX_CHARS)} 字`}：${summary}`;
  }
  checks.push(check(
    '④', `接已有／开新线：summary 非空、≤${String(TOPIC_SUMMARY_MAX_CHARS)} 字（不落线忽略）`, summaryOk, summaryDetail,
  ));
  if (!summaryOk) errors.push(`④ summary 必须非空且 ≤${String(TOPIC_SUMMARY_MAX_CHARS)} 字${summary === null ? '（缺失）' : `（收到 ${String(summary.length)} 字）`}`);

  // ⑤ 不落线：why 必填、≤40 字；其余动作忽略 why。
  let dropOk = true;
  let dropDetail = '本条不是 drop，不适用';
  if (action === 'drop') {
    if (why === null) {
      dropOk = false;
      dropDetail = '缺 why';
    } else if (why.length > TOPIC_WHY_MAX_CHARS) {
      dropOk = false;
      dropDetail = `why ${String(why.length)} 字 > ${String(TOPIC_WHY_MAX_CHARS)} 字`;
    } else {
      dropDetail = `why=${why}`;
    }
  }
  checks.push(check('⑤', `不落线：why 非空、≤${String(TOPIC_WHY_MAX_CHARS)} 字`, dropOk, dropDetail));
  if (!dropOk) errors.push(`⑤ ${dropDetail}`);

  // ⑥ 编造校验：**summary 存在时**才执行（接已有／开新线）；不落线与 action 未定一律不适用。
  let faithfulOk = true;
  let faithfulDetail: string;
  let faithfulOffenders: readonly FactFinding[] = Object.freeze([]);
  if (!summaryApplicable) {
    faithfulDetail = action === 'drop' ? '本条是 不落线，无 summary，不执行' : 'action 未定，不适用';
  } else if (summary === null || summary.length === 0) {
    faithfulOk = false;
    faithfulDetail = '未执行（summary 不可用，见④）';
  } else {
    const faithful = checkFactFaithfulness(summary, texts, posOf);
    faithfulOk = faithful.ok;
    faithfulOffenders = faithful.offenders;
    faithfulDetail = faithful.ok
      ? `事实项 ${String(faithful.checked.length)} 条全在原文（判不了放行 ${String(faithful.undetermined.length)} 条；覆盖率 ${faithful.coverage.toFixed(2)} 只作读数）`
      : faithful.offenders.map((finding) => `${finding.kind}「${finding.value}」：${finding.why}`).join('；');
  }
  checks.push(check('⑥', '事实：数字／专名／宾语须在对话段原文（语义生长放行；summary 存在时执行）', faithfulOk, faithfulDetail));
  if (!faithfulOk && faithfulOffenders.length > 0) {
    errors.push(`⑥ summary 事实不符：${faithfulOffenders.map((finding) => `${finding.kind}「${finding.value}」`).join('／')}（原文里找不到；不许编造事实）`);
  }

  const ok = checks.every((reading) => reading.ok);
  // 按 action 归一：只保留该动作要用的字段，其余一律置空（对应「其余字段忽略」）。
  // `branchFrom`／`mergeFrom` 在 H291 起恒为 null（① 已不再收 branch／join）。
  const normalized: NormalizedTopicAction | null = ok && action !== null
    ? Object.freeze({
      action,
      topicId: action === 'merge' ? topicId : null,
      topicName: creating ? topicName : null,
      summary: action === 'drop' ? '' : (summary as string),
      renameTo: action === 'merge' ? renameTo : null,
      renameWhy: action === 'merge' ? renameWhy : null,
      why: action === 'drop' ? why : null,
      afterEventId: action === 'merge' ? afterEventId : null,
      branchFrom: null,
      mergeFrom: null,
    })
    : null;
  return Object.freeze({
    ok,
    checks: Object.freeze(checks),
    errors: Object.freeze(errors),
    action: normalized,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ④ 落库：五选一各一条路径（只追加不回改历史；岔口／并线只给新线加指针）
// ─────────────────────────────────────────────────────────────────────────────

/** 下一次新建线的序号（`ts:` 最大值 +1；不复用空号）。 */
export function nextTopicLineSeq(lines: readonly TopicLine[]): number {
  let max = 0;
  for (const line of lines) {
    const match = /^ts:(\d+)$/.exec(line.id);
    if (match !== null) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

/** 落库读数。 */
export interface TopicApplyReading {
  readonly action: TopicAction;
  readonly lineId: string | null;
  readonly lineName: string | null;
  readonly renamedFrom: string | null;
  readonly renamedTo: string | null;
  readonly entries: number;
  readonly hits: number;
  /** 〔H286〕岔口指针（`deprecated`：H291 起落库恒为 null；旧数据里仍可能有） */
  readonly branchFrom: TopicLineRef | null;
  /** 〔H286〕汇合指针（`deprecated`：H291 起落库恒为 null；旧数据里仍可能有） */
  readonly mergeFrom: readonly TopicLineRef[] | null;
  /** 〔H291〕接已有：本次承接的那一段事件在该线上的编号（其余动作为 null）。 */
  readonly afterEventId: string | null;
}

/** 一个对话段归并后的落库结果（`lines` 是新数组，入参不动）。 */
export interface TopicApplyResult {
  readonly lines: readonly TopicLine[];
  readonly reading: TopicApplyReading;
}

/**
 * **落库**：merge（追加 entry，可选改名；记 `afterEventId` 作读数）／new（建 `ts:` 线）／drop（不动线，记 why）。
 * @deprecated〔H303〕v9 链已从产品路径摘掉（改用文件末尾的 v19 整理链 `tidySegment`）；保留本件只为回退，产品不再调用。
 *
 * 〔H291〕branch／join 停止产出 ⇒ 本函数不再有这两条落库路径：旧数据里带指针的线仍可被 `traceLine` 读，
 * 新线只会走 merge／new／drop 三条；手搓一个 branch／join 进来直接抛（不静默落到别的路径上）。
 * 不做字面相似度、不回改历史 entry、不改写 nameHistory、不动旧线的指针。
 */
export function applyTopicAction(
  lines: readonly TopicLine[],
  segment: Pick<TopicSegment, 'eventId'>,
  action: NormalizedTopicAction,
  at: number,
): TopicApplyResult {
  if (!Array.isArray(lines)) fail(`applyTopicAction.lines 须为数组：${JSON.stringify(lines)}`);
  if (typeof at !== 'number' || !Number.isFinite(at)) fail(`applyTopicAction.at 须为有限数：${JSON.stringify(at)}`);
  const eventId = typeof segment.eventId === 'string' && segment.eventId !== '' ? segment.eventId : fail(`applyTopicAction.segment.eventId 须为非空串`);
  const entry: TopicLineEntry = Object.freeze({ eventId, summary: action.summary, at });

  if (action.action === 'branch' || action.action === 'join') {
    fail(`applyTopicAction 不再落 branch／join：${TOPIC_RETIRED_ACTION_NOTE}（收到 ${JSON.stringify(action.action)}）`);
  }

  if (action.action === 'drop') {
    return Object.freeze({
      lines: Object.freeze([...lines]),
      reading: Object.freeze({
        action: 'drop' as const,
        lineId: null,
        lineName: null,
        renamedFrom: null,
        renamedTo: null,
        entries: 0,
        hits: 0,
        branchFrom: null,
        mergeFrom: null,
        afterEventId: null,
      }),
    });
  }

  if (action.action === 'new') {
    if (action.topicName === null) fail(`new 缺 topicName（校验应已拦下）：${JSON.stringify(action)}`);
    const id = `${TOPIC_LINE_ID_PREFIX}${String(nextTopicLineSeq(lines))}`;
    const line: TopicLine = Object.freeze({
      id,
      name: action.topicName,
      nameHistory: Object.freeze([]),
      entries: Object.freeze([entry]),
      firstAt: at,
      lastAt: at,
      hits: 1,
    });
    return Object.freeze({
      lines: Object.freeze([...lines, line]),
      reading: Object.freeze({
        action: 'new' as const,
        lineId: id,
        lineName: line.name,
        renamedFrom: null,
        renamedTo: null,
        entries: 1,
        hits: 1,
        branchFrom: null,
        mergeFrom: null,
        afterEventId: null,
      }),
    });
  }

  if (action.topicId === null) fail(`merge 缺 topicId（校验应已拦下）：${JSON.stringify(action)}`);
  const index = lines.findIndex((line) => line.id === action.topicId);
  if (index < 0) fail(`merge 的 topicId 不在话题库（校验应已拦下）：${JSON.stringify(action.topicId)}`);
  const line = lines[index];
  const renamed = action.renameTo !== null;
  const nextLine: TopicLine = Object.freeze({
    id: line.id,
    name: renamed ? (action.renameTo as string) : line.name,
    nameHistory: renamed
      ? Object.freeze([...line.nameHistory, Object.freeze({
        from: line.name,
        to: action.renameTo as string,
        at,
        why: action.renameWhy ?? '',
      })])
      : line.nameHistory,
    entries: Object.freeze([...line.entries, entry]),
    firstAt: Math.min(line.firstAt, at),
    lastAt: Math.max(line.lastAt, at),
    hits: line.hits + 1,
  });
  const next = [...lines];
  next[index] = nextLine;
  return Object.freeze({
    lines: Object.freeze(next),
    reading: Object.freeze({
      action: 'merge' as const,
      lineId: line.id,
      lineName: nextLine.name,
      renamedFrom: renamed ? line.name : null,
      renamedTo: renamed ? nextLine.name : null,
      entries: nextLine.entries.length,
      hits: nextLine.hits,
      branchFrom: null,
      mergeFrom: null,
      afterEventId: action.afterEventId,
    }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑤ loop：逐段调云端 → 校验 → 重试（≤2 次）→ 落库／pending
// ─────────────────────────────────────────────────────────────────────────────

/** 一次尝试的完整读数（含被校验拦下的原文，demo 要举例子）。 */
export interface TopicAttemptReading {
  readonly attempt: number;
  readonly prompt: string;
  readonly rawReply: string | null;
  readonly parseError: string | null;
  readonly validation: TopicActionValidation | null;
  readonly errors: readonly string[];
}

/** 一个对话段的归并读数。 */
export interface TopicSegmentReading {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly at: number;
  readonly status: 'merged' | 'created' | 'branched' | 'joined' | 'dropped' | 'pending' | 'alreadyMerged';
  readonly lineId: string | null;
  readonly lineName: string | null;
  readonly renamedFrom: string | null;
  readonly renamedTo: string | null;
  readonly summary: string | null;
  readonly why: string | null;
  /** 〔H291〕接已有：承接的那一段事件在该线上的编号（其余动作为 null）。 */
  readonly afterEventId: string | null;
  readonly truncated: boolean;
  readonly sentenceCount: number;
  readonly attempts: readonly TopicAttemptReading[];
  readonly lastError: string | null;
}

/** 没归进去的对话段（带进下一个时段）。 */
export interface TopicPendingSegment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  readonly since: number;
  readonly lastError: string;
}

/** 归并入参。 */
export interface TopicLineMergeRequest {
  /** 现有话题库（本件只追加，不改历史）。 */
  readonly lines?: readonly TopicLine[];
  /** 本次的对话段（按时间序；本件按数组顺序逐段处理）。 */
  readonly segments: readonly TopicSegment[];
  /** 收尾时刻（缺省用它当每段的 `at`；本件不读时钟）。 */
  readonly now: number;
  readonly askModel: AskTopicModel;
  /** 词性表（`topicPosOf`；事实校验按它判专名与宾语）。 */
  readonly posOf: PosTable;
}

/** 归并结果。 */
export interface TopicLineMergeResult {
  readonly lines: readonly TopicLine[];
  readonly readings: readonly TopicSegmentReading[];
  readonly pending: readonly TopicPendingSegment[];
  readonly dropped: readonly TopicSegmentReading[];
  readonly counts: {
    readonly merged: number;
    readonly created: number;
    readonly branched: number;
    readonly joined: number;
    readonly dropped: number;
    readonly pending: number;
    readonly alreadyMerged: number;
    readonly retried: number;
    readonly attempts: number;
  };
}

function requireAskModel(value: AskTopicModel | undefined): AskTopicModel {
  if (typeof value !== 'function') fail(`缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）：${JSON.stringify(value)}`);
  return value;
}

function requirePosTable(value: PosTable | undefined): PosTable {
  if (value === null || typeof value !== 'object' || typeof value.get !== 'function' || typeof value.keys !== 'function') {
    fail(`缺注入 posOf（事实校验的词性表，由调用方注入）：${JSON.stringify(value)}`);
  }
  return value;
}

function normalizeLines(input: readonly TopicLine[] | undefined, now: number): readonly TopicLine[] {
  if (input === undefined) return Object.freeze([]);
  if (!Array.isArray(input)) fail(`mergeTopicLines.lines 须为数组：${JSON.stringify(input)}`);
  const normalized = input.map((line) => {
    if (!isRecord(line)) fail(`lines[] 须为对象：${JSON.stringify(line)}`);
    if (typeof line.id !== 'string' || !line.id.startsWith(TOPIC_LINE_ID_PREFIX)) {
      fail(`lines[].id 须以 ${TOPIC_LINE_ID_PREFIX} 开头：${JSON.stringify(line.id)}`);
    }
    if (typeof line.name !== 'string' || line.name === '') fail(`lines[].name 须为非空串：${JSON.stringify(line.name)}`);
    const entries = Array.isArray(line.entries) ? line.entries : [];
    for (const [index, entry] of entries.entries()) {
      if (!isRecord(entry)) fail(`lines[].entries[${String(index)}] 须为对象：${JSON.stringify(entry)}`);
      if (typeof entry.eventId !== 'string' || entry.eventId === '') {
        fail(`lines[].entries[${String(index)}].eventId 须为非空串：${JSON.stringify(entry.eventId)}`);
      }
      if (typeof entry.summary !== 'string' || entry.summary === '') {
        fail(`lines[].entries[${String(index)}].summary 须为非空串：${JSON.stringify(entry.summary)}`);
      }
      if (typeof entry.at !== 'number' || !Number.isFinite(entry.at)) {
        fail(`lines[].entries[${String(index)}].at 须为有限数：${JSON.stringify(entry.at)}`);
      }
    }
    const history = Array.isArray(line.nameHistory) ? line.nameHistory : [];
    const branchFrom = line.branchFrom === undefined ? null : normalizeRef(line.branchFrom);
    if (line.branchFrom !== undefined && branchFrom === null) {
      fail(`lines[].branchFrom 须为 {lineId, afterEntryId}：${JSON.stringify(line.branchFrom)}`);
    }
    const mergeFrom = line.mergeFrom === undefined
      ? null
      : (Array.isArray(line.mergeFrom) ? normalizeRefs(line.mergeFrom) : null);
    if (line.mergeFrom !== undefined && (mergeFrom === null || mergeFrom.length < 2)) {
      fail(`lines[].mergeFrom 须为 ≥2 个 {lineId, afterEntryId}：${JSON.stringify(line.mergeFrom)}`);
    }
    return Object.freeze({
      id: line.id,
      name: line.name,
      nameHistory: Object.freeze([...history]),
      entries: Object.freeze([...entries]),
      firstAt: typeof line.firstAt === 'number' ? line.firstAt : now,
      lastAt: typeof line.lastAt === 'number' ? line.lastAt : now,
      hits: typeof line.hits === 'number' ? line.hits : entries.length,
      ...(branchFrom !== null ? { branchFrom } : {}),
      ...(mergeFrom !== null ? { mergeFrom } : {}),
    });
  });
  // 〔H286〕指针必须指向真实存在的线与段：入参里带悬空指针 ⇒ 直接抛（不把坏链带进遍历）。
  for (const line of normalized) {
    const refs: readonly TopicLineRef[] = line.branchFrom !== undefined
      ? [line.branchFrom]
      : (line.mergeFrom ?? []);
    if (line.mergeFrom !== undefined && new Set(refs.map((ref) => ref.lineId)).size !== refs.length) {
      fail(`lines[].mergeFrom 重复给了同一条线（汇合须两条不同的线）：${JSON.stringify(line.mergeFrom)}`);
    }
    for (const ref of refs) {
      const target = normalized.find((candidate) => candidate.id === ref.lineId);
      if (target === undefined) fail(`lines[].指针指向不存在的线：${JSON.stringify(ref)}`);
      if (!target.entries.some((entry) => entry.eventId === ref.afterEntryId)) {
        fail(`lines[].指针指向 ${ref.lineId} 上不存在的段：${JSON.stringify(ref)}`);
      }
    }
  }
  return Object.freeze(normalized);
}

/**
 * **归并 loop**：逐段取料 → 调云端 → 校验 → 通过落库；不通过带具体错误重下（≤2 次）→ 仍失败进 `pending`。
 * @deprecated〔H303〕v9 链已从产品路径摘掉（改用文件末尾的 v19 整理链 `tidySegment`）；保留本件只为回退，产品不再调用。
 *
 * 一次调用只处理 1 个对话段；模型只读「当前话题库」，所以先后顺序会影响结果（这是线的本质，不做全局重排）。
 */
export async function mergeTopicLines(request: TopicLineMergeRequest): Promise<TopicLineMergeResult> {
  if (!isRecord(request)) fail(`mergeTopicLines 入参须为对象：${JSON.stringify(request)}`);
  const now = request.now;
  if (typeof now !== 'number' || !Number.isFinite(now)) fail(`mergeTopicLines.now 须为有限数：${JSON.stringify(now)}`);
  const askModel = requireAskModel(request.askModel);
  const posOf = requirePosTable(request.posOf);
  if (!Array.isArray(request.segments)) fail(`mergeTopicLines.segments 须为数组：${JSON.stringify(request.segments)}`);
  let lines = normalizeLines(request.lines, now);

  const readings: TopicSegmentReading[] = [];
  const pending: TopicPendingSegment[] = [];
  const dropped: TopicSegmentReading[] = [];
  const seen = new Set<string>();
  let retried = 0;
  let attemptsTotal = 0;

  for (const segment of request.segments) {
    if (!isRecord(segment)) fail(`segments[] 须为对象：${JSON.stringify(segment)}`);
    const eventId = typeof segment.eventId === 'string' && segment.eventId !== ''
      ? segment.eventId
      : fail(`segments[].eventId 须为非空串：${JSON.stringify(segment.eventId)}`);
    if (seen.has(eventId)) fail(`segments[] 里 eventId 重复：${JSON.stringify(eventId)}`);
    seen.add(eventId);
    const daypartKey = typeof segment.daypartKey === 'string' && segment.daypartKey !== ''
      ? segment.daypartKey
      : fail(`segments[].daypartKey 须为非空串：${JSON.stringify(segment.daypartKey)}`);
    if (!Array.isArray(segment.sentences)) fail(`segments[].sentences 须为数组：${JSON.stringify(segment.sentences)}`);
    const sentences: readonly EventSentence[] = segment.sentences as readonly EventSentence[];
    for (const [index, sentence] of sentences.entries()) {
      if (!isRecord(sentence) || typeof sentence.text !== 'string' || sentence.text === '') {
        fail(`segments[].sentences[${String(index)}].text 须为非空串：${JSON.stringify(sentence)}`);
      }
    }
    const at = typeof segment.at === 'number' && Number.isFinite(segment.at) ? segment.at : now;
    const context = topicContextOf({ sentences });
    const texts = sentences.map((sentence) => sentence.text);

    // 同一 eventId 已在线上的 entry 里 ⇒ 不重复归并（幂等）。
    const existing = lines.find((line) => line.entries.some((entry) => entry.eventId === eventId));
    if (existing !== undefined) {
      readings.push(Object.freeze({
        eventId,
        daypartKey,
        at,
        status: 'alreadyMerged' as const,
        lineId: existing.id,
        lineName: existing.name,
        renamedFrom: null,
        renamedTo: null,
        summary: null,
        why: null,
        afterEventId: null,
        truncated: context.truncated,
        sentenceCount: context.sentenceCount,
        attempts: Object.freeze([]),
        lastError: null,
      }));
      continue;
    }

    const attemptReadings: TopicAttemptReading[] = [];
    let previousErrors: readonly string[] = Object.freeze([]);
    let settled = false;

    for (let attempt = 1; attempt <= TOPIC_AGENT_MAX_ATTEMPTS && !settled; attempt += 1) {
      attemptsTotal += 1;
      if (attempt > 1) retried += 1;
      const prompt = buildTopicPrompt(eventId, context, topicLibraryOf(lines), previousErrors, daypartKey);
      let rawReply: string | null = null;
      let parseError: string | null = null;
      let validation: TopicActionValidation | null = null;
      try {
        const reply = await askModel(Object.freeze({
          eventId,
          prompt,
          promptVersion: TOPIC_AGENT_PROMPT_VERSION,
          thinking: TOPIC_AGENT_THINKING,
          maxTokens: TOPIC_AGENT_MAX_TOKENS,
          temperature: TOPIC_AGENT_TEMPERATURE,
          attempt,
        }));
        rawReply = typeof reply === 'string' ? reply : String(reply);
        const parsed = parseTopicReply(rawReply);
        if (!parsed.ok) {
          parseError = parsed.why;
          previousErrors = Object.freeze([parsed.why]);
        } else {
          validation = validateTopicAction(parsed.raw, lines, texts, posOf);
          previousErrors = validation.errors;
        }
      } catch (error) {
        parseError = `调用失败：${error instanceof Error ? error.message : String(error)}`;
        previousErrors = Object.freeze([parseError]);
      }
      const errors = validation === null ? Object.freeze(parseError === null ? [] : [parseError]) : validation.errors;
      attemptReadings.push(Object.freeze({ attempt, prompt, rawReply, parseError, validation, errors }));

      if (validation !== null && validation.ok && validation.action !== null) {
        const applied = applyTopicAction(lines, { eventId }, validation.action, at);
        lines = applied.lines;
        const action = validation.action;
        const status = action.action === 'merge'
          ? 'merged'
          : action.action === 'new'
            ? 'created'
            : 'dropped';
        const reading: TopicSegmentReading = Object.freeze({
          eventId,
          daypartKey,
          at,
          status,
          lineId: applied.reading.lineId,
          lineName: applied.reading.lineName,
          renamedFrom: applied.reading.renamedFrom,
          renamedTo: applied.reading.renamedTo,
          summary: action.summary === '' ? null : action.summary,
          why: action.why,
          afterEventId: applied.reading.afterEventId,
          truncated: context.truncated,
          sentenceCount: context.sentenceCount,
          attempts: Object.freeze([...attemptReadings]),
          lastError: null,
        });
        readings.push(reading);
        if (status === 'dropped') dropped.push(reading);
        settled = true;
      }
    }

    if (!settled) {
      const lastError = previousErrors.length > 0 ? previousErrors.join('；') : '云端未给出可用回复';
      pending.push(Object.freeze({
        eventId,
        daypartKey,
        sentences: Object.freeze([...sentences]),
        since: at,
        lastError,
      }));
      readings.push(Object.freeze({
        eventId,
        daypartKey,
        at,
        status: 'pending' as const,
        lineId: null,
        lineName: null,
        renamedFrom: null,
        renamedTo: null,
        summary: null,
        why: null,
        afterEventId: null,
        truncated: context.truncated,
        sentenceCount: context.sentenceCount,
        attempts: Object.freeze([...attemptReadings]),
        lastError,
      }));
    }
  }

  const count = (status: TopicSegmentReading['status']): number =>
    readings.filter((reading) => reading.status === status).length;

  return Object.freeze({
    lines,
    readings: Object.freeze(readings),
    pending: Object.freeze(pending),
    dropped: Object.freeze(dropped),
    counts: Object.freeze({
      merged: count('merged'),
      created: count('created'),
      branched: count('branched'),
      joined: count('joined'),
      dropped: count('dropped'),
      pending: count('pending'),
      alreadyMerged: count('alreadyMerged'),
      retried,
      attempts: attemptsTotal,
    }),
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// 〔H303·tidy〕v19 整理链：**段 → 若干摘要**（摘要 → 选面 → 选桩＋并列数／允许不成条 → 记牵动）
//
// 这一节取代上面 H278–H291 的 v9 链（`mergeTopicLines` 那一套，保留并标 `deprecated`，便于回退）：
// ```
// v9   一个段 → 一个动作（接已有／开新线／不落线），摘要挂在话题线（ts:）上
// v19  一个段 → 若干条摘要，每条各自落：peg 非空 ⇒ 追加到桩（F01-P1…）；peg 空 ⇒ 进未成条池
// ```
// 桩表＝`app/data/motifs.json`（motifs/v3：12 面 × 36 桩，桩字段 `topic`）；提示词正文＝
// `prompts/topic-merge.v19.md`（单一事实源，本件不内联规则）；落库形状＝`app/data/topic-store-schema.json`。
//
// ## 纪律（与文件头同口径，v19 这一节同样守）
// - **核心零 I/O**：`tidySegment()` 不读文件、不发请求；模型口 `deps.askModel` 注入，正文 `deps.promptBody`、
//   桩表 `deps.pegs`、词性表 `deps.posOf` 全部注入。本节的 `loadTidyPegTable()`／`loadTidyPromptBody()`
//   是给**调用方**用的取料口，不在核心路径上。
// - 纯函数：不读时钟／环境／随机；入参不动，返回冻结新对象；注入缺失／形状不对一律抛（不兜底）。
// - 校验按 v19 九条：① summaries 非空数组 ② summary 非空且 ≤30 字 ③ sentences 在本段范围内
//   ④ peg 空串或 36 桩之一 ⑤ peg 非空 ⇒ face ∈ F01..F12 且与桩同面；**peg 空 ⇒ face 必须空**
//   ⑥ peg 非空 ⇒ ties ∈ 0..该面桩数−1；**peg 空 ⇒ ties＝0** ⑦ peg 非空 ⇒ also 空串或 36 桩且 ≠ peg；
//   **peg 空 ⇒ also 必须空** ⑧ 事实校验（数字／专名／宾语在覆盖句里） ⑨ 宽容解析
// - 宽容解析：原样／围栏／嵌入／多行／最小修复／多对象取最后一个；抽不出记 `unparsable`。
// - 被 ②⑤⑦⑧ 拦下（或整跑没拿到可用回复）⇒ 把具体错误写回下一次提示词重下，重试 ≤3 次（H309）；
//   重试用尽仍被拦 ⇒ 用最后一次的通过条目（被拦条目算该跑没票）；整跑一条都没过 ⇒ `tidyPending`（原文保留）。
// ═════════════════════════════════════════════════════════════════════════════

/**
 * 〔memory-v2·R3〕**整理链的提示词数据件（单一事实源）**：v22。
 *
 * v22 ＝ v19 正文 ＋ 开头一段**覆盖**：「第一条不再写摘要，`summary` 一律输出空串」。
 * 这是所有者 2026-12-01 的裁定（「摘要不要了」）落在提示词层；
 * **v19 文件保留不动**（回退只需把这一行改回 v19 的路径）。
 * 常量名沿用 `TIDY_V19_PROMPT_PATH` 不改：还有旧调用点按这个名字取（改名＝多一轮无谓改动）。
 */
export const TIDY_V19_PROMPT_PATH = 'prompts/topic-merge.v22.md';
/** v22 是从 v19 派生的：v19 **已移入归档**（`prompts/archive/`），本常量只作读数／回退时的指路。 */
export const TIDY_PREVIOUS_PROMPT_PATH = 'prompts/archive/topic-merge.v19.md';
/** v19 提示词正文所在小节（该小节下第一个围栏块＝正文，逐字取用）。 */
export const TIDY_V19_PROMPT_SECTION = '## 提示词正文';
/** 桩表数据件（12 面 × 36 桩，motifs/v3）。 */
export const TIDY_V19_PEG_TABLE_PATH = 'app/data/motifs.json';
/** 落库形状的事实源（桩结点 ＋ 未成条池）。 */
export const TIDY_V19_STORE_SCHEMA_PATH = 'app/data/topic-store-schema.json';
/** 提示词版本（读数挂载点）。 */
export const TIDY_V19_PROMPT_VERSION = 'v19';
/** 摘要字数上限（与提示词 v21 同值；H309 所有者裁定 25 → 30）。 */
export const TIDY_V19_SUMMARY_MAX_CHARS = 30;
/** 总尝试次数：首次 ＋ 重试 ≤3 次（H309 硬上限；`app/data/tidy-vote.json:params.retriesPerRun`）。 */
export const TIDY_V19_MAX_ATTEMPTS = 4;
/**
 * 触发「该跑重试」的条目级闸门（H309：②⑦⑧；H310：**追加 ⑤**——面填了、桩留空／面桩不同面是形状错，
 * 带具体错误重下，模型能改对；⑨ 是整跑解析，解析不出时本来就重试）。
 * 其余闸门（③④⑥）不触发重试：句子序号越界／桩不存在／ties 越界属不可由重下修好的同类问题。
 */
export const TIDY_V19_RETRY_GATES = Object.freeze(['②', '⑤', '⑦', '⑧'] as const);
/** 温度（简报口径：0）。 */
export const TIDY_V19_TEMPERATURE = 0;
/** max_tokens（简报口径：16000）。 */
export const TIDY_V19_MAX_TOKENS = 16000;
/** 思考强度（简报口径：low；请求参数原样交给调用方）。 */
export const TIDY_V19_THINKING_PARAMS = Object.freeze({ reasoning_effort: 'low' as const });
/**
 * 〔H310·ddl〕未成条池的遗忘 DDL：1 小时（与 `app/data/tidy-vote.json:params.unpeggedTtlMs` 同值）。
 * **删除已实现**：`unpegged-expiry.ts:expireUnpegged`，接线在 `daypart-close-tidy.ts:tidyDaypartSegments` 开头。
 */
export const TIDY_V19_UNPEGGED_TTL_MS = 60 * 60 * 1000;
/**
 * @deprecated〔H330〕机械句群参数件：**产品链已不读它**（「群」不再是闸门，见 `segment-clauses.ts` 文件头）。
 * 常量留着只为旧读数脚本／显式注入路径（`loadClauseSplitParams`）不断链。
 */
export const TIDY_CLAUSE_PARAMS_PATH = 'app/data/clause-split.json';
/**
 * @deprecated〔H330〕「条数＝群数」闸门已删除：摘要条数不设上下限、不要求覆盖、允许重叠。
 * 常量只作历史指针（报告里引用 H322 的那道闸门时用它）。
 */
export const TIDY_V19_COUNT_GATE = '⑩';

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕① 桩表（motifs/v3：12 面 × 36 桩）
// ─────────────────────────────────────────────────────────────────────────────

/** 一个桩：id（F01-P1）＋肯定式定义（topic）＋所属面。 */
export interface TidyPeg {
  readonly id: string;
  readonly topic: string;
  readonly faceId: string;
  readonly faceName: string;
  readonly poles: readonly [string, string];
}

/** 一个生活面：id ＋ 名字 ＋ 两端 ＋ 面下的桩。 */
export interface TidyFace {
  readonly id: string;
  readonly name: string;
  readonly poles: readonly [string, string];
  readonly pegs: readonly TidyPeg[];
}

/** 桩表（运行时读法）。 */
export interface TidyPegTable {
  readonly file: string;
  readonly version: string;
  readonly faces: readonly TidyFace[];
  readonly pegs: readonly TidyPeg[];
  readonly byId: ReadonlyMap<string, TidyPeg>;
  readonly faceById: ReadonlyMap<string, TidyFace>;
}

/**
 * 桩表解析（**纯函数**：只吃已读出的 JSON 值，不碰盘）。形状不认识就抛，不猜：
 * 12 面／36 桩、每面两端、桩必须有非空 `topic`（v3 起桩不写成问句，带 `question` 即抛）。
 */
export function parseTidyPegTable(raw: unknown, file: string = TIDY_V19_PEG_TABLE_PATH): TidyPegTable {
  if (!isRecord(raw)) fail(`桩表须为对象：${JSON.stringify(raw)}`);
  const rawFaces = raw.faces;
  if (!Array.isArray(rawFaces) || rawFaces.length === 0) fail(`桩表缺 faces：${TIDY_V19_PEG_TABLE_PATH}`);
  const pegs: TidyPeg[] = [];
  const faces: TidyFace[] = rawFaces.map((face) => {
    if (!isRecord(face)) fail(`面形状不认识：${JSON.stringify(face)}`);
    const id = face.id;
    const name = face.name;
    if (typeof id !== 'string' || typeof name !== 'string') fail(`面形状不认识：${JSON.stringify(face)}`);
    const poles = face.poles;
    if (!Array.isArray(poles) || poles.length !== 2 || poles.some((pole) => typeof pole !== 'string' || pole.trim() === '')) {
      fail(`面 ${id} 的两端形状不认识：${JSON.stringify(poles)}`);
    }
    if (!Array.isArray(face.pegs) || face.pegs.length === 0) fail(`面 ${id} 没有桩`);
    const list: TidyPeg[] = face.pegs.map((peg) => {
      if (!isRecord(peg)) fail(`桩形状不认识：${JSON.stringify(peg)}`);
      const pegId = peg.id;
      const topic = peg.topic;
      if (typeof pegId !== 'string' || typeof topic !== 'string' || topic.trim() === '') {
        fail(`桩形状不认识（v3 要求 topic 字段）：${JSON.stringify(peg)}`);
      }
      if (Object.prototype.hasOwnProperty.call(peg, 'question')) {
        fail(`桩 ${pegId} 仍带 question 字段：v3 起桩只用 topic`);
      }
      const row: TidyPeg = Object.freeze({
        id: pegId,
        topic,
        faceId: id,
        faceName: name,
        poles: Object.freeze([poles[0] as string, poles[1] as string]) as unknown as readonly [string, string],
      });
      pegs.push(row);
      return row;
    });
    return Object.freeze({
      id,
      name,
      poles: Object.freeze([poles[0] as string, poles[1] as string]) as unknown as readonly [string, string],
      pegs: Object.freeze(list),
    });
  });
  const ids = pegs.map((peg) => peg.id);
  if (new Set(ids).size !== ids.length) fail('桩 id 有重复');
  if (pegs.length !== 36) fail(`桩数 ${String(pegs.length)} ≠ 36`);
  if (faces.length !== 12) fail(`面数 ${String(faces.length)} ≠ 12`);
  const version = typeof raw.version === 'string' ? raw.version : 'unknown';
  return Object.freeze({
    file,
    version,
    faces: Object.freeze(faces),
    pegs: Object.freeze(pegs),
    byId: new Map(pegs.map((peg) => [peg.id, peg])),
    faceById: new Map(faces.map((face) => [face.id, face])),
  });
}

let pegTableCache: TidyPegTable | null = null;

/** 读桩表（**取料口，不在核心路径上**）：首次读盘后按进程缓存；桩表是数据件，不是热配置。 */
export function loadTidyPegTable(file: string = TIDY_V19_PEG_TABLE_PATH): TidyPegTable {
  if (pegTableCache !== null && file === TIDY_V19_PEG_TABLE_PATH) return pegTableCache;
  const absolute = tidyDataFile(file);
  const parsed = parseTidyPegTable(JSON.parse(readFileSync(absolute, 'utf8')), file);
  if (file === TIDY_V19_PEG_TABLE_PATH) pegTableCache = parsed;
  return parsed;
}

/** 数据件路径：从 cwd 起向上找 ≤4 层（跟仓根相对路径约定走）；找不到就抛并列出试过的路径。 */
function tidyDataFile(relative: string): string {
  const candidates: string[] = [];
  let base = cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    candidates.push(join(base, relative));
    base = join(base, '..');
  }
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  return fail(`找不到数据件 ${relative}（试过：${candidates.join('｜')}）`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕② 提示词（规则正文从 `prompts/topic-merge.v19.md` 逐字取；本件不再内联一份）
// ─────────────────────────────────────────────────────────────────────────────

/** 从 markdown 取指定小节下的第一个围栏块正文（缺小节／空正文一律抛）。 */
export function extractTidyPromptBody(markdown: string, heading: string = TIDY_V19_PROMPT_SECTION): string {
  if (typeof markdown !== 'string') fail(`提示词文件内容须为字符串：${JSON.stringify(markdown)}`);
  const sectionAt = markdown.indexOf(heading);
  if (sectionAt < 0) fail(`提示词文件缺小节「${heading}」：${TIDY_V19_PROMPT_PATH}`);
  const openAt = markdown.indexOf('```', sectionAt + heading.length);
  if (openAt < 0) fail(`提示词文件「${heading}」小节下没有围栏块：${TIDY_V19_PROMPT_PATH}`);
  const bodyAt = openAt + 3;
  const closeAt = markdown.indexOf('```', bodyAt);
  if (closeAt < 0) fail(`提示词文件的围栏块没有收尾：${TIDY_V19_PROMPT_PATH}`);
  const body = markdown.slice(bodyAt, closeAt).replace(/^[\r\n]+/u, '').trim();
  if (body === '') fail(`提示词正文是空的：${TIDY_V19_PROMPT_PATH}`);
  return body;
}

let tidyPromptCache: { readonly file: string; readonly body: string } | null = null;

/** 读 v19 提示词正文（**取料口，不在核心路径上**）：首次读盘后按进程缓存。 */
export function loadTidyPromptBody(file: string = TIDY_V19_PROMPT_PATH): { readonly file: string; readonly body: string } {
  if (tidyPromptCache !== null && file === TIDY_V19_PROMPT_PATH) return tidyPromptCache;
  // 〔取料口统一〕与 `creed-config.ts:loadCreedPrompt` 走同一个解析（先 cwd，再上溯 ≤4 层）；
  // 改前这里用本文件的 `tidyDataFile`，信念链却直接读相对路径 ⇒ 成品里两条链一个读得到、一个 ENOENT。
  const absolute = resolvePromptFile(file, '提示词');
  const loaded = Object.freeze({ file, body: extractTidyPromptBody(readFileSync(absolute, 'utf8')) });
  if (file === TIDY_V19_PROMPT_PATH) tidyPromptCache = loaded;
  return loaded;
}

let clauseParamsCache: { readonly file: string; readonly params: ClauseSplitParams } | null = null;

/**
 * 〔H322〕**读机械句群参数**（取料口，不在纯函数路径上）：与 H305 同一份 `app/data/clause-split.json`。
 * 首次读盘后按进程缓存；参数件形状不认识一律抛（`parseClauseSplitParams` 不兜底、不补默认）。
 *
 * 为什么要在这个位置读：条数守卫的**分母**（句群数）必须和 H305 的读数同源——两处读同一个参数件、
 * 同一支 `splitClauses()`，群数才有可比性（H321 的 18 vs H305 的 12 就是因为产品链根本没读它）。
 */
export function loadClauseSplitParams(file: string = TIDY_CLAUSE_PARAMS_PATH): ClauseSplitParams {
  if (clauseParamsCache !== null && clauseParamsCache.file === file) return clauseParamsCache.params;
  const absolute = tidyDataFile(file);
  const parsed: unknown = JSON.parse(readFileSync(absolute, 'utf8').replace(/^\uFEFF/u, ''));
  const params = parseClauseSplitParams(parsed);
  if (file === TIDY_CLAUSE_PARAMS_PATH) clauseParamsCache = Object.freeze({ file, params });
  return params;
}

/** 讲话人标签（与产品同口径：her→我／user→他）。 */export function tidySpeakerLabel(speaker: unknown): string {
  if (speaker === 'her') return '我';
  if (speaker === 'user') return '他';
  return '旁白';
}

/** 句子序号压缩：[3,4,5,7] → 「3–5, 7」（读数用）。 */
export function tidyCompressSeqs(seqs: readonly number[]): string {
  const sorted = [...new Set(seqs)].sort((a, b) => a - b);
  const out: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && (sorted[j + 1] as number) === (sorted[j] as number) + 1) j += 1;
    out.push(j === i ? String(sorted[i]) : `${String(sorted[i])}–${String(sorted[j])}`);
    i = j + 1;
  }
  return out.join(', ');
}

/** 面表注入行：面 id ＋ 面名 ＋ 两端；面下列这个面的桩（id ＋ 定义句）。12 面 36 桩全列。 */
export function tidyFaceTableLines(table: TidyPegTable): readonly string[] {
  const lines: string[] = [];
  for (const face of table.faces) {
    lines.push(`- 面 ${face.id}　${face.name}　两端：${face.poles[0]} ⇄ ${face.poles[1]}`);
    for (const peg of face.pegs) lines.push(`    · ${peg.id}　${peg.topic}`);
  }
  return lines;
}

/** 拼一次请求的提示词入参。 */
export interface TidyPromptRequest {
  /** v19 规则正文（逐字；来自 `prompts/topic-merge.v19.md`）。 */
  readonly body: string;
  readonly segmentId: string;
  /** 来源标签（如 `[2026-06-26 睡前]`）；只作读。 */
  readonly label?: string;
  readonly daypartKey?: string;
  readonly sentences: readonly TidySentence[];
  readonly table: TidyPegTable;
  /** 上一次不通过的具体错误（带错误重下；空数组＝首次）。 */
  readonly retryErrors?: readonly string[];
  /**
   * @deprecated〔H330〕句群不再是闸门：产品链（`daypart-close-tidy.ts`）**不再注入**它，
   * 提示词里也就没有【丙】（模型自己决定摘要引哪几句、可漏可重叠）。字段只为旧调用点不断链。
   */
  readonly clauseGroups?: readonly ClauseGroup[];
}

/**
 * 云端提示词 ＝ v19 规则正文（逐字）＋【甲】面表（12 面 × 两端，面下列桩）＋【乙】本段句子（序号＋讲话人＋原文）
 * ＋〔H330 起缺省无〕【丙】句群：只在调用方**显式**注入 `clauseGroups` 时才有（旧口径；产品链不传）。
 */
export function buildTidyPrompt(request: TidyPromptRequest): string {
  if (!isRecord(request)) fail(`buildTidyPrompt 入参须为对象：${JSON.stringify(request)}`);
  const body = request.body;
  if (typeof body !== 'string' || body.trim() === '') fail('buildTidyPrompt.body 须为非空串');
  const segmentId = request.segmentId;
  if (typeof segmentId !== 'string' || segmentId === '') fail(`buildTidyPrompt.segmentId 须为非空串：${JSON.stringify(segmentId)}`);
  const sentences = request.sentences;
  if (!Array.isArray(sentences) || sentences.length === 0) fail('buildTidyPrompt.sentences 须为非空数组');
  const table = request.table;
  if (!isRecord(table) || !Array.isArray(table.faces) || table.faces.length !== 12 || table.pegs.length !== 36) {
    fail('buildTidyPrompt.table 须为 12 面 36 桩的桩表');
  }
  const retryErrors = request.retryErrors === undefined ? [] : request.retryErrors;
  const clauseGroups = request.clauseGroups === undefined ? [] : request.clauseGroups;
  if (!Array.isArray(clauseGroups)) fail('buildTidyPrompt.clauseGroups 须为数组或缺省');
  const label = request.label === undefined ? '' : `${request.label}　`;
  const tail = request.daypartKey === undefined
    ? `共 ${String(sentences.length)} 句`
    : `（时段键 ${request.daypartKey}，共 ${String(sentences.length)} 句）`;
  const header = `本次对话段：${segmentId}　${label}${tail}`;
  const parts: string[] = [
    body,
    '',
    '本次输入',
    header,
    '【甲】面表（十二个生活面，每个面给出它的两端；面下列出这个面下面的定义，定义前面的编号是它的桩 id）：',
    ...tidyFaceTableLines(table),
    `【乙】新的一段对话（共 ${String(sentences.length)} 句）：`,
    ...sentences.map((sentence, index) => `${String(index + 1)}. ${tidySpeakerLabel(sentence.speaker)}：${sentence.text}`),
  ];
  if (clauseGroups.length > 0) {
    parts.push(`【丙】句群（共 ${String(clauseGroups.length)} 群；每个句群对应一条摘要，sentences 已按群预填，原样回填）：`);
    for (const [index, group] of clauseGroups.entries()) {
      parts.push(`句群 ${String(index + 1)}（${clauseRangeLabel(group)}，${String(group.chars)} 字）：sentences = [${group.sentences.join(', ')}]`);
    }
  }
  if (retryErrors.length > 0) {
    parts.push(`上一次回复没通过校验：${retryErrors.join('；')}。请按规则重下，只回一行 JSON。`);
  }
  return parts.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕③ 宽容解析（⑨）：原样／围栏／嵌入／多行／最小修复／多对象取最后一个
// ─────────────────────────────────────────────────────────────────────────────

/** 解析模式（读数挂载点；`unparsable` 计入 ⑨ 不过）。 */
export const TIDY_PARSE_MODES = Object.freeze(['raw', 'fenced', 'embedded', 'multiline', 'repaired', 'unparsable'] as const);
export type TidyParseMode = (typeof TIDY_PARSE_MODES)[number];

/** 最小修复步骤（只按序尝试，能进一步就进一步；每步都会被重新解析）。 */
const TIDY_REPAIRS: readonly (readonly [string, (text: string) => string])[] = Object.freeze([
  ['trailing-comma', (text: string) => text.replace(/,\s*([}\]])/gu, '$1')],
  ['single-quote', (text: string) => text.replace(/'((?:[^'\\]|\\.)*)'/gu, (_all: string, inner: string) => `"${inner.replace(/"/gu, '\\"')}"`)],
  ['curly-quote', (text: string) => text.replace(/[“”]/gu, '"').replace(/[‘’]/gu, '"')],
  ['curly-colon', (text: string) => text.replace(/(["”’])\s*：/gu, '$1:').replace(/：\s*(["“”‘’])/gu, ':"')],
  ['curly-comma', (text: string) => text.replace(/(["”’\]}])\s*，\s*(?=["“”‘’{[])/gu, '$1,')],
]);

/** 宽容解析结果。 */
export interface ParsedTidyReply {
  readonly ok: boolean;
  readonly parseMode: TidyParseMode;
  readonly via: 'whole' | 'fenced' | 'embedded' | null;
  readonly repairs: readonly string[];
  readonly value: Record<string, unknown> | null;
  readonly why: string | null;
}

function tryJsonParse(text: string): { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly why: string } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (error) {
    return { ok: false, why: error instanceof Error ? error.message : String(error) };
  }
}

const hasSummariesKey = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) && Object.prototype.hasOwnProperty.call(value, 'summaries');

/** 平衡括号扫描：按出现顺序返回所有能解析成对象的 `{…}` 子串（多对象调用方取最后一个）。 */
export function tidyJsonObjectsIn(text: string): readonly unknown[] {
  const found: unknown[] = [];
  for (let start = 0; start < text.length; start += 1) {
    if (text[start] !== '{') continue;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i += 1) {
      const ch = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') { inString = true; continue; }
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          const parsed = tryJsonParse(text.slice(start, i + 1));
          if (parsed.ok) found.push(parsed.value);
          start = i;
          break;
        }
      }
    }
  }
  return found;
}

function tidyFencedBodies(text: string): readonly string[] {
  const bodies: string[] = [];
  const re = /```[a-zA-Z]*\s*\n([\s\S]*?)```/gu;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) bodies.push(match[1] as string);
  return bodies;
}

type TidyAttemptParse =
  | { readonly ok: true; readonly value: Record<string, unknown>; readonly mode: Exclude<TidyParseMode, 'unparsable' | 'repaired'>; readonly via: 'whole' | 'fenced' | 'embedded' }
  | { readonly ok: false; readonly why: string };

function tidyAttemptParse(text: string): TidyAttemptParse {
  const direct = tryJsonParse(text.trim());
  if (direct.ok && hasSummariesKey(direct.value)) {
    return { ok: true, value: direct.value, mode: text.includes('\n') ? 'multiline' : 'raw', via: 'whole' };
  }
  for (const body of tidyFencedBodies(text)) {
    const fenced = tryJsonParse(body.trim());
    if (fenced.ok && hasSummariesKey(fenced.value)) return { ok: true, value: fenced.value, mode: 'fenced', via: 'fenced' };
    const inner = tidyJsonObjectsIn(body).filter(hasSummariesKey);
    if (inner.length > 0) {
      return { ok: true, value: inner[inner.length - 1] as Record<string, unknown>, mode: 'embedded', via: 'fenced' };
    }
  }
  const embedded = tidyJsonObjectsIn(text).filter(hasSummariesKey);
  if (embedded.length > 0) {
    return { ok: true, value: embedded[embedded.length - 1] as Record<string, unknown>, mode: 'embedded', via: 'embedded' };
  }
  return { ok: false, why: direct.ok ? '解析出的对象里没有 summaries 键' : direct.why };
}

/**
 * 宽容解析：先按原样／围栏／嵌入找带 `summaries` 的对象；找不到再按序做最小修复重试。
 * 多对象时取**最后一个**带 `summaries` 的；全失败 ⇒ `parseMode:'unparsable'`（调用方记 ⑨ 不过）。
 */
export function parseTidyReply(raw: string): ParsedTidyReply {
  if (typeof raw !== 'string') fail(`parseTidyReply.raw 须为字符串：${JSON.stringify(raw)}`);
  const first = tidyAttemptParse(raw);
  if (first.ok) {
    return Object.freeze({ ok: true, parseMode: first.mode, via: first.via, repairs: Object.freeze([] as string[]), value: first.value, why: null });
  }
  let current = raw;
  const applied: string[] = [];
  for (const [name, apply] of TIDY_REPAIRS) {
    const next = apply(current);
    if (next === current) continue;
    applied.push(name);
    current = next;
    const again = tidyAttemptParse(current);
    if (again.ok) {
      return Object.freeze({
        ok: true,
        parseMode: 'repaired' as const,
        via: again.via,
        repairs: Object.freeze([...applied]),
        value: again.value,
        why: null,
      });
    }
  }
  return Object.freeze({
    ok: false,
    parseMode: 'unparsable' as const,
    via: null,
    repairs: Object.freeze([...applied]),
    value: null,
    why: first.why,
  });
}

/** 桩 id 归一（`f1-p1` 也收；认不出回 null）。 */
export function normalizeTidyPegId(value: unknown): string | null {
  const raw = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return /^F\d{2}-P\d$/u.test(raw) ? raw : null;
}

/** 面 id 归一（`f1` 不收；必须是两位）。 */
export function normalizeTidyFaceId(value: unknown): string | null {
  const raw = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return /^F\d{2}$/u.test(raw) ? raw : null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕④ 九条校验（逐条给读数；单条不合格只拦那一条，不连坐其它条）
// ─────────────────────────────────────────────────────────────────────────────

/** 校验读数（条级与段级共用一个形状）。 */
export interface TidyCheckReading {
  readonly id: '①' | '②' | '③' | '④' | '⑤' | '⑥' | '⑦' | '⑧' | '⑨' | '⑩';
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

/**
 * 〔H330〕**引用覆盖读数**（取代 H322 的「条数＝群数」守卫；条数不再设上限、也不要求相等）。
 *
 * 判据只有一条（其余在 ③ 里逐条查）：每条摘要的 `sentences` 必须非空、整数、在本段范围内。
 * 允许多条摘要引用同一句（**重叠合法**）、允许有句子没被任何摘要引用（**不要求覆盖**）；
 * 这里只把「多少句被引用／多少句没人引用」如实记下来，供报告与 1 小时 DDL 读数用。
 */
export interface TidyCoverage {
  /** 本段句数（分母）。 */
  readonly sentences: number;
  /** 这一跑通过了九条校验的摘要条数（不是「群数」）。 */
  readonly summaries: number;
  /** 被至少一条摘要引用的句子数。 */
  readonly referenced: number;
  /** 没有任何摘要引用的句子数（这些句子的原始记录按 1 小时 DDL 到期真删）。 */
  readonly unreferenced: number;
}


/** 一条摘要的校验读数。 */
export interface TidySummaryRow {
  readonly index: number;
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly pegged: boolean;
  /** 通过时：peg 的面；不成条：空串。 */
  readonly face: string;
  readonly peg: string;
  readonly pegTopic: string | null;
  readonly ties: number;
  readonly also: string;
  readonly alsoTopic: string | null;
  readonly why: string;
  readonly checks: readonly TidyCheckReading[];
  readonly errors: readonly string[];
  readonly blockedAt: readonly string[];
  readonly passed: boolean;
  readonly fact: { readonly ok: boolean; readonly detail: string };
}

/** 一次回复的校验结果。 */
export interface TidyValidation {
  readonly ok: boolean;
  readonly parseMode: TidyParseMode;
  readonly parseOk: boolean;
  readonly repairs: readonly string[];
  /** 段级读数：① 与 ⑨。 */
  readonly checks: readonly TidyCheckReading[];
  readonly items: readonly TidySummaryRow[];
  readonly errors: readonly string[];
  readonly tally: { readonly pegged: number; readonly unpegged: number; readonly blocked: number };
  /** 〔H330〕引用覆盖读数（不再有「条数＝群数」的守卫）。 */
  readonly coverage: TidyCoverage;
}

const tidyCheck = (id: TidyCheckReading['id'], name: string, ok: boolean, detail: string): TidyCheckReading =>
  Object.freeze({ id, name, ok, detail });

/** 一次校验的注入项（**零 I/O**：本段原文、词性表、桩表全部由调用方给）。 */
export interface TidyValidateOptions {
  readonly texts: readonly string[];
  readonly posOf: PosTable;
  readonly table: TidyPegTable;
  readonly parseMode: TidyParseMode;
  readonly repairs?: readonly string[];
  /** 〔H310·wire〕② 的字数上限（缺省 `TIDY_V19_SUMMARY_MAX_CHARS`；由调用方从数据件注入）。 */
  readonly maxSummaryChars?: number;
  /**
   * @deprecated〔H330〕「群」不再是闸门：本选项不再产生任何校验（摘要条数不设上下限、句集不必等于某个群、
   * 同一句可被多条摘要引用、允许有句子没被引用）。保留字段只为旧调用点编译不断链；
   * 产品链（`daypart-close-tidy.ts`）已不再传它。
   */
  readonly clauseGroups?: readonly ClauseGroup[];
}

/**
 * v19 九条校验。`candidate` 是宽容解析出来的对象（含 `summaries`）。
 * ⑨ 由解析侧给出（`parseMode`），在本函数里落成一条读数；⑧ 走 `checkFactFaithfulness`（只查事实）。
 */
export function validateTidySummaries(candidate: Record<string, unknown>, options: TidyValidateOptions): TidyValidation {
  if (!isRecord(candidate)) fail(`validateTidySummaries.candidate 须为对象：${JSON.stringify(candidate)}`);
  const texts = options.texts;
  if (!Array.isArray(texts) || texts.length === 0) fail('validateTidySummaries.texts 须为非空字符串数组');
  const table = options.table;
  if (!isRecord(table) || !(table.byId instanceof Map)) fail('validateTidySummaries.table 须为桩表');
  const posOf = options.posOf;
  if (posOf === null || typeof posOf !== 'object' || typeof posOf.get !== 'function') {
    fail('validateTidySummaries.posOf 须为词性表');
  }
  const parseMode = options.parseMode;
  const repairs = options.repairs === undefined ? [] : options.repairs;
  const summaryMaxChars = options.maxSummaryChars === undefined
    ? TIDY_V19_SUMMARY_MAX_CHARS
    : options.maxSummaryChars;
  if (!Number.isInteger(summaryMaxChars) || summaryMaxChars < 1) {
    fail(`validateTidySummaries.maxSummaryChars 须为 ≥1 的整数：${JSON.stringify(summaryMaxChars)}`);
  }
  // 〔H330〕「群」不再是闸门：这里只保留「没被任何摘要引用的句子数」这个读数，
  // 不再比对条数、不再要求句集等于某个群、不再禁止重叠（见 `TidyCoverage`）。
  const coverageOf = (passedSentences: readonly (readonly number[])[], summaries: number): TidyCoverage => {
    const referenced = new Set<number>();
    for (const seqs of passedSentences) for (const no of seqs) referenced.add(no);
    const sentences = texts.length;
    return Object.freeze({
      sentences,
      summaries,
      referenced: referenced.size,
      unreferenced: sentences - referenced.size,
    });
  };

  const parseOk = parseMode !== 'unparsable';
  const segmentChecks: TidyCheckReading[] = [];
  const errors: string[] = [];

  // ① summaries 是非空数组
  const rawList = candidate.summaries;
  const summariesOk = Array.isArray(rawList) && rawList.length > 0;
  segmentChecks.push(tidyCheck('①', 'summaries 是非空数组', summariesOk,
    summariesOk ? `${String((rawList as readonly unknown[]).length)} 条` : `收到 ${JSON.stringify(rawList ?? null)}`));
  if (!summariesOk) {
    errors.push('① summaries 须为非空数组');
    segmentChecks.push(tidyCheck('⑨', '宽容解析（围栏／多行／嵌入／修复）', parseOk, `parseMode=${parseMode}`));
    return Object.freeze({
      ok: false,
      parseMode,
      parseOk,
      repairs,
      checks: Object.freeze(segmentChecks),
      items: Object.freeze([]),
      errors: Object.freeze(errors),
      tally: Object.freeze({ pegged: 0, unpegged: 0, blocked: 0 }),
      coverage: coverageOf([], 0),
    });
  }

  const items: TidySummaryRow[] = [];
  (rawList as readonly unknown[]).forEach((raw, index) => {
    const itemChecks: TidyCheckReading[] = [];
    const itemErrors: string[] = [];
    const row = isRecord(raw) ? raw : {};
    const summary = typeof row.summary === 'string' ? row.summary.trim() : '';
    const why = typeof row.why === 'string' ? row.why.trim() : '';

    // ② summary：〔memory-v2·R3〕**允许空串**（§八-2 把它降级为「块标签」、不再进提示词）。
    //    这一步只做「接受空串」，**不强制**——v19 的旧输出（写了摘要）照样能落，改提示词是下一步。
    //    非空时仍要求 ≤ `summaryMaxChars`（超长说明提示词没换或模型乱写，仍要拦）。
    const summaryOk = summary.length <= summaryMaxChars;
    itemChecks.push(tidyCheck('②', `summary 为空串（块标签）或 ≤${String(summaryMaxChars)} 字`, summaryOk,
      summary === ''
        ? 'summary 为空串（R3 口径：允许，块标签留空）'
        : (summaryOk ? `${String(summary.length)} 字：${summary}` : `${String(summary.length)} 字 > ${String(summaryMaxChars)} 字：${summary}`)));
    if (!summaryOk) itemErrors.push(`② summary 超长（${String(summary.length)} 字）`);

    // ③ sentences 非空整数数组，序号在本段范围内
    const seqNotes: string[] = [];
    let sentences: number[] = [];
    let badSeqs: string[] = [];
    const rawSentences = row.sentences;
    if (!Array.isArray(rawSentences) || rawSentences.length === 0) {
      badSeqs = [JSON.stringify(rawSentences ?? null)];
    } else {
      for (const value of rawSentences as readonly unknown[]) {
        let n: number | null = null;
        if (typeof value === 'number' && Number.isInteger(value)) n = value;
        else if (typeof value === 'string' && /^\d+$/u.test(value.trim())) {
          n = Number(value.trim());
          seqNotes.push(`句子序号「${value}」按数字收下`);
        }
        if (n === null || n < 1 || n > texts.length) badSeqs.push(JSON.stringify(value));
        else sentences.push(n);
      }
      sentences = [...new Set(sentences)].sort((a, b) => a - b);
    }
    const sentencesOk = badSeqs.length === 0 && sentences.length > 0;
    itemChecks.push(tidyCheck('③', `sentences 非空整数数组且在本段范围内（1..${String(texts.length)}）`, sentencesOk,
      sentencesOk
        ? `覆盖句 ${tidyCompressSeqs(sentences)}${seqNotes.length > 0 ? `（${seqNotes.join('；')}）` : ''}`
        : `不合格：${badSeqs.length > 0 ? `越界／非整数 ${badSeqs.join('、')}` : '没有合法序号'}`));
    if (!sentencesOk) itemErrors.push(`③ sentences 不合格：${badSeqs.length > 0 ? badSeqs.join('、') : '空'}`);

    // ④ peg 为空串（不成条）或存在于 36 桩
    const rawPeg = row.peg;
    let pegged = false;
    let peg = '';
    let pegCheckOk = true;
    let pegDetail = '';
    if (rawPeg === undefined || rawPeg === null) {
      pegDetail = 'peg 缺省（按空串收下，记为不成条）';
    } else if (typeof rawPeg !== 'string') {
      pegCheckOk = false;
      pegDetail = `收到 peg=${JSON.stringify(rawPeg)}，不是字符串`;
    } else if (rawPeg.trim() === '') {
      pegDetail = 'peg 为空串 ⇒ 不成条';
    } else {
      const id = normalizeTidyPegId(rawPeg);
      const hit = id === null ? null : table.byId.get(id);
      if (hit === undefined || hit === null) {
        pegCheckOk = false;
        pegDetail = `peg=${JSON.stringify(rawPeg)} 不在 36 桩里`;
      } else {
        pegged = true;
        peg = hit.id;
        pegDetail = `${hit.id}｜${hit.faceName}｜${hit.topic}`;
      }
    }
    itemChecks.push(tidyCheck('④', 'peg 为空串（不成条），或存在于 36 桩', pegCheckOk, pegDetail));
    if (!pegCheckOk) itemErrors.push(`④ peg 不合格：${pegDetail}`);

    const unpegged = pegCheckOk && !pegged;
    const pegRow = pegged ? table.byId.get(peg) ?? null : null;

    // ⑤ peg 非空 ⇒ face ∈ F01..F12 且 peg 的所属面 ＝ face；peg 空 ⇒ face 必须空（简报分派）
    const rawFace = row.face;
    const faceEmpty = rawFace === undefined || rawFace === null || (typeof rawFace === 'string' && rawFace.trim() === '');
    const faceId = normalizeTidyFaceId(rawFace);
    const faceRow = faceId === null ? null : table.faceById.get(faceId) ?? null;
    let gate5Ok = false;
    let gate5Detail = '';
    let faceOut = '';
    if (!pegCheckOk) {
      gate5Detail = `peg 不合格（${pegDetail}），面桩无法对齐`;
    } else if (unpegged) {
      gate5Ok = faceEmpty;
      gate5Detail = faceEmpty
        ? 'peg 为空串（不成条），face 也是空串'
        : `peg 为空串（不成条），但 face=${JSON.stringify(rawFace)}；不成条时 face 必须为空`;
    } else if (faceRow === null) {
      gate5Detail = `peg=${peg} 非空，但 face=${JSON.stringify(rawFace ?? null)} 不在 F01..F12 里`;
    } else if (pegRow !== null && pegRow.faceId === faceId) {
      gate5Ok = true;
      faceOut = faceId as string;
      gate5Detail = `${peg} 属于 ${faceId as string}（${faceRow.name}），与 face 自洽`;
    } else {
      gate5Detail = `${peg} 属于 ${pegRow === null ? '未知面' : pegRow.faceId}（${pegRow === null ? '未知' : pegRow.faceName}），与本次 face=${faceId as string} 对不上`;
    }
    itemChecks.push(tidyCheck('⑤', 'peg 非空 ⇒ face ∈ F01..F12 且与桩同面；peg 空 ⇒ face 为空', gate5Ok, gate5Detail));
    if (!gate5Ok) itemErrors.push(`⑤ 面桩不合格：${gate5Detail}`);

    // ⑥ peg 非空 ⇒ ties ∈ 0..该面桩数−1；peg 空 ⇒ ties＝0
    const rawTies = row.ties;
    let ties = 0;
    let tiesMax = 0;
    let gate6Ok = false;
    let gate6Detail = '';
    const tiesNotes: string[] = [];
    const tiesValueOf = (): number | null => {
      if (typeof rawTies === 'number' && Number.isInteger(rawTies)) return rawTies;
      if (typeof rawTies === 'string' && /^-?\d+$/u.test(rawTies.trim())) {
        tiesNotes.push(`ties「${rawTies}」按整数收下`);
        return Number(rawTies.trim());
      }
      return null;
    };
    if (!pegCheckOk) {
      gate6Detail = `peg 不合格（${pegDetail}），ties 范围无从谈起`;
    } else if (pegged) {
      const face = table.faceById.get(pegRow === null ? '' : pegRow.faceId);
      tiesMax = face === undefined ? 0 : face.pegs.length - 1;
      const value = tiesValueOf();
      if (value === null) {
        gate6Detail = `收到 ties=${JSON.stringify(rawTies ?? null)}，不是整数（该面 ${String(tiesMax + 1)} 桩，范围 0..${String(tiesMax)}）`;
      } else if (value < 0 || value > tiesMax) {
        gate6Detail = `ties=${String(value)} 不在 0..${String(tiesMax)}（该面 ${String(tiesMax + 1)} 桩）`;
      } else {
        gate6Ok = true;
        ties = value;
        gate6Detail = `ties=${String(value)}（0..${String(tiesMax)} 之内；该面 ${String(tiesMax + 1)} 桩）`;
      }
    } else {
      tiesMax = 0;
      const value = rawTies === undefined || rawTies === null ? 0 : tiesValueOf();
      if (value === 0) {
        gate6Ok = true;
        ties = 0;
        gate6Detail = 'peg 为空串（不成条），ties=0';
      } else if (value === null) {
        gate6Detail = `收到 ties=${JSON.stringify(rawTies ?? null)}，不是整数；不成条时 ties 须为 0`;
      } else {
        gate6Detail = `peg 为空串（不成条），但 ties=${String(value)}；不成条时 ties 须为 0`;
      }
    }
    itemChecks.push(tidyCheck('⑥', 'peg 非空 ⇒ ties ∈ 0..该面桩数−1；peg 空 ⇒ ties=0', gate6Ok,
      `${gate6Detail}${tiesNotes.length > 0 ? `（${tiesNotes.join('；')}）` : ''}`));
    if (!gate6Ok) itemErrors.push(`⑥ ties 不合格：${gate6Detail}`);

    // ⑦ peg 非空 ⇒ also 为空串，或存在于 36 桩且 ≠ peg；peg 空 ⇒ also 必须空
    const rawAlso = row.also;
    let also = '';
    let gate7Ok = true;
    let gate7Detail = '';
    if (!pegCheckOk) {
      gate7Ok = false;
      gate7Detail = `peg 不合格（${pegDetail}），also 的门无从谈起`;
    } else if (unpegged) {
      if (rawAlso === undefined || rawAlso === null || (typeof rawAlso === 'string' && rawAlso.trim() === '')) {
        gate7Detail = 'peg 为空串（不成条），also 也是空串';
      } else {
        gate7Ok = false;
        gate7Detail = `peg 为空串（不成条），但 also=${JSON.stringify(rawAlso)} 不是空串；不成条时 also 必须为空`;
      }
    } else if (rawAlso === undefined || rawAlso === null) {
      gate7Detail = 'also 缺省（按空串收下）';
    } else if (typeof rawAlso !== 'string') {
      gate7Ok = false;
      gate7Detail = `also 不是单值字符串：${JSON.stringify(rawAlso)}`;
    } else if (rawAlso.trim() === '') {
      gate7Detail = '没给副桩（空串）';
    } else {
      const id = normalizeTidyPegId(rawAlso);
      const hit = id === null ? null : table.byId.get(id);
      if (hit === undefined || hit === null) {
        gate7Ok = false;
        gate7Detail = `also=${JSON.stringify(rawAlso)} 不在 36 桩里`;
      } else if (hit.id === peg) {
        gate7Ok = false;
        gate7Detail = `also=${hit.id} 等于 peg`;
      } else {
        also = hit.id;
        gate7Detail = `${hit.id}｜${hit.faceName}｜${hit.topic}`;
      }
    }
    itemChecks.push(tidyCheck('⑦', 'peg 非空 ⇒ also 空串或 36 桩且 ≠ peg；peg 空 ⇒ also 空', gate7Ok, gate7Detail));
    if (!gate7Ok) itemErrors.push(`⑦ also 不合格：${gate7Detail}`);

    // ⑧ 事实校验：数字／专名／宾语须在它覆盖的那几句原文里出现
    let factOk = false;
    let factDetail = '未执行';
    if (sentencesOk && summaryOk) {
      const covered = sentences.map((n) => texts[n - 1] as string);
      const faithful = checkFactFaithfulness(summary, covered, posOf);
      factOk = faithful.ok;
      factDetail = faithful.ok
        ? `事实项 ${String(faithful.checked.length)} 条全在覆盖句里（判不了放行 ${String(faithful.undetermined.length)} 条；覆盖率 ${faithful.coverage.toFixed(2)} 只作读数）`
        : faithful.offenders.map((finding: FactFinding) => `${finding.kind}「${finding.value}」：${finding.why}`).join('；');
    } else {
      factDetail = '未执行（②／③ 不合格）';
    }
    itemChecks.push(tidyCheck('⑧', '事实：数字／专名／宾语在覆盖的原文句里', factOk, factDetail));
    if (!factOk) itemErrors.push(`⑧ 事实不符：${factDetail}`);

    const passed = itemChecks.every((check) => check.ok);
    items.push(Object.freeze({
      index,
      summary,
      sentences: Object.freeze([...sentences]),
      pegged,
      face: faceOut,
      peg,
      pegTopic: pegged && pegRow !== null ? pegRow.topic : null,
      ties,
      also,
      alsoTopic: also === '' ? null : table.byId.get(also)?.topic ?? null,
      why,
      checks: Object.freeze(itemChecks),
      errors: Object.freeze(itemErrors),
      blockedAt: Object.freeze(itemChecks.filter((check) => !check.ok).map((check) => check.id)),
      passed,
      fact: Object.freeze({ ok: factOk, detail: factDetail }),
    }));
  });

  for (const item of items) if (!item.passed) errors.push(`第 ${String(item.index + 1)} 条：${item.errors.join('；')}`);

  // 〔H330〕「群」不再是闸门：段级**没有** ⑩（条数＝群数 / 每群恰被覆盖一次）——摘要条数不设上下限，
  // 「漏掉一些细节」「多条摘要引同一句」都是合法输出。只剩下「引用覆盖」这个读数。
  const passedSentences = items.filter((item) => item.passed).map((item) => item.sentences);
  const coverage = coverageOf(passedSentences, passedSentences.length);
  void options.clauseGroups;

  segmentChecks.push(tidyCheck('⑨', '宽容解析（围栏／多行／嵌入／修复）', parseOk,
    `parseMode=${parseMode}${repairs.length > 0 ? `（修复：${repairs.join('→')}）` : ''}`));
  if (!parseOk) errors.push('⑨ 宽容解析失败：抽不出带 summaries 的 JSON 对象');

  const ok = parseOk && items.length > 0 && items.every((item) => item.passed);
  return Object.freeze({
    ok,
    parseMode,
    parseOk,
    repairs,
    checks: Object.freeze(segmentChecks),
    items: Object.freeze(items),
    errors: Object.freeze(errors),
    tally: Object.freeze({
      pegged: items.filter((item) => item.pegged && item.passed).length,
      unpegged: items.filter((item) => !item.pegged && item.passed).length,
      blocked: items.filter((item) => !item.passed).length,
    }),
    coverage,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕⑤ 核心：tidySegment（零 I/O ＋ 注入模型口）
// ─────────────────────────────────────────────────────────────────────────────

/** 一句（与 `EventSentence` 同形；`speaker` 只用于渲染「我／他」；`t` 原样透传，只进原始记录，不参与校验）。 */
export interface TidySentence {
  readonly speaker?: string;
  readonly text: string;
  /** 这句的时间（epoch 秒）；缺省＝没有时间信息。 */
  readonly t?: number;
}

/** 一个待整理的对话段（输入）。 */
export interface TidySegmentInput {
  readonly segmentId: string;
  readonly daypartKey?: string;
  /** 整理时刻（epoch 毫秒；落库 `at` 用它；本件不读时钟）。 */
  readonly at?: number;
  readonly sentences: readonly TidySentence[];
}

/** 模型调用请求（**本件造请求、调用方执行**：网络与密钥都在调用方）。 */
export interface TidyAskModelRequest {
  readonly segmentId: string;
  readonly prompt: string;
  readonly promptVersion: string;
  readonly thinkingParams: { readonly reasoning_effort: string };
  readonly maxTokens: number;
  readonly temperature: number;
  readonly attempt: number;
}

/**
 * 〔H310·wire〕整理链的可调参数（运行时由调用方从 `app/data/tidy-vote.json` 读好后注入；
 * 不传 ⇒ 用本件常量，常量只是数据件的缺省快照）。
 */
export interface TidySegmentParams {
  /** ② 摘要字数上限。 */
  readonly summaryMaxChars: number;
  readonly maxTokens: number;
  /** 思考强度（`reasoning_effort`）。 */
  readonly reasoningEffort: string;
  readonly temperature: number;
}

/** 模型调用注入：一次一个段，返回模型原文（本件负责解析与校验）。 */
export type TidyAskModel = (request: TidyAskModelRequest) => Promise<string> | string;

/** 核心注入项（**核心不读文件、不发请求**：全部由调用方给）。 */
export interface TidySegmentDeps {
  readonly askModel: TidyAskModel;
  /** v19 规则正文（`prompts/topic-merge.v19.md` 逐字）。 */
  readonly promptBody: string;
  /** 桩表（`app/data/motifs.json`，由调用方的取料口读好后传入）。 */
  readonly pegs: TidyPegTable;
  /** 词性表（事实校验用）。 */
  readonly posOf: PosTable;
  /** 段落的整理时刻（缺省用段上的 `at`）。 */
  readonly at?: number;
  /** 总尝试次数（缺省 `TIDY_V19_MAX_ATTEMPTS`＝4：首次＋重试 ≤3 次）。 */
  readonly maxAttempts?: number;
  /**
   * 〔H310·wire〕整理链参数（summaryMaxChars／maxTokens／reasoningEffort／temperature）。
   * 由调用方从 `app/data/tidy-vote.json` 读好后注入；**缺 ⇒ 用本件常量**（常量只是数据件的缺省快照）。
   */
  readonly params?: TidySegmentParams;
  /**
   * @deprecated〔H330〕不再必给、也不再校验：给了只会原样拼进提示词【丙】（旧口径）。
   * 产品链（`daypart-close-tidy.ts`）**不传**它——「群」不再是闸门，摘要条数／覆盖／重叠都不管。
   */
  readonly clauseGroups?: readonly ClauseGroup[];
}

/** 一次尝试的读数。 */
export interface TidyAttemptReading {
  readonly attempt: number;
  readonly prompt: string;
  readonly rawReply: string | null;
  readonly parseMode: TidyParseMode;
  readonly parseError: string | null;
  readonly validation: TidyValidation | null;
  readonly errors: readonly string[];
}

/** v19 输出的一条摘要（brief 的形状：summary／sentences／face／peg／ties／also／why）。 */
export interface TidySummaryOut {
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly face: string;
  readonly peg: string;
  readonly ties: number;
  readonly also: string;
  readonly why: string;
}

/** 一个段的整理结果。 */
export interface TidySegmentResult {
  readonly segmentId: string;
  readonly daypartKey: string;
  readonly at: number;
  /** `tidied`＝至少一条落定；`tidyPending`＝没拿到可用结果，原文保留等下次。 */
  readonly status: 'tidied' | 'tidyPending';
  readonly tidyPending: boolean;
  /** 落定的摘要（只含通过九条的；`peg` 非空⇒落桩，空⇒未成条池）。 */
  readonly summaries: readonly TidySummaryOut[];
  /** 全部条目的完整读数（含被拦下的）。 */
  readonly items: readonly TidySummaryRow[];
  /** 最后一次尝试的段级读数（① 与 ⑨）。 */
  readonly checks: readonly TidyCheckReading[];
  readonly parseMode: TidyParseMode;
  readonly repairs: readonly string[];
  readonly attempts: readonly TidyAttemptReading[];
  readonly errors: readonly string[];
  readonly lastError: string | null;
  readonly rawReply: string | null;
  readonly pegged: number;
  readonly unpegged: number;
  readonly blocked: number;
  /** 〔H330〕引用覆盖读数（本段几句被引用、几句没人引用；不判对错）。 */
  readonly coverage: TidyCoverage;
}

function requireAskModelTidy(value: TidyAskModel | undefined): TidyAskModel {
  if (typeof value !== 'function') fail(`缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）：${JSON.stringify(value)}`);
  return value;
}

function requirePegTable(value: TidyPegTable | undefined): TidyPegTable {
  if (!isRecord(value) || !Array.isArray(value.faces) || value.faces.length !== 12 || !(value.byId instanceof Map)) {
    fail(`缺注入 pegs（桩表由调用方注入；本件不读文件）：${JSON.stringify(value)}`);
  }
  return value;
}

/**
 * **v19 核心**：一个段 → 若干摘要（摘要 → 选面 → 选桩＋并列数／允许不成条 → 记牵动）。
 *
 * ```
 * 拼提示词（正文＋甲面表＋乙句子） → askModel（注入） → 宽容解析 → 九条校验
 *   拿到 ≥1 条通过、且没有被 ②⑤⑦⑧ 拦下的条目 ⇒ tidied（每条各落各的：桩 or 未成条池）
 *   被 ②⑤⑦⑧ 拦下（或解析不出／①不过／一条都不过）⇒ 把具体错误写回，重试 ≤3 次
 *   重试用尽仍被拦 ⇒ 取最后一次的通过条目（被拦条目算该跑没票）；一条都没过 ⇒ tidyPending（原文保留）
 * ```
 * 本函数不读文件、不发请求、不读时钟：`askModel`／`promptBody`／`pegs`／`posOf`／`at` 全由调用方给。
 */
export async function tidySegment(segment: TidySegmentInput, deps: TidySegmentDeps): Promise<TidySegmentResult> {
  if (!isRecord(segment)) fail(`tidySegment.segment 须为对象：${JSON.stringify(segment)}`);
  if (!isRecord(deps)) fail(`tidySegment.deps 须为对象：${JSON.stringify(deps)}`);
  const segmentId = segment.segmentId;
  if (typeof segmentId !== 'string' || segmentId === '') fail(`tidySegment.segmentId 须为非空串：${JSON.stringify(segmentId)}`);
  const sentences = segment.sentences;
  if (!Array.isArray(sentences) || sentences.length === 0) fail(`tidySegment.sentences 须为非空数组：${JSON.stringify(sentences)}`);
  for (const [index, sentence] of sentences.entries()) {
    if (!isRecord(sentence) || typeof sentence.text !== 'string' || sentence.text === '') {
      fail(`tidySegment.sentences[${String(index)}].text 须为非空串：${JSON.stringify(sentence)}`);
    }
  }
  const daypartKey = typeof segment.daypartKey === 'string' && segment.daypartKey !== ''
    ? segment.daypartKey
    : '';
  const askModel = requireAskModelTidy(deps.askModel);
  const pegs = requirePegTable(deps.pegs);
  const body = deps.promptBody;
  if (typeof body !== 'string' || body.trim() === '') fail('tidySegment.promptBody 须为非空串（v19 规则正文，由调用方给）');
  const posOf = deps.posOf;
  if (posOf === null || typeof posOf !== 'object' || typeof posOf.get !== 'function') {
    fail(`tidySegment.posOf 须为词性表（事实校验用）：${JSON.stringify(posOf)}`);
  }
  const atValue = deps.at ?? segment.at;
  const at = typeof atValue === 'number' && Number.isFinite(atValue) ? atValue : 0;
  const maxAttempts = deps.maxAttempts === undefined ? TIDY_V19_MAX_ATTEMPTS : deps.maxAttempts;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) fail(`tidySegment.maxAttempts 须为 ≥1 的整数：${JSON.stringify(maxAttempts)}`);
  // 〔H310·wire〕参数由调用方从 `app/data/tidy-vote.json` 注入；缺 ⇒ 常量（缺省快照）。
  const injected = deps.params;
  const summaryMaxChars = injected === undefined ? TIDY_V19_SUMMARY_MAX_CHARS : injected.summaryMaxChars;
  if (!Number.isInteger(summaryMaxChars) || summaryMaxChars < 1) {
    fail(`tidySegment.params.summaryMaxChars 须为 ≥1 的整数：${JSON.stringify(summaryMaxChars)}`);
  }
  const maxTokens = injected === undefined ? TIDY_V19_MAX_TOKENS : injected.maxTokens;
  if (!Number.isInteger(maxTokens) || maxTokens < 1) fail(`tidySegment.params.maxTokens 须为 ≥1 的整数：${JSON.stringify(maxTokens)}`);
  const temperature = injected === undefined ? TIDY_V19_TEMPERATURE : injected.temperature;
  if (typeof temperature !== 'number' || !Number.isFinite(temperature) || temperature < 0) {
    fail(`tidySegment.params.temperature 须为 ≥0 的有限数：${JSON.stringify(temperature)}`);
  }
  const thinkingParams = Object.freeze({
    reasoning_effort: injected === undefined ? TIDY_V19_THINKING_PARAMS.reasoning_effort : injected.reasoningEffort,
  });
  if (thinkingParams.reasoning_effort === '') fail('tidySegment.params.reasoningEffort 须为非空串');

  const texts = sentences.map((sentence) => sentence.text);
  // 〔H330〕「群」不再是闸门：不再要求注入句群、不再校验「句群恰好覆盖本段」。
  // 给了就原样拼进提示词【丙】（旧口径）；不给＝产品链现在的样子（模型自己决定引哪几句）。
  const clauseGroups = deps.clauseGroups === undefined ? [] : deps.clauseGroups;
  if (!Array.isArray(clauseGroups)) fail(`tidySegment.clauseGroups 须为数组或缺省：${JSON.stringify(clauseGroups)}`);
  const attempts: TidyAttemptReading[] = [];
  let previousErrors: readonly string[] = Object.freeze([]);
  let accepted: { readonly validation: TidyValidation; readonly rawReply: string } | null = null;
  let lastValidation: TidyValidation | null = null;
  /** 最后一次尝试里「至少有一条通过」的读数（重试用尽时作为该跑的最终读数；被拦条目照旧没票）。 */
  let finalPassed: { readonly validation: TidyValidation; readonly rawReply: string } | null = null;
  const retryGateIds = new Set<string>(TIDY_V19_RETRY_GATES);

  for (let attempt = 1; attempt <= maxAttempts && accepted === null; attempt += 1) {
    const prompt = buildTidyPrompt({
      body,
      segmentId,
      ...(daypartKey === '' ? {} : { daypartKey }),
      sentences,
      table: pegs,
      retryErrors: previousErrors,
      clauseGroups,
    });
    let rawReply: string | null = null;
    let parseError: string | null = null;
    let validation: TidyValidation | null = null;
    let parsedMode: TidyParseMode = 'unparsable';
    try {
      const reply = await askModel(Object.freeze({
        segmentId,
        prompt,
        promptVersion: TIDY_V19_PROMPT_VERSION,
        thinkingParams,
        maxTokens,
        temperature,
        attempt,
      }));
      rawReply = typeof reply === 'string' ? reply : String(reply);
      const parsed = parseTidyReply(rawReply);
      parsedMode = parsed.parseMode;
      if (!parsed.ok || parsed.value === null) {
        parseError = parsed.why === null ? '解析失败' : parsed.why;
        previousErrors = Object.freeze([`⑨ 解析：${parseError}`]);
      } else {
        validation = validateTidySummaries(parsed.value, {
          texts,
          posOf,
          table: pegs,
          parseMode: parsed.parseMode,
          repairs: parsed.repairs,
          maxSummaryChars: summaryMaxChars,
          clauseGroups,
        });
        lastValidation = validation;
        previousErrors = validation.errors;
      }
      const errors = validation === null ? Object.freeze(parseError === null ? [] : [parseError]) : validation.errors;
      attempts.push(Object.freeze({ attempt, prompt, rawReply, parseMode: parsedMode, parseError, validation, errors }));
      const passedSome = validation !== null && validation.parseOk && validation.items.some((item) => item.passed);
      // 〔H330〕不再有「条数＝群数」这道闸：只要有 ≥1 条通过校验，这一跑就算拿到结果（条数多少不管）。
      finalPassed = passedSome && rawReply !== null ? { validation: validation as TidyValidation, rawReply } : null;
      if (finalPassed !== null) {
        // H309：只要还有条目被 ②⑤⑦⑧ 拦下，就带具体错误重下（重试 ≤3 次）；全过才收。
        // H310：⑤（面桩不自洽）也进重试名单——形状错，带提示可改对。
        const retriableBlocked = finalPassed.validation.items.some(
          (item) => !item.passed && item.blockedAt.some((gate) => retryGateIds.has(gate)),
        );
        if (!retriableBlocked) accepted = finalPassed;
      }
    } catch (error) {
      const message = `调用失败：${error instanceof Error ? error.message : String(error)}`;
      previousErrors = Object.freeze([message]);
      finalPassed = null;
      attempts.push(Object.freeze({
        attempt,
        prompt,
        rawReply,
        parseMode: 'unparsable' as const,
        parseError: message,
        validation: null,
        errors: Object.freeze([message]),
      }));
    }
  }

  // 收的口径（H309）：重试到没有被 ②⑤⑦⑧ 拦下的那次；重试用尽 ⇒ 用最后一次的通过条目（被拦条目没票）。
  // 〔H330〕条数／覆盖不再是收的条件（`finalPassed` 只看「≥1 条通过」）。
  const settled = accepted ?? finalPassed;
  const finalAttempt = attempts[attempts.length - 1];
  const checks = settled !== null
    ? settled.validation.checks
    : (lastValidation === null ? Object.freeze([] as TidyCheckReading[]) : lastValidation.checks);
  const items = settled !== null ? settled.validation.items : (lastValidation === null ? Object.freeze([] as TidySummaryRow[]) : lastValidation.items);
  const summaries = settled === null
    ? Object.freeze([] as TidySummaryOut[])
    : Object.freeze(settled.validation.items.filter((item) => item.passed).map((item) => Object.freeze({
      summary: item.summary,
      sentences: item.sentences,
      face: item.face,
      peg: item.peg,
      ties: item.ties,
      also: item.also,
      why: item.why,
    })));
  const lastError = previousErrors.length > 0 ? previousErrors.join('；') : null;
  const tidyPending = settled === null;

  return Object.freeze({
    segmentId,
    daypartKey,
    at,
    status: tidyPending ? 'tidyPending' : 'tidied',
    tidyPending,
    summaries,
    items,
    checks,
    parseMode: finalAttempt === undefined ? 'unparsable' : finalAttempt.parseMode,
    repairs: settled === null ? (finalAttempt?.validation?.repairs ?? Object.freeze([] as string[])) : settled.validation.repairs,
    attempts: Object.freeze(attempts),
    errors: finalAttempt === undefined ? Object.freeze([] as string[]) : finalAttempt.errors,
    lastError,
    rawReply: finalAttempt === undefined ? null : finalAttempt.rawReply,
    pegged: summaries.filter((item) => item.peg !== '').length,
    unpegged: summaries.filter((item) => item.peg === '').length,
    blocked: items.filter((item) => !item.passed).length,
    coverage: settled !== null ? settled.validation.coverage : coverageOfTexts(texts, summaries),
  });
}

/** 〔H330〕引用覆盖：本段句数、通过校验的摘要条数、被引用句数、未被引用句数（纯读数，不判对错）。 */
function coverageOfTexts(texts: readonly string[], summaries: readonly TidySummaryOut[]): TidyCoverage {
  const referenced = new Set<number>();
  for (const summary of summaries) for (const no of summary.sentences) referenced.add(no);
  return Object.freeze({
    sentences: texts.length,
    summaries: summaries.length,
    referenced: referenced.size,
    unreferenced: texts.length - referenced.size,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕⑥ 落库（形状＝`app/data/topic-store-schema.json`；纯函数，不读盘）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 〔R70〕**条目级遗忘 DDL 的落库记录**（算在落桩那一刻，随条目一起落盘）。
 *
 * 五个字段只作「这条什么时候死、为什么按这档」的读数，不参与检索：
 * - `expiresAt`＝落桩时刻 ＋ `ttlMs`（epoch 毫秒，与 `at` 同一份单位）；
 * - `ttlMs`／`tierId`／`tierLabel` 逐项引用 `app/data/forget-ddl.json:ladder` 的档位（不另造档位、不改算式）；
 * - `why`＝为什么这档（关联级／泛化程度 ＋ 命中的定档表行 id），报告与删除读数直接引用这一句。
 *
 * **可选字段**：缺席 ⇒ 这条条目还没算过 DDL（旧文件／旧条目），**不是**「永久保留」。算与删在
 * `core/memory/entry-ddl.ts`（纯函数）＋ `adapters/topic-store-file.ts`（接线：取料口与写口）。
 */
export interface TidyEntryDdl {
  readonly expiresAt: number;
  readonly ttlMs: number;
  readonly tierId: string;
  readonly tierLabel: string;
  readonly why: string;
}

/** 桩上的一条 entry（`segmentId` 是来源段；同一段的多条摘要各落各的）。 */
export interface TidyPegEntry {
  readonly segmentId: string;
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly at: number;
  readonly ties: number;
  /** 〔R70〕遗忘 DDL（缺席＝还没算过；有 ⇒ 到期由整理链末尾的扫除真删）。 */
  readonly ddl?: TidyEntryDdl;
}

/** 一个桩结点（`peg` 空串的结点不建；不成条的走未成条池）。 */
export interface TidyPegNode {
  readonly peg: string;
  readonly topic: string;
  readonly entries: readonly TidyPegEntry[];
}

/** 未成条池里的一条（不落桩、不进检索）。 */
export interface TidyUnpeggedItem {
  readonly segmentId: string;
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly at: number;
  /** 〔R70〕遗忘 DDL（无桩 ⇒ 定档走「太泛」＝最短档 1 小时；缺席＝还没算过）。 */
  readonly ddl?: TidyEntryDdl;
}

/** 未成条池（`expireAt`＝池级 1 小时 DDL；新条目进池即顺延到 `at + 1h`）。 */
export interface TidyUnpeggedPool {
  readonly items: readonly TidyUnpeggedItem[];
  readonly expireAt: number;
}

/** 待定池里的一跑读数（H308：有票的跑给这一群的 face/peg，供人看分歧在哪）。 */
export interface TidyPendingRun {
  readonly runId: string;
  readonly face: string;
  readonly peg: string;
  readonly ties: number;
}

/**
 * @deprecated〔H312〕待定池已被太泛池取代（`TidyGenericPool`）：三跑打平／接不上任何桩 ⇒ 判「太泛」，
 * 不等人看、不设复投、不兜底落桩，1 小时 DDL 真删。本类型只为**读旧库**保留（`fromDiskShape` 遇
 * `topic-store/v1` 的 `pendingPool` 时按它解析并迁进 `tooGenericPool`），新代码不再写这个形状。
 */
export interface TidyPendingItem {
  readonly segmentId: string;
  readonly groupKey: string;
  readonly at: number;
  /** `face-tie`｜`peg-tie`｜`insufficient-runs`。 */
  readonly reason: string;
  readonly votes: {
    readonly face: Readonly<Record<string, number>>;
    readonly peg: Readonly<Record<string, number>>;
  };
  readonly runs: readonly TidyPendingRun[];
}

/** @deprecated〔H312〕见 `TidyPendingItem`：只留读旧库兼容。 */
export interface TidyPendingPool {
  readonly items: readonly TidyPendingItem[];
}

/** 〔H312〕太泛池里的一跑原始票（`face`／`peg` 空串＝那一跑判了「不成条」或没给）。 */
export interface TidyGenericRun {
  readonly face: string;
  readonly peg: string;
  readonly ties: number;
}

/**
 * 〔H312〕**太泛池**里的一条（与 `tidy-vote.ts:TidyVoteGenericItem` 同形；本件不 import 它的实现）：
 * `{ segmentId, groupKey, summary, sentences, at, expireAt, runs:[{face,peg,ties}] }`。
 *
 * 语义（所有者裁定逐字「接不上就是太泛」）：三跑打平 或 接不上任何桩 ⇒ 太泛。
 * - **不兜底落桩、不标 low confidence、不设复投**；
 * - `runs` 保留三跑原始票供事后核查，票**不参与检索、不影响桩**；
 * - `expireAt` 进池即定（`at + tooGenericTtlMs`，缺省 1 小时），到点由
 *   `unpegged-expiry.ts:expireGenericPools` **真删**（不是打标记）。
 */
export interface TidyGenericItem {
  readonly segmentId: string;
  readonly groupKey: string;
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly at: number;
  readonly expireAt: number;
  readonly runs: readonly TidyGenericRun[];
}

/** 〔H312〕太泛池（替代 H308 的待定池；与未成条池同为「接不上」的一类，同为最短档 DDL）。 */
export interface TidyGenericPool {
  readonly items: readonly TidyGenericItem[];
}

/**
 * 〔H330〕**原始记录的一句**（所有者裁定逐字「我们给出来的应该是一堆没分类的原始记录」）：
 * 整理一段时，该段**全部原句**一条不丢地入库；摘要写入时把它引用的句号记进 `referencedBy`。
 *
 * ```
 * { idx, speaker, text, t, at, referencedBy: [summaryId…] }
 * ```
 * - `idx`：段内句号（1 起，与摘要 `sentences` 同一套编号）；
 * - `speaker`／`text`／`t`：原样抄（`t` 是 epoch 秒；没有时间信息＝null）；
 * - `at`：这句话入库的时刻（epoch 毫秒，本件不读时钟，由调用方给）；
 * - `referencedBy`：引用过这句的**摘要身份键**（`tidyEntryIdentityOf` 的 `segmentId#句序号`），
 *   可以被多条摘要引用（**重叠合法**）；空数组＝没有任何摘要引用它 ⇒ `at + 1h` 到期**真删**。
 */
export interface TidyRawSentence {
  readonly idx: number;
  readonly speaker: string;
  readonly text: string;
  readonly t: number | null;
  readonly at: number;
  readonly referencedBy: readonly string[];
}

/** 〔H330〕原始记录：一段一条（`segmentId` ＋ 该段全部原句）。 */
export interface TidyRawRecord {
  readonly segmentId: string;
  readonly sentences: readonly TidyRawSentence[];
}

/** 落库形状（桩结点 ＋ 未成条池 ＋ 太泛池 ＋ 原始记录 ＋〔memory-v2·R2〕块链）。 */
export interface TidyStore {
  readonly pegs: readonly TidyPegNode[];
  readonly unpegged: TidyUnpeggedPool;
  readonly tooGenericPool: TidyGenericPool;
  /** 〔H330〕原始记录（整理过的每一段的全部原句；缺字段 ⇒ 空：读旧库兼容）。 */
  readonly rawRecords: readonly TidyRawRecord[];
  /**
   * 〔memory-v2·R2〕**记忆块链**（§四：每块 `seg`／`types`／`entries`／`prevHash`／`hash`）。
   * 缺字段 ⇒ 空数组（读旧库兼容：v6 及更早的库没有这一格）。
   */
  readonly blocks?: readonly import('./blockchain.js').MemoryBlock[];
}

/** 空库。 */
export function emptyTidyStore(): TidyStore {
  return Object.freeze({
    pegs: Object.freeze([] as TidyPegNode[]),
    unpegged: Object.freeze({ items: Object.freeze([] as TidyUnpeggedItem[]), expireAt: 0 }),
    tooGenericPool: Object.freeze({ items: Object.freeze([] as TidyGenericItem[]) }),
    rawRecords: Object.freeze([] as TidyRawRecord[]),
  });
}

/** 库里的原始记录（缺字段 ⇒ 空数组：读旧库兼容；新库一律带这个字段）。 */
export function rawRecordsOf(store: TidyStore | unknown): readonly TidyRawRecord[] {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`rawRecordsOf.store 须为库（含 pegs）：${JSON.stringify(store)}`);
  const records = store.rawRecords;
  if (records === undefined) return Object.freeze([] as TidyRawRecord[]);
  if (!Array.isArray(records)) fail(`rawRecordsOf.store.rawRecords 须为数组：${JSON.stringify(records)}`);
  return records as readonly TidyRawRecord[];
}

/** 库里的太泛池（缺字段 ⇒ 空池：读旧库兼容；新库一律带这个字段）。 */
export function tooGenericPoolOf(store: TidyStore | unknown): TidyGenericPool {
  if (!isRecord(store)) fail(`tooGenericPoolOf.store 须为库：${JSON.stringify(store)}`);
  const pool = store.tooGenericPool;
  if (pool === undefined) return Object.freeze({ items: Object.freeze([] as TidyGenericItem[]) });
  if (!isRecord(pool) || !Array.isArray(pool.items)) fail(`tooGenericPoolOf.store.tooGenericPool 须为 {items}：${JSON.stringify(pool)}`);
  return pool as unknown as TidyGenericPool;
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H324〕条目身份键 ＋ 同段重跑的幂等（三态：跳过／替换／追加）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 〔H324〕**条目身份键**（同段重跑不长重复条目的唯一判据）：`segmentId#句序号,句序号,…`（如 `A#1#3,4`）。
 *
 * 选它的理由（与 `topic-store.ts:entryIdOf` 同一个公式，**公式只在这里写一份**，那边调用本函数）：
 * - `segmentId` 区分段（同一批句子在不同事件里是不同条目，H313 的 `A#1-t2` 就是这种正常情形）；
 * - 句序号集合在同一段里**不重叠**（机械句群 `splitClauses` 切出来的群互斥），所以「同段＋同句集」
 *   唯一确定「哪一群的摘要」——这正是重跑同一段时要对齐的东西；
 * - 不用 `at`（每次整理都是新时刻，重跑必然漂）、不用「第几条」（追加顺序一变就漂）、
 *   不用 `summary` 文本（摘要漂移正是要判定的事，拿它当键就成了循环定义）。
 * - 桩（`peg`）**不进键**：同段同句群若这次接到别的桩，那是「落点漂移」而非另一条条目
 *   ——库里必须仍只有一条（见 `applyTidySegmentDetailed` 的 `pegDrift`）。
 * - 句集为空时退回 `segmentId#群<groupKey>`（旧待定池迁移来的太泛项没有句序号，见 `topic-store.ts` 文件名头），
 *   两者都没有则 `segmentId#`（如实表达「只知道段、不知道是哪群」）。
 */
export function tidyEntryIdentityOf(part: {
  readonly segmentId: string;
  readonly sentences: readonly number[];
  readonly groupKey?: string;
}): string {
  if (!isRecord(part)) fail(`tidyEntryIdentityOf 入参须为对象：${JSON.stringify(part)}`);
  const segmentId = part.segmentId;
  if (typeof segmentId !== 'string' || segmentId === '') {
    fail(`tidyEntryIdentityOf.segmentId 须为非空串：${JSON.stringify(segmentId)}`);
  }
  const sentences = part.sentences;
  if (!Array.isArray(sentences)) fail(`tidyEntryIdentityOf.sentences 须为数组：${JSON.stringify(sentences)}`);
  if (sentences.length > 0) {
    sentences.forEach((seq, index) => {
      if (typeof seq !== 'number' || !Number.isInteger(seq) || seq < 1) {
        fail(`tidyEntryIdentityOf.sentences[${String(index)}] 须为 ≥1 的整数：${JSON.stringify(seq)}`);
      }
    });
    return `${segmentId}#${sentences.join(',')}`;
  }
  const groupKey = part.groupKey;
  if (typeof groupKey === 'string' && groupKey !== '') return `${segmentId}#群${groupKey}`;
  return `${segmentId}#`;
}

/**
 * 〔H325〕**追加即定稿（append-only）**：身份已在库里 ⇒ 一律跳过。
 * 只剩两种动作——`append`（唯一会改库的动作）与 `skipExisting`（旧条目一字不动）。
 */
export type TidyDedupeAction =
  | 'append'                // 身份不存在 ⇒ 追加一条
  | 'skipExisting';         // 身份已存在 ⇒ 跳过（不改摘要／不换桩／不折叠／不跨容器搬家／不顺延 DDL）

/** 〔H325〕同身份下旧条目的漂移计数（**只作观察，不落库**；A 单要求把三种漂移分开计数）。 */
export interface TidyDriftCounts {
  /** 摘要文本与旧条目不逐字相同（重跑必漂，属正常，**不据此改写旧条目**）。 */
  readonly summaryDrift: number;
  /** 这次的落点（桩）与旧条目所在容器／桩不同（含「旧条目在池里、这次要落桩」）。 */
  readonly pegDrift: number;
  /** ties 与旧条目不同（旧条目在池里时不计：池条目本来没有 ties）。 */
  readonly tiesDrift: number;
}

/** 一条跳过记录（`reason` 说清漂在哪；逐字相同的那一条只记计数，不占记录）。 */
export interface TidyDedupeEvent {
  readonly identity: string;
  readonly action: TidyDedupeAction;
  readonly reason: 'summaryDrift' | 'pegDrift' | 'tiesDrift';
}

/** 一次落库的去重读数（**没有静默去重**：追加几条、跳过几条、漂移各几次都亮出来）。 */
export interface TidyDedupeReading {
  /** 本次真正追加的条数（桩条目＋池条目）。 */
  readonly appended: number;
  /** 同身份已存在而跳过的条数（旧条目一字不动）。 */
  readonly skippedExisting: number;
  /** 其中「摘要＋桩＋ties 全部逐字相同」的那部分（`skippedExisting` 的子集）。 */
  readonly skippedIdentical: number;
  /** 其中漂移的分项计数（只观察，不落库）。 */
  readonly drift: TidyDriftCounts;
  /** 有漂移的逐条记录（逐字相同的跳过不占记录）。 */
  readonly events: readonly TidyDedupeEvent[];
}

interface MutableDedupe {
  appended: number;
  skippedExisting: number;
  skippedIdentical: number;
  summaryDrift: number;
  pegDrift: number;
  tiesDrift: number;
  events: TidyDedupeEvent[];
}

function newDedupe(): MutableDedupe {
  return { appended: 0, skippedExisting: 0, skippedIdentical: 0, summaryDrift: 0, pegDrift: 0, tiesDrift: 0, events: [] };
}

function freezeDedupe(acc: MutableDedupe): TidyDedupeReading {
  return Object.freeze({
    appended: acc.appended,
    skippedExisting: acc.skippedExisting,
    skippedIdentical: acc.skippedIdentical,
    drift: Object.freeze({ summaryDrift: acc.summaryDrift, pegDrift: acc.pegDrift, tiesDrift: acc.tiesDrift }),
    events: Object.freeze(acc.events.map((event) => Object.freeze({ ...event }))),
  });
}

/** 桩条目的可变副本（落库时逐段改写；返回前再冻结）。 */
interface MutablePegNode {
  peg: string;
  topic: string;
  entries: TidyPegEntry[];
}

/** 太泛池条目的身份键（`sentences` 非空时与桩条目同键；否则退回句群键 `segmentId#群<groupKey>`）。 */
function genericIdentityOf(item: TidyGenericItem): string {
  return tidyEntryIdentityOf({ segmentId: item.segmentId, sentences: item.sentences, groupKey: item.groupKey });
}

/** 库里读出来的旧条目（**只用于比对漂移与判「身份已存在」，一律不写回**）。 */
interface StoredEntryHit {
  readonly where: 'peg' | 'unpegged' | 'tooGeneric';
  readonly peg: string;
  readonly summary: string;
  readonly ties: number | null;
}

/**
 * 〔H325〕**库里已有的全部条目身份**（桩条目 ＋ 未成条池 ＋ 太泛池；同身份只出现一次）。
 *
 * 段级定稿（`daypart-close-tidy.ts:tidyDaypartSegments`）拿它判「整段都已定稿 ⇒ 整段跳过」：
 * 段内每个机械句群的身份都在库里 ⇒ 这一段不必再跑模型、也不必落盘（旧条目一字不动）。
 */
export function tidyStoreIdentities(store: TidyStore): ReadonlySet<string> {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`tidyStoreIdentities.store 须为库：${JSON.stringify(store)}`);
  if (!isRecord(store.unpegged) || !Array.isArray(store.unpegged.items)) {
    fail(`tidyStoreIdentities.store.unpegged.items 须为数组：${JSON.stringify(store.unpegged)}`);
  }
  const identities = new Set<string>();
  for (const node of store.pegs) {
    for (const entry of node.entries) identities.add(tidyEntryIdentityOf({ segmentId: entry.segmentId, sentences: entry.sentences }));
  }
  for (const item of store.unpegged.items) identities.add(tidyEntryIdentityOf({ segmentId: item.segmentId, sentences: item.sentences }));
  for (const item of tooGenericPoolOf(store).items) identities.add(genericIdentityOf(item));
  return identities;
}

/** 找这个身份的旧条目（桩条目优先，其次未成条池，最后太泛池；**只读**，历史库若已有两条同身份，取先出现的那条做比对）。 */
function findStoredEntry(
  pegs: readonly MutablePegNode[],
  pool: readonly TidyUnpeggedItem[],
  genericItems: readonly TidyGenericItem[],
  identity: string,
): StoredEntryHit | null {
  for (const node of pegs) {
    for (const entry of node.entries) {
      if (tidyEntryIdentityOf({ segmentId: entry.segmentId, sentences: entry.sentences }) !== identity) continue;
      return { where: 'peg', peg: node.peg, summary: entry.summary, ties: entry.ties };
    }
  }
  for (const item of pool) {
    if (tidyEntryIdentityOf({ segmentId: item.segmentId, sentences: item.sentences }) !== identity) continue;
    return { where: 'unpegged', peg: '', summary: item.summary, ties: null };
  }
  for (const item of genericItems) {
    if (genericIdentityOf(item) !== identity) continue;
    return { where: 'tooGeneric', peg: '', summary: item.summary, ties: null };
  }
  return null;
}

/**
 * 〔H325〕**同身份已存在 ⇒ 记一次跳过**（旧条目一字不动）：漂移只进计数与 `events`，不回写任何字段。
 * `sameSummary／samePeg／sameTies` 三者全同 ⇒ `skippedIdentical`（不占 `events`）。
 */
function noteSkippedExisting(
  acc: MutableDedupe,
  identity: string,
  stored: StoredEntryHit,
  next: { readonly summary: string; readonly peg: string; readonly ties: number },
): void {
  const sameSummary = stored.summary === next.summary;
  const samePeg = stored.peg === next.peg;
  const sameTies = stored.ties === null ? true : stored.ties === next.ties;
  if (!sameSummary) acc.summaryDrift += 1;
  if (!samePeg) acc.pegDrift += 1;
  if (!sameTies) acc.tiesDrift += 1;
  acc.skippedExisting += 1;
  if (sameSummary && samePeg && sameTies) {
    acc.skippedIdentical += 1;
    return;
  }
  const reason = !sameSummary ? 'summaryDrift' : (!samePeg ? 'pegDrift' : 'tiesDrift');
  acc.events.push(Object.freeze({ identity, action: 'skipExisting', reason }));
}

/** 落一条桩条目（桩不存在就先建结点；`topic` 从桩表取）。 */
function appendPegEntry(pegs: MutablePegNode[], summary: { readonly summary: string; readonly sentences: readonly number[]; readonly peg: string; readonly ties: number }, result: TidySegmentResult, table: TidyPegTable): void {
  const entry: TidyPegEntry = Object.freeze({
    segmentId: result.segmentId,
    summary: summary.summary,
    sentences: Object.freeze([...summary.sentences]),
    at: result.at,
    ties: summary.ties,
  });
  const existing = pegs.find((node) => node.peg === summary.peg);
  if (existing === undefined) {
    pegs.push({
      peg: summary.peg,
      topic: table.byId.get(summary.peg)?.topic ?? '',
      entries: [entry],
    });
    return;
  }
  existing.entries.push(entry);
}

/**
 * **落库（带读数）**：把一个段的整理结果并进库（纯函数，返回新库；入参不动）。
 * ```
 * summaries[].peg 非空 ⇒ 该群落到该桩
 * summaries[].peg 空   ⇒ 进未成条池，池级 expireAt ＝ max(旧, at + 1h)
 * tidyPending 的段     ⇒ 什么都不写（原文由调用方保留）
 * ```
 * 〔H325·追加即定稿〕身份键＝`tidyEntryIdentityOf`，**跨全部桩与两池**判存在：
 * 1. 身份已存在（桩上／未成条池／太泛池任一处）⇒ **一律跳过**：不改摘要、不换桩、不折叠重复、
 *    不从池里搬家、不顺延任何 DDL（`skippedExisting`＋`drift{summaryDrift,pegDrift,tiesDrift}` 只作观察）；
 * 2. 身份不存在 ⇒ `append` 追加一条（**唯一会改库的动作**）。
 * 什么都不追加时**原样返回入参库**（逐字节稳定：重跑同一批结果不会动盘上任何一个字节）。
 */
export function applyTidySegmentDetailed(
  store: TidyStore,
  result: TidySegmentResult,
  table: TidyPegTable,
): { readonly store: TidyStore; readonly reading: TidyDedupeReading } {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`applyTidySegment.store 须为库：${JSON.stringify(store)}`);
  if (!isRecord(result) || !Array.isArray(result.summaries)) fail(`applyTidySegment.result 须为 tidySegment 的结果：${JSON.stringify(result)}`);
  if (!isRecord(table) || !(table.byId instanceof Map)) fail('applyTidySegment.table 须为桩表（结点 topic 从桩表取）');
  const acc = newDedupe();
  if (result.tidyPending) return { store, reading: freezeDedupe(acc) };

  const pegs: MutablePegNode[] = store.pegs.map((node) => ({
    peg: node.peg,
    topic: node.topic,
    entries: [...node.entries],
  }));
  const pool = [...store.unpegged.items];
  const genericItems = tooGenericPoolOf(store).items;
  let expireAt = store.unpegged.expireAt;

  for (const summary of result.summaries) {
    const identity = tidyEntryIdentityOf({ segmentId: result.segmentId, sentences: summary.sentences });
    const stored = findStoredEntry(pegs, pool, genericItems, identity);
    if (stored !== null) {
      // 〔H325〕已定稿 ⇒ 跳过（不写旧条目、不跨容器搬家、不顺延 DDL）；漂移只计数。
      noteSkippedExisting(acc, identity, stored, summary);
      continue;
    }
    if (summary.peg === '') {
      pool.push(Object.freeze({
        segmentId: result.segmentId,
        summary: summary.summary,
        sentences: Object.freeze([...summary.sentences]),
        at: result.at,
      }));
      expireAt = Math.max(expireAt, result.at + TIDY_V19_UNPEGGED_TTL_MS);
      acc.appended += 1;
      continue;
    }
    appendPegEntry(pegs, summary, result, table);
    acc.appended += 1;
  }

  if (acc.appended === 0) return { store, reading: freezeDedupe(acc) };
  const frozenPegs: TidyPegNode[] = pegs.map((node) => Object.freeze({
    peg: node.peg,
    topic: node.topic,
    entries: Object.freeze([...node.entries]),
  }));
  return {
    store: Object.freeze({
      pegs: Object.freeze(frozenPegs),
      unpegged: Object.freeze({ items: Object.freeze(pool), expireAt }),
      tooGenericPool: tooGenericPoolOf(store),
      // 〔H330〕原始记录原样带回（落库只改桩与两池；原始记录由 `ingestRawRecords`／`markRawReferenced` 改）。
      rawRecords: rawRecordsOf(store),
    }),
    reading: freezeDedupe(acc),
  };
}

/**
 * **落库**：同 `applyTidySegmentDetailed`，只回新库（旧调用点不断链）。
 * 口径见那个函数的「追加即定稿」：身份已存在就跳过。
 */
export function applyTidySegment(store: TidyStore, result: TidySegmentResult, table: TidyPegTable): TidyStore {
  return applyTidySegmentDetailed(store, result, table).store;
}

/**
 * **太泛池落库（带读数）**（〔H312〕，纯函数；取代 H308 的 `appendTidyPending`）：把判不了的句群并进库。
 *
 * 条目形状见 `TidyGenericItem`（＝`app/data/topic-store-schema.json` 的 `tooGenericPool`），
 * 由 `tidy-vote.ts:tooGenericItemsOf(vote, segmentId, at, ttlMs)` 产出（`expireAt = at + ttlMs`）。
 * 校验只认形状：`segmentId`／`groupKey`／`at`／`expireAt` 必填，`expireAt` 必须晚于 `at`
 * （DDL 只能是往后走的）；`summary` 允许空串（旧 `pendingPool` 迁移来的条目没有摘要），
 * `sentences` 允许空数组，`runs` 允许空数组（整段没票时）。
 *
 * 〔H325·追加即定稿〕身份键＝`tidyEntryIdentityOf`（与桩条目同一个键，跨桩与两池判存在）：
 * - 身份不存在 ⇒ `append`；池级「条目」一旦进池，`at`／`expireAt` 也定稿；
 * - 身份已存在（太泛池里／未成条池里／桩上）⇒ **跳过**：不顺延 `expireAt`、不替换摘要、不搬家。
 */
export function appendTooGenericDetailed(
  store: TidyStore,
  items: readonly TidyGenericItem[],
): { readonly store: TidyStore; readonly reading: TidyDedupeReading } {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`appendTooGeneric.store 须为库：${JSON.stringify(store)}`);
  if (!Array.isArray(items)) fail(`appendTooGeneric.items 须为数组：${JSON.stringify(items)}`);
  const existing = tooGenericPoolOf(store).items;
  const acc = newDedupe();
  if (items.length === 0) return { store, reading: freezeDedupe(acc) };
  const pool: TidyGenericItem[] = [...existing];
  const pegs: MutablePegNode[] = store.pegs.map((node) => ({
    peg: node.peg,
    topic: node.topic,
    entries: [...node.entries],
  }));
  for (const [index, item] of items.entries()) {
    if (!isRecord(item)) fail(`appendTooGeneric.items[${String(index)}] 须为对象：${JSON.stringify(item)}`);
    const where = `appendTooGeneric.items[${String(index)}]`;
    if (typeof item.segmentId !== 'string' || item.segmentId === '') fail(`${where}.segmentId 须为非空串`);
    if (typeof item.groupKey !== 'string' || item.groupKey === '') fail(`${where}.groupKey 须为非空串`);
    if (typeof item.summary !== 'string') fail(`${where}.summary 须为字符串（可空）`);
    if (!Array.isArray(item.sentences)) fail(`${where}.sentences 须为数组`);
    if (typeof item.at !== 'number' || !Number.isFinite(item.at)) fail(`${where}.at 须为有限数`);
    if (typeof item.expireAt !== 'number' || !Number.isFinite(item.expireAt)) fail(`${where}.expireAt 须为有限数`);
    if (item.expireAt <= item.at) fail(`${where}.expireAt 须晚于 at（DDL 只能往后走）：at=${String(item.at)} expireAt=${String(item.expireAt)}`);
    const runsIn = Array.isArray(item.runs) ? (item.runs as readonly Record<string, unknown>[]) : fail(`${where}.runs 须为数组`);
    const identity = genericIdentityOf(item as unknown as TidyGenericItem);
    const stored = findStoredEntry(pegs, store.unpegged.items, pool, identity);
    if (stored !== null) {
      // 〔H325〕已定稿 ⇒ 跳过（不 refresh expireAt、不替换摘要、不跨容器搬家）；漂移只计数。
      noteSkippedExisting(acc, identity, stored, { summary: item.summary, peg: '', ties: 0 });
      continue;
    }
    pool.push(Object.freeze({
      segmentId: item.segmentId,
      groupKey: item.groupKey,
      summary: item.summary,
      sentences: Object.freeze([...item.sentences]),
      at: item.at,
      expireAt: item.expireAt,
      runs: Object.freeze(runsIn.map((run, runIndex) => {
        const runPath = `${where}.runs[${String(runIndex)}]`;
        if (!isRecord(run)) fail(`${runPath} 须为对象`);
        if (typeof run.face !== 'string') fail(`${runPath}.face 须为字符串（不成条＝空串）`);
        if (typeof run.peg !== 'string') fail(`${runPath}.peg 须为字符串（不成条＝空串）`);
        if (typeof run.ties !== 'number' || !Number.isInteger(run.ties) || run.ties < 0) {
          fail(`${runPath}.ties 须为 ≥0 的整数：${JSON.stringify(run.ties)}`);
        }
        return Object.freeze({ face: run.face, peg: run.peg, ties: run.ties });
      })),
    }));
    acc.appended += 1;
  }
  if (acc.appended === 0) return { store, reading: freezeDedupe(acc) };
  return {
    store: Object.freeze({
      pegs: store.pegs,
      unpegged: store.unpegged,
      tooGenericPool: Object.freeze({ items: Object.freeze(pool) }),
      rawRecords: rawRecordsOf(store),
    }),
    reading: freezeDedupe(acc),
  };
}

/** **太泛池落库**：同 `appendTooGenericDetailed`，只回新库（旧调用点不断链）。 */
export function appendTooGeneric(store: TidyStore, items: readonly TidyGenericItem[]): TidyStore {
  return appendTooGenericDetailed(store, items).store;
}

/**
 * @deprecated〔H312〕改名并改语义为 `appendTooGeneric`（待定池 → 太泛池）。旧名保留只为外部调用不断链，
 * **新代码一律用 `appendTooGeneric`**；本别名不改变任何行为（同样不兜底、不落桩）。
 */
export const appendTidyPending = appendTooGeneric;

// ─────────────────────────────────────────────────────────────────────────────
// 〔H330〕原始记录入库 ＋ 摘要引用标记（纯函数；1 小时 DDL 在 unpegged-expiry.ts）
// ─────────────────────────────────────────────────────────────────────────────

/** `ingestRawRecords` 的读数：这一段入库几句／新入库几句／已存在几句。 */
export interface RawIngestReading {
  readonly segmentId: string;
  /** 这一段现在的原句数（＝段长，一条不丢）。 */
  readonly sentences: number;
  /** 这次新入库的句数（同一段重跑 ⇒ 0）。 */
  readonly added: number;
  /** 这次之前就在库里、原样保留的句数（含它们的 `referencedBy`）。 */
  readonly kept: number;
}

/**
 * **原始记录入库**（〔H330〕纯函数，入参不动）：
 * ```
 * 每段整理时，该段全部原句入库（一条不丢）；同段重跑按句号 upsert：
 *   已有的句号 ⇒ 原样保留（连 `referencedBy` 一起，不覆盖、不重置 at）
 *   新的句号   ⇒ 追加（`referencedBy: []`）
 * ```
 * `at` 是这批句子入库的时刻（epoch 毫秒；本件不读时钟，由调用方给）。
 * 不给 `at` 的句子沿用记录里那一句的 `at`（新句才用本次 `at`）。
 */
export function ingestRawRecords(
  store: TidyStore,
  input: {
    readonly segmentId: string;
    readonly sentences: readonly TidySentence[];
    readonly at: number;
  },
): { readonly store: TidyStore; readonly reading: RawIngestReading } {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`ingestRawRecords.store 须为库：${JSON.stringify(store)}`);
  if (!isRecord(input)) fail(`ingestRawRecords.input 须为对象：${JSON.stringify(input)}`);
  const segmentId = input.segmentId;
  if (typeof segmentId !== 'string' || segmentId === '') {
    fail(`ingestRawRecords.segmentId 须为非空串：${JSON.stringify(segmentId)}`);
  }
  const at = input.at;
  if (typeof at !== 'number' || !Number.isFinite(at)) fail(`ingestRawRecords.at 须为有限数（epoch 毫秒）：${JSON.stringify(at)}`);
  const incoming = input.sentences;
  if (!Array.isArray(incoming) || incoming.length === 0) {
    fail(`ingestRawRecords.sentences 须为非空数组：${JSON.stringify(incoming)}`);
  }
  incoming.forEach((sentence, index) => {
    if (!isRecord(sentence) || typeof sentence.text !== 'string' || sentence.text === '') {
      fail(`ingestRawRecords.sentences[${String(index)}].text 须为非空串：${JSON.stringify(sentence)}`);
    }
    if (sentence.speaker !== undefined && typeof sentence.speaker !== 'string') {
      fail(`ingestRawRecords.sentences[${String(index)}].speaker 须为字符串或缺省：${JSON.stringify(sentence.speaker)}`);
    }
    if (sentence.t !== undefined && (typeof sentence.t !== 'number' || !Number.isFinite(sentence.t))) {
      fail(`ingestRawRecords.sentences[${String(index)}].t 须为有限数或缺省：${JSON.stringify(sentence.t)}`);
    }
  });

  const records = rawRecordsOf(store);
  const existing = records.find((record) => record.segmentId === segmentId);
  const before = new Map<number, TidyRawSentence>();
  for (const sentence of existing === undefined ? [] : existing.sentences) before.set(sentence.idx, sentence);
  const merged: TidyRawSentence[] = [];
  let added = 0;
  let kept = 0;
  incoming.forEach((sentence, index) => {
    const idx = index + 1;
    const old = before.get(idx);
    if (old !== undefined) {
      kept += 1;
      merged.push(old);
      return;
    }
    added += 1;
    merged.push(Object.freeze({
      idx,
      speaker: sentence.speaker ?? '',
      text: sentence.text,
      t: typeof sentence.t === 'number' ? sentence.t : null,
      at,
      referencedBy: Object.freeze([] as string[]),
    }));
  });
  const record: TidyRawRecord = Object.freeze({
    segmentId,
    sentences: Object.freeze(merged.map((sentence) => Object.freeze({
      ...sentence,
      referencedBy: Object.freeze([...sentence.referencedBy]),
    }))),
  });
  const nextRecords = existing === undefined
    ? Object.freeze([...records, record])
    : Object.freeze(records.map((item) => (item.segmentId === segmentId ? record : item)));
  const nextStore: Record<string, unknown> = { ...store };
  nextStore.rawRecords = nextRecords;
  return {
    store: Object.freeze(nextStore) as unknown as TidyStore,
    reading: Object.freeze({ segmentId, sentences: merged.length, added, kept }),
  };
}

/** `markRawReferenced` 的读数：这次打上几句／新打上几个标记／已有标记几句／找不到的句号。 */
export interface RawReferenceReading {
  readonly segmentId: string;
  /** 这次涉及的句子数。 */
  readonly sentences: number;
  /** 这次新打上的标记数（同一句被同一摘要重复引用只算一次）。 */
  readonly newMarks: number;
  /** 这次涉及的句子里，早就有标记的句数。 */
  readonly alreadyMarked: number;
  /** 传进来的句号里有几句不在原始记录里（如实列出，不静默忽略）。 */
  readonly missing: readonly number[];
}

/**
 * **摘要写入时打引用标记**（〔H330〕纯函数）：把 `summaryId` 追加进它引用各句的 `referencedBy`。
 *
 * ```
 * references: [{ summaryId, sentences: [句号…] }]
 * ⇒ 每句的 referencedBy 里加上 summaryId（已在里面则不重复加；**重叠合法**：不同摘要可引同一句）
 * ```
 * 句号不在原始记录里 ⇒ 记进 `reading.missing`（不编造一条新记录，也不静默丢）；
 * 该段还没有原始记录 ⇒ 抛（调用顺序错：入库必须在本函数之前）。
 */
export function markRawReferenced(
  store: TidyStore,
  input: {
    readonly segmentId: string;
    readonly references: readonly { readonly summaryId: string; readonly sentences: readonly number[] }[];
  },
): { readonly store: TidyStore; readonly reading: RawReferenceReading } {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`markRawReferenced.store 须为库：${JSON.stringify(store)}`);
  if (!isRecord(input)) fail(`markRawReferenced.input 须为对象：${JSON.stringify(input)}`);
  const segmentId = input.segmentId;
  if (typeof segmentId !== 'string' || segmentId === '') {
    fail(`markRawReferenced.segmentId 须为非空串：${JSON.stringify(segmentId)}`);
  }
  if (!Array.isArray(input.references)) fail(`markRawReferenced.references 须为数组：${JSON.stringify(input.references)}`);
  const records = rawRecordsOf(store);
  const existing = records.find((record) => record.segmentId === segmentId);
  if (existing === undefined) {
    fail(`markRawReferenced 找不到段 ${segmentId} 的原始记录（原始记录入库必须发生在打标记之前）`);
  }
  /** 句号 → 要追加的 summaryId 列表（保序、去重）。 */
  const marks = new Map<number, string[]>();
  const missing: number[] = [];
  const touched = new Set<number>();
  const known = new Set(existing.sentences.map((sentence) => sentence.idx));
  for (const [index, reference] of input.references.entries()) {
    if (!isRecord(reference)) fail(`markRawReferenced.references[${String(index)}] 须为对象：${JSON.stringify(reference)}`);
    const summaryId = reference.summaryId;
    if (typeof summaryId !== 'string' || summaryId === '') {
      fail(`markRawReferenced.references[${String(index)}].summaryId 须为非空串：${JSON.stringify(summaryId)}`);
    }
    if (!Array.isArray(reference.sentences)) {
      fail(`markRawReferenced.references[${String(index)}].sentences 须为数组：${JSON.stringify(reference.sentences)}`);
    }
    for (const no of reference.sentences) {
      if (typeof no !== 'number' || !Number.isInteger(no) || no < 1) {
        fail(`markRawReferenced.references[${String(index)}].sentences[] 须为 ≥1 的整数：${JSON.stringify(no)}`);
      }
      if (!known.has(no)) {
        missing.push(no);
        continue;
      }
      touched.add(no);
      const list = marks.get(no) ?? [];
      if (!list.includes(summaryId)) list.push(summaryId);
      marks.set(no, list);
    }
  }
  let newMarks = 0;
  let alreadyMarked = 0;
  const nextSentences: TidyRawSentence[] = existing.sentences.map((sentence) => {
    const wanted = marks.get(sentence.idx);
    if (wanted === undefined) return sentence;
    const referencedBy = [...sentence.referencedBy];
    for (const summaryId of wanted) {
      if (referencedBy.includes(summaryId)) continue;
      referencedBy.push(summaryId);
      newMarks += 1;
    }
    if (sentence.referencedBy.length > 0) alreadyMarked += 1;
    return Object.freeze({ ...sentence, referencedBy: Object.freeze(referencedBy) });
  });
  if (newMarks === 0) {
    return {
      store,
      reading: Object.freeze({
        segmentId,
        sentences: touched.size,
        newMarks: 0,
        alreadyMarked: touched.size,
        missing: Object.freeze([...missing]),
      }),
    };
  }
  const nextRecord: TidyRawRecord = Object.freeze({ segmentId, sentences: Object.freeze(nextSentences) });
  const nextStore: Record<string, unknown> = { ...store };
  nextStore.rawRecords = Object.freeze(records.map((item) => (item.segmentId === segmentId ? nextRecord : item)));
  return {
    store: Object.freeze(nextStore) as unknown as TidyStore,
    reading: Object.freeze({
      segmentId,
      sentences: touched.size,
      newMarks,
      alreadyMarked,
      missing: Object.freeze([...missing]),
    }),
  };
}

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
