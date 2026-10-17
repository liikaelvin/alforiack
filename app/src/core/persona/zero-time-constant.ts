/**
 * core/persona/zero-time-constant.ts —— 「类型库入库前」判据二的**声明面**（只读）
 *
 * 出处（原样句）：`人格分类.md` **L383**「## 判据二:写不出「时间常数或零点」含义的维度,不许进那 29 项」／
 * **L385**「**如果一个维度写不出它的「时间常数或零点」含义,就不许进那 29 项。**」／
 * **L387–L389**「一个维度若既不描述**她停在哪**(零点 / 基线),也不描述**她多久回到那儿 / 多久变过去**(时间常数 / 速率),
 * 那它**落不到任何一个式子上**」／**L397** 表行「**入库前**查**候选维度**」。
 *
 * 对账片 `design-code-personality-class.md` 标**未见**（「入库前准入校验（时间常数/零点）在代码侧完全不存在」）；
 * `design-code-pending-master.md` 出处格＝PL「L383~L402︱N」。
 * ⇒ 只落**两格可缺的声明槽**＋「两格皆空即抛」：**答出二者之一即算答出**（L387–L389 的否命题）；
 * ⚠️ **不含任何数值／阈值**；「她多快回到那儿」的**数值未裁** ⇒ 本文件只收文本。
 */

/** 判据二的候选维度：两格**都可缺**（缺格由校验器判，不给默认值）。 */
export interface ZeroTimeConstantCandidate {
  readonly id: string;
  /** 「她停在哪」＝零点 / 基线（L387）。 */
  readonly zeroOrBaseline?: string;
  /** 「她多久回到那儿 / 多久变过去」＝时间常数 / 速率（L387）。 */
  readonly timeConstantOrRate?: string;
}

/** 判据二未答（**必须真抛**）。 */
export class ZeroTimeConstantError extends Error {}

const declared = (text: string | undefined): boolean => typeof text === 'string' && text.trim() !== '';

/** 判据二（L383–L389）：两格皆空 ⇒ 不许进那 29 项；有其一 ⇒ 通过。 */
export function checkCriterionTwo(candidate: ZeroTimeConstantCandidate): true {
  if (!declared(candidate.zeroOrBaseline) && !declared(candidate.timeConstantOrRate)) {
    throw new ZeroTimeConstantError(
      `${candidate.id}: 判据二未答 —— 既写不出「她停在哪」（零点 / 基线），也写不出「多久回到那儿 / 多久变过去」（时间常数 / 速率）⇒ 不许进那 29 项（人格分类.md L383–L389）`,
    );
  }
  return true;
}
