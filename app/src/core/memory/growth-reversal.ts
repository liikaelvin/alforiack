/**
 * core/memory/growth-reversal.ts —— **成长值不衰减；它的「回退」＝核心记忆的回退（脆性）**（资产 `记忆系统.md` L620–L629）
 * 出处（原样句）：L620「### 它**不衰减**,也不需要衰减」；L622「**因为"遗忘"由核心记忆表的替换来实现:**」；
 * L625（代码块行）「一条核心记忆被替换  →  它的偏移同时消失」；L628「> **所以成长值不需要自己的遗忘机制。它的"回退"就是记忆的回退——」；
 * L629「> **而那正是我们说的「脆性」。**」
 * 本条补什么：改前 `grep -rn "脆性" app/src --include=*.ts` ⇒ **0 命中** ⇒ 「成长值有没有自己的衰减／回退从哪来」无处可查，
 *   调用方可以给成长值挂一条衰减率，**代码不报错**（`growth-value.ts` 只落「求和／封顶／不单独存储」）。
 * 现在两个函数都**只判**——不写库、不重算、不改 `GrowthValueOutcome` ⇒ **不是写入口**。
 * 数值纪律（R9）：本文件**不含数值常量**；衰减率／半衰期的量值**未载** ⇒ 只做「在场即拒收」，**不代拟默认值**。
 */
/** L620 原样句。 */
export const GROWTH_NO_DECAY_RULE = '它不衰减,也不需要衰减';
/** L622 原样句（遗忘由核心记忆表的替换实现）。 */
export const GROWTH_FORGETTING_BY_REPLACEMENT = '因为"遗忘"由核心记忆表的替换来实现';
/** L628–L629 原样句（回退＝记忆的回退＝脆性）。 */
export const GROWTH_REVERSAL_NOTE = '成长值不需要自己的遗忘机制。它的"回退"就是记忆的回退——而那正是我们说的「脆性」。';
/** 一次「给成长值配衰减」的申报（任一项在场 ⇒ 拒收）。 */
export interface GrowthDecaySpec { readonly decayRate?: number; readonly halfLifeEpochSeconds?: number }
/** 一次「成长值回退」的申报：回退由什么触发＋指回哪些被替换的核心记忆。 */
export interface GrowthReversalSpec { readonly reversedBy: string; readonly replacedCoreMemoryIds: readonly string[] }
/** 成长值**不衰减**（L620）。任一衰减参数在场 ⇒ **抛错**（不静默忽略、不取 0 顶替）。 */
export function requireNoGrowthDecay(spec: GrowthDecaySpec): string {
  if (spec.decayRate !== undefined || spec.halfLifeEpochSeconds !== undefined) {
    throw new Error(`${GROWTH_NO_DECAY_RULE}(L620):${GROWTH_FORGETTING_BY_REPLACEMENT}(L622)⇒成长值不许有自己的衰减机制`);
  }
  return GROWTH_NO_DECAY_RULE;
}
/**
 * 回退**只能**来自核心记忆替换（L625／L628）。
 * 触发不是「核心记忆替换」⇒ **抛错**；被替换清单为空 ⇒ **抛错**（空清单＝没有依据，不静默放过）。
 */
export function requireReversalFromReplacement(spec: GrowthReversalSpec): string {
  if (spec.reversedBy !== '核心记忆替换') {
    throw new Error(`成长值的回退只能由核心记忆替换触发(L625「一条核心记忆被替换  →  它的偏移同时消失」):收到 ${JSON.stringify(spec.reversedBy)}`);
  }
  if (!Array.isArray(spec.replacedCoreMemoryIds) || spec.replacedCoreMemoryIds.length === 0) {
    throw new Error('回退必须指回被替换的核心记忆(L625):空清单＝没有可消失的偏移');
  }
  return GROWTH_REVERSAL_NOTE;
}
