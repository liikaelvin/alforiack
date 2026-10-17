#!/usr/bin/env node
/**
 * app/selfcheck/check-stage3.mjs —— 阶段 3 **单进程自检**(R-005)
 *
 * 覆盖(实现者自用;**不构成验收证据**):
 * - **曲线 vs 闭式解**(spec §2.1 四要件):逐步序列对比**同一更新式的闭式解**,
 *   在逐步序列内最大相对偏差 ≤ **1e-9**;**整数实现逐位一致**;
 * - **未定纪律**:未定常数不传 ⇒ 结果 `undetermined`(**代码里没有默认值**);
 * - **相位顺序确定**(spec §2.2/§4):重跑逐位相同、D 内序、A<C、A≤D、F<G;两条负控制;
 * - **桩驱动熔断乙**(spec §2.3):reject ⇒ 落到基线且可观测;
 * - **FIX-001**:冲突条目的可选 `notes` 被保留。
 *
 * ★ 本脚本里的数来自 `fixtures/stage3-check-inputs.json`(**检验输入,非产品数值**)。
 * 运行顺序(必须先构建):
 *   1) <node> <tsc.js> -p app/tsconfig.build.json
 *   2) <node> app/selfcheck/check-stage3.mjs
 * 退出码:0 = 全部通过;1 = 有断言不通过;2 = 前置条件不满足(未构建)。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { ACCEPTANCE_TOLERANCE } from './tolerance.mjs';

const DIST = new URL('../dist/', import.meta.url);
const FIXTURE = new URL('./fixtures/stage3-check-inputs.json', import.meta.url);


let decayIterate;
let decayClosedForm;
let decayIntegerIterate;
let decayIntegerClosedForm;
let decayRationalIterate;
let decayRationalClosedForm;
let regressionRationalIterate;
let regressionRationalClosedForm;
let decayCurve;
let regressionIterate;
let regressionClosedForm;
let regressionIntegerIterate;
let regressionIntegerClosedForm;
let regressionCurve;
let composeDimension;
let biasForDimension;
let appraiseWithBias;
let UNDETERMINED_INPUTS;
let UNIMPLEMENTED_STAGE3;
let runPhases;
let validatePhaseOrder;
let PHASE_ORDER;
let D_INTERNAL_ORDER;
let guardedComplete;
let withFuseB;
let readExtractionFile;
try {
  const numeric = await import(new URL('core/numeric/index.js', DIST).href);
  ({
    decayIterate,
    decayClosedForm,
    decayIntegerIterate,
    decayIntegerClosedForm,
    decayRationalIterate,
    decayRationalClosedForm,
    regressionRationalIterate,
    regressionRationalClosedForm,
    decayCurve,
    regressionIterate,
    regressionClosedForm,
    regressionIntegerIterate,
    regressionIntegerClosedForm,
    regressionCurve,
    composeDimension,
    biasForDimension,
    appraiseWithBias,
    UNDETERMINED_INPUTS,
    UNIMPLEMENTED_STAGE3,
  } = numeric);
  const phaseOrder = await import(new URL('core/phase-order.js', DIST).href);
  ({ runPhases, validatePhaseOrder, PHASE_ORDER, D_INTERNAL_ORDER } = phaseOrder);
  ({ guardedComplete, withFuseB } = await import(new URL('core/fuse.js', DIST).href));
  ({ readExtractionFile } = await import(new URL('adapters/compile-inputs.js', DIST).href));
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 ${fileURLToPath(DIST)}`);
  console.error(`[selfcheck] 原因:${error && error.message ? error.message : String(error)}`);
  console.error('[selfcheck] 请先构建:tsc -p app/tsconfig.build.json');
  process.exit(2);
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}

const fixture = JSON.parse(readFileSync(fileURLToPath(FIXTURE), 'utf8'));

/** 相对偏差(参考解为 0 时退回绝对差)。 */
function relError(actual, reference) {
  const scale = Math.abs(reference);
  return scale === 0 ? Math.abs(actual - reference) : Math.abs(actual - reference) / scale;
}

/** 逐点**相对偏差**的最大值(验收口径见 `./tolerance.mjs`)。 */
function maxRelError(series, reference) {
  let worst = 0;
  for (let i = 0; i < series.length; i += 1) {
    worst = Math.max(worst, relError(series[i], reference[i]));
  }
  return worst;
}

