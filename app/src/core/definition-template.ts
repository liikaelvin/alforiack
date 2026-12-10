/**
 * core/definition-template.ts —— **定义模板八槽**的机验形态
 *
 * 出处（原样句）：`定义层.md` **L116–L126** 的槽表（1 量什么／2 排他／3 判定依据／4 范围／
 * 5 由什么算出／6 时标／7 边界情形／8 表现，次序即文档次序）；**L140–L141** 的变体：
 * 「`派生量` **没有「升」「降」两项**（它不是升上去的,是被算出来的）——它那一项填**「由什么算出」**,
 * `时标` 填**「继承自来源」**。**⇒ 机器验时,派生量缺这两项不算缺项。**」；
 * 旧名归一出处 **L132**（`一句话` → `量什么`）、**L133**（`升 / 降` → `由什么算出`）。
 * ⚠️ 本文件只判**项数与填没填**；槽里填什么话属文档。**不含任何数值。**
 */
/** 八槽（次序＝`定义层.md` L118–L126 的文档次序）。 */
export const TEMPLATE_SLOTS = ['量什么', '排他', '判定依据', '范围', '由什么算出', '时标', '边界情形', '表现'] as const;
export type SlotName = (typeof TEMPLATE_SLOTS)[number];

/** 派生量的时标槽＝这一句（`定义层.md` L141 原样）。 */
export const DERIVED_INHERITED_TIMESCALE = '继承自来源';

/** 派生量**没有**这两项（`定义层.md` L140 原样）⇒ 机器验时缺它们不算缺项。 */
export const DERIVED_EXEMPT_SLOTS: readonly string[] = ['升', '降'];
/** 旧槽名 → 正式槽名（`定义层.md` L132–L133 的对照表）。 */
export const LEGACY_SLOT_ALIASES: Readonly<Record<string, SlotName>> = { 一句话: '量什么', 升: '由什么算出', 降: '由什么算出' };

export type QuantityFamily = '状态量' | '派生量';

/** 一个量的定义填法 ＋ 一条变体违例（都由调用方给）。 */
export interface TemplateFill {
  readonly id: string;
  readonly family: QuantityFamily;
  readonly slots: { readonly [slot: string]: string };
}
export interface TemplateFinding { readonly slot: string; readonly why: string; readonly source: string }

/** 旧槽名归一到正式槽名（同槽多名不改变项数）。 */
export function normalizeSlots(slots: TemplateFill['slots']): Readonly<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(slots)) out[LEGACY_SLOT_ALIASES[key] ?? key] = value;
  return out;
}

/** 未填的槽（空串／纯空白＝没填）。**只查八槽**——`升`／`降` 不在其中，故派生量不会被误报（L140）。 */
export function missingSlots(fill: TemplateFill): readonly SlotName[] {
  const normalized = normalizeSlots(fill.slots);
  return TEMPLATE_SLOTS.filter((slot) => (normalized[slot] ?? '').trim() === '');
}

/** 派生量变体的违例（`定义层.md` L140–L141）：填了它没有的「升」「降」，或时标填了具体刻度。 */
export function variantFindings(fill: TemplateFill): readonly TemplateFinding[] {
  if (fill.family !== '派生量') return [];
  const out: TemplateFinding[] = [];
  for (const slot of DERIVED_EXEMPT_SLOTS) {
    if ((fill.slots[slot] ?? '').trim() !== '') {
      out.push({ slot, why: `派生量没有「${slot}」这一项（它那一项填「由什么算出」）`, source: '定义层 L140–L141' });
    }
  }
  const timescale = (normalizeSlots(fill.slots)['时标'] ?? '').trim();
  if (timescale !== '' && timescale !== DERIVED_INHERITED_TIMESCALE) {
    out.push({ slot: '时标', why: `派生量的时标填「${DERIVED_INHERITED_TIMESCALE}」，而这里填的是「${timescale}」`, source: '定义层 L141' });
  }
  return out;
}
