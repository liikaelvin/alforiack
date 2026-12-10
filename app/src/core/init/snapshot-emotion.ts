/**
 * core/init/snapshot-emotion.ts —— 断面**两份值**（`snapshot-emotion/v2`）
 * 静息值 `character.emotionResting`＝**人格参数**（由轴给、**不变**）；当前值 `character.emotion`＝**状态**（会变）。
 * 初始化时**拷贝一次**（`copyOnce`）：此后两份各自独立，**本模块不写任何「两份相等」的等式约束**。
 * 静息值来源＝`preset-gen/v4:restingOf(bits)`（逐维 `参数min + t·(参数max−参数min)`，t 只取 0／1）⇒ **无 γ、无中段压缩**。
 * 感情同理：`character.affectionBase`（不变）／`character.affection`（当前）——`v3` 起基础值的来源＝
 * `preset-gen/v8:affectionBaseOf(bits)`（整套输入→加权组合，带 `[floor, band]` 归数据件 `affection-weights.json`），
 * 本件只搬产出＋判「不触区间端点／不越带」，**不另算、不另设带**；`affection` 仍 `copyOnce` 拷贝一次。
 * 硬口径：纯函数（无 I/O、无时间、无随机，同输入必得同输出）；**缺任一份 ⇒ 抛错**（不默认、不互推、不以 0／0.5 冒充）；
 * 待定维（`pending` 点名）**不给值**，只记名；预设值越出区间／区间倒置 ⇒ 抛错，不钳制。
 * 旧口径（`v1`「基线＝区间中点 ＋ γ·轴偏移」）**已删**：γ 即中段压缩。
 * `k3`／`F` 接线：断面静息值的**唯一**来源＝`preset-gen/v5:restingOf(bits)`（整套输入→加权组合→基础值，
 * Σ|w| 归一化不绕）⇒ **唯一入口 `emotionInitOfBits(bits)`**；`v2` 旧入口 `emotionInitOf`（逐维轴直取全区间）
 * **已删，不留兼容、不留开关**（`F` 单）。断面接收侧带内判据 `assertRestingInBand`（越界抛错、不钳制）。
 */
import { PARAM_RANGE_BANDS } from '../compile/param-ranges.js';
import { AFFECTION_BAND, AFFECTION_FLOOR, PRESET_GEN_VERSION, RESTING_BAND, affectionBaseOf, restingOf, type Pole, type Resting } from './preset-gen.js';
// 〔R44·G2〕第十维（`emo_relief`）：`restingOf` 的矩阵无该行 ⇒ 走产品**已有的**十维静息出口——端点表 ＋ `applyPersonaEndpoints`
// （与 `adapters/init-profile.ts` 的 `/init/profile` 同一条；基座出处＝该行 `baseFallbackWhy`，不新造数）。
import { RESTING_PERSONA, RESTING_PERSONA_FILE, applyPersonaEndpoints } from './persona-endpoints.js';
import { EMOTION10 } from '../emotion10.js';

/** 本件版本（断面两份值的口径标识）。`v3`：感情基础值改由 `affectionBaseOf(bits)` 产出（不再是预设端点六维）。 */
export const SNAPSHOT_EMOTION_VERSION = 'snapshot-emotion/v3';
/** 情绪维 id 前缀（`core/id-authority.ts`：情绪层 id 一律 `emo_` ＋英文维名）；按前缀取维，不写死条数。 */
export const SNAPSHOT_EMOTION_PREFIX = 'emo_';
/** 断面 `character` 下两份值的字段名（静息值／感情基线＝不变那两份）。 */
export const EMOTION_RESTING_FIELD = 'emotionResting';
export const AFFECTION_BASE_FIELD = 'affectionBase';
/** 浮点末位容差（只吸收区间映射的舍入误差，不放宽口径）。 */
const EPS = 1e-9;
const isFiniteNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
/** 一份「不变值 ＋ 当前值」：`base`＝人格参数（不变），`current`＝状态（会变）；`copied`＝本轮是不是**拷贝一次**那一下。 */
export interface TwoValues { readonly base: Readonly<Record<string, number>>; readonly current: Readonly<Record<string, number>>; readonly copied: boolean; readonly gaps: readonly string[] }
/** 初始情绪产出：静息值（不变）／当前值（拷贝一次）／待定维（不填数）／缺项说明（逐条进断面 `gaps`）／版本。
 *  ⚠️ `emotion` 是 **`current` 的旧名别名**（`v1` 字段名），保留只为不破坏 G4 写域内的既有调用点（`cli/init-first.ts` 仍读 `.emotion`）。 */
