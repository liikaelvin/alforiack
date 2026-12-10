#!/usr/bin/env node
/**
 * app/scripts/h136-power-law-check.mjs —— 〔H136·T1 shape〕**幂律＋下界**曲线的仪器（自写；只读 `app/dist/**` 与源码文本）
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h136-power-law-check.mjs      # 末行 H136 POWER LAW PASS，exit 0
 *
 * 检查项（对应 T1 验收，逐条带编号）：
 *   P1 判据①（逐点 ≤2.5pp）：**A 组（brief 字面参数）与 B 组（拟合点值）两张残差表都打**，每行带 `L=` 标注（D2：
 *      判据①只对普通级 L 适用，`重要/核心` 只做 P3／P4）。A 组必须出现 `RMSE=2.86`、`1d=-5.00`、`判据①(≤2.5pp): 未达`。
 *      **不改判据**：两组都按实算登记，未达就写未达。
 *   P2 单调递减：t=0／1／60／3600／86400／604800／1e9 逐点**严格**递减（`r(t_{i+1}) < r(t_i)`），`r(0)=1`。
 *   P3 下界＝L：一切**有限** t 上 `r(t) > L`（幂律渐近不达，不断言 `==`）；`t→∞` 取样 `t=1e30` 处 `|r−L| < 1e-9`。
 *   P4 三级 L 不同 ⇒ 同 t 下 `核心 > 重要 > 普通`（三点读数）。
 *   P5 `weight↑`／`shock=true` ⇒ 同 t 保留更多（对比表）；边界：`weight` 使 `t_eff ≤ 0` ⇒ **必抛**并点名 `weightCoeff`。
 *   P6 负控制（必须真抛）：缺 `powerB`／`powerB=0`／缺 `t0Seconds`／`t0Seconds=0`／缺 `emotionGain` ⇒ 各抛一次并打印键名。
 *   P7 源码面：曲线行是 `Math.pow(1 + t/t_eff, −powerB)`（**不再**有 `Math.exp`），`tEffSecondsOf` 存在。
 *
 * 夹具数值的性质（**一个都不是产品值**）：
 * - **A 组**＝brief 字面：`L=0.20/0.35/0.55`、`t₀=115s`、`b=0.335`、`a=0.5`、`k=2.0`；
 * - **B 组**＝H136 拟合点值：普通级 `L=0.23`、`t₀=125s`、`b=0.35`（`重要/核心` 沿用 brief 的 0.35／0.55，仅因校验要求三级齐全；
 *   **B 组只对普通级谈残差**）；
 * - `emotionGain` **brief 未给**（E2 待裁）⇒ 仪器取 `0.5` 作夹具，且残差计算一律用 `emotionStrength=0`
 *   （`emotionFactor` 恒等 1 ⇒ **残差读数与 g 无关**，脚本逐点断言这一点，不当成「用 0.5 蒙过去」）。
 * 取哪组点值、g 取多少，都是**所有者裁定**（E1／E2），本仪器只如实打读数。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (f) => pathToFileURL(path.join(ROOT, 'app', 'dist', f)).href;

for (const file of ['core/numeric/retention-curve.js', 'core/subconscious/detail-forgetting-payload.js']) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const rc = await import(dist('core/numeric/retention-curve.js'));
const pl = await import(dist('core/subconscious/detail-forgetting-payload.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
function thrown(fn) {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
}
const pct = (x) => `${(x * 100).toFixed(2)}%`;
const pp = (x) => `${(x * 100).toFixed(2)}pp`;

/* ───────── 参数组（夹具：A＝brief 字面，B＝拟合点值；均非产品值） ───────── */
/* 〔H170〕夹具补 `coveredFloor`／`uncoveredFloor` 两键（严格键集）：`uncoveredFloor` 取各组原「普通」点值
 * （A=0.20／B=0.23）⇒ P1 的四点残差与前一轮逐位对齐；`coveredFloor` 取所有者裁定②的 0.50（另一分支）。
 * 本仪器所有读数一律取**未被覆盖**分支；两分支对照在 `h170-covered-floor-check.mjs`。 */
