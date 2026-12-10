/**
 * core/memory/architecture-docking.ts —— **§八 与三部分架构的对接表（四行）**（资产 `记忆系统.md` L414–L421）
 *
 * ## 出处（原样句）
 * L414「# 八、与三部分架构的对接」；L418「| **档案** | 提供记忆的**初始分类框架**和**检索敏感度参数** |」；
 * L419「| **长期记忆** | **记忆系统本身即长期记忆模块**(与日记并列的另一张表) |」；
 * L420「| **缓存数据** | 接收**当前检索到的**记忆片段供推演;**检索后的激活值更新写回记忆库** |」；
 * L421「| **模型** | 读取注入的记忆片段,推演角色的表达 |」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn "初始分类框架|检索敏感度|长期记忆模块" app/src/core/memory` ⇒ **0 命中** ⇒
 * 本模块与另外三部分（档案／缓存／模型）的**四行对接方式**无处可查：
 * 可以把「记忆系统」实现成长期记忆的**旁支**、或让档案不提供分类框架而由记忆库自造分类，**代码不报错**。
 *
 * ## 数值纪律（R9）：本文件**不含数值常量**；`414/418–421` 只是资产行号标注。
 */

/** L416–L421：四行对接（`line` 只作出处标注）。 */
export const ARCHITECTURE_DOCKING = [
  { part: '档案', docking: '提供记忆的初始分类框架和检索敏感度参数', line: 418 },
  { part: '长期记忆', docking: '记忆系统本身即长期记忆模块(与日记并列的另一张表)', line: 419 },
  { part: '缓存数据', docking: '接收当前检索到的记忆片段供推演;检索后的激活值更新写回记忆库', line: 420 },
  { part: '模型', docking: '读取注入的记忆片段,推演角色的表达', line: 421 },
] as const;

/** 一次对接申报：`part`＝哪一部分，`claim`＝申报的对接方式（须与表行逐字一致，空白归一）。 */
export interface DockingSpec { readonly part: string; readonly claim: string }

const norm = (text: string): string => text.replace(/[\s`*|]/gu, '');

/**
 * 对接表逐行核对（L416–L421，**只判**）。
 * - `part` 不在四行内（第五部分／自造部分）⇒ **抛错**；
 * - `claim` 与表行不一致（改写／省略后半句）⇒ **抛错**（不代拟对接方式）。
 */
export function requireDocking(spec: DockingSpec): string {
  const row = ARCHITECTURE_DOCKING.find((item) => item.part === spec.part);
  if (row === undefined) {
    throw new Error(`与三部分架构的对接只有四行(L418–L421:${ARCHITECTURE_DOCKING.map((item) => item.part).join('／')});收到 ${JSON.stringify(spec.part)}`);
  }
  if (norm(spec.claim) !== norm(row.docking)) {
    throw new Error(`「${row.part}」的对接方式与资产 L${String(row.line)} 不一致:${JSON.stringify(row.docking)}`);
  }
  return row.docking;
}
