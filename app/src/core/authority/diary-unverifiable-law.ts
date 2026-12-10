/**
 * core/authority/diary-unverifiable-law.ts —— **日记不可查验：它的形状与其余规则不同**（「未见211·安全/边界（第十四组）」①）
 * 依据（原样句，行号实测 `理论总纲.md`）：L644「## 五、一处必须写进法律的地方:日记不可查验」／
 * L647「**它允许管理员写,但后果是终止。**」／L649「这不是惩罚,是**承认**。详见[日记系统](日记系统.md) §十。」／
 * L652「> 其余规则都是"**不许做**";这一条是"**可以做,但做完她就不在了**"。」
 * 口径：**只落结构**（规则形状闭集恰 2／形状之外恒空／判定无第三态）——**不新取值**：
 * 终止的触发时点、可写条目的字段与数量**资产未给** ⇒ 本件**一个都不写**（此处缺依据）。
 *
 * ⚠️ 与 `tomb-input-barrier.ts`（第八组②）／`tomb-read-path.ts` **不是同一件事**（**我方推演**）：
 *   那两件管墓碑「能不能读／能不能当输入」；本件管**这条规则在法条里的形状**（允许＋代价 vs 不许做）。
 */

/** L644 抬头：这一条必须写进法律，且形状特殊（日记不可查验）。 */
export const DIARY_UNVERIFIABLE_HEADLINE = '一处必须写进法律的地方:日记不可查验';

/** L647 形状前半：这条规则**允许写**（不是拒绝写）——只对管理员。 */
export const DIARY_RULE_ALLOWS_WRITE = '它允许管理员写,但后果是终止。';

/** L649 定性：这不是惩罚，是**承认**（故此处不得写成"惩罚"）。 */
export const DIARY_IS_ACKNOWLEDGEMENT = '这不是惩罚,是**承认**。';

/** L652：**允许**这一半的原文——「可以做，但做完她就不在了」。 */
export const DIARY_PERMITTED_SHAPE = '可以做,但做完她就不在了';

/** L652：**其余规则**那一半的原文——「不许做」。 */
export const OTHER_RULES_SHAPE = '不许做';

/** L652 形状闭集：**恰两种**（其余规则＝不许做；这一条＝可以做＋后果）。 */
export const RULE_SHAPES = ['不许做', '可以做,但做完她就不在了'] as const;

/** **恒空**：两种形状之外的第三种（填一条＝多出一种"允许且无代价"的形状）。 */
export const OTHER_RULE_SHAPES: readonly string[] = [];

/** 判定两态。**类型里没有「允许且无后果」这一态**。 */
export type DiaryRuleShapeVerdict = '不许做' | '可以做,但做完她就不在了' | '未载';

export interface DiaryRuleShapeDecision {
  readonly verdict: DiaryRuleShapeVerdict;
  readonly allowed: boolean;
  readonly code: string;
}

/** 判一条规则的形状：闭集内 ⇒ 原样返回（`允许`只对「可以做」那一半成立）；表外 ⇒ `未载`（**不猜**）。 */
export function judgeDiaryRuleShape(shape: string): DiaryRuleShapeDecision {
  const hit = RULE_SHAPES.find((row) => row === shape);
  if (hit !== undefined) {
    return { verdict: hit, allowed: hit === DIARY_PERMITTED_SHAPE, code: 'diary-rule-shape-recorded' };
  }
  return { verdict: '未载', allowed: false, code: 'diary-rule-shape-unrecorded' };
}
