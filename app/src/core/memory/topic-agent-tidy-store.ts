/**
 * core/memory/topic-agent-tidy-store.ts —— 落库形状：v19 库（桩结点／未成条池／太泛池／原始记录／块链）与两个只读取料口。
 */

import { fail, isRecord } from './topic-agent-shared.js';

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