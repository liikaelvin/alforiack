/**
 * adapters/charter-runtime-journal.ts —— 台账 `params.job` 的形状：内建章程的 kind／版本表、入账副本、从台账把活造回来
 *
 * 只做「活 ⇄ 台账 JSON」的翻译：入队写 `state.json` 用 `journalSpecOf`／`roundSpecOf`，
 * 断电续跑用 `charterRuntimeJobFromJournal`（带 `params.job`）／`resumeJobFromLedgerState`（直跑路径）。
 */

import { join } from 'node:path';

import { readCharterOutput, runDirOf } from '../core/charter/index.js';
import type { CharterIo, RunState } from '../core/charter/index.js';
import { MEMORY_MAINTAIN_CHARTER_ID, MEMORY_MAINTAIN_CHARTER_VERSION } from '../core/charter/memory-maintain.js';
import { MEMORY_BELIEF_CHARTER_ID, MEMORY_BELIEF_CHARTER_VERSION } from '../core/charter/memory-belief.js';
import { MEMORY_EXPECTATION_CHARTER_ID, MEMORY_EXPECTATION_CHARTER_VERSION } from '../core/charter/memory-expectation.js';
import { MEMORY_TIDY_CHARTER_ID, MEMORY_TIDY_CHARTER_VERSION, MEMORY_TIDY_STEP_IDS } from '../core/charter/memory-tidy.js';
import type { MemoryTidyPegNode } from '../core/charter/memory-tidy.js';
import { MEMORY_WRITE_CHARTER_ID, MEMORY_WRITE_CHARTER_VERSION } from '../core/charter/memory-write.js';
import type {
  CharterRuntimeBeliefJob,
  CharterRuntimeCustomJob,
  CharterRuntimeExpectationJob,
  CharterRuntimeJob,
  CharterRuntimeMaintainJob,
  CharterRuntimeTidyJob,
  CharterRuntimeTidyRoundInput,
  CharterRuntimeWriteJob,
} from './charter-runtime-jobs.js';
import { isFiniteNumber, isPlainObject } from './charter-runtime-shared.js';

const KIND_OF_CHARTER: Readonly<Record<Exclude<CharterRuntimeJob['kind'], 'custom'>, string>> = Object.freeze({
  'memory-write': MEMORY_WRITE_CHARTER_ID,
  'memory-tidy': MEMORY_TIDY_CHARTER_ID,
  'memory-expectation': MEMORY_EXPECTATION_CHARTER_ID,
  'memory-belief': MEMORY_BELIEF_CHARTER_ID,
  'memory-maintain': MEMORY_MAINTAIN_CHARTER_ID,
});

/** 章程 id → 活的 kind（`custom` 不在内建表里 ⇒ `null`：它的版本随活落盘）。 */
const KIND_OF_CHARTER_ID: Readonly<Record<string, Exclude<CharterRuntimeJob['kind'], 'custom'>>> = Object.freeze(
  Object.fromEntries(Object.entries(KIND_OF_CHARTER).map(([kind, charterId]) => [
    charterId,
    kind as Exclude<CharterRuntimeJob['kind'], 'custom'>,
  ])) as Record<string, Exclude<CharterRuntimeJob['kind'], 'custom'>>,
);

/** 认得的 `kind`（`custom` 是换件入口，不是内建章程）。 */
export const KNOWN_KINDS: readonly CharterRuntimeJob['kind'][] = Object.freeze([
  'memory-write', 'memory-tidy', 'memory-expectation', 'memory-belief', 'memory-maintain', 'custom',
] as CharterRuntimeJob['kind'][]);

/**
 * 〔B5c．N-1〕内建章程各自的 `version`（**章程模块自己导出的那个常量**，本件不另写一份数）。
 * 入队即写台账要用它写 `state.json:charterVersion`：写错的话续跑会被调度器判「版本变了」而拒跑。
 */
