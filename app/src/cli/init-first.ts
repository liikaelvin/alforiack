/**
 * cli/init-first.ts —— **初始化总装（I1）**：6 项表单／散文／10 轴／世界两维＋种子 ⇒ 第一个断面＋记忆库
 * 依据 `team/spec-snapshot.md` §一／§二、`team/spec-preset-gen.md` §2／§4、`team/AXIS-usage.md` §0.5 屏 5（「确认」＝唯一一次原子写入）。
 * 写入走**既有**入口 `adapters/draft-store.ts:confirmDraft`（不新增写入口）；数值全由既有模块产出（26 值／情绪／记忆／世界）。
 * **缺项即抛**（表单 6 项／世界两维／轴极性）；**推不出的不给值**（句长宽度／派生量／评价六维／熔断）⇒ 逐条进 `pending`（派生视图里的 `gaps`），不以 0／0.5 冒充。
 *
 * `C1`（初始化收口，本件当前口径）：
 * - **幂等保护**：三件不可逆物（死档案／`turns/0000.json`／记忆库）任一已在 ⇒ 开跑前**明确拒绝并给原因**
 *   （`core/init/idempotency.ts`；不静默覆盖、不静默合并）。落盘前对 `0000.json` 再查一次（`assertBirthTurnFree`）。
 * - **只产输入与状态**：断面**不再写**派生（静息值／感情基线／表达五项／世界五字段／26 预设值／`gaps`／`pending`）；
 *   写入面按 `core/derive/slim.ts:INPUT_STATE_PATHS` 逐条筛选（同一份清单），派生交 `deriveSnapshotView` 按 `classId` **现算**。
 * - **自检改口径**：仍**只读盘**，但读到的是输入与状态 ⇒ 先把盘上断面喂给派生视图，再逐条比对
 *   （静息值／感情基线／表达五项／26 值／世界五项／`gaps`／`pending`）——不再从盘上 `character.emotionResting` 等派生块取值。
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

import {
  DERIVED_SNAPSHOT_BLOCKS, INPUT_STATE_PATHS, SNAPSHOT_SCHEMA, deriveSnapshotView, derivedLeafPaths, inputsOfSnapshot,
  mergeSnapshot, readSnapshot, readSnapshotRaw, slimSnapshotOf, type SnapshotView,
} from '../core/snapshot.js';
import { writeBirthBaseline } from '../core/trace-store.js';
import { confirmDraft, writeDraft, type DraftPromotion } from '../adapters/draft-store.js';
import { presetPreview } from '../adapters/init-preset.js';
import { toDeadArchive } from '../core/init/archive-form.js';
import { splitEvents } from '../core/init/prose-events.js';
import { seedMemory } from '../core/init/memory-seed.js';
import { initialEmotion, initialEmotionIds } from '../core/init/initial-emotion.js';
// `f1`／`f2` 接线：断面情绪初值＝**静息值（`preset-gen/v5:restingOf(bits)`）拷贝一次**（`snapshot-emotion/v2`）；本件不另定数，只接进写路径。
// `F`：唯一入口 `emotionInitOfBits(bits)`（旧 `emotionInitOf` 已删，不留兼容、不留开关）。
// `H1`：断面**两份值**都要落盘（字段名取本件常量，不手写键名）：静息值 `emotionResting`／当前值 `emotion`；感情同理 `affectionBase`／`affection`。
// `C1` 订正：两条「不变值」（静息值／感情基线）**不再落盘**——它们是派生，由视图现算；当前值（状态）仍写一次。
import { AFFECTION_BASE_FIELD, EMOTION_RESTING_FIELD, affectionBaseSeedOf, assertTwoValues, copyOnce, emotionInitOfBits } from '../core/init/snapshot-emotion.js';
// `C1` 幂等保护：三件不可逆物（死档案／出生基线／记忆库）已在 ⇒ 拒绝重复初始化（只读判定）。
import { assertBirthTurnFree, assertInitFresh } from '../core/init/idempotency.js';
import { resolveWorldSeed, type SeedSource } from '../core/init/world-seed.js';
import { shapeOf } from '../core/perception/world-shape.js';
import { worldBriefOf } from '../core/shared/context-brief.js';
import { emotionStrengthOf, expressionBaselineOf, type ExpressionBaselineResult } from '../core/expression-derivation.js';
import { MEMORY_ATOMS_KEY, MEMORY_LIBRARY_SCHEMA, appendAtoms, readMemoryLibrary } from '../adapters/memory-store.js';
import { readVadLoads } from '../adapters/vad-loads.js';
import { mass, NEGATIVE_DIMENSIONS, POSITIVE_DIMENSIONS } from '../core/numeric/vad.js';
import { CONSTRUCTED_PN_WEIGHTS } from '../core/compile/derived-current.js';
import type { ExpressionProfile } from '../types/expression.js';
import type { Pole, PresetValue } from '../core/init/preset-gen.js';
// 〔R01〕`migrateLegacyBits`：轴极性串的唯一迁移入口（10 位存量 ⇒ 现轴数 8 位）。写侧与自检期望侧**都**先过它，
// 否则 `emotionInitOfBits(bits)` 的 gaps 文案记的是未迁移串，而视图从 `classId` 反解的是迁移后串 ⇒ 自检必红。
import { migrateLegacyBits } from '../core/init/preset-gen.js';

export interface FirstInitInput {
  readonly form: unknown; readonly prose: string; readonly bits: readonly Pole[]; readonly gains?: Readonly<Record<string, number>>;
  readonly world: { readonly nature: string; readonly civ: string; readonly seed: string; readonly seedSource: SeedSource };
  readonly atEpochSeconds: number;
  readonly snapshotPath: string; readonly memoryPath: string; readonly draftPath: string; readonly archivePath: string;
  /** 回合缓存目录（缺 ⇒ 默认 `app/runtime/turns`，锚定仓根、与 cwd／`--out` 无关；目录自动创建）。 */
  readonly turnsDir?: string;
  /** 〔H72〕一个预设的**产物**（区域／景观／天气三件，形状见 `core/init/world-preset-products.ts`）。
   *  **缺 ⇒ 草稿不塞该键**（产品默认路径逐字不变）；给了 ⇒ 原样进草稿，由 `confirmDraft` 在任何写之前校验。
   *  本件**不产生**取值：调用方给什么就搬什么，不补默认、不兜底。 */
  readonly presetProducts?: unknown;
}
export interface FirstInitRun {
  readonly snapshotPath: string; readonly memoryPath: string; readonly archivePath: string; readonly promotion: DraftPromotion;
  readonly turnZeroPath: string;
  readonly emotionDims: number; readonly emotionPending: readonly string[]; readonly values: number; readonly presetPending: readonly string[];
  readonly memories: number; readonly leftovers: number; readonly pending: readonly string[]; readonly checks: readonly string[];
  readonly world: { readonly nature: string; readonly civ: string; readonly seed: string; readonly seedSource: string; readonly weather: string; readonly daypart: string };
  /** `C1` 读数：派生视图叶子条数（现算，断面里不落）；盘上断面**残留的派生块**（应为空数组）。 */
  readonly derivedLeaves: number; readonly onDiskDerived: readonly string[];
  /** `C1` 幂等保护：开跑时三件不可逆物的读数（`exists` 全为 `false`，否则本函数早已抛）。 */
  readonly idempotency: readonly string[];
}

