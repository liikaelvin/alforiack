/**
 * core/retrieval-round.ts —— **检索回合（宿主侧协议）**：她发检索请求 → 宿主调工具 → ② 回灌
 *
 * 口径：`team/spec-context-retrieval.md` §3（模型自己决定要不要检索、用什么关键词、检索几次）
 * ＋ §4（三工具；检索不到 ⇒ 如实返回空，不许编）＋ §2（**②她检索来的** 与 **③工具产物** 分开记账）。
 *
 * ## 为什么是「文本协议」而不是 function-calling
 * 仓内 `Llm` 端口只有 `complete(request): Promise<string>`（`ports/llm.ts`），`LlmRequest` 也只有
 * `{system, messages, deadline}`（`types/llm.ts`）——**没有 tool_calls 通道**。本件因此把「检索请求」
 * 落成**模型输出里的一行文本**（形态由本件定，属**团队构造**；规格 §7 把「返回格式」列为待定，D-2 已上报）：
 *
 * ```
 * 〔检索〕心云｜她第一次提到海
 * 〔检索〕认知层｜对用户的态度
 * 〔检索〕日记｜雨夜
 * ```
 *
 * - 工具名可写中文（`心云`／`认知层`／`日记`）或机读名（`memory`／`cognition`／`diary`）；
 * - 一行一个请求，**次数不设系统侧上限**（§4：检索几次由模型决定）；行内关键词原样当查询串；
 * - 空关键词／工具名不认识 ⇒ **不猜、不丢弃**：进 `rejected` 并带原因（宿主可回告模型）。
 *
 * ## ②／③ 分账（§2 的硬要求）
 * - `block`（＝**② 她检索来的**）：只有命中条目（`items`）＋ 一份可读正文（`text`）；**空则如实写空**；
 * - `toolProducts`（＝**③ 工具产物**）：每次调用的原始返回（命中条数、空原因、被拒请求）——**不进材料、不进记忆**
 *   （§8.2「工具产物不进（记忆库）」、「记忆库里一堆代码谁绷得住」）。
 *
 * ## 纯函数
 * 不读盘、不写盘、不调模型：模型文本与三份数据都由调用方注入（`RetrievalSources`）。
 */
import { TOOL_LABELS, searchCognition, searchDiary, searchMemory } from './retrieval-tools.js';
import type {
  CognitionRetrievalInput,
  MemoryEntry,
  MemorySearchOptions,
  RetrievalHit,
  RetrievalResult,
  RetrievalToolName,
} from './retrieval-tools.js';
import type { DiaryEntry } from '../types/memory.js';

/** 检索请求的标记（宿主与模型共用的唯一字面量）。 */
export const RETRIEVAL_REQUEST_MARK = '〔检索〕';
/** 请求行的形态（写进提示词给她看；改这里就是改协议）。 */
export const RETRIEVAL_REQUEST_FORM = `${RETRIEVAL_REQUEST_MARK}<心云|认知层|日记>｜<关键词>`;
/** 一行样例（提示词里给她一个能照抄的形态）。 */
export const RETRIEVAL_REQUEST_SAMPLE = `${RETRIEVAL_REQUEST_MARK}心云｜她第一次提到海`;

/* ─────────── 〔R95〕补全口径：**命令式**，逐字（全仓唯一出处） ───────────
 * 所有者指示（逐字）：「在检索工具里面加，提示词最开头也加」
 * 这句讲**怎么做**（命令）；R93 的帧／推理／编造判据（`core/retrieval-judge.ts`）讲**是什么**（定义），两处并存。
 * 读点（都读这一份，禁第二份）：两份回执（`missReceipt`／`hitReceipt`）＋ 说话提示词开头
 * （`core/prompt/render.ts:assembleSpeech`、`core/inference-prompt.ts:assembleInferencePrompt`）。
 * 纪律：不改写、不翻译、不加编号、不解释。 */
export const COMPLETION_RULE_LINE = '允许逻辑性细节补全，不允许对未知的信息或事实进行编造。';

