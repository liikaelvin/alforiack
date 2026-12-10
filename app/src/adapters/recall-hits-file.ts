/**
 * adapters/recall-hits-file.ts —— 〔memory-v2 覆盖版·R13〕**「被想起」计数器的落盘口：只记次数**
 *
 * ## 它是什么（R13 逐字）
 * `docs/memory-v2.md` §3-R13：「**回忆只连线**：不增加分数（旧「被想起加分」作废）；命中**次数**仍记，供 R5 使用。」
 * ⇒ 本件**只做一件事**：把「哪条被想起过、几次」记下来／读回来。
 * **不合成任何分数**：改前它喂 `recall-bonus.ts:effectiveScoreOf`（base ＋ perHit × 次数）给 `recall-window` 排有效分；
 * 那条口径已作废——`core/memory/recall-window.ts` 现在**不看**次数算分（自检
 * `app/scripts/check-memory-emergence.mjs` T5 用负控钉住：给足次数，分也不变）。
 * 次数本身的用途只剩一个：R5 信念汇总的输入之一（`belief.ts:beliefMaterialOf` 的「被回忆次数」一路）。
 *
 * ## 为什么单独一份文件
 * 块是**追加即不可改**的（§1「不可改的只有区块内容」）：次数不能写回块，也不该改块里的任何字段。
 * 所以次数记在这里，按**句子级引用键**指回块条目。
 *
 * ## 形状
 * ```json
 * { "kind": "recall-hits", "version": 1, "updatedAt": 1795xxx, "counts": { "raw#2026-11-28#晚上#1": 3 } }
 * ```
 * 键＝**块条目的引用键**（与 `RecallWindowEntry.ref` 同一个：v8＝`raw#<seg>#<序号>`）。
 *
 * ## 纪律
 * - **缺文件 ⇒ 0 次**（不编、不猜；第一次命中时才建文件）；
 * - **坏文件 ⇒ 抛**（不静默把计数清零——那是"悄悄忘掉她想起过什么"）；
 * - **只增不减**：本件没有"清零"接口（要用就把文件删掉，那是一次显式动作）；
 * - 写入走 `atomic` 的原子写（先写 `.tmp` 再改名），不留半截文件；
 * - 计数器的两个纯算术（加一／解析，`bumpHitCounts`／`hitCountsOf`）**复用** `core/memory/recall-bonus.ts`
 *   里的实现（不另抄一份）：那个模块里的**加分公式**已作废、无人调用，但计数器算术还是同一份。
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
