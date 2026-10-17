/**
 * core/init/param-id-registry-state.ts —— §5.5.3「第 2 列现在填了 16 行,剩 13 行是 (待补登)」：登记态与两侧分组
 *
 * 出处（原样句）：`初始化清单.md` L338「## 5.5.3 第 2 列现在**填了 16 行**,剩 13 行是 `(待补登)`」／
 * L345「| **① 已在 `术语表.md` 查得到** | **16** | ✅ **原样用,出处写在块内第 5 列**(感情基础值 6 · 情绪静息值 10) |」／
 * L346「| **② 查不到** | **13** | ⚠️ `(待补登)` —— **待补进 `术语表.md`**(称呼阈值 3 · 依恋机制 4 · 调制 5 · 漂移分维 1) |」
 * 状态：对账格 `design-code-pending-master.md` L89 标 **P**（`L338·L346︱P｜§5.5.3 第 2 列「填了 16 行，剩 13 行 (待补登)」｜/`。
 * 未裁（**只报不裁**）：波4 切片 `design-code-init-list.md` L41 记「**与块内不符**：L307–L335 **29 行全有标识符**，
 * `grep -n 待补登` 只命中 L338／L346 两处**散文**，块内 **0** 处」；本件**只登记 L338／L345／L346 三处原话**，
 * 不裁哪处对、不改参数块、不判「待补登」是否已补（参数块在 `初始化清单.md`，写域外）。
 * 口径：数字逐字取自上述资产行（16／13 与 6+10／3+4+5+1），不新增、不派生；不读文件、不落盘、不新增写入口。
 */
/** L345 逐字：已在 `术语表.md` 查得到＝16 行（其中感情基础值 6 · 情绪静息值 10）。 */
export const ID_REGISTRY_FILLED_COUNT = 16;
/** L346 逐字：查不到＝13 行，标 `(待补登)`（称呼阈值 3 · 依恋机制 4 · 调制 5 · 漂移分维 1）。 */
export const ID_REGISTRY_PENDING_COUNT = 13;
/** L345／L346 逐字：登记处＝`术语表.md`。 */
export const ID_REGISTRY_AUTHORITY = '术语表.md';
/** L345 逐字：① 的分组构成（顺序即资产括号内行序）。 */
export const ID_REGISTRY_FILLED_GROUPS: readonly { readonly name: string; readonly count: number }[] = [
  { name: '感情基础值', count: 6 },
  { name: '情绪静息值', count: 10 },
];
/** L346 逐字：② 的分组构成（顺序即资产括号内行序）。 */
export const ID_REGISTRY_PENDING_GROUPS: readonly { readonly name: string; readonly count: number }[] = [
  { name: '称呼阈值', count: 3 },
  { name: '依恋机制', count: 4 },
  { name: '调制', count: 5 },
  { name: '漂移分维', count: 1 },
];

export interface IdRegistryGroup {
  readonly name: string;
  readonly count: number;
}

/** 两侧分组之和须分别等于 L345／L346 的两个数。**真抛**：和与资产行不符。 */
export function assertIdRegistryTotals(filled: readonly IdRegistryGroup[], pending: readonly IdRegistryGroup[]): true {
  const sum = (gs: readonly IdRegistryGroup[]): number => {
    if (!Array.isArray(gs) || gs.length === 0) throw new Error('§5.5.3 分组须为非空数组：初始化清单.md L345／L346');
    return gs.reduce((acc, g) => {
      if (!Number.isInteger(g?.count) || g.count <= 0) throw new Error(`§5.5.3 组「${String(g?.name)}」的条数须为正整数：初始化清单.md L345／L346`);
      return acc + g.count;
    }, 0);
  };
  const gotFilled = sum(filled);
  const gotPending = sum(pending);
  if (gotFilled !== ID_REGISTRY_FILLED_COUNT) {
    throw new Error(`§5.5.3 ① 的分组之和须为 ${ID_REGISTRY_FILLED_COUNT}：初始化清单.md L345，收到 ${gotFilled}`);
  }
  if (gotPending !== ID_REGISTRY_PENDING_COUNT) {
    throw new Error(`§5.5.3 ② 的分组之和须为 ${ID_REGISTRY_PENDING_COUNT}：初始化清单.md L346，收到 ${gotPending}`);
  }
  return true;
}

/** 逐组核对资产括号内的名与数（① 两组、② 四组，顺序亦核）。**真抛**：组名／条数／顺序不符。 */
export function assertIdRegistryGroups(filled: readonly IdRegistryGroup[], pending: readonly IdRegistryGroup[]): true {
  const cmp = (got: readonly IdRegistryGroup[], want: readonly IdRegistryGroup[], where: string): void => {
    if (!Array.isArray(got) || got.length !== want.length) {
      throw new Error(`§5.5.3 ${where} 须恰 ${want.length} 组：初始化清单.md ${where === '①' ? 'L345' : 'L346'}`);
    }
    want.forEach((w, i) => {
      if (got[i]?.name !== w.name) throw new Error(`§5.5.3 ${where} 第 ${i + 1} 组名须是「${w.name}」：初始化清单.md ${where === '①' ? 'L345' : 'L346'}`);
      if (got[i]?.count !== w.count) throw new Error(`§5.5.3 ${where}「${w.name}」条数须是 ${w.count}：初始化清单.md ${where === '①' ? 'L345' : 'L346'}`);
    });
  };
  cmp(filled, ID_REGISTRY_FILLED_GROUPS, '①');
  cmp(pending, ID_REGISTRY_PENDING_GROUPS, '②');
  return true;
}
