/**
 * adapters/memory-store.ts —— 记忆库**落盘**：读 ＋ **合并写**（不抹外来字段）
 * 硬口径：① 缺文件 ⇒ `readMemoryLibrary` 返 `null`（初始化那一刻可以还没有库），不是错误；坏 JSON／非对象／schema 不符／
 * `entries` 非数组 ⇒ **真抛**（不静默当空库）。② 写＝**合并**：按 `id` 对齐，同 `id` 逐字段合并 —— 新值覆盖同名键，
 * **未知外来键原样保留**；顶层未知键同样保留（只碰 `schema`／`entries`）。③ 传入值的 `undefined` **不覆盖**旧值。
 * ④ 合并后 `pending` 只留**仍然缺**的字段（旧数据补上了就移出，不虚报）。⑤ 本件不派生数值、不校验语义（形状归 `core/init/memory-seed.ts`）。
 * ⑥ 原子 `id` 由本件按**轮号**指派（见 `appendAtoms`）：`<轮号>#<轮内序号>`，轮号＝`turns/` 最大序号（硬口径 3）。
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { submit, submitMany, type StoreSpec, type WriterId } from '../core/persist/store.js';
import { requireClockSource } from '../core/clock-holder.js';
import type { MemorySeedEntry } from '../core/init/memory-seed.js';
// `X3`（`M3`）：读口要的是 `MemoryEntry`，库里存的是旧形状 ⇒ 本件负责**一次性映射**（只翻译字段名，不造值）。
import type { MemoryEntry } from '../types/memory.js';
// 〔R94〕检索切片要的是**检索侧**那支 `MemoryEntry`（`RecallInput & {text}`，`core/retrieval-tools.ts`），
// 与上面那支展示口的 `MemoryEntry`（`types/memory.ts` 的完整形状）**不是同一个类型** ⇒ 另起别名。
import type { MemoryEntry as RetrievalMemoryEntry } from '../core/retrieval-tools.js';
import {
  consolidateOnDiary, initialActivation, loadEvolutionParams, onRecall, tickForget,
  type EvolutionParams, type RecallEntry,
} from '../core/memory/evolution.js';
import { MEMORY_SCHEMA_FILE, blockFieldNames, loadMemorySchema, validateBlockRecord, type MemorySchema } from '../core/memory/schema.js';
import { extractTokens, loadSynonymTable, type SynonymTable } from '../core/memory/token-index.js';
import { maxTurnNumber } from '../core/trace-store.js';

/** 〔deps-fix〕`schema` 是纯常量，搬到 `core/persist/paths.ts`（唯一事实源），本件转发既有导出名。 */
import { MEMORY_LIBRARY_SCHEMA } from '../core/persist/paths.js';
export { MEMORY_LIBRARY_SCHEMA };
export const MEMORY_ATOMS_KEY = 'atoms'; // 小抄（原子）表：与 entries 同级，追加式

/** 原子（小抄）记录：形状归写入方（`core/memory/atom.ts`），本件只认 `id` 与两个可改格。 */
export interface AtomRecord extends Record<string, unknown> { readonly id: string | number; consumed?: boolean; consumedInto?: string }

/** 库文件形状：两个自有键 ＋ 原样保留的外来键。 */
export interface MemoryLibraryFile extends Record<string, unknown> { readonly schema: string; readonly entries: readonly MemorySeedEntry[] }
export interface MergeWrite { readonly path: string; readonly added: number; readonly merged: number; readonly chars: number }

type Bag = Record<string, unknown>;
const isObj = (v: unknown): v is Bag => typeof v === 'object' && v !== null && !Array.isArray(v);
function leak(message: string): never { throw new Error(`[memory-store] ${message}`) }
const asBag = (e: MemorySeedEntry): Bag => ({ ...(e as unknown as Bag) });
const fieldOf = (note: string): string => note.split('：')[0].split('／')[0];
const ensureDir = (path: string): void => { const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')); if (cut > 0 && !existsSync(path.slice(0, cut))) mkdirSync(path.slice(0, cut), { recursive: true }) };

/** 读记忆库：缺文件 ⇒ `null`；坏 JSON／非对象／schema 不符／`entries` 非数组 ⇒ 抛。 */
export function readMemoryLibrary(path: string): MemoryLibraryFile | null {
  if (!existsSync(path)) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(path, 'utf8')); }
  catch (e) { leak(`记忆库 JSON 坏（${path}）：${e instanceof Error ? e.message : String(e)}`) }
  if (!isObj(parsed)) leak(`记忆库不是 JSON 对象（${path}）`);
  if (parsed['schema'] !== MEMORY_LIBRARY_SCHEMA) leak(`schema 不是 ${MEMORY_LIBRARY_SCHEMA}（${path}）：${String(parsed['schema'])}`);
  if (!Array.isArray(parsed['entries'])) leak(`entries 不是数组（${path}）`);
  return parsed as MemoryLibraryFile;
}

/** 合并一条：新值覆盖同名键，`undefined` 不覆盖，未知外来键与新键一起留下。 */
function mergeEntry(old: MemorySeedEntry, incoming: MemorySeedEntry): MemorySeedEntry {
  const defined = Object.fromEntries(Object.entries(incoming).filter(([, v]) => v !== undefined));
  const merged: Bag = { ...old, ...defined };
  const pending = Array.isArray(merged['pending']) ? (merged['pending'] as readonly string[]) : [];
  merged['pending'] = pending.filter((note) => merged[fieldOf(note)] === undefined);
  return merged as unknown as MemorySeedEntry;
}

function checkEntry(entry: unknown, at: number): MemorySeedEntry {
  if (!isObj(entry)) leak(`第 ${at + 1} 条不是对象`);
  if (typeof entry['id'] !== 'string' || entry['id'].trim() === '') leak(`第 ${at + 1} 条缺 id`);
  if (typeof entry['text'] !== 'string' || entry['text'].trim() === '') leak(`第 ${at + 1} 条缺 text`);
  return entry as unknown as MemorySeedEntry;
}

/**
 * 记忆库的 store 登记（`core/persist/store.ts`）：写者＝抄写 agent 与系统。
 *
 * **角色主模型不在名单里**——「模型改不了记忆」不是运行时判断，是这条白名单。
 * 顶层还可能有别的键（`atoms` 等）⇒ 用 `shape` 原样保住。
 */
function memoryStoreOf(path: string): StoreSpec {
  return {
    file: path,
    schema: MEMORY_LIBRARY_SCHEMA,
    key: 'entries',
    writers: ['agent:scribe', 'system'],
    missingOk: true,
    idOf: (entry) => (typeof entry['id'] === 'string' ? entry['id'] : ''),
    validate: (entry) => {
      if (typeof entry['id'] !== 'string' || entry['id'].trim() === '') return 'id 必须非空字符串';
      /* 〔兼容〕回忆条目有两种正文形：`text`（新）与 `event`（真库里的旧形，检索口也按这个兼容）。
       * 只认 text 会把带 event 的回忆整批拒掉 ⇒ pump 崩、这一轮没有产物。 */
      const text = entry['text'];
      const event = entry['event'];
      if (typeof text === 'string' && text.trim() !== '') return null;
      if (typeof event === 'string' && event.trim() !== '') return null;
      return 'text／event 至少要有一个非空';
    },
    /* 三键永远齐（`schema`／`entries`／`atoms`）：旧 `writeLibraryFile` 就是三键齐写，
     * 这里补空 `atoms`，免得建档首次写出来没有 `atoms` 键 ⇒ 后续 appendAtoms 读崩。 */
    shape: (entries, before) => ({ ...before, schema: MEMORY_LIBRARY_SCHEMA, entries, atoms: Array.isArray(before['atoms']) ? before['atoms'] : [] }),
  };
}

