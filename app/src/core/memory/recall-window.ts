/**
 * core/memory/recall-window.ts —— 〔memory-v2·R9-part1〕**按块开窗（纯函数，零 I/O）**
 *
 * ## 它是什么
 * 所有者 2026-11-30 定稿（`docs/memory-v2.md`）：
 * - §三：「分类词＝**检索入口**，不是内容摘要」——她看到块头（`2026-11-29 睡前 ｜ memory.tidy`），
 *   想知道「聊了什么」就**按块展开**；
 * - §10.9：「窗口内：块头＋高权词元」；细节靠回忆；
 * - §七-2：「检索展开时按 `score` 取前 12 条、词元 ≤ 120 字」。
 *
 * 本件只做**块内取料＋预算裁剪**这件事（纯函数）；接进检索往返（`retrieval-round.ts`）是下一步。
 *
 * ## 为什么现在就能做（不必等 R5 打分）
 * 库里的条目**现在没有 `score`**（§五 的分值要 `w1/w2/w3`，那三个权重所有者还没给，本件**不发明**）。
 * ⇒ 本件的排序口径分两档，**如实标注是哪一档**：
 * - `orderedBy: 'score'`：条目自带有限 `score` ⇒ 按它从大到小（同分按时间新→旧，再按 ref 定序，**可复现**）；
 * - `orderedBy: 'time'`：一条都没有分 ⇒ 按时间新→旧（同刻按 ref 定序），**不假装有分**。
 *
 * ## 纪律
 * - **不造值**：分没有就是 `null`；原文取不到（`rawRecords` 里没这句）就记 gap 并跳过，不编句子；
 * - **不读盘、不读钟**：库由调用方给（`topic-store-file.ts:readTopicStore`），时刻由入参给；
 * - **块键口径同一份**：时段键一律走 `core/subconscious/daypart.ts:daypartKeyOf`（与提示词日志块同一个函数，
 *   不另写一套）；段→时刻的推导与 `ui-api.ts:buildPromptLogBlock` 同一口径：
 *   先取该段 `rawRecords` 里最早一句的 `t`，没有才退回条目自带的 `at`（整理时刻，毫秒）。
 */

import { daypartKeyOf } from '../subconscious/daypart.js';

/** 统一抛法（同仓风格：前缀标模块；不合形状即抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[memory-recall] ${message}`);
}

/** §七-2：每块进检索展开上限（条数与词元字数，两个都算硬预算）。 */
export const RECALL_WINDOW_MAX_ENTRIES = 12;
export const RECALL_WINDOW_MAX_CHARS = 120;

/** 块内一条（指向原句的引用 ＋ 桩 ＋ 分值 ＋ 原文）。 */
export interface RecallWindowEntry {
  /** 引用键：`<segmentId>#<句序号>`（与 `topic-store.ts:entryIdOf` 同一支口径）。 */
  readonly ref: string;
  /** 挂的桩（`''` ＝ 未成条／没挂上）。 */
  readonly peg: string;
  /** §五 的**有效分**（＝base ＋ 被想起加分）；库里没有 ⇒ `null`（**不造**）。 */
  readonly score: number | null;
  /** 落桩时的 base 分（块里那个数；没有 ⇒ `null`）。 */
  readonly baseScore?: number | null;
  /** 这条被想起过几次（计数器读数；没给计数器 ⇒ 0）。 */
  readonly recallHits?: number;
  readonly segmentId: string;
  readonly sentenceIdx: number;
  /** 原句原文（来自 `rawRecords`；取不到就不出这一条）。 */
  readonly text: string;
  /** 说话人（`user`／`her`／其它原样）。 */
  readonly speaker: string;
}

/** 一次按块开窗的读数。 */
export interface RecallWindowReading {
  /** 被展开的块键（`YYYY-MM-DD#时段名`）。 */
  readonly seg: string;
  /** 库里有没有这个块（没有 ⇒ `entries: []` ＋ `gaps` 点名，**不编**）。 */
  readonly found: boolean;
  readonly entries: readonly RecallWindowEntry[];
  /** 交出去的词元字数（与预算同一单位：`text.length` 之和）。 */
  readonly chars: number;
  /** 排序依据：`score`（库里有分）／`time`（没有分，按时间新→旧）。 */
  readonly orderedBy: 'score' | 'time';
  /** 被预算裁掉的条数（**如实报**，不静默丢）。 */
  readonly droppedByBudget: number;
  /** 缺口（读不到的原因；全绿 ⇒ 空数组）。 */
  readonly gaps: readonly string[];
}

