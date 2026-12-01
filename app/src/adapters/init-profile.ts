/**
 * adapters/init-profile.ts —— **建档案页 · 人格侧写后端**（R37 ①；R40 改为产品 13 根轴）
 *
 * ## 它做什么（只接线，不新写换算）
 * 入参＝表单（**13 根产品轴** ＋ 姓名／性别／种族／创生年龄／创生时刻／身份标签／称呼标签／user／world），
 * 出参＝两份**既有产出**：
 * ```
 * 静息十维   ← preset-gen:restingOf(bits)            （基座）
 *            ← persona-endpoints:applyPersonaEndpoints(RESTING_PERSONA, 基座, P1–P5 轴位, '静息')
 * 初始感情六维 ← preset-gen:affectionBaseOf(bits)      （基座；`aff_longing` 无 main ⇒ 照实 pendingDriver）
 *            ← persona-endpoints:applyPersonaEndpoints(AFFECTION_PERSONA, 基座, P1–P5 轴位, '感情基础')
 * ```
 * 与初始化链（`core/init/runtime-params.ts:runtimeParamsOf`）**同一处算式、同一批函数**：
 * 本件不写任何换算式、不改 `core/**`、不新存任何数值。
 *
 * ## 轴清单不手抄（R40）：唯一权威＝`app/data/preset-axis.json`
 * - `classId` 的 8 位＝该件 `axes[]`（S1–S6 关系层 ＋ S7–S8 底色层）**文件顺序**，逐位一一对应；
 * - 性格层＝该件 `personalityAxes[]`（P1–P5），端点表有格的才进 `applyPersonaEndpoints`。
 * 装载期硬闸：`axes[]` 与 `personalityAxes[]` 都得是非空数组、id 非空且不重复；位数与 `bits` 不符即在
 * `restingOf`／`affectionBaseOf` 里抛（core 侧本来就有这道闸，本件不重复造）。
 *
 * ## 适配层只做「形参转换」（不改 core）
 * | 页面给的 | 既有链要的 | 转换 |
 * |---|---|---|
 * | `axes.S1…S8`（滑条 −100…+100，禁 0） | `classId` 的 8 位极性位 | 符号：>0 ⇒ `R`（轴右极），<0 ⇒ `L`（页面硬规矩①「中线不可选」⇒ 0 当场拒） |
 * | `axes.P1…P5`（滑条 −100…+100） | `applyPersonaEndpoints` 的轴位 `t∈[0,1]` | `t=(v+100)/200`（同一把尺：`(x−min)/(max−min)`） |
 *
 * ## 三条「不拿默认值顶」的落法
 * 1. **底色两维不再是外挂开关**（R40）：S7＝`emo_joy`、S8＝`emo_sadness` 已是表单滑条 ⇒ 8 位 `classId` 由表单直接给齐，
 *    感情六维不再因「缺底色」整块不出值（R37 的 `baseColor` 入参已随开关一起删除）。**静息不读这两位**：
 *    `resting-weights.json` 的列只有 6 个 `aff_*`（无 `emo_joy`／`emo_sadness`）——这是数据件的事实，不是假定。
 * 2. **S 轴的幅度不进基座**：`restingOf`／`affectionBaseOf` 的签名就是 `bits`（8 位极性串），没有连续载荷面；
 *    幅度只用来定极性位，如实写进 `gaps`（要连续载荷得改 core，本单不改）。
 * 3. **`emo_relief` 不在 `restingOf` 的九维里**（`resting-weights.json` 无该行）⇒ 基座取端点表该行登记的
 *    `baseFallback`（`app/data/resting-persona.json:dims.emo_relief.baseFallback` ＋ 同行的 `baseFallbackWhy`）。
 *    **不是本件编的数。**
 *
 * ## 每条读数都带来源（函数 ＋ 文件 ＋ 行号）
 * 行号不写死：源码在就按签名串**现查**（开发期跟随代码）；成品无源码 ⇒ 读 `app/data/source-lines.json`（`app/scripts/gen-source-lines.mjs` 现算）；两处都无 ⇒ `null` ＋ `lineWhy`，**不编行号、不 0 顶**。
 */
