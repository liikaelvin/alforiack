/**
 * core/memory/fuzzy-channel-experience.ts —— **§11.1 两条通道各对应哪一种体验：常规检索「想起来了」／情感共鸣「突然就想起来了」**
 * （资产 `记忆系统.md` L711–L723）
 *
 * ## 出处（原样句，逐字）
 * L711「## 11.1 模糊记忆:不进常规检索,只被情感共鸣唤起」；
 * L716「| **情感共鸣通道** | 模糊记忆**可以**进来,但**低概率** |」；
 * L718「> **这条区分是有意保留的**,因为它对应两种真实体验:」；
 * L722「> | 常规检索 | "我想起来了" |」；L723「> | 情感共鸣唤起 | "**不知道为什么,突然就想起来了**" |」。
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "低概率|突然就想起来|我想起来了|有意保留" app/src/core/memory` ⇒ **0 命中**
 *   （`oblivion.ts` 只登记 L715「常规检索只有未模糊的进」与 L321 的模糊判定，不登记**两通道各对应什么体验**、也不登记情感共鸣是**低概率**）
 *   ⇒ 实现可以把情感共鸣通道当**确定命中**（想起＝一定想起）、或把两种体验说成同一种，**代码不报错**。
 *
 * ## 边界（不越权）
 * 本件**不声明**与 `oblivion.ts` 的模糊判定/阈值的关系，也不声明「低概率」的**点值**（资产只写「低概率」，未载数值）；
 *   通道能否进（L715 行）归 `oblivion.ts`。
 *
 * ## 数值纪律（R9）
 * 本件**不含数值常量**：`711/716/718/722/723` 是**资产行号**；「低概率」是**资产原样定性词**，本件不换算、不拟概率。
 */

/** L711 原样：节标题（模糊记忆不走常规检索）。 */
export const FUZZY_CHANNEL_RULE = '模糊记忆:不进常规检索,只被情感共鸣唤起';

/** L716 原样：情感共鸣通道可以进，但**低概率**（「低概率」是定性词，无点值）。 */
export const EMOTION_RESONANCE_CHANNEL = '情感共鸣通道:模糊记忆可以进来,但低概率';

/** L718 原样：这条区分有意保留的理由。 */
export const WHY_KEPT = '这条区分是有意保留的,因为它对应两种真实体验';

/** L722–L723 原样：两条通道各对应哪一种体验（`line` 只作出处标注）。 */
export const CHANNEL_EXPERIENCES = [
  { channel: '常规检索', experience: '我想起来了', line: 722 },
  { channel: '情感共鸣唤起', experience: '不知道为什么,突然就想起来了', line: 723 },
] as const;

/** 一次「通道 → 体验」申报。 */
export interface ChannelExperienceSpec { readonly channel: string; readonly experience: string; readonly probability: '低概率' | '未载' }

/**
 * 通道与体验的核对（L711–L723，**只判**）。
 * - 通道不在两行内（自造第三条通道／近义改写）⇒ **抛错**；
 * - 体验与被申通道不同字面（两条体验并成一句）⇒ **抛错**；
 * - 情感共鸣通道申报成「低概率／未载」以外的**确定命中** ⇒ **抛错**（L716 只给「低概率」，未载点值 ⇒ 不许顶成确定）。
 */
export function requireChannelExperience(spec: ChannelExperienceSpec): string {
  const row = CHANNEL_EXPERIENCES.find((item) => item.channel === spec.channel);
  if (row === undefined) {
    throw new Error(`只有两条通道(L722–L723:${CHANNEL_EXPERIENCES.map((item) => item.channel).join('／')});收到 ${JSON.stringify(spec.channel)}`);
  }
  if (row.experience !== spec.experience) {
    throw new Error(`${spec.channel}(L${String(row.line)})对应的体验是 ${JSON.stringify(row.experience)};收到 ${JSON.stringify(spec.experience)}`);
  }
  if (spec.probability !== '低概率' && spec.probability !== '未载') {
    throw new Error(`L716 只写「低概率」(未载点值)⇒ 不许申报成 ${JSON.stringify(String(spec.probability))};缺数请申报「未载」`);
  }
  return spec.experience;
}
