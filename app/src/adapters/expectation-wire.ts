/**
 * adapters/expectation-wire.ts —— 〔R60〕**期待 ⇒ 渴望**这条链的装载口与两个实跑点（唯一读文件的地方）
 *
 * ## 为什么在这里
 * `core/memory/expectation-window.ts` 是纯函数（零 I/O）：识别／兑现／两阶段全部由调用方注入参数。
 * 本件就是那个调用方：读参数件（`app/data/expectation.json`）、读**期待台账**（`app/runtime/expectations.json`）、
 * 判兑现、算渴望、落盘、每次调用写一条读数（`app/runtime/readings/expectations.jsonl`，供窗口看）。
 *
 * ## 三个实跑点（`/turn` 上的次序是固定的）
 * ```
 * ⓪ recordPromises({sentence, at})            回合**开始**：他那句话带承诺性措辞 ⇒ 记一条**明示**期待（〔R87〕）
 * ① advanceExpectations({sentence, at})       回合**开始**：拿他这一轮的话判兑现 ⇒ 结账（信任位移）⇒ 算渴望 ⇒ 交出
 *    `{aff_longing}` 驱动值 ＋ `{aff_trust}` 位移量 ⇒ 入口把它们送进管线
 * ② recordExpectations({texts, at})           回合**结束**：把她这一轮的话（以及本轮整理出来的摘要）识别成期待 ⇒ 落台账
 * ```
 * 次序不能反：渴望是**这一轮开始时**的读数（窗口＝到上一轮为止的期待）；她这一轮新说出的期待
 * 要到**下一次**才可能被兑现（否则「刚说完就兑现」会把两阶段压平）。
 *
 * ## 口径（与 spec 逐条对上）
 * - 驱动源＝窗口里「被满足比例 ＋ 悬着比例」（`team/spec-longing-origin.md` §一 §二；〔R87〕所有者「渴望就是没被收的期待」）
 *   ——本件不读情绪单点、不借别的感情维；
 * - 两阶段（抗议 → 绝望）由 `core/memory/expectation-window.ts:longingOf` 的算式给出，**本件不再改形状**；
 * - 台账里一条期待都没有 ⇒ 渴望 `status:'missing'`（**无可算输入，不是 0**）⇒ 入口**不送驱动值**，
 *   s7 把该维记进 `skipped` 并带原话理由（这一条就是负控制 ③）。
 *
 * ## 〔R87〕两件新事
 * - **结账 ⇒ 信任**：`trustSettlementOf` 只交**位移量**（`{aff_trust: delta}`，一条染色），不碰基线；
 *   同时把这一笔写进心云（既有写口 `adapters/memory-store.ts:writeMemoryEntries`，不改库结构），
 *   并把「累计兑现比例」写回台账的 `stats` 块（账本自留统计，不依赖记忆）。
 * - **两型**：明示（他那句话的承诺措辞）／隐形（她的期待重复到 `habitCount` 次）。词表与曲线全在
 *   `app/data/expectation.json:params.promiseWords／kind／trust`，本件不写任何数值。
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { writeJsonAtomic } from '../core/cache/atomic.js';
import { commitDocumentDraft, openDocumentDraft } from '../core/persist/staging.js';
import { dirname, join } from 'node:path';

import { writeMemoryEntries } from './memory-store.js';
import { RUNTIME_MEMORY_FILE } from './turn-assembly.js';
import { readInitParams } from '../core/init/init-params.js';
import {
  detectExpectations,
  detectPromises,
  familyOf,
  judgeFulfillment,
  longingOf,
  requireExpectationAxes,
  requireExpectationConfig,
  trustSettlementOf,
  type ActLine,
  type ExpectationAxes,
  type ExpectationConfig,
  type ExpectationKind,
  type ExpectationRecord,
  type ExpectationShapeKey,
  type LongingReading,
  type ShapeSpec,
  type TrustSettlementItem,
  type TrustSettlementReading,
} from '../core/memory/expectation-window.js';

/** 参数件（唯一数值源）。 */
export const EXPECTATION_CONFIG_FILE = 'app/data/expectation.json';
/** 期待台账（产品落点）。 */
export const EXPECTATION_STORE_FILE = 'app/runtime/expectations.json';
/** 读数（一行一次调用；追加写，供窗口看）。 */
export const EXPECTATION_READINGS_FILE = 'app/runtime/readings/expectations.jsonl';

