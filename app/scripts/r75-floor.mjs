#!/usr/bin/env node
/**
 * app/scripts/r75-floor.mjs —— 〔R75〕**查死区地板**：地板 `w0·0.2` 到底压平了什么
 *
 * 本单**不改产品代码、不改数据件**；本脚本只做三件事：查（读源码／数据件／规格）、算（同一批样本上的反事实试算）、
 * 出读数。所有反事实都是脚本里替换「死区那一个数」，判定与四量仍走产品件
 * （`windowVerdictsOf`／`winMean`／`winFreq`／`winPeak`／`winRecovery`），产品件与数据件一字未动。
 *
 * 样本：`_tmp/r71/gen.mjs` 的确定性 300 轮（与 R71／R73／R74 **同一批**）。
 * 口径：触发率＝「任一维 sustainedHigh 成立」的窗口占比（与 R71／R73／R74 逐字相同）。
 * 产出（`_tmp/r75/`）：`floor.md`（①②③）｜`grad.md`（有/无地板死区表）｜`risk.md`（④ 风险面＋死区扫描）｜
 * `options.md`（甲乙丙三张梯度表）｜`judge.md`（三问）｜`checks.log`
 * 用法（仓根）：`$n app/scripts/r75-floor.mjs`
 * 前置：`$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r75');
fs.mkdirSync(OUT, { recursive: true });

const lines = await import(dist('core/numeric/window-lines.js'));
const stats = await import(dist('core/numeric/window-stats.js'));
const gen = await import(pathToFileURL(path.join(ROOT, '_tmp', 'r71', 'gen.mjs')).href);

let pass = 0;
let fail = 0;
const log = [];
const check = (name, ok, detail = '') => {
  if (ok) pass += 1; else fail += 1;
  const line = `${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `｜${detail}`}`;
  log.push(line);
  console.log(line);
};
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/u, ''));
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const n6 = (v) => (typeof v === 'number' && Number.isFinite(v) ? (Math.abs(v) < 1e-12 ? '0.000000' : v.toFixed(6)) : String(v));
const pct = (v) => (typeof v === 'number' && Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : String(v));
const pp = (v) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}pp`;
const pick = (res) => (res.status === 'resolved' ? res.value : null);

/* ── 0 · 常量（唯一来源 app/data/window-lines.json） ── */
const DATA_FILE = path.join(ROOT, 'app', 'data', 'window-lines.json');
const dataRaw = fs.readFileSync(DATA_FILE, 'utf8').replace(/^\uFEFF/u, '');
const constRead = lines.loadWindowLineConstants('app/data/window-lines.json');
const C = constRead.constants;
const dataSha = sha256(dataRaw);
const W0 = C.deadbandBase;
const KV = C.kVolatility;
const RATIO = C.deadbandFloorRatio;
const FLOOR = W0 * RATIO;
const SRC = path.join(ROOT, 'app', 'src', 'core', 'numeric', 'window-lines.ts');
const srcText = fs.readFileSync(SRC, 'utf8');
const srcLines = srcText.split(/\r?\n/u);
const dataLines = dataRaw.split(/\r?\n/u);
const meta = { status: constRead.status, file: constRead.file, calibrateBy: constRead.calibrateBy };

/* ── 1 · 样本（同一批 300 轮） ── */
const initParams = readJson(path.join(ROOT, '_tmp', 'r71', 'init-params.json'));
const baseProfile = readJson(path.join(ROOT, '_tmp', 'r71', 'init-profile.json'));
const resting = initParams.resting;
const commitment = baseProfile.commitment;
const recoverySpeed = baseProfile.recoverySpeed;
const WINDOW = gen.WINDOW;
const WINDOW_DIMS = stats.WINDOW_DIMENSIONS;
const samples = await gen.generateAll(initParams);

/* ── 2 · 窗口与逐维 σ（只算一次） ── */
const CELLS = [];
for (const pattern of gen.PATTERNS) {
  const rows = samples[pattern];
  for (let t = WINDOW - 1; t < rows.length; t += 1) {
    const window = rows.slice(t - WINDOW + 1, t + 1).map((r) => ({ roundIndex: r.round, atEpochSeconds: r.round, values: r.emotion }));
    const sigma = {};
    const range = {};
    for (const dim of WINDOW_DIMS) {
      const vals = [];
      for (const s of window) {
        const v = s.values[dim];
        if (typeof v === 'number' && Number.isFinite(v)) vals.push(v);
      }
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const varr = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
      sigma[dim] = Math.sqrt(varr);
      range[dim] = Math.max(...vals) - Math.min(...vals);
    }
    CELLS.push({ pattern, round: rows[t].round, window, sigma, range });
  }
}

/* ── 3 · 死区策略（全部是脚本里的试算式；产品件不认识它们） ── */
const dbFloor = (v) => Math.max(W0 * (1 - KV * v), FLOOR); // 与 trendDeadbandOf 逐字同式
const dbNone = (v) => W0 * (1 - KV * v); // 无地板（floorRatio→0 的极限；v∈[0,1] 时与 max(·,0) 等价）
const dbVary = (k2) => (v) => Math.max(W0 * (1 - KV * v), W0 * (1 - k2 * v)); // 甲：地板随人变
const dbLower = (ratio) => (v) => Math.max(W0 * (1 - KV * v), W0 * ratio); // 丙：地板降低
const dbNoise = (coef) => (_v, sigma) => coef * sigma; // 乙：死区下限＝噪声带

