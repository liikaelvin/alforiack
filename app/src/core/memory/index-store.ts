/**
 * core/memory/index-store.ts —— 〔memory-v2 覆盖版·§1 Index〕**可变索引（纯函数，零 I/O）**
 *
 * ## 它是什么
 * 设计 `docs/memory-v2.md` §1 逐字：
 * > **不可改的只有区块内容。** 挂桩、情绪、主动标记、回忆次数、链引用都放索引／账本，按 `ref` 指回区块——
 * > 这是「合并不改变区块内容」和「只追加」的前提。
 *
 * 索引件（`app/data/memory-index.json` 指路，运行时 `app/runtime/memory-index.json`）：
 * ```jsonc
 * {
 *   "kind": "memory-index",
 *   "version": "memory-index/v1",
 *   "entries": [{
 *     "ref": "raw#2026-11-29#睡前#3",     // 指向块里的一条条目（块的 entries[].ref）
 *     "pegs": ["F01-P1"],                  // R3 挂桩（整理写；块里**没有**这个字段）
 *     "emotion": 0.62,                     // R12 情绪：增加单条目权重（排序／展示）
 *     "marks": ["like"],                   // R11 主动标记（只影响展示与遗忘）
 *     "recallCount": 2,                    // R13 回忆**次数**（旧「被想起加分」作废，次数保留供 R5）
 *     "chainRefs": [{ "blockId": "blk:…", "seg": "2026-11-29#睡前", "at": 1796000000 }]
 *   }]
 * }
 * ```
 *
 * ## 三条纪律
 * 1. **本件只动索引，不动块**：所有写函数都返回**新的索引**，签名里根本没有块（`memoryBlock`）；
 *    块哈希前后相同由 `app/scripts/check-memory-pack.mjs` 的断言证明（不是靠「我没写」这句自述）。
 * 2. **缺省即空值**：索引里没有某条 `ref` ⇒ `indexEntryOf` 给 `{pegs:[], emotion:0, marks:[], recallCount:0, chainRefs:[]}`
 *    （「没有挂桩／没过情绪／没被回忆」是事实，不是编造）；写函数只在真要记一笔时才建这条记录。
 * 3. **不兜底**：不合形状一律抛（`[memory-index]` 前缀），不修不补；同一 `ref` 出现两条 ⇒ 抛（两份真相）。
 *
 * ## I/O 在哪
 * 读写在 `app/src/adapters/memory-index-file.ts`（路径来自 `app/data/memory-index.json`）。
 * 本件不 import `node:fs`。
 */

/** 索引件的 kind（与 version 一起作双重指纹）。 */
export const MEMORY_INDEX_KIND = 'memory-index';

/** 磁盘形状的版本号（改形状必须改它；不静默兼容旧形状）。 */
export const MEMORY_INDEX_VERSION = 'memory-index/v1';

/** 主动标记（§1「主动标记」；R11 Like／Dislike 只影响展示与遗忘）。 */
export const MEMORY_INDEX_MARKS = Object.freeze(['like', 'dislike'] as const);

/** 主动标记联合。 */
export type MemoryIndexMark = (typeof MEMORY_INDEX_MARKS)[number];

/** 一级链引用：这条 `ref` 被块 `blockId` 装着（「按 ref 指回块」的门牌号）。 */
export interface MemoryChainRef {
  /** 块 id（`blockchain.ts:blockIdOfHash` 派生；空串 ⇒ 抛）。 */
  readonly blockId: string;
  /** 块时段键（`YYYY-MM-DD` 或 `YYYY-MM-DD#时段名`）。 */
  readonly seg: string;
  /** 这一笔链引用的时刻（epoch 秒）。 */
  readonly at: number;
}

/** 一条条目的可变索引（按 `ref` 指回块里的条目）。 */
export interface MemoryIndexEntry {
  readonly ref: string;
  /** R3 挂桩：条目挂在哪些桩上（整理写；空数组＝未挂桩）。 */
  readonly pegs: readonly string[];
  /** R12 情绪：单条目权重（0..1；0＝没有情绪加成）。 */
  readonly emotion: number;
  /** R11 主动标记（like／dislike；空数组＝没打过标）。 */
  readonly marks: readonly MemoryIndexMark[];
  /** R13 回忆次数（≥0 的整数；旧「被想起加分」已作废，次数留着供信念合成）。 */
  readonly recallCount: number;
  /** 链引用（这条 ref 被哪些块装着；再记忆／合并后可以多于一条）。 */
  readonly chainRefs: readonly MemoryChainRef[];
}

