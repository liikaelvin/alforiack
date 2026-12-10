/**
 * core/retrieval-tools.ts —— **三个检索工具**（心云／认知层／日记）的唯一实现口
 *
 * 口径：`team/spec-context-retrieval.md` §4（三工具、模型自选关键词与次数）＋ §5「检索不到 ⇒ 如实返回空（不许编）」。
 * 本件只做「给关键词 ⇒ 出条目」，**不主动上浮**：没有任何「按最近几条补位」的路径
 * （与 `core/reply.ts:memoryText` 的既有纪律同口径：0 命中 ⇒ 空，不补位）。
 *
 * ## 数据来源一律**注入**（本件不读盘、不建索引、不写盘）
 * - 心云＝`MemoryEntry[]`（调用方给的记忆库切片）；
 * - 认知层＝`CognitionState`（`core/cognition/index.ts:43`：**本单无持久化** ⇒ 没注入就是没有，如实返空）；
 *   交集条目的字**现取**（`cognition/index.ts:resolveCurrent`），认知侧不存副本；
 * - 日记＝`DiaryEntry[]` ＋ `sealedDates`（封存日先过 `diary/library.ts:searchableEntries`）。
 *
 * ## 打分与匹配**不自造**
 * - 心云：直接调 `memory/recall.ts:rankMemories`（六路配分、名次≤5、去门槛——同一套口径，本件不复制算式），
 *   只留 `RecallHit.matched` 非空的命中（关键词真命中了才返回，否则「任何词都返回整库」＝主动上浮）；
 * - 认知层／日记：这两处**没有**既有打分器，用**折叠子串包含**（`memory/token-index.ts:fold`）判命中；
 *   **不设分数、不设门槛、不设条数上限**，只按库内原序返回。
 *   ⇒ 这是**团队构造**（规格 §7 未载返回格式与匹配算法），已在 `app/reports/h105-retrieval-context.md` 登记。
 *
 * ## 返回形（三工具统一）
 * `{ tool, query, hits, empty, emptyReason }`：`empty === true` ⇒ `hits` 为空数组、`emptyReason` 非空字符串；
 * `empty === false` ⇒ `emptyReason === null`。「空」永远带原因，**不拿占位顶、不编条目**。
 */
import { rankMemories, RECALL_TOP_K } from './memory/recall.js';
// 〔时间索引〕按时间翻记忆的解析与筛选（唯一实现）。
import { entriesInRange, parseTimeQuery, rangeLabelWithHours } from './memory/time-query.js';
import type { RecallInput, RecallOptions } from './memory/recall.js';
import { extractTokens, fold, loadSynonymTable } from './memory/token-index.js';
import type { SynonymTable } from './memory/token-index.js';
import type { NoContentCode } from './retrieval-round.js';
import { resolveCurrent } from './cognition/index.js';
import type { CognitionState } from './cognition/index.js';
import {
  cognitionReadView, emptyCognitionSide,
} from './cognition/work-notes.js';
import type { CognitionReadView, CognitionSideState } from './cognition/work-notes.js';
import { searchableEntries } from './diary/library.js';
import type { MemoryReadView } from '../types/cognition.js';
import type { DiaryEntry } from '../types/memory.js';

/** 三个工具的机读名（＝宿主协议里的工具标识；中文名见 `TOOL_LABELS`）。 */
export type RetrievalToolName = 'memory' | 'cognition' | 'diary';

/** 工具的中文名（提示词里给她看的名字；与 `spec-context-retrieval.md` §4 表逐字一致）。 */
export const TOOL_LABELS: Readonly<Record<RetrievalToolName, string>> = { memory: '心云', cognition: '认知层', diary: '日记' };

/** 一条检索命中：`id`＋原文（原样搬入，不改写、不摘要）＋元数据（各工具自填，不含内容副本）。 */
export interface RetrievalHit {
  readonly id: string;
  readonly text: string;
  readonly meta: Readonly<Record<string, string | number | boolean | null>>;
}

