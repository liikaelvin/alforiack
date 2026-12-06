/**
 * `ui-api-memory-v2-tidy.ts` —— 〔memory-v2〕**整理之后那一段**（R3 挂桩／R6 期待段点／R4–R5 信念／R7 结账）。
 */

import { defaultSignalLog } from './ui-api-wired.js';
import type { Llm } from '../ports/llm.js';
import { readTopicStore, TOPIC_STORE_FILE } from './topic-store-file.js';
// 〔memory-v2 覆盖版·T5 接线〕整理之后（R3 挂桩写索引／R6-R7 期待／R4-R5 信念）＋ 出话前（R14 涌现／R15 再记忆）：
//   纯函数在 core（`daypart-close-tidy.ts:pegIndexWritesOf`／`segmentLineFactsOf`、`recall-emergence.ts`），
//   各段自己的 wire 负责各自落点；本层只做**编排与写口**（不新增第二套存储）。
import { pegIndexWritesOf, segmentLineFactsOf } from '../core/memory/daypart-close-tidy.js';
import { withPegOf, type MemoryIndex } from '../core/memory/index-store.js';
import type { MemoryBlock } from '../core/memory/blockchain.js';
import type { ExpectationChain } from '../core/memory/expectation-chain.js';
import { loadBeliefParams, readBeliefStore, runBeliefRound } from './belief-wire.js';
import { EXPECTATION_CHAIN_STORE_FILE, chainOfTopicOf, expireChainsInStore, judgeExpectationPoints, readExpectationChainStore, settleClosedChains, writeExpectationChainStore } from './expectation-chain-wire.js';
import { readMemoryIndex, writeMemoryIndex } from './memory-index-file.js';
import type { Timestamp } from '../types/time.js';

import { memoryV2EmergenceWireOf } from './ui-api-memory-v2-emergence.js';
import { postTurnWork } from './ui-api-post-turn.js';

// ═════════════════════════════════════════════════════════════════════════════
// 〔memory-v2 覆盖版·T5〕两段接线点（本层是**唯一的 I/O 编排**；判据与算式都在 core／各自 wire）
//
// ① **整理成功之后**（`postTurnWork` 调 `memoryV2TidyWireOf`）：
//    R3 挂桩 ⇒ 只写索引（块哈希前后相同）；R6／R7 期待段点（整理者判事件）⇒ 接链／闭合；
//    R4 代码门 ⇒ R5 模型汇总该桩全部条目 ⇒ 信念（替换留痕）⇒ 闭合链随信念产出结账（R7）。
// ② **出话之前**（`/turn` 调 `memoryV2EmergenceWireOf`）：
//    R14 涌现三定位（内容／当前信念／活跃期待）⇒ R15 再记忆**只追加原文**（带 `originRef` 账）
//    ⇒ R13 命中只记次数（**不加分**：旧「被想起加分」作废）。
//
// 纪律：不新增第二套存储（块链＝`topic-store.json`、可变数据＝`memory-index.json`、
// 信念＝`beliefs.json`、链＝`expectation-chains.json`、链接账＝`recall-links.json`，全是 §7 的既有落点）。
// ═════════════════════════════════════════════════════════════════════════════

/** 整理出来的一个桩（`topic-store.ts:TidyPegNode` 的只读投影）。 */
export interface MemoryV2PegNode {
  readonly peg: string;
  readonly topic: string;
  readonly entries: readonly { readonly segmentId: string; readonly sentences: readonly number[] }[];
}

/** 〔R3／R4／R6／R7〕「整理成功之后」那一段的入参。 */
export interface MemoryV2TidyWireInput {
  /** 本段时段键（`YYYY-MM-DD#时段`；块 `seg` 与桩 `entries[].segmentId` 是同一个键）。 */
  readonly seg: string;
  /** 本段时刻（epoch **秒**；只作写盘临时名与段点／信念的时刻，不读系统钟）。 */
  readonly at: number;
  readonly llm: Llm;
  readonly deadline: Timestamp;
  /** 本段整理出来的桩。 */
  readonly pegs: readonly MemoryV2PegNode[];
  readonly topicStoreFile?: string;
  readonly indexFile?: string;
  readonly paramsFile?: string;
  readonly beliefStoreFile?: string;
  readonly readingsFile?: string;
  readonly chainFile?: string;
  readonly log?: (line: string) => void;
}

