/**
 * core/memory/forget-stages.ts —— 〔memory-v2 覆盖版·R9／R10／R11／R7〕**阶段遗忘（5 天／30 天，纯函数）**
 *
 * ## 它是什么
 * 设计 `docs/memory-v2.md` §3 逐字：
 * - **R9 遗忘 5 天**：未挂桩条目 → 正文只剩重要词元（`text` 清空、`tokens` 保留）；
 * - **R10 遗忘 30 天**：未挂桩 → 完全遗忘；挂桩 → 只剩重要词元；
 * - **R11 Like**：只影响展示与遗忘——展示按挂桩同等对待；**遗忘按挂桩档**（30 天只剩词元）。
 *   不改桩归属，不进信念／期待的整理范围；
 * - **R7 期待闭合**：链涉及的所有条目**完整意义上按挂桩**（⇒ 遗忘也按挂桩档）；
 * - §4 默认值：**5 天／30 天从条目 `at` 起算；30 天＝30×24h**。
 * §6「不再沿用」逐字：「四档 DDL（由 5 天／30 天阶段替代；`forget-ttl`／`forget-ddl` 重做）」
 * ⇒ 本件是**五档替代四档**之后的那把尺子；旧 `forget-ddl` 的四档口径不在这里复活。
 *
 * ```
 * 未挂桩                ──5 天→ 只剩词元 ──30 天→ 完全遗忘
 * 挂桩／Like／期待闭合   ──────────────30 天→ 只剩词元
 * ```
 *
 * ## 三条纪律
 * 1. **不改块**：`applyForget` 只**返回一条新条目**（投影），签名里没有块、也不返回块；
 *    「块一个字没动」由 `app/scripts/check-memory-forget-merge.mjs` 的哈希断言证明，不是靠本件自述；
 *    清空后的 `text` **绝不写回块**——`blockchain.ts:memoryBlockEntryOf` 明确「不编空行」，块只追加不可改。
 * 2. **入参不动**：返回冻结新对象，`entry` 的每个字段原样读、不改。
 * 3. **阀值只认数据件**（`app/data/forget-stages.json`）：本件常量只是缺省快照，自检逐项比对；
 *    档位边界＝**左闭**（`at + 档位 ≤ now` ⇒ 进档），与 `forget-ttl.ts` 的 `at + ttl <= now` 同一口径。
 *
 * ## I/O 在哪
 * 只有取料口 `loadForgetStages` 读一个数据件（先例：`forget-ttl.ts:loadForgetTtlParams`）；
 * 判定 `applyForget`／`forgetVerdictOf` 是纯函数（不读盘、不读钟：`now` 由调用方给）。
 */