/** 统一返回形（三工具同一形状）。 */
export interface RetrievalResult {
  readonly tool: RetrievalToolName;
  readonly query: string;
  readonly hits: readonly RetrievalHit[];
  readonly empty: boolean;
  /** 空的原因（非空串）；有命中时 `null`。 */
  readonly emptyReason: string | null;
  /**
   * 〔R96〕空结果的**类别**（六种之五；`empty === false` ⇒ `null`）：
   * `query-empty`／`library-empty`／`index-missing`／`retrieval-error`／`no-hits`／`empty-text`。
   * 有它，回执才能说清「查过什么、为什么没有内容」，而不是一句含糊的「没查到」。
   */
  readonly code: NoContentCode | null;
}

/** 心云的一条：检索要读的格（`RecallInput`）＋原文（`text`）。 */
export interface MemoryEntry extends RecallInput {
  readonly text: string;
}

/** 认知层检索入参：状态可缺（未注入＝没有，不是「空认知」）；`view` 给了才能读穿交集的字。 */
export interface CognitionRetrievalInput {
  readonly state: CognitionState | null;
  readonly view?: MemoryReadView;
}

/** 心云检索的选项：`now`／`mood`／`table` 原样转给 `rankMemories`（本件不造默认值）。 */
export type MemorySearchOptions = RecallOptions;

/* ───────────────────────── 共用：判命中（不自造分词器、不自造打分） ───────────────────────── */

/**
 * 认知层／日记的命中判据：**折叠后的子串包含**（`memory/token-index.ts:fold`：去重音＋小写）。
 * 这两处**没有**既有打分器；也不拿记忆那套词元表硬套（`extractTokens` 是词根表/词类表驱动的，
 * 对「再提」「雨夜」这类词查不出词元 ⇒ 用它判命中会凭分词器口味假空）。
 * 子串包含**没有阈值、没有分数、没有条数上限**，返回序＝库内原序。这是**团队构造**（规格 §7 未载），已登记。
 */
const folded = (text: string): string => fold(text);
const containsFolded = (haystack: string, needle: string): boolean => needle !== '' && folded(haystack).includes(needle);

const emptyOf = (tool: RetrievalToolName, query: string, reason: string, code: NoContentCode): RetrievalResult =>
  ({ tool, query, hits: [], empty: true, emptyReason: reason, code });

/** 〔R96〕异常归类：词元索引／词根表／内容词表读不到 ⇒ `index-missing`；其余（打分／超时／其它）⇒ `retrieval-error`。 */
export function errorCodeOf(error: unknown): NoContentCode {
  const message = error instanceof Error ? `${error.name}：${error.message}` : String(error);
  return /词根表|词表|word-class|synonyms\.json|ENOENT|MODULE_NOT_FOUND|no such file/u.test(message)
    ? 'index-missing'
    : 'retrieval-error';
}
/** 异常的原文（回执里点名，不吞）。 */
export function errorTextOf(error: unknown): string {
  return error instanceof Error ? `${error.name}：${error.message}` : String(error);
}

/** 〔R96〕六种「没有内容」之外的第五／六类判据用：命中里正文为空串的条数。 */
const textIsEmpty = (text: unknown): boolean => typeof text !== 'string' || text.trim() === '';

/* ───────────────────────── 工具一：心云（记忆） ───────────────────────── */

/**
 * **心云**：记忆细节／涌现／概念点。
 * 打分与名次全部由 `rankMemories` 给（六路配分、名次≤5、**不设门槛与条数上限**）；本件只做三件事：
 * ① 只留 `matched` 非空的命中（关键词真命中了才返回——否则「任何词都返回整库」＝主动上浮）；
 * ② 把命中 id 换回条目原文（`RecallHit` 只有 id，没有正文——与 `reply.ts` 的 s9 取法同源）；
 * ③ 〔R96〕**空结果一律带类别**：空词／全停用词 ⇒ `query-empty`；库空 ⇒ `library-empty`；
 *    词元索引读不到 ⇒ `index-missing`；打分抛 ⇒ `retrieval-error`；0 命中 ⇒ `no-hits`；
 *    命中但正文是空串 ⇒ `empty-text`（**不当命中**）。
 */
