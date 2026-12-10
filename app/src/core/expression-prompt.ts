/**
 * core/expression-prompt.ts —— 〔H266〕**表达层渲染器**：状态 → 提示词（**只渲染，不调用任何模型**）
 *
 * ## 出处（所有者已审的模板）
 * `prompts/expression.v1.md`：「把『她此刻的状态』翻译成人话，交给说话模型去演；
 * 给模型的是人话，不是数字；数字只用于选择档位」。
 * 文案与五档切点全在 `core/expression-phrasebook.ts`（**逐字**取自模板的表；本件一句都不改写）。
 *
 * ## 纯函数契约
 * 零 I/O、无时钟、无随机、无全局可变态 ⇒ **同一份输入两次渲染逐字相同**
 * （`_tmp/h266/gen-samples.mjs` C1 用三份 demo 验过）。不读写 `parameters.json`／`emotion10.ts`／
 * `act-weights.json`／`act-readings.json`；`emotion10.js` 只 `import type`。
 *
 * ## 段与模板的对应
 * ```
 * 【她的心情】           情绪段：最高两维 ＋ 最低一维，最多三句（同档位同一句只写一次）
 * 【她和他之间】         关系段：感情六维，只在超出中档时写；中档不写
 * 【她此刻愿意表露多少】  外显段：E1 三档（≤0.3／(0.3,0.7)／≥0.7），文案逐字取模板
 * 【她记得的事】         记忆段：认知命中 ＋ 记忆命中；两者都没有 ⇒ 整段不出现
 * 【说话方式】           称呼段：**候选清单**（不作判定；〔R54·G9 作废〕DECISIONS #39）
 * ```
 *
 * ## 缺项纪律
 * **缺项不写「无」**：整段省略，并在 `gaps` 里点名（派单「缺维 ⇒ 该维不参与，进 gaps」）。
 * - 情绪维缺 ⇒ 该维不参与情绪段（其余维照常）；
 * - 感情**整份**缺 ⇒ 关系段整段不出现；单维缺 ⇒ 该维不写（与情绪维同口径，见报告「判断」一节）；
 * - 记忆／认知都没命中 ⇒ 记忆段整段不出现。
 *
 * ## 纪律写成断言（`assertExpressionPrompt`，渲染出口必跑）
 * 渲染结果里**不得出现**：`emo_`／`d_`／任何数字（`0.63` 之类）／情绪维中文名（「喜悦」「厌恶」…作为标签时）
 * ／未替换的 `{{…}}` 占位。违例**抛错**（fail-closed：宁可不出提示词，也不把数字或维度名漏给模型）。
 * 同样的判据也落在**注入值**上（`form`／`read`／`text`／`emotionWord` 里带数字或维度名 ⇒ 抛错点名）——
 * 记忆文本是外部来的，不能靠「模板干净」假设它干净。
 *
 * ## 本单**不写**的三句（所有者：先不写，免得留错）
 * 「他这句话表面是…」「但话里有别的东西」「你还不确定是什么」——报告 `app/reports/h266-expression-prompt.md` 记为**待接**。
 */

import type { Emotion10Dim } from './emotion10.js';
import {
  addressCandidatesLineOf,
  AFFECTION_DIMS,
  AFFECTION_RANGES,
  DISPLAY_BANDS,
  DISPLAY_TEXTS,
  EMOTION_SENTENCE_LIMIT,
  EMOTION_TABLE_DIMS,
  EMOTION_TEXTS,
  EMOTION_UNTABLED_DIMS,
  PROMPT_PREAMBLE,
  RELATION_TEXTS,
  SECTION_TITLES,
  bandOf,
  type AffectionDim,
  type EmotionTableDim,
} from './expression-phrasebook.js';

/* ───────────────────────── 入参／出参形状 ───────────────────────── */

/** 认知层命中：`form`＝他说的那个说法，`read`＝她当时理解成什么（**原样带上，不重新解释**）。 */
export interface CognitionHit {
  readonly form: string;
  readonly read: string;
}

/** 记忆命中：只给事件与人话情绪词，**不给数值**。 */
export interface MemoryHit {
  readonly text: string;
  readonly emotionWord: string;
}

