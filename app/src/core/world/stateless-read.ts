/**
 * 「感知层无状态」与「它需要一个游标」**同时成立**的形状守卫（C 条）。
 *
 * 出处（逐字，`世界系统.md` §2.6）：
 * - `:244`「感知层读 cache_world_cursor(上次读到的序号)」
 * - `:248`「└─ 写回 cache_world_cursor = 当前最大序号」
 * - `:251`「| 名 | 位置 | 谁写 |」`|:253|`「| **`cache_world_cursor`** | **缓存数据(她这一侧)** | **感知层**读取时更新 |」
 * - `:255`「### 它是感知层**唯一的写**,而它写的位置**不在感知层里**」
 * - `:260`「| **存放处** | 缓存数据——**她的意识场**,不是感知层的内部状态 |」
 * - `:263`「**所以"感知层无状态"与"它需要一个游标"同时成立**:」
 * - `:264`「无状态说的是**它不持有任何量**,而游标是**缓存的一部分**,」
 *
 * ⚠️ 本件只落**形状与归属**：`cache_world_cursor` 的**更新动作**归感知层（不在本目录），
 * 本件**不落任何写路径**，也不落任何数值。
 */

/** 游标名（`世界系统.md:244` 逐字）。 */
export const WORLD_CURSOR_FIELD = 'cache_world_cursor';

/** 感知层**唯一的写**（`世界系统.md:255`）。 */
export const SOLE_WRITE = WORLD_CURSOR_FIELD;

/** 存放处＝缓存数据／她的意识场，**不是**感知层的内部状态（`:253`／`:260`）。 */
export const CURSOR_HOME = '缓存数据——她的意识场';

/** 无状态的含义（`:264` 逐字）。 */
export const STATELESS_RULE = '无状态说的是它不持有任何量,而游标是缓存的一部分';

/** 同时成立那句（`:263` 逐字）。 */
export const BOTH_HOLD_RULE = '所以"感知层无状态"与"它需要一个游标"同时成立:';

/** 归属校验的唯一失败通道（消息即原因）。 */
export class StatelessReaderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StatelessReaderError';
  }
}

/** 读游标的**界面**：感知层的输入面只有「读缓存游标」这一项。 */
export interface StatelessReader {
  /** 读上次读到的序号；无历史时为 `null`（`世界系统.md:244`「上次读到的序号」）。 */
  readonly readCursor: () => number | null;
}

/**
 * 守卫：① 读面**只有** `readCursor` 一项（多一个持有量 ⇒ 真抛）；
 * ② 不许出现「持有量」形状（数组／Map／Set／可变计数器字段）⇒ 真抛。
 */
export function assertStatelessReader(reader: Record<string, unknown>): void {
  for (const key of Object.keys(reader)) {
    const value = reader[key];
    if (Array.isArray(value) || value instanceof Map || value instanceof Set) {
      throw new StatelessReaderError(
        `字段「${key}」形如持有量容器 ⇒ 感知层不得持有量（世界系统.md:264）`,
      );
    }
  }
  const keys = Object.keys(reader).sort();
  if (keys.length !== 1 || keys[0] !== 'readCursor') {
    throw new StatelessReaderError(
      `感知层读面只应有 readCursor 一项（世界系统.md:264「不持有任何量」），收到 [${keys.join(', ')}]`,
    );
  }
  if (typeof reader.readCursor !== 'function') {
    throw new StatelessReaderError(
      'readCursor 须为函数（世界系统.md:244「感知层读 cache_world_cursor」）',
    );
  }
}
