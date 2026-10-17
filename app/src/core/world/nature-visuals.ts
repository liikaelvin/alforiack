/**
 * core/world/nature-visuals.ts —— **自然侧三可视字段（`distant`／`water`／`ground`）＋「水面可为『无』」**
 * （`世界预设库.md` L59–L61；`世界标签库.md` L30／L32／L34 与 L60–L61）
 *
 * 只落**字段名／形态／落点／那条「无」的后果**；三字段的**描述内容**（「地平线很低」等）
 * 属各标签的世界内容 ⇒ **一律不落**。零 import（自足）、零数值。
 */

/** WP L59–L61 第二列逐字同序（＝三可视字段）。 */
export const NATURE_VISUAL_FIELDS = ['distant', 'water', 'ground'] as const;

/** 一个可视字段名。 */
export type NatureVisualField = (typeof NATURE_VISUAL_FIELDS)[number];

/** WP L59–L61 第三列逐字（三字段的形态都写作「一条描述」）。 */
export const NATURE_VISUAL_SHAPE = '一条描述';

/** WP L59–L61 第四列逐字（落到 `世界系统.md` §4.2 的哪一类）。 */
export const NATURE_VISUAL_LANDINGS: Readonly<Record<NatureVisualField, string>> = {
  distant: '§4.2 远景', water: '§4.2 水面', ground: '§4.2 开阔地面',
};

/** WP L60 逐字片段（水面**可为"无"**）。 */
export const WATER_MAY_BE_ABSENT = '可为"无"';

/** WT L61 逐字（那条「无」带来的后果）。 */
export const WATER_ABSENT_RULE = '**这是组合带来的合法差异** —— 潮汐那一条将从感知层抓取面上消失。';

/** **三可视字段守卫**（WP L59–L61）：键集合恰为三字段、每个值是**非空**的「一条描述」。 */
export function assertNatureVisuals(block: Readonly<Record<string, string>>): void {
  const keys = Object.keys(block);
  const missing = NATURE_VISUAL_FIELDS.filter((field) => !keys.includes(field));
  if (missing.length > 0) throw new Error(`自然侧三可视字段缺 ${missing.join(' / ')}（世界预设库.md L59–L61）`);
  const extra = keys.filter((key) => !(NATURE_VISUAL_FIELDS as readonly string[]).includes(key));
  if (extra.length > 0) throw new Error(`自然侧可视字段多出 ${extra.join(' / ')}（世界预设库.md L59–L61 只载三字段）`);
  for (const field of NATURE_VISUAL_FIELDS) {
    const description = block[field];
    if (typeof description !== 'string' || description.length === 0) {
      throw new Error(`字段「${field}」应为${NATURE_VISUAL_SHAPE}且不得为空（世界预设库.md L59–L61）`);
    }
  }
}

/**
 * **水面「有」／「无」**（WT L32「水面:**有**,而且很大。」／ L60「水面:**无。**」）：
 * 剥 Markdown 记号后**首字判读**。⚠️ 这个读法面是**我方推演**（资产只给两类正文，未给判定面）；
 * 空描述 ⇒ 真抛（不真通过）。
 */
export function waterPresence(description: string): '有' | '无' {
  const text = String(description).replace(/[*_`\s]/g, '');
  if (text.length === 0) throw new Error('水面描述不得为空（世界预设库.md L60「一条描述」）');
  return text.startsWith('无') ? '无' : '有';
}
