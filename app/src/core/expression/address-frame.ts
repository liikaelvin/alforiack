/**
 * core/expression/address-frame.ts —— **称呼 v3：只存两样，渲三行**（R57）
 *
 * 唯一依据：`team/spec-address-frame.md` §七（v3 定稿更正，所有者逐字）。本件只做一件事：
 * 把**两样已存的东西**（用户的名字／希望她怎么称呼）＋**关系两侧**渲成**三行**：
 * ```
 * 一 关系句   他是你的主人；他认为你是他的女仆。／他是你的主人。／你们还不认识。
 * 二 候选句   他：陈默（姓名）／阿泽（昵称）／大肥鱼（昵称）
 *             这些是候选，你也可以用别的；都用不上就叫"你"。
 * 三 固定句   建议采用亲密度【X】、情绪化程度【Y】下的称呼。
 * ```
 *
 * ## 只存两样（本件只读，不另建库）
 * - **用户的名字** → 已有用户侧字段（`archive.user_name`；适配层取，见 `adapters/address-frame-wire.ts`）；
 * - **希望她怎么称呼** → 已有「你怎么称呼TA」标签（≤3 条，保留；适配层从档案里取）。
 * - 每条候选**标类型**：与其用户名字**完全相同** ⇒「姓名」；其余 ⇒「昵称」
 *   （无法区分昵称/外号时统一「昵称」——所有者口径，见数据件 `candidates.note`）。
 *
 * ## 9 档名只许既有那 9 个（不新造词）
 * X＝亲密档名（`aff_intimacy` 按声明区间归一化 → 9 档），Y＝情绪档名（十维里**当前最偏离静息那一维的偏离量** → 9 档）。
 * 档名与切点**都在数据件**（`app/data/address-frame.json`：`bandNames.values` ＋ `cuts.values`），
 * 切点逐字取 `team/spec-expression-banding.md` §三（:41-49）⇒ **不新增数值**。
 *
 * ## 不做的三件（所有者已否）
 * - **不建称呼库**：没有 x/y、没有 minX、没有 requires；
 * - **不做事后越界检查**：不判「她这句叫得合不合规」；
 * - **不写封闭句式**：候选句必带「你也可以用别的」（数据件里就是这句，装载期断言）。
 *
 * ## 措辞与档位**都在数据件**
 * 本件一个字都不产：句模板／档名／切点全从数据件读，装载即校验（缺键／档名不足 9 个／固定句缺占位 ⇒ 抛）。
 * 档名另与**既有**的 `core/expression/band-table.ts:BAND_LABELS`（表达层 9 档名，只作读数用）**逐字对齐**：
 * 两处漂移 ⇒ 装载即抛（不让「称呼的档名」与「表达层的档名」各说各话）。
 *
 * 纯函数：无 I/O（除导入期读一次数据件）、无时钟、无随机；同一入参逐字同输出。
 */

import { readFileSync } from 'node:fs';

import { EMOTION10, type Emotion10Dim } from '../emotion10.js';
import { BAND_LABELS } from './band-table.js';

/** 数据件（唯一措辞与档位来源）。 */
export const ADDRESS_FRAME_FILE = 'app/data/address-frame.json';
export const ADDRESS_FRAME_SCHEMA = 'address-frame/v2';

