/**
 * core/memory/recall-bonus.ts —— 〔memory-v2·§五 规则 5〕**「命中算一次被想起加分」**（纯函数，零 I/O 解析在本件）
 *
 * ## 出处
 * `docs/memory-v2.md` §五 规则 5：「回忆＝检索窗口（按块展开）；**命中算一次「被想起」加分**」。
 * 改前这一条**没有任何实现**：块里的 `score` 是落桩时算定的 base 分，检索命中不影响任何东西。
 *
 * ## 为什么分写在另一处
 * 块是**追加即不可改**的（§八-6 的硬要求）：改了块里的分，它的 `hash` 就与链对不上。
 * 所以：
 * - 块里的 `score` ＝**落桩时的 base 分**（不变）；
 * - 「被想起」的次数记在**另一份计数器**（`app/runtime/recall-hits.json`）；
 * - 读取时才合成**有效分** = `base ＋ min(cap, perHit × 命中次数)`。
 *
 * ## 加法而不是乘法（这条要写下来，免得以后有人"优化"成乘法）
 * base 在 `[0,1]`。若用「× 倍数」，低分条目永远追不上高分条目（`0.2 × 1.3 = 0.26 < 0.9`），加分失去意义。
 * 加法＋封顶才让「常被想起的旧事」有机会往前挪，同时封顶保证「想得勤」不能把垃圾顶成珍宝。
 */

import { readFileSync } from 'node:fs';

function fail(message: string): never {
  throw new Error(`[recall-bonus] ${message}`);
}

/** 数据件路径（相对 cwd）。 */
export const RECALL_BONUS_FILE = 'app/data/recall-bonus.json';
/** 计数器文件（运行期产物；缺 ⇒ 视作 0 次）。 */
export const RECALL_HITS_FILE = 'app/runtime/recall-hits.json';

/** 加分口径。 */
export interface RecallBonusParams {
  /** 每一次被想起加多少（加到 base 分上）。 */
  readonly perHit: number;
  /** 累计加分上限。 */
  readonly cap: number;
}

/** 缺省快照（与数据件同值；自检逐项比对用）。 */
export const RECALL_BONUS_DEFAULTS: RecallBonusParams = Object.freeze({ perHit: 0.05, cap: 0.3 });

function unitOf(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    fail(`${where} 须为 0..1 的有限数：${JSON.stringify(value)}`);
  }
  return value;
}

/** 解析数据件（纯函数；形状不对即抛）。 */
export function parseRecallBonus(raw: unknown, source: string = RECALL_BONUS_FILE): RecallBonusParams {
  if (raw === null || typeof raw !== 'object') fail(`数据件 ${source} 顶层须为对象`);
  const bag = raw as Record<string, unknown>;
  if (bag['kind'] !== 'recall-bonus') fail(`数据件 ${source} 的 kind 应为 'recall-bonus'：${JSON.stringify(bag['kind'])}`);
  const params = bag['params'];
  if (params === null || typeof params !== 'object') fail(`数据件 ${source} 缺 params 对象`);
  const p = params as Record<string, unknown>;
  return Object.freeze({
    perHit: unitOf(p['perHit'], `${source}:params.perHit`),
    cap: unitOf(p['cap'], `${source}:params.cap`),
  });
}

/**
 * **有效分**：`base ＋ min(cap, perHit × hits)`。
 *
 * - `base` 不合法（非有限数或不在 `[0,1]`）⇒ 抛（**不夹取**：夹取会把喂错藏起来）；
 * - `hits` 须为 ≥0 的整数，否则抛；
 * - 结果仍可能 > 1（`base=0.9` 加满 0.3）⇒ **按 1 截**（分值域是 `[0,1]`，这是定义域约束，不是夹取错误值）。
 */
export function effectiveScoreOf(base: number, hits: number, params: RecallBonusParams): number {
  const p = parseRecallBonus({ kind: 'recall-bonus', params }, 'recall-bonus');
  const baseValue = unitOf(base, 'base');
  if (!Number.isInteger(hits) || hits < 0) fail(`hits 须为 ≥0 的整数：${JSON.stringify(hits)}`);
  const bonus = Math.min(p.cap, p.perHit * hits);
  return Math.min(1, baseValue + bonus);
}

/** 计数器（`引用键` → 命中次数）。 */
export type RecallHitCounts = Readonly<Record<string, number>>;

/**
 * **记一次命中**：给这批引用键各加 1（同一次里重复的键只算一次）。
 * 返回**新对象**（不改入参），键按首次出现顺序排列（可复现）。
 */
export function bumpHitCounts(counts: RecallHitCounts, refs: readonly string[]): RecallHitCounts {
  if (counts === null || typeof counts !== 'object') fail(`counts 须为对象：${JSON.stringify(counts)}`);
  if (!Array.isArray(refs)) fail(`refs 须为数组：${JSON.stringify(refs)}`);
  const next: Record<string, number> = {};
  for (const [key, value] of Object.entries(counts)) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      fail(`counts[${key}] 须为 ≥0 的整数：${JSON.stringify(value)}`);
    }
    next[key] = value;
  }
  const seen = new Set<string>();
  for (const ref of refs) {
    if (typeof ref !== 'string' || ref === '') fail(`refs 里有空串或非字符串：${JSON.stringify(refs)}`);
    if (seen.has(ref)) continue;
    seen.add(ref);
    next[ref] = (next[ref] ?? 0) + 1;
  }
  return Object.freeze(next);
}

/** 把任意读到的 JSON 解成计数器（形状不对即抛，不静默丢计数）。 */
export function hitCountsOf(raw: unknown, source: string): RecallHitCounts {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) fail(`${source} 顶层须为对象`);
  const bag = raw as Record<string, unknown>;
  const counts = bag['counts'] === undefined ? bag : bag['counts'];
  if (counts === null || typeof counts !== 'object' || Array.isArray(counts)) fail(`${source} 的 counts 须为对象`);
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(counts as Record<string, unknown>)) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      fail(`${source}：counts[${key}] 须为 ≥0 的整数：${JSON.stringify(value)}`);
    }
    out[key] = value;
  }
  return Object.freeze(out);
}

let cache: { readonly file: string; readonly params: RecallBonusParams } | null = null;

/** 读 `app/data/recall-bonus.json`（缺件／坏 JSON／字段不合 ⇒ 抛）。 */
export function loadRecallBonusParams(file: string = RECALL_BONUS_FILE): RecallBonusParams {
  if (cache !== null && cache.file === file) return cache.params;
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
    fail(`${file} 不是合法 JSON：${error instanceof Error ? error.message : String(error)}`);
  }
  const params = parseRecallBonus(parsed, file);
  cache = Object.freeze({ file, params });
  return params;
}

/** 自检用：清缓存。 */
export function clearRecallBonusCache(): void {
  cache = null;
}
