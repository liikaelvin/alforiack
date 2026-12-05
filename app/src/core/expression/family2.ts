/**
 * core/expression/family2.ts —— **第二族三套措辞（R15）**
 *
 * 出处：`team/spec-expression-family2.md`（所有者逐字定稿）＋ run R15 派单。
 * 原型件：**不改产品接线**（不进 `/turn`、不进 prompt）。
 *
 * ## 所有者裁定（逐字，照抄，不许改措辞）
 * ```
 * 「趋近是感性的，疏离是理性的。依据：心理学上感性属于驱动力，而理性属于抑制。所以这两个维度不打架。」
 * 「（稍微有点，有点，很……）想靠近，（但是）理性告诉你（也许应该，应该，必须）拒绝。（同时出现的时候加上但是）」
 * 「接纳这样：完全不能~，大概不能~，无所谓（静默），大概能~，完全能~，想主动~」
 * 「舒缓这样：极度紧张，有点紧张，有点矜持，（静默），放松，完全放松了」
 * 「重切。」
 * ```
 *
 * ## 四件事（本件逐条落）
 * ```
 * ① 趋近（感性·驱动）／疏离（理性·抑制）是两个维度，可同时高；「但是」只在同时出现时加
 * ② 接纳六级：完全不能接受／大概不能接受／（静默）／大概能接受／完全能接受／想主动接受
 * ③ 舒缓六级：极度紧张／有点紧张／有点矜持／（静默）／放松／完全放松了
 * ④ 第二族用**自己的档**（数据件 `cuts` 的逐维切点），**不沿用第一族九档等宽梯度**；
 *    静息判定只走第一族（`state-matrix.ts:restOf`，沿用 R13／R14）；**静息时第二族一律不报**
 * ```
 *
 * ## 数值与用词一律来自数据件
 * `app/data/expression.json` 的 `cuts`（逐维 8 个切点、样本轮数）与 `family2`（模板、逐档用词、
 * 档→级映射）。**代码里不写死任何一个切点、任何一个措辞**：缺键／形状不对 ⇒ 装载即抛（不回车到默认）。
 * spec 只定了措辞，**没定「九档 → 五个词／六个级」的映射** ⇒ 映射是团队构造·可调，落在数据件里，
 * 逐档写明，要改只改数据件。
 *
 * ## 报不报
 * ```
 * 趋近／疏离  该维档位在数据件里给了词（档2 起）就报；档1 的词是 null ⇒ 不报（这一维没有）
 * 接纳／舒缓  档 → 级（`levelByBand`）；静默级（接纳 3／舒缓 4）的措辞是 null ⇒ 不报
 * 静息        整段只走第一族（`renderMatrix` 的静息支，R14 一字未改），第二族**一句都不出**
 * 第一族没句可报、第二族有句  ⇒ 整段由第二族独占（第一族的「情绪平静」不再占位）
 * ```
 *
 * ## 三处纪律
 * - 「但是」只在**同时出现**时加：单独趋近／单独疏离都不加（新违例①／②的判据见 `family2Violations`）；
 * - 静默级**不输出**任何措辞（新违例③）；
 * - 本件不改 `state-matrix.ts` 的既有判定：它只多认一个可选入参 `silentDims`（缺省行为与 R14 逐字相同）。
 */

import { RESTING_TOL } from './state-matrix.js';
import { readFileSync } from 'node:fs';

import { EMOTION10, type Emotion10Dim } from '../emotion10.js';
import type { Band } from './band-table.js';
import { bandOfDim } from './cuts.js';
import { DIM_WORDS } from './sentence-table.js';
import { renderMatrix, type MatrixInput, type MatrixResult } from './state-matrix.js';

/** 数据件路径（读法同 `state-matrix.ts:RESTING_TOL`：相对工作区根，只读、导入期读一次）。 */
const EXPRESSION_DATA_PATH = 'app/data/expression.json';

/** 第二族接手的四维（顺序即出句顺序：趋近／疏离 → 接纳 → 舒缓）。 */
export const SECOND_FAMILY_DIMS = ['emo_approach', 'emo_distance', 'emo_acceptance', 'emo_relief'] as const;
export type SecondFamilyDim = (typeof SECOND_FAMILY_DIMS)[number];

/** 档数（9）。 */
const BAND_COUNT = 9;
/** 六级措辞的级数（6）。 */
const LEVEL_COUNT = 6;

