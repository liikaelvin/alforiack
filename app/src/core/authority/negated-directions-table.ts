/**
 * core/authority/negated-directions-table.ts —— **第七章·边界:已被否定的方向**：这张表 ≠ 遗漏清单（「未见211·安全/边界（第十五组）」①）
 * 依据（原样句，行号实测 `理论总纲.md`）：L668「# 第七章 · 边界:已被否定的方向」／
 * L670「这张表比"遗漏清单"更值钱,因为**它防止走回头路**。」
 * 口径：**只落结构**（两件闭集恰 2／之外恒空／判定无「等价」态）——**不新取值**：
 * 两表各自的条数、逐行内容、价值差的量**资产未给** ⇒ 本件**一个都不写**（此处缺依据）。
 */

/** L668 章名：这一章的名字本身就是一条**否决**（边界＝已被否定的方向）。 */
export const NEGATED_TABLE_HEADLINE = '边界:已被否定的方向';

/** L670 被对照的那一件：**遗漏清单**。 */
export const TABLE_COMPARED_TO = '遗漏清单';

/** L670 这张表的用处：**防止走回头路**。 */
export const TABLE_PURPOSE = '它防止走回头路';

/** L668／L670 两件闭集：**恰 2**（已被否定的方向／遗漏清单）。 */
export const TABLE_KINDS = ['已被否定的方向', '遗漏清单'] as const;

/** **恒空**：闭集之外的第三件表（填一条＝多出一种"这张表"。 */
export const OTHER_TABLE_KINDS: readonly string[] = [];

/** 判定三态。**类型里没有「等价」这一态**（两件表不互相替代）。 */
export type NegationTableVerdict = '已被否定的方向' | '遗漏清单' | '未载';

export interface NegationTableDecision {
  readonly verdict: NegationTableVerdict;
  readonly barrier: boolean;
  readonly code: string;
}

/** 判一张候选表：`已被否定的方向`⇒拦回头路；`遗漏清单`⇒**明确不是**这张表；表外 ⇒ `未载` 且**不默认当成否决表**。 */
export function judgeTableKind(kind: string): NegationTableDecision {
  if (kind === NEGATED_TABLE_HEADLINE) {
    return { verdict: '已被否定的方向', barrier: true, code: 'negated-directions-table' };
  }
  if (kind === TABLE_COMPARED_TO) {
    return { verdict: '遗漏清单', barrier: false, code: 'omission-list-not-barrier' };
  }
  return { verdict: '未载', barrier: false, code: 'table-kind-unrecorded' };
}
