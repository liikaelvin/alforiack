/**
 * core/salience-wire.ts —— 〔H145·sw → H147·lex〕**装配件**：把 token 显著性档表读成 `SalienceTable` 交给读路径
 *
 * ## 它补的是什么
 * H142 把丢序主判据换成 token 显著性四档（`subconscious/sense-importance.ts`），但 `mErosionInjectionOf`
 * 构造注入面时**没传 `salience`** ⇒ 全档 `null`、本键恒并列 ⇒ 实盘 2043 个意群的丢序**全部等于位置序**。
 * 本件只做一件事：**在装配层**（core，不是潜意识库层）把数据件读成档表，供 `core/pipeline.ts` 交给
 * `subconscious/shadow-read.ts` → `mErosionInjectionOf` → `senseImportanceOrder`。
 *
 * ## 口径（逐条带出处，不新造判据）
 * - **判档不在本件**：四档判定与档表生成是 `core/memory/token-two-tier.ts:tierOf`／`salienceTableOf`（唯一实现），
 *   档位枚举是 `core/memory/token-significance.ts`（唯一真源）。本件**不新增档、不换序、不换算数值**。
 * - 〔H149·ct〕**合并词按中心名词定档**：整组文本不在档表时，由 `core/memory/compound-tier.ts`
 *   `resolveCompoundTier` 按「修饰语＋名词 ⇒ 以名词为主体」解析（「蓝色大肥鱼」主体＝「鱼」⇒ 按名词＝`keyframe`），
 *   修饰成分**不进档**；认知层有指向**整组**的赋义时整组直接 `assigned`。本件只负责把
 *   `posTierOf`／`posOf`／`assignedForms` 三份**已有**数据交给它——**不新增档、不改映射**。
 *   专名（`nr/ns/nt`）不特殊：仍按名词 `keyframe`，本件一行未改判。
 *   登记的解析器随读数交出（`reading.compoundTierOf`），**丢序主判据（`shadow-read`）今日仍只查档表**，
 *   接入不在本单写域，登记 pending `mem.compound_head_noun_scope`。
 * - 〔H147〕**词性定档**：本件是**唯一**把 jieba 词性标签翻成档位的地方（`tierOfPosTag`），
 *   依据＝所有者裁定「标准库（jieba 前 3 万，带词性）＋按词性定四档」：
 *   `u/d/p/c（助/副/介/连）⇒none`；`r（代词）/nz（专名）⇒assigned`；`n/an/a（名/形）⇒keyframe`；**`v/vn（动词）⇒low`**（所有者 2026-11-28：动词不入关键帧）；
 *   其余实词 ⇒`low`；**查不到 ⇒ 不进表**（最终 `undefined`＝MISS，由调用方单独计数）。
 *   PLAN-run-mw7mpo2w-o6yw.md D5 把 `y/e/o/k`（语气/叹/拟声/后接）一并归 `none`、专名子类 `nr/ns/nt/nrfg`
 *   按首字母落 `keyframe`（不擅自升 `assigned`）——这两条属**实现口径补充**，登记 pending `mem.pos_tag_mapping`。
 *   **合并词与标准词同级**（同一个 `posTiers` 表、同一套判定，不额外加权）。
 * - **词表逐字照抄仓内既有件**（与 `app/reports/h142-token-groups.md` 的夹具同一份口径）：
 *   基础库种子＝`app/data/synonyms.json` 的 `zh` 组 roots ∪ `app/data/word-class.json` 的
 *   `state`／`event`／`entity`；虚词＝`word-class.json` 的 `function` ∪ `synonyms.json` 的 `stopwords.zh`。
 *   读盘走既有读口：`core/memory/token-index.ts:loadSynonymTable`、`core/memory/garble.ts:loadWordClass`
 *   （**不手写词表、不开第二份数据路径**）。
 * - 〔H146·sf〕**人称与专名 = 最高档**：`word-class.json` 的 `entity` 表（40 条）原样作为
 *   `TierSources.entityForms` ⇒ 命中即 `assigned`（判定序在词性之前，故 `我们/朋友` 仍是 `assigned`）。
 *   登记 pending `mem.pronoun_proper_noun_tier`，待所有者裁。
 * - **关键帧库：产品链不建**——`buildKeyframeLexicon` 的 `minCount`（入选下限）**规格未给、仓内无数据件**，
 *   登记项 `mem.keyframe_min_count_default` 仍是 pending ⇒ 本件**不自定这个数**。
 *   今日 `keyframe` 档来自**词性**（`tierOfPosTag`），不来自关键帧库；读数里两者分开写，不混。
 * - **档表每进程只建一份**（`productSalienceReading` 缓存；数据件只在首次调用时读盘）。
 *
 * ## 纪律
 * - 只读数据件、不写盘、不读时钟（`Date.now` 只用于打印装配耗时读数，不参与判定）、不取随机。
 * - 不兜底：数据件缺／形状不符 ⇒ 既有读口自己抛（本件不 try 掉、不给默认词表）。
 * - 不静默：返回的读数把「词性表几个词／各档几个／与虚词表冲突几处（逐条）／装配耗时」交出。
 */

