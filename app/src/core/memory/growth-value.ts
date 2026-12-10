/**
 * core/memory/growth-value.ts —— **成长值：各条偏移之和（不取平均）／整体封顶／不单独存储**（`记忆系统.md` L564–607）
 *
 * ## 出处（原样句）
 * L569「     成长值              ← ⚙ 派生量」；L574「> **它是核心记忆表的函数,所以是 `⚙ 派生量`——只能重算,不能单独写。**」；
 * L605「| 一 | **每条核心记忆携带一个 29 维偏移向量**——由**模型**在生成那条记忆时一并给出 |」；
 * L606「| 二 | **成长值 = 各条偏移之和**——不取平均,**因为每条都是独立的一次成长** |」；L607「| 三 | **整体封顶**——否则 5 条叠加会顶穿 |」。
 * ## 数值纪律（R9）
 * - 本文件**不含任何数值常量**：维数（「29 维」）**只作引文、不写死**——各条向量长度由调用方给，只校验**一致**。
 * - 「整体封顶」的**形式**文档未载（逐维 or 整体范数 ⇒ `spec-growth-filter.md` §6-B 列**待所有者审**）⇒ 由调用方以 `cap` 传入；
 *   **缺 ⇒ 不施加**（`capped:false` ＋ `capNote` 写明「未载」），**不代拟**。
 * ## 本文件补的是什么
 * 改前：`app/src` 内「成长值」只在引文／注释里出现（`core/compile/param-ranges-derived.ts` 的 `basisRef`、
 * `core/expression.ts:350` 的消费者声明、`core/init/core-memory-empty.ts` 的引文）⇒ **求和落点为空**。
 * 现在：`computeGrowthValue` 只**算**（派生量：不落盘、不单独存储）——**不是写入口**；**不碰** `#90 实际底色`
 * 的滤镜函数（那是 `app/reports/spec-growth-filter.md` 的地盘）。
 */
export const GROWTH_VALUE_IS_DERIVED = '它是核心记忆表的函数,所以是 ⚙ 派生量——只能重算,不能单独写';
export const GROWTH_VALUE_SUM_RULE = '成长值 = 各条偏移之和——不取平均,因为每条都是独立的一次成长';
export const GROWTH_VALUE_CAP_UNDETERMINED = '整体封顶(L607)的形式未载(逐维 or 整体范数 ⇒ spec-growth-filter.md §6-B 待所有者审)⇒ 未施加,不代拟';
/** 参与求和的**一节核心记忆**：一个 id ＋ 一条偏移向量（L605）。 */
export interface GrowthValueRow {
  readonly id: string;
  readonly offsetVector?: readonly number[];
}
/** 一次「重算成长值」的留档（**派生量**：不落盘、不单独存储）。 */
export interface GrowthValueOutcome {
  readonly value: readonly number[]; readonly summedIds: readonly string[]; readonly derived: boolean;
  readonly notStored: boolean; readonly capped: boolean; readonly capNote: string; readonly ruleNote: string;
}
/** 重算成长值＝各条偏移向量**逐分量相加**（L606「不取平均」）。拒收（**真报错**）：缺向量（**不顶成 0**）／空向量／分量非有限数／维数不一致／封顶返回形状不合。 */
export function computeGrowthValue(rows: readonly GrowthValueRow[], cap?: (vector: readonly number[]) => readonly number[]): GrowthValueOutcome {
  if (!Array.isArray(rows)) throw new Error('核心记忆表必须是数组(L567)');
  const ids = rows.map((row: GrowthValueRow) => row.id);
  if (new Set(ids).size !== ids.length) throw new Error('核心记忆表的 id 不得重复');
  let value: number[] = [];
  rows.forEach((row: GrowthValueRow, index: number) => {
    const vector = row.offsetVector;
    if (vector === undefined) throw new Error(`核心记忆表的每一行都必须携带偏移向量(记忆系统.md L605):${row.id} 缺 ⇒ 不顶成 0,不代拟`);
    if (vector.length === 0) throw new Error(`偏移向量不得为空(L605):${row.id}`);
    if (vector.some((n) => !Number.isFinite(n))) throw new Error(`偏移向量的分量必须是有限数(L605):${row.id}`);
    if (index === 0) { value = [...vector]; return; }
    if (vector.length !== value.length) throw new Error(`各条偏移向量的维数必须一致(L606「各条偏移之和」):${row.id} 是 ${String(vector.length)},首条是 ${String(value.length)}`);
    vector.forEach((n, d) => { value[d] = (value[d] ?? 0) + n; });
  });
  const base = { summedIds: ids, derived: true, notStored: true, ruleNote: GROWTH_VALUE_SUM_RULE };
  if (cap === undefined) return { ...base, value, capped: false, capNote: GROWTH_VALUE_CAP_UNDETERMINED };
  const capped = cap(value);
  if (!Array.isArray(capped) || capped.length !== value.length || capped.some((n) => !Number.isFinite(n))) throw new Error('封顶函数必须返回同维、逐分量为有限数的向量(L607)');
  return { ...base, value: capped, capped: true, capNote: '整体封顶由调用方施加(L607)' };
}
