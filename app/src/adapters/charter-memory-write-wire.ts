/**
 * adapters/charter-memory-write-wire.ts —— 〔B1〕**`charter.memory-write` 的三个能力实现 ＋ 接线口**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` §三（每步先原子写、再回信号）／§四（章程调能力，不调模块名）／
 * §五（`charter.memory-write`＝记录落盘 → 打包成块 → 索引链引用）／§十 B1。
 *
 * ## 本件只做三件事
 * 1. **注册三个能力**（名字由 `core/charter/memory-write.ts` 给死）：
 *    `memory.record.append`／`memory.block.pack`／`memory.index.chain`；
 * 2. **每步的落盘顺序写死**：先写产物（记录追加／区块写 `topic-store`／写 `memory-index`）→
 *    再**原子写**本步产出封套（`core/charter/output.ts`，带 `at/runId/stepId/prev`）→ 最后回信号；
 * 3. **接上一步的引用**：`prev` 一类只记**文件路径**（§三.4「因果从文件重建」），不传对象、不调别的模块。
 *
 * ## 幂等（`(runId, stepId)`；§三.3）
 * | 步 | 判据 |
 * |---|---|
 * | `record.append` | 封套已在且 `(runId,stepId)` 对 ⇒ 直接回成功，**不追加**；封套丢了也靠**内容判重**兜住：当天剧本末尾已有同一批 `(at, kind, text)` ⇒ 不重复追加 |
 * | `block.pack` | 封套同款；另加 `packIntoChain` 自带「同段已打过包 ⇒ `already-packed`，不重复追加」 |
 * | `index.chain` | 封套同款；`withChainRefOf` 是**幂等改写**（同 `ref` 同 `blockId` 再写一遍逐字相同） |
 * ⇒ 断电重跑同一步：**不重复记录、不重复块、不重复链引用**。
 *
 * ## 复用（不写第二套算法）
 * - 记录追加：`adapters/memory-record-file.ts:appendRecordLines`／`readRecordSourceLines`；
 * - 打包：`core/memory/pack.ts:packIntoChain`（`docs/memory-v2.md` §3-R1 的唯一实现，本件不改一行）；
 * - 区块落盘：`adapters/topic-store-file.ts:readTopicStore`／`writeTopicStore`；
 * - 索引：`core/memory/index-store.ts:withChainRefOf` ＋ `adapters/memory-index-file.ts`；
 * - 词元：`core/memory/token-index.ts:extractTokens`（与 `pack-wire.ts` 的缺省同一份；可注入）。
 *
 * ## 本件不做什么
 * 不判断「该不该跑这一章程」、不选步骤、不重试（重试是调度器执行章程的 `onError`）；
 * 不碰 `tidy`／`belief`／`merge`／`forget`（B2+ 的写域）；不改 `docs/memory-v2.md` 的任何口径。
 *
 * ## 已知边界（B1 只落写链，不改触发位置）
 * `packIntoChain` 的口径是「**同段只打一次包**」（`core/memory/pack.ts` 文件头第 3 条：追加即不可改）。
 * 派单给的触发是「每轮结束后」⇒ 一个时段**第一次**跑章程时就落块，同段后续轮次的行只进剧本、不再进块。
 * 正确的打包投递点是**时段收尾**（`docs/memory-v2-mainline.md` §五 的 tidy 链）：那里用**同一本章程**
 * ＋ **同一套能力**（`scheduler.run(runId)` 从台账续跑第 2／3 步即可），本批不改那个触发点（B2／B4 的写域）。
 * ⇒ 默认 legacy 不受影响；flag 开时这条口径差如实记在这里，不假装它是最终形态。
 */

import { env } from 'node:process';

