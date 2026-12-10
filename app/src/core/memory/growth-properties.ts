/**
 * core/memory/growth-properties.ts —— **§九·五 它解决什么：变的不是基础值，是成长值；三条性质里「可逆」是关键**（资产 `记忆系统.md` L521–L547）
 * 出处（原样句，逐字）：L521「**这一节是记忆系统与人格层之间唯一的一条长期通路。**」
 * L525「**基础值由档案一次性编译,永不被更新。** 那保证了她永远回得来。」／L526「**但也带来一个问题:她会不会永远停在出厂设置上?**」
 * L528「**答案由这一节给出:不会——但变的不是基础值,是「成长值」。**」
 * L542「| 一 | **慢** | 核心记忆很少被替换 |」／L543「| 二 | **有依据** | 每条偏移都能指回具体的事 |」／L544「| 三 | **可逆** | **核心记忆能被替换**——而替换就是她改变了 |」
 * L546「**第三条是关键。**」／L547「**没有它,这一层就变成"缓慢的固化",只是比模板慢一点。**」
 * 本条补什么：改前 `grep -rn -E "一次性编译|永远停在|缓慢的固化|可逆" app/src/core/memory` ⇒ **0 命中**（`growth-value.ts` 只落 L564–L607 的
 *   求和／封顶／派生量；`growth-reversal.ts` 只落 L620–L629 的回退）⇒「成长值改的是哪一端（不是基础值）」与「三条性质缺了可逆会退化成什么」无处可查，**代码不报错**。
 * 边界：只登记 L521／L525–L528／L542–L544／L546–L547；「慢」只按 L542 右列口径（**核心记忆很少被替换**）。本件**不登记**任何时标，
 *   也**不碰**已由 `time-ruling-block.ts` 列入「不得作依据」的时标句（L583／L618／L639／L646／L648）。
 * 数值纪律（R9）：**不新增数值常量**——数字只作资产行号与表行序号（`521/525/526/528/542/543/544/546/547`）。
 */

/** L521 原样：这一节的定位。 */
export const GROWTH_SECTION_ROLE = '这一节是记忆系统与人格层之间唯一的一条长期通路';
/** L525 原样：基础值的性质（永不被更新）。 */
export const BASE_VALUE_NEVER_UPDATED = '基础值由档案一次性编译,永不被更新';
/** L526 原样：这一节要回答的问题。 */
export const GROWTH_QUESTION = '她会不会永远停在出厂设置上';
/** L528 原样：答案（变的不是基础值，是成长值）。 */
export const GROWTH_ANSWER = '不会——但变的不是基础值,是「成长值」';
/** L546–L547 原样：第三条为什么是关键。 */
export const GROWTH_REVERSIBLE_IS_KEY = '第三条是关键';
export const GROWTH_WITHOUT_REVERSIBLE = '没有它,这一层就变成"缓慢的固化",只是比模板慢一点';

/** L540–L544 原样：三条性质（`by` 逐字取表行右列；顺序照原文）。 */
export const GROWTH_PROPERTIES = [
  { name: '慢', by: '核心记忆很少被替换', line: 542 },
  { name: '有依据', by: '每条偏移都能指回具体的事', line: 543 },
  { name: '可逆', by: '核心记忆能被替换——而替换就是她改变了', line: 544 },
] as const;

/** 一次「成长值层」的申报：点名的性质、是否声称基础值被更新、替换是否可能。 */
export interface GrowthPropertySpec {
  readonly properties: readonly string[];
  readonly baseValueUpdated: boolean;
  readonly replaceable: boolean;
}

/**
 * 成长值三条性质的核对（L525–L547，**只判**）。
 * - 性质名不在三条内（自造第四条／近义改写）⇒ **抛错**；
 * - 声称**基础值被更新**（或变的是基础值）⇒ **抛错**（L525「永不被更新」／L528「变的不是基础值」）；
 * - 申报「可逆」却声明**替换不可能** ⇒ **抛错**（L544／L547：没有它＝缓慢的固化）。
 */
export function requireGrowthProperty(spec: GrowthPropertySpec): readonly string[] {
  for (const name of spec.properties) {
    if (!GROWTH_PROPERTIES.some((row) => row.name === name)) {
      throw new Error(`成长值的性质只有 L542–L544 的三条(${GROWTH_PROPERTIES.map((row) => row.name).join('／')});收到 ${JSON.stringify(name)}`);
    }
  }
  if (spec.baseValueUpdated) {
    throw new Error(`L525「${BASE_VALUE_NEVER_UPDATED}」／L528「${GROWTH_ANSWER}」:不能声称基础值被更新`);
  }
  if (spec.properties.includes('可逆') && !spec.replaceable) {
    throw new Error(`L546「${GROWTH_REVERSIBLE_IS_KEY}」／L547「${GROWTH_WITHOUT_REVERSIBLE}」:申报可逆却声明替换不可能`);
  }
  return spec.properties;
}
