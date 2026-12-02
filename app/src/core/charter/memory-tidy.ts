/**
 * core/charter/memory-tidy.ts —— 〔B2〕**`charter.daypart-tidy` 章程：整理 → 挂桩/索引 → 期待段点 → 信念 → 结账**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md`：
 * - §五 试点表逐字：「`charter.daypart-tidy` | 读该段 → 整理/挂桩 → 期待段点 → 信念门/汇总 → 结账 | 时段收尾」；
 * - §十 B2：「tidy／maintain 章程（挂桩→期待→信念；合并/过期）」「步骤写死」「每步先原子写文件、
 *   再追加 run 台账、再回信号；模块按 `(runId, stepId)` 幂等」；
 * - §三.5：失败处理**写在章程里**，调度器只执行。
 *
 * ## 它是什么（三句话）
 * 1. **一张写死的五步表**：`tidy.plan` → `peg.index` → `expectation.points` → `belief.round` → `chain.settle`；
 *    顺序、读哪些文件、写哪些文件、失败怎么办，全部在本件里固定；没有「看情况」，没有分支表达式。
 * 2. **本件零 I/O**：只造 `CharterDefinition`（`unknown` 形状，交给 `scheduler.registerCharter`
 *    用 `contract.ts:validateCharter` 校验）。真正读盘写盘在 `adapters/charter-memory-tidy-wire.ts`，
 *    算法一律复用既有函数（不复制第二套）。
 * 3. **一份章程实例＝一次 run**（`runId` 已知后才造）：所有路径由 `memoryTidyFilesOf` 一律算好，
 *    运行时不再拼路径、不「看情况选文件」。
 *
 * ## 五步各自钉死的事
 * | 步 | 能力 | 读 | 写 | 失败处理 |
 * |---|---|---|---|---|
 * | `tidy.plan` | `memory.tidy.plan` | 块链（`topic-store.json`） | 本步计划件 ＋ 封套 | `retry`×2，用尽即 `blocked` |
 * | `peg.index` | `memory.peg.index` | 计划件、`memory-index.json` | `memory-index.json`（`pegs`）＋ 封套 | `retry`×2 |
 * | `expectation.points` | `memory.expectation.points` | 计划件、链文件、参数件 | 链文件 ＋ 封套 | `retry`×2 |
 * | `belief.round` | `memory.belief.round` | 索引、块链、链文件、信念库、参数件 | 信念库 ＋ 读数行 ＋ 封套 | `retry`×2 |
 * | `chain.settle` | `memory.chain.settle` | 链文件、信念封套 | 链文件（结账）＋ 封套 | `retry`×2 |
 *
 * 为什么五步都是 `retry`×2（不是 `block`／`skip-batch`）：五步**各自幂等**（判据在 wire 文件头），
 * 重试不会重复写；用尽后停下等下一次 `run`（`blocked`），绝不静默跳过——挂桩／段点／信念／结账
 * 少一样都是丢因果，宁可停下来让人看见（§三.5「失败处理写在章程里」，不发明策略）。
 *
 * ## 第一步 `tidy.plan` 到底是什么（如实记边界）
 * 会调模型的「整理者」（`core/memory/daypart-close-tidy.ts:tidyDaypartSegments`，走 `closeDaypartOnBoundary`）
 * **不在本章程里**：它属于「读该段 → 整理」里模型那半段，产物（桩表）由调用方在**开这一轮之前**备好。
 * 本步把**桩表落成计划件**（`pegIndexWritesOf` 的写单 ＋ `segmentLineFactsOf` 的判段材料），
 * 从此「这一轮要写什么索引／判什么段」是一条**落盘的因果**，重启可读、可对账。
 * 这一步不碰任何共享文件（只写自己的计划件），所以它的重跑是逐字幂等的。
 *
 * ## 本件不做什么
 * 不注册能力、不读盘、不写盘、不取时钟（`at` 由触发方给）、不判断「该不该整理」
 * （那是触发器的位置：`turn.post` 的时段收尾）。模型调用经适配器注入的端口进 wire，本件连 `Llm` 都不认识。
 */

import { join } from 'node:path';

import { assertRunId } from './ledger.js';

/** 章程 id（调度器按它取章程；换名字要连台账一起换，故留常量）。 */
export const MEMORY_TIDY_CHARTER_ID = 'charter.daypart-tidy';

