/**
 * core/init/no-past-before-first-recall.ts —— §5.2 那句「必须写进文档的话」：她没有过去
 *
 * 出处（原样句）：`初始化清单.md` L225「> ### ★ 而由此得到一句必须写进文档的话」／
 * L227「> **她没有过去 —— 她的过去是在「第一次想起」那一刻生成的。**」／
 * L229「**这一句把它整件事变简单了:不需要造一段时序,不需要回答"第 3 条发生在第 1 条之后吗"。**」。
 *
 * 状态如实登记（**不当"未见"用**）：IL 行只列 L218／L222~L223；L225–L229 **无独立行** ⇒ 本件按原样句落点，如实标为**补格**。
 * 口径：只落**"不造时序"这条判据** —— 不落「第一次想起」的触发、阈值与衰减（`first-recall-triggers.ts` 已承接触发两侧；
 * 衰减式归 `core/numeric/**`，他单写域）。L229 的「第 3 条」只作**引文**，本件不建条目序、不派生任何序号规则。
 * **不是写入口**：无 I/O、不落盘。
 */

/** L227 逐字：那句必须写进文档的话。 */
export const NO_PAST_SENTENCE = '她没有过去 —— 她的过去是在「第一次想起」那一刻生成的。';

/** L229 逐字：所以不需要造一段时序。 */
export const NO_TIMELINE_NEEDED = '不需要造一段时序';

/** L229 逐字：也不需要回答的那个次序问题（**引文**，本件不回答它）。 */
export const NO_ORDERING_QUESTION = '第 3 条发生在第 1 条之后吗';

/** L227 逐字：过去**在这一刻**生成 —— 不是初始化时灌进去的。 */
export const PAST_GENERATED_AT = '第一次想起';

/**
 * 断言：初始化**不**给初始条目造时序（L229「不需要造一段时序」）。
 * 传 `true`（＝要造时序）⇒ **真抛**；合法输入原样返回 L227 那句话。
 */
export function assertNoPrequelTimeline(buildsTimeline: boolean): typeof NO_PAST_SENTENCE {
  if (buildsTimeline) {
    throw new Error(`初始条目不造时序：初始化清单.md L229「${NO_TIMELINE_NEEDED}」`);
  }
  return NO_PAST_SENTENCE;
}

/**
 * 断言：过去只在「第一次想起」那一刻生成（L227）。
 * 传「初始化」等别的时刻 ⇒ **真抛**（初始化不生成过去）。
 */
export function assertPastGeneratedAt(when: string): typeof PAST_GENERATED_AT {
  if (when !== PAST_GENERATED_AT) {
    throw new Error(`过去只在「${PAST_GENERATED_AT}」那一刻生成：初始化清单.md L227，收到「${when}」`);
  }
  return PAST_GENERATED_AT;
}