/** 整份索引。 */
export interface MemoryIndex {
  readonly kind: typeof MEMORY_INDEX_KIND;
  readonly version: string;
  readonly entries: readonly MemoryIndexEntry[];
}

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[memory-index] ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 时段键的形状（与 `blockchain.ts` 同一份）。 */
const SEG_PATTERN = /^\d{4}-\d{2}-\d{2}(#[^\s#]+)?$/;

/** 空索引（旧文件缺失时的落点：没有可变数据＝空表，不是编造）。 */
export function emptyMemoryIndex(): MemoryIndex {
  return Object.freeze({
    kind: MEMORY_INDEX_KIND,
    version: MEMORY_INDEX_VERSION,
    entries: Object.freeze([] as MemoryIndexEntry[]),
  });
}

/** 空的一条索引（`indexEntryOf` 的缺省值）。 */
export function emptyMemoryIndexEntry(ref: string): MemoryIndexEntry {
  return Object.freeze({
    ref: requireRef(ref),
    pegs: Object.freeze([] as string[]),
    emotion: 0,
    marks: Object.freeze([] as MemoryIndexMark[]),
    recallCount: 0,
    chainRefs: Object.freeze([] as MemoryChainRef[]),
  });
}

function requireRef(ref: unknown): string {
  if (typeof ref !== 'string' || ref.trim() === '') fail(`ref 须为非空串：${JSON.stringify(ref)}`);
  return ref;
}

// ─────────────────────────────────────────────────────────────────────────────
// 读：按 ref 取一条（缺省即空值）
// ─────────────────────────────────────────────────────────────────────────────

/** 索引里这条 `ref` 的现值（没有 ⇒ 空值；不写盘、不改索引）。 */
export function indexEntryOf(index: MemoryIndex, ref: string): MemoryIndexEntry {
  const key = requireRef(ref);
  for (const entry of entriesOf(index)) if (entry.ref === key) return entry;
  return emptyMemoryIndexEntry(key);
}

/** 索引里的全部条目（形状校验一次，返回冻结副本）。 */
export function entriesOf(index: MemoryIndex): readonly MemoryIndexEntry[] {
  if (!isRecord(index)) fail(`索引须为对象：${JSON.stringify(index)}`);
  if (!Array.isArray(index.entries)) fail(`索引缺 entries 数组：${JSON.stringify(index.entries)}`);
  return index.entries;
}

/** 有没有这条 `ref`（写函数靠它决定「改一条」还是「接一条」）。 */
function hasEntryOf(index: MemoryIndex, ref: string): boolean {
  return entriesOf(index).some((entry) => entry.ref === ref);
}

/** 用 `next` 替换／追加同 `ref` 的那一条（其它条目原样、顺序不变）。 */
function withEntryOf(index: MemoryIndex, next: MemoryIndexEntry): MemoryIndex {
  const entries = entriesOf(index);
  const at = entries.findIndex((entry) => entry.ref === next.ref);
  const merged = at < 0
    ? [...entries, Object.freeze(next)]
    : entries.map((entry, position) => (position === at ? Object.freeze(next) : entry));
  return Object.freeze({
    kind: MEMORY_INDEX_KIND,
    version: MEMORY_INDEX_VERSION,
    entries: Object.freeze(merged) as readonly MemoryIndexEntry[],
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 写：挂桩／情绪／标记／次数／链引用（每次都返回新索引；签名里没有块）
// ─────────────────────────────────────────────────────────────────────────────

/** R3 挂桩：把 `peg` 记到 `ref` 上（已在 ⇒ 原样一条，不重复）。 */
export function withPegOf(index: MemoryIndex, ref: string, peg: string): MemoryIndex {
  if (typeof peg !== 'string' || peg.trim() === '') fail(`peg 须为非空串：${JSON.stringify(peg)}`);
  const current = indexEntryOf(index, ref);
  if (current.pegs.includes(peg)) return index;
  return withEntryOf(index, Object.freeze({ ...current, pegs: Object.freeze([...current.pegs, peg]) }));
}

/** R12 情绪：设这条 `ref` 的情绪权重（0..1；越界 ⇒ 抛，不夹取）。 */
export function withEmotionOf(index: MemoryIndex, ref: string, emotion: number): MemoryIndex {
  if (typeof emotion !== 'number' || !Number.isFinite(emotion) || emotion < 0 || emotion > 1) {
    fail(`情绪权重须为 0..1 的有限数：${JSON.stringify(emotion)}`);
  }
  const current = indexEntryOf(index, ref);
  return withEntryOf(index, Object.freeze({ ...current, emotion }));
}

/** R11 主动标记：给这条 `ref` 加一个标记（已在 ⇒ 原样一条）。 */
export function withMarkOf(index: MemoryIndex, ref: string, mark: MemoryIndexMark): MemoryIndex {
  if (!(MEMORY_INDEX_MARKS as readonly string[]).includes(mark)) {
    fail(`标记须是 ${MEMORY_INDEX_MARKS.join('｜')} 之一：${JSON.stringify(mark)}`);
  }
  const current = indexEntryOf(index, ref);
  if (current.marks.includes(mark)) return index;
  return withEntryOf(index, Object.freeze({ ...current, marks: Object.freeze([...current.marks, mark]) }));
}

/** R13 回忆：**次数＋1**（只记次数，不加分；加分口径已作废）。 */
export function withRecallHitOf(index: MemoryIndex, ref: string): MemoryIndex {
  const current = indexEntryOf(index, ref);
  return withEntryOf(index, Object.freeze({ ...current, recallCount: current.recallCount + 1 }));
}

/** 链引用：记下这条 `ref` 被哪一块装着（同一块 id 不重复记）。 */
export function withChainRefOf(index: MemoryIndex, ref: string, chainRef: MemoryChainRef): MemoryIndex {
  const shaped = chainRefOf(chainRef);
  const current = indexEntryOf(index, ref);
  if (current.chainRefs.some((seen) => seen.blockId === shaped.blockId)) return index;
  return withEntryOf(index, Object.freeze({ ...current, chainRefs: Object.freeze([...current.chainRefs, shaped]) }));
}

/** 一条链引用的形状校验（返回冻结副本）。 */
export function chainRefOf(raw: MemoryChainRef): MemoryChainRef {
  if (!isRecord(raw)) fail(`链引用须为对象：${JSON.stringify(raw)}`);
  if (typeof raw.blockId !== 'string' || raw.blockId.trim() === '') fail(`链引用缺 blockId：${JSON.stringify(raw)}`);
  if (typeof raw.seg !== 'string' || !SEG_PATTERN.test(raw.seg)) fail(`链引用的 seg 不合形状：${JSON.stringify(raw.seg)}`);
  if (typeof raw.at !== 'number' || !Number.isFinite(raw.at)) fail(`链引用缺 at（有限数）：${JSON.stringify(raw.at)}`);
  return Object.freeze({ blockId: raw.blockId, seg: raw.seg, at: raw.at });
}

// ─────────────────────────────────────────────────────────────────────────────
// 磁盘形状（往返；坏文件不静默修）
// ─────────────────────────────────────────────────────────────────────────────

/** 一条索引的读盘校验（逐字段点名；返回冻结副本）。 */
function readEntryOf(raw: unknown, path: string, source: string): MemoryIndexEntry {
  if (!isRecord(raw)) fail(`字段须为对象：${path}（${source}）`);
  const ref = requireRef(raw.ref);
  if (!Array.isArray(raw.pegs)) fail(`字段缺或非数组：${path}.pegs（${source}）`);
  const pegs: string[] = [];
  raw.pegs.forEach((peg, position) => {
    if (typeof peg !== 'string' || peg.trim() === '') fail(`字段须为非空串：${path}.pegs[${String(position)}]（${source}）`);
    if (pegs.includes(peg)) fail(`同一桩出现两次：${path}.pegs[${String(position)}]＝${JSON.stringify(peg)}（${source}）`);
    pegs.push(peg);
  });
  const emotion = raw.emotion;
  if (typeof emotion !== 'number' || !Number.isFinite(emotion) || emotion < 0 || emotion > 1) {
    fail(`字段须为 0..1 的有限数：${path}.emotion＝${JSON.stringify(emotion)}（${source}）`);
  }
  if (!Array.isArray(raw.marks)) fail(`字段缺或非数组：${path}.marks（${source}）`);
  const marks: MemoryIndexMark[] = [];
  raw.marks.forEach((mark, position) => {
    if (!(MEMORY_INDEX_MARKS as readonly string[]).includes(mark as string)) {
      fail(`字段须是 ${MEMORY_INDEX_MARKS.join('｜')} 之一：${path}.marks[${String(position)}]＝${JSON.stringify(mark)}（${source}）`);
    }
    if (marks.includes(mark as MemoryIndexMark)) fail(`同一标记出现两次：${path}.marks[${String(position)}]（${source}）`);
    marks.push(mark as MemoryIndexMark);
  });
  const recallCount = raw.recallCount;
  if (typeof recallCount !== 'number' || !Number.isInteger(recallCount) || recallCount < 0) {
    fail(`字段须为 ≥0 的整数：${path}.recallCount＝${JSON.stringify(recallCount)}（${source}）`);
  }
  if (!Array.isArray(raw.chainRefs)) fail(`字段缺或非数组：${path}.chainRefs（${source}）`);
  const chainRefs: MemoryChainRef[] = [];
  raw.chainRefs.forEach((chainRef, position) => {
    const shaped = chainRefOf(chainRef as MemoryChainRef);
    if (chainRefs.some((seen) => seen.blockId === shaped.blockId)) {
      fail(`同一块 id 的链引用出现两次：${path}.chainRefs[${String(position)}]（${source}）`);
    }
    chainRefs.push(shaped);
  });
  return Object.freeze({
    ref,
    pegs: Object.freeze(pegs) as readonly string[],
    emotion,
    marks: Object.freeze(marks) as readonly MemoryIndexMark[],
    recallCount,
    chainRefs: Object.freeze(chainRefs) as readonly MemoryChainRef[],
  });
}

/** **索引 → 磁盘形状**（纯函数）：字段逐项抄，不排序、不去重、不补默认值。 */
export function memoryIndexToDiskShape(index: MemoryIndex): MemoryIndex {
  const entries = entriesOf(index).map((entry, position) => readEntryOf(entry, `entries[${String(position)}]`, 'toDiskShape'));
  return Object.freeze({
    kind: MEMORY_INDEX_KIND,
    version: MEMORY_INDEX_VERSION,
    entries: Object.freeze(entries) as readonly MemoryIndexEntry[],
  });
}

/**
 * **磁盘形状 → 索引**（纯函数；校验只抛不修）。
 * `kind` 不符／版本不符／字段缺 ⇒ 抛，并在消息里给恢复建议（**不清空、不覆盖原文件**）。
 */
export function fromMemoryIndexDiskShape(raw: unknown, source: string = 'app/runtime/memory-index.json'): MemoryIndex {
  if (!isRecord(raw)) fail(`磁盘内容须为对象（${source}）：${JSON.stringify(raw)}`);
  if (raw.kind !== MEMORY_INDEX_KIND) {
    fail(`kind 不符（${source} 的 kind＝${JSON.stringify(raw.kind)}，本代码只认 '${MEMORY_INDEX_KIND}'）⇒ 这不是索引文件；未清空、未覆盖。`);
  }
  if (raw.version !== MEMORY_INDEX_VERSION) {
    fail(`版本不符（${source} 的 version＝${JSON.stringify(raw.version)}，本代码只认 '${MEMORY_INDEX_VERSION}'）`
      + `——旧索引不迁移、不兼容读取（docs/plan-memory-v2-override.md §二）；原文件未清空、未覆盖。`
      + `恢复建议：备份后删除该文件，让程序从空索引重建。`);
  }
  if (!Array.isArray(raw.entries)) fail(`字段缺或非数组：entries（${source}）`);
  const entries: MemoryIndexEntry[] = [];
  const seenRefs = new Set<string>();
  raw.entries.forEach((entry, position) => {
    const path = `entries[${String(position)}]`;
    const shaped = readEntryOf(entry, path, source);
    if (seenRefs.has(shaped.ref)) fail(`同一 ref 出现两条索引：${path}.ref＝${JSON.stringify(shaped.ref)}（两份真相，${source}）`);
    seenRefs.add(shaped.ref);
    entries.push(shaped);
  });
  return Object.freeze({
    kind: MEMORY_INDEX_KIND,
    version: MEMORY_INDEX_VERSION,
    entries: Object.freeze(entries) as readonly MemoryIndexEntry[],
  });
}

/** 索引里挂过桩的条目数（读数用；不是判定）。 */
export function peggedCountOf(index: MemoryIndex): number {
  return entriesOf(index).filter((entry) => entry.pegs.length > 0).length;
}

/** 索引里被回忆过的条目数（读数用）。 */
export function recalledCountOf(index: MemoryIndex): number {
  return entriesOf(index).filter((entry) => entry.recallCount > 0).length;
}

/** 索引总条数（读数用）。 */
export function entryCountOf(index: MemoryIndex): number {
  return entriesOf(index).length;
}

/** 索引里有没有这条 ref（导出给自检用；内部实现是 `hasEntryOf`）。 */
export function hasEntry(index: MemoryIndex, ref: string): boolean {
  return hasEntryOf(index, requireRef(ref));
}
