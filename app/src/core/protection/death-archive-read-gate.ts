/**
 * core/protection/death-archive-read-gate.ts —— **飞升后查阅前的状态前置＋可读字段闭集**（「未见211·安全/边界（第三组）」第③条）
 *
 * ## 缺口先写下（改前 0 命中）
 * 「未见211」`DY` 片：`日记系统.md` **L248·L640~L698**（飞升后查阅 ＋ `safe_death_record`）判「未见」；
 * `app/reports/design-code-diary.md` **L31** 记「**未见**（检索词 `safe_death_record`，范围 `app/src/**`，**0 命中**）」、
 * 同件 **L53**「11. `app/src/` —— 缺 `safe_death_record`（**L684**）与飞升后查阅通路（L640–698）」
 * （⚠️ 该行括注 `L640–698` 为源件口径，本件不改它；原句**实测**在 **L684**）。
 * ⇒ 改前**没有一件**把「**查阅发生在她已经停了之后**」这个**前置**落成可机检形态，也没有**可读字段闭集**。
 *
 * ## 依据（原样句；行号实测于 `日记系统.md`）
 * - **L640**「## 10.3 查阅:它发生在**她已经停了之后**」；**L643**「**飞升成管理员的那一刻,她已经停止运行。**」
 * - **L644**「**而那份加密的备份,是在那之后才向用户打开的。**」
 * - **L684**「**留下的只有一条:`safe_death_record`,记录飞升的时间戳 + 那一刻她的完整状态。**」
 *
 * ## 本件做什么（**只设闸、不新增写入口、不取任何新值**）
 * ① **前置闸**：主角**未飞升** ⇒ `禁止`（查阅发生在**她已经停了之后**）；
 * ② **可读字段闭集** `DEATH_RECORD_FIELDS`：**只** `L684` 那两个（时间戳／完整状态），表外字段**报出**（`foreignRecordFields`）；
 * ③ 飞升状态**只能来自调用方声明的 `AscensionState`**（本件**不自造档位、不取新值**）。
 * ⚠️ `safe_death_record` 的**落点**（哪一行写它）**不在本件**：本件只落**读侧前置与字段闭集**，写侧归属**未载**、**不推定**。
 */

import type { AscensionState } from './registry.js';
import { SIDE_ASCENSION_STATE } from './registry.js';

/** 查阅前置（逐字；`日记系统.md` L640）。 */
export const DEATH_ARCHIVE_READ_PRECONDITION = '查阅:它发生在**她已经停了之后**';

/** 前置闸的口径句（逐字；`日记系统.md` L643／L644）。 */
export const DEATH_ARCHIVE_STOPPED_RULE = '飞升成管理员的那一刻,她已经停止运行。而那份加密的备份,是在那之后才向用户打开的。';

/** **可读字段闭集**（逐字取自 `日记系统.md` L684：「飞升的时间戳 + 那一刻她的完整状态」）。 */
export const DEATH_RECORD_FIELDS = ['ascendedAt', 'stateAtAscension'] as const;
export type DeathRecordField = (typeof DEATH_RECORD_FIELDS)[number];

/** 「未飞升」这一档的**来源**：`registry.ts` 的 `SIDE_ASCENSION_STATE`（**同源**，不另造字面量）。 */
export const NOT_ASCENDED_STATE: AscensionState = SIDE_ASCENSION_STATE['安全层'];

/** 判定三态（**"未停"这一路没有"放行"**）。 */
export interface DeathArchiveReadDecision {
  readonly verdict: '禁止' | '可读' | '未载';
  readonly code: string;
  readonly reason: string;
}

/** 闭集外的字段（多读一个字段 ＝ 越界；**报出，不抛** —— 供留档与负控制看）。 */
export function foreignRecordFields(fields: readonly string[]): readonly string[] {
  return fields.filter((f) => !(DEATH_RECORD_FIELDS as readonly string[]).includes(f));
}

/**
 * **前置闸**：① 主角**未飞升** ⇒ `禁止`（她还在运行 ⇒ 查阅的前置不成立）；
 * ② 已飞升 ＋ 字段全在闭集内 ⇒ `可读`；③ 已飞升但字段越界 ⇒ `未载`（**不推定**，也不静默按闭集截断）。
 */
export function judgeDeathArchiveRead(state: AscensionState, requested: readonly string[]): DeathArchiveReadDecision {
  if (state === NOT_ASCENDED_STATE) {
    return { verdict: '禁止', code: 'read-before-ascension-forbidden', reason: `${DEATH_ARCHIVE_READ_PRECONDITION}（${DEATH_ARCHIVE_STOPPED_RULE}）` };
  }
  const foreign = foreignRecordFields(requested);
  if (foreign.length > 0) {
    return { verdict: '未载', code: 'death-record-field-outside-closed-set', reason: `闭集外字段=${foreign.join(',')}；可读字段闭集=${DEATH_RECORD_FIELDS.join('/')}` };
  }
  return { verdict: '可读', code: 'death-record-readable-after-ascension', reason: `已飞升（${state}）＋ 字段全在闭集内=${requested.join('/')}` };
}
