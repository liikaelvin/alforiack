/**
 * core/charter/memory-expectation.ts —— 〔B5b〕**`charter.memory-expectation` 章程：期待独立链（一步）**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` **§十一（修订口径，权威）**：
 * - §11.1 三条独立链：`期待 | **块原文/记录（不读桩）** | 事件段点、闭合状态 | expectation-chains | 时段打包完成，独立`；
 * - §11.2 判据（所有者原文）：是不是同一件事的后续发展；材料当客观事实；闭合＝原文里能体现「角色被满足」；
 *   任务只是阅读理解；输入＝新段原始条目＋每条开链的段点 refs（回块取原文）＋事件标签（只作索引）；
 * - §11.3 继承规则：期待**无（连 peg 都不读）**，必须回源块原文／记录，绝不继承桩／摘要／信念；
 * - §11.4 B5b：「新建 `memory-expectation.ts`：调 B5a 的独立期待链，输入块原文，不读 peg」。
 *
 * ## 它是什么（三句话）
 * 1. **一张写死的一步表**：`expectation.continue`；读块原文＋链文件＋参数件，写链文件＋本步封套。
 * 2. **本件零 I/O**：只造 `CharterDefinition`（`unknown`），校验交给 `contract.ts:validateCharter`；
 *    真正的读盘／调模型／落盘在 `adapters/charter-memory-tidy-wire.ts` 的 expectation handler，
 *    算法全部来自 B5a（`core/memory/expectation-continuation.ts`）与既有链结构
 *    （`core/memory/expectation-chain.ts`），**没有第二套链结构**。
 * 3. **不读桩**：本文件的入参里没有 `indexFile`／`pegs`——不是「读了不用」，是**根本没有这个进料口**；
 *    静态可查（`app/scripts/check-charter-three-chains.mjs` 查 import 图与 params 键）。
 *
 * ## 为什么一步而不是两步
 * R8 的 30 天过期（`expireContinuationChainsOf`）与判续接共用同一把「此刻」与同一份链文件：
 * 拆成两步会让「过期了还要判」这一段多一次落盘窗口，却没有多出任何判据。
 * 所以本步内部固定顺序＝**先过期、再判续接／闭合／新事件**（同一份 `ChainParams`、同一个 `at`）。
 * 维护章程（`charter.memory-maintain`）的 `chain.expire` 仍按老口径独立跑，两者调的是同一个函数（不是第二套算法）。
 *
 * ## 失败处理为什么是 `retry`×2
 * 本步幂等（见 §11.2 最后一条：同一段同一 run 只判一次，按 refs／at 去重，不重复接段点；判据在 wire 文件头），
 * 重试不会重复落段点；用尽后停下等下一次 `run`（`blocked`），绝不静默跳过——期待链少一段就是丢因果。
 *
 * ## 本件不做什么
 * 不注册能力、不读盘、不写盘、不取时钟、不调模型（模型经 wire 注入的端口进）、不判断「该不该判期待」。
 */

import { join } from 'node:path';

import { assertRunId } from './ledger.js';

/** 章程 id（调度器按它取章程；换名字要连台账一起换，故留常量）。 */
export const MEMORY_EXPECTATION_CHARTER_ID = 'charter.memory-expectation';

/** 章程版本（契约版本仍在 `contract.ts:SUPPORTED_CHARTER_VERSIONS`；本件不动契约）。 */
export const MEMORY_EXPECTATION_CHARTER_VERSION = 1;

/** 本步的能力名（B5a 的独立期待链；章程只写能力名，不写模块名）。 */
export const MEMORY_EXPECTATION_CAPABILITIES = Object.freeze({
  continue: 'memory.expectation.continue',
} as const);

/** 本步的步骤 id（台账 `steps.jsonl` 里逐字出现）。 */
export const MEMORY_EXPECTATION_STEP_IDS = Object.freeze({
  continue: 'expectation.continue',
} as const);

/** 写死的失败处理（`retry`×2 ⇒ 用尽后这一轮停在 `blocked`；导出常量只为自检逐字比对）。 */
export const MEMORY_EXPECTATION_ON_ERROR = Object.freeze({
  action: 'retry' as const,
  maxAttempts: 2,
  backoffMs: 0,
});

/**
 * 一份章程实例要的入参（`runId` 与路径都由触发方给死）。
 * **注意：没有 `indexFile`、没有 `pegs`**——期待链的进料口只有块原文（§11.3）。
 */
