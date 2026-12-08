/**
 * core/charter/memory-belief.ts —— 〔B5b〕**`charter.memory-belief` 章程：信念汇总（信念 → 结账）**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` **§十一（修订口径，权威）**：
 * - §11.1 三条独立链的第四行：「**信念** | 继承：挂桩产物（peg/ref/索引）＋期待链（id/状态/段点 refs）；
 *   回源：块原文/tokens、索引情绪/标记/次数、链的段点细节 | 信念库 | `beliefs` | 挂桩与期待都完成 ＋ 代码门开」；
 * - §11.3 继承规则（噪声不平方）：「信念 | 只继承 peg/ref、链 id/状态、索引读数 | 必须回源 块原文/tokens、
 *   索引情绪/标记/次数、链段点细节 | **绝不继承 其它链的解释／理由**」；
 * - §11.4 B5b：「新建 `memory-belief.ts`：调 belief-wire，继承 peg/ref/索引＋期待链 id/状态/段点 refs，
 *   回源读块细节；产出 beliefs 并结账闭合链」。
 *
 * ## 它是什么（三句话）
 * 1. **一张写死的两步表**：`belief.round`（组材料 → 代码门 → 逐桩一次模型 → 落信念库）
 *    → `chain.settle`（闭合链随信念产出结账）。顺序、读哪些文件、写哪些文件、失败怎么办全在本件里固定。
 * 2. **本件零 I/O**：只造 `CharterDefinition`（`unknown`）＋ 一份**纯函数**的继承清单
 *    （`beliefInheritanceOf`）。真正的读盘／调模型／落库在 `adapters/charter-memory-tidy-wire.ts` 的
 *    belief handler，算法全部复用 `adapters/belief-wire.ts:runBeliefRound`（门／材料／替换留痕都在那儿），
 *    **没有第二套信念算法**。
 * 3. **继承只继承无损事实**：`beliefInheritanceOf` 的入参类型里**根本没有** `event`／`why` 这类解释性字段
 *    （见 {@link MemoryBeliefChainInheritance}）——想继承「这条链为什么判成这样」在类型上就写不出来；
 *    细节（原文／tokens／情绪／标记／次数／段点引到的原文）由 `runBeliefRound` 回源块链与索引读。
 *
 * ## 两步各自钉死的事
 * | 步 | 能力 | 读 | 写 | 失败处理 |
 * |---|---|---|---|---|
 * | `belief.round` | `memory.belief.round` | 索引、块链、链文件、信念库、参数件 | 信念库 ＋ 读数行 ＋ 封套 | `retry`×2 |
 * | `chain.settle` | `memory.chain.settle` | 链文件、信念封套 | 链文件（结账）＋ 封套 | `retry`×2 |
 *
 * 两步都是 `retry`×2：`runBeliefRound` 的代码门自带幂等（备忘已前进 ⇒ `possible:[]`、一次模型都不调、
 * 一个字节都不写），`settleClosedChains` 跳过 `settledAt !== null` 的链 ⇒ 重试不会重复写。
 *
 * ## 谁保证「挂桩与期待都完成」才跑本件
 * 不是本件（章程里没有「看情况」）：入队顺序由 `adapters/charter-runtime.ts` 的
 * `enqueueTidyRound` 钉死——挂桩链与期待链**各自独立入队**，两条都到终态后才入队本件；
 * 直跑路径（`runMemoryTidyThreeChains`）同样按「挂桩 → 期待 → 信念」的顺序串行。
 *
 * ## 本件不做什么
 * 不注册能力、不读盘、不写盘、不取时钟、不调模型、不判断「哪个桩够格产生信念」（代码门在
 * `core/memory/belief.ts:beliefGateOf`，本件不复制）；不写期待链（结账走 `expectation-chain.ts:settleChainOf`）。
 */

import { join } from 'node:path';

import { assertRunId } from './ledger.js';

/** 章程 id（调度器按它取章程；换名字要连台账一起换，故留常量）。 */
export const MEMORY_BELIEF_CHARTER_ID = 'charter.memory-belief';

/** 章程版本（契约版本仍在 `contract.ts:SUPPORTED_CHARTER_VERSIONS`；本件不动契约）。 */
export const MEMORY_BELIEF_CHARTER_VERSION = 1;

