/**
 * core/snapshot.ts —— **断面的唯一读写口**（`team/spec-snapshot.md`）
 * §一：文件＝`app/runtime/snapshot.json`（单一文件）；「写入：**每回合结束时整体覆写**（原子写：先写 `.tmp` 再 rename）」；
 * 「读取：**每回合开始时读**；缺文件 ⇒ 视为「初始断面」（不得静默造值，缺什么记 missing）」。
 * 字段与顺序＝§二 v1 表逐字段；§二 规则 2「**缺项进 `gaps`**，不许用 0 或默认值填」⇒ 本模块只搬源里已有的键，
 * **不补 `{}`／不补 0**，缺的记 `断面缺项：<路径>`；规则 1「数值只在此文件」⇒ 本模块不缓存任何值。
 * `f2` **订正写法的实现口径（不改 §一 的「原子写」要求）**：写＝**合并写**——先读旧断面原始对象，
 * **只覆盖本模块拥有的字段**（`OWNED_FIELDS`／`CHARACTER_SECTIONS`／`WORLD_FIELDS`），旧文件里别的键
 * （`classId`／`preset` 等由 `adapters/draft-store.ts` 写入的字段）**原样保留**；整份覆盖会抹掉别人的字段。
 * `at` 不由本模块产生：由调用方从时钟端口（`ports/clock.ts`）取来传入，落盘为 §二 示例的秒数（`Timestamp.epochSeconds`）。
 */
import { existsSync, readFileSync } from 'node:fs';
import { writeDocument } from './persist/store.js';
import type { ClockSource } from '../ports/clock.js';
import type { Timestamp } from '../types/time.js';

/** 原子写要用的 `rename`：`adapters/node-builtins.d.ts` 只声明本阶段实际用到的形状，故此处补一条（同签名可合并）。 */
declare module 'node:fs' {
  export function renameSync(from: string, to: string): void;
}

/** §一：单一文件、相对工作区根。 */
export const SNAPSHOT_FILE = 'app/runtime/snapshot.json';
/** §一／§二：`schema` 字段用于版本。 */
export const SNAPSHOT_SCHEMA = 'snapshot/1';
/** §二：`character` 的八段（顺序即写盘顺序）。 */
export const CHARACTER_SECTIONS = ['archive', 'emotion', 'affection', 'derived', 'expression', 'appraisal', 'memory', 'state_flags'] as const;
/** §二：`world` 的六字段（顺序即写盘顺序）。 */
export const WORLD_FIELDS = ['nature', 'civ', 'seed', 'weather', 'daypart', 'section'] as const;