/**
 * 记忆原子（`atoms`）的 store 登记：与 `entries` 同文件、不同数组。
 * 写者＝抄写 agent 与系统；**模型不在名单里**。
 */
function atomStoreOf(path: string): StoreSpec {
  return {
    file: path,
    schema: MEMORY_LIBRARY_SCHEMA,
    key: 'atoms',
    writers: ['agent:scribe', 'system'],
    missingOk: true,
    idOf: (entry) => {
      const id = entry['id'];
      /* 与旧 `idKey` 同口径：数字 id 与字符串 id 不混（加类型前缀，避免 1 与 "1" 撞） */
      return typeof id === 'string' ? id : typeof id === 'number' ? '#' + String(id) : '';
    },
    validate: (entry) => {
      const id = entry['id'];
      if (id === undefined || id === null || id === '') return '原子缺 id';
      if (typeof entry['what'] !== 'string' || entry['what'].trim() === '') return '原子缺 what';
      return null;
    },
    shape: (atoms, before) => ({ ...before, schema: MEMORY_LIBRARY_SCHEMA, entries: Array.isArray(before['entries']) ? before['entries'] : [], atoms }),
  };
}

/** 合并写：读旧库 → 按 id 合并 → **一次批量 upsert 走写入口**（外来字段一律不抹）。
 *  `at` 由调用方给（这一拍的时刻）；本件不读钟。 */
export function writeMemoryEntries(
  path: string,
  entries: readonly MemorySeedEntry[],
  at: number,
  writer: WriterId = 'agent:scribe',
): MergeWrite {
  if (!Array.isArray(entries)) leak(`只接受条目数组，收到 ${typeof entries}`);
  const checked = entries.map(checkEntry);
  const base = readMemoryLibrary(path), kept: Bag[] = base === null ? [] : base.entries.map(asBag), seen = new Set<string>();
  let added = 0, count = 0;
  for (const incoming of checked) {
    const id = incoming.id;
    if (seen.has(id)) leak(`同一批里 id 重复：${id}`);
    seen.add(id);
    const index = kept.findIndex((e) => e['id'] === id);
    if (index < 0) { kept.push(asBag(incoming)); added += 1; }
    else { kept[index] = mergeEntry(kept[index] as unknown as MemorySeedEntry, incoming) as unknown as Bag; count += 1; }
  }
  /* 受影响的那几条（合并后的整条）走写入口：upsert 同 id、保留外来字段 */
  const byId = new Map<string, Bag>();
  for (const row of kept) { const id = row['id']; if (typeof id === 'string') byId.set(id, row); }
  const requests = checked
    .map((incoming) => byId.get(incoming.id))
    .filter((row): row is Bag => row !== undefined)
    .map((row) => ({ writer, at, action: 'upsert' as const, entry: { ...row } as Record<string, unknown> }));
  const written = submitMany(memoryStoreOf(path), requests);
  if (!written.ok) leak(`合并写被拒绝：${written.reason ?? '未知原因'}`);
  const chars = readFileSync(path, 'utf8').length;
  return { path, added, merged: count, chars };
}

/** 读原子（小抄）表：缺文件／缺 `atoms` ⇒ `[]`；`atoms` 非数组 ⇒ 抛。 */
export function readAtoms(path: string): readonly AtomRecord[] {
  const atoms = ((readMemoryLibrary(path) as Bag | null) ?? {})[MEMORY_ATOMS_KEY];
  if (atoms === undefined) return [];
  if (!Array.isArray(atoms)) leak(`atoms 不是数组（${path}）`);
  return atoms as AtomRecord[];
}

const idKey = (id: string | number): string => `${typeof id}:${id}`;
const isNum = (id: string | number): id is number => typeof id === 'number';
function checkAtom(atom: unknown, at: number): AtomRecord {
  const id = isObj(atom) ? atom['id'] : undefined;
  const ok = (typeof id === 'string' && id.trim() !== '') || (typeof id === 'number' && Number.isFinite(id));
  if (!ok) leak(`原子第 ${at + 1} 条不符（要对象＋非空串／有限数 id），收到 ${String(id)}`);
  return atom as AtomRecord;
}

/** 追加原子（**写后不可改**）：只塞尾巴，旧的一条一字段都不动；`id` 重复 ⇒ 抛（不许改名改格）。
 *  **硬口径 3（轮号与 id 同源）**：有轮文件时 `id` 一律由本件**指派**成 `<轮号>#<轮内序号>`（轮号＝`turnsDir` 里最大序号，
 *  序号从 0 起、同一轮内递增、跨轮必不重）；`turnsDir` 缺省＝记忆库同目录的 `turns/`（产品默认 `app/runtime/{memory.json,turns/}`）。
 *  目录里**没有轮文件**（无权威轮号）⇒ 保留传入 `id`，只做查重与数字递增检查（不猜轮号）。
 *  `turnsDir` 必须指向**刚写完本轮的**目录（产品顺序：`writeTurnContext` → `appendAtoms`）。 */
export function appendAtoms(
  path: string, atoms: readonly AtomRecord[], options?: { readonly turnsDir?: string; readonly at?: number },
): { readonly path: string; readonly appended: number; readonly total: number } {
  if (!Array.isArray(atoms)) leak(`只接受原子数组，收到 ${typeof atoms}`);
  const checked = atoms.map(checkAtom);
  const base = readMemoryLibrary(path), kept = [...readAtoms(path)], seen = new Set(kept.map((a) => idKey(a.id)));
  const turn = maxTurnNumber(options?.turnsDir ?? turnsDirOf(path)); // 0＝目录里没有轮文件
  let next = nextSeqIn(kept, turn), maxNum = Math.max(-Infinity, ...kept.filter((a) => isNum(a.id)).map((a) => a.id as number));
  const added: AtomRecord[] = [];
  for (const atom of checked) {
    const id = turn > 0 ? `${turn}#${String(next)}` : atom.id;
    const key = idKey(id);
    if (seen.has(key)) leak(`原子 id 已存在：${String(id)}（写后不可改，只能追加新 id）`);
    seen.add(key);
    if (isNum(id) && id <= maxNum) leak(`原子 id 必须严格递增：${id} ≤ 已有的 ${maxNum}`);
    maxNum = isNum(id) ? id : maxNum;
    if (turn > 0) next += 1;
    const row = turn > 0 ? { ...atom, id, turn } : atom; // 有轮号 ⇒ `id` 与 `turn` 同源写死
    kept.push(row); added.push(row);
  }
  /* 落盘走唯一入口：写者＝抄写 agent，时刻＝原子自己的 when（没有就用调用方给的 at） */
  const fallbackAt = Number.isInteger(options?.at) && (options?.at as number) > 0
    ? (options?.at as number) : Math.floor(Date.now() / 1000);
  const requests = added.map((atom) => {
    const when = typeof (atom as unknown as Record<string, unknown>)['when'] === 'number'
      ? (atom as unknown as Record<string, unknown>)['when'] as number : fallbackAt;
    return { writer: 'agent:scribe' as const, at: Number.isInteger(when) && when > 0 ? when : fallbackAt, action: 'append' as const, entry: { ...atom } as Record<string, unknown> };
  });
  const written = submitMany(atomStoreOf(path), requests);
  if (!written.ok) leak(`原子追加被拒绝：${written.reason ?? '未知原因'}`);
  // **写后回读**：`atoms[]` 的条数与每张新小抄的 id 必须真在盘上（「写了但没落成」不许静默通过）。
  const landed = readAtoms(path);
  if (landed.length !== kept.length) {
    leak(`小抄追加后回读条数不符（${path}）：盘上 ${String(landed.length)} 条 ≠ 应为 ${String(kept.length)} 条`);
  }
  const landedIds = new Set(landed.map((atom) => idKey(atom.id)));
  const missing = kept.map((atom) => atom.id).filter((id) => !landedIds.has(idKey(id)));
  if (missing.length > 0) leak(`小抄追加后回读缺 id（${path}）：${missing.map(String).join('、')}`);
  return { path, appended: checked.length, total: kept.length };
}

