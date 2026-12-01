/**
 * core/memory/forget-ddl.ts —— 〔H312·ddl〕**遗忘 DDL 定档（含泛化程度 ties）**
 *
 * ## 为什么有这个件
 * `team/spec-forgetting-ddl.md` §二 只把「程度 → 四档」写成表（1 小时／1 个时段／5 天／30 天），
 * 代码里从来没有把「一条记忆该活多久」算出来的地方：`TidyPegEntry` 带 `ties` 字段，但落库后没人用它。
 * 所有者 H312 裁定逐字「哪里都接不上，不就说明这个记忆太泛化了吗」「接不上就是太泛」「泛化程度决定 DDL」
 * ⇒ 本件把定档落成**纯函数**：
 * ```
 * 具体（ties=0）  ⇒ 按关联级：核心线 30 天／直接 5 天／间接 1 个时段／挂不上核心 1 小时
 * 泛化+1（ties=1）⇒ 1 个时段（次短档）
 * 泛化+2（ties≥2）⇒ 1 小时（最短档）
 * 太泛（三跑打平／接不上任何桩）⇒ 1 小时（最短档）
 * ```
 * 表本体在 `app/data/forget-ddl.json`（逐行写依据）；本件的常量只是它的缺省快照，`app/scripts/h312-forget-ddl-check.mjs` 逐项比对。
 *
 * ## 「时段」的毫秒数
 * 时段表（`core/subconscious/daypart.ts:DAYPART_WINDOWS`）的段长是 2–4 小时（清晨 4／上午 3／中午 2／
 * 下午 4／晚上 4／睡前 4／熬夜 3）。DDL 取**最长段 4 小时**（14400000ms）：到期即删的尺子只能用上界，
 * 取短段会把「一整个时段还没过完」的记忆提早删掉。这是团队构造，写进数据件可调。
 *
 * ## 纪律
 * 纯函数（`parseForgetDdlTable`／`generalizationOf`／`forgetDdlOf`）：不读时钟／环境／随机，不发请求；
 * 入参不动、返回冻结新对象；表坏／档位引用不存在／ties 非法一律抛（不猜、不兜底）。
 * 唯一读盘入口是 `loadForgetDdlTable`（取料口，不在判定路径上；按进程缓存，先例＝`tidy-vote.ts:loadTidyVoteParams`）。
 *
 * ## 未接线（如实登记，不编造调用点）
 * 本件只给「一条记忆该活多久」的算法与表。**「到点删除」仍没有产品调用点**：`spec-forgetting-ddl.md` §五 说
 * 删除发生在睡眠结算，而睡眠结算链（`core/subconscious/sleep-settle.ts`）持有的是潜意识库 `Store`，
 * 里面既没有 tidy 库也没有桩 entries（H310／H311 已两次登记同一处缺口）。所以本单不新造删除路由，
 * 只把算法落地并由 `app/scripts/h312-forget-ddl-check.mjs` 用 H302 的 ties 读数逐条算出分布作证据。
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// ─────────────────────────────────────────────────────────────────────────────
// 形状
// ─────────────────────────────────────────────────────────────────────────────

/** 数据件路径（取料口用；本件常量区不读文件）。 */
export const FORGET_DDL_PATH = 'app/data/forget-ddl.json';

/** 关联级（`none`＝挂不上核心／与核心无任何关联）。 */
export const FORGET_RELATIONS = Object.freeze(['core', 'direct', 'indirect', 'none'] as const);
export type ForgetRelation = (typeof FORGET_RELATIONS)[number];

/** 四档的缺省快照（与数据件 `ladder` 逐项同值；`h312-forget-ddl-check.mjs` T1 比对）。 */
export const FORGET_DDL_ONE_HOUR_MS = 60 * 60 * 1000;
export const FORGET_DDL_ONE_DAYPART_MS = 4 * 60 * 60 * 1000;
export const FORGET_DDL_FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
export const FORGET_DDL_THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/** 太泛池 TTL 的缺省快照（与数据件 `tooGeneric.ttlMs`／`tidy-vote.json:params.tooGenericTtlMs` 同值）。 */
export const FORGET_DDL_TOO_GENERIC_TTL_MS = 60 * 60 * 1000;

/** 档位顺序（rank 1..4；「降到次短」＝rank 2）。 */
export const FORGET_DDL_TIER_ORDER = Object.freeze(['one-hour', 'one-daypart', 'five-days', 'thirty-days'] as const);
export type ForgetDdlTierId = (typeof FORGET_DDL_TIER_ORDER)[number];

