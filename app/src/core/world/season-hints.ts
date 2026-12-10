/**
 * core/world/season-hints.ts —— **`season_hint` 四值（类别名）**
 * （`世界标签库.md` L22／L52／L81／L109；`世界预设库.md` L62）
 *
 * 依据（逐字）：
 * - WT L22「| `season_hint` | **四季温和**,温差小 |」（`nat_coast`：L20）
 * - WT L52「| `season_hint` | **四季分明**,温差大 |」（`nat_inland`：L50）
 * - WT L81「| `season_hint` | **昼短夜长**;冬季极长 |」（`nat_boreal`：L79）
 * - WT L109「| `season_hint` | **四季都有**,但温差随时段变 |」（`nat_alpine`：L107）
 * - WP L62「| 六 | `season_hint` | **起始季节倾向** | 定 `h₀` 落在年内哪一段 |」
 *
 * 只落**四个类别名与它在预设里的作用**；每个标签那句补充（「温差小」等）与
 * 「起始季节倾向 → `h₀`」的**折算面资产未载** ⇒ 不落。
 * 零 import（自足）、零数值。
 */

/** WT L22／L52／L81／L109 第二列逐字同序（先后＝库里四标签的先后，`世界预设库.md` L65「**库里先放四个:**」）。 */
export const SEASON_HINTS = ['四季温和', '四季分明', '昼短夜长', '四季都有'] as const;

/** 一个季节倾向值。 */
export type SeasonHint = (typeof SEASON_HINTS)[number];

/** 四值条数（不变量，守卫用；＝{@link SEASON_HINTS} 的长度）。 */
export const SEASON_HINT_SET_SIZE = SEASON_HINTS.length;

/** WP L62 第三列逐字（它的作用＝**起始季节倾向**）。 */
export const SEASON_HINT_ROLE = '**起始季节倾向**';

/** WP L62 第四列逐字（落到哪里）。 */
export const SEASON_HINT_LANDING = '定 `h₀` 落在年内哪一段';

/** **四值守卫**（WT L22／L52／L81／L109）：四值之外一律真抛。 */
export function assertSeasonHint(value: string): void {
  if (!(SEASON_HINTS as readonly string[]).includes(value)) {
    throw new Error(`未知季节倾向「${value}」：四值＝${SEASON_HINTS.join('／')}（世界标签库.md:22/52/81/109）`);
  }
}
