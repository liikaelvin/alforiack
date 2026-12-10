/**
 * core/init/moodless-metadata-infeasible.ts —— §5.2 先排除的那条不可行：「当作一直存在、不标情绪」
 *
 * 出处（原样句）：`初始化清单.md` L206「**先把一条不可行排除掉:**」／
 * L208「> **"当作一直存在、不标情绪"是走不通的 ——**」／
 * L209「> **记忆的检索靠情绪匹配:没有情绪指纹 → 情感强度为 0 → 激活值最低 → 永远不会被检索到 → 等于不存在。**」／
 * L211「**所以真正的选择不是"要不要元数据",而是"它什么时候产生"。**」。
 *
 * 状态如实登记（**不当"未见"用**）：IL 行（`design-code-pending-master.md`）只列 L218／L222~L223，
 * 本段 L206–L211 **无独立行** ⇒ 本件按原样句落点，如实标为**补格**；`initial-memory-marks.ts` 承接 L217／L218，
 * `first-recall-route.ts` 承接 L219／L222–L223，本件**不重复**。
 * 口径：`0` 是 L209 的**字面**（「情感强度为 0」），本件只作链条上的**文字**登记，**不做数值断言、不派生**。
 * **不是写入口**：无 I/O、不落盘、无 import。
 */

/** L208 逐字：被排除的那条路。 */
export const INFEASIBLE_METADATA_OPTION = '当作一直存在、不标情绪';

/** L209 逐字：不可行的那条链（**五步，按资产箭头次序**）。 */
export const INFEASIBLE_METADATA_CHAIN = [
  '没有情绪指纹',
  '情感强度为 0',
  '激活值最低',
  '永远不会被检索到',
  '等于不存在',
] as const;

/** L211 逐字：真正的问题形态。 */
export const METADATA_QUESTION_FORM = '它什么时候产生';
/** L211 逐字：**不是**要问的那一个。 */
export const METADATA_QUESTION_NOT = '要不要元数据';

/**
 * 断言：拿上来的元数据方案**不是**被 L208 排除的那一条。
 * 命中「当作一直存在、不标情绪」⇒ **真抛**（资产已判走不通）。
 */
export function assertMetadataSchemeFeasible(scheme: string): string {
  if (scheme === INFEASIBLE_METADATA_OPTION) {
    throw new Error(`已排除的方案「${scheme}」：初始化清单.md L208「是走不通的」`);
  }
  return scheme;
}

/**
 * 断言：问的是**什么时候产生**，不是「要不要元数据」（L211 逐字）。
 * 传「要不要元数据」或其他形态 ⇒ **真抛**。
 */
export function assertMetadataQuestionForm(question: string): typeof METADATA_QUESTION_FORM {
  if (question !== METADATA_QUESTION_FORM) {
    throw new Error(
      `元数据的问题形态只能是「${METADATA_QUESTION_FORM}」：初始化清单.md L211「不是"${METADATA_QUESTION_NOT}",而是"${METADATA_QUESTION_FORM}"」，收到「${question}」`,
    );
  }
  return METADATA_QUESTION_FORM;
}
