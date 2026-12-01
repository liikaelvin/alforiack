/**
 * core/charter/memory-write.ts —— 〔B1〕**`charter.memory-write` 章程：记录落盘 → 打包成块 → 索引链引用**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md`：
 * - §五 试点表逐字：「`charter.memory-write` | 记录落盘 → 打包成块 → 索引链引用 | 触发：每轮结束后」；
 * - §十 B1：「memory-write 章程（记录→块→索引）」「章程步骤写死」「复用现有 pack 函数，不重写算法」；
 * - §三.1／§三.5：每步先原子写产出、再回信号；失败处理**写在章程里**，调度器只执行。
 *
 * ## 它是什么（三句话）
 * 1. **一张写死的三步表**：`record.append` → `block.pack` → `index.chain`；顺序、读哪些文件、
 *    写哪些文件、失败怎么办，全部在本件里固定；章程里没有「看情况」，也没有分支表达式。
 * 2. **本件零 I/O**：只造 `CharterDefinition`（`unknown` 形状，交给 `scheduler.registerCharter`
 *    用 `contract.ts:validateCharter` 校验）。真正读盘写盘在 `adapters/charter-memory-write-wire.ts`
 *    的三个能力实现里；算法一律复用 `core/memory/pack.ts`／`core/memory/record.ts`。
 * 3. **一份章程实例＝一次 run**（`runId` 已知后才造）：`outputs`／`inputs` 里带 `runId` 的路径由
 *    `memoryWriteFilesOf` 一律算好——路径不许在运行时拼、不许「看情况选文件」。
 *
 * ## 三步各自钉死的事
 * | 步 | 能力 | 读 | 写 | 失败处理 |
 * |---|---|---|---|---|
 * | `record.append` | `memory.record.append` | 当天剧本 | 当天剧本（追加）＋ 本步产出封套 | `retry` ×2，用尽即停（`blocked`） |
 * | `block.pack` | `memory.block.pack` | 当天剧本、`topic-store.json` | `topic-store.json`（区块 v8）＋ 封套 | `retry` ×2，用尽即停 |
 * | `index.chain` | `memory.index.chain` | `topic-store.json`、`memory-index.json` | `memory-index.json`（chainRefs）＋ 封套 | `retry` ×2，用尽即停 |
 *
 * 为什么三步都是 `retry`（不是 `block`／`skip-batch`）：三步**各自幂等**（见 wire 文件头），
 * 重试不会重复写；用尽后停下等下一次 `run`（`blocked`），绝不静默跳过——记录、块、索引三样
 * 少一样都是丢因果，宁可停下来让人看见（§三.5「失败处理写在章程里」，不发明策略）。
 *
 * ## 本件不做什么
 * 不注册能力、不读盘、不写盘、不取时钟（时刻由触发方给）、不判断「该不该打包」
 * （那是触发器的位置，`docs/plan-memory-v2-mainline.md` §五；本件只按给定时刻算它所在的时段键）。
 */

import { join } from 'node:path';

import { daypartKeyOf } from '../subconscious/daypart.js';
import { recordDayKeyOf, recordFileNameOf } from '../memory/record.js';
import { assertRunId } from './ledger.js';

/** 章程 id（调度器按它取章程；换名字要连台账一起换，故留常量）。 */
export const MEMORY_WRITE_CHARTER_ID = 'charter.memory-write';

/** 章程版本（步骤表形状变化才动；与 `contract.ts:SUPPORTED_CHARTER_VERSIONS` 是两件事）。 */
export const MEMORY_WRITE_CHARTER_VERSION = 1;

/** 三步的能力名（章程只写能力名，不写模块名；§四「章程调能力，不调模块名」）。 */
export const MEMORY_WRITE_CAPABILITIES = Object.freeze({
  record: 'memory.record.append',
  block: 'memory.block.pack',
  index: 'memory.index.chain',
} as const);

