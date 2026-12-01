/**
 * core/memory/pack.ts —— 〔memory-v2 覆盖版·R1〕**打包：时段收尾把该段输入行打成区块 v8（纯函数，零 I/O）**
 *
 * ## 它是什么
 * 设计 `docs/memory-v2.md` §3-R1 逐字：
 * > **打包**：时段收尾，取该段输入行 → 新区块（level=时段），追加链；条目带 `at/tokens`。
 *
 * 数据流（同文件 §2）：`输入行 ──打包(时段收尾)──▶ 区块 ──▶ 区块链`
 * ⇒ 打包只做三件事：**按时刻分时段 → 把该段的行变成条目 → 追加成块**。
 * 「区块在整理时落」的旧口径（§6「不再沿用」）已作废：块在**打包时**落，整理只碰索引。
 *
 * ## 形状（`docs/memory-v2.md` §1 逐字）
 * ```
 * Block: id, level(时段/天/周/月/年), seg, entries[], prevHash, hash, mergedFrom[]
 * Entry: ref, at, text, tokens, level
 * ```
 * 块里**没有** `peg/score/emotion/mark/recallCount`——那些是索引（`core/memory/index-store.ts`）。
 *
 * ## 三条纪律
 * 1. **同段归块、跨段不混**：只把 `at` 落在本段的输入行变成条目；别的段的行进 `skipped` 读数，**不混进块**；
 * 2. **词元抽取不在本件**：`tokensOf` 由调用方注入（分词器要读数据件＝I/O；本件零 I/O，缺省空数组＝不编词元）；
 * 3. **同段只打一次包**：链上已有同 `seg` 的块 ⇒ 不重复追加（追加即不可改），读数里如实说明。
 */

import { daypartKeyOf } from '../subconscious/daypart.js';
import { appendBlock, blockOfSeg, type MemoryBlock, type MemoryBlockDraft, type MemoryBlockEntryDraft, type MemoryBlockLevel, DEFAULT_BLOCK_LEVEL } from './blockchain.js';
import { recordLineTextOf, type SourceLine } from './record.js';

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[memory-pack] ${message}`);
}

/** 时段键的形状（`YYYY-MM-DD#时段名`；打包只接受**时段级**的 seg）。 */
const SEG_PATTERN = /^\d{4}-\d{2}-\d{2}#[^\s#]+$/;

/** 一条输入行落在哪个时段（与 `daypartKeyOf().key` 同一份口径）。 */
export function segmentKeyOfLine(line: SourceLine): string {
  if (line === null || typeof line !== 'object') fail(`输入行须为对象：${JSON.stringify(line)}`);
  if (typeof line.at !== 'number' || !Number.isFinite(line.at)) fail(`输入行 at 须为有限数：${JSON.stringify(line.at)}`);
  return daypartKeyOf(line.at).key;
}

/** 打包一段的入参。 */
export interface PackSegmentInput {
  /** 要打包的时段键（`YYYY-MM-DD#时段名`，`daypartKeyOf().key` 同形）。 */
  readonly seg: string;
  /** 候选输入行（可以混着别的段；只取落在 `seg` 的那些）。 */
  readonly lines: readonly SourceLine[];
  /** 词元抽取（由 adapters 注入分词器；缺省＝空数组，不编词元）。 */
  readonly tokensOf?: (line: SourceLine) => readonly string[];
  /** 块层级（缺省＝`'时段'`；R1 只在这一层打包）。 */
  readonly level?: MemoryBlockLevel;
}

/** 没进块的一行（属于别的段）：跨段不混的读数。 */
export interface PackSkippedLine {
  readonly at: number;
  readonly seg: string;
  readonly text: string;
}

/** 打包一段的读数（块体 ＋ 归了哪些行、漏了哪些行）。 */
export interface PackSegmentReading {
  readonly seg: string;
  readonly level: MemoryBlockLevel;
  /** 该段的行条数（＝`draft.entries.length`）。 */
  readonly entryCount: number;
  /** 不属于本段、因此**没进块**的行（跨段不混的读数；逐条留，便于核对）。 */
  readonly skipped: readonly PackSkippedLine[];
  /** 块体（可以直接喂 `appendBlock`；`entryCount==0` 时不要追加）。 */
  readonly draft: MemoryBlockDraft;
}

