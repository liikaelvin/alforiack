/**
 * core/init/init-snapshot-complete.ts —— **初始化那一次把断面补成「输入与状态」齐**（`f1`）
 *
 * ## 病根（`app/reports/e2e2-s012.md` §3.1／§4.1 实跑，不是推演）
 * 真初始化三步（`POST /init/archive`→`/init/compile`→`/init/confirm`）之后，盘上断面只有
 * `schema`／`classId`／`preset{version,pending}`（174 B，e2e2 读数）——**没有 `at`、没有 `world`、没有 `character`**。
 * 于是紧接着 `POST /turn` **500**：`[derive/snapshot-view] 缺 at（epoch 秒）：world.daypart／section 无从现算（不默认时段），收到 null`。
 *
 * ## 本件的定位（只补**输入与状态**，不补派生）
 * 把「确认那一刻**已知**的输入与状态」按 `core/derive/slim.ts:INPUT_STATE_PATHS` 的同一份清单落进断面：
 * - `at`（epoch 秒，创生时刻＝确认那一刻的时刻读数，由调用方给，**本件不取时钟、不猜**）；
 * - `world` 四项（`nature`／`civ`／`seed`／`seedSource`）——两维与种子是初始化输入；`seedSource`
 *   由「填了／没填」两档定（`core/init/world-seed.ts` 的 `SEED_SOURCES`，空 ⇒ 走 `resolveWorldSeed` 抽一个并记下）；
 * - `character` 的**输入与状态**：`archive`（死档案 6 项不变量，取同一份 `core/init/archive-form.ts`）、
 *   `emotion`（情绪**十维**当前值＝静息值拷贝一次，`emotionInitOfBits(bits)`；〔R44〕该出口的静息值自本单起是十维：`restingOf` 九维＋端点表第十维 `emo_relief`）、`affection`（感情六维**当前值**＝
 *   基线拷贝一次，`affectionBaseSeedOf(bits)`）、`memory.count`（记忆库条目数，读 `memory-library.json`）；
 * - `turn: 0`（创生那一步）。
 * **派生（53 条：26 预设值／9 静息／6 感情基线／5 表达／5 世界／`gaps`／`pending`）一条都不写**——
 * 写盘前逐条按 `slimSnapshotOf` 摘掉，读侧由 `deriveSnapshotView` 现算。
 *
 * ## 先算后写（本件的硬序）
 * 落盘**之前**先把「盘上原件＋待写补丁」喂给 `deriveSnapshotView(inputsOfSnapshot(...))`：
 * 能算出**全部派生**（每个派生块非空）才落盘；算不出 ⇒ **抛错并点名**（原样带出派生视图的报错文本，
 * 不加默认、不拿 0 顶）。落盘后再从**盘上**读回来重算一遍并逐条核对块非空。
 *
 * ## 不做的（边界如实申报）
 * - **不取时钟**：`at` 由调用方（初始化链）给；本件不看 `Date.now()`。
 * - **不写派生**、不改派生视图的入参定义（那是口径）。
 * - **不新增写入口**：本件是**函数**，由既有的「确认」那一步调用（`WRITE_ACTIONS` 仍恰 5 条）；
 *   落盘只走既有原子写口 `core/snapshot.ts:mergeSnapshot`。
 */
import { existsSync, readFileSync } from 'node:fs';

import { mergeSnapshot, readSnapshotRaw, slimSnapshotOf, INPUT_STATE_PATHS, derivedLeafPaths, deriveSnapshotView, inputsOfSnapshot } from '../snapshot.js';
import type { SnapshotView } from '../snapshot.js';
import { toDeadArchive } from './archive-form.js';
import { emotionInitOfBits, affectionBaseSeedOf, copyOnce, assertTwoValues } from './snapshot-emotion.js';
import { resolveWorldSeedFromText, SEED_SOURCES, type ResolvedWorldSeed } from './world-seed.js';
import { shapeOf } from '../perception/world-shape.js';
import { DEAD_ARCHIVE_NAME, MEMORY_LIBRARY_NAME, siblingPath } from '../persist/paths.js';
import type { MemoryLibraryReadIo } from './memory-library-io.js';
import type { Pole } from './preset-gen.js';