/* ───────────────────────── 装载数据件（缺一即抛） ───────────────────────── */

interface CutsDim {
  readonly cuts: readonly number[];
  readonly method?: string;
  readonly resting?: number;
}

interface Family2WordBlock {
  readonly wordsByBand?: readonly (string | null)[];
}

interface Family2LevelBlock {
  readonly words: readonly (string | null)[];
  readonly levelByBand: readonly number[];
  readonly silentLevel: number;
}

interface LoadedData {
  readonly cuts: Readonly<Record<Emotion10Dim, readonly number[]>>;
  readonly cutMethods: Readonly<Record<Emotion10Dim, string>>;
  readonly sampleRounds: number;
  readonly temporary: boolean;
  readonly cutMethod: string;
  /** `emo_relief` 的静息锚点（`restingOf` 没给这一维；数据件给，标注了出处）。 */
  readonly reliefResting: number;
  readonly approachWords: readonly (string | null)[];
  readonly distanceWords: readonly (string | null)[];
  readonly templates: { readonly approach: string; readonly distance: string; readonly both: string };
  readonly acceptance: Family2LevelBlock;
  readonly relief: Family2LevelBlock;
}

function fail(where: string, why: string): never {
  throw new Error(`family2：${EXPRESSION_DATA_PATH} 的 ${where} ${why}（第二族的切点与措辞只许由数据件给，代码不写默认值）`);
}

/** 允许 null（＝静默／不报）的用词表。 */
function needNullableStringArray(value: unknown, where: string, length: number): readonly (string | null)[] {
  if (!Array.isArray(value) || value.length !== length) fail(where, `必须是长度 ${length} 的数组，实得 ${JSON.stringify(value) ?? 'undefined'}`);
  return value.map((v, i) => {
    if (v === null) return null;
    if (typeof v !== 'string' || v.length === 0) fail(`${where}[${i}]`, `必须是 null 或非空字符串，实得 ${JSON.stringify(v) ?? 'undefined'}`);
    return v;
  });
}

function needLevelByBand(value: unknown, where: string): readonly number[] {
  if (!Array.isArray(value) || value.length !== BAND_COUNT) fail(where, `必须是长度 ${BAND_COUNT} 的数组，实得 ${JSON.stringify(value) ?? 'undefined'}`);
  return value.map((v, i) => {
    const n = typeof v === 'number' ? v : Number.NaN;
    if (!Number.isInteger(n) || n < 1 || n > LEVEL_COUNT) fail(`${where}[${i}]`, `必须是 1..${LEVEL_COUNT} 的整数，实得 ${JSON.stringify(v) ?? 'undefined'}`);
    return n;
  });
}

function needCuts(value: unknown, where: string): readonly number[] {
  if (!Array.isArray(value) || value.length !== BAND_COUNT - 1) fail(where, `必须是长度 ${BAND_COUNT - 1} 的切点数组，实得 ${JSON.stringify(value) ?? 'undefined'}`);
  const cuts = value.map((v, i) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) fail(`${where}[${i}]`, `必须是 [0,1] 内的有限数，实得 ${JSON.stringify(v) ?? 'undefined'}`);
    return v;
  });
  for (let i = 1; i < cuts.length; i += 1) {
    if (cuts[i]! < cuts[i - 1]!) fail(where, `切点必须非递减（同值＝相邻档宽度 0，允许），实得 ${JSON.stringify(cuts)}`);
  }
  return cuts;
}