import type { ClockSource } from '../ports/clock.js';
import { installedClockSource } from './clock-holder.js';
import { loadWordClass, type WordClassTable } from './memory/garble.js';
import {
  COMPOUND_TIER_RULE,
  resolveCompoundTier,
  type CompoundTierResolution,
} from './memory/compound-tier.js';
import { loadSynonymTable, type SynonymTable } from './memory/token-index.js';
import { makeTokenLexicon, lexiconForms } from './memory/token-lexicon.js';
import { posByForm } from './subconscious/token-dictionary.js';
import {
  KEYFRAME_RULE,
  buildKeyframeLexicon,
  makeTwoTierLexicon,
  salienceTableOf,
  type KeyframeLexicon,
  type KeyframeRequest,
  type PersonalLexicon,
  type TierSources,
} from './memory/token-two-tier.js';
import type { SalienceTable, SalienceTier } from './memory/token-significance.js';
import { installedCognitionLexicon } from './cognition-lexicon-holder.js';
import {
  TOKEN_DICTIONARY_FILE,
  loadTokenDictionary,
  type TokenDictionary,
} from './subconscious/token-dictionary.js';

/** 统一抛法（同仓 core 风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[salience-wire] ${message}`);
}

/* ───────────────────────── 〔H147〕词性 → 四档 ───────────────────────── */

/**
 * 词性标签 → 档位的**唯一**规则表（标签按 jieba 词性集；判定按**首字母**，`nz` 全等优先）。
 * 每一类都写明依据；未列入的字母**抛**（新标签冒头必须显式处置，不许静默落 `low`）。
 */
export const POS_TIER_RULE = Object.freeze({
  none: 'u（助词）/d（副词）/p（介词）/c（连词）——所有者点名；y（语气）/e（叹）/o（拟声）/k（后接）——PLAN D5 归此档',
  assigned: 'r（代词）/ nz（专名，全等优先）——所有者点名',
  keyframe: '**本表不再产生 keyframe**（所有者 2026-11-28：关键帧＝关键帧库成员，见设计 §8.2）；名/形/动一律按实词低（`low`）',
  low: 'm（数）/q（量）/f（方位）/s（处所）/t（时间）/b（区别）/z（状态）/g（语素）/j（简称）/i（成语）/l（习用语）/x（非语素）/h（前缀）/w（标点）——其余实词',
} as const);

/** 首字母 → 档（`nz` 例外，由 `tierOfPosTag` 全等优先处理）。 */
const POS_FIRST_LETTER_TIER: Readonly<Record<string, SalienceTier>> = Object.freeze({
  u: 'none', d: 'none', p: 'none', c: 'none', y: 'none', e: 'none', o: 'none', k: 'none',
  r: 'assigned',
  // 〔2026-11-28 订正〕名/形不再一律 keyframe：**关键帧＝关键帧库成员**（设计 §8.2）；
  // 未入库的名/形按「实词低」处理（`low`）。动词同理不升。
  n: 'low', v: 'low', a: 'low',
  m: 'low', q: 'low', f: 'low', s: 'low', t: 'low', b: 'low', z: 'low', g: 'low', j: 'low', i: 'low', l: 'low', x: 'low', h: 'low', w: 'low',
});

/**
 * **词性标签 → 档位**（纯函数；供核验方单独调）。判定：`nz` 全等 ⇒ `assigned`；否则按首字母查表；
 * 表里没有的字母 ⇒ 抛并点名（不静默落默认档）。
 */
export function tierOfPosTag(tag: string): SalienceTier {
  if (typeof tag !== 'string' || tag === '') fail(`词性标签应为非空字符串：${JSON.stringify(tag)}`);
  if (tag === 'nz') return 'assigned';
  const tier = POS_FIRST_LETTER_TIER[tag[0]];
  if (tier === undefined) fail(`词性标签 ${JSON.stringify(tag)} 的首字母 ${JSON.stringify(tag[0])} 未定义档位映射（须显式处置）`);
  return tier;
}

