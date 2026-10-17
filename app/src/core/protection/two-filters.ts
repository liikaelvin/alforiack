/**
 * core/protection/two-filters.ts —— **两条约束**：安全层 ／ 上帝阻止（在次元壁这一处求值）
 *
 * ## 逐字依据（行号本机实测）
 * - `修订档案.md` **L118**「**安全层**(保护人与她)/ **上帝阻止**(保护世界的成立)——**理由不是同一条**」
 * - `世界系统.md` **L778**「这个过滤器**不是一层**,它也没有一条自己的"边"」
 * - `世界系统.md` **L780**「**上帝行为阻止是「世界法则」对写入的过滤**,它和§9.2 第一行的安全层是**两种约束**」
 * - `世界系统.md` **L782**（表头「条文在哪／形状」）／**L784**（安全层行）／**L785**（上帝阻止行）
 *
 * ## 本件只落结构（不新取值、不加写入口）
 * ① 过滤器＝**闭集恰 2**（安全层／上帝阻止），两条**理由不同**；
 * ② 每条的**条文出处**与**形状**逐字登记（L784／L785），**不互换、不合并**；
 * ③ 表外名字 ⇒ **`未载`**（不猜、不归到任一侧）；
 * ④ 判定类型里**没有「理由相同」这一态**；
 * ⑤ 它是**过滤器**，**不是一层**、**没有一条自己的边**（L778）。
 *
 * ⚠️ **共同点不在此重复登记**：L787「它们都是判定,不是模块」／L788「它只在写入被允许之前发生」
 * 已由 `core/world/miss-world15.ts`（`JUDGMENT_NOT_MODULE_RULE`／`BEFORE_WRITE_ALLOWED_RULE`）持有，
 * 本件**只引用其路径，不另写一遍**（一数据一登记）。
 */

/** 过滤器名①（`修订档案.md` L118 逐字）。 */
export const FILTER_SAFETY = '安全层';

/** 过滤器名②（L118 逐字）。 */
export const FILTER_GOD = '上帝阻止';

/** 理由①（L118 逐字「(保护人与她)」）。 */
export const REASON_SAFETY = '保护人与她';

/** 理由②（L118 逐字「(保护世界的成立)」）。 */
export const REASON_GOD = '保护世界的成立';

/** 两条理由的判据句（L118 逐字片段）。 */
export const REASON_RULE = '理由不是同一条';

/** 性质（L778 逐字片段）。 */
export const NOT_A_LAYER = '不是一层';

/** 两者关系的判据句（L780 逐字片段）。 */
export const TWO_CONSTRAINTS = '两种约束';

/** 过滤器闭集（**恰 2**）。 */
export const TWO_FILTERS = ['安全层', '上帝阻止'] as const;

/** 闭集之外（**恒空**：没有第三个已载过滤器）。 */
export const OTHER_FILTERS: readonly string[] = [];

/** 登记行：条文出处＋形状（L784／L785 逐字片段；**两列不可互换**）。 */
export const FILTER_ROWS = [
  {
    filter: FILTER_SAFETY,
    ruleWhere: 'safe_rules',
    ruleNote: '(档案里,只读)',
    shape: '每一条写入路径上的约束',
    sourceLine: 784,
  },
  {
    filter: FILTER_GOD,
    ruleWhere: '世界法则',
    ruleNote: '',
    shape: '在次元壁这一处求值',
    sourceLine: 785,
  },
] as const;

export type TwoFilter = (typeof TWO_FILTERS)[number];

/** 判定结果：**没有「理由相同」这一态**。 */
export type FilterReasonVerdict = '理由不同' | '未载';

export interface FilterReasonDecision {
  /** 该过滤器的理由（表外为空串；**不默认填任一侧**）。 */
  readonly reason: string;
  /** 理由是否与另一条「同一条」（**恒 `false`**：L118）。 */
  readonly sameAsOther: boolean;
  readonly verdict: FilterReasonVerdict;
}

/**
 * 这条过滤器的理由是什么。
 * - 在册两条 ⇒ 各自理由、`sameAsOther: false`；
 * - 表外 ⇒ `未载`／空理由（**不归到任一侧**）。
 */
export function judgeFilterReason(filter: string): FilterReasonDecision {
  if (filter === FILTER_SAFETY) {
    return { reason: REASON_SAFETY, sameAsOther: false, verdict: '理由不同' };
  }
  if (filter === FILTER_GOD) {
    return { reason: REASON_GOD, sameAsOther: false, verdict: '理由不同' };
  }
  return { reason: '', sameAsOther: false, verdict: '未载' };
}

/** 取某条的登记行（表外 ⇒ `未载`，不给默认行）。 */
export function filterRowOf(filter: string): (typeof FILTER_ROWS)[number] | '未载' {
  return FILTER_ROWS.find((row) => row.filter === filter) ?? '未载';
}