export interface MemoryExpectationCharterInput {
  /** 这一轮的 run id（要当台账目录名：`[A-Za-z0-9._-]`，不含 `..`）。 */
  readonly runId: string;
  /** run 台账根目录（产品：`app/runtime/charter-runs`；自检：`_tmp/**`）。 */
  readonly runsDir: string;
  /** 本段时段键（`YYYY-MM-DD#时段`；块 `seg` 用它定位原文）。 */
  readonly seg: string;
  /** 本段时刻（epoch **秒**；闭合时刻／过期基准，不读系统钟）。 */
  readonly atEpochSeconds: number;
  /** 本段的模型截止时刻（epoch **秒**；端口执行它，本件只当数据传）。 */
  readonly deadlineEpochSeconds: number;
  /** 块链落点（`topic-store.json`；**只读**：本段原文与开链段点回源都从这里取）。 */
  readonly topicStoreFile: string;
  /** 期待链落点（`expectation-chains.json`；本步唯一会写的共享件）。 */
  readonly chainFile: string;
  /** 数值件落点（`app/data/belief-params.json`；`daySeconds`／`expiryDays` 的唯一出处）。 */
  readonly paramsFile: string;
}

/** 一份章程实例用到的全部文件（`inputs`／`outputs` 的唯一出处）。 */
export interface MemoryExpectationFiles {
  readonly continueOutput: string;
}

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter.memory-expectation] ${message}`);
}

const nonEmpty = (value: unknown, where: string): string => {
  if (typeof value !== 'string' || value.trim() === '') fail(`${where} 须为非空字符串（拿到 ${JSON.stringify(value)}）`);
  return value;
};

const integerOf = (value: unknown, where: string): number => {
  if (typeof value !== 'number' || !Number.isInteger(value)) fail(`${where} 须为整数（拿到 ${JSON.stringify(value)}）`);
  return value;
};

/** 时段键形状（与 `pack.ts`／`index-store.ts` 同一份）。 */
const SEG_PATTERN = /^\d{4}-\d{2}-\d{2}#[^\s#]+$/u;

/** 本步产出封套的落点（`<runsDir>/<runId>/outputs/<stepId>.json`；三本章程各自算，互不依赖）。 */
export function memoryExpectationOutputFileOf(runsDir: string, runId: string, stepId: string): string {
  return join(runsDir, assertRunId(runId), 'outputs', `${nonEmpty(stepId, 'stepId')}.json`);
}

/** 算一份章程实例要用的全部文件（**纯函数**；路径在这里定死，运行时不再拼）。 */
export function memoryExpectationFilesOf(input: MemoryExpectationCharterInput): MemoryExpectationFiles {
  const runId = assertRunId(input.runId);
  nonEmpty(input.runsDir, 'runsDir');
  nonEmpty(input.topicStoreFile, 'topicStoreFile');
  nonEmpty(input.chainFile, 'chainFile');
  nonEmpty(input.paramsFile, 'paramsFile');
  integerOf(input.atEpochSeconds, 'atEpochSeconds');
  integerOf(input.deadlineEpochSeconds, 'deadlineEpochSeconds');
  return Object.freeze({
    continueOutput: memoryExpectationOutputFileOf(input.runsDir, runId, MEMORY_EXPECTATION_STEP_IDS.continue),
  });
}

/**
 * **造一本 `charter.memory-expectation` 章程实例**（纯函数：只造形状，不校验、不读盘）。
 * 交给 `scheduler.registerCharter(raw)` 统一校验（口径在 `contract.ts`，本件不做第二套）。
 */
export function memoryExpectationCharterOf(input: MemoryExpectationCharterInput): unknown {
  const files = memoryExpectationFilesOf(input);
  if (typeof input.seg !== 'string' || !SEG_PATTERN.test(input.seg)) {
    fail(`seg 须为时段键 YYYY-MM-DD#时段名（拿到 ${JSON.stringify(input.seg)}）`);
  }
  const seg = input.seg;
  const atEpochSeconds = integerOf(input.atEpochSeconds, 'atEpochSeconds');
  const deadlineEpochSeconds = integerOf(input.deadlineEpochSeconds, 'deadlineEpochSeconds');
  const topicStoreFile = nonEmpty(input.topicStoreFile, 'topicStoreFile');
  const chainFile = nonEmpty(input.chainFile, 'chainFile');
  const paramsFile = nonEmpty(input.paramsFile, 'paramsFile');
  return Object.freeze({
    id: MEMORY_EXPECTATION_CHARTER_ID,
    version: MEMORY_EXPECTATION_CHARTER_VERSION,
    steps: Object.freeze([
      Object.freeze({
        id: MEMORY_EXPECTATION_STEP_IDS.continue,
        capability: MEMORY_EXPECTATION_CAPABILITIES.continue,
        params: Object.freeze({
          seg,
          atEpochSeconds,
          deadlineEpochSeconds,
          topicStoreFile,
          chainFile,
          paramsFile,
          outputFile: files.continueOutput,
        }),
        inputs: Object.freeze([topicStoreFile, chainFile, paramsFile]),
        outputs: Object.freeze([files.continueOutput, chainFile]),
        onError: Object.freeze({ ...MEMORY_EXPECTATION_ON_ERROR }),
      }),
    ]),
  });
}
