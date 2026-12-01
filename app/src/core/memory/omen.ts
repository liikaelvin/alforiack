/**
 * core/memory/omen.ts —— 〔H316〕**征兆检测（纯函数，零 I/O）**
 *
 * ## 口径
 * `team/spec-creed-induction.md` §一「信念立起来之前通常是有征兆的」／§三 三种征兆：
 * ```
 * ① 情绪冲击    本轮某维 |push| ≥ impactTheta（与心云工具的 θ 同源：0.9）
 * ② 表态式话语  该段摘要或原文命中 PROMISE 表（沿用事件层的表，值 import 不复制）或表态词表
 * ③ 对方强情绪  对方那一轮的推动量或情绪水平 ≥ otherHighTheta
 * ```
 * 三种**任一命中即算**；同时命中时按 ①＞②＞③ 取第一个（＝规格表里的行序），只回一条 Omen。
 *
 * ## 输入形状（与简报逐项对应）
 * ```
 * detectOmen({ peg, entries, pushes, promiseHits, config, segmentId? }) ⇒ Omen | null
 * ```
 * - `entries`：该桩下的段落（每段带 `segmentId`／`summary`／逐句原文／`at`）。★ 一段都没有 ⇒ `null`（没有可判的段落，
 *   不是「没有征兆」的结论——读数里 `why` 不编）。
 * - `pushes`：**这一轮的推动量集合**，三格：`self`（自己，逐维）／`other`（对方，逐维）／`otherLevels`（对方情绪水平）。
 *   为什么不写成一张扁平 `Record<string, number>`：①与③都要判「是谁的推动量」，扁平表里两边同维会撞键
 *   ⇒ 必须分格，否则③用的就是自己的数（那种实现会在自检 A2 被抓）。
 * - `promiseHits`：调用方**已经**判为承诺的原文片段（事件层 `PROMISE` 的命中，如「答应了」「明天」）。
 *   给了就一起算命中；没给就用 `config.promiseTable` 自己扫。两种来源都只当作「有没有命中」用。
 * - `config`：全部阈值与词表（`app/data/omen.json`，装载口在 `adapters/creed-config.ts`）。缺项／非法一律抛（不兜底）。
 * - `segmentId`：要判的是哪一段；缺省＝`at` 最大的那一段（本轮新落的段）。
 *
 * ## 判定细节（可核）
 * - 「原文」只扫**每句前 `sentenceMaxChars` 字**（句长上限，见数据件）：长句尾部偶然出现的「会」「想」不算表态。
 * - 「摘要」不打窗口（摘要本身 ≤30 字，见 `app/data/topic-store-schema.json:params.summaryMaxChars`）。
 * - 表态先扫摘要再扫原文；同一条目里第一个命中即为 `why` 的依据，句序号用**原文句号**（1 起）。
 * - ②扫的条目顺序＝`at` 升序的**倒序**（新的先看）：征兆取最近的一次表态。
 *
 * ## 纪律
 * - 纯函数：不读文件／环境／时钟／随机；入参不动，返回冻结新对象。
 * - 不兜底：`config` 缺阈值、词表不是数组、`pushes` 里有非有限数 ⇒ 抛并点名。
 * - 不解释语义：只回「哪一维／哪一句命中／命中哪个词」。征兆之后要不要立信念，是 `creed-recommend.ts` 的事。
 */

/** 统一抛法（同仓 `core/memory` 风格）。 */
function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 三种征兆（规格 §五 `omen.kind` 的三个取值，逐字）。 */
export const OMEN_KINDS = Object.freeze(['情绪冲击', '表态', '对方强情绪'] as const);
export type OmenKind = (typeof OMEN_KINDS)[number];

/** 一段的原文句（`no`＝段内句号，1 起，与 `TidyPegEntry.sentences` 同一口径）。 */
export interface OmenSentence {
  readonly no: number;
  readonly text: string;
}

/** 该桩下的一段（供判征兆；`summary` 与句号口径同 `topic-agent.ts:TidyPegEntry`）。 */
export interface OmenEntry {
  readonly segmentId: string;
  readonly summary: string;
  readonly sentences: readonly OmenSentence[];
  readonly at: number;
}

