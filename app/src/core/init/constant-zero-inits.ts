/**
 * core/init/constant-zero-inits.ts —— §二／§四 里**取值已由资产写死**的两格：`world_seq` 初值 与 `cache_world_cursor` 初值
 *
 * 出处（原样句）：`初始化清单.md` L41「| | **`world_seq` 初值** | 常数 0 | ❌ |」／
 * L50「| | `cache_world_cursor` 初值 | 0 | ❌ |」／
 * L48「| **四 · 缓存落基线** | 感情 / 情绪 / 表达十数维的**当前值** | **= 基线值** | ❌ **"落基线"这个动作从没被写过** |」（两格所在的层；该层其余行归 `core/init/baseline-snapshot.ts`）。
 *
 * 状态如实登记：这两格在 IL 表里**无独立行**（`design-code-pending-master.md` IL 行只列 `L37·L70`／`L78`／`L81`／
 * `L190~L202`／`L151`／`L284~L295`／`L294~L295`／`L386~L392`）⇒ 本件按 L41／L50 原样句落点，如实标为**补格**。
 * `core/init/init-checklist-layers.ts` 只登记了这两行**行名**，未落取值。
 * 口径：**取值不是本件定的** —— L41 写「常数 0」、L50 写「0」，本件原样照抄，**只断言"必须是 0"**；
 * 两格的更新动作归别处（`core/world/world-seq.ts`／`core/world/stateless-read.ts`，**他单写域：只读、不导入**）。
 * **不是写入口**：无 I/O、不落盘；写入仍只走既有 5 条（`adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
 */

/** 取值被资产写死为 0 的两格（**逐字**格名，与 §二／§四 表行一致）。 */
export const ZERO_INIT_FIELDS = ['world_seq 初值', 'cache_world_cursor 初值'] as const;
export type ZeroInitField = (typeof ZERO_INIT_FIELDS)[number];

/** 两格的初值（L41「常数 0」／L50「0」——**同一个字面 `0`**，本件不派生、不等差化）。 */
export const ZERO_INIT_VALUE = 0;

/** L41／L50 的出处行号（写进错误信息，便于对账）。 */
export const ZERO_INIT_SOURCES: Readonly<Record<ZeroInitField, string>> = {
  'world_seq 初值': '初始化清单.md L41「常数 0」',
  'cache_world_cursor 初值': '初始化清单.md L50「0」',
};

/**
 * 校验一格初始化值。三条各自**真抛**：
 * 格名不在那两格里（不许拿本件当第三格的借口）／值不是 `0`（资产写死的就是 0，改数是裁权以外的事）／
 * 值不是数字（`'0'` 这种字符串也算错：两格是计数／序号，不是文本）。
 */
export function assertZeroInit(field: string, value: unknown): 0 {
  if (!(ZERO_INIT_FIELDS as readonly string[]).includes(field)) {
    throw new Error(
      `本件只覆盖 ${ZERO_INIT_FIELDS.join(' ／ ')} 两格：初始化清单.md L41／L50，收到「${String(field)}」`,
    );
  }
  if (typeof value !== 'number' || value !== ZERO_INIT_VALUE) {
    throw new Error(
      `${field} 的初值只能是 ${String(ZERO_INIT_VALUE)}：${ZERO_INIT_SOURCES[field as ZeroInitField]}，收到 ${JSON.stringify(value)}`,
    );
  }
  return ZERO_INIT_VALUE;
}