function load(): LoadedData {
  const raw: unknown = JSON.parse(readFileSync(EXPRESSION_DATA_PATH, 'utf8'));
  if (raw === null || typeof raw !== 'object') fail('根', '不是对象');
  const root = raw as Record<string, unknown>;
  const cutsBag = root.cuts;
  const f2 = root.family2;
  if (cutsBag === null || typeof cutsBag !== 'object') fail('cuts', '整段缺省');
  if (f2 === null || typeof f2 !== 'object') fail('family2', '整段缺省');

  const cutsNode = (cutsBag as Record<string, unknown>).dims;
  if (cutsNode === null || typeof cutsNode !== 'object') fail('cuts.dims', '缺省');
  const cuts: Record<Emotion10Dim, readonly number[]> = {} as Record<Emotion10Dim, readonly number[]>;
  const cutMethods: Record<Emotion10Dim, string> = {} as Record<Emotion10Dim, string>;
  for (const dim of EMOTION10) {
    const entry = (cutsNode as Record<string, unknown>)[dim];
    if (entry === null || typeof entry !== 'object') fail(`cuts.dims.${dim}`, '缺省（十维必须都有切点）');
    const e = entry as CutsDim & Record<string, unknown>;
    cuts[dim] = needCuts(e.cuts, `cuts.dims.${dim}.cuts`);
    cutMethods[dim] = typeof e.method === 'string' ? e.method : 'unknown';
  }

  const sampleRounds = (cutsBag as Record<string, unknown>).sampleRounds;
  if (typeof sampleRounds !== 'number' || !Number.isInteger(sampleRounds) || sampleRounds < 0) {
    fail('cuts.sampleRounds', `必须是 ≥0 的整数，实得 ${JSON.stringify(sampleRounds) ?? 'undefined'}`);
  }
  const temporary = (cutsBag as Record<string, unknown>).temporary === true;
  const cutMethod = typeof (cutsBag as Record<string, unknown>).method === 'string' ? ((cutsBag as Record<string, unknown>).method as string) : 'unknown';

  const restingBasis = (cutsBag as Record<string, unknown>).restingBasis;
  if (restingBasis === null || typeof restingBasis !== 'object') fail('cuts.restingBasis', '缺省（emo_relief 的静息锚点从这取）');
  const reliefResting = (restingBasis as Record<string, unknown>).emo_relief;
  if (typeof reliefResting !== 'number' || !Number.isFinite(reliefResting) || reliefResting < 0 || reliefResting > 1) {
    fail('cuts.restingBasis.emo_relief', `必须是 [0,1] 内的有限数，实得 ${JSON.stringify(reliefResting) ?? 'undefined'}`);
  }

  const f = f2 as Record<string, unknown>;
  const templatesNode = f.templates;
  if (templatesNode === null || typeof templatesNode !== 'object') fail('family2.templates', '整段缺省');
  const t = templatesNode as Record<string, unknown>;
  for (const key of ['approach', 'distance', 'both'] as const) {
    if (typeof t[key] !== 'string' || (t[key] as string).length === 0) fail(`family2.templates.${key}`, `必须是非空字符串，实得 ${JSON.stringify(t[key]) ?? 'undefined'}`);
  }

  const ap = f.approach;
  const di = f.distance;
  if (ap === null || typeof ap !== 'object') fail('family2.approach', '缺省');
  if (di === null || typeof di !== 'object') fail('family2.distance', '缺省');
  const approachWords = needNullableStringArray((ap as Family2WordBlock).wordsByBand, 'family2.approach.wordsByBand', BAND_COUNT);
  const distanceWords = needNullableStringArray((di as Family2WordBlock).wordsByBand, 'family2.distance.wordsByBand', BAND_COUNT);

  const needLevelBlock = (value: unknown, where: string): Family2LevelBlock => {
    if (value === null || typeof value !== 'object') fail(where, '缺省');
    const b = value as Record<string, unknown>;
    const words = needNullableStringArray(b.words, `${where}.words`, LEVEL_COUNT);
    const levelByBand = needLevelByBand(b.levelByBand, `${where}.levelByBand`);
    const silentLevel = b.silentLevel;
    if (typeof silentLevel !== 'number' || !Number.isInteger(silentLevel) || silentLevel < 1 || silentLevel > LEVEL_COUNT) {
      fail(`${where}.silentLevel`, `必须是 1..${LEVEL_COUNT} 的整数，实得 ${JSON.stringify(silentLevel) ?? 'undefined'}`);
    }
    if (words[silentLevel - 1] !== null) fail(`${where}.words[${silentLevel - 1}]`, '静默级的措辞必须是 null（静默级不输出）');
    return { words, levelByBand, silentLevel };
  };

  return {
    cuts,
    cutMethods,
    sampleRounds,
    temporary,
    cutMethod,
    reliefResting,
    approachWords,
    distanceWords,
    templates: { approach: t.approach as string, distance: t.distance as string, both: t.both as string },
    acceptance: needLevelBlock(f.acceptance, 'family2.acceptance'),
    relief: needLevelBlock(f.relief, 'family2.relief'),
  };
}

const DATA = load();

