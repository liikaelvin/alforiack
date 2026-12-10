/**
 * core/charter/memory-maintain.ts —— 〔B2〕**`charter.memory-maintain` 章程：周期合并 → 期待链过期**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md`：
 * - §五 试点表逐字：「`charter.memory-maintain` | 周期合并 → 期待链过期 → 补账 | tick/启动后」；
 * - §十 B2：「tidy／maintain 章程（…；合并/过期）」「步骤写死」「复用现有 merge／forget 函数」；
 * - §三.5：失败处理**写在章程里**，调度器只执行。
 *
 * ## 它是什么
 * 一张写死的**两步表**：
 * 1. `merge.periods`（能力 `memory.merge.periods`）：`adapters/merge-wire.ts:mergePreviousPeriods`
 *    ——「上一日／周／月／年」逐层合到没得合（**补账就在这一步里**：进程停过几天几周，回来第一拍
 *    把断档里所有未合的源块逐组补成粗块；该函数文件头第 4 条逐字写着「补账」）。
 * 2. `chain.expire`（能力 `memory.chain.expire`）：`adapters/expectation-chain-wire.ts:expireChainsInStore`
 *    ——R8「链 30 天无活动 ⇒ 整条链废弃」（阈值来自参数件，代码里零阈值）。
 *
 * ## 失败处理为什么两步不一样（写死在章程，不是运行时选）
 * - `merge.periods`：`retry`×2。合并会往块链**追加粗块**，丢一次就是丢一段时间跨度的账；
 *   `mergeBlocks` 自身幂等（同粗段已有块 ⇒ `already-merged`，不重复追加），重试安全；用尽 ⇒ `blocked` 停下让人看见。
 * - `chain.expire`：`skip-batch`。过期只是「不再期待的链标废弃」，晚一批无因果损失；
 *   失败 ⇒ 记 `skipped` 行、整轮停下（`skipped-batch`），**等下一批一起再试**，不阻塞别的事。
 *
 * 两种策略同时出现在这一本小章程里，就是「失败处理在章程、不在调度器」的现场证据
 * （调度器只执行 `onError.action`，见 `scheduler.ts:run`）。
 *
 * ## 本件不做什么
 * 不注册能力、不读盘、不写盘、不取时钟（`now` 由触发方给）、不判断「该不该合并／过期」。
 * 也不加「补账」这一步：补账是 `mergePreviousPeriods` 的内部行为，另立一步会是第二套算法。
 */

import { join } from 'node:path';

import { assertRunId } from './ledger.js';

/** 章程 id（调度器按它取章程；换名字要连台账一起换，故留常量）。 */
export const MEMORY_MAINTAIN_CHARTER_ID = 'charter.memory-maintain';

/** 章程版本（步骤表形状变化才动）。 */
export const MEMORY_MAINTAIN_CHARTER_VERSION = 1;

/** 两步的能力名（章程只写能力名，不写模块名）。 */
export const MEMORY_MAINTAIN_CAPABILITIES = Object.freeze({
  merge: 'memory.merge.periods',
  expire: 'memory.chain.expire',
} as const);

/** 两步的步骤 id（台账 `steps.jsonl` 里逐字出现；幂等判据也按它认）。 */
export const MEMORY_MAINTAIN_STEP_IDS = Object.freeze({
  merge: 'merge.periods',
  expire: 'chain.expire',
} as const);

/**
 * 写死的失败处理（**两步不同**；导出常量只为自检能逐字比对，不是给运行时改的开关）。
 * - 合并：`retry`×2（合并幂等；丢粗块不行）⇒ 用尽后 `blocked`；
 * - 过期：`skip-batch`（晚一批无因果损失）⇒ 失败即整轮停下等下一批，`skipped-batch`。
 */
export const MEMORY_MAINTAIN_ON_ERROR = Object.freeze({
  merge: Object.freeze({ action: 'retry' as const, maxAttempts: 2, backoffMs: 0 }),
  expire: Object.freeze({ action: 'skip-batch' as const }),
});

/** 一份章程实例要的入参（`runId` 与路径都由触发方给死）。 */
export interface MemoryMaintainCharterInput {
  /** 这一轮的 run id（要当台账目录名：`[A-Za-z0-9._-]`，不含 `..`）。 */
  readonly runId: string;
  /** run 台账根目录（产品：`app/runtime/charter-runs`；自检：`_tmp/**`）。 */
  readonly runsDir: string;
  /** 这一拍的逻辑时刻（epoch **秒**；`mergePreviousPeriods` 与链过期都用它，不读系统钟）。 */
  readonly nowEpochSeconds: number;
  /** 块链落点（`topic-store.json`；合并会往链尾追加粗块，原块一字不动）。 */
  readonly topicStoreFile: string;
  /** 期待链落点（`expectation-chains.json`）。 */
  readonly chainFile: string;
  /** 数值件落点（`app/data/belief-params.json`；`expiryDays` 的唯一出处）。 */
  readonly paramsFile: string;
}

