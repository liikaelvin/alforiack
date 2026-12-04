/**
 * adapters/draft-store.ts —— **草稿与确认**：草稿可无限重写／丢弃；「确认」＝**一次原子提升**（`team/AXIS-usage.md` §0.5 七屏 1–5）
 * 依据：`team/spec-preset-gen.md` §4（`classId`＋`preset-gen/v2`＋26 值＋`pending[3]`）／`core/snapshot.ts` 的原子写口径（`.tmp` → `rename` → 回读逐字校验）
 * 硬口径：① 正式值只落 `snapshotPath`（草稿永不被消费）；② `writeDraft` 不做语义校验、可反复覆盖；③ **缺 `classId` ⇒ 抛错**（不默认某类，提示重新初始化）；
 * ④ `pending` 不是数组 ⇒ 抛错；⑤ **不新增写入口**（只由「确认」那一次调用）。
 *    ⚠️ `B2`（停写派生）：断面只落**输入与状态**——本件**不再写** `preset.values`（26 条派生，`class=derived`／
 *    `droppable=true`，见 `app/data/param-registry.json`）与顶层 `gaps`（派生块）；两者由 `core/derive/snapshot-view.ts`
 *    按 `classId` **现算**。`preset.version`／`preset.pending` 是常量与数据件抄录，仍落盘（`derive/slim.ts` 的
 *    `INPUT_STATE_PATHS`）。本件**不重算**预设值：草稿预览原样进回执，不另造数。
 * ⑥ `f1`／`B2`：`character.emotion` 的**落盘唯一写点**＝初始化链（`cli/init-first.ts` 的 `mergeSnapshot`，用
 *    `emotionInitOfBits(bits)` 的产出）。本件此前在这里**再写一遍同一个字段**（按 `core/init/initial-emotion.ts` 的
 *    clamp 旧口径）＝同字段两处写、且两处口径不同 ⇒ `B2` **删掉本处这一笔**：`initialEmotion` 只留作「确认」回执的
 *    **草稿预览读数**（几维有值／哪几维待定），**不进断面**。
 * ⑦ `T4`：**「确认」＝三样一起写**——死档案（`core/init/archive-form.ts` 的 6 项不变量）＋初始记忆
 *    （`core/init/prose-events.ts` → `core/init/memory-seed.ts`）＋预设身份（断面）；三样的语义校验**全部先于任何写**；
 *    **死档案一旦在盘上 ⇒ 再写一律抛错（不可改）**。落点＝断面同目录的兄弟文件（**团队构造**：文档未给目录名，故随断面推导，可显式覆盖）。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { writeDocument } from '../core/persist/store.js';
import { SNAPSHOT_SCHEMA } from '../core/snapshot.js';
// `B2`：派生块清单（与读侧视图、核验共用同一份）——写盘前逐条摘掉，不另写一份口径。
import { DERIVED_SNAPSHOT_BLOCKS } from '../core/derive/slim.js';
import { initialEmotion } from '../core/init/initial-emotion.js';
// `T4` 三样之①③：死档案（6 项不变量）＋初始记忆（散文→事件→条目）；本件只搬，不重算、不造值。
import { toDeadArchive, type DeadArchive } from '../core/init/archive-form.js';
import { splitEvents } from '../core/init/prose-events.js';
import { seedMemory, type MemorySeedEntry, type SeedMoodInput } from '../core/init/memory-seed.js';
// 〔H72〕A 栏接线：一个预设的**产物**（区域／景观／天气三件）在「确认」时校验，位置在三样语义校验块内。
// 守卫本体（`core/init/world-preset-products.ts`）**一字不改**；本件只调它、只回读数，不落槽（断面六字段无槽，h71 §5-③ 待裁）。
import { PRESET_PRODUCTS, REGION_CONFIG_PARTS, assertPresetProducts } from '../core/init/world-preset-products.js';
import { writeMemoryEntries } from './memory-store.js';
// 〔H67〕A 栏③（记忆侧情绪量）的**来源**：全部取自产品件，本件不发明数值——
//   情绪向量＝`emotionInitOfBits(bits).base`（与初始化链落 `character.emotion` 同一个出口），
//   唤醒量＝`arousalWithBaseline(values, loads, resting)`（与 `core/derive/snapshot-view.ts` 读侧现算同一个算式）。
import { emotionInitOfBits } from '../core/init/snapshot-emotion.js';
import { arousalWithBaseline } from '../core/numeric/vad.js';
import { readVadLoads } from './vad-loads.js';
// `H1` 订正（写域外·越界申报，见 `app/reports/h1-init-crash.md` §3）：草稿版本闸**不再写死字面量**，
// 改读生成器常量（单一事实源，RULES §0.1）。旧字面量 `'preset-gen/v2'` 在 `preset-gen.ts` 升到 v4 后陈旧
// ⇒ 正本初始化必在「确认」这一步抛「草稿 preset.version 不是 preset-gen/v2」。
import { PRESET_GEN_VERSION, PRESET_PENDING_COUNT as GEN_PRESET_PENDING_COUNT, PRESET_VALUE_COUNT as GEN_PRESET_VALUE_COUNT, type Pole } from '../core/init/preset-gen.js';
// 〔R113〕**类型库入库前的两条判据**接线（`人格分类.md` L372–L389）：本件只调**既有**断言、不重写判据、不加数值。
//   改前这两个函数只在 `selfcheck/archive/check-miss-init.mjs` 里跑过 ⇒ 建档／确认链路上一次都没执行。
import { checkCriterionOne, type DimensionCandidate } from '../core/persona/dimension-gate.js';
import { checkCriterionTwo, type ZeroTimeConstantCandidate } from '../core/persona/zero-time-constant.js';

declare module 'node:fs' { export function renameSync(from: string, to: string): void }
export const DRAFT_SCHEMA = 'draft/1'; // 草稿自有版本号，不进断面
export const DRAFT_PRESET_VERSION = PRESET_GEN_VERSION; // `team/spec-preset-gen.md` §4（字面量以 `core/init/preset-gen.ts` 为准）
/** 条数**不写死**（D1 A-1 订正）：由生成器从数据件算得（`core/init/preset-gen.ts` 的同一对常量，RULES §0.1 单一事实源）。
 *  旧字面量 `26`／`3` 在 `app/data/preset-axis.json` 的 `pending` 由 3 项删为 2 项后陈旧 ⇒ 本件与 `init-preset`／
 *  `preset-feed`／`snapshot-entry` 三处闸门会一律拒掉**新生成的真值**（只有陈旧断面才碰巧过）。 */