/* ── 4 · 一份评测：给定策略，跑产品四量＋产品判定 ── */
function evaluate(policy, volatility) {
  const set = lines.windowLineSetOf(C, { commitment, volatility, recoverySpeed, resting }, meta);
  const freqLine = set.readings.freqLine;
  const lowBandByDim = set.recoveryLowBandByDim;
  const rounds = set.recoveryRounds;
  const windows = [];
  for (const cell of CELLS) {
    const deadbandByDim = {};
    const freqLevelByDim = {};
    for (const dim of WINDOW_DIMS) {
      deadbandByDim[dim] = policy.db(volatility, cell.sigma[dim], dim);
      freqLevelByDim[dim] = resting[dim] + deadbandByDim[dim];
    }
    const winMean = {};
    const winFreq = {};
    const winPeak = {};
    const winRecovery = {};
    for (const dim of WINDOW_DIMS) {
      const mean = pick(stats.winMean(cell.window, dim));
      if (mean !== null) winMean[dim] = mean;
      const freq = pick(stats.winFreq(cell.window, dim, freqLevelByDim[dim]));
      if (freq !== null) winFreq[dim] = freq;
      const peak = pick(stats.winPeak(cell.window, dim));
      if (peak !== null) winPeak[dim] = peak;
      const recovery = pick(stats.winRecovery(cell.window, dim, lowBandByDim[dim], rounds));
      if (recovery !== null) winRecovery[dim] = recovery;
    }
    const verdicts = lines.windowVerdictsOf({ dims: WINDOW_DIMS, freqLine, freqLevelByDim, win_mean: winMean, win_freq: winFreq, win_peak: winPeak, win_recovery: winRecovery, lowBandByDim });
    windows.push({
      pattern: cell.pattern,
      round: cell.round,
      sustainedHigh: verdicts.some((v) => v.sustainedHigh === true),
      pushed: verdicts.some((v) => v.pushed),
      hitDims: verdicts.filter((v) => v.sustainedHigh === true).map((v) => v.dim),
      byMean: verdicts.some((v) => v.win_mean !== null && v.freqLevel !== null && v.win_mean > v.freqLevel),
      byFreq: verdicts.some((v) => v.win_freq !== null && v.win_freq > freqLine),
      deadbandByDim,
      freqLevelByDim,
      winFreq,
    });
  }
  const per = {};
  let chanMean = 0;
  let chanFreq = 0;
  for (const pattern of gen.PATTERNS) {
    const rows = windows.filter((w) => w.pattern === pattern);
    per[pattern] = { n: rows.length, sustained: rows.filter((w) => w.sustainedHigh).length / rows.length, pushed: rows.filter((w) => w.pushed).length / rows.length };
  }
  for (const w of windows) { if (w.byMean) chanMean += 1; if (w.byFreq) chanFreq += 1; }
  const overall = (f) => windows.filter(f).length / windows.length;
  return { windows, freqLine, rounds, per, overallSustained: overall((w) => w.sustainedHigh), overallPushed: overall((w) => w.pushed), chanMean, chanFreq };
}

const POLICIES = {
  now: { id: '现制（地板 0.2）', db: (v) => dbFloor(v) },
  none: { id: '无地板', db: (v) => dbNone(v) },
  vary: (k2) => ({ id: `甲·k2=${String(k2)}`, db: dbVary(k2) }),
  lower: (r) => ({ id: `丙·ratio=${String(r)}`, db: dbLower(r) }),
  noise: (c) => ({ id: `乙·${String(c)}σ`, db: (v, s) => dbNoise(c)(v, s) }),
  constD: (d) => ({ id: `δ=${String(d)}`, db: () => d }),
};

const LADDER = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 1];
const ev = (policy, v) => evaluate(policy, v);
const VARY_K2 = [0.5, 0.7, 0.8];
const LOWER_R = [0.15, 0.1];
const NOISE_C = [1, 3];
const DELTA_SWEEP = [0, 0.001, 0.004, 0.008, 0.012, 0.016, 0.020, 0.024, 0.03, 0.04, 0.05, 0.06, 0.08, 0.10, 0.12, 0.16];

const nowByV = new Map(LADDER.map((v) => [v, ev(POLICIES.now, v)]));
const noneByV = new Map(LADDER.map((v) => [v, ev(POLICIES.none, v)]));
const varyByV = new Map(VARY_K2.map((k2) => [k2, new Map(LADDER.map((v) => [v, ev(POLICIES.vary(k2), v)]))]));
const lowerByV = new Map(LOWER_R.map((r) => [r, new Map(LADDER.map((v) => [v, ev(POLICIES.lower(r), v)]))]));
const noiseByV = new Map(NOISE_C.map((c) => [c, new Map(LADDER.map((v) => [v, ev(POLICIES.noise(c), v)]))]));
const sweep = DELTA_SWEEP.map((d) => ({ d, e: ev(POLICIES.constD(d), 0) }));

/* ── 5 · 正控：脚本这套评测＝产品路径 ── */
const prodDb = LADDER.map((v) => lines.trendDeadbandOf(C, v));
check('① 正控：脚本「现制」死区逐梯＝产品 trendDeadbandOf', LADDER.every((v, i) => Math.abs(POLICIES.now.db(v) - prodDb[i]) < 1e-15), LADDER.map((v, i) => `${v}:${n6(prodDb[i])}`).join(' / '));
const prodSet09 = lines.windowLineSetOf(C, { commitment, volatility: 0.9, recoverySpeed, resting }, meta);
const prodSet02 = lines.windowLineSetOf(C, { commitment, volatility: 0.2, recoverySpeed, resting }, meta);
check('② 正控：现制策略的逐维出现线＝产品 windowLineSetOf 的（易感度 0.9／0.2 十维全比）', WINDOW_DIMS.every((dim) => Math.abs(prodSet09.freqLevelByDim[dim] - (resting[dim] + dbFloor(0.9))) < 1e-15 && Math.abs(prodSet02.freqLevelByDim[dim] - (resting[dim] + dbFloor(0.2))) < 1e-15), `死区 0.9=${n6(dbFloor(0.9))}／0.2=${n6(dbFloor(0.2))}；出现线（${WINDOW_DIMS[0]}）${n6(prodSet09.freqLevelByDim[WINDOW_DIMS[0]])}／${n6(prodSet02.freqLevelByDim[WINDOW_DIMS[0]])}`);
const prodRate = (v) => {
  const set = lines.windowLineSetOf(C, { commitment, volatility: v, recoverySpeed, resting }, meta);
  let hit = 0;
  for (const cell of CELLS) {
    const winMean = {}; const winFreq = {}; const winPeak = {}; const winRecovery = {};
    for (const dim of WINDOW_DIMS) {
      winMean[dim] = pick(stats.winMean(cell.window, dim));
      winFreq[dim] = pick(stats.winFreq(cell.window, dim, set.freqLevelByDim[dim]));
      winPeak[dim] = pick(stats.winPeak(cell.window, dim));
      winRecovery[dim] = pick(stats.winRecovery(cell.window, dim, set.recoveryLowBandByDim[dim], set.recoveryRounds));
    }
    const verdicts = lines.windowVerdictsOf({ dims: WINDOW_DIMS, freqLine: set.readings.freqLine, freqLevelByDim: set.freqLevelByDim, win_mean: winMean, win_freq: winFreq, win_peak: winPeak, win_recovery: winRecovery, lowBandByDim: set.recoveryLowBandByDim });
    if (verdicts.some((x) => x.sustainedHigh === true)) hit += 1;
  }
  return hit / CELLS.length;
};
check('③ 正控：现制策略的触发率＝产品全路径触发率（易感度 0.2／0.9／1.0 三档）', [0.2, 0.9, 1].every((v) => Math.abs(nowByV.get(v).overallSustained - prodRate(v)) < 1e-15), [0.2, 0.9, 1].map((v) => `${v}:${pct(nowByV.get(v).overallSustained)}`).join(' / '));
const R74_LADDER = [0, 0.2, 0.5, 0.8, 0.95];
const R74_RATES = [26.6, 31.0, 34.2, 34.2, 34.2];
const nowRates = R74_LADDER.map((v) => nowByV.get(v).overallSustained * 100);
check('④ 正控：复现 R74 报告的梯度读数 26.6／31.0／34.2／34.2／34.2', nowRates.every((r, i) => Math.abs(r - R74_RATES[i]) < 0.05), nowRates.map((r) => `${r.toFixed(1)}%`).join(' / '));

