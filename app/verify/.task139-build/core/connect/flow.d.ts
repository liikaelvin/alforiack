/**
 * core/connect/flow.ts —— **接通**:编译产出 → 状态 → 注入(spec-connect §4 四件)
 *
 * ## 本轮范围(不依赖 `Q-004` 的部分)
 * 1. **数据流接线**:逐段落档(来源／去向／读数／哈希);
 * 2. **断面组装贯通**:初始值／更新值**如何进入注入断面**(用产品既有 `renderExpression`);
 * 3. **读数与留档**:状态 diff ＋ 注入 diff;
 * 4. **负控制**:同输入两次运行**逐字节相同**(由 CLI 跑两次比 SHA)。
 *
 * ## 硬边界(逐条守住)
 * - ❌ **不自定数值合成规则**:本文件**没有任何合成式与常数**;凡需数值处一律 `null` ＋ 未定原因;
 * - ❌ **不填任何数值**;**不改判定逻辑**;**越界项报「待前置」**。
 * - **拔掉产出后必须显式报错**(不得静默用默认值)⇒ `composeStateFromProduction()` 在产出缺失时抛错。
 */
import type { ExpressionProfile } from '../../types/expression.js';
import type { ProduceToStatePlacement, SectionContinuity, StateDiff } from '../../types/connect.js';
/** **待前置**(应只有一条:数值合成规则)。 */
export declare const CONNECT_PENDING: readonly {
    readonly id: string;
    readonly reason: string;
}[];
/** 一条"产出项"的最小形状(来自编译链;**只带 id,不带数值**)。 */
export interface ProducedParameterRef {
    readonly id: string;
    /** 编译链给的值:**当前恒为 `null`**(数值层未落地)⇒ 本层原样透传,不合成。 */
    readonly value: number | null;
    readonly valueReason?: string;
}
/**
 * **产出 → 状态**:逐项落位。
 * ★ 产出缺失(空数组)⇒ **抛错**(不得静默用默认值);`value === null` ⇒ 原样记为未定。
 */
export declare function composeStateFromProduction(produced: readonly ProducedParameterRef[]): readonly ProduceToStatePlacement[];
/** 从状态断面里取"表达六维"的输入(状态里没给 ⇒ 抛错,不用默认值)。 */
export declare function stateProfile(state: {
    readonly expression?: ExpressionProfile;
}): ExpressionProfile;
/** 注入断面(用**产品既有**渲染器 ⇒ 形态与阶段 1/2 一致)。 */
export declare function injectionSection(state: {
    readonly expression?: ExpressionProfile;
}): string;
/** **断面贯通**读数:初始值／更新值如何进入注入断面。 */
export declare function sectionContinuity(initial: {
    readonly expression?: ExpressionProfile;
}, updated: {
    readonly expression?: ExpressionProfile;
}): SectionContinuity;
/** 状态 diff(逐字段比较;值以字符串形态呈现,便于逐字节比较)。 */
export declare function diffProfiles(before: ExpressionProfile, after: ExpressionProfile): readonly StateDiff[];
/** 注入 diff(逐行比较两个注入断面)。 */
export declare function diffSections(before: string, after: string): readonly StateDiff[];
/** 内容哈希(确定性;用于读数与负控制比较)。 */
export declare function fnv1a64Hex(text: string): string;
