/**
 * core/world/orthogonal-sides.ts —— 两组标签的**正交切分**与**唯一合看处**
 *
 * 出处（逐字，`世界预设库.md`）：
 * - `世界预设库.md` L21「自由度不来自备选数量,来自两个正交组的乘积。」；
 *   L22「四个自然 × 四个人文 = 十六种地方,而库里只有八个标签。」
 * - `世界预设库.md` L34「切法就是设计者给的那四个字:自然 / 人文。而它们的边界正好是那道门。」
 * - L38–L41 两侧对照表四行（管什么／对应世界系统的表／对应的生活面／事件池）
 * - `世界预设库.md` L43「而两者在**一处**必须合看:过渡空间」；
 *   L45「它是门 —— 人文环境给它名字与家具,自然环境给它"它面对着什么"。」；
 *   L47「所以 `threshold` 的最终形态由组合决定,不由任何一组单独决定。」
 * 只落**结构句**：门内外**内容**（落雨／涨潮／灯塔…）一字不落。
 */

export const SIDES = ['自然', '人文'] as const;
export type SideName = (typeof SIDES)[number];

export const PRODUCT_FREEDOM_RULE = '自由度不来自备选数量,来自两个正交组的乘积。';
export const PRODUCT_COUNT_RULE = '四个自然 × 四个人文 = 十六种地方,而库里只有八个标签。';
export const SIDE_BOUNDARY_RULE = '切法就是设计者给的那四个字:自然 / 人文。而它们的边界正好是那道门。';

/** L38–L41 四行逐字（每行两侧各一列；机检比较时剥 Markdown 记号）。 */
export const SIDE_ROWS: readonly { readonly item: string; readonly nature: string; readonly civic: string }[] = [
  { item: '管什么', nature: '**门外** —— 她在外面看得见、感觉得到的一切', civic: '**门内** —— 她住的那个地方本身' },
  { item: '对应世界系统的表', nature: '`climate`(天气权重)· `scenery`(远景/水面/开阔地面)', civic: '`regions`(屋内分区/过渡空间/固定家具)' },
  { item: '对应的生活面', nature: '**天气、潮汐、季节、她能看见的远景**', civic: '**房间、家具、她走动的那一小块地方**' },
  { item: '事件池', nature: '**自然类** —— 落雨、涨潮、鸟、霜', civic: '**人文类** —— 有人来过、东西坏了、一封信' },
];

export const THRESHOLD_SHARED_RULE = '而两者在一处必须合看:过渡空间';
export const THRESHOLD_OWNER_RULE = '它是门 —— 人文环境给它名字与家具,自然环境给它"它面对着什么"。';
export const THRESHOLD_FINAL_RULE = '所以 threshold 的最终形态由组合决定,不由任何一组单独决定。';

/** 归属守卫：`threshold` 的形态须由**两组共同**给出（L47）⇒ 任一侧缺 ⇒ 真抛。 */
export function assertThresholdNeedsBoth(civicPart: unknown, naturePart: unknown): void {
  const empty = (v: unknown): boolean => typeof v !== 'string' || v.trim().length === 0;
  if (empty(civicPart) || empty(naturePart)) {
    throw new Error('threshold 的最终形态由组合决定,不由任何一组单独决定(世界预设库.md L47):两侧都不得为空');
  }
}

/** 组名守卫：两组是 `自然`／`人文`（L34／L38）⇒ 其它名 ⇒ 真抛。 */
export function assertSideName(name: string): SideName {
  if (!(SIDES as readonly string[]).includes(name)) {
    throw new Error(`未知组名「${name}」:两组是 自然／人文(世界预设库.md L34)`);
  }
  return name as SideName;
}
