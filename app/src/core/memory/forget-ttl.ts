/**
 * core/memory/forget-ttl.ts —— 〔memory-v2·R4 前置〕**遗忘 TTL 的取料口（只读一个数据件）**
 *
 * ## 为什么把这个从 tidy-vote 里分出来
 * 规格 `docs/memory-v2.md` §11.2 要**废弃 `tidy-vote`**（连同 `app/data/tidy-vote.json`）；
 * 但未成条池／太泛池／原始记录的 **1 小时 DDL** 是「遗忘」这一路上的东西，得留着。
 * 改前它们放在 `app/data/tidy-vote.json:params` 里（H310／H312／H330 各自加的），
 * ⇒ 一删 tidy-vote，整理链开头那次两池 DDL 就直接崩。
 * 本件把这三档搬到 `app/data/forget-ttl.json`，**值一个没改**（全是 3600000），
 * 于是「废弃 tidy-vote」将来只剩删文件这一步，不会再牵动遗忘逻辑。
 *
 * ## 纪律
 * - **只读、只认一个数据件**（读不到／坏 JSON／字段不是正整数 ⇒ 抛，不兜底）；
 * - **不新造档位**：四档定档表仍在 `forget-ddl.ts`／`app/data/forget-ddl.json`，本件只管这三处池级 TTL；
 * - **进程内缓存**（同 `tidy-vote.ts:loadTidyVoteParams` 的先例：参数件在进程生命周期里不变）。
 */

import { readFileSync } from 'node:fs';

/** 统一抛法（同仓风格：前缀标模块；不合形状即抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[forget-ttl] ${message}`);
}

/** 数据件路径（相对 cwd；与其它数据件同一套口径）。 */
export const FORGET_TTL_FILE = 'app/data/forget-ttl.json';

/** 三档遗忘 TTL（毫秒）。 */
export interface ForgetTtlParams {
  /** 未成条池：`at + unpeggedTtlMs <= now` ⇒ 真删。 */
  readonly unpeggedTtlMs: number;
  /** 太泛池：进池即定 `expireAt = at + tooGenericTtlMs`，到点真删。 */
  readonly tooGenericTtlMs: number;
  /** 原始记录里没被任何摘要引用的句子：`at + rawTtlMs <= now` ⇒ 真删。 */
  readonly rawTtlMs: number;
}

/** 缺省快照（与数据件同值；自检用它逐项比对，运行时以数据件为准）。 */
export const FORGET_TTL_DEFAULTS: ForgetTtlParams = Object.freeze({
  unpeggedTtlMs: 60 * 60 * 1000,
  tooGenericTtlMs: 60 * 60 * 1000,
  rawTtlMs: 60 * 60 * 1000,
});

function positiveIntOf(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    fail(`${where} 须为正整数（毫秒）：${JSON.stringify(value)}`);
  }
  return value;
}

/** 解析数据件（纯函数；形状不对即抛，不补默认）。 */
export function parseForgetTtl(raw: unknown, source: string = FORGET_TTL_FILE): ForgetTtlParams {
  if (raw === null || typeof raw !== 'object') fail(`数据件 ${source} 顶层须为对象`);
  const bag = raw as Record<string, unknown>;
  if (bag['kind'] !== 'forget-ttl') fail(`数据件 ${source} 的 kind 应为 'forget-ttl'：${JSON.stringify(bag['kind'])}`);
  const params = bag['params'];
  if (params === null || typeof params !== 'object') fail(`数据件 ${source} 缺 params 对象`);
  const p = params as Record<string, unknown>;
  return Object.freeze({
    unpeggedTtlMs: positiveIntOf(p['unpeggedTtlMs'], `${source}:params.unpeggedTtlMs`),
    tooGenericTtlMs: positiveIntOf(p['tooGenericTtlMs'], `${source}:params.tooGenericTtlMs`),
    rawTtlMs: positiveIntOf(p['rawTtlMs'], `${source}:params.rawTtlMs`),
  });
}

/** 进程内缓存（同 `tidy-vote.ts:loadTidyVoteParams` 的先例）。 */
let cache: { readonly file: string; readonly params: ForgetTtlParams } | null = null;

/** 读 `app/data/forget-ttl.json`（缺件／坏 JSON／字段不合 ⇒ 抛；不清空任何东西）。 */
export function loadForgetTtlParams(file: string = FORGET_TTL_FILE): ForgetTtlParams {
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
  const params = parseForgetTtl(parsed, file);
  cache = Object.freeze({ file, params });
  return params;
}

/** 自检用：清缓存。 */
export function clearForgetTtlCache(): void {
  cache = null;
}
