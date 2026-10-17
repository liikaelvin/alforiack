/**
 * core/memory/schema.ts —— **记忆碎片九字段表 ＋ 字段来源分列**（资产 `记忆系统.md` **L204–215** ＋ L222–227）
 *
 * ## 出处（原样句）
 * - L203「每条记忆以**记忆碎片**(Memory Fragment)形式存储:」
 * - L205–206（表头）「| 字段 | 说明 |」／「|---|---|」
 * - L207–216 表行**逐行实读共 10 行**：内容／类型／情感标签／情感强度／重要性／关联标签／时间戳／激活值／遗忘度／巩固级别
 *   （⚠️ 资产/档案件把它称作「九字段」，但**实读行数是 10**；本文件**照实读登记 10 行**，
 *   「九 vs 十」的计数口径**由所有者裁**——本文件不替其裁，也不删行凑数）
 * - L216「巩固级别」那行**照登记**（`consolidation.ts` 的 `Cap` 写点是另一件事：上限值，不是字段登记）
 * - L227「**一个在存储侧,一个在输入侧。**」
 * - L211「**重要性** ｜ `appr_importance`——**对关系有多重**(见下)」／L225 同义（`appr_importance`）
 * - L228–229「原设计只写了情感强度,**重要性从未进入记忆**——／而它恰恰是"值不值得记"的判据。**现在补上。**」
 * - 判定出处：`design-code-memory.md` 表行（「存储九个字段…」）＋ `design-diff-memory.md` **#6**（原话
 *   「缺**情感标签·情感强度·重要性·关联标签·遗忘度·巩固级别**六项」）；`design-code-pending-master.md` MEM 片
 *   「L204~L215︱P｜存储九个字段…」。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`grep -rn -E "记忆碎片|MemoryFragment|关联标签" app/src` ⇒ 仅 `types/memory.ts` 的**类型注释**
 *   （`associationTags` 一件）⇒ 九字段**表**本身无运行时落点；「哪个字段在存储侧／哪个在输入侧」（L227）
 *   与「重要性必须**进入**记忆」（L229）都无判据。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：只有字段名与资产行的中文说明。九字段名一律取自资产 L207–216 表首列**原样字面**。
 */

/**
 * 一个字段在**资产行**里的登记（行号指向该行自身所在行）。
 */
export interface MemoryFragmentFieldRow {
  /** 字段名（资产 L207–216 表首列原样字面）。 */
  readonly field: string;
  /** 资产行号（该行＝表行本身，不是段落起点）。 */
  readonly assetLine: number;
  /** 资产表该行的说明列**原样文本**（去掉了表格竖线，其余逐字照抄）。 */
  readonly description: string;
}

/** 九字段表（顺序＝资产 L207–216 的行序；**不含** L216 的「巩固级别」，理由见文件头）。 */
export const MEMORY_FRAGMENT_FIELDS: readonly MemoryFragmentFieldRow[] = [
  { field: '内容', assetLine: 207, description: '发生了什么(自然语言描述)' },
  { field: '类型', assetLine: 208, description: '情景 / 语义 / 程序' },
  { field: '情感标签', assetLine: 209, description: '该事件的**主导情绪**(10 维情绪指纹的简写)' },
  { field: '情感强度', assetLine: 210, description: '0–10' },
  { field: '重要性', assetLine: 211, description: '`appr_importance`——**对关系有多重**(见下)' },
  { field: '关联标签', assetLine: 212, description: '关键词(**用于检索匹配**)' },
  { field: '时间戳', assetLine: 213, description: '事件发生的**真实时间**' },
  { field: '激活值', assetLine: 214, description: '当前的**可及性**(用于检索概率计算)' },
  { field: '遗忘度', assetLine: 215, description: '0–100,随时间上升' },
  { field: '巩固级别', assetLine: 216, description: '普通 / 重要 / 核心' },
];

/** 字段名序列（机检按此判定「字段名同字面、无第四值」）。 */
export const MEMORY_FRAGMENT_FIELD_NAMES: readonly string[] = MEMORY_FRAGMENT_FIELDS.map((row) => row.field);

/**
 * **存储侧 ↔ 输入侧**分列（资产 L227 原样句「**一个在存储侧,一个在输入侧。**」）。
 * 依据 L222–225 表：「情感强度」关于**痕迹**（来源＝情绪指纹，在存储侧）；
 * 「重要性」关于**对关系**（来源＝`appr_importance`，来自评价 ⇒ 在**输入**侧）。
 */
export type FieldProvenance = '存储侧' | '输入侧';

/** 两个同族字段的口径对（其他字段不在此表：本文件只落 L222–227 这张分列表）。 */
export const FIELD_PROVENANCES: readonly { readonly field: string; readonly provenance: FieldProvenance }[] = [
  { field: '情感强度', provenance: '存储侧' },
  { field: '重要性', provenance: '输入侧' },
];

/** 校验：一条字段登记必须自带行号与说明（空行号／空说明 ⇒ 抛错，不静默放过）。 */
export function requireFieldRow(row: MemoryFragmentFieldRow): MemoryFragmentFieldRow {
  if (typeof row.field !== 'string' || row.field.length === 0) {
    throw new Error(`字段名不得为空(资产 L207–216 表首列)`);
  }
  if (!Number.isInteger(row.assetLine) || row.assetLine <= 0) {
    throw new Error(`字段「${row.field}」缺资产行号:行号必须指向该行自身(不指向空行/段落起点)`);
  }
  if (typeof row.description !== 'string' || row.description.trim().length === 0) {
    throw new Error(`字段「${row.field}」缺资产说明列文本(不许留空顶替)`);
  }
  return row;
}

/** 按字段名取登记行；取不到 ⇒ **抛错**（不许凭空造一条未登记的字段）。 */
export function fieldRowOf(field: string): MemoryFragmentFieldRow {
  const found = MEMORY_FRAGMENT_FIELDS.find((row) => row.field === field);
  if (found === undefined) {
    throw new Error(`记忆碎片没有该字段:${field}(资产 L207–216 只载这九项)`);
  }
  return found;
}
