/**
 * core/memory/bias-scope-division.ts —— **评价偏见 vs 成长滤镜：作用域划分（否则同一份证据算两次）**（资产 `记忆系统.md` L684–L693）
 * 出处（原样句）：L686「两者都影响她读新经历的方式,所以必须划清,否则是同一份证据算两次:」；
 * L690「| **评价偏见** | **感情状态**(当前值) | 小时 | **她此刻的心情** |」；
 * L691「| **成长滤镜** | **核心记忆**(成长值) | 年 | **她成为谁** |」；
 * L693「判据:前者的输入是"这几个月我们怎么样",后者的输入是"我经历过什么定义了我"。」
 * 本条补什么：改前 `grep -rn "作用域\|成长滤镜" app/src/core/memory --include=*.ts` ⇒ **0 命中** ⇒ 两个派生量的作用域
 * 无处可查：同一份证据可以被两侧同时消费而不被发现（L686 点名的「算两次」）。
 * 现函数**只判**——不改评价口径、不动表达 ⇒ **不是写入口**。
 * 数值纪律（R9）：本文件**不含数值常量**；「小时／年」＝L690–L691 原样时标，不是本件取值。
 */
/** L686 原样句（禁令：同一份证据算两次）。 */
export const SCOPE_SAME_EVIDENCE_TWICE = '两者都影响她读新经历的方式,所以必须划清,否则是同一份证据算两次';
/** L693 原样判据句。 */
export const SCOPE_CRITERION = '前者的输入是"这几个月我们怎么样",后者的输入是"我经历过什么定义了我"';
/** L690–L691 两行（`line` 只作出处标注；「小时／年」为原样时标）。 */
export const SCOPE_ROWS = [
  { name: '评价偏见', reference: '感情状态(当前值)', span: '小时', scope: '她此刻的心情', line: 690 },
  { name: '成长滤镜', reference: '核心记忆(成长值)', span: '年', scope: '她成为谁', line: 691 },
] as const;

/** 一次作用域申报：`name`＝哪个派生量，`reference`＝参照系，`scope`＝作用域。 */
export interface ScopeSpec { readonly name: string; readonly reference: string; readonly scope: string }

/**
 * 核对作用域是否被划清（**只判，不写**）。
 * - `name` 不在 L690–L691 两行 ⇒ **抛错**（不代拟第三个派生量）；
 * - `reference`／`scope` 与该行不符 ⇒ **抛错**（参照系或作用域串了＝L686 的「算两次」）；
 * - 任一为空 ⇒ **抛错**（不许留空顶替）。
 */
export function requireScopeDivision(spec: ScopeSpec): string {
  const row = SCOPE_ROWS.find((candidate) => candidate.name === spec.name);
  if (row === undefined) {
    throw new Error(`作用域只有两个派生量(L690–L691):${SCOPE_ROWS.map((candidate) => candidate.name).join('／')};收到 ${JSON.stringify(spec.name)}`);
  }
  for (const [field, value] of [['reference', spec.reference], ['scope', spec.scope]] as const) {
    if (typeof value !== 'string' || value.trim() === '') throw new Error(`作用域申报的 ${field} 不得为空(L693:判据是输入来源)`);
  }
  if (spec.reference !== row.reference || spec.scope !== row.scope) {
    throw new Error(`${SCOPE_SAME_EVIDENCE_TWICE}(L686):${row.name} 应为 ${row.reference}／${row.scope},收到 ${spec.reference}／${spec.scope}`);
  }
  return SCOPE_CRITERION;
}
