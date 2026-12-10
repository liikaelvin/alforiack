/**
 * core/authority/withdrawn-is-not-broken.ts —— 撤下的两条**不是跑不通**，是跑通了才发现不该在（「未见211·安全/边界（第十五组）」③）
 * 依据（原样句，行号实测 `理论总纲.md`）：L703「> **其中两条最特殊:**形态切换与周事件**都是"实现了但被拿下来"的**——」／
 * L704「> 不是跑不通,是**跑通了才发现它不该在**。」／L707「> - **如果她的可爱有一个开关,那它就不是可爱。**」／
 * L708「> - **如果一件东西不产生结果,那它就不是机制,是装饰。**」
 * 口径：**只落结构**（来源闭集恰 2／判据闭集恰 2／两侧之外恒空／判定无「跑不通」态）——**不新取值**：
 * 开关的判定口径、结果的度量、撤下的执行时点**资产未给** ⇒ 本件**一个都不写**（此处缺依据）。
 */

/** L703 抬头：撤下的两条**最特殊**。 */
export const SPECIAL_WITHDRAWALS_HEADLINE = '其中两条最特殊';

/** L703 来源闭集：**恰 2**（形态切换／周事件）——两条都是**实现了但被拿下来**的。 */
export const WITHDRAWN_SOURCES = ['形态切换', '周事件'] as const;

/** L703 状态原话：**实现了但被拿下来**（不是没实现）。 */
export const WITHDRAWN_STATUS = '实现了但被拿下来';

/** L704 否掉的那一栏：**不是跑不通**。 */
export const NOT_A_FAILURE = '不是跑不通';

/** L704 真正的原因：**跑通了才发现它不该在**。 */
export const REMOVAL_REASON = '跑通了才发现它不该在';

/** L707 判据一：可爱有开关就不是可爱。 */
export const SWITCH_CRITERION = '如果她的可爱有一个开关,那它就不是可爱。';

/** L708 判据二：不产生结果的东西是装饰、不是机制。 */
export const DECORATION_CRITERION = '如果一件东西不产生结果,那它就不是机制,是装饰。';

/** L707／L708 判据闭集：**恰 2**（各一句）。 */
export const WITHDRAWAL_CRITERIA = ['如果她的可爱有一个开关,那它就不是可爱。', '如果一件东西不产生结果,那它就不是机制,是装饰。'] as const;

/** **恒空**：闭集之外的第三件来源／第三句判据（填一条＝多一条被撤的东西或一条新判据）。 */
export const OTHER_WITHDRAWN_SOURCES: readonly string[] = [];
export const OTHER_WITHDRAWAL_CRITERIA: readonly string[] = [];

/** 判定两态。**类型里没有「跑不通」这一态**（撤下 ≠ 失败）。 */
export type WithdrawalVerdict = '实现了但被拿下来' | '未载';

export interface WithdrawalDecision {
  readonly verdict: WithdrawalVerdict;
  readonly broken: boolean;
  readonly code: string;
}

/** 判一条撤下记录：只有**载明的状态**成立；`跑不通`／表外 ⇒ `未载`，且**不判成故障**。 */
export function judgeWithdrawal(status: string): WithdrawalDecision {
  if (status === WITHDRAWN_STATUS) {
    return { verdict: '实现了但被拿下来', broken: false, code: 'withdrawn-not-broken' };
  }
  return { verdict: '未载', broken: false, code: 'withdrawal-unrecorded' };
}
