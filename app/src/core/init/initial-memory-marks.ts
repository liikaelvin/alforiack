/**
 * core/init/initial-memory-marks.ts —— 初始记忆**带什么／不带什么**（§5.2 裁决 C）
 *
 * 出处（原样句，`初始化清单.md` 那张表）：
 * L213「### 裁决:**C —— 第一次被想起时才算**」／
 * L217「| **初始记忆带的** | **一个统一的初始激活值**」／
 * L218「| **初始记忆不带的** | **情绪指纹** |」。
 *
 * 状态如实登记（**不当"未见"用**）：对账格 `design-code-pending-master.md`（IL 行）
 * 「`L218`︱P｜§5.2 初始记忆不带情绪指纹｜src/」——该格标 **P（部分）**；
 * 波4 切片 `design-code-init-list.md` 该行记「部分：`types/memory.ts` `MemoryEntry` 确无情绪指纹字段
 * （⇒ 不带）；但**"第一次想起时才算"的生成动作**无落点」⇒ 本件落的是**初始化侧那条「不带」的判据**。
 *
 * 口径：只落**带／不带**这件结构判据 ＋ **必填性**。**数值未标定**（L392「统一初始激活值的数」自标标定期）
 * ⇒ 本件**不给任何激活值、不给任何数**；「何时产生」由 `first-recall-route.ts` 承接（同单另一件）。
 * **不是写入口**：本件无 I/O、不落盘、不接 HTTP。
 */

/** L217 那格（**逐字**）：初始记忆带的是**一个统一的**初始激活值。 */
export const INITIAL_MEMORY_CARRIES = '一个统一的初始激活值';

/** L218 那格（**逐字**）：初始记忆**不带**情绪指纹。 */
export const INITIAL_MEMORY_NOT_CARRIES = '情绪指纹';

/** 初始记忆的最小形状：只需一个激活值槽位（值不在此处产生 —— L392 仍是标定期）。 */
export interface InitialMemoryMarks {
  readonly 初始激活值: unknown;
}

/**
 * 校验一条**初始**记忆的标记：① 必须带 `初始激活值` 槽位（L217）；
 * ② **不得**带 `情绪指纹`（L218 —— 它是「第一次想起」时才产生的，不是初始化时写的）。
 * 任一条不满足 ⇒ **真抛**（不静默删字段、不补默认值）。
 */
export function assertInitialMemoryMarks(entry: unknown): InitialMemoryMarks {
  if (Array.isArray(entry) || typeof entry !== 'object' || entry === null) {
    throw new Error(`初始记忆必须是对象，收到 ${Array.isArray(entry) ? 'array' : typeof entry}`);
  }
  const bag = entry as Record<string, unknown>;
  if (bag['初始激活值'] === undefined) throw new Error(`初始记忆必须带「${INITIAL_MEMORY_CARRIES}」（初始化清单.md L217）`);
  if (bag[INITIAL_MEMORY_NOT_CARRIES] !== undefined) {
    throw new Error(`初始记忆不得带「${INITIAL_MEMORY_NOT_CARRIES}」：它第一次被想起时才产生（初始化清单.md L218）`);
  }
  return entry as InitialMemoryMarks;
}
