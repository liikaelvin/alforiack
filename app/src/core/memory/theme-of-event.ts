/**
 * core/memory/theme-of-event.ts —— **事件主旨**（规则兜底，零模型）｜H275
 *
 * ## 口径（H275 简报逐字）
 * 「主旨（一句，≤25 字）。输入：一个事件的全部句子（≤6 条以内直接给；更长的取首 2 句＋末 2 句，
 *  并在读数里标明"截断"）。① 规则兜底（零模型）：`他提{对象}，{结果}` 模板，对象取事件内首个实词，
 *  结果取有无兑现。**必须能跑、必须标 `source:'rule'`**。」
 * 「硬约束（写进校验）：主旨**只能出现事件原文里有的对象或动作**（逐字或字二元组重叠 ≥0.5）；
 *  不满足 ⇒ 判为"编造"，丢弃并登记。」
 *
 * ## 本实现的三条判定（全部落成纯函数，参数见 `app/data/topic-merge.json`）
 * 1. **取句**：事件句子 ≤ `contextWindow.directMax`（6）⇒ 全给；更长 ⇒ 首 `head`（2）＋末 `tail`（2），
 *    读数里 `truncated: true`（并给出 `sentenceCount`／`usedSentenceIds`，便于对账）。
 * 2. **对象**：把调用方注入的实词序列（`contentWordsOf`，**原文序**、带词性）按 `objectPosOrder`
 *    取第一个——先名词性（`pos` 以 `n` 开头），无名词退化到动词性（`v`）；仍无 ⇒ `status:'rejected'`，
 *    不硬造对象。对象一律来自注入词序列，故**必然在原文里**（编造在这一步就进不来）。
 * 3. **结果**：`fulfilled === true` ⇒ `兑现了`，否则 `没兑现`。来源是事件状态机（`Event.state==='closed'`
 *    表示期间见过兑现），**不是**从原文猜词。
 *
 * ## 编造校验（`checkThemeFaithfulness`）——**`deprecated`（H284 起不再参与判定）**
 * 对**任意**主旨串（规则版或云端版）逐词校验：先取该串的实词（同样注入 `contentWordsOf`），
 * 去掉结构词（`faithfulnessScaffold`：模板与状态标签里的措辞框架），余下每个词必须
 * ① 在事件原文里**逐字**出现，或 ② 与原文的**字二元组包含度** ≥ `faithfulnessMinOverlap`（0.5）。
 * 有任一不满足 ⇒ `ok:false`，该串判「编造」、由 `themesOfEvents` 丢弃并登记到 `fabricated`。
 *
 * **为什么被取代（H284，所有者裁定逐字）**：「这个程度的校验不该存在。事实性的校验没问题，但是语义生长是正常的。」
 * 这条判据把同义替换／概括／抽象／加连接词一并判成编造（H283 那批 42 条摘要里 30 条被它拦），属误杀。
 * 现役判据＝`fact-check.ts:checkFactFaithfulness`（只查数字与时间／专名与实体／动作对象）。
 * 本函数**保留**（不删）以便新旧对照，但运行时调用点已全部改线（`daypart-close-tidy.ts`／`topic-agent.ts`）。
 *
 * ## 纪律
 * - **纯函数**：不读文件／环境／时钟，不调模型，不取随机；入参不动，返回冻结新对象。
 * - **不兜底**：注入缺失／形状不对 ⇒ 抛并点名；不拿空实现顶。
 * - **零云端**：本件没有任何网络调用（云端对照只在 `_tmp/h275` 的离线脚本里）。
 */

/** 统一抛法（同仓 `core/memory` 风格：`[memory] ` 前缀）。 */
function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// ─────────────────────────────────────────────────────────────────────────────
// 参数（与 `app/data/topic-merge.json` 同值；`h275-theme-topic-check` T1 逐项比对）
// ─────────────────────────────────────────────────────────────────────────────

