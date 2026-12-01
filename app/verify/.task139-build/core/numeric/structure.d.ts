/**
 * core/numeric/structure.ts —— **派生三项的结构**(附录 §5 / §6 / §7)
 *
 * 出处:`team/spec-stage3-appendix.md`
 * - §5 **关系阶段分区**(源 `派生量与动力学` §4.2–4.3 L285–313;`参数清单` #41/#42);
 * - §6 **非对称性倍率函数**(源 `参数清单` #44 L237／L772–889;`人格原型库` L544);
 * - §7 **ASEM 矩阵形状**(源 `参数清单` §六 L982–987／#82 L378／L1017–1036)。
 *
 * 三项在附录 §1 第 6 步里**都是派生量**,**不得**当成可自由填的独立参数(#44 已降为派生量)。
 */
import type { Resolved } from '../../types/numeric.js';
/** 四个阶段(按跃迁顺序:主仆 → 友达以上 → 恋人未满 → 家人)。 */
export declare const STAGE_NAMES: readonly string[];
/** 三次跃迁各自跨的轴(附录 §5 第 1 条)。 */
export declare const STAGE_AXES: readonly string[];
/**
 * 判定:**当前分区 + 到达过(棘轮)**。
 * ⇒ `stage = 1 + 已越过的轴数`,且**只记最高到达过**(单调不减)。
 * ⚠️ 附录只写「三次跃迁跨三根轴」与「当前分区＋到达过」;
 *   **轴之间是否可乱序越过、以及每轴的具体判据**,文档未载 ⇒ 记为待裁(见回报)。
 */
export declare function stageFromAxes(axes: Readonly<Record<string, number>>, boundaries: Readonly<Record<string, number | null | undefined>> | null | undefined): Resolved<number>;
/** 棘轮:**只记最高到达过**。 */
export declare function ratchetStage(previousStage: number, currentStage: number): number;
/**
 * 附录 §5 第 3 条:**唯一可精确判定的阶段** ——
 * 家人阶段 ⇔ **关系信号的模糊不再推高依恋焦虑**。
 */
export declare function isFamilyByAmbiguity(anxietyResponseToAmbiguity: number): boolean;
/** 实证锚点(附录 §6 第 2 条:1.1 – 2.2,远不到一个量级)。 */
export declare const ASYMMETRY_ANCHOR: readonly [number, number];
/**
 * `非对称性 = f(感情基础值)`:按已批准的**端点 + 线性内插**,
 * 在归一化基线 `baseline01 ∈ [0,1]` 上取值(端点即锚点,结果**必然有界**于 [1.1, 2.2])。
 * ⚠️ **输入是六维里的哪几个 / 符号翻转还是连续 / 倍率上下界** —— 附录 §6 第 4 条列**三处缺口**,待裁;
 *   本函数只保证「有界 + 线性内插」这两条已载事实。
 */
export declare function asymmetryMultiplier(baseline01: number): Resolved<number>;
/** ASEM 形状:「事件类别 × 情绪维度」的权重矩阵。 */
export interface AsemShape {
    /** 事件类别数(每类一个对角块)。 */
    readonly eventClasses: number;
    /** 情绪维度数。 */
    readonly emotionDimensions: number;
    /** 两个事件类别对应的两个**对角块**必须是方阵、且强。 */
    readonly diagonalBlocks: readonly (readonly (readonly number[])[])[];
    /** 两个**交叉块**(可替代性):**必须趋零**。 */
    readonly crossBlocks: readonly (readonly (readonly number[])[])[];
}
/**
 * 形状与尺度约束自检(附录 §7 第 3 条:两类事件**不能互相替代** ⇒
 * **两个对角块必须强、两个交叉块必须趋零**)。
 *
 * 这里只做**机检**:给出矩阵与"强/≈0"的判定阈值由调用方传入(**阈值文档未载**)。
 */
export declare function checkAsemShape(shape: AsemShape, thresholds: {
    readonly strong: number;
    readonly nearZero: number;
} | null | undefined): Resolved<readonly string[]>;
