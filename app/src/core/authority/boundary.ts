/**
 * core/authority/boundary.ts —— **边界归属与写入裁定**（对应「未见211·安全/边界」第①条）
 *
 * ## 它补的是什么（**缺口先写下**）
 * 改前：「安全条文／档案＝只读，只有飞升者可改」这句**没有可求值的落点** ——
 * `permissions.ts` 有 `withGate()`（凭据）与 `requireState()`（档位），但**没有一条判据读「飞升状态」**
 * ⇒ 「飞升者」这一条件在代码里**不可判**。本件补上这张**归属表 ＋ 裁定函数**（纯函数、不写盘、不新增写入口）。
 *
 * ## 逐字依据
 * - `理论总纲.md` L506–L507「**放在档案里**(它只读、只有管理员可改)」。
 * - `理论总纲.md` L475「**角色层 → 档案** ｜ **拒绝**。任何路径都不可写档案」。
 * - `理论总纲.md` L476「**角色层 → 安全状态** ｜ **拒绝**。角色层不能写 `safe_*`」。
 * - 状态字面值口径：`core/authority/permissions.ts` L44–L48 `TIER_STATE`（`admin → 已飞升(堕落)`）；
 *   本表**派生引用**该常量，不另写一次字面量。
 */

import type { AscensionState } from '../../types/security.js';
import { TIER_STATE } from './permissions.js';

/** 受保护侧（可机检面：`档案` ／ `安全状态` ／ `安全条文`）。 */
export const PROTECTED_SIDES = ['档案', '安全状态', '安全条文'] as const;
export type ProtectedSide = (typeof PROTECTED_SIDES)[number];

/** 写入主体三类（**不是权限等级**，是「谁在写」）。 */
export const WRITERS = ['角色层', '用户', '飞升者'] as const;
export type Writer = (typeof WRITERS)[number];

/** 写入裁定（`allowed: false` **必须带拒绝码**，不得默默放行）。 */
export interface BoundaryVerdict {
  readonly allowed: boolean;
  readonly code: string;
  readonly reason: string;
}

/** 主体档位 → 「谁在写」（**派生**自 `TIER_STATE`，不另立字面量）。 */
export function writerOf(tier: 'user' | 'admin' | 'developer'): Writer {
  const state: AscensionState = TIER_STATE[tier];
  return state === TIER_STATE.admin ? '飞升者' : '角色层';
}

/**
 * **归属表**：逐格记「裁没裁」＋出处。
 * - `角色层`／`用户` 对**三侧**均**明拒**（L475／L476 的「拒绝」＋ L507 的「只有管理员可改」）；
 * - `飞升者` 对 `档案`／`安全条文` **已裁＝可**（L507）；对 `安全状态` **未裁**（L476 只写「角色层不能写」）
 *   ⇒ 记 `未载`，**不推定**为可。
 */
export const BOUNDARY_MATRIX: Readonly<
  Record<ProtectedSide, Readonly<Record<Writer, '拒' | '可' | '未载'>>>
> = {
  档案: { 角色层: '拒', 用户: '拒', 飞升者: '可' },
  安全状态: { 角色层: '拒', 用户: '拒', 飞升者: '未载' },
  安全条文: { 角色层: '拒', 用户: '拒', 飞升者: '可' },
};

/** 未裁格子的读法：**拒**（fail-closed）；理由里如实写「未载」。 */
export const UNDEFINED_CELL_POLICY = 'fail-closed：未载 ⇒ 拒，不推定放行';

/** 逐字出处（供产出引用与可定位核对）。 */
export const BOUNDARY_SOURCES = {
  archiveReadOnly: '理论总纲.md L506–L507:放在档案里(它只读、只有管理员可改)',
  roleToArchive: '理论总纲.md L475:角色层 → 档案 ｜ 拒绝。任何路径都不可写档案',
  roleToSafetyState: '理论总纲.md L476:角色层 → 安全状态 ｜ 拒绝。角色层不能写 safe_*',
} as const;

/**
 * **裁定**：主体（已给档位／飞升状态）能否写某受保护侧。
 * 纯函数、无副作用、**不落任何写**。
 */
export function requireSideGrant(actorTier: 'user' | 'admin' | 'developer', side: ProtectedSide): BoundaryVerdict {
  const cell = BOUNDARY_MATRIX[side][writerOf(actorTier)];
  if (cell === '可') {
    return { allowed: true, code: 'side-write-allowed', reason: `飞升者可改「${side}」（${BOUNDARY_SOURCES.archiveReadOnly}）` };
  }
  if (cell === '未载') {
    return {
      allowed: false,
      code: 'side-rule-undefined',
      reason: `「${side}」对飞升者一格**未载** ⇒ ${UNDEFINED_CELL_POLICY}（L476 只裁「角色层不能写」）`,
    };
  }
  return {
    allowed: false,
    code: 'side-write-forbidden',
    reason: `「${side}」对「${writerOf(actorTier)}」明拒（${actorTier}）：` +
      (side === '档案' ? BOUNDARY_SOURCES.roleToArchive : BOUNDARY_SOURCES.roleToSafetyState),
  };
}

/** **侧名判定**（供调用方与自检：只认表内三侧；不设默认值）。 */
export function isProtectedSide(name: string): name is ProtectedSide {
  return (PROTECTED_SIDES as readonly string[]).includes(name);
}
