/**
 * adapters/ui-api-mobile-form.ts —— **手机页／PC 壳共用的两个表单构件**（`task-c2-mobile` 逐字搬运）
 *
 * 说明：`worldSectionHtml`（`task-164`）与 `initStepHeading`（C7 冻结四步标题）**原样搬出** `ui-api-mobile.ts`——
 * 该文件因 `task-c2-mobile` 触发 §1 **单文件 ≤ 400 行**红线 ⇒ 按 **R-031**「就地搬运、不改内容」拆分。
 * **产物一字未改**：拼接出的 HTML 与搬运前**逐字节相同**；对外出口不变（`ui-api-mobile.ts` 仍逐个 re-export，
 * `cli/ui-shell.ts` 的 `import { initStepHeading, worldSectionHtml } from '../adapters/ui-api-mobile.js'` 未动）。
 */

import {
  INIT_STEP_LABELS,
  WORLD_CIV_TYPES,
  WORLD_DESCRIPTION_NOTE,
  WORLD_NATURE_TYPES,
  WORLD_REQUIRED_BY_OWNER,
  WORLD_REQUIRED_MARKER,
  WORLD_SECTION_MARKER,
  initStepMarker,
  validateWorld,
} from '../core/compile/world.js';

/**
 * **世界·场景（S1b）** 的表单片段 —— **两页共用**（手机页与 PC 壳都插这一段，`task-164`）。
 *
 * 规格：`team/spec-init-parallel.md` §1（**S1b 单列**，形态＝选类型＋加描述）；
 * `team/spec-world-params.md` §1（8 个类型名**逐字**）／§2（参数表 +2）／§4（**强制必选、无默认值**）。
 * 口径：**两维都必须挑**（`required` ＋ 页内拒绝）；**没有默认值**（占位项是"未选"，不是某一类）。
 */
export function worldSectionHtml(
  options: { readonly selectedNature?: string | null; readonly selectedCiv?: string | null; readonly description?: string; readonly idPrefix?: string } = {},
): string {
  const selectedNature = options.selectedNature ?? null;
  const selectedCiv = options.selectedCiv ?? null;
  const prefix = options.idPrefix ?? '';
  const optionList = (types: readonly string[], selected: string | null): string =>
    types.map((type) => `<option value="${type}"${type === selected ? ' selected' : ''}>${type}</option>`).join('');
  const refusal = validateWorld({ nature: selectedNature, civ: selectedCiv, description: options.description ?? '' });
  const refusalText = refusal.message ?? '两维都已挑好（可以继续下一步）';
  return [
    `<fieldset ${WORLD_SECTION_MARKER} ${WORLD_REQUIRED_MARKER}>`,
    `<legend>世界·场景（S1b）—— 自然环境 ＋ 人文环境，<strong>两维都必选</strong></legend>`,
    `<label>自然环境（4 选 1，<strong>必选</strong>）<select id="${prefix}env_nature" name="env_nature" required><option value="">未选（无默认值）</option>${optionList(WORLD_NATURE_TYPES, selectedNature)}</select></label>`,
    `<label>人文环境（4 选 1，<strong>必选</strong>）<select id="${prefix}env_civ" name="env_civ" required><option value="">未选（无默认值）</option>${optionList(WORLD_CIV_TYPES, selectedCiv)}</select></label>`,
    `<label>世界描述（可选）<textarea id="${prefix}env_desc" name="env_desc" rows="2"></textarea></label>`,
    `<p class="hint">${WORLD_DESCRIPTION_NOTE}。两维无默认值：所有者裁「${WORLD_REQUIRED_BY_OWNER}」；<strong>缺任一维会被拒绝</strong>。</p>`,
    `<p class="refusal">当前拒绝语：<span id="${prefix}world-refusal">${refusalText}</span></p>`,
    '</fieldset>',
  ].join('\n');
}

/** **初始化四步**的标题行（**照抄 C7 冻结文本**：写档案 → 编译 → 看雷达图 → 同意／重来）。 */
export function initStepHeading(step: 1 | 2 | 3 | 4, extra = ''): string {
  const ordinal = ['①', '②', '③', '④'][step - 1] ?? '';
  return `<h3 ${initStepMarker(step)}>${ordinal} ${INIT_STEP_LABELS[step - 1] ?? ''}${extra === '' ? '' : `（${extra}）`}</h3>`;
}
