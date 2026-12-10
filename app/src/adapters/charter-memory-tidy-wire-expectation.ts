/**
 * adapters/charter-memory-tidy-wire-expectation.ts —— 期待独立链（`memory.expectation.continue`）的能力实现与接线
 *
 * 只读块原文（本段＋回源原文库）判续接／闭合／新事件；不读索引、不读桩、不读摘要（params 里也没有这些格）。
 */

import { NODE_IO, charterOutputOf, writeCharterOutput } from '../core/charter/index.js';
import type { CharterIo, CharterRequest, CharterResponse } from '../core/charter/index.js';
import { MEMORY_EXPECTATION_CAPABILITIES, MEMORY_EXPECTATION_CHARTER_ID, memoryExpectationCharterOf } from '../core/charter/memory-expectation.js';
import type { MemoryExpectationCharterInput } from '../core/charter/memory-expectation.js';
import { blockOfSeg } from '../core/memory/blockchain.js';
import type { MemoryBlock, MemoryBlockEntry } from '../core/memory/blockchain.js';
import type { ExpectationChainStore } from '../core/memory/expectation-chain.js';
import type { ChainParams } from '../core/memory/expectation-chain.js';
import type { ContinuationEntry, ContinuationEventTag } from '../core/memory/expectation-continuation.js';
import type { Timestamp } from '../types/time.js';
import { createCharterWire, registerCharterCapability } from './charter-wire.js';
import type { CharterWire } from './charter-wire.js';
import {
  expireContinuationChainsInFile,
  judgeContinuationSegment,
  loadContinuationParams,
  readContinuationChains,
  writeContinuationChains,
} from './expectation-continuation-wire.js';
import type { ContinuationExpiryFileReading, ContinuationRoundReading } from './expectation-continuation-wire.js';
import { syncExpectationProjection } from './expectation-chain-projection.js';
import {
  envelopeHolds,
  fail,
  numberParam,
  stringParam,
} from './charter-memory-tidy-wire-shared.js';
import type {
  CharterHandlerOf,
  MemoryTidyHandlerOptions,
  MemoryTidyWireOptions,
} from './charter-memory-tidy-wire-shared.js';
import { readTopicStore } from './topic-store-file.js';

/** 一条块条目 → B5a 的原文条目（`speaker` 从行首「谁：」取；取不到就照实写「未知」，不编）。 */
function continuationEntryOfBlockEntry(entry: MemoryBlockEntry): ContinuationEntry {
  const text = entry.text;
  const matched = /^([^：:]{1,40})[：:]/u.exec(text);
  const speaker = matched === null ? '未知' : matched[1].trim();
  return Object.freeze({ ref: entry.ref, at: entry.at, speaker: speaker === '' ? '未知' : speaker, text });
}

/** 全块链的原文库（开链段点的 refs 回块取原文用；只读）。
 *  合并块会原样复制来源块的条目 ⇒ 同一 ref 会出现多份；这里按 ref 去重（内容必须逐字一致，
 *  不一致才是两份真相，抛）。 */
function libraryOfBlocks(blocks: readonly MemoryBlock[]): readonly ContinuationEntry[] {
  const byRef = new Map<string, ContinuationEntry>();
  for (const block of blocks) {
    for (const entry of block.entries) {
      const shaped = continuationEntryOfBlockEntry(entry);
      const previous = byRef.get(shaped.ref);
      if (previous !== undefined) {
        if (previous.at !== shaped.at || previous.speaker !== shaped.speaker || previous.text !== shaped.text) {
          throw new Error(`原文库同一 ref 出现两份不同内容：${JSON.stringify(shaped.ref)}`);
        }
        continue;
      }
      byRef.set(shaped.ref, shaped);
    }
  }
  return Object.freeze([...byRef.values()]) as readonly ContinuationEntry[];
}

/**
 * 〔B6·YEL-7〕**本段的事件标签**（§11.2「事件标签（只作索引）」）。
 *
 * 来源只有一个：块条目落盘时带的 `tokens`（原文的高权词元，写链抽出来的索引性字段）。**不读 peg、
 * 不读索引库、不读摘要**——所以 hostile-index 那一类敌对索引影响不到它，期待链的「不读桩」边界不变。
 * 条目没有词元 ⇒ 这条不出标签；整段没有标签 ⇒ 材料里如实写「这一段没有事件标签」（不编标签）。
 */
function eventTagsOfEntries(entries: readonly MemoryBlockEntry[]): readonly ContinuationEventTag[] {
  const tags: ContinuationEventTag[] = [];
  for (const entry of entries) {
    const words: string[] = [];
    for (const token of entry.tokens) {
      const trimmed = typeof token === 'string' ? token.trim() : '';
      if (trimmed !== '' && !words.includes(trimmed)) words.push(trimmed);
    }
    if (words.length === 0) continue;
    tags.push(Object.freeze({ ref: entry.ref, tags: Object.freeze(words) as readonly string[] }));
  }
  return Object.freeze(tags) as readonly ContinuationEventTag[];
}