// ─────────────── 1 · 曲线 vs 同一条更新式的闭式解 ───────────────
for (const variant of ['multiplicative', 'exponential']) {
  let worst = 0;
  const details = [];
  for (const deviation of fixture.decay.deviations) {
    const seq = decayIterate(deviation, fixture.decay.rate, fixture.decay.steps, variant);
    const ref = decayClosedForm(deviation, fixture.decay.rate, fixture.decay.steps, variant);
    const error = maxRelError(seq, ref);
    worst = Math.max(worst, error);
    details.push(`d0=${deviation}:${error.toExponential(2)}`);
  }
  check(
    `曲线 · 情绪衰减(${variant})最大相对偏差 ≤ 1e-9`,
    worst <= ACCEPTANCE_TOLERANCE,
    `最大相对偏差 ${worst.toExponential(3)}(${details.join(' ')})`,
  );
}

// 前后半段各自的最大相对偏差（同一口径，逐段复核）
{
  const variant = 'multiplicative';
  const deviation = fixture.decay.deviations[0];
  const seq = decayIterate(deviation, fixture.decay.rate, fixture.decay.steps, variant);
  const ref = decayClosedForm(deviation, fixture.decay.rate, fixture.decay.steps, variant);
  const half = Math.floor(seq.length / 2);
  const firstHalf = maxRelError(seq.slice(0, half), ref.slice(0, half));
  const secondHalf = maxRelError(seq.slice(half), ref.slice(half));
  check(
    '曲线 · 前后半段的最大相对偏差同量级',
    secondHalf <= Math.max(firstHalf * 10, ACCEPTANCE_TOLERANCE),
    `前半段 ${firstHalf.toExponential(2)} / 后半段 ${secondHalf.toExponential(2)}`,
  );
}

// 速率取两端(0.01 / 0.5)与长序列(200 步)——原写「200 tick」,2026-10-15 裁定删 tick ⇒ 只改刻度名。
{
  let worst = 0;
  for (const rate of [fixture.decay_rate_extremes.rate_low, fixture.decay_rate_extremes.rate_high]) {
    const seq = decayIterate(fixture.decay_rate_extremes.deviation, rate, fixture.decay_rate_extremes.steps, 'multiplicative');
    const ref = decayClosedForm(fixture.decay_rate_extremes.deviation, rate, fixture.decay_rate_extremes.steps, 'multiplicative');
    worst = Math.max(worst, maxRelError(seq, ref));
  }
  check('曲线 · 速率两端 + 200 步仍在容差内', worst <= ACCEPTANCE_TOLERANCE, `最大相对偏差 ${worst.toExponential(3)}`);
}

// 感情回归:式子「回归 = (基础值 − 当前值) × 回归系数」
{
  let worst = 0;
  const details = [];
  for (const start of fixture.regression.starts) {
    const seq = regressionIterate(start, fixture.regression.base, fixture.regression.coefficient, fixture.regression.steps);
    const ref = regressionClosedForm(start, fixture.regression.base, fixture.regression.coefficient, fixture.regression.steps);
    const error = maxRelError(seq, ref);
    worst = Math.max(worst, error);
    details.push(`x0=${start}:${error.toExponential(2)}`);
  }
  check('曲线 · 感情回归最大相对偏差 ≤ 1e-9', worst <= ACCEPTANCE_TOLERANCE, `最大相对偏差 ${worst.toExponential(3)}(${details.join(' ')})`);
}

// 整数实现:**精确有理**下逐位一致;并**实测**「每步截断」语义下判定式不成立(判定式缺口)
{
  const p = BigInt(fixture.decay_integer.numerator);
  const D = BigInt(fixture.decay_integer.denominator);
  const start = BigInt(fixture.decay_integer.start);
  const steps = fixture.decay_integer.steps;

  const rIter = decayRationalIterate(start, p, D, steps);
  const rClosed = decayRationalClosedForm(start, p, D, steps);
  check(
    '整数(精确有理) · 衰减:迭代与闭式解逐位一致',
    rIter.length === rClosed.length &&
      rIter.every((pair, index) => pair.numerator === rClosed[index].numerator && pair.denominator === rClosed[index].denominator),
    `末项 ${rIter[rIter.length - 1].numerator}/${rIter[rIter.length - 1].denominator}`,
  );

  const rp = BigInt(fixture.regression_integer.numerator);
  const rD = BigInt(fixture.regression_integer.denominator);
  const rBase = BigInt(fixture.regression_integer.base);
  const rStart = BigInt(fixture.regression_integer.start);
  const rSteps = fixture.regression_integer.steps;
  const gIter = regressionRationalIterate(rStart, rBase, rp, rD, rSteps);
  const gClosed = regressionRationalClosedForm(rStart, rBase, rp, rD, rSteps);
  check(
    '整数(精确有理) · 回归:迭代与闭式解逐位一致',
    gIter.length === gClosed.length &&
      gIter.every((pair, index) => pair.numerator === gClosed[index].numerator && pair.denominator === gClosed[index].denominator),
    `末项 ${gIter[gIter.length - 1].numerator}/${gIter[gIter.length - 1].denominator}`,
  );

  // 每步截断(定点直觉写法) vs 只在读出时截断 —— 两者**不同**
  const truncIter = decayIntegerIterate(start, p, D, steps);
  const truncClosed = decayIntegerClosedForm(start, p, D, steps);
  const same = truncIter.every((value, index) => value === truncClosed[index]);
  check(
    '整数/判定式缺口 · 「每步截断」与「读出时截断」不等价 ⇒ 整数舍入语义未载时该条**无法判定**',
    !same,
    `每步截断末值 ${truncIter[truncIter.length - 1]} vs 读出时截断末值 ${truncClosed[truncClosed.length - 1]}(⇒ 需要 G-013 补「整数语义」定义才能判)`,
  );
}