/** 记忆库同目录的 `turns/`（本件不猜别的落点；调用方可用 `options.turnsDir` 显式覆盖）。 */
function turnsDirOf(path: string): string {
  const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return cut < 0 ? 'turns' : `${path.slice(0, cut)}/turns`;
}

/** 该轮内下一个可用序号＝现有 `<轮号>#<序号>` 的最大序号＋1（没有 ⇒ 0）。 */
function nextSeqIn(kept: readonly AtomRecord[], turn: number): number {
  const head = `${turn}#`;
  let next = 0;
  for (const atom of kept) {
    if (typeof atom.id !== 'string' || !atom.id.startsWith(head)) continue;
    const seq = Number(atom.id.slice(head.length));
    if (Number.isInteger(seq) && seq >= next) next = seq + 1;
  }
  return next;
}

/** **唯一**允许的改：`consumed`／`consumedInto`（一次）；其它格一律不动，重复核销 ⇒ 抛。 */
export function markAtomConsumed(path: string, id: string | number, consumedInto: string): { readonly path: string; readonly id: string | number } {
  if (typeof consumedInto !== 'string' || consumedInto.trim() === '') leak('consumedInto 必须是非空字符串');
  const base = readMemoryLibrary(path), atoms = [...readAtoms(path)];
  const at = atoms.findIndex((a) => idKey(a.id) === idKey(id));
  const old = at < 0 ? leak(`原子 id 不存在：${String(id)}`) : (atoms[at] as AtomRecord);
  if (old.consumed === true) leak(`原子已核销，写后不可改：${String(id)}`);
  /* 落盘走唯一入口：只改这两格（patch），写者＝抄写 agent，时刻＝原子自己的 when */
  const spec = atomStoreOf(path);
  const when = typeof (old as unknown as Record<string, unknown>)['when'] === 'number'
    ? (old as unknown as Record<string, unknown>)['when'] as number : Math.floor(Date.now() / 1000);
  const written = submit(spec, { writer: 'agent:scribe', at: Number.isInteger(when) && when > 0 ? when : Math.floor(Date.now() / 1000), action: 'patch', entryId: spec.idOf({ id }), entry: { consumed: true, consumedInto } });
  if (!written.ok) leak(`核销被拒绝：${written.reason ?? '未知原因'}`);
  return { path, id };
}


/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * 写侧总装（W1）—— 压缩后的回忆落库／删小抄／读后加固写回／旧 3 条迁移（幂等）
 *
 * 口径：`team/spec-memory.md` §2.1（**压缩后直接删小抄**，原件仍在 `turns/*.json`）／§2.2（12 格＋演化占位 7 项）／
 * §9.5–M-05（模糊度）／§9.6–M-06（日切巩固）／§9.7–M-07（加固增益）／§9.8–M-08（激活初值）；
 * 迁移表＝`app/data/memory-schema.json` 的 `legacyMigration`（B2；本件**只按其表格执行**，不另立映射）。
 * 数值纪律：加固／巩固／激活初值的**系数全部来自**`app/data/evolution-params.json`（经 `core/memory/evolution.ts`），
 * 本件不写任何阈值。
 * ⚠️ 本段不派生「无损失／等价」之类判断：只做搬运，结果以返回值如实交回。
 * ══════════════════════════════════════════════════════════════════════════════════════════════ */

let cachedSchema: MemorySchema | undefined;
const rulerOf = (): MemorySchema => (cachedSchema ??= loadMemorySchema());
/** 回忆 12 格的名字（**从尺子读**，本件不写死）。 */
const recallKeys = (schema: MemorySchema = rulerOf()): readonly string[] => blockFieldNames(schema.blocks.recall);
/** 演化占位 7 格的名字（同上）。 */
const evolutionKeys = (schema: MemorySchema = rulerOf()): readonly string[] => blockFieldNames(schema.blocks.evolution);
const pickKeys = (bag: Bag, keys: readonly string[]): Bag => Object.fromEntries(keys.filter((key) => bag[key] !== undefined).map((key) => [key, bag[key]]));

/** 一条记录是否**合回忆尺子**：12 格（§2.2，`tokens` 计入）＋演化占位 7 格（可缺席），**多出尺子外的键即不合**。 */
export function isRecallEntry(value: unknown, schema: MemorySchema = rulerOf()): boolean {
  if (!isObj(value)) return false;
  const recall = recallKeys(schema), evolution = evolutionKeys(schema), allowed = new Set([...recall, ...evolution]);
  if (Object.keys(value).some((key) => !allowed.has(key))) return false;
  try {
    validateBlockRecord(schema, 'recall', pickKeys(value, recall));
    validateBlockRecord(schema, 'evolution', pickKeys(value, evolution));
    return true;
  } catch { return false; }
}

/** 记忆库的两类条目：合尺子的回忆（可加固）与**旧条目**（缺 at／who／where／feeling／weight／tag／shock／arousal／tokens）。 */
export interface RecallBank {
  readonly path: string; readonly entries: readonly RecallEntry[];
  /** 旧条目 id：按 B2 映射表**挂起**（九格缺依据），因此不参与检索／加固／巩固（如实交回，不静默丢）。 */
  readonly legacyIds: readonly string[];
}
/** 拆库：**只按尺子分类**，不改盘上任何一格。 */
export function splitRecallBank(path: string): RecallBank {
  const base = readMemoryLibrary(path);
  if (base === null) return { path, entries: [], legacyIds: [] };
  const entries: RecallEntry[] = [], legacyIds: string[] = [];
  for (const entry of base.entries as readonly unknown[]) {
    if (isRecallEntry(entry)) entries.push(entry as RecallEntry);
    else legacyIds.push(String(isObj(entry) ? entry['id'] : entry));
  }
  return { path, entries, legacyIds };
}

function assertRecall(entry: unknown, at: number): RecallEntry {
  if (isRecallEntry(entry)) return entry as RecallEntry;
  leak(`第 ${String(at + 1)} 条不是回忆（§2.2 的 12 格 ＋ 演化占位 7 格；尺子外的键一律不成回忆）——旧条目须按 B2 映射表处置，不许当回忆写`);
}

/**
 * **写侧**落回忆（压缩产物／巩固产物）：按 `id` 合并（同 `id` 新值覆盖同名键，外来键原样）。
 * 落盘走唯一入口（upsert 批量）；`at` 由调用方给，没给取本适配层此刻。
 */
export function writeRecallEntries(path: string, entries: readonly RecallEntry[], at?: number): MergeWrite {
  if (!Array.isArray(entries)) leak(`只接受回忆数组，收到 ${typeof entries}`);
  const checked = entries.map((entry, index) => assertRecall(entry, index));
  const base = readMemoryLibrary(path);
  const kept: Bag[] = base === null ? [] : (base.entries as readonly unknown[]).map((entry) => asBag(entry as MemorySeedEntry)), seen = new Set<string>();
  let added = 0, merged = 0;
  const changed: Bag[] = [];
  for (const incoming of checked) {
    const id = incoming.id;
    if (seen.has(id)) leak(`同一批里回忆 id 重复：${id}`);
    seen.add(id);
    const index = kept.findIndex((entry) => entry['id'] === id);
    if (index < 0) { const row = asBag(incoming as unknown as MemorySeedEntry); kept.push(row); changed.push(row); added += 1; }
    else { const row = { ...kept[index], ...Object.fromEntries(Object.entries(incoming).filter(([, v]) => v !== undefined)) } as Bag; kept[index] = row; changed.push(row); merged += 1; }
  }
  const writeAt = Number.isInteger(at) && (at as number) > 0 ? (at as number) : Math.floor(Date.now() / 1000);
  const written = submitMany(memoryStoreOf(path), changed.map((row) => ({ writer: 'agent:scribe' as const, at: writeAt, action: 'upsert' as const, entry: { ...row } as Record<string, unknown> })));
  if (!written.ok) leak(`回忆落盘被拒绝：${written.reason ?? '未知原因'}`);
  return { path, added, merged, chars: readFileSync(path, 'utf8').length };
}