/** 数据件装载结果（装载期已校验；出口只用这一份）。 */
export interface AddressFrameData {
  readonly cuts: readonly number[];
  readonly bandNames: readonly string[];
  readonly relation: {
    readonly both: string;
    readonly taOnly: string;
    readonly meOnly: string;
    readonly none: string;
    readonly tagJoiner: string;
    readonly maxTags: number;
  };
  readonly candidates: {
    readonly label: string;
    readonly nameTag: string;
    readonly nickTag: string;
    readonly item: string;
    readonly joiner: string;
    readonly caveat: string;
    readonly maxItems: number;
  };
  readonly fixed: string;
  readonly intimacy: {
    readonly dim: string;
    readonly range: readonly [number, number];
    readonly weightsNote: string;
  };
  readonly emotion: { readonly deviationOf: string };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
function fail(where: string, why: string): never {
  throw new Error(`address-frame：${ADDRESS_FRAME_FILE} 的 ${where} ${why}（措辞与档位只许由数据件给）`);
}

const needText = (bag: Record<string, unknown>, key: string, where: string): string => {
  const value = bag[key];
  if (typeof value !== 'string' || value.trim() === '') fail(`${where}.${key}`, `必须是非空字符串，实得 ${JSON.stringify(value) ?? 'undefined'}`);
  return value;
};

function load(): AddressFrameData {
  const raw: unknown = JSON.parse(readFileSync(ADDRESS_FRAME_FILE, 'utf8').replace(/^\uFEFF/u, ''));
  if (!isRecord(raw)) fail('根', '不是对象');
  if (raw['schema'] !== ADDRESS_FRAME_SCHEMA) fail('schema', `不是 ${ADDRESS_FRAME_SCHEMA}（实得 ${JSON.stringify(raw['schema']) ?? 'undefined'}）`);

  const cutsBag = raw['cuts'];
  if (!isRecord(cutsBag)) fail('cuts', '整段缺省');
  const values = cutsBag['values'];
  if (!Array.isArray(values) || values.length !== 8) fail('cuts.values', `必须是长度 8 的切点数组（9 档 ⇒ 8 个切点），实得 ${JSON.stringify(values) ?? 'undefined'}`);
  const cuts = (values as unknown[]).map((value: unknown, index: number) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) fail(`cuts.values[${String(index)}]`, `必须是 [0,1] 内的有限数，实得 ${JSON.stringify(value) ?? 'undefined'}`);
    return value;
  });
  for (let i = 1; i < cuts.length; i += 1) if ((cuts[i] as number) < (cuts[i - 1] as number)) fail('cuts.values', `必须非递减，实得 ${JSON.stringify(cuts)}`);

  /* 9 档名：**恰好 9 个、非空、不重复**；固定句只许填这 9 个（不是新造词）。 */
  const bandBag = raw['bandNames'];
  if (!isRecord(bandBag)) fail('bandNames', '整段缺省');
  const bandRaw = bandBag['values'];
  if (!Array.isArray(bandRaw) || bandRaw.length !== 9) fail('bandNames.values', `必须是长度 9 的档名数组（严格用既有 9 档），实得 ${JSON.stringify(bandRaw) ?? 'undefined'}`);
  const bandNames = (bandRaw as unknown[]).map((value: unknown, index: number) => {
    if (typeof value !== 'string' || value.trim() === '') fail(`bandNames.values[${String(index)}]`, `必须是非空字符串，实得 ${JSON.stringify(value) ?? 'undefined'}`);
    return value;
  });
  if (new Set(bandNames).size !== bandNames.length) fail('bandNames.values', `不许有重复档名，实得 ${JSON.stringify(bandNames)}`);
  /* 与表达层既有的 9 档名逐字对齐（同一套档位，不许两处各说各话）。 */
  const existing = Object.values(BAND_LABELS);
  if (bandNames.length !== existing.length || bandNames.some((name, index) => name !== existing[index])) {
    fail('bandNames.values', `必须与 core/expression/band-table.ts:BAND_LABELS 逐字相同（既有 9 档名），实得 ${JSON.stringify(bandNames)}，既有 ${JSON.stringify(existing)}`);
  }

  const relation = raw['relation'];
  if (!isRecord(relation)) fail('relation', '整段缺省');
  const maxTags = relation['maxTags'];
  if (typeof maxTags !== 'number' || !Number.isInteger(maxTags) || maxTags < 1) fail('relation.maxTags', `必须是正整数，实得 ${JSON.stringify(maxTags) ?? 'undefined'}`);

  const candidates = raw['candidates'];
  if (!isRecord(candidates)) fail('candidates', '整段缺省');
  const maxItems = candidates['maxItems'];
  if (typeof maxItems !== 'number' || !Number.isInteger(maxItems) || maxItems < 1) fail('candidates.maxItems', `必须是正整数，实得 ${JSON.stringify(maxItems) ?? 'undefined'}`);
  const item = needText(candidates, 'item', 'candidates');
  if (!item.includes('{name}') || !item.includes('{tag}')) fail('candidates.item', `必须同时含 {name} 与 {tag} 占位，实得 ${JSON.stringify(item)}`);
  const caveat = needText(candidates, 'caveat', 'candidates');
  /* 所有者逐字：候选句必须带「你也可以用别的」（禁止封闭句式）。装载期就断言，不让它悄悄丢。 */
  if (!caveat.includes('你也可以用别的')) fail('candidates.caveat', `必须含「你也可以用别的」（所有者逐字：告诉模型这些是候选可以用别的），实得 ${JSON.stringify(caveat)}`);

  const fixed = needText(raw, 'fixed', '根');
  if (!fixed.includes('【{X}】') || !fixed.includes('【{Y}】')) fail('fixed', `固定句必须含【{X}】【{Y}】两个占位，实得 ${JSON.stringify(fixed)}`);

  const intimacy = raw['intimacy'];
  if (!isRecord(intimacy)) fail('intimacy', '整段缺省');
  const range = intimacy['range'];
  if (!Array.isArray(range) || range.length !== 2 || range.some((bound) => typeof bound !== 'number' || !Number.isFinite(bound)) || (range[0] as number) >= (range[1] as number)) {
    fail('intimacy.range', `必须是长度 2 的递增有限数对（该维的声明区间），实得 ${JSON.stringify(range) ?? 'undefined'}`);
  }
  const emotion = raw['emotion'];
  if (!isRecord(emotion)) fail('emotion', '整段缺省');

  return Object.freeze({
    cuts: Object.freeze(cuts),
    bandNames: Object.freeze(bandNames),
    relation: Object.freeze({
      both: needText(relation, 'both', 'relation'),
      taOnly: needText(relation, 'taOnly', 'relation'),
      meOnly: needText(relation, 'meOnly', 'relation'),
      none: needText(relation, 'none', 'relation'),
      tagJoiner: needText(relation, 'tagJoiner', 'relation'),
      maxTags,
    }),
    candidates: Object.freeze({
      label: needText(candidates, 'label', 'candidates'),
      nameTag: needText(candidates, 'nameTag', 'candidates'),
      nickTag: needText(candidates, 'nickTag', 'candidates'),
      item,
      joiner: needText(candidates, 'joiner', 'candidates'),
      caveat,
      maxItems,
    }),
    fixed,
    intimacy: Object.freeze({
      dim: needText(intimacy, 'dim', 'intimacy'),
      range: Object.freeze([range[0] as number, range[1] as number]) as readonly [number, number],
      weightsNote: typeof intimacy['weightsNote'] === 'string' ? intimacy['weightsNote'] : '（数据件未写 weightsNote：按「只用亲密」读，加权缺权重）',
    }),
    emotion: Object.freeze({ deviationOf: needText(emotion, 'deviationOf', 'emotion') }),
  });
}

