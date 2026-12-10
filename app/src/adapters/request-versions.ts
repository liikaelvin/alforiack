/**
 * adapters/request-versions.ts —— **请求依赖的版本源**（main 的 seq／游标／落盘件的内容指纹）
 *
 * `core/request-dispatch.ts` 只认 `VersionSource`（`versionOf(key)`），不碰文件；本件是它的产品实现：
 *
 * | 版本键 | 是什么 |
 * |---|---|
 * | `seq` | 号发生器当前号（`seq.json` 的 `next`；文件不在 ⇒ `null`） |
 * | `cursor` | 游标当前号（`signals/cursor.json` 的 `seq`） |
 * | `cache:<owner>` | 该片区文件的**内容指纹**（FNV-1a 32 位；文件不在 ⇒ `null`） |
 * | `file:<相对路径>` | 运行期根下那个文件的内容指纹 |
 *
 * 用内容指纹而不是 mtime：① 本仓的 node 类型最小集里没有 `mtimeMs`；② 内容变了版本才变（拷贝／
 * 回滚这类「mtime 动但内容没动」不会误判成新版）。**只读**：不开写口、不缓存。
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readSeqState } from '../core/main-seq.js';
import { readCursor } from '../core/main-cursor.js';
import type { VersionSource } from '../core/request-dispatch.js';

export interface RequestVersionSourceInput {
  /** 运行期根（`app/runtime`）：`file:<相对路径>` 相对它解析。 */
  readonly runtimeRoot: string;
  /** 片区根（缺省＝`<runtimeRoot>/cache`）。 */
  readonly cacheRoot?: string;
  /** 号发生器的落点（缺省＝`<runtimeRoot>/cache/seq.json`）。 */
  readonly seqFile?: string;
  /** 游标落点（缺省＝`<runtimeRoot>/cache/signals/cursor.json`）。 */
  readonly cursorFile?: string;
}

const SEQUENCE_FILE_NAME = 'seq.json';
const CURSOR_FILE_NAME = join('signals', 'cursor.json');
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** FNV-1a（32 位、无符号）：小文件够用，不引 Buffer、不读钟。 */
export function fingerprintOf(text: string): number {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

/** 一个文件的内容指纹；不在／读不到 ⇒ `null`（不抛、不拿 0 顶）。 */
function fileVersionOf(path: string): number | null {
  try {
    if (!existsSync(path)) return null;
    return fingerprintOf(readFileSync(path, 'utf8'));
  } catch { return null; }
}

export function createRequestVersionSource(input: RequestVersionSourceInput): VersionSource {
  const cacheRoot = input.cacheRoot ?? join(input.runtimeRoot, 'cache');
  const seqFile = input.seqFile ?? join(cacheRoot, SEQUENCE_FILE_NAME);
  const cursorFile = input.cursorFile ?? join(cacheRoot, CURSOR_FILE_NAME);
  return {
    versionOf: (key: string): number | null => {
      if (key === 'seq') {
        try { return readSeqState(seqFile, 0).next; } catch { return null; }
      }
      if (key === 'cursor') {
        try { return readCursor(cursorFile).seq; } catch { return null; }
      }
      if (key.startsWith('cache:')) return fileVersionOf(join(cacheRoot, `${key.slice('cache:'.length)}.json`));
      if (key.startsWith('file:')) return fileVersionOf(join(input.runtimeRoot, key.slice('file:'.length)));
      return null;
    },
  };
}
