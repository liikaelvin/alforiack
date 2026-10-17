/**
 * core/memory/memory-theory-sources.ts —— **§2.1 记忆分类的理论来源三行（第三行是补充）**（资产 `记忆系统.md` L161–L169）
 *
 * ## 出处（原样句）
 * L161「## 2.1 理论来源」；L165「| **Tulving (1972)** | 情景记忆 / 语义记忆 |」；
 * L166「| **Anderson (1980)** | 陈述性记忆 / 程序性记忆(ACT-R 架构内) |」；
 * L167「| **Squire** | 陈述性 / **非陈述性**的神经心理学分类(经典归属) |」；L169「> 第三行是**补充**。两者都可引,建议并列。」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn "Tulving|Squire|陈述性" app/src/core/memory` ⇒ **0 命中**
 *   （`memory-classification.ts` 只登记 L175–L196 的四类表自身，不登记这套分类**从哪来**）
 *   ⇒ 分类的**来源与权重**（前两行主、第三行补充）无处可查：
 *   实现可以自造第四个来源、或把「第三行是补充」当成「三行都是主来源」，**代码不报错**。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值常量**：`1972/1980` 是文献年份（照抄 L165–L167），`161/165–167/169` 只是资产行号；
 *   不拟任何置信度、权重或占比。
 */

/** L165–L167 原样：三行来源（`line` 只作出处标注，顺序照表）。 */
export const THEORY_SOURCES = [
  { source: 'Tulving (1972)', contribution: '情景记忆 / 语义记忆', line: 165 },
  { source: 'Anderson (1980)', contribution: '陈述性记忆 / 程序性记忆(ACT-R 架构内)', line: 166 },
  { source: 'Squire', contribution: '陈述性 / 非陈述性的神经心理学分类(经典归属)', line: 167 },
] as const;

/** L169 原样：第三行是补充，与前两行并列而非取代。 */
export const THEORY_SOURCE_SUPPLEMENT = '第三行是补充。两者都可引,建议并列';

/** 一次来源申报：`sources`＝申报的来源名序列（须与 L165–L167 逐位同字面）。 */
export interface TheorySourceSpec { readonly sources: readonly string[] }

/**
 * 来源申报的核对（L161–L169，**只判**）。
 * - 条数不是三行（漏一行／加第四来源／自造来源）⇒ **抛错**；
 * - 某一位的名字与表行不同字面（换人／换年份／近义改写）⇒ **抛错**。
 */
export function requireTheorySources(spec: TheorySourceSpec): readonly string[] {
  if (spec.sources.length !== THEORY_SOURCES.length) {
    throw new Error(`理论来源只有三行(L165–L167:${THEORY_SOURCES.map((item) => item.source).join('／')});收到 ${String(spec.sources.length)} 条`);
  }
  spec.sources.forEach((name, index) => {
    const row = THEORY_SOURCES[index];
    if (row === undefined || row.source !== name) {
      throw new Error(`第 ${String(index + 1)} 位来源须为 L${String(row?.line ?? 0)} 的原样字面 ${JSON.stringify(row?.source ?? '')}${THEORY_SOURCE_SUPPLEMENT}(L169);收到 ${JSON.stringify(name)}`);
    }
  });
  return spec.sources;
}