/* ── 6 · ① 地板在哪 ── */
const fnLine = srcLines.findIndex((l) => l.includes('export function trendDeadbandOf')) + 1;
const rawLine = srcLines.findIndex((l) => l.includes('const raw = constants.deadbandBase * (1 - constants.kVolatility')) + 1;
const floorLine = srcLines.findIndex((l) => l.includes('const floor = constants.deadbandBase * constants.deadbandFloorRatio')) + 1;
const clampLine = srcLines.findIndex((l) => l.includes('raw < floor ? floor : raw')) + 1;
const ratioDataLine = dataLines.findIndex((l) => l.includes('"deadbandFloorRatio": 0.2')) + 1;
const w0DataLine = dataLines.findIndex((l) => l.includes('"deadbandBase": 0.12')) + 1;
const specPath = path.join(ROOT, 'team', 'spec-window-lines.md');
const specText = fs.readFileSync(specPath, 'utf8');
const specHasFloor = /地板|floor/u.test(specText);
const literal012 = /\b0\.12\b/u.test(srcText);
const literal02Lines = srcLines.map((l, i) => [i + 1, l]).filter(([, l]) => /\b0\.2\b/u.test(l)).map(([i]) => i);
check('⑤ clamp 只有一处，行号定位到', clampLine > 0 && rawLine > 0 && floorLine > 0 && fnLine > 0, `window-lines.ts:${String(fnLine)}(函数)／${String(rawLine)}(raw)／${String(floorLine)}(floor)／${String(clampLine)}(clamp)`);
check('⑥ 源码里没有 0.12 字面；0.2 只出现在注释里（第 ' + String(literal02Lines.join(',')) + ' 行，说的是「数据件 0.2」）', !literal012 && literal02Lines.length === 1, `0.2 命中行：${String(literal02Lines.join(','))}；0.12 命中：${String(literal012)}`);
check('⑦ team/spec-window-lines.md §二 里没有地板（地板不是 spec 的形式）', !specHasFloor, `spec 命中「地板/floor」＝${String(specHasFloor)}`);

/* ── 7 · 地板绑定点与无地板 ── */
const vStar = (1 - RATIO) / KV;
check('⑧ 地板绑定点 v*=(1−0.2)/0.9＝0.888889；v≥0.9 起有效死区恒＝地板（压平段起点）', Math.abs(vStar - 8 / 9) < 1e-12 && Math.abs(POLICIES.now.db(0.9) - FLOOR) < 1e-15 && Math.abs(POLICIES.now.db(1) - FLOOR) < 1e-15, `v*＝${vStar.toFixed(6)}；死区 v=0.8→${n6(POLICIES.now.db(0.8))}，v=0.9/1.0→${n6(FLOOR)}`);
check('⑨ 无地板：v=1 死区＝0.012（地板的一半），v≤0.5 段有/无地板逐位相同（地板只压上半段）', Math.abs(POLICIES.none.db(1) - 0.012) < 1e-15 && [0, 0.1, 0.2, 0.3, 0.4, 0.5].every((v) => Math.abs(POLICIES.now.db(v) - POLICIES.none.db(v)) < 1e-15), `无地板 v=1→${n6(POLICIES.none.db(1))}；有地板 v=1→${n6(FLOOR)}`);

/* ── 8 · 核心反驳：压平的不是触发率 ── */
const noneFlat = [0.5, 0.8, 0.95, 1].map((v) => noneByV.get(v).overallSustained);
check('⑩【反驳】抽掉地板后，易感度 0.5/0.8/0.95 的触发率仍然逐位相同 ⇒ 压平不来自地板', noneFlat.every((r) => Math.abs(r - noneFlat[0]) < 1e-15), `无地板：${[0.5, 0.8, 0.95, 1].map((v) => `${v}→${pct(noneByV.get(v).overallSustained)}`).join(' / ')}；死区 ${[0.5, 0.8, 0.95, 1].map((v) => n6(POLICIES.none.db(v))).join(' / ')}`);
const sweepRates = sweep.map((r) => r.e.overallSustained);
const plateauRate = sweep.find((r) => r.d === 0.024).e.overallSustained;
const flatBand = sweep.filter((r) => Math.abs(r.e.overallSustained - plateauRate) < 1e-15).map((r) => r.d);
check('⑪ 死区轴本身有一整段不敏感：δ∈[0.001,0.06] 内触发率不变 ⇒ 0.012/0.024 都在平台内', flatBand.length >= 6 && flatBand.includes(0.012) && flatBand.includes(0.024), `平台 δ：${flatBand.map((d) => String(d)).join('／')}；平台触发率 ${pct(plateauRate)}`);
check('⑫ 悬崖在 δ=0：出现线＝静息 ⇒ winFreq 的 `>=` 恒真 ⇒ 触发率 100%；δ=0.001 就掉回 34.2%', Math.abs(sweep[0].e.overallSustained - 1) < 1e-15 && sweep.find((r) => r.d === 0.001).e.overallSustained < 0.5, `δ=0 ⇒ ${pct(sweep[0].e.overallSustained)}（chanMean=${String(sweep[0].e.chanMean)}／chanFreq=${String(sweep[0].e.chanFreq)}／184 窗口）；δ=0.001 ⇒ ${pct(sweep.find((r) => r.d === 0.001).e.overallSustained)}`);

