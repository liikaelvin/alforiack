/**
 * adapters/charter-memory-tidy-wire-belief.ts —— 信念汇总链（`memory.belief.round` → `memory.chain.settle`）的能力实现与接线
 *
 * 信念只继承挂桩／期待链的**无损事实**，细节回源块链与索引；结账只碰 `closed && settledAt===null` 的链。
 */

import { NODE_IO, charterOutputOf, writeCharterOutput } from '../core/charter/index.js';
import type { CharterIo, CharterRequest, CharterResponse } from '../core/charter/index.js';
import { MEMORY_BELIEF_CAPABILITIES, MEMORY_BELIEF_CHARTER_ID, beliefInheritanceOf, memoryBeliefCharterOf } from '../core/charter/memory-belief.js';
import type { MemoryBeliefCharterInput, MemoryBeliefInheritance } from '../core/charter/memory-belief.js';
import type { BeliefParams } from '../core/memory/belief.js';
import type { MemoryBlock } from '../core/memory/blockchain.js';
import type { ExpectationChain } from '../core/memory/expectation-chain.js';
import type { MemoryIndex } from '../core/memory/index-store.js';
import type { Llm } from '../ports/llm.js';
import type { Timestamp } from '../types/time.js';
import { loadBeliefParams, readBeliefStore, refsByPegOf, runBeliefRound } from './belief-wire.js';
import { createCharterWire, registerCharterCapability } from './charter-wire.js';
import type { CharterWire } from './charter-wire.js';
import {
  bodyOf,
  envelopeHolds,
  fail,
  isPlainObject,
  numberParam,
  optionalStringParam,
  stringParam,
  stringsOf,
} from './charter-memory-tidy-wire-shared.js';
import type {
  CharterHandlerOf,
  MemoryTidyHandlerOptions,
  MemoryTidyWireOptions,
} from './charter-memory-tidy-wire-shared.js';
import { readExpectationChainStore, settleClosedChains, writeExpectationChainStore } from './expectation-chain-wire.js';
import { readMemoryIndex } from './memory-index-file.js';
import { readTopicStore } from './topic-store-file.js';

/** 信念汇总要读的四样东西（参数件／索引／块链／链文件）；读失败由调用方按 `belief-read-failed` 记。 */
interface BeliefReads {
  readonly beliefParams: BeliefParams;
  readonly index: MemoryIndex;
  readonly blocks: readonly MemoryBlock[];
  readonly chains: readonly ExpectationChain[];
}

function beliefReadsOf(
  paramsFile: string,
  indexFile: string,
  topicStoreFile: string,
  chainFile: string,
): BeliefReads {
  const beliefParams = loadBeliefParams(paramsFile);
  const index = readMemoryIndex(indexFile).index;
  const blocks = readTopicStore(topicStoreFile).store.blocks ?? [];
  const chains = readExpectationChainStore(beliefParams, chainFile).chains;
  return { beliefParams, index, blocks, chains };
}

/**
 * ① 信念门 ＋ 汇总：继承挂桩／期待链的无损事实，细节回源块链与索引（`belief-wire.ts` 那一份）。
 *
 * 没注入 llm 端口时，检查落在读盘之后、调模型之前的同一个 `try` 里（与改前一致）：
 * 回 `belief-round-failed:` 而不是拒收。
 */
async function beliefRoundOf(
  request: CharterRequest,
  io: CharterIo,
  now: () => number,
  llm: Llm | undefined,
): Promise<CharterResponse> {
  const params = request.params;
  const outputFile = stringParam(params, 'outputFile');
  if (envelopeHolds(outputFile, request, io)) return { status: 'ok', outputs: [...request.outputs] };
  const atEpochSeconds = numberParam(params, 'atEpochSeconds');
  const indexFile = stringParam(params, 'indexFile');
  const topicStoreFile = stringParam(params, 'topicStoreFile');
  const chainFile = stringParam(params, 'chainFile');
  const beliefStoreFile = stringParam(params, 'beliefStoreFile');
  const paramsFile = stringParam(params, 'paramsFile');
  const readingsFile = stringParam(params, 'readingsFile');
  const deadline: Timestamp = Object.freeze({
    __kind: 'timestamp' as const,
    epochSeconds: numberParam(params, 'deadlineEpochSeconds'),
  });
  let reads: BeliefReads;
  try {
    reads = beliefReadsOf(paramsFile, indexFile, topicStoreFile, chainFile);
  } catch (error) {
    return { status: 'failed', outputs: [], errorCode: `belief-read-failed: ${(error as Error).message}`, retryable: true };
  }
  const { beliefParams, index, blocks, chains } = reads;
  let inheritance: MemoryBeliefInheritance;
  try {
    inheritance = beliefInheritanceOf({
      pegs: [...refsByPegOf(index).entries()].map(([peg, refs]) => Object.freeze({ peg, refs })),
      chains,
    });
  } catch (error) {
    return { status: 'failed', outputs: [], errorCode: `inheritance-failed: ${(error as Error).message}`, retryable: true };
  }
  let round;
  try {
    if (llm === undefined) fail('本步要调模型，但没注入 llm 端口（不假装成功）');
    round = await runBeliefRound({
      llm,
      at: atEpochSeconds,
      deadline,
      index,
      blocks,
      chains,
      params: beliefParams,
      store: readBeliefStore(beliefStoreFile),
      storeFile: beliefStoreFile,
      readingsFile,
    });
  } catch (error) {
    return { status: 'failed', outputs: [], errorCode: `belief-round-failed: ${(error as Error).message}`, retryable: true };
  }
  let beliefs = null as number | null;
  try {
    beliefs = readBeliefStore(beliefStoreFile).beliefs.length;
  } catch {
    beliefs = null;
  }
  try {
    writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), null, {
      at: atEpochSeconds,
      calls: round.calls,
      created: round.created,
      replaced: Object.freeze(round.replaced.map((item) => item.peg)),
      kept: round.kept,
      settleChainIds: round.settleChainIds,
      errors: Object.freeze(round.errors.map((item) => `${item.peg}：${item.error}`)),
      storeFile: beliefStoreFile,
      beliefs,
      inheritance,
    }), io);
  } catch {
    return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
  }
  return { status: 'ok', outputs: [...request.outputs] };
}

