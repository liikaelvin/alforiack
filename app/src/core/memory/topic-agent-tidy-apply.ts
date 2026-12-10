/**
 * core/memory/topic-agent-tidy-apply.ts —— 落库：整理结果并进库（桩／未成条池）与太泛池落库（纯函数，含去重读数）。
 */

import { fail, isRecord } from './topic-agent-shared.js';
import { TIDY_V19_UNPEGGED_TTL_MS, type TidyPegTable } from './topic-agent-tidy-data.js';
import { findStoredEntry, freezeDedupe, genericIdentityOf, newDedupe, noteSkippedExisting, tidyEntryIdentityOf, type MutablePegNode, type TidyDedupeReading } from './topic-agent-tidy-dedupe.js';
import { rawRecordsOf, tooGenericPoolOf, type TidyGenericItem, type TidyPegEntry, type TidyPegNode, type TidyStore, type TidyUnpeggedItem } from './topic-agent-tidy-store.js';
import type { TidySegmentResult } from './topic-agent-tidy-segment-types.js';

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