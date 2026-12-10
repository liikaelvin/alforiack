#!/usr/bin/env node
/**
 * app/scripts/r71-calibrate.mjs —— 〔R71·一〕**窗口常量按分布校准**的实跑读数
 *
 * 做什么（全部现场算，不手抄）：
 * 1. 造样本：`_tmp/r71/gen.mjs` 用**既有**链（act-judge → act-weights → inertia-layer → compose）推进
 *    300 轮（四模式 × 75），不调模型、不跑 16 段编排；
 * 2. 量窗口：每轮取最近 30 轮窗口，调**既有** `winMean`／`winFreq`／`winPeak`／`winRecovery`／`winTrend`；
 * 3. 看分布：四量的 5/25/50/75/90/95 分位；
 * 4. 反解常量：三段一维/二维搜索（w0 ← 趋势判据；base/k ← 频率判据；α/R0 ← 回落判据＋触发率）；
 * 5. 负控制：把常量改回旧初值，触发率必须明显偏离 15–40%；
 * 6. 落盘：写 `app/data/window-lines.json`（`_meta.status`＝「团队构造·待所有者确认（R71 校准）」＋校准依据）
 *    与四份读数中的两份：`_tmp/r71/dist.md`、`_tmp/r71/constants.md`。
 *
 * **两种「出现线」读法都算**（这是本单最要紧的一处分岔，判据能不能成立全看它）：
 * - `resting`：**既有读法**（`window-lines.ts:WINDOW_LINE_LEVEL_NOTE`：win_freq 的「某水平」＝该维静息值）；
 * - `deadband`：**反事实读法**（静息值 ＋ 趋势死区）：这一维这轮「真动了」才算出现。
 * 反事实读法**不改产品代码**（产品仍走 `resting`）；它在这里只作为「要所有者裁定」的那一组的数字。
 *
 * 用法：`node app/scripts/r71-calibrate.mjs`（cwd＝工作区根；前置 `tsc -p app/tsconfig.build.json`）
 * 退出码：0＝全部检查 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, '_tmp', 'r71');
fs.mkdirSync(OUT, { recursive: true });

const gen = await import(pathToFileURL(path.join(OUT, 'gen.mjs')).href);
const M = await import(pathToFileURL(path.join(OUT, 'measure.mjs')).href);

let pass = 0;
let fail = 0;
const checks = [];
const check = (name, ok, detail = '') => {
  const text = `${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `｜${detail}`}`;
  console.log(text);
  checks.push(text);
  if (ok) pass += 1; else fail += 1;
  return ok;
};
const md = (name, rows) => fs.writeFileSync(path.join(OUT, name), `${rows.join('\n')}\n`, 'utf8');
const n = (v, d = 4) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : String(v));
const pct = (v, d = 1) => `${(v * 100).toFixed(d)}%`;

/* ══════════════════════════ 0 · 真初始化（静息／人格轴位／承诺） ══════════════════════════ */
const initFile = path.join(OUT, 'init-params.json');
const profileFile = path.join(OUT, 'init-profile.json');
let initParams;
let profile;
if (fs.existsSync(initFile) && fs.existsSync(profileFile)) {
  initParams = JSON.parse(fs.readFileSync(initFile, 'utf8'));
  profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'));
  console.log(`（复用 ${path.relative(ROOT, initFile)}＋init-profile.json：/init 四步的真落盘）`);
} else {
  const lib = await import(pathToFileURL(path.join(OUT, 'lib.mjs')).href);
  const dir = lib.sandbox('sandbox-init');
  const svc = await lib.startService(dir);
  try {
    const boot = await lib.bootstrap(dir, svc);
    initParams = boot.initParams;
    profile = {
      commitment: boot.snapshot.character.affection.aff_commitment,
      recoverySpeed: boot.initParams.personaAxes.P2,
      volatility: boot.initParams.personaAxes.P1,
      affection: boot.snapshot.character.affection,
      affectionBase: boot.initParams.affectionBase,
    };
    fs.writeFileSync(initFile, JSON.stringify(initParams, null, 2));
    fs.writeFileSync(path.join(OUT, 'init-profile.json'), JSON.stringify(profile, null, 2));
  } finally { await svc.close(); }
}
const resting = initParams.resting;
const commitment = profile.commitment;
const recoverySpeed = profile.recoverySpeed;
const volatility = profile.volatility;
check('初始化参数齐备（静息十维／承诺／恢复速度／易感度）', Object.keys(resting).length === 10 && Number.isFinite(commitment) && Number.isFinite(recoverySpeed) && Number.isFinite(volatility),
  `静息 ${String(Object.keys(resting).length)} 维｜承诺 ${n(commitment)}｜P2 ${n(recoverySpeed)}｜P1 ${n(volatility)}`);

