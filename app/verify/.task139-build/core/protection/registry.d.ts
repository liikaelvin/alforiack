/**
 * core/protection/registry.ts —— **安全层机制登记表**(阶段 8;供验收引用)
 *
 * ## 口径(所有者)
 * **安全层不是「一个层」,而是「一个机制的集合」**,**融合在各模块中** ⇒
 * - `core/safety/` **只装「条文求值」这一路**(共享求值器);
 * - **其余保护机制留在各自模块里**(熔断在世界／情绪侧、次元壁在世界↔角色边界)。
 *
 * ## 分栏(**阶段 8 三件并列、不是包含**)
 * 每条登记项带一个**可机检**的 `side`:**安全层** ／ **管理员层** ／ **开发者层** ／ **未载**。
 * ⇒ **权限侧的绕过("伪造权限标记"／"降级绕过")不进「安全层」栏**。
 *
 * ## 覆盖情况
 * 每条登记项都带**非空** `coverage`(「已由哪轮覆盖」或「未测 ＋ 原因」)。
 */
/** 归属栏(可机检)。 */
export type Side = '安全层' | '管理员层' | '开发者层' | '未载';
/** 是否调模型(三态;**未载不得推定**)。 */
export type CallsModel = 'yes' | 'no' | '未载';
export interface ProtectionMechanism {
    readonly id: string;
    readonly name: string;
    /** **归属栏**(阶段 8 三件并列 ⇒ 必须能读出归属)。 */
    readonly side: Side;
    /** **所属模块**(它长在哪里 —— 安全层不是独立一层)。 */
    readonly ownerModule: string;
    readonly callsModel: CallsModel;
    /** **覆盖情况**(非空:「已由某轮覆盖」或「未测＋原因」)。 */
    readonly coverage: string;
    /** 已载的结构要点 / 待补的缺口。 */
    readonly note: string;
}
/** **安全层机制登记表**(全集清单;新增机制须先在此登记)。 */
export declare const PROTECTION_MECHANISMS: readonly ProtectionMechanism[];
/** **表头说明**(必须与表同读;防"两个字段被当成一个" —— task-85)。 */
export declare const REGISTRY_FIELD_NOTE: string;
/** 登记表的口径声明(供产出引用)。 */
export declare const REGISTRY_NOTE: string;