/** 一处「词性判定 ≠ 粗表判定」（逐条登记，不静默）。 */
export interface PosTierConflict {
  readonly form: string;
  readonly pos: string;
  readonly posTier: SalienceTier;
  readonly otherTier: SalienceTier;
  readonly source: 'functionWords' | 'entityForms';
}

/** 词性 → 档位表（标准库与合并词**同一个表**；合并词无 `pos` 的字形不进表，计数见读数）。 */
export interface PosTierTableReading {
  readonly posTiers: ReadonlyMap<string, SalienceTier>;
  readonly standardForms: number;
  readonly mergedForms: number;
  readonly mergedWithoutPos: number;
  readonly tierCounts: Readonly<Record<SalienceTier, number>>;
  readonly posTagCounts: Readonly<Record<string, number>>;
  /** `posTiers` 与虚词表／`entityForms` 判定不一致的词形（逐条，不静默）。 */
  readonly conflicts: readonly PosTierConflict[];
}

/** 从词表件建 `posTiers`（唯一建表处）。 */
export function posTiersOf(
  dictionary: TokenDictionary,
  options: { readonly functionWords?: readonly string[]; readonly entityForms?: readonly string[] } = {},
): PosTierTableReading {
  const posTiers = new Map<string, SalienceTier>();
  const posTagCounts: Record<string, number> = {};
  const tierCounts: Record<SalienceTier, number> = { none: 0, low: 0, keyframe: 0, assigned: 0 };
  let mergedWithoutPos = 0;
  const put = (form: string, pos: string): void => {
    const tier = tierOfPosTag(pos);
    if (posTiers.has(form)) return;
    posTiers.set(form, tier);
    posTagCounts[pos] = (posTagCounts[pos] ?? 0) + 1;
    tierCounts[tier] += 1;
  };
  for (const entry of dictionary.words) put(entry.w, entry.pos);
  for (const entry of dictionary.merged) {
    if (entry.pos === undefined) {
      // 〔2026-11-28 订正〕无词性的合并词**不再跳过**：原写法让 941 个合并词元在切分里有、在档表里没有
      // （查档＝MISS，丢序时无档）。设计口径「合并词和标准库同级，分重要性」⇒ 无词性证据时落**实词低**（`low`），
      // 不冒充关键帧、也不按 `none` 抹掉。计数照旧记 `mergedWithoutPos`（读数不混）。
      mergedWithoutPos += 1;
      put(entry.w, 'low');
      continue;
    }
    put(entry.w, entry.pos);
  }
  const functionForms = new Set(options.functionWords ?? []);
  const entityForms = new Set(options.entityForms ?? []);
  const conflicts: PosTierConflict[] = [];
  const posOf = new Map<string, string>();
  for (const entry of dictionary.words) posOf.set(entry.w, entry.pos);
  for (const entry of dictionary.merged) if (entry.pos !== undefined) posOf.set(entry.w, entry.pos);
  for (const [form, posTier] of posTiers) {
    const pos = posOf.get(form) ?? '';
    if (entityForms.has(form) && posTier !== 'assigned') {
      conflicts.push({ form, pos, posTier, otherTier: 'assigned', source: 'entityForms' });
    } else if (functionForms.has(form) && posTier !== 'none') {
      conflicts.push({ form, pos, posTier, otherTier: 'none', source: 'functionWords' });
    }
  }
  conflicts.sort((a, b) => (a.form < b.form ? -1 : a.form > b.form ? 1 : 0));
  return Object.freeze({
    posTiers,
    standardForms: dictionary.words.length,
    mergedForms: dictionary.merged.length,
    mergedWithoutPos,
    tierCounts: Object.freeze(tierCounts),
    posTagCounts: Object.freeze(posTagCounts),
    conflicts: Object.freeze(conflicts),
  });
}

/* ───────────────────────── 装配 ───────────────────────── */

/** 数据件的落点（相对进程 cwd；与 `retention-params.ts`／`garble.ts` 的取法一致，都有缺省、可覆盖）。 */
export interface SalienceWireFiles {
  readonly synonymsFile?: string;
  readonly wordClassFile?: string;
  readonly tokenDictionaryFile?: string;
}

