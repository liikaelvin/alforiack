/**
 * core/memory/field-contract.ts —— **九字段的「在场」判据**（资产 `记忆系统.md` **L227–229**）
 *
 * ## 出处（原样句）
 * - L227「**一个在存储侧,一个在输入侧。**」；L228「原设计只写了情感强度,**重要性从未进入记忆**——」；
 * - L229「而它恰恰是"值不值得记"的判据。**现在补上。**」
 * - L211「**重要性** ｜ `appr_importance`——**对关系有多重**(见下)」
 *
 * ## 本条补的是什么（口径：**我方推演**，非所有者原话）
 * 改前：`schema.ts` 落了**字段名表**（10 行）＋ `FIELD_PROVENANCES`（两字段的侧别），
 *   但「一条**实际**碎片在写入时必须携带哪些字段」这个**在场判据**无落点 ——
 *   现有 `writeMemory`（`library.ts` L31–59）把 `morality／importance／associationTags` 一律设为**可选**
 *   （其 L28–29 自注「『写入必须给类型/重要性』**尚未强制**（未决项）」）⇒ 缺字段可静默落库。
 * 现在：`requireFragmentFields()` —— 按 `schema.ts` 的表判**在场**，缺者**如实列名**（**不补默认值**）；
 *   越界字段名（表外）⇒ **抛错**（不许凭空造字段）。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：字段名与说明一律取自 `schema.ts`（其源头＝资产 L207–216）。
 * ⚠️ 本文件**不判定**「哪个字段必填」之外的事，也**不写库**（不是写入口）。
 */

import { MEMORY_FRAGMENT_FIELD_NAMES, fieldRowOf } from './schema.js';

export interface FragmentFieldReport {
  /** 实际携带的字段名（去重后，按调用方给的顺序）。 */
  readonly present: readonly string[];
  /** 表中登记、但本条**没带**的字段名（**如实列名**，不补默认值）。 */
  readonly missing: readonly string[];
  /** 依据声明（随产出报出）。 */
  readonly contractNote: string;
}

/** 在场判据的依据声明（引自 L227–229 的三句原样）。 */
export const FRAGMENT_FIELD_CONTRACT_NOTE =
  '字段在场判据:schema.ts 的九字段表(源＝记忆系统 L207–216);「一个在存储侧,一个在输入侧」(L227),重要性必须进入记忆(L228–229)';

/**
 * 判定一条碎片**带了哪些字段**。
 *
 * - `fields` 里的**未知字段名**（表外）⇒ **抛错**（`fieldRowOf`）；
 * - 重复字段名 ⇒ **抛错**（同一条不重复记）；
 * - 缺的字段**进 `missing`**（**不顶成「已带」、不补空值**）。
 */
export function requireFragmentFields(fields: readonly string[]): FragmentFieldReport {
  const present: string[] = [];
  for (const field of fields) {
    fieldRowOf(field); // 表外 ⇒ 抛错
    if (present.includes(field)) throw new Error(`字段重复登记:${field}(同一条碎片不重复记同一字段)`);
    present.push(field);
  }
  const missing = MEMORY_FRAGMENT_FIELD_NAMES.filter((name) => !present.includes(name));
  return { present, missing, contractNote: FRAGMENT_FIELD_CONTRACT_NOTE };
}