/** 这一轮的推动量集合（三格，见文件头「为什么不写扁平表」）。 */
export interface OmenPushSet {
  /** 自己：逐维推动量（键＝情绪维 id，如 `emo_surprise`）。 */
  readonly self: Readonly<Record<string, number>>;
  /** 对方：逐维推动量（缺＝没有这一项读数，不按 0 顶）。 */
  readonly other?: Readonly<Record<string, number>>;
  /** 对方：逐维情绪水平（缺＝没有这一项读数）。 */
  readonly otherLevels?: Readonly<Record<string, number>>;
}

/** 表态词表（承诺沿用 `PROMISE` 表；这里只放表白与划界两张）。 */
export interface OmenStatementWords {
  readonly declaration: readonly string[];
  readonly boundary: readonly string[];
}

/** 征兆判据的全部参数（`app/data/omen.json` 的 params 段）。 */
export interface OmenConfig {
  readonly impactTheta: number;
  readonly otherHighTheta: number;
  /** `PROMISE` 表的**正则源串**（由适配层从 `subconscious/event-points.ts:EVENT_EDGE_TABLES.PROMISE` 取，不复制）。 */
  readonly promiseTable: string;
  readonly statementWords: OmenStatementWords;
  /** 原文判定窗口：只扫每句前这么多字。 */
  readonly sentenceMaxChars: number;
}

/** 一次征兆（规格 §五 `omen` 段；`why` 是一句话理由）。 */
export interface Omen {
  readonly kind: OmenKind;
  readonly peg: string;
  readonly segmentId: string;
  /** 征兆时刻（epoch 毫秒；＝那一段的 `at`）。 */
  readonly at: number;
  /** 一句话：哪一维推了多少／哪一句命中哪个词。 */
  readonly why: string;
}

/** `detectOmen` 的入参。 */
export interface DetectOmenInput {
  readonly peg: string;
  readonly entries: readonly OmenEntry[];
  readonly pushes: OmenPushSet;
  readonly promiseHits?: readonly string[];
  readonly config: OmenConfig;
  /** 要判哪一段；缺省＝`at` 最大的一段。 */
  readonly segmentId?: string;
}

/** 校验一段的形状并返回它（`sentences` 逐句校验 `{no, text}`）。 */
function requireEntry(raw: unknown, path: string): OmenEntry {
  if (!isRecord(raw)) fail(`${path} 须为对象：${JSON.stringify(raw)}`);
  if (typeof raw.segmentId !== 'string' || raw.segmentId === '') fail(`${path}.segmentId 须为非空串`);
  if (typeof raw.summary !== 'string') fail(`${path}.summary 须为字符串`);
  if (!Array.isArray(raw.sentences)) fail(`${path}.sentences 须为数组`);
  const sentences: OmenSentence[] = raw.sentences.map((sentence, index) => {
    if (!isRecord(sentence) || typeof sentence.text !== 'string' || !Number.isInteger(sentence.no)) {
      fail(`${path}.sentences[${String(index)}] 须为 {no:整数, text:字符串}`);
    }
    return Object.freeze({ no: sentence.no as number, text: sentence.text });
  });
  return {
    segmentId: raw.segmentId as string,
    summary: raw.summary,
    sentences: Object.freeze(sentences),
    at: requireFiniteNumber(raw.at, `${path}.at`),
  };
}

function requireFiniteNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${path} 须为有限数：${JSON.stringify(value)}`);
  return value;
}

function requireWords(value: unknown, path: string): readonly string[] {
  if (!Array.isArray(value) || value.length === 0) fail(`${path} 须为非空字符串数组：${JSON.stringify(value)}`);
  const out: string[] = [];
  value.forEach((word, index) => {
    if (typeof word !== 'string' || word === '') fail(`${path}[${String(index)}] 须为非空串：${JSON.stringify(word)}`);
    out.push(word);
  });
  return Object.freeze(out);
}

/** 校验并按值冻结一份 config（坏 config 不静默当默认值）。 */
function requireConfig(raw: OmenConfig): OmenConfig {
  if (!isRecord(raw)) fail(`config 缺或非对象：${JSON.stringify(raw)}`);
  const impactTheta = requireFiniteNumber(raw.impactTheta, 'config.impactTheta');
  const otherHighTheta = requireFiniteNumber(raw.otherHighTheta, 'config.otherHighTheta');
  if (typeof raw.promiseTable !== 'string' || raw.promiseTable === '') fail('config.promiseTable 须为正则源串');
  // 语料里全是中文：不用 `u` 之外的标志，也不接受坏正则（坏正则 ⇒ 抛，不静默判「没命中」）。
  try {
    void new RegExp(raw.promiseTable);
  } catch (error) {
    fail(`config.promiseTable 不是合法正则：${error instanceof Error ? error.message : String(error)}`);
  }
  const words = raw.statementWords;
  if (!isRecord(words)) fail(`config.statementWords 须为对象：${JSON.stringify(words)}`);
  const statementWords = Object.freeze({
    declaration: requireWords(words.declaration, 'config.statementWords.declaration'),
    boundary: requireWords(words.boundary, 'config.statementWords.boundary'),
  });
  const sentenceMaxChars = requireFiniteNumber(raw.sentenceMaxChars, 'config.sentenceMaxChars');
  if (!Number.isInteger(sentenceMaxChars) || sentenceMaxChars < 1) {
    fail(`config.sentenceMaxChars 须为 ≥1 的整数：${JSON.stringify(sentenceMaxChars)}`);
  }
  return Object.freeze({ impactTheta, otherHighTheta, promiseTable: raw.promiseTable, statementWords, sentenceMaxChars });
}

/** 在一格里取绝对值最大的那一维；空格 ⇒ `null`（＝没有读数，不当 0）。 */
function maxDimensionOf(
  values: Readonly<Record<string, number>> | undefined,
  path: string,
): { dimension: string; value: number } | null {
  if (values === undefined) return null;
  if (!isRecord(values)) fail(`${path} 须为对象：${JSON.stringify(values)}`);
  const keys = Object.keys(values);
  if (keys.length === 0) return null;
  let best: { dimension: string; value: number } | null = null;
  for (const key of keys) {
    const value = requireFiniteNumber(values[key], `${path}.${key}`);
    if (best === null || Math.abs(value) > Math.abs(best.value)) best = { dimension: key, value };
  }
  return best;
}

/** 判一段里的表态命中：先摘要、再原文（每句前 `sentenceMaxChars` 字）。 */
interface StatementHit {
  readonly where: string;
  readonly word: string;
  readonly group: '承诺' | '表白' | '划界';
}

function statementHitOf(
  entry: OmenEntry,
  promiseRe: RegExp,
  config: OmenConfig,
  promiseHits: readonly string[],
): StatementHit | null {
  const summarize = (text: string): StatementHit | null => {
    for (const word of config.statementWords.declaration) {
      if (text.includes(word)) return { where: '', word, group: '表白' };
    }
    for (const word of config.statementWords.boundary) {
      if (text.includes(word)) return { where: '', word, group: '划界' };
    }
    const matched = promiseRe.exec(text);
    if (matched !== null) return { where: '', word: matched[1] ?? matched[0], group: '承诺' };
    return null;
  };

  const inSummary = summarize(entry.summary);
  if (inSummary !== null) return Object.freeze({ ...inSummary, where: '摘要' });
  for (const sentence of entry.sentences) {
    if (promiseHits.some((fragment) => fragment !== '' && sentence.text.includes(fragment))) {
      const fragment = promiseHits.find((item) => item !== '' && sentence.text.includes(item)) as string;
      return Object.freeze({ where: `原文第 ${String(sentence.no)} 句`, word: fragment, group: '承诺' as const });
    }
    const text = sentence.text.slice(0, config.sentenceMaxChars);
    const hit = summarize(text);
    if (hit !== null) return Object.freeze({ ...hit, where: `原文第 ${String(sentence.no)} 句` });
  }
  return null;
}

/**
 * **判征兆**（纯函数）。三种任一命中 ⇒ 一条 `Omen`；一条都没有 ⇒ `null`（＝这一段没有「事情要发生了」的信号）。
 *
 * @throws 入参形状不对／config 缺项／`pushes` 里有非有限数 —— 一律点名抛，不兜底。
 */
export function detectOmen(input: DetectOmenInput): Omen | null {
  if (!isRecord(input)) fail(`detectOmen 入参须为对象：${JSON.stringify(input)}`);
  const { peg, entries, pushes } = input;
  if (typeof peg !== 'string' || peg === '') fail(`detectOmen.peg 须为非空串：${JSON.stringify(peg)}`);
  if (!Array.isArray(entries)) fail(`detectOmen.entries 须为数组：${JSON.stringify(entries)}`);
  const config = requireConfig(input.config);
  if (!isRecord(pushes)) fail(`detectOmen.pushes 须为对象：${JSON.stringify(pushes)}`);

  let promiseRe: RegExp;
  try {
    promiseRe = new RegExp(config.promiseTable);
  } catch (error) {
    fail(`PROMISE 表编译失败：${error instanceof Error ? error.message : String(error)}`);
  }
  const promiseHits = input.promiseHits === undefined ? [] : input.promiseHits;
  if (!Array.isArray(promiseHits) || promiseHits.some((fragment) => typeof fragment !== 'string')) {
    fail(`detectOmen.promiseHits 须为字符串数组：${JSON.stringify(promiseHits)}`);
  }

  const ordered = entries
    .map((rawEntry, index) => {
      const entry = requireEntry(rawEntry, `entries[${String(index)}]`);
      return { entry, at: requireFiniteNumber(entry.at, `entries[${String(index)}].at`) };
    })
    .sort((left, right) => left.at - right.at);
  if (ordered.length === 0) return null;

  const target = input.segmentId === undefined
    ? ordered[ordered.length - 1]
    : ordered.find((item) => item.entry.segmentId === input.segmentId);
  if (target === undefined) {
    fail(`要判的段落不在 entries 里：segmentId=${JSON.stringify(input.segmentId)}`
      + `（本桩的段落：${ordered.map((item) => item.entry.segmentId).join('、')}）`);
  }

  const selfMax = maxDimensionOf(pushes.self, 'pushes.self');
  const otherPushMax = maxDimensionOf(pushes.other, 'pushes.other');
  const otherLevelMax = maxDimensionOf(pushes.otherLevels, 'pushes.otherLevels');

  // ① 情绪冲击：本轮（＝要判的那一段）某一维 |push| ≥ θ。
  if (selfMax !== null && Math.abs(selfMax.value) >= config.impactTheta) {
    return Object.freeze({
      kind: '情绪冲击' as const,
      peg,
      segmentId: target.entry.segmentId,
      at: target.at,
      why: `本轮 ${selfMax.dimension} 推动量 ${String(selfMax.value)} ≥ θ ${String(config.impactTheta)}`,
    });
  }

  // ② 表态式话语：从新到旧扫该桩的段落（征兆取最近的一次表态）。
  for (let position = ordered.length - 1; position >= 0; position -= 1) {
    const item = ordered[position];
    const hit = statementHitOf(item.entry, promiseRe, config, promiseHits);
    if (hit !== null) {
      return Object.freeze({
        kind: '表态' as const,
        peg,
        segmentId: item.entry.segmentId,
        at: item.at,
        why: `${hit.where}命中${hit.group}词「${hit.word}」`,
      });
    }
  }

  // ③ 对方强情绪：对方的推动量或情绪水平有一维够高（两项取较大的那个读数）。
  const otherBest = otherPushMax === null
    ? otherLevelMax
    : otherLevelMax === null
      ? otherPushMax
      : (Math.abs(otherLevelMax.value) > Math.abs(otherPushMax.value) ? otherLevelMax : otherPushMax);
  if (otherBest !== null && Math.abs(otherBest.value) >= config.otherHighTheta) {
    const which = otherBest === otherPushMax ? '推动量' : '情绪水平';
    return Object.freeze({
      kind: '对方强情绪' as const,
      peg,
      segmentId: target.entry.segmentId,
      at: target.at,
      why: `对方 ${otherBest.dimension} ${which} ${String(otherBest.value)} ≥ ${String(config.otherHighTheta)}`,
    });
  }

  return null;
}