/** 装配入参（全可选：产品链零参数即得「基础库＋虚词＋词性档」；个性化库／关键帧库由调用方决定给不给）。 */
export interface SalienceWireOptions extends SalienceWireFiles {
  /** 个性化库（合并／赋义词元）。不给 ⇒ 两库皆空（产品链无来源，见文件头）。 */
  readonly personal?: PersonalLexicon;
  /** 关键帧库请求（含 `minCount`）。不给 ⇒ 不建关键帧库并留原因（见文件头）。 */
  readonly keyframe?: KeyframeRequest;
  /**
   * 已经建好的关键帧库（**与 `keyframe` 二者其一**；同时给 ⇒ 抛）。
   * 为什么需要：通用词频（`app/data/token-dictionary.json` 的 `freq`）建库在适配层完成，
   * core 不读盘；把成品直接交进来，省得 core 侧再造一份请求。
   */
  readonly keyframeLexicon?: KeyframeLexicon;
  /** 词性定档开关（缺省 true＝产品口径）。false ⇒ 不建 `posTiers`（给核验方的**负控制**留口）。 */
  readonly usePosTiers?: boolean;
  /**
   * 〔B-18〕**装耗时的钟**（`ports/clock.ts:ClockSource`）。不给 ⇒ 退到本进程已登记的钟
   * （`core/clock-holder.ts`，产品路径上由 `createMain` 装）；两者都没有 ⇒ `assemblyMs` 记 `null`
   * ——**不取系统时间**。本格只影响一个诊断读数，不影响档表内容。
   */
  readonly clock?: ClockSource;
}

/** 装配读数（只报事实，供核验方对账；不含任何数值口径）。 */
export interface SalienceTierSourcesReading {
  /** 档表本体（交给 `shadowRead({ salience })`）。 */
  readonly salience: SalienceTable;
  /** 档表登记条数。 */
  readonly tableRecords: number;
  /** 基础库词形数（`synonyms.zh roots` ∪ `word-class` 的 state/event/entity）。 */
  readonly baseForms: number;
  /** 虚词表条数（`word-class.function` ∪ `synonyms.stopwords.zh`）。 */
  readonly functionWords: number;
  /** 〔H146〕人称与专名（`word-class` 的 `entity`）条数——档位＝最高（`assigned`）。 */
  readonly entityForms: number;
  /** 个性化库.merged 条数／.assigned 条数。 */
  readonly personalMerged: number;
  readonly personalAssigned: number;
  /** 关键帧库入选条数（未建 ⇒ `null`）。 */
  readonly keyframeEntries: number | null;
  /** 关键帧库没建时的原因（建了 ⇒ `null`）。 */
  readonly keyframeNotBuiltReason: string | null;
  /** 〔H147〕词性表条数／各档条数／各标签条数／合并词无词性条数。 */
  readonly posTierForms: number;
  readonly posTierCounts: Readonly<Record<SalienceTier, number>>;
  readonly posTagCounts: Readonly<Record<string, number>>;
  readonly mergedWithoutPos: number;
  /** 〔H147〕词性判定与虚词表／`entityForms` 不一致的词形（逐条）。 */
  readonly posTierConflicts: readonly PosTierConflict[];
  /** 〔H147〕档表登记里的各档条数（`tierCounts.keyframe > 0` 是判据③）。 */
  readonly tierCounts: Readonly<Record<SalienceTier, number>>;
  /**
   * 〔H149·ct〕**合并词中心名词定档**的解析器（纯函数，数据全来自本件已建的两份表）：
   * 整组有赋义 ⇒ `assigned`；整组本身在档表 ⇒ 按整组；否则取最长已知名词后缀定档；都不命中 ⇒ `unresolved`。
   * `usePosTiers:false` ⇒ 没有词性档 ⇒ 只可能命中赋义，其余 `unresolved`（如实，不猜）。
   */
  readonly compoundTierOf: (form: string) => CompoundTierResolution;
  /**
   * 〔H172·tp〕**词形 → jieba 词性标签**（`posByForm` 原样；话题层取名只用 `n*` 那部分）。
   * **纯增量字段**：档表／映射一行不改，只是把本件已经建好的那份表交出去（同 `compoundTierOf` 的取法）。
   */
  readonly posOf: ReadonlyMap<string, string>;
  /**
   * 〔H149·ct〕认知层指向**整组**的赋义词形（`personal.assigned` 原样；产品链今日该表为空）。
   * 交给切分件即得「整组按专有名词切成一个词元」（`splitSenseGroups({ lexicon: [...dictionaryForms, ...assignedForms] })`）。
   */
  readonly assignedForms: readonly string[];
  /** 〔H149·ct〕中心名词定档的口径元数据（pending 见其 `pending`）。 */
  readonly compoundRule: typeof COMPOUND_TIER_RULE;
  /** 词类表／词根表的来源串（原样，供复核）。 */
  readonly wordClassSources: Readonly<Record<string, string>>;
  /**
   * 装配耗时（毫秒；只作读数，不参与判定）。
   * 〔B-18〕**不再自己读钟**：只读本进程那一只钟（`core/clock-holder.ts`，`createMain` 装 `MainDeps.clock`）
   * ⇒ 秒分辨率（短装配记 `0`）。本件也可能被**没有 main 的进程**零参数调用（`app/scripts/h147-*` 等），
   * 那时没有钟可读 ⇒ 记 `null`（`null`＝「没有时间源」，不是 0、不是系统时间）。
   */
  readonly assemblyMs: number | null;
  /** 未载项（本件**不代填**的登记 id）。 */
  readonly pending: readonly string[];
}