import {
  NODE_IO,
  charterOutputOf,
  isCharterOutputOf,
  readCharterOutput,
  readJsonFile,
  writeCharterOutput,
} from '../core/charter/index.js';
import type { CharterRequest, CharterResponse, CharterIo } from '../core/charter/index.js';
import {
  MEMORY_WRITE_CAPABILITIES,
  MEMORY_WRITE_CHARTER_ID,
  memoryWriteCharterOf,
  memoryWriteFilesOf,
} from '../core/charter/memory-write.js';
import type { MemoryWriteCharterInput, MemoryWriteFiles } from '../core/charter/memory-write.js';
import type { RunOutcome } from '../core/charter/index.js';
import { blockOfSeg } from '../core/memory/blockchain.js';
import type { MemoryBlock } from '../core/memory/blockchain.js';
import { entryCountOf, indexEntryOf, withChainRefOf } from '../core/memory/index-store.js';
import { packIntoChain } from '../core/memory/pack.js';
import { recordDayKeyOf, sourceLineOfRecordText } from '../core/memory/record.js';
import type { SourceLine } from '../core/memory/record.js';
import { extractTokens } from '../core/memory/token-index.js';
import {
  CHARTER_RUNS_DIR,
  charterRuntimeEnabled,
  createCharterWire,
  registerCharterCapability,
} from './charter-wire.js';
import type { CharterWire, CharterWireOptions } from './charter-wire.js';
import { readMemoryIndex, writeMemoryIndex } from './memory-index-file.js';
import { appendRecordLines, readRecordSourceLines } from './memory-record-file.js';
import { readTopicStore, writeTopicStore } from './topic-store-file.js';

/** 产品落点（与既有写口同一份字面量；自检指到 `_tmp/**`）。 */
export const MEMORY_WRITE_RECORDS_DIR = 'app/runtime/records';
export const MEMORY_WRITE_STORE_FILE = 'app/runtime/topic-store.json';
export const MEMORY_WRITE_INDEX_FILE = 'app/runtime/memory-index.json';

/**
 * 新路径 flag 的两个字面量。
 * - `'v2'`：`charter-wire.ts:CHARTER_RUNTIME_FLAG` 定的值（B0 的唯一口径，本件转调它）；
 * - `'charter'`：B1 派单原文 `MEMORY_RUNTIME=charter` 的字面量。
 * 两个都开新路径；**其余任何值（含不设／`legacy`／`1`／`on`）一律走 legacy**——口径窄，免得产品里悄悄双跑。
 */
export const MEMORY_WRITE_FLAG_VALUES: readonly string[] = Object.freeze(['v2', 'charter']);

/** 新路径开关（默认关）。 */
export function memoryWriteCharterEnabled(envTable: Readonly<Record<string, string | undefined>> = env): boolean {
  const value = envTable.MEMORY_RUNTIME;
  if (value === undefined) return false;
  if (charterRuntimeEnabled(envTable)) return true; // B0 的口径（`v2`）
  return MEMORY_WRITE_FLAG_VALUES.includes(value); // ＋ B1 派单的字面量（`charter`）
}

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter-memory-write] ${message}`);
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

const stringsParam = (params: Readonly<Record<string, unknown>>, key: string): readonly string[] => {
  const value = params[key];
  if (!Array.isArray(value) || value.length === 0) fail(`params.${key} 须为非空字符串数组（拿到 ${JSON.stringify(value)}）`);
  return Object.freeze((value as unknown[]).map((item, index) => {
    if (typeof item !== 'string' || item.trim() === '') fail(`params.${key}[${index}] 须为非空字符串（拿到 ${JSON.stringify(item)}）`);
    return item;
  }));
};

const optionalStringParam = (params: Readonly<Record<string, unknown>>, key: string): string | null => {
  const value = params[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.trim() === '') fail(`params.${key} 若给须为非空字符串（拿到 ${JSON.stringify(value)}）`);
  return value;
};

/** `YYYY-MM-DD#时段名` 的形状（与 `pack.ts`／`index-store.ts` 同一份）。 */
const SEG_PATTERN = /^\d{4}-\d{2}-\d{2}#[^\s#]+$/u;

/** 时段键 → 这一天的日键（剧本文件名＝日键；`seg` 一定以日键开头，`pack.ts` 同形）。 */
const dayKeyOfSeg = (seg: string): string => {
  if (!SEG_PATTERN.test(seg)) fail(`seg 须为时段键 YYYY-MM-DD#时段名（拿到 ${JSON.stringify(seg)}）`);
  return seg.slice(0, 10);
};

/** 缺省词元抽取：走现成分词器＋词元表；读不到就空数组（不编词元；与 `pack-wire.ts` 的缺省同款取料口）。 */
function dictionaryTokensOf(line: SourceLine): readonly string[] {
  try {
    const tokens = extractTokens(line.text);
    return Array.isArray(tokens) ? tokens : [];
  } catch {
    return [];
  }
}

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