/** 一份章程实例用到的全部文件。 */
export interface MemoryMaintainFiles {
  readonly mergeOutput: string;
  readonly expireOutput: string;
}

/** 抛（`function` 声明：`never` 返回能让 TS 在 `if (!x) fail(...)` 之后正确收窄）。 */
function fail(message: string): never {
  throw new Error(`[charter.memory-maintain] ${message}`);
}

const nonEmpty = (value: unknown, where: string): string => {
  if (typeof value !== 'string' || value.trim() === '') fail(`${where} 须为非空字符串（拿到 ${JSON.stringify(value)}）`);
  return value;
};

const integerOf = (value: unknown, where: string): number => {
  if (typeof value !== 'number' || !Number.isInteger(value)) fail(`${where} 须为整数（拿到 ${JSON.stringify(value)}）`);
  return value;
};

/** 本步产出封套的落点（`<runsDir>/<runId>/outputs/<stepId>.json`）。 */
export function memoryMaintainOutputFileOf(runsDir: string, runId: string, stepId: string): string {
  return join(runsDir, assertRunId(runId), 'outputs', `${nonEmpty(stepId, 'stepId')}.json`);
}

/** 算一份章程实例要用的全部文件（**纯函数**；路径一律在这里定死）。 */
export function memoryMaintainFilesOf(input: MemoryMaintainCharterInput): MemoryMaintainFiles {
  const runId = assertRunId(input.runId);
  nonEmpty(input.runsDir, 'runsDir');
  nonEmpty(input.topicStoreFile, 'topicStoreFile');
  nonEmpty(input.chainFile, 'chainFile');
  nonEmpty(input.paramsFile, 'paramsFile');
  integerOf(input.nowEpochSeconds, 'nowEpochSeconds');
  return Object.freeze({
    mergeOutput: memoryMaintainOutputFileOf(input.runsDir, runId, MEMORY_MAINTAIN_STEP_IDS.merge),
    expireOutput: memoryMaintainOutputFileOf(input.runsDir, runId, MEMORY_MAINTAIN_STEP_IDS.expire),
  });
}

/**
 * **造一本 `charter.memory-maintain` 章程实例**（纯函数：只造形状，不校验、不读盘）。
 * 交给 `scheduler.registerCharter(raw)` 统一校验（口径在 `contract.ts`，本件不做第二套）。
 */
export function memoryMaintainCharterOf(input: MemoryMaintainCharterInput): unknown {
  const files = memoryMaintainFilesOf(input);
  const nowEpochSeconds = integerOf(input.nowEpochSeconds, 'nowEpochSeconds');
  const topicStoreFile = nonEmpty(input.topicStoreFile, 'topicStoreFile');
  const chainFile = nonEmpty(input.chainFile, 'chainFile');
  const paramsFile = nonEmpty(input.paramsFile, 'paramsFile');
  return Object.freeze({
    id: MEMORY_MAINTAIN_CHARTER_ID,
    version: MEMORY_MAINTAIN_CHARTER_VERSION,
    steps: Object.freeze([
      Object.freeze({
        id: MEMORY_MAINTAIN_STEP_IDS.merge,
        capability: MEMORY_MAINTAIN_CAPABILITIES.merge,
        params: Object.freeze({
          nowEpochSeconds,
          topicStoreFile,
          outputFile: files.mergeOutput,
        }),
        inputs: Object.freeze([topicStoreFile]),
        outputs: Object.freeze([files.mergeOutput, topicStoreFile]),
        onError: Object.freeze({ ...MEMORY_MAINTAIN_ON_ERROR.merge }),
      }),
      Object.freeze({
        id: MEMORY_MAINTAIN_STEP_IDS.expire,
        capability: MEMORY_MAINTAIN_CAPABILITIES.expire,
        params: Object.freeze({
          nowEpochSeconds,
          atEpochSeconds: nowEpochSeconds,
          chainFile,
          paramsFile,
          outputFile: files.expireOutput,
          prev: files.mergeOutput,
        }),
        inputs: Object.freeze([chainFile, paramsFile]),
        outputs: Object.freeze([files.expireOutput, chainFile]),
        onError: Object.freeze({ ...MEMORY_MAINTAIN_ON_ERROR.expire }),
      }),
    ]),
  });
}
