/**
 * core/world/event-pool.ts —— **事件池＝两清单并集 ＋「天空」不来自任何一组**（`世界预设库.md` §五 步骤四／五 L112／L113）
 *
 * 依据（逐字）：
 * - L112「| **四** | **事件池 = `events_nature` ∪ `events_civ`** |」
 * - L113「| **五** | **`天空` 不来自任何一组** —— 它是世界的共通项(§4.2) |」
 * - L121「**一个字段有两个来源,组合就不再是乘积,而是一次打架。**」
 * - L41 的示例条目「**自然类** —— 落雨、涨潮、鸟、霜」「**人文类** —— 有人来过、东西坏了、一封信」
 *   **属角色实例** ⇒ 本件一个条目文字都不落，条目一律由调用方给。
 * 零 import（自足）、零数值。
 */

/** L112 逐字。 */
export const EVENT_POOL_RULE = '事件池 = `events_nature` ∪ `events_civ`';

/** L113 逐字。 */
export const SKY_NOT_FROM_SIDES = '`天空` 不来自任何一组';

/** L113 的共通项名（世界共通项，不属于任何一侧）。 */
export const SKY_ITEM = '天空';

function assertItemList(side: string, items: readonly string[]): void {
  if (!Array.isArray(items)) throw new Error(`${side} 必须是清单（L112 的并集两面都是清单）`);
  for (const [index, item] of items.entries()) {
    if (typeof item !== 'string' || item.length === 0) {
      throw new Error(`${side} 第 ${String(index)} 项不是非空字符串（L112 只并条目本身）`);
    }
  }
}

/** **`events_nature` ∪ `events_civ`**（L112）：并集、保序、同名只留一个（L121「一个字段有两个来源…」）。 */
export function mergeEventPool(nature: readonly string[], civ: readonly string[]): readonly string[] {
  assertItemList('events_nature', nature);
  assertItemList('events_civ', civ);
  const pool: string[] = [];
  for (const item of [...nature, ...civ]) {
    if (!pool.includes(item)) pool.push(item);
  }
  return pool;
}

/** **`天空` 不来自任何一组**（L113）：两侧任一侧出现它 ⇒ 真抛。 */
export function assertNoSkyInSides(nature: readonly string[], civ: readonly string[]): void {
  assertItemList('events_nature', nature);
  assertItemList('events_civ', civ);
  for (const [side, items] of [
    ['events_nature', nature],
    ['events_civ', civ],
  ] as const) {
    if (items.includes(SKY_ITEM)) {
      throw new Error(`${side} 里出现「${SKY_ITEM}」（L113：${SKY_NOT_FROM_SIDES} —— 它是世界的共通项）`);
    }
  }
}
