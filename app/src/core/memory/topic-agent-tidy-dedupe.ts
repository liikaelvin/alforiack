/**
 * core/memory/topic-agent-tidy-dedupe.ts —— 落库去重：条目身份键、追加即定稿的跳过与漂移计数（纯函数）。
 */

import { fail, isRecord } from './topic-agent-shared.js';
import { tooGenericPoolOf, type TidyGenericItem, type TidyPegEntry, type TidyStore, type TidyUnpeggedItem } from './topic-agent-tidy-store.js';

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

export interface MutableDedupe {
  appended: number;
  skippedExisting: number;
  skippedIdentical: number;
  summaryDrift: number;
  pegDrift: number;
  tiesDrift: number;
  events: TidyDedupeEvent[];
}

export function newDedupe(): MutableDedupe {
  return { appended: 0, skippedExisting: 0, skippedIdentical: 0, summaryDrift: 0, pegDrift: 0, tiesDrift: 0, events: [] };
}

export function freezeDedupe(acc: MutableDedupe): TidyDedupeReading {
  return Object.freeze({
    appended: acc.appended,
    skippedExisting: acc.skippedExisting,
    skippedIdentical: acc.skippedIdentical,
    drift: Object.freeze({ summaryDrift: acc.summaryDrift, pegDrift: acc.pegDrift, tiesDrift: acc.tiesDrift }),
    events: Object.freeze(acc.events.map((event) => Object.freeze({ ...event }))),
  });
}

/** 桩条目的可变副本（落库时逐段改写；返回前再冻结）。 */
export interface MutablePegNode {
  peg: string;
  topic: string;
  entries: TidyPegEntry[];
}

/** 太泛池条目的身份键（`sentences` 非空时与桩条目同键；否则退回句群键 `segmentId#群<groupKey>`）。 */
export function genericIdentityOf(item: TidyGenericItem): string {
  return tidyEntryIdentityOf({ segmentId: item.segmentId, sentences: item.sentences, groupKey: item.groupKey });
}

/** 库里读出来的旧条目（**只用于比对漂移与判「身份已存在」，一律不写回**）。 */
export interface StoredEntryHit {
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
export function findStoredEntry(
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
export function noteSkippedExisting(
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
