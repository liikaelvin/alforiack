/**
 * core/memory/garble.ts —— E2 内容侵蚀（`team/spec-memory.md` §10 内容侵蚀／§9.9／§9.11 强事件词）
 *
 * 规格原样句（§10）：按该条**当前模糊度**，把记忆文本里的**字**换成 **`▓`**，**比例 ＝ 模糊度**；
 * 替换顺序（先烂的在前）：**功能词 → 状态词 → 普通实词 → 实体与人称代词**；**人称代词与实体最后烂**。
 * 词表＝`app/data/word-class.json`；`hasStrongEvent` 供 E1 合并判据「强事件词至少重合一」（§9.11）。
 *
 * 纯函数：不写盘、不改入参；唯一 IO 是词表读盘（`loadWordClass`），可由 `table` 注入免盘，首次读盘后进程内缓存。
 *
 * 缺依据／团队构造（不自称已定）：
 * - 实体与人称代词由哪张表判 ⇒ §11-1 缺依据 ⇒ 另立第四表 `entity`（词取自仓内既有 `PEOPLE`），标 team-decision。
 * - 三表与 `entity` 都不命中的字 ⇒ 并入第 2 档（普通实词；§11-7「按排除法指派给事件词表」同向）。
 * - 档内先后 ⇒ 码位从左到右（规格未载）；替换数＝`round(可替换字数 × 模糊度)`（§10「比例＝模糊度」的取整）。
 * - 空白不替换、不进分母（§10 说「字」，空白不是字）。
 *
 * 数值出处：`0.9`＝派单「`fuzz≥0.9` 空串」；`0`＝派单「`fuzz=0` 逐字不变」；`30`＝派单「三张词表各 ≥30 词」。
 */
import { readFileSync } from 'node:fs';

export const WORD_CLASS_FILE = 'app/data/word-class.json';
/** §10 原字：被换上去的字符。 */ export const GARBLE_CHAR = '▓';
/** 派单原文「`fuzz≥0.9` 空串」。 */ export const GARBLE_EMPTY_AT = 0.9;
/** 派单原文「三张词表…各 ≥30 词」。 */ export const WORD_MIN = 30;
/** 替换顺序＝§10 原文四类先后（先烂的在前）。 */ export const GARBLE_ORDER = ['function', 'state', 'event', 'entity'] as const;
export type WordClass = (typeof GARBLE_ORDER)[number];

export interface WordClassTable {
  readonly version: number;
  readonly words: Readonly<Record<WordClass, readonly string[]>>;
  /** 每张表的出处（写回 JSON 的 `source`，读不到不拦、只标注）。 */
  readonly sources: Readonly<Record<WordClass, string>>;
}

const trimmed = (value: unknown, where: string): string => {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`词表件 ${where} 必须是非空字符串`);
  return value.trim();
};

/** 读词表件（形状不符即抛：缺版本／缺表／表内非字符串／条数不足——不兜底、不内置默认词）。 */
export function loadWordClass(file: string = WORD_CLASS_FILE): WordClassTable {
  let root: unknown;
  try { root = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as unknown; } catch (error) { throw new Error(`词表件读不了：${file}（${(error as Error).message}）`); }
  const box = root as { version?: unknown; classes?: unknown };
  if (typeof box.version !== 'number' || typeof box.classes !== 'object' || box.classes === null) throw new Error(`词表件缺 version（number）或 classes（object）：${file}`);
  const classes = box.classes as Record<string, unknown>; const words = {} as Record<WordClass, readonly string[]>; const sources = {} as Record<WordClass, string>;
  for (const cls of GARBLE_ORDER) {
    const node = classes[cls] as { words?: unknown; source?: unknown } | undefined;
    const list = node?.words;
    if (!Array.isArray(list)) throw new Error(`词表件 ${cls}.words 缺或非数组：${file}`);
    const uniq = [...new Set((list as unknown[]).map((word, at) => trimmed(word, `${cls}.words[${String(at)}]`)))];
    const need = cls === 'entity' ? 1 : WORD_MIN;
    if (uniq.length < need) throw new Error(`词表件 ${cls} 只有 ${String(uniq.length)} 词（要求 ≥${String(need)}）：${file}`);
    words[cls] = uniq; sources[cls] = node !== undefined && typeof node.source === 'string' ? node.source : `（${cls} 表未写 source）`;
  }
  return { version: box.version, words, sources };
}