export function searchMemory(keyword: string, entries: readonly MemoryEntry[], options: MemorySearchOptions = {}): RetrievalResult {
  const query = keyword.trim();
  if (query === '') return emptyOf('memory', keyword, '关键词为空 ⇒ 无从检索（本件不替你选关键词）', 'query-empty');
  if (entries.length === 0) return emptyOf('memory', keyword, '记忆库未注入或为空（0 条候选）⇒ 如实返空', 'library-empty');
  // ③ 词元索引／词根表／内容词表：读不到就是「没有内容」的一类，不许抛出去当静默降级。
  let table: SynonymTable;
  let probes: readonly string[];
  try {
    table = options.table ?? loadSynonymTable();
    probes = extractTokens(query, table);
  } catch (error) {
    return emptyOf('memory', keyword, `检索用词元索引缺失或构建失败：${errorTextOf(error)}（没有可用的词元表 ⇒ 检索根本跑不了）`, errorCodeOf(error));
  }
  // ② 查询词全是停用词／词表未收录 ⇒ 抽不出词元 ⇒ 这一轮根本无从检索（不是「库里没有」）。
  if (probes.length === 0) {
    return emptyOf('memory', keyword, `查询词「${query}」抽不出任何可检索词元（空／全是停用词／词表未收录）⇒ 无从检索`, 'query-empty');
  }
  let hits;
  try {
    hits = rankMemories(query, entries, { ...options, table, maxRank: options.maxRank ?? RECALL_TOP_K });
  } catch (error) {
    return emptyOf('memory', keyword, `检索执行时抛异常：${errorTextOf(error)}`, errorCodeOf(error));
  }
  const textOf = new Map(entries.map((entry) => [entry.id, entry.text]));
  const rows: RetrievalHit[] = [];
  const emptyTextIds: string[] = [];
  for (const hit of hits) {
    // 命中判据＝`RecallHit.matched` 非空（＝相关路上真命中了查询词元；`recall.ts` 的既有口径）。
    // **没有关键词命中的条目不返回**：`rankMemories` 不设门槛（权重／时间等路也会给分），
    // 若不在这里按「matched 非空」筛，任何关键词都会把整库返回一遍——那就成了「主动上浮」，违背 §1。
    if (hit.matched.length === 0) continue;
    const text = textOf.get(hit.id);
    // ⑥ 召回行有 id 但库里没有原文／正文是空串 ⇒ **不当命中**（不补、不编）：记进 `emptyTextIds`，下面统一判。
    if (textIsEmpty(text)) { emptyTextIds.push(hit.id); continue; }
    rows.push({ id: hit.id, text: text as string, meta: { rank: hit.rank, score: hit.score, level: hit.level ?? '', matched: hit.matched.join('／') } });
  }
  if (rows.length === 0) {
    // ⑥ 优先点名：命中数 >0 但正文全是空串 ⇒ `empty-text`（不许把空正文当命中）。
    if (emptyTextIds.length > 0) {
      return emptyOf('memory', keyword, `命中 ${String(emptyTextIds.length)} 条但条目正文为空串（${emptyTextIds.slice(0, 5).join('、')}${emptyTextIds.length > 5 ? '…' : ''}）⇒ 没有可用的内容（不拿空正文当命中）`, 'empty-text');
    }
    return emptyOf('memory', keyword, `检索词「${query}」在 ${String(entries.length)} 条候选里 0 条命中（不按「最近条目」补位）`, 'no-hits');
  }
  return { tool: 'memory', query, hits: rows, empty: false, emptyReason: null, code: null };
}

/* ───────────────────────── 工具二：认知层 ───────────────────────── */

/**
 * **认知层**：自我认知、对外评价、她的当前看法。
 * - 独有陈述（`statements`）按「折叠子串」命中，原文原样返回；
 * - 「当前引用」（`current`：槽位 → 交集条目）只有在**给了 `view`** 时才读穿取字
 *   （`cognition/index.ts:resolveCurrent`，内容归记忆管）；没给 `view` ⇒ 该槽位不进命中，并进原因说明；
 * - `state === null`（未注入）⇒ 如实返空并点名「无持久化」——**不写「无认知」冒充**。
 */
