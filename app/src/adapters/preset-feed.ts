/**
 * adapters/preset-feed.ts —— **消费侧唯一取数口：从断面读**（`team/AXIS-usage.md` §1-4／§0.5 屏 5；`team/spec-preset-gen.md` §4）
 *
 * 硬口径 ①：断面是唯一事实源 —— 从 `snapshot.json` 读 `classId` ＋ `preset-gen/v2` 的 26 实值＋3 待定，
 * 填进 `PipelineSnapshot.emotion`；**不再「按类查 S4 表」**（`snapshot-params.ts` 的按类递参路 **已删**，X1 单）。
 * 硬口径 ③：断面缺 `classId`（老数据／初始断面）⇒ **抛错并提示重新初始化**，**不默认任何一类**。
 *
 * 本件只搬数、不算式、不造数：
 * - 静息值 ＝ **`core/init/preset-gen.ts:restingOf` 的产出**（X1 单实现；断面 `preset.values` 的 `emo_*` 是轴向端点，
 *   不是静息值，不许拿来当静息值——同一量值不得有第二套算法）；
 * - 区间 ＝ `PARAM_RANGE_BANDS`（与 `preset-gen` 取端点的**同一份**区间数据源，不另抄数字）；
 * - 衰减速率／β_emo／k ＝ 已批表（既有 `approvedValues`，不按类）。
 * ⚠️ `app/src/core/snapshot.ts` 的 `withGaps`／`ordered` 都不搬 `classId`／`preset`（本单写域外，见报告「未决」）。
 */
import { existsSync, readFileSync } from 'node:fs';
import { PARAM_RANGE_BANDS } from '../core/compile/param-ranges.js';
import { restingOf, type Pole } from '../core/init/preset-gen.js';
// `X4`（总表 `M6`）：`preset.values` 是**派生块**（`core/derive/slim.ts:DERIVED_SNAPSHOT_BLOCKS` 第一条）⇒
//   瘦身后盘上没有；读侧按现算视图补回，算式只有 `core/derive/snapshot-view.ts`（写侧 promote 写的就是同一个 `presetOf`）。
import { deriveSnapshotView } from '../core/derive/snapshot-view.js';
import { inputsOfSnapshot } from '../core/derive/slim.js';
import { DRAFT_PRESET_VERSION, PRESET_PENDING_COUNT, PRESET_VALUE_COUNT } from './draft-store.js';
import { APPROVED_STAGE3_FILE, approvedValues, EMO_PREFIX, EMO_SLOT_COUNT, type FeedParams } from './snapshot-params.js';

/** 断面里承载预设的两个顶层键（`adapters/draft-store.ts:promoted` 写入的那两个）。 */
export const CLASS_ID_FIELD = 'classId';
export const PRESET_FIELD = 'preset';
const reinitHint = '请重新初始化：七屏 1–4 写草稿 → 「确认」一次原子提升为 snapshot.json（`adapters/draft-store.ts`）';
/** 缺 `classId` 的统一口径：**报错＋提示重新初始化**，不默认某一类。 */
export const classIdMissing = (file: string, why: string): string => `断面缺 ${CLASS_ID_FIELD}（${file}：${why}）：不默认任何一类；${reinitHint}`;
/**
 * `w4`：缺 `classId` 的**错误细分码**——错误对象带 `code`，服务边界（`local-service.ts` 的 `refusalCodeOf`）
 * 就会把它原样写进既有信封 `{code, reason}`（否则只能回退 `handler-failed`，下游分不出「要重新初始化」）。
 */
export const PRESET_CLASSID_MISSING_CODE = 'preset-classId-missing';
/** `w4`：把「缺 `classId`」做成**带码**的错误（文案不变，仍是「缺什么＋怎么补」）。 */
export const classIdError = (file: string, why: string): Error => {
  const error = new Error(classIdMissing(file, why));
  (error as Error & { code?: string }).code = PRESET_CLASSID_MISSING_CODE;
  return error;
};
/** `w4` 分岔（`team/AXIS-usage.md` §1-4）：断面有没有 `classId` ⇒ `ready`／`needs-init`，**不抛**。 */
export type PresetGate =
  | { readonly ready: true; readonly preset: SnapshotPreset }
  | { readonly ready: false; readonly code: string; readonly reason: string; readonly action: string };
/** 入口分岔：有 `classId` ⇒ 直接进对话；没有 ⇒ 交给调用方走初始化（**不默认某类**，本函数不抛）。 */
export function presetGate(file: string): PresetGate {
  try { return { ready: true, preset: readSnapshotPreset(file) }; }
  catch (error) {
    const code = (error as { code?: unknown }).code;
    return {
      ready: false,
      code: typeof code === 'string' && code !== '' ? code : 'preset-unreadable',
      reason: error instanceof Error ? error.message : String(error),
      action: reinitHint,
    };
  }
}