/** 两条输入行是不是同一行（内容判重用的比较口径）。 */
const sameSourceLine = (left: SourceLine, right: SourceLine): boolean =>
  left.at === right.at && left.kind === right.kind && left.text === right.text && (left.tool ?? '') === (right.tool ?? '');

/** 三步的能力实现在这里收口（`io`／`tokensOf`／`now` 可注入：自检要模拟断电与确定性时钟）。 */
export interface MemoryWriteHandlerOptions {
  readonly io?: CharterIo;
  readonly now?: () => number;
  readonly tokensOf?: (line: SourceLine) => readonly string[];
}

/** 本步产出封套的读回（读不出 ⇒ null；读数用，不参与判断）。 */
function envelopeBodyOf(file: string, io: CharterIo): unknown {
  try {
    const envelope = readCharterOutput(file, io);
    return envelope === null ? null : envelope.body;
  } catch {
    return null;
  }
}

/**
 * **造三个能力实现**（不注册；注册交给 `registerMemoryWriteCapabilities`）。
 * 三个 handler 都只做「读声明过的文件 → 干活 → 原子写 → 回信号」，不互相调用。
 */
export function createMemoryWriteHandlers(options: MemoryWriteHandlerOptions = {}): Readonly<Record<string, (request: CharterRequest) => CharterResponse>> {
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());
  const tokensOf = options.tokensOf ?? dictionaryTokensOf;

  /** ① 记录落盘：`用户：…`／`角色[分析]：…`／`角色：…` 追加进当天剧本（每行带时刻）。 */
  const recordAppend = (request: CharterRequest): CharterResponse => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) {
      return { status: 'ok', outputs: [...request.outputs] };
    }
    const atEpochSeconds = numberParam(params, 'atEpochSeconds');
    const recordLines = stringsParam(params, 'recordLines');
    const recordsDir = stringParam(params, 'recordsDir');
    const expected = recordLines.map((line) => sourceLineOfRecordText(atEpochSeconds, line));

    // 内容判重（封套丢了也能兜住）：当天剧本末尾已有同一批行 ⇒ 这一笔已经落过，不再追加。
    const dayKey = recordDayKeyOf(atEpochSeconds);
    const existing = readRecordSourceLines({ dayKey, dir: recordsDir });
    const tail = existing.lines.slice(Math.max(0, existing.lines.length - expected.length));
    const alreadyAppended = tail.length === expected.length
      && tail.every((line, index) => sameSourceLine(line, expected[index] as SourceLine));

    let written: { readonly file: string; readonly lines: number; readonly chars: number };
    if (alreadyAppended) {
      written = Object.freeze({ file: existing.file, lines: 0, chars: 0 });
    } else {
      try {
        written = appendRecordLines({ atEpochSeconds, lines: recordLines, dir: recordsDir });
      } catch {
        return { status: 'failed', outputs: [], errorCode: 'record-append-failed', retryable: true };
      }
    }
    try {
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), null, {
        atEpochSeconds,
        dayKey,
        recordsFile: written.file,
        appended: written.lines,
        chars: written.chars,
        alreadyAppended,
        lineTexts: [...recordLines],
      }), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  /** ② 打包成块：该段输入行 → 区块 v8 → 追加进 `topic-store.json`（`packIntoChain`，同段只打一次）。 */
  const blockPack = (request: CharterRequest): CharterResponse => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) {
      return { status: 'ok', outputs: [...request.outputs] };
    }
    const seg = stringParam(params, 'seg');
    const recordsDir = stringParam(params, 'recordsDir');
    const storeFile = stringParam(params, 'storeFile');
    const prev = optionalStringParam(params, 'prev');
    const records = readRecordSourceLines({ dayKey: dayKeyOfSeg(seg), dir: recordsDir });
    const loaded = readTopicStore(storeFile);
    let tokenSource: 'injected' | 'token-dictionary' | 'none' = options.tokensOf === undefined ? 'none' : 'injected';
    const packed = packIntoChain(loaded.store.blocks ?? [], {
      seg,
      lines: records.lines,
      tokensOf: (line) => {
        const tokens = tokensOf(line);
        if (tokenSource === 'none' && tokens.length > 0) tokenSource = 'token-dictionary';
        return tokens;
      },
    });
    const block: MemoryBlock | null = packed.block;
    let written: unknown = null;
    let readBackEquals: boolean | null = null;
    if (block !== null) {
      const store = Object.freeze({ ...loaded.store, blocks: packed.chain });
      try {
        written = writeTopicStore(storeFile, store);
      } catch {
        return { status: 'failed', outputs: [], errorCode: 'block-write-failed', retryable: true };
      }
      const back = readTopicStore(storeFile);
      readBackEquals = JSON.stringify(back.store.blocks ?? []) === JSON.stringify(store.blocks);
    }
    try {
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), prev, {
        seg,
        recordsFile: records.file,
        lines: records.lines.length,
        legacy: records.legacy.length,
        broken: records.broken.length,
        entryCount: packed.reading.entryCount,
        skipped: packed.reading.skipped.length,
        reason: packed.reason,
        tokenSource,
        blockId: block === null ? null : block.id,
        hash: block === null ? null : block.hash,
        prevHash: block === null ? null : block.prevHash,
        entryRefs: block === null ? [] : block.entries.map((entry) => entry.ref),
        written,
        readBackEquals,
      }), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  /** ③ 索引链引用：按 `ref` 往可变索引里记 `chainRefs`（只改索引，不碰块）。 */
  const indexChain = (request: CharterRequest): CharterResponse => {
    const params = request.params;
    const outputFile = stringParam(params, 'outputFile');
    if (envelopeHolds(outputFile, request, io)) {
      return { status: 'ok', outputs: [...request.outputs] };
    }
    const seg = stringParam(params, 'seg');
    dayKeyOfSeg(seg);
    const storeFile = stringParam(params, 'storeFile');
    const indexFile = stringParam(params, 'indexFile');
    const prev = optionalStringParam(params, 'prev');
    const loaded = readTopicStore(storeFile);
    const block = blockOfSeg(loaded.store.blocks ?? [], seg);
    const refs = block === null ? [] : block.entries.map((entry) => entry.ref);
    let written: unknown = null;
    if (block !== null) {
      const indexRead = readMemoryIndex(indexFile);
      let index = indexRead.index;
      for (const entry of block.entries) {
        index = withChainRefOf(index, entry.ref, { blockId: block.id, seg, at: entry.at });
      }
      try {
        written = writeMemoryIndex(indexFile, index);
      } catch {
        return { status: 'failed', outputs: [], errorCode: 'index-write-failed', retryable: true };
      }
    }
    const back = readMemoryIndex(indexFile);
    const readBackEquals = block === null
      ? true
      : block.entries.every((entry) => indexEntryOf(back.index, entry.ref).chainRefs
        .some((chainRef) => chainRef.blockId === block.id && chainRef.seg === seg));
    try {
      writeCharterOutput(outputFile, charterOutputOf(request.runId, request.stepId, now(), prev, {
        seg,
        blockId: block === null ? null : block.id,
        refs,
        chainRefCount: refs.length,
        indexFile,
        entries: entryCountOf(back.index),
        written,
        readBackEquals,
      }), io);
    } catch {
      return { status: 'failed', outputs: [], errorCode: 'output-write-failed', retryable: true };
    }
    return { status: 'ok', outputs: [...request.outputs] };
  };

  return Object.freeze({
    [MEMORY_WRITE_CAPABILITIES.record]: recordAppend,
    [MEMORY_WRITE_CAPABILITIES.block]: blockPack,
    [MEMORY_WRITE_CAPABILITIES.index]: indexChain,
  });
}

