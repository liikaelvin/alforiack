#!/usr/bin/env node
/**
 * app/selfcheck/check-emotion-partial.mjs —— 情绪模块「部分实现」三条修正的机检
 * （`c-emotion`；单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录）
 *
 * ## 判据（逐条对齐 `app/reports/impl-emotion-partial.md`）
 * - **E1**（条目 1）`modulatedDecayRate` ＝ 四因子**相乘**；缺任一因子 ⇒ `undetermined`（不补 1）。
 * - **E2**（条目 2）`thresholdUnderAnxiety` 加了**回避上移**侧；**旧 4 参调用行为未变**。
 * - **E3**（条目 3）八步第 5 步接线到两通道；缺值 ⇒ `undetermined`（不填数）。
 *
 * ## 负控制（≥2；必须真读数 `false`）
 * 每条判据先对**真模块**求值（期望 `true`），再对一个**错形状桩**用**同一判据**求值（期望 `false`）；
 * 桩不报错 ⇒ 该判据无效（本文件把「负控制未见 false」计为 FAIL）。
 * **算式写在本文件里**（`expectedContinuous`），不调被测函数。
 *
 * 用法：`node app/selfcheck/check-emotion-partial.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足（未构建 dist）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const DIST = new URL('../dist/', import.meta.url);

let decay;
let dynamics;
let eightSteps;
try {
  decay = await import(new URL('core/numeric/decay.js', DIST).href);
  dynamics = await import(new URL('core/numeric/dynamics.js', DIST).href);
  eightSteps = await import(new URL('core/numeric/eight-steps.js', DIST).href);
} catch (error) {
  console.error(`[check-emotion-partial] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const TOL = 1e-12;
const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const isResolved = (value) => value !== null && typeof value === 'object' && value.status === 'resolved';
const isUndetermined = (value) => value !== null && typeof value === 'object' && value.status === 'undetermined';
const ok = (value) => ({ status: 'resolved', value });
const und = (reason) => ({ status: 'undetermined', reason });

// ─────────── E1 · 四因子相乘（条目 1） ───────────

/** 期望值＝四个因子**相乘**（算式在本文件，不调被测函数）。 */
const E1 = (mod, baseRate = 0.3, asymmetry = 2, anxietyMultiplier = 1.5, worldMultiplier = 0.5) => {
  const got = mod?.modulatedDecayRate?.({ baseRate, asymmetry, anxietyMultiplier, worldMultiplier });
  return isResolved(got) && Math.abs(got.value - baseRate * asymmetry * anxietyMultiplier * worldMultiplier) < TOL;
};

/** 四因子**逐个缺一** ⇒ 必须 `undetermined`（不补 1）。 */
const E1b = (mod) => {
  const full = { baseRate: 0.3, asymmetry: 2, anxietyMultiplier: 1.5, worldMultiplier: 0.5 };
  for (const key of Object.keys(full)) {
    const partial = { ...full };
    delete partial[key];
    const got = mod?.modulatedDecayRate?.(partial);
    if (!isUndetermined(got)) return false;
  }
  return true;
};

const E1_STUB_ADDITIVE = { modulatedDecayRate: () => ok(0.3 + 2 + 1.5 + 0.5) };
const E1_STUB_DEFAULT1 = { modulatedDecayRate: (inputs) => ok((inputs.baseRate ?? 1) * (inputs.asymmetry ?? 1) * (inputs.anxietyMultiplier ?? 1) * (inputs.worldMultiplier ?? 1)) };

// ─────────── E2 · 阈值两向（条目 2） ───────────

const shiftNone = () => 0;
const shiftDown = () => 0.45;
const shiftNegative = () => -0.3;

/** 回避上移：`θ = θ_base + shiftUp(avo)`（`θ_base`＝0.6、上移 0.2 ⇒ 0.8）。 */
const E2a = (mod) => {
  const got = mod?.thresholdUnderAnxiety?.(0.6, 0.35, 0, shiftNone, { avoidance: 1, shiftUp: () => 0.2, thetaMax: 0.9 });
  return isResolved(got) && Math.abs(got.value - 0.8) < TOL;
};