/** 章程版本（步骤表形状变化才动；与 `contract.ts:SUPPORTED_CHARTER_VERSIONS` 是两件事）。 */
export const MEMORY_TIDY_CHARTER_VERSION = 1;

/** 五步的能力名（章程只写能力名，不写模块名；§四「章程调能力，不调模块名」）。 */
export const MEMORY_TIDY_CAPABILITIES = Object.freeze({
  plan: 'memory.tidy.plan',
  peg: 'memory.peg.index',
  expectation: 'memory.expectation.points',
  belief: 'memory.belief.round',
  settle: 'memory.chain.settle',
} as const);

/** 五步的步骤 id（台账 `steps.jsonl` 里逐字出现；幂等判据也按它认）。 */
export const MEMORY_TIDY_STEP_IDS = Object.freeze({
  plan: 'tidy.plan',
  peg: 'peg.index',
  expectation: 'expectation.points',
  belief: 'belief.round',
  settle: 'chain.settle',
} as const);

/**
 * 写死的失败处理：五步同一条（`retry`×2 ⇒ 用尽后调度器把这一轮停在 `blocked`）。
 * 导出常量只为自检能逐字比对，**不是**给运行时改的开关。
 */
export const MEMORY_TIDY_ON_ERROR = Object.freeze({
  action: 'retry' as const,
  maxAttempts: 2,
  backoffMs: 0,
});

/** 整理者给出的一个桩（`core/memory/topic-store.ts:TidyPegNode` 的只读投影；本件不 import 那个模块）。 */
export interface MemoryTidyPegNode {
  readonly peg: string;
  readonly topic: string;
  readonly entries: readonly { readonly segmentId: string; readonly sentences: readonly number[] }[];
}

/** 一份章程实例要的入参（`runId` 与路径都由触发方给死；本件不猜、不自定位）。 */
export interface MemoryTidyCharterInput {
  /** 这一轮的 run id（要当台账目录名：`[A-Za-z0-9._-]`，不含 `..`）。 */
  readonly runId: string;
  /** run 台账根目录（产品：`app/runtime/charter-runs`；自检：`_tmp/**`）。 */
  readonly runsDir: string;
  /** 本段时段键（`YYYY-MM-DD#时段`；块 `seg` 与桩 `entries[].segmentId` 是同一个键）。 */
  readonly seg: string;
  /** 本段时刻（epoch **秒**；段点／信念／结账的时刻，不读系统钟）。 */
  readonly atEpochSeconds: number;
  /** 本段的模型截止时刻（epoch **秒**；端口执行它，本件只当数据传）。 */
  readonly deadlineEpochSeconds: number;
  /** 整理者给的桩（本段那几条）。 */
  readonly pegs: readonly MemoryTidyPegNode[];
  /** 块链落点（`topic-store.json`；只读：本件五步从不写块）。 */
  readonly topicStoreFile: string;
  /** 可变索引落点（`pegs` 在 `entries[].pegs` 里）。 */
  readonly indexFile: string;
  /** 期待链落点（`expectation-chains.json`）。 */
  readonly chainFile: string;
  /** 信念库落点（`beliefs.json`）。 */
  readonly beliefStoreFile: string;
  /** 数值件落点（`app/data/belief-params.json`；信念门与链共用的唯一数值源）。 */
  readonly paramsFile: string;
  /** 信念读数追加文件（缺省由 wire 给产品路径；自检指到 `_tmp/**`）。 */
  readonly readingsFile: string;
}

