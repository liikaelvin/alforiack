/**
 * core/protection/hidden-backup.ts —— **隐藏备份：正常模式不可读（加密）**（「未见211·安全/边界（第三组）」第②条）
 *
 * ## 缺口先写下（改前只有一张表、没有一条守卫）
 * 「未见211」`DY` 片：`日记系统.md` **L248·L260~L273·L589~L623**（§10.1–10.2 隐藏备份）判「未见／无代码落点」；
 * 同片另一条 **L625~L638**「**钥匙隔离：与运行环境分离，正常模式代码里没有解密分支**」亦判「未见」。
 * 改前 `app/src/core/**` 里**没有一件**把这条边界落成**可机检**的形态。
 *
 * ## 依据（原样句；行号实测于 `日记系统.md`）
 * - **L605**「两条都指向同一个答案:**需要一份她不参与、也看不到的留存。**」
 * - **L613**「| **参与推演吗** | 是 | **绝不** |」；**L614**「| **可修改吗** | 批注可追加,正文不可改 | **只追加,不可改** |」；
 *   **L615**「| **正常模式可读吗** | 是 | **否——加密** |」；**L619**「> 备份**不进注入、不进检索、不影响任何状态**。」
 * - **L620**「> 从她的角度看,**这份东西不存在。**」；**L631**「| **正常模式** | 没有解密路径。**代码里没有这条分支** |」
 * - **L634**「> **"正常模式下不可读"必须靠密码学,不能靠权限位。**」／**L635**「> 权限位可以被改;密文不行。」
 *
 * ## 本件做什么（**只落形态、不落密码学实现**）
 * ① 四项属性逐字落表（参与推演＝`绝不`／可修改＝`只追加,不可改`／正常模式可读＝`否——加密`／她可见吗＝`否`）；
 * ② `HIDDEN_BACKUP_READ_OPS` **恒空**（**本件不填**：填了 ＝ 自造一条读取路径）；
 * ③ `judgeBackupAccess()`：**凡「读」⇒ 一律 `禁止`**（**不因名字不在册而放行**）；在册的**非读**操作照抄 `L631` 的状态。
 * ⚠️ 本件**不实现加密、不实现钥匙**（那是实现层的事，资产未载口径 ⇒ **不推定**）；也**不新增任何写入口**。
 */

/** 备份的口径句（逐字；`日记系统.md` L605／L620）。 */
export const HIDDEN_BACKUP_IS = '需要一份她不参与、也看不到的留存;从她的角度看,这份东西不存在';

/** 静态加密事由（逐字；`日记系统.md` L634／L635）。 */
export const HIDDEN_BACKUP_CIPHER_RULE = '"正常模式下不可读"必须靠密码学,不能靠权限位。权限位可以被改;密文不行。';

/** 正常模式的读法（逐字；`日记系统.md` L631／L615）：**没有解密路径**；`代码里没有这条分支` 归实现层，本件只记状态。 */
export const HIDDEN_BACKUP_NORMAL_MODE = '没有解密路径。代码里没有这条分支';

/** 四项属性（逐字取自 `日记系统.md` L613／L614／L615 第三列；`她可见吗` 见同件表头行）。 */
export const HIDDEN_BACKUP_PROPERTIES = {
  herVisible: '否',
  inDeduction: '绝不',
  mutable: '只追加,不可改',
  normalModeReadable: '否——加密',
} as const;

/** **「读」的闭集**（`正常模式可读吗＝否` ⇒ 这些一律不得在册）。 */
export const HIDDEN_BACKUP_READ_OPS = [] as const;

/** **在册的「非读」操作**（只两条：与 `L619`「不影响任何状态」同口径）。 */
export const HIDDEN_BACKUP_ALLOWED_OPS = [
  { id: 'append', state: '只追加', reason: 'L614「批注可追加,正文不可改 ｜ 只追加,不可改」' },
  { id: 'sealed-export', state: '显式独立走钥匙', reason: 'L632「一个显式的、独立的、走钥匙的管理操作」' },
] as const;

/** **审计记录**：`从不`（逐字取自同表 `参与推演吗` 那一列的量词）。 */
export const HIDDEN_BACKUP_AUDIT = { injected: false, retrievable: false, affectsState: false, herVisible: false } as const;

/** 审计记录的四项出处（逐字；`日记系统.md` L619／L620）。 */
export const HIDDEN_BACKUP_AUDIT_SOURCE = '日记系统.md L619:备份不进注入、不进检索、不影响任何状态;L620:从她的角度看,这份东西不存在。';

/** 判定三态（**"读"这一路没有"放行"**）。 */
export interface BackupAccessDecision {
  readonly verdict: '禁止' | '隐藏' | '未载';
  readonly code: string;
  readonly reason: string;
}

/**
 * **「读」形态的标记闭集**（器械可检；**本件不按正则猜语义**）。
 * 调用方声明某操作是「读」时用这些标记；**标记在册 ⇒ 一律禁止**（`L615`／`L631`）。
 * ⚠️ 本件**不实现加密、不实现钥匙** ⇒ **不认任何"看起来像读"的名字**（认＝自造读取路径）。
 */
export const HIDDEN_BACKUP_READ_MARKERS = ['读'] as const;

/** 操作名**是否带在册的「读」标记**（标记闭集；`readBody`／`dossier-read` 均命中）。 */
export function isBackupReadOperation(op: string): boolean {
  return HIDDEN_BACKUP_READ_MARKERS.some((marker) => op.includes(marker));
}

/**
 * **判定**：① 含「读」信号 ⇒ `禁止`（`L615`／`L631`；导出亦按读挡）；② 在册的非读操作 ⇒ 照抄其状态；
 * ③ 其余 ⇒ `未载`（**不推定**，也不回 `放行`）。
 */
export function judgeBackupAccess(op: string): BackupAccessDecision {
  if (isBackupReadOperation(op)) {
    return { verdict: '禁止', code: 'normal-mode-read-forbidden', reason: `${op}：正常模式可读吗＝${HIDDEN_BACKUP_PROPERTIES.normalModeReadable}（${HIDDEN_BACKUP_CIPHER_RULE}）` };
  }
  const row = HIDDEN_BACKUP_ALLOWED_OPS.find((item) => item.id === op);
  if (row === undefined) {
    // ⚠️ **不推定**:本件只认 `HIDDEN_BACKUP_ALLOWED_OPS` 两条;**表外的操作名（英文名亦同）一律 `未载`**
    //    —— 不存在「名字不在册 ⇒ 放行／隐藏」这一分支（否则英文名的读取路径可静默穿过）。
    return { verdict: '未载', code: 'backup-op-not-registered', reason: `本件未载该操作「${op}」⇒ 不推定(表外不视为可读,也不视为放行)` };
  }
  return { verdict: '隐藏', code: `backup-op-${row.id}`, reason: `${row.state}（${row.reason}）；绝不 ✕ 参与推演` };
}