export interface ExpressionPromptInput {
  /** 十维当前值（缺维 ⇒ 该维不参与，进 `gaps`）。 */
  readonly levels?: Readonly<Partial<Record<Emotion10Dim, number>>>;
  /** 感情六维（整份缺 ⇒ 关系段整段不出现；单维缺 ⇒ 该维不写）。 */
  readonly affection?: Readonly<Partial<Record<AffectionDim, number>>>;
  /** E1 外显度 ∈ [0,1]。 */
  readonly expressivity: number;
  /**
   * 称呼**候选**（〔R54·G9 作废〕`team/DECISIONS-xinyun.md` #39）：档案称呼词表／她给的外号。
   * **没有阈值入参**——软件不判「叫不叫得出」；候选清单交给模型，用哪个由模型按语义决定。
   * 不给 ⇒ 只有默认档那一路（{@link addressCandidatesLineOf}）。
   */
  readonly addressCandidates?: {
    readonly archiveTerms?: readonly string[];
    readonly nicknames?: readonly string[];
  };
  /** 认知层命中（可选）。 */
  readonly cognitionHit?: CognitionHit;
  /** 记忆命中（可选；只给事件与人话情绪词）。 */
  readonly memoryHits?: readonly MemoryHit[];
}

/** 五个段（**不出现的段＝空串**，不是「无」；原因在 `gaps`）。 */
export interface ExpressionPromptSections {
  readonly emotion: string;
  readonly relation: string;
  readonly display: string;
  readonly memory: string;
  readonly address: string;
}

export interface ExpressionPrompt {
  readonly prompt: string;
  readonly sections: ExpressionPromptSections;
  readonly gaps: readonly string[];
}

/** 情绪段的一维（取值可用、且有模板文案）。 */
interface UsableLevel {
  readonly dim: EmotionTableDim;
  readonly value: number;
  readonly order: number;
}

/* ───────────────────────── 情绪段 ───────────────────────── */

function isUsableNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** 收集可参与情绪段的维（缺维／越界／模板无文案 ⇒ 只记 `gaps`，不参与）。 */
function collectLevels(levels: ExpressionPromptInput['levels'], gaps: string[]): UsableLevel[] {
  if (levels === undefined) {
    gaps.push('情绪十维整份未给（情绪段整段不出现）');
    return [];
  }
  const usable: UsableLevel[] = [];
  for (const [order, dim] of EMOTION_TABLE_DIMS.entries()) {
    const value = levels[dim];
    if (value === undefined) {
      gaps.push(`情绪维「${dim}」缺值（该维不参与情绪段）`);
      continue;
    }
    if (!isUsableNumber(value) || value < 0 || value > 1) {
      gaps.push(`情绪维「${dim}」取值不可用（非有限数或越出 0–1，读到 ${JSON.stringify(value) ?? 'undefined'}）⇒ 该维不参与情绪段`);
      continue;
    }
    usable.push({ dim, value, order });
  }
  for (const dim of EMOTION_UNTABLED_DIMS) {
    if (levels[dim] === undefined) continue;
    gaps.push(`情绪维「${dim}」在模板表里没有文案（模板只写喜／悲／怒／惧／厌／疏离／趋近）⇒ 该维不参与情绪段；等所有者定`);
  }
  const known: readonly string[] = [...EMOTION_TABLE_DIMS, ...EMOTION_UNTABLED_DIMS];
  for (const key of Object.keys(levels)) {
    if (!known.includes(key)) gaps.push(`情绪维「${key}」不在十维里（忽略）`);
  }
  return usable;
}

/** 情绪段：最高两维 ＋ 最低一维，最多三句；同一句话不重复写。 */
function emotionSectionOf(levels: ExpressionPromptInput['levels'], gaps: string[]): string {
  const usable = collectLevels(levels, gaps);
  if (usable.length === 0) {
    gaps.push('情绪段：一个可用维都没有（情绪段整段不出现）');
    return '';
  }
  // 稳定排序：同值按模板列序（`order`），保证确定性。
  const ranked = [...usable].sort((a, b) => (a.value === b.value ? a.order - b.order : b.value - a.value));
  const picked: (UsableLevel | undefined)[] = [ranked[0], ranked.length >= 2 ? ranked[1] : undefined, ranked[ranked.length - 1]];
  const seenOrder = new Set<number>();
  const seenSentence = new Set<string>();
  const sentences: string[] = [];
  for (const entry of picked) {
    if (entry === undefined || seenOrder.has(entry.order)) continue; // 只有一个可用维时别写两遍
    seenOrder.add(entry.order);
    const sentence = EMOTION_TEXTS[bandOf(entry.value)][entry.dim];
    if (seenSentence.has(sentence)) continue; // 「同档位不重复写同一句话两次」
    seenSentence.add(sentence);
    sentences.push(`${sentence}。`);
  }
  // 选维已保证 ≤3 条；这里再按上限截一次，防将来改选择规则时破线。
  return sentences.slice(0, EMOTION_SENTENCE_LIMIT).join('');
}

/* ───────────────────────── 关系段 ───────────────────────── */

