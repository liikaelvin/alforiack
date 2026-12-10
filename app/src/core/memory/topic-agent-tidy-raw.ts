/**
 * core/memory/topic-agent-tidy-raw.ts —— 落库：原始记录入库（同段重跑 upsert）与摘要引用标记（纯函数）。
 */

import { fail, isRecord } from './topic-agent-shared.js';
import type { TidySentence } from './topic-agent-tidy-data.js';
import { rawRecordsOf, type TidyRawRecord, type TidyRawSentence, type TidyStore } from './topic-agent-tidy-store.js';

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

/** 句号 → 要追加的 summaryId（保序去重）＋找不到的句号＋这次涉及的句号；形状错一律抛。 */
function rawReferenceMarksOf(
  existing: TidyRawRecord,
  references: readonly { readonly summaryId: string; readonly sentences: readonly number[] }[],
): { marks: Map<number, string[]>; missing: number[]; touched: Set<number> } {
  /** 句号 → 要追加的 summaryId 列表（保序、去重）。 */
  const marks = new Map<number, string[]>();
  const missing: number[] = [];
  const touched = new Set<number>();
  const known = new Set(existing.sentences.map((sentence) => sentence.idx));
  for (const [index, reference] of references.entries()) {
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
  return { marks, missing, touched };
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
  const { marks, missing, touched } = rawReferenceMarksOf(existing, input.references);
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
