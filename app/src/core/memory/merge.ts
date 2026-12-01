/**
 * core/memory/merge.ts —— 〔memory-v2 覆盖版·R16〕**周期合并：把同层级块合成一个新区块（纯函数，零 I/O）**
 *
 * ## 它是什么
 * 设计 `docs/memory-v2.md` §3-R16 逐字：
 * > **合并**：周期收尾把同层级块合并成**新区块**（内容按时间顺序接在一起，不摘要、不改写）；
 * > 原块保留；新块带 `mergedFrom`；读取时同一时间段只取最粗一级，避免重复。
 * §0-5 逐字：「合并：产生**新区块**，内容按时间顺序接在一起（**不摘要、不改写**）；原块保留。」
 * §4 默认周期（逐字）：**日收尾并「时段→天」，周收尾「天→周」，月收尾「周→月」，年收尾「月→年」**。
 *
 * ## 命名与落点
 * `mergeBlocks(blocks, level)`：`blocks` ＝**块链**（`TidyStore.blocks`／`core/memory/blockchain.ts:MemoryBlock[]`），
 * `level` ＝本次合并产出的层级（`天/周/月/年`）。源块永远是**紧邻的更细一级**
 * （`天←时段`／`周←天`／`月←周`／`年←月`），与 §4 的周期表逐行对应。
 *
 * ## 三条纪律
 * 1. **原块一字不改**：只用 `blockchain.ts:appendBlock` 往链尾追加；入参链的每个块对象逐字不动
 *    （自检用「合并前后 `JSON.stringify` 逐字相同 ＋ `hash` 相同」证明，本件不自证）。
 * 2. **不摘要、不改写**：新块的条目＝源条目按 `at` 升序**原样**接起来——`ref/at/text/tokens` 四个内容字段
 *    逐字照抄；只有 `level` 按 `blockchain.ts` 的口径「条目层级（随块）」改盖成新块层级（形状字段，不是内容）。
 * 3. **只往时间后面追加**：`blockchain.ts:appendBlock` 管着「同层级 seg 严格递增」；合并更早的周期到已有更晚块之后
 *    ⇒ 由它抛（`[memory-chain]`），本件不兜底、不改写链序。
 *
 * ## 「读取时同一时间段只取最粗一级」
 * `readableBlocksOf(blocks)`：被任何块 `mergedFrom` 引用的块＝已经并进更粗的一级 ⇒ 不重复给。
 * 层与层是逐级合并的（`天` 被 `周` 吃掉、`周` 被 `月` 吃掉……），所以「按 id 被引用过」这一条就够了。
 *
 * ## I/O 在哪
 * 读写库在 `app/src/adapters/merge-wire.ts`（周期收尾调用）；本件不 import `node:fs`、不读钟。
 */