export const PRESET_VALUE_COUNT = GEN_PRESET_VALUE_COUNT; // spec §2：实值条数（＝各轴参数键＋式子键，现算）
export const PRESET_PENDING_COUNT = GEN_PRESET_PENDING_COUNT; // spec §2：待裁条数（`preset-axis.pending` 长度，现算）
export interface DraftPreset { // 屏幕 4 的预览产物：确认时原样提升，不在这里重算
  readonly version: string; readonly values: Readonly<Record<string, number | string>>; readonly pending: readonly string[] }
/** 草稿：确认时只校验 `classId`／`preset`；其余键（世界两维等）本件只搬不动。 */
export type Draft = Readonly<Record<string, unknown>> & { readonly schema?: string; readonly classId?: string; readonly preset?: DraftPreset };
export interface DraftWrite { readonly path: string; readonly chars: number } // 写草稿回执
export interface DraftDiscard { readonly path: string; readonly discarded: boolean } // `false`＝本来就没有
export interface DraftPromotion { // 确认提升回执：落到哪个断面、提了什么、多少字符、初始情绪几维有值／几维待定
  readonly path: string; readonly draftPath: string; readonly classId: string; readonly version: string;
  readonly values: number; readonly pending: readonly string[]; readonly chars: number;
  /** `B2`：**草稿预览读数**（`initialEmotion` 的维数／待定名），**不进断面**；断面 `character.emotion` 由初始化链写一次。 */
  readonly emotionDims: number; readonly emotionPending: readonly string[];
  /** `T4`：另两样的落点与读数（死档案＝不变量；记忆＝按事件来的条目）。 */
  readonly archive: DraftArchiveWrite; readonly memories: DraftMemoryWrite;
  /** 〔H72〕预设产物**只读读数**：草稿带了 `worldPresetProducts` 且过守卫 ⇒ 三件／区域两件的条数；
   *  **没带 ⇒ `null`**（产品默认路径逐字不变，不补默认值、不兜底）。只加字段，不改既有键。 */
  readonly presetProducts: DraftPresetProducts | null;
  /** 〔R113〕入库前两条判据的回执读数（`dimensions[]` 声明了几条、判据跑了几道；没声明 ⇒ 明写「无对象可查」）。 */
  readonly dimensions: DimensionAdmissionReadout;
}
/** 预设产物的回执读数（**不落盘**：断面／状态无三件槽，h71 §5-③ 未裁）。 */
export interface DraftPresetProducts { readonly products: number; readonly regionParts: number }
/**
 * 〔R113〕**入库前两条判据的回执读数**（不落盘；随 `DraftPromotion` 进 `POST /init/confirm` 的 `preset`）。
 * `declared:0` ＝本次建档**没声明候选维度**（草稿无 `dimensions[]`）⇒ 判据一／二**无对象可查**——
 * 回执写这一句，**不写成「已通过」**（产品七屏现在没有「加维度」这一屏，这是事实，不是放行）。
 */