/** 关键帧库没建时的原因串（点名登记 id，不静默当作「没有关键帧词」）。 */
function keyframePendingReason(): string {
  return '档表未含「关键帧库」这一来源：未注入关键帧库请求（buildKeyframeLexicon 的 minCount＝入选下限'
    + `规格未载、仓内无数据件 ⇒ 本件不自定，登记 ${KEYFRAME_RULE.pending.join('/')}）；`
    + '`keyframe` 档今日来自词性（tierOfPosTag），不来自关键帧库';
}

/** 空关键帧库（语义＝「没有关键帧证据」，不是「已经判过都不算」；读数里会说明它没建）。 */
function emptyKeyframeLexicon(): KeyframeLexicon {
  return Object.freeze({ entries: Object.freeze([]), excluded: Object.freeze([]), rule: KEYFRAME_RULE });
}

/** 虚词表：`word-class.function` ∪ `synonyms.stopwords.zh`（去重，保持首次出现序）。 */
function functionWordsOf(words: WordClassTable, synonyms: SynonymTable): readonly string[] {
  const seen = new Set<string>();
  for (const word of words.words.function) seen.add(word);
  for (const word of synonyms.stopwords?.['zh'] ?? []) seen.add(word);
  return Object.freeze([...seen]);
}

/** 基础库种子：`synonyms` 的 zh roots ∪ `word-class` 的 state/event/entity（去重）。 */
function baseFormsOf(words: WordClassTable, synonyms: SynonymTable): readonly string[] {
  const seen = new Set<string>();
  for (const group of synonyms.groups) {
    if (group.lang !== 'zh') continue;
    for (const root of group.roots) seen.add(root);
  }
  for (const cls of ['state', 'event', 'entity'] as const) {
    for (const word of words.words[cls]) seen.add(word);
  }
  return Object.freeze([...seen]);
}

/** 〔H146〕人称与专名：`word-class` 的 `entity` 表**原样**（40 条，不增删词；档位判定在 `tierOf`）。 */
function entityFormsOf(words: WordClassTable): readonly string[] {
  return Object.freeze([...words.words.entity]);
}

/**
 * **读数据件 → 两层库＋虚词＋人称/专名＋词性档（＋可选关键帧库）→ 档表**（纯装配：判定全在 `token-two-tier.ts`）。
 *
 * 产品链零参数调用即可（`loadSalienceTierSources()`）；要个性化档／关键帧档的调用方按需注入。
 */
