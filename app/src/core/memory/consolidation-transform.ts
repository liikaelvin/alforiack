/**
 * core/memory/consolidation-transform.ts —— **§6.1 巩固不是「保存」，是转化（短期 → 长期）**（资产 `记忆系统.md` L356–L360）
 *
 * ## 出处（原样句）
 * L358「## 6.1 巩固不是"保存",是转化」；L360「**从短期到长期的转化过程。**」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "转化|从短期到长期" app/src/core/memory` ⇒ **0 命中**（`复制` 只出现在 `consolidation-level.ts` 的注释里）⇒
 * 巩固可以被实现成「把短期条目原样抄一份进长期」（保存＝复制）而**代码不报错**。
 * 现在函数**只判**——不写库、不改条目 ⇒ **不是写入口**。
 *
 * ## 数值纪律（R9）
 * 本文件**不含数值常量**；资产只说「转化」这件事，时长／次数／阈值**文档未载 ⇒ 一律不代拟**。
 * ⚠️「同一条目不算转化」这一判据＝**我方推演**（依据 L358「不是保存」的字面），非所有者原话。
 */

/** L358 原样句（巩固不是保存，是转化）。 */
export const CONSOLIDATION_IS_TRANSFORM = '巩固不是"保存",是转化';
/** L360 原样句（方向：短期 → 长期）。 */
export const CONSOLIDATION_DIRECTION = '从短期到长期的转化过程';
/** 资产只认的巩固方式（L358 的「转化」）。 */
export const CONSOLIDATION_MODE = '转化';

/** 一次巩固申报：`from`／`to`＝转化前后形态，`mode`＝巩固方式。 */
export interface ConsolidationTransformSpec { readonly from: string; readonly to: string; readonly mode: string }

/**
 * 核对「巩固＝转化，不是保存」（**只判，不写**）。
 * - `mode !== '转化'`（含「保存」「复制」）⇒ **抛错**（L358）；
 * - `from`／`to` 空 ⇒ **抛错**（两端缺一即无转化，L360）；
 * - `from === to`（原样留存）⇒ **抛错**（同形＝保存，不是转化）。
 */
export function requireConsolidationTransform(spec: ConsolidationTransformSpec): string {
  if (spec.mode !== CONSOLIDATION_MODE) {
    throw new Error(`${CONSOLIDATION_IS_TRANSFORM}(L358):巩固的方式是「转化」,收到 ${JSON.stringify(spec.mode)}(保存/复制＝没转化)`);
  }
  for (const [name, value] of [['from', spec.from], ['to', spec.to]] as const) {
    if (typeof value !== 'string' || value.trim() === '') throw new Error(`巩固转化的 ${name} 端不得为空(L360:两端缺一即无转化)`);
  }
  if (spec.from === spec.to) throw new Error(`${CONSOLIDATION_DIRECTION}(L360):转化前后同形(${JSON.stringify(spec.from)})＝保存,不是转化`);
  return CONSOLIDATION_DIRECTION;
}
