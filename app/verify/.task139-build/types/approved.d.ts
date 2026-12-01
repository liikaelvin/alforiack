/**
 * approved.ts —— **已批准数值**的形状(纯类型)
 *
 * 出处:`team/values-proposal-stage3.md`(第三版);批准:Lead **L-51**。
 * 数据落在 `app/data/approved-values-stage3.json`(**集中一处**)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
/** 依据强度档位。 */
export type ValueTier = '②' | '③';
/** 一条已批准数值(带**可机检**的来源标注 —— R8)。 */
export interface ApprovedValue {
    readonly id: string;
    readonly name: string;
    /** 档位(②/③)。 */
    readonly tier: ValueTier;
    /** 批准日期(`YYYY-MM-DD`)。 */
    readonly approvalDate: string;
    /** 批准引用(如 `L-51`)。 */
    readonly approvalRef: string;
    /** 指向该提案(文件路径)。 */
    readonly proposal: string;
    /** 指向该提案的**节**。 */
    readonly proposalSection: string;
    /** 取值(标量或结构;`w` 这类「不推」项为 `null`)。 */
    readonly value: unknown;
    readonly unit: string;
    readonly note: string;
}
/** 「不推」的项(**必须保持留空**,不得填任何数值)。 */
export interface NotProposedItem {
    readonly id: string;
    readonly name: string;
    readonly reason: string;
    readonly source: string;
    readonly proposalSection: string;
    readonly value: null;
}
/** 已批准数值文件的整体形状。 */
export interface ApprovedValuesFile {
    readonly meta: {
        readonly approvalRef: string;
        readonly approvalDate: string;
        readonly proposal: string;
    };
    readonly values: readonly ApprovedValue[];
    readonly notProposed: readonly NotProposedItem[];
}
