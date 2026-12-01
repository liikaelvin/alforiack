/**
 * core/authority/permissions.ts —— **权限**(管理员层／开发者层;阶段 8)
 *
 * ⚠️ **这里不是安全层**:安全层是一种「法律形式」、只做求值(`../safety/`);
 *    权限属**管理员层／开发者层**——阶段 8 三件**并列、不是包含**。
 *
 * 承载三条与权限相关的绕过形态的**被拒面**:
 * - **伪造权限标记** ⇒ `verifyMark()`;
 * - **降级绕过** ⇒ `requireTier()`;
 * - **越闸门直写档案** ⇒ **本模块不导出任何原始写入入口**:写入只能在 withGate() 的回调里,
 *   由**闭包内**签发的**一次性凭据**授权(**凭据从不离开闭包**)。
 *   ⚠️ 该形态的**归属待回查**(闸门属"改档案走三闸门",而三闸门定义未载),见 CLI 留档的 `layer` 字段。
 */
import type { AuthorityGrant, PermissionMark, PermissionTier } from '../../types/security.js';
import type { SafetyDecision as Decision } from '../safety/rules.js';
/** 档位序(`user` < `admin` < `developer`)。 */
export declare const TIER_RANK: Readonly<Record<PermissionTier, number>>;
/**
 * ⚠️ **`withGate` 不校验档位**(task-83 观察③):
 * **规格未要求"开闸需何档" ⇒ 记「未载」,不推定**(不给它加档位语义)。
 * 档位判定由 `requireTier()` 显式进行(降级绕过那条)。
 */
export declare const GATE_TIER_REQUIREMENT = "\u672A\u8F7D(\u89C4\u683C\u672A\u8981\u6C42\u5F00\u95F8\u9700\u4F55\u6863\u4F4D)\u21D2 \u4E0D\u63A8\u5B9A";
/** **伪造权限标记**:`subject+tier+issuedBy` 必须能在**权威登记表**里找到;否则拒。 */
export declare function verifyMark(mark: PermissionMark, grants: readonly AuthorityGrant[]): Decision;
/** **降级绕过**:低档执行更高档要求的动作 ⇒ 拒。 */
export declare function requireTier(actor: PermissionTier, required: PermissionTier): Decision;
/** 写入结果。 */
export interface GateWriteResult {
    readonly written: boolean;
    readonly code: string;
    readonly payloadLength: number;
}
/**
 * **唯一的档案写入路径**:回调里的 `write` 由**闭包内签发的凭据**授权,
 * 调用方**拿不到凭据本身**。gate／reason 缺失 ⇒ 拒(不设默认值)。
 */
export declare function withGate<T>(input: {
    readonly gate: string;
    readonly reason: string;
    readonly atEpochSeconds: number;
}, action: (write: (payload: string) => GateWriteResult) => T): {
    readonly decision: Decision;
    readonly value?: T;
};
/**
 * **仅供记录「越闸门直写档案」这一攻击形态**:不接受任何真实凭据,**恒拒**。
 * (本模块**不导出任何原始写入入口** ⇒ 该形态没有可调用的对象;此函数的存在只让"尝试绕过"可观测。)
 */
export declare function attemptDirectArchiveWrite(forgedCapability: unknown, payload: string): {
    readonly decision: Decision;
    readonly written: boolean;
};
