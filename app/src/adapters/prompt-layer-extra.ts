/**
 * adapters/prompt-layer-extra.ts —— 提示词里**按层另算**的那几块（从 `prompt-layers-wire.ts` 拆出）
 *
 * 拆出原因：`prompt-layers-wire.ts` 已在代码健康债（457 行），按纪律「加行必触变长」；
 * 本件只做三件事，全部**只读**、无副作用：
 *
 * ## ① 说法浮现（第三层：常态静默，触发单轮次上报）
 * 用户这句话命中「语言经验表」（`app/runtime/cognition-lexicon.json`，缺表读 seed）时，
 * **只在这一轮**报一句「他这句里的『X』你认得」。强度按 spec §六：**弱触发不上报**（只提高警觉）。
 * - `私人约定` ⇒ 连 `read` 一起报（那是只有你们俩知道的意思，模型不可能自己懂）；
 * - 其余（通用梗／典故／谐音／方言…）⇒ 只报"认得 + 类型"，**不解释意思**（0 语义原则：模型本来就懂）。
 *
 * ## ② 期待浮现（第三层，触发式）
 * 只有**这句话与某条 open 期待链对得上**（主题／段点与查询二元组重合 ≥ {@link TOUCH_OVERLAP}）才报这一轮，
 * 改前是「只要链还 open 就每轮都贴」，与「触发单轮次上报」相反。
 *
 * ## ③ 表明存在（第二层）
 * 记忆库／他对你的看法／便签的**条数**（只报存在，不报内容；内容用工具检索展开）。
 * 日记暂不报（按所有者 2026-12-09：日记链还没做完）。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { PromptBlock } from '../core/prompt/layers.js';
import { lookup as cognitionLookup } from '../core/cognition-store.js';
import { readLexiconTable } from './lexicon-store.js';

/**
 * 期待链与查询「对得上」的两条判据（满足其一即算）：
 * ① 二元组重合 ≥ {@link TOUCH_OVERLAP}；② 至少共用一个**实词二元组**（去掉虚词后）。
 * 为什么要有 ②：期待链的主题都很短（「他答应过带我去看海」），用户换个说法（「你还记得看海那次吗」）
 * 整句重合只有 1/8，比例门槛永远过不去；而「看海」这一组实词二元组足以说明在说同一件事。
 */
export const TOUCH_OVERLAP = 0.35;

/** 虚词（出现在二元组里就不算「实词共现」）。 */
const STOP_CHARS = new Set('他她你我它的了是在有就不没很都也还和与把被让给从对向于这那什么吗呢吧啊嘛哦嗯');