/** 装载一次（导入期，只读）。 */
export const ADDRESS_FRAME: AddressFrameData = load();

/* ───────────────────────── 档位 ───────────────────────── */

/**
 * 值 → 档（1–9；左闭右开，0.85 及上为档9）。切点只有一份（数据件 `cuts.values`）。
 * 非有限数／越出 [0,1] ⇒ 抛（本件不替调用方猜档）。
 */
export function bandOfValue(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`address-frame：档位算不出——值不是有限数：${JSON.stringify(value) ?? 'undefined'}`);
  if (value < 0 || value > 1) throw new Error(`address-frame：档位算不出——值越出 [0,1]：${value}`);
  const cuts = ADDRESS_FRAME.cuts;
  for (let i = cuts.length - 1; i >= 0; i -= 1) if (value >= (cuts[i] as number)) return i + 2;
  return 1;
}

/** 档 → 档名（数据件 `bandNames.values`；只许这 9 个）。 */
export function bandNameOf(band: number): string {
  if (!Number.isInteger(band) || band < 1 || band > ADDRESS_FRAME.bandNames.length) {
    throw new Error(`address-frame：第 ${String(band)} 档没有档名（数据件只给 ${String(ADDRESS_FRAME.bandNames.length)} 个）`);
  }
  return ADDRESS_FRAME.bandNames[band - 1] as string;
}