/**
 * **把一段输入行打成块体**（纯函数）：
 * - 只取 `daypartKeyOf(line.at).key === seg` 的行（**跨段不混**；其它段进 `skipped`）；
 * - 按 `at` 升序（同刻保持入参顺序）——块里条目按时间排，「合并＝按时间顺序接在一起」才有意义；
 * - `ref = raw#<seg>#<序号>`（段内 1 起；同一段重打得到同一批 ref ⇒ 幂等）；
 * - `text` ＝ 行文本原文（含 `用户：`／`角色[分析]：` 这类**行类型标签**：§9.1「行类型即分类」）；
 * - `tokens` 由 `tokensOf` 给（去重、去空）；缺省空数组；
 * - 一条行都不属于本段 ⇒ 返回空块体（`entryCount:0`），**不抛**（时段可能真的没说话；由调用方决定不追加）。
 */
export function packSegmentOf(input: PackSegmentInput): PackSegmentReading {
  if (input === null || typeof input !== 'object') fail(`入参须为对象：${JSON.stringify(input)}`);
  if (typeof input.seg !== 'string' || !SEG_PATTERN.test(input.seg)) {
    fail(`seg 须为时段键 YYYY-MM-DD#时段名：${JSON.stringify(input.seg)}`);
  }
  if (!Array.isArray(input.lines)) fail(`lines 须为数组：${JSON.stringify(input.lines)}`);
  const level = input.level ?? DEFAULT_BLOCK_LEVEL;
  const mine: SourceLine[] = [];
  const skipped: PackSkippedLine[] = [];
  for (const line of input.lines) {
    const seg = segmentKeyOfLine(line);
    if (seg === input.seg) mine.push(line);
    else skipped.push(Object.freeze({ at: line.at, seg, text: recordLineTextOf(line) }));
  }
  // 按 at 升序；同刻保持入参顺序（稳定排序，可复现）。
  const ordered = mine
    .map((line, position) => ({ line, position }))
    .sort((left, right) => (left.line.at - right.line.at) || (left.position - right.position))
    .map((row) => row.line);
  const entries: MemoryBlockEntryDraft[] = ordered.map((line, position) => {
    const tokens = input.tokensOf === undefined ? [] : input.tokensOf(line);
    if (!Array.isArray(tokens)) fail(`tokensOf 须返回数组：${JSON.stringify(tokens)}`);
    const cleaned: string[] = [];
    for (const token of tokens) {
      if (typeof token !== 'string' || token.trim() === '') continue;
      if (!cleaned.includes(token)) cleaned.push(token);
    }
    return Object.freeze({
      ref: `raw#${input.seg}#${String(position + 1)}`,
      at: line.at,
      text: recordLineTextOf(line),
      tokens: Object.freeze(cleaned) as readonly string[],
      level,
    });
  });
  const draft: MemoryBlockDraft = Object.freeze({
    seg: input.seg,
    level,
    entries: Object.freeze(entries),
    mergedFrom: Object.freeze([] as string[]),
  });
  return Object.freeze({
    seg: input.seg,
    level,
    entryCount: entries.length,
    skipped: Object.freeze(skipped) as readonly PackSkippedLine[],
    draft,
  });
}

/** `packIntoChain` 的读数。 */
export interface PackChainReading {
  readonly reading: PackSegmentReading;
  /** 新链（没追加时＝入参链的原样副本）。 */
  readonly chain: readonly MemoryBlock[];
  /** 新落下的块；没落（空段／已经打过包）⇒ null。 */
  readonly block: MemoryBlock | null;
  /** 为什么没落块（`''`＝落了块）。 */
  readonly reason: '' | 'empty' | 'already-packed';
}

/**
 * **把一段行打进链**（纯函数）：
 * - 空段（一条行都不属于它）⇒ 不追加，`reason:'empty'`；
 * - 链上已有同 `seg` 的块 ⇒ 不重复追加，`reason:'already-packed'`（追加即不可改）；
 * - 其余 ⇒ `appendBlock`（`prevHash` 自动接链尾、`id`/`hash` 由块体算）。
 */
export function packIntoChain(chain: readonly MemoryBlock[], input: PackSegmentInput): PackChainReading {
  if (!Array.isArray(chain)) fail(`chain 须为数组：${JSON.stringify(chain)}`);
  const reading = packSegmentOf(input);
  if (reading.entryCount === 0) {
    return Object.freeze({ reading, chain: Object.freeze([...chain]) as readonly MemoryBlock[], block: null, reason: 'empty' });
  }
  if (blockOfSeg(chain, reading.seg) !== null) {
    return Object.freeze({ reading, chain: Object.freeze([...chain]) as readonly MemoryBlock[], block: null, reason: 'already-packed' });
  }
  const appended = appendBlock(chain, reading.draft);
  return Object.freeze({ reading, chain: appended.chain, block: appended.block, reason: '' });
}
