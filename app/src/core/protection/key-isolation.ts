/**
 * core/protection/key-isolation.ts —— **加密与钥匙隔离：正常模式代码里没有解密分支**
 *
 * ## 判据出处（逐字；行号实测）
 * - `日记系统.md` **L625**「## 10.2 加密与钥匙隔离」
 * - 同件 **L629**「| **静态加密** | 备份以密文落盘 |」
 * - 同件 **L630**「| **钥匙位置** | **与运行环境分离**——不在应用配置、不在运行时可读的位置 |」
 * - 同件 **L631**「| **正常模式** | 没有解密路径。**代码里没有这条分支** |」
 * - 同件 **L632**「| **查阅** | 一个**显式的、独立的、走钥匙的**管理操作 |」
 * - 同件 **L634**／**L635**「> **"正常模式下不可读"必须靠密码学,不能靠权限位。**」／「> 权限位可以被改;密文不行。」
 * - 同件 **L637**／**L638**「> 这一条是法律第一条(**明文**)的反面应用:」／「> **规则要显式,秘密要真密。**」
 *
 * ## 本件做什么／不做什么
 * 只落**结构**：四行表**逐字**、钥匙**禁位闭集**、**查阅**必需三项特征、**正常模式解密路径恒空**。
 * ⚠️ 本件**不实现加密、不实现钥匙、不建解密分支**（资产未载实现口径 ⇒ **不推定**）；**不新增写入口**。
 * 与第三组 `hidden-backup.ts`（正常模式**不可读**那条边界）**分栏**：本件判的是**钥匙位置与解密分支**。
 */

/** 四行表（**逐字**；`sourceLine` 为实测行号）。 */
export const KEY_ISOLATION_ROWS = [
  { item: '静态加密', design: '备份以密文落盘', sourceLine: 629 },
  { item: '钥匙位置', design: '**与运行环境分离**——不在应用配置、不在运行时可读的位置', sourceLine: 630 },
  { item: '正常模式', design: '没有解密路径。**代码里没有这条分支**', sourceLine: 631 },
  { item: '查阅', design: '一个**显式的、独立的、走钥匙的**管理操作', sourceLine: 632 },
] as const;
/** 钥匙**禁位**闭集（**逐字**＝L630 那一格的两个短语；不在册 ⇒ `未载`，**不推定放行**）。 */
export const FORBIDDEN_KEY_LOCATIONS = ['应用配置', '运行时可读的位置'] as const;
/** **查阅**必需三项（**逐字**＝L632 那一格加粗的三个词）：三项齐 ⇒ 在册；缺一 ⇒ 不足。 */
export const BACKUP_READ_REQUIRED_TRAITS = ['显式', '独立', '走钥匙'] as const;
/** **正常模式**名（逐字＝L631 一格行首词）／**正常模式下的解密路径：恒空**（填一条＝自造一条解密分支）。 */
export const NORMAL_MODE = '正常模式';
export const NORMAL_MODE_DECRYPT_PATHS: readonly string[] = [];

/** 结论与证书（逐字 L634／L635／L638）。 */
export const KEY_ISOLATION_QUOTES = {
  mustBeCryptographic: '**"正常模式下不可读"必须靠密码学,不能靠权限位。**',
  permissionBitsMutable: '权限位可以被改;密文不行。', lawLine: '**规则要显式,秘密要真密。**',
} as const;
export type KeyPlacementVerdict = '禁止' | '未载';
export interface KeyPlacementDecision { readonly verdict: KeyPlacementVerdict; readonly code: string }

/** 钥匙落在哪：在册禁位 ⇒ `禁止`；表外 ⇒ `未载`（**没有「允许放这里」这一态**）。 */
export function judgeKeyPlacement(location: string): KeyPlacementDecision {
  const forbidden = (FORBIDDEN_KEY_LOCATIONS as readonly string[]).includes(location);
  return {
    verdict: forbidden ? '禁止' : '未载',
    code: forbidden ? 'key-placement-in-runtime-forbidden' : 'key-location-unrecorded',
  };
}

/** **查阅**操作：三项特征全齐 ⇒ 在册；缺项 ⇒ `禁止`（**不足即不足，不放行**）。 */
export function judgeBackupReadOperation(traits: readonly string[]): { readonly verdict: '在册' | '禁止'; readonly code: string } {
  return BACKUP_READ_REQUIRED_TRAITS.filter((t) => !traits.includes(t)).length === 0
    ? { verdict: '在册', code: 'key-explicit-admin-operation' }
    : { verdict: '禁止', code: 'backup-read-operation-undeclared' };
}
/** 判级与扫描面声明。 */
export const KEY_ISOLATION_NOTE =
  '本件只落结构（钥匙位置／解密分支／查阅特征）；**加密与钥匙本身未实现**、**解密路径恒空**＝**不自造分支**；'
  + '「正常模式无解密路径」属**负存在性**（反例＝找到一处解密分支）⇒ **未找到 ≠ 已证不存在**。';
