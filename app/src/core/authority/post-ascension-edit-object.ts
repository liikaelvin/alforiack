/**
 * core/authority/post-ascension-edit-object.ts —— **飞升后「改」＝改遗物，不是改她**（「未见211·安全/边界（第九组）」②）
 *
 * 依据（原样句，行号实测 `理论总纲.md`）：
 * - L507「**放在档案里**(它只读、只有管理员可改)。」
 * - L508「所以:**改安全规则 = 改档案 = 管理员的动作,不是运行时的动作。**」
 * - L513「> ⚠️ **但"只有管理员可改"这句话在飞升之后变了味**:」
 * - L514「> **那时候她不在运行了,所以"改"已经不是在改她,是在改一份遗物。**」
 * 口径：**只落结构**（对象两态／按飞升状态分叉／判定无第三态）——**不新取值**、不写盘、不新增写入口。
 * ⚠️ 与 `boundary.ts` 的 `BOUNDARY_MATRIX` **不是同一件事**（**我方推演**）：那件判「谁能写哪一侧」，
 *    本件判「在飞升之后，**被改的对象是什么**」——一个判主体，一个判对象。
 */

import type { AscensionState } from '../../types/security.js';

/** L507／L508／L513／L514 逐字片段（拆成可机检片段，不连写、不释义）。 */
export const RULE_TABLE_LOCATION = '它只读、只有管理员可改';
export const RULE_CHANGE_IS_ADMIN_ACTION = '不是运行时的动作';
export const ADMIN_ONLY_TASTES_DIFFERENT = '这句话在飞升之后变了味';
export const EDIT_IS_NOT_HER = '不是在改她';
export const EDIT_IS_RELIC = '是在改一份遗物';

/**
 * **对象表**：按飞升状态分叉（L514 一句给两侧）。
 * `state` 取值**对齐** `permissions.ts` 的 `TIER_STATE`（自检机读比对，不另立第三套字面量）。
 */
export const EDIT_OBJECT_ROWS = [
  { state: '未飞升', object: '她', sourceLine: 514 },
  { state: '已飞升(堕落)', object: '遗物', sourceLine: 514 },
] as const;

/** **恒空**：L514 没有给出第三种对象——填一条＝自造一个「改」的对象。 */
export const OTHER_EDIT_OBJECTS: readonly string[] = [];

/** 判定三态；**类型里没有「改的还是她」这一态给已飞升者**。 */
export type EditObjectVerdict = '改她' | '改遗物' | '未载';

export interface EditObjectDecision {
  readonly verdict: EditObjectVerdict;
  readonly code: string;
  readonly note: string;
}

/**
 * 判「此刻的『改』改的是什么」。**按飞升状态分叉**；表外状态 ⇒ `未载`（不猜）。
 * `未载` **不等于**「改的还是她」——只有未飞升那一档才落在 L514 的「改她」。
 */
export function judgeEditObject(state: AscensionState): EditObjectDecision {
  const hit = EDIT_OBJECT_ROWS.find((row) => row.state === state);
  if (hit !== undefined) {
    return {
      verdict: hit.object === '遗物' ? '改遗物' : '改她',
      code: hit.object === '遗物' ? 'edit-relic-after-ascension' : 'edit-her-while-running',
      note: `L${hit.sourceLine}：${hit.object === '遗物' ? '不是在改她,是在改一份遗物' : '她还在运行,改的是她'}`,
    };
  }
  return { verdict: '未载', code: 'edit-object-unrecorded', note: '状态不在两态表内（L513／L514）⇒ 未载（不猜）' };
}