export interface SnapshotEmotion extends TwoValues { readonly emotion: Readonly<Record<string, number>>; readonly pending: readonly string[]; readonly version: string; readonly restingVersion?: string }

/** **拷贝一次**：`base` 由轴给（不变）；`current` 断面已有 ⇒ 原样保留（**不追平**、两份各自独立），没有 ⇒ 拷一份；`base` 空／非有限数 ⇒ 抛错。 */
export function copyOnce(base: Readonly<Record<string, number>>, current?: Readonly<Record<string, number>>): TwoValues {
  const ids = Object.keys(base);
  if (ids.length === 0) throw new Error('[snapshot-emotion] 不变值（静息值／感情基线）为空：无轴依据 ⇒ 不写两份值（缺项报错，不默认）');
  for (const id of ids) if (!isFiniteNumber(base[id])) throw new Error(`[snapshot-emotion] 不变值「${id}」非有限数：${String(base[id])}`);
  const kept = current === undefined ? {} : Object.fromEntries(Object.entries(current).filter(([, value]) => isFiniteNumber(value)));
  if (Object.keys(kept).length > 0) return { base: { ...base }, current: kept, copied: false, gaps: [] };
  return { base: { ...base }, current: { ...base }, copied: true, gaps: [`当前值：初始化时从不变值**拷贝一次** ${String(ids.length)} 维（此后两份独立，不作等式约束）`] };
}

/** **缺任一份 ⇒ 抛错**（不默认、不互推、不拿一份顶另一份）。 */
export function assertTwoValues(pair: TwoValues, label: string): TwoValues {
  const lack = [
    ...(Object.keys(pair.base).length === 0 ? [`${label}的不变值（base）`] : []),
    ...(Object.keys(pair.current).length === 0 ? [`${label}的当前值（current）`] : []),
  ];
  if (lack.length > 0) throw new Error(`[snapshot-emotion] 断面两份值缺 ${lack.join('、')}（${label}）：两份值缺任一份即报错，不默认、不以一份顶另一份`);
  return pair;
}

/**
 * **文件层判据**（只认盘上 `character` 块，不看任何函数返回值）：四份值
 * `emotionResting`／`emotion`／`affectionBase`／`affection` **都得在**，且各自至少一维有限数；
 * 缺任一份 ⇒ **抛错并点名**（不默认、不补、不以一份顶另一份）。纯函数（无 I/O），由写路径在落盘后回读调用。
 * 返回逐字段维数读数（供入口打印「文件里到底有几维」）。
 */
export function assertTwoValuesInFile(character: unknown, where: string): readonly string[] {
  const block = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Record<string, unknown> : {});
  const c = block(character); const lack: string[] = []; const dims: string[] = [];
  for (const field of [EMOTION_RESTING_FIELD, 'emotion', AFFECTION_BASE_FIELD, 'affection'] as const) {
    const ids = Object.keys(block(c[field])).filter((id) => isFiniteNumber(block(c[field])[id]));
    if (ids.length === 0) lack.push(`character.${field}`);
    else dims.push(`${field}=${String(ids.length)} 维`);
  }
  if (lack.length > 0) throw new Error(`[snapshot-emotion] 断面文件缺两份值（${where}）：${lack.join('、')} 不在或非有限数（四份＝${EMOTION_RESTING_FIELD}／emotion／${AFFECTION_BASE_FIELD}／affection；缺任一份即报错，不默认）`);
  return dims;
}

