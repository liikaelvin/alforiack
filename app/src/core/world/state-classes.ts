/**
 * 世界状态**读四类** ＋ 「事件类必须带序号」的守卫（B 条）。
 *
 * 出处（逐字）：
 * - `世界系统.md:106`「**它只读两样东西:时钟 + 世界状态。** 世界状态里它只用**天气、时段、潮汐 / 月相、事件(含序号)**四类;」
 * - `世界系统.md:120~123` 表体四类：
 *   「| 当前**天气** | **调制信号**(见 2.4) |」
 *   「| 当前**时段**(昼夜八段) | **环境描述**(一段可读文本)+ **调制信号**(见 2.4 · 6.2) |」
 *   「| **潮汐 / 月相** | 只进**环境描述**——**不调制**(见 7.1.1) |」
 *   「| 正在发生的**事件** | 一条**可被注意到的变化**(若无则空) |」
 * - `世界系统.md:126`「| **事件序号** | 配合 `cache_world_cursor` 判断哪些是新的(见 2.6) |」
 * - `世界系统.md:241`「世界事件带「单调递增序号」world_seq」
 *
 * ⚠️ 本件**只落类别名与「事件带序号」这一条**；潮汐／月相**取值**（`世界系统.md:568~572`
 * 的周期数）**一律不落** —— 周期量属取值类，本件不含任何数值常量。
 */

/** 恰好四类，**同序**（`世界系统.md:106`／`:120~123`）。 */
export const WORLD_STATE_CLASSES: readonly string[] = [
  '天气',
  '时段',
  '潮汐 / 月相',
  '事件',
];

/** 类别计数（`世界系统.md:106` 的「四类」）。 */
export const WORLD_STATE_CLASS_COUNT = 4;

/** 带序号的类别名（`世界系统.md:106` 的「事件(含序号)」）。 */
export const SEQUENCED_CLASS = '事件';

/** 序号字段名（`世界系统.md:241` 逐字）。 */
export const WORLD_SEQ_FIELD = 'world_seq';

/** 序号要求（`世界系统.md:241` 逐字）。 */
export const SEQ_RULE = '世界事件带「单调递增序号」world_seq';

/** 类别名逐字比对的唯一失败通道（消息即原因）。 */
export class WorldStateClassError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorldStateClassError';
  }
}

/** 四类逐字同序、等条数；多／少／次序颠倒／改名 ⇒ 真抛。 */
export function assertWorldStateClasses(classes: readonly string[]): void {
  if (classes.length !== WORLD_STATE_CLASS_COUNT) {
    throw new WorldStateClassError(
      `世界状态读四类（世界系统.md:106），收到 ${classes.length} 类`,
    );
  }
  for (let i = 0; i < WORLD_STATE_CLASS_COUNT; i += 1) {
    if (classes[i] !== WORLD_STATE_CLASSES[i]) {
      throw new WorldStateClassError(
        `第 ${i + 1} 类应为「${WORLD_STATE_CLASSES[i]}」，收到「${classes[i]}」`,
      );
    }
  }
}

/** 事件类缺序号字段（或序号非整数）⇒ 真抛（`世界系统.md:106`／`:241`）。 */
export function assertSequencedEvent(event: Record<string, unknown>): void {
  const seq = event[WORLD_SEQ_FIELD];
  if (seq === undefined) {
    throw new WorldStateClassError(
      `事件类必须含「${WORLD_SEQ_FIELD}」（世界系统.md:106「事件(含序号)」／:241），实际缺该字段`,
    );
  }
  if (typeof seq !== 'number' || !Number.isInteger(seq)) {
    throw new WorldStateClassError(
      `「${WORLD_SEQ_FIELD}」须为整数（世界系统.md:241「单调递增序号」），收到 ${typeof seq} ${String(seq)}`,
    );
  }
}
