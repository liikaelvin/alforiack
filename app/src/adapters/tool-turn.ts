/**
 * adapters/tool-turn.ts —— **她能用的工具声明**（唯一一个 `edit_cognition`）
 *
 * 所有者 2026-12-05：「工具统一成 edit_cognition，修改项应该是工具参数。」
 *
 * 本件只剩**声明**：声明交给说话那次调用（function calling）用；模型实际更常用的是
 * 文本工具块（`[[tool]]…[[/tool]]`），那条由 `/turn` 每轮就地解析执行（不需要触发词、
 * 不多调一次模型）。执行器与权限表在 `core/tools/model-tools.ts`。
 */

import type { LlmToolSpec } from '../types/llm.js';

export const NOTE_TOOL_SPECS: readonly LlmToolSpec[] = [
  {
    type: 'function',
    function: {
      name: 'edit_cognition',
      description: '改你自己的认知：便签（note）、日记（diary）、你对自己的看法（self）、你对他的看法（user）。记忆不在可改范围。',
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['note', 'diary', 'self', 'user', 'relation', 'self_preference', 'self_habit', 'user_preference', 'user_habit', 'appearance'], description: '改哪一栏' },
          action: { type: 'string', enum: ['list', 'write', 'edit', 'delete', 'pin'], description: '动作' },
          name: { type: 'string', description: '（已并入 self：写「我叫X」）' },
          id: { type: 'string', description: 'type=note 的 edit/delete/pin 要先 list 拿到 id' },
          text: { type: 'string', description: '便签正文' },
          about: { type: 'string', description: '关于谁/哪件事' },
          pinned: { type: 'boolean', description: '置顶与否' },
        },
        required: ['type', 'action'],
      },
    },
  },
];

