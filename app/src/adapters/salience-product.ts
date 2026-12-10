/**
 * adapters/salience-product.ts —— **产品用的档位表（带关键帧库）**
 *
 * 为什么要有本件：`core/salience-wire.ts:productSalienceReading()` 走的是**零参数**装配——
 * 个性化库与关键帧库都留空（core 不读盘，这是纪律）。关键帧库设计上要「词频法＋过滤」，
 * 词频只能来自**真实语料**，而语料在运行时目录里 ⇒ 由适配层读好、建成请求、交给 core 的建库器。
 *
 * 语料：`app/runtime/chat-log.json` 的对话行 ＋ `app/runtime/turns/*.json` 里他说过/她说过的话。
 * 入选下限：`KEYFRAME_MIN_COUNT = 3`（所有者 2026-11-28 授权按常识定）——
 * 现语料约 2.3 千字，出现 ≥3 次＝反复出现（不是偶然一次），产物 26 个词；语料越长，库自然变大。
 *
 * 个性化库（`personal.assigned`）：从**认知层语言经验表**派生（`docs/cognition-writeback.md` §五／§九）——
 * 唯一真值口是 `adapters/lexicon-store.ts`（`app/runtime/cognition-lexicon.json`，缺省读 seed）。
 * 条目 → 整组等价说法 → `{a|b}` 展开成**字面**（`tierOf` 是全等比较），交给 `loadSalienceTierSources({personal})`。
 * 读失败／表坏 ⇒ **不编**：personal 用空表，原因如实记进 `personalSource`（不吞、不假装有条目）。
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';

import { loadSalienceTierSources, type SalienceTierSourcesReading } from '../core/salience-wire.js';
import { buildKeyframeLexiconFromFrequencies, type PersonalLexicon } from '../core/memory/token-two-tier.js';
import { loadTokenDictionary, type TokenDictionary } from '../core/subconscious/token-dictionary.js';
import { loadWordClass } from '../core/memory/garble.js';
import { personalOf, type DictionaryEntry } from '../core/cognition-dictionary.js';
import { loadLexiconLayer } from './lexicon-store.js';

/**
 * 关键帧库入选下限：**通用词频**（`app/data/token-dictionary.json` 的 jieba 词频）≥ 200。
 * 所有者 2026-11-28 授权按常识定；同日订正：词频源必须是通用词频表，不是对话语料
 * （拿几千字对话当语料会把库缩成几十个词 = 漏了词频源）。
 */
export const KEYFRAME_MIN_FREQ = 200;

/** 语料来源文件（相对进程 cwd；产品＝`product/`）。 */
export const KEYFRAME_CHAT_LOG_FILE = 'app/runtime/chat-log.json';
export const KEYFRAME_TURNS_DIR = 'app/runtime/turns';

/** 个性化库装载读数（**只报事实**：成功与否、条目数、派生出几条赋义词、来源文件）。 */
export interface PersonalSourceReading {
  readonly ok: boolean;
  /** 读失败的原因（成功 ⇒ `null`）。失败时 personal 用空表，**不编**。 */
  readonly reason: string | null;
  /** 认知层表里的条目数（失败 ⇒ 0）。 */
  readonly entries: number;
  /** 派生的赋义词形条数（＝`personal.assigned.length`）。 */
  readonly assigned: number;
  /** 合并词元条数（本件不写合并 ⇒ 恒 0）。 */
  readonly merged: number;
}

/** 产品档位表读数 ＋ 个性化库来源读数（`SalienceTierSourcesReading` 的兼容扩展）。 */
export interface ProductSalienceReading extends SalienceTierSourcesReading {
  readonly personalSource: PersonalSourceReading;
}

const EMPTY_PERSONAL: PersonalLexicon = Object.freeze({ merged: Object.freeze([]), assigned: Object.freeze([]) });

/**
 * 从认知层表派生个性化库（`personal.assigned`）。
 * 失败（表文件坏／seed 不在）⇒ 空表 ＋ 原因；**不抛进对话路径、不编条目**。
 */
export function loadProductPersonal(): { readonly personal: PersonalLexicon; readonly reading: PersonalSourceReading } {
  try {
    const state = loadLexiconLayer();
    const personal = personalOf(state.entries as readonly DictionaryEntry[]);
    return {
      personal,
      reading: {
        ok: true, reason: null,
        entries: state.entries.length,
        assigned: personal.assigned.length,
        merged: personal.merged.length,
      },
    };
  } catch (error) {
    return {
      personal: EMPTY_PERSONAL,
      reading: {
        ok: false,
        reason: error instanceof Error ? error.message : String(error),
        entries: 0, assigned: 0, merged: 0,
      },
    };
  }
}

/** 上次建表时那份字典文件的指纹（mtimeMs+size）；变了才重建——「随用随取」，不读死一份。 */
let cached: ProductSalienceReading | null = null;
let cachedFingerprint: string | null = null;