const CHARTER_VERSION_OF_KIND: Readonly<Record<Exclude<CharterRuntimeJob['kind'], 'custom'>, number>> = Object.freeze({
  'memory-write': MEMORY_WRITE_CHARTER_VERSION,
  'memory-tidy': MEMORY_TIDY_CHARTER_VERSION,
  'memory-expectation': MEMORY_EXPECTATION_CHARTER_VERSION,
  'memory-belief': MEMORY_BELIEF_CHARTER_VERSION,
  'memory-maintain': MEMORY_MAINTAIN_CHARTER_VERSION,
});

/** 一件活用哪本内建章程（`custom` ⇒ 用它自己带的那本）。 */
export const charterIdOf = (job: CharterRuntimeJob): string =>
  (job.kind === 'custom' ? job.charter.id : KIND_OF_CHARTER[job.kind]);

/**
 * 〔B6·YEL-6〕**章程 id → 代码里的当前版本**（续跑扫台账时用来认「旧版本台账」）。
 * 表里只放内建章程；`custom` 没有代码侧的版本可对（它的版本随 `job.charter` 一起落盘）。
 */
const CHARTER_VERSION_OF_ID: Readonly<Record<string, number>> = Object.freeze({
  [MEMORY_WRITE_CHARTER_ID]: MEMORY_WRITE_CHARTER_VERSION,
  [MEMORY_TIDY_CHARTER_ID]: MEMORY_TIDY_CHARTER_VERSION,
  [MEMORY_EXPECTATION_CHARTER_ID]: MEMORY_EXPECTATION_CHARTER_VERSION,
  [MEMORY_BELIEF_CHARTER_ID]: MEMORY_BELIEF_CHARTER_VERSION,
  [MEMORY_MAINTAIN_CHARTER_ID]: MEMORY_MAINTAIN_CHARTER_VERSION,
});

/** 一件活用哪一本章程的版本号（`custom` ⇒ 它自带的那本；内建 ⇒ 章程模块导出的常量）。 */
export const charterVersionOf = (job: CharterRuntimeJob): number =>
  (job.kind === 'custom' ? job.charter.version : CHARTER_VERSION_OF_KIND[job.kind]);

export { KIND_OF_CHARTER_ID, CHARTER_VERSION_OF_ID };

/** `params.job` 的一份 JSON 副本（台账是 JSON 文件 ⇒ 只存可序列化的字段，不存函数／类）。 */
export function journalSpecOf(job: CharterRuntimeJob): Readonly<Record<string, unknown>> {
  return JSON.parse(JSON.stringify(job)) as Record<string, unknown>;
}

/** 一轮三条链入参的一份 JSON 副本（随三份台账各自落盘，续跑重建用）。 */
export function roundSpecOf(input: CharterRuntimeTidyRoundInput): Readonly<Record<string, unknown>> {
  return JSON.parse(JSON.stringify(input)) as Record<string, unknown>;
}

/** 台账里存过的可选文本（缺／空串 ⇒ `undefined`，与改前同一判据）。 */
function optionalTextOf(raw: Record<string, unknown>, key: string): string | undefined {
  const value = raw[key];
  return typeof value === 'string' && value !== '' ? value : undefined;
}

function writeJobFromJournal(raw: Record<string, unknown>, runId: string): CharterRuntimeWriteJob | null {
  const atEpochSeconds = raw['atEpochSeconds'];
  const recordLines = raw['recordLines'];
  if (!isFiniteNumber(atEpochSeconds) || !Array.isArray(recordLines)) return null;
  if (!recordLines.every((line) => typeof line === 'string')) return null;
  return Object.freeze({
    kind: 'memory-write' as const,
    runId,
    atEpochSeconds,
    recordLines: Object.freeze([...recordLines]) as readonly string[],
    ...(optionalTextOf(raw, 'recordsDir') === undefined ? {} : { recordsDir: optionalTextOf(raw, 'recordsDir') as string }),
    ...(optionalTextOf(raw, 'storeFile') === undefined ? {} : { storeFile: optionalTextOf(raw, 'storeFile') as string }),
    ...(optionalTextOf(raw, 'indexFile') === undefined ? {} : { indexFile: optionalTextOf(raw, 'indexFile') as string }),
  });
}

