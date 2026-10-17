/**
 * core/memory/growth-no-formula.ts —— **「越成形越难被改」不需要新机制：那是模型的判断，不是代码的公式**（资产 `记忆系统.md` L549–L560）
 * 出处（原样句）：L549「## 而"越成形越难被改"**不需要新机制**」；L551「**相悖的事冲击变大、回退程度也变大——这两件都是模型的判断,不是代码的公式。**」；
 * L555「| **冲击有多大** | 模型读**核心记忆**——它知道那些事定义了她 |」；L556「| **该不该回退** | 模型决定核心记忆的替换 |」；
 * L558「> ⚠️ **不要给这件事写一个"阈值随成长上升"的公式。**」；L559「> **那是把一个语义判断硬写成数值——而"给参数正当,给结论越界"。**」
 * 本条补什么：改前 `grep -rn -E "越成形|阈值随成长" app/src --include=*.ts` ⇒ **0 命中** ⇒ 把语义判断硬写成数值，**代码不报错**。
 * 现在两个函数都**只判**——不建表、不写状态、不参与任何数值计算 ⇒ **不是写入口**。
 * 数值纪律（R9）：本文件**不含数值常量**；「阈值随成长上升」的量值本就不该存在（L558 禁令），故只拒收、**不代拟系数**。
 */
/** L549 原样句。 */
export const GROWTH_NO_NEW_MECHANISM = '而"越成形越难被改"不需要新机制';
/** L551 原样句（两个判断归模型，不是代码公式）。 */
export const GROWTH_JUDGEMENT_NOT_FORMULA = '相悖的事冲击变大、回退程度也变大——这两件都是模型的判断,不是代码的公式';
/** L558 原样禁令。 */
export const GROWTH_NO_THRESHOLD_FORMULA = '不要给这件事写一个"阈值随成长上升"的公式';
/** L559 原样句（语义判断不许硬写成数值）。 */
export const SEMANTIC_JUDGEMENT_AS_NUMBER = '那是把一个语义判断硬写成数值——而"给参数正当,给结论越界"';
/** L553–L556 表的两行（`line` 只作出处标注）。 */
export const GROWTH_JUDGEMENTS = [
  { what: '冲击有多大', by: '模型', basis: '模型读核心记忆——它知道那些事定义了她', line: 555 },
  { what: '该不该回退', by: '模型', basis: '模型决定核心记忆的替换', line: 556 },
] as const;
/** 一次「阈值随成长上升」式的参数申报：`name`＝参数名，`drivenBy`＝它声称由什么驱动。 */
export interface GrowthFormulaSpec { readonly name: string; readonly drivenBy: string }
/** 一次「谁判断」的申报（L553–L556 只登记两件事）。 */
export interface GrowthJudgementSpec { readonly what: string; readonly by: string }
/**
 * 拒收「阈值随成长上升」的公式（L558）。`drivenBy === '成长值'` ⇒ **抛错**；`name` 空 ⇒ **抛错**。
 * **不是**数值计算：本函数不产出任何系数。
 */
export function requireNoGrowthThresholdFormula(spec: GrowthFormulaSpec): string {
  if (spec.drivenBy === '成长值') {
    throw new Error(`${GROWTH_NO_THRESHOLD_FORMULA}(L558):${SEMANTIC_JUDGEMENT_AS_NUMBER}(L559)——参数 ${JSON.stringify(spec.name)} 声称由成长值驱动`);
  }
  if (typeof spec.name !== 'string' || spec.name.trim() === '') {
    throw new Error('参数申报必须有名字(L558–L559):无名公式无处对账');
  }
  return GROWTH_NO_THRESHOLD_FORMULA;
}
/** 判断方必须是**模型**（L555／L556）。判断项不在两行之内 ⇒ **抛错**（不代拟第三件）。 */
export function requireModelJudgement(spec: GrowthJudgementSpec): string {
  if (spec.by !== '模型') {
    throw new Error(`${GROWTH_JUDGEMENT_NOT_FORMULA}(L551):「${spec.what}」的判方收到 ${JSON.stringify(spec.by)},不是「模型」`);
  }
  const row = GROWTH_JUDGEMENTS.find((judgement) => judgement.what === spec.what);
  if (row === undefined) {
    throw new Error(`L553–L556 只登记两件判断:${GROWTH_JUDGEMENTS.map((judgement) => judgement.what).join('／')};收到 ${JSON.stringify(spec.what)}`);
  }
  return row.basis;
}
