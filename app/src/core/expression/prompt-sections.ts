/**
 * core/expression/prompt-sections.ts —— **表达层两段的拼装口**（run R18「把表达层接进回复提示词」）
 *
 * ## 干什么
 * 渲染器两件（`state-matrix.ts:renderMatrix` ＝第一族、`family2.ts:renderFamily2` ＝第二族＋第一族合成）都已经是
 * 纯函数、都**不进产品接线**（各件文件头写着「原型件／不改产品接线」）。本件是**唯一**把它们拼成
 * 「回复提示词里的那两段」的地方：
 *
 * ```
 * 她此刻
 * <第一族整段>
 *
 * 她和他之间
 * <第二族那一句>          ← 静息时这一整块不出现
 * ```
 *
 * 段名逐字取自 `team/spec-expression-final.md` §二（「第一段 · 她此刻」「第二段 · 她和他之间」）。
 * 本件**不产一个字的文案**：句子全部来自渲染器（＝`expression.json`＋两张文案表）。
 *
 * ## 入参出处（谁给、缺了怎么办）
 * ```
 * levels          必填：十维当前值（`s6.levels` ＋ 当轮 `instantSurprise`，由调用方给）
 * restingLevels   必填：十维静息值（`restingOf` 那一份；缺 `emo_relief` 由 `withReliefResting` 按数据件补）
 * prevLevels      可选：上轮十维（缺 ⇒ 渲染器按「首轮」处理，一律涌动版，不许说「还是」）
 * deltas          可选：本轮 Δ；**不给就由 `prevLevels` 现算**（`本轮值 − 上轮值`，即 `_tmp/r14/gen.mjs:prevOf` 的反面）
 * overridden      可选：覆盖标记（`true` ⇒ 该维即使同档也走涌动版）
 * affection       可选：感情五维（＋`aff_longing` 暂缺）。**当前渲染器不读它**——第二族的四项
 *                 （趋近／疏离／接纳／舒缓）在十维里（`emo_*`），感情的六维是它们的**上游**，不是渲染输入。
 *                 本件收下只为在缺口读数里点名它的到场／缺席，不拿它拼字。
 * ```
 *
 * ## 纪律
 * ① **提示词里不出现数字与维度名**：拼好的两段再过一遍 `assertCleanSection`（数字／`emo_`／`d_`／
 *    情绪维中文名／未替换占位 任一命中即抛）——渲染器已保证，这里是接线后的**第二道**断言。
 * ② **静息时第二段不出现**：静息判定只认渲染器（`renderMatrix` 的 `resting`），本件不自己判。
 * ③ 段名固定为「她此刻」「她和他之间」。
 * ④ **抛错不阻断回复**：本件**不 catch**（缺 `restingLevels` ⇒ 渲染器抛）；由调用方 `core/reply.ts`
 *    catch 后把该段留空、把原因记进 `expressionGap` —— 表达层出错不许让人不说话。
 *
 * 纯函数：无 I/O、无时钟、无随机；同输入逐字同输出。
 */

import { EMOTION10, type Emotion10Dim } from '../emotion10.js';
import { FORBIDDEN_DIMENSION_NAMES } from '../expression-prompt.js';
import { addressFrameNotesOf, addressFrameTextsOf, type AddressFrameRelation } from './address-frame.js';
import { FAMILY2_REST_LINE, renderFamily2, withReliefResting } from './family2.js';
import { emotionStateOf, translateEmotions, type TranslateItem } from './translate.js';

/** 第一段的段名（`team/spec-expression-final.md` §二逐字）。 */
export const FIRST_SECTION_TITLE = '当前感受';
/** 第二段的段名（同上）。 */
export const SECOND_SECTION_TITLE = '关系状态';

/** 十维取值表（缺维＝没有这一维，不补 0、不补静息值）。 */
export type LevelMap = Readonly<Partial<Record<Emotion10Dim, number>>>;