/** 台账的磁盘形状（与 `core/memory/expectation-window.ts:ExpectationRecord[]` 同形 ＋ 三格信封）。 */
export interface ExpectationStoreDisk {
  readonly kind: 'expectation-window';
  readonly version: 'expectation-window/v1';
  readonly updatedAt: number;
  readonly records: readonly ExpectationRecord[];
  /** 〔R87〕账本自留统计（累计兑现比例；不依赖记忆）。 */
  readonly stats?: ExpectationStoreStats;
}

function fail(message: string): never {
  throw new Error(`[expectation-wire] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读 JSON（缺文件 ⇒ `undefined`；坏 JSON ⇒ 抛，不静默当空）。 */
function readJsonMaybe(file: string): unknown {
  if (!existsSync(file)) return undefined;
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    fail(`${file}：解析失败（${error instanceof Error ? error.message : String(error)}）`);
  }
}

/** 数据件里的 `{value}` 包装 → 裸值（缺 `value` 抛：不猜默认值）。 */
function unwrap(value: unknown, path: string): unknown {
  if (!isRecord(value)) fail(`${path} 须为 {value, …}：${JSON.stringify(value)}`);
  if (value.value === undefined) fail(`${path} 缺 value（参数件每键都要 value）：${JSON.stringify(value)}`);
  return value.value;
}

/**
 * 〔B-38〕**一格派生量**：`{base, value, shape:{constructor, formula, derivedFrom, midpointValue, bounds}, bounds}`
 * ⇒ 锚（中点值）＋ 形状说明书。
 *
 * 缺 `shape`／`bounds`／`base` ⇒ **抛并点名**（不兜底成常量：19 个数不再允许「所有人一个值」）。
 * 同时逐位比对 `base === value === shape.midpointValue`：锚与数值格分家 ⇒ 抛。
 */
function unwrapShape(value: unknown, key: ExpectationShapeKey, path: string): { readonly anchor: number; readonly spec: ShapeSpec } {
  if (!isRecord(value)) fail(`${path} 须为 {base, value, shape, bounds}：${JSON.stringify(value)}`);
  if (value.base === undefined) fail(`${path} 缺 base（〔B-38〕派生量要有锚＝中点值）`);
  if (!isRecord(value.shape)) fail(`${path} 缺 shape 段（算式／derivedFrom／界；不许在代码里留默认值）`);
  if (!Array.isArray(value.bounds)) fail(`${path} 缺 bounds（[低, 高]）`);
  const anchor = value.base;
  if (typeof anchor !== 'number' || !Number.isFinite(anchor)) fail(`${path}.base 须为有限数：${JSON.stringify(anchor)}`);
  if (value.value !== anchor) fail(`${path}：base（${String(value.base)}）须与 value（${JSON.stringify(value.value)}）逐位相同（锚＝中点值）`);
  const midpointValue = value.shape['midpointValue'];
  if (midpointValue !== anchor) fail(`${path}：shape.midpointValue（${String(midpointValue)}）须与 base（${String(anchor)}）逐位相同`);
  const spec: ShapeSpec = {
    key,
    base: anchor,
    bounds: value.bounds as unknown as readonly [number, number],
    formula: String(value.shape['formula'] ?? ''),
    derivedFrom: Array.isArray(value.shape['derivedFrom']) ? (value.shape['derivedFrom'] as string[]) : [],
    constructor: String(value.shape['constructor'] ?? ''),
    midpointValue: midpointValue as number,
  };
  return { anchor, spec };
}

/**
 * **读期待参数件**（`app/data/expectation.json`）。
 * @throws 缺文件／缺段／缺 `value`／形状不对 —— 抛并点名（不兜底成默认值）。
 */
export function loadExpectationConfig(file: string = EXPECTATION_CONFIG_FILE): ExpectationConfig {
  const raw = readJsonMaybe(file);
  if (raw === undefined) fail(`读不到参数件：${file}（工作目录须为工作区根）`);
  if (!isRecord(raw)) fail(`${file} 须为 JSON 对象`);
  if (raw.kind !== 'expectation') fail(`${file} 的 kind 须为 'expectation'：${JSON.stringify(raw.kind)}`);
  const params = raw.params;
  if (!isRecord(params)) fail(`${file} 缺 params 段`);
  const dueWordsRaw = unwrap(params.dueWords, `${file}:params.dueWords`);
  if (!Array.isArray(dueWordsRaw)) fail(`${file}:params.dueWords.value 须为数组`);
  const longingRaw = params.longing;
  if (!isRecord(longingRaw)) fail(`${file} 缺 params.longing 段`);
  const longing: Record<string, unknown> = {};
  const shapes: Partial<Record<ExpectationShapeKey, ShapeSpec>> = {};
  /** 〔B-38〕一格派生量：取锚当数值，同时收下形状说明书（缺段抛并点名）。 */
  const takeShape = (raw: unknown, key: ExpectationShapeKey, path: string): void => {
    const { anchor, spec } = unwrapShape(raw, key, path);
    shapes[key] = spec;
    if (key.startsWith('longing.')) longing[key.slice('longing.'.length)] = anchor;
  };
  for (const key of ['base', 'gainSatisfied', 'gainProtest', 'lossDespair', 'protestSpan', 'despairSpan', 'floor', 'ceil', 'satisfiedHalfWeight'] as const) {
    takeShape(longingRaw[key], `longing.${key}`, `${file}:params.longing.${key}`);
  }
  longing['windowSamples'] = unwrap(longingRaw['windowSamples'], `${file}:params.longing.windowSamples`);
  // 〔R87〕两型的分量曲线 ＋ 结账曲线（缺段 ⇒ 抛，不兜底成「没有明示」「失约不降」）。
  const kindRaw = params.kind;
  if (!isRecord(kindRaw)) fail(`${file} 缺 params.kind 段（R87 两型曲线）`);
  const kind: Record<string, unknown> = {};
  for (const key of ['habitCount', 'explicitBase', 'explicitWordStep', 'explicitRepeatStep', 'implicitFloor', 'implicitCeil'] as const) {
    const { anchor, spec } = unwrapShape(kindRaw[key], `kind.${key}`, `${file}:params.kind.${key}`);
    shapes[`kind.${key}`] = spec;
    kind[key] = anchor;
  }
  const trustRaw = params.trust;
  if (!isRecord(trustRaw)) fail(`${file} 缺 params.trust 段（R87 结账曲线）`);
  const trust: Record<string, unknown> = {};
  for (const key of ['fulfillGain', 'missedLossExplicit', 'missedLossImplicit'] as const) {
    const { anchor, spec } = unwrapShape(trustRaw[key], `trust.${key}`, `${file}:params.trust.${key}`);
    shapes[`trust.${key}`] = spec;
    trust[key] = anchor;
  }
  const fulfillOverlapShape = unwrapShape(params.fulfillOverlap, 'fulfillOverlap', `${file}:params.fulfillOverlap`);
  shapes['fulfillOverlap'] = fulfillOverlapShape.spec;
  return requireExpectationConfig({
    wantWords: unwrap(params.wantWords, `${file}:params.wantWords`) as string[],
    dueWords: dueWordsRaw as { word: string; seconds: number }[],
    defaultDueSeconds: unwrap(params.defaultDueSeconds, `${file}:params.defaultDueSeconds`) as number,
    maxWhatChars: unwrap(params.maxWhatChars, `${file}:params.maxWhatChars`) as number,
    fulfillOverlap: fulfillOverlapShape.anchor,
    longing: longing as never,
    promiseWords: unwrap(params.promiseWords, `${file}:params.promiseWords`) as string[],
    kind: kind as never,
    trust: trust as never,
    shapes: shapes as never,
  });
}

/** 五根感情维（`character.affection` 里读）；三根人格轴（`initParams.personaAxes` 里读）。 */
const AFFECTION_AXIS_SOURCES = Object.freeze([
  { key: 'intimacy', dim: 'aff_intimacy' },
  { key: 'commitment', dim: 'aff_commitment' },
  { key: 'trust', dim: 'aff_trust' },
  { key: 'attachmentAnxiety', dim: 'aff_attach_anx' },
  { key: 'attachmentAvoidance', dim: 'aff_attach_avo' },
] as const);

/** 三根性格轴在 `initParams.personaAxes` 里的键（P1＝易感度、P2＝恢复速度、P4＝尽责；对照唯一来源 `preset-axis.json`）。 */
const PERSONA_AXIS_SOURCES = Object.freeze([
  { key: 'volatility', axis: 'P1' },
  { key: 'recovery', axis: 'P2' },
  { key: 'conscientiousness', axis: 'P4' },
] as const);

/**
 * 〔B-38〕**从断面读八根人格轴**（期待链 19 个派生量的自变量）。
 *
 * ```
 * 亲密／承诺／信任／依恋焦虑／依恋回避   ← 断面 character.affection.{aff_intimacy, aff_commitment, aff_trust, aff_attach_anx, aff_attach_avo}
 * 易感度／恢复速度／尽责               ← 断面 initParams.personaAxes.{P1, P2, P4}（＝per_volatility／per_recovery／per_conscientiousness）
 * ```
 * **缺任何一根 ⇒ 抛并点名**（不按 0.5 顶、不退回池化值）：19 个数不再允许「所有人一个值」。
 *
 * @param snapshotRaw 原始断面（`readSnapshotRaw` 的产出；`null` ＝没有断面）
 */
export function expectationAxesOfSnapshot(snapshotRaw: Record<string, unknown> | null): ExpectationAxes {
  if (snapshotRaw === null) {
    fail('没有断面 ⇒ 读不到期待链的八根人格轴（亲密／承诺／信任／焦虑／回避＋易感度／恢复速度／尽责）⇒ 19 个派生量一个都算不出来（不按 0.5 顶）');
  }
  const affectionRaw = isRecord(snapshotRaw['character']) && isRecord((snapshotRaw['character'] as Record<string, unknown>)['affection'])
    ? (snapshotRaw['character'] as Record<string, unknown>)['affection'] as Record<string, unknown>
    : undefined;
  const personaParams = readInitParams(snapshotRaw).params;
  const candidate: Record<string, unknown> = {};
  const missing: string[] = [];
  for (const source of AFFECTION_AXIS_SOURCES) {
    const value = affectionRaw === undefined ? undefined : affectionRaw[source.dim];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      missing.push(`${source.key}（断面 character.affection.${source.dim}）`);
      continue;
    }
    candidate[source.key] = value;
  }
  for (const source of PERSONA_AXIS_SOURCES) {
    const value = personaParams === null ? undefined : personaParams.personaAxes[source.axis];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      missing.push(`${source.key}（断面 initParams.personaAxes.${source.axis}）`);
      continue;
    }
    candidate[source.key] = value;
  }
  if (missing.length > 0) {
    fail(`期待链的人格轴缺 ${String(missing.length)} 项：${missing.join('；')} ⇒ 19 个派生量算不出来（缺轴抛、不按 0.5 顶）`);
  }
  return requireExpectationAxes(candidate as never);
}

/** 读台账（缺文件 ⇒ 空；坏形状 ⇒ 抛，不静默丢弃坏记录）。 */export function readExpectationStore(file: string = EXPECTATION_STORE_FILE): readonly ExpectationRecord[] {
  const raw = readJsonMaybe(file);
  if (raw === undefined) return Object.freeze([] as ExpectationRecord[]);
  if (!isRecord(raw)) fail(`${file} 须为 JSON 对象`);
  if (raw.kind !== 'expectation-window') fail(`${file} 的 kind 须为 'expectation-window'：${JSON.stringify(raw.kind)}`);
  const records = raw.records;
  if (!Array.isArray(records)) fail(`${file} 缺 records 数组（读不到就报错，不猜「没有期待」）`);
  return Object.freeze(records.map((row: unknown, index: number) => {
    if (!isRecord(row)) fail(`${file}:records[${String(index)}] 须为对象`);
    const state = String(row.state);
    if (!['pending', 'fulfilled', 'missed'].includes(state)) fail(`${file}:records[${String(index)}].state 不在册：${state}`);
    if (typeof row.id !== 'string' || row.id === '') fail(`${file}:records[${String(index)}].id 须为非空串`);
    if (typeof row.what !== 'string') fail(`${file}:records[${String(index)}].what 须为字符串`);
    for (const key of ['at', 'dueAt'] as const) {
      if (typeof row[key] !== 'number' || !Number.isFinite(row[key])) fail(`${file}:records[${String(index)}].${key} 须为有限数`);
    }
    const fulfilledAt = row.fulfilledAt === null || row.fulfilledAt === undefined
      ? null
      : (typeof row.fulfilledAt === 'number' && Number.isFinite(row.fulfilledAt) ? row.fulfilledAt : fail(`${file}:records[${String(index)}].fulfilledAt 须为有限数或 null`));
    const matchedBy = row.matchedBy === null || row.matchedBy === undefined ? null : String(row.matchedBy);
    const source = row.source === '摘要' ? '摘要' as const : '原话' as const;
    // 〔R87〕两型三格：缺了就抛（R60 之前的旧台账没有这三格 ⇒ 空库重记，不猜「当时是哪种期待」）。
    const kind = row.kind;
    if (kind !== 'explicit' && kind !== 'implicit') {
      fail(`${file}:records[${String(index)}].kind 须为 explicit／implicit（R87 起每条期待都要带型）：${JSON.stringify(kind)}`);
    }
    if (typeof row.weight !== 'number' || !Number.isFinite(row.weight) || row.weight < 0 || row.weight > 1) {
      fail(`${file}:records[${String(index)}].weight 须为 0..1 的有限数：${JSON.stringify(row.weight)}`);
    }
    if (typeof row.family !== 'string' || row.family === '') fail(`${file}:records[${String(index)}].family 须为非空串`);
    if (!Number.isInteger(row.hits) || (row.hits as number) < 1) fail(`${file}:records[${String(index)}].hits 须为 ≥1 的整数：${JSON.stringify(row.hits)}`);
    return Object.freeze({
      id: row.id, what: row.what, at: row.at as number, dueAt: row.dueAt as number,
      state: state as ExpectationRecord['state'], fulfilledAt, matchedBy, source,
      kind: kind as ExpectationKind, weight: row.weight, family: row.family, hits: row.hits as number,
    });
  }));
}

/** 〔R87〕台账自留统计（兑现比例；不依赖记忆）。 */
export interface ExpectationStoreStats {
  readonly fulfilled: number;
  readonly missed: number;
  readonly settled: number;
  readonly pending: number;
  readonly fulfilledRatio: number | null;
}

/** 写台账（原子写：先写 `.tmp` 再 rename；**写失败抛**，不静默）。 */
export function writeExpectationStore(
  file: string,
  records: readonly ExpectationRecord[],
  now: number,
  stats?: ExpectationStoreStats,
): ExpectationStoreDisk {
  const dir = dirname(file);
  mkdirSync(dir, { recursive: true });
  const disk: ExpectationStoreDisk = Object.freeze({
    kind: 'expectation-window' as const,
    version: 'expectation-window/v1' as const,
    updatedAt: now,
    records: Object.freeze(records.map((record) => Object.freeze({ ...record }))),
    ...(stats === undefined ? {} : { stats: Object.freeze({ ...stats }) }),
  });
  /* 草稿区：镜像 → 覆盖草稿 → 校验 → 提交；真实文件只在校验通过之后才被替换 */
  const spec = {
    file,
    schema: 'expectation-window/v1',
    writers: ['agent:expectation', 'system'] as const,
    stampSchema: false,
    validate: (doc: Readonly<Record<string, unknown>>) => (Array.isArray(doc['records']) ? null : 'records 必须是数组'),
  };
  const draft = openDocumentDraft(spec, { writer: 'agent:expectation', at: Math.floor(now), source: file });
  if (!draft.ok) throw new Error(`[expectation] 开草稿被拒绝：${draft.reason ?? '未知原因'}`);
  writeJsonAtomic(draft.path, { meta: { writer: 'agent:expectation', at: Math.floor(now), source: file }, doc: disk as unknown as Record<string, unknown> });
  const commit = commitDocumentDraft(spec, 'agent:expectation');
  if (!commit.ok) throw new Error(`[expectation] 提交被拒绝：${commit.reason ?? '未知原因'}`);
  return disk;
}

/** 追加一条读数（一行一条 JSON；目录缺 ⇒ 建）。 */
export function appendExpectationReading(reading: Record<string, unknown>, file: string = EXPECTATION_READINGS_FILE): void {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(reading)}\n`, 'utf8');
}

