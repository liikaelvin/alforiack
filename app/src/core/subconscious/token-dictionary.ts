/**
 * core/subconscious/token-dictionary.ts —— 〔H143·dict → H147·dict〕**标准词库**的唯一读数处
 *
 * ## 它补的是什么
 * `sense-group.ts` 的词元层（`segmentWords(text, lexicon)`）在 `lexicon` 为空时只剩内置闭类表，
 * 于是「开完会趁脑子还热的时候写，别等下午」只能**逐字**成段（15 段），丢字后出现「只剩子」这类碎片。
 * 词表缺口不在切分件补（它是纯函数、词表由调用方注入，见该件文件头），本件把
 * `app/data/token-dictionary.json`（由 `app/scripts/h147-build-token-dict.mjs` 从 jieba 词典生成）读成
 * **调用方可以直接拼进 `SenseGroupSplitRequest.lexicon` 的词形串**。
 *
 * ## 口径（逐条带出处，不新造）
 * - 数据件形状 `{ words: [{ w, freq, pos }], merged: [{ w, freq, pos?, class? }], meta: {...} }`，见
 *   PLAN-run-mw7mpo2w-o6yw.md T1 与所有者裁定的「词库三层」。`meta.source` 逐字＝
 *   `来源 jieba 0.42.1 dict.txt，MIT；取词频前 3 万`（所有者给定的口径串，不是本件自定）。
 * - `words`＝标准库（jieba 词频前 3 万，原样）；`merged`＝合并词（H143 语料词快照去掉与标准同形者），
 *   **与标准词同级**：本件只把它们并进同一个词形串，不区分权重、不排序优先。
 * - **最长匹配优先**由**一次 union 交给切分件**实现：`lexicon` 里 dict 词形、`synonyms` 的 zh 根、
 *   `word-class` 四表词形**无序拼接**即可——`segmentWords` 内部按「词长降序、同级码点序」扫（`wordOrder`），
 *   同起点下更长的那个赢；故**来源之间的优先级在输出上不可观测**（PLAN §1 偏离 3 已写明）。
 * - **单字词现在合法**：标准库含 4,576 条单字（`我/会/的/都/在/等/们`…）。是否让单字也成「词」由**切分件开关**
 *   `singleCharWords`（默认 false）决定——本件只交词形，不改切分行为。
 * - 赋义词（`personal.assigned`）**不在数据件**：它由认知层给，按 `tierOf` 的最高档处理（H142/H146 既有链）。
 *
 * ## 纪律
 * - **不改切分件**：`app/src/core/subconscious/sense-group.ts` 的切点/成组规则不改（H147 只加默认关的开关）。
 * - **不兜底**：形状不符（缺键／类型不对／`pos` 不在数据件自带的标签表内／重复词形／`meta.source` 不符／
 *   `counts` 三数不符）一律抛并**点名**。不静默默认、不自动清洗。
 * - **纯注入**：本件只提供读数与词形串，不替调用方决定切分。
 */
import { readFileSync } from 'node:fs';

/** 数据件默认落点（相对进程 cwd；同 `sleep-params.ts:24` 的取法）。 */
export const TOKEN_DICTIONARY_FILE = 'app/data/token-dictionary.json';

/** `meta.source` 的期望值（所有者裁定给的口径串，逐字比对）。 */
export const TOKEN_DICTIONARY_SOURCE = '来源 jieba 0.42.1 dict.txt，MIT；取词频前 3 万';

/** `class` 的合法取值＝`app/data/word-class.json` 的四个类名（本件不新增类）。 */
export const TOKEN_DICTIONARY_CLASSES = ['function', 'state', 'event', 'entity'] as const;
export type TokenDictionaryClass = (typeof TOKEN_DICTIONARY_CLASSES)[number];

/** 一个标准库词条：`pos` 是 jieba 自带的词性标签（切片器不解释，定档在 `core/salience-wire.ts`）。 */
export interface TokenDictionaryEntry {
  readonly w: string;
  readonly freq: number;
  readonly pos: string;
}

/** 一个合并词条：`pos` 可缺（jieba 全库无此词 ⇒ 不猜；`meta.mergedSource.mergedNoPos` 记数）。 */
export interface TokenDictionaryMergedEntry {
  readonly w: string;
  readonly freq: number;
  readonly pos?: string;
  readonly class?: TokenDictionaryClass;
}