/** 主旨模板（简报逐字）。 */
export const THEME_TEMPLATE = '他提{对象}，{结果}';
/** 主旨字数上限（简报逐字「≤25 字」）。 */
export const THEME_MAX_CHARS = 25;
/** 事件句子不超过这个条数 ⇒ 全部给（简报「≤6 条以内直接给」）。 */
export const THEME_DIRECT_MAX = 6;
/** 超过 `THEME_DIRECT_MAX` 时保留的首句数。 */
export const THEME_HEAD = 2;
/** 超过 `THEME_DIRECT_MAX` 时保留的末句数。 */
export const THEME_TAIL = 2;
/** 取「对象」时实词的词性优先序：先名词性（n*），退化到动词性（v*）。 */
export const THEME_OBJECT_POS_ORDER = Object.freeze(['n', 'v'] as const);
/** 结果词（状态标签）：兑现 ⇒ 前者；未兑现 ⇒ 后者。 */
export const THEME_STATE_LABELS = Object.freeze({ fulfilled: '兑现了', open: '没兑现' } as const);
/** 编造校验的重叠下限（简报逐字 0.5）。 */
export const THEME_FAITHFUL_MIN = 0.5;
/** 编造校验豁免的结构词（模板措辞与状态标签；对象／动作不豁免）。 */
export const THEME_SCAFFOLD = Object.freeze(['他提', '提', '兑现', '没'] as const);

/**
 * 一个事件句子（本件只用 `text`／`speaker`；`id` 可选，用于读数对账）。
 *
 * 〔H323〕`t`：句子时刻，**epoch 秒**（与语料 `row.t` 及 `segment-clauses.ts:ClauseSentence.t`
 * 同一单位——语料里 `t * 1000` 才是毫秒）。**可选**：`t` 缺省＝「无时间信息」，
 * 下游 `splitClauses` 规则②（同说话人时间差 > 阈值才断）据此不触发；旧数据／旧夹具照旧。
 */
export interface EventSentence {
  readonly id?: string;
  readonly text: string;
  readonly speaker?: string;
  readonly t?: number;
}

/** 一个实词（调用方注入；`pos` 是词性表里原样的标签，本件只看前缀）。 */
export interface ContentWord {
  readonly w: string;
  readonly pos: string;
}

/** 实词取法（**注入**：本件不读词性表、不读文件）。 */
export type ContentWordsOf = (texts: readonly string[]) => readonly ContentWord[];

/** 取句读数：实际用到的句子与是否截断。 */
export interface ThemeContext {
  readonly sentences: readonly EventSentence[];
  readonly truncated: boolean;
  readonly sentenceCount: number;
}

/** 主旨生成入参。 */
export interface ThemeOfEventRequest {
  readonly eventId: string;
  readonly sentences: readonly EventSentence[];
  /** 事件是否见过「兑现」（`Event.state === 'closed'`）。 */
  readonly fulfilled: boolean;
  readonly contentWordsOf: ContentWordsOf;
}

/** 主旨（成功）。 */
export interface ThemeOfEventOk {
  readonly status: 'ok';
  readonly eventId: string;
  /** 一句主旨（≤`THEME_MAX_CHARS` 字）。 */
  readonly theme: string;
  /** 生成方式：运行时只允许规则兜底。 */
  readonly source: 'rule';
  /** 对象（原文里有的实词）。 */
  readonly object: string;
  /** 对象的词性（词性表原样）。 */
  readonly objectPos: string;
  /** 结果状态。 */
  readonly outcome: 'fulfilled' | 'open';
  /** 结果词（`兑现了`／`没兑现`）。 */
  readonly resultLabel: string;
  /** 是否截断（事件句子 > `THEME_DIRECT_MAX`）。 */
  readonly truncated: boolean;
  readonly sentenceCount: number;
  readonly usedSentenceIds: readonly string[];
}

/** 主旨（拒绝生成：不硬造）。 */
export interface ThemeOfEventRejected {
  readonly status: 'rejected';
  readonly eventId: string;
  readonly reason: 'no-sentence' | 'no-content-word';
  readonly truncated: boolean;
  readonly sentenceCount: number;
  readonly usedSentenceIds: readonly string[];
}

export type ThemeOfEventResult = ThemeOfEventOk | ThemeOfEventRejected;

