/**
 * core/init/core-memory-empty.ts —— 初始化第 0 秒：**核心记忆表为空**
 *
 * 出处（原样句）：`初始化清单.md` L190「## 5.1 ✅ 一 · 核心记忆表为空」／
 * L192「**记忆库有初始条目;而核心记忆表(≤ 5 条那条)为空。**」／
 * L196「**所以她一出生就是字面上的「未被过去塑造过」。**」／
 * L198「**核心记忆表为空 ⇒ 成长值机制在初始化那一刻不产出任何东西。**」／
 * L202「**它不是"初始化的一部分",是"初始化之后才可能出现的东西"。**」。
 *
 * 未见记号：`design-code-pending-master.md` L88（IL 行）`L190~L202︱N｜§5.1 核心记忆表为空｜src/`；
 * 波4 切片 `design-code-init-list.md` L28 三态＝**未见**（「`app/src` 内 `core_memory|coreMemory|CORE_MEMORY` **0 命中**」）。
 *
 * 口径：本件只断言**空**这一条形状 —— **不建条目表、不给上限值、不动成长值**。
 * 「≤ 5 条」是资产正文里的**括注说明**（L192），不是本件可以定下来的数；本件只收「表长度为 0」。
 * **不是写入口**：本件无 I/O、不落盘；核心记忆的写入路径不在本单写域（本单也不新增）。
 */

/** 初始化那一刻的核心记忆表。空表是**唯一合法形态**（L192／L198）。 */
export type CoreMemoryAtInit = readonly never[];

/** 第 0 秒的核心记忆表原样（L192「核心记忆表…为空」）。 */
export const EMPTY_CORE_MEMORY_AT_INIT: CoreMemoryAtInit = [];

/** 初始化期（第 0 秒）与「之后」的分界理由（L202 逐字）。 */
export const CORE_MEMORY_IS_NOT_INIT = '它不是"初始化的一部分",是"初始化之后才可能出现的东西"。';

/**
 * 断言：初始化期的核心记忆表**必须是空的**。有任何一条 ⇒ **真抛**。
 * 不裁「表里该放什么」——只说**此刻不能有**（L198：那一刻成长值不产出任何东西）。
 */
export function assertCoreMemoryEmptyAtInit(entries: readonly unknown[]): CoreMemoryAtInit {
  if (!Array.isArray(entries)) {
    throw new Error('核心记忆表必须是数组（初始化清单.md L192「核心记忆表…为空」）');
  }
  if (entries.length !== 0) {
    throw new Error(
      `初始化第 0 秒核心记忆表必须为空，收到 ${String(entries.length)} 条：初始化清单.md L196／L198／L202`,
    );
  }
  return EMPTY_CORE_MEMORY_AT_INIT;
}
