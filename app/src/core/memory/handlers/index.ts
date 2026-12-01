/**
 * core/memory/handlers/index.ts —— 记忆侧两模块的 `handle` 总出口（D1）
 *
 * | 模块 | id | 信号 | 既有实现（本件只包一层） |
 * |---|---|---|---|
 * | 记忆 | `memory` | `s8.memory-write`／`s9.memory-read` | `memory/library.ts:writeMemory`／`retrieve` |
 * | 日记 | `diary` | `s13.diary` | `memory/diary-write.ts:diaryVerdict`／`diaryWhat`（不写盘） |
 *
 * 与数值侧四个（`core/numeric/handlers/index.ts`）合起来即六个模块；形状同 `core/main.ts` 的 `RegisteredModule`。
 * 两个 handler：**不读盘、不写盘、不取时钟**、**不 emits**（编排归 main）。
 */
export { MEMORY_MODULE_ID, MEMORY_SIGNALS, memoryModule, handleMemory, type MemoryConfigPort } from './memory.js';
export { DIARY_MODULE_ID, DIARY_SIGNALS, diaryModule, handleDiary } from './diary.js';

import { memoryModule } from './memory.js';
import { diaryModule } from './diary.js';
import type { RegisteredModule } from '../../main.js';

/** 记忆侧两个模块（顺序＝信号顺序）。 */
export const MEMORY_SIDE_MODULES: readonly RegisteredModule[] = [memoryModule, diaryModule];