/** 一份词表（`meta` 只收本件要用的几格，其余键原样保留给人看）。 */
export interface TokenDictionary {
  readonly words: readonly TokenDictionaryEntry[];
  readonly merged: readonly TokenDictionaryMergedEntry[];
  readonly meta: {
    readonly source: string;
    readonly posTags: readonly string[];
    readonly counts: {
      readonly standard: number;
      readonly merged: number;
      readonly total: number;
      readonly [key: string]: unknown;
    };
    readonly [key: string]: unknown;
  };
}

/** 统一抛法（同仓 subconscious 风格）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const WORD_KEYS_REQUIRED: readonly string[] = ['w', 'freq', 'pos'];
const WORD_KEYS_ALLOWED: readonly string[] = ['w', 'freq', 'pos'];
const MERGED_KEYS_REQUIRED: readonly string[] = ['w', 'freq'];
const MERGED_KEYS_ALLOWED: readonly string[] = ['w', 'freq', 'pos', 'class'];

/**
 * 校验一个词条的 `freq`（非负整数）与 `w`（非空串，长度不限：单字合法、长词合法）。
 * 返回词形长度（按码点计，`[...word].length`）。
 */
function checkCommonFields(item: Record<string, unknown>, where: string, required: readonly string[], allowed: readonly string[]): string {
  for (const key of required) {
    if (!(key in item)) fail(`token-dictionary：${where} 缺键 ${key}`);
  }
  for (const key of Object.keys(item)) {
    if (!allowed.includes(key)) fail(`token-dictionary：${where} 有未定义键 ${key}`);
  }
  const word = item.w;
  if (typeof word !== 'string' || word === '') fail(`token-dictionary：${where}.w 应为非空字符串`);
  const freq = item.freq;
  if (typeof freq !== 'number' || !Number.isFinite(freq) || freq < 0 || !Number.isInteger(freq)) {
    fail(`token-dictionary：${where}.freq 应为非负整数，实为 ${JSON.stringify(freq)}`);
  }
  return word;
}

/**
 * 解析并**严格校验**一份词表（纯函数：不读盘）。
 * 不合即抛并点名是哪一条、哪一格——不给默认值。
 */
