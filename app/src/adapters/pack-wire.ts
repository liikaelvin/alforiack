/**
 * adapters/pack-wire.ts —— 〔memory-v2 覆盖版·R1〕**打包的接线口：时段收尾 ⇒ 读该段输入行 ⇒ 落区块 ⇒ 记索引**
 *
 * ## 它是什么
 * `core/memory/pack.ts` 是纯函数（分时段 → 条目 → 块体）；本件是它的**唯一 I/O 编排**：
 * ```
 * ① 读当天剧本（adapters/memory-record-file.ts:readRecordSourceLines）
 *      —— 每行都带时刻；**旧格式行（行首没时刻）不认、不迁移**，只落在读数里
 * ② 分时段取该段的行，打成块体（core/memory/pack.ts:packIntoChain）
 * ③ 追加进链并落盘（adapters/topic-store-file.ts:readTopicStore／writeTopicStore）
 * ④ 按 `ref` 往可变索引里记一条链引用（core/memory/index-store.ts:withChainRefOf）
 *      —— 索引是另一份文件；**改索引不动块**
 * ```
 *
 * ## 纪律
 * - **同段只打一次包**：链上已有同 `seg` 的块 ⇒ 不重复追加（追加即不可改），读数里给 `reason:'already-packed'`；
 * - **空段不落空块**：这一时段一条行都没有 ⇒ 不写盘（`reason:'empty'`）；
 * - **坏行不静默丢**：旧格式／坏行都在读数里（`legacy`／`broken`），不混进块，也不假装它们不存在；
 * - **词元抽取走现成的**（`core/memory/token-index.ts:extractTokens`，数据件 `app/data/token-dictionary.json`）；
 *   读不到词元表 ⇒ 空词元（不编），读数里记 `tokenSource:'none'`；
 * - **写完回读**：块文件与索引文件各回读一次，读数带 `readBackEquals`。
 *
 * ## 循环 import 说明
 * 本件 import `adapters/topic-store-file.ts` 的 `readTopicStore`／`writeTopicStore`（两个 `function` 声明，提升可用），
 * 而 `topic-store-file.ts`（时段收尾链）调用本件的 `packDaypartSegment`。这是**唯一**的一处循环，
 * 两边的顶层求值都不调用对方（只在函数体里调），ESM live binding 下安全。
 */

import { withChainRefOf } from '../core/memory/index-store.js';
import { packIntoChain } from '../core/memory/pack.js';
import { extractTokens } from '../core/memory/token-index.js';
import type { SourceLine } from '../core/memory/record.js';
import type { MemoryBlock } from '../core/memory/blockchain.js';
import { readMemoryIndex, writeMemoryIndex } from './memory-index-file.js';
import type { MemoryIndexWrite } from './memory-index-file.js';
import { readRecordSourceLines } from './memory-record-file.js';
import { readTopicStore, writeTopicStore } from './topic-store-file.js';
import type { TopicStoreWrite } from './topic-store-file.js';

/** 打包一段的入参。 */
export interface PackDaypartInput {
  /** 逻辑日键（`daypartKeyOf().dayKey`；剧本文件名就是它）。 */
  readonly dayKey: string;
  /** 时段名（`daypartKeyOf().daypart`）。 */
  readonly daypart: string;
  /** 剧本目录（缺省 `app/runtime/records`）。 */
  readonly recordsDir?: string;
  /** 库落点（缺省 `app/runtime/topic-store.json`）。 */
  readonly storeFile?: string;
  /** 索引落点（缺省 `app/runtime/memory-index.json`）。 */
  readonly indexFile?: string;
  /** 词元抽取（缺省走 `extractTokens`；自检可注入）。 */
  readonly tokensOf?: (line: SourceLine) => readonly string[];
}

/** 打包一段的读数（逐项读数，不做判断）。 */
export interface PackDaypartReading {
  readonly seg: string;
  readonly recordsFile: string;
  readonly recordsExists: boolean;
  /** 剧本里解析出来的输入行条数（全部时段）。 */
  readonly lines: number;
  /** 旧格式行（行首没有时刻）条数：不认、不迁移。 */
  readonly legacy: number;
  /** 坏行条数（前缀不认识等）。 */
  readonly broken: number;
  /** 进了这一块的条目数。 */
  readonly entryCount: number;
  /** 不属于本段、没进块的行（跨段不混的读数）。 */
  readonly skipped: number;
  /** 落下的块（没落 ⇒ null）。 */
  readonly block: MemoryBlock | null;
  /** 为什么没落块：`''`＝落了；`empty`＝这一段没行；`already-packed`＝这段已经打过包。 */
  readonly reason: '' | 'empty' | 'already-packed';
  /** 块文件落盘读数（没落块 ⇒ null）。 */
  readonly written: TopicStoreWrite | null;
  /** 索引落盘读数（没落块 ⇒ null）。 */
  readonly indexWritten: MemoryIndexWrite | null;
  /** 块文件回读与写进去的磁盘形状逐字相同；没落块 ⇒ null。 */
  readonly readBackEquals: boolean | null;
  /** 索引写完之后回读链：块 hash 与落块时相同（「索引不改块」的现场读数）；没落块 ⇒ null。 */
  readonly blockHashUnchanged: boolean | null;
  /** 词元来源：`injected`／`token-dictionary`／`none`（读不到词元表）。 */
  readonly tokenSource: 'injected' | 'token-dictionary' | 'none';
  /** 人读的一句话（没落块时说明原因）。 */
  readonly note: string;
}