/** 一次「回合开始」的读数。 */
export interface ExpectationAdvanceReading {
  /** 这一轮被判成兑现的期待条数。 */
  readonly fulfilled: number;
  /** 这一轮到期而判成未兑现的条数。 */
  readonly missed: number;
  /** 仍然挂着的条数。 */
  readonly pending: number;
  /** 渴望读数（三态；`missing` ⇒ 入口**不送**驱动值）。 */
  readonly longing: LongingReading;
  /**
   * 〔R87〕**结账 ⇒ 信任**（读数：逐条贡献＋账本自留统计＋原话理由）。
   * `applied:false` ⇒ 这一轮没有新的定论 ⇒ 信任不动（`delta:0`，不是「失约没降」）。
   */
  readonly trust: TrustSettlementReading;
  /**
   * 〔R87〕要送进 s7 的**信任位移量**（`{aff_trust: delta}`；没有新定论／位移恰为 0 ⇒ `null`）。
   * 这是**染色**不是驱动值：基线一格不动，位移与回归腿并列落进 `composeDimension`。
   */
  readonly trustDelta: Readonly<Record<string, number>> | null;
  /** 要送进 s7 的驱动值（`longing` 有值 ⇒ `{aff_longing: value}`；否则 `null`）。 */
  readonly driverValues: Readonly<Record<string, number>> | null;
  /** 台账的条数（写盘后）。 */
  readonly records: number;
  /** 〔R87〕这一轮写进心云的结账记忆（`null` ⇒ 没有新定论，一笔都没写）。 */
  readonly memory: { readonly file: string; readonly written: number; readonly entryIds: readonly string[] } | null;
  readonly readingsFile: string;
}

