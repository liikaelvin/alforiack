/**
 * core/persona/prototype-contract.ts —— 原型对**动力学切面**只做两件的封闭面
 *
 * 出处（原样句）：`人格原型库.md` **L334**「**[工程推断]**:因为上述两条,原型库能对动力学切面做的**只有两件**:」／
 * **L335**「**① 给 `#83` / `#84` 的档位方向**(焦虑 / 回避两维的速率);」／
 * **L336**「**② 给"哪些原型波动更大"的方向**(漂移分维差异)。」／
 * **L337**「**其余各维的速率由框架定,不随原型变**——」／
 * **L338**「**若替原型填它们,就是给一个框架常数建了一个假自由度**」。
 *
 * 对账片 `design-code-prototype-a.md` 标**未见**（「无原型→速率档位表、无原型→漂移档位表」）；
 * `design-code-pending-master.md` 出处格＝PRA「L334~L338︱N｜§3.4 原型只做两件」。
 * ⇒ 本文件只落**封闭面**：两个允许的**影响类**＋「表外影响即抛」的校验器。
 * ⚠️ **档位方向本身未取值**（`core/numeric/approved-config.ts` 的 `driftBand` 值来自已批准数值文件）
 * ⇒ 本文件**不含任何档位值／速率值／原型预设值**（原型预设值仍由 `core/compile/prototypes.ts` 的 `G-008` 标记为未载）。
 */

/** 允许原型登记的影响类——**只有这两个**（L334「只有两件」）。 */
export type PrototypeInfluenceKind = 'rate-band-direction' | 'volatility-direction';

/** 逐类的原样句与出处行号（`gives` 逐字抄资产）。 */
export interface PrototypeInfluenceSpec {
  readonly kind: PrototypeInfluenceKind;
  readonly gives: string;
  readonly source: string;
}

export const PROTOTYPE_INFLUENCE_KINDS: readonly PrototypeInfluenceSpec[] = [
  {
    kind: 'rate-band-direction',
    gives: '① 给 `#83` / `#84` 的档位方向（焦虑 / 回避两维的速率）',
    source: '人格原型库.md L335',
  },
  {
    kind: 'volatility-direction',
    gives: '② 给"哪些原型波动更大"的方向（漂移分维差异）',
    source: '人格原型库.md L336',
  },
];

/** 框架侧的边界（原样句，L337）：其余各维的速率**不随原型变**。 */
export const FRAME_OWNED_DYNAMICS = '其余各维的速率由框架定，不随原型变';

/** 表外影响（**必须真抛**）。 */
export class PrototypeContractError extends Error {}

/** 校验一份「原型→它能影响什么」的登记：表外的影响类一律抛（L334「只有两件」＋L337–L338 的理由）。 */
export function validatePrototypeInfluences(declared: readonly string[]): true {
  const allowed: readonly string[] = PROTOTYPE_INFLUENCE_KINDS.map((spec) => spec.kind);
  for (const kind of declared) {
    if (!allowed.includes(kind)) {
      throw new PrototypeContractError(
        `原型对动力学切面只做两件（人格原型库.md L334–L336）；表外影响「${kind}」不许登记 —— ${FRAME_OWNED_DYNAMICS}（L337）；若替原型填它们,就是给一个框架常数建了一个假自由度（L338）`,
      );
    }
  }
  return true;
}