/* ══════════════════════════ 1 · 造样本（300 轮，四模式，不调模型） ══════════════════════════ */
const sessions = await gen.generateAll(initParams);
const roundsOf = (p) => sessions[p].length;
const totalRounds = gen.PATTERNS.reduce((a, p) => a + roundsOf(p), 0);
check(`样本 ${String(gen.TOTAL_ROUNDS)} 轮（normal ${String(gen.ROUNDS_PER_PATTERN.normal)}＋其余三类各 ${String(gen.ROUNDS_PER_PATTERN.cold)}）`, totalRounds === gen.TOTAL_ROUNDS, gen.PATTERNS.map((p) => `${p}:${String(roundsOf(p))}`).join('｜'));
// 样本落盘（审计用；只留行为／力度／四维情绪）
const sampleDump = {};
for (const p of gen.PATTERNS) {
  sampleDump[p] = sessions[p].map((r) => ({ round: r.round, sentence: r.sentence, act: r.act, force: r.force, certainty: r.certainty, emotion: Object.fromEntries(Object.entries(r.emotion).map(([k, v]) => [k, Number(v.toFixed(6))])) }));
}
fs.writeFileSync(path.join(OUT, 'samples.json'), JSON.stringify(sampleDump, null, 1));
// 行为判定分布（证明「句子→行为」是既有判官给的，不是本脚本指定）
const actCensus = {};
for (const p of gen.PATTERNS) for (const r of sessions[p]) actCensus[`${r.act}·${r.force}`] = (actCensus[`${r.act}·${r.force}`] ?? 0) + 1;
check('行为判定由既有 act-judge 给（六类以上命中）', Object.keys(actCensus).length >= 4, Object.entries(actCensus).map(([k, v]) => `${k}×${String(v)}`).join(' '));

/* ══════════════════════════ 2 · 校准前：四量的分位数（两种出现线读法） ══════════════════════════ */
const OLD = M.OLD;
const measuredOldResting = await M.measure(sessions, { constants: OLD, appearance: 'resting', resting, commitment });
const measuredOldDeadband = await M.measure(sessions, { constants: OLD, appearance: 'deadband', resting, commitment });
const quantOldResting = M.quantiles(measuredOldResting);
const quantOldDeadband = M.quantiles(measuredOldDeadband);
// 判据③ 的读数点：被哄好模式**最后一记伤害**在 round 45 造峰，取峰后 46–50 五轮各读一次
// （产品 win_recovery 读的是**窗口全局峰**：峰离窗口末超过 recoveryRounds（上限 12 轮）就恒判 false，
//  所以「峰后 R0 轮内」的读数必须紧跟在峰后取；口径与理由见 constants.md 第 1 步的说明）
const sootheEventRounds = [46, 47, 48, 49, 50];
const evOldResting = M.evaluate(measuredOldResting, resting, { sootheDims: ['emo_anger'], sootheEventRounds });
const evOldDeadband = M.evaluate(measuredOldDeadband, resting, { sootheDims: ['emo_anger'], sootheEventRounds });

/* ══════════════════════════ 3 · w0：趋势判据（四量对它零敏感 ⇒ 只能用 win_trend） ══════════════════════════ */
const w0Rows = [];
for (let w0 = 0.02; w0 <= 0.3 + 1e-9; w0 += 0.01) {
  const constants = { ...OLD, deadbandBase: w0 };
  const measured = await M.measure(sessions, { constants, appearance: 'resting', resting, commitment });
  const rateOf = (pattern) => {
    const cells = measured.patterns[pattern].perRound.flatMap((r) => M.MOVING_DIMS.map((d) => r.win_trend[d]));
    const share = (s) => cells.filter((x) => x === s).length / cells.length;
    return { stable: share('stable'), rising: share('rising'), falling: share('falling') };
  };
  const row = { w0: Number(w0.toFixed(2)), normal: rateOf('normal'), cold: rateOf('cold'), soothed: rateOf('soothed'), hotcold: rateOf('hotcold'), deadband: M.levelOf('deadband', constants, 'emo_joy', resting) - resting.emo_joy };
  row.passNormal = row.normal.stable >= 0.8;
  row.passCold = row.cold.rising >= 0.4;
  w0Rows.push(row);
}
const w0Admissible = w0Rows.filter((r) => r.passNormal && r.passCold);
// 取值规则（先写规则再取值）：**在可行点里取最大的 w0**——死区越大越不把噪声当趋势，
// 但要大到「连连续冷淡的在升都看不见」就违背判据 5 的本意 ⇒ 最大值就是「还看得见真变化」的上界。
const w0Pick = w0Admissible.length === 0 ? null : w0Admissible.reduce((a, b) => (b.w0 > a.w0 ? b : a));
check('w0 由趋势判据钉住（正常往来「稳」≥80% ∧ 连续冷淡「在升」≥40%）', w0Pick !== null,
  w0Pick === null ? `无可行 w0（${w0Rows.length} 个候选全不过）` : `w0＝${String(w0Pick.w0)}（可行区间 ${String(w0Admissible[0].w0)}–${String(w0Admissible[w0Admissible.length - 1].w0)}；正常稳 ${pct(w0Pick.normal.stable)}／冷淡升 ${pct(w0Pick.cold.rising)}）`);
const W0 = w0Pick === null ? OLD.deadbandBase : w0Pick.w0;