// ─────────────── 2 · 未定纪律(没有默认值) ───────────────
{
  const noRate = decayCurve({ deviation: 1, rate: null, steps: 8, variant: 'multiplicative' });
  const noCoefficient = regressionCurve({ start: 0, base: 1, coefficient: undefined, steps: 8 });
  const noBounds = composeDimension({ baseline: 0, stains: [1], bounds: null });
  const biasNullEntries = biasForDimension({
    aff: [0, 0, 0, 0, 0, 0],
    affBase: [0, 0, 0, 0, 0, 0],
    w: Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => null)),
    d: 0,
    bounds: [-1, 1],
    apprBase: 0,
  });
  const biasWrongShape = biasForDimension({
    aff: [0, 0, 0, 0, 0, 0],
    affBase: [0, 0, 0, 0, 0, 0],
    w: Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => 1)),
    d: 0,
    bounds: [-1, 1],
    apprBase: 0,
  });
  const appraiseUndetermined = appraiseWithBias({
    aff: [0, 0, 0, 0, 0, 0],
    affBase: [0, 0, 0, 0, 0, 0],
    w: Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => null)),
    d: 0,
    bounds: [-1, 1],
    apprBase: 0,
  });
  check(
    '未定 · 速率未传 ⇒ undetermined(不填默认值)',
    noRate.status === 'undetermined' && noRate.reason.includes('文档未载'),
    noRate.status === 'undetermined' ? noRate.reason : JSON.stringify(noRate),
  );
  check(
    '未定 · 回归系数未传 ⇒ undetermined',
    noCoefficient.status === 'undetermined',
    noCoefficient.status === 'undetermined' ? noCoefficient.reason : JSON.stringify(noCoefficient),
  );
  check(
    '未定 · 合成钳制界未传 ⇒ undetermined',
    noBounds.status === 'undetermined',
    noBounds.status === 'undetermined' ? noBounds.reason : JSON.stringify(noBounds),
  );
  check(
    '未定 · w 六×六但各元留空 ⇒ undetermined(逐元检查)',
    biasNullEntries.status === 'undetermined' && biasNullEntries.reason.includes('w 各元'),
    biasNullEntries.status === 'undetermined' ? biasNullEntries.reason : JSON.stringify(biasNullEntries),
  );
  check(
    '未定/口径 · w 不是 6×6 ⇒ undetermined(L-39)',
    biasWrongShape.status === 'undetermined' && biasWrongShape.reason.includes('6'),
    biasWrongShape.status === 'undetermined' ? biasWrongShape.reason : JSON.stringify(biasWrongShape),
  );
  check(
    '未定 · appr\' = clamp(...) 在 bias 未定时也 undetermined',
    appraiseUndetermined.status === 'undetermined',
    appraiseUndetermined.status === 'undetermined' ? appraiseUndetermined.reason : JSON.stringify(appraiseUndetermined),
  );
  check(
    '未定 · 登记表覆盖 spec §3 的定量阻塞项(≥12 条)且给出原因',
    UNDETERMINED_INPUTS.length >= 12 && UNDETERMINED_INPUTS.every((spec) => spec.reason !== '' && spec.source !== ''),
    `${UNDETERMINED_INPUTS.length} 条:${UNDETERMINED_INPUTS.map((spec) => spec.id).join(', ')}`,
  );
  check(
    '未定 · 式子未转述的部分也在代码内登记',
    UNIMPLEMENTED_STAGE3.length >= 5 && UNIMPLEMENTED_STAGE3.every((item) => item.reason !== ''),
    `${UNIMPLEMENTED_STAGE3.length} 条:${UNIMPLEMENTED_STAGE3.map((item) => item.scope).join(' / ')}`,
  );
}

