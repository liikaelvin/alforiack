/**
 * llm.ts —— 一次 LLM 调用的**载荷形状**(纯类型)
 *
 * 归属依据:目录约定 —— `types/` 放**跨模块的形状**;
 * 而"要一次调用"这个**能力**在 `ports/llm.ts`(`ports/` 放 core 依赖的抽象)。
 *
 * 依据:`施工决策.md` §六 端口正典表(`Llm` 一行)· §十四(裁决一/二/三)。
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */

import type { Timestamp } from './time.js';

/**
 * 一条消息的角色。依据:`施工决策.md` §十四 —— 调用形如 system + messages。
 *
 * 〔工具直通车·多步〕`tool` 是 OpenAI 的工具结果消息（她调了工具、这是结果）：
 * 参考 `@deepseek-ai/dsh-agent-loop` 的做法——**调用与结果都是会话里的事实**，
 * 下一步从会话重新派生历史，所以模型能看见自己刚调过什么、拿到了什么。
 */
export type LlmRole = 'system' | 'user' | 'assistant' | 'tool';

/**
 * 〔工具直通车〕**模型可用的工具声明**（OpenAI `tools[].function` 形状）。
 *
 * 为什么走真协议而不是让模型手写 JSON：实测（2026-12-04）deepseek-flash 对内嵌 JSON 完全不遵从，
 * deepseek-chat 会「读」但不会「写」——所以工具调用必须在 API 层声明，由模型返回结构化的 `tool_calls`。
 */
export interface LlmToolSpec {
  readonly type: 'function';
  readonly function: {
    readonly name: string;
    readonly description?: string;
    /** JSON Schema（`{type:'object', properties:{…}}`）。 */
    readonly parameters: Readonly<Record<string, unknown>>;
  };
}

/** 〔工具直通车〕模型返回的一次工具调用（`arguments` 是**原始 JSON 串**，由调用方解析）。 */
export interface LlmToolCall {
  readonly id: string;
  readonly name: string;
  readonly arguments: string;
}

/** 一条消息。 */
export interface LlmMessage {
  readonly role: LlmRole;
  readonly content: string;
  /** 〔多步〕assistant 消息携带的工具调用（她自己要求的；内容为空时也有）。 */
  readonly toolCalls?: readonly LlmToolCall[];
  /** 〔多步〕`role:'tool'` 时指向哪一次调用（OpenAI `tool_call_id`）。 */
  readonly toolCallId?: string;
}

/**
 * 一次 LLM 调用的请求。
 *
 * ★ **裁决三(`施工决策.md` §十四):超时是"core 定策略、适配器执行",而
 * `deadline` 就是那份策略被当数据传下去的形式。**
 * - **core 决定**"多久算太久"(它算得出,因为 `ClockSource` 给它 `now()`);
 * - **适配器执行**它——到点就 reject;
 * - **⇒ core 一行定时器代码都没有**(它不许碰真实定时器:见 `team/spec-stage0.md` §5 模型端口行)。
 *
 * **为什么用 `Timestamp` 而不是毫秒数**:它已经有类型了(`./time.ts`),
 * 而且它是**绝对时刻** —— 毫秒数要求两侧对同一个起点有共识,而 `Timestamp` 不需要。
 */
export interface LlmRequest {
  /** 系统提示词(核心侧组装好的那一份) */
  readonly system: string;
  /** 对话消息 */
  readonly messages: readonly LlmMessage[];
  /**
   * 〔⑤ 拒答标识〕**可选**回执原因出口：适配器解析到 `finish_reason` 时回调一次。
   *
   * 为什么做成可选回调而不是改返回值：`Llm.complete` 的契约是"拿回文本"
   * （裁决一/二），改成对象会波及所有调用点；而拒答只有少数场合需要知道。
   * **不给 ⇒ 适配器什么都不做**，与改前逐字相同。
   */
  readonly onFinishReason?: (reason: string) => void;
  /**
   * 〔工具直通车〕**可选**：这一轮开放给模型的工具（OpenAI `tools` 形状）。
   *
   * 与 `onFinishReason` 同一种最小侵入：不改 `Llm.complete` 的返回类型。
   * **不给 ⇒ 请求里不带 `tools`**，与改前逐字相同。
   */
  readonly tools?: readonly LlmToolSpec[];
  /**
   * 〔工具直通车〕**可选**：模型返回 `tool_calls` 时回调一次（原始调用逐条交出）。
   *
   * 调用方拿到之后自己执行，再把结果作为 `tool` 消息发回来——多轮编排在调用方，不在适配器。
   * 模型没返回工具调用 ⇒ 不调它。
   */
  readonly onToolCalls?: (calls: readonly LlmToolCall[]) => void;
  /**
   * **到这一刻还没返回,就当作失败。**
   * 依据:`施工决策.md` §十四 裁决三。**它是 core 的策略,不是适配器的偏好。**
   */
  readonly deadline: Timestamp;
  /**
   * 〔思考等级〕**可选**：这一轮要模型想多深。
   *
   * 来源＝模型配置页的「思考等级」（`state/preferences.json` 的 `model.reasoning`），由装配层
   * （`cli/product-model.ts`）映射成 `low`／`medium`／`high` 后填进来；适配器把它序列化成
   * OpenAI 兼容的 `reasoning_effort`。
   *
   * **不给 ⇒ 请求体不带该字段**，与改前逐字相同（不偷偷补默认值）。
   */
  readonly reasoningEffort?: 'low' | 'medium' | 'high';
}
