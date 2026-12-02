/**
 * adapters/charter-memory-tidy-wire.ts —— 〔B2〕**`charter.daypart-tidy`／`charter.memory-maintain` 的七个能力实现 ＋ 接线口**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` §三（每步先原子写、再回信号）／§三.3（`(runId, stepId)` 幂等）／
 * §四（章程调能力，不调模块名）／§五（tidy＝整理→挂桩→期待→信念→结账；maintain＝合并/过期）／§十 B2。
 *
 * ## 本件只做三件事
 * 1. **注册七个能力**（名字由 `core/charter/memory-tidy.ts`／`memory-maintain.ts` 给死）：
 *    `memory.tidy.plan`／`memory.peg.index`／`memory.expectation.points`／`memory.belief.round`／
 *    `memory.chain.settle`／`memory.merge.periods`／`memory.chain.expire`；
 * 2. **每步的落盘顺序写死**：先写产物（共享数据件）→ 再**原子写**本步产出封套（`core/charter/output.ts`，
 *    带 `at/runId/stepId/prev`）→ 最后回信号；
 * 3. **接上一步的引用**：`prev` 只记**文件路径**（§三.4「因果从文件重建」），不传对象、不调别的模块。
 *
 * ## 幂等（`(runId, stepId)`；§三.3）—— 逐条写清「凭什么重跑不重复写」
 * | 步 | 判据 |
 * |---|---|
 * | `tidy.plan` | 封套在且 `(runId,stepId)` 对 ⇒ 直接回成功。只写自己的计划件，重跑逐字相同 |
 * | `peg.index` | 封套同款；`index-store.ts:withPegOf` 是**幂等改写**（同 `ref` 同 `peg` 再写一遍逐字相同） |
 * | `expectation.points` | 封套同款；**另加「同主题同段已判过 ⇒ 不再判」**：链里已有 `at` 等于本段时刻的段点 ⇒ 跳过该主题（不重复调模型、不重复落点） |
 * | `belief.round` | 封套同款；`runBeliefRound` 的代码门自带幂等：备忘已前进（条目 ref 集／回忆档／已结账闭合链都一致）⇒ `possible:[]`、一次模型都不调、一个字节都不写 |
 * | `chain.settle` | 封套同款；`settleClosedChains` 跳过 `settledAt !== null` 的链（同一条链不会结两次账） |
 * | `merge.periods` | 封套同款；`mergePreviousPeriods`／`mergeBlocks` 自带「同粗段已有块 ⇒ `already-merged`，不重复追加」 |
 * | `chain.expire` | 封套同款；`expireChainsInStore` 没有可废弃的链 ⇒ 一个字节都不写（`written:false`） |
 * ⇒ 断电重跑同一步：**不重复挂桩、不重复段点、不重复信念、不重复结账、不重复粗块**。
 *
 * ## 复用（不写第二套算法）
 * - 整理计划：`core/memory/daypart-close-tidy.ts:pegIndexWritesOf`／`segmentLineFactsOf`；
 * - 挂桩：`core/memory/index-store.ts:withPegOf` ＋ `adapters/memory-index-file.ts`；
 * - 期待段点／过期／结账：`adapters/expectation-chain-wire.ts:judgeExpectationPoints`／
 *   `expireChainsInStore`／`settleClosedChains`（与 `ui-api.ts:memoryV2TidyWireOf` 同一份）；
 * - 信念：`adapters/belief-wire.ts:runBeliefRound`／`readBeliefStore`／`loadBeliefParams`；
 * - 周期合并：`adapters/merge-wire.ts:mergePreviousPeriods`（补账在它内部，另立一步会是第二套算法）。
 *
 * ## 模型调用（§五「模型仍在 adapters，模块只交结果」）
 * 两个要模型的能力（`expectation.points`／`belief.round`）**只**经 `options.llm`（`ports/llm.ts:Llm`）
 * 与 `params.deadlineEpochSeconds` 说话；本件不取时钟、不设超时、不认识任何模型。
 *
 * ## 本件不做什么
 * 不判断「该不该整理／该不该合并」、不选步骤、不重试（重试是调度器执行章程的 `onError`）；
 * 不碰 `record`／`block.pack`／`index.chain`（B1 的写域），不改 `tidy`／`belief`／`merge` 的任何口径。
 */

import { env } from 'node:process';

import { NODE_IO, charterOutputOf, isCharterOutputOf, readCharterOutput, readJsonFile, writeCharterOutput } from '../core/charter/index.js';
import type { CharterIo, CharterRequest, CharterResponse, RunOutcome } from '../core/charter/index.js';
import {
  MEMORY_MAINTAIN_CAPABILITIES,
  MEMORY_MAINTAIN_CHARTER_ID,
  memoryMaintainCharterOf,
  memoryMaintainFilesOf,
} from '../core/charter/memory-maintain.js';
import type { MemoryMaintainCharterInput, MemoryMaintainFiles } from '../core/charter/memory-maintain.js';
import {
  MEMORY_TIDY_CAPABILITIES,
  MEMORY_TIDY_CHARTER_ID,
  memoryTidyCharterOf,
  memoryTidyFilesOf,
} from '../core/charter/memory-tidy.js';
import type { MemoryTidyCharterInput, MemoryTidyFiles, MemoryTidyPegNode } from '../core/charter/memory-tidy.js';
import { blockOfSeg } from '../core/memory/blockchain.js';
import type { MemoryBlock, MemoryBlockEntry } from '../core/memory/blockchain.js';
import { pegIndexWritesOf, segmentLineFactsOf } from '../core/memory/daypart-close-tidy.js';
import { entryCountOf, indexEntryOf, withPegOf } from '../core/memory/index-store.js';
import type { MemoryIndex } from '../core/memory/index-store.js';
import type { ExpectationChain } from '../core/memory/expectation-chain.js';
import type { Llm } from '../ports/llm.js';
import type { Timestamp } from '../types/time.js';
import { loadBeliefParams, readBeliefStore, runBeliefRound } from './belief-wire.js';
import { CHARTER_RUNS_DIR, createCharterWire, registerCharterCapability } from './charter-wire.js';
import type { CharterWire, CharterWireOptions } from './charter-wire.js';
import {
  chainOfTopicOf,
  expireChainsInStore,
  judgeExpectationPoints,
  readExpectationChainStore,
  settleClosedChains,
  writeExpectationChainStore,
} from './expectation-chain-wire.js';
import { readMemoryIndex, writeMemoryIndex } from './memory-index-file.js';
import { mergePreviousPeriods } from './merge-wire.js';
import type { MergeLevelSummary } from './merge-wire.js';
import { readTopicStore } from './topic-store-file.js';