/** 断面记的**静息来源版本**（`preset-gen/v5`：整套输入加权组合，Σ|w| 归一化不绕）。 */
export const SNAPSHOT_RESTING_SOURCE = PRESET_GEN_VERSION;
/** **带内判据**（断面接收侧）：静息十维必须落 `[0,r]`／有符号维 `[−r,+r]`；越界或非有限数 ⇒ 抛错（不钳制、不沿用旧值）。 */
export function assertRestingInBand(resting: Readonly<Record<string, number>>, where: string): Readonly<Record<string, number>> {
  const low = -RESTING_BAND, high = RESTING_BAND;
  for (const [id, value] of Object.entries(resting)) {
    if (!isFiniteNumber(value)) throw new Error(`[snapshot-emotion] 静息值「${id}」非有限数：${String(value)}（${where}）`);
    const band = PARAM_RANGE_BANDS.find((entry) => entry.id === id);
    const floor = band !== undefined && band.low < 0 ? low : 0;
    if (value < floor - EPS || value > high + EPS) throw new Error(`[snapshot-emotion] 静息值「${id}」=${String(value)} 越出带 [${String(floor)}, ${String(high)}]（${where}）——带内由 restingOf 的 Σ|w| 归一化保证，此处只判不钳`);
  }
  return resting;
}
/**
 * **十维静息**（`R44`·G2 根因修正）：`restingOf(bits)` 只产**九维**（`resting-weights.json` 九行、`PARAM_RANGE_BANDS` 九个 `emo_` 行），
 * 第十维 `emo_relief` 谁都算不出来 ⇒ 断面 `character.emotionResting` 少一维，而出话层把 `emo_relief` 写进
 * `character.emotion` ⇒ 下一轮读断面报「`character.emotionResting.emo_relief` 非有限数」（`core/proactive-rate.ts:81-83`）。
 *
 * **少算的是静息计算端**（不是读侧）：产品**已有的十维静息口径**在 `adapters/init-profile.ts:restingDimList()` ＋
 * `applyPersonaEndpoints(RESTING_PERSONA, …, '静息')` ——`emo_relief` 无矩阵行、无区间桶 ⇒ 基座取
 * `app/data/resting-persona.json:dims.emo_relief.baseFallback`（出处逐字在该行 `baseFallbackWhy`：
 * `parameters.json` #17 `source` 登记的「团队保底 · 待所有者裁：0.5」，**不是本单新造的数**），值域 `dimRangeOf('emo_relief')`＝[0,1]。
 * 本函数走**同一个出口、同一张表**把第十维补齐，不另写系数、不写 0、不跳过。
 *
 * 断面只存 `classId`（无 P1–P5 轴位）⇒ 端点表的**逐格位移**在这一层拿不到（`tAxes` 给空），
 * ⇒ 九维与 `restingOf` 逐位相同（下方**断言**，不是自述），第十维＝该维基座本身。位移要进来的前提是断面带上轴位，
 * 那是口径变更（本单不做，如实登记）。
 */
export function restingTenOf(bits: readonly Pole[]): { readonly resting: Readonly<Record<string, number>>; readonly gaps: readonly string[] } {
  const where = `${SNAPSHOT_RESTING_SOURCE}:restingOf(${bits.join('')})`;
  const fromResting: Resting = restingOf(bits);
  const nine = assertRestingInBand(fromResting.resting, where);
  // 同一张端点表、同一个函数（`/init/profile` 的那一条）：轴位缺 ⇒ 位移 0，九维保持基座、第十维取该行 baseFallback。
  const adjusted = applyPersonaEndpoints(RESTING_PERSONA, nine, {}, '静息');
  const drifted = Object.keys(nine).filter((id) => adjusted.values[id] !== nine[id]);
  if (drifted.length > 0) {
    throw new Error(`[snapshot-emotion] 十维静息的九维被端点位移改动了（${drifted.join('、')}）：断面没有 P1–P5 轴位 ⇒ 位移必须恒 0，不静默接受（${where}）`);
  }
  const tenth = EMOTION10.filter((id) => adjusted.values[id] === undefined);
  if (tenth.length > 0) {
    throw new Error(`[snapshot-emotion] 十维静息缺 ${tenth.join('、')}（端点表 ${RESTING_PERSONA_FILE} 没有这些维的基座／baseFallback）——缺一即抛，不默认、不跳过（${where}）`);
  }
  const rest: Record<string, number> = {};
  for (const id of EMOTION10) {
    const value = adjusted.values[id];
    if (!isFiniteNumber(value)) throw new Error(`[snapshot-emotion] 十维静息「${id}」非有限数：${String(value)}（${where}）`);
    rest[id] = value;
  }
  const tenthFromTable = EMOTION10.filter((id) => nine[id] === undefined);
  const gaps = [
    `十维静息的第 ${String(tenthFromTable.length)} 维（${tenthFromTable.join('、')}）不走 restingOf：${SNAPSHOT_RESTING_SOURCE} 的权重矩阵只有九行（${Object.keys(nine).length} 维）、区间表也无该维 ⇒ 基座取 ${RESTING_PERSONA_FILE} 该行登记的 baseFallback（出处：该行 baseFallbackWhy，逐字引自 parameters.json #17 source「团队保底 · 待所有者裁：0.5」）；值域 dimRangeOf＝[0,1]`,
    `端点表逐格位移（P1–P5 轴位）在本层不参与：断面只存 classId、不带轴位 ⇒ 九维与 restingOf 逐位相同（已断言）、第十维恒为基座；要带位移须先让断面存轴位（口径变更，未做）`,
  ];
  return { resting: Object.freeze(rest), gaps };
}