/** 亲密档名：`aff_intimacy` 按声明区间归一化 → 9 档 → 档名。 */
export function intimacyBandNameOf(value: number): { readonly band: number; readonly name: string } {
  const [low, high] = ADDRESS_FRAME.intimacy.range;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) {
    throw new Error(`address-frame：亲密值不可用（读到 ${JSON.stringify(value) ?? 'undefined'}；声明区间 ${String(low)}–${String(high)}）`);
  }
  const band = bandOfValue((value - low) / (high - low));
  return { band, name: bandNameOf(band) };
}

/** 情绪档的输入面：当前十维 ＋ 静息十维（两侧都有的维才参与「偏离」）。 */
export interface EmotionBandReading {
  /** 1–9 的偏离档。 */
  readonly band: number;
  /** 档名（9 档名之一）。 */
  readonly name: string;
  /** 最偏离静息的那一维（**只进读数，不进提示词**）。 */
  readonly dim: Emotion10Dim;
  /** 该维的偏离量（原始数；**只进读数**）。 */
  readonly deviation: number;
}

/**
 * 情绪档名：取 **|当前值 − 静息值| 最大** 的那一维，该偏离量按同一套 9 档取档 → 档名。
 * 十维里没有任何一维两侧都有值 ⇒ 返回 `null`（调用方据此不写固定句，并在读数里点名）。
 */
export function emotionBandNameOf(
  levels: Readonly<Partial<Record<Emotion10Dim, number>>> | undefined,
  restingLevels: Readonly<Partial<Record<Emotion10Dim, number>>> | undefined,
): EmotionBandReading | null {
  if (levels === undefined || restingLevels === undefined) return null;
  let best: { dim: Emotion10Dim; deviation: number } | null = null;
  for (const dim of EMOTION10) {
    const current = levels[dim];
    const resting = restingLevels[dim];
    if (typeof current !== 'number' || !Number.isFinite(current)) continue;
    if (typeof resting !== 'number' || !Number.isFinite(resting)) continue;
    const deviation = Math.abs(current - resting);
    if (best === null || deviation > best.deviation) best = { dim, deviation };
  }
  if (best === null) return null;
  const band = bandOfValue(Math.min(1, best.deviation));
  return { band, name: bandNameOf(band), dim: best.dim, deviation: best.deviation };
}

/* ───────────────────────── 三行 ───────────────────────── */

/** 关系两侧（都可空）＋ 只存的两样（都可空）。 */
export interface AddressFrameRelation {
  /** 「TA是你的什么人」（档案区，标签式 ≤3 条）。 */
  readonly taIsWho?: readonly string[] | undefined;
  /** 「你是TA的什么人」在认知层那条里那个词（形如「女仆」；条目原文是「他认为我是女仆」）。 */
  readonly iAmWho?: string | undefined;
  /** 用户的名字（已有用户侧字段；候选里与它**完全相同**的那条标「姓名」）。 */
  readonly userName?: string | undefined;
  /** 希望她怎么称呼（已有「你怎么称呼TA」标签，≤3 条）。 */
  readonly desiredAddresses?: readonly string[] | undefined;
}

/** 渲染结果：三行（各自可能为空串：空＝这一行不出现）。 */
export interface AddressFrameTexts {
  /** 一 关系句。 */
  readonly relation: string;
  /** 二 候选句（候选串 ＋ 换行 ＋「你也可以用别的」那句；两句一字不改）。 */
  readonly candidates: string;
  /** 三 固定句（`fixed` 模板填两个 9 档名）。 */
  readonly fixed: string;
  /** 三行拼成的整段（直接并进「她和他之间」那一段；都空 ⇒ 空串）。 */
  readonly text: string;
  /** 本轮填进固定句的两个档名（没有固定句 ⇒ `null`；只进读数/断面，不进提示词的字面之外）。 */
  readonly bands: { readonly intimacy: string; readonly emotion: string } | null;
}

/** 渲染入参。 */
export interface AddressFrameInput extends AddressFrameRelation {
  readonly affection?: Readonly<Partial<Record<string, number>>> | undefined;
  readonly levels?: Readonly<Partial<Record<Emotion10Dim, number>>> | undefined;
  readonly restingLevels?: Readonly<Partial<Record<Emotion10Dim, number>>> | undefined;
}