/** 〔R87〕结账记忆的落点（心云＝产品记忆库；与 `adapters/turn-assembly.ts:RUNTIME_MEMORY_FILE` 同一份，不建第二份存储）。 */
export const EXPECTATION_MEMORY_FILE = RUNTIME_MEMORY_FILE;

/** 〔R87〕一次结账 ⇒ 一条**原始记录**写进心云（既有写口 `writeMemoryEntries`，不改库结构、幂等）。 */
export function writeSettlementMemories(input: {
  readonly items: readonly TrustSettlementItem[];
  readonly at: number;
  readonly memoryFile?: string;
}): { readonly file: string; readonly written: number; readonly entryIds: readonly string[] } {
  const file = input.memoryFile ?? EXPECTATION_MEMORY_FILE;
  if (input.items.length === 0) return Object.freeze({ file, written: 0, entryIds: Object.freeze([] as string[]) });
  const atSeconds = Math.floor(input.at / 1000);
  const entries = input.items.map((item) => {
    const text = `${item.state === 'fulfilled' ? '他兑现了' : '他失约了'}：${item.what}（承诺分量 ${item.weight.toFixed(4)}，${item.kind === 'explicit' ? '明示' : '隐形'}）`;
    return {
      id: `exp-settle-${item.id}`,
      text,
      memoryType: '情景' as const,
      quote: text,
      useCount: 0,
      useEpochSeconds: [atSeconds],
      pending: [
        'createdAtEpochSeconds／lastUsedAtEpochSeconds：结账时刻只给到秒，毫秒口径未载 ⇒ 只填 useEpochSeconds',
        'activation：统一初始激活值未标定（初始化清单.md L392 标定期）',
      ],
    };
  });
  const write = writeMemoryEntries(file, entries, atSeconds);
  return Object.freeze({ file, written: write.added + write.merged, entryIds: Object.freeze(entries.map((entry) => entry.id)) });
}

