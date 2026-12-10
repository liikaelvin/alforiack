/**
 * core/world/preset-sides.ts —— **世界预设两侧字段分侧**（`世界预设库.md` §五 L105／L109／L110／L118／L119）
 *
 * 依据（逐字）：
 * - L105「**组合是**拼接**,不是**覆盖**。两组管的字段不重叠,只有一处合看。**」
 * - L109「| **一** | 取自然标签的 `climate` / `distant` / `water` / `ground` / `season_hint` / `events_nature` |」
 * - L110「| **二** | 取人文标签的 `rooms` / `threshold` / `threshold_fixtures` / `events_civ` |」
 * - L118「> **两组标签都不许给对方那一侧写值。**」
 * - L119「> **自然标签里不许出现"房间",人文标签里不许出现"天气"。**」
 * - L148「**不是库** —— 八个标签的**具体描述还未写**(下一步)」
 *   ⇒ 本件只落**字段归属判定**（每侧恰有自己那组字段）；字段的**内容与取值一律不落**。
 * 零 import（自足）、零数值。
 */

/** L118 逐字。 */
export const SIDE_RULE = '两组标签都不许给对方那一侧写值。';

/** L109 逐字（自然侧 6 字段，同序）。 */
export const NATURE_SIDE_FIELDS = ['climate', 'distant', 'water', 'ground', 'season_hint', 'events_nature'] as const;

/** L110 逐字（人文侧 4 字段，同序）。 */
export const CIV_SIDE_FIELDS = ['rooms', 'threshold', 'threshold_fixtures', 'events_civ'] as const;

export interface PresetSides {
  readonly nature: readonly string[];
  readonly civ: readonly string[];
}

function assertOneSide(
  keys: readonly string[],
  own: readonly string[],
  foreign: readonly string[],
  sideName: string,
): void {
  for (const key of keys) {
    if (foreign.includes(key)) {
      throw new Error(`${sideName}里不许出现对方那一侧的字段「${key}」（L119；${SIDE_RULE}）`);
    }
  }
  const missing = own.filter((field) => !keys.includes(field));
  if (missing.length > 0) {
    throw new Error(`${sideName}缺字段 ${missing.join(' / ')}（L109／L110 那组字段；${SIDE_RULE}）`);
  }
  const extra = keys.filter((key) => !own.includes(key));
  if (extra.length > 0) {
    throw new Error(`${sideName}多出字段 ${extra.join(' / ')}（L109／L110 只载那组字段；L105「两组管的字段不重叠」）`);
  }
}

/** **分侧守卫**：每侧字段集合恰等于自己那一组（L109／L110），且不含对方字段（L118／L119）。 */
export function assertPresetSides(sides: PresetSides): void {
  assertOneSide(sides.nature, NATURE_SIDE_FIELDS, CIV_SIDE_FIELDS, '自然标签');
  assertOneSide(sides.civ, CIV_SIDE_FIELDS, NATURE_SIDE_FIELDS, '人文标签');
}
