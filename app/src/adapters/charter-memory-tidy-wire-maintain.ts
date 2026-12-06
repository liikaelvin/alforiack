/**
 * adapters/charter-memory-tidy-wire-maintain.ts —— 维护章程（`memory.merge.periods` → `memory.chain.expire`）的能力实现与接线
 *
 * B2 原样：周期合并（补账在 `mergePreviousPeriods` 内部）＋ 期待链过期（R8）；不动任何口径。
 */

import { NODE_IO, charterOutputOf, writeCharterOutput } from '../core/charter/index.js';
import type { CharterIo, CharterRequest, CharterResponse } from '../core/charter/index.js';
import {
  MEMORY_MAINTAIN_CAPABILITIES,
  MEMORY_MAINTAIN_CHARTER_ID,
  memoryMaintainCharterOf,
} from '../core/charter/memory-maintain.js';
import type { MemoryMaintainCharterInput } from '../core/charter/memory-maintain.js';
import { createCharterWire, registerCharterCapability } from './charter-wire.js';
import type { CharterWire, CharterWireOptions } from './charter-wire.js';
import { loadBeliefParams } from './belief-wire.js';
import { expireChainsInStore } from './expectation-chain-wire.js';
import { syncExpectationProjection } from './expectation-chain-projection.js';
import { mergePreviousPeriods } from './merge-wire.js';
import type { MergeLevelSummary } from './merge-wire.js';
import {
  envelopeHolds,
  numberParam,
  optionalStringParam,
  stringParam,
} from './charter-memory-tidy-wire-shared.js';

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

/** ① 周期合并（补账在 `mergePreviousPeriods` 内部：逐层合到没得合）。 */
function mergePeriodsOf(request: CharterRequest, io: CharterIo, now: () => number): CharterResponse {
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
}

/** ② 期待链过期（R8：30 天无活动 ⇒ 整链废弃；阈值来自参数件）。 */
function chainExpireOf(request: CharterRequest, io: CharterIo, now: () => number): CharterResponse {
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
    syncExpectationProjection({ at: atEpochSeconds * 1000, chainFile });
  } catch (error) {
    return { status: 'failed', outputs: [], errorCode: `expectation-projection-failed: ${(error as Error).message}`, retryable: true };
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
}

/** **造两个 maintain 能力实现**（不注册；注册交给 `registerMemoryMaintainCapabilities`）。 */
export function createMemoryMaintainHandlers(
  options: MemoryMaintainHandlerOptions = {},
): Readonly<Record<string, (request: CharterRequest) => CharterResponse>> {
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());
  return Object.freeze({
    [MEMORY_MAINTAIN_CAPABILITIES.merge]: (request: CharterRequest): CharterResponse => mergePeriodsOf(request, io, now),
    [MEMORY_MAINTAIN_CAPABILITIES.expire]: (request: CharterRequest): CharterResponse => chainExpireOf(request, io, now),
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
