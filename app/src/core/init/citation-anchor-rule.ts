/**
 * core/init/citation-anchor-rule.ts —— §5.5.2 的**抗漂铁律**：引用锚「节号 + 原文」，不再给行号
 *
 * 出处（原样句）：`初始化清单.md` L300「(**★ 本条原写 `L297` / `L302–303` —— 行号会漂,按 §十 的规矩改成"节号 + 原文",不再给行号。**)」。
 * 状态如实登记：L300 **无独立行**（IL 行 `design-code-pending-master.md` 不列该行）；`app/src` 内
 * `行号会漂`／`节号 + 原文`／`不再给行号` **皆 0 命中**（`_tmp/miss-init16/scan.mjs` 改前实测）⇒ 本件补格。
 * 口径：只落**引用形态的判据**，不重写其它文件的引文；`L297`／`L302–303` 是资产自己举的**反例字面**，
 * 本件不把它们当现行行号用（那正是 L300 要消掉的东西）。无 `import`、无 I/O、不落盘、非写入口。
 */

/** L300 逐字（去反引号）：为什么不再给行号。 */
export const LINE_NUMBERS_DRIFT = '行号会漂';

/** L300 逐字：锚的形态。 */
export const CITATION_ANCHOR_FORM = '节号 + 原文';

/** L300 逐字：结论面。 */
export const NO_MORE_LINE_NUMBERS = '不再给行号';

/** L300 举的两个**反例字面**（旧写法），只作登记，**不是**可用行号。 */
export const LEGACY_LINE_ONLY_CITATIONS = ['L297', 'L302–303'] as const;

/** 一条引用的形状：节号 ＋ 原文。两者缺一即不合格（L300）。 */
export interface CitationAnchor {
  /** 已给的行号（若有）—— L300 之后**不许**再作为锚。 */
  readonly lineNumbers?: readonly string[];
  /** 节号出处（如「§5.5.2」）。 */
  readonly section?: string;
  /** 原文（逐字句）。 */
  readonly text?: string;
}

/**
 * 断言：引用锚必须是「节号 + 原文」（L300）。
 * 带行号 ⇒ **真抛**；缺节号／缺原文／非字符串 ⇒ **各自真抛**。
 */
export function assertCitationAnchor(anchor: CitationAnchor): typeof CITATION_ANCHOR_FORM {
  if (anchor === null || typeof anchor !== 'object') {
    throw new Error(`引用须是对象（节号 + 原文）：初始化清单.md L300「${CITATION_ANCHOR_FORM}」`);
  }
  if (Array.isArray(anchor.lineNumbers) && anchor.lineNumbers.length > 0) {
    throw new Error(
      `不许再用行号作锚（L300「${LINE_NUMBERS_DRIFT}」⇒「${NO_MORE_LINE_NUMBERS}」）：收到 ${anchor.lineNumbers.join('／')}`,
    );
  }
  if (typeof anchor.section !== 'string' || anchor.section.trim() === '') {
    throw new Error(`引用缺节号：初始化清单.md L300「${CITATION_ANCHOR_FORM}」`);
  }
  if (typeof anchor.text !== 'string' || anchor.text.trim() === '') {
    throw new Error(`引用缺原文：初始化清单.md L300「${CITATION_ANCHOR_FORM}」`);
  }
  return CITATION_ANCHOR_FORM;
}