/** 一个档位。 */
export interface ForgetDdlTier {
  readonly id: ForgetDdlTierId;
  readonly rank: number;
  readonly label: string;
  readonly ttlMs: number;
  readonly basis: string;
}

/** 定档表的一行（`relation:'*'`＝与关联级无关）。 */
export interface ForgetDdlRow {
  readonly id: string;
  /** 关联级；`'*'` 表示泛化行（不看关联）。 */
  readonly relation: ForgetRelation | '*';
  /** 泛化程度（0＝具体／1＝泛化+1／2＝泛化+2／3＝太泛）。 */
  readonly ties: number;
  readonly ttlTier: ForgetDdlTierId;
  readonly when: string;
  readonly basis: string;
}

/** 定档表（读出来就是冻结的、已校验的）。 */
export interface ForgetDdlTable {
  readonly kind: string;
  readonly version: number;
  readonly source: string;
  readonly tiers: readonly ForgetDdlTier[];
  readonly rows: readonly ForgetDdlRow[];
  readonly tooGenericTtlMs: number;
}

/** 定档入参。`tooGeneric:true` ⇒ 太泛（不看 relation／ties）。 */
export interface ForgetDdlInput {
  readonly ties: number;
  /** 关联级；泛化行（ties ≥1）与太泛行可不给。具体行（ties=0）不给 ⇒ 抛（不猜关联）。 */
  readonly relation?: ForgetRelation;
  readonly tooGeneric?: boolean;
}

/** 一次定档的读数（带来源行，读数可回溯到表）。 */
export interface ForgetDdlReading {
  /** 泛化程度：0 具体／1 泛化+1／2 泛化+2／3 太泛。 */
  readonly generalization: 0 | 1 | 2 | 3;
  readonly relation: ForgetRelation | null;
  readonly tierId: ForgetDdlTierId;
  readonly label: string;
  readonly ttlMs: number;
  readonly rowId: string;
  readonly basis: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// 校验 + 解析（纯函数）
// ─────────────────────────────────────────────────────────────────────────────

function requireText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value === '') fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

function requireInt(value: unknown, where: string, min: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
    fail(`${where} 须为 ≥${String(min)} 的整数：${JSON.stringify(value)}`);
  }
  return value;
}

/** 泛化程度：太泛 ⇒ 3；ties ≥2 ⇒ 2；ties = 1 ⇒ 1；ties = 0 ⇒ 0。 */
export function generalizationOf(ties: unknown, tooGeneric: boolean = false): 0 | 1 | 2 | 3 {
  const value = requireInt(ties, 'generalizationOf.ties', 0);
  if (tooGeneric) return 3;
  if (value >= 2) return 2;
  if (value === 1) return 1;
  return 0;
}

/**
 * **解析定档表**（纯函数）：档位必须 rank 1..4 齐全、`ttlMs` 沿 rank 严格递增、行引用的档位必须存在、
 * 行覆盖「具体×四个关联级 ＋ 泛化+1／+2 ＋ 太泛」全部情形；缺一即抛（不补默认）。
 */
export function parseForgetDdlTable(raw: unknown, source: string = FORGET_DDL_PATH): ForgetDdlTable {
  if (!isRecord(raw)) fail(`parseForgetDdlTable 入参须为对象（${source}）：${JSON.stringify(raw)}`);
  if (raw.kind !== 'forget-ddl-table') fail(`定档表 kind 不符（${source}）：${JSON.stringify(raw.kind)}`);
  const version = requireInt(raw.version, `定档表 version（${source}）`, 1);
  const sourceText = requireText(raw.source, `定档表 source（${source}）`);
  const tiers = parseLadder(raw.ladder, source);
  const tierById = new Map(tiers.map((tier) => [tier.id, tier] as const));
  if (!tierById.has('one-hour') || !tierById.has('one-daypart')) fail(`定档表缺最短档或次短档（${source}）`);
  const rows = parseRows(raw.rows, tierById, source);
  assertCoverage(rows, source);
  const tooGenericTtlMs = parseTooGenericTtlMs(raw.tooGeneric, tierById.get('one-hour') as ForgetDdlTier, source);
  return Object.freeze({
    kind: 'forget-ddl-table',
    version,
    source: sourceText,
    tiers: Object.freeze(tiers),
    rows: Object.freeze(rows),
    tooGenericTtlMs,
  });
}