import { readFileSync } from 'node:fs';
import { AFFECTION_BAND, AFFECTION_FLOOR, RESTING_BAND, RESTING_FLOOR, affectionBaseOf, restingOf, type Pole } from '../core/init/preset-gen.js';
import { AFFECTION_PERSONA, PERSONALITY_AXIS_IDS, RESTING_PERSONA, applyPersonaEndpoints } from '../core/init/persona-endpoints.js';
import { PARAM_RANGE_BANDS } from '../core/compile/param-ranges.js';
import { addressFrameNotesOf, addressFrameTextsOf } from '../core/expression/address-frame.js';
import { readAddressFields } from '../core/init/address-fields.js';

/* ── 轴清单：**逐条从数据件读**（R40；页面与后端同一份权威） ── */
export const PRESET_AXIS_FILE = 'app/data/preset-axis.json';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 从数据件取一组轴 id（非空、字符串、不重复；缺即抛，不拿默认清单顶）。 */
function axisIdsOf(file: string, block: 'axes' | 'personalityAxes'): readonly string[] {
  const raw: unknown = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  if (!isRecord(raw)) throw new Error(`[init-profile] ${file} 顶层应为对象`);
  const rows = raw[block];
  if (!Array.isArray(rows) || rows.length === 0) throw new Error(`[init-profile] ${file} 的 ${block} 应为非空数组（轴清单不从代码里手抄）`);
  const ids = rows.map((row: unknown, i: number) => {
    if (!isRecord(row) || typeof row['id'] !== 'string' || row['id'] === '') throw new Error(`[init-profile] ${file}:${block}[${String(i)}].id 应为非空字符串`);
    return row['id'] as string;
  });
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length > 0) throw new Error(`[init-profile] ${file}:${block}[].id 重复：${[...new Set(dup)].join('、')}`);
  return ids;
}

/** `classId` 的位序（＝`preset-axis.json:axes[]` 的文件顺序：S1–S6 关系层、S7–S8 底色层）。 */
export const CLASS_ID_AXES: readonly string[] = axisIdsOf(PRESET_AXIS_FILE, 'axes');
/** 性格层轴 id（＝`personalityAxes[]`）；**只有端点表里有格的**才进 `applyPersonaEndpoints`，其余逐条点名。 */
export const PERSONALITY_FORM_AXES: readonly string[] = axisIdsOf(PRESET_AXIS_FILE, 'personalityAxes');
/** 表单 13 根轴的 id（顺序即报错时的点名顺序；＝8 位 `classId` 轴 ＋ 性格轴）。 */
export const PROFILE_AXIS_IDS: readonly string[] = [...CLASS_ID_AXES, ...PERSONALITY_FORM_AXES];
/** 滑条值域（页面 `input[type=range]` 的 min／max，逐字）。 */
export const AXIS_SLIDER_MIN = -100;
export const AXIS_SLIDER_MAX = 100;

/* ── 来源行号（B-42）：源码在就现查（开发期＝改代码即跟随）；源码不在就查清单；两处都无 ⇒ null＋原因，不编行号 ── */
import { functionLineOf as lookupSourceLine, type LineFields, type SourceLine } from './source-lines.js'; // 顶层 import 与位置无关：留在原处，避免挪动下文读数行号（B-42）
const PRESET_GEN_FILE = 'app/src/core/init/preset-gen.ts';
const PERSONA_FILE = 'app/src/core/init/persona-endpoints.ts';
const SELF_FILE = 'app/src/adapters/init-profile.ts';
/** 来源行号（对外仍是 `functionLineOf`）：解析在 `adapters/source-lines.ts`，本件只转一手。 */
export const functionLineOf = (file: string, needle: string): SourceLine => lookupSourceLine(file, needle);
const RESTING_OF_LINE = (): SourceLine => functionLineOf(PRESET_GEN_FILE, 'export function restingOf');
const AFFECTION_OF_LINE = (): SourceLine => functionLineOf(PRESET_GEN_FILE, 'export function affectionBaseOf');
const APPLY_PERSONA_LINE = (): SourceLine => functionLineOf(PERSONA_FILE, 'export function applyPersonaEndpoints');