/** 字典文件的指纹（缺文件 ⇒ 'absent'）。 */
function fingerprintOf(file: string): string {
  if (!existsSync(file)) return 'absent';
  const st = statSync(file) as unknown as { mtimeMs?: number; size?: number; mtime?: Date };
  const mtime = typeof st.mtimeMs === 'number' ? st.mtimeMs : (st.mtime === undefined ? 0 : st.mtime.getTime());
  return `${String(mtime)}:${String(st.size ?? 0)}`;
}

/**
 * 产品档位表（进程内只建一份）：基础库＋词性定档＋**关键帧库**（语料词频 ≥ {@link KEYFRAME_MIN_FREQ}）
 * ＋**个性化库**（从认知层表派生，见文件头）。
 * 语料为空（全新安装、还没聊过）⇒ 关键帧库空、`keyframe` 档只来自词性，与改前一致。
 */
/**
 * 产品档位表（**随用随取**）：每次调用先看字典文件指纹，变了才重建。
 * 口径（所有者 2026-11-28）：共享数据文件是唯一真值，不许「读一次就认死」。
 */
export function productSalienceWithKeyframes(): ProductSalienceReading {
  const lexiconFile = 'app/runtime/cognition-lexicon.json';
  const fingerprint = fingerprintOf(lexiconFile);
  if (cached !== null && cachedFingerprint === fingerprint) return cached;
  const dictionary = loadTokenDictionary();
  const counts = new Map<string, number>();
  for (const entry of dictionary.words) if (!counts.has(entry.w)) counts.set(entry.w, entry.freq);
  for (const entry of dictionary.merged) if (!counts.has(entry.w)) counts.set(entry.w, entry.freq);
  const { personal, reading: personalSource } = loadProductPersonal();
  const reading = loadSalienceTierSources({
    keyframeLexicon: buildKeyframeLexiconFromFrequencies({
      words: [...counts.keys()],
      counts,
      classSource: classSourceOf(dictionary),
      minCount: KEYFRAME_MIN_FREQ,
    }),
    personal,
  });
  cached = { ...reading, personalSource };
  return cached;
}

/** 读语料：聊天记录里的每句话 ＋ 轮档里他说过/她说过的话（缺文件就少一段，不造句子）。 */
export function readKeyframeCorpus(
  chatLogFile: string = KEYFRAME_CHAT_LOG_FILE,
  turnsDir: string = KEYFRAME_TURNS_DIR,
): readonly string[] {
  const texts: string[] = [];
  if (existsSync(chatLogFile)) {
    const log = JSON.parse(readFileSync(chatLogFile, 'utf8')) as { lines?: readonly { text?: unknown }[] };
    for (const line of log.lines ?? []) if (typeof line.text === 'string' && line.text.trim() !== '') texts.push(line.text);
  }
  if (existsSync(turnsDir)) {
    for (const file of readdirSync(turnsDir)) {
      if (!file.endsWith('.json')) continue;
      let turn: Record<string, unknown>;
      try { turn = JSON.parse(readFileSync(`${turnsDir}/${file}`, 'utf8')) as Record<string, unknown>; } catch { continue; }
      for (const key of ['sentence', 'text', 'herWords']) {
        const value = turn[key];
        if (typeof value === 'string' && value.trim() !== '') texts.push(value);
      }
      const messages = turn['messages'];
      if (Array.isArray(messages)) for (const item of messages) if (typeof item === 'string' && item.trim() !== '') texts.push(item);
    }
  }
  return texts;
}

/** 词类表：名词/形容词、动词、代词、虚词（全部来自既有数据件，不自造词）。 */
function classSourceOf(dictionary: TokenDictionary): {
  readonly nounOrAdjective: readonly string[];
  readonly verb: readonly string[];
  readonly pronoun: readonly string[];
  readonly functionWord: readonly string[];
} {
  const words = loadWordClass();
  const nounOrAdjective: string[] = [];
  const verb: string[] = [];
  const pronoun: string[] = [];
  for (const entry of dictionary.words) {
    const pos = entry.pos ?? '';
    const head = pos[0] ?? '';
    if (head === 'n' || head === 'a') nounOrAdjective.push(entry.w);
    else if (head === 'v') verb.push(entry.w);
    else if (head === 'r') pronoun.push(entry.w);
  }
  for (const entry of dictionary.merged) {
    const pos = entry.pos ?? '';
    const head = pos[0] ?? '';
    if (head === 'n' || head === 'a') nounOrAdjective.push(entry.w);
    else if (head === 'v') verb.push(entry.w);
    else if (head === 'r') pronoun.push(entry.w);
  }
  const functionWord = [...(words.words.function ?? [])];
  return { nounOrAdjective, verb, pronoun, functionWord };
}

/** 清缓存（自验／换语料重算用；产品路径不调）。 */
export function clearProductSalienceCache(): void {
  cached = null;
  cachedFingerprint = null;
}
