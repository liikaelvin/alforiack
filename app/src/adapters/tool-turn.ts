/**
 * adapters/tool-turn.ts —— **工具回合**：说完话之后，让她用真工具去改便签
 *
 * ## 为什么单独一回合
 * 实测内嵌 JSON 协议不可靠，而把 tools 塞进 `core/reply.ts` 的说话链会动到多条出话路径
 * （检索循环／callModel／raw/speak 两支／validateSpeech），风险远大于收益。
 * ⇒ 改成**说完话之后再跑一次**带 `tools` 的模型调用：她不说话，只产出工具调用。
 *
 * 触发面由 `core/tools/tool-trigger.ts` 控制（词表在 `app/data/tool-trigger.json`）：
 * 用户那句话没命中触发词 ⇒ 这个回合根本不会跑。
 *
 * ## 规矩
 * - 写者仍是 `model:character`（走便签 port → 唯一写入口）；
 * - 时间 `at` 由调用方给（这一轮的时刻）；本件不读钟；
 * - 工具失败只进读数，**不改这一轮她说了什么、也不让 turn 500**；
 * - 只多调一次模型；模型不返回工具调用就什么都不做。
 */

import type { Llm } from '../ports/llm.js';
import type { LlmMessage, LlmToolCall, LlmToolSpec } from '../types/llm.js';
import type { Timestamp } from '../types/time.js';
import { executeTools, type NoteToolPort, type ToolResult } from '../core/tools/model-tools.js';
import { createNoteToolPort } from './note-tool-port.js';

/** 便签工具的 OpenAI 声明（与 `core/tools/model-tools.ts` 的工具表一一对应）。 */
export const NOTE_TOOL_SPECS: readonly LlmToolSpec[] = [
  {
    type: 'function',
    function: {
      name: 'note_list',
      description: '列出你现有的便签（改／删／置顶前先调它拿 id）',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'note_write',
      description: '记一条便签（不需要先 list）',
      parameters: {
        type: 'object',
        properties: {
          text: { type: 'string', description: '要记的话' },
          about: { type: 'string', description: '关于谁或哪件事' },
        },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'note_edit',
      description: '改一条便签（先 note_list 拿 id）',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          text: { type: 'string' },
          about: { type: 'string' },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'note_delete',
      description: '删一条便签（先 note_list 拿 id）',
      parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'note_pin',
      description: '置顶／取消置顶一条便签（先 note_list 拿 id）',
      parameters: { type: 'object', properties: { id: { type: 'string' }, pinned: { type: 'boolean' } }, required: ['id', 'pinned'] },
    },
  },
];

const TOOL_TURN_SYSTEM = [
  '你是「便签执行器」。下面会给你：用户刚说的话、以及角色刚回的话。',
  '你的唯一任务：如果用户要求她把某件事记下来／写进便签／别忘了，就调用 note_write 真的记上；',
  '要改／删／置顶已有便签，先调 note_list 拿到 id 再调对应动作。',
  '不要说话、不要解释、不要寒暄；只产出工具调用。没有要记的就什么都不要调用。',
].join('\n');

export interface ToolTurnInput {
  /** 这一轮的时刻（epoch 秒；调用方给，本件不读钟）。 */
  readonly at: number;
  readonly sentence: string;
  readonly herReply: string;
  readonly llm: Llm;
  readonly deadline: Timestamp;
  /** 便签落点（缺省＝当前档案的 cognition-side.json）。 */
  readonly sidePath?: string;
  /** 便签 port（缺省按 `at` 现造；自检时可注入假的）。 */
  readonly port?: NoteToolPort;
}

export interface ToolTurnReading {
  readonly ran: boolean;
  readonly calls: number;
  readonly results: readonly { readonly tool: string; readonly ok: boolean; readonly reason: string | null }[];
  readonly rejected: readonly string[];
  readonly gap: string | null;
}

/** 跑一次工具回合（**不抛**：失败只进读数，不打扰这一轮）。 */
export async function runToolTurn(input: ToolTurnInput): Promise<ToolTurnReading> {
  const calls: LlmToolCall[] = [];
  const messages: LlmMessage[] = [
    { role: 'user', content: `用户说：${input.sentence}\n她回：${input.herReply}` },
  ];
  try {
    await input.llm.complete({
      system: TOOL_TURN_SYSTEM,
      messages,
      deadline: input.deadline,
      tools: NOTE_TOOL_SPECS,
      onToolCalls: (got) => { calls.push(...got); },
    });
  } catch (error) {
    return { ran: true, calls: 0, results: [], rejected: [], gap: `工具回合没跑成：${error instanceof Error ? error.message : String(error)}` };
  }
  if (calls.length === 0) return { ran: true, calls: 0, results: [], rejected: [], gap: null };

  const port = input.port ?? createNoteToolPort(input.at, input.sidePath ?? undefined);
  const results: ToolResult[] = [];
  for (const call of calls) {
    let args: Readonly<Record<string, unknown>> = {};
    try {
      const parsed: unknown = call.arguments === '' ? {} : JSON.parse(call.arguments);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) args = parsed as Record<string, unknown>;
    } catch {
      results.push({ ok: false, tool: call.name, reason: `arguments 不是合法 JSON：${call.arguments.slice(0, 80)}`, result: null });
      continue;
    }
    const [one] = executeTools([{ tool: call.name, args }], { at: input.at, note: port });
    results.push(one ?? { ok: false, tool: call.name, reason: '执行器没回结果', result: null });
  }
  return {
    ran: true,
    calls: calls.length,
    results: results.map((row) => ({ tool: row.tool, ok: row.ok, reason: row.reason })),
    rejected: [],
    gap: null,
  };
}