/** 缺省词元抽取：走现成分词器＋词元表；读不到就空数组（不编词元）。 */
function dictionaryTokensOf(line: SourceLine): readonly string[] {
  try {
    const tokens = extractTokens(line.text);
    return Array.isArray(tokens) ? tokens : [];
  } catch {
    return [];
  }
}

/**
 * **时段收尾打包**（R1）：读该段输入行 → 新区块（`level=时段`）→ 追加链 → 记索引。
 *
 * 不抛「没话说」这类正常情况（空段返回 `reason:'empty'`，不写盘）；形状／链／版本错一律抛（不兜底）。
 */
export function packDaypartSegment(input: PackDaypartInput): PackDaypartReading {
  const seg = `${input.dayKey}#${input.daypart}`;
  const records = readRecordSourceLines({
    dayKey: input.dayKey,
    ...(input.recordsDir === undefined ? {} : { dir: input.recordsDir }),
  });
  const injected = input.tokensOf;
  let tokenSource: PackDaypartReading['tokenSource'] = injected === undefined ? 'none' : 'injected';
  const tokensOf = (line: SourceLine): readonly string[] => {
    const tokens = injected === undefined ? dictionaryTokensOf(line) : injected(line);
    if (tokenSource === 'none' && tokens.length > 0) tokenSource = 'token-dictionary';
    return tokens;
  };
  const storeFile = input.storeFile ?? 'app/runtime/topic-store.json';
  const indexPath = input.indexFile ?? 'app/runtime/memory-index.json';
  const loaded = readTopicStore(storeFile);
  const packed = packIntoChain(loaded.store.blocks ?? [], { seg, lines: records.lines, tokensOf });
  const base = {
    seg,
    recordsFile: records.file,
    recordsExists: records.exists,
    lines: records.lines.length,
    legacy: records.legacy.length,
    broken: records.broken.length,
    entryCount: packed.reading.entryCount,
    skipped: packed.reading.skipped.length,
    tokenSource,
  } as const;
  if (packed.block === null || packed.reason !== '') {
    return Object.freeze({
      ...base,
      block: null,
      reason: packed.reason,
      written: null,
      indexWritten: null,
      readBackEquals: null,
      blockHashUnchanged: null,
      tokenSource,
      note: packed.reason === 'empty'
        ? `这一段（${seg}）没有输入行 ⇒ 不落空块`
        : `这一段（${seg}）已经打过包 ⇒ 不重复追加（追加即不可改）`,
    }) as PackDaypartReading;
  }
  const block = packed.block;
  const store = Object.freeze({ ...loaded.store, blocks: packed.chain });
  const written = writeTopicStore(storeFile, store);
  const back = readTopicStore(storeFile);
  const readBackEquals = JSON.stringify(back.store.blocks ?? []) === JSON.stringify(store.blocks);

  // ── 索引：只往那一份文件里记链引用（按 ref 指回块），块文件不再碰 ──────────────
  const indexRead = readMemoryIndex(indexPath);
  let index = indexRead.index;
  for (const entry of block.entries) {
    index = withChainRefOf(index, entry.ref, { blockId: block.id, seg, at: entry.at });
  }
  const indexWritten = writeMemoryIndex(indexPath, index);

  // 「索引不改块」的现场读数：写完索引之后重新读库，这一块的 hash 必须一模一样。
  const afterIndex = readTopicStore(storeFile);
  const sameBlock = (afterIndex.store.blocks ?? []).find((seen) => seen.seg === seg) ?? null;
  const blockHashUnchanged = sameBlock !== null && sameBlock.hash === block.hash;

  return Object.freeze({
    ...base,
    block,
    reason: '',
    written,
    indexWritten,
    readBackEquals,
    blockHashUnchanged,
    tokenSource,
    note: `落了 ${String(block.entries.length)} 条进 ${seg}（${block.id}）`,
  }) as PackDaypartReading;
}