export interface DimensionAdmissionReadout {
  readonly declared: number;
  readonly ids: readonly string[];
  /** 每条候选维度跑了几道判据（`declared:N` ⇒ `criteria:2N`；`declared:0` ⇒ 0）。 */
  readonly criteria: number;
  readonly note: string;
}
/** 没声明候选维度时的**唯一说法**（回执与报告共用这一句）。 */
export const DIMENSIONS_NOT_DECLARED = '本次建档未声明候选维度（草稿无 `dimensions[]`）⇒ 判据一／二无对象可查（不是「已通过」）';
export interface DraftArchiveWrite { readonly path: string; readonly fields: number; readonly personaChars: number }
export interface DraftMemoryWrite { readonly path: string; readonly events: number; readonly leftovers: readonly string[]; readonly added: number; readonly merged: number }
/** `T4`：死档案与初始记忆的落点＝**与断面同目录的兄弟文件**（**团队构造**；调用方可显式覆盖，不猜目录）。 */
export const DEAD_ARCHIVE_NAME = 'dead-archive.json';
export const MEMORY_LIBRARY_NAME = 'memory-library.json';
export interface ConfirmPaths { readonly archivePath?: string; readonly memoryPath?: string }
/** 兄弟路径：`<断面目录>/<name>`；断面路径无目录 ⇒ 抛（不猜「当前目录」）。 */
export function siblingPath(snapshotPath: string, name: string): string {
  const cut = Math.max(snapshotPath.lastIndexOf('/'), snapshotPath.lastIndexOf('\\'));
  if (cut <= 0) throw new Error(`断面路径无目录（${snapshotPath}）：${name} 的落点无从推导，请显式给路径`);
  return `${snapshotPath.slice(0, cut)}/${name}`;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const describe = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const ensureDir = (path: string): void => { const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')); if (cut > 0 && !existsSync(path.slice(0, cut))) mkdirSync(path.slice(0, cut), { recursive: true }); }; // 同 `core/snapshot.ts`
/** 读一份 JSON 对象：缺文件 ⇒ `null`；坏 JSON／不是对象 ⇒ **抛**（不静默当空草稿）。 */
function readJsonObject(path: string): Record<string, unknown> | null {
  if (!existsSync(path)) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(path, 'utf8')); }
  catch (e) { throw new Error(`草稿 JSON 坏（${path}）：${describe(e)}`); }
  if (!isObj(parsed)) throw new Error(`草稿不是 JSON 对象（${path}）`);
  return parsed;
}
/** 读草稿（只读）：缺文件 ⇒ `null`（七屏的「0 什么都没有」不是错误）。 */
export function readDraft(path: string): Draft | null { return readJsonObject(path) }
/**
 * 写草稿：**可无限覆盖**（「点确认之前无限次数反悔」）；本层不做语义校验，校验留给「确认」。
 *
 * 落盘走唯一写入口：写者 `user`（建档期用户直写窗口内），schema 固定为 `draft/v1`。
 * `at` 由调用方给（建档这一刻）；没给取本适配层此刻。
 */