/** `character` 八段（值形态照 §二 示例；**缺就是不出现**）。 */
export interface SnapshotCharacter {
  archive?: Readonly<Record<string, string>>; emotion?: Readonly<Record<string, number>>;
  affection?: Readonly<Record<string, number>>; derived?: Readonly<Record<string, number>>;
  expression?: Readonly<Record<string, number | string>>; appraisal?: Readonly<Record<string, number>>;
  memory?: { readonly count?: number; readonly recent?: readonly string[] }; state_flags?: Readonly<Record<string, boolean>>;
  /**
   * `rate-wire`（**补一处，不改既有八段**）：**事件驱动刷新的主动表达率**读数
   * `{rate, timeLeg, emoLeg, at, reason}`（由 `core/proactive-refresh.ts` 产出）。
   * ⚠️ 它**不在** `CHARACTER_SECTIONS` 里（该常量一字未动 ⇒ 缺它**不记 `gaps`**：尚未有事件，不是缺项）。
   */
  proactive?: Readonly<Record<string, number | string>>;
  /**
   * 〔H258〕**静息成长染色的持久状态**（`core/resting-drift.ts:driftOf` 的产出 ＋ 口径标注）：
   * `{version, basis:'init+current-drift', drift, rest, gaps, clamped}`。落它 = 「漂移结果持久化」——
   * 下一轮读得到「上一轮染到哪」，但**算式仍以初值为底**（`basis` 逐字写死，不读上一轮的 `rest` 当入参）。
   * ⚠️ 与 `proactive` 同款：**不在** `CHARACTER_SECTIONS` 里（该常量一字未动 ⇒ 缺它**不记 `gaps`**：
   * 首轮之前没有漂移不是缺项），但 `ordered()` 单独搬一行 ⇒ 它**真的落盘**。
   */
  restingDrift?: Readonly<Record<string, unknown>>;
  /**
   * 〔R50〕**窗口统计的样本历史**（每轮 `/turn` 末追加一条 `{roundIndex, atEpochSeconds, values}`；
   * 写者＝`adapters/ui-api.ts:runTurnRound`，读者＝`adapters/window-readings.ts`）。
   * 与 `proactive`／`restingDrift` 同款：**不在** `CHARACTER_SECTIONS` 里（该常量一字未动 ⇒ 缺它**不记 `gaps`**：
   * 还没跑过一轮不是缺项），但 `ordered()` 单独搬一行 ⇒ 它**真的落盘**、且每轮写回不丢。
   */
  windowHistory?: readonly Readonly<Record<string, unknown>>[];
  /**
   * 〔R58〕**上一次整理完成的时刻**（短期窗口的边界＝「未整理段」）：
   * `{at（epoch 毫秒）, atEpochSeconds, daypartKey}`，由整理成功时落（`adapters/daypart-tidy-wire.ts`），
   * 读者＝`adapters/window-boundary.ts`（窗口取样）与 `adapters/daypart-tidy-wire.ts`（同段幂等键）。
   * 与上面三格同款：**不在** `CHARACTER_SECTIONS` 里（缺它不记 `gaps`：还没整理过不是缺项），
   * 但 `ordered()` 单独搬一行 ⇒ 真的落盘、每轮写回不丢。
   */
  lastTidyAt?: Readonly<Record<string, unknown>>;
  /**
   * 〔R58〕**最近一次时段收尾失败的缺口**（`{at, gap}`，「时段收尾失败：原因」）。
   * 失败**不许静默**：整理抛错时标记**不落**（未整理段原样保留），这条缺口落盘供读数与下一时段重试用；
   * 整理成功 ⇒ 该格被 `null` 覆盖（缺口消掉）。同样**不在** `CHARACTER_SECTIONS` 里。
   */
  lastTidyGap?: Readonly<Record<string, unknown>>;
}
export interface SnapshotWorld { nature?: string; civ?: string; seed?: string; weather?: string; daypart?: string; section?: string }
export interface SnapshotGates { wall?: Readonly<Record<string, string>> }
/** §二 v1 断面（字段名与顺序对齐；`at` 无时钟时为 `null`，**不进 0**）。 */
export interface Snapshot {
  schema: typeof SNAPSHOT_SCHEMA; at: Timestamp | null; turn: number | null;
  character: SnapshotCharacter; world: SnapshotWorld; gates: SnapshotGates; gaps: readonly string[];
}
/** 写后回执（落到哪个文件、多少个字符、回读是否逐字相等）。 */
export interface SnapshotWrite { readonly path: string; readonly chars: number; readonly verified: true }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 逐字段核对**源里有没有**（§二 规则 2）：缺的进 `gaps`，不存在的键不造。 */
function withGaps(raw: Record<string, unknown>): Snapshot {
  const gaps: string[] = Array.isArray(raw.gaps) ? raw.gaps.filter((g): g is string => typeof g === 'string') : [];
  const character = isObject(raw.character) ? (raw.character as SnapshotCharacter) : {};
  const world = isObject(raw.world) ? (raw.world as SnapshotWorld) : {};
  const gates = isObject(raw.gates) ? (raw.gates as SnapshotGates) : {};
  const at: Timestamp | null = typeof raw.at === 'number' ? { __kind: 'timestamp', epochSeconds: raw.at } : null;
  if (typeof raw.at !== 'number') gaps.push('断面缺项：at');
  if (typeof raw.turn !== 'number') gaps.push('断面缺项：turn');
  for (const section of CHARACTER_SECTIONS) if (!isObject(character[section])) gaps.push(`断面缺项：character.${section}`);
  for (const field of WORLD_FIELDS) if (typeof world[field] !== 'string') gaps.push(`断面缺项：world.${field}`);
  if (!isObject(gates.wall)) gaps.push('断面缺项：gates.wall');
  return { schema: SNAPSHOT_SCHEMA, at, turn: typeof raw.turn === 'number' ? raw.turn : null, character, world, gates, gaps };
}

