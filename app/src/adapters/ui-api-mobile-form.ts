/**
 * adapters/ui-api-mobile-form.ts —— **手机页／PC 壳共用的两个表单构件**
 *
 * 说明：`worldSectionHtml`（`task-164`）与 `initStepHeading`（C7 冻结四步标题）**原样搬出** `ui-api-mobile.ts`——
 * 该文件因 `task-c2-mobile` 触发 §1 **单文件 ≤ 400 行**红线 ⇒ 按 **R-031**「就地搬运、不改内容」拆分。
 *
 * ## 〔R77〕世界区只剩一个开关（`team/DECISIONS-xinyun.md` §41）
 * - **改前**：自然环境 4 选 1 ＋ 人文环境 4 选 1（两维**强制必选、无默认值**，缺一维可见拒绝）。
 * - **改后**：只留「与现实同步 是／否」一个单选。
 *   自然／人文那两个下拉**删掉**（`team/DECISIONS-xinyun.md` §41「世界简化到：存在性剥离」）；两维的
 *   **数据键位不删**（`app/data/parameters.json` 的 `env_nature`／`env_civ` 标 `status:'废止'`），
 *   页面**不再读**它们（`ui-api-mobile.ts:worldSelection()` 只读 `world_sync`）。
 * - 开关**有缺省档「是」**：这不是「两维的默认值」，是「同一天气之下」这条裁定的默认取向
 *   （同步＝是 ⇒ 天气＝用户所在地的实时天气）；用户可改「否」⇒ 种子＋马尔可夫链。
 */

import {
  INIT_STEP_LABELS,
  WORLD_SECTION_MARKER,
  WORLD_SHAPE_RETIRED_STATUS,
  initStepMarker,
} from '../core/compile/world.js';

/** 〔R77〕建档页那个开关的 id／name（页面与判据共用这一处字面）。 */
export const WORLD_SYNC_FIELD = 'world_sync';
/** 〔R77〕开关的取值（`是`／`否` 两个 value；`是` 为缺省档）。 */
export const WORLD_SYNC_VALUES = ['yes', 'no'] as const;
/** 〔R77〕世界区「两维已废止」的机读标记（页面不再是两维必选门，判据据此核「下拉确实没了」）。 */
export const WORLD_RETIRED_MARKER = 'data-dsh-world-shape-retired="1"';

/**
 * **世界·场景（S1b）** 的表单片段 —— **两页共用**（手机页与 PC 壳都插这一段）。
 *
 * 〔R77〕只留「与现实同步 是／否」：选了「是」⇒ 位置＝用户所在地、天气＝当地实时天气；
 * 选了「否」⇒ **不报地名**，天气＝种子＋马尔可夫链（相邻时段有延续性）。
 */
export function worldSectionHtml(
  options: { readonly sync?: boolean; readonly idPrefix?: string } = {},
): string {
  const sync = options.sync ?? true;
  const prefix = options.idPrefix ?? '';
  const radio = (value: (typeof WORLD_SYNC_VALUES)[number], label: string, checked: boolean): string =>
    `<label><input type="radio" id="${prefix}${WORLD_SYNC_FIELD}_${value}" name="${WORLD_SYNC_FIELD}" value="${value}"${checked ? ' checked' : ''}>${label}</label>`;
  return [
    `<fieldset ${WORLD_SECTION_MARKER} ${WORLD_RETIRED_MARKER}>`,
    '<legend>世界·场景（S1b）—— <strong>与现实同步</strong>（自然／人文两维已废止）</legend>',
    radio('yes', '是：位置＝你所在地；天气＝当地实时天气；时段＝现实时段', sync),
    radio('no', '否：不报地名；天气＝种子＋马尔可夫链；时段＝现实时段', !sync),
    `<p class="hint">时段永远跟现实走。选「否」时不会出现任何地名（不虚构位置）；自然／人文两维已按所有者裁定废止（状态：${WORLD_SHAPE_RETIRED_STATUS}），数据键位保留、页面不再读。</p>`,
    '</fieldset>',
  ].join('\n');
}

/** **初始化四步**的标题行（**照抄 C7 冻结文本**：写档案 → 编译 → 看雷达图 → 同意／重来）。 */
export function initStepHeading(step: 1 | 2 | 3 | 4, extra = ''): string {
  const ordinal = ['①', '②', '③', '④'][step - 1] ?? '';
  return `<h3 ${initStepMarker(step)}>${ordinal} ${INIT_STEP_LABELS[step - 1] ?? ''}${extra === '' ? '' : `（${extra}）`}</h3>`;
}
