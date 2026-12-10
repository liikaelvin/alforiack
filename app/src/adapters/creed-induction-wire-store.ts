/**
 * adapters/creed-induction-wire-store.ts —— 取料与库内小件：读数追加、桩结点／段落／问句、底色区间、成长字段。
 */

import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import { creedOf, emptyCreedPool, type CreedPool, type CreedRecord } from '../core/memory/creed-store.js';
import type { ElectFact } from '../core/memory/creed-elect.js';
import type { OmenEntry } from '../core/memory/omen.js';
import { entryIdOf } from '../core/memory/topic-store.js';
import { loadTidyPegTable, rawRecordsOf, type TidyPegNode, type TidyStore } from '../core/memory/topic-agent.js';
import { PARAM_RANGE_BANDS } from '../core/compile/param-ranges.js';
import { AFFECTION_DIMENSIONS } from '../core/numeric/affection-impact.js';

function fail(message: string): never {
  throw new Error(`[creed-induction] ${message}`);
}
/** 追加一行读数（目录缺 ⇒ 建；写失败抛）。 */
export function appendReading(reading: Record<string, unknown>, file: string): void {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(reading)}\n`, 'utf8');
}

/** 库里的一个桩结点（没有 ⇒ `null`）。 */
function pegNodeOf(store: TidyStore, peg: string): TidyPegNode | null {
  return store.pegs.find((node) => node.peg === peg) ?? null;
}

/** 该桩下全部条目 → 选举的事实（`entryId` 用 `entryIdOf` 派生键，与核心集同一公式）。 */
export function factsOfPeg(store: TidyStore, peg: string): readonly ElectFact[] {
  const node = pegNodeOf(store, peg);
  if (node === null) return Object.freeze([] as ElectFact[]);
  return Object.freeze(node.entries.map((entry) => Object.freeze({
    entryId: entryIdOf(peg, entry),
    summary: entry.summary,
    at: entry.at,
  })));
}

/** 该桩下全部段落 → 征兆判定的段落（原句文本从 `store.rawRecords` 按 `segmentId` ＋ 句号取回）。 */
export function omenEntriesOfPeg(store: TidyStore, peg: string): readonly OmenEntry[] {
  const node = pegNodeOf(store, peg);
  if (node === null) return Object.freeze([] as OmenEntry[]);
  const raw = new Map<string, Map<number, string>>();
  for (const record of rawRecordsOf(store)) {
    raw.set(record.segmentId, new Map(record.sentences.map((sentence) => [sentence.idx, sentence.text])));
  }
  return Object.freeze(node.entries.map((entry) => {
    const texts = raw.get(entry.segmentId) ?? new Map<number, string>();
    const sentences = entry.sentences
      .filter((no) => texts.has(no))
      .map((no) => Object.freeze({ no, text: texts.get(no) as string }));
    return Object.freeze({ segmentId: entry.segmentId, summary: entry.summary, sentences: Object.freeze(sentences), at: entry.at });
  }));
}

/** 桩表里该桩的问句（缺 ⇒ 抛：推荐提示词要它、形式约束 ④ 也要它）。 */
export function pegQuestionOf(peg: string): string {
  const table = loadTidyPegTable();
  const row = table.pegs.find((item) => item.id === peg);
  if (row === undefined) fail(`桩表（app/data/motifs.json）里没有这个桩：${JSON.stringify(peg)}`);
  if (typeof row.topic !== 'string' || row.topic === '') fail(`桩「${peg}」没有问句（topic）⇒ 不代拟`);
  return row.topic;
}

/** 底色重算用的逐维区间（`PARAM_RANGE_BANDS` 的感情行；缺行 ⇒ 不夹那一维）。 */
export function affectionRanges(): Readonly<Record<string, readonly [number, number]>> {
  const out: Record<string, readonly [number, number]> = {};
  for (const dim of AFFECTION_DIMENSIONS) {
    const band = PARAM_RANGE_BANDS.find((row) => row.id === dim);
    if (band !== undefined) out[dim] = [band.low, band.high] as const;
  }
  return Object.freeze(out);
}

/** 在信念池里换掉一条（成长评价后要写 `affectionPush`／`growthWhy`；其余字段原样）。 */
export function withGrowthFields(pool: CreedPool, fields: {
  readonly id: string;
  readonly affectionPush: Readonly<Record<string, number>>;
  readonly growthWhy: string;
}): CreedPool {
  const items = pool.items.map((creed) => (creed.id === fields.id
    ? Object.freeze({ ...creed, affectionPush: Object.freeze({ ...fields.affectionPush }), growthWhy: fields.growthWhy })
    : creed));
  return Object.freeze({ ...pool, items: Object.freeze(items) });
}

/** 一条 creed 的支持条目 → 成长评价要的事实摘要（只取该桩下能对上的）。 */
export function growthFactsOf(store: TidyStore, creed: CreedRecord, peg: string): readonly { readonly entryId: string; readonly summary: string }[] {
  const facts = factsOfPeg(store, peg);
  const wanted = new Set([...creed.supports, ...creed.counters]);
  return Object.freeze(facts.filter((fact) => wanted.has(fact.entryId)).map((fact) => Object.freeze({ entryId: fact.entryId, summary: fact.summary })));
}

/** 只读：该桩当前的信念（没有 ⇒ `null`；供入口读数／自检复用）。 */
export function creedAtR60(store: TidyStore, peg: string): CreedRecord | null {
  const pool: CreedPool = (store as TidyStore & { readonly creeds?: CreedPool }).creeds ?? emptyCreedPool();
  return creedOf(pool, peg) ?? null;
}