/** 初始化链交给本件的东西：**全部是它手里已有的值**（本件不自取时钟、不抽随机、不造数）。 */
export interface InitSnapshotCompletionInput {
  /** 断面文件（`POST /init/confirm` 刚写过骨架的那一份）。 */
  readonly snapshotPath: string;
  /** 创生时刻（epoch 秒）＝确认那一刻的时刻读数。缺／非有限 ⇒ 抛（不拿 now 顶）。 */
  readonly atEpochSeconds: number;
  /** 世界两维＋种子（`POST /init/archive` 带来的那一份；种子空 ⇒ 走 `resolveWorldSeed` 的「或随机」并记下）。 */
  readonly world: { readonly nature: string; readonly civ: string; readonly seed?: string | null } | null | undefined;
  /**
   * 〔H52〕**已经解析好的种子**（确认那一刻解析一次，状态文件与断面共用同一个）。
   * 给了 ⇒ 本件**不再自己解析**（不再抽第二次随机）；不给 ⇒ 按 `world.seed` 原文走
   * `resolveWorldSeedFromText`（空 ⇒ 或随机），语义与改前逐字相同。
   */
  readonly resolvedSeed?: ResolvedWorldSeed;
  /** 死档案路径（缺省＝断面同目录的 `dead-archive.json`，与 `confirmDraft` 同一落点）。 */
  readonly archivePath?: string;
  /** 记忆库路径（缺省＝断面同目录的 `memory-library.json`，同上）。 */
  readonly memoryPath?: string;
}

/** 一次补全的读数（给报告与入口当证据：补了哪几格、几维、派生几条、自检过没过）。 */
export interface InitSnapshotCompletion {
  readonly snapshotPath: string;
  readonly at: number;
  readonly turn: number;
  readonly classId: string;
  readonly world: { readonly nature: string; readonly civ: string; readonly seed: string; readonly seedSource: string; readonly seedGenerated: boolean };
  readonly archive: { readonly path: string; readonly fields: number; readonly keys: readonly string[] };
  readonly emotionDims: number;
  readonly affectionDims: number;
  readonly memoryCount: number;
  readonly memoryPath: string;
  /** 写入前的派生视图自检读数（块名：条数／非空）。 */
  readonly preWriteSelfCheck: readonly string[];
  /** 写入后**从盘上读回**再算一遍的派生叶子条数（＝53 非硬写：由 `derivedLeafPaths` 现取）。 */
  readonly onDiskDerivedLeaves: number;
  /** 落盘面（`INPUT_STATE_PATHS` 中实际出现的路径）。 */
  readonly onDiskInputState: readonly string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** 按 `a.b` 取（缺 ⇒ `undefined`；不造值）。 */
function at(raw: Record<string, unknown>, path: string): unknown {
  let node: unknown = raw;
  for (const key of path.split('.')) { if (!isObj(node)) return undefined; node = node[key]; }
  return node;
}

/** 派生视图里**每个派生块非空**的判据（块名与条数从视图本身现取，不写死 53／26／9／6／5）。 */
function emptyBlocksOf(view: SnapshotView): readonly string[] {
  const empty: string[] = [];
  const block = (name: string, value: Readonly<Record<string, unknown>>, dims = 1): void => { if (Object.keys(value).length < dims) empty.push(name); };
  block('preset.values', view.preset.values as unknown as Readonly<Record<string, unknown>>);
  block('character.emotionResting', view.character.emotionResting as unknown as Readonly<Record<string, unknown>>);
  block('character.affectionBase', view.character.affectionBase as unknown as Readonly<Record<string, unknown>>);
  block('character.expression', view.character.expression as unknown as Readonly<Record<string, unknown>>);
  for (const name of ['weather', 'daypart', 'section', 'description'] as const) {
    const value = view.world[name];
    if (typeof value !== 'string' || value.trim() === '') empty.push(`world.${name}`);
  }
  if (view.world.weatherWeights.length === 0) empty.push('world.weatherWeights');
  // ⚠️ `gaps`／`pending` **不判非空**：两者的条数由口径（缺项说明／待裁名）决定，可能合法地为 0
  //    ⇒ 本件不在此发明「至少一条」的门槛（那是口径，不是本件的判据）。
  return empty;
}

/**
 * **先算**：给一份原始断面对象，跑派生视图并逐块判非空。算不出 ⇒ **抛**（点名缺哪个字段／哪块为空）。
 * 抛出的文本原样带出 `deriveSnapshotView` 的那一句（`缺 at（epoch 秒）…`／`断面世界输入缺 seed…` 等）。
 */
export function assertSnapshotDerivable(raw: Record<string, unknown>, where: string): SnapshotView {
  let view: SnapshotView;
  try {
    view = deriveSnapshotView(inputsOfSnapshot(raw));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`[init-snapshot] 派生视图自检不通过（${where}）⇒ 不落盘：${reason}`);
  }
  const empty = emptyBlocksOf(view);
  if (empty.length > 0) {
    throw new Error(`[init-snapshot] 派生视图自检不通过（${where}）⇒ 不落盘：派生块为空 ${empty.join('、')}`);
  }
  return view;
}

