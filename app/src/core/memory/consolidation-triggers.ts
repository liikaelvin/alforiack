/**
 * core/memory/consolidation-triggers.ts —— **巩固的三个触发条件**（`记忆系统.md` §6.2 L362–368）
 *
 * ## 出处（原样句）
 * L362「## 6.2 三个触发条件」；L366「| **情感强度** | ≥ 8 自动触发 |」；L367「| **检索频率** | 被**连续 3 轮以上**检索 |」；
 * L368「| **显式标记** | 用户 明确要求记住(`//记住`) |」。
 * ## 数值纪律（R9）
 * 点值 `8` 与「3 轮」＝**已载**（同上两行；`参数清单.md` L279–280「巩固阈值（强度 ≥8／连续 ≥3 轮）」）⇒ **照抄，不自定**。
 * **缺值不顶成「不成立」**：未给的条件进 `unjudgedConditions`；显式标记**只认原样字面**。
 * ## 本文件补的是什么
 * 改前：`consolidation.ts:8` 自注「触发三条件（已载，**不在本函数里判定**）」；`app/reports/impl-consolidation-cap.md:55`
 * 把「触发三条件未接线」列为该单未决项 ⇒ `app/src/core/memory/**` 内**无判定落点**。
 * 现在：`judgeConsolidationTriggers` 只**判定**（任一条件成立 ⇒ 该条应被巩固）。**不是写入口**：不写任何状态。
 */
export const CONSOLIDATION_TRIGGER_CONDITIONS = ['情感强度', '检索频率', '显式标记'] as const;
export type ConsolidationTriggerCondition = (typeof CONSOLIDATION_TRIGGER_CONDITIONS)[number];
/** 点值照抄 L366（「≥ 8 自动触发」）。 */
export const CONSOLIDATION_INTENSITY_MIN = 8;
/** 点值照抄 L367（「被连续 3 轮以上检索」）。 */
export const CONSOLIDATION_CONSECUTIVE_ROUNDS_MIN = 3;
/** 原样标记（L368）——**只认这个字面**。 */
export const CONSOLIDATION_EXPLICIT_MARK = '//记住';
export const CONSOLIDATION_TRIGGER_NOTE =
  '三个触发条件(L362–368):情感强度 ≥ 8 自动触发／被连续 3 轮以上检索／用户明确要求记住(`//记住`)——任一成立即巩固';
/** 三个条件的**输入读数**（缺一项＝该项**未判**）。 */
export interface ConsolidationSignals {
  readonly emotionalIntensity?: number;
  readonly consecutiveRetrievalRounds?: number;
  readonly explicitMark?: string;
}
/** 一次判定留档（**不写状态**）。 */
export interface ConsolidationTriggerOutcome {
  readonly triggered: boolean;
  readonly matchedConditions: readonly ConsolidationTriggerCondition[];
  readonly unjudgedConditions: readonly ConsolidationTriggerCondition[];
  readonly triggerNote: string;
}
/** 判定一次巩固触发。拒收（**真报错**）：强度非有限数／轮数非整数／显式标记非原样字面。 */
export function judgeConsolidationTriggers(signals: ConsolidationSignals): ConsolidationTriggerOutcome {
  const { emotionalIntensity, consecutiveRetrievalRounds, explicitMark } = signals;
  if (emotionalIntensity !== undefined && !Number.isFinite(emotionalIntensity)) {
    throw new Error(`情感强度读数必须是有限数(L366),收到 ${JSON.stringify(emotionalIntensity)}`);
  }
  if (consecutiveRetrievalRounds !== undefined && !Number.isInteger(consecutiveRetrievalRounds)) {
    throw new Error(`检索频率按轮计数(L367),收到 ${JSON.stringify(consecutiveRetrievalRounds)}`);
  }
  if (explicitMark !== undefined && explicitMark !== CONSOLIDATION_EXPLICIT_MARK) {
    throw new Error(`显式标记只认原样字面 ${CONSOLIDATION_EXPLICIT_MARK}(L368),收到 ${JSON.stringify(explicitMark)}`);
  }
  const matched: ConsolidationTriggerCondition[] = [];
  const unjudged: ConsolidationTriggerCondition[] = [];
  if (emotionalIntensity === undefined) unjudged.push('情感强度');
  else if (emotionalIntensity >= CONSOLIDATION_INTENSITY_MIN) matched.push('情感强度');
  if (consecutiveRetrievalRounds === undefined) unjudged.push('检索频率');
  else if (consecutiveRetrievalRounds >= CONSOLIDATION_CONSECUTIVE_ROUNDS_MIN) matched.push('检索频率');
  if (explicitMark === undefined) unjudged.push('显式标记');
  else matched.push('显式标记');
  return { triggered: matched.length > 0, matchedConditions: matched, unjudgedConditions: unjudged, triggerNote: CONSOLIDATION_TRIGGER_NOTE };
}
