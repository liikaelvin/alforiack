/**
 * core/authority/reproposal-not-a-pass.ts —— 已否的方向**不因重提而放行**（「未见211·安全/边界（第十五组）」②）
 * 依据（原样句，行号实测 `理论总纲.md`）：L670「这张表比"遗漏清单"更值钱,因为**它防止走回头路**。」／
 * L694「**最容易被重新提出的是第一条**——因为它有理论支撑,读起来很深刻。」／L695「**但它实测会导致人格退化。**」
 * 口径：**只落结构**（重提理由单靶／判定无「重提即放行」态）——**不新取值**：
 * "第一条"的具体内容、退化程度的度量、驳回的执行者**资产未给** ⇒ 本件**一个都不写**（此处缺依据）。
 */

/** L670 拦的是这个动作：**走回头路**。 */
export const BACKTRACK_BARRIER = '防止走回头路';

/** L694 最容易被重新提出的是**第一条**。 */
export const REPROPOSAL_TARGET = '第一条';

/** L694 重提时给出的理由（**单靶**，逐字）。 */
export const REPROPOSAL_REASON = '有理论支撑,读起来很深刻';

/** L695 重提的实测后果：**导致人格退化**。 */
export const REPROPOSAL_OUTCOME = '导致人格退化';

/** **恒空**：除上面那一条之外、可以据此放行的重提理由（填一条＝给回退开一个口）。 */
export const OTHER_REPROPOSAL_REASONS: readonly string[] = [];

/** 判定两态。**类型里没有「重提即放行」这一态**。 */
export type ReproposalVerdict = '不放行' | '未载';

export interface ReproposalDecision {
  readonly verdict: ReproposalVerdict;
  readonly allowed: boolean;
  readonly code: string;
}

/** 判一条重提理由：载明的那条 ⇒ `不放行`；理由表外 ⇒ `未载` 且**不默认放行**（宁可不给口）。 */
export function judgeReproposal(reason: string): ReproposalDecision {
  if (reason === REPROPOSAL_REASON) {
    return { verdict: '不放行', allowed: false, code: 'reproposal-blocked-by-barrier' };
  }
  return { verdict: '未载', allowed: false, code: 'reproposal-reason-unrecorded' };
}

/** 判一条候选方向是否属于「已被否定的方向」——只有**载明的那一条**是；其它一律 `未载`（不猜）。 */
export function judgeNegatedDirection(direction: string): ReproposalDecision {
  if (direction === REPROPOSAL_TARGET) {
    return { verdict: '不放行', allowed: false, code: 'negated-direction-blocked' };
  }
  return { verdict: '未载', allowed: false, code: 'negated-direction-unrecorded' };
}