/**
 * **回合开始：判兑现 ⇒ 结账（信任位移）⇒ 算渴望**。
 *
 * @param input.sentence 他这一轮说的话（`''`／空白 ⇒ 本轮没有「他做了什么」可判，只判到期）
 * @param input.at       本轮时刻（epoch 毫秒）
 * @param input.memoryFile 〔R87〕结账记忆写到哪（缺省＝心云 `app/runtime/memory.json`；负控制／自测可换路径）
 * @throws 台账坏／参数件坏／写盘失败 —— 抛（不静默吞）
 */
export function advanceExpectations(input: {
  readonly sentence: string;
  readonly at: number;
  /** 〔B-38〕八根人格轴（19 个派生量的自变量；缺轴抛，不按 0.5 顶）。 */
  readonly axes: ExpectationAxes;
  readonly storeFile?: string;
  readonly configFile?: string;
  readonly readingsFile?: string;
  readonly memoryFile?: string;
}): ExpectationAdvanceReading {
  const config = loadExpectationConfig(input.configFile);
  const axes = requireExpectationAxes(input.axes);
  const file = input.storeFile ?? EXPECTATION_STORE_FILE;
  const records = readExpectationStore(file);
  const sentence = typeof input.sentence === 'string' ? input.sentence.trim() : '';
  const acts: readonly ActLine[] = sentence === '' ? [] : [Object.freeze({ at: input.at, text: sentence })];
  let fulfilled = 0;
  let missed = 0;
  const next = records.map((record) => {
    if (record.state !== 'pending') return record;
    const judged = judgeFulfillment(record, acts, input.at, config, axes);
    if (judged.state === 'fulfilled') fulfilled += 1;
    if (judged.state === 'missed') missed += 1;
    return judged;
  });
  const pending = next.filter((record) => record.state === 'pending').length;
  // 〔R87〕结账：只看这一轮**新定论**的记录（兑现 ⇒ 微升；失约 ⇒ 按分量降；悬着 ⇒ 不计）。
  const trust = trustSettlementOf(records, next, config, axes);
  const longing = longingOf(next, config, axes);
  writeExpectationStore(file, next, input.at, trust.stats);
  // 〔R87〕结账记忆：**只在调用方点明落点时才写**（产品路径 `ui-api` 点的是心云 `app/runtime/memory.json`）。
  // 为什么做成「点明才写」：`advanceExpectations` 也被自检／夹具直接调，默认写盘会把测试数据灌进真心云
  // （R87 自验时踩到过一次，见报告风险条）；写口本身仍是既有 `writeMemoryEntries`，一格结构没改。
  const memory = trust.items.length === 0 || input.memoryFile === undefined
    ? null
    : writeSettlementMemories({ items: trust.items, at: input.at, memoryFile: input.memoryFile });
  const driverValues = longing.status === 'resolved' && longing.value !== null ? Object.freeze({ aff_longing: longing.value }) : null;
  const trustDelta = trust.applied && Math.abs(trust.delta) > 0 ? Object.freeze({ aff_trust: trust.delta }) : null;
  const readingsFile = input.readingsFile ?? EXPECTATION_READINGS_FILE;
  appendExpectationReading(Object.freeze({
    step: 'advance', at: input.at, sentence, fulfilled, missed, pending,
    longing: { status: longing.status, value: longing.value, phase: longing.phase, samples: longing.samples, pendingRatio: longing.pendingRatio, why: longing.why, shape: longing.shape },
    trust: {
      applied: trust.applied, delta: trust.delta, stats: trust.stats, why: trust.why,
      items: trust.items.map((item) => ({ id: item.id, what: item.what, kind: item.kind, weight: item.weight, state: item.state, contribution: item.contribution })),
    },
    memory,
  }), readingsFile);
  return Object.freeze({
    fulfilled, missed, pending, longing, trust, trustDelta, driverValues,
    records: next.length, memory, readingsFile,
  });
}