/** 上移的形状／上界未给 ⇒ 必须 `undetermined`（不退回 `θ_base`、不补上界）。 */
const E2b = (mod) => {
  const noShape = mod?.thresholdUnderAnxiety?.(0.6, 0.35, 0, shiftNone, { avoidance: 1, shiftUp: undefined, thetaMax: 0.9 });
  const noMax = mod?.thresholdUnderAnxiety?.(0.6, 0.35, 0, shiftNone, { avoidance: 1, shiftUp: () => 0.2, thetaMax: undefined });
  return isUndetermined(noShape) && isUndetermined(noMax);
};

/** 旧 4 参调用行为未变：下移守着 `θ_min`、上界仍是 `θ_base`。 */
const E2c = (mod) => {
  const down = mod?.thresholdUnderAnxiety?.(0.6, 0.35, 1, shiftDown);
  const up = mod?.thresholdUnderAnxiety?.(0.6, 0.35, 0, shiftNegative);
  return isResolved(down) && Math.abs(down.value - 0.35) < TOL && isResolved(up) && Math.abs(up.value - 0.6) < TOL;
};

const E2_STUB_OLDCLAMP = { thresholdUnderAnxiety: (thetaBase) => ok(thetaBase) };
const E2_STUB_NOCLAMP = { thresholdUnderAnxiety: (thetaBase, thetaMin, anxiety, shift) => ok(thetaBase - shift(anxiety)) };
const E2_STUB_FILLMAX = { thresholdUnderAnxiety: () => ok(0.6) };

// ─────────── E3 · 八步第 5 步接线（条目 3） ───────────

/** 连续式 `s·k·g(d) − d·r` 的期望值（算式在本文件；`g(d) = 1/(1+β·d)`）。 */
const expectedContinuous = (s, d, beta, gain, rate) => s * gain * (1 / (1 + beta * d)) - d * rate;

const AFFECTION_STATE = {
  affectionInputs: {
    aff_trust: { s: 1, d: 0.5, beta: 0.2, gain: 1, rate: 0.03 },
    aff_intimacy: { s: 0.4, d: -0.25, beta: 0.2, gain: 1, rate: 0.03 },
  },
  impact: { intensity: 5, steps: 9, capC: 1 },
};

/** 同一判据：既用于真实现，也用于错形状桩（负控制）。 */
const step5Predicate = (res) => {
  const step5 = res?.trace?.find((entry) => entry.id === 5);
  if (step5?.status !== 'resolved') return false;
  const produced = res.values?.['aff6'];
  const trust = produced?.continuous?.['aff_trust'];
  if (!isResolved(trust) || Math.abs(trust.value - expectedContinuous(1, 0.5, 0.2, 1, 0.03)) > TOL) return false;
  const intimacy = produced?.continuous?.['aff_intimacy'];
  if (!isResolved(intimacy) || Math.abs(intimacy.value - expectedContinuous(0.4, -0.25, 0.2, 1, 0.03)) > TOL) return false;
  return produced?.impact?.magnitude === 1 && produced?.impact?.steps === 3;
};

/**
 * ⚠️ 第 4 步（VAD 权重）不在本单写域内：缺权重时 `composeVad` 会**抛错**（既有行为，本单不改）
 * ⇒ 本文件给第 4 步注入一个「已定」桩，让第 5 步能被单独观测。
 */
const STEP4_STUB = { 4: () => ok({}) };

const E3aReal = await eightSteps.runEightSteps(AFFECTION_STATE, { ...STEP4_STUB });
/** 负控制桩：第 5 步返回**没有 g(d)、没有封顶**的错形状。 */
const E3aStub = await eightSteps.runEightSteps(AFFECTION_STATE, {
  ...STEP4_STUB,
  5: () => ok({ continuous: { aff_trust: ok(1), aff_intimacy: ok(0.4) }, impact: { magnitude: 5, steps: 9 } }),
});

/** 缺入参 ⇒ 第 5 步必须 `undetermined`（不填数）。同一判据也用于负控制桩。 */
const step5Undetermined = (res) => res?.trace?.find((entry) => entry.id === 5)?.status === 'undetermined';
const E3bReal = await eightSteps.runEightSteps({}, { ...STEP4_STUB });
const E3bStub = await eightSteps.runEightSteps({}, { ...STEP4_STUB, 5: () => ok({ continuous: {}, impact: null }) });

