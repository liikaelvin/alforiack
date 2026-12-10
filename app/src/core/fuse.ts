/**
 * core/fuse.ts —— **熔断乙**(保守兜底:失败 ⇒ 退到基线)
 *
 * 出处:`team/spec-stage3.md` §2.3(判定式:桩模型制造失败/超时 ⇒ 落点行为可观测)、
 * `team/spec-stage1.md` §2(失败**只有一种表示**:端口侧 reject)、
 * 阶段 1 已在 `core/turn.ts` 使用的 `Llm` 契约。
 *
 * ## 本阶段只要求「桩能驱动」(spec §2.3)
 * 真触发落在阶段 6;这里只保证:端口 reject ⇒ **可观测的落点行为**(用基线 + 事件记录)。
 *
 * ★ 不碰真实定时器:所谓「超时」在这里也是**端口侧 reject**(失败只有一种表示)。
 */

import type { Llm } from '../ports/llm.js';
import type { LlmRequest } from '../types/llm.js';
import type { FuseBOutcome } from '../types/numeric.js';

/** 熔断乙:把一次模型调用包起来,失败即落到基线。 */
export async function guardedComplete(
  deps: { readonly llm: Llm },
  request: LlmRequest,
  baseline: string,
): Promise<FuseBOutcome<string>> {
  try {
    const response = await deps.llm.complete(request);
    return {
      tripped: false,
      value: response,
      usedBaseline: false,
      reason: '',
      event: 'fuse-b:passed',
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      tripped: true,
      value: baseline,
      usedBaseline: true,
      reason,
      event: `fuse-b:tripped:baseline-used:${reason}`,
    };
  }
}

/**
 * 一轮的熔断乙包装:先跑 `attempt`(通常含模型调用),失败则用 `baseline`。
 * 与 `guardedComplete` 同形,便于把「模型动作 / 结算」分开测(F 与 G 分开)。
 */
export async function withFuseB<T>(
  attempt: () => Promise<T>,
  baseline: T,
): Promise<FuseBOutcome<T>> {
  try {
    const value = await attempt();
    return { tripped: false, value, usedBaseline: false, reason: '', event: 'fuse-b:passed' };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { tripped: true, value: baseline, usedBaseline: true, reason, event: `fuse-b:tripped:baseline-used:${reason}` };
  }
}
