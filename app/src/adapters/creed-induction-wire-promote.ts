/**
 * adapters/creed-induction-wire-promote.ts —— ⑤ 升核心：面内选举（12 面各 1 条）＋逐条读数；被顶掉的旧核写沿革。
 */

import { emptyCore, type TopicStoreCore } from '../core/memory/topic-store.js';
import { promoteCore } from '../core/memory/creed-store.js';
import type { CreedRunState } from './creed-induction-wire-state.js';

/** 升核心那一步的结果（后续成长／回写要用到新的核心集与换核沿革）。 */
export interface PromoteOutcome {
  readonly promotion: ReturnType<typeof promoteCore>;
  readonly coreBefore: TopicStoreCore;
  readonly promotedNew: readonly string[];
}

/** 升核心：门槛（5／0／30 天）由 `promoteCore` 判；抛错记读数、不把整条链打断。 */
export function promoteStageOf(state: CreedRunState): PromoteOutcome {
  const input = state.input;
  const push = state.push;
  //    门槛（5／0／30 天）由 promoteCore 判，本件不改；被顶掉的旧核转 superseded 并写沿革记录。
  const coreBefore: TopicStoreCore = (state.store as typeof state.store & { readonly core?: TopicStoreCore }).core ?? emptyCore();
  let promotion: ReturnType<typeof promoteCore>;
  try {
    promotion = promoteCore(state.pool, state.config.promote, input.now, state.faceTable, coreBefore.creedIds);
  } catch (error) {
    // 桩→面映射不到／同面边界三条依据全同／核心集引用查无此条 ⇒ 抛；本件记读数、不把整条链打断。
    const message = error instanceof Error ? error.message : String(error);
    push('升核心', null, `面内选举抛错：${message}`, { error: true });
    promotion = Object.freeze({
      items: Object.freeze([]),
      promoted: Object.freeze([]),
      core: Object.freeze({ creedIds: coreBefore.creedIds, entryIds: coreBefore.entryIds, pegIds: coreBefore.pegIds, updatedAt: input.now }),
      faces: Object.freeze([]),
      pool: state.pool,
      successions: Object.freeze([]),
      superseded: Object.freeze([]),
      emptyFaces: Object.freeze([]),
    }) as ReturnType<typeof promoteCore>;
  }
  const poolBeforePromotion = state.pool;
  state.pool = promotion.pool;
  state.poolChanged = state.poolChanged || state.pool !== poolBeforePromotion;
  const promotedNew = promotion.core.creedIds.filter((id) => !coreBefore.creedIds.includes(id));
  // 逐条读数（旧口径照旧：supports／counters／天数／够不够格）
  for (const item of promotion.items) {
    push('升核心', item.peg, item.eligible
      ? `面 ${item.face} 够格（supports−counters=${String(item.lead)}、counters=${String(item.counters)}、持住 ${item.heldDays.toFixed(3)} 天）`
      : `未达门槛：${item.why}`, {
      creedId: item.creedId, face: item.face, supports: item.supports, counters: item.counters, lead: item.lead,
      heldDays: item.heldDays, eligible: item.eligible,
    });
  }
  for (const face of promotion.faces) {
    push('升核心', face.winners.length === 0 ? null : (state.pool.items.find((item) => item.id === face.winners[0])?.peg ?? null),
      `面 ${face.face}（${face.faceName}）：${face.why}`, {
        face: face.face, winners: face.winners, eligible: face.eligible, tiedAtBoundary: face.tiedAtBoundary,
        candidates: face.items.map((item) => ({ creedId: item.creedId, lead: item.lead, counters: item.counters, eligible: item.eligible, why: item.why })),
      });
  }
  for (const item of promotion.promoted) {
    push('升核心', item.peg, `面 ${item.face} 的核：${item.creedId}（撑住它的条目 ${String(item.entryIds.length)} 条）`, {
      creedId: item.creedId, face: item.face, entryIds: item.entryIds,
    });
  }
  for (const succession of promotion.successions) {
    push('升核心', null, `换核留痕：面 ${succession.face} 的 ${succession.oldId} ⇒ ${succession.newId}；${succession.why}`, {
      face: succession.face, oldId: succession.oldId, newId: succession.newId, why: succession.why,
      oldSupports: succession.oldSupports, oldCounters: succession.oldCounters,
    });
  }
  for (const emptyFace of promotion.emptyFaces) {
    push('升核心', null, `面 ${emptyFace} 本轮空着（没有够格的信念）——空着是正常状态，不报错`, { face: emptyFace, empty: true });
  }
  return { promotion, coreBefore, promotedNew };
}