/** 产品落点（与既有写口同一份字面量；自检一律显式指到 `_tmp/**`）。 */
export const MEMORY_TIDY_TOPIC_STORE_FILE = 'app/runtime/topic-store.json';
export const MEMORY_TIDY_INDEX_FILE = 'app/runtime/memory-index.json';
export const MEMORY_TIDY_CHAIN_FILE = 'app/runtime/expectation-chains.json';
export const MEMORY_TIDY_BELIEF_STORE_FILE = 'app/runtime/beliefs.json';
export const MEMORY_TIDY_PARAMS_FILE = 'app/data/belief-params.json';
export const MEMORY_TIDY_BELIEF_READINGS_FILE = 'app/runtime/readings/beliefs.jsonl';
export const MEMORY_MAINTAIN_TOPIC_STORE_FILE = MEMORY_TIDY_TOPIC_STORE_FILE;
export const MEMORY_MAINTAIN_CHAIN_FILE = MEMORY_TIDY_CHAIN_FILE;
export const MEMORY_MAINTAIN_PARAMS_FILE = MEMORY_TIDY_PARAMS_FILE;

/**
 * 新路径 flag 的两个字面量（与 B1 同一份口径，本件不新造开关）。
 * - `'v2'`：`charter-wire.ts:CHARTER_RUNTIME_FLAG` 定的值（B0 的唯一口径）；
 * - `'charter'`：派单原文 `MEMORY_RUNTIME=charter` 的字面量。
 * 两个都开新路径；**其余任何值（含不设／`legacy`／`1`／`on`）一律走 legacy**。
 */
export const MEMORY_TIDY_FLAG_VALUES: readonly string[] = Object.freeze(['v2', 'charter']);

/** 新路径开关（默认关；与 B1 的 `memoryWriteCharterEnabled` 同一份判据，只在这里复用一次）。 */
export function memoryTidyCharterEnabled(envTable: Readonly<Record<string, string | undefined>> = env): boolean {
  const value = envTable.MEMORY_RUNTIME;
  if (value === undefined) return false;
  return MEMORY_TIDY_FLAG_VALUES.includes(value);
}

/** 统一抛法（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter-memory-tidy-wire] ${message}`);
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const stringParam = (params: Readonly<Record<string, unknown>>, key: string): string => {
  const value = params[key];
  if (typeof value !== 'string' || value.trim() === '') fail(`params.${key} 须为非空字符串（拿到 ${JSON.stringify(value)}）`);
  return value;
};

const numberParam = (params: Readonly<Record<string, unknown>>, key: string): number => {
  const value = params[key];
  if (typeof value !== 'number' || !Number.isInteger(value)) fail(`params.${key} 须为整数（拿到 ${JSON.stringify(value)}）`);
  return value;
};

const optionalStringParam = (params: Readonly<Record<string, unknown>>, key: string): string | null => {
  const value = params[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.trim() === '') fail(`params.${key} 若给须为非空字符串（拿到 ${JSON.stringify(value)}）`);
  return value;
};

/** 一步的幂等命中：产出封套已在且 `(runId, stepId)` 对（坏文件当作没有 ⇒ 该重写）。 */
function envelopeHolds(file: string, request: CharterRequest, io: CharterIo): boolean {
  let raw: unknown;
  try {
    raw = readJsonFile(file, io);
  } catch {
    return false; // 坏产出不当成「已有」：原子重写一遍（不静默沿用坏件）
  }
  return isCharterOutputOf(raw, { runId: request.runId, stepId: request.stepId });
}

/** 读一个封套的 `body`（读不出 ⇒ 抛；调用方按「输入坏了」处理）。 */
function bodyOf(file: string, io: CharterIo): unknown {
  const envelope = readCharterOutput(file, io);
  if (envelope === null) fail(`读不到产出封套：${file}`);
  return envelope.body;
}

/** 计划件的形状（`tidy.plan` 写、后四步读；唯一一份）。 */
interface TidyPlanBody {
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly blockId: string | null;
  readonly blockHash: string | null;
  readonly pegs: readonly MemoryTidyPegNode[];
  readonly pegWrites: readonly { readonly ref: string; readonly peg: string }[];
  readonly gaps: readonly string[];
  readonly facts: readonly { readonly ref: string; readonly at: number; readonly text: string }[];
}

