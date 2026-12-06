/**
 * `ui-api-memory-v2-emergence.ts` —— 〔memory-v2〕**出话之前的涌现＝再记忆**（R14／R15／R13）。
 */

import { defaultSignalLog } from './ui-api-wired.js';
import { existsSync, readFileSync } from 'node:fs';
// 〔日志块〕已整理时段的**摘要读口**＝话题库（桩结点／未成条池／太泛池三池同形：`segmentId`＋`summary`＋`at`）。
//   只读一次盘；坏文件／缺桩表 ⇒ `readTopicStore` 抛 ⇒ 组装那层整体退成「这块不出现」（不编、不打死这一轮）。
import { readTopicStore, writeTopicStore, TOPIC_STORE_FILE } from './topic-store-file.js';
import { withChainRefOf, withRecallHitOf, type MemoryIndex } from '../core/memory/index-store.js';
import type { MemoryBlock } from '../core/memory/blockchain.js';
import { emptyRecallLinkStore, fromRecallLinkDiskShape, recallEmergenceOf, recallEmergenceParamsOf, recallLinkStoreToDiskShape, rememberAgainOf, type RecallEmergenceReading, type RecallLinkStore } from '../core/memory/recall-emergence.js';
import { extractTokens } from '../core/memory/token-index.js';
import { loadBeliefParams, readBeliefStore } from './belief-wire.js';
import { EXPECTATION_CHAIN_STORE_FILE, readExpectationChainStore } from './expectation-chain-wire.js';
import { readMemoryIndex, writeMemoryIndex } from './memory-index-file.js';
import { projectChainForRead } from './forget-wire.js';
import { emergenceRecallOf } from '../core/memory/read-support.js';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { MEMORY_V2_BELIEF_FILE, MEMORY_V2_BELIEF_PARAMS, MEMORY_V2_EMERGENCE_PARAMS, MEMORY_V2_INDEX_FILE, MEMORY_V2_LINK_FILE } from './ui-api-memory-v2-tidy.js';

/** 读 JSON（缺文件 ⇒ `undefined`；坏 JSON ⇒ 抛，不静默当空）。 */
function readMemoryV2Json(file: string): unknown {
  if (!existsSync(file)) return undefined;
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`[memory-v2] ${file}：解析失败（${error instanceof Error ? error.message : String(error)}）`);
  }
}

/** 读再记忆链接账（缺文件 ⇒ 空账；坏形状 ⇒ `fromRecallLinkDiskShape` 抛，不静默丢链接）。 */
function readRecallLinkFile(file: string): RecallLinkStore {
  const raw = readMemoryV2Json(file);
  if (raw === undefined) return emptyRecallLinkStore();
  return fromRecallLinkDiskShape(raw, file);
}

