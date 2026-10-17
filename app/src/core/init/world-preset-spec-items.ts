/**
 * core/init/world-preset-spec-items.ts —— §5.3「世界预设库:先写规格」：**规格要回答的五项**
 *
 * 出处（原样句）：`初始化清单.md` L243「## 5.3 ✅ 三 · 世界预设库:先写规格」／L245「**按设计者定:「先写规格,不写库」。**」／
 * L247「**规格要回答的:**」／L251「| **字段** | 一个预设包含哪些字段(区域表 / 景观表 / 天气集合 / 气候参数) |」／
 * L252「| **怎么被种子选中** | 种子 → 预设的映射规则(**同一个种子必须得到同一个预设**) |」／
 * L253「| **区域表的形状** | 一个住所 + 一个过渡空间 —— 每项有哪些字段 |」／L254「| **景观表的形状** | 同上 |」／
 * L255「| **天气集合的形状** | 有哪几种天气,各自影响什么 |」。
 * 状态（如实登记）：三态对账 `design-code-init-list.md` 的 27 行表里**没有 §5.3 这一段**（L243–L258 整段未被对账）；
 * 本件只落**五项的问题名与逐字内容**，**不落字段值、不落预设库、不落选中算法**（那是 `core/world/**` 他单写域）。
 * 口径：文字逐字取自 L251–L255（去 markdown 强调符），**不新增、不派生**；无数值。
 * **不是写入口**：无 I/O、不落盘；写入口仍只走 `adapters/ui-api.ts` 那 5 条。
 */

export interface PresetSpecItem {
  /** 「项」列（L251–L255 第 1 列逐字）。 */
  readonly item: string;
  /** 「内容」列（L251–L255 第 2 列逐字）。 */
  readonly content: string;
}

/** L245 逐字：先写规格,不写库。 */
export const WORLD_PRESET_SPEC_RULE = '先写规格,不写库';

/** 五项（L251–L255，顺序即资产表序）。 */
export const WORLD_PRESET_SPEC_ITEMS: readonly PresetSpecItem[] = [
  { item: '字段', content: '一个预设包含哪些字段(区域表 / 景观表 / 天气集合 / 气候参数)' },
  { item: '怎么被种子选中', content: '种子 → 预设的映射规则(同一个种子必须得到同一个预设)' },
  { item: '区域表的形状', content: '一个住所 + 一个过渡空间 —— 每项有哪些字段' },
  { item: '景观表的形状', content: '同上' },
  { item: '天气集合的形状', content: '有哪几种天气,各自影响什么' },
] as const;

/** L257 逐字：这三张表反推自 `世界系统.md` §4.1 / §4.2 / §5.2（本件只登记出处，不导入该文档）。 */
export const WORLD_PRESET_SHAPE_PROVENANCE = '世界系统.md §4.1 / §4.2 / §5.2';

/**
 * 校验「规格要回答的」五项：不是五项／项名与资产不符／内容被改写 ⇒ **真抛**（不静默补项、不改判）。
 */
export function assertPresetSpecItems(items: readonly PresetSpecItem[]): readonly PresetSpecItem[] {
  if (!Array.isArray(items) || items.length !== WORLD_PRESET_SPEC_ITEMS.length) {
    throw new Error(`§5.3「规格要回答的」恰${WORLD_PRESET_SPEC_ITEMS.length}项：初始化清单.md L251–L255，收到 ${String(Array.isArray(items) ? items.length : typeof items)}`);
  }
  WORLD_PRESET_SPEC_ITEMS.forEach((want, i) => {
    const got = items[i];
    if (got === null || typeof got !== 'object') throw new Error(`第 ${i + 1} 项须是 {item,content}：初始化清单.md L251–L255`);
    if (got.item !== want.item) throw new Error(`第 ${i + 1} 项的「项」须是「${want.item}」：初始化清单.md L${251 + i}，收到 ${String(got.item)}`);
    if (got.content !== want.content) throw new Error(`「${want.item}」的内容须逐字：「${want.content}」（L${251 + i}），收到 ${String(got.content)}`);
  });
  return items;
}