/** 单维命中的关系句（`null`＝中档，不写）。 */
function relationLineOf(dim: AffectionDim, raw: number): string | null {
  const band = bandOf(raw);
  const high = band === '高' || band === '很高';
  const low = band === '低' || band === '很低';
  switch (dim) {
    case 'aff_intimacy':
      return high ? RELATION_TEXTS.intimacyHigh : null;
    case 'aff_longing':
      return high ? RELATION_TEXTS.longingHigh : null;
    case 'aff_commitment':
      return high ? RELATION_TEXTS.commitmentHigh : null;
    case 'aff_trust':
      return high ? RELATION_TEXTS.trustHigh : low ? RELATION_TEXTS.trustLow : null;
    case 'aff_attach_anx':
      return high ? RELATION_TEXTS.attachAnxHigh : null;
    case 'aff_attach_avo':
      return high ? RELATION_TEXTS.attachAvoHigh : null;
  }
}

/** 关系段：感情六维 → 只在超出中档时写；中档不写。 */
function relationSectionOf(affection: ExpressionPromptInput['affection'], gaps: string[]): string {
  if (affection === undefined) {
    gaps.push('感情六维整份未给（关系段整段不出现）');
    return '';
  }
  const seen = new Set<string>();
  const sentences: string[] = [];
  for (const dim of AFFECTION_DIMS) {
    const raw = affection[dim];
    if (raw === undefined) {
      gaps.push(`感情维「${dim}」缺值（该维不写进关系段）`);
      continue;
    }
    const [lo, hi] = AFFECTION_RANGES[dim];
    if (!isUsableNumber(raw) || raw < lo || raw > hi) {
      gaps.push(`感情维「${dim}」取值不可用（读到 ${JSON.stringify(raw) ?? 'undefined'}；声明区间 ${lo}–${hi}）⇒ 该维不写进关系段`);
      continue;
    }
    // 有符号轴先落 0–1（与 `act-feel.ts` 同一把尺），再取五档。
    const line = relationLineOf(dim, (raw - lo) / (hi - lo));
    if (line === null || seen.has(line)) continue; // 亲密与渴望同一句 ⇒ 只写一次
    seen.add(line);
    sentences.push(`${line}。`);
  }
  if (sentences.length === 0) gaps.push('关系段：六维都在中档（模板对中档不写句子，关系段整段不出现）');
  return sentences.join('');
}

/* ───────────────────────── 外显段 ───────────────────────── */

/** 外显段：E1 三档。 */
function displaySectionOf(expressivity: number, gaps: string[]): string {
  if (!isUsableNumber(expressivity) || expressivity < 0 || expressivity > 1) {
    gaps.push(`外显度 E1 取值不可用（读到 ${JSON.stringify(expressivity) ?? 'undefined'}）⇒ 外显段整段不出现`);
    return '';
  }
  if (expressivity <= DISPLAY_BANDS.low) return DISPLAY_TEXTS.low;
  if (expressivity < DISPLAY_BANDS.high) return DISPLAY_TEXTS.mid;
  return DISPLAY_TEXTS.high;
}

/* ───────────────────────── 记忆段 ───────────────────────── */

/** 记忆段：认知命中 ＋ 记忆命中；都没有 ⇒ 整段不出现。 */
function memorySectionOf(input: ExpressionPromptInput, gaps: string[]): string {
  const lines: string[] = [];
  if (input.cognitionHit !== undefined) {
    const { form, read } = input.cognitionHit;
    assertInjectedText('cognitionHit.form', form);
    assertInjectedText('cognitionHit.read', read);
    lines.push(`他说的「${form}」你理解成：${read}`);
  }
  for (const hit of input.memoryHits ?? []) {
    assertInjectedText('memoryHits[].text', hit.text);
    assertInjectedText('memoryHits[].emotionWord', hit.emotionWord);
    lines.push(`你记得：${hit.text}（当时你${hit.emotionWord}）`);
  }
  if (lines.length === 0) {
    gaps.push('记忆与认知：一条命中都没有（记忆段整段不出现）');
    return '';
  }
  return lines.join('\n');
}

/* ───────────────────────── 称呼段 ───────────────────────── */

/**
 * 称呼段：**只给候选清单，不作判定**（〔R54·G9 作废〕`team/DECISIONS-xinyun.md` #39）。
 *
 * 改前：`threshold >= ADDRESS_CUT ? …thresholdHigh : …thresholdLow` ＋ `sway >= ADDRESS_CUT ? …`
 * ⇒ 两条阈值判定把「叫不叫得出」「换不换叫法」替模型定死（`ADDRESS_CUT` 已删）。
 * 改后：清单（档案称呼表／她给的外号／默认档）原样交给模型，**用哪个、何时换由模型按语义决定**。
 */