import {
  appendBlock,
  memoryBlockLevelOf,
  MEMORY_BLOCK_LEVELS,
  type MemoryBlock,
  type MemoryBlockDraft,
  type MemoryBlockEntry,
  type MemoryBlockLevel,
} from './blockchain.js';

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[memory-merge] ${message}`);
}

/**
 * 源层级表（§4 周期表逐行）：`天←时段`／`周←天`／`月←周`／`年←月`。
 * `时段` 不是合并产出（R1 只在这一层打包），所以它没有源层级。
 */
export const MERGE_SOURCE_LEVEL: Readonly<Record<MemoryBlockLevel, MemoryBlockLevel | null>> = Object.freeze({
  时段: null,
  天: '时段',
  周: '天',
  月: '周',
  年: '月',
});

/** 某层级的源层级（`时段` ⇒ null：不能再往下合）。 */
export function sourceLevelOf(level: MemoryBlockLevel): MemoryBlockLevel | null {
  return MERGE_SOURCE_LEVEL[memoryBlockLevelOf(level, 'merge 的 level')];
}

/** 日期键的裂解（`YYYY-MM-DD` 或 `YYYY-MM-DD#时段名`）。 */
const SEG_PARTS = /^(\d{4})-(\d{2})-(\d{2})(#[^\s#]+)?$/u;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function datePartsOf(seg: string): DateParts {
  if (typeof seg !== 'string') fail(`seg 须为字符串：${JSON.stringify(seg)}`);
  const hit = SEG_PARTS.exec(seg);
  if (hit === null) fail(`seg 须为 YYYY-MM-DD 或 YYYY-MM-DD#时段名：${JSON.stringify(seg)}`);
  return Object.freeze({ year: Number(hit[1]), month: Number(hit[2]), day: Number(hit[3]) });
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function dateKeyOf(utcMilliseconds: number): string {
  const when = new Date(utcMilliseconds);
  return `${String(when.getUTCFullYear())}-${pad2(when.getUTCMonth() + 1)}-${pad2(when.getUTCDate())}`;
}

/**
 * **一个块归到哪一档粗时段**（纯函数）：`coarseSegOf('2026-11-29#睡前', '天') = '2026-11-29'`。
 * - `天`：日键（时段键去掉 `#时段名`；日键已是逻辑日 05:00 起算的口径，见 `subconscious/daypart.ts`）；
 * - `周`：该日所在周（**周一起算**）的周一日期键；
 * - `月`：该日所在月的 1 日日期键；
 * - `年`：该日所在年的 1 月 1 日日期键。
 *
 * 粗块的 `seg` 一律写成日期键（`YYYY-MM-DD`／`YYYY-MM-01`／`YYYY-01-01`）：
 * 与 `blockchain.ts` 的 `SEG_PATTERN`（只认日期键）同形，且同层级之间仍按字典序＝时间序比较。
 */
export function coarseSegOf(seg: string, level: MemoryBlockLevel): string {
  const target = memoryBlockLevelOf(level, 'coarseSegOf 的 level');
  const parts = datePartsOf(seg);
  if (target === '时段') fail(`时段不是合并产出的层级（R1 只在时段层打包；合并往天／周／月／年去）`);
  if (target === '天') return `${String(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)}`;
  if (target === '月') return `${String(parts.year)}-${pad2(parts.month)}-01`;
  if (target === '年') return `${String(parts.year)}-01-01`;
  // 周：周一日期键。
  const utc = Date.UTC(parts.year, parts.month - 1, parts.day);
  const weekday = new Date(utc).getUTCDay(); // 0=周日
  const backToMonday = (weekday + 6) % 7;
  return dateKeyOf(utc - backToMonday * 24 * 60 * 60 * 1000);
}

/** `mergeBlocks` 的可选覆盖（自检与「按块清单合并」用；平常省略）。 */
export interface MergeOptions {
  /** 目标粗时段键（省略＝由源块里**最后一个**的粗键推；必须是日期键）。 */
  readonly seg?: string;
  /** 只合这几块（省略＝源层级里还没被合并过的全部块）。 */
  readonly blockIds?: readonly string[];
}

/** 一次合并的读数（逐项读数，不做判断）。 */
export interface MergeReading {
  /** 目标层级（`天/周/月/年`）。 */
  readonly level: MemoryBlockLevel;
  /** 源层级（`时段/天/周/月`）。 */
  readonly sourceLevel: MemoryBlockLevel;
  /** 目标粗时段键（日期键）。 */
  readonly seg: string;
  /** 参与合并的源块 id（顺序＝链序；新块的 `mergedFrom` 就是它）。 */
  readonly blockIds: readonly string[];
  /** 源条目数（＝新块条目数；合并不删不摘要）。 */
  readonly entryCount: number;
  /** 新块条目 `at` 是否升序（读数；永远 true，除非实现坏了）。 */
  readonly ordered: boolean;
  /** 新链（没合并时＝入参链的原样副本）。 */
  readonly chain: readonly MemoryBlock[];
  /** 新落下的块；没合（空组／已经合过）⇒ null。 */
  readonly block: MemoryBlock | null;
  /** 为什么没合：`''`＝合了；`empty`＝没有可合的源块；`already-merged`＝这一粗时段已经有块。 */
  readonly reason: '' | 'empty' | 'already-merged';
  /** 沿链下钻的读数：被新块吃掉的源块（人读对账用）。 */
  readonly sources: readonly MemoryBlock[];
}

function blockIdsReferencedBy(blocks: readonly MemoryBlock[]): Set<string> {
  const consumed = new Set<string>();
  for (const block of blocks) for (const id of block.mergedFrom) consumed.add(id);
  return consumed;
}

/**
 * **把同层级块合并成新区块**（R16；纯函数，不改入参）。
 *
 * 1. 源块＝链上**紧邻更细一级**、且还没被任何块 `mergedFrom` 引用过的块（`options.blockIds` 可指定只合这几块）；
 * 2. 目标粗时段＝`options.seg`，省略则由源块里**最后一个**（链序最后）的粗键推；
 * 3. 同一粗时段里已经有一个该层级的块 ⇒ 不重复合（`reason:'already-merged'`，链原样返回）；
 * 4. 条目按 `at` 升序拼接（同刻保持链序／块内原序，稳定可复现），`text/tokens/ref/at` 逐字照抄；
 * 5. 用 `blockchain.ts:appendBlock` 追加到链尾（`prevHash` 接链尾、`id`/`hash` 由块体算），
 *    `mergedFrom` ＝源块 id；入参链的每个块原样不动。
 */
export function mergeBlocks(
  blocks: readonly MemoryBlock[],
  level: MemoryBlockLevel,
  options: MergeOptions = {},
): MergeReading {
  if (!Array.isArray(blocks)) fail(`blocks 须为数组（块链）：${JSON.stringify(blocks)}`);
  if (options === null || typeof options !== 'object') fail(`options 须为对象：${JSON.stringify(options)}`);
  const target = memoryBlockLevelOf(level, 'mergeBlocks 的 level');
  const sourceLevel = sourceLevelOf(target);
  if (sourceLevel === null) fail(`时段层不能再合并（R1 在时段层打包）；合并只往 ${MEMORY_BLOCK_LEVELS.slice(1).join('／')} 去`);
  for (const block of blocks) {
    if (block === null || typeof block !== 'object' || typeof block.id !== 'string') {
      fail(`链上的块须为块对象（含 id）：${JSON.stringify(block)}`);
    }
    if (!Array.isArray(block.entries)) fail(`块 ${block.id} 缺 entries 数组`);
  }

  const consumed = blockIdsReferencedBy(blocks);
  const candidates = blocks.filter((block) => block.level === sourceLevel && !consumed.has(block.id));
  let pool: readonly MemoryBlock[];
  if (options.blockIds === undefined) {
    pool = candidates;
  } else {
    if (!Array.isArray(options.blockIds)) fail(`options.blockIds 须为数组：${JSON.stringify(options.blockIds)}`);
    const wanted = options.blockIds;
    const picked: MemoryBlock[] = [];
    for (const id of wanted) {
      const hit = blocks.find((block) => block.id === id);
      if (hit === undefined) fail(`options.blockIds 里的块不在链上：${JSON.stringify(id)}`);
      if (hit.level !== sourceLevel) {
        fail(`options.blockIds 里的块不是源层级 ${sourceLevel}（R16：只合同层级块）：${JSON.stringify(id)}（level=${hit.level}）`);
      }
      if (picked.some((seen) => seen.id === id)) fail(`options.blockIds 里同一个块出现两次：${JSON.stringify(id)}`);
      picked.push(hit);
    }
    pool = picked;
  }

  const seg = options.seg === undefined
    ? (pool.length === 0 ? '' : coarseSegOf(pool[pool.length - 1].seg, target))
    : options.seg;
  if (seg !== '' && !/^\d{4}-\d{2}-\d{2}$/u.test(seg)) {
    fail(`目标粗时段键须为日期键 YYYY-MM-DD：${JSON.stringify(seg)}`);
  }
  const group = seg === '' ? [] : pool.filter((block) => coarseSegOf(block.seg, target) === seg);
  const frozenChain = Object.freeze([...blocks]) as readonly MemoryBlock[];

  // 这一粗时段已经有块 ⇒ 不重复合并（先判它：源块已被吃掉时 group 会是空的，不能把「合过了」说成「没得合」）。
  const existing = blocks.find((block) => block.level === target && block.seg === seg);
  if (existing !== undefined) {
    return Object.freeze({
      level: target,
      sourceLevel,
      seg,
      blockIds: Object.freeze([] as string[]),
      entryCount: 0,
      ordered: true,
      chain: frozenChain,
      block: null,
      reason: 'already-merged',
      sources: Object.freeze(group) as readonly MemoryBlock[],
    });
  }
  if (group.length === 0) {
    return Object.freeze({
      level: target,
      sourceLevel,
      seg,
      blockIds: Object.freeze([] as string[]),
      entryCount: 0,
      ordered: true,
      chain: frozenChain,
      block: null,
      reason: 'empty',
      sources: Object.freeze([] as MemoryBlock[]),
    });
  }

  // 条目按 at 升序拼接：同刻保持链序＋块内原序（稳定排序，可复现）。
  const rowed: { readonly entry: MemoryBlockEntry; readonly position: number }[] = [];
  let position = 0;
  for (const block of group) {
    for (const entry of block.entries) {
      rowed.push({ entry, position });
      position += 1;
    }
  }
  rowed.sort((left, right) => (left.entry.at - right.entry.at) || (left.position - right.position));
  const entries: MemoryBlockEntry[] = [];
  for (const row of rowed) {
    if (entries.some((seen) => seen.ref === row.entry.ref)) {
      fail(`合并时同一条 ref 出现两次（两份真相）：${JSON.stringify(row.entry.ref)}`);
    }
    // 内容四个字段（ref/at/text/tokens）逐字照抄；level 按 blockchain 口径「条目层级（随块）」改盖。
    entries.push(Object.freeze({
      ref: row.entry.ref,
      at: row.entry.at,
      text: row.entry.text,
      tokens: Object.freeze([...row.entry.tokens]) as readonly string[],
      level: target,
    }));
  }
  const mergedFrom: readonly string[] = Object.freeze(group.map((block) => block.id)) as readonly string[];
  const draft: MemoryBlockDraft = Object.freeze({
    seg,
    level: target,
    entries: Object.freeze(entries) as readonly MemoryBlockEntry[],
    mergedFrom,
  });
  const appended = appendBlock(blocks, draft);
  return Object.freeze({
    level: target,
    sourceLevel,
    seg,
    blockIds: mergedFrom,
    entryCount: appended.block.entries.length,
    ordered: appended.block.entries.every((entry, index) => index === 0 || entry.at >= appended.block.entries[index - 1].at),
    chain: appended.chain,
    block: appended.block,
    reason: '',
    sources: Object.freeze(group) as readonly MemoryBlock[],
  });
}

/**
 * **读取口径：同一时间段只取最粗一级**（R16 末句）。
 * 被任一块的 `mergedFrom` 引用过的块＝已经并进更粗的一级，读取时不再重复给。
 * 返回按链序的可见块（冻结副本；不改入参）。
 */
export function readableBlocksOf(blocks: readonly MemoryBlock[]): readonly MemoryBlock[] {
  if (!Array.isArray(blocks)) fail(`blocks 须为数组（块链）：${JSON.stringify(blocks)}`);
  const consumed = blockIdsReferencedBy(blocks);
  return Object.freeze(blocks.filter((block) => !(typeof block.id === 'string' && consumed.has(block.id))));
}
