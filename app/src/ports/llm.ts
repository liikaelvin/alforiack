/**
 * llm.ts —— LLM 端口(core 要"调一次模型"这件事的抽象)
 *
 * **只声明,不实现。** 依据:`施工决策.md` §六 端口正典表 + §十四 三条裁决。
 *
 * ## ★ 裁决一 · 它是**异步**的
 * 桩用同步也行,但**真模型是异步,而这是契约** —— 现在定,免得阶段 6 动 core。
 *
 * ## ★★ 裁决二 · 失败**只有一种表示**:`Promise` reject
 * **这条是设计,不是偏好**:
 * - **乙 · 保守兜底的触发是「带外评估失败 / 超时 / 降级」三件事**
 *   (`理论总纲` 第六章四的甲/乙表)—— **而 core 对这三件的反应完全一样:退到基线。**
 * - **⇒ 既然 core 不需要区分它们,端口就不该区分。** 三件事在端口这一侧**收敛成同一个失败**。
 * - **⇒ 所以这里没有结果联合类型**(不用 `{ok:false, reason:'timeout'|...}`)—— 
 *   那会逼 core 去分三种情况,而**它的处置只有一种**。
 *
 * ## ★ 裁决三 · 超时:**core 定策略,适配器执行**
 * **core 不许碰真实定时器**(见 `team/spec-stage0.md` §5 模型端口行)。
 * 所以 core 把策略**当数据传下去**(`LlmRequest.deadline`),**适配器执行它**——
 * 到点就 reject。**core 一行定时器代码都没有。**
 * 解法与 `ClockSource` **完全同形:core 问,宿主给。**
 */

import type { LlmRequest } from '../types/llm.js';

/**
 * LLM 端口。
 *
 * ⚠️ **只声明,不实现** —— 没有默认实现、没有工厂、没有单例
 * (本目录的目录约定:一个具体实现都不许出现;阶段 0 验收 A3 要求本目录 **0 处可求值语句**)。
 * ⇒ 阶段 1 的桩模型**不在这里**,而在 `../adapters/stub-model.ts`(适配层)。
 */
export interface Llm {
  /**
   * 调一次模型,拿回**文本**。
   *
   * **返回 `Promise<string>`**:依据裁决一(异步是契约)。
   * **失败一律走 reject**:依据裁决二 —— 失败 / 超时 / 降级**三件事在此收敛成同一个失败**,
   * core 只做一件事:**退到基线**。
   *
   * **超时**:由 `request.deadline` 表达(裁决三)。**适配器到点 reject**,core 不碰定时器。
   */
  complete(request: LlmRequest): Promise<string>;
  /**
   * 〔流式·可选〕**同一份请求**，边出边交：每来一段增量调一次 `onDelta`，最后仍回整段文本。
   *
   * - **可选**：不实现 ⇒ 调用方退回 `complete`，行为与改前逐字相同（清单第 1 条的要求）；
   * - 语义仍是「失败一律 reject」，`onDelta` 抛错不吞（由调用方决定怎么处置）；
   * - 增量是**模型输出**（不含 reasoning），拼接结果与 `complete` 同源。
   * - 〔memory-v2·R6〕`onReasoning`：**思维链**增量（`delta.reasoning_content`／`reasoning`）。
   *   它与 `onDelta` 严格分开：**不拼进返回文本**（台词只算 `onDelta` 那些），
   *   也不显示给用户（`docs/memory-v2.md` §10.6「思维链不给用户看」）；实现方收不到思维链就不调它
   *   （调用方据此落 `角色[分析]（缺）`，见 §9.3）。**第三个参数缺省可省**：不实现它的适配器照样合法。
   */
  stream?(request: LlmRequest, onDelta: (delta: string) => void, onReasoning?: (text: string) => void): Promise<string>;
}