/** 断面里那一段预设（spec §4 的四件）。 */
export interface SnapshotPreset {
  readonly classId: string; readonly version: string;
  readonly values: Readonly<Record<string, number | string>>; readonly pending: readonly string[];
}
/** 情绪段递参结果：`FeedParams` 同形 ＋ 断面读到的预设身份（供入口打印／回执）。 */
export interface PresetFeed extends FeedParams {
  readonly classId: string; readonly version: string; readonly pending: readonly string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const RANGES: ReadonlyMap<string, { readonly low: number; readonly high: number }> =
  new Map(PARAM_RANGE_BANDS.map((band) => [band.id, { low: band.low, high: band.high }]));

/** 断面文件（原始 JSON）→ `{classId, preset}`：缺 `classId` ⇒ 抛；版本／条数不符 ⇒ 抛（不半信半疑地用）。 */
export function readSnapshotPreset(file: string): SnapshotPreset {
  if (!existsSync(file)) throw classIdError(file, '断面文件不存在＝初始断面');
  let raw: unknown;
  try { raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')); }
  catch (error) { throw new Error(`断面读到坏 JSON（${file}）：${(error as Error).message}`); }
  if (!isObj(raw)) throw new Error(`断面不是 JSON 对象（${file}）`);
  const classId = raw[CLASS_ID_FIELD];
  if (typeof classId !== 'string' || classId === '') throw classIdError(file, classId === undefined ? '老数据无该字段' : `值不可用：${String(classId)}`);
  const preset = raw[PRESET_FIELD];
  if (!isObj(preset)) throw new Error(`断面缺 ${PRESET_FIELD}（${file}）：${reinitHint}`);
  const version = preset['version'], valuesRaw = preset['values'], pending = preset['pending'];
  if (version !== DRAFT_PRESET_VERSION) throw new Error(`断面 ${PRESET_FIELD}.version 不是 ${DRAFT_PRESET_VERSION}（${file}）：${String(version)}；${reinitHint}`);
  // `X4`（`M6`）：盘上有 `preset.values`（老断面）⇒ 照旧用盘上那一份；盘上没有（瘦身后按设计不落盘）⇒
  //   **按现算视图补回**（`deriveSnapshotView(...).preset.values`，与写侧 `promote` 同一个 `presetOf` 产出）。
  //   改前这里一律要求盘上有：瘦身断面会被判成「数据坏了 ⇒ 请重新初始化」（`presetGate` 折成假 `needs-init`）。
  //   视图也取不到（`classId`／世界四项／`at` 缺）⇒ 由被调出口原样抛，报错点名缺什么（不猜、不补值）。
  const values: Readonly<Record<string, number | string>> = isObj(valuesRaw)
    ? (valuesRaw as Readonly<Record<string, number | string>>)
    : (deriveSnapshotView(inputsOfSnapshot(raw)).preset.values as unknown as Readonly<Record<string, number | string>>);
  if (Object.keys(values).length !== PRESET_VALUE_COUNT) throw new Error(`断面 ${PRESET_FIELD}.values 条数 ${Object.keys(values).length} ≠ ${PRESET_VALUE_COUNT}（${file}）`);
  if (!Array.isArray(pending) || pending.length !== PRESET_PENDING_COUNT) throw new Error(`断面 ${PRESET_FIELD}.pending 不是 ${PRESET_PENDING_COUNT} 条数组（${file}）：${JSON.stringify(pending)}`);
  return { classId, version, values: values as Readonly<Record<string, number | string>>, pending: pending as readonly string[] };
}

/** 断面预设 ＋ 断面当前值 → 情绪段输入。**只搬断面已有的当前值**（缺维不拿静息顶，逐条记 `gaps`）。
 *  **静息值只有一条产出路径（X1 单实现）**：`preset-gen:restingOf(bits)`（整套输入→加权组合→带内基础值）；
 *  断面 `preset.values` 里的 `emo_*` 是**轴向端点**（`presetOf` 的产物），拿它当静息值就是同一量值的第二套算法
 *  ——那条路已删，本件不另写式子、不另存数值，只调 `restingOf`。 */
/** 保底维的区间（`parameters.json` 的 `range`；文档登记 0–1，不是本件自造）。 */
const FALLBACK_RANGES: Readonly<Record<string, readonly [number, number]>> = { emo_relief: [0, 1] };

export function presetParams(preset: SnapshotPreset, current: Readonly<Record<string, number>>, paths: { readonly approved?: string } = {}): PresetFeed {
  const gaps: string[] = []; const bounds: Record<string, readonly [number, number]> = {};
  const fromResting = restingOf(preset.classId.split('') as Pole[]);
  const resting: Record<string, number> = { ...fromResting.resting };
  /* 〔补保底〕`restingOf` 只产 9 维：第十维「舒缓」的 id／静息值文档无出处，
   * `app/data/parameters.json` #17 登记的是「团队保底 · 待所有者裁：取既有 72 格中位数 0.5」。
   * 此前这里只记 gap、不补 ⇒ 情绪系统一直少一维。现在按那条保底补上，并在 gap 里写明来源，不冒充实测值。 */
  const RESTING_FALLBACK: Readonly<Record<string, { readonly value: number; readonly why: string }>> = {
    emo_relief: { value: 0.5, why: 'parameters.json #17「团队保底 · 待所有者裁：取既有 72 格中位数 0.5」' },
  };
  for (const [id, fallback] of Object.entries(RESTING_FALLBACK)) {
    if (resting[id] !== undefined || preset.pending.includes(id)) continue;
    resting[id] = fallback.value;
    gaps.push(`情绪静息值「${id}」：restingOf 不产这一维（文档无出处）⇒ 按 ${fallback.why} 补保底 ${String(fallback.value)}；实值待所有者裁`);
  }
  for (const id of Object.keys(resting)) {
    const band = RANGES.get(id);
    if (band !== undefined) { bounds[id] = [band.low, band.high]; continue; }
    const fallbackRange = FALLBACK_RANGES[id];
    if (fallbackRange === undefined) throw new Error(`[preset-feed] 情绪「${id}」区间未载（PARAM_RANGE_BANDS 无此 id）：静息值已有、区间却没有 ⇒ 不静默丢维`);
    bounds[id] = [fallbackRange[0], fallbackRange[1]];
  }
  const pendingEmo = preset.pending.filter((id) => id.startsWith(EMO_PREFIX));
  for (const id of pendingEmo) gaps.push(`情绪「${id}」：预设待定项（断面 pending 之一）⇒ 不给值、不以 0／0.5 冒充`);
  if (Object.keys(resting).length !== EMO_SLOT_COUNT - pendingEmo.length) gaps.push(`情绪静息值：补保底后 ${String(Object.keys(resting).length)} 维 ≠ ${String(EMO_SLOT_COUNT - pendingEmo.length)}（${String(EMO_SLOT_COUNT)} 维里 ${String(pendingEmo.length)} 维待定；缺的维不补）`);
  const approved = approvedValues(paths.approved ?? APPROVED_STAGE3_FILE);
  const decayRate: Record<string, number> = {};
  for (const [id, value] of approved) if (id.startsWith('emo.decay_rate.')) decayRate[id.slice('emo.decay_rate.'.length)] = value;
  if (Object.keys(decayRate).length !== EMO_SLOT_COUNT) gaps.push(`情绪衰减速率：已批表 ${String(Object.keys(decayRate).length)} 项 ≠ ${String(EMO_SLOT_COUNT)}（缺的维不填）`);
  const beta = approved.get('inertia.beta_emo'); const gain = approved.get('inertia.push_gain_k');
  if (beta === undefined) gaps.push('位移刚度 β_emo：已批表无 `inertia.beta_emo`（不补默认）');
  if (gain === undefined) gaps.push('位移增益 k：已批表无 `inertia.push_gain_k`（不补默认）');
  const missingCurrent = Object.keys(resting).filter((id) => typeof current[id] !== 'number');
  if (missingCurrent.length > 0) gaps.push(`断面 character.emotion 缺维：${missingCurrent.join('／')}（断面现 ${String(Object.keys(current).length)} 维；不拿静息值顶）`);
  const emotions = Object.keys(resting).filter((id) => typeof current[id] === 'number');
  // 段 7 感情：`affection.resting` **不由本件给**——口径 2 是「入口从断面 `character.affectionBase` 取六维 `aff_*`」
  // （`snapshot-entry.ts:snapshotBlocks`）。本件的值都是 `emo_*` 十维，喂进段 7 只会被点名缺项（不拿情绪维顶）。
  const identity = { classId: preset.classId, version: preset.version, pending: preset.pending, gaps };
  if (beta === undefined || gain === undefined || emotions.length === 0 || Object.keys(decayRate).length === 0) return identity;
  const currentFilled = Object.fromEntries(emotions.map((id) => [id, current[id] as number]));
  return { ...identity, emotion: { current: currentFilled, resting, bounds, decayRate, beta, gain } };
}