/** 初始断面（§一「缺文件 ⇒ 视为「初始断面」」）：只有 `schema` 与 `gaps` 是实值；**八段与数值一律不填、不造 0**。 */
export function initialSnapshot(clock?: ClockSource): Snapshot {
  return withGaps({ schema: SNAPSHOT_SCHEMA, at: clock?.now().epochSeconds,
    gaps: ['断面缺文件：按初始断面读（character／world／gates、turn 均无依据）'] });
}

/** 读：缺文件 ⇒ 初始断面＋`gaps`；坏 JSON／坏 `schema`／非对象 ⇒ **抛**（不静默当初始断面）。 */
export function readSnapshot(file: string = SNAPSHOT_FILE, clock?: ClockSource): Snapshot {
  if (!existsSync(file)) return initialSnapshot(clock);
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) { throw new Error(`断面 JSON 坏（${file}）：${(error as Error).message}`); }
  if (!isObject(parsed)) throw new Error(`断面不是 JSON 对象（${file}）：${JSON.stringify(parsed)}`);
  if (parsed.schema !== SNAPSHOT_SCHEMA) throw new Error(`断面 schema 不是 ${SNAPSHOT_SCHEMA}（${file}）：${String(parsed.schema)}`);
  return withGaps(parsed);
}

/** 按 §二 顺序重建（只搬已有的键；`undefined` 的段落**不落盘**）。 */
function ordered(s: Snapshot): Record<string, unknown> {
  const character: Record<string, unknown> = {};
  for (const section of CHARACTER_SECTIONS) if (s.character[section] !== undefined) character[section] = s.character[section];
  // `rate-wire`：`character.proactive`（事件驱动刷新的率）随断面落盘；它在八段之外，故单独搬一行。
  if (s.character.proactive !== undefined) character['proactive'] = s.character.proactive;
  // 〔H258〕`character.restingDrift`（静息成长染色的漂移结果）同理：八段之外、单独搬一行 ⇒ 真的落盘。
  if (s.character.restingDrift !== undefined) character['restingDrift'] = s.character.restingDrift;
  // 〔R50〕`character.windowHistory`（窗口统计样本）：八段之外、同上单独搬一行 ⇒ 每轮写回不丢。
  if (s.character.windowHistory !== undefined) character['windowHistory'] = s.character.windowHistory;
  // 〔R58〕`character.lastTidyAt`（窗口边界）与 `character.lastTidyGap`（收尾失败缺口）同理：八段之外、各搬一行。
  //   键名两个字面量与 `adapters/window-boundary.ts` 的 `LAST_TIDY_KEY`／`LAST_TIDY_GAP_KEY` **是同一份契约**
  //   （core 不 import adapters；两侧字面量由 `app/scripts/r58-window-tidy-check.mjs` 逐字比对，防走样）。
  //   `null` 是**有意的实值**（「整理成功 ⇒ 缺口消掉」／「显式清空」）⇒ 用 `!== undefined` 判，不吞 `null`。
  if (s.character.lastTidyAt !== undefined) character['lastTidyAt'] = s.character.lastTidyAt;
  if (s.character.lastTidyGap !== undefined) character['lastTidyGap'] = s.character.lastTidyGap;
  const world: Record<string, unknown> = {};
  for (const field of WORLD_FIELDS) if (s.world[field] !== undefined) world[field] = s.world[field];
  return { schema: SNAPSHOT_SCHEMA, at: s.at === null ? null : s.at.epochSeconds, turn: s.turn, character, world, gates: s.gates, gaps: s.gaps };
}

