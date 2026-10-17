#!/usr/bin/env node
/**
 * app/selfcheck/check-stage3b.mjs —— 阶段 3 第二轮(task-46)单进程自检
 *
 * 覆盖:
 * - **R8**:已批准数值的来源标注**可机检**(档位／批准日期／指向)＋ **无一处填了「不推」的项**;
 * - **R9**:解析类脚本**先断言条数**(本脚本调用带断言的读取器,并做两条负控制);
 * - **接入批准数值**:22 项(② 8 / ③ 14)聚合成配置,衰减速率等取自数据文件;
 * - **附录 7 条式子**:八步更新式 / VAD / 惯性 β / 冲击 θ·C / 关系阶段分区 / 非对称性 / ASEM 形状;
 * - **L-55 惯例**:延迟舍入(整数语义声明)＋ 判据为「**覆盖范围内最大相对偏差 ≤ 1e-9**」＋
 *   距离＝欧氏＋z-score 且**原型与样本同变换**;
 * - **标准样本**:转换产物带 provenance,且**未把占位当取值**。
 *
 * 运行顺序(必须先构建):① tsc -p app/tsconfig.build.json ② node app/selfcheck/check-stage3b.mjs
 * 退出码:0 = 全部通过;1 = 有断言不通过;2 = 前置条件不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ACCEPTANCE_TOLERANCE } from './tolerance.mjs';

const DIST = new URL('../dist/', import.meta.url);
const DATA = new URL('../data/', import.meta.url);
const FIXTURE = new URL('./fixtures/stage3b-check-inputs.json', import.meta.url);
const SAMPLE = new URL('../../team/samples/archive-d1-standardized.md', import.meta.url);
const CONVERTED = new URL('../data/archive-d1-standardized.converted.json', import.meta.url);
const APPROVED = new URL('../data/approved-values-stage3.json', import.meta.url);

let M;
let A;
try {
  M = await import(new URL('core/numeric/index.js', DIST).href);
  A = await import(new URL('adapters/approved-values.js', DIST).href);
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 ${fileURLToPath(DIST)}(${error && error.message ? error.message : String(error)})`);
  process.exit(2);
}
const { readApprovedValues, validateProvenance, countByTier, EXPECTED_APPROVED_COUNT } = A;
const compileInputs = await import(new URL('adapters/compile-inputs.js', DIST).href);
const chain = await import(new URL('core/compile/index.js', DIST).href);

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

const approvedPath = fileURLToPath(APPROVED);
const approvedText = readFileSync(approvedPath, 'utf8');
const approvedSha = sha256(approvedText);
const approved = readApprovedValues(approvedPath); // ★ R9:内部先断言条数
const fixture = JSON.parse(readFileSync(fileURLToPath(FIXTURE), 'utf8'));

// ─────────── 1 · R8:来源标注可机检 + 不推项留空 ───────────
check(
  'R8/R9 · 已批准数值条数 = 22(读取器内置断言)',
  approved.values.length === EXPECTED_APPROVED_COUNT && EXPECTED_APPROVED_COUNT === 22,
  `条数=${approved.values.length};文件 SHA-256=${approvedSha}`,
);
const tierCounts = countByTier(approved.values);
check(
  'R8 · 档位分布 ②=8 / ③=14(L-51 口径)',
  tierCounts['②'] === 8 && tierCounts['③'] === 14,
  `②=${tierCounts['②']} ③=${tierCounts['③']}`,
);
const provenanceFindings = validateProvenance(approved);
check(
  'R8 · 每值含 档位／批准日期／指向(可机检)',
  provenanceFindings.length === 0,
  provenanceFindings.length === 0 ? '22 条来源标注齐全' : provenanceFindings.join('; '),
);
const notProposed = approved.notProposed;
check(
  'R8 · 「不推」的项存在、留空、且不在批准集合里',
  notProposed.length === 1 &&
    notProposed[0].id === 'appr.bias_w' &&
    notProposed[0].value === null &&
    !approved.values.some((value) => value.id.startsWith('appr.bias_w')),
  `不推 ${notProposed.length} 组:${notProposed.map((item) => item.id).join(', ')}`,
);
// 负控制:R9 —— 预期条数不符必须抛错
let r9Threw = false;
try {
  readApprovedValues(approvedPath, 999);
} catch {
  r9Threw = true;
}
check('R9/负控制 · 条数不等于预期 ⇒ 读取器抛错(不真空通过)', r9Threw, 'expectedCount=999 时抛错');
// 负控制:0 条文件必须抛错
const emptyPath = join(tmpdir(), `stage3b-empty-${process.pid}.json`);
writeFileSync(emptyPath, JSON.stringify({ values: [], notProposed: [] }), 'utf8');
let zeroThrew = false;
try {
  readApprovedValues(emptyPath, 0);
} catch {
  zeroThrew = true;
}
rmSync(emptyPath, { force: true });
check('R9/负控制 · 0 条 ⇒ 拒绝继续', zeroThrew, '空 values 时抛错');

// ─────────── 1b · 回查更正与挂起项(不得自定) ───────────
check(
  '回查 · `g(d)` 的形状已载 ⇒ 不再是未定输入(登记表里已移除)',
  !M.UNDETERMINED_INPUT_IDS.includes('inertia.g_shape') && typeof M.softConstraint === 'function',
  `未定输入 id 数=${M.UNDETERMINED_INPUT_IDS.length};g(d)=1/(1+β·d) 已直连`,
);
check(
  '回查 · 「未载」判断标为**待回查确认**(不得当定论)',
  M.UNDETERMINED_CONFIRMATION_NOTE.includes('待回查确认'),
  M.UNDETERMINED_CONFIRMATION_NOTE,
);
check(
  '挂起 · G-019／G-020／G-021 三项均「挂起 ＋ 写明触发条件」,且无一处填值',
  M.SUSPENDED_WITH_TRIGGERS.length === 3 &&
    ['G-019', 'G-020', 'G-021'].every((gap) => M.SUSPENDED_WITH_TRIGGERS.some((item) => item.gap === gap)) &&
    M.SUSPENDED_WITH_TRIGGERS.every((item) => item.trigger !== '' && item.state !== '') &&
    !approved.values.some((value) => ['compose.clamp_bounds', 'asem.matrix_values', 'asem.block_thresholds', 'impact.theta_shift_shape'].includes(value.id)),
  M.SUSPENDED_WITH_TRIGGERS.map((item) => `${item.gap}:${item.state}`).join(' | '),
);

// ─────────── 2 · 接入批准数值 ───────────
const config = M.buildApprovedConfig(approved);
check(
  '接入 · 22 项聚合成配置(缺项即未定,无默认值)',
  config.status === 'resolved' && Object.keys(config.value.decayRateByDimension).length === 10,
  config.status === 'resolved'
    ? `衰减速率维数=${Object.keys(config.value.decayRateByDimension).length};θ=${config.value.theta.base}/${config.value.theta.min};C=${config.value.capC};β_emo=${config.value.betaEmo};k=${config.value.pushGain}`
    : config.reason,
);
if (config.status === 'resolved') {
  const rate = config.value.decayRateByDimension[fixture.curve.dimension];
  let worst = 0;
  for (const deviation of fixture.curve.deviations) {
    const seq = M.decayIterate(deviation, rate, fixture.curve.steps, 'multiplicative');
    const ref = M.decayClosedForm(deviation, rate, fixture.curve.steps, 'multiplicative');
    worst = Math.max(worst, M.maxRelativeDeviation(seq, ref));
  }
  check(
    `曲线 · 用已批准速率(${fixture.curve.dimension}=${rate})⇒ 覆盖范围内最大相对偏差 ≤ 1e-9`,
    worst <= ACCEPTANCE_TOLERANCE,
    `最大相对偏差 ${worst.toExponential(3)}(步范围 0–${fixture.curve.steps};原写「tick 范围」,2026-10-15 裁定删 tick)`,
  );
}

// ─────────── 3 · L-55:整数语义声明 / 判据措辞 / 距离同变换 ───────────
check(
  'L-55 · 整数语义＝延迟舍入且**在产出中声明**',
  config.status === 'resolved' &&
    config.value.integerSemantics === 'delayed-rounding' &&
    config.value.integerSemanticsNote.includes('延迟舍入'),
  config.status === 'resolved' ? `${config.value.integerSemantics}(${config.value.integerSemanticsNote})` : '(配置未定)',
);
{
  const scale = 10n ** 0n; // 格＝整数:用来暴露「逐项量化」与「最后量化一次」的差别
  const values = [0.4, 0.4, 0.4];
  const delayed = M.delayedSum(values, scale).quantized;
  const immediate = M.immediateSum(values, scale);
  check(
    'L-55 · 延迟舍入与即时舍入可区分(语义确实生效)',
    delayed !== immediate,
    `延迟=${M.fromFixed(delayed, scale)}(0.4×3 最后量化) 即时=${M.fromFixed(immediate, scale)}(逐项量化)`,
  );
  const fit = M.fitStandardizer([[1, 2], [3, 4], [5, 6]]);
  const distance = fit.status === 'resolved' ? M.sameTransformDistance([1, 2], [3, 4], [[1, 2], [3, 4], [5, 6]]) : null;
  check(
    'L-55 · 距离＝欧氏＋z-score,且**同一次拟合**同时变换样本与原型',
    fit.status === 'resolved' &&
      distance !== null &&
      distance.status === 'resolved' &&
      distance.status === 'resolved' &&
      distance.value.standardizer.mean[0] === fit.value.mean[0],
    distance !== null && distance.status === 'resolved' ? `距离=${distance.value.distance.toFixed(6)}` : '(未定)',
  );
  const mismatch = fit.status === 'resolved' && distance !== null && distance.status === 'resolved'
    ? M.euclidean(M.transform([1, 2], fit.value), [3, 4]) !== distance.value.distance
    : false;
  check('L-55/负控制 · 若原型**不做同变换**,距离会不同(硬要求有实际约束力)', mismatch, '未变换 vs 同变换 结果不同');
}

// ─────────── 4 · 附录 §1 八步更新式 ───────────
{
  const eight = await M.runEightSteps({
    emo8: {
      emo_joy: 0.6,
      emo_acceptance: 0,
      emo_anticipation: 0.2,
      emo_sadness: 0.6,
      emo_disgust: 0,
      emo_fear: 0,
      emo_anger: 0,
      emo_surprise: 0.3,
    },
    vadWeights: fixture.vad.weights,
    arousalLoads: fixture.vad.loads,
    stageAxes: { '亲密': 0.6, '渴望+专属感': 0.6, '承诺+安全': 0.2 },
    stageBoundaries: config.status === 'resolved' ? config.value.stageBoundaries : null,
    baseline01: 0.5,
    anx: 0.3,
    avo: 0.4,
    anxietyResponseToAmbiguity: 0,
    baseline: 0.1,
    stains: [0.2, -0.05],
    clampBounds: fixture.compose.bounds,
  });
  check(
    '§1 · 八步按 1→8 顺序执行且执行侧已标注',
    JSON.stringify(eight.order) === JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8]) &&
      eight.trace.filter((step) => step.side === '模型').map((step) => step.id).join(',') === '1,8',
    `顺序=${eight.order.join('>')};[模型]步=${eight.trace.filter((s) => s.side === '模型').map((s) => s.id).join(',')}`,
  );
  const byId = new Map(eight.trace.map((step) => [step.id, step]));
  check(
    '§1 · [模型]步未接线 ⇒ 未定(第 1／8 步)',
    byId.get(1)?.status === 'undetermined' && byId.get(8)?.status === 'undetermined',
    `1=${byId.get(1)?.status} 8=${byId.get(8)?.status}`,
  );
  check(
    '§1 · 第 4／6／7 步(式子已载)⇒ 已解',
    byId.get(4)?.status === 'resolved' && byId.get(6)?.status === 'resolved' && byId.get(7)?.status === 'resolved',
    `4=${byId.get(4)?.status} 6=${byId.get(6)?.status} 7=${byId.get(7)?.status}`,
  );
  const again = await M.runEightSteps({
    emo8: { emo_joy: 0.6, emo_acceptance: 0, emo_anticipation: 0.2, emo_sadness: 0.6, emo_disgust: 0, emo_fear: 0, emo_anger: 0, emo_surprise: 0.3 },
    vadWeights: fixture.vad.weights,
    arousalLoads: fixture.vad.loads,
    stageAxes: { '亲密': 0.6, '渴望+专属感': 0.6, '承诺+安全': 0.2 },
    stageBoundaries: config.status === 'resolved' ? config.value.stageBoundaries : null,
    baseline01: 0.5,
    anx: 0.3,
    avo: 0.4,
    anxietyResponseToAmbiguity: 0,
    baseline: 0.1,
    stains: [0.2, -0.05],
    clampBounds: fixture.compose.bounds,
  });
  check(
    '§1 · 同输入重跑 ⇒ 八步轨迹逐位相同',
    JSON.stringify(eight.trace) === JSON.stringify(again.trace),
    `轨迹 ${eight.trace.length} 步`,
  );
}

// ─────────── 5 · 附录 §2 VAD ───────────
{
  const base = { emo_joy: 0.6, emo_acceptance: 0, emo_anticipation: 0.2, emo_sadness: 0.8, emo_disgust: 0, emo_fear: 0, emo_anger: 0, emo_surprise: 0.3, emo_approach: 0, emo_distance: 0 };
  const vad = M.composeVad(base, fixture.vad.weights, fixture.vad.loads);
  check(
    '§2 · 净值＝P−N、矛盾度＝min(P,N)(P＝N＝0.8 ⇒ 净值 0、矛盾度 0.8)',
    vad.status === 'resolved' && Math.abs(vad.value.valence) < 1e-12 && Math.abs(vad.value.ambivalence - 0.8) < 1e-12,
    vad.status === 'resolved' ? `P=${vad.value.p} N=${vad.value.n} 净值=${vad.value.valence} 矛盾度=${vad.value.ambivalence}` : vad.reason,
  );
  const withNeutral = M.composeVad({ ...base, emo_surprise: 99 }, fixture.vad.weights, fixture.vad.loads);
  check(
    '§2 · 惊讶是中性维:不进 P 也不进 N',
    vad.status === 'resolved' && withNeutral.status === 'resolved' && withNeutral.value.p === vad.value.p && withNeutral.value.n === vad.value.n,
    '惊讶从 0.3 改到 99,P/N 不变',
  );
  const withFifth = M.composeVad({ ...base, emo_approach: 99, emo_distance: 99 }, fixture.vad.weights, fixture.vad.loads);
  check(
    '§2 · 第五对不参与 VAD(由 8 维合成,不是 10 维)',
    withFifth.status === 'resolved' && withFifth.value.valence === vad.value.valence && withFifth.value.ambivalence === vad.value.ambivalence,
    '趋近/疏离改到 99,P/N 与净值/矛盾度不变',
  );
  const capped = M.composeVad({ ...base, emo_fear: 99 }, fixture.vad.weights, fixture.vad.loads);
  check('§2 · 唤醒＝min(1, Σ 负载×维度) ⇒ 封顶 1', capped.status === 'resolved' && capped.value.arousal === 1, `唤醒=${capped.status === 'resolved' ? capped.value.arousal : capped.reason}`);
}

// ─────────── 6 · 附录 §3 惯性 β / §4 冲击 θ·C ───────────
{
  // ★ 回查更正:`g(d)` 的形状**已载** = 1/(1+β·d) ⇒ 直连;β 由调用方传入(已批准值)
  //   ⚠️ 期望值**不再硬写 β**(旧版写死 0.5):β 一律取自已批准数值文件,
  //      算式(1/(1+β·d))由本检查器自带 → β 改向时本检查随数据走,不掩盖方向错误。
  const beta = config.status === 'resolved' ? config.value.betaEmo : null;
  const d = 0.5;
  const expected = beta === null ? Number.NaN : 1 / (1 + beta * d);
  const push = M.inertiaPush(1, d, beta, 1);
  const noBeta = M.inertiaPush(1, d, null, 1);
  check(
    '§3 · g(d) 按**已载形状**直连:推动＝原始 × k × 1/(1+β·d);β 未传 ⇒ 未定',
    push.status === 'resolved' &&
      Math.abs(push.value - expected) < 1e-12 &&
      Math.abs(M.softConstraint(d, beta) - expected) < 1e-12 &&
      noBeta.status === 'undetermined',
    `β=${String(beta)},d=${d} ⇒ g=${expected} 推动=${push.status === 'resolved' ? push.value : ''};β 未传 ⇒ ${noBeta.status}`,
  );
  // ★ 方向判据(依源头方向句,不是本检查器自创):
  //   `派生量与动力学` L615–L620「情绪｜小｜情绪摆得开」「感情｜大｜关系推不动」「β_emo 小, β_aff 大」;
  //   `参数清单` L241–L242「位移刚度 β_aff｜感情层, 应远大于情绪」。
  //   在 g(d)=1/(1+β·d) 下 β 越大位移越紧 ⇒ 需 β_emo < β_aff。
  check(
    '§3 · β 方向依源头方向句:β_emo < β_aff(派生量与动力学 L615–L620;参数清单 L241–L242)',
    config.status === 'resolved' && config.value.betaEmo < config.value.betaAff,
    config.status === 'resolved'
      ? `β_emo=${config.value.betaEmo};β_aff=${config.value.betaAff}`
      : `config=${config.status}`,
  );
  const continuous = M.affectionContinuousStep({ s: 1, d: 0.5, rate: 0.03, beta, gain: 1 });
  check(
    '§3 · 连续通道一步 ＝ s·k·g(d) − d·r(两条通道里的连续那条)',
    continuous.status === 'resolved' && Math.abs(continuous.value - (expected - 0.5 * 0.03)) < 1e-12,
    continuous.status === 'resolved' ? `值=${continuous.value}` : continuous.reason,
  );
  const cap = M.capImpactSteps(10);
  const capMagnitude = M.capImpactMagnitude(5, config.status === 'resolved' ? config.value.capC : null);
  check(
    '§4 · 档数封顶 3 与幅度封顶 C 是**两种单位**(10 档 ⇒ 3 档;幅度 5 ⇒ 压到 C=1)',
    cap.status === 'resolved' && cap.value === 3 && capMagnitude.status === 'resolved' && capMagnitude.value === 1,
    `10 档 ⇒ ${cap.status === 'resolved' ? cap.value : cap.reason};幅度 5 ⇒ ${capMagnitude.status === 'resolved' ? capMagnitude.value : capMagnitude.reason}`,
  );
  const shift = (anx) => fixture.theta_shift.per_anxiety * anx;
  const low = M.thresholdUnderAnxiety(config.status === 'resolved' ? config.value.theta.base : null, config.status === 'resolved' ? config.value.theta.min : null, 0, shift);
  const high = M.thresholdUnderAnxiety(config.status === 'resolved' ? config.value.theta.base : null, config.status === 'resolved' ? config.value.theta.min : null, 1, shift);
  const shapeMissing = M.thresholdUnderAnxiety(0.6, 0.35, 0.5, null);
  check(
    '§4 · 阈值随焦虑下移且**有下限** θ_min(0.60 → 夹到 0.35)',
    low.status === 'resolved' &&
      high.status === 'resolved' &&
      Math.abs(low.value - 0.6) < 1e-12 &&
      Math.abs(high.value - 0.35) < 1e-12 &&
      shapeMissing.status === 'undetermined',
    `焦虑 0 ⇒ ${low.status === 'resolved' ? low.value : ''};焦虑 1 ⇒ ${high.status === 'resolved' ? high.value : ''};形状未注入 ⇒ ${shapeMissing.status}`,
  );
}

// ─────────── 7 · 附录 §5/§6/§7 ───────────
{
  const boundaries = config.status === 'resolved' ? config.value.stageBoundaries : null;
  const s1 = M.stageFromAxes({ '亲密': 0.1, '渴望+专属感': 0.1, '承诺+安全': 0.1 }, boundaries);
  const s4 = M.stageFromAxes({ '亲密': 0.9, '渴望+专属感': 0.9, '承诺+安全': 0.9 }, boundaries);
  check(
    '§5 · 阶段＝当前分区 + 到达过(棘轮):0 轴 ⇒ 主仆;3 轴 ⇒ 家人;棘轮只升不降',
    s1.status === 'resolved' && s4.status === 'resolved' && s1.value === 1 && s4.value === 4 && M.ratchetStage(4, 2) === 4,
    `0 轴=${s1.status === 'resolved' ? M.STAGE_NAMES[s1.value - 1] : ''};3 轴=${s4.status === 'resolved' ? M.STAGE_NAMES[s4.value - 1] : ''};棘轮(4,2)=${M.ratchetStage(4, 2)}`,
  );
  check(
    '§5 · 唯一可精确判定的阶段:家人 ⇔ 模糊不再推高焦虑',
    M.isFamilyByAmbiguity(0) === true && M.isFamilyByAmbiguity(0.1) === false,
    '判定式已实现',
  );
  const a0 = M.asymmetryMultiplier(0);
  const a1 = M.asymmetryMultiplier(1);
  let bounded = true;
  for (let i = 0; i <= 20; i += 1) {
    const outcome = M.asymmetryMultiplier(i / 20);
    if (outcome.status !== 'resolved' || outcome.value < 1.1 - 1e-12 || outcome.value > 2.2 + 1e-12) {
      bounded = false;
    }
  }
  check(
    '§6 · 非对称性端点 1.1→2.2 且全程有界',
    a0.status === 'resolved' && a1.status === 'resolved' && a0.value === 1.1 && Math.abs(a1.value - 2.2) < 1e-12 && bounded,
    `f(0)=${a0.status === 'resolved' ? a0.value : ''} f(1)=${a1.status === 'resolved' ? a1.value : ''};21 点扫描有界=${bounded}`,
  );
  const strong = [[1, 0.9], [0.9, 1]];
  const nearZero = [[0, 0.01], [0.01, 0]];
  const okShape = M.checkAsemShape(
    { eventClasses: 2, emotionDimensions: 4, diagonalBlocks: [strong, strong], crossBlocks: [nearZero, nearZero] },
    fixture.asem,
  );
  const badShape = M.checkAsemShape(
    { eventClasses: 2, emotionDimensions: 4, diagonalBlocks: [strong, [[1, 0.1], [0.1, 1]]], crossBlocks: [nearZero, nearZero] },
    fixture.asem,
  );
  const noThresholds = M.checkAsemShape({ eventClasses: 2, emotionDimensions: 4, diagonalBlocks: [strong, strong], crossBlocks: [nearZero, nearZero] }, null);
  check(
    '§7 · ASEM:对角块强、交叉块趋零(阈值未载 ⇒ 不注入则不判)',
    okShape.status === 'resolved' &&
      okShape.value.length === 0 &&
      badShape.status === 'resolved' &&
      badShape.value.length === 1 &&
      noThresholds.status === 'undetermined',
    `合格矩阵 findings=${okShape.status === 'resolved' ? okShape.value.length : ''};弱对角 findings=${badShape.status === 'resolved' ? badShape.value.length : ''};无阈值 ⇒ ${noThresholds.status}`,
  );
}

// ─────────── 8 · 标准样本(转换产物 + provenance) ───────────
{
  const sampleText = readFileSync(fileURLToPath(SAMPLE), 'utf8');
  const sampleSha = sha256(sampleText);
  const converted = JSON.parse(readFileSync(fileURLToPath(CONVERTED), 'utf8'));
  const blocks = converted.blocks;
  check(
    '样本 · provenance 齐全(团队构造物 / 源文件 + SHA-256 / 非资产)',
    converted.provenance.kind.includes('团队构造物') &&
      converted.provenance.sourceSha256 === sampleSha &&
      converted.provenance.notFromAsset.includes('不是'),
    `源 SHA-256=${sampleSha};kind=${converted.provenance.kind}`,
  );
  check(
    '样本 · R9:转换时先断言解析条数(12 = 预期)',
    converted.provenance.parsedFieldCount === converted.provenance.expectedFieldCount &&
      converted.provenance.parsedFieldCount > 0,
    `解析 ${converted.provenance.parsedFieldCount} / 预期 ${converted.provenance.expectedFieldCount}`,
  );
  check(
    '样本 · 只放**有来源**的取值;无来源的空壳一律不入档(不是"填了占位")',
    JSON.stringify(Object.keys(blocks).sort()) ===
      JSON.stringify(['address_terms', 'identity', 'notice_whitelist', 'trait', 'user']) &&
      Object.values(blocks).every((value) => {
        const text = Array.isArray(value) ? value.join('\u0000') : String(value);
        return !text.includes('<') && !text.includes('未载') && text.trim() !== '';
      }) &&
      blocks['drive'] === undefined &&
      blocks['baseline_seed'] === undefined,
    `非空区块=${Object.keys(blocks).sort().join(', ')};无来源块(drive 等)仍未填`,
  );
  check(
    '样本 · 团队测试输入：标记已抽进 provenance 并从取值里去掉',
    JSON.stringify(converted.provenance.testInput.blocks) === JSON.stringify(['trait', 'notice_whitelist']) &&
      converted.provenance.testInput.kind.includes('团队构造物') &&
      !String(blocks['trait']).includes(converted.provenance.testInput.marker),
    `marker=${converted.provenance.testInput.marker};blocks=${converted.provenance.testInput.blocks.join(',')}`,
  );

  // 用起来:喂进真实编译链(**应端到端跑通**)
  const archive = compileInputs.readArchiveJsonFile(fileURLToPath(CONVERTED));
  const extraction = compileInputs.readExtractionFile(fileURLToPath(new URL('../data/extraction.standard-sample.json', DATA)));
  const registry = compileInputs.readParametersFile(fileURLToPath(new URL('../data/parameters.json', DATA)));
  const output = chain.compileChain({ archive, extraction, registry, independentSetCount: chain.PRODUCTION_COUNT });
  const byCheck = new Map(output.checks.map((outcome) => [outcome.id, outcome]));
  check(
    '样本 · 档案校验 = PASS(必需块齐全 / §2.7① 无参数取值写法 / 称呼三路)',
    output.archiveCheck.status === 'pass',
    output.archiveCheck.detail,
  );
  check(
    '样本 · 端到端编译链:T3／T5／T6／T7 全 PASS ＋ T5 按 L-62 口径(单位/关系/反事实范围可机检)',
    byCheck.get('T3')?.status === 'pass' &&
      byCheck.get('T5')?.status === 'pass' &&
      byCheck.get('T6')?.status === 'pass' &&
      byCheck.get('T7')?.status === 'pass' &&
      // L-62:单位＝A 类 quote 完整文本(粒度未界定⇒推断);比对对象＝产出侧三块注入文本;反事实范围＝可观测部分(数值层待 G-012)
      chain.INJECTION_UNIT_NOTE.includes('未界定') &&
      chain.INJECTION_UNIT_NOTE.includes('推断') &&
      chain.T5_RULE.includes('整块') &&
      chain.T5_RULE.includes('不取子串') &&
      chain.T5_COUNTERFACTUAL_SCOPE.includes('G-012'),
    `T3=${byCheck.get('T3')?.status} T5=${byCheck.get('T5')?.status} T6=${byCheck.get('T6')?.status} T7=${byCheck.get('T7')?.status};A 类 ${extraction.entries.filter((entry) => entry.kind === 'support').length} 条 / 参数项 ${output.counts.params};T5:${byCheck.get('T5')?.detail}`,
  );
  check(
    '冻结 · 附录 §6「降级」情形须带「未过校验的冻结」标记(T3／T4／T5／T7 全集)',
    output.freeze.status === '未过校验的冻结' &&
      output.freeze.reasons.some((reason) => reason.includes('T4-b')) &&
      output.freeze.reasons.some((reason) => reason.includes('单值')),
    `status=${output.freeze.status};reasons=${output.freeze.reasons.join(' / ')}`,
  );
  check(
    '整数语义 · 编译产出里已声明(不再只存在于配置)',
    output.integerSemantics.id === 'delayed-rounding' && output.integerSemantics.note.includes('延迟舍入'),
    `${output.integerSemantics.id} / ${output.integerSemantics.note}`,
  );
  // ★ 精确化生效:那 2 条「任何数字」假阳性**必须消失**
  const proseFindings = output.archiveCheck.findings.filter((finding) => finding.includes('自由散文区块'));
  check(
    '精确化 · 旧的「任何数字即报」假阳性已消失(00 条),且历史痕迹保留',
    proseFindings.length === 0 && chain.FREE_TEXT_NUMERIC_PROXY_LEGACY.includes('已停用') && chain.PARAM_VALUE_RULE.includes('29 项参数'),
    `散文区块命中=${proseFindings.length};遗留痕迹=${chain.FREE_TEXT_NUMERIC_PROXY_LEGACY.slice(0, 20)}…`,
  );
  // 负控制:按原文的判据**必须**能抓到「名称 = 数字」写法
  const injected = compileInputs.readArchiveJsonFile(fileURLToPath(CONVERTED));
  const polluted = {
    blocks: { ...injected.blocks, trait: `${String(injected.blocks['trait'])}\n\n依恋焦虑 = 0.7` },
  };
  const pollutedOutput = chain.compileChain({ archive: polluted, extraction, registry, independentSetCount: chain.PRODUCTION_COUNT });
  check(
    '负控制 · 自由文本里写「依恋焦虑 = 0.7」⇒ 档案校验 FAIL(按 §2.7① 原文)',
    pollutedOutput.archiveCheck.status === 'fail' &&
      pollutedOutput.archiveCheck.findings.some((finding) => finding.includes('参数取值写法')),
    pollutedOutput.archiveCheck.findings.join('; '),
  );
  // 负控制:让产出侧注入文本里出现一条与 A 类 quote **逐项相等**的文本 ⇒ T5 必须 FAIL
  const overlapping = {
    blocks: {
      ...injected.blocks,
      notice_whitelist: [...(injected.blocks['notice_whitelist'] ?? []), extraction.entries.find((entry) => entry.kind === 'support').quote],
    },
  };
  const overlapOutput = chain.compileChain({ archive: overlapping, extraction, registry, independentSetCount: chain.PRODUCTION_COUNT });
  check(
    '负控制 · 证据 quote 与产出侧注入文本逐项相等 ⇒ T5 FAIL(§2.8 / L-62:反事实「会变」⇒ 越界)',
    new Map(overlapOutput.checks.map((outcome) => [outcome.id, outcome])).get('T5')?.status === 'fail',
    `T5=${new Map(overlapOutput.checks.map((outcome) => [outcome.id, outcome])).get('T5')?.detail}`,
  );
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage3b] ${results.length - failed}/${results.length} 通过`);
console.log(`[selfcheck-stage3b] 读数随附:SHA-256(已批准数值)=${approvedSha}`);
process.exitCode = failed === 0 ? 0 : 1;
