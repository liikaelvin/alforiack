/**
 * connect.ts —— **接通**(编译产出 → 状态 → 注入)的形状(阶段"接通";纯类型)
 *
 * 出处:`team/spec-connect.md` §2(数据流逐段)／§4(不依赖数值规则的四件)。
 *
 * ⚠️ **数值合成规则＝`Q-004` 待所有者批** ⇒ 本文件**不出现任何合成式／常数**;
 *   凡需要数值的地方一律 `value: null` ＋ 未定原因。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
/** **数据流的一段**(逐段落档:来源 → 去向 → 读数 ＋ 哈希)。 */
export interface FlowStage {
    readonly id: string;
    readonly from: string;
    readonly to: string;
    /** 该段的读数(**可核**;R-015)。 */
    readonly reading: string;
    readonly sha256: string;
}
/** **产出 → 状态** 的字段落位(数值**留空**;合成规则待批)。 */
export interface ProduceToStatePlacement {
    readonly parameterId: string;
    /** **恒为 `null`**:合成规则未批 ⇒ 不填任何数值。 */
    readonly value: null;
    readonly reason: string;
}
/** **断面贯通**读数:初始值／更新值如何进入注入断面。 */
export interface SectionContinuity {
    readonly section: '表达六维';
    readonly initial: string;
    readonly updated: string;
    readonly changed: boolean;
    readonly initialFnv1a64: string;
    readonly updatedFnv1a64: string;
}
/** 一个**状态差异**读数。 */
export interface StateDiff {
    readonly field: string;
    readonly before: string;
    readonly after: string;
    readonly changed: boolean;
}
/** 接通留档(逐字节可比较 ⇒ 负控制可比)。 */
export interface ConnectRecord {
    readonly recordVersion: number;
    readonly structureNote: string;
    readonly stages: readonly FlowStage[];
    readonly produceToState: readonly ProduceToStatePlacement[];
    readonly sectionContinuity: SectionContinuity;
    readonly stateDiff: readonly StateDiff[];
    readonly injectionDiff: readonly StateDiff[];
    readonly pending: readonly {
        readonly id: string;
        readonly reason: string;
    }[];
}