/** 两步的能力名（章程只写能力名，不写模块名）。 */
export const MEMORY_BELIEF_CAPABILITIES = Object.freeze({
  round: 'memory.belief.round',
  settle: 'memory.chain.settle',
} as const);

/** 两步的步骤 id（台账 `steps.jsonl` 里逐字出现）。 */
export const MEMORY_BELIEF_STEP_IDS = Object.freeze({
  round: 'belief.round',
  settle: 'chain.settle',
} as const);

/** 写死的失败处理：两步同一条（`retry`×2 ⇒ 用尽后这一轮停在 `blocked`）。 */
export const MEMORY_BELIEF_ON_ERROR = Object.freeze({
  action: 'retry' as const,
  maxAttempts: 2,
  backoffMs: 0,
});

/** 一份章程实例要的入参（`runId` 与路径都由触发方给死）。 */
export interface MemoryBeliefCharterInput {
  /** 这一轮的 run id（要当台账目录名：`[A-Za-z0-9._-]`，不含 `..`）。 */
  readonly runId: string;
  /** run 台账根目录（产品：`app/runtime/charter-runs`；自检：`_tmp/**`）。 */
  readonly runsDir: string;
  /** 本回合时刻（epoch **秒**；信念与结账的时刻，不读系统钟）。 */
  readonly atEpochSeconds: number;
  /** 本回合的模型截止时刻（epoch **秒**；端口执行它，本件只当数据传）。 */
  readonly deadlineEpochSeconds: number;
  /** 可变索引落点（挂桩产物就在这里：`entries[].pegs` ＋ 情绪／标记／次数）。 */
  readonly indexFile: string;
  /** 块链落点（**回源**：条目原文／tokens 从这里读）。 */
  readonly topicStoreFile: string;
  /** 期待链落点（继承 id／状态／段点 refs；段点细节回源块原文）。 */
  readonly chainFile: string;
  /** 信念库落点（`beliefs.json`）。 */
  readonly beliefStoreFile: string;
  /** 数值件落点（`app/data/belief-params.json`；门／材料的上限都在这件数据里）。 */
  readonly paramsFile: string;
  /** 信念读数追加文件（`readings/beliefs.jsonl`；缺省由 wire 给产品路径）。 */
  readonly readingsFile: string;
  /** 断面落点（成长写回基线用；缺省 `app/runtime/snapshot.json`）。 */
  readonly snapshotFile?: string;
  /** 档案身份标记（隔离闸用；缺省 `state/archive-layout.json`）。 */
  readonly archiveLayoutFile?: string;
}

/** 一份章程实例用到的全部文件（`inputs`／`outputs` 的唯一出处）。 */
export interface MemoryBeliefFiles {
  readonly roundOutput: string;
  readonly settleOutput: string;
}

/* ── 继承清单（纯函数；类型里没有解释性字段）────────────────────────────── */

/** 继承来的一个桩（挂桩产物里的无损部分：桩名 ＋ 它挂到的条目 ref）。 */
export interface MemoryBeliefPegInheritance {
  readonly peg: string;
  readonly refs: readonly string[];
}

/**
 * 继承来的期待链事实：**只有 id／状态／段点数／段点引到的条目 ref**。
 * 没有 `event`、没有 `why`、没有段点原文——那些是「链的解释」，必须回源（§11.3「绝不继承」）。
 */
export interface MemoryBeliefChainInheritance {
  readonly id: string;
  readonly status: string;
  readonly points: number;
  readonly pointRefs: readonly string[];
}

/** 一份继承清单（写进 belief 封套，作为「继承了什么」的落盘证据）。 */
export interface MemoryBeliefInheritance {
  readonly pegs: readonly MemoryBeliefPegInheritance[];
  readonly chains: readonly MemoryBeliefChainInheritance[];
  /** 只继承的无损项（逐条人话；读数用）。 */
  readonly inherited: readonly string[];
  /** 必须回源的（逐条人话；读数用）。 */
  readonly mustReadSource: readonly string[];
  /** 绝不继承的（逐条人话；读数用）。 */
  readonly neverInherit: readonly string[];
}

/** 继承清单里「只继承」的部分（逐条写死；不是配置）。 */
const INHERITED_FACTS: readonly string[] = Object.freeze([
  '挂桩产物：索引里的 peg → 条目 ref（定位用）',
  '期待链：id／状态／段点引到的条目 ref（定位用）',
  '索引读数：情绪／主动标记／被回忆次数',
]);

