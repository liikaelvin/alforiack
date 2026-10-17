/**
 * core/init/initial-memory-metadata-pending.ts —— §3.3「初始记忆条目的元数据从哪来」：三行待填 ＋ 一条必填性
 *
 * 出处（原样句）：`初始化清单.md` L113「### 另一个必须写清的:**初始记忆条目的元数据从哪来**」／
 * L115「**每条记忆都带情绪指纹、激活值、情感强度。而初始的那几条:**」／L119「| **情绪指纹** | ⚠️ 是"她**现在**读它时的情绪",
 * 还是"**当时**的情绪"?**两者不同** |」／L120「| **激活值** | 若按 ACT-R,新写入的激活值由情感强度决定 —— **那初始的几条没有"写入时刻"** |」／
 * L121「| **遗忘度** | 同上 |」／L123「> **这三样在"从零开始"时都没问题(没有初始条目)。**」／
 * L124「> **而一旦用户选了"她记得",它们就必须有定义。**」／L125「> **⚠️ 登记为待裁。**」。
 * 状态如实登记：IL 行只列 L218／L222~L223 ⇒ L113–L125 **无独立行**，本件如实标为**补格**；分工：`initial-memory-marks.ts`
 * 落 L217／L218 的带与不带，`moodless-metadata-infeasible.ts` 落 §5.2 L206–L211，`first-recall-route.ts` 落 L219 的何时产生，
 * 本件只落这张表的**三行名／两句必填性／待裁标记**。口径：L115 正文写「情感强度」、L117–L121 表列写「遗忘度」——两处名不同，
 * 本件**不并表、不改字**；不给取值／阈值／时刻。**不是写入口**：无 I/O、无 import、不落盘。
 */

/** L113 逐字：这一问的名字。 */
export const METADATA_QUESTION = '初始记忆条目的元数据从哪来';

/** L115 逐字：每条记忆都带的三样（正文口径；与下表「遗忘度」不同名 —— 差异留账）。 */
export const EVERY_MEMORY_CARRIES = ['情绪指纹', '激活值', '情感强度'] as const;

/** L119–L121 表行：元数据名 ＋「从哪来」格逐字（去强调符）。 */
export const INITIAL_METADATA_ROWS = [
  { field: '情绪指纹', source: '⚠️ 是"她现在读它时的情绪",还是"当时的情绪"?两者不同' },
  { field: '激活值', source: '若按 ACT-R,新写入的激活值由情感强度决定 —— 那初始的几条没有"写入时刻"' },
  { field: '遗忘度', source: '同上' },
] as const;
export type InitialMetadataField = (typeof INITIAL_METADATA_ROWS)[number]['field'];

/** L123 逐字：从零开始为什么没问题。L124 逐字：一旦"她记得"就必须有定义。L125 逐字：仍未裁。 */
export const NO_INITIAL_ENTRIES_NO_PROBLEM = '这三样在"从零开始"时都没问题(没有初始条目)。';
export const MUST_BE_DEFINED_IF_SHE_REMEMBERS = '而一旦用户选了"她记得",它们就必须有定义。';
export const METADATA_STILL_OPEN = '登记为待裁';

/** 断言：没有初始条目时（L123），三样元数据**不该有槽位**。给了 ⇒ 真抛（带不带归 `initial-memory-marks.ts`）。 */
export function assertNoMetadataWithoutInitialEntries(slots: readonly unknown[]): readonly unknown[] {
  if (!Array.isArray(slots)) throw new Error('元数据槽位须是数组：初始化清单.md L123');
  if (slots.length !== 0) {
    throw new Error(`${NO_INITIAL_ENTRIES_NO_PROBLEM} —— 此时不该出现元数据槽位，收到 ${String(slots.length)} 件：初始化清单.md L123`);
  }
  return slots;
}

/**
 * 断言：选了「她记得」时三样**每一样都必须有定义**（L124）。缺任一件 ⇒ 真抛；不判定义内容（L125 仍待裁）。
 */
export function assertMetadataDefinedIfRemembered(defined: readonly string[]): readonly InitialMetadataField[] {
  if (!Array.isArray(defined)) throw new Error('已定义的元数据须是数组：初始化清单.md L124');
  const fields = INITIAL_METADATA_ROWS.map((r) => r.field);
  const missing = fields.filter((f) => !defined.includes(f));
  if (missing.length > 0) {
    throw new Error(`${MUST_BE_DEFINED_IF_SHE_REMEMBERS} 缺：${missing.join('／')}（L124，L125「${METADATA_STILL_OPEN}」）`);
  }
  return fields;
}

/** 断言：把三行的「从哪来」当成已裁（给出具体来源）⇒ 真抛（L125）。 */
export function assertMetadataSourceStillOpen(claimedSettled: boolean): string {
  if (claimedSettled) throw new Error(`三样元数据的「从哪来」${METADATA_STILL_OPEN}（初始化清单.md L125）—— 不许自行定来源`);
  return METADATA_STILL_OPEN;
}
