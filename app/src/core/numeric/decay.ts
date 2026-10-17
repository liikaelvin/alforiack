/**
 * core/numeric/decay.ts —— **情绪衰减**(拉回十维静息值)
 *
 * 出处:`team/spec-stage3.md` §3 第 2 项(「形状已载;连续式 `d·r`」)、§2.1 ②
 * (连续式 `s·k·g(d) − d·r`;参考解＝**同一更新式的闭式解**)。
 *
 * ## 已载 / 未载
 * - **已载**:衰减的连续式含 `d·r` 这一项(拉回静息值);速率**按维度分组**;
 * - **未载**:① 速率的**具体值**;② 离散步的**离散化写法**(乘法式还是指数式)
 *   ⇒ 两种都实现,由 `variant` 显式选择,**不自选一个当默认**。
 *
 * ## 原为 tick、现为事件驱动（2026-10-15 所有者裁定）
 * 旧口径:入参叫 `ticks`(tick 数)—— tick 这一档刻度**已删**(`app/reports/rebuild-blueprint.md` §5 第 2 条)。
 * ⇒ 本文件把**标识符**改名为 `steps`(离散步数),**数值语义一字未动**:
 *   把「步」改写成「按 `Δt` 连续退」（蓝图 §3 第 3 条）需要**速率 ↔ 真实时间的换算依据**,
 *   而该依据在本批**未取得**（速率本身仍是未定输入 `emo.decay_rate`）⇒ **不自行换算、不填数**,
 *   该改写列入报告的待裁项。
 *
 * ★ 本文件的两个参考解都是**同一条更新式的闭式解**(满足 OBS-008:参考解不来自被测实现),
 *   **不是**另写一套机制。
 */

import { requireNumber, resolved, undetermined, undeterminedBecause, undeterminedWithReason } from './undetermined.js';
import type { DiscretizationVariant, Resolved } from '../../types/numeric.js';

/** 一次衰减曲线的输入。 */
export interface DecayInputs {
  /** 初值偏移 `d = 当前值 − 静息值`。 */
  readonly deviation: number;
  /** 速率 `r`(**未定输入**:必须由调用方传入)。 */
  readonly rate: number | null | undefined;
  /** 离散步数(原为 `ticks`;tick 已删 ⇒ 事件驱动改名,2026-10-15 所有者裁定)。 */
  readonly steps: number;
  /** 离散化写法(未载 ⇒ 必须显式选)。 */
  readonly variant: DiscretizationVariant;
}

/** 单步因子:`multiplicative` ⇒ `1 − r`;`exponential` ⇒ `e^(−r)`。 */
export function stepFactor(rate: number, variant: DiscretizationVariant): number {
  return variant === 'multiplicative' ? 1 - rate : Math.exp(-rate);
}

/**
 * **逐步 迭代**(spec §2.1 ①:曲线＝逐步 的取值序列)。
 * 返回长度 `steps + 1`(含初值)。
 */
export function decayIterate(deviation: number, rate: number, steps: number, variant: DiscretizationVariant): readonly number[] {
  const factor = stepFactor(rate, variant);
  const series: number[] = [deviation];
  let current = deviation;
  for (let i = 0; i < steps; i += 1) {
    current *= factor;
    series.push(current);
  }
  return series;
}

/**
 * **同一更新式的闭式解**(参考解)。
 * `multiplicative`:`d_n = d_0·(1 − r)^n`;`exponential`:`d_n = d_0·e^(−r·n)`。
 */
export function decayClosedForm(deviation: number, rate: number, steps: number, variant: DiscretizationVariant): readonly number[] {
  const series: number[] = [];
  for (let n = 0; n <= steps; n += 1) {
    series.push(
      variant === 'multiplicative' ? deviation * (1 - rate) ** n : deviation * Math.exp(-rate * n),
    );
  }
  return series;
}

/** 带未定检查的入口:速率没传 ⇒ `undetermined`(**不填默认值**)。 */
export function decayCurve(inputs: DecayInputs): Resolved<readonly number[]> {
  const rate = requireNumber(inputs.rate, 'emo.decay_rate');
  if (rate.status === 'undetermined') {
    return undeterminedWithReason<readonly number[]>(rate.reason);
  }
  return resolved(decayIterate(inputs.deviation, rate.value, inputs.steps, inputs.variant));
}