/** 解析 ladder（纯函数）：rank 顺序＝ladder 顺序、ttlMs 沿 rank 严格递增、id 不重复。 */
function parseLadder(raw: unknown, source: string): ForgetDdlTier[] {
  if (!Array.isArray(raw) || raw.length !== FORGET_DDL_TIER_ORDER.length) {
    fail(`定档表 ladder 须为 ${String(FORGET_DDL_TIER_ORDER.length)} 项（${source}）：${JSON.stringify(raw)}`);
  }
  const tiers: ForgetDdlTier[] = [];
  let previousTtl = 0;
  raw.forEach((item: unknown, index) => {
    const where = `定档表 ladder[${String(index)}]（${source}）`;
    if (!isRecord(item)) fail(`${where} 须为对象：${JSON.stringify(item)}`);
    const id = requireText(item.id, `${where}.id`) as ForgetDdlTierId;
    if (!(FORGET_DDL_TIER_ORDER as readonly string[]).includes(id)) {
      fail(`${where}.id 不是已知档位（${FORGET_DDL_TIER_ORDER.join('｜')}）：${JSON.stringify(id)}`);
    }
    const rank = requireInt(item.rank, `${where}.rank`, 1);
    if (rank !== index + 1) fail(`${where}.rank 须为 ${String(index + 1)}（顺序即 ladder 顺序）：${String(rank)}`);
    if (tiers.some((tier) => tier.id === id)) fail(`${where}.id 重复：${JSON.stringify(id)}`);
    const ttlMs = requireInt(item.ttlMs, `${where}.ttlMs`, 1);
    if (ttlMs <= previousTtl) {
      fail(`${where}.ttlMs 须沿 rank 严格递增（上一档 ${String(previousTtl)}，本档 ${String(ttlMs)}）——档位顺序塌了就讲不了「降到次短」`);
    }
    previousTtl = ttlMs;
    tiers.push(Object.freeze({
      id,
      rank,
      label: requireText(item.label, `${where}.label`),
      ttlMs,
      basis: requireText(item.basis, `${where}.basis`),
    }));
  });
  return tiers;
}

/** 解析 rows（纯函数）：relation 只认四个关联级或 `'*'`、ties ∈ 0..3、ttlTier 必须是已解析的档位。 */
function parseRows(raw: unknown, tierById: ReadonlyMap<string, ForgetDdlTier>, source: string): ForgetDdlRow[] {
  if (!Array.isArray(raw) || raw.length === 0) fail(`定档表 rows 须为非空数组（${source}）`);
  const rows: ForgetDdlRow[] = [];
  raw.forEach((item: unknown, index) => {
    const where = `定档表 rows[${String(index)}]（${source}）`;
    if (!isRecord(item)) fail(`${where} 须为对象：${JSON.stringify(item)}`);
    const relationText = requireText(item.relation, `${where}.relation`);
    const relation = relationText === '*'
      ? '*'
      : (FORGET_RELATIONS as readonly string[]).includes(relationText)
        ? (relationText as ForgetRelation)
        : fail(`${where}.relation 须为 ${FORGET_RELATIONS.join('｜')} 或 '*'：${JSON.stringify(relationText)}`);
    const ties = requireInt(item.ties, `${where}.ties`, 0);
    if (ties > 3) fail(`${where}.ties 须为 0..3（0 具体／1 泛化+1／2 泛化+2／3 太泛）：${String(ties)}`);
    const ttlTier = requireText(item.ttlTier, `${where}.ttlTier`) as ForgetDdlTierId;
    if (!tierById.has(ttlTier)) fail(`${where}.ttlTier 引用了不存在的档位：${JSON.stringify(ttlTier)}`);
    rows.push(Object.freeze({
      id: requireText(item.id, `${where}.id`),
      relation,
      ties,
      ttlTier,
      when: requireText(item.when, `${where}.when`),
      basis: requireText(item.basis, `${where}.basis`),
    }));
  });
  return rows;
}

/** 覆盖性：ties=0 ⇒ 四个关联级各一行；ties 1／2／3 ⇒ 各一行（缺一即抛，不补默认）。 */
function assertCoverage(rows: readonly ForgetDdlRow[], source: string): void {
  for (const relation of FORGET_RELATIONS) {
    if (!rows.some((row) => row.ties === 0 && row.relation === relation)) {
      fail(`定档表缺「具体（ties=0）× 关联级 ${relation}」那一行（${source}）`);
    }
  }
  for (const ties of [1, 2, 3]) {
    if (!rows.some((row) => row.ties === ties)) fail(`定档表缺 ties=${String(ties)} 那一行（${source}）`);
  }
}

