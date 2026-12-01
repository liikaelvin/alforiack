/**
 * core/retrieval-loop.ts —— **检索循环**：她决定查不查记忆 → 宿主调既有检索 → 带帧说话〔R93〕
 *
 * ## 口径（所有者裁定，逐字）
 * 「模型决定。但是负责记忆检索的工具写清楚：如未找到相关记忆就诚实返回结果。」
 * 「要分清楚编造和推理的区别：有时候记忆不是全的，有的地方忘记了，但是记忆中的两个关键帧足以推理出
 *   中间发生的事情。这种的不叫编。模型没检索记忆却叽里咕噜瞎说才叫编」
 *
 * ## 〔R97〕一轮＝**一条消息流**（不是两次独立调用，第二段**不再重拼**提示词）
 * ```
 * 一轮起手（system ＋ 消息流都是本轮现造的）：
 *   system:  固定部分（状态／世界／处境／称呼／口径）＋ 判据段 ＋「要不要查记忆？查什么？」
 *   messages: [user 他这句话]
 * ① phase 'first'           ⇒ assistant: {need, queries, why}（结构化请求，R93 形状不变）
 * ② need=true ⇒ 检索 ⇒ **追加一条 message**：role='user'，内容＝R96 的帧／回执原文
 *                          （为什么是 user：`types/llm.ts:LlmRole` 只有 system/user/assistant，没有工具回执
 *                            角色；查回来的东西是**宿主递给她的材料**，与「他这句话」同侧 ⇒ user）
 * ③ phase 'after-retrieval' ⇒ assistant: **台词**、或**又一份请求**
 *    - 是台词 ⇒ 那句就是台词，收尾；
 *    - 又是 `need=true` 的请求 **且** `canRetrieveMore({receiptChars, hops})` ⇒ **回到 ②**（追加新回执、hops+1、再进 ③）；
 *    - 又是请求但回执字数／跳数用尽 ⇒ 追加一条 user＝`RECEIPT_BUDGET_EXHAUSTED`（明说没查），再调一次 ③ 说台词。
 * need=false ⇒ 不追加，直接 ③
 * ```
 * 〔多跳〕上限按**上下文预算**算（不是拍脑袋的跳数）：单轮回执总量 `MAX_RECEIPT_CHARS`＝3000 字，
 * 跳数只防死循环（`MAX_RETRIEVAL_HOPS`＝6）；**每跳最多 3 条查询**（`MAX_RETRIEVAL_REQUESTS`）。
 * **system 两段逐字同一份**（`roundSystemPrompt`）⇒ 第二段是第一条流的延伸，不是新拼的提示词。
 *
 * ## 轮末清洗（所有者口径逐字）
 * 「在单轮对话内，直接保留上下文就好了，角色完成了回答之后再清洗上下文不就完了？」
 * - 这一轮的 `system`／`messages` **轮末整体丢弃**，只把轮档与读数写盘（`RetrievalArchive`）；
 * - **跨轮不携带任何消息**：起手那条 user 由本件用 `userMessage` **现造**（调用方只能给「他这一句话」，
 *   结构上递不进上一轮的任何东西）；本函数无模块级状态。
 *
 * ## 调用次数（一轮 1 + 每次 after-retrieval；多跳时随跳数增加，上限见上）
 * 需要检索 ⇒ ① ② ③（2 次）；模型在 ③ 又给请求 ⇒ 再 ②③（+2 次／跳）；第一段**直接给了台词**
 * （没有 `{…}`、也没要求检索）⇒ 那一句就是台词，**只 1 次调用**、流里没有任何检索条目。
 * `decision:'forced-off'` 是 ④ 的读法口（人为令 `need=false`）：**只调一次模型**，
 * 且 system 逐字＝`fixedPrompt`（与改前同一条路 ⇒ 台词逐位相同）。
 *
 * ## 回执口径（未命中必须诚实）
 * - 命中：条目原文按名次进**追加的那条消息**，并写清命中条数；
 * - 未命中：`没有找到相关记忆（查过：<她的检索词>）`——不许空串、不许「（无）」、不许编；
 * - 工具侧没有「降级成猜」这条路：检索不到就是检索不到（`retrieval-tools.ts:searchMemory` 0 命中 ⇒ `hits: []`）。
 *
 * ## 检索
 * 只走既有实现：`core/retrieval-tools.ts:searchMemory`（内部＝`memory/recall.ts:rankMemories`，六路配分、
 * 名次≤5、**不设门槛、不设条数上限**）。本件**不新造**打分、不新造匹配、不按「最近条目」补位。
 *
 * ## 每跳最多 3 条查询（`MAX_RETRIEVAL_REQUESTS`，所有者口径）
 * 一份请求里超出 ⇒ 不执行，进 `violations`（`kind:'over-limit'`）并留**原文**；调用方照常拿到已执行的命中。
 * 跳与跳之间不累计条数：管住总量的是回执字数（`MAX_RECEIPT_CHARS`）。
 *
 * ## 留档
 * 每轮记一条 `RoundArchiveRecord`（她查了什么、命中／未命中、模型调用次数、违规原文）——
 * `RetrievalArchive` 是唯一出处，`_tmp/r93/archive.md` 读的就是它（不许另一处再拼一份）。
 *
 * ## 纯函数
 * 不读盘、不写盘、不取钟：模型口由 `complete` 注入（`ports/llm.ts` 的 `complete` 形状同构），
 * 记忆由 `memories` 注入。
 */
import { searchMemory, searchMemoryByTime } from './retrieval-tools.js';
import type { MemoryEntry, MemorySearchOptions, RetrievalResult } from './retrieval-tools.js';
import { errorTextOf } from './retrieval-tools.js';
import {
  NO_CONTENT_MARK, hitReceipt, missReceipt, noContentReceipt,
} from './retrieval-round.js';
import type { NoContentCode, NoContentReceipt, RetrievedBlock } from './retrieval-round.js';
import { judgeRulesSection } from './retrieval-judge.js';
// 〔memory-v2·R9-part2〕块键判定与按块开窗同一份口径（`core/memory/recall-window.ts` 是唯一出处）。
import { isBlockKeyOf } from './memory/recall-window.js';
import type { LlmMessage } from '../types/llm.js';
import { createHash } from 'node:crypto';
import { HANDOFF_REQUEST_MARK } from './handoff-request.js';
import { deliverHandoffOf } from './handoff-line.js';

/** 一轮最多几次检索请求（所有者口径：3）。 */
export const MAX_RETRIEVAL_REQUESTS = 3;

/**
 * 〔多跳〕**单轮工具回执总量上限**（所有者 2026-11-25：「单轮回执总量 3000 字」。云端档）。
 * 依据：云端输入预算 6000 字（`app/data/model-limits.json`），日志块 ≈640 字，留 3000 字给工具回执仍有余量；
 * DeepSeek 侧上下文远大于此，真正的约束是延迟与成本。**用尽时明说**，不静默截断（见 `budgetReceiptOf`）。
 */