/**
 * 读数里的行号三格（摊平 `SourceLine`）：
 * - `line`：行号；查不到就是 `null`（**不编行号、不拿 0 顶**）；
 * - `lineWhy`：`line === null` 时的原因（成品无源码且无清单 ⇒ 逐字「产品版无源码且无清单」）；
 * - `lineFrom`：**只有来自清单时才写** `'清单'`——开发期响应不新增任何字段（与改前逐字相同）。
 * - 修正段（`adjustLine`）同源同因：基座行号为 `null` 时只写一处 `lineWhy`，不重复编。
 */
const lineFieldsOf = (hit: SourceLine): LineFields => (hit.line === null ? { line: null, ...(hit.why === undefined ? {} : { lineWhy: hit.why }) } : { line: hit.line, ...(hit.from === '清单' ? { lineFrom: '清单' as const } : {}) });

const BITS_OF_AXES_LINE = (): SourceLine => functionLineOf(SELF_FILE, 'export function bitsOfProfileAxes');

/** 一条读数的来源（函数 ＋ 文件 ＋ 行号；「链」两段＝基座谁给、修正谁做）。行号查不到 ⇒ `null`＋`lineWhy`（B-42）。 */
export interface ReadingSource extends LineFields {
  readonly fn: string;
  readonly file: string;
  readonly adjustFn?: string;
  readonly adjustFile?: string;
  readonly adjustLine?: number | null;
}
/** 「系」的两段来源：基座（`restingOf`／`affectionBaseOf`）＋ 修正（`applyPersonaEndpoints`）各自带 file／line。 */
const RESTING_SOURCE = (): ReadingSource => ({ fn: 'restingOf(bits).resting[维]', file: PRESET_GEN_FILE, ...lineFieldsOf(RESTING_OF_LINE()), adjustFn: 'applyPersonaEndpoints(RESTING_PERSONA, 基座, P1–P5 轴位, "静息")', adjustFile: PERSONA_FILE, adjustLine: APPLY_PERSONA_LINE().line });
const AFFECTION_SOURCE = (): ReadingSource => ({ fn: 'affectionBaseOf(bits).base[维]', file: PRESET_GEN_FILE, ...lineFieldsOf(AFFECTION_OF_LINE()), adjustFn: 'applyPersonaEndpoints(AFFECTION_PERSONA, 基座, P1–P5 轴位, "感情基础")', adjustFile: PERSONA_FILE, adjustLine: APPLY_PERSONA_LINE().line });

/** 一维读数：算出来的给值，算不出来的**给 `null` ＋ 为什么**（不拿 0 顶）。 */
export interface ProfileDim {
  readonly id: string;
  readonly label: string;
  readonly value: number | null;
  readonly status: 'ok' | 'pendingDriver' | 'no-base';
  readonly why?: string;
  /** 该维的值域（**取既有区间表**：`PARAM_RANGE_BANDS`；静息无符号维取产出带 `[rMin, r]`）——页面按它归一，
   *  不自己写区间（页面只做 `(v−low)/(high−low)` 这一步画图换算，不改任何读数）。 */
  readonly range: { readonly low: number; readonly high: number };
  readonly source: ReadingSource | null;
}

/** `/init/profile` 的响应体（`ok:false` 时只有 `code`／`reason`／`required`）。 */
export interface ProfileResponse {
  readonly ok: boolean;
  readonly note: string;
  readonly profile: Record<string, unknown>;
  readonly classId: string;
  readonly resting: { readonly values: Record<string, number>; readonly dims: readonly ProfileDim[]; readonly band: { readonly floor: number; readonly band: number } };
  readonly affection: { readonly values: Record<string, number>; readonly dims: readonly ProfileDim[]; readonly band: { readonly floor: number; readonly band: number } };
  /**
   * 〔R56／R57〕称呼的入参 ＋ 当场渲出来的**三行**（v3：关系／候选＋可用别的／固定句）。
   * `fields.taIsWho` 进档案区块 `relation_anchor`；`fields.iAmWho` 进认知层（**不进档案**）。
   * `candidates` 是只存的两样（用户的名字＋「你怎么称呼TA」标签）在候选句里的原样。
   */
  readonly addressFrame: {
    readonly fields: { readonly taIsWho: readonly string[]; readonly iAmWho: string | null };
    readonly belongs: { readonly taIsWho: string; readonly iAmWho: string };
    readonly candidates: { readonly userName: string; readonly desiredAddresses: readonly string[] };
    readonly rendered: {
      readonly relation: string;
      readonly candidates: string;
      readonly fixed: string;
      readonly bands: { readonly intimacy: string; readonly emotion: string } | null;
      readonly text: string;
    };
  };
  readonly sources: Record<string, unknown>;
  readonly gaps: readonly string[];
}