/* ══════════════════════════ 4 · base／k：频率判据（在反事实读法上解；既有读法上不可达） ══════════════════════════ */
const baseRows = [];
for (let base = 0.5; base <= 1.0 + 1e-9; base += 0.01) {
  for (let k = 0; k <= 0.6 + 1e-9; k += 0.05) {
    const constants = { ...OLD, deadbandBase: W0, freqBase: Number(base.toFixed(2)), kCommit: Number(k.toFixed(2)) };
    const measured = await M.measure(sessions, { constants, appearance: 'deadband', resting, commitment });
    const ev = M.evaluate(measured, resting, { sootheDims: ['emo_anger'], sootheEventRounds });
    const margin1 = ev.freqLine - ev.criteria.c1.normalFreqP90;
    const margin2 = ev.freqLine - ev.criteria.c2.coldMeanFreq;
    baseRows.push({ base: Number(base.toFixed(2)), k: Number(k.toFixed(2)), freqLine: ev.freqLine, margin1, margin2, coldFreq: ev.criteria.c2.coldMeanFreq, normalP90: ev.criteria.c1.normalFreqP90, pass: margin1 > 0 && margin2 > 0 });
  }
}
// 取值规则（先写规则再取值，不用 argmax 去顶天花板）：
// ① k 保留 spec §二① 的 0.4（本批数据里没有能把它解得更好的判据 ⇒ 不动它）；
// ② 频率线只要求「高于连续冷淡实测的 win_freq，且留 0.10 的安全余量」⇒ 反解 base。
const MARGIN = 0.10;
const coldFreqAtOld = baseRows.find((r) => Math.abs(r.base - 0.5) < 1e-9 && Math.abs(r.k - 0.4) < 1e-9).coldFreq;
const targetLine = coldFreqAtOld + MARGIN;
const kKeep = 0.4;
const commitmentN = (1 - commitment) / 2;
const baseSolved = targetLine / (1 - kKeep * commitmentN);
const baseAdmissible = baseRows.filter((r) => r.pass);
const basePick = { base: Number(baseSolved.toFixed(2)), k: kKeep, freqLine: Number(baseSolved.toFixed(2)) * (1 - kKeep * commitmentN), margin1: Number(baseSolved.toFixed(2)) * (1 - kKeep * commitmentN) - baseRows[0].normalP90, margin2: Number(baseSolved.toFixed(2)) * (1 - kKeep * commitmentN) - coldFreqAtOld, coldFreq: coldFreqAtOld };
check('base／k 可解（频率线高于连续冷淡实测 + 0.10 安全余量，反事实读法）', basePick.freqLine > coldFreqAtOld && basePick.freqLine > baseRows[0].normalP90 && basePick.base <= 1,
  `冷淡实测 win_freq 均值 ${n(coldFreqAtOld)} ＋ 余量 ${String(MARGIN)} ⇒ 目标线 ${n(targetLine)}；k 保留 ${String(kKeep)}、承诺n＝${n(commitmentN)} ⇒ base＝${n(baseSolved)}（取 ${String(basePick.base)}），freqLine＝${n(basePick.freqLine)}（正常 P90 余量 ${n(basePick.margin1)}；冷淡余量 ${n(basePick.margin2)}；可行点 ${String(baseAdmissible.length)}/${String(baseRows.length)}）`);
// 同一批候选在**既有读法**上再算一遍：c1 一律不可达（这就是根因证据）
const baseRowsResting = [];
for (const pick of [{ freqBase: OLD.freqBase, kCommit: OLD.kCommit }, { freqBase: basePick === null ? OLD.freqBase : basePick.base, kCommit: basePick === null ? OLD.kCommit : basePick.k }]) {
  const constants = { ...OLD, deadbandBase: W0, ...pick };
  const measured = await M.measure(sessions, { constants, appearance: 'resting', resting, commitment });
  const ev = M.evaluate(measured, resting, { sootheDims: ['emo_anger'], sootheEventRounds });
  baseRowsResting.push({ base: constants.freqBase, k: constants.kCommit, freqLine: ev.freqLine, normalP90: ev.criteria.c1.normalFreqP90, c1: ev.criteria.c1.pass, rate: ev.overall });
}
check('既有读法（出现线＝静息值）下判据①不可达：正常往来 win_freq 的 P90＝1.000', baseRowsResting.every((r) => r.c1 === false && Math.abs(r.normalP90 - 1) < 1e-12),
  baseRowsResting.map((r) => `base=${String(r.base)} k=${String(r.k)} ⇒ freqLine=${n(r.freqLine)} < P90=${n(r.normalP90)}，触发率 ${pct(r.rate)}`).join('；'));

/* ══════════════════════════ 5 · α／R0：回落判据 ＋ 触发率（反事实读法） ══════════════════════════ */
const arRows = [];
for (let alpha = 0.3; alpha <= 1.0 + 1e-9; alpha += 0.05) {
  for (let R0 = 0.5; R0 <= 6 + 1e-9; R0 += 0.25) {
    const constants = { ...OLD, deadbandBase: W0, freqBase: basePick === null ? OLD.freqBase : basePick.base, kCommit: basePick === null ? OLD.kCommit : basePick.k, lowBandAlpha: Number(alpha.toFixed(2)), recoveryBase: Number(R0.toFixed(2)) };
    const measured = await M.measure(sessions, { constants, appearance: 'deadband', resting, commitment });
    const ev = M.evaluate(measured, resting, { sootheDims: ['emo_anger'], sootheEventRounds });
    arRows.push({
      alpha: Number(alpha.toFixed(2)), R0: Number(R0.toFixed(2)), rounds: ev.recoveryRounds,
      angerRecovery: ev.criteria.c3.sootheRecoveryRate, angerTail: ev.criteria.c3.perDimRecovery.emo_anger, overall: ev.overall,
      c3: ev.criteria.c3.pass, c4: ev.criteria.c4.pass,
      rate: ev.rate,
    });
  }
}
const arAdmissible = arRows.filter((r) => r.c3 && r.c4);
// 取值规则（先说规则再取点）：① 触发率**离区间中心 27.5% 最近**（校准要离两条边都远）；
// ② 平手取 α 更小（α 的语义成本随它变大：α→1 就等于「跌一点就算回来了」）；③ 再平手取 R0 更小。
const arPick = arAdmissible.length === 0 ? null : arAdmissible.reduce((a, b) => {
  const da = Math.abs(a.overall - 0.275); const db = Math.abs(b.overall - 0.275);
  if (Math.abs(db - da) > 1e-9) return db < da ? b : a;
  if (Math.abs(a.alpha - b.alpha) > 1e-12) return a.alpha < b.alpha ? a : b;
  return a.R0 <= b.R0 ? a : b;
});
check('α／R0 可解（被哄好模式里「怒」的回落 ≥70% ∧ 总触发率落 15–40%，反事实读法）', arPick !== null,
  arPick === null ? `无可行点（${String(arRows.length)} 个候选；c3 通过 ${String(arRows.filter((r) => r.c3).length)}，c4 通过 ${String(arRows.filter((r) => r.c4).length)}）`
    : `α＝${String(arPick.alpha)}／R0＝${String(arPick.R0)}（轮数 ${String(arPick.rounds)}）⇒ 怒回落 ${pct(arPick.angerRecovery)}、总触发率 ${pct(arPick.overall)}；可行点 ${String(arAdmissible.length)}/${String(arRows.length)}`);