/** 拼两段要的全部输入（出处见文件头「入参出处」）。 */
export interface ExpressionSectionsInput {
  readonly levels: LevelMap;
  readonly restingLevels: LevelMap;
  readonly prevLevels?: LevelMap;
  readonly deltas?: LevelMap;
  readonly overridden?: Readonly<Partial<Record<Emotion10Dim, boolean>>>;
  /** 感情五维＋`aff_longing`（暂缺）：当前渲染器不读，只作缺口读数（见文件头）。 */
  readonly affection?: Readonly<Partial<Record<string, number>>>;
  /**
   * 〔R22〕**断面里真实存在的维**（入口从断面文件取）。给了 ⇒ 只渲染这些维：
   * `levels` 里多出来的键（典型：动力学占位的 `emo_relief`）**不渲染**，读数里记 `skipped`。
   * 不给 ⇒ 不做过滤（老行为：`levels` 里有就渲染）。
   */
  readonly truthDims?: readonly Emotion10Dim[];
  /**
   * 〔R56〕**称呼的处境**（两栏：`taIsWho`＝档案区「TA是你的什么人」；`iAmWho`＝认知层那条里的词）。
   * 给了 ⇒ 四句描述渲进**第二段「她和他之间」**（不另开段，见 `team/spec-address-frame.md` §三）；
   * 不给 ⇒ 与改前逐字相同（这一段只有第二族那一句）。本件**不产称呼词**：只给处境。
   */
  readonly addressFrame?: AddressFrameRelation;
}

/** 拼装结果。 */
export interface ExpressionSections {
  /** 直接插进回复提示词的那一块（第二段不出现时只有第一段；第一段也没有时是空串）。 */
  readonly text: string;
  /** 第一段正文（不带段名；空串＝没有可说的话）。 */
  readonly first: string;
  /** 第二段正文（不带段名；空串＝这一段不出现）。〔R56〕含「称呼的处境」那四句（不另开段）。 */
  readonly second: string;
  /**
   * 〔所有者 2026-12-05〕**表达建议**（该靠近还是该退开）——它决定怎么说，
   * 不是「她此刻是什么」⇒ 不进状态层，由调用方放到提示词最后、贴着用户这一句。
   */
  readonly advice: string;
  /** 本轮是否静息（渲染器判的；静息时**第二族的句子**为空——〔R56〕处境句例外，照出）。 */
  readonly resting: boolean;
  /** 拼装读数（不进提示词：静息与否、第二族哪些没报、感情到场情况）。 */
  readonly notes: readonly string[];
  /**
   * 〔R22〕**`levels` 里没有这一维**（缺键）的维：一律不渲染，读数里记 `skipped`。
   * 改前 `emo_relief` 被上游按中位数顶成 0.5 ⇒ 这里不缺键 ⇒ 提示词凭空多一句「完全放松了」。
   */
  readonly skipped: readonly Emotion10Dim[];
}

/* ───────────────────────── 纪律断言（接线后的第二道） ───────────────────────── */