/** 往一套 wire 里注册三个能力（重名 ⇒ 抛：不静默覆盖）。 */
export function registerMemoryWriteCapabilities(
  wire: CharterWire,
  options: MemoryWriteHandlerOptions = {},
): CharterWire {
  const handlers = createMemoryWriteHandlers(options);
  for (const capability of [MEMORY_WRITE_CAPABILITIES.record, MEMORY_WRITE_CAPABILITIES.block, MEMORY_WRITE_CAPABILITIES.index]) {
    registerCharterCapability(wire, capability, handlers[capability] as (request: CharterRequest) => CharterResponse);
  }
  return wire;
}

/** 一份已经注册好「三个能力 ＋ 本章程」的 wire（自检／产品共用）。 */
export interface MemoryWriteWireOptions extends CharterWireOptions, MemoryWriteHandlerOptions {}

/** 组装：空能力表 ＋ 调度器 → 注册三能力 → 返回 wire（章程在 `registerMemoryWriteCharterOf` 里按 run 注册）。 */
export function createMemoryWriteWire(options: MemoryWriteWireOptions = {}): CharterWire {
  const wire = createCharterWire({
    ...(options.runsDir === undefined ? {} : { runsDir: options.runsDir }),
    ...(options.io === undefined ? {} : { io: options.io }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    ...(options.log === undefined ? {} : { log: options.log }),
  });
  return registerMemoryWriteCapabilities(wire, {
    ...(options.io === undefined ? {} : { io: options.io }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.tokensOf === undefined ? {} : { tokensOf: options.tokensOf }),
  });
}

/** 注册一本 `charter.memory-write` 实例（同一 wire 只注册一次；换 run 就换一套 wire）。 */
export function registerMemoryWriteCharter(wire: CharterWire, input: MemoryWriteCharterInput): CharterWire {
  wire.scheduler.registerCharter(memoryWriteCharterOf(input), `${MEMORY_WRITE_CHARTER_ID}:${input.runId}`);
  return wire;
}

/** 一轮的读数（`run` 的返回值；三步的产出封套里的 `body` 也读回来给读数用）。 */
export interface MemoryWriteRunReading {
  readonly runId: string;
  readonly outcome: RunOutcome;
  readonly files: MemoryWriteFiles;
  readonly record: unknown;
  readonly block: unknown;
  readonly index: unknown;
}

/** `runMemoryWriteCharter` 的入参（路径缺省＝产品落点；自检一律显式指到 `_tmp/**`）。 */
export interface MemoryWriteRunInput {
  readonly recordLines: readonly string[];
  readonly atEpochSeconds: number;
  /** run id（缺省按「时刻＋进程内序号」造一个：`mw-<at>-<n>`，满足台账目录名的字符限制）。 */
  readonly runId?: string;
  readonly runsDir?: string;
  readonly recordsDir?: string;
  readonly storeFile?: string;
  readonly indexFile?: string;
  readonly io?: CharterIo;
  readonly now?: () => number;
  readonly tokensOf?: (line: SourceLine) => readonly string[];
  readonly log?: (message: string) => void;
}

let runSeq = 0;

/** 造一个能当台账目录名的 run id（不用随机：同一进程内单调，便于读数对齐）。 */
export function memoryWriteRunIdOf(atEpochSeconds: number): string {
  runSeq += 1;
  return `mw-${String(atEpochSeconds)}-${String(runSeq)}`;
}

/**
 * **跑一轮 `charter.memory-write`**（产品路径唯一入口；legacy 路径一个字都不碰本函数）。
 * 三步顺序、失败处理全部来自章程（`core/charter/memory-write.ts`），本函数不判断、不选路。
 */
export async function runMemoryWriteCharter(input: MemoryWriteRunInput): Promise<MemoryWriteRunReading> {
  const runsDir = input.runsDir ?? CHARTER_RUNS_DIR;
  const runId = input.runId ?? memoryWriteRunIdOf(input.atEpochSeconds);
  const wire = createMemoryWriteWire({
    runsDir,
    ...(input.io === undefined ? {} : { io: input.io }),
    ...(input.now === undefined ? {} : { now: input.now }),
    ...(input.tokensOf === undefined ? {} : { tokensOf: input.tokensOf }),
    ...(input.log === undefined ? {} : { log: input.log }),
  });
  const charterInput: MemoryWriteCharterInput = {
    runId,
    runsDir,
    recordsDir: input.recordsDir ?? MEMORY_WRITE_RECORDS_DIR,
    storeFile: input.storeFile ?? MEMORY_WRITE_STORE_FILE,
    indexFile: input.indexFile ?? MEMORY_WRITE_INDEX_FILE,
    atEpochSeconds: input.atEpochSeconds,
    recordLines: input.recordLines,
  };
  registerMemoryWriteCharter(wire, charterInput);
  const outcome = await wire.scheduler.start(runId, MEMORY_WRITE_CHARTER_ID, {
    atEpochSeconds: input.atEpochSeconds,
    seg: memoryWriteFilesOf(charterInput).seg,
  });
  const io = input.io ?? NODE_IO;
  const files: MemoryWriteFiles = memoryWriteFilesOf(charterInput);
  return Object.freeze({
    runId,
    outcome,
    files,
    record: envelopeBodyOf(files.recordOutput, io),
    block: envelopeBodyOf(files.blockOutput, io),
    index: envelopeBodyOf(files.indexOutput, io),
  });
}