/** **删小抄**（§2.1「压缩后直接删小抄」；原件仍在 `turns/<n>.json`）。`id` 已不在库里 ⇒ 跳过（**可重复执行**）。 */
export function deleteAtoms(path: string, ids: readonly (string | number)[]): { readonly path: string; readonly deleted: number; readonly remaining: number } {
  if (!Array.isArray(ids)) leak(`只接受 id 数组，收到 ${typeof ids}`);
  const base = readMemoryLibrary(path);
  if (base === null) { if (ids.length === 0) return { path, deleted: 0, remaining: 0 }; return leak(`记忆库不存在，无从删小抄（${path}）`); }
  const drop = new Set(ids.map(idKey)), kept = readAtoms(path).filter((atom) => !drop.has(idKey(atom.id)));
  const deleted = readAtoms(path).length - kept.length;
  if (deleted > 0) {
    /* 落盘走唯一入口：逐条 delete（只删真在库里的），写者＝抄写 agent */
    const spec = atomStoreOf(path);
    const fallbackAt = Math.floor(Date.now() / 1000);
    const requests = readAtoms(path)
      .filter((atom) => drop.has(idKey(atom.id)))
      .map((atom) => {
        const when = (atom as unknown as Record<string, unknown>)['when'];
        return { writer: 'agent:scribe' as const, at: typeof when === 'number' && when > 0 ? when : fallbackAt, action: 'delete' as const, entryId: spec.idOf(atom as unknown as Record<string, unknown>) };
      });
    const written = submitMany(spec, requests);
    if (!written.ok) leak(`删小抄被拒绝：${written.reason ?? '未知原因'}`);
  }
  return { path, deleted, remaining: kept.length };
}

/** 一次演化字段写回：`id` ＋ 该条要改的演化占位（**只许演化占位那 7 格**）。 */
export interface EvolutionFieldWrite { readonly id: string; readonly fields: Readonly<Record<string, unknown>> }
/** 把演化占位写回 `memory.json` 的 `entries[]`（加固／巩固的唯一落盘点）：只动演化占位，其余格一字不动。 */
export function writeEvolutionFields(path: string, writes: readonly EvolutionFieldWrite[], at?: number): { readonly path: string; readonly written: number; readonly chars: number } {
  if (!Array.isArray(writes)) leak(`只接受写入数组，收到 ${typeof writes}`);
  const base = readMemoryLibrary(path);
  if (base === null) leak(`记忆库不存在，无从写回演化字段（${path}）`);
  const allowed = new Set(evolutionKeys()), kept = base.entries.map(asBag);
  for (const write of writes) {
    const bad = Object.keys(write.fields).filter((key) => !allowed.has(key));
    if (bad.length > 0) leak(`只许写演化占位 [${[...allowed].join('／')}]，收到多出的键 [${bad.join('、')}]（条目 ${write.id}）`);
    const at = kept.findIndex((entry) => entry['id'] === write.id);
    if (at < 0) leak(`记忆库里没有 ${write.id}（不静默跳过）`);
    if (!isRecallEntry(kept[at])) leak(`${write.id} 不是回忆（旧条目没有演化位），不许写演化字段`);
    kept[at] = { ...kept[at], ...Object.fromEntries(Object.entries(write.fields).filter(([, v]) => v !== undefined)) } as Bag;
  }
  /* 落盘走唯一入口：逐条 patch（只改演化占位那几格） */
  const writeAt = Number.isInteger(at) && (at as number) > 0 ? (at as number) : Math.floor(Date.now() / 1000);
  const requests = writes.map((write) => ({
    writer: 'agent:scribe' as const,
    at: writeAt,
    action: 'patch' as const,
    entryId: write.id,
    entry: Object.fromEntries(Object.entries(write.fields).filter(([, value]) => value !== undefined)) as Record<string, unknown>,
  }));
  const flushed = submitMany(memoryStoreOf(path), requests);
  if (!flushed.ok) leak(`演化字段落盘被拒绝：${flushed.reason ?? '未知原因'}`);
  const text = readFileSync(path, 'utf8');
  // **写后回读**：每一格「加固／巩固要改的值」必须真在盘上（不靠返回值自称写成了）。
  const landed = new Map((readMemoryLibrary(path)?.entries ?? []).map((entry) => [String((entry as Bag)['id']), entry as unknown as Bag]));
  for (const write of writes) {
    const row = landed.get(write.id);
    if (row === undefined) leak(`加固写回后回读找不到 ${write.id}（${path}）`);
    for (const [key, value] of Object.entries(write.fields)) {
      if (value === undefined) continue;
      if (row[key] !== value) leak(`加固写回后回读不符（${path}｜${write.id}.${key}）：盘上 ${JSON.stringify(row[key]) ?? 'undefined'} ≠ 待写 ${JSON.stringify(value) ?? 'undefined'}`);
    }
  }
  return { path, written: writes.length, chars: text.length };
}

/**
 * **演化占位初始化**（只在回忆**刚写成**时调用一次；口径见下，未在规格原文的标「团队构造」）：
 * - `activation`＝M-08 `initialActivation(shock, weight)`（系数读参数件）；`recallCount`＝0（新条目被想起 0 次）；
 * - `firstAt`／`lastAt`＝该条的 `at`（团队构造：写入时「首次／最近」都取事件时刻；M-05 的 Δt 自 `lastAt`）；
 * - `forgetting`＝`tickForget` 在该时刻的投影（Δt=0 ⇒ 0；不手写 0）。
 * 条目已有对应键 ⇒ **原样保留**（不覆盖既有演化状态）。
 */
export function seedEvolutionPlaceholders(entry: RecallEntry, params: EvolutionParams = loadEvolutionParams()): RecallEntry {
  const firstAt = entry.firstAt ?? entry.at, lastAt = entry.lastAt ?? entry.at;
  const seeded: RecallEntry = {
    ...entry,
    activation: entry.activation ?? initialActivation(entry.shock, entry.weight, params),
    recallCount: entry.recallCount ?? 0, firstAt, lastAt,
  };
  return { ...seeded, forgetting: entry.forgetting ?? tickForget(seeded, lastAt, params).forgetting };
}

/** 一次「读后加固」的结果：加固了哪些、哪些是旧条目（挂起）、写回了哪几格。 */
export interface RecallStrengthenRun {
  readonly path: string; readonly strengthened: readonly string[]; readonly hungLegacy: readonly string[];
  readonly fields: Readonly<Record<string, readonly string[]>>;
}
/**
 * **读后加固落盘**（W1-④）：名次结果里的 id ⇒ `onRecall`（M-07 增益，系数读参数件）⇒ 写回 `memory.json`。
 * **同轮同条只记一次**：同一批里的重复 id 只加固一次（顺序＝首次出现序）。旧条目 ⇒ 进 `hungLegacy`（不加固、不静默丢）。
 * 库里没有该 id ⇒ **抛**（调用方与库不同步是真错误，不静默跳过）。
 */
