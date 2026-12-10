/**
 * core/prompt/tools-section.ts —— **工具（材料）块**：三个检索工具的存在与用法，作为固定部分的一块材料
 *
 * ## 口径（不在本件）
 * `team/spec-context-retrieval.md` §1「记忆、认知、日记都不主动上浮；它们变成工具，模型自己用关键词去检索」
 * ＋ §4 三工具表＋「查什么、查几次由模型决定」「查不到如实返空（不许编）」。
 *
 * ## 本件只做两件事
 * 1. **不写第二份文案**：正文＝`core/retrieval-round.ts:retrievalToolsDeclaration()` 的**同一份字面**
 *    （提示词与解析器共用的唯一出处；两处各写一遍必然分叉）；
 * 2. **给渲染器一块可插入的固定材料**：`prompt/render.ts:assemble` 把它放在八段之后、写作规则之前。
 *
 * ## 口径边界（照实登记）
 * - **措辞是「可以查」不是「你应该去查」**：`retrievalToolsDeclaration` 的原文只讲「能不能、怎么查、查不到怎样」，
 *   不给结论、不指派动作；本件**不改一个字**。
 * - **不进 `kinds.ts`**：`speech` 的骨架是所有者 2026-10-21 逐字件（`kinds.ts:8`），本件不碰它，
 *   所以这块材料只在**材料侧**追加，骨头的段名与规则/输出要求逐字不变。
 * - **只给 `speech`**：检索是她「说话」这一轮的动作；其它 kind（评价／日记／压缩…）不给这一块。
 */
import { retrievalToolsDeclaration } from '../retrieval-round.js';

/** 工具（材料）块的正文：逐字等于 `retrievalToolsDeclaration()`（本件不增删）。 */
export function toolsSectionText(): string {
  return retrievalToolsDeclaration();
}