/** 〔R3／R4／R6／R7〕那一段的读数（逐项读数，不概括）。 */
export interface MemoryV2TidyWireReading {
  readonly seg: string;
  readonly blockId: string | null;
  readonly blockHash: string | null;
  /** 落进索引的挂桩写单条数。 */
  readonly pegWrites: number;
  readonly indexWritten: boolean;
  readonly chains: {
    readonly topics: readonly string[];
    readonly points: number;
    readonly closed: readonly string[];
    readonly expired: readonly string[];
    readonly gaps: readonly string[];
  };
  readonly belief: {
    readonly calls: number;
    readonly created: readonly string[];
    readonly replaced: readonly string[];
    readonly kept: readonly string[];
    readonly settleChainIds: readonly string[];
    readonly errors: readonly string[];
  } | null;
  readonly settled: readonly string[];
  readonly gaps: readonly string[];
}

/** 缺省落点（与各 wire 的数据件同一份；本层不另立路径）。 */
export const MEMORY_V2_INDEX_FILE = 'app/runtime/memory-index.json';
export const MEMORY_V2_LINK_FILE = 'app/runtime/recall-links.json';
export const MEMORY_V2_EMERGENCE_PARAMS = 'app/data/recall-emergence.json';
export const MEMORY_V2_BELIEF_PARAMS = 'app/data/belief-params.json';
export const MEMORY_V2_BELIEF_FILE = 'app/runtime/beliefs.json';

/**
 * **整理之后那一段**（R3／R4／R5／R6／R7）。
 *
 * 顺序是判据的一部分：
 * 1. 先读块链与本段那一块（没有块 ⇒ 挂桩无处可指，点名进 `gaps`，不猜 ref）；
 * 2. R3 挂桩 ⇒ `core/memory/daypart-close-tidy.ts:pegIndexWritesOf` 出写单 ⇒ `index-store.ts:withPegOf` 落索引
 *    （**块一字不动**：本函数从不写块）；
 * 3. R6 期待段点：逐桩主题判一次（`expectation-chain-wire.ts:judgeExpectationPoints`；模型判「事件」），
 *    先按 R8 废弃 30 天无活动的整链；
 * 4. R4 信念门 ＋ R5 汇总：`belief-wire.ts:runBeliefRound`（代码门挡在前：四条信号一条都没有的桩**一次模型都不调**）；
 * 5. R7 闭合链随信念产出结账（`settleClosedChains`）。
 *
 * 任何一步失败都**只记进读数**，不吞整段、不编结果。
 */
/**
 * ① R3 挂桩 ⇒ **只写索引**（块一个字节不动）。搬出主函数只为单函数 ≤80 行，判据一字未改。
 */
function tidyPegIndexStage(args: {
  readonly input: { readonly seg: string; readonly pegs: readonly MemoryV2PegNode[] };
  readonly block: MemoryBlock | null;
  readonly indexFile: string;
  readonly log: (line: string) => void;
  readonly gaps: string[];
}): { readonly index: MemoryIndex; readonly pegWrites: ReturnType<typeof pegIndexWritesOf>; readonly indexWritten: boolean } {
  const { input, block, indexFile, log, gaps } = args;
  // ── ① R3 挂桩 ⇒ 只写索引 ──────────────────────────────────────────────────
  let index: MemoryIndex = readMemoryIndex(indexFile).index;
  const pegWrites = pegIndexWritesOf({ seg: input.seg, pegs: input.pegs, blockEntries: block?.entries ?? [] });
  for (const gap of pegWrites.gaps) gaps.push(gap);
  for (const write of pegWrites.writes) index = withPegOf(index, write.ref, write.peg);
  let indexWritten = false;
  if (pegWrites.writes.length > 0) {
    writeMemoryIndex(indexFile, index);
    indexWritten = true;
  }
  log(`[memory-v2] 挂桩写索引：${String(pegWrites.writes.length)} 条 ref（段 ${input.seg}；块 ${block === null ? '（无）' : block.id}）`);
  return { index, pegWrites, indexWritten };
}

