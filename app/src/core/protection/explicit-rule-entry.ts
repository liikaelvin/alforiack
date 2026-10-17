/**
 * core/protection/explicit-rule-entry.ts —— **明文：规则是显式的条目**（「未见211·安全/边界（第七组）」第①条）
 *
 * 出处（逐字）：`理论总纲.md` L442「## 二、法律的六条性质」／L446 表头「| # | 性质 | 含义 | 反例 |」／
 * L448 行一 明文／L462「**安全规则是一张表。** 每一条写成同一个形状:」／L465 形状／L470「**它是声明式的,不是过程式的。**」。
 * 缺口：第四组（`write-path-coverage.ts`）只落了 L449／L450／L451；**L448／L452／L453 三条在代码侧无任何可判面**。
 *
 * 本件做什么（**只落结构：闭集 ＋ 负存在性**；**不新增写入口**；**不裁定规则表已完整/已生效**）：
 * ① 性质行逐字落常量；② 规则表五条逐字落 `RECORDED_RULE_ENTRIES`（对 L475~L479 第一列）；
 * ③ L480「管理员 → 日记备份」**已被 L481 标过期** ⇒ 另记 `EXPIRED_RULE_ROW`，**不入闭集**；
 * ④ `judgeRuleEntry()`：在闭集 ⇒ `明文条目`；表外 ⇒ `未载`（**不猜**）；判定类型里**没有"隐含逻辑也算"这一态**。
 */

/** 性质行（逐字；`理论总纲.md` L448）。 */
export const EXPLICIT_RULE_PROPERTY = {
  name: '**明文**',
  ordinal: '一',
  text: '规则是**显式的条目**,不是散落在代码里的隐含逻辑',
  counterexample: '"这段逻辑里恰好没有危险分支"',
  sourceLine: 448,
} as const;

/** 规则形状（逐字；L465）。 */
export const RULE_ENTRY_SHAPE = '规则 = ( 适用路径, 前置条件, 后果 )';

/** 声明式口径（逐字；L470）。 */
export const RULE_ENTRY_DECLARATIVE = '**它是声明式的,不是过程式的。**';

/** 规则表五条（逐字；`path` 对 L475~L479 第一列）。 */
export const RECORDED_RULE_ENTRIES: readonly { readonly path: string; readonly sourceLine: number }[] = [
  { path: '角色层 → 档案', sourceLine: 475 },
  { path: '角色层 → 安全状态', sourceLine: 476 },
  { path: '任何层 → 已有记忆的分数', sourceLine: 477 },
  { path: '外界 → 情绪值 / 感情值', sourceLine: 478 },
  { path: '任何层 → 她的人格', sourceLine: 479 },
];

/** L480 那一行**已被 L481 标过期** ⇒ 不入闭集（旧设计残留，不得作依据）。 */
export const EXPIRED_RULE_ROW = { path: '管理员 → 日记备份', sourceLine: 480, supersededBy: 481, reason: '**旧设计残留**，不得作依据' } as const;

/** 判定两态：**没有"隐含逻辑也算明文"这一态**。 */
export interface RuleEntryVerdict {
  readonly verdict: '明文条目' | '未载';
  readonly code: string;
  readonly reason: string;
}

/** 在册 ⇒ 明文条目；表外 ⇒ 未载（**不猜、不当成"该规则不存在"**）。 */
export function judgeRuleEntry(path: string): RuleEntryVerdict {
  const hit = RECORDED_RULE_ENTRIES.find((r) => r.path === path);
  if (hit === undefined) return { verdict: '未载', code: 'rule-entry-unrecorded', reason: '该路径不在规则表闭集内 ⇒ 未载(不猜、不推定该规则不存在)' };
  return { verdict: '明文条目', code: 'rule-entry-explicit', reason: `${hit.path} ⇒ 显式条目(理论总纲.md L${hit.sourceLine};本件只转记)` };
}

/** 口径声明（供产出引用）：表外一律 `未载` —— "没写在表里" ≠ "不存在这条规则"。 */
export const EXPLICIT_RULE_NOTE = '明文＝显式条目;表外一律 `未载`("没写在表里" ≠ "不存在这条规则");本件不裁定规则表已完整/已生效';
