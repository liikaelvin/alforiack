/**
 * core/memory/ten-dim-tradeoff.ts —— **§〇·五 一处必须记下的取舍：十维里 `emo_arousal` 与负性各维共线**
 * （资产 `记忆系统.md` L61–L64）
 *
 * ## 出处（原样句，逐字）
 * L61「> ⚠️ **而它带出一个必须记下的取舍**:我们的十维里,**`emo_arousal` 与负性各维是共线的**」
 * L62「> (唤起 ≈ 负性各维强度的最大值)。**这不是错,是选择** ——」
 * L63「> **按现行理论,十维是**模拟状态**,不是"人类情绪结构的心理学主张"**」
 * L64「> **但"用十维代替二维"这个取舍要写在明处,否则以后会有人把它当结论引。**」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "共线|取舍要写在明处|模拟状态" app/src/core/memory` ⇒ **0 命中**
 *   （`shock-gain-shape.ts` 只落 L50–L59 的「冲击＝增益函数」；`emotion-memory-lines.ts` 只落 L15–L35 的三条线）
 *   ⇒ 「十维与二维的关系是取舍、十维不是心理学主张、这个取舍必须写在明处」无处可查（代码可把它当结论引，**不报错**）。
 *
 * ## 边界（不越权）
 * 只登记 L61–L64 这一处**取舍的性质与登记要求**；**不登记**十维各自的取值／权重，
 * **不裁**「模拟状态」在别处怎么用；`变量定义.md` 的引用关系本件不复制。
 *
 * ## 数值纪律（R9）
 * **不新增数值常量**：`61/62/63/64` 只是**资产行号**；「十维／二维」是资产**原样字面**，不参与计算。
 */

/** L61 原样：共线这件事本身。 */
export const AROUSAL_NEGATIVE_COLLINEAR = '我们的十维里,emo_arousal 与负性各维是共线的';
/** L62 原样：共线的定性（不是错，是选择）。 */
export const COLLINEARITY_IS_CHOICE = '这不是错,是选择';
/** L63 原样：十维的定位（模拟状态，不是心理学主张）。 */
export const TEN_DIM_IS_SIMULATED_STATE = '十维是模拟状态,不是"人类情绪结构的心理学主张"';
/** L64 原样：登记要求（这个取舍要写在明处）。 */
export const TRADEOFF_MUST_BE_STATED = '用十维代替二维这个取舍要写在明处';
/** L64 原样：不写明的后果。 */
export const TRADEOFF_WHY_STATED = '否则以后会有人把它当结论引';

/** 一次「十维取舍」的申报：是否提到共线、是否定性为选择、是否声称心理学主张、是否写在明处。 */
export interface TenDimTradeoffSpec {
  readonly mentionsCollinearity: boolean;
  readonly statedAsChoice: boolean;
  readonly claimedAsPsychology: boolean;
  readonly tradeoffStated: boolean;
}

/**
 * 十维取舍的核对（L61–L64，**只判不写**）。
 * - 声明十维是「人类情绪结构的心理学主张」⇒ **抛错**（L63）；
 * - 提到共线却把它定性成「错」而不是「选择」⇒ **抛错**（L62）；
 * - 提到共线却没把这个取舍写在明处 ⇒ **抛错**（L64）。
 */
export function requireTenDimTradeoff(spec: TenDimTradeoffSpec): TenDimTradeoffSpec {
  if (spec.claimedAsPsychology) {
    throw new Error(`L63「${TEN_DIM_IS_SIMULATED_STATE}」:十维不是心理学主张`);
  }
  if (spec.mentionsCollinearity && !spec.statedAsChoice) {
    throw new Error(`L61「${AROUSAL_NEGATIVE_COLLINEAR}」／L62「${COLLINEARITY_IS_CHOICE}」:共线是选择,不是错`);
  }
  if (spec.mentionsCollinearity && !spec.tradeoffStated) {
    throw new Error(`L64「${TRADEOFF_MUST_BE_STATED}」／「${TRADEOFF_WHY_STATED}」:这个取舍要写在明处`);
  }
  return spec;
}