export function searchCognition(keyword: string, input: CognitionRetrievalInput): RetrievalResult {
  const query = keyword.trim();
  const { state, view } = input;
  if (state === null || state === undefined) {
    return emptyOf('cognition', keyword, '认知层未注入：`core/cognition/index.ts` 明写「本单无持久化」⇒ 没有可检索的状态（如实返空，不编）', 'library-empty');
  }
  const needle = folded(query);
  if (needle === '') return emptyOf('cognition', keyword, '关键词为空 ⇒ 无从检索（本件不替你选关键词）', 'query-empty');
  const rows: RetrievalHit[] = [];
  const emptyTextIds: string[] = [];
  for (const statement of state.statements) {
    if (!containsFolded(statement.text, needle)) continue;
    // 〔R96〕⑥ 命中但正文是空串 ⇒ 不当命中（不拿空正文顶一条）。
    if (textIsEmpty(statement.text)) { emptyTextIds.push(statement.id); continue; }
    rows.push({ id: statement.id, text: statement.text, meta: { from: 'statement', mutability: statement.mutability } });
  }
  const skippedSlots: string[] = [];
  for (const [slot, selectionId] of Object.entries(state.current)) {
    const selection = state.selections.find((item) => item.id === selectionId);
    const label = selection === undefined ? '' : (selection.role === 'concept' ? '概念点' : '细节');
    if (!containsFolded(`${slot} ${label} ${selection?.memoryId ?? ''}`, needle)) continue;
    if (view === undefined) { skippedSlots.push(slot); continue; }
    const resolved = resolveCurrent(state, view, slot);
    if (resolved === null) { skippedSlots.push(slot); continue; }
    if (textIsEmpty(resolved.text)) { emptyTextIds.push(resolved.selectionId); continue; }
    rows.push({ id: resolved.selectionId, text: resolved.text, meta: { from: 'current', slot, role: resolved.role, memoryId: resolved.memoryId } });
  }
  if (rows.length === 0) {
    // 〔R96〕⑥ 优先点名：命中但正文全是空串 ⇒ `empty-text`（不许把空正文当命中）。
    if (emptyTextIds.length > 0) {
      return emptyOf('cognition', keyword, `命中 ${String(emptyTextIds.length)} 条陈述但正文为空串（${emptyTextIds.slice(0, 5).join('、')}）⇒ 没有可用的内容`, 'empty-text');
    }
    const tail = skippedSlots.length === 0 ? '' : `；另有 ${String(skippedSlots.length)} 个当前引用（${skippedSlots.join('／')}）命中但未给记忆只读视图 ⇒ 取不到字`;
    return emptyOf('cognition', keyword, `检索词「${query}」在认知层 ${String(state.statements.length)} 条陈述／${String(Object.keys(state.current).length)} 个当前引用里 0 条命中${tail}（如实返空）`, 'no-hits');
  }
  return { tool: 'cognition', query, hits: rows, empty: false, emptyReason: null, code: null };
}

/**
 * 〔R59〕**「查认知层」的整份返回**（`team/spec-her-tools.md:34-41` 的返回形状，逐键）：
 * `{self, aboutHim, work:[{taskId,outcome,steps:[{i,did,result}]}], notes:[{id,at,text,pinned}], worldNudge?}`。
 *
 * 与 `searchCognition`（关键词检索、返回 `hits`）**不是同一条路**：
 * - 前者是「她调工具读一遍认知层」的**整份**读（规格 §二 的入参 `part?`：self／about-him／work／notes／全部）；
 * - 后者是「拿关键词在心云／认知／日记里搜」的检索口（`spec-context-retrieval.md` §4），保持原样未动。
 *
 * 口径：
 * - `work`／`notes` 从 core 纯函数件现读（`core/cognition/work-notes.ts`）：**过期窗口在这一步消失**，
 *   便签**不过期**；便签满 20 ⇒ `worldNudge` 出现一句（世界提醒**另列**，不混进她自己的话）；
 * - `self`／`aboutHim` **由调用方点名是哪条陈述**（本件不认识「哪条是自我」——那属 `statements` 的读侧）；
 *   没点名 ⇒ `null`（不拿第一条顶、不编一句）；
 * - `side` 未注入 ⇒ 两块为空数组（还没开过窗／还没贴过便签，**不是**「读不到」）；
 * - **不碰心云**：本函数的入参里没有任何记忆写入口，返回里也没有心云内容（结构上做不到）。
 */