function tidyJobFromJournal(raw: Record<string, unknown>, runId: string): CharterRuntimeTidyJob | null {
  const seg = raw['seg'];
  const atEpochSeconds = raw['atEpochSeconds'];
  const pegs = raw['pegs'];
  if (typeof seg !== 'string' || !isFiniteNumber(atEpochSeconds) || !Array.isArray(pegs)) return null;
  if (!pegs.every((peg) => isPlainObject(peg) && typeof peg['peg'] === 'string')) return null;
  return Object.freeze({
    kind: 'memory-tidy' as const,
    runId,
    seg,
    atEpochSeconds,
    pegs: Object.freeze(pegs as unknown[]) as readonly MemoryTidyPegNode[],
    ...(optionalTextOf(raw, 'topicStoreFile') === undefined ? {} : { topicStoreFile: optionalTextOf(raw, 'topicStoreFile') as string }),
    ...(optionalTextOf(raw, 'indexFile') === undefined ? {} : { indexFile: optionalTextOf(raw, 'indexFile') as string }),
  });
}

function expectationJobFromJournal(raw: Record<string, unknown>, runId: string): CharterRuntimeExpectationJob | null {
  const seg = raw['seg'];
  const atEpochSeconds = raw['atEpochSeconds'];
  const deadlineEpochSeconds = raw['deadlineEpochSeconds'];
  if (typeof seg !== 'string' || !isFiniteNumber(atEpochSeconds) || !isFiniteNumber(deadlineEpochSeconds)) return null;
  return Object.freeze({
    kind: 'memory-expectation' as const,
    runId,
    seg,
    atEpochSeconds,
    deadlineEpochSeconds,
    ...(optionalTextOf(raw, 'topicStoreFile') === undefined ? {} : { topicStoreFile: optionalTextOf(raw, 'topicStoreFile') as string }),
    ...(optionalTextOf(raw, 'chainFile') === undefined ? {} : { chainFile: optionalTextOf(raw, 'chainFile') as string }),
    ...(optionalTextOf(raw, 'paramsFile') === undefined ? {} : { paramsFile: optionalTextOf(raw, 'paramsFile') as string }),
  });
}

function beliefJobFromJournal(raw: Record<string, unknown>, runId: string): CharterRuntimeBeliefJob | null {
  const atEpochSeconds = raw['atEpochSeconds'];
  const deadlineEpochSeconds = raw['deadlineEpochSeconds'];
  if (!isFiniteNumber(atEpochSeconds) || !isFiniteNumber(deadlineEpochSeconds)) return null;
  return Object.freeze({
    kind: 'memory-belief' as const,
    runId,
    atEpochSeconds,
    deadlineEpochSeconds,
    ...(optionalTextOf(raw, 'topicStoreFile') === undefined ? {} : { topicStoreFile: optionalTextOf(raw, 'topicStoreFile') as string }),
    ...(optionalTextOf(raw, 'indexFile') === undefined ? {} : { indexFile: optionalTextOf(raw, 'indexFile') as string }),
    ...(optionalTextOf(raw, 'chainFile') === undefined ? {} : { chainFile: optionalTextOf(raw, 'chainFile') as string }),
    ...(optionalTextOf(raw, 'beliefStoreFile') === undefined ? {} : { beliefStoreFile: optionalTextOf(raw, 'beliefStoreFile') as string }),
    ...(optionalTextOf(raw, 'paramsFile') === undefined ? {} : { paramsFile: optionalTextOf(raw, 'paramsFile') as string }),
    ...(optionalTextOf(raw, 'readingsFile') === undefined ? {} : { readingsFile: optionalTextOf(raw, 'readingsFile') as string }),
  });
}

