/**
 * adapters/merge-wire.ts —— 〔memory-v2 覆盖版·R16〕**合并的接线口：周期收尾 ⇒ 读块链 ⇒ 合出新区块 ⇒ 落盘**
 *
 * ## 它是什么
 * `core/memory/merge.ts:mergeBlocks` 是纯函数（选源块 → 按 `at` 拼接 → `appendBlock`）；本件是它的**唯一 I/O 编排**：
 * ```
 * ① 读库（adapters/topic-store-file.ts:readTopicStore）—— 块链就在 store.blocks
 * ② 合并（core/memory/merge.ts:mergeBlocks）—— 只往链尾追加，原块一个字不动
 * ③ 落盘（adapters/topic-store-file.ts:writeTopicStore）—— 原子写 ＋ 回读逐字校验
 * ④ 回读读数：新块 hash 与写进去的相同；原块 hash 一个都没变
 * ```
 *
 * ## 纪律
 * - **不重复合并**：这一粗时段已经有块 ⇒ 不写盘（`reason:'already-merged'`）；没有可合的源块 ⇒ 不写盘（`reason:'empty'`）；
 * - **原块一字不改**：写盘前后逐块比对 `hash`，读数里给 `sourcesUnchanged`（不是靠本件自述）；
 * - **不在本件加判定**：读哪一天／哪一周由调用方在周期收尾时定（`level`＋可选 `seg`／`blockIds`）；
 *   本件不读钟、不读输入行。
 */

import { mergeBlocks, sourceLevelOf, type MergeOptions, type MergeReading } from '../core/memory/merge.js';
import { memoryBlockLevelOf, type MemoryBlockLevel } from '../core/memory/blockchain.js';
import { daypartKeyOf } from '../core/subconscious/daypart.js';
import { readTopicStore, writeTopicStore } from './topic-store-file.js';
import type { TopicStoreWrite } from './topic-store-file.js';

/** 周期合并的入参。 */
export interface MergePeriodInput extends MergeOptions {
  /** 目标层级（`天／周／月／年`；§4 周期表）。 */
  readonly level: MemoryBlockLevel;
  /** 库落点（缺省 `app/runtime/topic-store.json`）。 */
  readonly storeFile?: string;
}

/** 周期合并的读数。 */
export interface MergePeriodReading {
  /** 目标层级。 */
  readonly level: MemoryBlockLevel;
  /** 源层级。 */
  readonly sourceLevel: MemoryBlockLevel;
  /** 目标粗时段键。 */
  readonly seg: string;
  /** 合并的读数本体（源块 id／条目数／新链／新块／原因）。 */
  readonly merged: MergeReading;
  /** 库文件。 */
  readonly storeFile: string;
  /** 落盘读数（没合并 ⇒ null）。 */
  readonly written: TopicStoreWrite | null;
  /** 写后回读：块链与新链逐字相同（没合并 ⇒ null）。 */
  readonly readBackEquals: boolean | null;
  /** 写后回读：新块 hash 与新链上的相同（没合并 ⇒ null）。 */
  readonly blockHashUnchanged: boolean | null;
  /** 写后回读：被吃掉的源块 hash 一个都没变（「原块一字不改」的现场读数；没合并 ⇒ null）。 */
  readonly sourcesUnchanged: boolean | null;
  /** 人读的一句话（没合并时说明原因）。 */
  readonly note: string;
}

/**
 * **周期收尾合并**（R16）：读库 → 合出新区块 → 落盘 → 回读核对。
 *
 * 不抛「没有可合的块」这类正常情况（返回 `reason:'empty'`／`'already-merged'`，不写盘）；
 * 形状／链序／版本错一律抛（不兜底）。
 */