export function parseTokenDictionary(raw: unknown): TokenDictionary {
  if (!isRecord(raw)) fail('token-dictionary：顶层应为对象');
  const words = raw.words;
  const merged = raw.merged;
  const meta = raw.meta;
  if (!Array.isArray(words)) fail('token-dictionary：缺 `words` 数组');
  if (!Array.isArray(merged)) fail('token-dictionary：缺 `merged` 数组');
  if (!isRecord(meta)) fail('token-dictionary：缺 `meta` 对象');
  if (meta.source !== TOKEN_DICTIONARY_SOURCE) {
    fail(`token-dictionary：meta.source 应为「${TOKEN_DICTIONARY_SOURCE}」，实为 ${JSON.stringify(meta.source)}`);
  }
  const posTags = meta.posTags;
  if (!Array.isArray(posTags) || posTags.length === 0 || posTags.some((tag) => typeof tag !== 'string' || tag === '')) {
    fail('token-dictionary：meta.posTags 缺失或不是非空字符串数组（词性标签白名单须自带）');
  }
  const allowedPos = new Set(posTags as readonly string[]);
  const counts = meta.counts;
  if (!isRecord(counts) || typeof counts.standard !== 'number' || typeof counts.merged !== 'number' || typeof counts.total !== 'number') {
    fail('token-dictionary：meta.counts 缺 standard/merged/total（规模须自带读数）');
  }
  if (counts.standard !== words.length) {
    fail(`token-dictionary：meta.counts.standard=${String(counts.standard)} 与 words.length=${String(words.length)} 不符`);
  }
  if (counts.merged !== merged.length) {
    fail(`token-dictionary：meta.counts.merged=${String(counts.merged)} 与 merged.length=${String(merged.length)} 不符`);
  }
  if (counts.total !== words.length + merged.length) {
    fail(`token-dictionary：meta.counts.total=${String(counts.total)} 与 words+merged=${String(words.length + merged.length)} 不符`);
  }
  if (words.length === 0) fail('token-dictionary：words 为空（空词表不接受）');

  const seen = new Map<string, string>();
  const standard: TokenDictionaryEntry[] = [];
  for (const [index, item] of words.entries()) {
    const where = `words[${String(index)}]`;
    if (!isRecord(item)) fail(`token-dictionary：${where} 应是对象`);
    const word = checkCommonFields(item, where, WORD_KEYS_REQUIRED, WORD_KEYS_ALLOWED);
    const pos = item.pos;
    if (typeof pos !== 'string' || !allowedPos.has(pos)) {
      fail(`token-dictionary：${where}.pos=${JSON.stringify(pos)} 不在 meta.posTags 白名单内`);
    }
    if (seen.has(word)) fail(`token-dictionary：${where}.w=${JSON.stringify(word)} 与 ${String(seen.get(word))} 重复`);
    seen.set(word, where);
    standard.push(Object.freeze({ w: word, freq: item.freq as number, pos }));
  }

  const mergedEntries: TokenDictionaryMergedEntry[] = [];
  for (const [index, item] of merged.entries()) {
    const where = `merged[${String(index)}]`;
    if (!isRecord(item)) fail(`token-dictionary：${where} 应是对象`);
    const word = checkCommonFields(item, where, MERGED_KEYS_REQUIRED, MERGED_KEYS_ALLOWED);
    if (seen.has(word)) fail(`token-dictionary：${where}.w=${JSON.stringify(word)} 与 ${String(seen.get(word))} 重复（合并词与标准词不许同形）`);
    seen.set(word, where);
    const entry: { w: string; freq: number; pos?: string; class?: TokenDictionaryClass } = {
      w: word,
      freq: item.freq as number,
    };
    if ('pos' in item) {
      const pos = item.pos;
      if (typeof pos !== 'string' || !allowedPos.has(pos)) {
        fail(`token-dictionary：${where}.pos=${JSON.stringify(pos)} 不在 meta.posTags 白名单内`);
      }
      entry.pos = pos;
    }
    if ('class' in item) {
      const name = item.class;
      if (typeof name !== 'string' || !(TOKEN_DICTIONARY_CLASSES as readonly string[]).includes(name)) {
        fail(`token-dictionary：${where}.class=${JSON.stringify(name)} 不在 ${JSON.stringify(TOKEN_DICTIONARY_CLASSES)} 内`);
      }
      entry.class = name as TokenDictionaryClass;
    }
    mergedEntries.push(Object.freeze(entry));
  }

  return Object.freeze({
    words: Object.freeze(standard),
    merged: Object.freeze(mergedEntries),
    meta: Object.freeze({
      ...meta,
      source: TOKEN_DICTIONARY_SOURCE,
      posTags: Object.freeze([...allowedPos]),
      counts: Object.freeze({ ...counts, standard: words.length, merged: merged.length, total: words.length + merged.length }),
    }) as TokenDictionary['meta'],
  });
}

/** 读一份词表（`file` 缺省＝数据件默认落点；相对路径按进程 cwd 解析，同 `loadLifecycleParams`）。 */
export function loadTokenDictionary(file: string = TOKEN_DICTIONARY_FILE): TokenDictionary {
  const raw = readFileSync(file, 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    fail(`token-dictionary：${file} 不是合法 JSON（${String((error as Error).message)}）`);
  }
  return parseTokenDictionary(parsed);
}

/**
 * 供调用方拼 `lexicon` 的词形串：**标准词在前（频次序）、合并词在后**，去重；**含单字**。
 * 单字是否成「词」由切分件的 `singleCharWords` 开关决定（默认 false ⇒ 与 H143 行为逐字节相同）。
 */
export function dictionaryForms(dictionary: TokenDictionary): readonly string[] {
  const seen = new Set<string>();
  const forms: string[] = [];
  for (const entry of dictionary.words) {
    if (seen.has(entry.w)) continue;
    seen.add(entry.w);
    forms.push(entry.w);
  }
  for (const entry of dictionary.merged) {
    if (seen.has(entry.w)) continue;
    seen.add(entry.w);
    forms.push(entry.w);
  }
  return Object.freeze(forms);
}

/** 词形 → 词性（标准库与合并词合表；合并词无 `pos` 不登记，由调用方如实报出）。 */
export function posByForm(dictionary: TokenDictionary): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  for (const entry of dictionary.words) map.set(entry.w, entry.pos);
  for (const entry of dictionary.merged) {
    if (entry.pos !== undefined) map.set(entry.w, entry.pos);
  }
  return map;
}
