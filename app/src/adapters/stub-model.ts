/**
 * adapters/stub-model.ts —— **桩模型**(适配层,测试用)
 *
 * 出处:`team/spec-stage1.md` §3(最小新增③:桩模型,适配层)。
 *
 * ★ **它不是真实模型**:回答里带 `[STUB·非模型回答]` 标记,且回答内容只由请求的
 *   形状算出(消息条数 / 注入长度 / 截止时刻)。因此:
 *   - **判定 A(注入差异)与 B(到达模型)可以用它证明**;
 *   - **判定 C(回答差异)不能用它证明** —— 桩的「回显不同」不构成 C 的证据
 *     (`team/spec-stage1.md` §2 判定 D)。
 *
 * ★ 它把**自己收到的请求逐字记下来**:证据来自**适配器侧**,不是 core 的自述。
 */

import type { Llm } from '../ports/llm.js';
import type { LlmRequest } from '../types/llm.js';

/** 桩模型:在 `Llm` 之上多暴露一份**自己记下的**请求清单。 */
export interface StubModel extends Llm {
  /** 桩逐字收到的请求(按到达顺序)。 */
  readonly received: readonly LlmRequest[];
}

/**
 * 造一个桩模型。
 * **确定性**:同一请求 ⇒ 同一回答(无真实时钟、无随机数、无计数依赖)。
 */
export function createStubModel(): StubModel {
  const received: LlmRequest[] = [];
  return {
    received,
    async complete(request: LlmRequest): Promise<string> {
      received.push(request);
      return (
        '[STUB·非模型回答] ' +
        `消息 ${request.messages.length} 条;` +
        `注入 ${request.system.length} 字符;` +
        `deadline ${request.deadline.epochSeconds}`
      );
    },
  };
}
