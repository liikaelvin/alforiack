/**
 * adapters/creed-induction-wire-run.ts —— 信念链编排：读库／参数 → 逐桩五段 → 升核心 → 成长 → 回写 → 落库 → 读数。
 */

import { emptyCreedPool, type CreedPool } from '../core/memory/creed-store.js';
import { buildFaceTable } from '../core/memory/creed-face.js';
import { loadTidyPegTable, type TidyStore } from '../core/memory/topic-agent.js';
import { loadCreedConfig, loadCreedPrompt, loadOmenConfig, type CreedConfig } from './creed-config.js';
import { appendReading } from './creed-induction-wire-store.js';
import { runPegChain } from './creed-induction-wire-chain.js';
import { promoteStageOf } from './creed-induction-wire-promote.js';
import { growthStageOf } from './creed-induction-wire-growth.js';
import { affectionStageOf, axesStageOf, persistStageOf, type AffectionStageOutcome, type AxesStageOutcome } from './creed-induction-wire-writeback.js';
import { readTopicStore, TOPIC_STORE_FILE } from './topic-store-file.js';
import {
  CREED_INDUCTION_READINGS_FILE,
  type CreedInductionInput,
  type CreedInductionReading,
  type CreedStepReading,
} from './creed-induction-wire-types.js';
import type { CreedRunState } from './creed-induction-wire-state.js';

/** 本域统一报错前缀（原文逐字）。 */
function fail(message: string): never {
  throw new Error(`[creed-induction] ${message}`);
}

/** 读库与参数、备好累计状态（入参三项检查在 `runCreedInduction` 里，先做）。 */
function creedRunStateOf(input: CreedInductionInput): CreedRunState {
  const readingsFile = input.readingsFile ?? CREED_INDUCTION_READINGS_FILE;
  const storeFile = input.storeFile ?? TOPIC_STORE_FILE;
  const config: CreedConfig = loadCreedConfig(input.configFile);
  const omenConfig = loadOmenConfig(input.omenFile);
  const recommendPrompt = loadCreedPrompt('recommend', config);
  const electPrompt = loadCreedPrompt('elect', config);
  const pegTable = loadTidyPegTable();
  const faceTable = buildFaceTable(pegTable.faces);

  const read = readTopicStore(storeFile, pegTable);
  const store: TidyStore = read.store;
  const steps: CreedStepReading[] = [];
  const standing: CreedInductionReading['standing'][number][] = [];
  const guesses: CreedInductionReading['guesses'][number][] = [];
  const push = (step: CreedStepReading['step'], peg: string | null, result: string, numbers: Record<string, unknown> = {}): void => {
    const row = Object.freeze({ step, peg, result, numbers: Object.freeze(numbers) }) as CreedStepReading;
    steps.push(row);
    appendReading(Object.freeze({ at: input.now, step, peg, result, numbers }), readingsFile);
  };

  const candidates = input.pegIds === undefined
    ? store.pegs.map((node) => node.peg)
    : [...input.pegIds];
  const pool: CreedPool = (store as TidyStore & { readonly creeds?: CreedPool }).creeds ?? emptyCreedPool();
  return {
    input,
    readingsFile,
    storeFile,
    config,
    omenConfig,
    recommendPrompt,
    electPrompt,
    pegTable,
    faceTable,
    store,
    pool,
    poolChanged: false,
    steps,
    standing,
    guesses,
    candidates,
    growth: [],
    now: input.now,
    push,
  };
}

/** 组装对外读数（同一份已追加到读数文件）。 */
function readingOf(
  state: CreedRunState,
  parts: {
    readonly wrote: boolean;
    readonly promotedNew: readonly string[];
    readonly affection: AffectionStageOutcome;
    readonly axes: AxesStageOutcome;
  },
): CreedInductionReading {
  const { affection, axes } = parts;
  return Object.freeze({
    called: state.candidates.length > 0,
    wrote: parts.wrote,
    steps: Object.freeze(state.steps),
    standing: Object.freeze(state.standing),
    guesses: Object.freeze(state.guesses),
    promotedNew: Object.freeze(parts.promotedNew),
    growth: Object.freeze(state.growth),
    affectionRecompute: affection.affectionRecompute,
    affectionDelta: affection.affectionDelta,
    affectionWrite: affection.affectionWrite,
    // 〔R109〕13 轴：读数 ＋ 回写面（`axesWrite === null` ⇒ 这一轮一格不写轴）。
    axesRecompute: axes.axesRecompute,
    axesDelta: axes.axesDelta,
    axesWrite: axes.axesWrite,
    readingsFile: state.readingsFile,
  });
}

/**
 * **跑一次信念链**（征兆 → 推荐 → 选举 → 立住 → 升核心 → 成长）。
 *
 * @throws 读库／参数件／桩表坏 —— 抛（读都读不到就谈不上接线）
 * @returns 逐步骤读数 ＋ 立住／落选／升核心／成长／底色重算的结构化读数（同时已追加到读数文件）
 */
export async function runCreedInduction(input: CreedInductionInput): Promise<CreedInductionReading> {
  if (input === null || typeof input !== 'object') fail(`runCreedInduction 入参须为对象：${JSON.stringify(input)}`);
  if (typeof input.now !== 'number' || !Number.isFinite(input.now)) fail(`runCreedInduction.now 须为有限数：${JSON.stringify(input.now)}`);
  if (typeof input.askModel !== 'function') fail('缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）');
  const state = creedRunStateOf(input);
  for (const peg of state.candidates) await runPegChain(state, peg);
  // ⑤ 升核心〔R61b〕：**面内选举**（12 面各 1 条，同面够格者按 supports−counters → counters → since 比较取胜者）；
  const { promotion, coreBefore, promotedNew } = promoteStageOf(state);
  // ⑥ 成长：核心集里**还没有 affectionPush** 的那几条各跑一次（＝「升核心那一刻跑一次成长」）
  await growthStageOf(state, promotion.core.creedIds);
  const affection = affectionStageOf(state, coreBefore, promotion);
  const axes = axesStageOf(state, coreBefore, promotion);
  const wrote = persistStageOf(state, promotion, promotedNew);
  return readingOf(state, { wrote, promotedNew, affection, axes });
}
