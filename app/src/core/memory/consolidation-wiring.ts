/**
 * core/memory/consolidation-wiring.ts —— 三个触发条件的**判定**接到巩固-上限**写点**（资产 `记忆系统.md` L362–373）
 *
 * ## 出处（原样句）
 * - L362「## 6.2 三个触发条件」；L366「| **情感强度** | ≥ 8 自动触发 |」；L367「| **检索频率** | 被**连续 3 轮以上**检索 |」；
 *   L368「| **显式标记** | 用户 明确要求记住(`//记住`) |」。
 * - L370–373 三级表「普通 100 / 重要 60 / 核心 20」（上限键 `retentionCeiling`，写点＝`consolidation.ts` 的 `applyConsolidation`）。
 * - 判定出处：`design-code-memory.md` 表行「巩固三触发…**部分**：仅参数登记」；
 *   `design-code-pending-master.md` MEM 片 `L361~L367︱P｜巩固三触发`。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`consolidation-triggers.ts` 只**判定**「这条该不该巩固」，`consolidation.ts` 只**写**上限，
 *   两件之间**没有接线**：谁也没有把「判定为触发」转成「调用写点」；
 *   `applyConsolidation` 的入参注释写着「三个触发条件在**调用方**判定后传入」——那个调用方**不存在**。
 *   于是「触发后会发生什么」在代码里不可执行：判定为触发，库可以原地不动而无人报错。
 * 现在：`consolidateOnTrigger()` 把两件接起来 —— 触发成立 ⇒ 调写点；**不成立 ⇒ 库原样返回且给出原因**
 *   （**不按「普通」级别顶上去**：那会把「没触发」伪造成「已巩固」）。
 *
 * ## 数值纪律（R9）
 * 点值 `8`／`3 轮`／`//记住` 一律来自 `consolidation-triggers.ts`（其源头＝L366–368），本文件**不重写**；
 * **级别由调用方给**：三级门槛（L369–375）是**另一条**（主表 `L369~L375︱N`），本条**不代判级别**。
 */

import { applyConsolidation } from './consolidation.js';
import type { ConsolidationEvent, ConsolidationOutcome } from './consolidation.js';
import { judgeConsolidationTriggers } from './consolidation-triggers.js';
import type { ConsolidationSignals, ConsolidationTriggerOutcome } from './consolidation-triggers.js';
import type { MemoryEntry } from '../../types/memory.js';

/** 一次「判定 → 写点」的入参（级别由调用方给，见文件头「数值纪律」）。 */
export interface ConsolidationTriggeredInput {
  readonly entryId: string;
  readonly atEpochSeconds: number;
  /** 三个条件的输入读数（缺项＝该项未判，见 `consolidation-triggers.ts`）。 */
  readonly signals: ConsolidationSignals;
  /** 巩固等级（`普通`／`重要`／`核心`；**本文件不推级别**）。 */
  readonly level: ConsolidationEvent['level'];
  /** 巩固-检索下压系数 `η`（不传 ⇒ 下压部分 `undetermined`，见 `consolidation.ts`）。 */
  readonly afterRetrievalEta?: number;
  /** 是否允许升格（默认按 PO-17「只降不升」拒收）。 */
  readonly capIncreaseAllowed?: boolean;
  /** 该条当前遗忘度（下压量 `F·η` 用；不传 ⇒ 下压部分 `undetermined`）。 */
  readonly forgettingNow?: number;
}

/** 一次「判定 → 写点」的留档：判定读数、写点读数（未触发 ⇒ `null`）、库、以及未触发的原因。 */
export interface ConsolidationTriggeredOutcome {
  readonly triggers: ConsolidationTriggerOutcome;
  readonly consolidation: ConsolidationOutcome | null;
  readonly library: readonly MemoryEntry[];
  /** 未进入写点的原因（`null` ＝ 已进入写点）。 */
  readonly skippedReason: string | null;
}

/** 接线口径声明（随产出报出）。 */
export const TRIGGER_WIRING_NOTE =
  '三触发(L362–368)判定成立 ⇒ 接巩固-上限写点(consolidation.ts 的 applyConsolidation);判定不成立 ⇒ 库原样返回、不按「普通」顶替;级别由调用方给(L369–375 三级门槛属另一条,本条不代判)';

/**
 * **判定 → 写点**。
 *
 * 拒收（**真报错**）：
 * - `entryId` 不在库里 ⇒ 抛错（**无论触发与否**都先判在场：拿不存在的 id 谈「巩固」没有语义）；
 * - 判定与写点各自的拒收规则原样上抛（轮数非整数／显式标记非原样字面／只降不升…）。
 *
 * 未触发 ⇒ `consolidation` 为 `null`、`library` **原样**、`skippedReason` 写明「三条件无一成立」。
 */
export function consolidateOnTrigger(
  library: readonly MemoryEntry[],
  input: ConsolidationTriggeredInput,
): ConsolidationTriggeredOutcome {
  if (!library.some((entry) => entry.id === input.entryId)) {
    throw new Error(`记忆库中没有 ${input.entryId}(拿不存在的条目谈巩固没有语义)`);
  }
  const triggers = judgeConsolidationTriggers(input.signals);
  if (!triggers.triggered) {
    return {
      triggers,
      consolidation: null,
      library,
      skippedReason: '三个触发条件无一成立(L366–368)⇒ 本条不进入巩固写点;不按「普通」级别顶替(那会把「没触发」伪造成「已巩固」)',
    };
  }
  const event: ConsolidationEvent = {
    entryId: input.entryId,
    level: input.level,
    atEpochSeconds: input.atEpochSeconds,
    ...(input.afterRetrievalEta === undefined ? {} : { afterRetrievalEta: input.afterRetrievalEta }),
    ...(input.capIncreaseAllowed === undefined ? {} : { capIncreaseAllowed: input.capIncreaseAllowed }),
  };
  const applied = applyConsolidation(library, event, input.forgettingNow);
  return { triggers, consolidation: applied.outcome, library: applied.library, skippedReason: null };
}