/** 逐维九档切点（**唯一来路**：数据件 `cuts.dims[*].cuts`）。 */
export const F2_CUTS: Readonly<Record<Emotion10Dim, readonly number[]>> = DATA.cuts;
/** 每维切法（`quantile` ＝真实分位；`temporary-resting-band` ＝临时锚定）。 */
export const F2_CUT_METHODS: Readonly<Record<Emotion10Dim, string>> = DATA.cutMethods;
/** 落切点时用的样本轮数（报告要写它）。 */
export const F2_SAMPLE_ROUNDS: number = DATA.sampleRounds;
/** 切点是否标注为临时（样本不足／无样本维）。 */
export const F2_TEMPORARY: boolean = DATA.temporary;
/** 整块切法名（`mixed-dim-quantile` 等）。 */
export const F2_CUT_METHOD: string = DATA.cutMethod;
/** `emo_relief` 的静息锚点（`restingOf` 没给这一维；数据件给，标注了出处）。 */
export const F2_RELIEF_RESTING: number = DATA.reliefResting;

/** 趋近逐档用词（下标 0–8 ＝ 档1–9；`null` ＝ 这一档不报）。 */
export const APPROACH_WORDS: readonly (string | null)[] = DATA.approachWords;
/** 疏离逐档用词（同上）。 */
export const DISTANCE_WORDS: readonly (string | null)[] = DATA.distanceWords;
/** 接纳六级措辞（下标 0–5 ＝ 第 1–6 级；`null` ＝ 静默级）。 */
export const ACCEPTANCE_WORDS: readonly (string | null)[] = DATA.acceptance.words;
/** 舒缓六级措辞（同上）。 */
export const RELIEF_WORDS: readonly (string | null)[] = DATA.relief.words;
/** 模板（`{word}`／`{approach}`／`{distance}` 占位）。 */
export const F2_TEMPLATES = DATA.templates;

/* ───────────────────────── 档位与措辞 ───────────────────────── */

/**
 * 某维某值 → 第二族的档（1–9，左闭右开，1.00 属档9）。
 * 切点可重复（样本同值并列）：值 ≥ 某切点 ⇒ 取**最高的那个同值切点**之后的档（同 `bandOf` 的走法）。
 */
export function cutBandOf(dim: Emotion10Dim, value: number): Band {
  // 〔R22〕切点只有一份（`cuts.ts` ← `app/data/expression.json` 的 `cuts.dims`）：
  // 本件原来是自己走一遍 `F2_CUTS`，与第一族的 `band-table.ts:BAND_CUTS` 各一把尺；现统一走同一处。
  return bandOfDim(dim, value);
}

/** 趋近某档的措辞（`null` ⇒ 这一档不报）。 */
export function approachWordOf(band: Band): string | null {
  return APPROACH_WORDS[band - 1] ?? null;
}

/** 疏离某档的措辞（`null` ⇒ 这一档不报）。 */
export function distanceWordOf(band: Band): string | null {
  return DISTANCE_WORDS[band - 1] ?? null;
}

/** 接纳某档 → 第几级（1–6）。 */
export function acceptanceLevelOf(band: Band): number {
  return DATA.acceptance.levelByBand[band - 1] as number;
}

/** 舒缓某档 → 第几级（1–6）。 */
export function reliefLevelOf(band: Band): number {
  return DATA.relief.levelByBand[band - 1] as number;
}

/** 接纳某档的措辞（静默级 ⇒ `''`）。 */
export function acceptanceSentenceOf(band: Band): string {
  return ACCEPTANCE_WORDS[acceptanceLevelOf(band) - 1] ?? '';
}

/** 舒缓某档的措辞（静默级 ⇒ `''`）。 */
export function reliefSentenceOf(band: Band): string {
  return RELIEF_WORDS[reliefLevelOf(band) - 1] ?? '';
}

/** 趋近句（模板来自数据件）。 */
export function approachSentenceOf(word: string): string {
  return F2_TEMPLATES.approach.replace('{word}', word);
}

/** 静息时关系段的平句（不给它，读者分不清「平静」与「漏渲染」）。 */
export const FAMILY2_REST_LINE = '你和他之间没有起伏。';

/** 疏离句（模板来自数据件；含「理性告诉你」）。 */
export function distanceSentenceOf(word: string): string {
  return F2_TEMPLATES.distance.replace('{word}', word);
}

/** 同时出现时的合句（模板来自数据件；「但是」只在这一支出现）。 */
export function bothSentenceOf(approachSentence: string, distanceSentence: string): string {
  return F2_TEMPLATES.both.replace('{approach}', approachSentence).replace('{distance}', distanceSentence);
}

/* ───────────────────────── 渲染 ───────────────────────── */

