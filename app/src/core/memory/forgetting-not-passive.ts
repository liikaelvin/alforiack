/**
 * core/memory/forgetting-not-passive.ts —— **§5.1 遗忘不是被动的：主动的竞争抑制过程**（资产 `记忆系统.md` L295–L302）
 *
 * ## 出处（原样句）
 * L297「## 5.1 遗忘不是被动的」；L299「> **遗忘不是被动的信息丢失,而是主动的竞争抑制过程。**」；
 * L301「MOOM 论文提出的基于"竞争–抑制"的遗忘算法,」；
 * L302「通过**时间衰减**和**检索强化**来优先保留相关信息,抑制过时或噪声数据。」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn "遗忘不是被动|主动的竞争抑制|检索强化" app/src/core/memory` ⇒ **0 命中**
 * （`natural-forgetting.ts` 只落「遗忘度随时间上升」，`competition.ts` 只落「抑制发生在检索时」）⇒
 * 遗忘的**定性**与 MOOM 的**两个手段**无处可查：
 * 实现可以把遗忘做成「被动过期丢弃」、或只留时间衰减而丢掉检索强化，**代码不报错**。
 *
 * ## 数值纪律（R9）：本文件**不含数值常量**；`295/297/299/301/302` 只是资产行号标注。
 */

/** L299 原样句（遗忘的定性）。 */
export const FORGETTING_NOT_PASSIVE = '遗忘不是被动的信息丢失,而是主动的竞争抑制过程';
/** L301 原样句（算法来源）。 */
export const FORGETTING_MOOM_SOURCE = 'MOOM 论文提出的基于"竞争–抑制"的遗忘算法';
/** L302 原样句（两个手段，**缺一不可**）。 */
export const FORGETTING_MEANS = ['时间衰减', '检索强化'] as const;
export const FORGETTING_PURPOSE = '优先保留相关信息,抑制过时或噪声数据';

/** 一次遗忘定性申报：`passive`＝是否把遗忘当成被动的信息丢失。 */
export interface ForgettingModeSpec { readonly passive: boolean }
/** 一次手段申报：两个手段各自是否有落点。 */
export interface ForgettingMeansSpec { readonly decay: boolean; readonly reinforcement: boolean }

/** 定性核对（L299，**只判**）：声称「被动」⇒ **抛错**。 */
export function requireForgettingNotPassive(spec: ForgettingModeSpec): string {
  if (spec.passive) throw new Error(`${FORGETTING_NOT_PASSIVE}(L299):遗忘不得申报为被动的信息丢失`);
  return FORGETTING_NOT_PASSIVE;
}

/**
 * 两个手段核对（L302，**只判**）。
 * - 只留其一（时间衰减、或只留检索强化）⇒ **抛错**（L302 写的是「通过…和…」）；
 * - 申报「无落点」⇒ **抛错**（缺手段则「优先保留相关信息」无从谈起）。
 */
export function requireForgettingMeans(spec: ForgettingMeansSpec): readonly string[] {
  const missing = [spec.decay ? '' : '时间衰减', spec.reinforcement ? '' : '检索强化'].filter((item) => item !== '');
  if (missing.length > 0) {
    throw new Error(`遗忘的两个手段缺一不可(L302:${FORGETTING_MEANS.join('／')});缺 ${missing.join('／')}`);
  }
  return FORGETTING_MEANS;
}