const DMath = { abs: (value: number): number => (value < 0 ? -value : value) };

/** 一次「回合结束：记期待」的读数。 */
export interface ExpectationRecordReading {
  /** 这一轮识别出来的新期待（逐条原文）。 */
  readonly created: readonly ExpectationRecord[];
  /** 因为 id 已存在而跳过的条数（幂等）。 */
  readonly skipped: number;
  /** 〔R87〕因为同类期待（`family`）到次数而**升格**成隐形的条数。 */
  readonly promoted: number;
  readonly records: number;
  readonly readingsFile: string;
}

/** 台账里 `family ⇒ 已有条数`（惯例计数的输入；〔R87〕）。 */
export function habitHistoryOf(records: readonly ExpectationRecord[]): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const record of records) out[record.family] = (out[record.family] ?? 0) + 1;
  return Object.freeze(out);
}

/**
 * **回合结束：识别期待 ⇒ 落台账**（幂等：id 已存在就不重复记）。
 *
 * 〔R87〕同类计数：`family` 在台账里已有次数 ⇒ 这一条是第几次；到 `habitCount` 次即升 `implicit`。
 *
 * @param input.texts 文本源（她那句话的原文／本轮整理出来的摘要），逐条给 `source`
 */
export function recordExpectations(input: {
  readonly texts: readonly { readonly text: string; readonly source?: '摘要' | '原话' }[];
  readonly at: number;
  /** 〔B-38〕八根人格轴（两型曲线的六参数由它现算；缺轴抛，不按 0.5 顶）。 */
  readonly axes: ExpectationAxes;
  readonly storeFile?: string;
  readonly configFile?: string;
  readonly readingsFile?: string;
}): ExpectationRecordReading {
  const config = loadExpectationConfig(input.configFile);
  const axes = requireExpectationAxes(input.axes);
  const file = input.storeFile ?? EXPECTATION_STORE_FILE;
  const records = readExpectationStore(file);
  const known = new Set(records.map((record) => record.id));
  const history: Record<string, number> = { ...habitHistoryOf(records) };
  const created: ExpectationRecord[] = [];
  let skipped = 0;
  let promoted = 0;
  for (const [textIndex, item] of input.texts.entries()) {
    // id 前缀带**文本源序号**：同一轮里「她那句话」与「整理出来的摘要」各自的第 n 条不会撞成同一个 id。
    const found = detectExpectations(item.text, input.at, config, axes, { source: item.source ?? '原话', idPrefix: `${String(input.at)}-${String(textIndex + 1)}`, history });
    for (const record of found) {
      if (known.has(record.id)) { skipped += 1; continue; }
      known.add(record.id);
      history[record.family] = record.hits;
      if (record.kind === 'implicit' && record.hits === config.kind.habitCount) promoted += 1;
      created.push(record);
    }
  }
  const next = created.length === 0 ? records : Object.freeze([...records, ...created]);
  if (created.length > 0) writeExpectationStore(file, next, input.at);
  const readingsFile = input.readingsFile ?? EXPECTATION_READINGS_FILE;
  appendExpectationReading(Object.freeze({
    step: 'record', at: input.at,
    created: created.map((record) => ({ id: record.id, what: record.what, dueAt: record.dueAt, source: record.source, kind: record.kind, weight: record.weight, hits: record.hits })),
    skipped, promoted, records: next.length,
  }), readingsFile);
  return Object.freeze({ created: Object.freeze(created), skipped, promoted, records: next.length, readingsFile });
}