/** 结构性入参（只读本件用得上的几格；不 import TidyStore 的具体形状，好让自检能传普通对象）。 */
export interface RecallWindowStore {
  readonly pegs: readonly { readonly peg: string; readonly entries: readonly RecallWindowRawEntry[] }[];
  readonly unpegged: { readonly items: readonly RecallWindowRawEntry[] };
  readonly tooGenericPool?: { readonly items: readonly RecallWindowRawEntry[] };
  readonly rawRecords?: readonly { readonly segmentId: string; readonly sentences: readonly RecallWindowSentence[] }[];
}

/** 库里的条目（桩结点条目／未成条池条目／太泛池条目三处同形的那些格）。 */
export interface RecallWindowRawEntry {
  readonly segmentId: string;
  readonly sentences: readonly number[];
  readonly at: number;
  readonly score?: number;
}

/** 原始记录里的一句。 */
export interface RecallWindowSentence {
  readonly idx: number;
  readonly speaker: string;
  readonly text: string;
  readonly t?: number | null;
}

/** 入参。 */
export interface RecallWindowInput {
  readonly store: RecallWindowStore;
  readonly seg: string;
  readonly maxEntries?: number;
  readonly maxChars?: number;
  /** UTC 偏移（时段键用；缺省与 `daypartKeyOf` 同）。 */
  readonly utcOffsetHours?: number;
  /**
   * 〔memory-v2·§五 规则5〕**被想起次数**（`句子级引用键` → 次数；来自 `app/runtime/recall-hits.json`）。
   * 给了 ⇒ 有效分＝base ＋ min(cap, perHit × 次数)；不给 ⇒ 与改前逐字相同（0 次）。
   */
  readonly hitCounts?: Readonly<Record<string, number>>;
  /** 加分口径（`app/data/recall-bonus.json` 的 `perHit`／`cap`）；不给 ⇒ 不算加分（有效分 ＝ base）。 */
  readonly bonus?: { readonly perHit: number; readonly cap: number };
}