const stringsOf = (raw: unknown, where: string): readonly string[] => {
  if (!Array.isArray(raw)) fail(`${where} 须为数组（拿到 ${JSON.stringify(raw)}）`);
  return Object.freeze((raw as unknown[]).map((item, index) => {
    if (typeof item !== 'string') fail(`${where}[${index}] 须为字符串（拿到 ${JSON.stringify(item)}）`);
    return item;
  }));
};

/** 把计划件的 `body` 读成 `TidyPlanBody`（形状不合 ⇒ 抛并点名，不猜）。 */
function planBodyOf(file: string, io: CharterIo): TidyPlanBody {
  const raw = bodyOf(file, io);
  if (!isPlainObject(raw)) fail(`计划件 ${file} 的 body 须为对象（拿到 ${JSON.stringify(raw)}）`);
  const seg = raw.seg;
  const atEpochSeconds = raw.atEpochSeconds;
  if (typeof seg !== 'string' || seg.trim() === '') fail(`计划件的 seg 须为非空串（拿到 ${JSON.stringify(seg)}）`);
  if (typeof atEpochSeconds !== 'number' || !Number.isInteger(atEpochSeconds)) {
    fail(`计划件的 atEpochSeconds 须为整数（拿到 ${JSON.stringify(atEpochSeconds)}）`);
  }
  const blockId = raw.blockId;
  const blockHash = raw.blockHash;
  if (blockId !== null && typeof blockId !== 'string') fail(`计划件的 blockId 须为字符串或 null`);
  if (blockHash !== null && typeof blockHash !== 'string') fail(`计划件的 blockHash 须为字符串或 null`);
  if (!Array.isArray(raw.pegs)) fail(`计划件的 pegs 须为数组`);
  const pegs = (raw.pegs as unknown[]).map((node, index) => {
    if (!isPlainObject(node) || typeof node.peg !== 'string' || typeof node.topic !== 'string') {
      fail(`计划件的 pegs[${index}] 形状不对（拿到 ${JSON.stringify(node)}）`);
    }
    if (!Array.isArray(node.entries)) fail(`计划件的 pegs[${index}].entries 须为数组`);
    return Object.freeze({
      peg: node.peg,
      topic: node.topic,
      entries: Object.freeze((node.entries as unknown[]).map((entry) => {
        if (!isPlainObject(entry) || typeof entry.segmentId !== 'string' || !Array.isArray(entry.sentences)) {
          fail(`计划件的 pegs[${index}].entries 里形状不对（拿到 ${JSON.stringify(entry)}）`);
        }
        return Object.freeze({
          segmentId: entry.segmentId,
          sentences: Object.freeze((entry.sentences as unknown[]).map((sentence) => {
            if (typeof sentence !== 'number' || !Number.isInteger(sentence)) {
              fail(`计划件的句序号须为整数（拿到 ${JSON.stringify(sentence)}）`);
            }
            return sentence;
          })) as readonly number[],
        });
      })) as readonly { readonly segmentId: string; readonly sentences: readonly number[] }[],
    });
  });
  if (!Array.isArray(raw.pegWrites)) fail(`计划件的 pegWrites 须为数组`);
  const pegWrites = (raw.pegWrites as unknown[]).map((write, index) => {
    if (!isPlainObject(write) || typeof write.ref !== 'string' || typeof write.peg !== 'string') {
      fail(`计划件的 pegWrites[${index}] 形状不对（拿到 ${JSON.stringify(write)}）`);
    }
    return Object.freeze({ ref: write.ref, peg: write.peg });
  });
  if (!Array.isArray(raw.facts)) fail(`计划件的 facts 须为数组`);
  const facts = (raw.facts as unknown[]).map((fact, index) => {
    if (!isPlainObject(fact) || typeof fact.ref !== 'string' || typeof fact.at !== 'number' || typeof fact.text !== 'string') {
      fail(`计划件的 facts[${index}] 形状不对（拿到 ${JSON.stringify(fact)}）`);
    }
    return Object.freeze({ ref: fact.ref, at: fact.at, text: fact.text });
  });
  return Object.freeze({
    seg,
    atEpochSeconds,
    blockId: blockId as string | null,
    blockHash: blockHash as string | null,
    pegs: Object.freeze(pegs) as readonly MemoryTidyPegNode[],
    pegWrites: Object.freeze(pegWrites) as readonly { readonly ref: string; readonly peg: string }[],
    gaps: stringsOf(raw.gaps, '计划件的 gaps'),
    facts: Object.freeze(facts) as readonly { readonly ref: string; readonly at: number; readonly text: string }[],
  });
}

/** tidy 七个...（五个）能力的注入项：`io`／`now`／`llm` 可注入（自检要模拟断电、确定性时钟与模型）。 */
export interface MemoryTidyHandlerOptions {
  readonly io?: CharterIo;
  readonly now?: () => number;
  /** 模型端口（`expectation.points`／`belief.round` 用；不注入 ⇒ 这两步回失败，不假装成功）。 */
  readonly llm?: Llm;
}

/** 一步的 handler 形状（同步或异步：两个要模型的步骤是异步）。 */
type TidyHandler = (request: CharterRequest) => CharterResponse | Promise<CharterResponse>;

/**
 * **造五个 tidy 能力实现**（不注册；注册交给 `registerMemoryTidyCapabilities`）。
 * 五个 handler 都只做「读声明过的文件 → 干活 → 原子写 → 回信号」，不互相调用。
 */