export function writeDraft(path: string, draft: Draft, at?: number): DraftWrite {
  if (!isObj(draft)) throw new Error('草稿必须是 JSON 对象');
  const writeAt = Number.isInteger(at) && (at as number) > 0 ? (at as number) : Math.floor(Date.now() / 1000);
  const written = writeDocument({
    file: path,
    schema: DRAFT_SCHEMA,
    writers: ['user', 'system'],
    replaceWriters: ['user', 'system'],
    validate: (doc) => (typeof doc['schema'] === 'string' ? null : 'schema 必须是字符串'),
  }, { writer: 'user', at: writeAt, action: 'replace', doc: { schema: draft.schema ?? DRAFT_SCHEMA, ...draft } as unknown as Record<string, unknown> });
  if (!written.ok) throw new Error(`草稿落盘被拒绝：${written.reason ?? '未知原因'}`);
  return { path, chars: readFileSync(path, 'utf8').length };
}
/** 丢草稿（「重来后旧的不留」）：缺文件也算已丢（`discarded:false`），不抛。 */
export function discardDraft(path: string): DraftDiscard {
  if (!existsSync(path)) return { path, discarded: false };
  unlinkSync(path);
  return { path, discarded: true };
}
/** 草稿 → 待提升的三件：**缺 `classId` 或 `pending` 非数组 ⇒ 抛**（不默认某一类）。 */
function promotable(raw: Record<string, unknown>, draftPath: string): { classId: string; version: string; values: Readonly<Record<string, number | string>>; pending: readonly string[] } {
  const classId = raw['classId'];
  if (typeof classId !== 'string' || classId === '') throw new Error(`草稿缺 classId（${draftPath}）：不默认某一类，请重新初始化（先走七屏 1–4，确认前须先有 classId）`);
  const preset = raw['preset'];
  if (!isObj(preset)) throw new Error(`草稿缺 preset（${draftPath}）：确认要写 ${DRAFT_PRESET_VERSION} 的 ${PRESET_VALUE_COUNT} 值与 pending[${PRESET_PENDING_COUNT}]`);
  const pending = preset['pending'], version = preset['version'], values = preset['values'];
  if (!Array.isArray(pending) || pending.some((item) => typeof item !== 'string')) throw new Error(`草稿 preset.pending 不是字符串数组（${draftPath}）：${JSON.stringify(pending)}`);
  if (pending.length !== PRESET_PENDING_COUNT) throw new Error(`草稿 preset.pending 条数 ${pending.length} ≠ ${PRESET_PENDING_COUNT}（${draftPath}）`);
  if (version !== DRAFT_PRESET_VERSION) throw new Error(`草稿 preset.version 不是 ${DRAFT_PRESET_VERSION}（${draftPath}）：${String(version)}`);
  if (!isObj(values)) throw new Error(`草稿 preset.values 不是对象（${draftPath}）`);
  const count = Object.keys(values).length;
  if (count !== PRESET_VALUE_COUNT) throw new Error(`草稿 preset.values 条数 ${count} ≠ ${PRESET_VALUE_COUNT}（${draftPath}）`);
  return { classId, version, values: values as Readonly<Record<string, number | string>>, pending: pending as readonly string[] };
}
/**
 * 提升后的断面：**保留既有键**，只覆盖 `classId`／`preset.version`／`preset.pending`（`schema` 仍 `snapshot/1`；
 * 既有 schema 不对 ⇒ 抛，不动它）。`character` 其余段与其它未知键原样保留。
 * `B2` 停写派生：`preset.values`（26 条派生）／`character.emotion`（另一处写入＝初始化链）／`character.expression`／
 * `character.emotionResting`／`character.affectionBase`／世界五字段／`gaps` 一律**不写**——由 `deriveSnapshotView` 现算。
 * `initialEmotion(p.values, p.pending)` 只算**回执读数**（预览几维有值／哪几维待定），**不进断面**。
 */
function promoted(base: Record<string, unknown> | null, p: { classId: string; version: string; values: Readonly<Record<string, number | string>>; pending: readonly string[] }): { readonly snapshot: Record<string, unknown>; readonly emotionDims: number; readonly emotionPending: readonly string[] } {
  if (base !== null && base['schema'] !== SNAPSHOT_SCHEMA) throw new Error(`既有断面 schema 不是 ${SNAPSHOT_SCHEMA}（不动它）：${String(base['schema'])}`);
  // 回执读数（**不落盘**）：草稿预览的初始情绪维数／待定名。落盘那一条只在初始化链（`emotionInitOfBits`）。
  const emotion = initialEmotion(p.values, p.pending);
  const dims = Object.keys(emotion.emotion);
  const baseCharacter = base !== null && isObj(base['character']) ? base['character'] as Record<string, unknown> : {};
  const snapshot: Record<string, unknown> = {
    ...(base ?? {}), schema: SNAPSHOT_SCHEMA, classId: p.classId,
    // 只留身份两件：`values` 是派生（由 classId 现算），`pending` 是数据件抄录。
    preset: { version: p.version, pending: p.pending },
    ...(Object.keys(baseCharacter).length === 0 ? {} : { character: baseCharacter }),
  };
  stripDerivedBlocks(snapshot); // 老断面上已有的派生块（含 preset.values／character.expression／顶层 gaps 等）也一并摘掉
  return { snapshot, emotionDims: dims.length, emotionPending: emotion.pending };
}

