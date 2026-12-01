/**
 * adapters/recall-hits-file.ts —— 〔memory-v2·§五 规则5〕**「被想起」计数器的落盘口**
 *
 * ## 为什么单独一份文件
 * 块是**追加即不可改**的（§八-6）：加分不能写回块里的 `score`（改了 `hash` 就与链对不上）。
 * 所以「被想起几次」记在这里，读取时由 `core/memory/recall-window.ts` 合成**有效分**。
 *
 * ## 形状
 * ```json
 * { "kind": "recall-hits", "version": 1, "updatedAt": 1795xxx, "counts": { "2026-11-28#晚上#1": 3 } }
 * ```
 * 键＝**句子级引用键**（与 `RecallWindowEntry.ref` 同一个：`<segmentId>#<句序号>`）。
 *
 * ## 纪律
 * - **缺文件 ⇒ 0 次**（不编、不猜；第一次命中时才建文件）；
 * - **坏文件 ⇒ 抛**（不静默把计数清零——那是"悄悄忘掉她想起过什么"）；
 * - **只增不减**：本件没有"清零"接口（要用就把文件删掉，那是一次显式动作）；
 * - 写入走 `atomic` 的原子写（先写 `.tmp` 再改名），不留半截文件。
 */

import { existsSync, readFileSync } from 'node:fs';
import { writeJsonAtomic } from '../core/cache/atomic.js';
import { bumpHitCounts, hitCountsOf, type RecallHitCounts } from '../core/memory/recall-bonus.js';

function fail(message: string): never {
  throw new Error(`[recall-hits] ${message}`);
}

/** 计数器文件（产品路径，相对 cwd；与 `records/`／`memory.json` 同一套 runtime 口径）。 */
export const RECALL_HITS_FILE_IN_RUNTIME = 'app/runtime/recall-hits.json';

/** 读计数器（缺文件 ⇒ 空；坏形状 ⇒ 抛）。 */
export function readRecallHitCounts(file: string = RECALL_HITS_FILE_IN_RUNTIME): RecallHitCounts {
  if (!existsSync(file)) return Object.freeze({});
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    fail(`读不到 ${file}（${error instanceof Error ? error.message : String(error)}）`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/u, ''));
  } catch (error) {
    fail(`${file} 不是合法 JSON（不清零、不重建）：${error instanceof Error ? error.message : String(error)}`);
  }
  return hitCountsOf(parsed, file);
}

/** 一次命中的落盘读数。 */
export interface RecallHitWriteReading {
  readonly file: string;
  /** 这一批命中的引用键（去重后）。 */
  readonly refs: readonly string[];
  /** 写之前的次数（读数用）。 */
  readonly before: number;
  /** 写之后的次数（读数用）。 */
  readonly after: number;
  readonly wrote: boolean;
}

/**
 * **记一批命中**：给这批引用键各加 1 并落盘。空数组 ⇒ 什么都不写（`wrote:false`）。
 * 返回写前/写后的条数（便于读数对账）。
 */
export function recordRecallHits(refs: readonly string[], file: string = RECALL_HITS_FILE_IN_RUNTIME, at: number = Date.now()): RecallHitWriteReading {
  if (!Array.isArray(refs)) fail(`refs 须为数组：${JSON.stringify(refs)}`);
  const before = readRecallHitCounts(file);
  if (refs.length === 0) {
    return Object.freeze({ file, refs: Object.freeze([] as string[]), before: Object.keys(before).length, after: Object.keys(before).length, wrote: false });
  }
  const next = bumpHitCounts(before, refs);
  writeJsonAtomic(file, Object.freeze({
    kind: 'recall-hits',
    version: 1,
    updatedAt: Number.isFinite(at) ? at : 0,
    counts: next,
  }));
  return Object.freeze({
    file,
    refs: Object.freeze([...new Set(refs)]) as readonly string[],
    before: Object.keys(before).length,
    after: Object.keys(next).length,
    wrote: true,
  });
}