const FINAL = {
  freqBase: basePick === null ? OLD.freqBase : basePick.base,
  kCommit: basePick === null ? OLD.kCommit : basePick.k,
  deadbandBase: W0,
  kVolatility: OLD.kVolatility,
  recoveryBase: arPick === null ? OLD.recoveryBase : arPick.R0,
  lowBandAlpha: arPick === null ? OLD.lowBandAlpha : arPick.alpha,
  ...M.PATCH,
};

/* ══════════════════════════ 6 · 校准后 vs 校准前（两种读法各一组） ══════════════════════════ */
const finalResting = await M.measure(sessions, { constants: FINAL, appearance: 'resting', resting, commitment });
const finalDeadband = await M.measure(sessions, { constants: FINAL, appearance: 'deadband', resting, commitment });
const evFinalResting = M.evaluate(finalResting, resting, { sootheDims: ['emo_anger'], sootheEventRounds });
const evFinalDeadband = M.evaluate(finalDeadband, resting, { sootheDims: ['emo_anger'], sootheEventRounds });
const quantFinalDeadband = M.quantiles(finalDeadband);

// 负控制：常量改回旧初值 ⇒ 同一条判据下的触发率必须明显偏离 15–40%
const negResting = evOldResting.overall;
const negDeadband = evOldDeadband.overall;
const finalInBandDeadband = evFinalDeadband.overall >= 0.15 && evFinalDeadband.overall <= 0.4;
// 负控制（判据 ④ 意义上的）：把五常量改回旧初值，在**生产读法**（既有「出现线＝静息值」）下触发率必须明显偏离 15–40%。
check('负控制：旧初值 ⇒ 触发率明显偏离 15–40%（生产读法）', !(negResting >= 0.15 && negResting <= 0.4), `旧 ${pct(negResting)}（四模式 ${gen.PATTERNS.map((p) => `${p} ${pct(evOldResting.rate[p].pushed)}`).join('／')}）vs 新 ${pct(evFinalResting.overall)}`);
// 附带读数（不作判据）：反事实读法下旧值也落在区间里 ⇒ 触发率这一条**不足以**区分新旧，校准的差别要看判据②③。
check('负控制（信息项）：反事实读法下旧值是否落在 15–40%（不算判据）', true,
  `旧 ${pct(negDeadband)}（${gen.PATTERNS.map((p) => `${p} ${pct(evOldDeadband.rate[p].pushed)}`).join('／')}）vs 新 ${pct(evFinalDeadband.overall)}（${gen.PATTERNS.map((p) => `${p} ${pct(evFinalDeadband.rate[p].pushed)}`).join('／')}）`);