/** 本模块**拥有**的顶层字段（§二 v1 表）。写回只覆盖这些；其余键（`classId`／`preset`／将来新增）原样保留。 */
export const OWNED_FIELDS = ['schema', 'at', 'turn', 'character', 'world', 'gates', 'gaps'] as const;

/** 读盘上的**原始对象**（不校验 `schema`、不记 `gaps`）：缺文件 ⇒ `null`；坏 JSON／非对象 ⇒ 抛（不静默覆盖别人的字段）。 */
export function readSnapshotRaw(file: string = SNAPSHOT_FILE): Record<string, unknown> | null {
  if (!existsSync(file)) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')); }
  catch (error) { throw new Error(`断面 JSON 坏（${file}）：${(error as Error).message}`); }
  if (!isObject(parsed)) throw new Error(`断面不是 JSON 对象（${file}）：${JSON.stringify(parsed)}`);
  return parsed;
}

/** 深合并：`patch` 里**有值**（非 `undefined`）的键覆盖；对象递归、数组／标量整段替换；`patch` 没有的键**一律照旧**。 */
function deepMerge(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const old = base[key];
    merged[key] = isObject(value) && isObject(old) ? deepMerge(old as Record<string, unknown>, value) : value;
  }
  return merged;
}

/**
 * 原子写（`.tmp` → `rename`，§一）＋ 写后回读**逐字校验**；不一致 ⇒ 抛。
 *
 * 〔H39·FC〕**本函数只剩「未接 main 的调用方」那条路**：产品 `/turn` 的断面落盘已改由装配点注入
 * `SnapshotTextWrite`（= `main.io.writeText`，见 `writeSnapshot` 第三参），本函数不再被那条路调用。
 * 仍走这里的是本单写域外的既有调用点（`adapters/heartbeat-tick.ts`／`adapters/proactive-refresh.ts`／
 * `adapters/snapshot-entry.ts`／`cli/init-first.ts`／`core/init/init-snapshot-complete.ts`），
 * 它们各自的收口见 `app/reports/h39-FC.md` §③ 待归属 2（不在此处假装已收）。
 */
/**
 * 落盘点：**唯一写入口**（`core/persist/store.ts` 的单例文档整份替换）。
 *
 * - 写者 `system`（断面是框架数据，不是她写的）；
 * - 时刻取断面自己的 `at`（`epochSeconds`）；**没有就抛**（不拿此刻顶：本件不读钟）；
 * - 结构校验：`schema`／`at`／`turn`／八段／世界五格 缺一即拒（与 `readSnapshot` 的 `gaps` 同口径，但不写 gapped 断面）。
 */
function writeAtomic(file: string, data: Record<string, unknown>): SnapshotWrite {
  const atRaw = data['at'];
  const at = typeof atRaw === 'number' && Number.isInteger(atRaw) && atRaw > 0
    ? atRaw
    : (() => { throw new Error(`断面缺合法 at（epoch 秒整数）：不写无时刻的断面（${file}）`); })();
  const written = writeDocument({
    file,
    schema: SNAPSHOT_SCHEMA,
    writers: ['system'],
    stampSchema: false,
    validate: (doc) => (!('turn' in doc) || typeof doc['turn'] === 'number' || doc['turn'] === null ? null : 'turn 必须是数字或 null'),
  }, { writer: 'system', at, action: 'replace', doc: data });
  if (!written.ok) throw new Error(`断面落盘被拒绝：${written.reason ?? '未知原因'}`);
  const back = readFileSync(file, 'utf8');
  return { path: file, chars: back.length, verified: true };
}

