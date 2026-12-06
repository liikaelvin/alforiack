/**
 * adapters/tool-action.ts —— **行动步骤**：出话之前，先让她决定要不要动工具
 *
 * ## 为什么要单独一步（照 `@deepseek-ai/dsh-agent-loop` 的思路）
 * 实测（2026-12-05）：把工具塞进**说话那次调用**（文本工具块或 function calling）都不稳——
 * 她的出话提示词第一句就是「只输出角色说出的内容，不写旁白」，模型因此不敢在台词里写工具块，
 * 也不愿意为工具中断说话 ⇒ 嘴上说「记下了」，系统里什么都没有。
 *
 * DSH 的循环里，**行动与说话是分开的步骤**。这里照做：
 *
 * ```
 * 用户话 → 行动步骤（带 tools、短提示词、只决定「调不调」）→ 执行 → 出话（不带 tools，只出台词）
 * ```
 *
 * 行动步骤只回 `tool_calls` 或什么都不做；**它不说话**，所以不受「只输出台词」的约束。
 *
 * ## 工具清单与执行器
 * 一律来自产品注册表（`core/tools/product-registry.ts`）：本件不手写第二份清单，
 * 也不认识具体工具的参数（按 id 分派 `registry.executeOne`）。
 *
 * ## 纪律
 * - 失败不关闭这一轮（工具失败只进读数；这一轮照常说话）；
 * - `at` 由调用方给（这一拍），本件不读钟；
 * - 只调一次模型（不循环）；调不到就什么都不做。
 */
import type { Llm } from '../ports/llm.js';
import type { LlmToolCall } from '../types/llm.js';
import type { ToolResult } from '../core/tools/model-tools.js';
import type { ToolContext } from '../core/tools/registry.js';
import { PRODUCT_TOOL_REGISTRY } from '../core/tools/product-registry.js';

/** 行动步骤的提示词（**短**：只讲「你是行动器、需要就调工具、不要说话」）。 */
const ACTION_SYSTEM = [
  '你是「行动器」，不是角色。你只决定**要不要调用工具**，不说话。',
  `工具是注册表里的固定四件：${PRODUCT_TOOL_REGISTRY.ids().join('／')}。细目：`,
  PRODUCT_TOOL_REGISTRY.promptLines().join('\n\n'),
  '- 用户让你记一件事／写便签／提醒你 → 先调 edit_cognition（type=note, action=list）看一眼便签里有没有同样的内容；没有才 write（text=那条内容）',
  '- **同一条不要写两遍**：便签里已经有的，就不要再 write 一次',
  '- 要改／删／置顶已有便签 → 先 edit_cognition（type=note, action=list）拿 id，再 edit／delete／pin',
  '- 用户给你取名字／改名 → edit_cognition（type=self, action=write, text="我叫那个名字"）',
  '- 只是想聊天、没有要记的东西 → **什么都不要调用**',
].join('\n');

export interface ToolActionInput {
  /** 这一拍的时刻（调用方给；本件不读钟）。 */
  readonly at: number;
  /** 用户这一轮说的话。 */
  readonly sentence: string;
  readonly llm: Llm;
  /** 写口＋检索口（由装配层给；本件不读盘）。 */
  readonly context: ToolContext;
}

export interface ToolActionReading {
  readonly ran: boolean;
  readonly calls: number;
  readonly results: readonly ToolResult[];
  readonly gap: string | null;
}

/** 跑一次行动步骤（**不抛**：失败只进读数）。 */
export async function runToolAction(input: ToolActionInput): Promise<ToolActionReading> {
  const calls: LlmToolCall[] = [];
  try {
    await input.llm.complete({
      system: ACTION_SYSTEM,
      messages: [{ role: 'user', content: input.sentence }],
      deadline: { __kind: 'timestamp', epochSeconds: input.at + 60 },
      tools: PRODUCT_TOOL_REGISTRY.specs(),
      onToolCalls: (got) => { calls.push(...got); },
    });
  } catch (error) {
    return { ran: true, calls: 0, results: [], gap: `行动步骤没跑成：${error instanceof Error ? error.message : String(error)}` };
  }
  if (calls.length === 0) return { ran: true, calls: 0, results: [], gap: null };
  const results: ToolResult[] = [];
  for (const call of calls) {
    let args: Readonly<Record<string, unknown>> = {};
    try {
      const parsed: unknown = call.arguments === '' ? {} : JSON.parse(call.arguments);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) args = parsed as Record<string, unknown>;
    } catch {
      results.push({ ok: false, tool: call.name, reason: `参数不是合法 JSON：${call.arguments.slice(0, 80)}`, result: null });
      continue;
    }
    results.push(PRODUCT_TOOL_REGISTRY.executeOne({ tool: call.name, args }, input.context));
  }
  return { ran: true, calls: calls.length, results, gap: null };
}
