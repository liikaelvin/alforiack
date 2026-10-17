/**
 * core/memory/retrieval-noise-ends.ts —— **§4.3 检索概率里噪声参数 `s` 的两端语义**（`记忆系统.md` L277–L279）
 *
 * 出处（原样句）：L277「> **噪声参数 `s` 是有意义的设计位点**:它决定检索的**随机性**。」
 * L278「> `s` 小 → 精确,总是检索到最强的那条;」／L279「> `s` 大 → 模糊,弱一些的记忆也有机会浮现——**更像人**。」
 *
 * 本条补的是什么：改前 `grep -rn -E "随机性|更像人" app/src` ⇒ **0 命中**（`retrieval-noise.ts` 只落 §11.2
 * L725–L730 的「偏大」取舍与固化反例）⇒ 两端可以互换（小端说成模糊、大端说成精确），或把 `s` 与阈值 `τ`
 * 当成同一件事，**代码不报错**。
 *
 * 边界与数值纪律（R9）：只登记 L277–L279；`s` 的量值／下限**文档未载**（L725 只写「偏大」，无点值）⇒
 * 本件**不取任何值**、不设默认、不判「多大算大」；概率式 `P(A)` 与 `τ`（L267–L275）不重写。
 * **不新增数值常量**：`277/278/279` 只是资产行号；文本中无阈值、比例、样本量。
 */

/** L277 原样：`s` 是设计位点，决定检索的随机性。 */
export const NOISE_IS_DESIGN_POINT = '噪声参数 s 是有意义的设计位点:它决定检索的随机性';
/** L278 原样：`s` 小的一端的语义。 */
export const NOISE_SMALL_END = 's 小 → 精确,总是检索到最强的那条';
/** L279 原样：`s` 大的一端的语义。 */
export const NOISE_LARGE_END = 's 大 → 模糊,弱一些的记忆也有机会浮现——更像人';

/** `s` 只有两端（L278／L279），没有第三端。 */
export type NoiseEnd = '小' | '大';

/** 一次「`s` 的一端」的申报。 */
export interface NoiseEndClaim {
  /** 申报的是哪一端：`小` 或 `大`。 */
  readonly end: string;
  /** 该端的效果（须与 L278／L279 原样句同字面）。 */
  readonly effect: string;
  /** 是否把 `s` 与检索阈值 `τ` 当成同一件事。 */
  readonly confusedWithThreshold: boolean;
  /** 是否声称 `s` 的量值已载（文档只写「偏大」，无点值）。 */
  readonly magnitudeStated: boolean;
}

/**
 * 检索噪声两端的核对（L277–L279，**只判不写**）。
 * - `end` 不是「小」「大」之一（自造第三端／近义改写）⇒ **抛错**；
 * - `effect` 与该端原样句不同字面（**串端**：小端写模糊、大端写精确）⇒ **抛错**；
 * - 把 `s` 与阈值 `τ` 混为一谈 ⇒ **抛错**（L273 两者分列）；
 * - 声称 `s` 的量值已载 ⇒ **抛错**（L725 只写「偏大」，量值未载）。
 */
export function requireNoiseEndSemantics(claim: NoiseEndClaim): NoiseEndClaim {
  if (claim.end !== '小' && claim.end !== '大') {
    throw new Error(`L278／L279:噪声参数 s 只有「小」「大」两端,收到 ${JSON.stringify(claim.end)}`);
  }
  const want = claim.end === '小' ? NOISE_SMALL_END : NOISE_LARGE_END;
  if (claim.effect !== want) {
    throw new Error(`L278／L279 两端不许互换:${claim.end}端应为「${want}」,收到 ${JSON.stringify(claim.effect)}`);
  }
  if (claim.confusedWithThreshold) {
    throw new Error('L273:噪声参数 s 与检索阈值 τ 是两个量,s 决定的是检索的随机性(L277)');
  }
  if (claim.magnitudeStated) {
    throw new Error('L725 只写「s 偏大」:量值与下限文档未载,不得申报为已载');
  }
  return claim;
}
