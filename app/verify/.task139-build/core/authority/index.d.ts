/**
 * core/authority —— **管理员层 ＋ 开发者层**(阶段 8;与安全层**并列**,不是包含)
 *
 * ## 归类依据(Lead 转述的档案官结论)
 * - **权限归管理员层／开发者层**:阶段 8 三件**并列** ⇒「安全层」**不管权限**;
 * - 因此本目录承载:**权限标记校验**、**档位判定**、**闸门令牌与档案写入**、
 *   **飞升**(管理员层:权限链顶端的操作)与**墓碑**。
 *
 * ⚠️ **安全层 ≠ 权限系统**:求值与模块内边界检查在 `../safety/`;本目录**不做求值**。
 */
export { GATE_TIER_REQUIREMENT, TIER_RANK, attemptDirectArchiveWrite, requireTier, verifyMark, withGate } from './permissions.js';
export type { GateWriteResult } from './permissions.js';
export { ascend, tombstoneHash } from './ascension.js';