/** 继承清单里「必须回源」的部分（逐条写死；不是配置）。 */
const MUST_READ_SOURCE: readonly string[] = Object.freeze([
  '块原文与 tokens（按 ref 回块链读）',
  '链段点的细节（段点引到的原文按 ref 回块链读）',
  '索引情绪／主动标记／被回忆次数的原值（按 ref 回索引读）',
]);

/** 继承清单里「绝不继承」的部分（逐条写死；不是配置）。 */
const NEVER_INHERIT: readonly string[] = Object.freeze([
  '期待链的解释（段点 event 文案、闭合理由 why）',
  '整理挂桩／抄写的解释性文字',
  '别的链的推理过程或建议',
]);

/**
 * **继承清单**（纯函数）：把挂桩产物（peg → refs）与期待链（id／状态／段点数／段点 refs）折成清单。
 *
 * 入参类型**只声明无损字段**：`{id, status, points:[{entryRefs}]}`。
 * 于是「把链的 `event` 文案继承进信念」在编译期就写不出来（不是靠调用方自觉）。
 */
export function beliefInheritanceOf(input: {
  readonly pegs: readonly { readonly peg: string; readonly refs: readonly string[] }[];
  readonly chains: readonly {
    readonly id: string;
    readonly status: string;
    readonly points: readonly { readonly entryRefs: readonly string[] }[];
  }[];
}): MemoryBeliefInheritance {
  if (!Array.isArray(input.pegs)) fail(`继承清单的 pegs 须为数组（拿到 ${JSON.stringify(input.pegs)}）`);
  if (!Array.isArray(input.chains)) fail(`继承清单的 chains 须为数组（拿到 ${JSON.stringify(input.chains)}）`);
  const pegs = input.pegs.map((node, position) => {
    if (node === null || typeof node !== 'object' || typeof node.peg !== 'string' || node.peg.trim() === '') {
      fail(`继承清单的 pegs[${position}] 缺桩名（拿到 ${JSON.stringify(node)}）`);
    }
    if (!Array.isArray(node.refs)) fail(`继承清单的 pegs[${position}].refs 须为数组`);
    return Object.freeze({
      peg: node.peg,
      refs: Object.freeze((node.refs as unknown[]).map((ref, index) => {
        if (typeof ref !== 'string' || ref.trim() === '') fail(`继承清单的 pegs[${position}].refs[${index}] 须为非空串`);
        return ref;
      })) as readonly string[],
    });
  });
  const chains = input.chains.map((chain, position) => {
    if (chain === null || typeof chain !== 'object' || typeof chain.id !== 'string' || chain.id.trim() === '') {
      fail(`继承清单的 chains[${position}] 缺链 id（拿到 ${JSON.stringify(chain)}）`);
    }
    if (typeof chain.status !== 'string' || chain.status.trim() === '') {
      fail(`继承清单的 chains[${position}] 缺状态（拿到 ${JSON.stringify(chain.status)}）`);
    }
    if (!Array.isArray(chain.points)) fail(`继承清单的 chains[${position}].points 须为数组`);
    const refs = new Set<string>();
    for (const point of chain.points) {
      if (point === null || typeof point !== 'object' || !Array.isArray(point.entryRefs)) {
        fail(`继承清单的 chains[${position}] 里有段点缺 entryRefs（拿到 ${JSON.stringify(point)}）`);
      }
      for (const ref of point.entryRefs) {
        if (typeof ref !== 'string' || ref.trim() === '') fail(`继承清单的 chains[${position}] 里有空 ref`);
        refs.add(ref);
      }
    }
    return Object.freeze({
      id: chain.id,
      status: chain.status,
      points: chain.points.length,
      pointRefs: Object.freeze([...refs].sort()) as readonly string[],
    });
  });
  return Object.freeze({
    pegs: Object.freeze(pegs) as readonly MemoryBeliefPegInheritance[],
    chains: Object.freeze(chains) as readonly MemoryBeliefChainInheritance[],
    inherited: INHERITED_FACTS,
    mustReadSource: MUST_READ_SOURCE,
    neverInherit: NEVER_INHERIT,
  });
}

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter.memory-belief] ${message}`);
}

const nonEmpty = (value: unknown, where: string): string => {
  if (typeof value !== 'string' || value.trim() === '') fail(`${where} 须为非空字符串（拿到 ${JSON.stringify(value)}）`);
  return value;
};

const integerOf = (value: unknown, where: string): number => {
  if (typeof value !== 'number' || !Number.isInteger(value)) fail(`${where} 须为整数（拿到 ${JSON.stringify(value)}）`);
  return value;
};

/** 本步产出封套的落点（`<runsDir>/<runId>/outputs/<stepId>.json`；三本章程各自算，互不依赖）。 */
export function memoryBeliefOutputFileOf(runsDir: string, runId: string, stepId: string): string {
  return join(runsDir, assertRunId(runId), 'outputs', `${nonEmpty(stepId, 'stepId')}.json`);
}

/** 算一份章程实例要用的全部文件（**纯函数**；路径在这里定死，运行时不再拼）。 */
export function memoryBeliefFilesOf(input: MemoryBeliefCharterInput): MemoryBeliefFiles {
  const runId = assertRunId(input.runId);
  nonEmpty(input.runsDir, 'runsDir');
  nonEmpty(input.indexFile, 'indexFile');
  nonEmpty(input.topicStoreFile, 'topicStoreFile');
  nonEmpty(input.chainFile, 'chainFile');
  nonEmpty(input.beliefStoreFile, 'beliefStoreFile');
  nonEmpty(input.paramsFile, 'paramsFile');
  nonEmpty(input.readingsFile, 'readingsFile');
  integerOf(input.atEpochSeconds, 'atEpochSeconds');
  integerOf(input.deadlineEpochSeconds, 'deadlineEpochSeconds');
  return Object.freeze({
    roundOutput: memoryBeliefOutputFileOf(input.runsDir, runId, MEMORY_BELIEF_STEP_IDS.round),
    settleOutput: memoryBeliefOutputFileOf(input.runsDir, runId, MEMORY_BELIEF_STEP_IDS.settle),
  });
}

/**
 * **造一本 `charter.memory-belief` 章程实例**（纯函数：只造形状，不校验、不读盘）。
 * 交给 `scheduler.registerCharter(raw)` 统一校验（口径在 `contract.ts`，本件不做第二套）。
 */
export function memoryBeliefCharterOf(input: MemoryBeliefCharterInput): unknown {
  const files = memoryBeliefFilesOf(input);
  const onError = Object.freeze({ ...MEMORY_BELIEF_ON_ERROR });
  const atEpochSeconds = integerOf(input.atEpochSeconds, 'atEpochSeconds');
  const deadlineEpochSeconds = integerOf(input.deadlineEpochSeconds, 'deadlineEpochSeconds');
  const indexFile = nonEmpty(input.indexFile, 'indexFile');
  const topicStoreFile = nonEmpty(input.topicStoreFile, 'topicStoreFile');
  const chainFile = nonEmpty(input.chainFile, 'chainFile');
  const beliefStoreFile = nonEmpty(input.beliefStoreFile, 'beliefStoreFile');
  const paramsFile = nonEmpty(input.paramsFile, 'paramsFile');
  const readingsFile = nonEmpty(input.readingsFile, 'readingsFile');
  return Object.freeze({
    id: MEMORY_BELIEF_CHARTER_ID,
    version: MEMORY_BELIEF_CHARTER_VERSION,
    steps: Object.freeze([
      Object.freeze({
        id: MEMORY_BELIEF_STEP_IDS.round,
        capability: MEMORY_BELIEF_CAPABILITIES.round,
        params: Object.freeze({
          atEpochSeconds,
          deadlineEpochSeconds,
          indexFile,
          topicStoreFile,
          chainFile,
          beliefStoreFile,
          paramsFile,
          readingsFile,
          outputFile: files.roundOutput,
        }),
        inputs: Object.freeze([indexFile, topicStoreFile, chainFile, beliefStoreFile, paramsFile]),
        outputs: Object.freeze([files.roundOutput, beliefStoreFile, readingsFile]),
        onError,
      }),
      Object.freeze({
        id: MEMORY_BELIEF_STEP_IDS.settle,
        capability: MEMORY_BELIEF_CAPABILITIES.settle,
        params: Object.freeze({
          atEpochSeconds,
          beliefFile: files.roundOutput,
          chainFile,
          paramsFile,
          outputFile: files.settleOutput,
          prev: files.roundOutput,
        }),
        inputs: Object.freeze([chainFile, files.roundOutput]),
        outputs: Object.freeze([files.settleOutput, chainFile]),
        onError,
      }),
    ]),
  });
}
