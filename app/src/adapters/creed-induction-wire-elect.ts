/**
 * adapters/creed-induction-wire-elect.ts —— ③ 选举与 ④ 计票落库（该桩全部历史条目逐条投票；支持 > 反对且规律才立住）。
 */

import { applyElection, creedOf } from '../core/memory/creed-store.js';
import { electClaim, type ElectFact, type ElectReading } from '../core/memory/creed-elect.js';
import type { Omen } from '../core/memory/omen.js';
import type { CreedRunState } from './creed-induction-wire-state.js';

/** 选举那一步：抛错记读数并返回 `null`（调用方据此停在该桩）。 */
export async function electStageOf(
  state: CreedRunState,
  peg: string,
  claim: string,
  facts: readonly ElectFact[],
): Promise<ElectReading | null> {
  const input = state.input;
  const push = state.push;
  let elect: ElectReading;
  try {
    elect = await electClaim({
      askModel: (request) => input.askModel(request),
      promptBody: state.electPrompt.body,
      peg,
      claim,
      facts,
      params: state.config.elect,
    });
  } catch (error) {
    push('选举', peg, `选举抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
    return null;
  }
  const counts = { 支持: 0, 反对: 0, 无关: 0 };
  for (const vote of elect.votes) counts[vote.vote] += 1;
  push('选举', peg, `票数 支持 ${String(counts.支持)}／反对 ${String(counts.反对)}／无关 ${String(counts.无关)}；普适性＝${elect.generality}`, {
    votes: elect.votes.map((vote) => ({ id: vote.id, vote: vote.vote })),
    counts, generality: elect.generality, attempts: elect.attempts,
  });
  return elect;
}

/** 计票落库那一步：`applyElection` 判立住／落选，并把结果记进读数与 standing／guesses。 */
export function applyElectionStage(
  state: CreedRunState,
  peg: string,
  claim: string,
  omen: Omen,
  elect: ElectReading,
): void {
  const input = state.input;
  const push = state.push;
  const before = state.pool;
  const applied = applyElection(state.pool, {
    peg,
    claim,
    votes: elect.votes,
    generality: elect.generality,
    omen: { kind: omen.kind, at: omen.at, segmentId: omen.segmentId },
    now: input.now,
  });
  state.pool = applied.pool;
  state.poolChanged = state.poolChanged || state.pool !== before;
  push('计票', peg, applied.reading.status === 'standing'
    ? `立住（creedId=${String(applied.reading.creedId)}，since=${new Date(omen.at).toISOString()}）`
    : `落选（原因＝${String(applied.reading.reason)}）⇒ 记一次猜想`, {
    status: applied.reading.status,
    reason: applied.reading.reason,
    support: applied.reading.tally.supports.length,
    counter: applied.reading.tally.counters.length,
    irrelevant: applied.reading.tally.irrelevant.length,
    creedId: applied.reading.creedId,
    rewritten: applied.reading.rewritten,
  });
  if (applied.reading.status === 'standing' && applied.reading.creedId !== null) {
    const creed = creedOf(state.pool, peg);
    state.standing.push(Object.freeze({
      creedId: applied.reading.creedId,
      peg,
      claim,
      supports: applied.reading.tally.supports.length,
      counters: applied.reading.tally.counters.length,
      generality: elect.generality,
    }));
    if (creed !== undefined) {
      push('计票', peg, `该桩当前信念：supports=${String(creed.supports.length)}／counters=${String(creed.counters.length)}／status=${creed.status}`, {
        creedId: creed.id, supports: creed.supports.length, counters: creed.counters.length, status: creed.status,
      });
    }
  } else {
    state.guesses.push(Object.freeze({ peg, claim, reason: applied.reading.reason }));
  }
}
