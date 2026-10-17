/**
 * core/init/drift-dimension-unnumbered.ts —— §5.5.4 第 29 行「漂移分维」：**保留节号，不给它编号**
 *
 * 出处（原样句）：`初始化清单.md` L356「## 5.5.4 ★ 第 29 行「漂移分维」—— **保留节号,不给它编号**(先例,附理由)」／
 * L358「**判决**:**它不进 `参数清单` 的编号体系**,在块里引 **`参数清单` §6.2**。」／
 * L361「一个 `#NN` 意味着一格**待填空的数**」／L364「**⇒ 它的"值"不是数,是"各维落在哪个档"** —— **没有一格可以填**。」／
 * L366「**让"待标定的旋钮"与"一条规则"看起来是同一类东西。**」／
 * L369–L370「**⇒ 判据(先例)**:一个量**可以不进编号体系,当且仅当它不是"一格待填的数",而是一条规则 / 一个映射**;
 * **此时它仍必须有节号出处**(否则它就成了没出处的量 —— 那比空编号更坏)。」
 *
 * 状态如实登记（**不当"未见"用**）：IL 行（`design-code-pending-master.md`）只列 L299／L303／L338·L346／L340~L341，
 * L356–L370 **无独立行** ⇒ 本件按原样句落点，如实标为**补格**；`param-id-registry-state.ts` 承接 L299–L307 的计数，
 * 本件**不重复**其口径。
 * 口径：`29` 只作 L356／L372 的**字面**登记，本件**不做数值断言、不派生**任何数。
 * **不是写入口**：无 I/O、不落盘、无 import。
 */

/** L356 逐字：这条量的名字。 */
export const DRIFT_DIMENSION_NAME = '漂移分维';

/** L358 逐字：判决——不进编号体系。 */
export const DRIFT_NOT_NUMBERED = '它不进 `参数清单` 的编号体系';
/** L358 逐字：它在块里的出处形态（引节号）。 */
export const DRIFT_SECTION_REF = '`参数清单` §6.2';

/** L361／L364／L366 逐字：为什么不给编号（三条形状理由）。 */
export const NUMBER_MEANS_BLANK_CELL = '一个 `#NN` 意味着一格待填空的数';
export const DRIFT_VALUE_IS_NOT_A_NUMBER = '它的"值"不是数,是"各维落在哪个档"';
export const SAME_SHAPE_WARNING = '让"待标定的旋钮"与"一条规则"看起来是同一类东西';

/** L369 逐字：判据（先例）成立的条件。 */
export const EXEMPT_CRITERION = '一个量可以不进编号体系,当且仅当它不是"一格待填的数",而是一条规则 / 一个映射';
/** L370 逐字：豁免的**附带义务**（仍须有出处）。 */
export const EXEMPT_OWES_SECTION_REF = '此时它仍必须有节号出处';

/**
 * 断言：漂移分维**不得**被塞进 `#NN` 编号体系（L358 判决）。
 * 给了编号 ⇒ **真抛**（那正是 L366 要防的形状）。
 */
export function assertDriftDimensionNotNumbered(hasNumber: boolean): typeof DRIFT_NOT_NUMBERED {
  if (hasNumber) {
    throw new Error(`「${DRIFT_DIMENSION_NAME}」不得有 #NN：初始化清单.md L358「${DRIFT_NOT_NUMBERED}」`);
  }
  return DRIFT_NOT_NUMBERED;
}

/**
 * 断言：豁免编号的量**仍必须**给出节号出处（L369 判据 ＋ L370 附带义务）。
 * 空串或任何不是 L358 那个节号的形态 ⇒ **真抛**。
 */
export function assertExemptStillCited(sectionRef: string): typeof DRIFT_SECTION_REF {
  if (sectionRef !== DRIFT_SECTION_REF) {
    throw new Error(
      `豁免编号仍须引节号：初始化清单.md L370「${EXEMPT_OWES_SECTION_REF}」，收到「${sectionRef}」`,
    );
  }
  return DRIFT_SECTION_REF;
}
