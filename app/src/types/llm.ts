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

/** 一条消息的角色。依据:`施工决策.md` §十四 —— 调用形如 system + messages。 */
export type LlmRole = 'system' | 'user' | 'assistant';

/** 一条消息。 */
export interface LlmMessage {
  readonly role: LlmRole;
  readonly content: string;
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
   * **到这一刻还没返回,就当作失败。**
   * 依据:`施工决策.md` §十四 裁决三。**它是 core 的策略,不是适配器的偏好。**
   */
  readonly deadline: Timestamp;
}