export function createMemoryTidyHandlers(options: MemoryTidyHandlerOptions = {}): Readonly<Record<string, TidyHandler>> {
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());

  const llmOrFail = (): Llm => {
    if (options.llm === undefined) fail('本步要调模型，但没注入 llm 端口（不假装成功）');
    return options.llm;
  };

  const deadlineOf = (params: Readonly<Record<string, unknown>>): Timestamp => Object.freeze({
    __kind: 'timestamp' as const,
    epochSeconds: numberParam(params, 'deadlineEpochSeconds'),
  });

  /** ① 整理计划：块链 ＋ 桩表 ⇒ 索引写单 ＋ 判段材料（只写自己的计划件，不碰共享文件）。 */
  const tidyPlan = (request: CharterRequest): CharterResponse => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) return { status: 'ok', outputs: [...request.outputs] };
    const seg = stringParam(params, 'seg');
    const atEpochSeconds = numberParam(params, 'atEpochSeconds');
    const topicStoreFile = stringParam(params, 'topicStoreFile');
    const pegsRaw = params.pegs;
    if (!Array.isArray(pegsRaw)) return { status: 'failed', outputs: [], errorCode: 'pegs-not-array', retryable: false };
    let block: MemoryBlock | null = null;
    try {
      block = blockOfSeg(readTopicStore(topicStoreFile).store.blocks ?? [], seg);
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `topic-store-read-failed: ${(error as Error).message}`, retryable: true };
    }
    const entries: readonly MemoryBlockEntry[] = block === null ? [] : block.entries;
    let pegWrites: { readonly writes: readonly { readonly ref: string; readonly peg: string }[]; readonly gaps: readonly string[] };
    let facts: readonly { readonly ref: string; readonly at: number; readonly text: string }[];
    try {
      pegWrites = pegIndexWritesOf({ seg, pegs: pegsRaw as readonly MemoryTidyPegNode[], blockEntries: entries });
      facts = segmentLineFactsOf(entries);
    } catch (error) {
      // 桩表形状错：这是输入的问题，重试也不会好 ⇒ 不可重试（章程照样按 retry 记账，用尽即 blocked）。
      return { status: 'failed', outputs: [], errorCode: `plan-build-failed: ${(error as Error).message}`, retryable: false };
    }
    const body: TidyPlanBody = {
      seg,
      atEpochSeconds,
      blockId: block === null ? null : block.id,
      blockHash: block === null ? null : block.hash,
      pegs: pegsRaw as readonly MemoryTidyPegNode[],
      pegWrites: pegWrites.writes,
      gaps: Object.freeze([
        ...(block === null ? [`本段（${seg}）在块链里没有块 ⇒ 挂桩无处可指（打包没落？）`] : []),
        ...pegWrites.gaps,
      ]),
      facts,
    };
    try {
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), null, body), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  /** ② 挂桩 ⇒ 只改索引的 `pegs`（块一字不动）。 */
  const pegIndex = (request: CharterRequest): CharterResponse => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) return { status: 'ok', outputs: [...request.outputs] };
    const indexFile = stringParam(params, 'indexFile');
    const planFile = stringParam(params, 'planFile');
    const prev = optionalStringParam(params, 'prev');
    let plan: TidyPlanBody;
    try {
      plan = planBodyOf(planFile, io);
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `plan-read-failed: ${(error as Error).message}`, retryable: true };
    }
    let index: MemoryIndex;
    try {
      index = readMemoryIndex(indexFile).index;
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `index-read-failed: ${(error as Error).message}`, retryable: true };
    }
    for (const write of plan.pegWrites) index = withPegOf(index, write.ref, write.peg);
    let written: unknown = null;
    const indexWritten = plan.pegWrites.length > 0;
    if (indexWritten) {
      try {
        written = writeMemoryIndex(indexFile, index);
      } catch {
        return { status: 'failed', outputs: [], errorCode: 'index-write-failed', retryable: true };
      }
    }
    let readBackEquals = true;
    let entriesAfter = entryCountOf(index);
    try {
      const back = readMemoryIndex(indexFile);
      entriesAfter = entryCountOf(back.index);
      readBackEquals = plan.pegWrites.every((write) => indexEntryOf(back.index, write.ref).pegs.includes(write.peg));
    } catch {
      readBackEquals = false;
    }
    try {
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), prev, {
        seg: plan.seg,
        writes: plan.pegWrites.length,
        indexWritten,
        entries: entriesAfter,
        readBackEquals,
        gaps: plan.gaps,
        written,
      }), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  /** ③ 期待段点：先按 R8 过期，再逐主题判（模型），落了才写链文件。 */
  const expectationPoints = async (request: CharterRequest): Promise<CharterResponse> => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) return { status: 'ok', outputs: [...request.outputs] };
    const atEpochSeconds = numberParam(params, 'atEpochSeconds');
    const chainFile = stringParam(params, 'chainFile');
    const paramsFile = stringParam(params, 'paramsFile');
    const planFile = stringParam(params, 'planFile');
    const prev = optionalStringParam(params, 'prev');
    let plan: TidyPlanBody;
    try {
      plan = planBodyOf(planFile, io);
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `plan-read-failed: ${(error as Error).message}`, retryable: true };
    }
    let chainParams;
    let store;
    try {
      chainParams = loadBeliefParams(paramsFile);
      store = readExpectationChainStore(chainParams, chainFile);
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `chain-read-failed: ${(error as Error).message}`, retryable: true };
    }
    let expired;
    try {
      expired = expireChainsInStore({ now: atEpochSeconds, params: chainParams, file: chainFile, at: atEpochSeconds });
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `chain-expire-failed: ${(error as Error).message}`, retryable: true };
    }
    let chains: readonly ExpectationChain[] = expired.chains;
    const topics: string[] = [];
    const closed: string[] = [];
    const gaps: string[] = [];
    let points = 0;
    for (const node of plan.pegs) {
      if (topics.includes(node.topic)) continue;
      topics.push(node.topic);
      const current = chainOfTopicOf(chains, node.topic);
      // 幂等：同一主题在本段时刻已经判过段点 ⇒ 不再调模型、不再落点（断电重跑不会重复加段）。
      if (current !== null && current.points.some((point) => point.at === atEpochSeconds)) continue;
      try {
        const judged = await judgeExpectationPoints({
          llm: llmOrFail(),
          deadline: deadlineOf(params),
          topic: node.topic,
          chain: current,
          lines: plan.facts,
          at: atEpochSeconds,
          params: chainParams,
        });
        if (judged.chain === null) continue;
        const chain = judged.chain;
        chains = Object.freeze([...chains.filter((seen) => seen.id !== chain.id), chain]) as readonly ExpectationChain[];
        points += judged.points.length;
        if (judged.closed) closed.push(chain.id);
      } catch (error) {
        gaps.push(`期待段点（${node.topic}）没判成：${(error as Error).message}`);
      }
    }
    let written: boolean | null = null;
    try {
      if (points > 0 || closed.length > 0 || expired.written) {
        writeExpectationChainStore(
          chainFile,
          Object.freeze({ kind: store.kind, version: store.version, chains }) as typeof store,
          atEpochSeconds,
          chainParams,
        );
        written = true;
      } else {
        written = false;
      }
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `chain-write-failed: ${(error as Error).message}`, retryable: true };
    }
    try {
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), prev, {
        seg: plan.seg,
        topics: Object.freeze([...topics]),
        points,
        closed: Object.freeze([...closed]),
        expired: expired.expired,
        gaps: Object.freeze([...gaps]),
        written,
      }), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  /** ④ 信念门 ＋ 汇总：过门的桩各调一次模型（门在 `belief-wire.ts`，本件不判）。 */
  const beliefRound = async (request: CharterRequest): Promise<CharterResponse> => {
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
    const prev = optionalStringParam(params, 'prev');
    let beliefParams;
    let index: MemoryIndex;
    let blocks: readonly MemoryBlock[];
    let chains: readonly ExpectationChain[];
    try {
      beliefParams = loadBeliefParams(paramsFile);
      index = readMemoryIndex(indexFile).index;
      blocks = readTopicStore(topicStoreFile).store.blocks ?? [];
      chains = readExpectationChainStore(beliefParams, chainFile).chains;
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `belief-read-failed: ${(error as Error).message}`, retryable: true };
    }
    let round;
    try {
      round = await runBeliefRound({
        llm: llmOrFail(),
        at: atEpochSeconds,
        deadline: deadlineOf(params),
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
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), prev, {
        at: atEpochSeconds,
        calls: round.calls,
        created: round.created,
        replaced: Object.freeze(round.replaced.map((item) => item.peg)),
        kept: round.kept,
        settleChainIds: round.settleChainIds,
        errors: Object.freeze(round.errors.map((item) => `${item.peg}：${item.error}`)),
        storeFile: beliefStoreFile,
        beliefs,
      }), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  /** ⑤ 闭合链随信念产出结账（只结 `closed && settledAt===null` 的链）。 */
  const chainSettle = (request: CharterRequest): CharterResponse => {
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
  };

  return Object.freeze({
    [MEMORY_TIDY_CAPABILITIES.plan]: tidyPlan,
    [MEMORY_TIDY_CAPABILITIES.peg]: pegIndex,
    [MEMORY_TIDY_CAPABILITIES.expectation]: expectationPoints,
    [MEMORY_TIDY_CAPABILITIES.belief]: beliefRound,
    [MEMORY_TIDY_CAPABILITIES.settle]: chainSettle,
  });
}

