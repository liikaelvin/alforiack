/**
 * adapters/tool-turn.ts —— **兼容出口**（工具声明现归 `core/tools/product-registry.ts`）
 *
 * 旧调用点只要 `edit_cognition` 那一条声明；声明本体已搬进产品注册表条目，本件只转出，
 * 不再手写第二份 schema。
 */
import type { LlmToolSpec } from '../types/llm.js';
import { EDIT_COGNITION_SPEC } from '../core/tools/product-registry.js';

/** `edit_cognition` 的声明（数组形，保持旧调用口径）。 */
export const NOTE_TOOL_SPECS: readonly LlmToolSpec[] = [EDIT_COGNITION_SPEC];
