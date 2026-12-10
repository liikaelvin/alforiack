/**
 * core/persona/flexible-attribution.ts —— §4.3「柔性归属」的**声明面**（⚠️ 资产自标：工程推断・待裁）
 *
 * 出处（原样句）：`角色初始化.md` **L196**「**建议的机制**:**不输出"她是第 3 型",而输出"她在 1 型与 3 型之间,偏向 3 型"。**」／
 * **L200**「| 输出 | 一个类型 | **一个归属分布**(重心 + 权重) |」／**L201**「| 查表 | 取那一型的预设 | **按权重混合若干原型的预设** |」／
 * **L206**「> **代价**:映射表要能读权重,而不只是读一个下标;**同表复杂度上升**。」。
 * ⚠️ 状态原样（不得读成已裁）：同件 **L189**「## 4.3 ✅ **柔性归属**(**已采纳;机制本身仍是工程推断**)」／
 * **L191**「> ### ⚠️ **本条是工程推断,不是文献结论,也没有落库为决议。**」／**L192**「> **它写成"建议",待裁。**」。
 * 未见记号：对账片 `design-code-role-init.md` L40 三态＝**未见**（`grep` 柔性归属／归属分布／按权重／混合 **均 0 命中**）；
 * 挂账格 `design-code-pending-master.md` RI 行「`L196~L206`︱N｜柔性归属＝归属分布（重心＋权重）、查表按权重混合｜src/」＋ `role-init-01`。
 * 口径：只落**分布的形状 ＋「不成其为分布」的判据** —— **不含任何权重值／原型的预设值／温度**；**不是写入口**（无 I/O、不落盘）。
 */

export const ATTRIBUTION_KIND_HARD = 'hard';
export const ATTRIBUTION_KIND_FLEXIBLE = 'flexible';

/** 登记面照抄资产状态，避免把「建议」读成「已裁」（L191–L192）。 */
export const FLEXIBLE_ATTRIBUTION_RULING = '建议,待裁 —— 本条是工程推断,不是文献结论,也没有落库为决议';

/** 分布里的一个成员：原型 id ＋ 它的权重（**权重值本件不落**）。 */
export interface AttributionWeight { readonly prototypeId: string; readonly weight: number; }
/** 归属分布：重心 ＋ 权重（L200 逐字两格）。 */
export interface AttributionDistribution { readonly center: string; readonly weights: readonly AttributionWeight[]; }

/**
 * 判据（每条**真抛**）：传「一个类型／一个下标」⇒ 抛（L196／L206）；权重表为空 ⇒ 抛（L201「**若干**原型」）；
 * 重心不在权重表里 ⇒ 抛（L200「重心 + 权重」是**同一份分布**的两格）；权重非非负有限数 ⇒ 抛。
 */
export function assertAttributionDistribution(distribution: AttributionDistribution): AttributionDistribution {
  if (typeof distribution === 'string' || typeof distribution === 'number') {
    throw new Error(`硬归属（一个类型／一个下标）不是归属分布：角色初始化.md L196「不输出"她是第 3 型"」／L206「不只是读一个下标」`);
  }
  if (distribution === null || typeof distribution !== 'object' || !Array.isArray(distribution.weights)) {
    throw new Error('归属分布须是 { center, weights }：角色初始化.md L200「一个归属分布(重心 + 权重)」');
  }
  if (distribution.weights.length === 0) {
    throw new Error('归属分布的权重表不得为空：角色初始化.md L201「按权重混合若干原型的预设」');
  }
  for (const row of distribution.weights) {
    if (row === null || typeof row !== 'object' || typeof row.prototypeId !== 'string' || row.prototypeId.trim() === '') {
      throw new Error('权重表的每一项须带原型 id：角色初始化.md L200「重心 + 权重」');
    }
    if (typeof row.weight !== 'number' || !Number.isFinite(row.weight) || row.weight < 0) {
      throw new Error(`原型「${row.prototypeId}」的权重不是非负有限数（角色初始化.md L201「按权重混合」）`);
    }
  }
  if (!distribution.weights.some((row) => row.prototypeId === distribution.center)) {
    throw new Error(`重心「${String(distribution.center)}」不在权重表里：角色初始化.md L200「一个归属分布(重心 + 权重)」`);
  }
  return distribution;
}