/** 往一套 wire 里注册五个 tidy 能力（重名 ⇒ 抛：不静默覆盖）。 */
export function registerMemoryTidyCapabilities(
  wire: CharterWire,
  options: MemoryTidyHandlerOptions = {},
): CharterWire {
  const handlers = createMemoryTidyHandlers(options);
  for (const capability of [
    MEMORY_TIDY_CAPABILITIES.plan,
    MEMORY_TIDY_CAPABILITIES.peg,
    MEMORY_TIDY_CAPABILITIES.expectation,
    MEMORY_TIDY_CAPABILITIES.belief,
    MEMORY_TIDY_CAPABILITIES.settle,
  ]) {
    registerCharterCapability(wire, capability, handlers[capability] as (request: CharterRequest) => Promise<CharterResponse>);
  }
  return wire;
}

/** 一份已经注册好「五个 tidy 能力」的 wire（自检／产品共用）。 */
export interface MemoryTidyWireOptions extends CharterWireOptions, MemoryTidyHandlerOptions {}

/** 组装 tidy：空能力表 ＋ 调度器 → 注册五能力 → 返回 wire（章程在 `registerMemoryTidyCharter` 里按 run 注册）。 */
export function createMemoryTidyWire(options: MemoryTidyWireOptions = {}): CharterWire {
  const wire = createCharterWire({
    ...(options.runsDir === undefined ? {} : { runsDir: options.runsDir }),
    ...(options.io === undefined ? {} : { io: options.io }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    ...(options.log === undefined ? {} : { log: options.log }),
  });
  return registerMemoryTidyCapabilities(wire, {
    ...(options.io === undefined ? {} : { io: options.io }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.llm === undefined ? {} : { llm: options.llm }),
  });
}

/** 注册一本 `charter.daypart-tidy` 实例（同一 wire 只注册一次；换 run 就换一套 wire）。 */
export function registerMemoryTidyCharter(wire: CharterWire, input: MemoryTidyCharterInput): CharterWire {
  wire.scheduler.registerCharter(memoryTidyCharterOf(input), `${MEMORY_TIDY_CHARTER_ID}:${input.runId}`);
  return wire;
}

/** 一轮 tidy 的读数（五步的产出封套 `body` 都读回来给读数用）。 */
export interface MemoryTidyRunReading {
  readonly runId: string;
  readonly outcome: RunOutcome;
  readonly files: MemoryTidyFiles;
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly plan: unknown;
  readonly peg: unknown;
  readonly expectation: unknown;
  readonly belief: unknown;
  readonly settle: unknown;
}

/** `runMemoryTidyCharter` 的入参（路径缺省＝产品落点；自检一律显式指到 `_tmp/**`）。 */
export interface MemoryTidyRunInput {
  readonly seg: string;
  readonly atEpochSeconds: number;
  readonly deadlineEpochSeconds: number;
  readonly pegs: readonly MemoryTidyPegNode[];
  readonly llm: Llm;
  /** run id（缺省按「时刻＋进程内序号」造一个：`td-<at>-<n>`）。 */
  readonly runId?: string;
  readonly runsDir?: string;
  readonly topicStoreFile?: string;
  readonly indexFile?: string;
  readonly chainFile?: string;
  readonly beliefStoreFile?: string;
  readonly paramsFile?: string;
  readonly readingsFile?: string;
  readonly io?: CharterIo;
  readonly now?: () => number;
  readonly log?: (message: string) => void;
}

let runSeq = 0;

/** 造一个能当台账目录名的 run id（不用随机：同一进程内单调，便于读数对齐）。 */
export function memoryTidyRunIdOf(atEpochSeconds: number): string {
  runSeq += 1;
  return `td-${String(atEpochSeconds)}-${String(runSeq)}`;
}

/**
 * **跑一轮 `charter.daypart-tidy`**（产品路径唯一入口；legacy 路径一个字都不碰本函数）。
 * 五步顺序、失败处理全部来自章程（`core/charter/memory-tidy.ts`），本函数不判断、不选路。
 */
export async function runMemoryTidyCharter(input: MemoryTidyRunInput): Promise<MemoryTidyRunReading> {
  const runsDir = input.runsDir ?? CHARTER_RUNS_DIR;
  const runId = input.runId ?? memoryTidyRunIdOf(input.atEpochSeconds);
  const wire = createMemoryTidyWire({
    runsDir,
    llm: input.llm,
    ...(input.io === undefined ? {} : { io: input.io }),
    ...(input.now === undefined ? {} : { now: input.now }),
    ...(input.log === undefined ? {} : { log: input.log }),
  });
  const charterInput: MemoryTidyCharterInput = {
    runId,
    runsDir,
    seg: input.seg,
    atEpochSeconds: input.atEpochSeconds,
    deadlineEpochSeconds: input.deadlineEpochSeconds,
    pegs: input.pegs,
    topicStoreFile: input.topicStoreFile ?? MEMORY_TIDY_TOPIC_STORE_FILE,
    indexFile: input.indexFile ?? MEMORY_TIDY_INDEX_FILE,
    chainFile: input.chainFile ?? MEMORY_TIDY_CHAIN_FILE,
    beliefStoreFile: input.beliefStoreFile ?? MEMORY_TIDY_BELIEF_STORE_FILE,
    paramsFile: input.paramsFile ?? MEMORY_TIDY_PARAMS_FILE,
    readingsFile: input.readingsFile ?? MEMORY_TIDY_BELIEF_READINGS_FILE,
  };
  const files = memoryTidyFilesOf(charterInput);
  registerMemoryTidyCharter(wire, charterInput);
  const outcome = await wire.scheduler.start(runId, MEMORY_TIDY_CHARTER_ID, {
    seg: input.seg,
    atEpochSeconds: input.atEpochSeconds,
  });
  const io = input.io ?? NODE_IO;
  const bodyOrNull = (file: string): unknown => {
    try {
      return bodyOf(file, io);
    } catch {
      return null;
    }
  };
  return Object.freeze({
    runId,
    outcome,
    files,
    seg: input.seg,
    atEpochSeconds: input.atEpochSeconds,
    plan: bodyOrNull(files.planOutput),
    peg: bodyOrNull(files.pegOutput),
    expectation: bodyOrNull(files.expectationOutput),
    belief: bodyOrNull(files.beliefOutput),
    settle: bodyOrNull(files.settleOutput),
  });
}

/* ── maintain：合并 ＋ 过期 ─────────────────────────────────────────────── */

/** maintain 两个能力的注入项。 */
export interface MemoryMaintainHandlerOptions {
  readonly io?: CharterIo;
  readonly now?: () => number;
}

/** 周期合并读数（`merge-wire.ts:MergePreviousPeriodsReading` 的同形读数；只挑落盘的那几格）。 */
export interface MemoryMaintainMergeBody {
  readonly now: number;
  readonly merged: number;
  readonly levels: readonly MergeLevelSummary[];
}

/** **造两个 maintain 能力实现**（不注册；注册交给 `registerMemoryMaintainCapabilities`）。 */
export function createMemoryMaintainHandlers(
  options: MemoryMaintainHandlerOptions = {},
): Readonly<Record<string, (request: CharterRequest) => CharterResponse>> {
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());

  /** ① 周期合并（补账在 `mergePreviousPeriods` 内部：逐层合到没得合）。 */
  const mergePeriods = (request: CharterRequest): CharterResponse => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) return { status: 'ok', outputs: [...request.outputs] };
    const nowEpochSeconds = numberParam(params, 'nowEpochSeconds');
    const topicStoreFile = stringParam(params, 'topicStoreFile');
    let merged;
    try {
      merged = mergePreviousPeriods({ now: nowEpochSeconds, storeFile: topicStoreFile });
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `merge-failed: ${(error as Error).message}`, retryable: true };
    }
    try {
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), null, {
        now: merged.now,
        merged: merged.merged,
        levels: merged.levels.map((level) => ({
          level: level.level,
          mergedBlocks: level.mergedBlocks,
          entries: level.entries,
          reasons: level.reasons,
        })),
      }), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  /** ② 期待链过期（R8：30 天无活动 ⇒ 整链废弃；阈值来自参数件）。 */
  const chainExpire = (request: CharterRequest): CharterResponse => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) return { status: 'ok', outputs: [...request.outputs] };
    const atEpochSeconds = numberParam(params, 'atEpochSeconds');
    const chainFile = stringParam(params, 'chainFile');
    const paramsFile = stringParam(params, 'paramsFile');
    const prev = optionalStringParam(params, 'prev');
    let expired;
    try {
      expired = expireChainsInStore({
        now: atEpochSeconds,
        params: loadBeliefParams(paramsFile),
        file: chainFile,
        at: atEpochSeconds,
      });
    } catch (error) {
      return { status: 'failed', outputs: [], errorCode: `chain-expire-failed: ${(error as Error).message}`, retryable: true };
    }
    try {
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), prev, {
        at: atEpochSeconds,
        expired: expired.expired,
        written: expired.written,
      }), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  return Object.freeze({
    [MEMORY_MAINTAIN_CAPABILITIES.merge]: mergePeriods,
    [MEMORY_MAINTAIN_CAPABILITIES.expire]: chainExpire,
  });
}