/**
 * 〔R87〕**回合开始：记明示承诺**（他那句话带承诺性措辞 ⇒ 一条 `kind:'explicit'` 期待）。
 *
 * 与 `recordExpectations` 分开：两型的账不互相顶（`family` 前缀 `承诺:`），
 * 且这句话同时可以兑现一条旧期待、又许下一个新承诺——两件事都做，互不吞。
 */
export function recordPromises(input: {
  readonly sentence: string;
  readonly at: number;
  /** 〔B-38〕八根人格轴（明示曲线的六参数由它现算；缺轴抛，不按 0.5 顶）。 */
  readonly axes: ExpectationAxes;
  readonly storeFile?: string;
  readonly configFile?: string;
  readonly readingsFile?: string;
}): ExpectationRecordReading {
  const config = loadExpectationConfig(input.configFile);
  const axes = requireExpectationAxes(input.axes);
  const file = input.storeFile ?? EXPECTATION_STORE_FILE;
  const records = readExpectationStore(file);
  const known = new Set(records.map((record) => record.id));
  const history = habitHistoryOf(records);
  const found = detectPromises(input.sentence, input.at, config, axes, { idPrefix: String(input.at), history });
  const created: ExpectationRecord[] = [];
  let skipped = 0;
  for (const record of found) {
    if (known.has(record.id)) { skipped += 1; continue; }
    known.add(record.id);
    created.push(record);
  }
  const next = created.length === 0 ? records : Object.freeze([...records, ...created]);
  if (created.length > 0) writeExpectationStore(file, next, input.at);
  const readingsFile = input.readingsFile ?? EXPECTATION_READINGS_FILE;
  appendExpectationReading(Object.freeze({
    step: 'promise', at: input.at, sentence: input.sentence,
    created: created.map((record) => ({ id: record.id, what: record.what, dueAt: record.dueAt, kind: record.kind, weight: record.weight, hits: record.hits })),
    skipped, records: next.length,
  }), readingsFile);
  return Object.freeze({ created: Object.freeze(created), skipped, promoted: 0, records: next.length, readingsFile });
}

/** 只读：按台账算一次渴望（不写盘；供入口读数与自检复用）。〔B-38〕`axes` 必填（缺轴抛）。 */
export function longingOfStore(input: { readonly axes: ExpectationAxes; readonly storeFile?: string; readonly configFile?: string }): LongingReading {
  const config = loadExpectationConfig(input.configFile);
  const axes = requireExpectationAxes(input.axes);
  return longingOf(readExpectationStore(input.storeFile ?? EXPECTATION_STORE_FILE), config, axes);
}
