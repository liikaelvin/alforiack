/**
 * core/cycle-materials.ts —— **表达层材料的唯一出口**（第一轮只给固定部分；检索后才给 ②）
 *
 * 口径：`team/spec-context-retrieval.md` §3（表达层第一轮只收到：提示词 ＋ 状态断面 ＋（无记忆、无认知））
 * ＋ §8.1（周期内不刷新，周期末一次性更新）。
 *
 * ## 两条出口，**互不混用**
 * | 出口 | 给什么 | 什么时候 |
 * |---|---|---|
 * | `firstRoundMaterials(sections)` | 七段状态断面（人设／情绪／感情／感受／说话方式／世界／那句话） | 周期**第一轮** |
 * | `afterRetrievalMaterials(sections, block)` | 同上 ＋ **她检索来的 ②**（`RetrievalBlock.items`） | 她**自己检索之后** |
 *
 * - 第一轮材料里**没有 `memory` 键** ⇒ 渲染器那一段走固定八段的「（本轮无）」（`render.ts:13`：段标题恒在，
 *   不整段丢——这是所有者 2026-10-21 的口径，本件不去改它；判据按**内容与子块头**读，见报告 D-1）；
 * - 检索后只把 ② 的命中条目以 `memory.long` 进去（**名次升序**，名次就是检索返回序）；
 *   ③ 工具产物（原始返回、空原因等）**不进材料**（`§2`：②与③分开记账；`§8.2`：工具产物不进记忆）。
 */
import type { PromptMaterials, PromptMemory } from './prompt/index.js';
import type { CycleSections } from './cycle-context.js';
import type { RetrievedBlock } from './retrieval-round.js';

/** 七段状态断面 → 渲染器要的材料（**只搬，不改写**；`memory` 一概不给）。 */
export function firstRoundMaterials(sections: CycleSections): PromptMaterials {
  return {
    persona: sections.persona,
    emotion: sections.emotion,
    affection: sections.affection,
    derived: sections.derived,
    expression: sections.expression,
    world: sections.world,
    sentence: sections.sentence,
  };
}

/** ② 块 → `PromptMemory`（只有 `long`；`short`／`creed` 是长期库与九条信条，不是「她检索来的」，不给）。 */
export function retrievedPromptMemoryOf(block: RetrievedBlock | null): PromptMemory | undefined {
  if (block === null) return undefined;
  const long = block.items.map((item, index) => ({ id: item.id, text: item.text, rank: index + 1 }));
  if (long.length === 0) return undefined;
  return { long, short: [], creed: [] };
}

/** 检索后材料：固定部分 ＋ ②（② 为空 ⇒ 与第一轮相同的固定部分，渲染器写「（本轮无）」，不编条目）。 */
export function afterRetrievalMaterials(sections: CycleSections, block: RetrievedBlock | null): PromptMaterials {
  const memory = retrievedPromptMemoryOf(block);
  return memory === undefined ? firstRoundMaterials(sections) : { ...firstRoundMaterials(sections), memory };
}
