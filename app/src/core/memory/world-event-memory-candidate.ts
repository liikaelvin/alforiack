/**
 * core/memory/world-event-memory-candidate.ts —— **§8.1 第三条：被注意到的世界事件 → 记忆候选，其限定＝没被注意到的不进记忆**
 * （资产 `记忆系统.md` L444–L452）
 *
 * ## 出处（原样句，逐字）
 * L444「> **第三条**:注意到的世界事件也是候选记忆。」
 * L445「> 否则她就**永远不记得世界发生过什么**——」
 * L446「> 日常环境里的小变化(某件家具坏了、某处出现过一只贝壳),这些都不会留在她身上。」
 * L451「> **注意"被注意到"这个限定**:没被注意到的世界事件**不进记忆**。」
 * L452「> 这也对——**她没看见的事,她不该记得。**」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "永远不记得世界|没看见的事|不进记忆" app/src/core/memory` ⇒ **0 命中**
 *   （`interface-edges.ts` 只登记 L431 的**边名与方向**，`write-pipeline.ts` 只把 `percept_notice` 列为候选来源之一）
 *   ⇒ 「世界事件成为记忆候选以『被注意到』为前提」无处可查：代码可以把没被注意到的世界事件直接写成记忆，**不报错**。
 *
 * ## 边界（不越权）
 * 只登记 L444–L446／L451–L452。L448–L450 的【示例】（吊椅／贝壳）是**实例数据**，本件**不登记**；
 * 本件**不声明**世界侧如何判断「被注意到」（那是世界・感知层的口径，不在本节）。
 *
 * ## 数值纪律（R9）
 * **不新增数值常量**：`444/445/446/451/452` 只是**资产行号**；文本里没有阈值、比例、样本量。
 */

/** L444 原样：第三条的正向陈述。 */
export const WORLD_EVENT_IS_MEMORY_CANDIDATE = '注意到的世界事件也是候选记忆';
/** L445 原样：不这么做的后果。 */
export const WITHOUT_WORLD_EVENT_MEMORY = '否则她就永远不记得世界发生过什么';
/** L451 原样：限定（没被注意到 ⇒ 不进记忆）。 */
export const ATTENTION_GATE = '没被注意到的世界事件不进记忆';
/** L452 原样：限定的理由。 */
export const UNSEEN_NOT_REMEMBERED = '她没看见的事,她不该记得';

/** 一次「世界事件 → 记忆候选」的申报：是否被注意到、是否作为候选、注意到的依据。 */
export interface WorldEventMemorySpec {
  readonly noticed: boolean;
  readonly asCandidate: boolean;
  readonly evidence: string;
  /** 申报者是否承认「成为候选以被注意到为前提」。 */
  readonly attentionRequired: boolean;
}

/**
 * 世界事件记忆候选的核对（L444–L452，**只判不写**）。
 * - 未注意到（`noticed=false`）却申报为记忆候选 ⇒ **抛错**（L451／L452）；
 * - 申报为候选却给不出「被注意到」的依据（空串）⇒ **抛错**（L451 的限定要有着落）；
 * - 申报「成为候选不需要被注意到」⇒ **抛错**（L451）。
 */
export function requireWorldEventMemoryCandidate(spec: WorldEventMemorySpec): WorldEventMemorySpec {
  if (!spec.noticed && spec.asCandidate) {
    throw new Error(`L451「${ATTENTION_GATE}」／L452「${UNSEEN_NOT_REMEMBERED}」:没被注意到的世界事件不能作为记忆候选`);
  }
  if (spec.asCandidate && spec.evidence.trim() === '') {
    throw new Error(`L451「${ATTENTION_GATE}」:世界事件作为记忆候选,必须给出「被注意到」的依据`);
  }
  if (!spec.attentionRequired) {
    throw new Error(`L444「${WORLD_EVENT_IS_MEMORY_CANDIDATE}」／L445「${WITHOUT_WORLD_EVENT_MEMORY}」:成为记忆候选以「被注意到」为前提`);
  }
  return spec;
}
