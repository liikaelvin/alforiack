/**
 * core/persona/take-type-stability.ts —— §4.1「整体稳定性」的**可算式**（取型这一步的稳定来自查表）
 *
 * 出处（原样句）：`角色初始化.md` **L164**「**稳定性不来自 AI,来自"把 AI 的活换成了一次查表"。**」／
 * **L166–L169** 表「**基础** | **分类 → 查表** | **高**(确定性) ／ **偏移** | AI | 低(有噪声)」／
 * **L171**「> **整体稳定性 = 1 − 偏移的影响占比。**」／**L177** 护栏一「**偏移必须有界——只能改类型内的差异,不能跨类型**」。
 *
 * 未见记号：对账片 `design-code-role-init.md` L36 三态＝**未见**（「`grep -rn '稳定性' app/src harness/src`＝17 命中，
 * **全部**属 `stability.ts`（抽取器稳定性）与注释，**无一处**是"1 − 偏移占比"的可算式」）＋ 挂账 `role-init-03`
 * 「**无任何可算式**；`stability.ts` 讲的是抽取器稳定性，**同名不同义**，检索时极易误认为已落地」。
 *
 * 口径：⚠️ **本式与 `core/compile/stability.ts`（抽取器稳定性）同名不同义** —— 本件不改它、不导入它。
 * **不含任何自定数值**：式子里的 `1` 是资产 L171 逐字的「1 −」；域的两个端点由公式自身给出
 * （占比＝部分占整体的份额 ⇒ 不得为负；`1` 是那个"整体"⇒ 份额不得大于它），本件**不另立阈值**。
 * **不是写入口**：无 I/O、不落盘。
 */

/** L164 逐字：稳定性从哪来（与"AI 判得准不准"无关）。 */
export const STABILITY_IS_NOT_AI = '稳定性不来自 AI,来自"把 AI 的活换成了一次查表"。';

/** 两层来源的原样名（L166–L169 表的两行）。 */
export const STABILITY_LAYERS = ['基础（分类 → 查表）', '偏移（AI）'] as const;

/**
 * L171 的可算式：`整体稳定性 = 1 − 偏移的影响占比`。
 * - 非数／非有限数 ⇒ **真抛**（式子的两侧都是数）；
 * - 占比为负 或 大于「1」⇒ **真抛**（L171 的 `1` 就是那个整体；L177 护栏一「偏移必须有界」）。
 */
export function overallStability(impactShare: number): number {
  if (typeof impactShare !== 'number' || !Number.isFinite(impactShare)) {
    throw new Error(`偏移的影响占比须是有限数：角色初始化.md L171「整体稳定性 = 1 − 偏移的影响占比」`);
  }
  if (impactShare < 0 || impactShare > 1) {
    throw new Error(
      `偏移的影响占比「${String(impactShare)}」越出公式的域：角色初始化.md L171 的「1」是那个整体，` +
        `占比只能是它的一个份额（L177 护栏一：偏移必须有界——只能改类型内的差异,不能跨类型）`,
    );
  }
  return 1 - impactShare;
}
