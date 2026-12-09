/**
 * core/tools/product-registry.ts —— **产品工具注册表**（四条固定成员，注册即固定）
 *
 * 所有者 2026-12-06 裁定：「现有工具是最小闭环的固定成员，不设计卸载/启停」。
 *
 * ## 固定成员（`TASK-AGENT-TOOLS-20261206` R3）
 * `edit_cognition`／`memory.recall`／`cognition.read`／`diary.read`。
 *
 * ## 为什么在这里
 * - `edit_cognition` 的 schema 原在 `adapters/tool-turn.ts`（手写声明），执行器在
 *   `core/tools/model-tools.ts`；现在 schema 搬到本条目的 `schema`，执行仍委托既有执行器
 *   ⇒ function calling 与 `[[tool]]` 文本块**共用同一执行器**，行为逐字不变；
 * - `promptLine` 是 L0 与稳定层提示词的唯一来源（不再有第二份手写清单）；
 * - 没有 `enabled`／unload：四条写在这里就是全部。
 */
import type { LlmToolSpec } from '../../types/llm.js';
import { createToolRegistry, type ToolDefinition } from './registry.js';
import { executeTool } from './model-tools.js';
import { cognitionReadDefinition, diaryReadDefinition, memoryRecallDefinition } from './recall-tools.js';

/** 统一工具块示例（提示词里**唯一**一份；kinds／稳定层都从它取）。 */
export const TOOL_BLOCK_EXAMPLE = '[[tool]]{"tool":"edit_cognition","args":{"type":"self","action":"write","text":"…"}}[[/tool]]';

/** `edit_cognition` 的 function calling 声明（逐字搬自 `adapters/tool-turn.ts`）。 */
export const EDIT_COGNITION_SPEC: LlmToolSpec = {
  type: 'function',
  function: {
    name: 'edit_cognition',
    description: '改你自己的认知：便签（note）、日记（diary）、你对自己的看法（self）、你对他的看法（user）。记忆不在可改范围。',
    parameters: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['note', 'diary', 'self', 'user', 'relation', 'self_preference', 'self_habit', 'user_preference', 'user_habit', 'appearance', 'name'], description: '改哪一栏（name＝你自己的名字）' },
        action: { type: 'string', enum: ['list', 'write', 'edit', 'delete', 'pin'], description: '动作' },
        id: { type: 'string', description: 'type=note 的 edit/delete/pin 要先 list 拿到 id' },
        text: { type: 'string', description: '写入的正文（type=name 时就是你的新名字）' },
        about: { type: 'string', description: '关于谁/哪件事' },
        pinned: { type: 'boolean', description: '置顶与否' },
      },
      required: ['type', 'action'],
    },
  },
};

/** 她自己的那一栏（便签／日记／自我认知／对对方的看法）：三行提示词逐字与 L0 规格一致。 */
const EDIT_COGNITION_PROMPT = [
  '改认知（edit_cognition）',
  '  读    —',
  '  写    便签（一句话）／你对自己的看法／你对他的看法／你们的关系／你自己的名字（type=name，正文写新名字）',
  '  意思  你特别想留着的话与判断。写进去就留下，不会自己消失；清不清由你。名字改了下一句就叫新名字（不用等整理）',
].join('\n');

/** 固定成员之一：改自己的认知（执行器仍是 `model-tools.ts:executeTool`）。 */
const editCognitionDefinition: ToolDefinition = {
  id: 'edit_cognition',
  schema: EDIT_COGNITION_SPEC,
  permission: 'write',
  failure: '写不进去就如实说没记住（不假装写了）',
  promptLine: EDIT_COGNITION_PROMPT,
  promptOrder: 4,
  execute: (call, context) => executeTool(call, context.deps),
};

/** 四条固定成员（顺序＝`specs()` 的顺序；提示词顺序由 `promptOrder` 定）。 */
export const PRODUCT_TOOL_DEFINITIONS: readonly ToolDefinition[] = Object.freeze([
  editCognitionDefinition,
  memoryRecallDefinition,
  cognitionReadDefinition,
  diaryReadDefinition,
]);

/** 产品注册表（唯一一份；没有任何启停开关）。 */
export const PRODUCT_TOOL_REGISTRY = createToolRegistry(PRODUCT_TOOL_DEFINITIONS);