/** 太泛 TTL 必须等于最短档（太泛＝最短档 1 小时；两处走样即抛）。 */
function parseTooGenericTtlMs(raw: unknown, oneHour: ForgetDdlTier, source: string): number {
  if (!isRecord(raw)) fail(`定档表缺 tooGeneric（${source}）`);
  const tooGenericTtlMs = requireInt(raw.ttlMs, `定档表 tooGeneric.ttlMs（${source}）`, 1);
  if (tooGenericTtlMs !== oneHour.ttlMs) {
    fail(`定档表 tooGeneric.ttlMs=${String(tooGenericTtlMs)} 必须等于最短档 one-hour.ttlMs=${String(oneHour.ttlMs)}（太泛＝最短档，${source}）`);
  }
  return tooGenericTtlMs;
}

let forgetTableCache: { readonly file: string; readonly table: ForgetDdlTable } | null = null;

/** 数据件路径：从 cwd 起向上找 ≤4 层（与 `tidy-vote.ts:paramsFileOf` 同一口径）；找不到就抛。 */
function tableFileOf(relative: string): string {
  const candidates: string[] = [];
  let base = cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    candidates.push(join(base, relative));
    base = join(base, '..');
  }
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  return fail(`找不到定档表 ${relative}（试过：${candidates.join('｜')}）`);
}

/** **读取定档表**（取料口，不在判定路径上）：首次读盘后按进程缓存。 */
export function loadForgetDdlTable(file: string = FORGET_DDL_PATH): ForgetDdlTable {
  if (forgetTableCache !== null && forgetTableCache.file === file) return forgetTableCache.table;
  const absolute = tableFileOf(file);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(absolute, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    fail(`定档表 ${file} 读不出来：${error instanceof Error ? error.message : String(error)}`);
  }
  const table = parseForgetDdlTable(parsed, file);
  if (file === FORGET_DDL_PATH) forgetTableCache = Object.freeze({ file, table });
  return table;
}

/**
 * **定档**（纯函数）：`(relation, ties, tooGeneric)` ⇒ 该条记忆的 DDL。
 *
 * - `tooGeneric:true` ⇒ 太泛行（最短档）；`ties ≥2` ⇒ 泛化+2；`ties === 1` ⇒ 泛化+1；
 * - `ties === 0` ⇒ 具体行，**必须**给 relation（不给 ⇒ 抛：关联级猜不出来，不默认 core/direct）。
 */
export function forgetDdlOf(input: ForgetDdlInput, table: ForgetDdlTable = loadForgetDdlTable()): ForgetDdlReading {
  if (!isRecord(input)) fail(`forgetDdlOf 入参须为对象：${JSON.stringify(input)}`);
  const tooGeneric = input.tooGeneric === undefined ? false : input.tooGeneric;
  if (typeof tooGeneric !== 'boolean') fail(`forgetDdlOf.tooGeneric 须为布尔：${JSON.stringify(tooGeneric)}`);
  const generalization = generalizationOf(input.ties, tooGeneric);
  let relation: ForgetRelation | null = null;
  if (generalization === 0) {
    const raw = input.relation;
    if (raw === undefined) {
      fail(`forgetDdlOf：ties=0（具体）时必须给 relation（${FORGET_RELATIONS.join('｜')}）——关联级猜不出来，不默认`);
    }
    if (!(FORGET_RELATIONS as readonly string[]).includes(raw as string)) {
      fail(`forgetDdlOf.relation 须为 ${FORGET_RELATIONS.join('｜')}：${JSON.stringify(raw)}`);
    }
    relation = raw as ForgetRelation;
  }
  const row = table.rows.find((candidate) => candidate.ties === generalization
    && (candidate.relation === '*' || candidate.relation === relation));
  if (row === undefined) {
    fail(`定档表里没有对应行（generalization=${String(generalization)}，relation=${String(relation)}）`);
  }
  const tier = table.tiers.find((candidate) => candidate.id === row.ttlTier);
  if (tier === undefined) fail(`定档表行 ${row.id} 引用的档位 ${row.ttlTier} 不存在`);
  return Object.freeze({
    generalization,
    relation,
    tierId: tier.id,
    label: tier.label,
    ttlMs: tier.ttlMs,
    rowId: row.id,
    basis: `${row.basis}｜档位依据：${tier.basis}`,
  });
}
