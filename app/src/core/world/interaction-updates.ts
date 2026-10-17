/**
 * 「未见211·世界（第五组）」A 条：§3.2 交互更新**四类**及其世界侧动作。
 *
 * 出处（逐字，`世界系统.md` L337–L346）：
 * - `:337`「## 3.2 交互更新:次元壁触发」
 * - `:341`「| 生活用品添加 | 生活空间中生成对应物品 |」／`:342`「| 生活用品减少 | 移除对应物品 |」
 * - `:343`「| 投喂 | 生成食物 |」／`:344`「| 摸摸 | **不改变环境**,只产生触碰事件 |」
 * - `:346`「**过滤、拒绝、以及"该谁出面",全部见 §九。**」
 *
 * 本件只落**类型名与动作归属**：零 import、零数值、零写路径；
 * 「过滤／拒绝／该谁出面」的判据**归 §九**（`core/protection/`，不在本目录）⇒ **不落**。
 */

/** 交互类型（`世界系统.md:341–344` 第一列，**逐字同序**）。 */
export const INTERACTION_KINDS = ['生活用品添加', '生活用品减少', '投喂', '摸摸'] as const;

/** 类型名（字面量联合，防 `string` 宽化）。 */
export type InteractionKind = (typeof INTERACTION_KINDS)[number];

/** 四类（`:341–344` 表格恰四行）。 */
export const INTERACTION_KIND_COUNT = INTERACTION_KINDS.length;

/** 世界侧更新（`:341–344` 第二列，**逐字同序**）。 */
export const INTERACTION_WORLD_UPDATES = [
  '生活空间中生成对应物品',
  '移除对应物品',
  '生成食物',
  '不改变环境,只产生触碰事件',
] as const;

/** 唯一**不改变环境**的那一类（`:344` 加粗处）。 */
export const NO_ENV_CHANGE_KIND: InteractionKind = '摸摸';

/** 过滤／拒绝／该谁出面的归属（`:346` 逐字）＝§九，**不在世界侧**。 */
export const FILTER_OWNER_RULE = '**过滤、拒绝、以及"该谁出面",全部见 §九。**';

/** 归属校验的唯一失败通道（消息即原因）。 */
export class InteractionUpdateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InteractionUpdateError';
  }
}

/** 交互类型必须是四类之一（`:341–344`）。 */
export function assertInteractionKind(kind: string): void {
  if (!(INTERACTION_KINDS as readonly string[]).includes(kind)) {
    throw new InteractionUpdateError(`未知交互类型「${kind}」：§3.2 交互更新恰四类（世界系统.md:341–344）`);
  }
}

/** 世界侧动作必须与该类型逐字对应（`:344` 摸摸＝**不改变环境**）。 */
export function assertWorldUpdate(kind: string, update: string): void {
  assertInteractionKind(kind);
  const index = (INTERACTION_KINDS as readonly string[]).indexOf(kind);
  const expected = INTERACTION_WORLD_UPDATES[index];
  if (update !== expected) {
    throw new InteractionUpdateError(`「${kind}」的世界侧更新应为「${String(expected)}」（世界系统.md:341–344），收到「${update}」`);
  }
}