export const MAX_RECEIPT_CHARS = 3000;

/** 〔多跳〕一轮最多几跳（不设硬上限，由 `MAX_RECEIPT_CHARS` 自然封顶；这里只防死循环）。 */
export const MAX_RETRIEVAL_HOPS = 6;

/**
 * 〔多跳〕**预算用尽的那句回执**（所有者：「用尽明说『预算用完，这一段没查』」）。
 * 只给她看这一句——不假装查过、不静默截断，也不把已经取回的内容丢掉。
 */
export const RECEIPT_BUDGET_EXHAUSTED = '（这一轮查到这里就够了：回执字数已到上限，剩下的这次没查。）';

/** 还能不能再跳一拍：字数没超上限、跳数没到防死循环的上限。 */
export function canRetrieveMore(input: { readonly receiptChars: number; readonly hops: number }): boolean {
  return input.receiptChars < MAX_RECEIPT_CHARS && input.hops < MAX_RETRIEVAL_HOPS;
}

/** 两段的名字（轮档与读数共用这一组字面量）。 */
export const LOOP_PHASES = ['first', 'after-retrieval'] as const;
export type LoopPhase = (typeof LOOP_PHASES)[number];

/** 结构化请求的形态（写进提示词给她看）。 */
export const STRUCTURED_REQUEST_FORM = '{"need": true|false, "queries": ["<关键词>", "..."], "times": ["<11月26日／11月26日·下午／11月24日到11月26日>"], "why": "<为什么查这些>"}';

/** 一条违规（不吞、带原文）。 */
export interface LoopViolation {
  /**
   * `over-limit`＝超出 3 次上限；`bad-request`＝请求不成形；`no-request`＝写了 `{…}` 却不是结构化请求。
   * 〔R97〕**第一段直接给台词**（全文没有 `{`、也没有要求检索）**不算违规**：那就是 `need=false` 的那条路，
   * 那一句就是台词（一轮只一次调用）。
   */
  readonly kind: 'over-limit' | 'bad-request' | 'no-request';
  /** 出问题的那段原文（**原样**，不裁剪）。 */
  readonly raw: string;
  readonly reason: string;
}

/** 模型回的结构化请求（`{need, queries, why, times?}`）。 */
export interface StructuredRequest {
  readonly need: boolean;
  readonly queries: readonly string[];
  readonly why: string;
  /** 〔时间索引〕按时间翻的人话时间（可选；与 `queries` 至少给一个）。执行口见 `searchMemoryByTime`。 */
  readonly times?: readonly string[];
}

/** 解析结果（不抛：坏请求也要留档）。 */
export type RequestParse =
  | { readonly ok: true; readonly request: StructuredRequest }
  /** 〔R96〕`needRequested`＝她从原文里**明确要求过检索**（`need:true`）——坏请求也要据此给回执，不许静默。 */
  | { readonly ok: false; readonly reason: string; readonly found: boolean; readonly needRequested: boolean };

/** 未命中回执（她的检索词原样列出；唯一实现在 `retrieval-round.ts:missReceipt`，本件只做转出）。 */
export { missReceipt };

/**
 * 提示词里的**这一段问句**（「要不要查记忆？查什么？」＋请求形态＋次数上限）。
 * 与 `retrieval-round.ts:retrievalToolsDeclaration` 不重复：那一份讲三个工具怎么用（她说台词的提示词会带），
 * 本段只讲这一轮**先给请求、再说台词**这一步。
 *
 * 〔R97〕它进**本轮唯一的 system**（两段逐字同一份）⇒ 最后两行讲清「同一条流」怎么用：
 * 她给了请求之后，宿主会把回执**接在同一条对话里**（不换提示词），看到回执就直接说台词。
 */
export function retrievalAskSection(): string {
  return [
    '=== 这一轮先决定：要不要查记忆？查什么？ ===',
    '记忆、认知、日记都不会自动出现在你眼前。要不要查由你定，查什么词也由你定。',
    '- 不需要查：直接写你要说的那一句台词（不要附请求、不要解释）。',
    `- 需要查：只输出一行结构化请求（不要写台词）——${STRUCTURED_REQUEST_FORM}`,
    `  一次请求最多 ${String(MAX_RETRIEVAL_REQUESTS)} 条查询（写多了会被拒，并记一条违规）；查询词就是关键词，一行一个字符串。`,
    '  两种翻法可以只用一种：按关键词写 `queries`；按时间写 `times`（「11月26日」「11月26日·下午」「11月24日到11月26日」——一次最多翻一周，最细到一个时段）。两个都给就是先按时间筛、再按关键词找。',
    '  还能**按时段整段翻**：把 `queries` 里的一条写成提示词里那种时段键（例如 `2026-11-29#睡前`）⇒ 返回那一段的原句（不是摘要）。',
    '- 查不到就如实说查不到：工具只会返回命中的原文，没有命中就是没有命中。',
    '- 你给了请求之后，查到的原文（或「查过了、库里没有」的回执）会**接在同一条对话里**给你——',
    '  看到它，还有要查的就再给一份同样格式的请求（预算之内可以连着查几跳）；查够了就直接说你要说的那一句台词。',
    `- 这一轮能给的回执字数有限：看到「${RECEIPT_BUDGET_EXHAUSTED}」这句，就说明没查完——`,
    '  直接说台词，剩下那段如实说这次没查到。',
  ].join('\n');
}

/**
 * 〔R97〕**本轮唯一的 system**＝固定部分（原样）＋ 判据段 ＋ 问句段。
 * 两段（① 结构化请求／③ 台词）逐字用这一份：第二段**不重拼**（重拼那条旧路已删除）。
 *
 * 〔DECISIONS #81〕`handoff` 给了且为真 ⇒ **再多一段**「找人」的写法（通道没接上时不加，提示词逐字＝改前）。
 */
export function roundSystemPrompt(fixedPrompt: string, handoff = false): string {
  return [fixedPrompt, judgeRulesSection(), retrievalAskSection(), ...(handoff ? [handoffAskSection()] : [])].join('\n\n');
}

/**
 * 〔DECISIONS #81〕提示词里的**「找人」那一段**（只在通道接上时进 system）。
 *
 * 为什么必须有它：她的工具表里写着「找人／写 一句话，或者一个位置」，但**字面标记**（`〔找人〕`）
 * 只活在她的台词协议里，不教她她不可能凭空写对——而解不出来的一行只会留在对话里，等于这个功能不存在。
 *
 * 逐条对应 `core/handoff-request.ts` 的解析规则：单独一行、一行一件、绝对路径当位置、不念给用户听。
 */