/** 第二族的一处输出（读数用；`sentence` 不带句末标点）。 */
export interface Family2Part {
  readonly kind: 'approach' | 'distance' | 'both' | 'acceptance' | 'relief';
  readonly band: Band;
  /** 该处落在第几级（六级那两族才有；趋近／疏离恒 `null`）。 */
  readonly level: number | null;
  /** 该处的措辞（不带句末标点）。 */
  readonly sentence: string;
  /** 该处的维（both 时给两维）。 */
  readonly dims: readonly Emotion10Dim[];
}

/** 渲染结果：第一族（＋舒缓）整段 ＋ 第二族那一句 ＋ 合并后的整段。 */
export interface Family2Result {
  /** 第一族（`renderMatrix`，四维已按 `silentDims` 不出句）。 */
  readonly base: MatrixResult;
  /** 第二族的各处输出（顺序：趋近／疏离 → 接纳 → 舒缓）。 */
  readonly parts: readonly Family2Part[];
  /** 「她此刻」那一列：第一族整段 ＋ 舒缓（放松那条）。 */
  readonly firstText: string;
  /** 合并后的整段（第一族＋舒缓＋第二族；报告与验收读它）。 */
  readonly paragraph: string;
  /** 「她和他之间」那一句（趋近／疏离／接纳；没有就是空串）。 */
  readonly family2Text: string;
  /** 本轮是否静息（静息判定只走第一族）。 */
  readonly resting: boolean;
  /** 第二族没报的逐条理由（读数用，不进文案）。 */
  readonly suppressed: readonly string[];
}

/** 交付方给自己传 `restingLevels` 用：九维来自 `restingOf`，`emo_relief` 由数据件补（缺维即抛在 `renderMatrix`）。 */
export function withReliefResting(restingLevels: Readonly<Partial<Record<Emotion10Dim, number>>>): Readonly<Partial<Record<Emotion10Dim, number>>> {
  const has = restingLevels.emo_relief;
  if (typeof has === 'number') return restingLevels;
  return { ...restingLevels, emo_relief: F2_RELIEF_RESTING };
}

/** 取该维本轮值（缺 ⇒ `null`；给了但不是 [0,1] 有限数 ⇒ 抛，与 `renderMatrix` 同口径）。 */
function levelOf(input: MatrixInput, dim: Emotion10Dim): number | null {
  const raw = input.levels[dim];
  if (raw === undefined) return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 1) {
    throw new Error(`family2：情绪值不合法——dim=${dim} value=${JSON.stringify(raw) ?? 'undefined'}`);
  }
  return raw;
}

/**
 * 渲染：第一族（`renderMatrix`，四维经 `silentDims` 不出句）＋ 舒缓 →「她此刻」；趋近／疏离／接纳 →「她和他之间」。
 *
 * ```
 * 静息            ⇒ 第一族静息支 ＋ 舒缓；趋近／疏离／接纳不报
 * 非静息、有关系句 ⇒ 第一族＋舒缓 之后接关系那一句
 * 非静息、无关系句 ⇒ 整段 ＝ 第一族＋舒缓
 * ```
 * 纯函数：无随机、无时钟、不写盘；数据件在导入期读一次。
 */