const dict = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const dedupe = (list: readonly string[]): string[] => [...new Set(list)];
function numeric(values: Readonly<Record<string, PresetValue>>, prefix: string): Record<string, number> {
  return Object.fromEntries(Object.entries(values).filter(([id, v]) => id.startsWith(prefix) && typeof v === 'number')) as Record<string, number>;
}
/** 盘上「当前值」块（`copyOnce` 的入参）：只取有限数；空 ⇒ `undefined`（＝断面还没有当前值，走拷贝一次）。 */
function numbersOf(v: unknown): Record<string, number> | undefined {
  const out = Object.fromEntries(Object.entries(dict(v)).filter(([, x]) => typeof x === 'number' && Number.isFinite(x))) as Record<string, number>;
  return Object.keys(out).length === 0 ? undefined : out;
}
/** 条目对拍（与键序无关）：判「当前值是否仍等于不变值」⇒ 派生视图里 `copied=` 那个读数。 */
function sameEntries(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>> | undefined): boolean {
  if (b === undefined) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => b[key] === a[key]);
}
/** 按键序无关的字符串（逐字比对用）。 */
const pairs = (v: unknown): string => JSON.stringify(Object.entries(dict(v)).sort(([a], [b]) => (a < b ? -1 : 1)));
/** 按 `a.b.c` 取盘上字段（父块不是对象 ⇒ `undefined`；不造值）。 */
function atPath(root: Record<string, unknown>, path: string): unknown {
  let node: unknown = root;
  for (const key of path.split('.')) {
    if (typeof node !== 'object' || node === null || Array.isArray(node)) return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}
/** 逐条找第一个不同（只用于把「两侧模板漂移」的读数写进自检明细，不参与判据）。 */
function firstDiff(actual: readonly string[], expected: readonly string[]): readonly string[] {
  const out: string[] = [];
  const size = Math.max(actual.length, expected.length);
  for (let index = 0; index < size && out.length < 2; index += 1) {
    if (actual[index] !== expected[index]) out.push(`#${String(index)} 实=${JSON.stringify(actual[index])} 望=${JSON.stringify(expected[index])}`);
  }
  return out;
}

/**
 * **表达基线真算**（G4）：驱动源取**静息侧**读数 —— 情绪静息值（＝`emotionInitOfBits(bits)` 的产出，`snapshot-emotion/v2`
 * ＋`preset-gen/v5:restingOf`）＋
 * 其 VAD 三量（`emo_valence`／`emo_ambivalence` 由 `mass` ＋团队构造的组内等分权重算；`emo_arousal` 取
 * `app/data/vad-loads.json` 的 `_meta.baseline.arousal_resting`）＋ 感情基线六维（`aff_*`）。
 * 缺任一项：`assertBaselineDrivers` **抛错**（不默认、不按 0 顶）；两趟与 `compile/derived-current.ts` 同法
 * （先算自我暴露，再把它回填成句长的驱动 `exp_self_disclosure`）。
 */
function baselineOf(values: Readonly<Record<string, PresetValue>>, bits: readonly Pole[]): ExpressionBaselineResult {
  const resting = emotionInitOfBits(bits).base;
  const vad = readVadLoads();
  const positive = mass(POSITIVE_DIMENSIONS, resting, CONSTRUCTED_PN_WEIGHTS);
  const negative = mass(NEGATIVE_DIMENSIONS, resting, CONSTRUCTED_PN_WEIGHTS);
  if (positive.status === 'undetermined') throw new Error(`表达基线驱动源缺：效价正向质量算不出（${positive.reason}）——不默认`);
  if (negative.status === 'undetermined') throw new Error(`表达基线驱动源缺：效价负向质量算不出（${negative.reason}）——不默认`);
  const upstream: Record<string, number> = {
    ...numeric(values, 'aff_'), ...resting,
    emo_valence: positive.value - negative.value, emo_ambivalence: Math.min(positive.value, negative.value), emo_arousal: vad.resting,
  };
  const first = expressionBaselineOf({ weights: null, upstream, emotionStrength: emotionStrengthOf(upstream) });
  const filled: Record<string, number> = { ...upstream, exp_self_disclosure: first.profile.selfDisclosure };
  return expressionBaselineOf({ weights: null, upstream: filled, emotionStrength: emotionStrengthOf(filled) });
}

/** 断面 `character.expression` 的落盘形态（同 `adapters/snapshot-entry.ts`：五个数值/档名键；句长是**区间**，该块收不下 ⇒ 走 gaps）。 */
const expressionDocOf = (profile: ExpressionProfile): Record<string, number | string> => ({
  actionDensity: profile.actionDensity, metaphorTemperature: profile.metaphorTemperature,
  selfDisclosure: profile.selfDisclosure, initiative: profile.initiative, addressForm: profile.addressForm,
});

/** 初始化那一刻**推不出**的项：只登记名字＋理由（不给值）。表达基线已真算 ⇒ 只剩**句长宽度未载**那一条。 */
const pendingOf = (expressionPending: readonly string[], pending: readonly string[]): string[] => dedupe([
  ...expressionPending,
  ...pending.map((id) => `preset.${id}：预设待裁项（team/spec-preset-gen.md §2 末）⇒ 不给值、不以 0／0.5 冒充`),
]);
const gapsOf = (pending: readonly string[]): string[] => [
  'character.derived：s3 三量（emo_valence／emo_ambivalence／emo_arousal）**不落断面**（s3 的算子在初始化那一刻没有评价六维输入；本件只按**静息侧**同口径值算 VAD 当作表达基线的驱动源，不冒充 s3 产出）',
  'character.appraisal：评价六维要模型看本轮输入（s5）⇒ 初始化不代拟',
  'character.state_flags：熔断闸（circuit_breaker）无初始化值依据 ⇒ 不写 false 冒充',
  'character.memory.recent：条数上限未载（沿用既有口径只写 count）',
  'gates.wall：初始化不过次元墙 ⇒ 无 verdict（不写「不拦」冒充）',
  ...pending.map((item) => `待定｜${item}`),
];

/**
 * 回合缓存目录**默认值**（硬口径 1）：`app/runtime/turns` —— 调用方不必传，目录由 `writeBirthBaseline` 自动建。
 * 订正：旧默认＝`memoryPath` 同目录（随 `--out` 漂走）⇒ 上一批「0000 写到别处、真实盘没有」。
 * 现默认＝**仓根相对的固定字面量**（与 `--out` 无关）；入口脚本 `app/scripts/init-first.mjs` 先 `chdir(仓根)`
 * 并传绝对路径，故与调用时 cwd 也无关。
 */
const DEFAULT_TURNS_DIR = 'app/runtime/turns';
/** 回合缓存目录：显式传入（非空）即用传入值；否则用默认值 `app/runtime/turns`。 */
function turnsDirOf(input: FirstInitInput): string {
  const given = input.turnsDir;
  return typeof given === 'string' && given.trim() !== '' ? given : DEFAULT_TURNS_DIR;
}

/**
 * **出生基线**（`turns/0000.json`，硬口径 1）：`turn=0`＋`at`＝初始化时刻＋断面指纹；静息值／感情基线／预设值／
 * **世界静态**（＝`selfcheckFirst` 判「世界静态」那同一套字段：nature／civ／seed／seedSource／description／weatherWeights）＋`atoms: []`；
 * `pushes`／`headrooms`／`g`／`deltas` 一律 `null`＝**尚未发生**（不写 0／`{}` 冒充「没推动」）。
 * 指纹＝写回后断面正文的 sha256（与 `adapters/turn-assembly.ts` 同一团队构造，读侧比对同一算法）。
 * ⚠️ `C1` **不动本件形状**：它是回合缓存（第 0 轮记录，`turn-cache-schema` 之外），不是断面；
 * 「断面只存输入与状态」的口径**只**管 `snapshotPath`。出生基线里的静息值／感情基线／26 值是**这一轮自己的记录**，
 * 与断面派生块不是同一份落盘面（断面瘦身不改变本件字节）。
 */
function birthBaselineOf(input: FirstInitInput, parts: {
  readonly emotionResting: Readonly<Record<string, number>>; readonly affectionBase: Readonly<Record<string, number>>;
  readonly preset: { readonly version: string; readonly classId: string; readonly values: Readonly<Record<string, PresetValue>> };
  readonly world: Readonly<Record<string, unknown>>;
}): { readonly turn: number } & Record<string, unknown> {
  return {
    turn: 0, at: input.atEpochSeconds,
    snapshotFingerprint: createHash('sha256').update(JSON.stringify(readSnapshot(input.snapshotPath)), 'utf8').digest('hex'),
    emotionResting: parts.emotionResting, affectionBase: parts.affectionBase,
    preset: { version: parts.preset.version, classId: parts.preset.classId, values: parts.preset.values },
    worldStatic: parts.world,
    atoms: [], pushes: null, headrooms: null, g: null, deltas: null,
  };
}

/** 装配并落盘（唯一写路径：`confirmDraft` → `mergeSnapshot`），返回读数。 */
export function runFirstInit(input: FirstInitInput): FirstInitRun {
  // `C1` 幂等保护：三件不可逆物（死档案／`turns/0000.json`／记忆库）任一已在 ⇒ **开跑前**就抛（本函数不写一个字节）。
  const turnsDir = turnsDirOf(input);
  const fresh = assertInitFresh({ archivePath: input.archivePath, memoryPath: input.memoryPath, turnsDir });
  // `C1`（边界如实报）：断面不再落 26 预设值 ⇒ 轴增益（`applyGain` 改的正是那 26 值）**无处可存**；
  // 给了非空增益就明说拒绝（不静默丢增益、不把现算值冒充成「增益后的值」）。
  const gains = input.gains ?? {};
  const gainAxes = Object.keys(gains);
  if (gainAxes.length > 0) {
    throw new Error(`初始化拒绝：带了轴增益（${gainAxes.join('／')}）。断面只存输入与状态，26 预设值按 classId 现算 ⇒ 增益无处落盘（不静默丢）；请去掉 gains 后重跑`);
  }
  // 〔R01〕**轴极性串先归一（10 位存量 ⇒ 8 位）再进任何算式**：`classId` 落盘的是 `presetOf` 迁移后的位数，
  // 而 `/turn` 读侧（`derive/snapshot-view.ts:170`）是从 `classId` 反解 bits 的 ⇒ 写侧若用**未迁移**的原始串，
  // 静息值来源那行 gaps 会写成 10 位、视图写成 8 位 ⇒ 自检「现算 gaps＝期望」必红（实测：10 位输入 init 退出 1）。
  const bits = migrateLegacyBits(input.bits);
  const preview = presetPreview(bits, gains);
  const archive = toDeadArchive(input.form);
  const split = splitEvents(input.prose);
  const seeds = seedMemory(split.events);
  const resolved = resolveWorldSeed({ source: input.world.seedSource, value: input.world.seed }), shape = shapeOf(input.world.nature, input.world.civ);
  const brief = worldBriefOf({ nature: shape.nature, civ: shape.civ, seed: resolved.value, atEpochSeconds: input.atEpochSeconds, weatherWeights: shape.weatherWeights });
  // `F`：断面**跑初始化之前**的 `character`（null＝本次是第一个断面）。`confirmDraft` 只写身份（`classId`／`preset.version`／
  // `preset.pending`），不动 `character` ⇒ 这里取到的就是**既有状态**（判「是否已有当前值」用）。
  const priorCharacter = dict((readSnapshotRaw(input.snapshotPath) ?? {})['character']);
  writeDraft(input.draftPath, {
    classId: preview.classId,
    preset: { version: preview.version, values: preview.values, pending: preview.pending },
    archive: input.form as Record<string, unknown>,
    prose: input.prose,
    // 〔H72〕可选：给了才塞键（`undefined` ⇒ 草稿里连键都没有，改前字节不变）。
    ...(input.presetProducts === undefined ? {} : { worldPresetProducts: input.presetProducts }),
  });
  const promotion = confirmDraft(input.draftPath, input.snapshotPath, { archivePath: input.archivePath, memoryPath: input.memoryPath });
  const raw = readSnapshotRaw(input.snapshotPath);
  if (raw === null) throw new Error(`初始化失败：断面未落下（${input.snapshotPath}）`);
  // `f2`／`F` 接线：当前值 `character.emotion` 由 `emotionInitOfBits(bits)` 产出（`snapshot-emotion/v2`：静息值＝
  // `preset-gen/v5:restingOf`（带内）、当前值＝拷贝一次）。待定维不填数。
  const initEmotion = emotionInitOfBits(bits);
  // `C1`：**只写状态**（当前值）。静息值（不变值）是派生 ⇒ 只在内存里算一次（`copyOnce` 要它做「拷贝一次」判据），不落盘。
  const emotionPair = assertTwoValues(copyOnce(initEmotion.base, numbersOf(priorCharacter['emotion'])), 'character.emotion 两份值');
  // `P` 接线：感情基线的**唯一出口** `affectionBaseSeedOf(bits)`（`preset-gen/v8:affectionBaseOf`）。`C1` 起它只进内存（派生，不落盘）。
  const affectionPair = assertTwoValues(copyOnce(affectionBaseSeedOf(bits), numbersOf(priorCharacter['affection'])), 'character.affection 两份值');
  // G4：表达基线**真算**（驱动源缺即抛；派生，不落盘）。
  const baseline = baselineOf(preview.values, bits);
  const pending = pendingOf(baseline.pending, preview.pending);
  // `C1`：写入面＝**输入与状态**（`core/derive/slim.ts:INPUT_STATE_PATHS` 逐条筛）。派生块（静息值／感情基线／表达五项／
  // 世界五字段，以及 26 预设值／`gaps`／`pending`——后三者本件已不再拼装）在写盘前被同一份清单筛掉 ⇒ 盘上不留派生。
  const { slim } = slimSnapshotOf({
    at: input.atEpochSeconds, turn: 0,
    character: {
      archive: { ...archive.fields },
      [EMOTION_RESTING_FIELD]: emotionPair.base, emotion: emotionPair.current,
      [AFFECTION_BASE_FIELD]: affectionPair.base, affection: affectionPair.current,
      expression: expressionDocOf(baseline.profile), memory: { count: seeds.length },
    },
    world: {
      nature: shape.nature, civ: shape.civ, seed: resolved.value, weather: brief.weather, daypart: brief.daypart,
      section: brief.section, seedSource: resolved.source, description: shape.description, weatherWeights: [...shape.weatherWeights],
    },
  });
  mergeSnapshot(input.snapshotPath, slim);
  // 记忆库补 `atoms` 键（**缺才补**空数组，不破既有条目）：走既有写入口 `appendAtoms`，不新增写入口。
  const library = readMemoryLibrary(input.memoryPath);
  if (library !== null && !Array.isArray((library as Record<string, unknown>)[MEMORY_ATOMS_KEY])) appendAtoms(input.memoryPath, []);
  // 出生基线（硬口径 1）：初始化一结束就写 `turns/0000.json` ⇒ **第一回合起就有「上一轮」可读**（目录由写侧自动创建）。
  // `C1`：落盘前**就地再查一次**（`0000.json` 只写一次；已在 ⇒ 抛，不覆盖）。
  const birthPath = assertBirthTurnFree(turnsDir);
  const turnZero = writeBirthBaseline(turnsDir, birthBaselineOf(input, {
    emotionResting: emotionPair.base, affectionBase: affectionPair.base,
    preset: { version: preview.version, classId: preview.classId, values: preview.values },
    world: {
      nature: shape.nature, civ: shape.civ, seed: resolved.value, seedSource: resolved.source,
      description: shape.description, weatherWeights: [...shape.weatherWeights],
    },
  }));
  if (turnZero.path !== birthPath) throw new Error(`出生基线落点不符：写入 ${turnZero.path} ≠ 断言路径 ${birthPath}`);
  const checks = selfcheckFirst(input, pending);
  // 读数（只从盘上取）：派生视图叶子条数（现算）＋盘上残留的派生块（应为空）。
  const after = readSnapshotRaw(input.snapshotPath) ?? {};
  const derivedLeaves = derivedLeafPaths(deriveSnapshotView(inputsOfSnapshot(after))).length;
  const onDiskDerived = slimSnapshotOf(after).removed;
  return { snapshotPath: input.snapshotPath, memoryPath: input.memoryPath, archivePath: input.archivePath, promotion, turnZeroPath: turnZero.path,
    emotionDims: promotion.emotionDims, emotionPending: promotion.emotionPending,
    values: preview.valueCount, presetPending: preview.pending, memories: seeds.length, leftovers: split.leftovers.length,
    world: { nature: shape.nature, civ: shape.civ, seed: resolved.value, seedSource: resolved.source, weather: brief.weather, daypart: brief.daypart },
    pending, checks, derivedLeaves, onDiskDerived,
    idempotency: fresh.artifacts.map((artifact) => `${artifact.id}：${artifact.path}（已在 ${String(artifact.exists)}）`) };
}

/**
 * 断面自检（**只读盘重算**，不看写路径的中间变量）：任一条不过 ⇒ 抛（不静默）。
 * `C1` 口径：盘上只有**输入与状态** ⇒ 先把盘上断面喂给 `deriveSnapshotView` 现算 53 条派生，再逐条比对；
 * 另加两条写侧判据：盘上**不得**残留派生块（`slimSnapshotOf(raw).removed` 为空）、输入与状态路径**逐条在盘**。
 * `gaps`／`pending` 的期望值在**本件就地另组一份**（不与视图共用同一段拼装）⇒ 两侧模板若漂移，这条会红。
 */
export function selfcheckFirst(input: FirstInitInput, pending: readonly string[]): readonly string[] {
  const bits = migrateLegacyBits(input.bits); // 〔R01〕与写侧同一把尺：期望侧也用迁移后的位数（见 `runFirstInit` 同名注释）
  const preview = presetPreview(bits, input.gains);
  const shape = shapeOf(input.world.nature, input.world.civ);
  const resolved = resolveWorldSeed({ source: input.world.seedSource, value: input.world.seed });
  const brief = worldBriefOf({ nature: shape.nature, civ: shape.civ, seed: resolved.value, atEpochSeconds: input.atEpochSeconds, weatherWeights: shape.weatherWeights });
  const seeds = seedMemory(splitEvents(input.prose).events), emotionIds = initialEmotionIds().filter((id) => !preview.pending.includes(id));
  // 情绪维**全集**与**待定维**（从 `initialEmotionIds()`／`preview.pending` 现取，不写死条数）：
  // 原口径把「9 实＋1 待定」写死；`emo_surprise` 按所有者裁定「甲」解除 pending 之后（证据：`app/data/preset-axis.json`
  // 的 `_schema.pending`「现 2 项待定…`emo_surprise` 已…解除」；`app/reports/s1-surprise.md`）该字面量恒假。
  // 判据**不看盘也恒真**的写法已废弃：「实维数＋待定维数＝全集」只是把 `allEmotionIds` 按 `preview.pending` 切出的两半再相加，
  // 与盘上 `character.emotion` 写了什么无关（零判别力，复核点名）；改为**盘上 emotion 键集＝全集−待定集**
  // （多一维／少一维／键名漂移都会红），另加「实维皆有限数」「待定维无值」两条（后一条在无 emo 待定维时自然成立）。
  const allEmotionIds = initialEmotionIds(), emoPendingIds = allEmotionIds.filter((id) => preview.pending.includes(id));
  const raw = readSnapshotRaw(input.snapshotPath) ?? {};
  const character = dict(raw['character']), world = dict(raw['world']), preset = dict(raw['preset']);
  const emotion = dict(character['emotion']), affection = dict(character['affection']);
  const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const library = readMemoryLibrary(input.memoryPath);
  // 现算侧：盘上输入 ⇒ 视图（唯一现算出口；本件不另写算式）。
  const view: SnapshotView = deriveSnapshotView(inputsOfSnapshot(raw));
  const slim = slimSnapshotOf(raw);
  // 期望侧（**独立于视图**地算一遍：直接取 `bits`／`preview.values`／`baselineOf` 的产出）。
  const expectInit = emotionInitOfBits(bits);
  const expectResting = expectInit.base, expectAffectionBase = affectionBaseSeedOf(bits);
  const expectBaseline = baselineOf(preview.values, bits), expectDoc = expressionDocOf(expectBaseline.profile);
  const expectPending = pendingOf(expectBaseline.pending, preview.pending);
  const expectGaps = dedupe([
    ...initialEmotion(preview.values, preview.pending).gaps,
    `情绪初值（${expectInit.version}）：character.${EMOTION_RESTING_FIELD}（静息值·来源 ${String(expectInit.restingVersion)}·带内）${String(Object.keys(expectInit.base).length)} 维＋character.emotion（当前值·初始化拷贝一次·本轮 copied=${String(sameEntries(expectInit.base, numbersOf(emotion)))}）${String(Object.keys(emotion).length)} 维；待定 ${String(expectInit.pending.length)} 维不给值`,
    `感情两份值：character.${AFFECTION_BASE_FIELD}（不变）${String(Object.keys(expectAffectionBase).length)} 维＋character.affection（当前·本轮 copied=${String(sameEntries(expectAffectionBase, numbersOf(affection)))}）${String(Object.keys(affection).length)} 维`,
    `表达基线（真算）：character.expression 由 deriveExpressionBaseline 产出 5 项（驱动源＝静息侧：情绪静息值＋VAD 量＋感情基线；w_{D,k} 未载 ⇒ 等分权重，团队构造·可调）；称呼＝${expectBaseline.profile.addressForm}（${expectBaseline.addressRoute.reason}）`,
    `character.expression.句长：区间 [${String(expectBaseline.profile.sentenceLength.min)}, ${String(expectBaseline.profile.sentenceLength.max)}] **不落断面**（§二 expression 块只收数值/档名，区间无落位；宽度未载 ⇒ 两端同值）`,
    ...expectInit.gaps, ...expectBaseline.gaps, ...gapsOf(expectPending),
  ]);
  const ids = library === null ? [] : library.entries.map((entry) => entry.id);
  const birthFile = `${turnsDirOf(input).replace(/[\\/]+$/, '')}/0000.json`;
  const birth = (() => {
    try { return JSON.parse(existsSync(birthFile) ? readFileSync(birthFile, 'utf8') : 'null') as Record<string, unknown> | null; } catch { return null; }
  })();
  const diskPresetValues = view.preset.values;
  const rows: readonly (readonly [string, boolean, string])[] = [
    ['schema／at／turn', raw['schema'] === SNAPSHOT_SCHEMA && typeof raw['at'] === 'number' && raw['turn'] === 0, `${String(raw['schema'])}／${String(raw['at'])}／${String(raw['turn'])}`],
    ['classId（输入·派生唯一来源）', raw['classId'] === preview.classId, `${String(raw['classId'])}`],
    ['预设版本（与预览同源）／待定条数', preset['version'] === preview.version && list(preset['pending']).length === preview.pendingCount, `${String(preset['version'])}／待定 ${String(list(preset['pending']).length)}`],
    ['断面不含派生块（写侧停写的 11 个块）', slim.removed.length === 0, `残留 ${JSON.stringify(slim.removed)}（派生块总数 ${String(DERIVED_SNAPSHOT_BLOCKS.length)}）`],
    ['输入与状态路径逐条在盘', INPUT_STATE_PATHS.every((path) => atPath(raw, path) !== undefined), `保留 ${String(INPUT_STATE_PATHS.length)} 条；缺 ${JSON.stringify(INPUT_STATE_PATHS.filter((path) => atPath(raw, path) === undefined))}`],
    ['现算预设值＝预览（与写路径同源，26 条）', pairs(diskPresetValues) === pairs(preview.values) && Object.keys(diskPresetValues).length === preview.valueCount, `${String(Object.keys(diskPresetValues).length)} 条`],
    ['待定项无值', preview.pending.every((id) => !Object.prototype.hasOwnProperty.call(diskPresetValues, id)), preview.pending.join('／')],
    ['现算静息值＝restingOf(bits)（带内、维集不写死）', pairs(view.character.emotionResting) === pairs(expectResting) && Object.keys(view.character.emotionResting).length === Object.keys(expectResting).length && Object.keys(expectResting).length > 0,
      `${String(Object.keys(view.character.emotionResting).length)} 维`],
    ['现算感情基线＝affectionBaseOf(bits)（6 维）', pairs(view.character.affectionBase) === pairs(expectAffectionBase) && Object.keys(view.character.affectionBase).length === Object.keys(expectAffectionBase).length && Object.keys(expectAffectionBase).length > 0,
      `${String(Object.keys(view.character.affectionBase).length)} 维`],
    ['当前值落盘（character.emotion，状态·维集＝静息值）', Object.keys(emotion).length === Object.keys(expectResting).length && Object.keys(expectResting).every((id) => typeof emotion[id] === 'number' && Number.isFinite(emotion[id])),
      `${String(Object.keys(emotion).length)} 维／静息 ${String(Object.keys(expectResting).length)} 维`],
    ['当前感情落盘（character.affection，状态·6 维）', Object.keys(affection).length === Object.keys(expectAffectionBase).length && Object.keys(expectAffectionBase).every((id) => typeof affection[id] === 'number' && Number.isFinite(affection[id])),
      `${String(Object.keys(affection).length)} 维`],
    ['情绪（盘上键集＝全集−待定集，实维皆有限数、待定维无值）', JSON.stringify(Object.keys(emotion).sort()) === JSON.stringify([...emotionIds].sort()) && emotionIds.every((id) => typeof emotion[id] === 'number' && Number.isFinite(emotion[id])) && emoPendingIds.every((id) => !(id in emotion)), `实 ${String(emotionIds.length)} 维；待定 ${emoPendingIds.length === 0 ? '无' : emoPendingIds.join('／')}；全集 ${String(allEmotionIds.length)} 维（实 ${String(Object.keys(emotion).length)} 维落盘；多 ${JSON.stringify(Object.keys(emotion).filter((id) => !emotionIds.includes(id)))}／缺 ${JSON.stringify(emotionIds.filter((id) => !(id in emotion)))}）`],
    ['现算表达基线＝真算五项', pairs(view.character.expression) === pairs(expectDoc) && Object.keys(view.character.expression).length === Object.keys(expectDoc).length && Object.keys(expectDoc).length === 5,
      `${String(Object.keys(view.character.expression).length)} 项／句长区间 [${String(expectBaseline.profile.sentenceLength.min)}, ${String(expectBaseline.profile.sentenceLength.max)}]／称呼 ${expectBaseline.profile.addressForm}`],
    ['现算世界五字段（天气／时段／一行环境／描述／权重）', view.world.weather === brief.weather && view.world.daypart === brief.daypart && view.world.section === brief.section && view.world.description === shape.description && JSON.stringify(view.world.weatherWeights) === JSON.stringify(shape.weatherWeights),
      `${view.world.weather}／${view.world.daypart}／权重 ${String(view.world.weatherWeights.length)} 项`],
    ['世界静态四项（输入）', world['nature'] === shape.nature && world['civ'] === shape.civ && world['seed'] === resolved.value && world['seedSource'] === resolved.source, `${String(world['nature'])}×${String(world['civ'])}／种子 ${String(world['seed'])}／${String(world['seedSource'])}`],
    ['现算 gaps＝本件另组的期望（模板漂移即红）', JSON.stringify(view.gaps) === JSON.stringify(expectGaps), `视图 ${String(view.gaps.length)} 条／期望 ${String(expectGaps.length)} 条／差异 ${JSON.stringify(firstDiff(view.gaps, expectGaps))}`],
    ['现算 pending＝句长宽度未载＋待裁项', JSON.stringify(view.pending) === JSON.stringify(expectPending), `${String(view.pending.length)} 条`],
    ['记忆条数（唯一不可重算的那条，输入）', dict(character['memory'])['count'] === seeds.length && library !== null && library.schema === MEMORY_LIBRARY_SCHEMA && seeds.every((seed) => ids.includes(seed.id)),
      `${String(dict(character['memory'])['count'])}／本次事件 ${String(seeds.length)} 条／库里 ${String(ids.length)} 条`],
    ['出生基线 0000.json（turn=0·指纹＝盘上断面）', birth !== null && birth['turn'] === 0 && birth['snapshotFingerprint'] === createHash('sha256').update(JSON.stringify(readSnapshot(input.snapshotPath)), 'utf8').digest('hex'),
      `${birth === null ? '缺文件' : `turn=${String(birth['turn'])}／指纹 ${String(birth['snapshotFingerprint']).slice(0, 16)}`}`],
  ];
  const bad = rows.filter(([, ok]) => !ok);
  if (bad.length > 0) throw new Error(`断面自检不过（${String(bad.length)} 条）：${bad.map(([name, , detail]) => `${name}＝${detail}`).join('；')}`);
  return rows.map(([name, , detail]) => `${name}｜${detail}`);
}