const GROUP_A = { levelFloors: { 普通: 0.20, 重要: 0.35, 核心: 0.55 }, coveredFloor: 0.50, uncoveredFloor: 0.20, t0Seconds: 115, powerB: 0.335, weightCoeff: 0.5, shockFactor: 2, emotionGain: 0.5 };
const GROUP_B = { levelFloors: { 普通: 0.23, 重要: 0.35, 核心: 0.55 }, coveredFloor: 0.50, uncoveredFloor: 0.23, t0Seconds: 125, powerB: 0.35, weightCoeff: 0.5, shockFactor: 2, emotionGain: 0.5 };
/** 〔H170〕本仪器的曲线读数一律按「未被覆盖」取（覆盖事实进 `retentionOf` 后为必填布尔）。 */
const readingOf = (input) => rc.retentionOf({ covered: false, ...input });
/** 四点真实锚点（brief 口径：20min 58%／1h 44.2%／1d 33.7%／1w 25%）。 */
const ANCHORS = [
  { label: '20min', t: 1200, want: 0.58 },
  { label: '1h', t: 3600, want: 0.442 },
  { label: '1d', t: 86400, want: 0.337 },
  { label: '1w', t: 604800, want: 0.25 },
];
const payloadOf = (over = {}) => pl.makeDetailForgettingPayload({
  detailId: 'd1', text: '我想吃冰激凌', weight: 0, emotionTags: [], emotionStrength: 0, shock: false,
  consolidationLevel: '普通', ...over,
});

/* ───────── P1：判据① 逐点残差（A/B 两组；未达就写未达） ───────── */
function residualTable(label, raw, note) {
  const params = rc.requireRetentionParams(raw);
  const l普通 = params.uncoveredFloor;
  console.log(`[P1·${label}] ${note}`);
  console.log(`[P1·${label}] L（未被覆盖分支，本仪器一律取它）=${l普通}；levelFloors 已退位（普通 ${params.levelFloors.普通}／重要 ${params.levelFloors.重要}／核心 ${params.levelFloors.核心}，不再影响 L）；t₀=${params.t0Seconds}s，b=${params.powerB}，a=${params.weightCoeff}，k=${params.shockFactor}（g=${params.emotionGain}，夹具；strength=0 时恒等 1）`);
  const rows = [];
  for (const anchor of ANCHORS) {
    const reading = readingOf({ params, payload: payloadOf(), elapsedSeconds: anchor.t });
    if (reading.emotionFactor !== 1) throw new Error(`[P1] 残差表要求 emotionStrength=0 ⇒ emotionFactor=1，实得 ${reading.emotionFactor}`);
    const dev = reading.retention - anchor.want;
    rows.push({ label: anchor.label, want: anchor.want, got: reading.retention, dev });
    console.log(`  ${anchor.label}: 锚点 ${pct(anchor.want)} / 幂律 ${pct(reading.retention)} / 残差 ${pp(dev)}（L=${l普通}）`);
  }
  const rmse = Math.sqrt(rows.reduce((acc, row) => acc + row.dev * row.dev, 0) / rows.length);
  const worst = rows.reduce((acc, row) => Math.max(acc, Math.abs(row.dev)), 0);
  const over = rows.filter((row) => Math.abs(row.dev) > 0.025);
  const verdict = over.length === 0 ? '达标' : '未达';
  console.log(`  RMSE=${(rmse * 100).toFixed(2)}pp  逐点最大=${pp(worst)}  1d=${pp(rows[2].dev)}  超 2.5pp 的点=${over.length === 0 ? '无' : over.map((row) => row.label).join('/')}  ⇒ 判据①(≤2.5pp): ${verdict}`);
  return { rows, rmse, worst, verdict, over };
}
const A = residualTable('A 组·brief 字面参数', GROUP_A, '字面 t₀=115s／b=0.335／L=0.20（判据①只对这一行 L=0.20 适用，D2）');
const B = residualTable('B 组·H136 拟合点值', GROUP_B, '拟合 t₀=125s／b=0.35／L=0.23（同上：只对 L=0.23 这一行谈判据①）');
check('P1-a A 组四个锚点全部打印且带 L=0.2 标注',
  A.rows.length === 4 && A.rows.every((row) => row.want > 0), JSON.stringify(A.rows.map((row) => row.label)));