/** 清洗一条标签：去空白、去空条；数字／`emo_`／`d_` 这类注入脏字 ⇒ 抛（提示词不许带数字与维名）。 */
function cleanTag(text: string, where: string): string {
  const trimmed = text.trim();
  if (trimmed === '') throw new Error(`address-frame：${where} 是空标签（不留空、不当没填）`);
  if (/[0-9０-９]/u.test(trimmed)) throw new Error(`address-frame：${where}「${trimmed}」里有数字 ⇒ 这一段不能进提示词（本件不替调用方改写）`);
  if (/emo_|d_/u.test(trimmed)) throw new Error(`address-frame：${where}「${trimmed}」里有维度 id ⇒ 这一段不能进提示词`);
  return trimmed;
}

/** 候选标签：与用户名字**完全相同** ⇒「姓名」；其余 ⇒「昵称」。 */
function candidateTagOf(name: string, userName: string): string {
  return userName !== '' && name === userName ? ADDRESS_FRAME.candidates.nameTag : ADDRESS_FRAME.candidates.nickTag;
}

/** 候选串：「他：陈默（姓名）／阿泽（昵称）／大肥鱼（昵称）」。 */
function candidatesLineOf(userName: string, desired: readonly string[]): { readonly line: string; readonly labels: readonly { readonly name: string; readonly tag: string }[] } {
  const data = ADDRESS_FRAME.candidates;
  const names: string[] = [];
  if (userName !== '') names.push(userName);
  for (const name of desired) if (!names.includes(name)) names.push(name);
  if (names.length > data.maxItems) {
    throw new Error(`address-frame：候选给了 ${String(names.length)} 条，上限 ${String(data.maxItems)} 条（用户名＋「你怎么称呼TA」≤3）`);
  }
  if (names.length === 0) return { line: '', labels: [] };
  const labels = names.map((name) => ({ name, tag: candidateTagOf(name, userName) }));
  const items = labels.map(({ name, tag }) => data.item.replace('{name}', name).replace('{tag}', tag)).join(data.joiner);
  return { line: `${data.label}${items}\n${data.caveat}`, labels };
}

/**
 * **渲三行**（纯函数）：
 * - 关系句：两侧都有 ⇒ `both`；单边 ⇒ 单边那句；都空 ⇒ `none`（归属与 v2 相同，spec §五）。
 * - 候选句：用户的名字＋「你怎么称呼TA」标签（各自标「姓名」／「昵称」）＋「你也可以用别的」那句；
 *   两样都空 ⇒ **这一行不出现**（不编候选、不写空「他：」）。
 * - 固定句：两个 9 档名都算得出才写（缺值 ⇒ 这一行不出现，读数点名；**不拿默认档顶**）。
 */
export function addressFrameTextsOf(input: AddressFrameInput): AddressFrameTexts {
  const data = ADDRESS_FRAME;
  const taTags = (input.taIsWho ?? []).map((tag) => cleanTag(tag, 'TA是你的什么人')).filter((tag) => tag !== '');
  if (taTags.length > data.relation.maxTags) {
    throw new Error(`address-frame：「TA是你的什么人」给了 ${String(taTags.length)} 条，上限 ${String(data.relation.maxTags)} 条（标签式 ≤3）`);
  }
  const meRaw = typeof input.iAmWho === 'string' ? input.iAmWho.trim() : '';
  const me = meRaw === '' ? '' : cleanTag(meRaw, '你是TA的什么人');
  const ta = taTags.join(data.relation.tagJoiner);

  let relation: string;
  if (ta !== '' && me !== '') relation = data.relation.both.replace('{A}', ta).replace('{B}', me);
  else if (ta !== '') relation = data.relation.taOnly.replace('{A}', ta);
  else if (me !== '') relation = data.relation.meOnly.replace('{B}', me);
  else relation = data.relation.none;

  /* 只存的那两样（用户名可空；希望称呼 ≤3 条）。 */
  const userNameRaw = typeof input.userName === 'string' ? input.userName.trim() : '';
  const userName = userNameRaw === '' ? '' : cleanTag(userNameRaw, '用户的名字');
  const desired = (input.desiredAddresses ?? []).map((name) => cleanTag(name, '希望她怎么称呼')).filter((name) => name !== '');
  if (desired.length > data.candidates.maxItems) {
    throw new Error(`address-frame：「希望她怎么称呼」给了 ${String(desired.length)} 条，上限 ${String(data.candidates.maxItems)} 条（「你怎么称呼TA」≤3 条，保留）`);
  }
  const candidates = candidatesLineOf(userName, desired).line;

  /* 固定句：两个档名都算得出才写（缺值不拿默认档顶）。 */
  let fixed = '';
  let bands: { readonly intimacy: string; readonly emotion: string } | null = null;
  const rawIntimacy = input.affection?.[data.intimacy.dim];
  const intimacy = typeof rawIntimacy === 'number' && Number.isFinite(rawIntimacy) ? intimacyBandNameOf(rawIntimacy) : null;
  const emotion = emotionBandNameOf(input.levels, input.restingLevels);
  if (intimacy !== null && emotion !== null) {
    bands = { intimacy: intimacy.name, emotion: emotion.name };
    fixed = data.fixed.replace('{X}', intimacy.name).replace('{Y}', emotion.name);
  }

  const pieces = [relation, candidates, fixed].filter((piece) => piece !== '');
  return Object.freeze({ relation, candidates, fixed, text: pieces.join('\n'), bands });
}

