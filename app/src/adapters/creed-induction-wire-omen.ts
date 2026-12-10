/**
 * adapters/creed-induction-wire-omen.ts —— ① 征兆：对每个桩的全部段落跑 `detectOmen`（无征兆 ⇒ 到此为止）。
 */

import { detectOmen, type Omen, type OmenEntry } from '../core/memory/omen.js';
import type { CreedRunState } from './creed-induction-wire-state.js';

/** 征兆那一步：抛错／无征兆都记读数并返回 `null`（调用方据此停在该桩）。 */
export function omenStageOf(
  state: CreedRunState,
  peg: string,
  omenEntries: readonly OmenEntry[],
): Omen | null {
  const input = state.input;
  const push = state.push;
  let omen: Omen | null;
  try {
    omen = detectOmen({
      peg,
      entries: omenEntries,
      pushes: input.pushes ?? { self: {} },
      config: state.omenConfig,
    });
  } catch (error) {
    push('征兆', peg, `征兆判定抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
    return null;
  }
  if (omen === null) {
    push('征兆', peg, `无征兆（三种都不命中）⇒ 不推荐、不选举`, { entries: omenEntries.length, kinds: '情绪冲击／表态／对方强情绪' });
    return null;
  }
  push('征兆', peg, `${omen.kind}：${omen.why}`, { kind: omen.kind, segmentId: omen.segmentId, at: omen.at });
  return omen;
}
