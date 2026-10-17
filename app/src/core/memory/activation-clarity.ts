/**
 * core/memory/activation-clarity.ts —— **激活值与遗忘度不是冗余**（资产 `记忆系统.md` **L231–245**）
 *
 * ## 出处（原样句）
 * - L237「| **激活值** | **可及性** | **能不能被检索到** |」；L238「| **遗忘度** | **清晰度** | 检索到的时候**有多清楚** |」；
 * - L240「一个高激活、高遗忘度的记忆是**真实存在的体验**:」；L242「**"我记得有这件事,但细节想不起来了。"**」；
 * - L244「所以两者必须独立——」；L245「**激活值决定进不进上下文,遗忘度决定进去之后是完整的还是模糊的。**」
 *
 * ## 本条补的是什么（口径：**我方推演**，非所有者原话）
 * 改前：两个量**各自有落点**（`activation.ts` / `oblivion.ts`），但 L244「必须独立」这条**约束**无落点 ——
 *   调用方可以把两个量**折叠成一个标量**（谁大取谁），或让「清晰度」去 gate「可及性」，代码不报错。
 * 现在：`separateActivationAndClarity()` —— 两轴独立判定 ＋ **禁止互相 gate**；`judgeIndependentAxiom()`
 *   只判「有没有把两者折叠」这一件事。
 *
 * ## 数值纪律（R9）
 * 两轴的高低刻度**文档未载**（L235–238 只给「可及性／清晰度」两列文字）⇒ 一律由调用方以 `high` 传入；
 * **本文件不设阈值、不给默认值**。`high` 缺 ⇒ `undetermined`（不按 0 顶）。
 */

import { undeterminedBecause } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** L237／L238 两列的文字原样（留档用）。 */
export const ACTIVATION_MEASURES = '可及性 —— 能不能被检索到(L237)';
export const FORGETTING_MEASURES = '清晰度 —— 检索到的时候有多清楚(L238)';

/** L245 的独立声明原样。 */
export const INDEPENDENCE_RULE = '激活值决定进不进上下文,遗忘度决定进去之后是完整的还是模糊的(L245)';

/** L242 的体验原样（高激活 ＋ 高遗忘度这一格的读数）。 */
export const VIVID_RECALL_MISSING_DETAIL = '我记得有这件事,但细节想不起来了。';

export interface ActivationClaritySample {
  readonly entryId: string;
  /** 可及性（激活值）。 */
  readonly activation: number;
  /** 清晰度（**越大 ＝ 越模糊**，与资产 L215 的遗忘度同向）。 */
  readonly forgetting: number;
}

export interface IndependenceOutcome {
  readonly entryId: string;
  /** 两轴各自是否过调用方给的高位刻线。 */
  readonly activationHigh: boolean;
  readonly forgettingHigh: boolean;
  /** 高激活 ＋ 高遗忘度 ⇒ 资产 L242 那一格（**不是矛盾**，是真实体验）。 */
  readonly rememberButBlurry: boolean;
  readonly measures: readonly [string, string];
  readonly independenceRule: string;
}

/**
 * 两轴**独立**判定。
 * - `high` 缺席（`undefined`）⇒ `undetermined`（刻度未载，不许按 0 顶）；
 * - `activation`／`forgetting` 非有限数 ⇒ **抛错**。
 */
export function separateActivationAndClarity(
  sample: ActivationClaritySample,
  high: { readonly activationHigh: number | undefined; readonly forgettingHigh: number | undefined },
): Resolved<IndependenceOutcome> {
  if (high.activationHigh === undefined || high.forgettingHigh === undefined) {
    return undeterminedBecause('两轴的高低刻线文档未载(L235–238 只给「可及性／清晰度」两列文字)⇒ 由调用方传入;缺则不代判');
  }
  if (!Number.isFinite(sample.activation) || !Number.isFinite(sample.forgetting)) {
    throw new Error(`两轴读数必须是有限数(条目 ${sample.entryId}),收到 ${String(sample.activation)}／${String(sample.forgetting)}`);
  }
  const activationHigh = sample.activation >= high.activationHigh;
  const forgettingHigh = sample.forgetting >= high.forgettingHigh;
  return {
    status: 'resolved',
    value: {
      entryId: sample.entryId,
      activationHigh,
      forgettingHigh,
      rememberButBlurry: activationHigh && forgettingHigh,
      measures: [ACTIVATION_MEASURES, FORGETTING_MEASURES],
      independenceRule: INDEPENDENCE_RULE,
    },
  };
}

/**
 * **独立 axiom 判定**（L244）：一个把两轴折叠成单标量的读法必须**不被判过**。
 * `folded` 为有限数 ⇒ 判过；`undefined` ⇒ 不判过（**缺 ＝ 没有折叠**，不顶成 0 再当成折叠）。
 */
export function judgeIndependentAxiom(folded: number | undefined): boolean {
  if (folded === undefined) return true;
  if (!Number.isFinite(folded)) throw new Error(`折叠读数必须是有限数或 undefined,收到 ${String(folded)}`);
  return false;
}