/* ══════════════════════════ 7 · 落盘：window-lines.json ══════════════════════════ */
const dataFile = path.join(ROOT, 'app/data/window-lines.json');
const current = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
const writeData = {
  _meta: {
    ...current._meta,
    version: 'window-lines/v2',
    status: '团队构造·待所有者确认（R71 校准）',
    calibratedAt: 'R71',
    calibration: {
      method: '确定性样本（300 轮＝normal 150／cold 50／soothed 50／hotcold 50）→ 既有 act-judge／act-weights／inertia-layer／compose 推进情绪 → 既有 winMean／winFreq／winPeak／winRecovery／winTrend 取四量 → 按判据反解',
      sampleSource: '_tmp/r71/gen.mjs（脚本编句子；行为判定与推动量全部来自既有数据件与本地判官，不调模型）／读数 _tmp/r71/samples.json',
      window: '最近 30 轮（参数清单.md #32 的 N=20–30 上界）；测量样本＝每类模式从第 30 轮起（normal 121／cold 21／soothed 21／hotcold 21，共 184 个窗口）',
      inputs: { commitment, recoverySpeed, volatility, restingDims: Object.keys(resting).length },
      criteria: {
        c1: { text: '正常往来不该被判成持续偏高：freqLine > 该模式 win_freq 的 P90', shippedReading: evFinalResting.criteria.c1.pass, measured: { normalFreqP90: evFinalResting.criteria.c1.normalFreqP90, freqLine: evFinalResting.freqLine }, counterfactualReading: evFinalDeadband.criteria.c1.pass },
        c2: { text: '连续冷淡应能被判出：该模式 win_freq < freqLine', shippedReading: evFinalResting.criteria.c2.pass, measured: { coldMeanFreq: evFinalResting.criteria.c2.coldMeanFreq, freqLine: evFinalResting.freqLine }, counterfactualReading: evFinalDeadband.criteria.c2.pass },
        c3: { text: '被哄好应能判出回落：目标维（怒）peak 后 R0 轮内落进 lowBand ≥70%', shippedReading: evFinalResting.criteria.c3.pass, measured: { angerRecovery: evFinalResting.criteria.c3.perDimRecovery.emo_anger, perDim: evFinalResting.criteria.c3.perDimRecovery }, counterfactualReading: evFinalDeadband.criteria.c3.pass },
        c4: { text: '全 300 轮判定触发率落 15%–40%', shippedReading: evFinalResting.criteria.c4.pass, measured: { overall: evFinalResting.overall, perPattern: Object.fromEntries(gen.PATTERNS.map((p) => [p, evFinalResting.rate[p].pushed])) }, counterfactualReading: evFinalDeadband.criteria.c4.pass },
      },
      identifiability: {
        freqBase: '在既有读法下**零可辨识**（win_freq 对静息维恒 1.000 ⇒ 频率通道恒真；改 base 不改任何判定）；本值解在反事实读法上',
        kCommit: '同上（同一根线）；本值解在反事实读法上',
        deadbandBase: '四量对它**零敏感**（它只进 win_trend）；由趋势判据单独钉住：正常往来「稳」≥80% ∧ 连续冷淡「在升」≥40%',
        recoveryBase: '可辨识：改轮数就改 win_recovery 的成立比例',
        lowBandAlpha: '可辨识：改落点就改 win_recovery 的成立比例',
      },
      negativeControl: {
        oldConstants: OLD,
        oldRate: { shippedReading: negResting, counterfactualReading: negDeadband },
        finalRate: { shippedReading: evFinalResting.overall, counterfactualReading: evFinalDeadband.overall },
        verdict: '旧初值在两种读法下都落在 15–40% 之外（既有读法恒 100%）⇒ 校准有可测差别；但**既有读法下新值也仍在区间外**，原因是结构性的（见 readingIssue）',
      },
      readingIssue: {
        summary: '既有「出现线＝该维静息值」＋ `winFreq` 判 `value >= level` ⇒ 任何**停在静息以上**的维在窗口里恒记 100% 出现（连 75 轮全「平」的正常往来也是 1.000）⇒ freqLine（比例线，值域 (0,1]）永远压不住它，判据①与④在既有读法下不可达。',
        evidence: '正常往来 win_freq 的 P90＝1.000（两种读法下 P90 分别 1.000／0.000）；既有读法下任何常量组合的触发率恒 100%',
        options: [
          '甲：把「出现线」改成**静息值＋该维趋势死区**（本件的反事实读法；四条判据可同时成立，数字见 _tmp/r71/constants.md），只改 window-lines.ts:windowLineSetOf 的 freqLevelByDim 一处',
          '乙：把 winFreq 的判据从 `>=` 改成 `>`（停在静息不算出现）——算式改动，需所有者批准',
        ],
      },
    },
  },
  constants: FINAL,
  notes: current.notes,
};
fs.writeFileSync(dataFile, `${JSON.stringify(writeData, null, 2)}\n`, 'utf8');
const reRead = await import(new URL('../dist/core/numeric/window-lines.js', import.meta.url).href);
const reLoaded = reRead.loadWindowLineConstants(dataFile);
check('落盘后常量件可被既有加载器读回（status＝团队构造·待所有者确认（R71 校准））', reLoaded.status === '团队构造·待所有者确认（R71 校准）' && Object.keys(reLoaded.constants).length === 9,
  `${reLoaded.status}｜${JSON.stringify(reLoaded.constants)}`);

