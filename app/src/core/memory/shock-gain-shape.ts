/**
 * core/memory/shock-gain-shape.ts —— **「冲击」的形状＝一个增益函数**（资产 `记忆系统.md` **L50–59**，§〇·五）
 *
 * ## 出处（原样句）
 * - L54「| 一个**事件触发器**(某维 ≥ θ 就记一条) | **一个增益函数**(非单调,有上限) |」
 * - L55「| 由**负性维度**定义 | **`emo_arousal` 为主**;负性效价做**修正项** |」
 * - L58「**唤起增强是**自动的**、分心任务下仍在;效价增强依赖受控编码、一分心就消失。**」
 * - L59「**所以把"冲击"完全压在负性维度上,会丢掉最稳的那条机制。**」
 * - 判定出处：本节**未登记**在 `design-code-pending-master.md`／`design-code-memory.md`；
 *   本单先查后写：`grep -rn "共同上游|编码后|损害" app/src` ⇒ **0 命中**（`emo_arousal` 只在
 *   `core/numeric/vad.ts` 作情绪侧量，**未**接到记忆写入的增益上）。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：L54 明写增益函数「**有上限**」而**上限值文档未载** ⇒
 * 由**调用方**传 `cap`；缺 ⇒ 抛错（不代拟、也不许当作「无上限」）。
 */

/** 形状声明（L52–54 的「改」栏原样）。 */
export const SHOCK_SHAPE_NOTE =
  '「冲击」＝一个增益函数(非单调,有上限),不是「某维 ≥ θ 就记一条」的事件触发器(L54)';

/** 主项（L55「**`emo_arousal`** 为主」）── 不许把负性维度当主项（L59）。 */
export const SHOCK_PRIMARY_TERM = 'emo_arousal';
/** 修正项（L55「负性效价做**修正项**」）。 */
export const SHOCK_CORRECTION_TERM = '负性效价';

/**
 * 判据：冲击的两个项必须**主辅分明**——主项＝`emo_arousal`、负性效价只做修正项。
 * 主项换成负性维度（或任一栏缺席）⇒ **抛错**（L55／L59）。
 */
export function requireShockTerms(input: {
  readonly primary?: string;
  readonly correction?: string;
}): { readonly primary: string; readonly correction: string } {
  if (input.primary !== SHOCK_PRIMARY_TERM) {
    throw new Error(`${SHOCK_SHAPE_NOTE};主项必须是 ${SHOCK_PRIMARY_TERM}(L55),收到 ${JSON.stringify(input.primary)}`);
  }
  if (input.correction !== SHOCK_CORRECTION_TERM) {
    throw new Error(`负性效价只做**修正项**(L55),不许当主项或省略;收到 ${JSON.stringify(input.correction)}`);
  }
  return { primary: input.primary, correction: input.correction };
}

/** 判据：L54「有上限」——`cap` 必须由调用方给出有限数；缺／非有限 ⇒ **抛错**（上限值文档未载）。 */
export function requireGainCap(cap?: number): number {
  if (typeof cap !== 'number' || !Number.isFinite(cap)) {
    throw new Error('L54 明写增益函数「有上限」;上限数值文档未载 ⇒ 由调用方给,不许代拟、不许当作无上限');
  }
  return cap;
}