/** 触发即抛的判据（与 `expression-prompt.ts:FORBIDDEN_RULES` 同口径，判据面只多不少）。 */
const FORBIDDEN: readonly (readonly [string, RegExp])[] = [
  ['维度 id（emo_）', /emo_/u],
  ['推动维 id（d_）', /d_/u],
  ['数字', /[0-9０-９]/u],
  ['未替换占位', /\{\{/u],
  ...FORBIDDEN_DIMENSION_NAMES.map((name): readonly [string, RegExp] => [`维度名「${name}」`, new RegExp(name, 'u')]),
  ['段名之外的分隔符「／」', /／/u],
];

/**
 * **两段里的每一行都过判据**：出现数字／维度 id／情绪维中文名／占位／「／」⇒ **抛**（fail-closed）。
 * 渲染器已保证过一遍；这里是接线后按派单逐条再断言一次（`_tmp/r18/digits.md` 的读数就是这个函数的输出）。
 *
 * 〔R57〕**「／」的例外**：称呼 v3 的候选句**逐字**用「／」作分隔（`他：陈默（姓名）／阿泽（昵称）`，所有者给的原文）。
 * 调用方给 `allowSolidus:true` 时跳过这一条判据（数字／维 id／维名／占位仍然照禁）。
 */
export function assertCleanSection(where: string, text: string, options: { readonly allowSolidus?: boolean } = {}): string {
  const checks = options.allowSolidus === true ? FORBIDDEN.filter(([name]) => !name.startsWith('段名之外的分隔符')) : FORBIDDEN;
  for (const line of text.split('\n')) {
    if (line === FIRST_SECTION_TITLE || line === SECOND_SECTION_TITLE || line === '') continue;
    for (const [name, pattern] of checks) {
      const hit = pattern.exec(line);
      if (hit !== null) {
        throw new Error(`expression-sections：${where} 里出现${name}（「${line}」）⇒ 这一段不能进提示词`);
      }
    }
  }
  return text;
}

/* ───────────────────────── Δ 的来路 ───────────────────────── */

/** 两位小数以下的浮点噪声不该改判冲击阈：Δ 收到 6 位小数（0.5 这类阈值的比较仍精确）。 */
function roundedDelta(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/** 不给 `deltas` 时由上一轮现算：`本轮 − 上轮`（两轮都有值的维才算，缺维不算 Δ）。 */
function deltasOf(input: ExpressionSectionsInput, levels: LevelMap): LevelMap | undefined {
  if (input.deltas !== undefined) return input.deltas;
  const prev = input.prevLevels;
  if (prev === undefined) return undefined;
  const out: Partial<Record<Emotion10Dim, number>> = {};
  let any = false;
  for (const [dim, value] of Object.entries(levels) as [Emotion10Dim, number | undefined][]) {
    const before = prev[dim];
    if (typeof value !== 'number' || typeof before !== 'number') continue;
    out[dim] = roundedDelta(value - before);
    any = true;
  }
  return any ? out : undefined;
}

/* ───────────────────────── 出口 ───────────────────────── */

/**
 * 拼「她此刻」＋「她和他之间」两段。
 *
 * - 渲染器抛（缺静息值／缺上轮数据以外的任何非法值）⇒ **本件抛**，调用方负责留空＋记 `expressionGap`；
 * - 第一段空（一个可说的维都没有）⇒ 整块空串（不写只有段名的空段）；
 * - 静息 ⇒ 只有第一段（`renderFamily2` 的 `resting` ＋ 空 `family2Text` 两条都成立才不写第二段标题）。
 */
export function expressionSectionsOf(input: ExpressionSectionsInput): ExpressionSections {
  const notes: string[] = [];
  /* 〔R22〕渲染面过滤：只渲染**断面里真实存在的维**（`truthDims`）。
     `levels`（s6 本轮值）里多出来的键——典型：动力学占位的 `emo_relief`（断面没有这一维，却按中位数占位）
     ——一律不渲染；缺键同样不渲染。两者都进 `skipped` 读数。 */
  const allowed = input.truthDims === undefined ? null : new Set<Emotion10Dim>(input.truthDims);
  const renderLevels: LevelMap = allowed === null
    ? input.levels
    : (Object.fromEntries(Object.entries(input.levels).filter(([dim]) => allowed.has(dim as Emotion10Dim))) as LevelMap);
  const skipped: Emotion10Dim[] = EMOTION10.filter((dim) => renderLevels[dim] === undefined);
  const deltas = deltasOf(input, renderLevels);
  const rendered = renderFamily2({
    levels: renderLevels,
    restingLevels: withReliefResting(input.restingLevels),
    ...(input.prevLevels === undefined ? {} : { prevLevels: input.prevLevels }),
    ...(input.overridden === undefined ? {} : { overridden: input.overridden }),
    ...(deltas === undefined ? {} : { deltas }),
  });
  /* 〔翻译层〕把渲染出来的各维句子**按组组织成一段话**（不漏：显著项全收；不多嘴：同组不重复）。
   * 翻译层没话可说（全静息/全缺）⇒ 退回渲染器的原句（静息时是平句）。 */
  const items: TranslateItem[] = [];
  for (const entry of rendered.base.entries) {
    if (entry.tracked !== true) continue;
    items.push({
      dim: entry.dim,
      sentence: entry.sentence,
      restDistance: entry.restDistance,
      band: entry.band,
      delta: typeof entry.delta === 'number' ? entry.delta : null,
    });
  }
  for (const part of rendered.parts) {
    const dim = part.dims[0];
    if (dim === undefined) continue;
    const value = renderLevels[dim];
    const resting = input.restingLevels[dim];
    if (typeof value !== 'number' || typeof resting !== 'number') continue;
    items.push({
      dim,
      sentence: part.sentence,
      restDistance: Math.abs(value - resting),
      band: part.band,
      delta: null,
    });
  }
  const emotionState = emotionStateOf(items, rendered.resting);
  const translated = translateEmotions(items, emotionState);
  const first = (translated.mood !== '' ? translated.mood : rendered.firstText).trim();
  /* 关系**状态**（接不接受眼前的相处）留在状态层；趋近／疏离（该靠近还是退开）走 `advice`。 */
  const secondRaw = translated.relationState !== '' ? translated.relationState : (rendered.resting ? rendered.family2Text : '');
  /* 称呼三行并进第二段（不另开段）；静息也照出。 */
  const second = (() => {
    const parts = [rendered.resting && secondRaw === '' ? FAMILY2_REST_LINE : secondRaw, '' ].filter((part, index) => index === 0 || part !== '');
    return parts.join('').trim();
  })();
  /* 〔R56／R57〕**称呼三行**（关系／候选＋可用别的／固定句）并进第二段——**不另开段**。
     静息时第二族不出句，但称呼三行照出：它说的是「此刻什么关系、候选有哪些、建议哪一档」，与静息判定无关。 */
  const frameText = input.addressFrame === undefined
    ? ''
    : addressFrameTextsOf({
      ...input.addressFrame,
      levels: renderLevels,
      restingLevels: input.restingLevels,
      ...(input.affection === undefined ? {} : { affection: input.affection }),
    }).text.trim();  const secondWithFrame = [second, frameText].filter((part) => part !== '').join('\n');

  notes.push(rendered.resting ? '本轮静息 ⇒ 第二族出静息平句、关系三行照旧' : '本轮非静息');
  if (input.addressFrame !== undefined) {
    notes.push(...addressFrameNotesOf({
      ...input.addressFrame,
      levels: renderLevels,
      restingLevels: input.restingLevels,
      ...(input.affection === undefined ? {} : { affection: input.affection }),
    }));
    if (rendered.resting) notes.push('本轮静息：第二族不出句，但称呼三行照出（R57：关系/候选/固定句与静息判定无关）');
  }
  /* 〔R22〕缺键／不在真值面：**一律不渲染**（渲染器 `levelOf` 返回 null ⇒ 不出句），读数里逐维记 skipped。 */
  for (const dim of skipped) notes.push(`skipped：${dim}（不在断面真值面／levels 里没有这一维 ⇒ 不渲染；不补默认值）`);
  for (const why of rendered.suppressed) notes.push(`第二族未报：${why}`);
  if (input.affection === undefined) notes.push('感情五维：未给（渲染器不读；第二族四项在十维里）');
  else notes.push(`感情五维：到场 ${String(Object.keys(input.affection).length)} 维（${Object.keys(input.affection).sort().join('／')}）——渲染器不读，只作读数`);

  if (first === '' && secondWithFrame === '') {
    notes.push('第一段没有可说的话（一个可用维都没有）⇒ 整块不出现');
    return Object.freeze({ text: '', first: '', second: '', advice: translated.relationAdvice.trim(), resting: rendered.resting, notes: Object.freeze(notes), skipped: Object.freeze(skipped) });
  }
  if (first === '') notes.push('第一段没有可说的话（一个可用维都没有）⇒ 只写第二段（〔R56〕处境句不受情绪维缺值影响）');

  const blocks: string[] = [];
  if (first !== '') blocks.push(`${FIRST_SECTION_TITLE}\n${first}`);
  if (secondWithFrame !== '') blocks.push(`${SECOND_SECTION_TITLE}\n${secondWithFrame}`);
  else if (!rendered.resting) notes.push('第二段：非静息但第二族一句都没报（四项都在静默档／中档），也没有处境句 ⇒ 只写第一段');

  const text = assertCleanSection('两段', blocks.join('\n\n'), { allowSolidus: frameText !== '' });
  return Object.freeze({ text, first, second: secondWithFrame, advice: translated.relationAdvice.trim(), resting: rendered.resting, notes: Object.freeze(notes), skipped: Object.freeze(skipped) });
}
