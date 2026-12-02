/**
 * core/charter/memory-tidy.ts —— 〔B5b／原 B2〕**`charter.daypart-tidy` 章程：整理挂桩（`tidy.plan` → `peg.index`）**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` **§十一（修订口径，权威）**：
 * - §11.1 三条独立链：`整理挂桩 | 块/记录 | 指定条目挂到桩＋索引 pegs；**不产摘要** | 桩表、memory-index`；
 * - §11.4 B5b：「拆章程：tidy+peg／expectation／belief 三本独立章程；从 B2 tidy 章程移除 expectation／belief」；
 * - §11.3 继承规则：整理挂桩**只继承块的 ref（定位）**，必须回源块原文／记录，**绝不继承**抄写／期待／信念。
 *
 * ## 它是什么（三句话）
 * 1. **一张写死的两步表**：`tidy.plan` → `peg.index`；顺序、读哪些文件、写哪些文件、失败怎么办全在本件里固定。
 * 2. **本件零 I/O**：只造 `CharterDefinition`（`unknown` 形状），交给 `scheduler.registerCharter` 用
 *    `contract.ts:validateCharter` 校验；真正读写盘在 `adapters/charter-memory-tidy-wire.ts`。
 * 3. **只做整理挂桩**：不产摘要、不判期待、不判信念——那三件事在
 *    `core/charter/memory-expectation.ts`（期待独立链）与 `core/charter/memory-belief.ts`（信念汇总）里，
 *    各有自己的 run／台账／封套，互不读对方的解释性文字。
 *
 * ## 两步各自钉死的事
 * | 步 | 能力 | 读 | 写 | 失败处理 |
 * |---|---|---|---|---|
 * | `tidy.plan` | `memory.tidy.plan` | 块链（`topic-store.json`） | 本步计划件 ＋ 封套 | `retry`×2，用尽即 `blocked` |
 * | `peg.index` | `memory.peg.index` | 计划件、`memory-index.json` | `memory-index.json`（`pegs`）＋ 封套 | `retry`×2 |
 *
 * 两步都是 `retry`×2（不是 `block`／`skip-batch`）：两步**各自幂等**（判据在 wire 文件头），重试不会重复写；
 * 用尽后停下等下一次 `run`（`blocked`），绝不静默跳过——挂桩少一条就是丢因果，宁可停下来让人看见。
 *
 * ## 第一步 `tidy.plan` 到底是什么（如实记边界）
 * 会调模型的「整理者」（`core/memory/daypart-close-tidy.ts:tidyDaypartSegments`）**不在本章程里**：
 * 它的产物（桩表）由调用方在**开这一轮之前**备好。本步把桩表落成计划件（索引写单 ＋ 判段材料），
 * 从此「这一轮要写什么索引」是一条落盘的因果，重启可读、可对账；本步不碰任何共享文件，重跑逐字幂等。
 *
 * ## 与 B2 五步版的差别（拆链，不是改判据）
 * 旧版五步 `tidy.plan → peg.index → expectation.points → belief.round → chain.settle` 作废（§十一开头逐字）。
 * 现在：本件只剩前两步；期待链由 `memory-expectation.ts` 直接从**块原文**判（连 peg 都不读）；
 * 信念由 `memory-belief.ts` 继承本件的产物（`peg`／`ref`／索引读数）＋期待链（id／状态／段点 refs），
 * 细节回源块原文／tokens／索引情绪／标记／次数。判据本身一个字没改（复用同一批函数）。
 *
 * ## 本件不做什么
 * 不注册能力、不读盘、不写盘、不取时钟（`at` 由触发方给）、不判断「该不该整理」
 * （那是触发器的位置：`turn.post` 的时段收尾）。模型调用经适配器注入的端口进 wire，本件连 `Llm` 都不认识。
 */

import { join } from 'node:path';

import { assertRunId } from './ledger.js';

/** 章程 id（调度器按它取章程；换名字要连台账一起换，故留常量）。 */
export const MEMORY_TIDY_CHARTER_ID = 'charter.daypart-tidy';

/**
 * 章程版本。
 * - v1：B2 的五步表（`tidy.plan → peg.index → expectation.points → belief.round → chain.settle`）；
 * - **v2（〔B6·YEL-6〕）**：B5b 拆链后的两步表（`tidy.plan → peg.index`）。
 *
 * 为什么要升版本：步骤表从五步变两步，而调度器续跑按「最后一条 `ok` 行的下一步」算 —— 老的 v1 台账停在
 * 第 4／5 步时，`resumeIndexOf` ≥ 新 `steps.length`（2），会被**静默标 completed**，等于把 `belief.round`／
 * `chain.settle` 两步悄悄跳过。升到 v2 后，调度器的版本闸会认出来（`charter-runtime.ts` 另在续跑扫描里
 * 把这种台账记进 `status().blockedRounds`，`status='stale-version'`，不排它、不标完成）。
 * 与 `contract.ts:SUPPORTED_CHARTER_VERSIONS` 是两件事：那张表是「代码认得哪些章程版本」，已加 2。
 */
export const MEMORY_TIDY_CHARTER_VERSION = 2;

/** 两步的能力名（章程只写能力名，不写模块名；§四「章程调能力，不调模块名」）。 */
export const MEMORY_TIDY_CAPABILITIES = Object.freeze({
  plan: 'memory.tidy.plan',
  peg: 'memory.peg.index',
} as const);

/** 两步的步骤 id（台账 `steps.jsonl` 里逐字出现；幂等判据也按它认）。 */
export const MEMORY_TIDY_STEP_IDS = Object.freeze({
  plan: 'tidy.plan',
  peg: 'peg.index',
} as const);

/**
 * 写死的失败处理：两步同一条（`retry`×2 ⇒ 用尽后调度器把这一轮停在 `blocked`）。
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
  /** 本段时刻（epoch **秒**；段点的时刻，不读系统钟）。 */
  readonly atEpochSeconds: number;
  /** 整理者给的桩（本段那几条）。 */
  readonly pegs: readonly MemoryTidyPegNode[];
  /** 块链落点（`topic-store.json`；只读：本章程两步从不写块）。 */
  readonly topicStoreFile: string;
  /** 可变索引落点（`pegs` 在 `entries[].pegs` 里）。 */
  readonly indexFile: string;
}

/** 一份章程实例用到的全部文件（`inputs`／`outputs` 的唯一出处）。 */
export interface MemoryTidyFiles {
  readonly planOutput: string;
  readonly pegOutput: string;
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
  integerOf(input.atEpochSeconds, 'atEpochSeconds');
  return Object.freeze({
    planOutput: memoryTidyOutputFileOf(input.runsDir, runId, MEMORY_TIDY_STEP_IDS.plan),
    pegOutput: memoryTidyOutputFileOf(input.runsDir, runId, MEMORY_TIDY_STEP_IDS.peg),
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
  const topicStoreFile = nonEmpty(input.topicStoreFile, 'topicStoreFile');
  const indexFile = nonEmpty(input.indexFile, 'indexFile');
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
    ]),
  });
}