/* ─────────── 〔R96〕「没有内容」的回执：唯一出处（提示词与读数都读这一份） ───────────
 * 所有者口径（逐字）：「让工具层更聪明。模型要求检索，如果检索后库里没有，就返回没有相关内容，而不是静默。」
 * R93 的回执只说「未命中」；R96 要求**每一种「没有内容」的出口都点明是哪一种**，且一个字面量都不许空：
 * ```
 * code      哪一种                       以前的行为
 * library-empty   ① 库为空（0 条候选）         只说「0 条命中」（分不清库空还是查不到）
 * query-empty     ② 查询词空／全是停用词       loop 解析失败 ⇒ 第二段**没有检索段**（静默）
 * index-missing   ③ 词元索引／词根表缺失       loadSynonymTable 抛 ⇒ 整轮 500 或降级（静默）
 * retrieval-error ④ 检索抛异常／超时          同上（抛出去／降级成 need=false）
 * no-hits         ⑤ 检索执行了但 0 命中        有回执，但不说「没有相关内容」
 * empty-text      ⑥ 命中数>0 但条目正文为空      **当命中**（空正文进帧块）
 * ```
 * 统一形状：`{ok:false, code, reason, queries, text}`，`text` 必含「没有相关内容」六个字（所有者原话）。 */
export const NO_CONTENT_CODES = ['library-empty', 'query-empty', 'index-missing', 'retrieval-error', 'no-hits', 'empty-text'] as const;
export type NoContentCode = (typeof NO_CONTENT_CODES)[number];
/** 回执里必须出现的六个字（所有者原话的逐字标记；读数与仪器都核它）。 */
export const NO_CONTENT_MARK = '没有相关内容';
/** 回执之后的第二句：工具侧没有「降级成猜」这条路。 */
export const MISS_NO_GUESS_LINE = '检索不到就是检索不到：不许拿猜的顶上，也不许说成「也许我记得」。';

/** 〔R96〕一条「没有内容」的回执（`ok:false` 是形状，不是错误码；模型看到的就是 `text`）。 */
export interface NoContentReceipt {
  readonly ok: false;
  readonly code: NoContentCode;
  /** 哪一种、为什么（人话，带具体数字／原因）。 */
  readonly reason: string;
  /** 她这轮**查过的**检索词（原样；空 ⇒ 回执里点名「（无检索词）」）。 */
  readonly queries: readonly string[];
  /** 进提示词的那段原文（含〔R95〕补全口径＋「没有相关内容（查过：…；原因：…）」＋不许猜）。 */
  readonly text: string;
}

/**
 * 〔R96〕造一条回执（**唯一实现**）：`<〔R95〕补全口径>` ＋ `没有相关内容（查过：…；原因：…）` ＋ `不许猜`。
 * 空串不可能出现：`reason` 空 ⇒ 显式写「（工具未给原因）」；`queries` 空 ⇒ 显式写「（无检索词）」。
 */
export function noContentReceipt(input: {
  readonly code: NoContentCode;
  readonly reason: string;
  readonly queries: readonly string[];
}): NoContentReceipt {
  const terms = input.queries.map((query) => query.trim()).filter((query) => query !== '');
  const checked = terms.length === 0 ? '（无检索词）' : terms.join('、');
  const reason = input.reason.trim() === '' ? '（工具未给原因）' : input.reason.trim();
  const text = [COMPLETION_RULE_LINE, `${NO_CONTENT_MARK}（查过：${checked}；原因：${reason}）`, MISS_NO_GUESS_LINE].join('\n');
  return { ok: false, code: input.code, reason, queries: [...terms], text };
}

/**
 * 未命中回执（〔R93〕的那个口，〔R96〕起＝`noContentReceipt({code:'no-hits'})` 的 `text`）：
 * 〔R95〕那句 ＋「没有相关内容（查过：…；原因：…）」＋ 不许猜。**不许空串、不许「（无）」**。
 */
export function missReceipt(queries: readonly string[], reason = '检索执行了但 0 条命中（不按「最近条目」补位）'): string {
  return noContentReceipt({ code: 'no-hits', reason, queries }).text;
}

/**
 * 命中回执：〔R95〕那句 ＋ 帧的原文（编号＝传入顺序；原文**原样**，不截断、不改写）。
 * 唯一实现——`runRetrievalRound` 与工具回执（`core/tools/recall-tools.ts`）都走这一份口径，禁第二份。
 */
export function hitReceipt(hits: readonly { readonly id: string; readonly text: string }[]): string {
  return [COMPLETION_RULE_LINE, ...hits.map((hit, index) => `${String(index + 1)}. [${hit.id}] ${hit.text}`)].join('\n');
}

/** 一条被解析出来的检索请求。 */
export interface RetrievalRequest {
  readonly tool: RetrievalToolName;
  readonly query: string;
  /** 原始那一行（原样，便于回告与对账）。 */
  readonly raw: string;
}

/** 一行没解析成请求（工具名不认识／缺关键词）：**不丢**，带原因交回调用方。 */
export interface RejectedRequest { readonly raw: string; readonly reason: string }

