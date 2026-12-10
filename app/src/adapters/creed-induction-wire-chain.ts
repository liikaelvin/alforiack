/**
 * adapters/creed-induction-wire-chain.ts —— 单桩链的编排：征兆 → 推荐 → 选举 → 计票（顺序即判据）。
 */

import { factsOfPeg, omenEntriesOfPeg } from './creed-induction-wire-store.js';
import { omenStageOf } from './creed-induction-wire-omen.js';
import { recommendStageOf } from './creed-induction-wire-recommend.js';
import { applyElectionStage, electStageOf } from './creed-induction-wire-elect.js';
import type { CreedRunState } from './creed-induction-wire-state.js';

/** 一个桩：没有可判段落就记一条读数；任一阶段没结果就停在该桩（不推进后续阶段）。 */
export async function runPegChain(state: CreedRunState, peg: string): Promise<void> {
  const facts = factsOfPeg(state.store, peg);
  const omenEntries = omenEntriesOfPeg(state.store, peg);
  if (facts.length === 0 || omenEntries.length === 0) {
    state.push('征兆', peg, `该桩没有可判的段落（entries=0）⇒ 不判征兆`, { entries: 0 });
    return;
  }
  // ① 征兆
  const omen = omenStageOf(state, peg, omenEntries);
  if (omen === null) return;
  // ② 推荐（只读征兆那一段）
  const claim = await recommendStageOf(state, peg, omen, omenEntries);
  if (claim === null) return;
  // ③ 选举（该桩全部历史事实逐条投票 ＋ 普适性；征兆那段也在其中，只算一票）
  const elect = await electStageOf(state, peg, claim, facts);
  if (elect === null) return;
  // ④ 计票与落库（支持 > 反对 且 普适性＝规律 ⇒ 立住；否则记一次猜想）
  applyElectionStage(state, peg, claim, omen, elect);
}
