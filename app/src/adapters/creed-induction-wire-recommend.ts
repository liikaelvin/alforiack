/**
 * adapters/creed-induction-wire-recommend.ts —— ② 推荐：只读征兆那一段（`recommendClaim`；提不出就答没有）。
 */

import { recommendClaim } from '../core/memory/creed-recommend.js';
import type { Omen, OmenEntry } from '../core/memory/omen.js';
import { claimFormOf } from './creed-config.js';
import { pegQuestionOf } from './creed-induction-wire-store.js';
import type { CreedRunState } from './creed-induction-wire-state.js';

/** 推荐那一步：抛错／答没有／被形式约束拦下都记读数并返回 `null`。 */
export async function recommendStageOf(
  state: CreedRunState,
  peg: string,
  omen: Omen,
  omenEntries: readonly OmenEntry[],
): Promise<string | null> {
  const input = state.input;
  const push = state.push;
  const config = state.config;
  const omenEntry = omenEntries.find((entry) => entry.segmentId === omen.segmentId);
  if (omenEntry === undefined) {
    push('推荐', peg, `征兆段落不在本桩条目里（segmentId=${omen.segmentId}）⇒ 不推荐`, { segmentId: omen.segmentId });
    return null;
  }
  let recommend: Awaited<ReturnType<typeof recommendClaim>>;
  try {
    recommend = await recommendClaim({
      askModel: (request) => input.askModel(request),
      promptBody: state.recommendPrompt.body,
      entry: {
        segmentId: omenEntry.segmentId,
        summary: omenEntry.summary,
        texts: omenEntry.sentences.map((sentence) => sentence.text),
      },
      pegQuestion: pegQuestionOf(peg),
      claimForm: claimFormOf(config, pegQuestionOf(peg)),
      params: config.recommend,
    });
  } catch (error) {
    push('推荐', peg, `推荐抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
    return null;
  }
  if (recommend.status !== 'claim' || recommend.claim === null) {
    push('推荐', peg, recommend.status === 'none' ? '模型答「没有断言」⇒ 该桩到此为止' : `断言被形式约束拦下：${recommend.blockedAt.join('；')}`, {
      status: recommend.status, attempts: recommend.attempts, blockedAt: recommend.blockedAt,
    });
    return null;
  }
  push('推荐', peg, `断言「${recommend.claim}」（${String([...recommend.claim].length)} 字，第 ${String(recommend.attempts)} 次过形式校验）`, {
    claim: recommend.claim, attempts: recommend.attempts,
  });
  return recommend.claim;
}