export function writeRecallStrengthen(
  path: string, ids: readonly string[], now: number, options?: { readonly params?: EvolutionParams },
): RecallStrengthenRun {
  if (!Array.isArray(ids)) leak(`只接受 id 数组，收到 ${typeof ids}`);
  if (!Number.isFinite(now) || now < 0) leak(`加固时刻必须是非负有限秒数，实收 ${String(now)}`);
  const params = options?.params ?? loadEvolutionParams(), bank = splitRecallBank(path);
  const byId = new Map(bank.entries.map((entry) => [entry.id, entry])), legacy = new Set(bank.legacyIds);
  const unique = [...new Set(ids)], writes: EvolutionFieldWrite[] = [];
  const strengthened: string[] = [], hungLegacy: string[] = [], fields: Record<string, readonly string[]> = {};
  for (const id of unique) {
    const entry = byId.get(id);
    if (entry === undefined) {
      if (legacy.has(id)) { hungLegacy.push(id); continue; }
      leak(`记忆库里没有 ${id}（读侧给的名次结果与库不同步；不静默跳过）`);
    }
    const next = onRecall(entry, now, params);
    const changed = evolutionKeys().filter((key) => next[key as keyof RecallEntry] !== entry[key as keyof RecallEntry]);
    writes.push({ id, fields: Object.fromEntries(changed.map((key) => [key, next[key as keyof RecallEntry]])) });
    strengthened.push(id); fields[id] = changed;
  }
  if (writes.length > 0) writeEvolutionFields(path, writes);
  return { path, strengthened, hungLegacy, fields };
}

/** 一次日切巩固的结果：当天被取过（`lastAt` 落在本日内）的条目各再加固一次（M-06）。 */
export interface DiaryConsolidationRun {
  readonly path: string; readonly dayKey: string; readonly consolidated: readonly string[];
  readonly skipped: readonly string[]; readonly hungLegacy: readonly string[];
}
/**
 * **日切巩固落盘**（W1-③，M-06）：`consolidated`＝`lastAt ∈ (window.start, window.end]` 的回忆——「当天被取过」
 * 由加固写回的 `lastAt` 判定（**不另设簿记**，判据就是库里的时间戳）；加固时刻＝`anchor`（日切那一刻）。
 * **幂等**：巩固后 `lastAt === anchor`，而 `anchor` 落在**新的一天**（> 上一日窗口右端）⇒ 同一日再调加固 0 条。
 * 日记正文（写日记那一步）**不在本函数**：本批只做巩固这一步（报告已注明）。
 */
export function writeDiaryConsolidation(
  path: string, dayKey: string, window: { readonly start: number; readonly end: number }, anchor: number,
  options?: { readonly params?: EvolutionParams },
): DiaryConsolidationRun {
  if (!(window.end > window.start)) leak(`日窗口必须是 [start, end) 且 end>start，实收 ${String(window.start)}／${String(window.end)}`);
  if (!Number.isFinite(anchor) || anchor < 0) leak(`巩固时刻必须是非负有限秒数，实收 ${String(anchor)}`);
  const params = options?.params ?? loadEvolutionParams(), bank = splitRecallBank(path);
  const due = bank.entries.filter((entry) => typeof entry.lastAt === 'number' && entry.lastAt > window.start && entry.lastAt <= window.end);
  const skipped = bank.entries.filter((entry) => !due.includes(entry)).map((entry) => entry.id);
  const next = consolidateOnDiary(due, anchor, params);
  const writes = next.map((entry): EvolutionFieldWrite => ({
    id: entry.id,
    fields: Object.fromEntries(evolutionKeys().filter((key) => entry[key as keyof RecallEntry] !== undefined)
      .map((key) => [key, entry[key as keyof RecallEntry]])),
  }));
  if (writes.length > 0) writeEvolutionFields(path, writes);
  return { path, dayKey, consolidated: next.map((entry) => entry.id), skipped, hungLegacy: bank.legacyIds };
}

/** B2 迁移表里一条「原样保留」的映射结果。 */
export interface LegacyMigrationMapped { readonly id: string; readonly target: string; readonly field: string; readonly value: string }
/** 旧 3 条按 B2 映射表的处置结果（**本函数不写盘**：表说「整条不迁入新 entries，保留原位」）。 */
export interface LegacyMigrationRun {
  readonly path: string; readonly schemaFile: string; readonly verdict: string; readonly ids: readonly string[];
  readonly mapped: readonly LegacyMigrationMapped[]; readonly hungTargets: readonly string[];
  readonly missingIds: readonly string[]; readonly wrote: false;
}
/**
 * **旧 3 条迁移**（W1-⑤）：**只执行 B2 映射表**（`app/data/memory-schema.json` 的 `legacyMigration`）——
 * 表里写「原样保留」的目标格（`recall.id`／`recall.event`／`recall.quote`）逐条核值，写「不填／不迁」的格登记为挂起；
 * 表的 `verdict` 是「整条不迁入新 `entries[]`、保留原位」⇒ 本函数**不改盘**（因此重复执行逐字同结果）。
 * 表缺键／`fill` 无法归类／该有值的格空 ⇒ **真抛点名**（不猜、不代填）。
 */
export function migrateLegacyEntries(path: string, options?: { readonly schemaFile?: string }): LegacyMigrationRun {
  const schemaFile = options?.schemaFile ?? MEMORY_SCHEMA_FILE;
  const text = readFileSync(schemaFile, 'utf8');
  const root = JSON.parse(text) as Bag, table = root['legacyMigration'];
  if (!isObj(table)) leak(`${schemaFile} 缺 legacyMigration（B2 映射表），无从迁移`);
  const ids = table['entries'], rules = table['rules'], verdict = table['verdict'];
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) leak(`${schemaFile} 的 legacyMigration.entries 必须是非空字符串数组`);
  if (!Array.isArray(rules)) leak(`${schemaFile} 的 legacyMigration.rules 必须是数组`);
  if (typeof verdict !== 'string' || verdict === '') leak(`${schemaFile} 的 legacyMigration.verdict 必须是非空字符串`);
  const base = readMemoryLibrary(path);
  if (base === null) leak(`记忆库不存在，无从迁移（${path}）`);
  const rows = base.entries.map(asBag);
  const valueOf = (entry: Bag, field: string): unknown => (field === 'event' ? entry['event'] ?? entry['text'] : entry[field]);
  const mapped: LegacyMigrationMapped[] = [], hungTargets: string[] = [], missingIds: string[] = [];
  for (const id of ids as readonly string[]) {
    const entry = rows.find((row) => row['id'] === id);
    if (entry === undefined) { missingIds.push(id); continue; }
    for (const [at, rule] of (rules as readonly unknown[]).entries()) {
      if (!isObj(rule)) leak(`${schemaFile} 的 legacyMigration.rules 第 ${String(at + 1)} 条不是对象`);
      const target = rule['target'], fill = rule['fill'];
      if (typeof target !== 'string' || typeof fill !== 'string') leak(`${schemaFile} 的 legacyMigration.rules 第 ${String(at + 1)} 条缺 target／fill 字符串`);
      if (fill.includes('原样保留')) {
        const field = target.split('.').pop() ?? '', value = valueOf(entry, field);
        if (typeof value !== 'string' || value.trim() === '') {
          leak(`旧条目 ${id} 的 ${target} 无值（B2 表写「原样保留」，实得 ${JSON.stringify(value) ?? 'undefined'}）——不代填`);
        }
        mapped.push({ id, target, field, value });
        continue;
      }
      if (fill.includes('不填') || fill.includes('不迁')) { if (!hungTargets.includes(target)) hungTargets.push(target); continue; }
      leak(`${schemaFile} 的 legacyMigration.rules 第 ${String(at + 1)} 条 fill 无法归类（${JSON.stringify(fill)}）：只认「原样保留」与「不填／不迁」`);
    }
  }
  return { path, schemaFile, verdict, ids: ids as readonly string[], mapped, hungTargets, missingIds, wrote: false };
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * M1 · 旧 3 条**补字段**迁移（与上面的 `migrateLegacyEntries` 是两件事：那件只按 B2 表核位、不写盘；
 * 本件按新口径把 3 条补齐可评字段并落盘，**幂等**：已迁移条目一律不改，第二次运行不写盘、逐字相同）
 *
 * 逐格依据（**只有 weight 记 null**）：
 * - `tokens`：`token-index.extractTokens(该条 text)` **现抽**（§2.3；不手写、不缓存别的表）；
 * - `weight`：旧条目没有当时的编码输入 ⇒ **`null` ＋ `nullCodes.weight='not_loaded'`**（不拍数冒充）；
 * - `activation`：M-08 普通基础值（`activation.initialNormal`）；**附加项 `0.5×weight` 因 weight 无依据不加**
 *   （走 `initialActivation(shock=false, weight=0)` 同一式，只是附加项按 0 计，**不写入任何 weight**）；
 * - `recallCount`＝0（从未被想起）；`firstAt`＝`lastAt`＝`at`；
 * - `forgetting`：**只在行内 `weight`／`arousal`／`recallCount` 三格都真有数时**才调 `evolution.tickForget` 现算
 *   （不手写上式的 0／系数）；三格缺一 ⇒ S 算不出来 ⇒ **不写 `forgetting`**，记 `nullCodes.forgetting='not_loaded'`
 *   （拿 0 当入参再把结果落盘＝用固定值冒充公式，不做）；
 * - `tier`：补 `'long'`（已有 `tier` 则**保留原值**）；其余旧键（`text`／`quote`／`memoryType`／`useCount`／
 *   `useEpochSeconds`／`pending`）**一字不动**——本件只加键，不改不删。
 *
 * ⚠️ `at` 的取法（**团队构造，规格未载**）：旧条目 `pending` 明写「写入时刻推不出」；本件取**同一记忆库内最早
 *   绝对时刻**（`atoms[].when` 的最小值＝首轮时刻）作 `at` 的上界——即「这 3 条写于首轮之前，最早能证到这一刻」。
 *   库内连一个 `when` 都没有 ⇒ **真抛**（不猜、不拿 now 顶）。此取法是否裁为别的基准，见报告「待裁」。
 * 数值纪律：activation／forgetting 的系数与基础值全部来自 `app/data/evolution-params.json`（经 evolution.ts）；
 *   本件不写任何阈值，也不派生「无损失／等价」之类判断。
 * ══════════════════════════════════════════════════════════════════════════════════════════════ */

