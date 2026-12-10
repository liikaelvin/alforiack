/**
 * adapters/charter-memory-tidy-wire-readings.ts —— 给 `ui-api.ts:postTurnWork` 用的读数投影（只搬数、不重算）
 *
 * 每个字段都来自某条链某一步的**产出封套**（落过盘的因果）；形状与 legacy 分支逐项相同。
 */

import { NODE_IO, readJsonFile } from '../core/charter/index.js';
import type { CharterIo } from '../core/charter/index.js';
import { isPlainObject } from './charter-memory-tidy-wire-shared.js';
import type { MemoryMaintainRunReading, MemoryThreeChainsRunReading } from './charter-memory-tidy-wire-runs.js';
import type { MergeLevelSummary } from './merge-wire.js';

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
 * 把一轮三条链的读数折成 `ui-api.ts` 原来那个形状（`memoryV2TidyWireOf` 的返回值同形）。
 * 只搬数、不重算：每个字段都来自某条链某一步的**产出封套**（落过盘的因果）。
 */
export function memoryTidyReadingOf(run: MemoryThreeChainsRunReading): MemoryTidyReadingProjection {
  const plan = isPlainObject(run.peg.plan) ? run.peg.plan : {};
  const peg = isPlainObject(run.peg.peg) ? run.peg.peg : {};
  const expectation = isPlainObject(run.expectation.body) ? run.expectation.body : {};
  const belief = isPlainObject(run.belief.round) ? run.belief.round : null;
  const settle = isPlainObject(run.belief.settle) ? run.belief.settle : {};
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

/**
 * 入队读数 → 页面形状（charter 模式且装常驻 runtime 时用）。
 * 三条链各自异步落盘，这一拍没有同步读数：只报「已入队哪三条 run」＋缺口，**不编 0 当结果**。
 */
export function memoryTidyEnqueuedReadingOf(input: {
  readonly seg: string;
  readonly runIds: { readonly peg: string; readonly expectation: string; readonly belief: string | null };
}): MemoryTidyReadingProjection {
  const beliefRunId = input.runIds.belief;
  return Object.freeze({
    seg: input.seg,
    blockId: null,
    blockHash: null,
    pegWrites: 0,
    indexWritten: false,
    chains: Object.freeze({
      topics: Object.freeze([] as string[]),
      points: 0,
      closed: Object.freeze([] as string[]),
      expired: Object.freeze([] as string[]),
      gaps: Object.freeze([] as string[]),
    }),
    belief: null,
    settled: Object.freeze([] as string[]),
    gaps: Object.freeze([
      `三条链已入队：整理挂桩 ${input.runIds.peg}／期待 ${input.runIds.expectation}／`
        + `信念 ${beliefRunId === null ? '（等前两条到终态后入队）' : beliefRunId} ⇒ 读数按各自台账落盘`,
    ]),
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
