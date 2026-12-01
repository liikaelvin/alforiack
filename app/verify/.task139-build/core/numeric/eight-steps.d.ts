/**
 * core/numeric/eight-steps.ts —— **八步更新式**(附录 §1;一个时间步长)
 *
 * 出处:`team/spec-stage3-appendix.md` §1(源 `派生量与动力学` §九 L703–745)。
 * 八步的**输入 → 输出**、**执行侧([模型]/[代码])**与**必须满足什么**都逐条载明;
 * 原文明写「每一格都已经有归属,没有空格」。
 *
 * ## 本文件的落位方式(按可判定性分三档)
 * 1. **式子已载、本文件直接实现**:第 4 步(VAD → 净值/矛盾度/唤醒)、
 *    第 6 步的三项派生、第 7 步的合成钳制;
 * 2. **执行侧＝[模型]**:第 1 步(评价六维)、第 8 步(表达 → 注入 → 输出)
 *    —— **必须由模型实现**,未注入 ⇒ `undetermined`;
 * 3. **[代码] 但内部公式未逐式转述**:第 2、3、5 步 —— 由调用方注入实现,未注入 ⇒ `undetermined`
 *    (**不自造公式**)。
 */
import type { Resolved } from '../../types/numeric.js';
/** 执行侧(原文标注)。 */
export type StepSide = '模型' | '代码';
/** 一步的规格(逐字对附录 §1 的表)。 */
export interface StepSpec {
    readonly id: number;
    readonly side: StepSide;
    readonly headline: string;
    readonly inputs: readonly string[];
    readonly outputs: readonly string[];
    readonly requirement: string;
}
/** 八步规格(附录 §1 的表)。 */
export declare const EIGHT_STEPS: readonly StepSpec[];
/** 一步的实现:吃整份状态,返回该步产出。 */
export type StepImplementation = (state: Readonly<Record<string, unknown>>) => Resolved<unknown> | Promise<Resolved<unknown>>;
/** 八步运行的轨迹。 */
export interface StepTrace {
    readonly id: number;
    readonly side: StepSide;
    readonly status: 'resolved' | 'undetermined';
    readonly digest: string;
}
export interface EightStepResult {
    readonly order: readonly number[];
    readonly trace: readonly StepTrace[];
    readonly values: Readonly<Record<string, unknown>>;
}
/**
 * 跑一个时间步的八步。
 * ★ **纯确定性**:按 1→8 顺序执行;每步产出做指纹(便于「同输入重跑逐位相同」)。
 * ★ **[模型] 步未注入 ⇒ `undetermined`**(阶段 6 才接线真模型)。
 */
export declare function runEightSteps(state: Readonly<Record<string, unknown>>, injected?: Readonly<Record<number, StepImplementation>>): Promise<EightStepResult>;