export function renderFamily2(input: MatrixInput): Family2Result {
  const base = renderMatrix({ ...input, silentDims: SECOND_FAMILY_DIMS });
  const parts: Family2Part[] = [];
  const suppressed: string[] = [];

  /* ③ 舒缓（六级，第 4 级静默）：R21 起归「她此刻」那一列；静息也照报 */
  const reliefValue = levelOf(input, 'emo_relief');
  let reliefPart: Family2Part | null = null;
  if (reliefValue === null) {
    suppressed.push('舒缓：本轮没给这一维');
  } else {
    const band = cutBandOf('emo_relief', reliefValue);
    const sentence = reliefSentenceOf(band);
    if (sentence === '') suppressed.push(`舒缓档${band}＝第${reliefLevelOf(band)}级（静默级：不输出）`);
    else reliefPart = { kind: 'relief', band, level: reliefLevelOf(band), sentence, dims: ['emo_relief'] };
  }
  /* 〔合并同族〕舒缓与第一族是同一段感受：用逗号并入，不再另起一句（「很高兴，也完全放松了」）。 */
  /* 〔补主语〕第一族整段是判断句，缺主语：统一补出「你」（B 的静息句已带「你」，不重复加）。 */
  const withYou = (text: string): string => (text.trim() === '' || text.trim().startsWith('你') ? text : `你${text}`);
  const firstText = withYou(reliefPart === null
    ? base.paragraph
    : `${base.paragraph.replace(/。$/u, '')}，${reliefPart.sentence}。`);

  if (base.resting) {
    suppressed.push('静息：趋近／疏离／接纳一律不报（舒缓已归「她此刻」）');
    return {
      base, parts: reliefPart === null ? [] : [reliefPart], firstText,
      /* 静息不等于「这段没有」：给一句平的关系陈述，读者才分得清「平静」与「漏渲染」。 */
      paragraph: firstText, family2Text: FAMILY2_REST_LINE, resting: true, suppressed,
    };
  }

  /* ① 趋近／疏离：两维各自按自己的档取词；都有词才用「但是」合句。
   * 〔静息带不报〕值贴着该维静息值时，它不构成「想靠近／想退开」的信息——
   * 不判这一条，静息值也会取到词（实测：distance=0.218=静息，却报「必须拒绝他」）。 */
  const nearRestingOf = (dim: 'emo_approach' | 'emo_distance' | 'emo_acceptance', value: number | null): boolean => {
    if (value === null) return true;
    const resting = input.restingLevels[dim];
    return typeof resting === 'number' && Math.abs(value - resting) <= RESTING_TOL;
  };
  const approachValue = levelOf(input, 'emo_approach');
  const distanceValue = levelOf(input, 'emo_distance');
  const approachBand = approachValue === null ? null : cutBandOf('emo_approach', approachValue);
  const distanceBand = distanceValue === null ? null : cutBandOf('emo_distance', distanceValue);
  const approachWord = approachBand === null || nearRestingOf('emo_approach', approachValue) ? null : approachWordOf(approachBand);
  const distanceWord = distanceBand === null || nearRestingOf('emo_distance', distanceValue) ? null : distanceWordOf(distanceBand);
  if (approachBand !== null && approachWord === null) suppressed.push(`趋近档${approachBand}：数据件没给词（这一档不报）`);
  if (distanceBand !== null && distanceWord === null) suppressed.push(`疏离档${distanceBand}：数据件没给词（这一档不报）`);
  if (approachWord !== null && distanceWord !== null) {
    parts.push({
      kind: 'both',
      band: approachBand as Band,
      level: null,
      sentence: bothSentenceOf(approachSentenceOf(approachWord), distanceSentenceOf(distanceWord)),
      dims: ['emo_approach', 'emo_distance'],
    });
  } else if (approachWord !== null) {
    parts.push({ kind: 'approach', band: approachBand as Band, level: null, sentence: approachSentenceOf(approachWord), dims: ['emo_approach'] });
  } else if (distanceWord !== null) {
    parts.push({ kind: 'distance', band: distanceBand as Band, level: null, sentence: distanceSentenceOf(distanceWord), dims: ['emo_distance'] });
  }

  /* ② 接纳（六级，第 3 级静默） */
  const acceptanceValue = levelOf(input, 'emo_acceptance');
  if (acceptanceValue === null) {
    suppressed.push('接纳：本轮没给这一维');
  } else {
    const band = cutBandOf('emo_acceptance', acceptanceValue);
    const sentence = nearRestingOf('emo_acceptance', acceptanceValue) ? '' : acceptanceSentenceOf(band);
    if (sentence === '' && !nearRestingOf('emo_acceptance', acceptanceValue)) suppressed.push(`接纳档${band}＝第${acceptanceLevelOf(band)}级（静默级：不输出）`);
    else parts.push({ kind: 'acceptance', band, level: acceptanceLevelOf(band), sentence, dims: ['emo_acceptance'] });
  }

  /* 〔所有者 2026-12-05〕三句之间用**换行**分句，不用句号连排（「两句换个行就清楚多了」）。 */
  const family2Text = parts.length === 0 ? '' : parts.map((p) => `${p.sentence}。`).join('\n');
  const allParts = reliefPart === null ? parts : [...parts, reliefPart];
  return { base, parts: allParts, firstText, paragraph: `${firstText}${family2Text}`, family2Text, resting: false, suppressed };
}

/* ───────────────────────── 三类新违例（判据只有这一份） ───────────────────────── */

