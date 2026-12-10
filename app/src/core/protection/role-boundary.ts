/**
 * core/protection/role-boundary.ts —— **角色侧不得写安全状态**（对应「未见211·安全/边界」第②条）
 *
 * ## 它补的是什么（**缺口先写下**）
 * 改前：`registry.ts` 只把 `safe_*` 记成**前缀口径**（`core/safety/index.ts` L5 的注释、`术语表` L456），
 * **没有任何一件能判「谁是角色侧」「哪一行算写」** ⇒ INV-009／INV-014 这两条负存在性**无处可判**。
 * 本件补上**可求值的两个面**：① 受保护前缀（取自 `SafeRule` 条文块的既有前缀 `safe_`）；
 * ② **角色侧扫描面**（＝归属表里判「拒」的那批模块）；③ 默认处置＝拒（fail-closed，只拒不放）。
 *
 * ## 逐字依据
 * - `理论总纲.md` L476「**角色层 → 安全状态** ｜ **拒绝**。角色层不能写 `safe_*`」。
 * - `理论总纲.md` L1112「| **隔离性** | 安全状态不被任何角色模块写入 | 安全被污染 |」
 * ⚠️ **库件 `god-block-invariants-v2.md` 的 INV-014 行把该句注为 `L1111`，实测原文在第 1112 行**
 *   —— 只作定位更正，不改库件本身。
 */

/** 受保护字段前缀（`safe_*`：安全状态／安全条文的字段面）。 */
export const PROTECTED_FIELD_PREFIXES = ['safe_'] as const;

/**
 * **角色侧扫描面**（角色层一侧的模块目录；**归属依据**见 `core/authority/boundary.ts`
 * 的 `BOUNDARY_MATRIX`：这些模块对 `档案`／`安全状态`／`安全条文` 均判**拒**）。
 * 公开面：`app/src`（含 `cli`／`plugin`／`adapters` 等入口与外界面，均非角色模块）。
 */
export const ROLE_SIDE_DIRS = ['src/core/'] as const;

/** 角色侧**除外的**目录（保护/权限侧自身、以及纯类型；改前已存在的层，不属角色模块）。 */
export const ROLE_SIDE_EXCLUDED_DIRS = ['src/core/protection/', 'src/core/authority/', 'src/core/safety/'] as const;

/**
 * 角色侧模块（**显式清单**，不派生：面里还有 `init`／`model`／`shell`／`connect` 等
 * **既非角色模块、也非除外项**的目录，派生会把它们误判成角色侧）。
 * ⚠️ 清单＝**归属待核**（目录归属由所有者裁定）：本件先给可检面，不冒充已裁。
 */
export const ROLE_MODULE_DIRS: readonly string[] = [
  'src/core/emotion/',
  'src/core/memory/',
  'src/core/world/',
  'src/core/perception/',
  'src/core/numeric/',
  'src/core/diary/',
  'src/core/plugin/',
  'src/core/compile/',
  'src/core/event/',
];

/**
 * **字段名判定**：是不是受保护前缀的字段（`safe_*`）。
 * ⚠️ 只判名字，不判意图；`safe_rules` 这类**条文块 id** 也命中（调用方按用途区分——见下 `judgeRoleWrite`）。
 */
export function isProtectedField(name: string): boolean {
  return PROTECTED_FIELD_PREFIXES.some((p) => name.startsWith(p));
}

/** 角色侧写入判定结果（**默认处置＝拒**）。 */
export interface RoleWriteVerdict {
  readonly allowed: false;
  readonly code: 'role-side-write-forbidden';
  readonly reason: string;
}

/** 角色侧**写**判定：任何对受保护前缀字段的写 ⇒ 拒（**只拒不放**；本函数不授予任何东西）。 */
export function judgeRoleWrite(field: string): RoleWriteVerdict {
  return {
    allowed: false,
    code: 'role-side-write-forbidden',
    reason: `角色侧不得写「${field}」：` +
      '理论总纲.md L476「角色层 → 安全状态 ｜ 拒绝。角色层不能写 safe_*」／L1112「安全状态不被任何角色模块写入」',
  };
}

/** 本件口径声明（供产出引用）。 */
export const ROLE_BOUNDARY_NOTE =
  '本件**只做判定与面**：受保护前缀取自既有 `safe_*` 口径；角色侧扫描面＝归属表判「拒」的模块目录；' +
  '默认处置＝**拒**（fail-closed，不推定放行）；**不含任何写操作**，也不新增写入口。';