export function loadSalienceTierSources(options: SalienceWireOptions = {}): SalienceTierSourcesReading {
  if (typeof options !== 'object' || options === null) {
    fail(`档表装配入参须为对象：${JSON.stringify(options)}`);
  }
  /** 〔B-18〕装配耗时只读本进程那一只钟；没装钟（脚本里零参数调用）⇒ 没有起点，读数记 `null`。 */
  const clock = options.clock ?? installedClockSource();
  const startedAt = clock === null ? null : clock.now().epochSeconds;
  const synonyms = loadSynonymTable(options.synonymsFile);
  const words = loadWordClass(options.wordClassFile);
  const baseForms = baseFormsOf(words, synonyms);
  const functionWords = functionWordsOf(words, synonyms);
  const entityForms = entityFormsOf(words);
  const personal: PersonalLexicon = options.personal
    ?? Object.freeze({ merged: Object.freeze([]), assigned: Object.freeze([]) });
  const base = makeTokenLexicon(baseForms);
  const lexicon = makeTwoTierLexicon({ base, personal });
  const keyframe = options.keyframe === undefined && options.keyframeLexicon === undefined
    ? emptyKeyframeLexicon()
    : (options.keyframe !== undefined && options.keyframeLexicon !== undefined
      ? fail('关键帧库：keyframe 与 keyframeLexicon 只能给一个（不静默择一）')
      : (options.keyframeLexicon ?? buildKeyframeLexicon(options.keyframe as KeyframeRequest)));
  const usePosTiers = options.usePosTiers !== false;
  const dictionary = loadTokenDictionary(options.tokenDictionaryFile ?? TOKEN_DICTIONARY_FILE);
  const posReading = usePosTiers
    ? posTiersOf(dictionary, { functionWords, entityForms })
    : undefined;
  const sources: TierSources = {
    lexicon,
    keyframe,
    functionWords,
    entityForms,
    ...(posReading === undefined ? {} : { posTiers: posReading.posTiers }),
  };
  const salience = salienceTableOf(sources);
  const tableCounts: Record<SalienceTier, number> = { none: 0, low: 0, keyframe: 0, assigned: 0 };
  for (const record of salience.records) tableCounts[record.tier] += 1;
  const posOf = posByForm(dictionary);
  const assignedForms = Object.freeze(personal.assigned.map((record) => record.form));
  // 整组定档查**档表**（含关键帧库／虚词／entity），而不是只查词性表：
  // 否则「关键帧库成员」在整组判定里看不到（实测 `时间` 表里是 keyframe、整组解析却给 low）。
  const tableTier = new Map<string, SalienceTier>();
  for (const record of salience.records) tableTier.set(record.form, record.tier);
  const posTierOf = (form: string): SalienceTier | undefined => tableTier.get(form);
  return Object.freeze({
    salience,
    tableRecords: salience.records.length,
    baseForms: lexiconForms(base).length,
    functionWords: functionWords.length,
    entityForms: entityForms.length,
    personalMerged: lexicon.personal.merged.length,
    personalAssigned: lexicon.personal.assigned.length,
    keyframeEntries: options.keyframe === undefined && options.keyframeLexicon === undefined ? null : keyframe.entries.length,
    keyframeNotBuiltReason: options.keyframe === undefined && options.keyframeLexicon === undefined ? keyframePendingReason() : null,
    posTierForms: posReading?.posTiers.size ?? 0,
    posTierCounts: posReading?.tierCounts ?? Object.freeze({ none: 0, low: 0, keyframe: 0, assigned: 0 }),
    posTagCounts: posReading?.posTagCounts ?? Object.freeze({}),
    mergedWithoutPos: posReading?.mergedWithoutPos ?? dictionary.merged.filter((entry) => entry.pos === undefined).length,
    posTierConflicts: posReading?.conflicts ?? Object.freeze([]),
    tierCounts: Object.freeze(tableCounts),
    compoundTierOf: (form: string): CompoundTierResolution =>
      resolveCompoundTier({ form, posTierOf, posOf, assignedForms }),
    posOf,
    assignedForms,
    compoundRule: COMPOUND_TIER_RULE,
    wordClassSources: Object.freeze({ ...words.sources }),
    assemblyMs: clock === null || startedAt === null ? null : (clock.now().epochSeconds - startedAt) * 1000,
    pending: Object.freeze([
      'mem.keyframe_min_count_default',
      'mem.token_salience_source',
      'mem.token_tier_conflict',
      'mem.pronoun_proper_noun_tier',
      'mem.pos_tag_mapping',
      'mem.merged_word_pos_source',
      'mem.compound_head_noun_scope',
    ] as const),
  });
}

/** 进程内缓存（数据件只读一次；`null` ＝ 还没建）。 */
let cachedProductReading: SalienceTierSourcesReading | null = null;

/**
 * **产品链用的那一份档表**（零参数、进程内缓存；`core/pipeline.ts` 每轮取同一份）。
 * 缓存的是**读数**（含档表本体）：档表是不可变对象，多轮复用不改内容。
 */
/**
 * 零参数版档位表：**装了认知层字典端口就用它**（唯一真值，随用随取）；没装才退回空表。
 * 旧路径（没装配的脚本／单测）行为逐字不变。
 */
export function productSalienceReading(): SalienceTierSourcesReading {
  const provider = installedCognitionLexicon();
  if (provider !== null) return provider();
  cachedProductReading ??= loadSalienceTierSources();
  return cachedProductReading;
}