let shared: WordClassTable | undefined;
/** 进程内表（首次读盘后缓存；供默认参数用，避免每条记忆重读盘）。 */
export function wordClassTable(): WordClassTable { shared ??= loadWordClass(); return shared; }

interface Lookup { readonly sets: readonly Set<string>[]; readonly maxLen: number }
const lookups = new WeakMap<WordClassTable, Lookup>();
function lookupOf(table: WordClassTable): Lookup {
  const cached = lookups.get(table); if (cached !== undefined) return cached;
  const sets = GARBLE_ORDER.map((cls) => new Set(table.words[cls]));
  const lookup = { sets, maxLen: Math.max(1, ...GARBLE_ORDER.flatMap((cls) => table.words[cls].map((word) => [...word].length))) };
  lookups.set(table, lookup); return lookup;
}

/** 逐码位定档：该位置起**最长命中**词所属档（0 功能／1 状态／2 普通实词／3 实体与人称代词）；都不中 ⇒ 2。 */
export function tiersOf(text: string, table: WordClassTable = wordClassTable()): readonly number[] {
  const chars = [...text], lookup = lookupOf(table), tiers = new Array<number>(chars.length).fill(2);
  let at = 0;
  while (at < chars.length) {
    const top = Math.min(lookup.maxLen, chars.length - at); let hit = -1, len = 0;
    for (let size = top; size >= 1 && hit < 0; size -= 1) {
      const form = chars.slice(at, at + size).join(''); const index = lookup.sets.findIndex((set) => set.has(form));
      if (index >= 0) { hit = index; len = size; }
    }
    if (hit < 0) at += 1; else { for (let k = 0; k < len; k += 1) tiers[at + k] = hit; at += len; }
  }
  return tiers;
}

const isBlank = (char: string): boolean => /\s/u.test(char);

/** 内容侵蚀：`fuzz`＝该条当前模糊度，替换比例同值；`fuzz=0` 逐字不变、`fuzz≥0.9` 空串；越界抛错（不静默夹断）。 */
export function garble(text: string, fuzz: number, table: WordClassTable = wordClassTable()): string {
  if (!Number.isFinite(fuzz) || fuzz < 0 || fuzz > 1) throw new Error(`模糊度必须在 0–1 之间，收到 ${String(fuzz)}`);
  const chars = [...text];
  if (fuzz === 0 || chars.length === 0) return text;
  if (fuzz >= GARBLE_EMPTY_AT) return '';
  const tiers = tiersOf(text, table);
  const order = chars.map((_, at) => at).filter((at) => !isBlank(chars[at] ?? '')).sort((a, b) => (tiers[a] ?? 2) - (tiers[b] ?? 2) || a - b);
  const out = [...chars];
  for (const at of order.slice(0, Math.round(order.length * fuzz))) out[at] = GARBLE_CHAR;
  return out.join('');
}

const fold = (form: string): string => form.normalize('NFC').toLowerCase();

/** 一侧词元命中的**强事件词**（事件词表；命中＝词元含词或词含词元，折叠后比较）。 */
export function strongEvents(tokens: readonly string[], table: WordClassTable = wordClassTable()): ReadonlySet<string> {
  const out = new Set<string>();
  for (const token of tokens) {
    const form = fold(token); if (form === '') continue;
    for (const word of table.words.event) { const strong = fold(word); if (form.includes(strong) || strong.includes(form)) out.add(strong); }
  }
  return out;
}

/** §9.11 合并判据用：两侧**强事件词交集非空**（两侧各取自己命中的强事件词再相交）。 */
export function hasStrongEvent(tokensA: readonly string[], tokensB: readonly string[], table: WordClassTable = wordClassTable()): boolean {
  const left = strongEvents(tokensA, table); if (left.size === 0) return false;
  for (const strong of strongEvents(tokensB, table)) if (left.has(strong)) return true;
  return false;
}
