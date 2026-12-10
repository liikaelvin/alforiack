/**
 * adapters/memory-index-file.ts —— 〔memory-v2 覆盖版·§1 Index〕**可变索引的落盘口（唯一 I/O 点）**
 *
 * ## 为什么单独一份文件
 * 设计 `docs/memory-v2.md` §1：「不可改的只有区块内容。挂桩、情绪、主动标记、回忆次数、链引用都放索引／账本，
 * 按 `ref` 指回区块」。块（`topic-store.json` 的 `blocks`）是**只追加**的；索引是**可变**的。
 * 两份分开写，才不会出现「整理一次就把块改了」。
 *
 * ## 本件只做三件事
 * ```
 * loadMemoryIndexFileConfig()  ：读 app/data/memory-index.json（路径／版本闸；坏件 ⇒ 抛，不猜）
 * readMemoryIndex()            ：读盘 → fromMemoryIndexDiskShape（文件不存在 ⇒ 空索引；坏文件 ⇒ 抛，不清空）
 * writeMemoryIndex()           ：memoryIndexToDiskShape → 原子写（.tmp → rename → 回读逐字校验）
 * ```
 * 形状与校验一律在 `core/memory/index-store.ts`（纯函数，零 I/O）；本件不判任何业务。
 *
 * ## 纪律
 * - **索引改不动块**：本件一个字都不碰 `topic-store.json`；
 * - **坏文件不静默清空**：版本／字段／同一 ref 两条都抛，抛之前不写盘；
 * - **路径进数据件**：`app/data/memory-index.json` 的 `file`／`indexVersion`（可配；自跑／门禁指到 `_tmp/**`）。
 */

import { readFileSync } from 'node:fs';

import { readJsonFile, writeJsonAtomic } from '../core/cache/atomic.js';
import {
  emptyMemoryIndex,
  entryCountOf,
  fromMemoryIndexDiskShape,
  MEMORY_INDEX_VERSION,
  memoryIndexToDiskShape,
} from '../core/memory/index-store.js';
import type { MemoryIndex } from '../core/memory/index-store.js';

/** 路径与版本的数据件（可配；本件不自定位）。 */
export const MEMORY_INDEX_FILE_CONFIG = 'app/data/memory-index.json';

/** 缺省落点（数据件缺失时的兜底字面量；与数据件逐字相同）。 */
export const MEMORY_INDEX_FILE = 'app/runtime/memory-index.json';

/** 数据件里的配置（读了就按它走）。 */
export interface MemoryIndexFileConfig {
  readonly kind: string;
  readonly version: number;
  readonly file: string;
  readonly indexVersion: string;
}

/** 读路径配置（缺文件／字段不对／版本不符一律抛；**不**猜路径）。 */
export function loadMemoryIndexFileConfig(file: string = MEMORY_INDEX_FILE_CONFIG): MemoryIndexFileConfig {
  const raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as Record<string, unknown>;
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`[memory-index] 配置件须为对象（${file}）：${JSON.stringify(raw)}`);
  }
  if (raw.kind !== 'memory-index-file') throw new Error(`[memory-index] 配置件 kind 不符（${file}）：${JSON.stringify(raw.kind)}`);
  if (typeof raw.file !== 'string' || raw.file === '') throw new Error(`[memory-index] 配置件缺 file（${file}）`);
  if (raw.indexVersion !== MEMORY_INDEX_VERSION) {
    throw new Error(`[memory-index] 配置件 indexVersion=${JSON.stringify(raw.indexVersion)} 与代码里的 '${MEMORY_INDEX_VERSION}' 不符（${file}）`
      + ' ⇒ 未读写任何索引文件；请同步 app/data/memory-index.json 与 core/memory/index-store.ts:MEMORY_INDEX_VERSION。');
  }
  return Object.freeze({
    kind: 'memory-index-file',
    version: Number(raw.version),
    file: raw.file,
    indexVersion: MEMORY_INDEX_VERSION,
  });
}

/** 一次读盘的读数（`exists:false` ⇒ 空索引，不是错误）。 */
export interface MemoryIndexRead {
  readonly file: string;
  readonly exists: boolean;
  readonly chars: number;
  readonly index: MemoryIndex;
}

/** **读索引**：文件不存在 ⇒ 空索引；文件存在 ⇒ 按磁盘形状校验后还原（坏文件 ⇒ 抛，不写盘）。 */
export function readMemoryIndex(file: string = MEMORY_INDEX_FILE): MemoryIndexRead {
  const raw = readJsonFile(file);
  if (raw === null) return Object.freeze({ file, exists: false, chars: 0, index: emptyMemoryIndex() });
  const index = fromMemoryIndexDiskShape(raw, file);
  const chars = readFileSync(file, 'utf8').length;
  return Object.freeze({ file, exists: true, chars, index });
}

/** 一次落盘的读数（`verified`＝写后回读逐字相同）。 */
export interface MemoryIndexWrite {
  readonly file: string;
  readonly chars: number;
  readonly verified: boolean;
  readonly version: string;
  readonly entries: number;
}

/** **写索引**：`memoryIndexToDiskShape` → 原子写（`.tmp` → `rename` → 回读逐字校验）。 */
export function writeMemoryIndex(file: string = MEMORY_INDEX_FILE, index: MemoryIndex): MemoryIndexWrite {
  const disk = memoryIndexToDiskShape(index);
  const written = writeJsonAtomic(file, disk);
  return Object.freeze({
    file,
    chars: written.chars,
    verified: written.verified,
    version: disk.version,
    entries: entryCountOf(disk),
  });
}