/** 闭式解入口(同一条未定检查)。 */
export function decayCurveClosedForm(inputs: DecayInputs): Resolved<readonly number[]> {
  const rate = requireNumber(inputs.rate, 'emo.decay_rate');
  if (rate.status === 'undetermined') {
    return undeterminedWithReason<readonly number[]>(rate.reason);
  }
  return resolved(decayClosedForm(inputs.deviation, rate.value, inputs.steps, inputs.variant));
}

/**
 * **整数实现 · 语义 A(每步截断)**:`x_{n+1} = ⌊x_n·(D − p) / D⌋`。
 * ⚠️ 每步截断与乘幂**不可交换** ⇒ 它在整数域上**没有**同式的闭式解(见回报的判定式缺口)。
 */
export function decayIntegerIterate(start: bigint, numerator: bigint, denominator: bigint, steps: number): readonly bigint[] {
  const series: bigint[] = [start];
  let current = start;
  for (let i = 0; i < steps; i += 1) {
    current = (current * (denominator - numerator)) / denominator;
    series.push(current);
  }
  return series;
}

/** **整数实现 · 语义 B(只在读出时截断)**:`x_n = ⌊x_0·(D − p)^n / D^n⌋`。 */
export function decayIntegerClosedForm(start: bigint, numerator: bigint, denominator: bigint, steps: number): readonly bigint[] {
  const series: bigint[] = [];
  for (let n = 0; n <= steps; n += 1) {
    series.push((start * (denominator - numerator) ** BigInt(n)) / denominator ** BigInt(n));
  }
  return series;
}