/** 编造校验读数。 */
export interface ThemeFaithfulness {
  /** 全部实词都过 ⇒ true。 */
  readonly ok: boolean;
  /** 该主旨串里被校验的实词（已去掉结构词）。 */
  readonly checked: readonly string[];
  /** 不过的词（编造证据）。 */
  readonly offenders: readonly string[];
  /** 该主旨整体与原文的字二元组覆盖率（**只作读数**，判据是逐词）。 */
  readonly coverage: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// 归一化与字二元组（与 topic-stream.ts 同一口径的**另一份**实现：
// memory 层不互相 import 私有工具，避免多一个环；两处口径由 h275 自检 T6 对齐）
// ─────────────────────────────────────────────────────────────────────────────

/** 归一化：去空白与标点（只作比较面，不改写落盘的主旨原文）。 */
export function normalizeForCompare(text: string): string {
  if (typeof text !== 'string') fail(`normalizeForCompare 须为字符串：${JSON.stringify(text)}`);
  return text.replace(/[\s。，、！？；：,.!?;:「」“”"'（）()《》【】\-—…·]/gu, '');
}

/** 字二元组集合（归一化后；单字 ⇒ 单元素集合）。 */
export function bigramsOf(text: string): ReadonlySet<string> {
  const normalized = normalizeForCompare(text);
  if (normalized.length === 0) return new Set();
  if (normalized.length === 1) return new Set([normalized]);
  const grams = new Set<string>();
  for (let i = 0; i + 1 < normalized.length; i += 1) grams.add(normalized.slice(i, i + 2));
  return grams;
}

/** 词 w 对原文 texts 的字二元组**包含度**：`|bg(w) ∩ bg(texts)| / |bg(w)|`（w 空 ⇒ 0）。 */
export function bigramOverlap(texts: readonly string[], word: string): number {
  const wordGrams = bigramsOf(word);
  if (wordGrams.size === 0) return 0;
  const textGrams = new Set<string>();
  for (const text of texts) for (const gram of bigramsOf(text)) textGrams.add(gram);
  let shared = 0;
  for (const gram of wordGrams) if (textGrams.has(gram)) shared += 1;
  return shared / wordGrams.size;
}

// ─────────────────────────────────────────────────────────────────────────────
// 取句 / 取对象 / 出主旨
// ─────────────────────────────────────────────────────────────────────────────

function assertSentences(sentences: readonly EventSentence[]): void {
  if (!Array.isArray(sentences)) fail(`sentences 须为数组：${JSON.stringify(sentences)}`);
  for (const [index, sentence] of sentences.entries()) {
    if (!isRecord(sentence) || typeof sentence.text !== 'string' || sentence.text.length === 0) {
      fail(`sentences[${String(index)}].text 须为非空串：${JSON.stringify(sentence)}`);
    }
    if (sentence.id !== undefined && (typeof sentence.id !== 'string' || sentence.id.length === 0)) {
      fail(`sentences[${String(index)}].id 须为非空串或省略：${JSON.stringify(sentence.id)}`);
    }
  }
}

/**
 * 取句：≤ `THEME_DIRECT_MAX` 条全给；更长取首 `THEME_HEAD` ＋末 `THEME_TAIL`，标 `truncated`。
 * 不改写入参句子，返回的 `sentences` 是原对象的引用（只读）。
 */
export function themeContextOf(sentences: readonly EventSentence[]): ThemeContext {
  assertSentences(sentences);
  const sentenceCount = sentences.length;
  // 〔H285 订正〕取消截断：所有者裁定「为什么要截断？」。
  // 一个对话段通常 4–10 句、超长也就几十句（几百字），模型完全吃得下；
  // 而截断会把"摘要所描述的那个中间对话"整段丢掉，是摘要质量低的主因之一。
  return Object.freeze({ sentences: Object.freeze([...sentences]), truncated: false, sentenceCount });
}

/** 按词性优先序取「对象」：`order` 里靠前的词性先扫，同一词性取原文序第一个。无命中 ⇒ null。 */
export function pickObject(words: readonly ContentWord[], order: readonly string[] = THEME_OBJECT_POS_ORDER): ContentWord | null {
  if (!Array.isArray(words)) fail(`pickObject.words 须为数组：${JSON.stringify(words)}`);
  for (const prefix of order) {
    for (const word of words) {
      if (typeof word.w !== 'string' || word.w.length === 0) fail(`实词.w 须为非空串：${JSON.stringify(word)}`);
      if (typeof word.pos !== 'string' || word.pos.length === 0) fail(`实词.pos 须为非空串：${JSON.stringify(word)}`);
      if (word.pos.startsWith(prefix)) return word;
    }
  }
  return null;
}

function requireContentWordsOf(value: ContentWordsOf | undefined): ContentWordsOf {
  if (typeof value !== 'function') {
    fail(`缺注入 contentWordsOf（实词取法，由调用方注入；本件不自造空实现）：${JSON.stringify(value)}`);
  }
  return value;
}

/** 按模板拼主旨；对象过长时截对象保结果词，保证 ≤ `THEME_MAX_CHARS`。 */
function composeTheme(object: string, resultLabel: string): string {
  const fixed = `他提，${resultLabel}`.length;
  const room = THEME_MAX_CHARS - fixed;
  const kept = room > 0 ? object.slice(0, room) : '';
  return `他提${kept}，${resultLabel}`;
}

/**
 * **一个事件 → 一句主旨**（规则兜底，零模型）。
 *
 * 句子里取不到实词 ⇒ `status:'rejected'`（不硬造对象，也不编「某件事」）；调用方自行决定要不要登记。
 */
export function themeOfEvent(request: ThemeOfEventRequest): ThemeOfEventResult {
  if (!isRecord(request)) fail(`themeOfEvent 入参须为对象：${JSON.stringify(request)}`);
  const { eventId } = request;
  if (typeof eventId !== 'string' || eventId.length === 0) fail(`themeOfEvent.eventId 须为非空串：${JSON.stringify(eventId)}`);
  if (typeof request.fulfilled !== 'boolean') fail(`themeOfEvent.fulfilled 须为布尔：${JSON.stringify(request.fulfilled)}`);
  const contentWordsOf = requireContentWordsOf(request.contentWordsOf);
  const context = themeContextOf(request.sentences);
  const usedSentenceIds = context.sentences.map((sentence, index) => {
    const id = sentence.id;
    return typeof id === 'string' && id.length > 0 ? id : `#${String(index + 1)}`;
  });
  const resultParts = {
    eventId,
    truncated: context.truncated,
    sentenceCount: context.sentenceCount,
    usedSentenceIds: Object.freeze(usedSentenceIds),
  };
  if (context.sentenceCount === 0) {
    return Object.freeze({ status: 'rejected' as const, reason: 'no-sentence' as const, ...resultParts });
  }
  const words = contentWordsOf(context.sentences.map((sentence) => sentence.text));
  if (!Array.isArray(words)) fail(`contentWordsOf 须返回数组：${JSON.stringify(words)}`);
  const object = pickObject(words);
  if (object === null) {
    return Object.freeze({ status: 'rejected' as const, reason: 'no-content-word' as const, ...resultParts });
  }
  const outcome: 'fulfilled' | 'open' = request.fulfilled ? 'fulfilled' : 'open';
  const resultLabel = THEME_STATE_LABELS[outcome];
  const theme = composeTheme(object.w, resultLabel);
  return Object.freeze({
    status: 'ok' as const,
    ...resultParts,
    theme,
    source: 'rule' as const,
    object: object.w,
    objectPos: object.pos,
    outcome,
    resultLabel,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 编造校验（规则版与云端版同一道关）
// ─────────────────────────────────────────────────────────────────────────────

function scaffoldSet(): ReadonlySet<string> {
  return new Set(THEME_SCAFFOLD);
}

/**
 * **编造校验**：主旨里除结构词外的每个实词，必须逐字出现于原文，或字二元组包含度 ≥ 0.5。
 *
 * @deprecated（H284）逐内容词二元组重叠判据把语义生长（同义替换／概括／抽象／换说法）判成编造，属误杀；
 * 现役判据是 `fact-check.ts:checkFactFaithfulness`（只查事实三类）。本函数保留便于新旧对照，运行时不再调用。
 * @param theme 待校验主旨（规则版／云端版都走这里）
 * @param texts 该事件**全部**句子原文（校验面不截断：截断只影响生成，不影响「原文里有没有」）
 * @param contentWordsOf 实词取法（注入）
 */
export function checkThemeFaithfulness(
  theme: string,
  texts: readonly string[],
  contentWordsOf: ContentWordsOf,
): ThemeFaithfulness {
  if (typeof theme !== 'string' || theme.length === 0) fail(`checkThemeFaithfulness.theme 须为非空串：${JSON.stringify(theme)}`);
  if (!Array.isArray(texts) || texts.some((text) => typeof text !== 'string')) {
    fail(`checkThemeFaithfulness.texts 须为字符串数组：${JSON.stringify(texts)}`);
  }
  const wordsOf = requireContentWordsOf(contentWordsOf);
  const scaffold = scaffoldSet();
  const normalizedTexts = texts.map((text) => normalizeForCompare(text));
  const joined = normalizedTexts.join('');
  const words = wordsOf([theme]);
  if (!Array.isArray(words)) fail(`contentWordsOf 须返回数组：${JSON.stringify(words)}`);
  const checked: string[] = [];
  const offenders: string[] = [];
  for (const word of words) {
    if (scaffold.has(word.w)) continue;
    checked.push(word.w);
    const verbatim = normalizedTexts.some((text) => text.includes(normalizeForCompare(word.w)));
    if (verbatim) continue;
    if (bigramOverlap(texts, word.w) >= THEME_FAITHFUL_MIN) continue;
    offenders.push(word.w);
  }
  const themeGrams = bigramsOf(theme);
  let shared = 0;
  const textGrams = new Set<string>();
  for (const gram of bigramsOf(joined)) textGrams.add(gram);
  for (const gram of themeGrams) if (textGrams.has(gram)) shared += 1;
  const coverage = themeGrams.size === 0 ? 0 : shared / themeGrams.size;
  return Object.freeze({
    ok: offenders.length === 0,
    checked: Object.freeze(checked),
    offenders: Object.freeze(offenders),
    coverage,
  });
}

/** 一件事件的主旨读数：生成结果 ＋（成功时的）编造校验。 */
export interface EventThemeReading {
  readonly eventId: string;
  readonly generated: ThemeOfEventResult;
  /** 成功时有值；拒绝时为 null。 */
  readonly faithfulness: ThemeFaithfulness | null;
  /** 主旨被丢弃的原因（成功且校验通过 ⇒ null）。 */
  readonly discarded: 'no-sentence' | 'no-content-word' | 'fabricated' | null;
}

/**
 * 批量出主旨并登记丢弃项：逐事件生成 → 校验 → 过不了就记 `discarded`（不静默吞掉）。
 * `source` 固定 `'rule'`（运行时只允许规则兜底）。
 */
export function themesOfEvents(requests: readonly ThemeOfEventRequest[]): readonly EventThemeReading[] {
  // 用 `as unknown` 只做形状判断，不让 `Array.isArray` 把 readonly 数组窄化成 `any[]`（会丢元素类型）
  if (!Array.isArray(requests as unknown)) fail(`themesOfEvents 须为数组：${JSON.stringify(requests)}`);
  const out: EventThemeReading[] = [];
  for (const request of requests) {
    const generated = themeOfEvent(request);
    if (generated.status !== 'ok') {
      out.push(Object.freeze({ eventId: generated.eventId, generated, faithfulness: null, discarded: generated.reason }));
      continue;
    }
    const texts = request.sentences.map((sentence) => sentence.text);
    const faithfulness = checkThemeFaithfulness(generated.theme, texts, request.contentWordsOf);
    out.push(Object.freeze({
      eventId: generated.eventId,
      generated,
      faithfulness,
      discarded: faithfulness.ok ? null : ('fabricated' as const),
    }));
  }
  return Object.freeze(out);
}