/** 三步的步骤 id（台账 `steps.jsonl` 里逐字出现；幂等判据也按它认）。 */
export const MEMORY_WRITE_STEP_IDS = Object.freeze({
  record: 'record.append',
  block: 'block.pack',
  index: 'index.chain',
} as const);

/**
 * 写死的失败处理：三步同一条（`retry` ×2 ⇒ 用尽后调度器把这一轮停在 `blocked`）。
 * 导出常量只为自检能逐字比对，**不是**给运行时改的开关。
 */
export const MEMORY_WRITE_ON_ERROR = Object.freeze({
  action: 'retry' as const,
  maxAttempts: 2,
  backoffMs: 0,
});

/** 一份章程实例要的入参（`runId` 与路径都由触发方给死；本件不猜、不自定位）。 */
export interface MemoryWriteCharterInput {
  /** 这一轮的 run id（要当台账目录名：`[A-Za-z0-9._-]`，不含 `..`）。 */
  readonly runId: string;
  /** run 台账根目录（产品：`app/runtime/charter-runs`；自检：`_tmp/**`）。 */
  readonly runsDir: string;
  /** 剧本目录（产品：`app/runtime/records`）。 */
  readonly recordsDir: string;
  /** 话题库落点（区块 v8 在 `blocks` 里）。 */
  readonly storeFile: string;
  /** 可变索引落点（`chainRefs` 在 `entries[].chainRefs` 里）。 */
  readonly indexFile: string;
  /** 这一轮发生的时刻（epoch 秒）：既决定**当天剧本**，也决定**时段键**（打包按它分段）。 */
  readonly atEpochSeconds: number;
  /** 这一轮的行文本（`core/memory/record.ts` 的构造器成品；空串不许有）。 */
  readonly recordLines: readonly string[];
}

