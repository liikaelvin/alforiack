/**
 * core/tool-steps.ts —— **带工具的步骤循环**（照 `@deepseek-ai/dsh-agent-loop` 的形状）
 *
 * ## 参考与取舍
 * DSH 的 agent 循环每个步骤：发会话历史 ＋ 可见工具 schema → 模型回台词或 `tool_calls`
 * → 调用的**事实**追加进会话 → 下一步从会话重新派生 → 直到出最终台词。
 * 本件把这一步循环收在 `Llm` 的包装里：**说话那一次调用就带 tools**，不再另起「事后工具回合」。
 *
 * 与 DSH 的差异（如实写）：DSH 的会话是持久日志、每步重新派生 prompt；我们这里的
 * `LlmRequest` 是一次性传入（system ＋ messages），所以本件把「调用与结果」追加进**本轮消息流**，
 * 只在这一轮里可见；跨轮的事实仍由剧本/聊天记录承载。
 *
 * ## 纪律（同 DSH）
 * - **工具失败不关闭这一轮**：每条调用都有结果（成功或错误文本），模型看见后自己决定怎么说；
 * - 步数有上限（默认 3），到顶就用最后一次文本返回，不静默丢；
 * - 纯调度：不读盘、不取时钟；执行器由调用方注入。
 */

import type { Llm } from '../ports/llm.js';
import type { LlmMessage, LlmRequest, LlmToolCall, LlmToolSpec } from '../types/llm.js';

/** 一次工具调用的结果（写给模型看的那一段）。 */
export interface ToolStepResult {
  readonly id: string;
  readonly name: string;
  readonly ok: boolean;
  /** 回给模型的内容（成功：做了什么；失败：为什么没做成）。 */
  readonly content: string;
  /** 〔单轮累计闸〕这一条是不是「回执预算用完、这段没查」（调用方据此记 gap，不静默）。 */
  readonly budgetExhausted?: boolean;
}

/** 执行器（由适配层注入：真执行工具、写落盘、回读数）。 */
export interface ToolStepExecutor {
  /** 这一轮开放给模型的工具声明。 */
  readonly specs: readonly LlmToolSpec[];
  /** 执行一批调用（解析参数、走权限表、落盘），**每条都给结果**。 */
  execute: (calls: readonly { readonly id: string; readonly name: string; readonly arguments: string }[]) => readonly ToolStepResult[];
  /** 〔单轮累计闸〕本轮回执预算的剩余（只读；没接预算口 ⇒ 这一格不出现）。 */
  readonly budget?: () => { readonly remainingChars: number; readonly exhausted: boolean };
}

/** 默认步数上限（模型最多连着调几批工具；到顶就用最后一段文本收）。 */
export const TOOL_STEP_LIMIT = 3;

/**
 * 〔T2 收口·B5〕**步数用尽的显式出口**（不静默）：最后一拍模型还在要工具 ⇒ 那几条这次不执行，
 * 由调用方把「用尽」写进读数／gaps。默认不挂 ⇒ 行为与改前逐字相同（只是不再悄悄吞掉）。
 */
export interface ToolStepHooks {
  /** 到顶那一拍**没执行**的调用条数（>0 才会被调）。 */
  readonly onExhausted?: (pendingCalls: number) => void;
}

/** 把一次调用的结果变成 `role:'tool'` 的消息。 */
function toolMessages(results: readonly ToolStepResult[]): readonly LlmMessage[] {
  return results.map((result) => ({ role: 'tool' as const, toolCallId: result.id, content: result.content }));
}

/** assistant 那条（带 tool_calls，内容可能是空串——模型只说「我去查」）。 */
function assistantMessage(text: string, calls: readonly LlmToolCall[]): LlmMessage {
  return { role: 'assistant', content: text, toolCalls: calls };
}

/**
 * 用一个「带工具步骤」的 Llm 包住真的端口。
 *
 * 每次调用：补上 `tools` → 收集 `tool_calls` → 有就执行、追加、再调；没有就直接返回文本。
 */
export function withToolSteps(llm: Llm, executor: ToolStepExecutor, limit: number = TOOL_STEP_LIMIT, hooks: ToolStepHooks = {}): Llm {
  const wrapped: Llm = {
    async complete(request: LlmRequest): Promise<string> {
      let messages: readonly LlmMessage[] = request.messages;
      let text = '';
      let pending = 0;
      for (let step = 0; step < limit; step += 1) {
        const calls: LlmToolCall[] = [];
        text = await llm.complete({
          ...request,
          messages,
          tools: request.tools ?? executor.specs,
          onToolCalls: (got) => { calls.push(...got); },
        });
        pending = calls.length;
        if (calls.length === 0) return text;
        const results = executor.execute(calls.map((call) => ({ id: call.id, name: call.name, arguments: call.arguments })));
        messages = [...messages, assistantMessage(text, calls), ...toolMessages(results)];
      }
      // 到顶还在要工具 ⇒ 那几条这次不执行，但**说出来**（不静默丢）。
      if (pending > 0) hooks.onExhausted?.(pending);
      return text;
    },
  };
  if (llm.stream !== undefined) {
    const inner = llm.stream.bind(llm);
    wrapped.stream = async (request: LlmRequest, onDelta: (delta: string) => void, onReasoning?: (text: string) => void): Promise<string> => {
      let messages: readonly LlmMessage[] = request.messages;
      let text = '';
      let pending = 0;
      for (let step = 0; step < limit; step += 1) {
        const calls: LlmToolCall[] = [];
        text = await inner(
          { ...request, messages, tools: request.tools ?? executor.specs, onToolCalls: (got) => { calls.push(...got); } },
          onDelta,
          onReasoning,
        );
        pending = calls.length;
        if (calls.length === 0) return text;
        const results = executor.execute(calls.map((call) => ({ id: call.id, name: call.name, arguments: call.arguments })));
        messages = [...messages, assistantMessage(text, calls), ...toolMessages(results)];
      }
      if (pending > 0) hooks.onExhausted?.(pending);
      return text;
    };
  }
  return wrapped;
}