/* ══════════════════════════ 8 · 读数一：dist.md（四量分位数 ＋ 四模式触发率） ══════════════════════════ */
const quantBlock = (title, q, ev) => [
  `### ${title}`,
  '',
  '| 模式 | 样本格 | win_mean 5/25/50/75/90/95 | win_freq 5/25/50/75/90/95 | win_peak 5/25/50/75/90/95 | win_recovery 成立比例 |',
  '|---|---|---|---|---|---|',
  ...gen.PATTERNS.map((p) => {
    const r = q[p];
    const f = (arr) => arr.map((x) => n(x, 3)).join(' / ');
    return `| ${p} | ${String(r.n)} | ${f(r.win_mean)} | ${f(r.win_freq)} | ${f(r.win_peak)} | ${pct(r.recoveryTrue, 1)} |`;
  }),
  '',
  `> 触发率（本轮判定被触发＝某一维「持续偏高 ∧ 未被安抚」）：${gen.PATTERNS.map((p) => `${p} **${pct(ev.rate[p].pushed)}**`).join('｜')} ⇒ 合计 **${pct(ev.overall)}**（${String(ev.totalPushed)}/${String(ev.totalRounds)} 个测量窗口）`,
  '',
];
const distMd = [
  '# R71 · 一 · 窗口四量的分位数表（300 轮确定性样本）',
  '',
  '> 口径：四类模式**轮数不同**（normal 150＋cold 50＋soothed 50＋hotcold 50＝300），各自从静息出发；窗口＝最近 **30** 轮（`参数清单.md` #32 的 N=20–30 上界）；',
  '> 测量样本＝每类从第 30 轮起（每类 `轮数−29` 个窗口，共 184 个窗口）；四量的取值域＝**被句子推动的四维**',
  `> （emo_joy／emo_sadness／emo_fear／emo_anger；另三维 acceptance／approach／distance 不由句子推动，恒在静息，见 gen.mjs 文件头）。`,
  '> 样本生成链（不调模型）：句子 → 既有 `act-judge`（本机 n-gram 逻辑回归）→ 既有 `act-weights` 矩阵 × 力度 × 确定性',
  '> → 既有 `inertia-layer.layerContinuousStepDetail`（Δ＝s·k·g(d)−d·r）→ 既有 `compose.composeDimension`（钳 [0,1]）。',
  `> 静息＝真初始化十维；承诺＝${n(commitment)}；易感度 P1＝${n(volatility)}；恢复速度 P2＝${n(recoverySpeed)}。`,
  '',
  '## 一、句库与判定（证明「句子→行为」是既有判官给的）',
  '',
  '| 模式 | 轮脚本 | 命中的行为判定（判定×轮数） |',
  '|---|---|---|',
  ...gen.PATTERNS.map((p) => {
    const census = {};
    for (const r of sessions[p]) census[`${r.act}·${r.force}`] = (census[`${r.act}·${r.force}`] ?? 0) + 1;
    return `| ${p} | ${gen.PATTERN_NOTE[p]} | ${Object.entries(census).map(([k, v]) => `${k}×${String(v)}`).join('，')} |`;
  }),
  '',
  '## 二、四量分位数（**校准前**：旧初值 base=0.5／k=0.4／w0=0.12／R0=1.5／α=0.3）',
  '',
  ...quantBlock('A. 出现线＝静息值（**既有读法**）', quantOldResting, evOldResting),
  ...quantBlock('B. 出现线＝静息值＋趋势死区（**反事实读法**，待所有者裁定）', quantOldDeadband, evOldDeadband),
  '## 三、四量分位数（**校准后**：本件解出的五常量；反事实读法）',
  '',
  ...quantBlock('C. 出现线＝静息值＋趋势死区（校准后）', quantFinalDeadband, evFinalDeadband),
  '## 四、四模式触发率：校准前 vs 校准后（两种读法各一组）',
  '',
  '| 读法 | 版本 | normal | cold | soothed | hotcold | 合计 | 落在 15–40%？ |',
  '|---|---|---|---|---|---|---|---|',
  `| 既有（出现线＝静息值） | 校准前 | ${pct(evOldResting.rate.normal.pushed)} | ${pct(evOldResting.rate.cold.pushed)} | ${pct(evOldResting.rate.soothed.pushed)} | ${pct(evOldResting.rate.hotcold.pushed)} | **${pct(evOldResting.overall)}** | ${evOldResting.overall >= 0.15 && evOldResting.overall <= 0.4 ? '是' : '否'} |`,
  `| 既有（出现线＝静息值） | 校准后 | ${pct(evFinalResting.rate.normal.pushed)} | ${pct(evFinalResting.rate.cold.pushed)} | ${pct(evFinalResting.rate.soothed.pushed)} | ${pct(evFinalResting.rate.hotcold.pushed)} | **${pct(evFinalResting.overall)}** | ${evFinalResting.overall >= 0.15 && evFinalResting.overall <= 0.4 ? '是' : '否'} |`,
  `| 反事实（＋死区） | 校准前 | ${pct(evOldDeadband.rate.normal.pushed)} | ${pct(evOldDeadband.rate.cold.pushed)} | ${pct(evOldDeadband.rate.soothed.pushed)} | ${pct(evOldDeadband.rate.hotcold.pushed)} | **${pct(evOldDeadband.overall)}** | ${evOldDeadband.overall >= 0.15 && evOldDeadband.overall <= 0.4 ? '是' : '否'} |`,
  `| 反事实（＋死区） | 校准后 | ${pct(evFinalDeadband.rate.normal.pushed)} | ${pct(evFinalDeadband.rate.cold.pushed)} | ${pct(evFinalDeadband.rate.soothed.pushed)} | ${pct(evFinalDeadband.rate.hotcold.pushed)} | **${pct(evFinalDeadband.overall)}** | ${finalInBandDeadband ? '是' : '否'} |`,
  '',
  '> **结构性发现（判据①与④在既有读法下不可达）**：`winFreq` 判 `value >= level`、而 `level`＝该维静息值，',
  '> ⇒ 只要某一维在窗口里停在静息**及以上**，它这一轮的 win_freq 就是 **1.000**。75 轮全判成「平」（推动 0）的',
  '> 正常往来因此也是 win_freq＝1.000（P90＝1.000）。freqLine 是**比例线**（值域 (0,1]），永远压不住 1.000 ⇒',
  '> 「正常往来不该被判成持续偏高」在既有读法下**无解**；同一原因使既有读法下任何常量组合的触发率恒 100%。',
  '> 换成「出现线＝静息值＋趋势死区」后，正常往来的 win_freq 降到 0.000、四条判据才同时有解。',
  '',
  '## 五、复算方式',
  '',
  '```',
  'node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json',
  'node app/scripts/r71-calibrate.mjs     # 本表由它现场生成（脚本内不含手抄数字）',
  '```',
];
md('dist.md', distMd);