export function handoffAskSection(): string {
  return [
    '=== 有些事你不自己做：找人 ===',
    '你说的话会直接进到对话里；但有些事不是说话，是去办。',
    `- 要办的事：在你这一轮的输出里**单独放一行**，照下面这个写法抄（方括号是字面的字）：`,
    `  ${HANDOFF_REQUEST_MARK}把这三天对话里出现最多的十个词统计出来`,
    '- 这一行由平台送出去，**不念给用户听**；你可以在同一轮另外留一句「你等一下，我找人帮帮忙」。',
    '- **写法不对就送不出去**（比如写成「找人：…」、或者夹在一句话中间）——那样它只是你对用户说的话。',
    // 〔实测教训 2026-11-29〕她说过「我找人写」但**没写那一行**（used=no）⇒ 用户看到一句承诺、然后什么也没发生。
    // 这一条是给她的硬约束：承诺与动作必须一起出现。
    '- **如果你在台词里说了要去找人**（「我找人」「我去问一下」「让人帮个忙」这类），**同一轮就必须带着那一行**；',
    '  **没有那一行就等于你没找**，用户只会看到你在敷衍。要么写那一行，要么别承诺。',
    `- 要给她看的东西（文件、图片）：那一行写它的**绝对路径**，例如 ${HANDOFF_REQUEST_MARK}D:\\某个\\文件.png（相对路径不算位置，会被当作字处理）。`,
    '- 对方办完，他的话会自己进到这边来（像有人跟你说了一句）；到那时你照常回话。来回几轮都行，还是这一行。',
    '- 不用找人：一个字都不用写它。',
  ].join('\n');
}

/**
 * 〔R97〕**追加给她的那一条消息**（role=`user`）的正文：命中 ⇒ 条目原文按名次（含条数）；未命中 ⇒ 〔R96〕
 * 回执（`block.receipt` 的原文，**必含「没有相关内容」＋原因**；`block` 没带回执时按 `no-hits` 现造，
 * 绝不返回空串）。原文**原样搬入**：不改写、不摘要、不排序（顺序＝检索返回序＝名次）。
 *
 * 它**不再是提示词**：`afterRetrievalPrompt`（把固定部分＋判据再拼一遍当第二段 system）已经删掉〔R97〕——
 * 这一句现在只是同一条消息流里追加的一条 message（`_tmp/r97/messages.md` 有角色与长度）。
 */
export function framesSection(block: RetrievedBlock | null, queries: readonly string[]): string {
  const items = block === null ? [] : block.items;
  if (items.length === 0) {
    // 〔R96〕没有一条「没有内容」的路返回空串：没有回执就现造一条（原因＝检索执行了但没有可用命中）。
    return (block?.receipt ?? noContentReceipt({ code: 'no-hits', reason: '检索执行了但没有可用的命中（不按「最近条目」补位）', queries })).text;
  }
  const lines = [`=== 你查到的记忆原文（帧，共 ${String(items.length)} 条） ===`, '这些是事实。可以照它说，也可以在帧与帧之间推中间——但不许凭空添细节。'];
  // 〔R95〕命中回执＝那句命令 ＋ 帧的原文（唯一实现 `retrieval-round.ts:hitReceipt`）。
  lines.push(hitReceipt(items));
  // 〔R96〕同一轮里**另有**检索词没有内容 ⇒ 逐条点名（命中路径不因此改口，但不许把没查到的那次悄悄吞掉）。
  const empties = block?.empties ?? [];
  if (empties.length > 0) {
    lines.push(`（同一轮另有 ${String(empties.length)} 次检索${NO_CONTENT_MARK}：${empties.map((row) => `「${row.query}」${row.reason}`).join('；')}）`);
  }
  return lines.join('\n');
}

/* ───────────────────────── 结构化请求的解析 ───────────────────────── */

/** 从一段文本里取出**第一个**花括号-balanced 的 JSON 对象（跳过字符串里的括号）。 */
function firstJsonObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start < 0) return null;
  let depth = 0, inString = false, escape = false;
  for (let at = start; at < text.length; at += 1) {
    const ch = text[at] as string;
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === '{') depth += 1;
    else if (ch === '}') { depth -= 1; if (depth === 0) return text.slice(start, at + 1); }
  }
  return null;
}

const bagOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

/**
 * 解析模型给的**结构化请求** `{need, queries, why}`（不是台词）：
 * - `need` 必须是布尔；`why` 必须是字符串（可空）；
 * - `need=true` ⇒ `queries` 必须是非空字符串数组；`need=false` ⇒ `queries` 可缺／空数组；
 * - 不成形 ⇒ `{ok:false, reason}`（带原因，**不猜、不顶默认值**）。
 */
export function parseStructuredRequest(modelText: string): RequestParse {
  const raw = firstJsonObject(modelText.replace(/^```[a-zA-Z]*$/gmu, '').replace(/```/gu, ''));
  if (raw === null) return { ok: false, reason: '没有给出结构化请求（没有找到 {…}）', found: false, needRequested: false };
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch (error) {
    return { ok: false, reason: `结构化请求不是合法 JSON：${error instanceof Error ? error.message : String(error)}`, found: true, needRequested: false };
  }
  const bag = bagOf(parsed);
  if (bag === null) return { ok: false, reason: '结构化请求不是对象', found: true, needRequested: false };
  const need = bag['need'];
  if (typeof need !== 'boolean') return { ok: false, reason: `结构化请求缺 need（布尔），收到 ${JSON.stringify(need ?? null)}`, found: true, needRequested: false };
  const why = bag['why'];
  if (why !== undefined && typeof why !== 'string') return { ok: false, reason: `结构化请求的 why 必须是字符串，收到 ${JSON.stringify(why)}`, found: true, needRequested: need };
  const rawQueries = bag['queries'];
  if (rawQueries !== undefined && !Array.isArray(rawQueries)) return { ok: false, reason: `结构化请求的 queries 必须是字符串数组，收到 ${JSON.stringify(rawQueries)}`, found: true, needRequested: need };
  // 〔时间索引〕`times`：可选，字符串数组（每一条是人话时间）。与 `queries` 至少给一个。
  const rawTimes = bag['times'];
  if (rawTimes !== undefined && !Array.isArray(rawTimes)) return { ok: false, reason: `结构化请求的 times 必须是字符串数组，收到 ${JSON.stringify(rawTimes)}`, found: true, needRequested: need };
  const times: string[] = [];
  for (const item of (rawTimes ?? []) as unknown[]) {
    if (typeof item !== 'string') return { ok: false, reason: `times 里出现了非字符串：${JSON.stringify(item)}`, found: true, needRequested: need };
    const when = item.trim();
    if (when !== '') times.push(when);
  }
  const queries: string[] = [];
  for (const item of (rawQueries ?? []) as unknown[]) {
    if (typeof item !== 'string') return { ok: false, reason: `queries 里出现了非字符串：${JSON.stringify(item)}`, found: true, needRequested: need };
    const query = item.trim();
    if (query !== '') queries.push(query);
  }
  if (need && queries.length === 0 && (rawTimes ?? []).length === 0) return { ok: false, reason: 'need=true 但 queries 与 times 都是空（查什么由你定，但不许空着查）', found: true, needRequested: true };
  return {
    ok: true,
    request: {
      need, queries: need ? queries : [], why: typeof why === 'string' ? why : '',
      // 〔时间索引〕按时间翻：`times` 里每一条是人话时间（「11月26日·下午」），执行下一轮接。
      times: need ? times : [],
    },
  };
}