function maintainJobFromJournal(raw: Record<string, unknown>, runId: string): CharterRuntimeMaintainJob | null {
  const nowEpochSeconds = raw['nowEpochSeconds'];
  if (!isFiniteNumber(nowEpochSeconds)) return null;
  return Object.freeze({
    kind: 'memory-maintain' as const,
    runId,
    nowEpochSeconds,
    ...(optionalTextOf(raw, 'topicStoreFile') === undefined ? {} : { topicStoreFile: optionalTextOf(raw, 'topicStoreFile') as string }),
    ...(optionalTextOf(raw, 'chainFile') === undefined ? {} : { chainFile: optionalTextOf(raw, 'chainFile') as string }),
    ...(optionalTextOf(raw, 'paramsFile') === undefined ? {} : { paramsFile: optionalTextOf(raw, 'paramsFile') as string }),
  });
}

function customJobFromJournal(raw: Record<string, unknown>, runId: string): CharterRuntimeCustomJob | null {
  // custom：整本定义随台账存过，原样取回（形状校验交给调度器 `registerCharter`）。
  const charter = raw['charter'];
  if (!isPlainObject(charter) || typeof charter['id'] !== 'string') return null;
  const params = raw['params'];
  if (params !== undefined && !isPlainObject(params)) return null;
  return Object.freeze({
    kind: 'custom' as const,
    runId,
    charter: charter as unknown as CharterRuntimeCustomJob['charter'],
    ...(params === undefined ? {} : { params: Object.freeze({ ...(params as Record<string, unknown>) }) }),
  });
}

/**
 * 从台账 `params.job` 把那一件活重新造出来（**校验形状**：不对 ⇒ `null`，由调用方记 `resumeSkipped`）。
 * 只认 `KNOWN_KINDS`；只还原 JSON 里存过的字段（路径／时刻／行文本／悬挂桩／参数）。
 */
export function charterRuntimeJobFromJournal(raw: unknown): CharterRuntimeJob | null {
  if (!isPlainObject(raw)) return null;
  const kind = raw['kind'];
  const runId = raw['runId'];
  if (typeof kind !== 'string' || !KNOWN_KINDS.includes(kind as CharterRuntimeJob['kind'])) return null;
  if (typeof runId !== 'string' || runId.trim() === '') return null;
  if (kind === 'memory-write') return writeJobFromJournal(raw, runId);
  if (kind === 'memory-tidy') return tidyJobFromJournal(raw, runId);
  if (kind === 'memory-expectation') return expectationJobFromJournal(raw, runId);
  if (kind === 'memory-belief') return beliefJobFromJournal(raw, runId);
  if (kind === 'memory-maintain') return maintainJobFromJournal(raw, runId);
  return customJobFromJournal(raw, runId);
}

/**
 * 〔B6〕续跑时给「还要调模型的那几步」重发的单枪预算（秒）。
 * tidy 的 `deadlineEpochSeconds` 是原始请求那一刻的墙钟预算（`ui-api.ts` 里 `Date.now()/1000 + perCallSeconds`），
 * 台账 `params` 里没存（直跑只写 `{seg, atEpochSeconds}`）、计划件里也没有 ⇒ 追不回；
 * 续跑等于**此刻**重新发模型请求，所以按「单枪预算」的上限（`ui-api.ts` 的 `Math.min(120, …)`）给 120s——
 * 这不是业务默认值，只是给重发的模型请求一个超时上限，不决定任何章程步骤。
 */
export const RESUME_LLM_BUDGET_SECONDS = 120;