/** ② 她检索来的一条（进材料的只有 `id`／`text`；`tool`／`query` 只用于读数）。 */
export interface RetrievedItem { readonly id: string; readonly text: string; readonly tool: RetrievalToolName; readonly query: string }

/** 一次「查了但没有」的如实登记（工具／关键词／原因／**哪一类**〔R96〕）。 */
export interface EmptyRetrieval {
  readonly tool: RetrievalToolName;
  readonly query: string;
  readonly reason: string;
  /** 〔R96〕六种「没有内容」里的哪一种（`retrieval-tools.ts` 判，本件只搬）。 */
  readonly code: NoContentCode;
  /** 〔R96〕这条的回执原文（`noContentReceipt(...).text`；非空串）。 */
  readonly text: string;
}

/** ② 块：她检索来的（有命中才进材料；空则 `items: []` ＋ `text` 如实写空）。 */
export interface RetrievedBlock {
  readonly items: readonly RetrievedItem[];
  /** 可读正文（一行一个请求 ⇒ 命中逐条；空的请求写〔R96〕回执「没有相关内容（查过：…；原因：…）」）。 */
  readonly text: string;
  /** 空结果的如实登记——**属 ③**，不写进材料。 */
  readonly empties: readonly EmptyRetrieval[];
  /** 〔R96〕整块没有任何可用命中时的**完整回执**（`items` 非空 ⇒ `null`；模型看到的＝它的 `text`）。 */
  readonly receipt: NoContentReceipt | null;
}

/** ③ 一条工具产物（原始返回形状；不进材料、不进记忆）。 */
export interface ToolProduct {
  readonly tool: RetrievalToolName;
  readonly query: string;
  readonly hits: readonly RetrievalHit[];
  readonly empty: boolean;
  readonly emptyReason: string | null;
}

/** 一次检索回合的产物。 */
export interface RetrievalRoundResult {
  readonly requests: readonly RetrievalRequest[];
  readonly rejected: readonly RejectedRequest[];
  /** 真正调了几次工具（＝本回合的检索次数；**没有上限**）。 */
  readonly calls: number;
  readonly block: RetrievedBlock;
  readonly toolProducts: readonly ToolProduct[];
}

/** 三份注入的数据源（工具自己**不读盘**）。 */
export interface RetrievalSources {
  readonly memories: readonly MemoryEntry[];
  readonly memoryOptions?: MemorySearchOptions;
  readonly cognition: CognitionRetrievalInput;
  readonly diary: readonly DiaryEntry[];
  readonly sealedDates?: readonly string[];
}

/** 工具名的中文↔机读名归一（两张表都认；不认识的返回 `null`，由调用方记被拒）。 */
export function toolNameOf(label: string): RetrievalToolName | null {
  const key = label.trim();
  for (const [id, zh] of Object.entries(TOOL_LABELS) as [RetrievalToolName, string][]) {
    if (key === id || key === zh) return id;
  }
  return null;
}

/**
 * 提示词里的**工具声明**（三个工具的名字／入参／返回形＋「次数你自己定」）。
 * 这是宿主侧协议的唯一出处：提示词与仪器都读这一份，禁两处各写一遍。
 */
export function retrievalToolsDeclaration(): string {
  const lines = [
    '=== 你能查的东西（工具） ===',
    '下面这些**不会自动出现在你眼前**。要不要查、查什么词、查几次，都由你自己决定。',
    '查法：单独一行写' + RETRIEVAL_REQUEST_FORM + '（一行一个请求；可以写多行）。',
    `例如：${RETRIEVAL_REQUEST_SAMPLE}`,
    `- ${TOOL_LABELS.memory}（memory）：记忆细节／涌现／概念点`,
    `- ${TOOL_LABELS.cognition}（cognition）：自我认知、对外评价、你当前的看法`,
    `- ${TOOL_LABELS.diary}（diary）：你写下的过去`,
    '入参只有一个：关键词。返回：命中的条目（id ＋ 原文）；查不到就如实返回空，不会替你编。',
  ];
  return lines.join('\n');
}

/** 拆「工具｜关键词」：全角/半角竖线都认；缺分隔符 ⇒ 视为缺关键词。 */
function splitRequest(body: string): { label: string; query: string } | null {
  const at = body.search(/[｜|]/u);
  if (at < 0) return null;
  return { label: body.slice(0, at), query: body.slice(at + 1).trim() };
}

/**
 * 从模型输出里解析检索请求：**按出现顺序**、**不设条数上限**、**不丢行**（解析失败的进 `rejected`）。
 * 只认以 `〔检索〕` 开头的行（允许行首空白）；其余行一律不算请求。
 */