/** 维度中文名（十维取 `变量列表.md §3.1` 的既有中文名；六维取感情维既有中文名）。 */
const EMO_LABELS: Readonly<Record<string, string>> = {
  emo_joy: '喜悦', emo_sadness: '悲伤', emo_acceptance: '接纳', emo_disgust: '厌恶', emo_fear: '恐惧',
  emo_anger: '愤怒', emo_surprise: '惊讶', emo_relief: '舒缓', emo_approach: '趋近', emo_distance: '疏离',
};
const AFF_LABELS: Readonly<Record<string, string>> = {
  aff_intimacy: '亲密感', aff_commitment: '承诺感', aff_trust: '信任', aff_longing: '渴望',
  aff_attach_anx: '依恋焦虑', aff_attach_avo: '依恋回避',
};
/** 十维＝`PARAM_RANGE_BANDS` 的九个 `emo_` 维 ＋ 唯一缺矩阵行的 `emo_relief`（顺序照 `parameters.json` #10–#19）。 */
export function restingDimList(): readonly string[] {
  const nine = PARAM_RANGE_BANDS.filter((band) => band.id.startsWith('emo_')).map((band) => band.id);
  const reliefAt = nine.findIndex((id) => id === 'emo_approach');
  return reliefAt < 0 ? [...nine, 'emo_relief'] : [...nine.slice(0, reliefAt), 'emo_relief', ...nine.slice(reliefAt)];
}
/** 六维＝`PARAM_RANGE_BANDS` 的六个 `aff_` 维（顺序照 `parameters.json` #1–#6）。 */
export function affectionDimList(): readonly string[] {
  return PARAM_RANGE_BANDS.filter((band) => band.id.startsWith('aff_')).map((band) => band.id);
}

/** 该维的值域：情绪维＝静息产出带 `[RESTING_FLOOR, RESTING_BAND]`（`resting-weights.json` 的 rMin／r）；
 *  其它维＝`PARAM_RANGE_BANDS` 的同名区间（`parameters.json` 编译侧同源件）。**页面只按它归一，不自己写区间。** */
export function rangeOfDim(id: string): { readonly low: number; readonly high: number } {
  if (id.startsWith('emo_')) {
    const band = PARAM_RANGE_BANDS.find((entry) => entry.id === id);
    return band === undefined ? { low: 0, high: 1 } : { low: RESTING_FLOOR, high: RESTING_BAND };
  }
  const band = PARAM_RANGE_BANDS.find((entry) => entry.id === id);
  return band === undefined ? { low: 0, high: 1 } : { low: band.low, high: band.high };
}

const isAxisValue = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= AXIS_SLIDER_MIN && value <= AXIS_SLIDER_MAX && value !== 0;

/** 坏请求（**调用方给错参数**，不是服务端故障）——路由据此回 400 ＋ 点名缺什么。 */
export class ProfileBadRequest extends Error {
  readonly code = 'profile-bad-request';
  constructor(message: string, readonly required: Readonly<Record<string, string>>) {
    super(message);
    this.name = 'ProfileBadRequest';
  }
}

