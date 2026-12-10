/**
 * core/memory/token-index.ts —— 词元库：双索引（CJK／拉丁）＋抽词（整词最长匹配／词根归并／**只落词表有证据的整词**）。口径：`team/spec-memory.md` §2.3（F4 后待订正，见 `app/reports/f4-tokens.md`）。flexsearch 0.8.212 实测（`app/reports/w-token-probe.md`）：选项名是 `encoder`（`Charset.CJK`／`Charset.Normalize`≡`latin:simple`），不是 `encode`；中文 `strict`（CJK 逐字，四策略等价）、拉丁 `forward`（`strict` 漏 `miss→missing`）。
 *
 * **F4（2026-10-17，三轮按核验意见修订）抽取器口径**：去虚词（**虚词处＝硬边界**）→ 逐个**连续内容跨度**做词表最长匹配（整词、不重叠、词根归并）
 * → **只保留词表里查得到的词元**；无词表证据的残段**一律不进 `tokens`**（残段原样交 `residualSpans` 供报告／诊断，**不切片**）。
 * 虚词硬边界是对二轮反例的修订：二轮先删虚词再拼成一段，`风很大` 被删成 `风大` 后归并出 `刮风`（跨度跨了被删虚词的位置，原文没有这个词）。
 * 现在匹配只在一个连续内容跨度内进行：每个词元的**命中跨度都是原文连续子串**（规范形可能因词根归并与原文不同形，如 `睡觉 → 睡眠`）。
 * 原「2–4 字滑窗＋短语合并」与一轮的「残段按 2 字平铺切分」都已退场：两者的共同产物是跨词片段（「界检测到」「到用」「户连」），检索不可用。
 * 词表＝`app/data/synonyms.json` 的 `zh` 组 roots（归并到 `roots[0]`）＋ `app/data/word-class.json` 的 `state`／`event`／`entity`
 * （`garble.ts` 的 `loadWordClass` 同源读盘，**不手写词表**）；虚词＝`synonyms.json` 的 `stopwords`。
 * 排序＝**档（团队构造：多字整词 → 单字整词）** → 次数降序 → 词长降序 → 首现位置升序；后三维沿用旧口径。
 * 词表覆盖不足导致的条数偏低是**数据侧依赖**，登记在 `app/reports/f4-tokens.md` §6，不在本文件兜底、不补数。
 * `FRAG_MAX`／`PHRASE_MIN`（滑窗与短语合并）已随滑窗退场；`TOKEN_TOP`（取前 8）不变。
 */
