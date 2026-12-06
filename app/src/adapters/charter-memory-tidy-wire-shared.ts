/**
 * adapters/charter-memory-tidy-wire-shared.ts —— 三条记忆链共用的落点常量、开关、参数解析与封套小件（只此一份）
 *
 * 本件只放「三条链都要用、且只有一份」的小件：产品落点字面量、新路径开关、参数形状校验、
 * 一步的幂等命中／封套读取、计划件（`tidy.plan` 写、`peg.index` 读）的形状。链各自的算法不在这里。
 */

import { env } from 'node:process';

import { isCharterOutputOf, readCharterOutput, readJsonFile } from '../core/charter/index.js';
import type { CharterIo, CharterRequest, CharterResponse } from '../core/charter/index.js';
import type { MemoryTidyPegNode } from '../core/charter/memory-tidy.js';
import type { Llm } from '../ports/llm.js';
import type { CharterWireOptions } from './charter-wire.js';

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

export { isPlainObject, stringParam, numberParam, optionalStringParam, fail };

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

/** 计划件的形状（`tidy.plan` 写、`peg.index` 读；唯一一份）。 */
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

export { envelopeHolds, bodyOf, stringsOf, planBodyOf };
export type { TidyPlanBody };

/** 一步的 handler 形状（同步或异步：两个要模型的步骤是异步）。 */
type CharterHandlerOf = (request: CharterRequest) => CharterResponse | Promise<CharterResponse>;

export type { CharterHandlerOf };

/** 三个要模型的链条共用的注入项：`io`／`now`／`llm` 可注入（自检要模拟断电、确定性时钟与模型）。 */
export interface MemoryTidyHandlerOptions {
  readonly io?: CharterIo;
  readonly now?: () => number;
  /** 模型端口（`expectation.continue`／`belief.round` 用；不注入 ⇒ 这两步回失败，不假装成功）。 */
  readonly llm?: Llm;
}

/** 一份已经注册好一组能力的 wire。 */
export interface MemoryTidyWireOptions extends CharterWireOptions, MemoryTidyHandlerOptions {}