/* ── 9 · 乙 的硬阻断：σ 是浮点尾数 ── */
const pinned = gen.PINNED_DIMS;
const pinnedRange = {};
const pinnedSigma = {};
for (const dim of pinned) {
  let maxRange = 0;
  let maxSigma = 0;
  for (const cell of CELLS) { maxRange = Math.max(maxRange, cell.range[dim]); maxSigma = Math.max(maxSigma, cell.sigma[dim]); }
  pinnedRange[dim] = maxRange;
  pinnedSigma[dim] = maxSigma;
}
const firstNormal = CELLS.find((c) => c.pattern === 'normal');
const pinnedRead = pinned.map((dim) => ({
  dim,
  sigma: pinnedSigma[dim],
  range: pinnedRange[dim],
  fAtResting: pick(stats.winFreq(firstNormal.window, dim, resting[dim])),
  fAtRestingPlusSigma: pick(stats.winFreq(firstNormal.window, dim, resting[dim] + pinnedSigma[dim])),
}));
const noise0 = ev(POLICIES.noise(1), 0);
const noise3 = ev(POLICIES.noise(3), 0.2);
check('⑬ 乙 的硬阻断：固定维窗口内振幅＝0（不用句子推动），σ 只剩浮点尾数 1e-17…1e-16', pinned.every((d) => pinnedRange[d] === 0), pinned.map((d) => `${d}：range=${String(pinnedRange[d])}／σ=${pinnedSigma[d].toExponential(1)}`).join('；'));
check('⑭ 乙 的后果：出现线落在静息（或静息+1e-17）⇒ win_freq 在 1.000／0.000 之间跳，由浮点尾数决定', pinnedRead.every((r) => r.fAtResting === 1 && r.fAtRestingPlusSigma === 0), pinnedRead.map((r) => `${r.dim}：f(静息)=${String(r.fAtResting)}／f(静息+σ)=${String(r.fAtRestingPlusSigma)}`).join('；'));
check('⑮ 乙 不吃人格：1σ 在易感度 0 时给 ' + pct(noise0.overallSustained) + '，≠ 现制在易感度 0 时的 ' + pct(nowByV.get(0).overallSustained) + '；3σ 在易感度 0.2 时给 ' + pct(noise3.overallSustained), Math.abs(noise0.overallSustained - nowByV.get(0).overallSustained) > 1e-12 && Math.abs(noise3.overallSustained - nowByV.get(0.2).overallSustained) > 1e-12, '（量纲由窗口自身散度决定 ⇒ 与人格无关，且越剧烈越不判）');

/* ── 10 · 丙 的两档 ── */
const lowerBind = (r) => (1 - r) / KV;
check('⑯ 丙：ratio=0.15 只在 v≥0.9444 接管；ratio=0.1 因 raw(v=1)=0.012＝地板 ⇒ **整段不踢**（＝无地板）', Math.abs(lowerBind(0.15) - 0.944444) < 1e-5 && [0.5, 0.8, 1].every((v) => Math.abs(POLICIES.lower(0.1).db(v) - POLICIES.none.db(v)) < 1e-15), `接管点：0.15→${lowerBind(0.15).toFixed(6)}／0.1→${lowerBind(0.1).toFixed(6)}（>1 ⇒ 永不接管）`);

/* ══════════════════════════ 11 · 写读数 ══════════════════════════ */
const md = (name, body) => fs.writeFileSync(path.join(OUT, name), body, 'utf8');
const patternCells = (e) => gen.PATTERNS.map((p) => pct(e.per[p].sustained)).join(' | ');
const PATTERN_HEAD = gen.PATTERNS.join(' | ');