/** 结构化违例（每类都是字符串数组；空＝该类过）。 */
export interface Family2Violations {
  /** **新①** 趋近与疏离同时出现，却没有「，但是理性告诉你」这一支（应 0）。 */
  readonly missingBut: string[];
  /** **新②** 只有一边出现，却带了「但是」（应 0）。 */
  readonly strayBut: string[];
  /** **新③** 接纳／舒缓落在静默级却出了措辞（含"（静默）／无所谓／不报"这类占位）（应 0）。 */
  readonly silentLevel: string[];
}

/** 静默级**不许**出现在输出里的字面（占位符与"无所谓"这类写法都算）。 */
export const SILENT_MARKERS: readonly string[] = Object.freeze(['静默', '无所谓', '不报', '（无）', '(无)']);

/** 「但是」的唯一形态（所有者逐字：「（趋近句），但是理性告诉你（疏离句）」）。 */
export const BOTH_MARKER = '，但是理性告诉你';

/**
 * **只看输出文字**的回判（不读 `parts`；档位从 `base.entries` 的值现算——免得实现改坏分支后自证过去）：
 * ```
 * 新① 段里同时有「想靠近」和「理性告诉你」，却没有「，但是理性告诉你」  ⇒ 违例
 * 新② 段里有「但是」，却不是"两边都在"                                    ⇒ 违例
 * 新③ 接纳／舒缓的档落在静默级，段里却出现了该族的措辞（或"静默／无所谓／不报"占位）⇒ 违例
 * ```
 * 静息时第二族本该整段不出现：若静息却出现任何第二族措辞，也算新①／②／③ 里对应那条（见下）。
 */
export function family2Violations(result: Family2Result): Family2Violations {
  const missingBut: string[] = [];
  const strayBut: string[] = [];
  const silentLevel: string[] = [];

  const text = typeof result.paragraph === 'string' ? result.paragraph : '';
  const hasApproach = text.includes('想靠近');
  const hasDistance = text.includes('理性告诉你');
  const hasBut = text.includes('但是');

  if (hasApproach && hasDistance && !text.includes(BOTH_MARKER)) {
    missingBut.push(`趋近与疏离同时出现却没有「${BOTH_MARKER}」：${text}`);
  }
  if (hasBut && !(hasApproach && hasDistance)) {
    strayBut.push(`只有一边却出现「但是」：${text}`);
  }

  /* 新③：档位从 entries 的值现算（静息时第二族整段不该出现） */
  const valueOf = (dim: Emotion10Dim): number | null => {
    const hit = result.base.entries.find((e) => e.dim === dim);
    return hit === undefined ? null : hit.value;
  };
  const families: readonly { dim: SecondFamilyDim; label: string; level: (b: Band) => number; silent: number; words: readonly (string | null)[] }[] = [
    { dim: 'emo_acceptance', label: '接纳', level: acceptanceLevelOf, silent: DATA.acceptance.silentLevel, words: ACCEPTANCE_WORDS },
    { dim: 'emo_relief', label: '舒缓', level: reliefLevelOf, silent: DATA.relief.silentLevel, words: RELIEF_WORDS },
  ];
  for (const fam of families) {
    const v = valueOf(fam.dim);
    if (v === null) continue;
    const band = cutBandOf(fam.dim, v);
    const level = fam.level(band);
    const isSilent = level === fam.silent;
    if (!isSilent) continue;
    const hitWords = fam.words.filter((w): w is string => w !== null && text.includes(w));
    const hitMarkers = SILENT_MARKERS.filter((m) => text.includes(m));
    if (hitWords.length > 0 || hitMarkers.length > 0) {
      silentLevel.push(
        `${fam.label}（值 ${v} ⇒ 档${band}＝第${level}级，静默级）却出了措辞：${[...hitWords, ...hitMarkers].join('／')}｜${text}`,
      );
    }
  }
  return { missingBut, strayBut, silentLevel };
}

/** 三个模板里的占位符都在不在（装载期自检的读数出口，报告用）。 */
export const F2_TEMPLATE_SLOTS = Object.freeze({
  approach: F2_TEMPLATES.approach.includes('{word}'),
  distance: F2_TEMPLATES.distance.includes('{word}'),
  both: F2_TEMPLATES.both.includes('{approach}') && F2_TEMPLATES.both.includes('{distance}'),
});

/** 报告里要的维名（只用 `DIM_WORDS.label`，本件不另造中文名）。 */
export function dimLabelOf(dim: Emotion10Dim): string {
  return DIM_WORDS[dim].label;
}
