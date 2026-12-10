/**
 * core/init/core-memory-question-pending.ts —— §3.3「★ 关键一问」：初始的那几条进不进**核心记忆表**
 *
 * 出处（原样句）：`初始化清单.md` L101「### ★ 关键一问:初始的那几条,进不进**核心记忆表**?」／
 * L103「**核心记忆表是「最深的 ≤ 5 条」,而成长值 = 它的函数。**」／
 * L107「| **不进** | 成长值 = 0 → 实际底色 = 基础值。**她一出生就是"未成长"的,自洽** |」／
 * L108「| **进** | 她**一出生就带着成长** —— 而那意味着"她已经被过去塑造过" |」／
 * L110「> **两种都讲得通,而它决定的是:她的起点是"空白"还是"已经有分量"。**」／
 * L111「> **⚠️ 本文不裁,登记为待裁。**」；裁决面 L182「| **一** | **初始那几条进不进核心记忆表** | ✅ **不进** ——
 * 记忆库有初始条目,**核心记忆表为空** |」。
 * 状态如实登记：IL 行（`design-code-pending-master.md` L87）里 L101–L111 **无独立行** ⇒ 本件如实标为**补格**；
 * `core-memory-empty.ts` 承接 §5.1（L190–L202）的**空表判据**，本件承接 §3.3 侧的**两选与后果对比**，不重复断言"表为空"。
 * 口径：只落选名／后果／起点这个赌注／两侧文本；`0` 是 L107 的字面（「成长值 = 0」），只作文字，**不做数值断言**；
 * L103 的「≤ 5 条」是资产括注，本件**不定上限**。**不是写入口**：无 I/O、无 import、不落盘。
 */

/** L101 逐字：那个问题。 */
export const CORE_MEMORY_QUESTION = '初始的那几条,进不进核心记忆表';
/** L103 逐字：为什么是核心记忆表（成长值 = 它的函数）。 */
export const GROWTH_IS_FUNCTION_OF_CORE = '核心记忆表是「最深的 ≤ 5 条」,而成长值 = 它的函数。';

/** L105／L107／L108 的两选（第 1 列逐字）。 */
export const CORE_MEMORY_CHOICES = ['不进', '进'] as const;
export type CoreMemoryChoice = (typeof CORE_MEMORY_CHOICES)[number];
/** L107／L108 第 2 列逐字（后果；去强调符，不改字）。 */
export const CORE_MEMORY_CONSEQUENCES: Readonly<Record<CoreMemoryChoice, string>> = {
  不进: '成长值 = 0 → 实际底色 = 基础值。她一出生就是"未成长"的,自洽',
  进: '她一出生就带着成长 —— 而那意味着"她已经被过去塑造过"',
};

/** L110 逐字：两选决定的是什么（起点这个赌注）。 */
export const START_IS_THE_STAKE = '她的起点是"空白"还是"已经有分量"';
/** L111 逐字（§3.3 当时的口径：本文不裁）。 */
export const QUESTION_REGISTERED_OPEN = '本文不裁,登记为待裁';
/** L182 逐字（§五「本轮五条全已定」的第 一 条裁决）。 */
export const RULING_ON_CORE_MEMORY = '不进';

/** 断言：初始化期唯一合法的选是 L182 的「不进」。走「进」⇒ 真抛（L108 的后果＝"已经被过去塑造过"）。 */
export function assertInitialEntriesNotCore(choice: CoreMemoryChoice): CoreMemoryChoice {
  if (choice !== RULING_ON_CORE_MEMORY) {
    throw new Error(
      `初始化期核心记忆表不进初始条目（初始化清单.md L182「${RULING_ON_CORE_MEMORY}」）；` +
        `L108 另注「进」的后果是「${CORE_MEMORY_CONSEQUENCES.进}」`,
    );
  }
  return RULING_ON_CORE_MEMORY as CoreMemoryChoice;
}

/** 断言：把 §3.3 的「待裁」（L111）当成"可以自选"⇒ 真抛 —— L182 已把它裁掉。入参＝是否仍按开放项实现。 */
export function assertQuestionNotOpenAnyMore(implementedAsOpen: boolean): string {
  if (implementedAsOpen) {
    throw new Error(
      `「${CORE_MEMORY_QUESTION}」已由 初始化清单.md L182 裁定为「${RULING_ON_CORE_MEMORY}」；` +
        `L111「${QUESTION_REGISTERED_OPEN}」是 §3.3 当时的登记，不是可以自选的开放项`,
    );
  }
  return RULING_ON_CORE_MEMORY;
}