/** 写再记忆链接账（原子写：`.tmp` → rename；临时名用注入的 `at`，不读系统钟）。 */
function writeRecallLinkFile(file: string, store: RecallLinkStore, at: number): RecallLinkStore {
  if (!Number.isFinite(at)) throw new Error(`[memory-v2] 写链接账的 at 须为有限数：${JSON.stringify(at)}`);
  const shaped = recallLinkStoreToDiskShape(store);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${join(dirname(file), `.recall-links-${String(at)}-${String(Math.trunc(Math.random() * 1e6))}`)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(shaped, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
  return shaped;
}

/** 〔R14／R15／R13〕出话前那一段的入参。 */
export interface MemoryV2EmergenceWireInput {
  /** 她这一轮要回的那句话（用户这一轮说的话）。 */
  readonly queryText: string;
  /** 本轮时刻（epoch **秒**）。 */
  readonly at: number;
  /** 查询词元（tokenizer 的产物；缺省由本层用 `extractTokens` 现抽）。 */
  readonly tokens?: readonly string[];
  readonly topicStoreFile?: string;
  readonly indexFile?: string;
  readonly paramsFile?: string;
  readonly beliefStoreFile?: string;
  readonly chainFile?: string;
  readonly linkFile?: string;
  readonly emergenceParamsFile?: string;
  readonly log?: (line: string) => void;
}

/** 〔R14／R15／R13〕出话前那一段的读数。 */
export interface MemoryV2EmergenceWireReading {
  readonly emergence: RecallEmergenceReading;
  readonly rememberAgain: {
    readonly appended: boolean;
    readonly reason: string;
    readonly seg: string;
    readonly blockId: string | null;
    readonly packedRefs: readonly string[];
    readonly gaps: readonly string[];
  } | null;
  /** 记了一次被回忆的条目条数（R13：只记次数，不加分）。 */
  readonly recallHits: number;
  readonly linkFile: string;
  readonly indexWritten: boolean;
  readonly gaps: readonly string[];
}

/**
 * 〔B3〕**charter 路线的涌现 ＝ 再记忆**（`MEMORY_RUNTIME=v2|charter` 才走这里；legacy 走
 * `memoryV2EmergenceWireOf`，一个字不变）。
 *
 * 分工写死：
 * - **读侧全在 `core/memory/read-support.ts`**（`emergenceRecallOf`：投影 → 三定位 → 可见命中 →
 *   可再记忆命中 → `rememberAgainOf` 纯读数 → 该记哪些次数）；本函数不重算任何重合／遗忘判据；
 * - **写侧仍是同一套 adapter 写口**（`writeTopicStore`／`writeMemoryIndex`／`writeRecallLinkFile`；
 *   索引改动用 `index-store.ts:withChainRefOf`／`withRecallHitOf`）——写口只有一套，算法零重复；
 * - 落盘顺序与 legacy 那条逐字同序：先追加块与链引用（R15），再写链接账，最后记次数（R13）。
 *
 * 失败**不吞**：读不到参数件／块链坏 ⇒ 抛给调用方（`/turn` 里那圈 `try/catch` 记 `gap`，这一轮照旧出话）。
 */
export function applyCharterEmergenceRecallOf(input: {
  readonly queryText: string;
  readonly at: number;
  readonly log: (line: string) => void;
}): MemoryV2EmergenceWireReading {
  const params = loadBeliefParams(MEMORY_V2_BELIEF_PARAMS);
  const rawEmergenceParams = readMemoryV2Json(MEMORY_V2_EMERGENCE_PARAMS);
  if (rawEmergenceParams === undefined) throw new Error('[memory-v2] 读不到涌现参数件（阈值来源必须可查）');
  const loaded = readTopicStore(TOPIC_STORE_FILE);
  const blocks: readonly MemoryBlock[] = loaded.store.blocks ?? [];
  let index: MemoryIndex = readMemoryIndex(MEMORY_V2_INDEX_FILE).index;
  const beliefs = readBeliefStore(MEMORY_V2_BELIEF_FILE).beliefs;
  const chains = readExpectationChainStore(params, EXPECTATION_CHAIN_STORE_FILE).chains;
  const links = readRecallLinkFile(MEMORY_V2_LINK_FILE);
  // ① 读侧：全在支持库（只读；返回「该追加什么、该记哪些次数」的读数）。
  const support = emergenceRecallOf({
    queryText: input.queryText,
    chain: blocks,
    index,
    beliefs,
    chains,
    links: links.links,
    now: input.at,
    params: recallEmergenceParamsOf(rawEmergenceParams),
    tokensOf: (text: string) => extractTokens(text),
  });
  const gaps: string[] = [...support.gaps];

  // ② R15 再记忆：按支持库给的纯读数落盘（原文追加；`seg-taken` 之类如实报，不硬来）。
  const remember = support.rememberAgain;
  const again: MemoryV2EmergenceWireReading['rememberAgain'] = Object.freeze({
    appended: remember.appended,
    reason: remember.reason,
    seg: remember.seg,
    blockId: remember.block === null ? null : remember.block.id,
    packedRefs: remember.packedRefs,
    gaps: remember.gaps,
  });
  let appended = false;
  if (remember.appended && remember.block !== null) {
    const block = remember.block;
    writeTopicStore(TOPIC_STORE_FILE, Object.freeze({ ...loaded.store, blocks: remember.chain }));
    for (const ref of remember.packedRefs) {
      const entry = block.entries.find((seen) => seen.ref === ref);
      if (entry === undefined) continue;
      index = withChainRefOf(index, ref, { blockId: block.id, seg: remember.seg, at: entry.at });
    }
    writeRecallLinkFile(MEMORY_V2_LINK_FILE, remember.links, input.at);
    appended = true;
  }

  // ③ R13 命中：只记次数（不加分；完全遗忘的不计——支持库已经过滤掉）。
  for (const ref of support.recallHitRefs) index = withRecallHitOf(index, ref);
  const indexWritten = support.recallHitRefs.length > 0 || appended;
  if (indexWritten) writeMemoryIndex(MEMORY_V2_INDEX_FILE, index);
  input.log(`[memory-v2] 涌现（支持库 ${support.kind}）：命中 ${String(support.emergence.hits.length)}`
    + `（条目 ${String(support.emergence.counts.entry)}／信念 ${String(support.emergence.counts.chain)}`
    + `／期待 ${String(support.emergence.counts.point)}）；`
    + `再记忆 ${remember.appended ? `已追加 ${String(remember.packedRefs.length)} 条` : `未追加(${remember.reason})`}；`
    + `记次数 ${String(support.recallHitRefs.length)} 条`);

  return Object.freeze({
    emergence: support.emergence,
    rememberAgain: again,
    recallHits: support.recallHitRefs.length,
    linkFile: MEMORY_V2_LINK_FILE,
    indexWritten,
    gaps: Object.freeze(gaps) as readonly string[],
  });
}

/**
 * **出话之前的涌现 ＝ 再记忆**（R14／R15；展示层不在本单范围——提示词里怎么摆归
 * 卡片 `t-mwzy6h11-ya3thm`，本函数只做记忆子系统内部的事）。
 *
 * - 三定位：内容重合→条目；与**当前**信念重合→链式；与 **open 且未过期**期待重合→段点；
 * - 命中 ⇒ R15 再记忆：**原文**追加为新区块（`recall-emergence.ts:rememberAgainOf` → T1 的 `packSegmentOf`＋`appendBlock`），
 *   带 `originRef` 账；该时段已有块 ⇒ `reason:'seg-taken'` 如实报（已知设计冲突，见 T4 报告）；
 * - R13：命中**只记次数**（索引 `recallCount`），**不加任何分**。
 */
/**
 * ── R15 再记忆：只追加原文 ── 搬出主函数只为单函数 ≤80 行，判据与落盘顺序一字未改。
 */
function rememberAgainStage(args: {
  readonly blocks: readonly MemoryBlock[];
  readonly hits: readonly RecallEmergenceReading['hits'][number][];
  readonly at: number;
  readonly existingLinks: Parameters<typeof rememberAgainOf>[0]['existingLinks'];
  readonly gaps: string[];
  readonly topicStoreFile: string;
  readonly linkFile: string;
  readonly loadedStore: ReturnType<typeof readTopicStore>['store'];
  readonly index: MemoryIndex;
}): { readonly again: MemoryV2EmergenceWireReading['rememberAgain']; readonly appendedBlockId: string | null; readonly index: MemoryIndex } {
  const { blocks, hits, at, existingLinks, gaps, topicStoreFile, linkFile, loadedStore } = args;
  let index = args.index;
  let again: MemoryV2EmergenceWireReading['rememberAgain'] = null;
  let appendedBlockId: string | null = null;
    const remember = rememberAgainOf({ chain: blocks, hits: hits, at: at, existingLinks: existingLinks });
    for (const gap of remember.gaps) gaps.push(gap);
    again = Object.freeze({
      appended: remember.appended,
      reason: remember.reason,
      seg: remember.seg,
      blockId: remember.block === null ? null : remember.block.id,
      packedRefs: remember.packedRefs,
      gaps: remember.gaps,
    });
    if (remember.appended && remember.block !== null) {
      const block = remember.block;
      appendedBlockId = block.id;
      writeTopicStore(topicStoreFile, Object.freeze({ ...loadedStore, blocks: remember.chain }));
      for (const ref of remember.packedRefs) {
        const entry = block.entries.find((seen) => seen.ref === ref);
        if (entry === undefined) continue;
        index = withChainRefOf(index, ref, { blockId: block.id, seg: remember.seg, at: entry.at });
      }
      writeRecallLinkFile(linkFile, remember.links, at);
    }
  return { again, appendedBlockId, index };
}

export function memoryV2EmergenceWireOf(input: MemoryV2EmergenceWireInput): MemoryV2EmergenceWireReading {
  const log = input.log ?? defaultSignalLog;
  const topicStoreFile = input.topicStoreFile ?? TOPIC_STORE_FILE;
  const indexFile = input.indexFile ?? MEMORY_V2_INDEX_FILE;
  const paramsFile = input.paramsFile ?? MEMORY_V2_BELIEF_PARAMS;
  const beliefStoreFile = input.beliefStoreFile ?? 'app/runtime/beliefs.json';
  const chainFile = input.chainFile ?? EXPECTATION_CHAIN_STORE_FILE;
  const linkFile = input.linkFile ?? MEMORY_V2_LINK_FILE;
  const gaps: string[] = [];
  if (input.queryText.trim() === '') throw new Error('[memory-v2] queryText 不许为空（不编查询）');
  const params = loadBeliefParams(paramsFile);
  const rawEmergenceParams = readMemoryV2Json(input.emergenceParamsFile ?? MEMORY_V2_EMERGENCE_PARAMS);
  if (rawEmergenceParams === undefined) throw new Error(`[memory-v2] 读不到涌现参数件（阈值来源必须可查）`);
  const emergenceParams = recallEmergenceParamsOf(rawEmergenceParams);
  const loaded = readTopicStore(topicStoreFile);
  const blocks: readonly MemoryBlock[] = loaded.store.blocks ?? [];
  let index: MemoryIndex = readMemoryIndex(indexFile).index;
  const beliefs = readBeliefStore(beliefStoreFile).beliefs;
  const chains = readExpectationChainStore(params, chainFile).chains;
  const links = readRecallLinkFile(linkFile);
  const tokens = input.tokens === undefined
    ? extractTokens(input.queryText)
    : input.tokens;
  // 〔memory-v2 覆盖版·R9–R11〕涌现也走同一份遗忘投影：完全遗忘的不再被想起来；
  //   只剩词元的条目不再把清空前的原文重新写回去（只读展示仍给词元）。
  const projected = projectChainForRead({ chain: blocks, index, chains, now: input.at });
  const emergence = recallEmergenceOf({
    query: Object.freeze({ text: input.queryText, tokens: Object.freeze([...tokens]) as readonly string[] }),
    blocks: projected.chain,
    index,
    beliefs,
    chains,
    links: links.links,
    params: emergenceParams,
    tokensOf: (text: string) => extractTokens(text),
    now: input.at,
  });
  for (const gap of emergence.gaps) gaps.push(gap);
  if (projected.forgotten > 0 || projected.tokensOnly > 0) {
    log(`[memory-v2] 涌现前的遗忘投影：kept=${String(projected.kept)} tokensOnly=${String(projected.tokensOnly)} forgotten=${String(projected.forgotten)}`);
  }
  const forgotten = new Set(projected.forgottenRefs);
  const tokensOnly = new Set(projected.tokensOnlyRefs);
  const refsOfHit = (hit: RecallEmergenceReading['hits'][number]): readonly string[] =>
    hit.originRefs.length > 0 ? hit.originRefs : [hit.entryRef];
  const visibleHits = emergence.hits.filter((hit) => refsOfHit(hit).every((ref) => !forgotten.has(ref)));
  const rememberHits = visibleHits.filter((hit) => refsOfHit(hit).every((ref) => !tokensOnly.has(ref)));

  // ── R15 再记忆：只追加原文 ─────────────────────────────────────────────────
  const rememberStage = rememberHits.length === 0
    ? { again: null as MemoryV2EmergenceWireReading['rememberAgain'], appendedBlockId: null as string | null, index }
    : rememberAgainStage({ blocks, hits: rememberHits, at: input.at, existingLinks: links.links, gaps, topicStoreFile, linkFile, loadedStore: loaded.store, index });
  index = rememberStage.index;
  const again = rememberStage.again;
  const appendedBlockId = rememberStage.appendedBlockId;

  // ── R13 命中：只记次数（不加分；完全遗忘的不计） ───────────────────────────
  const refs = new Set<string>();
  for (const hit of visibleHits) {
    for (const ref of hit.originRefs) if (ref !== '') refs.add(ref);
    if (hit.entryRef !== '') refs.add(hit.entryRef);
  }
  for (const ref of refs) index = withRecallHitOf(index, ref);
  const indexWritten = refs.size > 0 || appendedBlockId !== null;
  if (indexWritten) writeMemoryIndex(indexFile, index);
  log(`[memory-v2] 涌现：命中 ${String(emergence.hits.length)}（条目 ${String(emergence.counts.entry)}／信念 ${String(emergence.counts.chain)}／期待 ${String(emergence.counts.point)}）；`
    + `再记忆 ${again === null ? '（无命中）' : `${again.appended ? '已追加' : `未追加(${again.reason})`}`}；记次数 ${String(refs.size)} 条`);

  return Object.freeze({
    emergence,
    rememberAgain: again,
    recallHits: refs.size,
    linkFile,
    indexWritten,
    gaps: Object.freeze(gaps) as readonly string[],
  });
}