import { readFileSync } from 'node:fs';
import { Charset, Index } from 'flexsearch';
import { wordClassTable, type WordClassTable } from './garble.js';
export type TokenizeStrategy = 'strict' | 'forward' | 'reverse' | 'full';
export const ZH_TOKENIZE: TokenizeStrategy = 'strict', LAT_TOKENIZE: TokenizeStrategy = 'forward';
export type Lang = 'zh' | 'lat'; export type SynonymLang = 'zh' | 'en' | 'fr'; export type TokenDoc = { readonly id: string; readonly text: string };
export type TokenIndexes = { readonly zh: Index; readonly lat: Index }; export type SynonymGroup = { readonly id: string; readonly lang: string; readonly roots: readonly string[] };
export type SynonymTable = { readonly version: number; readonly groups: readonly SynonymGroup[]; readonly stopwords?: Readonly<Record<string, readonly string[]>> };
export const SYNONYMS_FILE = 'app/data/synonyms.json';
/** 最小词元长度（§2.3「2–4 字片段」的下界）：现在只用于拉丁词最短长度与 `maxLen` 下界，CJK 侧不再据此切片。 */ export const FRAG_MIN = 2;
/** 取前 8（§2.3）；小抄侧上限另由尺子 `maxItems` 给。 */ export const TOKEN_TOP = 8;
/** 内容词表类别（`word-class.json`）：状态／事件／实体——不含 `function`（那是虚词，已在去虚词一步剔掉）。 */ export const CONTENT_CLASSES = ['state', 'event', 'entity'] as const;
const CJK_FACE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/u, LATIN_FACE = /[A-Za-z\u00C0-\u024F]/u;
const CLAUSE = /[，。！？；：、,.!?;:\r\n]+/u;
const CJK_RUN = /[\u3400-\u4DBF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]+/gu, LATIN_WORD = /[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'-]*/gu;
export function createTokenIndexes(): TokenIndexes { return { zh: new Index({ encoder: Charset.CJK, tokenize: ZH_TOKENIZE }), lat: new Index({ encoder: Charset.Normalize, tokenize: LAT_TOKENIZE }) }; }
export function routeLang(text: string): Lang { return CJK_FACE.test(text) ? 'zh' : 'lat'; }
export function dispatch(text: string): Lang[] { const zh = CJK_FACE.test(text), lat = LATIN_FACE.test(text); return zh && lat ? ['zh', 'lat'] : zh ? ['zh'] : ['lat']; }
export function addDocuments(indexes: TokenIndexes, docs: readonly TokenDoc[]): void { for (const doc of docs) for (const lang of dispatch(doc.text)) indexes[lang].add(doc.id, doc.text); }
export function searchBlock(indexes: TokenIndexes, query: string, lang: Lang = routeLang(query), limit?: number): string[] { const hits = indexes[lang].search(query, limit === undefined ? {} : { limit }) as unknown as readonly (string | number)[]; return hits.map(String); }
export function fold(text: string): string { return text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase(); }
/** 读词根表：缺文件／形状不符即抛（不兜底、不内置默认表）。 */
export function loadSynonymTable(file: string = SYNONYMS_FILE): SynonymTable {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as { version?: unknown; groups?: unknown; stopwords?: unknown };
  const bad = (why: string): never => { throw new Error(`词根表${why}：${file}`); };
  const str = (v: unknown, where: string): string => (typeof v === 'string' && v !== '' ? v : bad(`${where} 缺或非字符串`));
  if (typeof raw.version !== 'number' || !Array.isArray(raw.groups)) bad('缺 version（number）或 groups（array）');
  const groups = (raw.groups as unknown[]).map((g, i): SynonymGroup => {
    const it = g as { id?: unknown; lang?: unknown; roots?: unknown };
    const roots = Array.isArray(it.roots) && it.roots.length > 0 ? it.roots : bad(`g[${String(i)}].roots 缺或非数组`);
    return { id: str(it.id, `g[${String(i)}].id`), lang: str(it.lang, `g[${String(i)}].lang`), roots: roots.map((r) => str(r, `g[${String(i)}].roots`)) };
  });
  return { version: raw.version as number, groups, ...(raw.stopwords === undefined ? {} : { stopwords: raw.stopwords as SynonymTable['stopwords'] }) };
}
const normRaw = (text: string): string => text.normalize('NFC').toLowerCase();
/** 词根匹配层：`0`＝整词相等；`1`＝原字面子串；`2`＝折叠后子串。越小越可信。拉丁侧表内语种只在 en／fr 组里按「匹配层 → 词根更长 → 表内更靠前」取一个，判不出＝不展开。 */
function rootTier(query: string, root: string): number | undefined { const q = normRaw(query), r = normRaw(root); return q === r ? 0 : q.includes(r) ? 1 : fold(query).includes(fold(root)) ? 2 : undefined; }
function latinLangOf(query: string, table: SynonymTable): SynonymLang | undefined {
  const hits: { tier: number; len: number; order: number; lang: SynonymLang }[] = [];
  for (const [order, g] of table.groups.entries()) if (g.lang === 'en' || g.lang === 'fr') for (const r of g.roots) { const tier = rootTier(query, r); if (tier !== undefined) hits.push({ tier, len: r.length, order, lang: g.lang as SynonymLang }); }
  return hits.sort((a, b) => a.tier - b.tier || b.len - a.len || a.order - b.order)[0]?.lang;
}
export function resolveSynonymLangs(query: string, table: SynonymTable, lang?: string): string[] {
  const has = (want: string): boolean => table.groups.some((g) => g.lang === want), latin = (): string[] => { const found = latinLangOf(query, table); return found === undefined ? [] : [found]; };
  if (lang === 'lat') return latin(); if (lang !== undefined) return has(lang) ? [lang] : [];
  return routeLang(query) === 'zh' ? (has('zh') ? ['zh'] : []) : latin();
}
export function expandTerms(query: string, table: SynonymTable, lang?: string): string[] {
  const out = [query], folded = fold(query), langs = resolveSynonymLangs(query, table, lang);
  for (const g of table.groups) if (langs.includes(g.lang) && g.roots.some((r) => folded.includes(fold(r)))) for (const r of g.roots) if (!out.includes(r)) out.push(r);
  return out;
}
export function searchWithSynonyms(indexes: TokenIndexes, query: string, table: SynonymTable): string[] { const lang = routeLang(query), out: string[] = []; for (const term of expandTerms(query, table, lang)) for (const id of searchBlock(indexes, term, lang)) if (!out.includes(id)) out.push(id); return out; }

let shared: TokenIndexes | undefined;
/** id → 实际入过的索引：覆盖时先按旧记录清（跨字符面也不留残影），删除只删真在的。 */
const indexed = new Map<string, Lang[]>();
export function tokenIndexes(): TokenIndexes { shared ??= createTokenIndexes(); return shared; }
export function removeMemory(id: string): void { const indexes = tokenIndexes(); for (const lang of indexed.get(id) ?? []) indexes[lang].remove(id); indexed.delete(id); }
export function addMemory(id: string, text: string): void { removeMemory(id); const indexes = tokenIndexes(), langs = dispatch(text); for (const lang of langs) indexes[lang].add(id, text); indexed.set(id, langs); }
export function search(query: string, k?: number): string[] { const indexes = tokenIndexes(), table = loadSynonymTable(), out: string[] = []; for (const lang of dispatch(query)) for (const term of expandTerms(query, table, lang)) for (const id of searchBlock(indexes, term, lang)) if (!out.includes(id)) out.push(id); return k === undefined ? out : out.slice(0, k); }

/** 一张「词形（`fold` 后）→ 规范形」表：词根表 `zh` 组归并到 `roots[0]`；内容词表（state／event／entity）原样＝自身。 */
export interface KeywordLexicon { readonly canon: ReadonlyMap<string, string>; readonly maxLen: number }
const lexicons = new WeakMap<SynonymTable, WeakMap<WordClassTable, KeywordLexicon>>();
/** 建（并缓存）合并词表；词表件缺／形状不符 ⇒ `wordClassTable` 抛（不兜底、不内置默认词）。 */
export function keywordLexicon(table: SynonymTable, words: WordClassTable = wordClassTable()): KeywordLexicon {
  let byWords = lexicons.get(table);
  if (byWords === undefined) { byWords = new WeakMap(); lexicons.set(table, byWords); }
  const hit = byWords.get(words); if (hit !== undefined) return hit;
  const canon = new Map<string, string>();
  for (const g of table.groups) if (g.lang === 'zh') for (const r of g.roots) { const key = fold(r); if (!canon.has(key)) canon.set(key, g.roots[0]); }
  for (const cls of CONTENT_CLASSES) for (const w of words.words[cls]) { const key = fold(w); if (!canon.has(key)) canon.set(key, w); }
  const lex: KeywordLexicon = { canon, maxLen: Math.max(FRAG_MIN, ...[...canon.keys()].map((k) => [...k].length)) };
  byWords.set(words, lex); return lex;
}
/** 词表命中的一个整词：`form`＝规范形，`at`＝在所在**连续内容跨度**内的首字下标，`size`＝吃掉的字数。 */
export interface AttestedWord { readonly form: string; readonly at: number; readonly size: number }
export interface ContentScan { readonly words: readonly AttestedWord[]; readonly residual: readonly string[] }
/** 一段原文按**被删虚词的位置**切成若干连续内容跨度：虚词是硬边界，跨度的匹配不跨越它（否则会拼出原文没有的跨虚词词）。 */
export function contentSpans(run: string, stopZh: ReadonlySet<string>): string[] {
  const spans: string[] = []; let cur = '';
  for (const ch of run) { if (stopZh.has(ch)) { if (cur !== '') spans.push(cur); cur = ''; } else cur += ch; }
  if (cur !== '') spans.push(cur);
  return spans;
}
/** 一段（已去虚词）内容的分段：从段首起吃「词表能命中的最长词」（不重叠、归并到规范形）；未命中的字攒成残段**原样记录、不切片**。 */
function scanContent(run: string, lex: KeywordLexicon): ContentScan {
  const chars = [...run], words: AttestedWord[] = [], residual: string[] = [];
  let i = 0, gap = '';
  while (i < chars.length) {
    let form: string | undefined, size = 0;
    for (let len = Math.min(lex.maxLen, chars.length - i); len >= 1; len -= 1) {
      const got = lex.canon.get(fold(chars.slice(i, i + len).join('')));
      if (got !== undefined) { form = got; size = len; break; }
    }
    if (form === undefined) { gap += chars[i] ?? ''; i += 1; continue; }
    if (gap !== '') { residual.push(gap); gap = ''; }
    words.push({ form, at: i, size }); i += size;
  }
  if (gap !== '') residual.push(gap);
  return { words, residual };
}
/** 词表分段后的整词序列（**只有词表证据的词元**；无证据残段不在这里出现）。 */
export function segmentContent(run: string, lex: KeywordLexicon): readonly AttestedWord[] { return scanContent(run, lex).words; }
/** 同一段里**没有词表证据的残段**（原样整段返回，不切片、不进 `tokens`）：报告／诊断用，不参与抽取。 */
export function residualSpans(run: string, lex: KeywordLexicon): readonly string[] { return scanContent(run, lex).residual; }
type Tally = { n: number; at: number };
/** 排序档（**团队构造**）：0＝多字整词；1＝单字整词（单字命中面太广，排最后）。 */
const tierOf = (form: string): number => ([...form].length >= FRAG_MIN ? 0 : 1);
/**
 * 抽关键词（F4）：按虚词切成**连续内容跨度** → 跨度内词表最长匹配（整词、不重叠、词根归并）→ 只留有词表证据的词元 → 排序取前 `top`。
 * 排序：档（上）→ 次数降序 → 词长降序 → 首现位置升序。**不补足**（抽到几条算几条，空数组合法）。
 * 无词表证据的残段**不输出**（`residualSpans` 可查），故不会产出「界检测到」「到用」这类跨词片段；
 * 匹配也不跨被删虚词（虚词是硬边界），故不会把 `风|很|大` 拼成 `风大 → 刮风`。
 */
export function extractTokens(text: string, table: SynonymTable = loadSynonymTable(), top: number = TOKEN_TOP, words: WordClassTable = wordClassTable()): string[] {
  if (top <= 0 || text === '') return [];
  const lex = keywordLexicon(table, words), stopZh = new Set(table.stopwords?.['zh'] ?? []);
  const stopLat = new Set([...(table.stopwords?.['en'] ?? []), ...(table.stopwords?.['fr'] ?? [])]);
  const tally = new Map<string, Tally>(); let at = 0;
  const take = (form: string): void => {
    if (form === '' || stopZh.has(form) || stopLat.has(fold(form))) return;
    const cur = tally.get(form);
    if (cur === undefined) tally.set(form, { n: 1, at }); else cur.n += 1;
    at += 1;
  };
  for (const raw of text.split(CLAUSE)) {
    for (const m of raw.matchAll(CJK_RUN)) for (const span of contentSpans(m[0], stopZh)) for (const unit of segmentContent(span, lex)) take(unit.form);
    // 拉丁词以空白／标点为界，词界由原文给出（不猜）；`fold` 后去停用词，短于 `FRAG_MIN` 丢弃。
    for (const m of raw.matchAll(LATIN_WORD)) { const word = fold(m[0]); if ([...word].length < FRAG_MIN) continue; take(lex.canon.get(word) ?? word); }
  }
  const charLen = (form: string): number => [...form].length;
  return [...tally].sort((a, b) => tierOf(a[0]) - tierOf(b[0]) || b[1].n - a[1].n || charLen(b[0]) - charLen(a[0]) || a[1].at - b[1].at).slice(0, top).map(([form]) => form);
}
