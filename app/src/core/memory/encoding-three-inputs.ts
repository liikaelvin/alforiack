/**
 * core/memory/encoding-three-inputs.ts —— **§8.2 编码时的三个输入（三个数不是同义词）**（资产 `记忆系统.md` L454–L468）
 *
 * ## 出处（原样句）
 * L456「写入一条记忆时,系统手上有三个不同的数,**它们不是同义词**:」；
 * L460「| **情感强度** | 情绪指纹 | 这条痕迹**带多少电荷** |」；L461「| **重要性** `appr_importance` | 评价 | 这件事**对关系有多重** |」；
 * L462「| **注意力焦点** `cache_attention` | 缓存 | 她**此刻在意什么** |」；
 * L468「> 三个合起来,记忆才像**一个人的**记忆,而不是一台录音机。」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn "注意力焦点|不是同义词|录音机" app/src/core/memory` ⇒ **0 命中**
 *   （`initial-activation.ts`／`write-pipeline.ts` 里 `cache_attention` 只作为**算式的一项**出现，
 *    「三个输入各自决定什么」与「不是同义词」这层**没有任何登记**）
 *   ⇒ 实现可以把「注意力焦点」当成「重要性」的别名（或反过来），**代码不报错**：
 *    三个数就被并成两个，L464–L466 那三段递进也无处可查。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：`454/456/460–462/468` 只是资产行号；
 *   三个输入的**取值区间与权重文档未载于此节** ⇒ 一律不取、不拟默认值。
 */

/** L460–L462 原样：三行（`line` 只作出处标注；`alias` 是资产给的字段名，`decides` 照抄）。 */
export const ENCODING_INPUTS = [
  { input: '情感强度', from: '情绪指纹', decides: '这条痕迹带多少电荷', line: 460 },
  { input: '重要性', alias: 'appr_importance', from: '评价', decides: '这件事对关系有多重', line: 461 },
  { input: '注意力焦点', alias: 'cache_attention', from: '缓存', decides: '她此刻在意什么', line: 462 },
] as const;

/** L456 原样：三个不同的数，不是同义词。 */
export const ENCODING_INPUTS_NOT_SYNONYMS = '写入一条记忆时,系统手上有三个不同的数,它们不是同义词';

/** L468 原样：三者合起来才像一个人的记忆。 */
export const ENCODING_INPUTS_TOGETHER = '三个合起来,记忆才像一个人的记忆,而不是一台录音机';

/** 一次编码输入申报：`input`＝申报的输入名，`aliasOf`＝（若有）被申报成它别名的那一项。 */
export interface EncodingInputSpec { readonly input: string; readonly aliasOf?: string }

/**
 * 编码输入申报的核对（L454–L468，**只判**）。
 * - 输入名不在 L460–L462 三行内（第四个输入／自造名）⇒ **抛错**；
 * - 把某一项申报成**另一项的别名**（`aliasOf` 在场）⇒ **抛错**（L456：它们不是同义词）。
 */
export function requireEncodingInput(spec: EncodingInputSpec): string {
  const row = ENCODING_INPUTS.find((item) => item.input === spec.input);
  if (row === undefined) {
    throw new Error(`编码时的输入只有三行(L460–L462:${ENCODING_INPUTS.map((item) => item.input).join('／')});收到 ${JSON.stringify(spec.input)}`);
  }
  if (spec.aliasOf !== undefined) {
    throw new Error(`${ENCODING_INPUTS_NOT_SYNONYMS}(L456):${spec.input} 不是 ${JSON.stringify(spec.aliasOf)} 的别名`);
  }
  return row.from;
}