/** 视图 ⇒ 逐块读数（给报告；条数全是现取的）。 */
function selfCheckRowsOf(view: SnapshotView): readonly string[] {
  return [
    `preset.values ${String(Object.keys(view.preset.values).length)} 值`,
    `character.emotionResting ${String(Object.keys(view.character.emotionResting).length)} 维`,
    `character.affectionBase ${String(Object.keys(view.character.affectionBase).length)} 维`,
    `character.expression ${String(Object.keys(view.character.expression).length)} 项`,
    `world 五项：weather=${view.world.weather}／daypart=${view.world.daypart}／section ${String([...view.world.section].length)} 字／description ${String([...view.world.description].length)} 字／weatherWeights ${String(view.world.weatherWeights.length)} 项`,
    `gaps ${String(view.gaps.length)} 条／pending ${String(view.pending.length)} 条`,
  ];
}

/** 读一份 JSON 对象的 `fields`（死档案）：缺文件／不是对象 ⇒ **抛并点名**（不空档、不后补）。 */
function archiveFieldsOf(path: string): { readonly keys: readonly string[]; readonly fields: Readonly<Record<string, string>> } {
  if (!existsSync(path)) throw new Error(`[init-snapshot] 死档案不存在（${path}）：断面 character.archive 是**输入**，缺即报错（不空档、不后补）`);
  let parsed: unknown;
  try { parsed = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, '')); }
  catch (error) { throw new Error(`[init-snapshot] 死档案 JSON 坏（${path}）：${error instanceof Error ? error.message : String(error)}`); }
  if (!isObj(parsed)) throw new Error(`[init-snapshot] 死档案不是 JSON 对象（${path}）`);
  const fields = parsed['fields'];
  if (!isObj(fields)) throw new Error(`[init-snapshot] 死档案缺 fields（${path}）：断面 character.archive 无从给起（不空档）`);
  // 复用同一份 6 项不变量校验（`core/init/archive-form.ts`）：缺项／空值 / 形状不符 ⇒ 它真抛。
  const archive = toDeadArchive(fields);
  return { keys: Object.keys(archive.fields).sort(), fields: archive.fields };
}

/**
 * **初始化那一次**：把骨架断面补成「输入与状态」齐（先算后写）。
 * 失败即抛（缺 `classId`／缺 `at`／缺世界两维／缺死档案／缺记忆库／派生算不出），**不写半截**：
 * 自检在 `mergeSnapshot` **之前**完成。
 */