// ─────────── E0 · 落点在源件里可见（只读文本） ───────────

const srcText = (relative) => readFileSync(`${SRC}/${relative}`, 'utf8');
const E0 = (texts) =>
  texts.decay.includes('export function modulatedDecayRate') &&
  texts.dynamics.includes('export interface ThresholdRiseByAvoidance') &&
  texts.eightSteps.includes('export interface AffectionStepInput');

const E0_REAL = { decay: srcText('core/numeric/decay.ts'), dynamics: srcText('core/numeric/dynamics.ts'), eightSteps: srcText('core/numeric/eight-steps.ts') };
const E0_STUB = { decay: 'export function untouched() {}', dynamics: '', eightSteps: '' };

// ─────────── 汇总 ───────────

check('E1-a 四因子相乘（0.3×2×1.5×0.5＝0.45）', E1(decay), `期望 0.45，实际读数 ${String(E1(decay))}`);
check('E1-a/负控制 加法桩 ⇒ 判据必须 false', E1(E1_STUB_ADDITIVE) === false, `stub=${String(E1(E1_STUB_ADDITIVE))}`);
check('E1-b 逐个缺一因子 ⇒ undetermined', E1b(decay), '对四个因子各删一次');
check('E1-b/负控制 缺值补 1 桩 ⇒ 判据必须 false', E1b(E1_STUB_DEFAULT1) === false, `stub=${String(E1b(E1_STUB_DEFAULT1))}`);
check('E2-a 回避高 ⇒ 阈值上移（0.6＋0.2＝0.8）', E2a(dynamics), 'θ_max＝0.9');
check('E2-a/负控制 旧式钉在 θ_base 桩 ⇒ 判据必须 false', E2a(E2_STUB_OLDCLAMP) === false, `stub=${String(E2a(E2_STUB_OLDCLAMP))}`);
check('E2-b 上移形状/上界缺 ⇒ undetermined', E2b(dynamics), '两种缺法各一次');
check('E2-b/负控制 缺形状仍回 θ_base 桩 ⇒ 判据必须 false', E2b(E2_STUB_FILLMAX) === false, `stub=${String(E2b(E2_STUB_FILLMAX))}`);
check('E2-c 旧 4 参路径：下移守 θ_min、上界 θ_base', E2c(dynamics), '0.6−0.45⇒0.35；0.6−(−0.3)⇒0.6');
check('E2-c/负控制 不钳制桩 ⇒ 判据必须 false', E2c(E2_STUB_NOCLAMP) === false, `stub=${String(E2c(E2_STUB_NOCLAMP))}`);
check('E3-a 第 5 步接线两通道（含 C 封顶与档数封顶）', step5Predicate(E3aReal), `trace5=${String(E3aReal.trace.find((entry) => entry.id === 5)?.status)}`);
check('E3-a/负控制 无 g(d)/无封顶桩 ⇒ 判据必须 false', step5Predicate(E3aStub) === false, `stub=${String(step5Predicate(E3aStub))}`);
check('E3-b 缺入参 ⇒ 第 5 步 undetermined（不填数）', step5Undetermined(E3bReal), `trace5=${String(E3bReal.trace.find((entry) => entry.id === 5)?.status)}`);
check('E3-b/负控制 缺入参仍报 resolved 桩 ⇒ 判据必须 false', step5Undetermined(E3bStub) === false, `stub=${String(E3bStub.trace.find((entry) => entry.id === 5)?.status)}`);
check('E0 三处落点在源件里可见', E0(E0_REAL), 'decay.ts / dynamics.ts / eight-steps.ts');
check('E0/负控制 空文本桩 ⇒ 判据必须 false', E0(E0_STUB) === false, `stub=${String(E0(E0_STUB))}`);

const failed = results.filter((item) => !item.ok).length;
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name} — ${item.detail}`);
console.log(`[check-emotion-partial] ${String(results.length - failed)}/${String(results.length)} 通过`);
process.exitCode = failed === 0 ? 0 : 1;
