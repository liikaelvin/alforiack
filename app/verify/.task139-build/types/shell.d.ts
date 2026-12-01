/**
 * shell.ts —— **产品壳/本地界面**的形状(后段 P1／P2;纯类型)
 *
 * 出处:后段工作包 P1(界面**只呈现不操作**)／P2(**档案冻结、无"再改"**)。
 * ⚠️ P5(痕迹闭环)＝**待 `Q-008`**,不得自定。
 */
/** **呈现项**:界面能拿到的只有"读出来的东西"(没有动作)。 */
export interface PresentationItem {
    readonly label: string;
    readonly value: string;
}
/** **只呈现**的界面描述(**无任何动作入口**:没有 onClick／没有 mutator)。 */
export interface Presentation {
    readonly kind: 'presentation-only';
    readonly title: string;
    readonly items: readonly PresentationItem[];
}
/** **档案冻结**读数:同一份档案在一次运行前后**哈希不变**。 */
export interface ArchiveFreezeReading {
    readonly path: string;
    readonly beforeSha256: string;
    readonly afterSha256: string;
    readonly frozen: boolean;
    readonly writePaths: readonly string[];
}
