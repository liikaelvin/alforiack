/**
 * core/numeric/decay.ts —— **情绪衰减**(拉回十维静息值)
 *
 * 出处:`team/spec-stage3.md` §3 第 2 项(「形状已载;连续式 `d·r`」)、§2.1 ②
 * (连续式 `s·k·g(d) − d·r`;参考解＝**同一更新式的闭式解**)。
 *
 * ## 已载 / 未载
 * - **已载**:衰减的连续式含 `d·r` 这一项(拉回静息值);速率**按维度分组**;
 * - **未载**:① 速率的**具体值**;② 逐 tick 的**离散化写法**(乘法式还是指数式)
 *   ⇒ 两种都实现,由 `variant` 显式选择,**不自选一个当默认**。
 *
 * ★ 本文件的两个参考解都是**同一条更新式的闭式解**(满足 OBS-008:参考解不来自被测实现),
 *   **不是**另写一套机制。
 */
import { requireNumber, resolved, undeterminedWithReason } from './undetermined.js';
/** 单步因子:`multiplicative` ⇒ `1 − r`;`exponential` ⇒ `e^(−r)`。 */
export function stepFactor(rate, variant) {
    return variant === 'multiplicative' ? 1 - rate : Math.exp(-rate);
}
/**
 * **逐 tick 迭代**(spec §2.1 ①:曲线＝逐 tick 的取值序列)。
 * 返回长度 `ticks + 1`(含初值)。
 */
export function decayIterate(deviation, rate, ticks, variant) {
    const factor = stepFactor(rate, variant);
    const series = [deviation];
    let current = deviation;
    for (let i = 0; i < ticks; i += 1) {
        current *= factor;
        series.push(current);
    }
    return series;
}
/**
 * **同一更新式的闭式解**(参考解)。
 * `multiplicative`:`d_n = d_0·(1 − r)^n`;`exponential`:`d_n = d_0·e^(−r·n)`。
 */
export function decayClosedForm(deviation, rate, ticks, variant) {
    const series = [];
    for (let n = 0; n <= ticks; n += 1) {
        series.push(variant === 'multiplicative' ? deviation * (1 - rate) ** n : deviation * Math.exp(-rate * n));
    }
    return series;
}
/** 带未定检查的入口:速率没传 ⇒ `undetermined`(**不填默认值**)。 */
export function decayCurve(inputs) {
    const rate = requireNumber(inputs.rate, 'emo.decay_rate');
    if (rate.status === 'undetermined') {
        return undeterminedWithReason(rate.reason);
    }
    return resolved(decayIterate(inputs.deviation, rate.value, inputs.ticks, inputs.variant));
}
/** 闭式解入口(同一条未定检查)。 */
export function decayCurveClosedForm(inputs) {
    const rate = requireNumber(inputs.rate, 'emo.decay_rate');
    if (rate.status === 'undetermined') {
        return undeterminedWithReason(rate.reason);
    }
    return resolved(decayClosedForm(inputs.deviation, rate.value, inputs.ticks, inputs.variant));
}
/**
 * **整数实现 · 语义 A(每步截断)**:`x_{n+1} = ⌊x_n·(D − p) / D⌋`。
 * ⚠️ 每步截断与乘幂**不可交换** ⇒ 它在整数域上**没有**同式的闭式解(见回报的判定式缺口)。
 */
export function decayIntegerIterate(start, numerator, denominator, ticks) {
    const series = [start];
    let current = start;
    for (let i = 0; i < ticks; i += 1) {
        current = (current * (denominator - numerator)) / denominator;
        series.push(current);
    }
    return series;
}
/** **整数实现 · 语义 B(只在读出时截断)**:`x_n = ⌊x_0·(D − p)^n / D^n⌋`。 */
export function decayIntegerClosedForm(start, numerator, denominator, ticks) {
    const series = [];
    for (let n = 0; n <= ticks; n += 1) {
        series.push((start * (denominator - numerator) ** BigInt(n)) / denominator ** BigInt(n));
    }
    return series;
}
/** **整数 · 精确有理**:逐 tick 迭代(分子分母同步相乘)。 */
export function decayRationalIterate(start, numerator, denominator, ticks) {
    const series = [{ numerator: start, denominator: 1n }];
    let num = start;
    let den = 1n;
    for (let i = 0; i < ticks; i += 1) {
        num *= denominator - numerator;
        den *= denominator;
        series.push({ numerator: num, denominator: den });
    }
    return series;
}
/** **整数 · 精确有理**的闭式解:`x_n = x_0·(D − p)^n / D^n`(整数幂,精确)。 */
export function decayRationalClosedForm(start, numerator, denominator, ticks) {
    const series = [];
    for (let n = 0; n <= ticks; n += 1) {
        series.push({
            numerator: start * (denominator - numerator) ** BigInt(n),
            denominator: denominator ** BigInt(n),
        });
    }
    return series;
}
/**
 * 十维衰减的**按维度分组**入口:每个维度自己的速率(**未定**),缺一个则该维度未定。
 * 出处:spec §3 第 2 项「速率**不是一个** `r`」。
 */
export function decayDimensions(deviations, ratesByDimension, ticks, variant) {
    const out = {};
    for (const [dimension, deviation] of Object.entries(deviations)) {
        out[dimension] = decayCurve({ deviation, rate: ratesByDimension[dimension], ticks, variant });
    }
    return out;
}
