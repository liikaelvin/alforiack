/**
 * core/numeric/regression.ts —— **感情回归**
 *
 * 出处:`team/spec-stage3.md` §3 第 4 项 —— **式子已载**:
 * `回归 = (基础值 − 当前值) × 回归系数`;而**回归系数 #30 数值未定**。
 *
 * 逐 tick 迭代:`x_{n+1} = x_n + (base − x_n)·k`
 * 同一式的闭式解:`x_n = base + (x_0 − base)·(1 − k)^n`(参考解,满足 OBS-008)。
 */
import { requireNumber, resolved, undeterminedWithReason } from './undetermined.js';
/** 逐 tick 迭代(含初值,长度 `ticks + 1`)。 */
export function regressionIterate(start, base, coefficient, ticks) {
    const series = [start];
    let current = start;
    for (let i = 0; i < ticks; i += 1) {
        current += (base - current) * coefficient;
        series.push(current);
    }
    return series;
}
/** 同一式的闭式解(参考解)。 */
export function regressionClosedForm(start, base, coefficient, ticks) {
    const series = [];
    for (let n = 0; n <= ticks; n += 1) {
        series.push(base + (start - base) * (1 - coefficient) ** n);
    }
    return series;
}
/** 带未定检查的入口(系数没传 ⇒ `undetermined`)。 */
export function regressionCurve(inputs) {
    const coefficient = requireNumber(inputs.coefficient, 'aff.regression_coefficient');
    if (coefficient.status === 'undetermined') {
        return undeterminedWithReason(coefficient.reason);
    }
    return resolved(regressionIterate(inputs.start, inputs.base, coefficient.value, inputs.ticks));
}
/** 闭式解入口。 */
export function regressionCurveClosedForm(inputs) {
    const coefficient = requireNumber(inputs.coefficient, 'aff.regression_coefficient');
    if (coefficient.status === 'undetermined') {
        return undeterminedWithReason(coefficient.reason);
    }
    return resolved(regressionClosedForm(inputs.start, inputs.base, coefficient.value, inputs.ticks));
}
/** **整数 · 语义 A(每步截断)**:`x_{n+1} = x_n + ⌊(base − x_n)·p / D⌋`。 */
export function regressionIntegerIterate(start, base, numerator, denominator, ticks) {
    const series = [start];
    let current = start;
    for (let i = 0; i < ticks; i += 1) {
        current += ((base - current) * numerator) / denominator;
        series.push(current);
    }
    return series;
}
/** **整数 · 语义 B(只在读出时截断)**:`x_n = ⌊base + (x_0 − base)·(D − p)^n / D^n⌋`。 */
export function regressionIntegerClosedForm(start, base, numerator, denominator, ticks) {
    const series = [];
    for (let n = 0; n <= ticks; n += 1) {
        series.push(base + ((start - base) * (denominator - numerator) ** BigInt(n)) / denominator ** BigInt(n));
    }
    return series;
}
/**
 * **整数 · 精确有理**:逐 tick 迭代(分母按 `D^n` 递推)。
 * 递推:`A_{n+1} = A_n·D + (base·D^n − A_n)·p`,其中 `x_n = A_n / D^n`。
 */
export function regressionRationalIterate(start, base, numerator, denominator, ticks) {
    const series = [{ numerator: start, denominator: 1n }];
    let a = start;
    let d = 1n;
    for (let i = 0; i < ticks; i += 1) {
        a = a * denominator + (base * d - a) * numerator;
        d *= denominator;
        series.push({ numerator: a, denominator: d });
    }
    return series;
}
/** **整数 · 精确有理**的闭式解:`x_n = base + (x_0 − base)·(D − p)^n / D^n`。 */
export function regressionRationalClosedForm(start, base, numerator, denominator, ticks) {
    const series = [];
    for (let n = 0; n <= ticks; n += 1) {
        series.push({
            numerator: base * denominator ** BigInt(n) + (start - base) * (denominator - numerator) ** BigInt(n),
            denominator: denominator ** BigInt(n),
        });
    }
    return series;
}