/** ② 闭合链随信念产出结账（只结 `closed && settledAt===null` 的链）。 */
function chainSettleOf(request: CharterRequest, io: CharterIo, now: () => number): CharterResponse {
  const params = request.params;
  const outputFile = stringParam(params, 'outputFile');
  if (envelopeHolds(outputFile, request, io)) return { status: 'ok', outputs: [...request.outputs] };
  const atEpochSeconds = numberParam(params, 'atEpochSeconds');
  const beliefFile = stringParam(params, 'beliefFile');
  const chainFile = stringParam(params, 'chainFile');
  const paramsFile = stringParam(params, 'paramsFile');
  const prev = optionalStringParam(params, 'prev');
  let chainIds: readonly string[];
  try {
    const body = bodyOf(beliefFile, io);
    if (!isPlainObject(body)) fail(`信念封套 ${beliefFile} 的 body 须为对象`);
    chainIds = stringsOf(body.settleChainIds, '信念封套的 settleChainIds');
  } catch (error) {
    return { status: 'failed', outputs: [], errorCode: `belief-read-failed: ${(error as Error).message}`, retryable: true };
  }
  let chainParams;
  let store;
  try {
    chainParams = loadBeliefParams(paramsFile);
    store = readExpectationChainStore(chainParams, chainFile);
  } catch (error) {
    return { status: 'failed', outputs: [], errorCode: `chain-read-failed: ${(error as Error).message}`, retryable: true };
  }
  let settled: readonly string[];
  let skipped: readonly string[];
  let written = false;
  try {
    const reading = settleClosedChains({ chainIds, chains: store.chains, at: atEpochSeconds, params: chainParams });
    settled = reading.settled;
    skipped = reading.skipped;
    if (settled.length > 0) {
      writeExpectationChainStore(
        chainFile,
        Object.freeze({ kind: store.kind, version: store.version, chains: reading.chains }) as typeof store,
        atEpochSeconds,
        chainParams,
      );
      written = true;
    }
  } catch (error) {
    return { status: 'failed', outputs: [], errorCode: `chain-settle-failed: ${(error as Error).message}`, retryable: true };
  }
  try {
    writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), prev, {
      chainIds: Object.freeze([...chainIds]),
      settled: Object.freeze([...settled]),
      skipped: Object.freeze([...skipped]),
      written,
    }), io);
  } catch {
    return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
  }
  return { status: 'ok', outputs: [...request.outputs] };
}

/** **造两个「信念汇总」能力实现**（`memory.belief.round`／`memory.chain.settle`）。 */
export function createMemoryBeliefHandlers(
  options: MemoryTidyHandlerOptions = {},
): Readonly<Record<string, CharterHandlerOf>> {
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());
  return Object.freeze({
    [MEMORY_BELIEF_CAPABILITIES.round]: (request: CharterRequest): Promise<CharterResponse> => beliefRoundOf(request, io, now, options.llm),
    [MEMORY_BELIEF_CAPABILITIES.settle]: (request: CharterRequest): CharterResponse => chainSettleOf(request, io, now),
  });
}

/** 往一套 wire 里注册两个「信念汇总」能力。 */
export function registerMemoryBeliefCapabilities(
  wire: CharterWire,
  options: MemoryTidyHandlerOptions = {},
): CharterWire {
  const handlers = createMemoryBeliefHandlers(options);
  for (const capability of [MEMORY_BELIEF_CAPABILITIES.round, MEMORY_BELIEF_CAPABILITIES.settle]) {
    registerCharterCapability(wire, capability, handlers[capability] as (request: CharterRequest) => Promise<CharterResponse>);
  }
  return wire;
}

/** 组装「信念汇总」的 wire。 */
export function createMemoryBeliefWire(options: MemoryTidyWireOptions = {}): CharterWire {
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
  return registerMemoryBeliefCapabilities(createCharterWire(base), handlers);
}

/** 注册一本 `charter.memory-belief` 实例。 */
export function registerMemoryBeliefCharter(wire: CharterWire, input: MemoryBeliefCharterInput): CharterWire {
  wire.scheduler.registerCharter(memoryBeliefCharterOf(input), `${MEMORY_BELIEF_CHARTER_ID}:${input.runId}`);
  return wire;
}
