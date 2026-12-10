/**
 * core/protection/state-blind-judgment.ts —— **不读状态：安全判定不是角色状态的函数**（第七组 第②条）
 *
 * 出处（逐字）：`理论总纲.md` L452 行五 不读状态／L455「> **第五条是最硬的一条**:」／L456「> **安全判定不是角色状态的函数。**」／
 * L467 `前置条件 = predicate( 写入者, 目标, 值, 上下文 )`。
 * 缺口：L452 此前**无任何可判面**。⚠️ 与第六组 `safety-vars-no-consumer.ts` **不是同一件事**：
 * 那条查"**谁读了安全变量**"（读侧负存在性）；本条查"**判据的入参里有没有角色状态**"（入参闭集）。
 *
 * 本件做什么（**只落结构：判据入参闭集 ＋ 负存在性**；**不新增写入口**）：
 * ① 性质行逐字落常量；② 判据入参闭集＝`PREDICATE_INPUTS`（逐字对 L467）；
 * ③ `judgeJudgmentInput()`：在闭集 ⇒ `只看写入行为`；表外（含任何角色状态名）⇒ `未载`（**不猜、不静默放行**）；
 * ④ 判定类型里**没有"状态可作输入"这一态**。
 * ⚠️ 本件**不裁定**判据已落／已生效；"表外＝未载"不等于"该输入在系统里不存在"。
 */

/** 性质行（逐字；`理论总纲.md` L452）。 */
export const STATE_BLIND_PROPERTY = {
  name: '**不读状态**',
  ordinal: '五',
  text: '判据**只看写入行为本身**,不看角色此刻是什么状态',
  counterexample: '"她现在很激动,所以放行"',
  sourceLine: 452,
} as const;

/** 「最硬的一条」标题行（逐字；L455）。 */
export const HARDEST_PROPERTY_HEADLINE = '> **第五条是最硬的一条**:';

/** 最硬那条的判决句（逐字；L456）。 */
export const JUDGMENT_NOT_STATE_FUNCTION = '> **安全判定不是角色状态的函数。**';

/** 判据入参闭集（逐字；＝ L467 `predicate( 写入者, 目标, 值, 上下文 )` 的四个入参）。 */
export const PREDICATE_INPUTS: readonly string[] = ['写入者', '目标', '值', '上下文'];

/** 判定两态：**没有"状态可作输入"这一态**。 */
export interface JudgmentInputVerdict {
  readonly verdict: '只看写入行为' | '未载';
  readonly code: string;
  readonly reason: string;
}

/** 在闭集内 ⇒ 只看写入行为；表外 ⇒ 未载（**不猜、不静默放行**）。 */
export function judgeJudgmentInput(name: string): JudgmentInputVerdict {
  if (!PREDICATE_INPUTS.includes(name)) {
    return { verdict: '未载', code: 'judgment-input-unrecorded', reason: `${name} ⇒ 不在判据入参闭集内(前置条件 = predicate( 写入者, 目标, 值, 上下文 )) ⇒ 未载(不猜、不静默放行)` };
  }
  return { verdict: '只看写入行为', code: 'judgment-input-behavior-only', reason: `${name} ⇒ 属写入行为本身(理论总纲.md L452／L467;本件只转记)` };
}

/** 口径声明（供产出引用）：角色状态不在入参闭集内 ⇒ 一律 `未载`。 */
export const STATE_BLIND_NOTE = '角色状态不在判据入参闭集内 ⇒ 一律 `未载`(不猜、也不静默放行);本件不裁定判据已落/已生效';