/* floor.md */
{
  const rows = LADDER.map((v) => {
    const a = POLICIES.now.db(v);
    const b = POLICIES.none.db(v);
    return `| ${v.toFixed(2)} | ${n6(a)} | ${n6(b)} | ${a > b + 1e-15 ? `+${n6(a - b)}` : '0'} | ${pct(nowByV.get(v).overallSustained)} | ${pct(noneByV.get(v).overallSustained)} |`;
  }).join('\n');
  md('floor.md', `# R75 · ① 地板是怎么来的（源码＋数据件＋规格，逐处定位）

> 本单**只读**：产品源码、数据件、规格一个字没改（数据件 sha256 \`${dataSha}\`，与 R74 报告所记 \`86446b22…\` 同一件）。

## ①-a clamp 表达式（行号）

\`app/src/core/numeric/window-lines.ts\`：

| 行 | 原文 |
|---|---|
| ${String(fnLine)} | \`export function trendDeadbandOf(constants: WindowLineConstants, volatility: unknown): number {\` |
| ${String(rawLine)} | \`const raw = constants.deadbandBase * (1 - constants.kVolatility * requireInRange(volatility, 0, 1, '易感度（per_volatility＝P1 轴位）'));\` |
| ${String(floorLine)} | \`const floor = constants.deadbandBase * constants.deadbandFloorRatio;\` |
| ${String(clampLine)} | \`return raw < floor ? floor : raw;\` |

即 \`deadband = max( w0·(1−k·易感度), w0·0.2 )\`。**地板只做下界夹取**：\`raw < floor\` 是判据、\`floor\` 是取值。
同一表达式在 \`windowLineSetOf\` 第 ${String(srcLines.findIndex((l) => l.includes('const floored = constants.deadbandBase')) + 1)} 行又抄了一遍（只喂 \`readings.deadbandFloored\`／\`trendDeadbandFloor\`，不进任何判定）。

## ①-b 地板写在哪：数据件，不是代码

| 位置 | 值 |
|---|---|
| \`app/data/window-lines.json\` 第 ${String(w0DataLine)} 行 \`constants.deadbandBase\`（w0） | **${String(W0)}** |
| 同件第 ${String(ratioDataLine)} 行 \`constants.deadbandFloorRatio\` | **${String(RATIO)}** |
| ⇒ 地板＝w0×比例 | **${n6(FLOOR)}** |

源码里没有 0.12 字面；\`0.2\` 只在第 ${String(literal02Lines.join(','))} 行的注释里（「数据件 \`0.2\`」）⇒ 地板比例只能从数据件读，
加载时逐项校验（\`deadbandFloorRatio ∈ (0,1]\`，\`window-lines.ts:${String(srcLines.findIndex((l) => l.includes('deadbandFloorRatio 须在 (0,1]')) + 1)} 行）。

## ② 地板当初为什么定 w0·0.2 ——**仓内查不到依据**

1. **规格里没有地板**：\`team/spec-window-lines.md\` §二 ②（第 31–35 行）原文只有
   \`trendDeadband = w0 · (1 − k_vol · normalize(易感度))\`，**没有 max／没有地板**；全文命中「地板／floor」＝**${String(specHasFloor)}**。
   ⇒ §二 **不是**「补丁②」的出处：补丁②不在这份规格里。
2. **地板来自 R62 简报的「四个补丁」**：数据件 \`_meta.shapeSource\` 原文「R62 简报 §一 给的形式与四个补丁」；
   源码头注释第 18–29 行「四个补丁」里，补丁②只有一句「**最窄不得低于** \`w0·deadbandFloorRatio\`（数据件 0.2）」——是**重述**，不是理由。
3. **简报不在仓里**：全仓 grep「R62 简报」只命中数据件那句 shapeSource，没有正文可查 ⇒ 0.2 的来路在仓内**不可追溯**。
4. **校准明确跳过它**：\`app/scripts/r71-calibrate.mjs:425\` 原文「三个补丁数｜floor ${String(RATIO)}／1–12｜同左｜**不校（补丁，非待校常量）**」。
5. \`kVolatility\` 同样被 R71 标「不校（无判据涉及；沿用）」。

**结论（可反驳）**：0.2 是**未登记依据的团队初值**。推翻它只需指到 spec §二 或任一报告／台账里写了理由的那一处——目前仓内没有。

## ③ 若地板不存在，高易感度一侧的死区会小到什么程度

> 现场算：\`max(w0(1−kv), w0·0.2)\` vs \`w0(1−kv)\`（w0=${String(W0)}、k=${String(KV)}）。**v\*=(1−0.2)/0.9=${vStar.toFixed(6)}**。

| 易感度 | 死区·有地板 | 死区·无地板 | 地板多顶的量 | 触发·有地板 | 触发·无地板 |
|---|---|---|---|---|---|
${rows}

- 死区值：v=1 时无地板 **0.012**＝有地板 **0.024** 的一半；v=0.9 差 0.0012。
- **触发率：抽掉地板一格都没变**（0.9／0.95／1.0 三格都是 ${pct(nowByV.get(1).overallSustained)}）⇒「压平」只发生在**死区值**上，
  触发率这半边不归地板管（原因见 \`risk.md §b\` 的死区扫描）。

## ④ 一句话

地板是 R62 简报带来的、R71 明确不校的团队初值，仓内无依据；它把 v≥${vStar.toFixed(6)} 的死区锁死在 ${n6(FLOOR)}，
但**这一锁在这批样本上不改变任何触发率读数**。
`);
}

/* grad.md */
{
  const rows = LADDER.map((v) => `| ${v.toFixed(2)} | ${n6(POLICIES.now.db(v))} | ${n6(POLICIES.none.db(v))} | ${pct(nowByV.get(v).overallSustained)} | ${pct(noneByV.get(v).overallSustained)} | ${pct(nowByV.get(v).overallPushed)} | ${pct(noneByV.get(v).overallPushed)} |`).join('\n');
  md('grad.md', `# R75 · 有／无地板：死区表与触发率

> 同一批样本（\`_tmp/r71/gen.mjs\` 确定性 300 轮；测量窗口 184 ＝ normal 121／cold 21／soothed 21／hotcold 21）。
> 触发口径＝**任一维** \`sustainedHigh\` 成立（与 R71／R73／R74 逐字相同）。
> 「无地板」＝去掉 \`max(·, w0·0.2)\` 的下界（脚本内一行反事实；产品件与数据件未动）。

| 易感度 | 死区·有地板 | 死区·无地板 | 触发·有地板 | 触发·无地板 | 触发∧未被安抚·有 | ·无 |
|---|---|---|---|---|---|---|
${rows}

- 现制列复现 R74：${R74_LADDER.map((v) => pct(nowByV.get(v).overallSustained)).join(' ／ ')}（R74 记 26.6%／31.0%／34.2%／34.2%／34.2%）。
- **死区在 v≥${vStar.toFixed(6)} 恒定 ${n6(FLOOR)}**（0.9／0.95／1.0 三格同值）；无地板一侧全程单调（0.12→0.012）。
- **但触发率两列逐格相同**：差 **${pp(noneByV.get(1).overallSustained - nowByV.get(1).overallSustained)}**（易感度 1.0 处也是 0）。
  ⇒「跟着人变」在死区值上确实断了，**在触发率上一直没有断过、也一直没有生效过**（见 \`risk.md §c\`）。
`);
}