/**
 * ② R6／R7 期待段点（整理者判「事件」；先按 R8 废弃整链）。搬出主函数只为单函数 ≤80 行，判据一字未改。
 */
async function tidyExpectationStage(args: {
  readonly input: MemoryV2TidyWireInput;
  readonly block: MemoryBlock | null;
  readonly params: ReturnType<typeof loadBeliefParams>;
  readonly chainFile: string;
}): Promise<{
  readonly chains: readonly ExpectationChain[];
  readonly chainStore: ReturnType<typeof readExpectationChainStore>;
  readonly topics: readonly string[];
  readonly closed: readonly string[];
  readonly chainGaps: readonly string[];
  readonly points: number;
  readonly expired: ReturnType<typeof expireChainsInStore>;
}> {
  const { input, block, params, chainFile } = args;
  // ── ② R6／R7 期待段点（整理者判「事件」；先按 R8 废弃整链） ──────────────────
  const chainStore = readExpectationChainStore(params, chainFile);
  const facts = block === null ? [] : segmentLineFactsOf(block.entries);
  const expired = expireChainsInStore({ now: input.at, params, file: chainFile, at: input.at });
  let chains: readonly ExpectationChain[] = expired.chains;
  const topics: string[] = [];
  const closed: string[] = [];
  const chainGaps: string[] = [];
  let points = 0;
  for (const node of input.pegs) {
    if (topics.includes(node.topic)) continue;
    topics.push(node.topic);
    try {
      const judged = await judgeExpectationPoints({
        llm: input.llm,
        deadline: input.deadline,
        topic: node.topic,
        chain: chainOfTopicOf(chains, node.topic),
        lines: facts,
        at: input.at,
        params,
      });
      if (judged.chain === null) continue;
      const chain = judged.chain;
      chains = Object.freeze([...chains.filter((seen) => seen.id !== chain.id), chain]) as readonly ExpectationChain[];
      points += judged.points.length;
      if (judged.closed) closed.push(chain.id);
    } catch (error) {
      chainGaps.push(`期待段点（${node.topic}）没判成：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (points > 0 || closed.length > 0 || expired.written) {
    writeExpectationChainStore(
      chainFile,
      Object.freeze({ kind: chainStore.kind, version: chainStore.version, chains }) as typeof chainStore,
      input.at,
      params,
    );
  }
  return { chains, chainStore, topics, closed, chainGaps, points, expired };
}

/**
 * ③ R4 信念门 ⇒ R5 模型汇总 ⇒ ④ R7 闭合链结账。搬出主函数只为单函数 ≤80 行，判据一字未改。
 */
async function tidyBeliefStage(args: {
  readonly input: MemoryV2TidyWireInput;
  readonly index: MemoryIndex;
  readonly blocks: readonly MemoryBlock[];
  readonly chains: readonly ExpectationChain[];
  readonly params: ReturnType<typeof loadBeliefParams>;
  readonly chainStore: ReturnType<typeof readExpectationChainStore>;
  readonly chainFile: string;
  readonly beliefStoreFile: string;
  readonly gaps: string[];
}): Promise<{ readonly belief: MemoryV2TidyWireReading['belief']; readonly settled: readonly string[] }> {
  const { input, index, blocks, params, chainStore, chainFile, beliefStoreFile, gaps } = args;
  let chains = args.chains;
  // ── ③ R4 信念门 ⇒ R5 模型汇总 ───────────────────────────────────────────────
  let belief: MemoryV2TidyWireReading['belief'] = null;
  let settled: readonly string[] = [];
  try {
    const round = await runBeliefRound({
      llm: input.llm,
      at: input.at,
      deadline: input.deadline,
      index,
      blocks,
      chains,
      params,
      store: readBeliefStore(beliefStoreFile),
      storeFile: beliefStoreFile,
      ...(input.readingsFile === undefined ? {} : { readingsFile: input.readingsFile }),
    });
    belief = Object.freeze({
      calls: round.calls,
      created: round.created,
      replaced: Object.freeze(round.replaced.map((item) => item.peg)),
      kept: round.kept,
      settleChainIds: round.settleChainIds,
      errors: Object.freeze(round.errors.map((item) => `${item.peg}：${item.error}`)),
    });
    // ── ④ R7 闭合链随信念产出一并结账 ─────────────────────────────────────────
    if (round.settleChainIds.length > 0) {
      const settleReading = settleClosedChains({ chainIds: round.settleChainIds, chains, at: input.at, params });
      if (settleReading.settled.length > 0) {
        chains = settleReading.chains;
        writeExpectationChainStore(
          chainFile,
          Object.freeze({ kind: chainStore.kind, version: chainStore.version, chains }) as typeof chainStore,
          input.at,
          params,
        );
        settled = settleReading.settled;
      }
    }
  } catch (error) {
    gaps.push(`信念门没跑成：${error instanceof Error ? error.message : String(error)}`);
  }
  return { belief, settled };
}

export async function memoryV2TidyWireOf(input: MemoryV2TidyWireInput): Promise<MemoryV2TidyWireReading> {
  const log = input.log ?? defaultSignalLog;
  const topicStoreFile = input.topicStoreFile ?? TOPIC_STORE_FILE;
  const indexFile = input.indexFile ?? MEMORY_V2_INDEX_FILE;
  const paramsFile = input.paramsFile ?? MEMORY_V2_BELIEF_PARAMS;
  const beliefStoreFile = input.beliefStoreFile ?? 'app/runtime/beliefs.json';
  const chainFile = input.chainFile ?? EXPECTATION_CHAIN_STORE_FILE;
  const gaps: string[] = [];
  // 数值闸唯一出处＝`app/data/belief-params.json`（信念与期待链共用同一份 `daySeconds`／`expiryDays`）。
  const params = loadBeliefParams(paramsFile);
  const blocks: readonly MemoryBlock[] = readTopicStore(topicStoreFile).store.blocks ?? [];
  const block: MemoryBlock | null = blocks.find((seen) => seen.seg === input.seg) ?? null;
  if (block === null) gaps.push(`本段（${input.seg}）在块链里没有块 ⇒ 挂桩无处可指（打包没落？）`);

  // ── ① R3 挂桩 ⇒ 只写索引 ──────────────────────────────────────────────────
  const indexStage = tidyPegIndexStage({ input, block, indexFile, log, gaps });
  const index = indexStage.index;
  const pegWrites = indexStage.pegWrites;
  const indexWritten = indexStage.indexWritten;

  // ── ② R6／R7 期待段点（整理者判「事件」；先按 R8 废弃整链） ──────────────────
  const chainStage = await tidyExpectationStage({ input, block, params, chainFile });
  const chains = chainStage.chains;
  const topics = chainStage.topics;
  const closed = chainStage.closed;
  const chainGaps = chainStage.chainGaps;
  const points = chainStage.points;
  const expired = chainStage.expired;

  // ── ③ R4 信念门 ⇒ R5 模型汇总 ───────────────────────────────────────────────
  const beliefStage = await tidyBeliefStage({ input, index, blocks, chains, params, chainStore: chainStage.chainStore, chainFile, beliefStoreFile, gaps });
  const belief = beliefStage.belief;
  const settled = beliefStage.settled;
  log(`[memory-v2] 信念／期待：过门 ${String(belief?.calls ?? 0)} 次模型调用；`
    + `段点 ${String(points)}（闭合 ${String(closed.length)}）；结账 ${String(settled.length)}；失败 ${String((belief?.errors ?? []).length + chainGaps.length)}`);

  return Object.freeze({
    seg: input.seg,
    blockId: block === null ? null : block.id,
    blockHash: block === null ? null : block.hash,
    pegWrites: pegWrites.writes.length,
    indexWritten,
    chains: Object.freeze({
      topics: Object.freeze(topics) as readonly string[],
      points,
      closed: Object.freeze(closed) as readonly string[],
      expired: expired.expired,
      gaps: Object.freeze(chainGaps) as readonly string[],
    }),
    belief,
    settled: Object.freeze([...settled]) as readonly string[],
    gaps: Object.freeze(gaps) as readonly string[],
  });
}
