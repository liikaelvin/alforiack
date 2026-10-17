/**
 * core/init/mood-owner-at-first-recall.ts —— §5.2 表行「用谁的情绪」：她**此刻**的情绪,不是"当时"的
 *
 * 出处（原样句）：`初始化清单.md` L220「| **用谁的情绪** | **她**此刻**的情绪**,不是"当时"的 |」；
 * 同表相邻两行（L217／L218）归 `core/init/initial-memory-marks.ts`，L219／L222–L223 归 `core/init/first-recall-route.ts`，
 * 本件**只落 L220 这一行**。
 *
 * 状态如实登记（**不当"未见"用**）：IL 行只列 L218／L222~L223；L220 **无独立行** ⇒ 本件按原样句落点，如实标为**补格**。
 * 口径：只落**情绪归属**这一条判据 —— **不落**情绪怎么算、新情绪怎么写（`core/numeric/**`／`core/diary/**` 他单写域，
 * 本件只读、不导入）。**不是写入口**：无 I/O、不落盘。
 */

/** L220 第 1 列逐字：这一行的名字。 */
export const MOOD_OWNER_ROW = '用谁的情绪';

/** L220 第 2 列逐字：取谁的情绪 —— **她此刻的**。 */
export const MOOD_OWNER = '她此刻的情绪';

/** L220 逐字：**不是**"当时"的。 */
export const MOOD_OWNER_NOT = '当时';

/**
 * 断言：产生情绪指纹用的是**她此刻的情绪**（L220）。
 * 任何别的来源（含"当时的情绪"这种读法）⇒ **真抛**。
 */
export function assertMoodOwner(owner: string): typeof MOOD_OWNER {
  if (owner !== MOOD_OWNER) {
    throw new Error(
      `情绪指纹只能用「${MOOD_OWNER}」：初始化清单.md L220「不是"${MOOD_OWNER_NOT}"的」，收到「${owner}」`,
    );
  }
  return MOOD_OWNER;
}