/** 删掉一个 `a.b.c` 路径（父块不在 ⇒ 什么都不做；不建块、不补值）。 */
function deletePath(root: Record<string, unknown>, path: string): void {
  const keys = path.split('.');
  let node: unknown = root;
  for (const key of keys.slice(0, -1)) { if (!isObj(node)) return; node = node[key]; }
  if (isObj(node)) delete node[keys[keys.length - 1] as string];
}

/** `B2`：把派生块逐条摘掉（清单＝`derive/slim.ts:DERIVED_SNAPSHOT_BLOCKS`，不另抄一份）。 */
function stripDerivedBlocks(target: Record<string, unknown>): void {
  for (const path of DERIVED_SNAPSHOT_BLOCKS) deletePath(target, path);
}
/**
 * 〔H72〕草稿里的**预设产物**（可选键 `worldPresetProducts`）：**存在才**跑守卫，缺键 ⇒ `null`（＝改前行为逐字不变）。
 * 位置在 `confirmDraft` 的「语义校验全部先于任何写」块内：坏产物 ⇒ 真抛且点名缺件，一个字节都不落。
 * 守卫只判形状与非空（`world-preset-products.ts`），**不判字符串内容**——取值出处在数据件里，不在本件。
 * 〔H73〕两段自由描述（`室内环境`／`室外固定景色`）是**可选键**，守卫只加判「非空且单段」，仍不判内容；
 * 它们同样**没有消费者**（本函数只回条数，不读它们），「待接心云」登记在 `app/data/` 下的 H73 待接台账。
 */
function draftPresetProducts(raw: Record<string, unknown>): DraftPresetProducts | null {
  const value = raw['worldPresetProducts'];
  if (value === undefined) return null;
  assertPresetProducts(value);
  return { products: PRESET_PRODUCTS.length, regionParts: REGION_CONFIG_PARTS.length };
}
/**
 * 〔R113〕**入库前两条判据的执行点**（`人格分类.md` L372–L389）——位置：`confirmDraft` 的「语义校验全部先于任何写」块内，
 * 与死档案／记忆／预设三样**同一个时机**：不合格 ⇒ 真抛、**一个字节都不落**。
 *
 * 判据本体**一字不改**（`core/persona/dimension-gate.ts:checkCriterionOne`（判据一，L372–L381）／
 * `core/persona/zero-time-constant.ts:checkCriterionTwo`（判据二，L383–L389）），本件只做「哪一维、哪一条」的点名与回执：
 * - 判据一未答（`crossTheory` 缺／`axisId` 或 `answer` 空白）⇒ `DimensionAdmissionError`，原文带维度 id；
 * - 判据二未答（`zeroOrBaseline` 与 `timeConstantOrRate` 皆空）⇒ `ZeroTimeConstantError`，原文带维度 id；
 * - 形状坏（不是对象／缺 id）⇒ 抛（点名 `dimensions[i]`），**不跳过**该维（跳过＝静默放行）。
 *
 * **候选维度的来源**：草稿的可选键 `dimensions[]`（`POST /init/archive`／`writeDraft` 原样携带，本件只读）。
 * 没这个键 ⇒ 不查（回执明写 {@link DIMENSIONS_NOT_DECLARED}）——产品草稿当前只装 `classId`／`preset`／`archive`／`prose`，
 * 没有「加一根新维度」这一步 ⇒ 无候选可查；**不把「没查」写成「通过」**。
 */