/** M1 迁移补的格（顺序即落盘时新键的追加顺序）。 */
export const LEGACY_SEED_FIELDS = ['tokens', 'weight', 'nullCodes', 'at', 'forgetting', 'activation', 'recallCount', 'firstAt', 'lastAt', 'tier'] as const;

/** 一次旧记忆补字段迁移的读数。 */
export interface LegacySeedMigrationRun {
  readonly path: string; readonly now: number;
  /** 本次使用的 `at`（首轮时刻上界，团队构造）与出处；库内无 `when` 时**抛错**，不会返回到这里。 */
  readonly at: number; readonly atSource: string;
  readonly migrated: readonly string[]; readonly skipped: readonly string[];
  readonly missingIds: readonly string[]; readonly tokens: Readonly<Record<string, readonly string[]>>;
  readonly wrote: boolean; readonly chars: number;
}

const has = (bag: Bag, key: string): boolean => Object.prototype.hasOwnProperty.call(bag, key);
const finiteNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * 迁移判据：这些格都已就位 ⇒ 视为**已迁移**（重复执行一律不碰）。
 * `forgetting` 两种都算就位：有限数（能算出来）／缺席但 `nullCodes.forgetting='not_loaded'`（S 的输入无依据，不造数）。
 */
function isMigratedSeed(entry: Bag): boolean {
  const nums = ['at', 'activation', 'recallCount', 'firstAt', 'lastAt'];
  const codes = isObj(entry['nullCodes']) ? entry['nullCodes'] : {};
  return has(entry, 'weight') && Array.isArray(entry['tokens']) && typeof entry['tier'] === 'string'
    && nums.every((key) => finiteNum(entry[key]))
    && (finiteNum(entry['forgetting']) || codes['forgetting'] === 'not_loaded');
}

/** B2 表登记的 3 个 id（本件不写死 id，与 `migrateLegacyEntries` 同一张表）。 */
function legacyIdsOf(schemaFile: string): readonly string[] {
  const root = JSON.parse(readFileSync(schemaFile, 'utf8')) as Bag, table = root['legacyMigration'];
  if (!isObj(table)) leak(`${schemaFile} 缺 legacyMigration（旧条目清单），无从迁移`);
  const ids = table['entries'];
  if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== 'string' || id === '')) {
    leak(`${schemaFile} 的 legacyMigration.entries 必须是非空字符串数组`);
  }
  return ids as readonly string[];
}

/**
 * **旧记忆补字段迁移**（M1，幂等）：把 B2 表登记的旧条目补成可评形状并落盘。
 * @param options.now 迁移时刻（unix 秒；缺省读**本进程登记的钟** `core/clock-holder.ts`，没登记就抛——不取系统时间、不发明默认钟）
 * @param options.ids 覆盖 B2 表登记的 id（缺省读尺子文件；不猜 id）
 * @param options.table 词根表（缺省读 `app/data/synonyms.json`，经 `loadSynonymTable`）
 * @param options.params 演化参数（缺省读 `app/data/evolution-params.json`）
 * 拒收（真抛）：库不存在／`entries` 里没有该 id 不算错（进 `missingIds`）／条目缺 `text`（tokens 无从抽）／
 *   库内没有任何 `atoms[].when`（`at` 无从取）／`now` 非非负整数。
 */