/** 有理数(精确、**不截断**)的分子/分母。 */
export interface RationalPair {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

/** **整数 · 精确有理**:逐步 迭代(分子分母同步相乘)。 */
export function decayRationalIterate(start: bigint, numerator: bigint, denominator: bigint, steps: number): readonly RationalPair[] {
  const series: RationalPair[] = [{ numerator: start, denominator: 1n }];
  let num = start;
  let den = 1n;
  for (let i = 0; i < steps; i += 1) {
    num *= denominator - numerator;
    den *= denominator;
    series.push({ numerator: num, denominator: den });
  }
  return series;
}

/** **整数 · 精确有理**的闭式解:`x_n = x_0·(D − p)^n / D^n`(整数幂,精确)。 */
export function decayRationalClosedForm(start: bigint, numerator: bigint, denominator: bigint, steps: number): readonly RationalPair[] {
  const series: RationalPair[] = [];
  for (let n = 0; n <= steps; n += 1) {
    series.push({
      numerator: start * (denominator - numerator) ** BigInt(n),
      denominator: denominator ** BigInt(n),
    });
  }
  return series;
}

/**
 * **实际衰减率的四因子合式**——`衰减速率 = r_基础(分维) × 非对称性(感情基础值) × m(焦虑) × m(世界)`
 * (**逐式已载**:`感情更新机制.md` **L905**;`参数清单` L791–797 同式)。
 *
 * ⚠️ 本函数**只做四个因子相乘**,四个因子**全部由调用方给**:
 * - `baseRate`＝该维基础速率(`emo.decay_rate.<dim>`);
 * - `asymmetry`＝非对称性(`core/numeric/structure.ts` 的 `asymmetryMultiplier`);
 * - `anxietyMultiplier`＝`m(焦虑)`(`mod_anx_on_decay_*` 的取值,属定值/入参);
 * - `worldMultiplier`＝`m(世界)`(`mod_world_on_decay` 的取值,属定值/入参)。
 *
 * 缺任一因子 ⇒ `undetermined`(**不补 1、不补默认值**——补 1 等于伪造「该因子不存在」)。
 * 本函数**不改动**上述任何数值;`m(·)` 的形状由调用方决定,本函数只执行文档写明的乘法。
 */
export interface ModulatedDecayRateInputs {
  /** `r_基础`(该维基础衰减速率;**未定输入**)。 */
  readonly baseRate: number | null | undefined;
  /** 非对称性倍率(`f(感情基础值)`;**未定输入**)。 */
  readonly asymmetry: number | null | undefined;
  /** `m(焦虑)`(焦虑对衰减的倍率;**未定输入**)。 */
  readonly anxietyMultiplier: number | null | undefined;
  /** `m(世界)`(世界对衰减的倍率;**未定输入**)。 */
  readonly worldMultiplier: number | null | undefined;
}

/** 有限数 ⇒ 原样;缺值/非有限 ⇒ `null`。 */
function finiteOrNull(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** 四因子相乘(缺任一 ⇒ `undetermined`);见 `ModulatedDecayRateInputs` 的出处。 */
export function modulatedDecayRate(inputs: ModulatedDecayRateInputs): Resolved<number> {
  const baseRate = finiteOrNull(inputs.baseRate);
  const asymmetry = finiteOrNull(inputs.asymmetry);
  const anxietyMultiplier = finiteOrNull(inputs.anxietyMultiplier);
  const worldMultiplier = finiteOrNull(inputs.worldMultiplier);
  if (baseRate === null) return undetermined<number>('emo.decay_rate');
  if (asymmetry === null) {
    return undeterminedBecause<number>('衰减合式缺「非对称性 = f(感情基础值)」因子(`派生量与动力学` L483／`structure.asymmetryMultiplier`)⇒ 由调用方给,本函数不补 1');
  }
  if (anxietyMultiplier === null) {
    return undeterminedBecause<number>('衰减合式缺 `m(焦虑)` 因子(`感情更新机制` L905;区间登记见 `param-ranges-derived` 的 `mod_anx_on_decay_multiplicative`)⇒ 由调用方给,本函数不补 1');
  }
  if (worldMultiplier === null) {
    return undeterminedBecause<number>('衰减合式缺 `m(世界)` 因子(`感情更新机制` L905;区间登记见 `param-ranges-derived` 的 `mod_world_on_decay`)⇒ 由调用方给,本函数不补 1');
  }
  return resolved(baseRate * asymmetry * anxietyMultiplier * worldMultiplier);
}

/**
 * 十维衰减的**按维度分组**入口:每个维度自己的速率(**未定**),缺一个则该维度未定。
 * 出处:spec §3 第 2 项「速率**不是一个** `r`」。
 */
export function decayDimensions(
  deviations: Readonly<Record<string, number>>,
  ratesByDimension: Readonly<Record<string, number | null | undefined>>,
  steps: number,
  variant: DiscretizationVariant,
): Readonly<Record<string, Resolved<readonly number[]>>> {
  const out: Record<string, Resolved<readonly number[]>> = {};
  for (const [dimension, deviation] of Object.entries(deviations)) {
    out[dimension] = decayCurve({ deviation, rate: ratesByDimension[dimension], steps, variant });
  }
  return out;
}

/**
 * **从历史序列反推衰减速率／时间常数**——`参数清单.md` **L943**「**衰减速率 = 1 − lag-1 自回归系数**」
 * ＋ L961 的来源表(一:Kuppens 等 2010「情绪惯性 = lag-1 自回归系数 = 1 − 衰减速率」;
 * 二:Oravecz 等 2011 的 OU 建模)＋ L967–970 的离散形式:
 * 「自回归系数 = exp(−Δt / τ)」「**时间常数 τ = −Δt / ln(自回归系数)**」。
 *
 * ## 本条补的是什么(C 类·不必新取值)
 * 改前:`param-ranges-derived.ts` L73–74 只在 `basisRef` 里**引文**(「参数清单 L943…」)＋
 * L62 记 `τ = −Δt/ln(ρ)`,**全库没有反推 `r` 的函数**(`grep -rn -E "自回归|autoregress|lag1" app/src/`
 * 仅命中那两处注释/引文)⇒ 资产给的反推路径在代码里没有落点。
 *
 * ## 数值纪律(本函数**不发明任何数**)
 * - **一切输入由调用方给**:历史序列 `samples`(逐维情绪十维时间序列即可,L948「现有的情绪十维时间序列即可」)
 *   与**采样间隔** `deltaSeconds`(等间隔 Δt);
 * - 「拟合 lag-1 自回归」在本文件落地为**最小二乘估计** `φ = cov(x_t, x_{t+1}) / var(x_t)`
 *   (含截距项 ⇒ 吸收 OU 的 home base;**不预设基线值**:L952 明写 baseline 由 OU 的 home base 给出、
 *   与 #7 静息值**互相对账**,本函数**不代裁**那条对账);
 * - 判定线**只有一条、且是数学约束**:`φ <= 0` ⇒ 无衰减(序列不动或反向)⇒ `undetermined`;
 *   `φ > 1` ⇒ 序列发散,**不是** OU 的可采样本 ⇒ 抛错;
 * - 样本 **< 3** ⇒ `undetermined`(两点的「拟合」是**恒等**,不含信息)。
 */
export interface AutoregressionInputs {
  /** 该维的历史序列(按时间升序;等间隔,间隔＝`deltaSeconds`)。 */
  readonly samples: readonly number[];
  /** 相邻两个采样点之间的客观时长 Δt(秒)。 */
  readonly deltaSeconds: number;
}

/** 反推结果:`r` 是**每个采样间隔回落的比例**,`tauSeconds` 是时间常数(秒)。 */
export interface DerivedDecayRate {
  /** `r = 1 − φ`(L943)。 */
  readonly rate: number;
  /** lag-1 自回归系数 `φ`(＝`exp(−Δt/τ)` 的离散映射量)。 */
  readonly autoregression: number;
  /** `τ = −Δt / ln(φ)`(L970)。 */
  readonly tauSeconds: number;
}

export function deriveDecayRateFromSeries(inputs: AutoregressionInputs): Resolved<DerivedDecayRate> {
  const delta = requireNumber(inputs.deltaSeconds, 'emo.autoregression_delta_seconds');
  if (delta.status === 'undetermined') return delta;
  if (!(delta.value > 0)) {
    throw new Error(`采样间隔 Δt 必须为正(τ = −Δt/ln(φ) 以等间隔采样为前提),收到 ${String(delta.value)}s`);
  }
  const series = inputs.samples.filter((value) => Number.isFinite(value));
  if (series.length !== inputs.samples.length) {
    throw new Error('历史序列含非有限数(不许静默丢弃或补值)—— 请先把序列清干净');
  }
  if (series.length < 3) {
    return {
      status: 'undetermined',
      reason: `lag-1 自回归需要至少 3 个采样点(收到 ${String(series.length)};两点的「拟合」是恒等,不含信息)⇒ 本函数不补齐、不外推`,
    };
  }
  const lagged = series.slice(0, -1);
  const ahead = series.slice(1);
  const count = lagged.length;
  let sumX = 0;
  let sumY = 0;
  for (let index = 0; index < count; index += 1) {
    sumX += lagged[index];
    sumY += ahead[index];
  }
  const meanX = sumX / count;
  const meanY = sumY / count;
  let cov = 0;
  let varX = 0;
  for (let index = 0; index < count; index += 1) {
    cov += (lagged[index] - meanX) * (ahead[index] - meanY);
    varX += (lagged[index] - meanX) ** 2;
  }
  if (!(varX > 0)) {
    return {
      status: 'undetermined',
      reason: '该维历史序列的方差为 0(序列恒定 ⇒ 自回归系数无从估计)⇒ 本函数不按 τ→∞ 或 r=0 填数',
    };
  }
  const autoregression = cov / varX;
  if (autoregression > 1) {
    throw new Error(`lag-1 自回归系数 φ=${String(autoregression)} > 1 ⇒ 历史序列发散,不是 OU/衰减过程的样本(口径:参数清单 L943/L967–970)`);
  }
  if (!(autoregression > 0)) {
    return {
      status: 'undetermined',
      reason: `lag-1 自回归系数 φ=${String(autoregression)} ≤ 0 ⇒ 该维历史里没有衰减(不动或反向)⇒ 时间常数 τ 不存在(本函数不填无穷、不填 0)`,
    };
  }
  const lnPhi = Math.log(autoregression);
  if (!(lnPhi < 0)) {
    return {
      status: 'undetermined',
      reason: `ln(φ)=0(φ=1 表示每个采样间隔回落 0 比例)⇒ τ 为无穷 ⇒ 本函数不填无穷大`,
    };
  }
  return { status: 'resolved', value: { rate: 1 - autoregression, autoregression, tauSeconds: -delta.value / lnPhi } };
}