/** 一份章程实例用到的全部文件（`inputs`／`outputs` 的唯一出处）。 */
export interface MemoryWriteFiles {
  /** 时段键（`daypartKeyOf(atEpochSeconds).key`，形如 `YYYY-MM-DD#时段名`）。 */
  readonly seg: string;
  /** 当天剧本（按行首时刻切日，与写口 `memory-record-file.ts` 同一口径）。 */
  readonly recordsFile: string;
  /** 三步各自的本步产出封套（`at/runId/stepId/prev`，幂等的依据）。 */
  readonly recordOutput: string;
  readonly blockOutput: string;
  readonly indexOutput: string;
}

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter.memory-write] ${message}`);
}

const nonEmpty = (value: unknown, where: string): string => {
  if (typeof value !== 'string' || value.trim() === '') fail(`${where} 须为非空字符串（拿到 ${JSON.stringify(value)}）`);
  return value;
};

/** 本步产出封套的落点（`<runsDir>/<runId>/outputs/<stepId>.json`；与台账目录同级，不另建根）。 */
export function memoryWriteOutputFileOf(runsDir: string, runId: string, stepId: string): string {
  return join(runsDir, assertRunId(runId), 'outputs', `${nonEmpty(stepId, 'stepId')}.json`);
}

/**
 * 算一份章程实例要用的全部文件（**纯函数**；路径一律在这里定死，运行时不再拼）。
 * `seg` 从时刻算（`daypartKeyOf`），剧本文件从时刻算（`recordDayKeyOf`）——两者同源，不许调用方各给一份。
 */
export function memoryWriteFilesOf(input: MemoryWriteCharterInput): MemoryWriteFiles {
  const runId = assertRunId(input.runId);
  nonEmpty(input.runsDir, 'runsDir');
  const recordsDir = nonEmpty(input.recordsDir, 'recordsDir');
  nonEmpty(input.storeFile, 'storeFile');
  nonEmpty(input.indexFile, 'indexFile');
  if (typeof input.atEpochSeconds !== 'number' || !Number.isInteger(input.atEpochSeconds)) {
    fail(`atEpochSeconds 须为整数 epoch 秒（拿到 ${JSON.stringify(input.atEpochSeconds)}）`);
  }
  const seg = daypartKeyOf(input.atEpochSeconds).key;
  const recordsFile = join(recordsDir, recordFileNameOf(recordDayKeyOf(input.atEpochSeconds)));
  return Object.freeze({
    seg,
    recordsFile,
    recordOutput: memoryWriteOutputFileOf(input.runsDir, runId, MEMORY_WRITE_STEP_IDS.record),
    blockOutput: memoryWriteOutputFileOf(input.runsDir, runId, MEMORY_WRITE_STEP_IDS.block),
    indexOutput: memoryWriteOutputFileOf(input.runsDir, runId, MEMORY_WRITE_STEP_IDS.index),
  });
}

/**
 * **造一本 `charter.memory-write` 章程实例**（纯函数：只造形状，不校验、不读盘）。
 *
 * 返回的是 `unknown` 形状的对象，交给 `scheduler.registerCharter(raw)` —— 由 `contract.ts`
 * 统一校验版本／步骤 id 唯一／能力非空／`retry` 写了 `maxAttempts`／能力是否已注册（点名拒绝）。
 * 本件不做第二套校验：形状的唯一判据在 `contract.ts`。
 */
export function memoryWriteCharterOf(input: MemoryWriteCharterInput): unknown {
  const files = memoryWriteFilesOf(input);
  if (!Array.isArray(input.recordLines) || input.recordLines.length === 0) {
    fail(`recordLines 须为非空数组（这一轮一条行都没有 ⇒ 不该开这一轮）`);
  }
  const recordLines = input.recordLines.map((line, index) => nonEmpty(line, `recordLines[${index}]`));
  const onError = Object.freeze({ ...MEMORY_WRITE_ON_ERROR });
  return Object.freeze({
    id: MEMORY_WRITE_CHARTER_ID,
    version: MEMORY_WRITE_CHARTER_VERSION,
    steps: Object.freeze([
      Object.freeze({
        id: MEMORY_WRITE_STEP_IDS.record,
        capability: MEMORY_WRITE_CAPABILITIES.record,
        params: Object.freeze({
          atEpochSeconds: input.atEpochSeconds,
          recordLines: Object.freeze([...recordLines]),
          recordsDir: nonEmpty(input.recordsDir, 'recordsDir'),
          outputFile: files.recordOutput,
        }),
        inputs: Object.freeze([files.recordsFile]),
        outputs: Object.freeze([files.recordOutput, files.recordsFile]),
        onError,
      }),
      Object.freeze({
        id: MEMORY_WRITE_STEP_IDS.block,
        capability: MEMORY_WRITE_CAPABILITIES.block,
        params: Object.freeze({
          seg: files.seg,
          recordsDir: nonEmpty(input.recordsDir, 'recordsDir'),
          storeFile: nonEmpty(input.storeFile, 'storeFile'),
          outputFile: files.blockOutput,
          prev: files.recordOutput,
        }),
        inputs: Object.freeze([files.recordsFile, nonEmpty(input.storeFile, 'storeFile')]),
        outputs: Object.freeze([files.blockOutput, nonEmpty(input.storeFile, 'storeFile')]),
        onError,
      }),
      Object.freeze({
        id: MEMORY_WRITE_STEP_IDS.index,
        capability: MEMORY_WRITE_CAPABILITIES.index,
        params: Object.freeze({
          seg: files.seg,
          storeFile: nonEmpty(input.storeFile, 'storeFile'),
          indexFile: nonEmpty(input.indexFile, 'indexFile'),
          outputFile: files.indexOutput,
          prev: files.blockOutput,
        }),
        inputs: Object.freeze([nonEmpty(input.storeFile, 'storeFile'), nonEmpty(input.indexFile, 'indexFile')]),
        outputs: Object.freeze([files.indexOutput, nonEmpty(input.indexFile, 'indexFile')]),
        onError,
      }),
    ]),
  });
}