/**
 * 〔B6〕从**缺 `params.job` 的直跑台账**把活重建出来（认 tidy／expectation／belief／maintain 四本；其余 ⇒ `null`）。
 * B1 的写链走常驻 runtime 的 `enqueue`，台账里带 `params.job`，用不到这里；其余几本是 `ui-api.ts`
 * 直跑（`runMemoryTidyThreeChains`／`runMemoryMaintainCharter`）写下的台账，只写自己的那几格
 * （tidy＝`{seg, atEpochSeconds}`，expectation＝`{seg, atEpochSeconds}`，belief＝`{atEpochSeconds}`，
 * maintain＝`{nowEpochSeconds}`）。这里按章程从「台账参数 ＋ 计划件」把活找回来：
 * - maintain：`nowEpochSeconds` 就在 `state.params` 里，直接重建（落点用产品缺省，与直跑调用一致）；
 * - tidy：`seg`／`atEpochSeconds` 在 `state.params` 里，`pegs` 从计划件 `outputs/tidy.plan.json` 的 body 读回；
 * - expectation／belief：参数够了就能重建；要模型的截止时刻此刻重发（见 `RESUME_LLM_BUDGET_SECONDS`）。
 * 找不回（参数缺／计划件坏）⇒ 返回 `null`，由调用方记 `resumeSkipped`（点名，不静默清、不猜）。
 */
export function resumeJobFromLedgerState(
  name: string,
  state: RunState,
  runsDir: string,
  io: CharterIo,
  now: () => number,
): CharterRuntimeJob | null {
  const params = state.params;
  if (state.charterId === MEMORY_MAINTAIN_CHARTER_ID) {
    const nowEpochSeconds = params['nowEpochSeconds'];
    if (!isFiniteNumber(nowEpochSeconds)) return null;
    return Object.freeze({ kind: 'memory-maintain' as const, runId: name, nowEpochSeconds });
  }
  if (state.charterId === MEMORY_TIDY_CHARTER_ID) {
    const seg = params['seg'];
    const atEpochSeconds = params['atEpochSeconds'];
    if (typeof seg !== 'string' || seg.trim() === '' || !isFiniteNumber(atEpochSeconds)) return null;
    const planFile = join(runDirOf(runsDir, name), 'outputs', `${MEMORY_TIDY_STEP_IDS.plan}.json`);
    let pegs: unknown = null;
    try {
      const envelope = readCharterOutput(planFile, io);
      if (envelope !== null && isPlainObject(envelope.body)) pegs = envelope.body['pegs'];
    } catch {
      return null; // 计划件坏 ⇒ 找回不了，交给调用方记 resumeSkipped（不静默、不猜）
    }
    if (!Array.isArray(pegs)
      || !pegs.every((peg) => isPlainObject(peg) && typeof peg['peg'] === 'string'
        && typeof peg['topic'] === 'string' && Array.isArray(peg['entries']))) {
      return null;
    }
    return Object.freeze({
      kind: 'memory-tidy' as const,
      runId: name,
      seg,
      atEpochSeconds,
      pegs: Object.freeze(pegs as unknown[]) as readonly MemoryTidyPegNode[],
    });
  }
  if (state.charterId === MEMORY_EXPECTATION_CHARTER_ID) {
    const seg = params['seg'];
    const atEpochSeconds = params['atEpochSeconds'];
    if (typeof seg !== 'string' || seg.trim() === '' || !isFiniteNumber(atEpochSeconds)) return null;
    return Object.freeze({
      kind: 'memory-expectation' as const,
      runId: name,
      seg,
      atEpochSeconds,
      deadlineEpochSeconds: Math.floor(now() / 1000) + RESUME_LLM_BUDGET_SECONDS,
    });
  }
  if (state.charterId === MEMORY_BELIEF_CHARTER_ID) {
    const atEpochSeconds = params['atEpochSeconds'];
    if (!isFiniteNumber(atEpochSeconds)) return null;
    return Object.freeze({
      kind: 'memory-belief' as const,
      runId: name,
      atEpochSeconds,
      deadlineEpochSeconds: Math.floor(now() / 1000) + RESUME_LLM_BUDGET_SECONDS,
    });
  }
  return null;
}