function draftDimensionsOf(raw: Record<string, unknown>, draftPath: string): DimensionAdmissionReadout {
  const value = raw['dimensions'];
  if (value === undefined) return { declared: 0, ids: [], criteria: 0, note: DIMENSIONS_NOT_DECLARED };
  if (!Array.isArray(value)) throw new Error(`草稿 dimensions 不是数组（${draftPath}）：${JSON.stringify(value)}`);
  const ids: string[] = [];
  value.forEach((item, index) => {
    if (!isObj(item)) throw new Error(`草稿 dimensions[${index}] 不是对象（${draftPath}）：判据要点名「哪一维」，不许无名候选`);
    const id = item['id'];
    if (typeof id !== 'string' || id.trim() === '') throw new Error(`草稿 dimensions[${index}] 缺 id（${draftPath}）：判据要点名「哪一维」`);
    const crossTheory = item['crossTheory'];
    const candidate: DimensionCandidate = {
      id,
      ...(isObj(crossTheory) && typeof crossTheory['axisId'] === 'string' && typeof crossTheory['answer'] === 'string'
        ? { crossTheory: { axisId: crossTheory['axisId'], answer: crossTheory['answer'] } } : {}),
    };
    checkCriterionOne(candidate);
    const zeroOrBaseline = item['zeroOrBaseline'], timeConstantOrRate = item['timeConstantOrRate'];
    const ztc: ZeroTimeConstantCandidate = {
      id,
      ...(typeof zeroOrBaseline === 'string' ? { zeroOrBaseline } : {}),
      ...(typeof timeConstantOrRate === 'string' ? { timeConstantOrRate } : {}),
    };
    checkCriterionTwo(ztc);
    ids.push(id);
  });
  return { declared: ids.length, ids, criteria: ids.length * 2, note: `判据一／二各跑 ${String(ids.length)} 条：全部答出（不合格的在写盘前就抛了）` };
}
/**
 * **确认＝一次原子提升**：草稿 → 断面（`.tmp` 写 → `rename` 换名 → 回读逐字校验），内容＝`classId`＋`preset.version`＋
 * `preset.pending[3]`（`B2` 起**不再落** 26 值与派生块；值由视图按 `classId` 现算）。
 * 失败即抛（无 `classId`／`pending` 非数组／既有断面 schema 不对），**不写半截**。
 */
export function confirmDraft(draftPath: string, snapshotPath: string, paths: ConfirmPaths = {}, atSeconds?: number): DraftPromotion {
  /* 确认＝入口动作：时刻取调用方给的（HTTP 入口那只钟），CLI 没给就取此刻 */
  const confirmAt = Number.isInteger(atSeconds) && (atSeconds as number) > 0 ? (atSeconds as number) : Math.floor(Date.now() / 1000);
  const raw = readJsonObject(draftPath);
  if (raw === null) throw new Error(`草稿不存在（${draftPath}）：没有可提升的东西（请先走七屏 1–4 并写草稿）`);
  // ① **三样的语义校验全部先于任何写**：任一样不过 ⇒ 一个字节都不落。
  const p = promotable(raw, draftPath);
  const init = draftInit(raw, draftPath);
  const presetProducts = draftPresetProducts(raw); // 〔H72〕可选键：坏产物在此抛，仍在任何写之前
  const dimensions = draftDimensionsOf(raw, draftPath); // 〔R113〕入库前判据一／二：不合格在此抛，仍在任何写之前
  const archivePath = paths.archivePath ?? siblingPath(snapshotPath, DEAD_ARCHIVE_NAME);
  const memoryPath = paths.memoryPath ?? siblingPath(snapshotPath, MEMORY_LIBRARY_NAME);
  // ② **死档案不可改**：盘上已有 ⇒ 抛（确认只允许发生一次；不存在「改一改再确认」）。
  if (existsSync(archivePath)) throw new Error(`死档案已确认（${archivePath}）：6 项不变量确认后不可改，再写一律抛错`);
  const next = promoted(readJsonObject(snapshotPath), p);
  const text = `${JSON.stringify(next.snapshot, null, 2)}\n`;
  const archiveText = `${JSON.stringify(init.archive, null, 2)}\n`;
  ensureDir(snapshotPath); ensureDir(memoryPath); ensureDir(archivePath);
  // ③ 落盘顺序＝**失败可重跑**：记忆（按 id 合并，幂等）→ 断面（rename 覆盖）→ 死档案（**最后**，作封存）。
  //    ⚠️ 多文件之间没有「确实的原子」：中途死掉只会留下「未封存」的中间态，重跑同一份草稿可补齐；死档案一旦落盘即不可重写。
  const memory = writeMemoryEntries(memoryPath, init.seeds, confirmAt);
  /* 断面与死档案也走唯一写入口（写者＝system，时刻＝确认这一刻） */
  const snapshotWrite = writeDocument({
    file: snapshotPath,
    schema: 'snapshot/1',
    writers: ['system'],
    stampSchema: false,
    validate: (doc) => (!('turn' in doc) || typeof doc['turn'] === 'number' || doc['turn'] === null ? null : 'turn 必须是数字或 null'),
  }, { writer: 'system', at: confirmAt, action: 'replace', doc: next.snapshot as unknown as Record<string, unknown> });
  if (!snapshotWrite.ok) throw new Error(`断面落盘被拒绝：${snapshotWrite.reason ?? '未知原因'}`);
  const back = readFileSync(snapshotPath, 'utf8');
  if (back !== text) throw new Error(`提升后回读不一致（${snapshotPath}）：落盘 ${back.length} 字符 ≠ 待写 ${text.length} 字符`);
  const archiveWrite = writeDocument({
    file: archivePath,
    schema: 'dead-archive/v1',
    writers: ['system'],
    stampSchema: false,
    validate: (doc) => (typeof doc['persona'] === 'string' ? null : 'persona 必须是字符串'),
  }, { writer: 'system', at: confirmAt, action: 'replace', doc: init.archive as unknown as Record<string, unknown> });
  if (!archiveWrite.ok) throw new Error(`死档案落盘被拒绝：${archiveWrite.reason ?? '未知原因'}`);
  if (readFileSync(archivePath, 'utf8') !== archiveText) throw new Error(`死档案回读不一致（${archivePath}）：落盘内容与待写不同`);
  return {
    path: snapshotPath, draftPath, classId: p.classId, version: p.version, values: Object.keys(p.values).length, pending: p.pending,
    chars: text.length, emotionDims: next.emotionDims, emotionPending: next.emotionPending,
    archive: { path: archivePath, fields: Object.keys(init.archive.fields).length, personaChars: init.archive.persona.length },
    memories: { path: memoryPath, events: init.seeds.length, leftovers: init.leftovers, added: memory.added, merged: memory.merged },
    presetProducts,
    dimensions,
  };
}