/** **断面取新静息**（k3 接线）：静息值＝**十维**（`restingTenOf`：`restingOf` 九维＋端点表第十维）；当前值＝拷贝一次。 */
export function emotionInitOfBits(bits: readonly Pole[]): SnapshotEmotion {
  const fromResting: Resting = restingOf(bits);
  const ten = restingTenOf(bits);
  const pair = copyOnce(ten.resting);
  return { ...pair, emotion: pair.current, pending: fromResting.pending, version: SNAPSHOT_EMOTION_VERSION, restingVersion: SNAPSHOT_RESTING_SOURCE,
    gaps: [...pair.gaps, `静息值来源＝${SNAPSHOT_RESTING_SOURCE}:restingOf(${bits.join('')})（整套输入加权组合，Σ|w| 归一化不绕；带 r=${String(RESTING_BAND)}）＋第十维（端点表 baseFallback）＝${String(Object.keys(pair.base).length)} 维`, ...ten.gaps] };
}

/** 感情基础值的来源版本（与静息同记 `preset-gen` 版本号；`v8` 起才有 `affectionBaseOf`）。 */
export const SNAPSHOT_AFFECTION_SOURCE = PRESET_GEN_VERSION;
/** **带内判据**（断面接收侧，感情基础值六维）：既要**落各自区间内部**（触到 `min`／`max` 就是「顶天 ⇒ 感情只能往下掉」的病根），
 *  也要落在该维的**带**里——有符号维 `[−band, +band]`、无符号维 `[low+floor·span, low+band·span]`（`band`／`floor` 取数据件 `affection-weights.json`，
 *  代码不复制数值）。越界或非有限数 ⇒ 抛错（不钳制、不沿用旧值）。 */
export function assertAffectionBaseInBand(base: Readonly<Record<string, number>>, where: string): Readonly<Record<string, number>> {
  const ids = Object.keys(base);
  if (ids.length === 0) throw new Error(`[snapshot-emotion] 感情基础值为空：无轴依据 ⇒ 不写两份值（${where}）`);
  for (const id of ids) {
    const value = base[id];
    if (!isFiniteNumber(value)) throw new Error(`[snapshot-emotion] 感情基础值「${id}」非有限数：${String(value)}（${where}）`);
    const band = PARAM_RANGE_BANDS.find((entry) => entry.id === id);
    if (band === undefined) throw new Error(`[snapshot-emotion] 感情基础值「${id}」无参数区间（PARAM_RANGE_BANDS 未载）（${where}）`);
    if (!(value > band.low && value < band.high)) throw new Error(`[snapshot-emotion] 感情基础值「${id}」=${String(value)} 触到区间端点 [${String(band.low)}, ${String(band.high)}]（顶天/贴底 ⇒ 感情只能单向漂移）（${where}）`);
    const span = band.high - band.low;
    const bandLow = band.low < 0 ? -AFFECTION_BAND : band.low + AFFECTION_FLOOR * span;
    const bandHigh = band.low < 0 ? AFFECTION_BAND : band.low + AFFECTION_BAND * span;
    if (value < bandLow - EPS || value > bandHigh + EPS) throw new Error(`[snapshot-emotion] 感情基础值「${id}」=${String(value)} 越出带 [${String(bandLow)}, ${String(bandHigh)}]（${where}）——带内由 affectionBaseOf 的 Σ|w| 归一化与「|w_m|+Σ|w_k|<1」保证，此处只判不钳`);
  }
  return base;
}

/** **断面取新感情基础值**：`preset-gen/v8:affectionBaseOf(bits)` 的产出（整套输入加权组合，带 `[floor, band]`）＋带内判据。
 *  唯一出处：`adapters/snapshot-entry.ts` 与初始化侧都只调这一处，**不各自复制映射**（否则带一变就有两份口径）。 */
export function affectionBaseSeedOf(bits: readonly Pole[]): Readonly<Record<string, number>> {
  return assertAffectionBaseInBand(affectionBaseOf(bits).base, `${SNAPSHOT_AFFECTION_SOURCE}:affectionBaseOf(${bits.join('')})`);
}