function addressSectionOf(candidates: ExpressionPromptInput['addressCandidates'], gaps: string[]): string {
  const line = addressCandidatesLineOf(candidates ?? {});
  if (line === '') {
    gaps.push('称呼候选：档案称呼表与「她起的外号」都没有来源（称呼段整段不出现；不拿默认档冒充档案内容）');
  }
  return line;
}

/* ───────────────────────── 纪律断言 ───────────────────────── */

/** 情绪维中文名（**作为标签**不得出现在提示词里；人话句子里也不会出现它们）。 */
export const FORBIDDEN_DIMENSION_NAMES = ['喜悦', '悲伤', '接纳', '厌恶', '恐惧', '愤怒', '惊讶', '舒缓', '趋近', '疏离'] as const;

/** 触发即抛的判据表（`name` 用于报错点名）。 */
const FORBIDDEN_RULES: readonly (readonly [string, RegExp])[] = [
  ['维度 id（emo_）', /emo_/u],
  ['推动维 id（d_）', /d_/u],
  ['数字', /[0-9０-９]/u],
  ['未替换占位', /\{\{/u],
  ...FORBIDDEN_DIMENSION_NAMES.map((name): readonly [string, RegExp] => [`维度名「${name}」`, new RegExp(name, 'u')]),
];

/** 一句话里出现不该出现的字（数字／维度名／维度 id）⇒ 抛错点名（注入值是外来的，不能假设干净）。 */
export function assertInjectedText(where: string, text: unknown): string {
  if (typeof text !== 'string' || text.trim().length === 0) {
    throw new Error(`expression-prompt：${where} 应为非空字符串（读到 ${JSON.stringify(text) ?? 'undefined'}）`);
  }
  for (const [name, pattern] of FORBIDDEN_RULES) {
    if (pattern.test(text)) {
      throw new Error(`expression-prompt：${where} 里出现${name}（「${text}」）⇒ 不能交给模型（本件不替调用方改写）`);
    }
  }
  return text;
}

/**
 * **纪律断言**（渲染出口必跑）：提示词里不得出现 `emo_`／`d_`／数字／情绪维中文名／残留占位。
 * 另核：情绪段最多三句。
 */
export function assertExpressionPrompt(prompt: string, sections?: ExpressionPromptSections): void {
  if (typeof prompt !== 'string' || prompt.trim().length === 0) {
    throw new Error('expression-prompt：渲染结果为空');
  }
  for (const [name, pattern] of FORBIDDEN_RULES) {
    const hit = pattern.exec(prompt);
    if (hit !== null) {
      const around = prompt.slice(Math.max(0, hit.index - 16), Math.min(prompt.length, hit.index + 16)).replace(/\n/gu, '⏎');
      throw new Error(`expression-prompt：渲染结果里出现${name}（…${around}…）⇒ 不出提示词`);
    }
  }
  if (sections !== undefined) {
    const count = sections.emotion === '' ? 0 : (sections.emotion.match(/。/gu) ?? []).length;
    if (count > EMOTION_SENTENCE_LIMIT) {
      throw new Error(`expression-prompt：情绪段 ${String(count)} 句，超过上限 ${String(EMOTION_SENTENCE_LIMIT)} 句（多了模型会演成独白）`);
    }
  }
}

/* ───────────────────────── 出口 ───────────────────────── */

/**
 * **渲染**：状态 ⇒ 提示词。纯函数；不调用模型、不读盘、不看时间。
 *
 * 段序＝模板段序；空段（缺项）**整段省略**（连标题一起不写），原因在 `gaps`。
 */
export function renderExpressionPrompt(input: ExpressionPromptInput): ExpressionPrompt {
  const gaps: string[] = [];
  const sections: ExpressionPromptSections = Object.freeze({
    emotion: emotionSectionOf(input.levels, gaps),
    relation: relationSectionOf(input.affection, gaps),
    display: displaySectionOf(input.expressivity, gaps),
    memory: memorySectionOf(input, gaps),
    address: addressSectionOf(input.addressCandidates, gaps),
  });

  const order = ['emotion', 'relation', 'display', 'memory', 'address'] as const;
  const blocks: string[] = [];
  for (const key of order) {
    if (sections[key] === '') continue; // 缺项不写「无」：整段省略
    blocks.push(`【${SECTION_TITLES[key]}】\n${sections[key]}`);
  }
  const prompt = blocks.length === 0 ? PROMPT_PREAMBLE : `${PROMPT_PREAMBLE}\n\n${blocks.join('\n\n')}`;
  assertExpressionPrompt(prompt, sections);
  return Object.freeze({ prompt, sections, gaps: Object.freeze(gaps) });
}