/** 草稿里的另两样：`archive`（死档案 6 项填空题）与 `prose`（自由散文）。缺 ⇒ 抛（**不空档、不后补**、不硬造事件）。 */
function draftInit(raw: Record<string, unknown>, draftPath: string): { readonly archive: DeadArchive; readonly seeds: readonly MemorySeedEntry[]; readonly leftovers: readonly string[] } {
  if (raw['archive'] === undefined) throw new Error(`草稿缺 archive（${draftPath}）：确认要一次写三样（死档案＋初始记忆＋26 值），死档案不可后补`);
  const prose = raw['prose'];
  if (typeof prose !== 'string') throw new Error(`草稿缺 prose（${draftPath}）：初始记忆按事件分割，缺散文即无依据（不硬造）`);
  const split = splitEvents(prose);
  const mood = seedMoodOf(raw);
  return { archive: toDeadArchive(raw['archive']), seeds: seedMemory(split.events, mood === undefined ? {} : { mood }), leftovers: split.leftovers };
}

/**
 * 〔H67〕A 栏③：创生那一刻的**编码两量**（`mem_weight`／`mem_mood`），来源全在产品件里：
 * - `mem_mood` ＝ `emotionInitOfBits(bits).base`（初始情绪向量；`confirmDraft` 之后初始化链把它当
 *   `character.emotion` 的当前值写进断面 ⇒ 与「编码时她的心情」是同一份值，不另造）；
 * - `mem_weight` ＝ 同一向量的唤醒量 `arousalWithBaseline(values, loads, resting)`（负载／静息基线取
 *   `app/data/vad-loads.json`，代码不写死数值）；`undetermined` ⇒ 不交该量，由 `memory-seed.ts` 记 pending。
 * `classId` 不在（`promotable` 已抛过）或不是 L／R 极性串 ⇒ 返回 `undefined`（**不问**，与改前逐字相同）。
 */
function seedMoodOf(raw: Record<string, unknown>): SeedMoodInput | undefined {
  const classId = raw['classId'];
  if (typeof classId !== 'string' || !/^[LR]+$/u.test(classId)) return undefined;
  const emotion = emotionInitOfBits([...classId] as Pole[]).base;
  const vad = readVadLoads();
  const arousal = arousalWithBaseline(emotion, vad.loads, vad.resting);
  return { memMood: { ...emotion }, ...(arousal.status === 'resolved' ? { memWeight: arousal.value } : {}) };
}