/** 一段读链的三件东西（参数件／过期／整份链）；读失败由调用方按 `chain-read-failed` 记。 */
interface ExpectationChainSetup {
  readonly chainParams: ChainParams;
  readonly expired: ContinuationExpiryFileReading;
  readonly chainStore: ExpectationChainStore;
}

function expectationChainSetupOf(chainFile: string, paramsFile: string, atEpochSeconds: number): ExpectationChainSetup {
  const chainParams = loadContinuationParams(paramsFile);
  const expired = expireContinuationChainsInFile({ now: atEpochSeconds, params: chainParams, file: chainFile, at: atEpochSeconds });
  const chainStore = readContinuationChains(chainParams, chainFile);
  return { chainParams, expired, chainStore };
}

/**
 * 〔B6·YEL-3〕段内没有块 ⇒ 这一段没有可读材料，**一件期待都没判**。不许记成「判过了」：
 * 不调模型（llmCalls:0）、不写链文件（written:false），封套 gaps 点名原因，台账这一行照样留下。
 */
function writeNoBlockExpectationOf(input: {
  readonly request: CharterRequest;
  readonly io: CharterIo;
  readonly now: () => number;
  readonly outputFile: string;
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly chainStore: ExpectationChainStore;
  readonly expired: ContinuationExpiryFileReading;
}): CharterResponse {
  const { request, io, now, outputFile, seg, atEpochSeconds, chainStore, expired } = input;
  try {
    writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), null, {
      seg,
      at: atEpochSeconds,
      blockId: null,
      openChains: chainStore.chains.filter((chain) => chain.status === 'open').length,
      topics: Object.freeze([] as string[]),
      points: 0,
      continued: Object.freeze([] as string[]),
      closed: Object.freeze([] as string[]),
      created: Object.freeze([] as string[]),
      skipped: Object.freeze([] as string[]),
      unchanged: Object.freeze([] as string[]),
      expired: expired.expired,
      missingRefs: Object.freeze([] as string[]),
      gaps: Object.freeze([
        `段内没有块（seg=${seg}，打包没落？）⇒ 未判期待：不调模型、不写链`,
      ] as string[]),
      llmCalls: 0,
      written: false,
    }), io);
  } catch {
    return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
  }
  return { status: 'ok', outputs: [...request.outputs] };
}

/** 判定之后的落盘：写链（有判定时）→ 同步旧反馈台账 → 算 topics → 写产出封套。 */
function writeExpectationOf(input: {
  readonly request: CharterRequest;
  readonly io: CharterIo;
  readonly now: () => number;
  readonly outputFile: string;
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly block: MemoryBlock;
  readonly chainFile: string;
  readonly chainParams: ChainParams;
  readonly expired: ContinuationExpiryFileReading;
  readonly chainStore: ExpectationChainStore;
  readonly reading: ContinuationRoundReading;
}): CharterResponse {
  const { request, io, now, outputFile, seg, atEpochSeconds, block, chainFile, chainParams, expired, chainStore, reading } = input;
  let written = false;
  if (reading.answer !== null) {
    try {
      writeContinuationChains(chainFile, reading.chains, atEpochSeconds, chainParams);
      written = true;
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `chain-write-failed: ${(error as Error).message}`, retryable: true };
    }
  }
  try {
    // 生产只在新链；旧反馈台账只是单向投影（所有者 2026-12-02：同一个东西，反馈照旧）。
    syncExpectationProjection({ at: atEpochSeconds * 1000, chainFile });
  } catch (error) {
    return { status: 'failed', outputs: [], errorCode: `expectation-projection-failed: ${(error as Error).message}`, retryable: true };
  }
  const topics: string[] = [];
  const topicsOfIds = new Map<string, string>();
  for (const chain of chainStore.chains) topicsOfIds.set(chain.id, chain.topic);
  for (const chain of reading.chains) topicsOfIds.set(chain.id, chain.topic);
  const verdictIds = reading.answer === null ? [] : reading.answer.chains.map((verdict) => verdict.chainId);
  for (const id of [...verdictIds, ...reading.created]) {
    const topic = topicsOfIds.get(id);
    if (topic !== undefined && !topics.includes(topic)) topics.push(topic);
  }
  try {
    writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), null, {
      seg,
      at: atEpochSeconds,
      blockId: block.id,
      openChains: reading.openChains,
      topics: Object.freeze([...topics]),
      points: reading.continued.length,
      continued: Object.freeze(reading.continued.map((point) => point.chainId)),
      closed: reading.closed,
      created: reading.created,
      skipped: reading.skipped,
      unchanged: reading.unchanged,
      expired: expired.expired,
      missingRefs: reading.missingRefs,
      gaps: reading.gaps,
      llmCalls: reading.llmCalls,
      written,
    }), io);
  } catch {
    return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
  }
  return { status: 'ok', outputs: [...request.outputs] };
}

