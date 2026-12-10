/**
 * core/init/memory-library-io.ts —— **记忆库读写口的注入形状**（只有类型，无 I/O、无常量）
 *
 * 〔deps-fix〕`core/init/{init-product-memory,init-snapshot-complete,snapshot-selfcheck}.ts` 原来直接
 * import `adapters/memory-store.ts` 的 `readMemoryLibrary`／`writeMemoryEntries`（core→adapters 反向依赖）。
 * 按「读盘／写盘变显式入参、由装配点传入」处置：三个 core 函数各收一个 io 对象，类型在**本件**声明。
 * 装配点＝`adapters/ui-api.ts`（唯一调用方，产品实现＝`adapters/memory-store.ts` 的同名导出）。
 *
 * 为什么类型放 core：接口只用 core 的 `MemorySeedEntry` 形状；适配层实现（`MemoryLibraryFile` 等）
 * 结构上满足这些类型 ⇒ 不需要把适配层类型搬进 core，也不产生第二份实现。
 */

import type { MemorySeedEntry } from './memory-seed.js';

/** 读记忆库的形状（`adapters/memory-store.ts:readMemoryLibrary` 的返回值结构子集）。 */
export interface MemoryLibraryRead {
  /** 文件 `schema`（`memory-library/v1`）。 */
  readonly schema: string;
  /** 条目（形状归 `core/init/memory-seed.ts`，本件只搬）。 */
  readonly entries: readonly MemorySeedEntry[];
}

/** 合并写的回执（`adapters/memory-store.ts:writeMemoryEntries` 的返回值结构子集）。 */
export interface MemoryLibraryWrite {
  readonly added: number;
  readonly merged: number;
}

/**
 * **只读口**：`readMemoryLibrary` —— 缺文件 ⇒ `null`；坏 JSON／非对象／schema 不符 ⇒ 抛
 * （口径归实现方，core 不重写）。
 */
export interface MemoryLibraryReadIo {
  readonly readMemoryLibrary: (path: string) => MemoryLibraryRead | null;
}

/**
 * **读写口**：只读口 ＋ `writeMemoryEntries`（按 `id` 合并写；`atSeconds` 由调用方给，实现不读钟）。
 */
export interface MemoryLibraryIo extends MemoryLibraryReadIo {
  readonly writeMemoryEntries: (path: string, entries: readonly MemorySeedEntry[], atSeconds: number) => MemoryLibraryWrite;
}