/* risk.md */
{
  const driftRows = WINDOW_DIMS.map((dim) => {
    const deltas = [];
    const sigmas = [];
    for (const cell of CELLS) {
      if (cell.pattern !== 'normal') continue;
      const mean = pick(stats.winMean(cell.window, dim));
      deltas.push(Math.abs(mean - resting[dim]));
      sigmas.push(cell.sigma[dim]);
    }
    const q = (arr, p) => {
      const s = [...arr].sort((a, b) => a - b);
      return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
    };
    return `| ${dim} | ${n6(resting[dim])} | ${n6(q(deltas, 0.5))} | ${n6(q(deltas, 0.9))} | ${n6(Math.max(...deltas))} | ${q(sigmas, 0.9).toExponential(1)} |`;
  }).join('\n');
  const sweepRows = sweep.map((r) => `| ${String(r.d)} | ${pct(r.e.overallSustained)} | ${pct(r.e.overallPushed)} | ${patternCells(r.e)} | ${String(r.e.chanMean)}／${String(r.e.chanFreq)} |`).join('\n');
  md('risk.md', `# R75 · ④ 风险面：死区过小会怎样（同一批样本的读数）

## a · 现有两档的触发率（有／无地板，易感度 0.9–1.0）

| 易感度 | 死区·无地板 | 触发·无地板 | 触发·有地板 | 差 |
|---|---|---|---|---|
${[0.8, 0.9, 0.95, 1].map((v) => `| ${v.toFixed(2)} | ${n6(POLICIES.none.db(v))} | ${pct(noneByV.get(v).overallSustained)} | ${pct(nowByV.get(v).overallSustained)} | ${pp(noneByV.get(v).overallSustained - nowByV.get(v).overallSustained)} |`).join('\n')}

**会不会「>80%」？不会。** 无地板时最高 ${pct(Math.max(...LADDER.map((v) => noneByV.get(v).overallSustained)))}。

## b · 死区扫描（关键读数）：触发率对死区**整段不敏感**，只在 δ=0 有悬崖

把死区换成与人格无关的常数 δ（其余一切不变），逐档重算：

| δ | 触发率 | 触发∧未被安抚 | ${PATTERN_HEAD} | 均值／频率通道命中（窗口数） |
|---|---|---|---|---|---|---|---|---|---|
${sweepRows}

- **平台**：δ ∈ [${String(flatBand[0])}, ${String(flatBand[flatBand.length - 1])}] 内触发率恒 **${pct(plateauRate)}**（＝${String(Math.round(sweep.find((r) => r.d === 0.024).e.overallSustained * CELLS.length))}/${String(CELLS.length)} 个窗口），
  「触发∧未被安抚」在 δ ∈ [0.001, 0.024] 内也恒 **${pct(sweep.find((r) => r.d === 0.024).e.overallPushed)}**（到 δ=0.04 才变 ${pct(sweep.find((r) => r.d === 0.04).e.overallPushed)}）。
  现制的 0.024 与无地板的 0.012 **都在这条平台里** ⇒ 两档读数必然相同（\`grad.md\` 两列逐格相同，原因在这里）。
- 平台的**成因**：这批样本是双峰的——normal 模式十维**逐维恒在静息**（振幅 0），其余三模式的值远离静息。
  于是任何一个正死区都把 normal 全挡住（0%）、把其余三模式全放过（各 100%）⇒ 触发率只由样本构成决定（${pct(63 / 184)}＝63/184），与死区大小无关。
- **悬崖**：δ=0 时出现线＝静息 ⇒ \`winFreq\` 判 \`value >= level\`（\`window-stats.ts\` winFreq 原文 \`value >= level\`）⇒ **停在静息也算出现** ⇒ 十维 \`win_freq=1.000\` 恒过频率线 ⇒ 触发率 **${pct(sweep[0].e.overallSustained)}**。
  δ=0.001 就掉回 ${pct(sweep.find((r) => r.d === 0.001).e.overallSustained)}：**悬崖只有 0.001 宽**。
- δ 继续加大到 0.08／0.12／0.16 才见回落（${pct(sweep.find((r) => r.d === 0.08).e.overallSustained)}／${pct(sweep.find((r) => r.d === 0.12).e.overallSustained)}／${pct(sweep.find((r) => r.d === 0.16).e.overallSustained)}）——那已经不是「地板取多少」的问题，而是「死区整体抬到能压住真实事件」。

## c · 死区与「正常往来本身的漂移」比量纲

normal 模式（121 窗口）\`|win_mean − 静息|\` 与窗口内 σ：

| 维 | 静息 | P50 | P90 | max | σ 的 P90 |
|---|---|---|---|---|---|
${driftRows}

- **十维全 0**：这批样本的 normal 模式里没有「日常漂移」可测（gen 的 normal 句子判成「平」⇒ 推动 0）。
  ⇒ 用本批样本**无法**给地板做量纲校准（「该多大」在这批数据上不可辨识），这也是 R71 把 0.2 标成「不校」的实际后果。
- 因此「风吹草动就判」在本批样本上的唯一可测形态是 b 表的**悬崖**（δ→0 时 100%），不是缓坡。

## d · 一句话

无地板不会到 80%（最高 ${pct(noneByV.get(1).overallSustained)}），也不会抬高 normal 的误判（0% 不变）；
风险面真正的硬边界是 **δ=0**（出现线落到静息 ⇒ 结构性恒真 100%），而 0.012 与 0.024 之间**没有可测差别**。
`);
}