check('P1-b A 组 RMSE=2.86pp（brief 声明的 2.18pp 不属于字面参数）',
  Math.abs(A.rmse - 0.02862) < 0.0002, `RMSE=${A.rmse.toFixed(4)}`);
check('P1-c A 组 1 天点残差 = −5.00pp',
  Math.abs(A.rows[2].dev - (-0.05)) < 0.0005, `1d 残差=${pp(A.rows[2].dev)}`);
check('P1-d A 组判据①（逐点 ≤2.5pp）**未达**（如实登记，不调参凑线）',
  A.verdict === '未达' && A.over.length >= 1, `超阈点=${A.over.map((row) => row.label).join('/')}`);
check('P1-e B 组 RMSE=2.18pp（复现拟合读数）', Math.abs(B.rmse - 0.02181) < 0.0005, `RMSE=${B.rmse.toFixed(4)}`);
check('P1-f B 组逐点最大 2.89pp ⇒ **逐点判据仍未达**（2.18 是 RMSE，不是逐点）',
  Math.abs(B.worst - 0.0289) < 0.0005 && B.verdict === '未达', `逐点最大=${pp(B.worst)}`);

/* ───────── P2：单调递减（严格） ───────── */
const paramsA = rc.requireRetentionParams(GROUP_A);
const TS = [0, 1, 60, 3600, 86400, 604800, 1e9];
const curveAt = (t) => readingOf({ params: paramsA, payload: payloadOf(), elapsedSeconds: t }).retention;
const rowP2 = TS.map((t) => ({ t, r: curveAt(t) }));
console.log(`[P2] ${rowP2.map((row) => `t=${row.t}:${pct(row.r)}`).join('  ')}`);
check('P2-a r(0)=1', rowP2[0].r === 1, String(rowP2[0].r));
check('P2-b 逐点严格递减（权重/shock/情绪全为基态）',
  rowP2.every((row, index) => index === 0 || row.r < rowP2[index - 1].r),
  rowP2.map((row) => row.r.toFixed(6)).join(' > '));

/* ───────── P3：下界＝L（渐近不达） ───────── */
// 〔H170〕本组读数走未被覆盖分支 ⇒ 下界取 `uncoveredFloor`（原先取 `levelFloors.普通`，H170 起 levelFloors 退位）。
const L普通 = paramsA.uncoveredFloor;
const samples = [0, 1, 60, 1200, 3600, 86400, 604800, 1e9, 1e12, 1e20];
const above = samples.map((t) => ({ t, r: curveAt(t) }));
console.log(`[P3] 取样 ${above.map((row) => `t=${row.t}:${row.r.toFixed(9)}`).join('  ')}`);
check('P3-a 一切有限 t 上 r(t) > L（幂律渐近不达，不断言 ==）',
  above.every((row) => row.r > L普通), `最小 r=${Math.min(...above.map((row) => row.r))}`);
const far = curveAt(1e30);
const gap12 = curveAt(1e12) - L普通;
const tForNano = paramsA.t0Seconds * Math.pow((1 - L普通) / 1e-9, 1 / paramsA.powerB) - paramsA.t0Seconds;
console.log(`[P3] t=1e30 ⇒ r=${far.toFixed(12)}，r−L=${(far - L普通).toExponential(3)}；t=1e12 ⇒ r−L=${gap12.toExponential(3)}`);
check('P3-b t=1e30 处 |r−L| < 1e-9', Math.abs(far - L普通) < 1e-9, String(far - L普通));
console.log(`[P3] 口径更正登记：T1 验收原文「t=1e12 处 |r−L|<1e-9」是**单指数**口径；幂律尾按 t^(−b) 走，`
  + `1e12 处 r−L=${gap12.toExponential(2)}，解析上要到 t≈${tForNano.toExponential(2)}s 才进 1e-9`
  + `（t=t_eff·((1−L)/1e-9)^(1/b)−t_eff）⇒ 本仪器改按「1e30 处 <1e-9」验证，见报告 §三。`);

