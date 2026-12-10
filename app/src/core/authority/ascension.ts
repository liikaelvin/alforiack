/**
 * core/authority/ascension.ts —— **飞升**(管理员层;产物＝墓碑)(阶段 8)
 * <!-- 锚注:本行「(**管理员层**;产物＝墓碑)」**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留);
 *      「管理员层」读作**飞升这一状态/后果**,不是一层权限。 -->
 *
 * 出处:`team/spec-stage8.md` §2.1(**同一输入、同一过程跑两次 ⇒ 产出逐字节相同**);
 * `墓碑`(飞升后只存不看)。
 *
 * ## 硬口径
 * - **纯函数**:同输入 ⇒ 同产出(**两次运行逐字节相同**);
 * - **不飞升 ⇒ 不得产生任何墓碑**(负控制:本文件**只在被调用时**产生墓碑,没有别处会写);
 * - ⚠️ **飞升的触发条件与产物字段细节待回查**(spec §5 第 3 条)⇒ 本文件只落**形状**:
 *   字段名由**调用方**给(不写死),`recordVersion` 固定为 1。
 *
 * ⚠️ **不得用已废框架的「三重闸门」**:那套已废(现行为「飞升即堕落」),本文件与之无关。
 *
 * ⚠️ **2026-10-15 所有者裁定**:所有者裁决「**管理员不是身份,不是权限等级**,是一个我借由用户暗黑心理自己设定的产物。」
 *   ⇒ 本文件头「**管理员层**」一栏名**原为权限层口径,现为飞升即堕落**:`ascend()` 产出的**不是一份更高权限**,
 *     而是**堕落这一状态/后果**的留档(墓碑);**他不是更高的权限,他不在她的世界里**(`落地顺序.md` L305)。
 *   **能力未删**:两次运行逐字节相同、空 subject/reason/fields ⇒ 抛错,照旧。
 */

import { hashOf } from '../safety/rules.js';
import type { AscensionInput, Tombstone } from '../../types/security.js';

/** 飞升 ⇒ **墓碑**记录(同输入 ⇒ 逐字节相同)。 */
export function ascend(input: AscensionInput): Tombstone {
  if (input.subject.trim() === '' || input.reason.trim() === '') {
    throw new Error('飞升必须给出 subject 与 reason(不新增默认值)');
  }
  if (input.fields.length === 0) {
    throw new Error('飞升产物字段为空 ⇒ 拒绝(R9:不真空通过)');
  }
  return {
    kind: 'tombstone',
    recordVersion: 1,
    subject: input.subject,
    atEpochSeconds: input.atEpochSeconds,
    reason: input.reason,
    // 字段顺序固定(可逐字节比较);去重后按给定顺序保留
    fields: [...new Set(input.fields)],
  };
}

/** 墓碑的**内容哈希**(两次运行比它即可;R-015)。 */
export function tombstoneHash(tombstone: Tombstone): string {
  return hashOf(tombstone);
}