/** 读数（只进报告／断面的一句话；数字与维名在这里可以出现）。 */
export function addressFrameNotesOf(input: AddressFrameInput): readonly string[] {
  const notes: string[] = [];
  const ta = (input.taIsWho ?? []).filter((tag) => tag.trim() !== '');
  const me = typeof input.iAmWho === 'string' ? input.iAmWho.trim() : '';
  notes.push(ta.length === 0 && me === ''
    ? '关系：两侧都空 ⇒ 关系句只写「你们还不认识」'
    : `关系来源：TA是你的什么人 ${ta.length === 0 ? '空' : `${String(ta.length)} 条`}／你是TA的什么人 ${me === '' ? '空' : `「${me}」`}`);
  const userName = typeof input.userName === 'string' ? input.userName.trim() : '';
  const desired = (input.desiredAddresses ?? []).map((name) => name.trim()).filter((name) => name !== '');
  if (userName === '' && desired.length === 0) {
    notes.push('候选：用户的名字与「你怎么称呼TA」都空 ⇒ 候选句不写（不编候选）');
  } else {
    const names: string[] = [];
    if (userName !== '') names.push(userName);
    for (const name of desired) if (!names.includes(name)) names.push(name);
    const labels = names.map((name) => `${name}（${candidateTagOf(name, userName)}）`).join('／');
    notes.push(`候选：${labels}；标注口径＝与用户名字完全相同 ⇒「姓名」，其余 ⇒「昵称」（昵称/外号不再细分）`);
    notes.push(`候选来源：用户的名字 ${userName === '' ? '空（已存字段 `user_name` 未填）' : `「${userName}」`}／希望她怎么称呼 ${desired.length === 0 ? '空' : `${String(desired.length)} 条（「你怎么称呼TA」）`}`);
  }
  const raw = input.affection?.[ADDRESS_FRAME.intimacy.dim];
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const reading = intimacyBandNameOf(raw);
    notes.push(`亲密档：${ADDRESS_FRAME.intimacy.dim}=${String(raw)} ⇒ 第 ${String(reading.band)} 档「${reading.name}」；${ADDRESS_FRAME.intimacy.weightsNote}`);
  } else {
    notes.push(`亲密档：没有 ${ADDRESS_FRAME.intimacy.dim} 的值 ⇒ 固定句不写（不拿默认档顶）；${ADDRESS_FRAME.intimacy.weightsNote}`);
  }
  const emotion = emotionBandNameOf(input.levels, input.restingLevels);
  notes.push(emotion === null
    ? '情绪档：十维里没有一维「当前值＋静息值」都在 ⇒ 固定句不写（不拿默认档顶）'
    : `情绪档：最偏离静息的一维＝${emotion.dim}，偏离 ${String(emotion.deviation)} ⇒ 第 ${String(emotion.band)} 档「${emotion.name}」（${ADDRESS_FRAME.emotion.deviationOf}）`);
  return notes;
}