/* options.md */
{
  const ladderTable = (label, dbLabel, evalOf) => {
    const rows = LADDER.map((v) => `| ${v.toFixed(2)} | ${dbLabel(v)} | ${pct(evalOf(v).overallSustained)} | ${patternCells(evalOf(v))} |`).join('\n');
    return `### ${label}\n\n| 易感度 | 死区 | 触发率 | ${PATTERN_HEAD} |\n|---|---|---|---|---|---|---|\n${rows}\n`;
  };
  const body = `# R75 · 甲乙丙三种处理的梯度试算（只算不改）

> 同一批样本、184 窗口；三种处理都只在脚本里替换「死区那一个数」，判定与四量走产品件。
> 所有反事实**不落地**：产品源码、数据件一字未动；w0／k 仍待所有者确认。

## 基线参考（下面三案都对着这两行比）

${ladderTable('现制（地板 0.2）', (v) => n6(POLICIES.now.db(v)), (v) => nowByV.get(v))}
${ladderTable('无地板', (v) => n6(POLICIES.none.db(v)), (v) => noneByV.get(v))}

## 甲 · 地板按人变：\`地板＝w0·(1 − k2·易感度)\`

⇒ 有效死区＝\`max(w0(1−kv), w0(1−k2·v))＝w0·(1 − min(k,k2)·v)\`，k2<k 时**全段线性、无压平段**。

${VARY_K2.map((k2) => ladderTable(`甲·k2=${String(k2)}（等价于把 k 从 ${String(KV)} 换成 ${String(k2)}）`, (v) => n6(POLICIES.vary(k2).db(v)), (v) => varyByV.get(k2).get(v))).join('\n')}

- 甲 的**代数身份**：k2<k ⇒ 对所有 v>0 都有 \`w0(1−kv) < w0(1−k2·v)\` ⇒ 地板**从 v=0 起就接管**，甲 的实读就是 \`w0·(1−k2·v)\`，
  也就是**「把 k 从 ${String(KV)} 改成 k2」**。形状上：保住全段随人变，代价是**灵敏度幅度变小**（v=1 的死区从 0.012 抬到 \`w0(1−k2)\`）。
- 甲 的读数（可反驳点）：v=0.2 时 现制 ${pct(nowByV.get(0.2).overallSustained)} → k2=0.8 ${pct(varyByV.get(0.8).get(0.2).overallSustained)}／k2=0.7 ${pct(varyByV.get(0.7).get(0.2).overallSustained)}／k2=0.5 ${pct(varyByV.get(0.5).get(0.2).overallSustained)}；
  ⇒ **甲 不是「零改动」**：它把中低段整体变钝（k2 越小越钝）。

## 乙 · 取消地板，死区下限＝该维噪声带（窗口内 σ × 系数）

**先给判决：否掉。两条，各自独立。**

1. **缺数据支撑（实测）**：样本里三个固定维（\`${pinned.join('／')}\`）不用句子推动 ⇒ 窗口内**振幅恒 0**（实测 range＝${pinned.map((d) => String(pinnedRange[d])).join('／')}），
   算出来的 σ 只剩**浮点尾数**（${pinnedRead.map((r) => `${r.dim.slice(4)}=${r.sigma.toExponential(1)}`).join('／')}）。
   于是出现线落在静息（或静息+1e-17）：\`win_freq\` 在 **1.000** 与 **0.000** 之间跳，
   而这由 1e-17 决定（\`f(静息)\`＝${pinnedRead.map((r) => String(r.fAtResting)).join('／')}，\`f(静息+σ)\`＝${pinnedRead.map((r) => String(r.fAtRestingPlusSigma)).join('／')}）。
   ⇒ 乙 把死区的量纲绑在「噪声」上，而噪声为 0 的维恰恰是结构上恒定的维，乘任何系数还是 0。
2. **接线顺序阻断（与数据无关）**：产品件建线时**拿不到被判窗口**——\`adapters/turn-feed.ts:165 windowLinesOfSnapshot(snapshotRaw)\` →
   \`windowLineSetOf(constants, {承诺／易感度／恢复速度／静息})\`。要让死区吃窗口 σ，必须把窗口先喂进线 ⇒ **判据用到被判对象自身**（越吵越不判），
   且会把「线」从「人格的函数」变成「样本的函数」（spec §四 的方向：线的自变量是**她自己的参数**，不是这段窗口）。

${NOISE_C.map((c) => ladderTable(`乙·${String(c)}σ（σ 取该窗口该维标准差）`, () => `逐窗口·${String(c)}σ`, (v) => noiseByV.get(c).get(v))).join('\n')}

- 乙 的读数就是「跑偏」的形态：1σ ⇒ 易感度 0 时也 ${pct(noiseByV.get(1).get(0).overallSustained)}（人格不影响它，因为它不再吃易感度）；3σ ⇒ 易感度 0.2 时 ${pct(noiseByV.get(3).get(0.2).overallSustained)}（死区被窗口自己的散度顶大，越剧烈越不判）。

## 丙 · 保留地板但降低

地板＝w0·ratio；**接管点 v\*＝(1−ratio)/k**：ratio=0.2 → ${(1 - 0.2).toFixed(3)}/0.9＝${((1 - 0.2) / 0.9).toFixed(6)}；ratio=0.15 → ${((1 - 0.15) / 0.9).toFixed(6)}；ratio=0.1 → ${((1 - 0.1) / 0.9).toFixed(6)}（**>1 ⇒ 永不接管**）。

${LOWER_R.map((r) => ladderTable(`丙·ratio=${String(r)}（地板 ${n6(W0 * r)}，接管点 v≥${((1 - r) / 0.9).toFixed(6)}${r === 0.1 ? '，实际永不接管' : ''}）`, (v) => n6(POLICIES.lower(r).db(v)), (v) => lowerByV.get(r).get(v))).join('\n')}

- 丙 的**代价**：ratio ≤ 0.1 与「无地板」**逐位相同**（raw(v=1)=${n6(W0 * (1 - KV))} ≥ 地板）⇒ 「降低地板」在这一组 w0／k 下没有中间态，只有「压平 v≥0.889」与「一次都不生效」两种。
- ratio=0.15 是唯一真正的中间档：压平段从 v≥0.889 缩到 v≥0.944（只剩最上端 5.6% 的区间被压平）。
- 三档在触发率上都不可分辨（平台）。

## 三方案横向（易感度 1.00 一格）

| 方案 | 死区@v=1 | 触发率 | ${PATTERN_HEAD} | 随人变到 v=1？ | 保留下界（>0）？ |
|---|---|---|---|---|---|---|---|---|---|
|---|---|---|---|---|---|
| 现制（0.2） | ${n6(FLOOR)} | ${pct(nowByV.get(1).overallSustained)} | ${patternCells(nowByV.get(1))} | 否（v≥0.889 断） | 是 |
| 甲·k2=0.8 | ${n6(W0 * 0.2)} | ${pct(varyByV.get(0.8).get(1).overallSustained)} | ${patternCells(varyByV.get(0.8).get(1))} | **是** | 是（≥0.024） |
| 甲·k2=0.5 | ${n6(W0 * 0.5)} | ${pct(varyByV.get(0.5).get(1).overallSustained)} | ${patternCells(varyByV.get(0.5).get(1))} | **是** | 是 |
| 乙·3σ | 逐窗口（固定维＝0） | ${pct(noiseByV.get(3).get(1).overallSustained)} | ${patternCells(noiseByV.get(3).get(1))} | 否（不吃易感度） | 否（固定维＝0） |
| 丙·ratio=0.15 | ${n6(W0 * 0.15)} | ${pct(lowerByV.get(0.15).get(1).overallSustained)} | ${patternCells(lowerByV.get(0.15).get(1))} | 否（v≥0.944 断） | 是 |
| 丙·ratio=0.1 | ${n6(W0 * 0.1)} | ${pct(lowerByV.get(0.1).get(1).overallSustained)} | ${patternCells(lowerByV.get(0.1).get(1))} | 是（＝无地板） | 否（永不接管） |
| 无地板 | ${n6(POLICIES.none.db(1))} | ${pct(noneByV.get(1).overallSustained)} | ${patternCells(noneByV.get(1))} | **是** | 否 |
`;
  md('options.md', body);
}