/** 读 `axes`：13 根都在、都是 −100…+100 的有限数、且**不为 0**（页面硬规矩①「中线不可选」）。 */
export function readAxes(raw: unknown): Record<string, number> {
  const total = PROFILE_AXIS_IDS.length;
  if (!isRecord(raw)) throw new ProfileBadRequest(`body.axes 须为对象（键＝${PROFILE_AXIS_IDS.join('／')}）：${JSON.stringify(raw)}`, { axes: `${String(total)} 根轴：${PROFILE_AXIS_IDS.join('／')}，值 −100…+100 的有限数，且不得为 0` });
  const axes: Record<string, number> = {};
  const missing: string[] = [];
  for (const code of PROFILE_AXIS_IDS) {
    const value = raw[code];
    if (value === undefined) { missing.push(code); continue; }
    if (!isAxisValue(value)) throw new ProfileBadRequest(`body.axes.${code} 须是 −100…+100 的有限数且不为 0（读到 ${JSON.stringify(value)}）—— 页面硬规矩①「中线不可选」；后端不替它挑边`, { axes: `${code} 填一个非 0 的 −100…+100 整数` });
    axes[code] = value;
  }
  if (missing.length > 0) throw new ProfileBadRequest(`body.axes 缺 ${String(missing.length)} 根：${missing.join('／')}（${String(total)} 根缺一即拒，不按 0／中点顶）`, { axes: `缺 ${missing.join('／')}` });
  const extra = Object.keys(raw).filter((key) => !PROFILE_AXIS_IDS.includes(key));
  if (extra.length > 0) throw new ProfileBadRequest(`body.axes 含未知轴 id：${extra.join('／')}（只认 ${PROFILE_AXIS_IDS.join('／')}）`, { axes: `去掉 ${extra.join('／')}` });
  return axes;
}

/**
 * 13 根轴里的 8 根 `classId` 轴 ⇒ 8 位极性串（**适配层转换**；算式在 core 里，本件只搬形状）。
 * - 键序＝`preset-axis.json:axes[]` 的文件顺序（S1–S8），滑条 >0 ⇒ 轴右极 `R`、<0 ⇒ 左极 `L`（0 已被 `readAxes` 拒）；
 * - `S7`／`S8`（底色层 `emo_joy`／`emo_sadness`）与 S1–S6 同一把尺，**不再是外挂开关**（R40）。
 */
export function bitsOfProfileAxes(axes: Readonly<Record<string, number>>): Pole[] {
  return CLASS_ID_AXES.map((code) => {
    const value = axes[code];
    if (!isAxisValue(value)) throw new ProfileBadRequest(`body.axes.${code} 不是可用极性位（读到 ${JSON.stringify(value)}）`, { axes: code });
    return value > 0 ? 'R' : 'L';
  });
}

/** 性格层里**没有端点格**的轴（现应为空集：`resting-persona.json`／`affection-persona.json` 的 axes 与 `personalityAxes` 逐位相等）。 */
export function personaAxesWithoutCells(): readonly string[] {
  return PERSONALITY_FORM_AXES.filter((code) => !PERSONALITY_AXIS_IDS.includes(code));
}

/** P 轴滑条 ⇒ 端点表轴位 `t`（`t=(v+100)/200`，与 `(x−min)/(max−min)` 同一把尺）；只保留表里有格的轴。 */
export function personaPositionsOf(axes: Readonly<Record<string, number>>): Record<string, number> {
  const t: Record<string, number> = {};
  for (const code of PERSONALITY_FORM_AXES) {
    if (!PERSONALITY_AXIS_IDS.includes(code)) continue;
    const value = axes[code];
    if (!isAxisValue(value)) throw new ProfileBadRequest(`body.axes.${code} 不是可用轴位（读到 ${JSON.stringify(value)}）`, { axes: code });
    t[code] = (value - AXIS_SLIDER_MIN) / (AXIS_SLIDER_MAX - AXIS_SLIDER_MIN);
  }
  return t;
}

/** 身份字段的必填口径（`name`／`sex`／`ageAtBirth`／`bornAt` 必填；其余可空）。 */
function readIdentity(body: Record<string, unknown>): Record<string, unknown> {
  const text = (key: string): string => {
    const value = body[key];
    if (typeof value !== 'string' || value.trim() === '') throw new ProfileBadRequest(`body.${key} 须为非空串（读到 ${JSON.stringify(value)}）`, { [key]: '非空字符串' });
    return value.trim();
  };
  const age = body['ageAtBirth'];
  if (typeof age !== 'number' || !Number.isFinite(age) || age < 0) throw new ProfileBadRequest(`body.ageAtBirth 须为非负有限数（读到 ${JSON.stringify(age)}）`, { ageAtBirth: '创生年龄（非负有限数）' });
  const list = (key: string): readonly string[] => {
    const value = body[key];
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) throw new ProfileBadRequest(`body.${key} 须为字符串数组（读到 ${JSON.stringify(value)}）`, { [key]: '字符串数组（可空）' });
    return value as readonly string[];
  };
  return {
    name: text('name'),
    sex: text('sex'),
    race: typeof body['race'] === 'string' ? body['race'] : null,
    ageAtBirth: age,
    identityTags: list('identityTags'),
    callTags: list('callTags'),
    bornAt: text('bornAt'),
    user: isRecord(body['user']) ? body['user'] : null,
    world: isRecord(body['world']) ? body['world'] : null,
  };
}

