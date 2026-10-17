/**
 * core/compile/prototypes.ts —— **人格原型库(第四项)缺位标记**
 *
 * ## ⚠️ T1 / T2 **本轮未实现**(裁定 L-27)
 * **缺口 G-008:原型预设值与距离函数文档未载。**
 *
 * - T1(原型集合 `P`)与 T2(距离函数 `d`)的**前提**是人格原型库(第四项);
 *   该库在文档中明写**尚未存在**(出处:`档案编译规范` §5.2,经 `team/spec-stage2.md` §4、§6-2 转达)。
 * - 裁定 L-27:本轮**不做、不做验收** T1/T2;**不得用任何自编数值去凑**。
 * - ⇒ 本文件**只放标记与原因**,**不提供**任何原型集合、距离函数或占位数值 ——
 *   连「假形状」都不给,免得后续有人把它当真值接上。
 *
 * 本文件**没有任何可调用的实现**:没有函数、没有常量数值。
 */

/** 缺口编号(与台账/回报一致)。 */
export type PrototypeGapId = 'G-008';

/** 缺口 G-008 的显式标记:原型预设值与距离函数文档未载 ⇒ T1/T2 未实现。 */
export interface PrototypeGapMarker {
  readonly gap: PrototypeGapId;
  /** 未实现的原因(逐字与任务单一致)。 */
  readonly reason: string;
  /** 本轮是否做了 T1/T2。 */
  readonly implemented: false;
}

/** 唯一导出的标记对象:**只描述缺口,不含任何数值**。 */
export const PROTOTYPE_LIBRARY_GAP: PrototypeGapMarker = {
  gap: 'G-008',
  reason: '缺口 G-008:原型预设值与距离函数文档未载',
  implemented: false,
};