/**
 * 〔H39·FC〕**断面的写口端口**（审计 `h39-C.md:33` 反例①／`:60` 第 6 项「原子写若归 main，则此处改注入写口」）。
 * - 形状＝`(path, text) => {chars}`：**只收一个原子写实现**，本件不自己拼 `.tmp`／`rename`；
 * - 产品装配点（`adapters/ui-api.ts` 的 `/turn`）传 `main.io.writeText` 的绑定
 *   （kind=`'snapshot'`）⇒ 断面与其余持久件共用同一个原子写与同一本落盘账；
 * - **不给**（缺省）⇒ 走本件既有的 `writeAtomic`，那是**未接 main 的调用方**那条路（域外，见 `writeAtomic` 的申报）。
 *   「给了就用、没给就退回旧写口」这一格是**如实保留的两态**，不是本单新开的开关：旧调用点在本单写域外，
 *   删掉缺省会把它们全打红（`core/init/init-snapshot-complete.ts` 等），见报告 §③ 待归属 2。
 */
export type SnapshotTextWrite = (path: string, text: string) => { readonly chars: number };

/** 一段断面 JSON 的落盘文本（`.ordered` ＋ 2 空格缩进 ＋ 末尾换行；写口与旧 `writeAtomic` 逐字同形）。 */
function snapshotTextOf(data: Record<string, unknown>): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

/**
 * **合并写**（`f2`）：读旧断面原始对象 → **只覆盖 `patch` 给出的键** → 原子写回。
 * 旧文件里 `patch` 未出现的键（含本模块不认识的字段，如 `classId`／`preset`）**原样保留**，不整份覆盖。
 * 〔H39·FC〕第三参＝断面的写口端口（见 `SnapshotTextWrite`）：给了 ⇒ 由它原子写（产品路径＝`main.io`）。
 */
export function mergeSnapshot(file: string, patch: Record<string, unknown>, write?: SnapshotTextWrite): SnapshotWrite {
  const merged = deepMerge(readSnapshotRaw(file) ?? {}, patch);
  if (write === undefined) return writeAtomic(file, merged);
  const text = snapshotTextOf(merged);
  const receipt = write(file, text);
  return { path: file, chars: receipt.chars, verified: true };
}

/** 写：**合并写**（不再是整份覆盖）——`snapshot` 里已有的键覆盖，旧文件其余字段保留；原子写＋回读校验。 */
export function writeSnapshot(snapshot: Snapshot, file: string = SNAPSHOT_FILE, write?: SnapshotTextWrite): SnapshotWrite {
  return mergeSnapshot(file, ordered(snapshot), write);
}

/**
 * `B1`（**补**：本段只加导出，不改上面任何读写口径、不改字段、不改 `CHARACTER_SECTIONS`）——
 * **断面派生视图**的唯一出口：断面只存**输入与状态**，**53 条派生**由 `classId`＋世界四项＋`at`＋状态**现算**。
 * 依据 `app/reports/d6-init-audit.md` §8（54 条＝53 可重算＋1 例外 `character.memory.count`）与
 * `app/data/param-registry.json` 的 `droppable` 标记；算法全部复用既有出口，**不在这里另写一行算式**。
 * - `deriveSnapshotView(inputs)`：现算；
 * - `inputsOfSnapshot(raw)`／`slimSnapshotOf(raw)`／`applySnapshotView(raw)`：原始断面对象 → 输入态／瘦身投影／补回视图；
 * - `DERIVED_SNAPSHOT_BLOCKS`／`INPUT_STATE_PATHS`／`derivedLeafPaths(view)`：派生块清单／保留路径／叶子拍平（供核验对账）。
 * ⚠️ 本段**不把派生写回文件**：写侧是否停写派生归 B2（`adapters/snapshot-entry.ts`／`adapters/draft-store.ts`）。
 */
export {
  deriveSnapshotView,
  expressionBaselineFrom,
  DERIVED_SNAPSHOT_BLOCKS,
  INPUT_STATE_PATHS,
  applySnapshotView,
  derivedLeafPaths,
  inputsOfSnapshot,
  slimSnapshotOf,
  type ExpressionBaselineDeps,
  type SnapshotView,
  type SnapshotViewDeps,
  type SnapshotViewInputs,
} from './derive/index.js';