import { readFileSync } from 'node:fs';
import type { MemoryBlockEntry, MemoryBlockLevel } from './blockchain.js';
import type { MemoryIndexEntry } from './index-store.js';

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[forget-stages] ${message}`);
}

/** 数据件路径（相对 cwd；与其它数据件同一套口径）。 */
export const FORGET_STAGES_FILE = 'app/data/forget-stages.json';

/** 遗忘阶段（§5 生命周期；只有这三档，不新增第四档）。 */
export const FORGET_STAGES = Object.freeze(['kept', 'tokens-only', 'forgotten'] as const);

/** 遗忘阶段联合。 */
export type ForgetStage = (typeof FORGET_STAGES)[number];

/**
 * 判定依据（读数用，不是新语义）：
 * - `unpegged`：索引里没有桩 ⇒ 走 R9／R10 的未挂桩档；
 * - `pegged`：R3 挂了桩 ⇒ 走 R10 的挂桩档；
 * - `like`：R11 Like 且**未挂桩** ⇒ 展示与遗忘**按挂桩档**（桩归属不变）；
 * - `full-peg`：R7 期待链闭合，涉及条目**完整意义上按挂桩**。
 */
export const FORGET_BASES = Object.freeze(['unpegged', 'pegged', 'like', 'full-peg'] as const);

/** 判定依据联合。 */
export type ForgetBasis = (typeof FORGET_BASES)[number];

/** 两档阀值（毫秒；§4「30 天＝30×24h」）。 */
export interface ForgetThresholds {
  /** 5 天档：未挂桩条目到点 ⇒ `text` 清空、`tokens` 保留（R9）。 */
  readonly fiveDaysMs: number;
  /** 30 天档：未挂桩 ⇒ 完全遗忘；挂桩／Like／期待闭合 ⇒ 只剩词元（R10／R11／R7）。 */
  readonly thirtyDaysMs: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** 缺省快照（与 `app/data/forget-stages.json` 逐项同值；自检比对两边，防止走样）。 */
export const FORGET_THRESHOLDS_DEFAULTS: ForgetThresholds = Object.freeze({
  fiveDaysMs: 5 * MS_PER_DAY,
  thirtyDaysMs: 30 * MS_PER_DAY,
});

function positiveIntOf(value: unknown, where: string, source: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    fail(`数据件 ${source} 的 ${where} 须为正整数（毫秒）：${JSON.stringify(value)}`);
  }
  return value;
}

/** **解析数据件**（纯函数；形状不对即抛，不补默认、不夹取）。 */
export function parseForgetStages(raw: unknown, source: string = FORGET_STAGES_FILE): ForgetThresholds {
  if (raw === null || typeof raw !== 'object') fail(`数据件 ${source} 顶层须为对象`);
  const bag = raw as Record<string, unknown>;
  if (bag['kind'] !== 'forget-stages') {
    fail(`数据件 ${source} 的 kind 应为 'forget-stages'：${JSON.stringify(bag['kind'])}`);
  }
  const params = bag['params'];
  if (params === null || typeof params !== 'object') fail(`数据件 ${source} 缺 params 对象`);
  const p = params as Record<string, unknown>;
  const fiveDaysMs = positiveIntOf(p['fiveDaysMs'], 'params.fiveDaysMs', source);
  const thirtyDaysMs = positiveIntOf(p['thirtyDaysMs'], 'params.thirtyDaysMs', source);
  if (!(fiveDaysMs < thirtyDaysMs)) {
    fail(`数据件 ${source} 的两档须 5 天 < 30 天：fiveDaysMs=${String(fiveDaysMs)} / thirtyDaysMs=${String(thirtyDaysMs)}`);
  }
  return Object.freeze({ fiveDaysMs, thirtyDaysMs });
}

let cached: ForgetThresholds | null = null;

/** **取料口**：读 `app/data/forget-stages.json`（进程内缓存；先例＝`forget-ttl.ts`）。 */
export function loadForgetStages(file: string = FORGET_STAGES_FILE): ForgetThresholds {
  if (cached !== null) return cached;
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    fail(`读不到数据件 ${file}（工作目录须为工作区根；判定路径上不允许兜底默认值）：${detail}`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/u, ''));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    fail(`数据件 ${file} 不是合法 JSON：${detail}`);
  }
  cached = parseForgetStages(raw, file);
  return cached;
}

/** 判定入参：三条挂桩口径（都能缺省＝false；缺省即「没有」是事实，不是猜）。 */
export interface ForgetFlags {
  /** R3：索引里挂过桩（`memory-index` 的 `pegs` 非空）。 */
  readonly peg?: boolean;
  /** R11：主动标记里有 `like`（**只影响展示与遗忘**，不改桩归属）。 */
  readonly like?: boolean;
  /** R7：期待链闭合 ⇒ 涉及条目**完整意义上按挂桩**。 */
  readonly fullPeg?: boolean;
  /** 阀值覆盖（缺省＝`FORGET_THRESHOLDS_DEFAULTS`；调用方用取料口 `loadForgetStages()` 给）。 */
  readonly thresholds?: ForgetThresholds;
}

/** 判定读数（不含条目内容；`applyForget` 与自检都用它）。 */
export interface ForgetVerdict {
  /** 落在哪一档（`kept`／`tokens-only`／`forgotten`）。 */
  readonly stage: ForgetStage;
  /** 按哪条口径判的（读数，便于对账 R7／R9／R10／R11）。 */
  readonly basis: ForgetBasis;
  /** 这条还看不看得见（`forgotten` ⇒ false）。 */
  readonly visible: boolean;
  /** 距条目 `at` 多长（毫秒；`now` 早于 `at` ⇒ 0，不倒算负龄）。 */
  readonly ageMs: number;
  /** 本次判定用的两档阀值（读数）。 */
  readonly thresholds: ForgetThresholds;
}

/** 一条遗忘后的条目（**投影**：可能 `text` 为空串；绝不写回块）。 */
export interface ForgottenEntry {
  /** 引用键（原样；指回块里的那条）。 */
  readonly ref: string;
  /** 条目时刻（原样，epoch 秒）。 */
  readonly at: number;
  /** 正文（`tokens-only`／`forgotten` ⇒ 空串；`kept` ⇒ 原文）。 */
  readonly text: string;
  /** 重要词元（R9「tokens 保留」：原样保留，不重抽、不过滤）。 */
  readonly tokens: readonly string[];
  /** 条目层级（原样）。 */
  readonly level: MemoryBlockLevel;
  /** 落在哪一档。 */
  readonly stage: ForgetStage;
  /** 还看不看得见。 */
  readonly visible: boolean;
  /** 按哪条口径判的。 */
  readonly basis: ForgetBasis;
  /** 距条目 `at` 多长（毫秒）。 */
  readonly ageMs: number;
}

/** 一条条目的形状校验（只读；不合形状即抛，不兜底）。 */
function entryOf(entry: MemoryBlockEntry): MemoryBlockEntry {
  if (entry === null || typeof entry !== 'object') fail(`条目须为对象：${JSON.stringify(entry)}`);
  if (typeof entry.ref !== 'string' || entry.ref.trim() === '') fail(`条目缺 ref：${JSON.stringify(entry)}`);
  if (typeof entry.at !== 'number' || !Number.isFinite(entry.at)) fail(`条目 at 须为有限数（epoch 秒）：${JSON.stringify(entry)}`);
  if (typeof entry.text !== 'string') fail(`条目 text 须为字符串：${JSON.stringify(entry)}`);
  if (!Array.isArray(entry.tokens)) fail(`条目 tokens 须为数组：${JSON.stringify(entry)}`);
  return entry;
}

function thresholdsOf(flags: ForgetFlags): ForgetThresholds {
  const given = flags.thresholds;
  if (given === undefined) return FORGET_THRESHOLDS_DEFAULTS;
  return parseForgetStages({
    kind: 'forget-stages',
    params: { fiveDaysMs: given.fiveDaysMs, thirtyDaysMs: given.thirtyDaysMs },
  }, '调用方给的 thresholds');
}

/**
 * **判定档位**（纯函数，不改任何东西）：
 * 1. 依据优先级：`full-peg`（R7）→ `pegged`（R3）→ `like`（R11）→ `unpegged`；
 * 2. 按挂桩的三条依据（`full-peg`／`pegged`／`like`）：`ageMs ≥ 30 天` ⇒ `tokens-only`，否则 `kept`；
 * 3. 未挂桩：`ageMs ≥ 30 天` ⇒ `forgotten`；`ageMs ≥ 5 天` ⇒ `tokens-only`；否则 `kept`。
 * 边界**左闭**（正好 5 天／30 天 ⇒ 进档）。
 */
export function forgetVerdictOf(now: number, entry: MemoryBlockEntry, flags: ForgetFlags = {}): ForgetVerdict {
  if (typeof now !== 'number' || !Number.isFinite(now)) fail(`now 须为有限数（epoch 秒）：${JSON.stringify(now)}`);
  const shaped = entryOf(entry);
  if (flags === null || typeof flags !== 'object') fail(`flags 须为对象：${JSON.stringify(flags)}`);
  const thresholds = thresholdsOf(flags);
  const basis: ForgetBasis = flags.fullPeg === true
    ? 'full-peg'
    : (flags.peg === true ? 'pegged' : (flags.like === true ? 'like' : 'unpegged'));
  const ageMs = Math.max(0, (now - shaped.at) * 1000);
  if (basis === 'unpegged') {
    const stage: ForgetStage = ageMs >= thresholds.thirtyDaysMs
      ? 'forgotten'
      : (ageMs >= thresholds.fiveDaysMs ? 'tokens-only' : 'kept');
    return Object.freeze({ stage, basis, visible: stage !== 'forgotten', ageMs, thresholds });
  }
  const stage: ForgetStage = ageMs >= thresholds.thirtyDaysMs ? 'tokens-only' : 'kept';
  return Object.freeze({ stage, basis, visible: true, ageMs, thresholds });
}

/**
 * **R9／R10／R11：算出一条条目的当前形态**（纯函数）。
 *
 * - 返回**新条目**：`ref/at/tokens/level` 原样；`text` 按档位保留或清空；
 * - **不改块**：入参 `entry` 一字不动，函数也不碰任何块（块只追加不可改）；
 * - 完全遗忘（`forgotten`）也返回一条（`text:''`、`tokens` 保留、`visible:false`）：
 *   删不删是读取层的事，判定层只给读数，不替调用方做「静默丢弃」。
 */
export function applyForget(now: number, entry: MemoryBlockEntry, flags: ForgetFlags = {}): ForgottenEntry {
  const verdict = forgetVerdictOf(now, entry, flags);
  const text = verdict.stage === 'kept' ? entry.text : '';
  return Object.freeze({
    ref: entry.ref,
    at: entry.at,
    text,
    tokens: Object.freeze([...entry.tokens]) as readonly string[],
    level: entry.level,
    stage: verdict.stage,
    visible: verdict.visible,
    basis: verdict.basis,
    ageMs: verdict.ageMs,
  });
}

/**
 * **从索引条目推出三条挂桩口径**（薄映射，不新增语义）：
 * - `peg`　＝`indexEntry.pegs.length > 0`（R3 只写索引）；
 * - `like` ＝`indexEntry.marks` 含 `'like'`（R11；Dislike 只做展示标记，不改保留档）；
 * - `fullPeg` 由调用方给（R7 期待链闭合是整理链的判定，不在索引里）。
 */
export function forgetFlagsOf(
  indexEntry: MemoryIndexEntry,
  options: { readonly fullPeg?: boolean; readonly thresholds?: ForgetThresholds } = {},
): ForgetFlags {
  if (indexEntry === null || typeof indexEntry !== 'object') fail(`索引条目须为对象：${JSON.stringify(indexEntry)}`);
  if (!Array.isArray(indexEntry.pegs) || !Array.isArray(indexEntry.marks)) {
    fail(`索引条目须带 pegs／marks 数组：${JSON.stringify(indexEntry)}`);
  }
  return Object.freeze({
    peg: indexEntry.pegs.length > 0,
    like: indexEntry.marks.includes('like'),
    ...(options.fullPeg === undefined ? {} : { fullPeg: options.fullPeg }),
    ...(options.thresholds === undefined ? {} : { thresholds: options.thresholds }),
  }) as ForgetFlags;
}