export function completeInitSnapshot(input: InitSnapshotCompletionInput, io: MemoryLibraryReadIo): InitSnapshotCompletion {
  const raw = readSnapshotRaw(input.snapshotPath);
  if (raw === null) throw new Error(`[init-snapshot] 断面不存在（${input.snapshotPath}）：初始化必须先落骨架断面（POST /init/confirm 的提升），本件只补输入与状态`);
  // ① 身份：`classId` 是派生视图的入参之一（10 轴极性逐字拼接），缺 ⇒ 抛（不默认某一类）。
  const classId = raw['classId'];
  if (typeof classId !== 'string' || !/^[LR]+$/u.test(classId)) {
    throw new Error(`[init-snapshot] 断面缺 classId（或非 L／R 极性串）：预设／静息／感情基线／表达都无从现算（不默认某一类），收到 ${String(classId)}`);
  }
  // ② 创生时刻：由调用方给；缺／非有限 ⇒ 抛（不拿 now 顶）。
  if (!isFiniteNumber(input.atEpochSeconds) || input.atEpochSeconds <= 0) {
    throw new Error(`[init-snapshot] 缺 at（epoch 秒，创生时刻）：world.daypart／section 无从现算（不默认时段、不拿 now 顶），收到 ${String(input.atEpochSeconds)}`);
  }
  // ③ 世界两维＋种子：两维是初始化输入；种子空 ⇒ 走既有「或随机」并**记下来**（`core/init/world-seed.ts`）。
  const world = input.world;
  if (world === null || world === undefined) throw new Error('[init-snapshot] 缺世界两维（nature／civ）：断面 world 块无从给起（不默认某一自然／人文）');
  const lack = [...(typeof world.nature === 'string' && world.nature !== '' ? [] : ['world.nature（自然）']), ...(typeof world.civ === 'string' && world.civ !== '' ? [] : ['world.civ（人文）'])];
  if (lack.length > 0) throw new Error(`[init-snapshot] 缺世界两维：${lack.join('、')}（不拿默认形状顶）`);
  const seedInput = typeof world.seed === 'string' ? world.seed : '';
  // 〔H52〕调用方已解析（确认那一刻解析一次，状态文件与本断面共用）⇒ 直接用；否则按原文走同一份判定。
  const resolved: ResolvedWorldSeed = input.resolvedSeed ?? resolveWorldSeedFromText(seedInput);
  if (typeof resolved.value !== 'string' || resolved.value.trim() === '') throw new Error('[init-snapshot] 已解析的种子不得为空（初始化清单.md L78）：先经 resolveWorldSeedFromText 补随机值');
  if (!SEED_SOURCES.includes(resolved.source)) throw new Error(`[init-snapshot] 种子来源不在 ${SEED_SOURCES.join(' / ')}：${String(resolved.source)}`);
  const shape = shapeOf(world.nature, world.civ);
  // ④ 死档案（输入）与记忆库（`character.memory.count` 的来路）：缺 ⇒ 抛，不空档。
  const archivePath = input.archivePath ?? siblingPath(input.snapshotPath, DEAD_ARCHIVE_NAME);
  const memoryPath = input.memoryPath ?? siblingPath(input.snapshotPath, MEMORY_LIBRARY_NAME);
  const archive = archiveFieldsOf(archivePath);
  const library = io.readMemoryLibrary(memoryPath);
  if (library === null) throw new Error(`[init-snapshot] 记忆库不存在（${memoryPath}）：character.memory.count 是**输入**（散文不在断面里，不可重算），缺即报错`);
  // ⑤ 情绪十维／感情六维的**当前值**（状态）：静息值／感情基线各拷贝一次（唯一出口，本件不另算）。
  const bits = [...classId] as Pole[];
  const emotion = assertTwoValues(copyOnce(emotionInitOfBits(bits).base, isObj(at(raw, 'character.emotion')) ? (at(raw, 'character.emotion') as Readonly<Record<string, number>>) : undefined), 'character.emotion');
  const affection = assertTwoValues(copyOnce(affectionBaseSeedOf(bits), isObj(at(raw, 'character.affection')) ? (at(raw, 'character.affection') as Readonly<Record<string, number>>) : undefined), 'character.affection');
  // ⑥ 只写**输入与状态**（`INPUT_STATE_PATHS` 的同一份清单；派生由 `slimSnapshotOf` 摘掉）。
  const payload: Record<string, unknown> = {
    at: input.atEpochSeconds, turn: 0,
    character: { archive: { ...archive.fields }, emotion: emotion.current, affection: affection.current, memory: { count: library.entries.length } },
    world: { nature: shape.nature, civ: shape.civ, seed: resolved.value, seedSource: resolved.source },
  };
  const slim = slimSnapshotOf(payload).slim;
  // ⑦ **先算后写**：拿「盘上原件＋待写补丁」跑派生视图，全部派生块非空才落盘。
  const candidate: Record<string, unknown> = { ...raw, ...slim, character: { ...(isObj(raw['character']) ? raw['character'] : {}), ...(isObj(slim['character']) ? slim['character'] : {}) }, world: { ...(isObj(raw['world']) ? raw['world'] : {}), ...(isObj(slim['world']) ? slim['world'] : {}) } };
  const view = assertSnapshotDerivable(candidate, `写入前自检 ${input.snapshotPath}`);
  // ⑧ 落盘（既有原子写口、合并写：`classId`／`preset` 原样保留）＋从盘上读回重算一遍。
  mergeSnapshot(input.snapshotPath, slim);
  const onDisk = readSnapshotRaw(input.snapshotPath);
  if (onDisk === null) throw new Error(`[init-snapshot] 落盘后读不回断面（${input.snapshotPath}）`);
  const diskView = assertSnapshotDerivable(onDisk, `落盘后回读 ${input.snapshotPath}`);
  const present = INPUT_STATE_PATHS.filter((path) => at(onDisk, path) !== undefined);
  const missing = INPUT_STATE_PATHS.filter((path) => at(onDisk, path) === undefined);
  if (missing.length > 0) throw new Error(`[init-snapshot] 落盘后仍缺输入／状态路径：${missing.join('、')}（不静默）`);
  return {
    snapshotPath: input.snapshotPath, at: input.atEpochSeconds, turn: 0, classId,
    world: { nature: shape.nature, civ: shape.civ, seed: resolved.value, seedSource: resolved.source, seedGenerated: resolved.generated },
    archive: { path: archivePath, fields: archive.keys.length, keys: archive.keys },
    emotionDims: Object.keys(emotion.current).length, affectionDims: Object.keys(affection.current).length,
    memoryCount: library.entries.length, memoryPath,
    preWriteSelfCheck: selfCheckRowsOf(view), onDiskDerivedLeaves: derivedLeafPaths(diskView).length, onDiskInputState: present,
  };
}
