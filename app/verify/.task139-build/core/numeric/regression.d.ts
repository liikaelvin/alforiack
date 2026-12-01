/**
 * core/numeric/regression.ts —— **感情回归**
 *
 * 出处:`team/spec-stage3.md` §3 第 4 项 —— **式子已载**:
 * `回归 = (基础值 − 当前值) × 回归系数`;而**回归系数 #30 数值未定**。
 *
 * 逐 tick 迭代:`x_{n+1} = x_n + (base − x_n)·k`
 * 同一式的闭式解:`x_n = base + (x_0 − base)·(1 − k)^n`(参考解,满足 OBS-008)。
 */
import type { Resolved } from '../../types/numeric.js';
/** 一次回归曲线的输入。 */
export interface RegressionInputs {
    /** 当前值初值。 */
    readonly start: number;
    /** 基础值(该维的静息/锚点值;**不是**未定项,由调用方给)。 */
    readonly base: number;
    /** 回归系数 k(**未定输入**)。 */
    readonly coefficient: number | null | undefined;
    readonly ticks: number;
}
/** 逐 tick 迭代(含初值,长度 `ticks + 1`)。 */
export declare function regressionIterate(start: number, base: number, coefficient: number, ticks: number): readonly number[];
/** 同一式的闭式解(参考解)。 */
export declare function regressionClosedForm(start: number, base: number, coefficient: number, ticks: number): readonly number[];
/** 带未定检查的入口(系数没传 ⇒ `undetermined`)。 */
export declare function regressionCurve(inputs: RegressionInputs): Resolved<readonly number[]>;
/** 闭式解入口。 */
export declare function regressionCurveClosedForm(inputs: RegressionInputs): Resolved<readonly number[]>;
/** **整数 · 语义 A(每步截断)**:`x_{n+1} = x_n + ⌊(base − x_n)·p / D⌋`。 */
export declare function regressionIntegerIterate(start: bigint, base: bigint, numerator: bigint, denominator: bigint, ticks: number): readonly bigint[];
/** **整数 · 语义 B(只在读出时截断)**:`x_n = ⌊base + (x_0 − base)·(D − p)^n / D^n⌋`。 */
export declare function regressionIntegerClosedForm(start: bigint, base: bigint, numerator: bigint, denominator: bigint, ticks: number): readonly bigint[];
/** 有理数(精确、**不截断**)的分子/分母。 */
export interface RegressionRationalPair {
    readonly numerator: bigint;
    readonly denominator: bigint;
}
/**
 * **整数 · 精确有理**:逐 tick 迭代(分母按 `D^n` 递推)。
 * 递推:`A_{n+1} = A_n·D + (base·D^n − A_n)·p`,其中 `x_n = A_n / D^n`。
 */
export declare function regressionRationalIterate(start: bigint, base: bigint, numerator: bigint, denominator: bigint, ticks: number): readonly RegressionRationalPair[];
/** **整数 · 精确有理**的闭式解:`x_n = base + (x_0 − base)·(D − p)^n / D^n`。 */
export declare function regressionRationalClosedForm(start: bigint, base: bigint, numerator: bigint, denominator: bigint, ticks: number): readonly RegressionRationalPair[];
