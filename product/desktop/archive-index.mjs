/**
 * archive-index.mjs —— 档案索引里那一格「找人送哪个会话」的写入口（纯函数，零 I/O）
 *
 * 为什么单独一件：`launch.mjs` 是启动器（起服务器、开窗口），把可判的算术混在里面就测不了；
 * 而这一格是**产品读、启动器写**的唯一交界（`app/src/adapters/handoff-wire.ts` 读它）——
 * 两边口径必须同一份，`sessionId` 空 ⇒ **删掉那个字段**（不是存空串）。
 *
 * 形状（`product/archives/index.json`）：
 * ```
 * { schema, current: "a-…", list: [ { id, name, createdAt?, lastUsedAt?, handoffSessionId? } ] }
 * ```
 */

/**
 * 把 `handoffSessionId` 写进指定档案（返回**新对象**，不改入参）。
 *
 * - `sessionId` 去空白后为空 ⇒ 删掉这个档案的该字段（＝这个档案不找人）；
 * - 档案不存在 ⇒ **抛**（不静默什么都不做，那会让调用方以为存上了）。
 */
export function withHandoffSessionId(index, id, sessionId) {
  if (typeof index !== 'object' || index === null || !Array.isArray(index.list)) throw new Error('档案索引形状不对（缺 list 数组）');
  if (typeof id !== 'string' || id.trim() === '') throw new Error('缺档案 id');
  if (!index.list.some((item) => typeof item === 'object' && item !== null && item.id === id)) throw new Error(`没有这个档案：${id}`);
  const trimmed = typeof sessionId === 'string' ? sessionId.trim() : '';
  return {
    ...index,
    list: index.list.map((item) => {
      if (item.id !== id) return item;
      const { handoffSessionId: _drop, ...rest } = item;
      return trimmed === '' ? rest : { ...rest, handoffSessionId: trimmed };
    }),
  };
}

/** 读那一格（没配／空串 ⇒ `null`；与 `app/src/core/handoff.ts:handoffSessionIdOf` 同口径）。 */
export function handoffSessionIdOfItem(item) {
  const raw = typeof item === 'object' && item !== null ? item.handoffSessionId : undefined;
  return typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null;
}