/** 往一套 wire 里注册两个 maintain 能力（重名 ⇒ 抛）。 */
export function registerMemoryMaintainCapabilities(
  wire: CharterWire,
  options: MemoryMaintainHandlerOptions = {},
): CharterWire {
  const handlers = createMemoryMaintainHandlers(options);
  for (const capability of [MEMORY_MAINTAIN_CAPABILITIES.merge, MEMORY_MAINTAIN_CAPABILITIES.expire]) {
    registerCharterCapability(wire, capability, handlers[capability] as (request: CharterRequest) => CharterResponse);
  }
  return wire;
}

/** 一份已经注册好「两个 maintain 能力」的 wire。 */
export interface MemoryMaintainWireOptions extends CharterWireOptions, MemoryMaintainHandlerOptions {}

/** 组装 maintain：空能力表 ＋ 调度器 → 注册两能力 → 返回 wire。 */
export function createMemoryMaintainWire(options: MemoryMaintainWireOptions = {}): CharterWire {
  const wire = createCharterWire({
    ...(options.runsDir === undefined ? {} : { runsDir: options.runsDir }),
    ...(options.io === undefined ? {} : { io: options.io }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    ...(options.log === undefined ? {} : { log: options.log }),
  });
  return registerMemoryMaintainCapabilities(wire, {
    ...(options.io === undefined ? {} : { io: options.io }),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
}

/** 注册一本 `charter.memory-maintain` 实例。 */
export function registerMemoryMaintainCharter(wire: CharterWire, input: MemoryMaintainCharterInput): CharterWire {
  wire.scheduler.registerCharter(memoryMaintainCharterOf(input), `${MEMORY_MAINTAIN_CHARTER_ID}:${input.runId}`);
  return wire;
}

/** 一轮 maintain 的读数。 */
export interface MemoryMaintainRunReading {
  readonly runId: string;
  readonly outcome: RunOutcome;
  readonly files: MemoryMaintainFiles;
  readonly nowEpochSeconds: number;
  readonly merge: unknown;
  readonly expire: unknown;
}

/** `runMemoryMaintainCharter` 的入参（路径缺省＝产品落点；自检显式指到 `_tmp/**`）。 */
export interface MemoryMaintainRunInput {
  readonly nowEpochSeconds: number;
  readonly runId?: string;
  readonly runsDir?: string;
  readonly topicStoreFile?: string;
  readonly chainFile?: string;
  readonly paramsFile?: string;
  readonly io?: CharterIo;
  readonly now?: () => number;
  readonly log?: (message: string) => void;
}

/** 造一个能当台账目录名的 run id。 */
export function memoryMaintainRunIdOf(nowEpochSeconds: number): string {
  runSeq += 1;
  return `mt-${String(nowEpochSeconds)}-${String(runSeq)}`;
}

/**
 * **跑一轮 `charter.memory-maintain`**（两步顺序、失败处理全部来自章程）。
 */
export async function runMemoryMaintainCharter(input: MemoryMaintainRunInput): Promise<MemoryMaintainRunReading> {
  const runsDir = input.runsDir ?? CHARTER_RUNS_DIR;
  const runId = input.runId ?? memoryMaintainRunIdOf(input.nowEpochSeconds);
  const wire = createMemoryMaintainWire({
    runsDir,
    ...(input.io === undefined ? {} : { io: input.io }),
    ...(input.now === undefined ? {} : { now: input.now }),
    ...(input.log === undefined ? {} : { log: input.log }),
  });
  const charterInput: MemoryMaintainCharterInput = {
    runId,
    runsDir,
    nowEpochSeconds: input.nowEpochSeconds,
    topicStoreFile: input.topicStoreFile ?? MEMORY_MAINTAIN_TOPIC_STORE_FILE,
    chainFile: input.chainFile ?? MEMORY_MAINTAIN_CHAIN_FILE,
    paramsFile: input.paramsFile ?? MEMORY_MAINTAIN_PARAMS_FILE,
  };
  const files = memoryMaintainFilesOf(charterInput);
  registerMemoryMaintainCharter(wire, charterInput);
  const outcome = await wire.scheduler.start(runId, MEMORY_MAINTAIN_CHARTER_ID, { nowEpochSeconds: input.nowEpochSeconds });
  const io = input.io ?? NODE_IO;
  const bodyOrNull = (file: string): unknown => {
    try {
      return bodyOf(file, io);
    } catch {
      return null;
    }
  };
  return Object.freeze({
    runId,
    outcome,
    files,
    nowEpochSeconds: input.nowEpochSeconds,
    merge: bodyOrNull(files.mergeOutput),
    expire: bodyOrNull(files.expireOutput),
  });
}

/* ── 给 `ui-api.ts:postTurnWork` 用的读数映射（形状与 legcay 分支逐项相同）─────────── */

/** `ui-api.ts:MemoryV2TidyWireReading` 的同形投影（错一个字段名就编不过：结构类型在编译期对账）。 */
export interface MemoryTidyReadingProjection {
  readonly seg: string;
  readonly blockId: string | null;
  readonly blockHash: string | null;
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

const numOf = (raw: unknown): number => (typeof raw === 'number' && Number.isFinite(raw) ? raw : 0);
const strOrNullOf = (raw: unknown): string | null => (typeof raw === 'string' ? raw : null);
const stringsOrEmpty = (raw: unknown): readonly string[] => (Array.isArray(raw) ? raw.filter((item) => typeof item === 'string') as string[] : []);

/**
 * 把一轮 tidy 的读数折成 `ui-api.ts` 原来那个形状（`memoryV2TidyWireOf` 的返回值同形）。
 * 只搬数、不重算：每个字段都来自某一步的**产出封套**（落过盘的因果）。
 */
export function memoryTidyReadingOf(run: MemoryTidyRunReading): MemoryTidyReadingProjection {
  const plan = isPlainObject(run.plan) ? run.plan : {};
  const peg = isPlainObject(run.peg) ? run.peg : {};
  const expectation = isPlainObject(run.expectation) ? run.expectation : {};
  const belief = isPlainObject(run.belief) ? run.belief : null;
  const settle = isPlainObject(run.settle) ? run.settle : {};
  const planGaps = stringsOrEmpty(plan.gaps);
  const chainGaps = stringsOrEmpty(expectation.gaps);
  return Object.freeze({
    seg: run.seg,
    blockId: strOrNullOf(plan.blockId),
    blockHash: strOrNullOf(plan.blockHash),
    pegWrites: numOf(peg.writes),
    indexWritten: peg.indexWritten === true,
    chains: Object.freeze({
      topics: stringsOrEmpty(expectation.topics),
      points: numOf(expectation.points),
      closed: stringsOrEmpty(expectation.closed),
      expired: stringsOrEmpty(expectation.expired),
      gaps: chainGaps,
    }),
    belief: belief === null
      ? null
      : Object.freeze({
        calls: numOf(belief.calls),
        created: stringsOrEmpty(belief.created),
        replaced: stringsOrEmpty(belief.replaced),
        kept: stringsOrEmpty(belief.kept),
        settleChainIds: stringsOrEmpty(belief.settleChainIds),
        errors: stringsOrEmpty(belief.errors),
      }),
    settled: stringsOrEmpty(settle.settled),
    gaps: Object.freeze([...planGaps, ...chainGaps]),
  });
}

/** `ui-api.ts:mergePreviousPeriods` 读数（`MergePreviousPeriodsReading`）的同形投影。 */
export interface MemoryMaintainMergeProjection {
  readonly now: number;
  readonly merged: number;
  readonly levels: readonly MergeLevelSummary[];
}

/** 从一轮 maintain 的读数里取合并那一半（没跑成／读不出 ⇒ `null`，调用方按 legacy 的 `ran:false` 报）。 */
export function memoryMaintainMergeReadingOf(run: MemoryMaintainRunReading): MemoryMaintainMergeProjection | null {
  if (!isPlainObject(run.merge)) return null;
  const body = run.merge;
  const levelsRaw = Array.isArray(body.levels) ? body.levels : [];
  const levels: MergeLevelSummary[] = [];
  for (const item of levelsRaw) {
    if (!isPlainObject(item) || typeof item.level !== 'string') continue;
    levels.push(Object.freeze({
      level: item.level as MergeLevelSummary['level'],
      mergedBlocks: numOf(item.mergedBlocks),
      entries: numOf(item.entries),
      reasons: stringsOrEmpty(item.reasons),
    }));
  }
  return Object.freeze({ now: numOf(body.now), merged: numOf(body.merged), levels: Object.freeze(levels) });
}

/** 读一个 JSON 文件（自检与读数用；缺文件 ⇒ `null`，坏 JSON ⇒ 抛）。 */
export function readTidyJson(file: string, io: CharterIo = NODE_IO): unknown {
  return readJsonFile(file, io);
}
