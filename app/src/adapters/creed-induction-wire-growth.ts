/**
 * adapters/creed-induction-wire-growth.ts —— ⑥ 成长：新进核心集、还没有 `affectionPush` 的那条各跑一次成长评价。
 */

import { growCreedOnAscension } from './creed-growth.js';
import { growthFactsOf, pegQuestionOf, withGrowthFields } from './creed-induction-wire-store.js';
import type { CreedRunState } from './creed-induction-wire-state.js';

/** 成长那一步：逐条新核跑一次；缺输入／抛错都记读数，不打断整条链。 */
export async function growthStageOf(state: CreedRunState, coreIds: readonly string[]): Promise<void> {
  const input = state.input;
  const push = state.push;
  const config = state.config;
  for (const creedId of coreIds) {
    const creed = state.pool.items.find((item) => item.id === creedId);
    if (creed === undefined) {
      push('成长', null, `核心集引用的信念不在池里：${creedId} ⇒ 跳过（不补、不当作没推）`, { creedId });
      continue;
    }
    if (creed.affectionPush !== undefined) {
      push('成长', creed.peg, `这条信念已有成长评价（affectionPush 已留档）⇒ 不重复跑`, { creedId });
      continue;
    }
    const facts = growthFactsOf(state.store, creed, creed.peg);
    if (facts.length < config.growth.minFacts) {
      push('成长', creed.peg, `支撑事实 ${String(facts.length)} 条 < 下限 ${String(config.growth.minFacts)} ⇒ 不跑成长评价（缺输入报缺，不编）`, { creedId, facts: facts.length });
      continue;
    }
    try {
      const grown = await growCreedOnAscension({
        askModel: (request) => input.askModel(request),
        creed: { id: creed.id, claim: creed.claim },
        peg: creed.peg,
        pegQuestion: pegQuestionOf(creed.peg),
        facts: facts.slice(0, config.growth.maxFacts),
        ...(input.configFile === undefined ? {} : { configFile: input.configFile }),
      });
      state.pool = withGrowthFields(state.pool, grown.creedFields);
      state.poolChanged = true;
      state.growth.push(Object.freeze({ creedId: creed.id, push: grown.creedFields.affectionPush, why: grown.creedFields.growthWhy, attempts: grown.evaluation.attempts }));
      push('成长', creed.peg, `成长评价：${grown.creedFields.growthWhy}`, {
        creedId: creed.id, affectionPush: grown.creedFields.affectionPush, attempts: grown.evaluation.attempts,
      });
    } catch (error) {
      push('成长', creed.peg, `成长评价抛错：${error instanceof Error ? error.message : String(error)}`, { creedId, error: true });
    }
  }
}