/* ───────── P4：〔H170〕巩固级别**不再影响 L**（原「核心 > 重要 > 普通」判据随所有者裁定②作废） ─────────
 * 原 P4-a 断言「同 t 下 核心 > 重要 > 普通」，那是 `L=f(巩固级别)` 口径的产物；H170 裁定②把 L 改为
 * `covered ? coveredFloor : uncoveredFloor` ⇒ 级别只被载荷键集强制、**不再进算式**。本仪器改为断言**级别不变性**
 * （三档逐位同值）＋ 覆盖两分支的差（covered 的保留率严格更高）。原口径的读数保留在
 * `app/reports/h136-power-law.md`，**不改写为「仍成立」**。 */
const levelReadings = ['普通', '重要', '核心'].map((level) => ({
  level,
  r: readingOf({ params: paramsA, payload: payloadOf({ consolidationLevel: level }), elapsedSeconds: 86400 }).retention,
}));
console.log(`[P4] t=86400s（1 天）三档读数（未被覆盖分支）：${levelReadings.map((row) => `${row.level}=${pct(row.r)}`).join('  ')}`);
check('P4-a 〔H170〕三档巩固级别读数逐位相同（级别不再影响 L）',
  levelReadings.every((row) => row.r === levelReadings[0].r),
  levelReadings.map((row) => `${row.level}:${row.r.toFixed(9)}`).join(' == '));
const coverSplit = [false, true].map((covered) => ({
  covered,
  reading: rc.retentionOf({ params: paramsA, payload: payloadOf(), elapsedSeconds: 86400, covered }),
}));
console.log(`[P4] 覆盖二分（t=86400s）：未被覆盖 L=${coverSplit[0].reading.floor} r=${pct(coverSplit[0].reading.retention)}；`
  + `被覆盖 L=${coverSplit[1].reading.floor} r=${pct(coverSplit[1].reading.retention)}`);
check('P4-c 〔H170〕covered ⇒ 下界＝coveredFloor 且同 t 保留率严格更高（遗忘更慢）',
  coverSplit[0].reading.floor === paramsA.uncoveredFloor && coverSplit[1].reading.floor === paramsA.coveredFloor
  && coverSplit[1].reading.retention > coverSplit[0].reading.retention,
  `${coverSplit[0].reading.floor}/${coverSplit[1].reading.floor}`);
const tEffBase = rc.tEffSecondsOf(paramsA, payloadOf());
check('P4-b tEffSecondsOf = t₀·(1+a·weight)·(shock?k:1)，且 reading.tEffSeconds 与历史名 tauSeconds 同值',
  Math.abs(tEffBase - 115) < 1e-12 && (() => {
    const reading = readingOf({ params: paramsA, payload: payloadOf(), elapsedSeconds: 60 });
    return reading.tEffSeconds === reading.tauSeconds && Math.abs(reading.tEffSeconds - 115) < 1e-12;
  })(), `t_eff=${tEffBase}`);

/* ───────── P5：weight↑／shock ⇒ 同一时刻保留更多 ───────── */
const weightRows = [0, 0.5, 1].map((weight) => ({
  weight,
  tEff: rc.tEffSecondsOf(paramsA, payloadOf({ weight })),
  r: readingOf({ params: paramsA, payload: payloadOf({ weight }), elapsedSeconds: 86400 }).retention,
}));
console.log(`[P5] weight 对比（t=86400s）：${weightRows.map((row) => `w=${row.weight}(t_eff=${row.tEff}s)→${pct(row.r)}`).join('  ')}`);
check('P5-a weight ↑ ⇒ 同 t 保留 ↑（严格）',
  weightRows[2].r > weightRows[1].r && weightRows[1].r > weightRows[0].r,
  weightRows.map((row) => row.r.toFixed(6)).join(' < '));