/** 〔R69〕`part` 的取值（`self`／`about-him`／`notes`）。〔DECISIONS #81〕工作块摘出 ⇒ `work`（工作窗口）已删。 */
export const COGNITION_PARTS = ['self', 'about-him', 'notes'] as const;
export type CognitionPart = (typeof COGNITION_PARTS)[number];

/** 〔R69〕`part` 取值校验：不认识 ⇒ 抛并点名（不静默当「全部」）。 */
export function cognitionPartOf(value: unknown): CognitionPart | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'string' && (COGNITION_PARTS as readonly string[]).includes(value)) return value as CognitionPart;
  throw new Error(`[cognition] part 只认 ${COGNITION_PARTS.join('／')}（读到 ${JSON.stringify(value)}）；不给＝整份`);
}

/**
 * 〔R69〕**按 `part` 只取一块**：给了 `part` ⇒ 返回 `{<part>}`（`notes` 另带 `worldNudge`，若世界有提醒）；
 * 不给 ⇒ 整份（与改前逐字同形）。**不是**把整份截断成一块再悄悄放宽判据。
 */
export function partOfCognitionView(view: CognitionReadView, part: CognitionPart): Partial<CognitionReadView> {
  if (part === 'self') return Object.freeze({ self: view.self });
  if (part === 'about-him') return Object.freeze({ aboutHim: view.aboutHim });
  return Object.freeze({ notes: view.notes, ...(view.worldNudge === undefined ? {} : { worldNudge: view.worldNudge }) });
}

export function readCognitionLayer(input: {
  readonly side?: CognitionSideState | null;
  readonly now: number;
  readonly self?: string | null;
  readonly aboutHim?: string | null;
}): CognitionReadView {
  const side = input.side ?? emptyCognitionSide();
  return cognitionReadView(side, input.now, {
    ...(input.self === undefined ? {} : { self: input.self }),
    ...(input.aboutHim === undefined ? {} : { aboutHim: input.aboutHim }),
  });
}

/**
 * 〔R69〕**按 `part` 只取一块**（`spec-her-tools.md:34` 的 `part?` 入参）：
 * `self`／`about-him`／`work`／`notes` 各只回自己那一格（`notes` 另带 `worldNudge`，世界提醒不混进她的话）。
 * 不给 `part` ⇒ 整份走 `readCognitionLayer`（调用方自己选，不在这里兜默认）。
 */
export function readCognitionPart(
  input: {
    readonly side?: CognitionSideState | null;
    readonly now: number;
    readonly self?: string | null;
    readonly aboutHim?: string | null;
  },
  part: CognitionPart,
): Partial<CognitionReadView> {
  return partOfCognitionView(readCognitionLayer(input), part);
}

/* ───────────────────────── 工具三：日记 ───────────────────────── */

/**
 * **日记**：她写下的过去。
 * - 先过 `diary/library.ts:searchableEntries`：**封存日不返回**（`DiarySealVerdict` 的既有口径）；
 * - 命中按日期原序返回，`id` ＝日期（日记的主键就是日期，见 `types/memory.ts:DiaryEntry.date`）；
 * - 没有既有打分器 ⇒ 与认知层同一条「折叠子串」判据（不设分数、不设条数上限）；
 * - `private` 标记是「**是否愿意被 用户 看到**」（`diary/library.ts:203`）⇒ 这是她自己的检索，
 *   本件**不**据此扣正文，但把 `private`／`struck` 原样写进 `meta` 供调用方自己决定。
 */
