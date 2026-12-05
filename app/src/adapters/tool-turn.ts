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
import { createSelfCognitionPort } from './cognition-self-port.js';

const COGNITION_FILE = 'app/runtime/cognition.json';

/** 便签工具的 OpenAI 声明（与 `core/tools/model-tools.ts` 的工具表一一对应）。 */
export const NOTE_TOOL_SPECS: readonly LlmToolSpec[] = [
  {
    type: 'function',
    function: {
      name: 'edit_cognition',
      description: '改你自己的认知：便签（type=note）或你对自己的称呼（type=name）。记忆不在可改范围。',
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['note', 'name'], description: '改哪一栏' },
          action: { type: 'string', enum: ['list', 'write', 'edit', 'delete', 'pin'], description: '动作' },
          name: { type: 'string', description: 'type=name 时要叫的名字' },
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

const TOOL_TURN_SYSTEM = [
  '你是「认知执行器」。下面会给你：用户刚说的话、以及角色刚回的话。',
  '按需要调用**唯一一个**工具 edit_cognition（改哪一栏走 type 参数）：',
  '- 用户要求记下来／写进便签／别忘了 → type=note, action=write, text=…',
  '- 要改／删／置顶已有便签 → 先 type=note, action=list 拿 id，再 edit／delete／pin',
  '- 用户给你取名字／改名（「你就叫X」「以后叫你X」）→ type=name, action=write, name=X',
  '记忆不在可改范围（type 里没有 memory）。名字是写进你自己的认知，不是改死档案。',
  '不要说话、不要解释、不要寒暄；只产出工具调用。没有要改的就什么都不要调用。',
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
  /** 自我认知 port（缺省按 `at` 现造）。 */
  readonly selfPort?: import('../core/tools/model-tools.js').SelfCognitionPort;
  /** 认知层落点（缺省＝本次运行目录的 `app/runtime/cognition.json`）。 */
  readonly cognitionPath?: string;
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
  const selfPort = input.selfPort ?? createSelfCognitionPort(input.at, input.cognitionPath ?? COGNITION_FILE);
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
    const [one] = executeTools([{ tool: call.name, args }], { at: input.at, note: port, self: selfPort });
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
