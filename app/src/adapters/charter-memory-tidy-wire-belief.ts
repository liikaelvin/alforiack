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
import { readFileSync } from 'node:fs';

import { buildFaceTable } from '../core/memory/creed-face.js';
import { loadTidyPegTable } from '../core/memory/topic-agent.js';
import { electBeliefFaces, type FaceElectionParams } from '../core/memory/belief-face.js';
import type { BeliefStore } from '../core/memory/belief.js';
import { changedBeliefIdsOf, runBeliefGrowth } from './belief-growth.js';
import { writeBeliefStore } from './belief-wire.js';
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
/** 读一次信念库的「变动前」快照（拿不到 ⇒ 空库；不让选举／成长因为读失败而抛）。 */
function beliefSnapshotOf(file: string): BeliefStore {
  try {
    return readBeliefStore(file);
  } catch {
    return Object.freeze({ kind: 'belief-store' as const, version: 'belief-store/v1', beliefs: Object.freeze([]) as readonly never[], memos: Object.freeze([]) as readonly never[] });
  }
}

/**
 * 〔D5.4／D5.5 ＋ 成长〕信念维护之后的两步：
 * 1. **面内选举**：同面够格者按三条依据取一，原核让位转 `superseded`（沿革留痕），其余转 `candidate`；
 * 2. **成长**：对本轮有变动的信念逐条调一次模型拿轴微调，走初始化链路重算基线，只写 `initParams`
 *    （档案隔离闸在 `runBeliefGrowth` 里）。
 *
 * 两步都**不许把章程判死**：出错只记读数（`election.error`／`growth.errors`），信念库照常可读。
 */
async function revalidateBeliefsOf(input: {
  readonly request: CharterRequest;
  readonly llm: Llm;
  readonly atEpochSeconds: number;
  readonly deadline: Timestamp;
  readonly beliefStoreFile: string;
  readonly storeBefore: BeliefStore;
  readonly snapshotFile?: string;
  readonly archiveLayoutFile?: string;
}): Promise<{ readonly election: Record<string, unknown> | null; readonly growth: Record<string, unknown> | null }> {
  const before = input.storeBefore;
  let election: Record<string, unknown> | null = null;
  let growth: Record<string, unknown> | null = null;
  try {
    const store = readBeliefStore(input.beliefStoreFile);
    const table = loadTidyPegTable();
    const faceTable = buildFaceTable(table.faces);
    const result = electBeliefFaces({
      beliefs: store.beliefs,
      store,
      faceOfPeg: (peg: string) => {
        try { return faceTable.faceOfPeg.get(peg) ?? ''; } catch { return ''; }
      },
      faceIds: table.faces.map((face) => face.id),
      params: promoteParamsOf(),
      now: input.atEpochSeconds,
    });
    if (result.changed) writeBeliefStore(input.beliefStoreFile, result.store as BeliefStore, input.atEpochSeconds);
    election = {
      changed: result.changed,
      faces: result.faces.map((face) => ({ face: face.face, winners: face.winners, candidates: face.candidates, why: face.why })),
      successions: result.successions,
      superseded: result.superseded,
    };
  } catch (error) {
    election = { error: error instanceof Error ? error.message : String(error) };
  }
  try {
    const changed = changedBeliefIdsOf(before, readBeliefStore(input.beliefStoreFile));
    growth = await runBeliefGrowth({
      llm: input.llm,
      at: input.atEpochSeconds,
      deadline: input.deadline,
      store: readBeliefStore(input.beliefStoreFile),
      changedIds: changed,
      storeFile: input.beliefStoreFile,
      ...(input.snapshotFile === undefined ? {} : { snapshotFile: input.snapshotFile }),
      ...(input.archiveLayoutFile === undefined ? {} : { archiveLayoutFile: input.archiveLayoutFile }),
    }) as unknown as Record<string, unknown>;
  } catch (error) {
    growth = { written: 'error', errors: [error instanceof Error ? error.message : String(error)] };
  }
  return { election, growth };
}

/** 选举门槛（`app/data/creed.json:params.promote` 的原值；缺项抛，不补默认）。 */
function promoteParamsOf(): FaceElectionParams {
  const raw = JSON.parse(readFileSync('app/data/creed.json', 'utf8')) as { readonly params?: { readonly promote?: Record<string, { readonly value?: unknown }> } };
  const promote = raw.params?.promote ?? {};
  const valueOf = (key: string): number => {
    const value = promote[key]?.value;
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`app/data/creed.json:params.promote.${key} 缺值或类型不对：${JSON.stringify(value)}`);
    return value;
  };
  return Object.freeze({
    supportsLead: valueOf('supportsLead'),
    countersMax: valueOf('countersMax'),
    holdDays: valueOf('holdDays'),
    daySeconds: valueOf('daySeconds'),
    coresPerFace: valueOf('coresPerFace'),
  });
}

/** 信念库里现在有几条（读失败 ⇒ `null`，不假装 0）。 */
function beliefCountOf(file: string): number | null {
  try {
    return readBeliefStore(file).beliefs.length;
  } catch {
    return null;
  }
}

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
  /* 〔修〕「变动」的基准必须是**这一轮维护之前**的库：改前在维护之后才读，读到的已是结果 ⇒ 永远 0 条变动。 */
  const storeBefore = beliefSnapshotOf(beliefStoreFile);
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
  const after = await revalidateBeliefsOf({ request, llm: llm as Llm, atEpochSeconds, deadline, beliefStoreFile, storeBefore });

  const beliefs = beliefCountOf(beliefStoreFile);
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
      election: after.election,
      growth: after.growth,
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
