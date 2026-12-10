/**
 * core/init/memory-libraries-initial.ts —— §3.3「**她的记忆**」的四条初值登记
 * 出处（原样句）：`初始化清单.md` L89「## 3.3 她的记忆 ⚠️ 无人管」／L95「| **四类记忆库的初值** | 用户选 + 档案展开(见 §四) |」／
 * L96「| **自传体记忆** | **用户决定** |」／L97「| **关于用户的记忆** | 同上 |」／L98「| **日记库** | **空** —— 她没有昨天 |」／
 * L99「| **`self_concept` 初值** | 档案的「自我认知初始值」区块 ✅ 已有 |」；§一 同批表行 L42「| **三 · 她的记忆** | **四类记忆库的初值** | 用户选 + 档案展开 | ❌ **无人管** |」。
 * 状态如实登记（**不当"未见"用**）：对账格 `design-code-pending-master.md` L87（IL 行）该格标 **P（部分）**
 * ——「`L95︱P｜§3.3 四类记忆库初值`」；波4 切片 `design-code-init-list.md` §一 记「**"四类库"分类**在 `app/src`
 * **0 命中**（`自传体` 0）」⇒ 本件落的是该格**"分类无落点"的那一半**，本单**不**计入「未见 211」。
 * ⚠️ §一 表（L42–L47）与 §3.3 表（L95–L99）**行集不同**（§一 另有「核心记忆表」一行）：本件**不**替所有者并表，
 * 只登记 §3.3 的四行，差异写进回报的未决项。**不落任何条数／上限／具体条目**（「用户选」未裁 ⇒ 无值可落）。
 * **不是写入口**：无 I/O、不落盘。
 */

/** 组行（L95 逐字）。 */
export const MEMORY_LIBRARY_INITIAL_GROUP = { row: '四类记忆库的初值', source: '用户选 + 档案展开(见 §四)' } as const;

/** §3.3 表内四行（L96–L99 逐字：库名 ＋ 从哪来）。 */
export const MEMORY_LIBRARY_INITIAL_ROWS = [
  { library: '自传体记忆', source: '用户决定' },
  { library: '关于用户的记忆', source: '同上' },
  { library: '日记库', source: '空 —— 她没有昨天' },
  { library: 'self_concept 初值', source: '档案的「自我认知初始值」区块' },
] as const;

export type MemoryLibraryId = (typeof MEMORY_LIBRARY_INITIAL_ROWS)[number]['library'];

/** L98 逐字（日记库为什么是空）。 */
export const DIARY_LIBRARY_IS_EMPTY_AT_INIT = '她没有昨天';

/**
 * 校验一条库的初值来源。两条各自**真抛**：
 * - 库名不在 §3.3 四行里 ⇒ 抛（L95「**四类**记忆库的初值」）；
 * - 来源与该行登记不符 ⇒ 抛（L96–L99 逐字；含把 `self_concept` 写成"用户决定"——L99 已闭合为档案区块）。
 */
export function assertLibraryInitialSource(library: MemoryLibraryId, source: string): MemoryLibraryId {
  const row = MEMORY_LIBRARY_INITIAL_ROWS.find((r) => r.library === library);
  if (row === undefined) {
    throw new Error(
      `§3.3 只登记四行：${MEMORY_LIBRARY_INITIAL_ROWS.map((r) => r.library).join(' / ')}（初始化清单.md L95–L99）`,
    );
  }
  if (source !== row.source) {
    throw new Error(`「${row.library}」的初值来源须是「${row.source}」：初始化清单.md L96–L99，收到 ${String(source)}`);
  }
  return library;
}

/**
 * 校验日记库的初值。两条各自**真抛**：非数组 ⇒ 抛；非空 ⇒ 抛（L98「**空** —— 她没有昨天」）。
 * **不裁别处该怎么写日记**（本件只判初始化那一刻）。
 */
export function assertDiaryLibraryEmptyAtInit(entries: readonly unknown[]): readonly unknown[] {
  if (!Array.isArray(entries)) {
    throw new Error('日记库初值须是数组：初始化清单.md L98');
  }
  if (entries.length !== 0) {
    throw new Error(`初始化那一刻日记库为空（资产原话「${DIARY_LIBRARY_IS_EMPTY_AT_INIT}」）：初始化清单.md L98`);
  }
  return entries;
}