/** 逐维把「基座 ＋ 端点修正」的产出摊成 `ProfileDim`（算不出的维**点名**，不填 0）。 */
function dimsOf(
  dims: readonly string[],
  labels: Readonly<Record<string, string>>,
  values: Readonly<Record<string, number>>,
  source: () => ReadingSource,
  missing: readonly { readonly id: string; readonly why: string }[],
): readonly ProfileDim[] {
  return dims.map((id) => {
    const why = missing.find((entry) => entry.id === id)?.why;
    const value = values[id];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return { id, label: labels[id] ?? id, value, status: 'ok' as const, range: rangeOfDim(id), source: source() };
    }
    return {
      id,
      label: labels[id] ?? id,
      value: null,
      status: why === undefined ? ('no-base' as const) : ('pendingDriver' as const),
      why: why ?? '既有产出里没有这一维（无基座、无矩阵行）⇒ 不出值；本件不按 0／中点顶',
      range: rangeOfDim(id),
      source: null,
    };
  });
}

/**
 * `/init/profile` 的全部读数：**只调既有函数**，把结果与来源摊平。
 * 入参是**已解析的请求体**（路由负责 HTTP 那层）；本函数对坏参抛 `ProfileBadRequest`。
 */
export function profileOf(raw: unknown): ProfileResponse {
  if (!isRecord(raw)) throw new ProfileBadRequest(`body 须为对象：${JSON.stringify(raw)}`, { body: `{ name, sex, ageAtBirth, bornAt, axes }` });
  const identity = readIdentity(raw);
  // 〔R56〕两栏（**都可空**）：「TA是你的什么人」进档案区；「你是TA的什么人」**不进档案**、建档时进认知层。
  // 本接口只**校验＋回交**（不落盘：落点是 `POST /init/archive`），并把「此刻会渲成什么」当场摊开。
  const addressFields = readAddressFields({ taIsWho: raw['taIsWho'], iAmWho: raw['iAmWho'] });
  const axes = readAxes(raw['axes']);
  const bits = bitsOfProfileAxes(axes);
  const classId = bits.join('');
  const personaAxes = personaPositionsOf(axes);
  const gaps: string[] = [];

  /* ① 静息：只有 6 个 aff_ 列（resting-weights.json），S7／S8 不进静息——数据件事实，照实写进 gaps。 */
  const baseResting = restingOf(bits);
  const restingAdj = applyPersonaEndpoints(RESTING_PERSONA, baseResting.resting, personaAxes, '静息');
  const restingValues: Record<string, number> = { ...restingAdj.values };
  const restingRows: ProfileDim[] = restingDimList().map((id) => {
    const value = restingAdj.values[id];
    if (typeof value === 'number' && Number.isFinite(value)) {
      return { id, label: EMO_LABELS[id] ?? id, value, status: 'ok' as const, range: rangeOfDim(id), source: RESTING_SOURCE() };
    }
    return { id, label: EMO_LABELS[id] ?? id, value: null, status: 'no-base' as const, why: '既有静息产出里没有这一维（无矩阵行、端点表也没给基座）', range: rangeOfDim(id), source: null };
  });
  for (const dim of baseResting.pending) gaps.push(`静息维「${dim}」不在 restingOf 的产出里（preset-axis.pending）`);
  gaps.push(...restingAdj.gaps);
  for (const hit of restingAdj.clamped) gaps.push(`钳制｜${hit}`);
  gaps.push(`静息＝restingOf(bits) 的 ${String(Object.keys(baseResting.resting).length)} 维 ＋ 端点表逐格系数 ⇒ ${String(Object.keys(restingAdj.values).length)} 维；`
    + '「舒缓」（emo_relief）不在 restingOf 的九维里 ⇒ 基座取 resting-persona.json 该行登记的 baseFallback（出处逐字在该行 baseFallbackWhy，由 applyPersonaEndpoints 的 gaps 带出，本件不另编数）');

  /* ② 初始感情：8 位 classId 由 13 根轴直接给齐（S7／S8 是底色层滑条）⇒ 六维照既有链算，缺基座的维照实点名。 */
  const affection = affectionBaseOf(bits);
  const affectionAdj = applyPersonaEndpoints(AFFECTION_PERSONA, affection.base, personaAxes, '感情基础');
  const affectionValues: Record<string, number> = { ...affectionAdj.values };
  const affectionDims: ProfileDim[] = [...dimsOf(affectionDimList(), AFF_LABELS, affectionAdj.values, AFFECTION_SOURCE, affection.missing)];
  for (const miss of affection.missing) gaps.push(`感情维「${miss.id}」不出值：${miss.why}`);
  gaps.push(...affectionAdj.gaps);
  for (const hit of affectionAdj.clamped) gaps.push(`钳制｜${hit}`);
  gaps.push(`初始感情＝affectionBaseOf(bits) 的 ${String(Object.keys(affection.base).length)} 维 ＋ 端点表逐格系数 ⇒ ${String(Object.keys(affectionAdj.values).length)} 维`);

  /* ③ 轴侧如实点名（幅度无载荷面／无端点格／轴方向与参数方向相反的那根） */
  gaps.push('S1–S8 的**滑条幅度**只用来定极性位（>0⇒R 右极，<0⇒L 左极）：既有 restingOf／affectionBaseOf 的签名就是 8 位 classId，没有连续载荷面 ⇒ 幅度不进基座（要连续载荷须改 core，本单不改）');
  gaps.push('底色两维（S7 emo_joy／S8 emo_sadness）已是表单滑条：8 位 classId 由 13 根轴直接给齐，感情六维不再因「缺底色」整块不出值（R37 的 baseColor 入参已删）');
  gaps.push('静息不读 S7／S8：`resting-weights.json` 的列只有 6 个 `aff_*`（无 emo_joy／emo_sadness）——这是数据件的事实（本件不另做假定校验）');
  for (const code of personaAxesWithoutCells()) gaps.push(`性格轴「${code}」在端点表（resting-persona.json／affection-persona.json）里没有格 ⇒ 不参与静息／感情读数（不编系数，照实点名）`);
  gaps.push(`性格轴进读数的部分＝P1–P5 的轴位 t（=(滑条+100)/200），只经 applyPersonaEndpoints 的逐格系数修正基座；两端表 axes＝${PERSONALITY_AXIS_IDS.join('／')}`);
  gaps.push('P2（`per_recovery`，L→max）两端与参数方向相反：端点表里 P2 整列 a=0（λ 轴不进端点表）⇒ 该轴滑条方向不影响静息／感情读数；如实登记，不改表');

  /* ④ 〔R56／R57〕两样已存的东西（用户的名字／希望她怎么称呼）＋两关系字段 ＋ 当场渲出来的那三行。
     用户的名字＝「二 你」的 `user.name`（已有用户侧字段）；希望她怎么称呼＝「你怎么称呼TA」标签（`callTags`，≤3 条，保留）。
     关系锚点＝「TA是你的什么人」（档案区）；「你是TA的什么人」不进档案，建档时写成认知层条目
     「他认为我是…」（`core/init/address-fields.ts`）。此处预览用**本接口刚算出的**感情基线与静息值
     ⇒ 情绪档必然是「很低」（当前＝静息，偏离 0）；落盘后的真轮次用断面当前值与上一次落盘的档案／认知。 */
  const previewUserName = isRecord(identity.user) && typeof identity.user['name'] === 'string' ? (identity.user['name'] as string).trim() : '';
  const previewDesired = (identity.callTags as readonly string[]).map((name: string) => name.trim()).filter((name: string) => name !== '');
  if (previewDesired.length > 3) gaps.push(`称呼候选｜「你怎么称呼TA」给了 ${String(previewDesired.length)} 条 ⇒ 预览取前 3 条（≤3 条，保留）`);
  const addressFrameInput = {
    ...(addressFields.taIsWho.length === 0 ? {} : { taIsWho: addressFields.taIsWho }),
    ...(addressFields.iAmWho === null ? {} : { iAmWho: addressFields.iAmWho }),
    ...(previewUserName === '' ? {} : { userName: previewUserName }),
    ...(previewDesired.length === 0 ? {} : { desiredAddresses: previewDesired.slice(0, 3) }),
    affection: affectionValues,
    levels: restingValues,
    restingLevels: restingValues,
  };
  const addressFrameTexts = addressFrameTextsOf(addressFrameInput);
  for (const note of addressFrameNotesOf(addressFrameInput)) gaps.push(`称呼｜${note}`);
  gaps.push('称呼｜本接口**不落盘**（落点＝`POST /init/archive`）：那里「TA是你的什么人」进档案区块 `relation_anchor`，'
    + '「你是TA的什么人」写成认知层条目（`app/runtime/cognition.json`，槽位 user，mutability=stance）；档案区块里**没有**后者（负控制）；'
    + '用户的名字／「你怎么称呼TA」标签沿用既有字段，不另存第三份');

  const sources = {
    classId: { fn: 'bitsOfProfileAxes（适配层：S1–S8 滑条符号 ⇒ 8 位极性位；位序＝preset-axis.json:axes[]）', file: SELF_FILE, ...lineFieldsOf(BITS_OF_AXES_LINE()) },    restingBase: { fn: 'restingOf(bits).resting', file: PRESET_GEN_FILE, ...lineFieldsOf(RESTING_OF_LINE()), band: { floor: RESTING_FLOOR, band: RESTING_BAND } },
    restingAdjust: { fn: 'applyPersonaEndpoints(RESTING_PERSONA, …, personaAxes, "静息")', file: PERSONA_FILE, ...lineFieldsOf(APPLY_PERSONA_LINE()), table: 'app/data/resting-persona.json', axes: PERSONALITY_AXIS_IDS },
    affectionBase: { fn: 'affectionBaseOf(bits).base', file: PRESET_GEN_FILE, ...lineFieldsOf(AFFECTION_OF_LINE()), band: { floor: AFFECTION_FLOOR, band: AFFECTION_BAND } },
    affectionAdjust: { fn: 'applyPersonaEndpoints(AFFECTION_PERSONA, …, personaAxes, "感情基础")', file: PERSONA_FILE, ...lineFieldsOf(APPLY_PERSONA_LINE()), table: 'app/data/affection-persona.json', axes: PERSONALITY_AXIS_IDS },
    personaPositions: { fn: 'personaPositionsOf（t=(滑条+100)/200，与 (x−min)/(max−min) 同一把尺）', file: SELF_FILE, ...lineFieldsOf(functionLineOf(SELF_FILE, 'export function personaPositionsOf')) },
    axisList: { fn: 'axisIdsOf（classId 位序＝axes[]；性格＝personalityAxes[]）', file: SELF_FILE, ...lineFieldsOf(functionLineOf(SELF_FILE, 'function axisIdsOf')), dataFile: PRESET_AXIS_FILE },
    perDim: { resting: Object.fromEntries(restingRows.map((row) => [row.id, row.source])), affection: Object.fromEntries(affectionDims.map((row) => [row.id, row.source])) },
  };

  return {
    ok: true,
    note: `R40：人格侧写＝13 根产品轴（${PROFILE_AXIS_IDS.join('／')}）→ 8 位 classId → restingOf／affectionBaseOf → 端点表逐格系数；本接口只接线，不新写换算、不落盘`,
    profile: { ...identity, axes, classId, personaAxes, addressFields },
    classId,
    resting: { values: restingValues, dims: restingRows, band: { floor: RESTING_FLOOR, band: RESTING_BAND } },
    affection: { values: affectionValues, dims: affectionDims, band: { floor: AFFECTION_FLOOR, band: AFFECTION_BAND } },
    addressFrame: {
      fields: addressFields,
      belongs: { taIsWho: '档案（区块 relation_anchor）', iAmWho: '认知层（条目「他认为我是…」；不进档案、不进心云、不进桩）' },
      candidates: { userName: previewUserName, desiredAddresses: previewDesired.slice(0, 3) },
      rendered: addressFrameTexts,
    },
    sources,
    gaps,
  };
}