export function migrateLegacySeeds(
  path: string,
  options?: { readonly now?: number; readonly ids?: readonly string[]; readonly schemaFile?: string;
    readonly table?: SynonymTable; readonly params?: EvolutionParams },
): LegacySeedMigrationRun {
  const base = readMemoryLibrary(path);
  if (base === null) leak(`记忆库不存在，无从迁移（${path}）`);
  const schemaFile = options?.schemaFile ?? MEMORY_SCHEMA_FILE;
  const ids = options?.ids ?? legacyIdsOf(schemaFile);
  // 〔B-19〕改前是 `?? Math.floor(Date.now() / 1000)`——**自取系统钟**，于是同一个库里可以出现两套时间。
  // 现在缺省读本进程那一只钟（`createMain` 装的 `MainDeps.clock`）；没登记 ⇒ `requireClockSource` 抛错点名。
  const now = options?.now ?? requireClockSource('memory-store：migrateLegacySeeds 的迁移时刻').now().epochSeconds;
  if (!Number.isInteger(now) || now < 0) leak(`迁移时刻必须是非负整数秒，实收 ${String(now)}`);
  const params = options?.params ?? loadEvolutionParams(), table = options?.table ?? loadSynonymTable();
  const atoms = readAtoms(path);
  const whens = atoms.map((atom) => (atom as Bag)['when']).filter(finiteNum);
  if (whens.length === 0) leak(`记忆库内没有任何 atoms[].when（一个绝对时刻都没有）：旧条目的 at 无从取，不猜`);
  const at = Math.min(...whens);
  const rows = (base.entries as readonly unknown[]).map((entry) => asBag(entry as MemorySeedEntry));
  const migrated: string[] = [], skipped: string[] = [], missingIds: string[] = [], tokens: Record<string, readonly string[]> = {};
  let changed = false;
  for (const id of ids) {
    const index = rows.findIndex((row) => row['id'] === id);
    if (index < 0) { missingIds.push(id); continue; }
    const row = rows[index] as Bag;
    if (isMigratedSeed(row)) { skipped.push(id); continue; }
    const text = row['text'];
    if (typeof text !== 'string' || text.trim() === '') leak(`旧条目 ${id} 缺 text：tokens 无从现抽，不手写`);
    const nextTokens = Array.isArray(row['tokens']) ? (row['tokens'] as readonly string[]) : extractTokens(text, table);
    if (nextTokens.length === 0) leak(`旧条目 ${id} 抽不出词元（text 全为虚词？）：空数组会伪造「无词元」，不写`);
    tokens[id] = nextTokens;
    // weight：唯一记 null 的格。adjacent 的「附加项」一律按 0 计，不写入任何 weight 数。
    const weight = has(row, 'weight') ? row['weight'] : null;
    const nullCodes: Bag = { ...(isObj(row['nullCodes']) ? row['nullCodes'] : {}), ...(weight === null ? { weight: 'not_loaded' } : {}) };
    // forgetting：**只用行内真有的输入现算**。S 式要 weight／arousal／recallCount 三格，
    // 旧条目这三格本就无依据（weight 记 null；arousal／recallCount 不写）⇒ S 算不出来 ⇒
    // **不造 probe、不把 0 当入参、不把算出的数落盘**，改记 `nullCodes.forgetting='not_loaded'`（缺席不是 0）。
    const sIn = { weight: finiteNum(row['weight']) ? row['weight'] : undefined,
      arousal: finiteNum(row['arousal']) ? row['arousal'] : undefined,
      recallCount: finiteNum(row['recallCount']) ? row['recallCount'] : undefined };
    const derivable = sIn.weight !== undefined && sIn.arousal !== undefined && sIn.recallCount !== undefined;
    const activation = finiteNum(row['activation']) ? row['activation'] : initialActivation(false, 0, params);
    const priorForgetting = row['forgetting'];
    const existingForgetting: number | null = finiteNum(priorForgetting) ? priorForgetting : null;
    const derivedForgetting = derivable
      ? tickForget({ id, at, lastAt: at, tier: 'long', weight: sIn.weight as number, arousal: sIn.arousal as number, recallCount: sIn.recallCount as number } as unknown as RecallEntry, now, params).forgetting
      : undefined;
    const forgetting: number | null = existingForgetting !== null ? existingForgetting : derivedForgetting ?? null;
    if (forgetting === null) nullCodes['forgetting'] = 'not_loaded';
    const nextRow: Bag = {
      ...row,
      tokens: nextTokens,
      weight,
      nullCodes,
      at: finiteNum(row['at']) ? row['at'] : at,
      activation,
      recallCount: finiteNum(row['recallCount']) ? row['recallCount'] : 0,
      firstAt: finiteNum(row['firstAt']) ? row['firstAt'] : at,
      lastAt: finiteNum(row['lastAt']) ? row['lastAt'] : at,
      tier: typeof row['tier'] === 'string' ? row['tier'] : 'long',
    };
    if (forgetting !== null) nextRow['forgetting'] = forgetting;
    rows[index] = nextRow;
    migrated.push(id);
    changed = true;
  }
  // 没有要改的条目 ⇒ **不写盘**（第二次运行：连 mtime 都不动，逐字相同）
  let chars = 0;
  if (changed) {
    /* 落盘走唯一入口：这是**框架维护**（旧库词元迁移），写者 system，逐条 upsert */
    const written = submitMany(memoryStoreOf(path), rows.map((row) => ({
      writer: 'system' as const,
      at: Number.isInteger(at) && at > 0 ? at : Math.floor(Date.now() / 1000),
      action: 'upsert' as const,
      entry: { ...row } as Record<string, unknown>,
    })));
    if (!written.ok) leak(`词元迁移落盘被拒绝：${written.reason ?? '未知原因'}`);
    chars = readFileSync(path, 'utf8').length;
  }
  return { path, now, at, atSource: 'library:atoms[].when.min（首轮时刻，at 的上界；团队构造）', migrated, skipped, missingIds, tokens, wrote: changed, chars };
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * `X3`（总表 `M3`：`/self/memory` 恒 `count=0`）—— **读口用的库条目映射**
 *
 * 改前：`cli/ui-shell-self.ts`／`cli/debug-page.ts` 把 `memoryLibrary` 写死成 `[] as never`，
 *       于是 `/self/memory` 恒 0 条；而同一副本 `app/runtime/memory.json` 的 `entries[]` 有 3 条
 *       ⇒ 页面上「她自己的记忆」永远空白，且**不报错**（静默）。
 * 改后：读口从**真库**取条目，并在这里把库里的**旧形状**翻译成 `MemoryEntry`：
 *       `at`（或 `firstAt`）→ `createdAtEpochSeconds`；`lastAt`（或 `at`）→ `lastUsedAtEpochSeconds`；
 *       其余同名字段原样搬。
 *
 * 口径（不发明数值）：
 * - 时间/计数/激活值**必须是库里真有的有限数**；缺 ⇒ **跳过该条并在 `gaps` 里点名**，不填 0、不猜；
 * - `useEpochSeconds` 库里若是空数组，就**照搬空数组**（`activationAt` 会因此判「未定」——
 *   读口如实给 `activationNow: null`，不把「未定」当成 0）；
 * - 本函数**只读**，不写盘、不改库（写侧仍是 `writeMemoryEntries` 那一处）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** `M3` 映射的一次读数：映射成功的条目 ＋ 为什么少了某条（空＝一条没少）。 */
export interface SelfViewMemoryRead {
  readonly entries: readonly MemoryEntry[];
  readonly sourceNote: string;
  readonly gaps: readonly string[];
}

/** 把库里的旧形状行映射成 `MemoryEntry`（严格：缺有限数 ⇒ 不造值，记 gap 并跳过该条）。 */
export function readMemoryEntriesForSelfView(path: string): SelfViewMemoryRead {
  const library = readMemoryLibrary(path);
  if (library === null) {
    return {
      entries: [],
      sourceNote: `无记忆库文件（${path}）：读口如实给空表，不自拟`,
      gaps: [`缺文件：${path}`],
    };
  }
  const entries: MemoryEntry[] = [];
  const gaps: string[] = [];
  for (const raw of library.entries) {
    const row = raw as unknown as Bag;
    const id = typeof row['id'] === 'string' ? row['id'] : `（第 ${String(entries.length + 1)} 条无 id）`;
    const at = finiteNum(row['at']) ? row['at'] : (finiteNum(row['firstAt']) ? row['firstAt'] : null);
    const lastAt = finiteNum(row['lastAt']) ? row['lastAt'] : at;
    const text = typeof row['text'] === 'string' ? row['text'] : null;
    const useCount = finiteNum(row['useCount']) ? row['useCount'] : null;
    const activation = finiteNum(row['activation']) ? row['activation'] : null;
    const missing: string[] = [];
    if (text === null) missing.push('text');
    if (at === null || lastAt === null) missing.push('at（写入时刻）');
    if (useCount === null) missing.push('useCount');
    if (activation === null) missing.push('activation');
    if (missing.length !== 0) {
      gaps.push(`${id}：缺 ${missing.join('／')} ⇒ 不造值，本条不进读口`);
      continue;
    }
    const rawUse = row['useEpochSeconds'];
    const useEpochSeconds = Array.isArray(rawUse) ? rawUse.filter((item): item is number => finiteNum(item)) : [];
    if (useEpochSeconds.length !== (Array.isArray(rawUse) ? rawUse.length : 0)) {
      gaps.push(`${id}：useEpochSeconds 里有无穷/非数项 ⇒ 已剔除非数值项（不补数）`);
    }
    if (useEpochSeconds.length === 0) {
      gaps.push(`${id}：库里无逐次使用时刻（useEpochSeconds=[]）⇒ 激活值未定（读口给 null，不当 0）`);
    }
    entries.push({
      id,
      text: text as string,
      createdAtEpochSeconds: at as number,
      lastUsedAtEpochSeconds: lastAt as number,
      useCount: useCount as number,
      useEpochSeconds,
      activation: activation as number,
      ...(typeof row['memoryType'] === 'string' ? { memoryType: row['memoryType'] as MemoryEntry['memoryType'] } : {}),
    });
  }
  return {
    entries,
    sourceNote: `记忆库留档：${path}（entries=${String(library.entries.length)}，进读口 ${String(entries.length)} 条）；`
      + '旧形状映射 at→createdAtEpochSeconds／lastAt→lastUsedAtEpochSeconds（只翻译字段名，不造值）',
    gaps,
  };
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔R94〕**`memory.recall` 要的记忆切片**（`core/tools/recall-tools.ts` 的 `memories`）
 *
 * 为什么要另一支：`readMemoryEntriesForSelfView`（上面那支）是**只读展示口**（`MemoryEntry` 是
 * `types/memory.ts` 的完整形状：`at`／`useCount`／`activation` 缺一就跳过该条——那是那个口的口径，不改）。
 * 检索要的形状是 `core/retrieval-tools.ts` 的 `MemoryEntry`（`RecallInput & {text}`），**只有 `tokens` 是硬需求**：
 * `recall.ts:rankMemories` 的「相关路」按 `tokens` 判命中，而真库的 `entries[]` **本来就不带 `tokens` 格**
 * （`core/memory/retrieval-tool.ts:146-147` 已为同一件事写了同一条 fallback：「条目自带 tokens 就用它，
 * 缺则按既有分词器现算」）。本件照同一支口径：缺 ⇒ `extractTokens(text)` 现抽（同一台分词器，
 * **不自造打分、不改阈值、不补条目**）。
 *
 * 口径（不造值）：`id`／`text` 缺 ⇒ 不进切片并点名；数值格**库里有有限数才搬**，缺就不给
 * （`rankMemories` 把缺席路记 `degraded` 并在加权里剔除——不拿 0 顶）；本函数**只读**，不写盘、不改库。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 检索切片的读数（`entries` 给循环；`gaps` 如实点名少了哪条／为什么）。 */
export interface RetrievalMemoryRead {
  readonly entries: readonly RetrievalMemoryEntry[];
  readonly sourceNote: string;
  readonly gaps: readonly string[];
}

/** 把记忆库（`entries[]`）映射成**检索循环**要的 `MemoryEntry[]`（词元缺则按既有分词器现抽）。 */
export function readMemoryEntriesForRetrieval(
  path: string,
  options: { readonly table?: SynonymTable } = {},
): RetrievalMemoryRead {
  const library = readMemoryLibrary(path);
  if (library === null) {
    return { entries: [], sourceNote: `无记忆库文件（${path}）：检索切片为空（不拟条目）`, gaps: [`缺文件：${path}`] };
  }
  const table = options.table ?? loadSynonymTable();
  const entries: RetrievalMemoryEntry[] = [];
  const gaps: string[] = [];
  /**
   * 〔memory-v2·R8／2026-12-01 真库实测〕**兼容 `event` 形**。
   *
   * 真库 `product/app/runtime/memory.json` 有 **128 条**，其中 **82 条没有 `text` 字段**——
   * 它们的正文在 `event` 里（字符串，例：`傍晚他回到家，说今天有点累。`），还自带 `tokens`。
   * 改前这一支只认 `text` ⇒ 那 82 条**全被丢掉**（64% 的记忆对检索不可见）。
   * 现在：`text` 非空就用 `text`；否则用 `event`（非空字符串）；两者都没有才跳过并点名。
   * **不造字**：`event` 原文照用，不拼 quote／不补句子；`tokens` 库里有就直接用（与改前同一支口径）。
   */
  let eventShaped = 0;
  let regeneratedTokens = 0;
  library.entries.forEach((raw, index) => {
    const row = raw as unknown as Bag;
    const id = typeof row['id'] === 'string' ? row['id'] : '';
    const textOfRow = typeof row['text'] === 'string' ? row['text'] : '';
    const eventOfRow = typeof row['event'] === 'string' ? row['event'] : '';
    const fromEvent = textOfRow.trim() === '' && eventOfRow.trim() !== '';
    const text = fromEvent ? eventOfRow : textOfRow;
    if (id === '' || text.trim() === '') {
      gaps.push(`第 ${String(index + 1)} 条缺 ${id === '' ? 'id' : 'text（也没有 event）'} ⇒ 不进检索切片（不补空串）`);
      return;
    }
    if (fromEvent) eventShaped += 1;
    /**
     * 〔2026-12-01 真库实测〕**空 `tokens` 数组也算「缺」**。
     *
     * 真库里有 **8 条** `tokens: []`（不是缺字段，是空数组）。改前这一支按「数组且元素都是字符串」判合格
     * ⇒ 原样用空数组 ⇒ 关键词一路永远打不中（那 8 条等于哑巴记忆）。
     * 现在：空数组与缺字段同样处理——**现抽**（同一台分词器 `extractTokens`，不造词）。
     */
    const rawTokens = row['tokens'];
    const hasTokens = Array.isArray(rawTokens) && rawTokens.length > 0 && rawTokens.every((token) => typeof token === 'string');
    if (!hasTokens) regeneratedTokens += 1;
    const tokens = hasTokens ? (rawTokens as readonly string[]) : extractTokens(text, table);
    const createdAt = finiteNum(row['at']) ? row['at'] : (finiteNum(row['firstAt']) ? row['firstAt'] : undefined);
    const lastAt = finiteNum(row['lastAt']) ? row['lastAt'] : createdAt;
    const recallCount = finiteNum(row['recallCount']) ? row['recallCount'] : (finiteNum(row['useCount']) ? row['useCount'] : undefined);
    const entry: {
      id: string; text: string; tokens: readonly string[];
      weight?: number; at?: number; lastAt?: number; activation?: number; recallCount?: number; arousal?: number;
      feeling?: readonly string[]; tier?: 'long' | 'creed'; archived?: boolean;
    } = { id, text, tokens };
    if (finiteNum(row['weight'])) entry.weight = row['weight'];
    if (createdAt !== undefined) entry.at = createdAt;
    if (lastAt !== undefined) entry.lastAt = lastAt;
    if (finiteNum(row['activation'])) entry.activation = row['activation'];
    if (recallCount !== undefined) entry.recallCount = recallCount;
    if (finiteNum(row['arousal'])) entry.arousal = row['arousal'];
    if (Array.isArray(row['feeling'])) entry.feeling = (row['feeling'] as readonly unknown[]).filter((word): word is string => typeof word === 'string');
    if (row['tier'] === 'long' || row['tier'] === 'creed') entry.tier = row['tier'];
    if (typeof row['archived'] === 'boolean') entry.archived = row['archived'];
    const missing = [createdAt === undefined ? 'at' : '', lastAt === undefined ? 'lastAt' : '', recallCount === undefined ? 'useCount／recallCount' : ''].filter((name) => name !== '');
    if (missing.length !== 0) {
      gaps.push(`${id}：库内缺 ${missing.join('／')}（照缺给，不按 0 顶；检索照旧可用，清晰／时间两路的缺席会记 degraded）`);
    }
    entries.push(entry);
  });
  return {
    entries,
    sourceNote: `记忆库留档：${path}（entries=${String(library.entries.length)}，进检索切片 ${String(entries.length)} 条`
      + `${eventShaped === 0 ? '' : `，其中 ${String(eventShaped)} 条按 event 形读入（无 text 字段，原文照用 event）`}`
      + `${regeneratedTokens === 0 ? '' : `，其中 ${String(regeneratedTokens)} 条 tokens 缺或为空 ⇒ 现抽`}）；`
      + 'tokens 缺则按 memory/token-index.ts:extractTokens 现抽（与 retrieval-tool.ts 同一支口径）',
    gaps,
  };
}