/** 一份章程实例用到的全部文件（`inputs`／`outputs` 的唯一出处）。 */
export interface MemoryTidyFiles {
  readonly planOutput: string;
  readonly pegOutput: string;
  readonly expectationOutput: string;
  readonly beliefOutput: string;
  readonly settleOutput: string;
}

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter.memory-tidy] ${message}`);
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

/** 校验并冻结一批桩（形状错 ⇒ 抛并点名，不猜）。 */
function pegsOf(raw: unknown): readonly MemoryTidyPegNode[] {
  if (!Array.isArray(raw)) fail(`pegs 须为数组（拿到 ${JSON.stringify(raw)}）`);
  return Object.freeze((raw as unknown[]).map((item, index) => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      fail(`pegs[${index}] 须为对象（拿到 ${JSON.stringify(item)}）`);
    }
    const node = item as Record<string, unknown>;
    const peg = nonEmpty(node.peg, `pegs[${index}].peg`);
    const topic = nonEmpty(node.topic, `pegs[${index}].topic`);
    if (!Array.isArray(node.entries)) fail(`pegs[${index}].entries 须为数组（拿到 ${JSON.stringify(node.entries)}）`);
    const entries = (node.entries as unknown[]).map((entry, at) => {
      if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
        fail(`pegs[${index}].entries[${at}] 须为对象（拿到 ${JSON.stringify(entry)}）`);
      }
      const shaped = entry as Record<string, unknown>;
      if (typeof shaped.segmentId !== 'string') {
        fail(`pegs[${index}].entries[${at}].segmentId 须为字符串（拿到 ${JSON.stringify(shaped.segmentId)}）`);
      }
      if (!Array.isArray(shaped.sentences)) {
        fail(`pegs[${index}].entries[${at}].sentences 须为数组（拿到 ${JSON.stringify(shaped.sentences)}）`);
      }
      const sentences = (shaped.sentences as unknown[]).map((sentence, position) => {
        if (typeof sentence !== 'number' || !Number.isInteger(sentence) || sentence < 1) {
          fail(`pegs[${index}].entries[${at}].sentences[${position}] 须为 ≥1 的整数（拿到 ${JSON.stringify(sentence)}）`);
        }
        return sentence;
      });
      return Object.freeze({ segmentId: shaped.segmentId, sentences: Object.freeze(sentences) as readonly number[] });
    });
    return Object.freeze({
      peg,
      topic,
      entries: Object.freeze(entries) as readonly { readonly segmentId: string; readonly sentences: readonly number[] }[],
    });
  })) as readonly MemoryTidyPegNode[];
}

/** 本步产出封套的落点（`<runsDir>/<runId>/outputs/<stepId>.json`；与台账目录同级，不另建根）。 */
export function memoryTidyOutputFileOf(runsDir: string, runId: string, stepId: string): string {
  return join(runsDir, assertRunId(runId), 'outputs', `${nonEmpty(stepId, 'stepId')}.json`);
}

/**
 * 算一份章程实例要用的全部文件（**纯函数**；路径一律在这里定死，运行时不再拼）。
 * 输入里的每个路径都必须显式给出（不猜产品落点：产品路径由 wire 层给缺省）。
 */
export function memoryTidyFilesOf(input: MemoryTidyCharterInput): MemoryTidyFiles {
  const runId = assertRunId(input.runId);
  nonEmpty(input.runsDir, 'runsDir');
  nonEmpty(input.topicStoreFile, 'topicStoreFile');
  nonEmpty(input.indexFile, 'indexFile');
  nonEmpty(input.chainFile, 'chainFile');
  nonEmpty(input.beliefStoreFile, 'beliefStoreFile');
  nonEmpty(input.paramsFile, 'paramsFile');
  nonEmpty(input.readingsFile, 'readingsFile');
  integerOf(input.atEpochSeconds, 'atEpochSeconds');
  integerOf(input.deadlineEpochSeconds, 'deadlineEpochSeconds');
  return Object.freeze({
    planOutput: memoryTidyOutputFileOf(input.runsDir, runId, MEMORY_TIDY_STEP_IDS.plan),
    pegOutput: memoryTidyOutputFileOf(input.runsDir, runId, MEMORY_TIDY_STEP_IDS.peg),
    expectationOutput: memoryTidyOutputFileOf(input.runsDir, runId, MEMORY_TIDY_STEP_IDS.expectation),
    beliefOutput: memoryTidyOutputFileOf(input.runsDir, runId, MEMORY_TIDY_STEP_IDS.belief),
    settleOutput: memoryTidyOutputFileOf(input.runsDir, runId, MEMORY_TIDY_STEP_IDS.settle),
  });
}

/**
 * **造一本 `charter.daypart-tidy` 章程实例**（纯函数：只造形状，不校验、不读盘）。
 *
 * 返回 `unknown` 形状的对象，交给 `scheduler.registerCharter(raw)` —— 由 `contract.ts` 统一校验
 * 版本／步骤 id 唯一／能力非空／`retry` 写了 `maxAttempts`／能力是否已注册（点名拒绝）。
 * 本件不做第二套校验：形状的唯一判据在 `contract.ts`。
 */
export function memoryTidyCharterOf(input: MemoryTidyCharterInput): unknown {
  const files = memoryTidyFilesOf(input);
  if (typeof input.seg !== 'string' || !SEG_PATTERN.test(input.seg)) {
    fail(`seg 须为时段键 YYYY-MM-DD#时段名（拿到 ${JSON.stringify(input.seg)}）`);
  }
  const seg = input.seg;
  const pegs = pegsOf(input.pegs);
  const onError = Object.freeze({ ...MEMORY_TIDY_ON_ERROR });
  const atEpochSeconds = integerOf(input.atEpochSeconds, 'atEpochSeconds');
  const deadlineEpochSeconds = integerOf(input.deadlineEpochSeconds, 'deadlineEpochSeconds');
  const topicStoreFile = nonEmpty(input.topicStoreFile, 'topicStoreFile');
  const indexFile = nonEmpty(input.indexFile, 'indexFile');
  const chainFile = nonEmpty(input.chainFile, 'chainFile');
  const beliefStoreFile = nonEmpty(input.beliefStoreFile, 'beliefStoreFile');
  const paramsFile = nonEmpty(input.paramsFile, 'paramsFile');
  const readingsFile = nonEmpty(input.readingsFile, 'readingsFile');
  return Object.freeze({
    id: MEMORY_TIDY_CHARTER_ID,
    version: MEMORY_TIDY_CHARTER_VERSION,
    steps: Object.freeze([
      Object.freeze({
        id: MEMORY_TIDY_STEP_IDS.plan,
        capability: MEMORY_TIDY_CAPABILITIES.plan,
        params: Object.freeze({
          seg,
          atEpochSeconds,
          pegs,
          topicStoreFile,
          outputFile: files.planOutput,
        }),
        inputs: Object.freeze([topicStoreFile]),
        outputs: Object.freeze([files.planOutput]),
        onError,
      }),
      Object.freeze({
        id: MEMORY_TIDY_STEP_IDS.peg,
        capability: MEMORY_TIDY_CAPABILITIES.peg,
        params: Object.freeze({
          indexFile,
          planFile: files.planOutput,
          outputFile: files.pegOutput,
          prev: files.planOutput,
        }),
        inputs: Object.freeze([files.planOutput, indexFile]),
        outputs: Object.freeze([files.pegOutput, indexFile]),
        onError,
      }),
      Object.freeze({
        id: MEMORY_TIDY_STEP_IDS.expectation,
        capability: MEMORY_TIDY_CAPABILITIES.expectation,
        params: Object.freeze({
          seg,
          atEpochSeconds,
          deadlineEpochSeconds,
          planFile: files.planOutput,
          chainFile,
          paramsFile,
          outputFile: files.expectationOutput,
          prev: files.pegOutput,
        }),
        inputs: Object.freeze([files.planOutput, chainFile, paramsFile]),
        outputs: Object.freeze([files.expectationOutput, chainFile]),
        onError,
      }),
      Object.freeze({
        id: MEMORY_TIDY_STEP_IDS.belief,
        capability: MEMORY_TIDY_CAPABILITIES.belief,
        params: Object.freeze({
          atEpochSeconds,
          deadlineEpochSeconds,
          indexFile,
          topicStoreFile,
          chainFile,
          beliefStoreFile,
          paramsFile,
          readingsFile,
          outputFile: files.beliefOutput,
          prev: files.expectationOutput,
        }),
        inputs: Object.freeze([indexFile, topicStoreFile, chainFile, beliefStoreFile, paramsFile]),
        outputs: Object.freeze([files.beliefOutput, beliefStoreFile, readingsFile]),
        onError,
      }),
      Object.freeze({
        id: MEMORY_TIDY_STEP_IDS.settle,
        capability: MEMORY_TIDY_CAPABILITIES.settle,
        params: Object.freeze({
          atEpochSeconds,
          beliefFile: files.beliefOutput,
          chainFile,
          paramsFile,
          outputFile: files.settleOutput,
          prev: files.beliefOutput,
        }),
        inputs: Object.freeze([chainFile, files.beliefOutput]),
        outputs: Object.freeze([files.settleOutput, chainFile]),
        onError,
      }),
    ]),
  });
}