/* ───────────────────────── 轮档（留档：查了什么、命中／未命中） ───────────────────────── */

/** 轮档里的一条命中（原文原样）。 */
export interface ArchivedHit { readonly id: string; readonly rank: number; readonly text: string }

/** 〔R96〕一次检索请求的**结果类别**（六种「没有内容」＋ `hit` ＋ `over-limit`）——轮档按次记。 */
export type QueryOutcomeCode = NoContentCode | 'hit' | 'over-limit';

/** 〔R96〕「查了什么、结果哪一类」的逐条登记。 */
export interface QueryOutcome {
  readonly query: string;
  readonly code: QueryOutcomeCode;
  readonly hits: number;
  /** 为什么（命中 ⇒ 空串）。 */
  readonly reason: string;
}

/** 一轮的留档（机读；`archive.md` 直接读它，不许另一处再拼一份）。 */
export interface RoundArchiveRecord {
  readonly turn: number;
  readonly mode: 'model' | 'forced-off';
  readonly need: boolean;
  readonly why: string;
  /** 她这轮**真正执行**的检索词（按序）。 */
  readonly queries: readonly string[];
  readonly hits: readonly ArchivedHit[];
  readonly miss: boolean;
  /** 〔R96〕整轮的**结果类别**：`hit`（有命中）／六种无内容之一／`not-requested`（没要求检索）／`degraded`（模型段抛了）。 */
  readonly outcome: QueryOutcomeCode | 'not-requested' | 'degraded';
  /** 〔R96〕逐条检索的类别（六种 code 都在这里留痕）。 */
  readonly outcomes: readonly QueryOutcome[];
  /** 〔R96〕这一轮给她的**完整回执**（没有内容时；命中／没查 ⇒ `null`）。 */
  readonly noContent: NoContentReceipt | null;
  /** 未命中时给她的回执原文；命中时 `null`。 */
  readonly receipt: string | null;
  readonly modelCalls: number;
  readonly retrievalCalls: number;
  readonly phases: readonly LoopPhase[];
  readonly violations: readonly LoopViolation[];
  /** 这一轮送模型的**输入里**有没有检索段（帧／回执——〔R97〕起它进追加的那条消息，不进 system）。 */
  readonly promptHasRetrievalSection: boolean;
  /**
   * 〔R97〕第一段的**形态**：`request`＝给了结构化请求（走 ②／③）；`line`＝直接给了台词（只一次调用）；
   * `forced-off`＝人为令 `need=false`（只一次调用）。
   */
  readonly decisionForm: 'request' | 'line' | 'forced-off';
  /**
   * 〔R97〕这一轮那条流的指纹（system ＋ 每条消息原文；**轮末整体丢弃、不跨轮携带**）。
   * 两轮之间拿它比：第二轮的流里不含第一轮任何内容（`_tmp/r97/clean.md` 读的就是这一栏）。
   */
  readonly stream: StreamFingerprint;
}

/** 〔R97〕一条流的指纹：整份哈希 ＋ 条数 ＋ 字数（`hash` 覆盖 system 与每条消息的角色／内容／顺序）。 */
export interface StreamFingerprint {
  readonly hash: string;
  readonly systemChars: number;
  readonly messages: number;
  readonly chars: number;
}

/**
 * 〔R97〕给一条流取指纹（**唯一实现**）：`system` 原文 ＋ 每条 `role:content`，按顺序拼起来取 sha256。
 * 轮档与 `_tmp/r97/clean.md` 读同一份，不各算一遍。
 */
export function streamFingerprintOf(system: string, messages: readonly LlmMessage[]): StreamFingerprint {
  const joined = [system, ...messages.map((message) => `${message.role}:${message.content}`)].join('\n\u0000\n');
  return {
    hash: createHash('sha256').update(joined, 'utf8').digest('hex'),
    systemChars: [...system].length,
    messages: messages.length,
    chars: [...joined].length,
  };
}