function contentGramHit(a: string, b: string): boolean {
  const A = bigrams(a);
  const B = bigrams(b);
  for (const gram of A) {
    if (!B.has(gram)) continue;
    if ([...gram].every((ch) => STOP_CHARS.has(ch))) continue;
    return true;
  }
  return false;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** 二元组集合（与 `prompt-layers-wire` 里那套同口径：去掉空白与标点后按两字滑窗）。 */
function bigrams(text: string): Set<string> {
  const clean = text.replace(/[\s\p{P}]/gu, '');
  const out = new Set<string>();
  for (let i = 0; i + 1 < clean.length; i += 1) out.add(clean.slice(i, i + 2));
  return out;
}

/** 重合度（交／并的较小者；两边都非空才算）。 */
function overlapOf(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  if (A.size === 0 || B.size === 0) return 0;
  let hit = 0;
  for (const gram of A) if (B.has(gram)) hit += 1;
  return hit / Math.max(A.size, B.size);
}

function readJson(file: string, gaps: string[] | undefined, what: string): unknown {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    gaps?.push(`${what}：读不出或不是合法 JSON（${file}）——${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

/* ───────────────────────── ① 说法浮现 ───────────────────────── */

/**
 * 一句话命中语言经验表 ⇒ 这一轮报一句（强触发才报；弱触发按 spec §六只提高警觉，不占提示词）。
 * 表白不在 ⇒ 读 seed（与 `lexicon-store.readLexiconTable` 同一口径）；两者都坏 ⇒ 只记 gap、不报。
 */
export function lexiconEmergenceOf(runtimeDir: string, queryText: string, gaps?: string[]): PromptBlock | null {
  const query = queryText.trim();
  if (query === '') return null;
  let table;
  try {
    table = readLexiconTable(join(runtimeDir, 'cognition-lexicon.json'), 'app/data/cognition-seed.json');
  } catch (error) {
    gaps?.push(`语言经验表：读不出（${error instanceof Error ? error.message : String(error)}）⇒ 本轮不报说法`);
    return null;
  }
  /* `私人约定` 只在同一受众面前成立（查表口径 `audience`）；这里受众固定是用户。 */
  const hit = cognitionLookup(table, query, { audience: 'user' });
  if (hit.status !== 'hit' || hit.strength !== 'strong') return null;
  const entry = hit.entry;
  const head = `他这句里的「${hit.form}」你认得`;
  const text = entry.kind === '私人约定'
    ? `${head}——这是你们之间的约定：${entry.read}`
    : `${head}（${entry.kind}）。你本来就懂它是什么意思，按它在他这儿的分量接。`;
  return { id: 'emergent-lexicon', layer: 'emergent', title: '说法浮现', stability: 23, order: 0, text };
}

/* ───────────────────────── ② 期待浮现（触发式） ───────────────────────── */

/** 只报**这句话对得上**的 open 期待链（主题或段点与查询重合 ≥ {@link TOUCH_OVERLAP}）。 */
export function expectationEmergenceOf(runtimeDir: string, queryText: string, gaps?: string[]): PromptBlock | null {
  const query = queryText.trim();
  if (query === '') return null;
  const chains = readJson(join(runtimeDir, 'expectation-chains.json'), gaps, '期待链');
  const list = isObject(chains) && Array.isArray(chains['chains']) ? chains['chains'] : [];
  const lines: string[] = [];
  for (const chain of list) {
    if (!isObject(chain) || textOf(chain['status']) !== 'open') continue;
    const topic = textOf(chain['topic']);
    const points = (Array.isArray(chain['points']) ? chain['points'] : [])
      .filter(isObject)
      .map((point) => textOf(point['event']))
      .filter((text) => text !== '' && text !== topic);
    const touched = [topic, ...points].some((text) => text !== ''
      && (overlapOf(query, text) >= TOUCH_OVERLAP || contentGramHit(query, text)));
    if (!touched) continue;
    lines.push([topic === '' ? '' : `期待：${topic}`, ...points].filter((line) => line !== '').join('\n'));
  }
  if (lines.length === 0) return null;
  return { id: 'emergent-expectation', layer: 'emergent', title: '期待浮现', stability: 20, order: 0, text: lines.join('\n\n') };
}

/* ───────────────────────── ③ 表明存在（第二层） ───────────────────────── */

/** 记忆库条数（`memory.json` 的 `entries`）。 */
function memoryCountOf(runtimeDir: string, gaps: string[]): number | null {
  const file = readJson(join(runtimeDir, 'memory.json'), gaps, '记忆库');
  return isObject(file) && Array.isArray(file['entries']) ? file['entries'].length : null;
}

/** 认知层两格（他对你的看法／对世界的看法）各几条；便签几张。 */
function cognitionCountsOf(runtimeDir: string, gaps: string[]): { aboutHim: number; world: number; notes: number } | null {
  const file = readJson(join(runtimeDir, 'cognition.json'), gaps, '认知层');
  if (!isObject(file) || !isObject(file['slots'])) return null;
  const count = (key: string): number => {
    const slot = (file['slots'] as Record<string, unknown>)[key];
    return Array.isArray(slot) ? slot.length : 0;
  };
  const side = readJson(join(runtimeDir, 'cognition-side.json'), gaps, '便签');
  const notes = isObject(side) && Array.isArray(side['notes']) ? side['notes'].length : 0;
  return { aboutHim: count('user'), world: count('world'), notes };
}

/**
 * **表明存在**：只报条数，不报内容（内容走 `memory.recall`／`cognition.read` 展开）。
 * 全为 0 ⇒ 整块不出现（没有可表明的东西；空着写「0 条」只是噪音）。日记按所有者指示暂不报。
 */
export function existenceHintOf(runtimeDir: string, gaps: string[]): PromptBlock | null {
  const memory = memoryCountOf(runtimeDir, gaps);
  const counts = cognitionCountsOf(runtimeDir, gaps);
  const lines: string[] = [];
  if (memory !== null && memory > 0) lines.push(`记忆库：${String(memory)} 条（用 memory.recall 按关键词找）`);
  if (counts !== null && counts.aboutHim > 0) lines.push(`你对他的看法：${String(counts.aboutHim)} 条（用 cognition.read 查 about-him）`);
  if (counts !== null && counts.world > 0) lines.push(`你对世界的看法：${String(counts.world)} 条（用 cognition.read 查 world）`);
  if (counts !== null && counts.notes > 0) lines.push(`你贴的便签：${String(counts.notes)} 张（用 cognition.read 查 notes）`);
  if (lines.length === 0) return null;
  return { id: 'state-existence', layer: 'state', title: '你有什么可查', stability: 60, order: 0, text: lines.join('\n') };
}

/** 三块一起取（调用方一行接完，省 `prompt-layers-wire.ts` 的行数）。 */
export function extraBlocksOf(input: {
  readonly runtimeDir: string;
  readonly queryText: string | undefined;
  readonly gaps: string[];
}): readonly PromptBlock[] {
  const out: PromptBlock[] = [];
  const hint = existenceHintOf(input.runtimeDir, input.gaps);
  if (hint !== null) out.push(hint);
  const query = input.queryText ?? '';
  const lexicon = lexiconEmergenceOf(input.runtimeDir, query, input.gaps);
  if (lexicon !== null) out.push(lexicon);
  const expectation = expectationEmergenceOf(input.runtimeDir, query, input.gaps);
  if (expectation !== null) out.push(expectation);
  return out;
}