/**
 * **造一个「期待独立链」能力实现**（`memory.expectation.continue`）。
 *
 * 固定顺序：读块原文（本段 ＋ 回源原文库）→ R8 过期 → B5a 判续接／闭合／新事件 → 落链 → 封套。
 * **不读索引、不读桩、不读摘要**：`params` 里没有 `indexFile`／`pegs`（章程那一侧也没有）。
 */
export function createMemoryExpectationHandlers(
  options: MemoryTidyHandlerOptions = {},
): Readonly<Record<string, CharterHandlerOf>> {
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());

  const expectationContinue = async (request: CharterRequest): Promise<CharterResponse> => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) return { status: 'ok', outputs: [...request.outputs] };
    if (options.llm === undefined) fail('本步要调模型，但没注入 llm 端口（不假装成功）');
    const seg = stringParam(params, 'seg');
    const atEpochSeconds = numberParam(params, 'atEpochSeconds');
    const topicStoreFile = stringParam(params, 'topicStoreFile');
    const chainFile = stringParam(params, 'chainFile');
    const paramsFile = stringParam(params, 'paramsFile');
    const deadline: Timestamp = Object.freeze({
      __kind: 'timestamp' as const,
      epochSeconds: numberParam(params, 'deadlineEpochSeconds'),
    });
    let block: MemoryBlock | null = null;
    let blocks: readonly MemoryBlock[] = [];
    try {
      blocks = readTopicStore(topicStoreFile).store.blocks ?? [];
      block = blockOfSeg(blocks, seg);
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `topic-store-read-failed: ${(error as Error).message}`, retryable: true };
    }
    const library = libraryOfBlocks(blocks);
    const segment = Object.freeze({
      seg,
      at: atEpochSeconds,
      entries: Object.freeze(block === null ? [] : block.entries.map((entry) => continuationEntryOfBlockEntry(entry))),
    });
    /** 本段事件标签（只作索引；来源＝块条目的 tokens，不读 peg／索引库）。 */
    const tags = eventTagsOfEntries(block === null ? [] : block.entries);
    let setup: ExpectationChainSetup;
    try {
      setup = expectationChainSetupOf(chainFile, paramsFile, atEpochSeconds);
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `chain-read-failed: ${(error as Error).message}`, retryable: true };
    }
    if (block === null) {
      return writeNoBlockExpectationOf({
        request, io, now, outputFile, seg, atEpochSeconds, chainStore: setup.chainStore, expired: setup.expired,
      });
    }
    let reading: ContinuationRoundReading;
    try {
      reading = await judgeContinuationSegment({
        llm: options.llm,
        deadline,
        segment,
        chains: setup.chainStore.chains,
        library,
        tags,
        params: setup.chainParams,
      });
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `expectation-judge-failed: ${(error as Error).message}`, retryable: true };
    }
    return writeExpectationOf({
      request, io, now, outputFile, seg, atEpochSeconds, block, chainFile,
      chainParams: setup.chainParams, expired: setup.expired, chainStore: setup.chainStore, reading,
    });
  };

  return Object.freeze({
    [MEMORY_EXPECTATION_CAPABILITIES.continue]: expectationContinue,
  });
}

/** 往一套 wire 里注册「期待独立链」能力。 */
export function registerMemoryExpectationCapabilities(
  wire: CharterWire,
  options: MemoryTidyHandlerOptions = {},
): CharterWire {
  const handlers = createMemoryExpectationHandlers(options);
  registerCharterCapability(
    wire,
    MEMORY_EXPECTATION_CAPABILITIES.continue,
    handlers[MEMORY_EXPECTATION_CAPABILITIES.continue] as (request: CharterRequest) => Promise<CharterResponse>,
  );
  return wire;
}

/** 组装「期待独立链」的 wire。 */
export function createMemoryExpectationWire(options: MemoryTidyWireOptions = {}): CharterWire {
  const base = {
    ...(options.runsDir === undefined ? {} : { runsDir: options.runsDir }),
    ...(options.io === undefined ? {} : { io: options.io }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    ...(options.log === undefined ? {} : { log: options.log }),
  };
  const handlers = {
    ...(options.io === undefined ? {} : { io: options.io }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.llm === undefined ? {} : { llm: options.llm }),
  };
  return registerMemoryExpectationCapabilities(createCharterWire(base), handlers);
}

/** 注册一本 `charter.memory-expectation` 实例。 */
export function registerMemoryExpectationCharter(wire: CharterWire, input: MemoryExpectationCharterInput): CharterWire {
  wire.scheduler.registerCharter(memoryExpectationCharterOf(input), `${MEMORY_EXPECTATION_CHARTER_ID}:${input.runId}`);
  return wire;
}