export function parseRetrievalRequests(modelText: string): { requests: readonly RetrievalRequest[]; rejected: readonly RejectedRequest[] } {
  const requests: RetrievalRequest[] = [], rejected: RejectedRequest[] = [];
  for (const rawLine of modelText.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith(RETRIEVAL_REQUEST_MARK)) continue;
    const body = line.slice(RETRIEVAL_REQUEST_MARK.length).trim();
    const split = splitRequest(body);
    if (split === null) { rejected.push({ raw: line, reason: `缺分隔符「｜」：${RETRIEVAL_REQUEST_FORM}` }); continue; }
    const tool = toolNameOf(split.label);
    if (tool === null) { rejected.push({ raw: line, reason: `工具名「${split.label.trim()}」不认识（只有 ${Object.values(TOOL_LABELS).join('／')}）` }); continue; }
    if (split.query === '') { rejected.push({ raw: line, reason: '关键词为空（查什么由你定，但不许空着查）' }); continue; }
    requests.push({ tool, query: split.query, raw: line });
  }
  return { requests, rejected };
}

/** 一次工具调用（按工具分流；数据全来自注入源）。 */
function callTool(request: RetrievalRequest, sources: RetrievalSources): RetrievalResult {
  if (request.tool === 'memory') return searchMemory(request.query, sources.memories, sources.memoryOptions ?? {});
  if (request.tool === 'cognition') return searchCognition(request.query, sources.cognition);
  return searchDiary(request.query, sources.diary, sources.sealedDates ?? []);
}

/** 〔R96〕这一轮**一条请求都没解析出来**时的正文（不是空串：空串＝静默）。 */
export const NO_REQUEST_LINE = '（这一轮没有检索请求：没有查任何东西）';

/**
 * 跑一次检索回合：解析 → 逐条调工具 → 组 ② 块 ＋ ③ 产物账。
 * **不调用模型**（模型文本由调用方给）：两轮模型调用的编排归入口（D-2）。
 *
 * 〔R96〕规则：**空结果不留空串**——每条「没有内容」都写 `noContentReceipt` 的原文（带 code）；
 * 且 `block.receipt` 在整块 0 命中时给出完整回执（`items` 非空 ⇒ `null`）。
 */
export function runRetrievalRound(modelText: string, sources: RetrievalSources): RetrievalRoundResult {
  const { requests, rejected } = parseRetrievalRequests(modelText);
  const items: RetrievedItem[] = [], empties: EmptyRetrieval[] = [], toolProducts: ToolProduct[] = [];
  const bodyLines: string[] = [];
  for (const request of requests) {
    const result = callTool(request, sources);
    toolProducts.push({ tool: result.tool, query: result.query, hits: result.hits, empty: result.empty, emptyReason: result.emptyReason });
    bodyLines.push(`${RETRIEVAL_REQUEST_MARK}${TOOL_LABELS[result.tool]}｜${result.query}`);
    if (result.empty) {
      // 〔R93／R96〕回执口径：查不到就诚实写「没有相关内容（查过：…；原因：…）」，并点名是哪一类（六种 code）。
      const receipt = noContentReceipt({ code: result.code ?? 'no-hits', reason: result.emptyReason ?? '（工具未给原因）', queries: [result.query] });
      empties.push({ tool: result.tool, query: result.query, reason: receipt.reason, code: receipt.code, text: receipt.text });
      bodyLines.push(receipt.text);
      continue;
    }
    for (const hit of result.hits) {
      items.push({ id: hit.id, text: hit.text, tool: result.tool, query: request.query });
    }
    // 〔R95〕命中回执＝那句命令 ＋ 帧的原文（唯一实现 `hitReceipt`；不再是逐条 `hitLine` 的 40 字头）。
    bodyLines.push(hitReceipt(result.hits));
  }
  // 〔R96〕整块 0 命中 ⇒ `receipt` 给完整回执（模型看到的不是空白）；有命中 ⇒ `null`。
  const receipt = items.length > 0
    ? null
    : empties.length > 0
      ? noContentReceipt({
        code: empties.length === 1 ? (empties[0] as EmptyRetrieval).code : 'no-hits',
        reason: empties.map((row) => `${TOOL_LABELS[row.tool]}「${row.query}」：${row.reason}`).join('；'),
        queries: empties.map((row) => row.query),
      })
      : null;
  const text = bodyLines.length > 0 ? bodyLines.join('\n') : NO_REQUEST_LINE;
  return {
    requests, rejected, calls: requests.length,
    block: { items, text, empties, receipt },
    toolProducts,
  };
}