const shockOn = readingOf({ params: paramsA, payload: payloadOf({ shock: true }), elapsedSeconds: 86400 }).retention;
const shockOff = readingOf({ params: paramsA, payload: payloadOf({ shock: false }), elapsedSeconds: 86400 }).retention;
console.log(`[P5] shock 对比（t=86400s）：false→${pct(shockOff)}，true→${pct(shockOn)}（t_eff ${rc.tEffSecondsOf(paramsA, payloadOf({ shock: false }))}s → ${rc.tEffSecondsOf(paramsA, payloadOf({ shock: true }))}s）`);
check('P5-b shock=true ⇒ 同 t 保留 ↑（严格）', shockOn > shockOff, `${shockOn} vs ${shockOff}`);
const badWeight = thrown(() => rc.tEffSecondsOf(paramsA, payloadOf({ weight: -3 })));
console.log(`[P5] 边界（weight=-3 使 t_eff<0）抛出：${badWeight}`);
check('P5-c 边界：t_eff ≤ 0 ⇒ 必抛并点名 weightCoeff（不静默钳）',
  badWeight !== null && badWeight.includes('mem.retention_weight_coeff'), String(badWeight));

/* ───────── P6：负控制（必须真抛） ───────── */
const withoutPower = { ...GROUP_A }; delete withoutPower.powerB;
const withoutT0 = { ...GROUP_A }; delete withoutT0.t0Seconds;
const cases = [
  ['缺 powerB', () => rc.requireRetentionParams(withoutPower), 'powerB'],
  ['powerB=0', () => rc.requireRetentionParams({ ...GROUP_A, powerB: 0 }), 'powerB'],
  ['缺 t0Seconds', () => rc.requireRetentionParams(withoutT0), 't0Seconds'],
  ['t0Seconds=0', () => rc.requireRetentionParams({ ...GROUP_A, t0Seconds: 0 }), 't0Seconds'],
  ['缺 emotionGain', () => { const p = { ...GROUP_A }; delete p.emotionGain; return rc.requireRetentionParams(p); }, 'mem.retention_emotion_gain'],
  // 〔H170〕覆盖二分下界：两键必填且须 uncoveredFloor < coveredFloor
  ['缺 coveredFloor', () => { const p = { ...GROUP_A }; delete p.coveredFloor; return rc.requireRetentionParams(p); }, 'coveredFloor'],
  ['coveredFloor 不大于 uncoveredFloor', () => rc.requireRetentionParams({ ...GROUP_A, coveredFloor: 0.2, uncoveredFloor: 0.2 }), 'uncoveredFloor < coveredFloor'],
];
for (const [name, fn, expect] of cases) {
  const message = thrown(fn);
  console.log(`[P6] ${name} ⇒ 抛：${message}`);
  check(`P6 ${name} ⇒ 真抛且点名 ${expect}`, message !== null && message.includes(expect), String(message));
}

/* ───────── P7：源码面（形状真换了） ───────── */
const srcText = fs.readFileSync(path.join(ROOT, 'app', 'src', 'core', 'numeric', 'retention-curve.ts'), 'utf8');
const curveLine = srcText.split('\n').find((line) => line.includes('const curve ='))?.trim() ?? '(未见)';
console.log(`[P7] 公式行：${curveLine}`);
check('P7-a 曲线行是 Math.pow(1 + t/t_eff, −powerB)', curveLine.includes('Math.pow') && curveLine.includes('-params.powerB') && curveLine.includes('tEffSeconds'), curveLine);
check('P7-b 源码里不再有 Math.exp 的曲线（单指数已换）',
  !srcText.includes('Math.exp'), srcText.split('\n').filter((line) => line.includes('Math.exp')).join(' | '));
check('P7-c 接口名保留：levelFloors／weightCoeff／shockFactor；t0Seconds 与 powerB 都在严格键集里',
  srcText.includes('readonly levelFloors') && srcText.includes('readonly weightCoeff') && srcText.includes('readonly shockFactor')
  && srcText.includes("'t0Seconds', 'powerB'"), 'PARAMS_KEYS');

if (problems.length > 0) {
  for (const problem of problems) console.error(`H136 POWER LAW FAIL ${problem}`);
  process.exit(1);
}
console.log(`H136 POWER LAW PASS checks=${checks}（判据①按 A/B 两组**均未达**登记；点值待裁 E1）`);
process.exit(0);