export function searchDiary(
  keyword: string,
  library: readonly DiaryEntry[],
  sealedDates: readonly string[] = [],
): RetrievalResult {
  const query = keyword.trim();
  if (query === '') return emptyOf('diary', keyword, '关键词为空 ⇒ 无从检索（本件不替你选关键词）', 'query-empty');
  const searchable = searchableEntries(library, sealedDates);
  if (searchable.length === 0) {
    return emptyOf('diary', keyword, library.length === 0
      ? '日记库未注入或为空（0 篇）⇒ 如实返空'
      : `日记库 ${String(library.length)} 篇全部封存（sealedDates ${String(sealedDates.length)} 天）⇒ 可检索面为空`, 'library-empty');
  }
  const needle = folded(query);
  const rows: RetrievalHit[] = [];
  const emptyTextIds: string[] = [];
  for (const entry of searchable) {
    if (!containsFolded(`${entry.date} ${entry.text}`, needle)) continue;
    // 〔R96〕⑥ 命中但正文是空串 ⇒ 不当命中。
    if (textIsEmpty(entry.text)) { emptyTextIds.push(entry.date); continue; }
    rows.push({ id: entry.date, text: entry.text, meta: { date: entry.date, state: entry.state, author: entry.author, inferred: entry.inferred, struck: entry.struck === true, private: entry.private === true } });
  }
  if (rows.length === 0) {
    if (emptyTextIds.length > 0) {
      return emptyOf('diary', keyword, `命中 ${String(emptyTextIds.length)} 篇日记但正文为空串（${emptyTextIds.slice(0, 5).join('、')}）⇒ 没有可用的内容`, 'empty-text');
    }
    return emptyOf('diary', keyword, `检索词「${query}」在 ${String(searchable.length)} 篇可检索日记里 0 篇命中（不按日期近远补位）`, 'no-hits');
  }
  return { tool: 'diary', query, hits: rows, empty: false, emptyReason: null, code: null };
}

/* ───────────────────────── 第四种翻法：**按时间翻**（所有者 2026-11-25） ───────────────────────── */

/**
 * **按时间翻记忆**（时间索引）：给一句人话时间（「11月26日」「11月26日·下午」「11月24日到11月26日」），
 * 返回落在那个区间里的条目（**按时刻升序**，原文原样）。
 *
 * - 解析归 `core/memory/time-query.ts`（唯一实现：七段表、逻辑日 05:00、最大一周）；
 * - 认不出／超一周 ⇒ **明说原因**（回执，不静默截断）；
 * - 区间里一条都没有 ⇒ `no-hits`（「那段时间什么也没留下」——与提示词里的「想不起来了」是同一件事）。
 */
export function searchMemoryByTime(
  when: string,
  entries: readonly MemoryEntry[],
  options: { readonly now: number; readonly maxHits?: number },
): RetrievalResult {
  const query = when.trim();
  if (query === '') return emptyOf('memory', when, '没有给时间（日期／日期＋时段／区间都行）', 'query-empty');
  if (entries.length === 0) return emptyOf('memory', when, '记忆库未注入或为空（0 条候选）⇒ 如实返空', 'library-empty');
  const parsed = parseTimeQuery(query, options.now);
  if (!parsed.ok) {
    return emptyOf('memory', when, `时间查询没成：${parsed.reason}`, parsed.code === 'too-wide' ? 'query-empty' : 'query-empty');
  }
  const rows = entriesInRange(entries, parsed.range);
  const textOf = new Map(entries.map((entry) => [entry.id, entry.text]));
  const cap = options.maxHits ?? RECALL_TOP_K;
  const hits: RetrievalHit[] = [];
  for (const row of rows.slice(0, cap)) {
    const text = textOf.get(row.entry.id);
    if (textIsEmpty(text)) continue;
    hits.push({ id: row.entry.id, text: text as string, meta: { at: row.at, range: rangeLabelWithHours(parsed.range) } });
  }
  if (hits.length === 0) {
    return emptyOf('memory', when, `「${rangeLabelWithHours(parsed.range)}」这段时间里没有任何条目（那段时间什么也没留下）`, 'no-hits');
  }
  return { tool: 'memory', query, hits, empty: false, emptyReason: null, code: null };
}

/* ───────────────────────── 三工具的可读摘要（宿主侧回灌用） ───────────────────────── */

/** 命中一条的可读行：「<日期/id> <首 40 字>」（**只给她看的读法**，不改原文、不摘要原文）。 */
export function hitLine(hit: RetrievalHit): string {
  const head = [...hit.text].slice(0, 40).join('');
  return `- ${hit.id}｜${head}${[...hit.text].length > 40 ? '…' : ''}`;
}