/* judge.md */
{
  md('judge.md', `# R75 · 三问的回答（每条都给可反驳的读数）

## 前置更正：先把「压平」定位到正确的层级

R74 的读数「易感度 0.5／0.8／0.95 ⇒ 34.2%／34.2%／34.2%」是实测，本单复现一致（检查项④）；
但**它的成因不是地板**：把地板抽掉，这三点仍是 34.2%（检查项⑩），死区变成 0.066／0.0336／0.0228——三档都落在死区轴的同一段**平台**里（\`risk.md §b\`：δ∈[0.001,0.06] 触发率恒 34.2%）。
平台由样本结构造成：normal 模式十维**逐维恒在静息**，其余三模式远离静息 ⇒ 任何正死区都给出同一读数 63/184。
⇒ **「地板把高易感度压平」在死区值上成立（v≥0.889 恒 0.024），在触发率上不成立。**
这也是 R73 校准「不可辨识」（1479 点全可行）的同一件事。

## ① 三种里哪种最符合「跟着人变」且不至于「风吹草动就判」

**答：甲（地板按人变，\`floor(v)=w0(1−k2·v)\`），k2 待所有者确认；不选乙；丙只作退让档。**

- **甲**：唯一让死区**全段随人变**且保留一个**随人走的正下界**（k2<1 ⇒ \`w0(1−k2)>0\`，δ 永不为 0 ⇒ 不触发 δ=0 的悬崖）。
  代数身份是「k 从 ${String(KV)} 改成 k2」⇒ 读数会变（k2=0.8 时 v=0.2 的触发率 ${pct(nowByV.get(0.2).overallSustained)}→${pct(varyByV.get(0.8).get(0.2).overallSustained)}，变钝），但没有新风险：仍是纯函数、仍吃人格参数、仍有正下界。
- **乙 否掉**：固定维 σ 只剩浮点尾数（${pinnedRead.map((r) => r.sigma.toExponential(1)).join('／')}）⇒ 出现线＝静息 ⇒ \`win_freq\` 在 1.000／0.000 之间由 1e-17 决定（检查项⑭）；
  且产品件建线时拿不到被判窗口（\`turn-feed.ts:165\`）⇒ 要么改接线顺序、要么自指。**数据支撑与结构支持两条都不成立。**
- **丙 不作首选**：ratio ≤ 0.1 与无地板逐位相同（永不接管）——「降低地板」在这一组 w0／k 下没有中间态；
  ratio=0.15 只把压平段从 v≥0.889 缩到 v≥0.944，**压平仍在**，方向不对（仍是常数地板）。
- **可反驳条件**：若有人给出「死区值应当恒为常数」的理由（例如出现线必须与人格无关），甲即被推翻；
  spec §二 ② 的方向是「易感度越高死区越小」，本单没有找到任何一处说「上端要压平」。

## ② 地板的真正作用是什么（防误判？防除零？）

**答：都不是「防误判的量级调节」，而是「防止出现线退到静息」这条结构性硬边界；而它现在这个常数形态是错的粒度。**

- **不是防除零**：\`k=${String(KV)}\`、易感度域 \`[0,1]\`（越界即抛）⇒ raw ≥ \`w0(1−0.9)=${n6(W0 * 0.1)}\` 恒 > 0；地板从不承担「避免 0」。
- **是防结构恒真**：\`winFreq\` 判 \`value >= level\`（\`core/numeric/window-stats.ts\` 原文）。出现线一旦落到静息，**停在静息也算出现** ⇒ 该维 \`win_freq=1.000\` 恒过频率线 ⇒ 触发率 100%（\`risk.md §b\` 的 δ=0 行，实测 ${pct(sweep[0].e.overallSustained)}，184/184 窗口）。
  实测悬崖只 0.001 宽（δ=0.001 ⇒ ${pct(sweep.find((r) => r.d === 0.001).e.overallSustained)}）⇒ 需要的只是「死区严格大于 0」，**不需要 0.024 这么大**。
- **不是防误判（本批样本上测不出量级）**：normal 模式的日常漂移在这批样本里全 0（\`risk.md §c\`），
  所以「死区该多大才不被日常噪声越过」**无法用本批数据校准**；δ 在 0.001–0.06 之间任何值读数相同。
- **结论**：地板该有（要挡住 δ=0 这条悬崖，也要给真实事件留余量），但「按常数、且大到 0.2·w0」没有依据 ⇒ 应该按人变（甲）。

## ③ 若结论是「地板保留但按人变」⇒ k2 的取值依据

**本单不给 k2 定值（常量仍待所有者确认）；给三条依据与一条可复算规则。**

1. **形状约束**：\`0 < k2 < k\`（k2 ≥ k ⇒ 地板永不接管、甲退化成现制；k2 → 0 ⇒ 上端死区→w0＝0.12，把高易感度的人压成最钝）。k2=1 不被允许（那时 \`w0(1−1)=0\` ⇒ δ=0 悬崖）。
2. **上端锚点**：要让 v=1 的死区**等于今天的 0.024**，解 \`w0(1−k2)=0.024\` ⇒ **k2=0.8**。但注意（可反驳点）：
   甲 的代数身份是「k→k2」，所以 k2=0.8 会**把中低段整体抬高**（v=0.2：0.0984→0.108，触发 ${pct(nowByV.get(0.2).overallSustained)}→${pct(varyByV.get(0.8).get(0.2).overallSustained)}）⇒
   它是「上端不动、中段变钝」，**不是零改动**。
3. **可复算规则（供所有者裁）**：在**能显出差别**的样本上（本批不能），取「让 v=1 的死区＝该维正常往来漂移 P90」的最大 k2；
   本批样本 P90 全 0（\`risk.md §c\`）⇒ 该规则在本批上退化为 k2=1（不合法）⇒ **必须等有真实漂移的样本才能定**，本单不拍。
4. **代价（如实登记）**：甲 必然把灵敏度幅度压小（k2=0.8 ⇒ 死区从 0.12 只降到 0.024，幅度 5×；现制无地板一侧是 10×）。
   若所有者要「上端更钝」，k2 更小；要「上端更灵」，k2 更接近 1（但 k2→1 时 δ(1)→0 ⇒ 逼近 δ=0 悬崖）。三者可由 \`options.md\` 三张表逐格复核。

## 一句话

地板是 R62 带来的、仓内无依据、R71 明确不校的团队初值；它真正挡住的是「出现线落到静息 ⇒ win_freq 的 \`>=\` 恒真」这条结构性悬崖（实测 100% 触发），
而**不是**触发率随人变——触发率的平台是样本结构造成的，抽掉地板也不动。
所以：地板该留、应按人变（甲），k2 的候选区间 0.5–0.8（取 0.8 时上端死区锚定今天的 0.024），**k2 仍待所有者确认**。
`);
}

fs.writeFileSync(path.join(OUT, 'checks.log'), `${log.join('\n')}\n`, 'utf8');
console.log(`\nR75 CHECK: ${pass} PASS / ${fail} FAIL`);
console.log('读数：_tmp/r75/{floor,grad,risk,options,judge}.md');
if (fail > 0) process.exit(1);