/** 轮档表（只追加；读数与产品读数都读这一份）。 */
export class RetrievalArchive {
  readonly #records: RoundArchiveRecord[] = [];
  record(record: RoundArchiveRecord): RoundArchiveRecord { this.#records.push(record); return record; }
  records(): readonly RoundArchiveRecord[] { return [...this.#records]; }
  /** 最近一轮（没有 ⇒ `null`；不造空记录）。 */
  latest(): RoundArchiveRecord | null { return this.#records.length === 0 ? null : (this.#records[this.#records.length - 1] as RoundArchiveRecord); }
  /** 轮档 → markdown（查了什么／结果哪一类／命中还是未命中，一行一轮的机读列）。 */
  toMarkdown(): string {
    const lines = ['| 轮 | 模式 | 形态 | need | 她查的词 | 结果类别 | 逐条类别 | 命中 | 未命中 | 模型调用 | 检索次数 | 流指纹 | 违规 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
    for (const record of this.#records) {
      const perQuery = record.outcomes.map((row) => `${row.query}=${row.code}${row.hits > 0 ? `(${String(row.hits)})` : ''}`).join('、') || '—';
      lines.push(`| ${String(record.turn)} | ${record.mode} | ${record.decisionForm} | ${String(record.need)} | ${record.queries.join('、') || '（没查）'} | ${record.outcome} | ${perQuery} | ${record.hits.map((hit) => hit.id).join('、') || '—'} | ${record.miss ? '是' : '否'} | ${String(record.modelCalls)} | ${String(record.retrievalCalls)} | ${record.stream.hash.slice(0, 16)}…（${String(record.stream.messages)} 条） | ${record.violations.map((row) => `${row.kind}：${row.reason}`).join('；') || '—'} |`);
    }
    return lines.join('\n');
  }
}

/* ───────────────────────── 循环本体 ───────────────────────── */

/**
 * 一次模型调用的入参：`ports/llm.ts` 的 `complete` 吃 `{system, messages, deadline}`，本件给
 * `phase` ＋ **本轮那份 system** ＋ **到这一刻的整条流**（`messages` 是副本，调用方改不动本件的流）。
 */
export interface LoopModelRequest {
  readonly phase: LoopPhase;
  /** 本轮唯一的 system（`roundSystemPrompt`）：两段逐字同一份。 */
  readonly system: string;
  /** 到这一刻的消息流（第一段＝`[user]`；第二段＝`[user, assistant 请求, user 回执]`／`[user, assistant 请求]`）。 */
  readonly messages: readonly LlmMessage[];
}

/** 模型口：同步返回字符串、或返回 Promise（产品路径的 `llm.complete` 是异步的；两者都收）。 */
export type LoopComplete = (request: LoopModelRequest) => string | Promise<string>;

/** 循环入参。 */
export interface RetrievalLoopInput {
  /**
   * 〔DECISIONS #81〕**找人**的送信通道（门铃；只送不等）。给了 ⇒ 她台词里 `〔找人〕…` 那几行会被送出去，
   * 并从台词里剔掉；没给 ⇒ 不认那几行（当普通台词，不静默丢内容）。
   */
  readonly handoff?: { readonly send: (sessionId: string, content: { readonly text?: string; readonly path?: string }) => Promise<void>; readonly sessionId: string };
  readonly turn: number;
  /** 固定部分（状态／世界／处境／称呼）——**原样**；本件不改写、不裁剪、不补默认值。 */
  readonly fixedPrompt: string;
  /**
   * 〔R97〕**他这句话**（这一轮唯一那条起手 user 消息的正文）。
   * 由本件现造 `[{role:'user', content: userMessage}]` ⇒ 调用方**给不进**上一轮的任何消息（跨轮清洗）。
   * 不给／空 ⇒ 起手没有 user 消息（与改前 `messages: []` 同形）。
   */
  readonly userMessage?: string;
  /** 模型口（一次调用 = 一次 `complete`；可异步——产品路径就是异步的）。 */
  readonly complete: LoopComplete;
  /** 记忆库切片（工具只读它，不读盘）。 */
  readonly memories: readonly MemoryEntry[];
  readonly memoryOptions?: MemorySearchOptions;
  /**
   * `'model'`（默认）＝模型决定；`'forced-off'` ＝人为令 `need=false`（④ 的读法口）：
   * **只调一次模型**，system 逐字＝`fixedPrompt`（无判据段／问句段／检索段 ⇒ 与改前同一条路）。
   */
  readonly decision?: 'model' | 'forced-off';
  /**
   * 〔动作反馈〕**真的去查记忆之前**／**查完回到模型之前**各报一次（`recalling`／`thinking`）。
   * 只在这一轮真执行了查询时才报 `recalling`；不给回调 ⇒ 一个都不报（行为不变）。
   */
  readonly onPhase?: (phase: 'recalling' | 'thinking') => void;
  /**
   * 〔memory-v2·R9-part2〕**按块开窗**的取料口（可选）。
   *
   * 给了 ⇒ 她某条查询**长得像块键**（`2026-11-29#睡前`，就是提示词里那些时段行的写法）时，
   * 走这一支：直接交出那一段的**原句**（不是摘要）；不给 ⇒ 与改前逐字相同（一律按关键词检索）。
   * 只读、纯查询；要不要开这条路是调用方的事（产品现状**没给**，见 `docs/memory-v2-open-questions.md` ②）。
   */
  readonly blockRecall?: (seg: string) => BlockRecallReading | null;
  /**
   * 〔memory-v2·R10〕**插队一句话（steer）**：每次模型调用前取一次排队中的用户原话。
   *
   * 语义照 DSH：**不打断**正在生成的那一次调用；取到的原话作为一条 `{role:'user'}` 消息
   * 推进**同一条流**的下一次调用（＝下一跳）。不给 ⇒ 与改前逐字相同（一条也不插）。
   * 取走即清（`core/steer.ts` 的队列语义），所以同一条不会被注入两次。
   */
  readonly steer?: (max?: number) => readonly string[];
}

/**
 * 〔memory-v2·R9-part2〕块开窗的口径（与 `core/memory/recall-window.ts:RecallWindowReading` 同形，
 * 本件只依赖这几格——不 import 那个模块，免得 core 两条链互相拉扯）。
 */
export interface BlockRecallReading {
  /** 交出来的原句（`ref`＝引用键，`text`＝原文）。 */
  readonly entries: readonly { readonly ref: string; readonly text: string }[];
  /** 这一段交出去的字数。 */
  readonly chars: number;
  /** 排序依据（`score`＝库里有分；`time`＝没有分、按时间新→旧）。 */
  readonly orderedBy: 'score' | 'time';
  /** 缺口（读不到的原因，只作读数）。 */
  readonly gaps: readonly string[];
}

/** 循环产物（台词＋本轮全部读数）。 */
export interface RetrievalLoopResult {
  /** 〔DECISIONS #81〕这一轮真的送出去几条「找人」请求（0 ＝ 没找）。 */
  readonly handoffSent: number;
  /** 送失败／她那行解不出来时的原因（`null` ＝ 没有问题）。 */
  readonly handoffGap: string | null;
  readonly line: string;
  readonly need: boolean;
  readonly why: string;
  /** 模型调用次数（真实次数：1 ＋ 每次 `after-retrieval`；第一段直答／`forced-off` ⇒ 1）。 */
  readonly modelCalls: number;
  readonly retrievalCalls: number;
  /** 这一轮**真正执行**的检索词／时间（跨跳按序累积）。 */
  readonly requests: readonly string[];
  readonly block: RetrievedBlock | null;
  readonly violations: readonly LoopViolation[];
  readonly phases: readonly LoopPhase[];
  /** 每次送模型的输入（原样：system ＋ 当时的整条流；读数核「第二段看得见第一段」）。 */
  readonly prompts: readonly LoopModelRequest[];
  /** 〔R97〕第一段的形态（`request`／`line`／`forced-off`）。 */
  readonly decisionForm: 'request' | 'line' | 'forced-off';
  /** 〔R97〕台词是不是第一段那一句（`true` ⇒ 一轮只一次调用，流里没有检索条目）。 */
  readonly lineFromFirst: boolean;
  /** 〔R97〕本轮 system 原文（两段同一份）。 */
  readonly system: string;
  /** 〔R97〕轮末这条流（system 之外的全部消息；**不跨轮携带**）。 */
  readonly messages: readonly LlmMessage[];
  readonly stream: StreamFingerprint;
  readonly archive: RoundArchiveRecord;
  /**
   * 〔memory-v2·R10〕本轮**真的插进来过**的原话（按注入顺序；没插 ⇒ 空数组）。
   * 这些是**用户原话**，原样作为 `{role:'user'}` 推进了同一条流——不套壳、不加标签。
   */
  readonly steerInjected: readonly string[];
}

/**
 * 〔R96〕把 n 次检索的登记合成 ② 块：
 * - 有命中 ⇒ `items`（原文按名次）＋ 逐条「没有内容」点名（不许把没查到的那次吞掉），`receipt = null`；
 * - 0 命中 ⇒ 完整回执（`noContentReceipt`：必含「没有相关内容」＋原因），`items: []`、`text` ＝回执原文。
 */
function blockOf(queries: readonly string[], hits: readonly ArchivedHit[], empties: readonly NoContentReceipt[]): RetrievedBlock {
  const emptyRows = empties.map((receipt) => ({
    tool: 'memory' as const,
    query: receipt.queries.join('、'),
    reason: receipt.reason,
    code: receipt.code,
    text: receipt.text,
  }));
  if (hits.length === 0) {
    const codes = [...new Set(empties.map((receipt) => receipt.code))];
    const code: NoContentCode = codes.length === 1 ? (codes[0] as NoContentCode) : 'no-hits';
    const reason = empties.length === 0
      ? '检索执行了但没有可用的命中（不按「最近条目」补位）'
      : empties.length === 1
        ? (empties[0] as NoContentReceipt).reason
        : empties.map((receipt) => `「${receipt.queries.join('、')}」${receipt.reason}`).join('；');
    const receipt = noContentReceipt({ code, reason, queries });
    return { items: [], text: receipt.text, empties: emptyRows, receipt };
  }
  const items = hits.map((hit) => ({ id: hit.id, text: hit.text, tool: 'memory' as const, query: queries[0] ?? '' }));
  return { items, text: items.map((item, index) => `${String(index + 1)}. [${item.id}] ${item.text}`).join('\n'), empties: emptyRows, receipt: null };
}

/**
 * 跑一轮检索循环：① 问模型要不要查 → ②（必要时）检索并把回执**追加进同一条流** → ③ 在同一流里说台词。
 * 模型调用 ≤2；检索调用 ≤3（超出记 violation，不执行）。轮末这条流整体丢弃（不跨轮携带）。
 *
 * 〔R94〕**异步**：模型口可以是 `Promise`（产品 `/turn` 的 `llm.complete` 就是异步的）。
 * 〔R97〕**一轮一条流**：`system` 全程一份；第二段拿到的 `messages` 里含第一段的请求与 ② 的回执。
 */
export async function runRetrievalLoop(input: RetrievalLoopInput, archive: RetrievalArchive = new RetrievalArchive()): Promise<RetrievalLoopResult> {
  const violations: LoopViolation[] = [];
  const prompts: LoopModelRequest[] = [];
  const phases: LoopPhase[] = [];
  /** 〔R97〕本轮唯一的 system：两段逐字同一份（第二段不重拼）；〔#81〕通道在 ⇒ 多一段「找人」的写法。 */
  const system = roundSystemPrompt(input.fixedPrompt, input.handoff !== undefined);
  /** 〔R97〕这一轮的流：起手**只用他这一句话现造**（调用方给不进上一轮的任何消息）。 */
  const stream: LlmMessage[] = input.userMessage === undefined || input.userMessage.trim() === ''
    ? []
    : [{ role: 'user', content: input.userMessage }];
  /** 送一次模型：`prompts` 收的是**当时的整条流副本**（轮末整体丢弃，只留指纹进轮档）。 */
  const call = async (phase: LoopPhase, systemPrompt: string): Promise<string> => {
    const messages = Object.freeze([...stream]);
    prompts.push({ phase, system: systemPrompt, messages });
    phases.push(phase);
    return await input.complete({ phase, system: systemPrompt, messages });
  };

  /**
   * 〔DECISIONS #81〕把台词里的 `〔找人〕…` 送出去并把它从那句台词里剔掉（各出口共用，先定稿再送）。
   * 实现在 `core/handoff-line.ts:deliverHandoffOf`（**单一出处**：三条出话路共用同一套规则与上限）。
   */
  const handoffOf = async (text: string): Promise<{ readonly line: string; readonly sent: number; readonly gap: string | null }> => (
    input.handoff === undefined ? { line: text, sent: 0, gap: null } : deliverHandoffOf(input.handoff, text)
  );

  /* ④ 人为令 need=false：只调一次模型，system 逐字＝固定部分（无判据／问句／检索段 ⇒ 与改前同一条路）。 */
  if (input.decision === 'forced-off') {
    const handled = await handoffOf(await call('first', input.fixedPrompt));
    const line = handled.line;
    const record = archive.record({
      turn: input.turn, mode: 'forced-off', need: false, why: '（人为令 need=false：模型没有请求检索）',
      queries: [], hits: [], miss: false, outcome: 'not-requested', outcomes: [], noContent: null, receipt: null,
      modelCalls: 1, retrievalCalls: 0, phases, violations: [], promptHasRetrievalSection: false,
      decisionForm: 'forced-off', stream: streamFingerprintOf(input.fixedPrompt, stream),
    });
    return {
      line, need: false, why: record.why, modelCalls: 1, retrievalCalls: 0, requests: [], block: null,
      violations, phases, prompts, decisionForm: 'forced-off', lineFromFirst: true,
      handoffSent: handled.sent, handoffGap: handled.gap,
      system: input.fixedPrompt, messages: Object.freeze([...stream]), stream: record.stream, archive: record,
      steerInjected: Object.freeze([] as string[]),
    };
  }

  /* ① 第一段：本轮 system（固定部分 ＋ 判据 ＋「要不要查记忆？查什么？」）＋ 起手那句 */
  const decisionText = await call('first', system);
  const parsed = parseStructuredRequest(decisionText);

  /* 〔R97〕第一段**直接给了台词**（全文没有 `{…}`、也没有要求检索）⇒ 那一句就是台词：
     一轮只一次调用，流里只有起手那一条，没有任何检索条目（④ 的读法口之一）。 */
  if (!parsed.ok && !parsed.found) {
    const handled = await handoffOf(decisionText.trim());
    const line = handled.line;
    const record = archive.record({
      turn: input.turn, mode: 'model', need: false,
      why: '（第一段直接给了台词：她没有给结构化请求，也没有要求检索 ⇒ 不查，就这一句）',
      queries: [], hits: [], miss: false, outcome: 'not-requested', outcomes: [], noContent: null, receipt: null,
      modelCalls: 1, retrievalCalls: 0, phases, violations: [], promptHasRetrievalSection: false,
      decisionForm: 'line', stream: streamFingerprintOf(system, [...stream, { role: 'assistant', content: decisionText }]),
    });
    return {
      line, need: false, why: record.why, modelCalls: 1, retrievalCalls: 0, requests: [], block: null,
      violations, phases, prompts, decisionForm: 'line', lineFromFirst: true,
      handoffSent: handled.sent, handoffGap: handled.gap,
      system, messages: Object.freeze([...stream, { role: 'assistant', content: decisionText }]), stream: record.stream, archive: record,
      steerInjected: Object.freeze([] as string[]),
    };
  }

  /* 第一段的回答进流（② 追加回执、③ 说台词都要看得见它）——〔R97〕这就是「她看得见自己刚才的请求」。 */
  stream.push({ role: 'assistant', content: decisionText });

  let request: StructuredRequest;
  /** 〔R96〕她有没有**要求检索**（`need:true`）；坏请求也算——只要原文里明确要求过。 */
  let requested = false;
  /** 〔R96〕坏请求的回执（`need:true` 但查不了 ⇒ 必须回执，不许静默走「没查」那条路）。 */
  let badRequestReceipt: NoContentReceipt | null = null;
  if (parsed.ok) { request = parsed.request; requested = parsed.request.need; }
  else {
    violations.push({ kind: 'no-request', raw: decisionText, reason: parsed.reason });
    // 请求写在 `{…}` 里但不成形 ⇒ 不替她编一个 need：按「她这轮没查」办（可判 ③ 的编造）。
    request = { need: false, queries: [], why: '（模型没有按格式给出请求：宿主不替她决定）' };
    if (parsed.needRequested) {
      // 〔R96〕② 「要求检索但查询词不可执行」：回执照样给（code 由原因归：空词／全停用词 ⇒ query-empty）。
      requested = true;
      badRequestReceipt = noContentReceipt({ code: 'query-empty', reason: `你要求检索，但请求不成形：${parsed.reason}`, queries: [] });
    }
  }

  /* ② 检索执行段（局部函数：**一跳**＝一份请求；`queries` 与 `times` 都真执行，回执并成一份） */
  const executed: string[] = [];
  const hits: ArchivedHit[] = [];
  const outcomes: QueryOutcome[] = [];
  const empties: NoContentReceipt[] = [];

  /** 一跳的登记结果（本跳的条目／类别／回执），合并进整轮读数是调用方的事。 */
  interface HopResult {
    readonly block: RetrievedBlock | null;
    readonly executed: readonly string[];
    readonly hits: readonly ArchivedHit[];
    readonly outcomes: readonly QueryOutcome[];
    readonly empties: readonly NoContentReceipt[];
  }

  /**
   * 执行**一份**请求：`queries` 逐条检索、`times` 逐条按时间翻，结果并成这一跳的**一份回执**。
   * 与改前逐行等价（上限 3 条按**这一份请求**算；同一条记忆一整轮只进回执一次）。
   */
  const executeRequest = (ask: StructuredRequest, fallback: NoContentReceipt | null): HopResult => {
    const hopExecuted: string[] = [];
    const hopHits: ArchivedHit[] = [];
    const hopOutcomes: QueryOutcome[] = [];
    const hopEmpties: NoContentReceipt[] = [];
    /** 同一轮跨跳去重：前几跳给过的那条不再重复进回执。 */
    const already = (id: string): boolean => hits.some((row) => row.id === id) || hopHits.some((row) => row.id === id);
    if (ask.need) {
      // 〔动作反馈〕**真的要查了**才报「在回忆」（不是按时间猜）。
      input.onPhase?.('recalling');
      ask.queries.forEach((query, index) => {
        if (index >= MAX_RETRIEVAL_REQUESTS) {
          violations.push({
            kind: 'over-limit',
            raw: query,
            reason: `检索请求超过上限（一次请求最多 ${String(MAX_RETRIEVAL_REQUESTS)} 条查询）：第 ${String(index + 1)} 条「${query}」被拒，未执行`,
          });
          hopOutcomes.push({ query, code: 'over-limit', hits: 0, reason: `超过一次 ${String(MAX_RETRIEVAL_REQUESTS)} 条上限 ⇒ 未执行（不是「没有相关内容」）` });
          return;
        }
        hopExecuted.push(query);
        // 〔memory-v2·R9-part2〕**块键 ⇒ 按块开窗**（只在调用方给了 `blockRecall` 时生效）：
        // 她按块翻的时候要的是「那一段的原句」，不是关键词打分（§三：分类词＝检索入口）。
        if (typeof input.blockRecall === 'function' && isBlockKeyOf(query)) {
          let reading: BlockRecallReading | null = null;
          try {
            reading = input.blockRecall(query.trim());
          } catch (error) {
            const receipt = noContentReceipt({ code: 'retrieval-error', reason: `按块开窗时抛异常：${errorTextOf(error)}`, queries: [query] });
            hopEmpties.push(receipt);
            hopOutcomes.push({ query, code: receipt.code, hits: 0, reason: receipt.reason });
            return;
          }
          const entries = reading === null ? [] : reading.entries.filter((entry) => typeof entry.text === 'string' && entry.text.trim() !== '');
          if (entries.length === 0) {
            const receipt = noContentReceipt({
              code: 'no-hits',
              reason: reading === null
                ? `这个时段块展开不了（库里没有 ${query.trim()} 的记录）`
                : `这个时段块里没有可用的原句${reading.gaps.length === 0 ? '' : `（缺口 ${String(reading.gaps.length)} 条）`}`,
              queries: [query],
            });
            hopEmpties.push(receipt);
            hopOutcomes.push({ query, code: receipt.code, hits: 0, reason: receipt.reason });
            return;
          }
          let blockAdded = 0;
          for (const entry of entries) {
            if (already(entry.ref)) continue;
            hopHits.push({ id: entry.ref, rank: hits.length + hopHits.length + 1, text: entry.text });
            blockAdded += 1;
          }
          hopOutcomes.push({
            query,
            code: blockAdded === 0 ? 'no-hits' : 'hit',
            hits: blockAdded,
            reason: blockAdded === 0 ? '这一段在前几跳已经给过了' : `按块开窗（排序口径 ${reading?.orderedBy ?? 'time'}；${String(reading?.chars ?? 0)} 字）`,
          });
          return;
        }
        // 〔R96〕④ 检索抛异常／超时也**不许把这一轮变成静默**：接住、判类、写回执。
        let result: RetrievalResult;
        try {
          result = searchMemory(query, input.memories, input.memoryOptions ?? {});
        } catch (error) {
          const receipt = noContentReceipt({ code: 'retrieval-error', reason: `检索执行时抛异常：${errorTextOf(error)}`, queries: [query] });
          hopEmpties.push(receipt);
          hopOutcomes.push({ query, code: receipt.code, hits: 0, reason: receipt.reason });
          return;
        }
        if (result.empty) {
          const receipt = noContentReceipt({
            code: result.code ?? 'no-hits',
            reason: result.emptyReason ?? '（工具未给原因）',
            queries: [query],
          });
          hopEmpties.push(receipt);
          hopOutcomes.push({ query, code: receipt.code, hits: 0, reason: receipt.reason });
          return;
        }
        let added = 0;
        let emptyText = 0;
        for (const hit of result.hits) {
          // 〔R96〕⑥ 命中但正文是空串 ⇒ 不当命中（工具已筛过，这里再兜一层）。
          if (typeof hit.text !== 'string' || hit.text.trim() === '') { emptyText += 1; continue; }
          if (already(hit.id)) continue; // 同一轮同条只记一次（不重复进提示词）
          const rank = typeof hit.meta['rank'] === 'number' ? hit.meta['rank'] : hits.length + hopHits.length + 1;
          hopHits.push({ id: hit.id, rank, text: hit.text });
          added += 1;
        }
        if (added === 0 && emptyText > 0) {
          const receipt = noContentReceipt({ code: 'empty-text', reason: `命中 ${String(emptyText)} 条但条目正文为空串 ⇒ 没有可用的内容`, queries: [query] });
          hopEmpties.push(receipt);
          hopOutcomes.push({ query, code: receipt.code, hits: 0, reason: receipt.reason });
          return;
        }
        hopOutcomes.push({ query, code: added === 0 ? 'no-hits' : 'hit', hits: added, reason: added === 0 ? '检索执行了但 0 条可用命中' : '' });
      });
      // 〔时间索引〕同一份请求里的 `times`：逐条按时间翻，结果并进**同一份**回执（不另开一段）。
      for (const when of ask.times ?? []) {
        if (hopExecuted.length >= MAX_RETRIEVAL_REQUESTS) {
          hopOutcomes.push({ query: when, code: 'over-limit', hits: 0, reason: `超过一次 ${String(MAX_RETRIEVAL_REQUESTS)} 条上限 ⇒ 未执行` });
          continue;
        }
        hopExecuted.push(when);
        const found = searchMemoryByTime(when, input.memories, { now: input.memoryOptions?.now ?? 0 });
        if (found.empty) {
          const receipt = noContentReceipt({ code: found.code ?? 'no-hits', reason: found.emptyReason ?? '（工具未给原因）', queries: [when] });
          hopEmpties.push(receipt);
          hopOutcomes.push({ query: when, code: receipt.code, hits: 0, reason: receipt.reason });
          continue;
        }
        let added = 0;
        for (const hit of found.hits) {
          if (already(hit.id)) continue;
          hopHits.push({ id: hit.id, rank: hits.length + hopHits.length + 1, text: hit.text });
          added += 1;
        }
        hopOutcomes.push({ query: when, code: added === 0 ? 'no-hits' : 'hit', hits: added, reason: added === 0 ? '按时间翻到了但都被同轮去重' : '' });
      }
    }
    const block: RetrievedBlock | null = hopExecuted.length > 0
      ? blockOf(hopExecuted, hopHits, hopEmpties)
      : fallback === null
        ? null
        : { items: [], text: fallback.text, empties: [], receipt: fallback };
    return { block, executed: hopExecuted, hits: hopHits, outcomes: hopOutcomes, empties: hopEmpties };
  };

  /* ②③ 可回跳循环：② 执行 ⇒ 回执追加进流 ⇒ ③ 问模型 */
  /** 〔多跳〕已执行的回跳跳数（第一跳＝第一段那份请求）。 */
  let hops = 0;
  /** 〔多跳〕这一轮**已经追加进流**的回执字数（预算判据 `canRetrieveMore` 吃它）。 */
  let receiptChars = 0;
  /** 这一轮有没有往流里追加过回执（轮档 `promptHasRetrievalSection` 读它）。 */
  let appendedReceipt = false;
  let ask: StructuredRequest = request;
  let fallback: NoContentReceipt | null = badRequestReceipt;
  let line = '';
  /** 〔memory-v2·R10〕本轮插进来的用户原话（按注入顺序）。 */
  const steerInjected: string[] = [];
  /**
   * 每次模型调用前取一次插队消息（DSH 语义：**不打断**在飞的那次调用，进**下一次**调用）。
   * 取不到／没给取料口 ⇒ 什么都不做（与改前逐字相同）。
   */
  const pullSteer = (): void => {
    if (input.steer === undefined) return;
    for (const text of input.steer()) {
      if (typeof text !== 'string' || text.trim() === '') continue;
      stream.push(Object.freeze({ role: 'user' as const, content: text }));
      steerInjected.push(text);
    }
  };
  for (;;) {
    pullSteer();
    const hop = executeRequest(ask, fallback);
    executed.push(...hop.executed);
    hits.push(...hop.hits);
    outcomes.push(...hop.outcomes);
    empties.push(...hop.empties);
    if (ask.need) {
      requested = true;
      hops += 1;
      // 〔动作反馈〕检索走完、回执已进流 ⇒ 回到「在想」（下一段是模型推理）。
      input.onPhase?.('thinking');
    }
    fallback = null;
    if (hop.block !== null) {
      const content = framesSection(hop.block, hop.executed);
      stream.push({ role: 'user', content });
      receiptChars += [...content].length;
      appendedReceipt = true;
    }
    const reply = await call('after-retrieval', system);
    const next = parseStructuredRequest(reply);
    // 不是「还要查」⇒ 这句就是台词（与改前第二段同一读法：原样收下）。
    if (!(next.ok && next.request.need)) { line = reply; break; }
    // 还要查，但回执字数／跳数用尽 ⇒ **明说没查**，再问一次只要台词。
    if (!canRetrieveMore({ receiptChars, hops })) {
      stream.push({ role: 'user', content: RECEIPT_BUDGET_EXHAUSTED });
      receiptChars += [...RECEIPT_BUDGET_EXHAUSTED].length;
      line = await call('after-retrieval', system);
      break;
    }
    // 她又要了一次 ⇒ 这份请求本身也进流（下一段看得见自己刚才的请求），再回 ② 执行它。
    stream.push({ role: 'assistant', content: reply });
    ask = next.request;
  }

  // 〔DECISIONS #81〕她要找人：台词里的 `〔找人〕…` 送出去（只送不等），并把它从台词里剔掉。
  // 送失败**不影响这一轮**：只把原因记进读数（`handoffGap`），台词照旧（剔掉那几行）。
  const handoffMain = await handoffOf(line);
  line = handoffMain.line;
  const handoffSent = handoffMain.sent;
  const handoffGap = handoffMain.gap;

  const block: RetrievedBlock | null = executed.length > 0
    ? blockOf(executed, hits, empties)
    : badRequestReceipt === null
      ? null
      : { items: [], text: badRequestReceipt.text, empties: [], receipt: badRequestReceipt };
  const miss = block !== null && block.items.length === 0;
  const outcome: RoundArchiveRecord['outcome'] = block === null
    ? 'not-requested'
    : block.items.length > 0
      ? 'hit'
      : (block.receipt?.code ?? 'no-hits');

  const modelCalls = prompts.length;
  const record = archive.record({
    turn: input.turn, mode: 'model', need: requested, why: request.why,
    queries: executed, hits, miss, outcome, outcomes,
    noContent: block === null ? null : block.receipt,
    receipt: block === null ? null : (block.receipt === null ? null : block.receipt.text),
    modelCalls, retrievalCalls: executed.length, phases, violations, promptHasRetrievalSection: appendedReceipt,
    decisionForm: 'request', stream: streamFingerprintOf(system, [...stream, { role: 'assistant', content: line }]),
  });
  return {
    line, need: requested, why: request.why, modelCalls, retrievalCalls: executed.length,
    handoffSent, handoffGap,
    requests: executed, block, violations, phases, prompts, decisionForm: 'request', lineFromFirst: false,
    system, messages: Object.freeze([...stream, { role: 'assistant', content: line }]), stream: record.stream, archive: record,
    steerInjected: Object.freeze(steerInjected) as readonly string[],
  };
}