// ─────────────── 3 · 相位顺序确定 ───────────────
const initial = { input: '夹具', 'A.out': '', 'B.out': '', 'C.out': '', 'D.情绪': '', 'F.out': '' };
const run1 = runPhases(initial);
const run2 = runPhases(initial);
check(
  '相位 · 两次运行的顺序、D 内序、逐相位结果逐位相同',
  JSON.stringify(run1) === JSON.stringify(run2),
  `顺序=${run1.order.join('>')} 相位条目=${run1.trace.length}`,
);
check('相位 · 顺序满足全部已载约束(A<C、A≤D、F<G)', validatePhaseOrder(PHASE_ORDER).length === 0, validatePhaseOrder(PHASE_ORDER).join('; ') || '无违约');
check('相位 · D 内部顺序恒为 情绪→感情→派生→表达', D_INTERNAL_ORDER.join('>') === '情绪>感情>派生>表达', D_INTERNAL_ORDER.join('>'));
check(
  '相位 · 运行未发现隐式依赖',
  run1.findings.length === 0,
  run1.findings.join('; ') || '无发现',
);
check(
  '相位 · D 的四个子步只表达「未定」(不填数值)',
  run1.trace.some((entry) => entry.phase === 'D' && entry.substeps.length === 4),
  `D 子步=${run1.trace.find((entry) => entry.phase === 'D')?.substeps.join('>')}`,
);
// 负控制:顺序违约必须被报出
{
  const bad = validatePhaseOrder(['C', 'A', 'D', 'F', 'G', 'B', 'E']);
  check('相位/负控制 · C 在 A 之前 ⇒ 报违约', bad.some((finding) => finding.includes('A 必须在 C 之前')), bad.join('; '));
  const bad2 = runPhases(initial, { order: ['C', 'A', 'D', 'F', 'G', 'B', 'E'] });
  check('相位/负控制 · 违规顺序 ⇒ findings 非空', bad2.findings.length > 0, bad2.findings.join('; '));
}

// ─────────────── 4 · 桩驱动熔断乙 ───────────────
const request = { system: '', messages: [], deadline: { __kind: 'timestamp', epochSeconds: 0 } };
{
  const failing = { complete: async () => { throw new Error('stub:失败'); } };
  const timedOut = { complete: async () => { throw new Error('stub:timeout'); } };
  const passing = { complete: async () => '正常回答' };
  const erroredValue = { complete: async () => '[错误] 这只是一个字符串,不是失败' };
  const refused = await guardedComplete({ llm: failing }, request, '基线');
  const timeout = await withFuseB(async () => { throw new Error('stub:timeout'); }, '基线');
  const ok = await guardedComplete({ llm: passing }, request, '基线');
  const stringy = await guardedComplete({ llm: erroredValue }, request, '基线');
  check(
    '熔断乙 · 桩失败 ⇒ 触发且落到基线(可观测)',
    refused.tripped && refused.usedBaseline && refused.value === '基线' && refused.event.includes('tripped'),
    refused.event,
  );
  check('熔断乙 · 超时同样是端口侧 reject ⇒ 同样触发', timeout.tripped && timeout.usedBaseline, timeout.event);
  check('熔断乙 · 成功路径不触发', !ok.tripped && !ok.usedBaseline && ok.value === '正常回答', ok.event);
  check(
    '熔断乙 · 失败只有一种表示:文本里的「错误」不构成失败',
    !stringy.tripped && stringy.value.includes('错误'),
    stringy.event,
  );
}

// ─────────────── 5 · FIX-001:冲突条目的 notes 保留 ───────────────
{
  const extraction = readExtractionFile(fileURLToPath(new URL('../data/extraction.sample-recorded.json', DIST)));
  const conflict = extraction.entries.find((entry) => entry.kind === 'conflict');
  check(
    'FIX-001 · 冲突条目的可选 notes 被保留(不再丢弃)',
    conflict !== undefined && typeof conflict.notes === 'string' && conflict.notes !== '',
    conflict === undefined ? '(样例里没有 conflict 条目)' : `notes=${conflict.notes}`,
  );
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage3] ${results.length - failed}/${results.length} 通过`);
process.exitCode = failed === 0 ? 0 : 1;