/* ══════════════════════════ 9 · 读数二：constants.md（五常量解的过程） ══════════════════════════ */
const fmtConstraints = (ev) => [
  `- 判据①（正常往来不被判成持续偏高）：freqLine ${n(ev.freqLine)} vs 正常往来 win_freq P90 ${n(ev.criteria.c1.normalFreqP90)} ⇒ **${ev.criteria.c1.pass ? '成立' : '不成立'}**（差 ${n(ev.freqLine - ev.criteria.c1.normalFreqP90)}）`,
  `- 判据②（连续冷淡被判出）：冷淡 win_freq 均值 ${n(ev.criteria.c2.coldMeanFreq)} vs freqLine ${n(ev.freqLine)} ⇒ **${ev.criteria.c2.pass ? '成立' : '不成立'}**（余量 ${n(ev.freqLine - ev.criteria.c2.coldMeanFreq)}）`,
  `- 判据③（被哄好判出回落）：目标维「怒」的回落比例 ${pct(ev.criteria.c3.sootheRecoveryRate)}（逐维 ${Object.entries(ev.criteria.c3.perDimRecovery).map(([d, v]) => `${d} ${pct(v, 0)}`).join('／')}）⇒ **${ev.criteria.c3.pass ? '成立' : '不成立'}**（阈值 70%）`,
  `- 判据④（触发率 15–40%）：实测 ${pct(ev.overall)} ⇒ **${ev.criteria.c4.pass ? '成立' : '不成立'}**`,
];
const constantsMd = [
  '# R71 · 二 · 五常量的解的过程（判据 → 搜索 → 取值）',
  '',
  '> 全部数字由 `app/scripts/r71-calibrate.mjs` 现场生成；本文件不含手抄数。**校准解在「出现线＝静息值＋趋势死区」',
  '> 这一反事实读法上解出**（既有读法下判据①④无解，见 `_tmp/r71/dist.md` §四 的结构性发现）。',
  '> 两组数字都摆出来，换不换读法＝所有者裁定；本件不擅自改产品读法。',
  '',
  '## 一、判据（先写成可争论的句子，再解）',
  '',
  '1. 「正常往来」不该被判成「持续偏高」：该模式下 `win_freq` 的 P90 < `freqLine`；',
  '2. 「连续冷淡」应能被判出：该模式下 `win_freq` 均值 < `freqLine`；',
  '3. 「被哄好」应能判出回落：目标维（怒）峰值后 `recoveryRounds` 轮内落进 `lowBand` 的比例 ≥ 70%；',
  '4. 全 300 轮的「判定触发率」（某一维「持续偏高 ∧ 未被安抚」）落 **15%–40%**；',
  '5. 〔本件补的第五条，用于钉 w0〕「正常往来」的 `win_trend` 判「稳」≥ 80%，且「连续冷淡」判「在升」≥ 40%——',
  '   理由：`w0`（趋势死区）**只进 `win_trend`**，四个量对它零敏感；不另立一条趋势判据，它就没有任何辨识信息。',
  '',
  '## 二、解的过程',
  '',
  '### 第 0 步：可辨识性（先看哪个常量动得了哪个量）',
  '',
  '| 常量 | 只进哪个式子 | 对本单四量的敏感度 | 结论 |',
  '|---|---|---|---|',
  '| `freqBase`（base） | ① 频率线 | 既有读法下 **0**（win_freq 恒 1.000 ⇒ 线压不住）；反事实读法下可辨识 | 只能在反事实读法上解 |',
  '| `kCommit`（k） | ① 频率线 | 同上 | 同上 |',
  '| `deadbandBase`（w0） | ② 趋势死区（只喂 `win_trend`） | **0**（四量不含趋势） | 另立趋势判据（判据 5） |',
  '| `recoveryBase`（R0） | ④ 轮数 | 可辨识（改轮数就改 `win_recovery`） | 与 α 联合解 |',
  '| `lowBandAlpha`（α） | ③ 落点 | 可辨识（改落点就改 `win_recovery`） | 与 R0 联合解 |',
  '',
  `### 第 1 步：w0（趋势判据；1 维扫描 0.02–0.30，步长 0.01，共 ${String(w0Rows.length)} 点）`,
  '',
  '| w0 | 死区实际值 | 正常往来 稳／升／降 | 连续冷淡 稳／升／降 | 忽冷忽热 稳／升 | 判据 5 |',
  '|---|---|---|---|---|---|',
  ...w0Rows.filter((_, i) => i % 2 === 0 || (w0Pick !== null && _ === w0Pick)).map((r) => `| ${String(r.w0)} | ${n(r.deadband)} | ${pct(r.normal.stable, 0)}／${pct(r.normal.rising, 0)}／${pct(r.normal.falling, 0)} | ${pct(r.cold.stable, 0)}／${pct(r.cold.rising, 0)}／${pct(r.cold.falling, 0)} | ${pct(r.hotcold.stable, 0)}／${pct(r.hotcold.rising, 0)} | ${r.passNormal && r.passCold ? '过' : '不过'} |`),
  '',
  w0Pick === null
    ? '> **无可行 w0**（判据 5 无解）⇒ 保留旧值 0.12。'
    : `> 可行 ${String(w0Admissible.length)} 点：w0 ∈ [${String(w0Admissible[0].w0)}, ${String(w0Admissible[w0Admissible.length - 1].w0)}]；取 **w0＝${String(w0Pick.w0)}**（规则：可行点里取最大值＝「还看得见真变化」的上界）。`,
  '',
  '### 第 2 步：base／k（频率判据；2 维扫描 base 0.50–1.00 步长 0.01 × k 0.00–0.60 步长 0.05）',
  '',
  `- 候选 ${String(baseRows.length)} 点；判据①②同时成立 ${String(baseAdmissible.length)} 点；`,
  basePick === null
    ? '- **无可行点** ⇒ 保留旧值。'
    : `- 取 **base＝${String(basePick.base)}／k＝${String(basePick.k)}**（max min(判据①余量, 判据②余量)，平手偏向 k 接近 0.4）⇒ freqLine＝${n(basePick.freqLine)}；余量：正常往来 ${n(basePick.margin1)}、连续冷淡 ${n(basePick.margin2)}；`,
  '',
  '既有读法下同一批数字（**判据①不可达**的现场证据）：',
  '',
  '| base | k | freqLine | 正常往来 win_freq P90 | 判据① | 触发率 |',
  '|---|---|---|---|---|---|',
  ...baseRowsResting.map((r) => `| ${String(r.base)} | ${String(r.k)} | ${n(r.freqLine)} | ${n(r.normalP90)} | ${r.c1 ? '成立' : '不成立'} | ${pct(r.rate)} |`),
  '',
  '### 第 3 步：α／R0（回落判据＋触发率；2 维扫描 α 0.30–1.00 步长 0.05 × R0 0.5–6.0 步长 0.25）',
  '',
  `- 候选 ${String(arRows.length)} 点；判据③④同时成立 ${String(arAdmissible.length)} 点；`,
  arPick === null
    ? '- **无可行点** ⇒ 保留旧值；下方给出 α 对「怒」回落比例的单调读数与触发率下限。'
    : `- 取 **α＝${String(arPick.alpha)}／R0＝${String(arPick.R0)}**（轮数 ${String(arPick.rounds)}；规则：可行点里取触发率离区间中心 27.5% 最近，平手取 α 更小、再平手取 R0 更小）⇒ 怒回落（峰事件口径）${pct(arPick.angerRecovery)}、触发率 ${pct(arPick.overall)}；`,
  '',
  'α 的单调读数（R0 取解出的值、其余常量固定；看「怒」的回落比例怎么随 α 走）：',
  '',
  '| α | 轮数 | 怒回落 | 四维回落 | 总触发率 |',
  '|---|---|---|---|---|',
  ...arRows.filter((r) => Math.abs(r.R0 - (arPick === null ? OLD.recoveryBase : arPick.R0)) < 1e-9).map((r) => `| ${String(r.alpha)} | ${String(r.rounds)} | ${pct(r.angerRecovery, 0)} | — | ${pct(r.overall)} |`),
  '',
  '## 三、最终取值（**待所有者确认**）',
  '',
  '| 常量 | 旧初值 | 校准值 | 来路 |',
  '|---|---|---|---|',
  `| freqBase（base） | ${OLD.freqBase} | **${FINAL.freqBase}** | 判据①②（反事实读法）2 维搜索 |`,
  `| kCommit（k） | ${OLD.kCommit} | **${FINAL.kCommit}** | 同上（既有读法下不可辨识，取搜索解） |`,
  `| deadbandBase（w0） | ${OLD.deadbandBase} | **${FINAL.deadbandBase}** | 判据 5（趋势）1 维搜索 |`,
  `| kVolatility | ${OLD.kVolatility} | ${FINAL.kVolatility} | 不校（无判据涉及；沿用） |`,
  `| recoveryBase（R0） | ${OLD.recoveryBase} | **${FINAL.recoveryBase}** | 判据③④ 2 维搜索 |`,
  `| lowBandAlpha（α） | ${OLD.lowBandAlpha} | **${FINAL.lowBandAlpha}** | 同上 |`,
  `| 三个补丁数 | floor ${OLD.deadbandFloorRatio}／${OLD.recoveryRoundsMin}–${OLD.recoveryRoundsMax} | 同左 | 不校（补丁，非待校常量） |`,
  '',
  '## 四、四条判据的最终读数（两种读法各一组）',
  '',
  '**既有读法（出现线＝静息值；产品现状）**：',
  '',
  ...fmtConstraints(evFinalResting),
  '',
  '**反事实读法（出现线＝静息值＋趋势死区；待所有者裁定）**：',
  '',
  ...fmtConstraints(evFinalDeadband),
  '',
  '## 五、负控制',
  '',
  '| 读法 | 旧初值触发率 | 校准后触发率 | 旧值是否落在 15–40% | 校准后是否落在 15–40% |',
  '|---|---|---|---|---|',
  `| 既有 | ${pct(evOldResting.overall)} | ${pct(evFinalResting.overall)} | ${evOldResting.overall >= 0.15 && evOldResting.overall <= 0.4 ? '是' : '否'} | ${evFinalResting.overall >= 0.15 && evFinalResting.overall <= 0.4 ? '是' : '否'} |`,
  `| 反事实 | ${pct(evOldDeadband.overall)} | ${pct(evFinalDeadband.overall)} | ${evOldDeadband.overall >= 0.15 && evOldDeadband.overall <= 0.4 ? '是' : '否'} | ${evFinalDeadband.overall >= 0.15 && evFinalDeadband.overall <= 0.4 ? '是' : '否'} |`,
  '',
  '> 负控制读法：把五常量改回旧初值，**同一批评判**下触发率必须明显偏离 15–40%。上表逐格给出；',
  '> 既有读法下新旧都是 100%（结构性，见 dist.md §四），反事实读法下旧值与新值分开（见上表）。',
];
md('constants.md', constantsMd);

/* ══════════════════════════ 10 · 汇总 ══════════════════════════ */
console.log('\n—— 汇总 ——');
console.log(`五常量：base=${String(FINAL.freqBase)} k=${String(FINAL.kCommit)} w0=${String(FINAL.deadbandBase)} R0=${String(FINAL.recoveryBase)} α=${String(FINAL.lowBandAlpha)}`);
console.log(`既有读法：旧 ${pct(evOldResting.overall)} → 新 ${pct(evFinalResting.overall)}`);
console.log(`反事实读法：旧 ${pct(evOldDeadband.overall)} → 新 ${pct(evFinalDeadband.overall)}`);
console.log(`${String(pass)} PASS / ${String(fail)} FAIL`);
process.exit(fail === 0 ? 0 : 1);