export function mergePeriod(input: MergePeriodInput): MergePeriodReading {
  if (input === null || typeof input !== 'object') throw new Error(`[memory-merge] 入参须为对象：${JSON.stringify(input)}`);
  const level = memoryBlockLevelOf(input.level, 'mergePeriod 的 level');
  const sourceLevel = sourceLevelOf(level);
  if (sourceLevel === null) throw new Error('[memory-merge] 时段层不能再合并（R1 在时段层打包）');
  const storeFile = input.storeFile ?? 'app/runtime/topic-store.json';
  const options: MergeOptions = {
    ...(input.seg === undefined ? {} : { seg: input.seg }),
    ...(input.blockIds === undefined ? {} : { blockIds: input.blockIds }),
  };
  const loaded = readTopicStore(storeFile);
  const merged = mergeBlocks(loaded.store.blocks ?? [], level, options);
  const base = {
    level,
    sourceLevel,
    seg: merged.seg,
    merged,
    storeFile,
  } as const;
  if (merged.block === null) {
    return Object.freeze({
      ...base,
      written: null,
      readBackEquals: null,
      blockHashUnchanged: null,
      sourcesUnchanged: null,
      note: merged.reason === 'empty'
        ? `没有可合的 ${sourceLevel} 块（${merged.seg === '' ? '整条链' : merged.seg}）⇒ 不落块`
        : `${merged.seg} 已经有 ${level} 块 ⇒ 不重复合并（原块保留）`,
    }) as MergePeriodReading;
  }
  const before = new Map((loaded.store.blocks ?? []).map((block) => [block.id, block.hash]));
  const newBlock = merged.block;
  const store = Object.freeze({ ...loaded.store, blocks: merged.chain });
  const written = writeTopicStore(storeFile, store);
  const back = readTopicStore(storeFile);
  const backBlocks = back.store.blocks ?? [];
  const readBackEquals = JSON.stringify(backBlocks) === JSON.stringify(merged.chain);
  const landed = backBlocks.find((block) => block.id === newBlock.id) ?? null;
  const blockHashUnchanged = landed !== null && landed.hash === newBlock.hash;
  const sourcesUnchanged = merged.sources.every((source) => {
    const seen = backBlocks.find((block) => block.id === source.id);
    return seen !== undefined && seen.hash === before.get(source.id);
  });
  return Object.freeze({
    ...base,
    written,
    readBackEquals,
    blockHashUnchanged,
    sourcesUnchanged,
    note: `把 ${String(merged.sources.length)} 块（${sourceLevel}）合成 1 块 ${level}／${merged.seg}：`
      + `${String(merged.entryCount)} 条（${merged.block.id}）`,
  }) as MergePeriodReading;
}

/** 上一周期（日／周／月／年）的日期键；`now` 用逻辑日（`daypartKeyOf`，Asia/Shanghai 05:00 起算）。 */
export function previousPeriodSegOf(nowSeconds: number, level: MemoryBlockLevel): string {
  if (typeof nowSeconds !== 'number' || !Number.isFinite(nowSeconds)) {
    throw new Error(`[memory-merge] now 须为有限数（epoch 秒）：${JSON.stringify(nowSeconds)}`);
  }
  const target = memoryBlockLevelOf(level, 'previousPeriodSegOf 的 level');
  if (target === '时段') throw new Error('[memory-merge] 时段没有「上一周期」（R1 在时段层打包）');
  const dayKey = daypartKeyOf(nowSeconds).dayKey;
  const hit = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(dayKey);
  if (hit === null) throw new Error(`[memory-merge] 逻辑日键形状不认识：${JSON.stringify(dayKey)}`);
  const year = Number(hit[1]);
  const month = Number(hit[2]);
  const day = Number(hit[3]);
  const utc = Date.UTC(year, month - 1, day);
  const pad = (value: number): string => String(value).padStart(2, '0');
  const dateKeyOf = (ms: number): string => {
    const date = new Date(ms);
    return `${String(date.getUTCFullYear())}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  };
  if (target === '天') return dateKeyOf(utc - 24 * 60 * 60 * 1000);
  if (target === '周') {
    const weekday = new Date(utc).getUTCDay(); // 0=周日
    const monday = utc - ((weekday + 6) % 7) * 24 * 60 * 60 * 1000;
    return dateKeyOf(monday - 7 * 24 * 60 * 60 * 1000);
  }
  if (target === '月') {
    const previousYear = month === 1 ? year - 1 : year;
    const previousMonth = month === 1 ? 12 : month - 1;
    return `${String(previousYear)}-${pad(previousMonth)}-01`;
  }
  return `${String(year - 1)}-01-01`;
}

/** 一次「周期收尾合并」的总读数（四个层级各一条）。 */
export interface MergePreviousPeriodsReading {
  readonly now: number;
  readonly readings: readonly MergePeriodReading[];
  readonly merged: number;
}

/**
 * **周期收尾：把上一日／上一周／上一月／上一年的块合掉**（R16）。
 * 每个层级单独调用 `mergePeriod`；没有源块／已经合过 ⇒ 该层级不写盘（`reason` 如实）。
 * 只在「时段收尾」那拍调用（`turn.post`），不读输入行、不判「该不该合」以外的语义。
 */
export function mergePreviousPeriods(input: { readonly now: number; readonly storeFile?: string }): MergePreviousPeriodsReading {
  if (input === null || typeof input !== 'object') throw new Error(`[memory-merge] 入参须为对象：${JSON.stringify(input)}`);
  const readings: MergePeriodReading[] = [];
  for (const level of ['天', '周', '月', '年'] as const) {
    readings.push(mergePeriod({
      level,
      seg: previousPeriodSegOf(input.now, level),
      ...(input.storeFile === undefined ? {} : { storeFile: input.storeFile }),
    }));
  }
  return Object.freeze({
    now: input.now,
    readings: Object.freeze(readings) as readonly MergePeriodReading[],
    merged: readings.filter((reading) => reading.written !== null).length,
  });
}