/** 时段键形状（`YYYY-MM-DD` 或 `YYYY-MM-DD#时段名`）。 */
const SEG_PATTERN = /^\d{4}-\d{2}-\d{2}(#[^\s#]+)?$/;

/**
 * 〔memory-v2·R9-part2〕**一句话是不是块键**（`2026-11-29#睡前`／`2026-11-29`）。
 *
 * 检索往返要用它分流：她按块翻的时候，`queries` 里的那一条就是块键原文
 * （§三「分类词＝检索入口」——块头行怎么写，她就怎么翻）。
 */
export function isBlockKeyOf(text: string): boolean {
  return typeof text === 'string' && SEG_PATTERN.test(text.trim());
}

/**
 * **按块开窗**：把「这个时段里有哪些条目、原句是什么」取出来，按预算裁到 §七-2 的上限。
 *
 * 取料口径（与 `ui-api.ts:buildPromptLogBlock` 的段→时刻推导**同一份**，不另写一套）：
 * 1. 每段先看 `rawRecords`：该段最早一句的 `t`（epoch 秒）——这是「那段对话发生在什么时候」的一手事实；
 * 2. 该段没有原始记录／句子没带 `t` ⇒ 退回条目自带的 `at`（整理时刻，毫秒 ÷1000）；
 * 3. `daypartKeyOf(那个时刻).key` ＝ 段所属块键；与 `seg` 相等才算这个块的。
 */
export function recallWindowOf(input: RecallWindowInput): RecallWindowReading {
  if (input === null || typeof input !== 'object') fail('入参须为对象');
  const { store, seg } = input;
  if (typeof seg !== 'string' || !SEG_PATTERN.test(seg)) fail(`seg 须为 YYYY-MM-DD 或 YYYY-MM-DD#时段名：${JSON.stringify(seg)}`);
  const maxEntries = input.maxEntries ?? RECALL_WINDOW_MAX_ENTRIES;
  const maxChars = input.maxChars ?? RECALL_WINDOW_MAX_CHARS;
  /** 〔§五 规则5〕被想起次数 ＋ 加分口径（都不给 ⇒ 与改前逐字相同）。 */
  const hitCounts: Readonly<Record<string, number>> = input.hitCounts ?? Object.freeze({});
  const bonus = input.bonus === undefined ? null : Object.freeze({ perHit: input.bonus.perHit, cap: input.bonus.cap });
  if (!Number.isInteger(maxEntries) || maxEntries < 1) fail(`maxEntries 须为 ≥1 的整数：${JSON.stringify(maxEntries)}`);
  if (!Number.isInteger(maxChars) || maxChars < 1) fail(`maxChars 须为 ≥1 的整数：${JSON.stringify(maxChars)}`);
  if (store === null || typeof store !== 'object' || !Array.isArray(store.pegs)) fail('store.pegs 须为数组');
  if (store.unpegged === null || typeof store.unpegged !== 'object' || !Array.isArray(store.unpegged.items)) {
    fail('store.unpegged.items 须为数组');
  }

  const gaps: string[] = [];
  const offset = input.utcOffsetHours;
  const keyOf = (epochSeconds: number): string =>
    (offset === undefined ? daypartKeyOf(epochSeconds) : daypartKeyOf(epochSeconds, offset)).key;

  // ① 段 → 最早一句的时刻（与提示词日志块同一口径）
  const conversationAtOf = new Map<string, number>();
  const sentenceIndex = new Map<string, Map<number, RecallWindowSentence>>();
  for (const record of store.rawRecords ?? []) {
    const index = new Map<number, RecallWindowSentence>();
    for (const sentence of record.sentences ?? []) {
      index.set(sentence.idx, sentence);
      if (typeof sentence.t !== 'number' || !Number.isFinite(sentence.t)) continue;
      const seen = conversationAtOf.get(record.segmentId);
      if (seen === undefined || sentence.t < seen) conversationAtOf.set(record.segmentId, sentence.t);
    }
    sentenceIndex.set(record.segmentId, index);
  }

  // ② 三池同形，一起过一遍，只留落在该块里的条目
  const candidates: { entry: RecallWindowRawEntry; peg: string; order: number }[] = [];
  /**
   * 〔memory-v2·R5／R2 的接线〕**块里的分要喂给开窗**。
   *
   * 分写在**块**里（v7 的 `blocks[].entries[{ref, peg, score, tokens}]`，R2 落库），
   * 条目本体（`pegs[].entries`）上没有 `score` ⇒ 改前这里只读条目上的分、**永远读不到**，
   * 于是「按分取前 12」那条（§七-2）从来没被点亮过（一直 `orderedBy:'time'`）。
   * 现在按**身份键**（`segmentId#句号,…`，与 `topic-store.ts:entryIdOf` 同一个）从块里取分。
   */
  const scoreByRef = new Map<string, number>();
  for (const block of (store as { readonly blocks?: readonly { readonly entries?: readonly { readonly ref?: unknown; readonly score?: unknown }[] }[] }).blocks ?? []) {
    for (const row of block.entries ?? []) {
      if (typeof row.ref !== 'string' || row.ref === '') continue;
      if (typeof row.score !== 'number' || !Number.isFinite(row.score)) continue;
      scoreByRef.set(row.ref, row.score);
    }
  }
  const collect = (entry: RecallWindowRawEntry, peg: string): void => {
    if (entry === null || typeof entry !== 'object') fail(`条目须为对象：${JSON.stringify(entry)}`);
    if (typeof entry.segmentId !== 'string' || entry.segmentId === '') fail(`条目缺 segmentId：${JSON.stringify(entry)}`);
    if (!Array.isArray(entry.sentences)) fail(`条目 sentences 须为数组：${JSON.stringify(entry.sentences)}`);
    const atSeconds = conversationAtOf.get(entry.segmentId) ?? (Number.isFinite(entry.at) ? entry.at / 1000 : null);
    if (atSeconds === null) {
      gaps.push(`${entry.segmentId}：既没有原始记录也没有 at ⇒ 算不出属于哪个块（跳过，不猜）`);
      return;
    }
    if (keyOf(atSeconds) !== seg) return;
    // 〔memory-v2·R5〕条目自己没分 ⇒ 按身份键从块里取（块是分的唯一出处）。
    const fromBlock = scoreByRef.get(`${entry.segmentId}#${entry.sentences.join(',')}`);
    const entryWithScore = fromBlock === undefined || (typeof entry.score === 'number' && Number.isFinite(entry.score))
      ? entry
      : Object.freeze({ ...entry, score: fromBlock });
    candidates.push({ entry: entryWithScore, peg, order: atSeconds });
  };
  for (const node of store.pegs) {
    if (node === null || typeof node !== 'object' || !Array.isArray(node.entries)) {
      fail(`桩结点形状不对：${JSON.stringify(node)}`);
    }
    for (const entry of node.entries) collect(entry, typeof node.peg === 'string' ? node.peg : '');
  }
  for (const entry of store.unpegged.items) collect(entry, '');
  for (const entry of store.tooGenericPool?.items ?? []) collect(entry, '');

  if (candidates.length === 0) {
    return Object.freeze({
      seg,
      found: false,
      entries: Object.freeze([] as RecallWindowEntry[]),
      chars: 0,
      orderedBy: 'time',
      droppedByBudget: 0,
      gaps: Object.freeze([`这个块里没有任何条目（库里没有 ${seg} 的记录；不编）`]) as readonly string[],
    });
  }

  // ③ 摊成「一条句」级（§七-2 的预算按条与字算；同一段多句 ⇒ 多条）
  const flat: { entry: RecallWindowEntry; order: number }[] = [];
  for (const candidate of candidates) {
    const index = sentenceIndex.get(candidate.entry.segmentId);
    candidate.entry.sentences.forEach((sentenceIdx, position) => {
      const sentence = index?.get(sentenceIdx);
      if (sentence === undefined) {
        gaps.push(`${candidate.entry.segmentId}#${String(sentenceIdx)}：原始记录里没有这句 ⇒ 不编原文，跳过`);
        return;
      }
      // 〔2026-12-01 真库实测〕库里有一条句子的原文是**乱码**（`2026-11-26#晚上`，U+FFFD 一片）。
      // 乱码摆进提示词＝她会把错的当真 ⇒ 与「查不到就如实说查不到」同一条纪律：**跳过并记 gap**，不摆、不猜原文。
      if (sentence.text.includes('\uFFFD')) {
        gaps.push(`${candidate.entry.segmentId}#${String(sentenceIdx)}：原文含乱码（U+FFFD）⇒ 不摆进回忆（不把错的当真）；`
          + '修复办法见 docs/memory-v2-open-questions.md ⑨');
        return;
      }
      const rawScore = candidate.entry.score;
      const ref = `${candidate.entry.segmentId}#${String(sentenceIdx)}`;
      /**
       * 〔memory-v2·§五 规则5〕**「命中算一次被想起加分」**：有效分 = base ＋ min(cap, perHit × 次数)。
       * 块里的分是 base（不可改）；命中次数由调用方从计数器读进来（本件不碰 I/O）。
       * 没给计数器 ⇒ 与改前逐字相同（0 次 ⇒ 有效分 ＝ base）。
       */
      const hits = hitCounts[ref] ?? 0;
      const baseScore = typeof rawScore === 'number' && Number.isFinite(rawScore) ? rawScore : null;
      const effective = baseScore === null || bonus === null
        ? baseScore
        : Math.min(1, baseScore + Math.min(bonus.cap, bonus.perHit * hits));
      flat.push({
        entry: Object.freeze({
          ref,
          peg: candidate.peg,
          score: typeof effective === 'number' && Number.isFinite(effective) ? effective : null,
          baseScore,
          recallHits: hits,
          segmentId: candidate.entry.segmentId,
          sentenceIdx,
          text: sentence.text,
          speaker: typeof sentence.speaker === 'string' ? sentence.speaker : '',
        }),
        order: candidate.order + position / 1000,
      });
    });
  }

  const hasScore = flat.every((item) => item.entry.score !== null) && flat.length > 0;
  const orderedBy: 'score' | 'time' = hasScore ? 'score' : 'time';
  const sorted = [...flat].sort((a, b) => {
    if (hasScore) {
      const left = a.entry.score ?? 0;
      const right = b.entry.score ?? 0;
      if (left !== right) return right - left;
    }
    if (a.order !== b.order) return b.order - a.order;
    return a.entry.ref < b.entry.ref ? -1 : a.entry.ref > b.entry.ref ? 1 : 0;
  });

  const kept: RecallWindowEntry[] = [];
  let chars = 0;
  for (const item of sorted) {
    if (kept.length >= maxEntries) break;
    const next = chars + item.entry.text.length;
    if (next > maxChars) continue; // 超字数的跳过、继续找短的（不整段放弃）
    kept.push(item.entry);
    chars = next;
  }

  return Object.freeze({
    seg,
    found: kept.length > 0,
    entries: Object.freeze(kept),
    chars,
    orderedBy,
    droppedByBudget: flat.length - kept.length,
    gaps: Object.freeze(gaps) as readonly string[],
  });
}

/** 把一次开窗排成给提示词用的几行（§10.9「细节靠回忆」；不造句子，只摆原文。）。 */
export function recallWindowLinesOf(reading: RecallWindowReading): readonly string[] {
  if (!reading.found) return Object.freeze([`（${reading.seg} 里什么都没找到）`]);
  return Object.freeze(reading.entries.map((entry) => {
    const who = entry.speaker === 'user' ? '你' : entry.speaker === 'her' ? '蓝安安' : entry.speaker;
    const peg = entry.peg === '' ? '未挂桩' : entry.peg;
    return `${who}：${entry.text}（${peg}）`;
  }));
}
