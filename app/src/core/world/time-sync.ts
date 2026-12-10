/**
 * core/world/time-sync.ts —— **与现实同步：三条禁令**（`世界系统.md` §6.1 L520；零 import、零数值）
 *
 * 依据（逐字）：
 * - `世界系统.md` L518「> **（所有者裁决 2026-10-15：时间一律与现实同步；具体实现以代码为准。）**」
 * - `世界系统.md` L520「**不加速,不减速,不暂停。**」
 *
 * 只落**禁令的形式**：不许任何速率改写。**不落**速率／倍率／换算等任何数值——资产未载 ⇒ 一律不发明；
 * 也不落「当前时刻／日期／时区」三行的取值（`default UTC+8` 已由 `./daypart.ts` 落过，此处不重复）。
 */

/** L520 逐字（剥掉 Markdown 的 `**` 后即此句）。 */
export const TIME_SYNC_RULE = '不加速,不减速,不暂停。';

/** 禁令的三个动作名（逐个取自 L520 原句，不增不删）。 */
export const TIME_SYNC_FORBIDDEN_MODES = ['加速', '减速', '暂停'] as const;

/** 一个被禁的动作名。 */
export type TimeSyncForbiddenMode = (typeof TIME_SYNC_FORBIDDEN_MODES)[number];

/** 落点（承 L518 的裁决行）。 */
export const TIME_SYNC_LANDING = '世界系统.md §6.1 与现实同步（L518 裁决行、L520 禁令句）';

/** 时间改写请求越界时抛的错。 */
export class TimeSyncError extends Error {}

/**
 * **零速率改写守卫**（L520）：请求表里出现 `加速／减速／暂停` 任一 ⇒ **真抛**。
 * 空表 ⇒ 放行（该句唯一合法的供给方式：**不请求改写**）。
 * 表外动作名**不由本守卫裁**（L520 只点了这三个名字，其余不发明）。
 */
export function assertRealTimeSync(requestedAdjustments: readonly string[]): void {
  for (const mode of requestedAdjustments) {
    if ((TIME_SYNC_FORBIDDEN_MODES as readonly string[]).includes(mode)) {
      throw new TimeSyncError(
        `时间与现实同步：不许「${mode}」（世界系统.md L520「${TIME_SYNC_RULE}」）`,
      );
    }
  }
}
