/**
 * core/init/list-self-status.ts —— §六「本文状态」的声明面（清单自身是什么／还剩什么）
 *
 * 出处（原样句）：`初始化清单.md` **L388**「| **它是什么** | **一张清单** —— 从第 0 秒到能对话,要写入哪些东西 |」／
 * **L389**「| **它不是什么** | **不是规格** —— 各项机制在各自文档里,本文不重复 |」／
 * **L390**「| **产物分几份** | ⚠️ **待定** —— 先有清单,再决定是否拆成"世界初始化"一份 |」／
 * **L392**「| **本轮之后还剩** | **她的第一句话**(产品级)· **统一初始激活值的数**(标定期) |」。
 *
 * 未见记号：对账片 `design-code-init-list.md` L45 三态＝**未见**（「无对应代码断言／门（`app/selfcheck` 无该判据）」）；
 * 挂账格 `design-code-pending-master.md` IL 行「`L386~L392`︱N｜§六 本文状态：产物分几份待定、只剩两件事｜selfcheck/」。
 *
 * 口径：本件**只落形状与「待定」这一条的必填性** —— **不裁「产物分几份」**（L390 自写 ⚠️ **待定**）、
 * **不填「统一初始激活值的数」**（L392 明标**标定期**）。**不是写入口**：无 I/O、不落盘、不新增路由。
 */

/** 清单自述的两格（L388／L389 原样）。 */
export interface InitListSelfStatus { readonly isWhat: string; readonly isNot: string; }

export const INIT_LIST_SELF_STATUS: InitListSelfStatus = {
  isWhat: '一张清单 —— 从第 0 秒到能对话,要写入哪些东西',
  isNot: '不是规格 —— 各项机制在各自文档里,本文不重复',
};

/** L390 那格的**唯一合法取值**：资产自己标的就是「⚠️ **待定**」⇒ 本件不给第二个值。 */
export const OUTPUT_SPLIT_UNDECIDED = '待定';

/** L390「产物分几份 | ⚠️ **待定**」的必填性：谁把它当**已裁**（给份数或一份方案名）就**真抛**；份数归所有者裁。 */
export function assertOutputSplitUndecided(split: string): string {
  if (split !== OUTPUT_SPLIT_UNDECIDED) {
    throw new Error(
      `产物分几份在资产侧是 ⚠️ 待定（初始化清单.md L390「先有清单,再决定是否拆成"世界初始化"一份」），` +
        `收到 ${JSON.stringify(split)} —— 不许把待定当已裁`,
    );
  }
  return OUTPUT_SPLIT_UNDECIDED;
}

/** L392 那一格的**关闭集**（恰两项；不增不减）。 */
export const REMAINING_AFTER_THIS_ROUND: readonly string[] = ['她的第一句话（产品级）', '统一初始激活值的数（标定期）'];

/** 登记「本轮之后还剩」：集合外多一项、少一项 ⇒ **真抛**（L392 是关闭的两项，不是举例）。 */
export function assertRemainingItems(items: readonly string[]): readonly string[] {
  if (!Array.isArray(items)) throw new Error('入参须是字符串数组：初始化清单.md L392「本轮之后还剩」');
  for (const item of items) {
    if (!REMAINING_AFTER_THIS_ROUND.includes(item)) {
      throw new Error(`「${String(item)}」不在 L392 的两项里（初始化清单.md L392），不许往清单上加项`);
    }
  }
  if (items.length !== REMAINING_AFTER_THIS_ROUND.length) {
    throw new Error(`L392 恰两项，收到 ${String(items.length)} 项：**她的第一句话**(产品级)· **统一初始激活值的数**(标定期)`);
  }
  return items;
}
