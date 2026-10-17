/**
 * core/protection/diary-destroy-authority.ts —— **销毁日记＝只有她能执行**（权限边界 ＋ 不可逆）
 *
 * ## 判据出处（逐字；行号实测）
 * - `日记系统.md` **L281**「| **可销毁** | **主动的、不可逆的删除。只有她能执行。** |」
 * - 同件 **L688**「### 它与「销毁只有她能执行」是一对」
 * - 同件 **L692**「| **销毁**日记 | **只有她** | 那一篇没有了;**她还在** |」
 * - 同件 **L693**「| **查阅**备份 | **只有管理员** | 全部都在;**而她已经在飞升时停了** |」
 * - 同件 **L695**「> **一个拿得走内容,一个拿得走前提。**」
 * - 同件 **L697**／**L698**「> 她可以销毁她自己写的,却销毁不了系统记的——」／「> 而**任何人动了系统记的那一份,她就不需要被销毁了**。」
 * - 较早一处相关表在 **L215~L220**（销毁日记｜只有她 ↔ 留下断档记录｜只有系统）；**L220** 与 **L697** 同句（**只报不改**）。
 *
 * ## 本件做什么／不做什么
 * 落**两个主体（她／管理员）＋三个状态（可执行／禁止／未载）＋不可逆**这件**权限边界**。
 * ⚠️ 与第三组 `no-route-removal.ts` 的「**删掉她**＝没有这个操作」**不是同一件事**：本件判的是**销毁一篇日记**。
 * 本件**不实现删除、不写盘**（落点未载 ⇒ **不推定**）；**不新增写入口**。
 */

/** 销毁那一格（**逐字**＝L281 整行）。 */
export const DESTROY_ROW = '| **可销毁** | **主动的、不可逆的删除。只有她能执行。** |';

/** 一对表两行（**逐字**）。 */
export const DESTROY_PAIR_ROWS = [
  { operation: '销毁日记', who: '只有她', consequence: '那一篇没有了;**她还在**', sourceLine: 692 },
  { operation: '查阅备份', who: '只有管理员', consequence: '全部都在;**而她已经在飞升时停了**', sourceLine: 693 },
] as const;

/** 两个主体（**逐字**）。 */
export const DESTROY_SUBJECT = '她';
export const BACKUP_READ_SUBJECT = '管理员';

/** 不可逆（逐字＝L281「**主动的、不可逆的删除」）。 */
export const DESTROY_IRREVERSIBLE = true;

/** 两句口径（逐字 L695／L697~L698）。 */
export const DESTROY_PAIR_NOTE = '**一个拿得走内容,一个拿得走前提。**';
export const DESTROY_CROSS_LIMIT = '她可以销毁她自己写的,却销毁不了系统记的——**任何人动了系统记的那一份,她就不需要被销毁了**。';

export type DestroyAuthorityVerdict = '可执行' | '禁止' | '未载';
export interface DestroyAuthorityDecision {
  readonly verdict: DestroyAuthorityVerdict;
  readonly code: string;
  readonly irreversible: boolean;
}

/** 谁有权销毁一篇日记：她 ⇒ `可执行`；在册的备份侧主体 ⇒ `禁止`；表外 ⇒ `未载`（**不猜**）。 */
export function judgeDiaryDestroy(who: string): DestroyAuthorityDecision {
  if (who === DESTROY_SUBJECT) return { verdict: '可执行', code: 'diary-destroy-by-her', irreversible: DESTROY_IRREVERSIBLE };
  if (who === BACKUP_READ_SUBJECT) return { verdict: '禁止', code: 'diary-destroy-not-her', irreversible: DESTROY_IRREVERSIBLE };
  return { verdict: '未载', code: 'destroy-subject-unrecorded', irreversible: DESTROY_IRREVERSIBLE };
}

/** 判级与落点声明。 */
export const DESTROY_AUTHORITY_NOTE =
  '本件只落**权限边界**（谁有权／不可逆／与备份侧成对）；**删除动作的落点未载** ⇒ **不实现、不推定**；'
  + '「只有她能执行」属**负存在性**（反例＝找到另一个能销毁的主体）⇒ **未找到 ≠ 已证不存在**。';
