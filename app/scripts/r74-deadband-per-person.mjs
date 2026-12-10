#!/usr/bin/env node
/**
 * app/scripts/r74-deadband-per-person.mjs —— 〔R74〕**死区随人变：逐人逐维**
 *
 * 被测物（全是产品路径上的真件，脚本只喂夹具、不另写第二个死区函数）：
 * ```
 * ① 逐人逐维死区   core/numeric/window-lines.js:deadbandByDimOf → trendDeadbandOf（同一个既有函数）
 * ② 出现线         windowLineSetOf 的 freqLevelByDim（＝静息 ＋ 逐人逐维死区，两条通道共用）
 * ③ 判定           windowVerdictsOf（「持续偏高」三态）＋ winMean／winFreq／winPeak／winRecovery
 * ④ 缺人格         adapters/window-lines-wire.js:windowLinesOfSnapshot（报缺）＋ core 的三态出口
 * ```
 * 样本：`_tmp/r71/gen.mjs` 的确定性 300 轮（与 R71／R73 **同一批**；先与 `_tmp/r71/samples.json` 对账）。
 * 两个人格**只差易感度**（`per_volatility`）：高 0.90／低 0.20 —— 样本、静息、承诺、恢复速度全部相同，
 * 这样触发率的差别**只能**来自死区（＝本单要证的那一件事）。
 *
 * 产出（`_tmp/r74/`）：`persona.md`（①）｜`det.md`（②）｜`neg.md`（③）｜`consts.md`（w0／k 现值与来路）
 * 用法（仓根）：`$n app/scripts/r74-deadband-per-person.mjs`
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
const OUT = path.join(ROOT, '_tmp', 'r74');
fs.mkdirSync(OUT, { recursive: true });

const lines = await import(dist('core/numeric/window-lines.js'));
const wire = await import(dist('adapters/window-lines-wire.js'));
const readingsMod = await import(dist('adapters/window-readings.js'));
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
const pick = (res) => (res.status === 'resolved' ? res.value : null);

/* ── 0 · 常量（唯一来源 app/data/window-lines.json；不在脚本里另写一份） ── */
const DATA_FILE = path.join(ROOT, 'app', 'data', 'window-lines.json');
const dataRaw = fs.readFileSync(DATA_FILE, 'utf8').replace(/^\uFEFF/u, '');
const constRead = lines.loadWindowLineConstants('app/data/window-lines.json');
const C = constRead.constants;
const dataSha = sha256(dataRaw);
const srcFile = path.join(ROOT, 'app', 'src', 'core', 'numeric', 'window-lines.ts');
const srcText = fs.readFileSync(srcFile, 'utf8');
const meta = { status: constRead.status, file: constRead.file, calibrateBy: constRead.calibrateBy };

/* ── 1 · 样本（同一批 300 轮；先与盘上 samples.json 对账） ── */
const initParams = readJson(path.join(ROOT, '_tmp', 'r71', 'init-params.json'));
const baseProfile = readJson(path.join(ROOT, '_tmp', 'r71', 'init-profile.json'));
const resting = initParams.resting;
const commitment = baseProfile.commitment;
const recoverySpeed = baseProfile.recoverySpeed;
const WINDOW = gen.WINDOW;
const WINDOW_DIMS = stats.WINDOW_DIMENSIONS;

const samples = await gen.generateAll(initParams);
const dumped = readJson(path.join(ROOT, '_tmp', 'r71', 'samples.json'));
let maxDiff = 0;
for (const pattern of gen.PATTERNS) {
  const a = samples[pattern];
  const b = dumped[pattern];
  if (a.length !== b.length) throw new Error(`样本长度不一致：${pattern} ${a.length} vs ${b.length}`);
  for (let i = 0; i < a.length; i += 1) {
    for (const dim of Object.keys(a[i].emotion)) maxDiff = Math.max(maxDiff, Math.abs(a[i].emotion[dim] - b[i].emotion[dim]));
  }
}
check('样本对账：同一批生成器重跑 vs _tmp/r71/samples.json（同一批样本；差在浮点尾数，不是新样本）', maxDiff < 1e-6, `最大差 ${maxDiff}＝R73 探针记的同一个数（_tmp/r73/numbers.json:meta.sampleReconcileMaxAbsDiff）⇒ 早于本单存在；两人格用的是**同一份**重新生成的样本，A/B 之差只来自死区`);

/* ── 2 · 两个人格（只差易感度） ── */
const PERSONAS = [
  { id: 'P-高易感度', volatility: 0.9, note: '易感度 0.90（＝personaAxes.P1）' },
  { id: 'P-低易感度', volatility: 0.2, note: '易感度 0.20（＝personaAxes.P1）' },
];

const windowOf = (pattern, rows, t) => rows.slice(t - WINDOW + 1, t + 1).map((r) => ({ roundIndex: r.round, atEpochSeconds: r.round, values: r.emotion }));

/**
 * 跑一个人格：产品四根线 → 既有四量 → windowVerdictsOf。
 * 触发口径与 R71／R73 逐字相同：**任一维** `pushed` ⇒ 该窗口触发。
 */
function evaluate(persona) {
  const set = lines.windowLineSetOf(
    C,
    { commitment, volatility: persona.volatility, recoverySpeed, resting },
    meta,
  );
  const out = {
    persona: persona.id,
    volatility: persona.volatility,
    trendDeadband: set.trendEpsilon,
    deadbandSlope: set.readings.deadbandSlope, // 〔R76〕死区斜率 k2（旧 `deadbandFloored` 已删）
    freqLine: set.readings.freqLine,
    recoveryRounds: set.recoveryRounds,
    deadbandByDim: set.deadbandByDim,
    freqLevelByDim: set.freqLevelByDim,
    windows: [],
  };
  for (const pattern of gen.PATTERNS) {
    const rows = samples[pattern];
    for (let t = WINDOW - 1; t < rows.length; t += 1) {
      const window = windowOf(pattern, rows, t);
      const winMean = {};
      const winFreq = {};
      const winPeak = {};
      const winRecovery = {};
      for (const dim of WINDOW_DIMS) {
        const mean = pick(stats.winMean(window, dim));
        if (mean !== null) winMean[dim] = mean;
        const freq = pick(stats.winFreq(window, dim, set.freqLevelByDim[dim]));
        if (freq !== null) winFreq[dim] = freq;
        const peak = pick(stats.winPeak(window, dim));
        if (peak !== null) winPeak[dim] = peak;
        const recovery = pick(stats.winRecovery(window, dim, set.recoveryLowBandByDim[dim], set.recoveryRounds));
        if (recovery !== null) winRecovery[dim] = recovery;
      }
      const verdicts = lines.windowVerdictsOf({
        dims: WINDOW_DIMS,
        freqLine: set.readings.freqLine,
        freqLevelByDim: set.freqLevelByDim,
        win_mean: winMean,
        win_freq: winFreq,
        win_peak: winPeak,
        win_recovery: winRecovery,
        lowBandByDim: set.recoveryLowBandByDim,
      });
      out.windows.push({
        pattern,
        round: rows[t].round,
        sustainedHighDims: verdicts.filter((v) => v.sustainedHigh === true).map((v) => v.dim),
        undecidableDims: verdicts.filter((v) => v.sustainedHigh === null).map((v) => v.dim),
        pushedDims: verdicts.filter((v) => v.pushed).map((v) => v.dim),
        sustainedHigh: verdicts.some((v) => v.sustainedHigh === true),
        undecidable: verdicts.some((v) => v.sustainedHigh === null),
        pushed: verdicts.some((v) => v.pushed),
      });
    }
  }
  return out;
}

const rateOf = (ev, pattern, field) => {
  const rows = ev.windows.filter((w) => w.pattern === pattern);
  return rows.filter((w) => w[field]).length / rows.length;
};
const overallOf = (ev, field) => ev.windows.filter((w) => w[field]).length / ev.windows.length;
const dimHitOf = (ev, pattern, dim) => {
  const rows = ev.windows.filter((w) => w.pattern === pattern);
  return rows.filter((w) => w.sustainedHighDims.includes(dim)).length / rows.length;
};

const evals = PERSONAS.map(evaluate);

/* ── ① 同样本、两个人格 ⇒ 触发率不同且 高 > 低 ── */
const hi = evals[0];
const lo = evals[1];
const rateTable = gen.PATTERNS.map((pattern) => ({
  pattern,
  hiSustained: rateOf(hi, pattern, 'sustainedHigh'),
  loSustained: rateOf(lo, pattern, 'sustainedHigh'),
  hiPushed: rateOf(hi, pattern, 'pushed'),
  loPushed: rateOf(lo, pattern, 'pushed'),
  n: hi.windows.filter((w) => w.pattern === pattern).length,
}));
const hiOverallSustained = overallOf(hi, 'sustainedHigh');
const loOverallSustained = overallOf(lo, 'sustainedHigh');
const hiOverallPushed = overallOf(hi, 'pushed');
const loOverallPushed = overallOf(lo, 'pushed');

check('① 死区随人变：两人格的死区不是同一个数', hi.trendDeadband !== lo.trendDeadband, `高 ${n6(hi.trendDeadband)} / 低 ${n6(lo.trendDeadband)}`);
check('① 逐维死区表按维展开（每维一格），且每格＝该人格的死区', WINDOW_DIMS.every((dim) => hi.deadbandByDim[dim] === hi.trendDeadband && lo.deadbandByDim[dim] === lo.trendDeadband), `维数 ${Object.keys(hi.deadbandByDim).length}`);
check('① 「持续偏高」触发率 高 > 低（同样本）', hiOverallSustained > loOverallSustained, `${pct(hiOverallSustained)} > ${pct(loOverallSustained)}`);
check('① 「持续偏高 ∧ 未被安抚」触发率 高 > 低（同样本）', hiOverallPushed > loOverallPushed, `${pct(hiOverallPushed)} > ${pct(loOverallPushed)}`);
check('① 两个人格逐窗口判定不是逐位相同（差别真的来自死区）', JSON.stringify(hi.windows.map((w) => w.sustainedHigh)) !== JSON.stringify(lo.windows.map((w) => w.sustainedHigh)));

/* ① 加强读数：易感度梯度 ⇒ 触发率单调（死区随人变，不是「两个数碰巧不同」） */
const LADDER = [0, 0.2, 0.5, 0.8, 0.95];
const ladder = LADDER.map((volatility) => {
  const ev = evaluate({ id: `易感度 ${volatility}`, volatility });
  return { volatility, deadband: ev.trendDeadband, sustained: overallOf(ev, 'sustainedHigh'), pushed: overallOf(ev, 'pushed'), ev };
});
const ladderMonotone = ladder.every((row, index) => index === 0 || row.sustained >= ladder[index - 1].sustained);
check('① 易感度梯度 ⇒ 「持续偏高」触发率单调不减（易感度越高 ⇒ 死区越窄 ⇒ 越容易判出）', ladderMonotone, ladder.map((r) => `${r.volatility}:${pct(r.sustained)}`).join(' / '));

/* persona.md */
{
  const rows = rateTable.map((r) => `| ${r.pattern} | ${r.n} | ${pct(r.hiSustained)} | ${pct(r.loSustained)} | ${pct(r.hiPushed)} | ${pct(r.loPushed)} |`);
  const dimRows = WINDOW_DIMS.map((dim) => `| ${dim} | ${n6(resting[dim])} | ${n6(hi.deadbandByDim[dim])} | ${n6(hi.freqLevelByDim[dim])} | ${n6(lo.deadbandByDim[dim])} | ${n6(lo.freqLevelByDim[dim])} |`);
  const hitRows = [];
  for (const pattern of gen.PATTERNS) {
    for (const dim of WINDOW_DIMS) {
      const h = dimHitOf(hi, pattern, dim);
      const l = dimHitOf(lo, pattern, dim);
      if (h === 0 && l === 0) continue;
      hitRows.push(`| ${pattern} | ${dim} | ${pct(h)} | ${pct(l)} |`);
    }
  }
  const md = `# R74 · ① 同样本、两个人格：死区随人变

> 样本：\`_tmp/r71/gen.mjs\` 确定性 300 轮（normal 150／cold 50／soothed 50／hotcold 50），测量窗口＝每模式从第 ${WINDOW} 轮起
> （normal ${rateTable[0].n}／cold ${rateTable[1].n}／soothed ${rateTable[2].n}／hotcold ${rateTable[3].n} 个窗口）。
> 两个人格**只差易感度**（\`initParams.personaAxes.P1\`＝\`per_volatility\`）：高 0.90 vs 低 0.20；
> 样本序列、静息、承诺（${n6(commitment)}）、恢复速度（${n6(recoverySpeed)}）**全部相同** ⇒ 触发率之差只能来自死区。
> 死区＝**既有 ② 号函数** \`trendDeadbandOf\`（逐维各调一次，见 \`deadbandByDimOf\`）；出现线＝该维静息 ＋ 该人格该维死区。
> 常量：w0=${n6(C.deadbandBase)}／k=${n6(C.kVolatility)}（\`app/data/window-lines.json\`，**未改**，见 \`consts.md\`）。
> 频率线 ${n6(hi.freqLine)}（两人格同，承诺同）；回落轮数 ${hi.recoveryRounds}（两人格同，恢复速度同）。

## 触发率（三行口径都列，别混）

| 模式 | 窗口数 | 持续偏高·高 | 持续偏高·低 | 持续偏高∧未被安抚·高 | 持续偏高∧未被安抚·低 |
|---|---|---|---|---|---|
${rows.join('\n')}
| **合计** | ${hi.windows.length} | **${pct(hiOverallSustained)}** | **${pct(loOverallSustained)}** | **${pct(hiOverallPushed)}** | **${pct(loOverallPushed)}** |

- 差（高−低）：持续偏高 **+${((hiOverallSustained - loOverallSustained) * 100).toFixed(1)}pp**；持续偏高∧未被安抚 **+${((hiOverallPushed - loOverallPushed) * 100).toFixed(1)}pp**。
- 「未被安抚」这一腿与人格无关（落点 α 与回落轮数两人格相同）⇒ 上表两列之差**全部**来自「持续偏高」。

## 逐维死区值对照（死区＝w0·(1−k·易感度)，出现线＝静息＋死区）

| 维 | 静息 | 死区·高（易感度 0.90） | 出现线·高 | 死区·低（易感度 0.20） | 出现线·低 |
|---|---|---|---|---|---|
${dimRows.join('\n')}

- 〔R76 措辞更新〕死区现在全段线性（\`deadbandSlope\` 取代了常数地板）：高易感度一侧 ${n6(hi.trendDeadband)}、低易感度一侧 ${n6(lo.trendDeadband)}，
  两侧都是 \`w0·(1−k2·易感度)\` 直接算出来的，**没有夹取**（旧读数 \`deadbandFloored\` 已随 R76 删除，见 \`app/reports/REVIEW-R76-floor-slope.md\`）。
- 同一人格下各维死区数值相同：R62 的 ② 号函数**只吃易感度**（式子里没有逐维项，R68 供的 \`per_volatility\` 也只有一格）；
  表仍**逐维展开**，因为出现线是逐维的，且缺哪一维就在那一维报缺（见 \`neg.md\`）。

## 「持续偏高」逐维分布（只列非零的格；窗口占比）

| 模式 | 维 | 高 | 低 |
|---|---|---|---|
${hitRows.length === 0 ? '| — | — | — | — |' : hitRows.join('\n')}

## 加强读数：易感度梯度（同一批样本，只换这个人格的 P1）

| 易感度 | 逐维死区 | 出现线抬升 | 持续偏高 | 持续偏高∧未被安抚 |
|---|---|---|---|---|
${ladder.map((r) => `| ${r.volatility.toFixed(2)} | ${n6(r.deadband)} | +${n6(r.deadband)} | ${pct(r.sustained)} | ${pct(r.pushed)} |`).join('\n')}

- 单调性：${ladderMonotone ? '**满足**' : '**不满足**'}（易感度 ↑ ⇒ 死区 ↓ ⇒ 越容易判出「持续偏高」）。
- 这一列**不是**重新拟合出来的：w0／k 是数据件现值，梯度只是把「同一个人格的那一格」换成别人的格子。
`;
  fs.writeFileSync(path.join(OUT, 'persona.md'), md, 'utf8');
}

/* ── ② 同人格、同样本跑两次 ⇒ 逐位相同 ── */
const detOf = (persona) => {
  const a = evaluate(persona);
  const b = evaluate(persona);
  const ja = JSON.stringify(a);
  const jb = JSON.stringify(b);
  return { a, b, ja, jb, ha: sha256(ja), hb: sha256(jb), same: ja === jb };
};
const detHi = detOf(PERSONAS[0]);
const detLo = detOf(PERSONAS[1]);
check('② 高易感度：同人格同样本跑两次，全量读数逐位相同', detHi.same, `sha256=${detHi.ha.slice(0, 16)}…`);
check('② 低易感度：同人格同样本跑两次，全量读数逐位相同', detLo.same, `sha256=${detLo.ha.slice(0, 16)}…`);
check('② 两个人格的读数指纹不同（上面的相同不是「什么都没算」）', detHi.ha !== detLo.ha, `${detHi.ha.slice(0, 16)}… ≠ ${detLo.ha.slice(0, 16)}…`);
{
  const md = `# R74 · ② 确定性：同人格、同样本跑两次 ⇒ 逐位相同

> 口径：\`evaluate(persona)\` 整个函数体各跑两次（产品件 \`windowLineSetOf\` → \`deadbandByDimOf\` → 四量 → \`windowVerdictsOf\`），
> 把**全量读数**（逐维死区／出现线／频率线／回落轮数／${hi.windows.length} 个窗口 × ${WINDOW_DIMS.length} 维的三态判定）序列化成一条 JSON，
> 对两次的字符串取 sha256 逐位比较。不是抽样、不是只比触发率。

| 人格 | 易感度 | 第 1 次 sha256 | 第 2 次 sha256 | 逐位相同 |
|---|---|---|---|---|
| ${PERSONAS[0].id} | ${n6(PERSONAS[0].volatility)} | \`${detHi.ha}\` | \`${detHi.hb}\` | ${detHi.same ? '**是**' : '**否**'} |
| ${PERSONAS[1].id} | ${n6(PERSONAS[1].volatility)} | \`${detLo.ha}\` | \`${detLo.hb}\` | ${detLo.same ? '**是**' : '**否**'} |

- 反空转：两个人格的指纹**不同**（\`${detHi.ha.slice(0, 16)}…\` ≠ \`${detLo.ha.slice(0, 16)}…\`）⇒ 「相同」不是因为两次都算成空／常量。
- 无随机源：本单改动的函数都是纯函数（无 \`Date\`／\`Math.random\`／无 I/O），脚本也不读时钟；
  上面两次调用之间只差一个新建的对象引用。
- 复核方式：\`$n app/scripts/r74-deadband-per-person.mjs\` 现场重算两次并重新取 sha256（本文件由脚本生成，数字不手抄）。
`;
  fs.writeFileSync(path.join(OUT, 'det.md'), md, 'utf8');
}

/* ── ③ 负控制：不给人格参数 ⇒ 死区报缺、不退回池化值、判据输出「不可判」 ── */
const snapWithoutVolatility = {
  character: { affection: { aff_commitment: commitment }, emotionResting: resting },
  initParams: {
    version: 'init-params/v1',
    at: 1,
    classId: initParams.classId,
    axes: initParams.axes,
    // 故意只给 P2…P5：**不给 P1（per_volatility）**
    personaAxes: { P2: initParams.personaAxes.P2, P3: initParams.personaAxes.P3, P4: initParams.personaAxes.P4, P5: initParams.personaAxes.P5 },
    resting,
    affectionBase: initParams.affectionBase,
    source: 'R74 负控制夹具（故意缺 P1）',
  },
};
const snapNoInitParams = { character: { affection: { aff_commitment: commitment }, emotionResting: resting } };
const negWire = wire.windowLinesOfSnapshot(snapWithoutVolatility);
const negWireNoInit = wire.windowLinesOfSnapshot(snapNoInitParams);
check('③ 缺易感度 ⇒ 四根线一根都不给（set:null）', negWire.set === null, negWire.reason ?? '');
check('③ 原因里点名「易感度」且写明「不退回池化值」', typeof negWire.reason === 'string' && negWire.reason.includes('易感度') && negWire.reason.includes('不退回池化值'));
check('③ 连 initParams 都没有 ⇒ 同样报缺（不拿 classId 现算一份顶）', negWireNoInit.set === null && typeof negWireNoInit.reason === 'string' && negWireNoInit.reason.includes('initParams'));

/** 旧式的「两条通道 OR」在缺出现线时会拿频率通道顶成 true —— 本单必须不再这样。 */
const freqLine = lines.freqLineOf(C, commitment);
const oldOrVerdict = 1 > freqLine; // 旧式：freq > freqLine（不看有没有死区）
const negVerdicts = lines.windowVerdictsOf({
  dims: WINDOW_DIMS,
  freqLine,
  freqLevelByDim: {}, // 死区／出现线：一格都没有
  win_mean: Object.fromEntries(WINDOW_DIMS.map((dim) => [dim, resting[dim] + 0.05])),
  win_freq: Object.fromEntries(WINDOW_DIMS.map((dim) => [dim, 1])),
  win_peak: { ...resting },
  win_recovery: Object.fromEntries(WINDOW_DIMS.map((dim) => [dim, false])),
  lowBandByDim: Object.fromEntries(WINDOW_DIMS.map((dim) => [dim, (peak) => peak])),
});
const negAllUndecidable = negVerdicts.every((v) => v.sustainedHigh === null && v.sustainedHighJudgement === '不可判' && v.pushed === false);
check('③ 缺死区 ⇒ 「持续偏高」三态出口＝不可判（既不是 true 也不是 false）', negAllUndecidable, `逐维 ${negVerdicts.map((v) => v.sustainedHighJudgement).join('／')}`);
check('③ 同一输入下「旧式 OR」会得 true（说明本单堵住的正是这条顶法）', oldOrVerdict === true, `win_freq=1 > 频率线 ${n6(freqLine)}`);
check('③ why 原文点名缺哪一格、并写明不退回池化', negVerdicts.every((v) => v.why.includes('不可判') && v.why.includes('freqLevelByDim') && v.why.includes('不退回池化')), negVerdicts[0].why);

let pooledThrew = false;
let pooledMessage = '';
const pooledDeadband = lines.trendDeadbandOf(C, baseProfile.volatility); // R73 试算用的那个池化值（只为对照）
try {
  lines.trendDeadbandOf(C, undefined);
} catch (error) {
  pooledThrew = true;
  pooledMessage = error instanceof Error ? error.message : String(error);
}
check('③ 死区函数本身对「缺易感度」抛并点名（不返回池化值）', pooledThrew && pooledMessage.includes('不是有限数'), pooledMessage);

/** 读数层：没有四根线时，产品读数必须写「不可判」，不折算成 0／1。 */
const negSamples = (() => {
  const rows = samples.normal.slice(0, WINDOW);
  return rows.map((r) => ({ roundIndex: r.round, atEpochSeconds: r.round, values: r.emotion }));
})();
const negReadings = readingsMod.windowReadingsOf(negSamples, { windowLines: null, windowRounds: WINDOW, boundary: null });
check('③ 读数层：没有四根线 ⇒ verdicts:null 且 sustainedHigh.judgement＝不可判', negReadings.verdicts === null && negReadings.sustainedHigh.judgement === '不可判', negReadings.sustainedHigh.reason ?? '');
check('③ 「不可判」没有被折算成 0% 或 100%', negReadings.sustainedHigh.judgement !== '成立' && negReadings.sustainedHigh.judgement !== '不成立');
{
  const md = `# R74 · ③ 负控制：不给人格参数 ⇒ 死区报缺／不退回池化值／判据「不可判」

> 三条一起验（接线层 → core 层 → 读数层），全部是**产品件**的实跑；原文照抄，不改写。
> 池化值（R73 试算用的那个数，只为对照）：\`trendDeadbandOf(constants, ${n6(baseProfile.volatility)})\` ＝ **${n6(pooledDeadband)}**。

## a · 接线层 \`windowLinesOfSnapshot\`：缺 P1（易感度）

夹具：断面顶层 \`initParams.personaAxes\` **只给 P2…P5，不给 P1**（其余字段齐全），\`character.affection.aff_commitment\` 与 \`character.emotionResting\` 都在。

- \`set\` ＝ \`${String(negWire.set)}\`
- \`reason\` 原文：

> ${negWire.reason ?? '（null）'}

## b · 接线层：连 \`initParams\` 块都没有（旧断面）

- \`set\` ＝ \`${String(negWireNoInit.set)}\`
- \`reason\` 原文：

> ${negWireNoInit.reason ?? '（null）'}

## c · core 层 \`windowVerdictsOf\`：死区／出现线一格都没有

夹具：\`freqLevelByDim: {}\`（十维全缺），\`win_freq\` 十维全给 **1**（旧式下必然过频率线），\`win_mean\` 全给静息 +0.05，
峰值／回落照给。旧式算式（\`freq > freqLine\`，不看死区）会得 \`${String(oldOrVerdict)}\`（频率线 ${n6(freqLine)}）。

- 现在逐维三态：${negVerdicts.map((v) => `\`${v.dim}\`=${v.sustainedHigh}／${v.sustainedHighJudgement}／pushed=${String(v.pushed)}`).join('；')}
- \`why\` 原文（\`emo_joy\`）：

> ${negVerdicts[0].why}

## d · 死区函数对缺易感度的态度

\`trendDeadbandOf(constants, undefined)\` ⇒ **抛**（不是返回池化值）：

> ${pooledMessage}

## e · 读数层 \`windowReadingsOf\`（windowLines:null）

- \`verdicts\` ＝ \`${String(negReadings.verdicts)}\`
- \`sustainedHigh\` ＝ \`status:${negReadings.sustainedHigh.status}\`／\`judgement:${negReadings.sustainedHigh.judgement}\`
- \`reason\` 原文：

> ${negReadings.sustainedHigh.reason ?? '（null）'}

## 一句话

缺人格参数时，**死区报缺**（接线层 \`set:null\` ＋ core 层抛并点名），**没有任何一处退回到池化值 ${n6(pooledDeadband)}**；
「持续偏高」的输出是字符串 **不可判**（\`sustainedHigh:null\`／\`judgement:'不可判'\`），**不是 100%、也不是 0%**。
`;
  fs.writeFileSync(path.join(OUT, 'neg.md'), md, 'utf8');
}

/* ── ④ 常量：w0／k 现值与来路（确认没被改） ── */
const rawMeta = readJson(DATA_FILE)._meta;
const w0 = C.deadbandBase;
const k = C.kVolatility;
check('④ w0／k 仍是数据件现值（0.12／0.9，与 R73 报告所记逐位相同）', w0 === 0.12 && k === 0.9, `w0=${String(w0)} k=${String(k)}`);
check('④ 数据件自报「团队构造」（不冒充定稿）', rawMeta.status.startsWith('团队构造'), rawMeta.status);
check('④ 源码里没有这两个数的字面（常量只在数据件）', !/\b0\.12\b/u.test(srcText) && !/\b0\.9\b/u.test(srcText));
check('④ 死区函数只有一个（R62 那个；本单只加了逐维展开的调用方）', (srcText.match(/export function trendDeadbandOf/gu) ?? []).length === 1, `trendDeadbandOf 定义 ${(srcText.match(/export function trendDeadbandOf/gu) ?? []).length} 处；deadbandByDimOf 定义 ${(srcText.match(/export function deadbandByDimOf/gu) ?? []).length} 处`);
{
  const floor = w0 * C.deadbandFloorRatio;
  const md = `# R74 · ④ 常量：w0／k 现值与来路（确认没被改）

> 本单**只换「拿谁来弯」的人**（易感度按人取、死区逐维展开），**一个常量都没动**。

## 现值（\`app/data/window-lines.json\`，唯一来源）

| 键 | 现值 | 它是什么 |
|---|---|---|
| \`deadbandBase\`（w0） | **${String(w0)}** | ② 死区基数：易感度为 0 的人，多小的变化当没变 |
| \`kVolatility\`（k） | **${String(k)}** | ② 易感度的弯曲灵敏度（〔R76〕起死区不再用它） |
| \`deadbandSlope\`（k2） | ${String(C.deadbandSlope)} | ② 〔R76〕死区斜率：\`deadband＝w0·(1−k2·易感度)\`，全段线性 |
| \`deadbandFloorRatio\` | ${String(C.deadbandFloorRatio)} | 补丁②的旧地板比例（w0×本值＝${n6(floor)}）——**〔R76〕已 superseded**，不进算式 |
| \`freqBase\` | ${String(C.freqBase)} | ① 频率线基准（本单未用、未改） |
| \`kCommit\` | ${String(C.kCommit)} | ① 承诺灵敏度（本单未用、未改） |
| \`recoveryBase\` | ${String(C.recoveryBase)} | ④ 轮数基数（本单未用、未改） |
| \`lowBandAlpha\` | ${String(C.lowBandAlpha)} | ③ 落点 α（本单未用、未改） |

- 文件：\`${constRead.file}\`｜版本 \`${constRead.version}\`｜sha256 \`${dataSha}\`
- \`_meta.status\`：**${rawMeta.status}**
- \`_meta.calibratedAt\`：${String(rawMeta.calibratedAt)}｜\`_meta.calibration.method\`：${String(rawMeta.calibration.method)}
- \`_meta.ownerRuling\`：${String(rawMeta.ownerRuling)}
- \`_meta.discipline\`：${String(rawMeta.discipline)}

## 来路（为什么这两个数只能待确认，不许被这单「顺手定案」）

1. **团队构造**：R62 按 \`team/spec-window-lines.md\` §二 的形式落地，初值 0.12／0.9 是团队取得，不是所有者给的。
2. **R71 分布校准**：只做了「形状校准」（把线放到让典型角色正常往来不触发的区间），校准结论写在
   \`_meta.calibration\` 里（\`criteria\` c1–c4／\`negativeControl\`）；\`_meta.status\` 因此从「待分布校准」迁移成
   「待所有者确认（R71 校准）」，**仍是待确认**。
3. **R73**：只改判据（出现线＝静息＋死区），并为「按触发率重校」做了扫描，结论是**不可辨识**
   （\`_tmp/r73/after.md\` §③：1479 点全可行）⇒ 未改数。
4. **R74（本单）**：只把死区从「试算的池化值」改成「逐人逐维」，**w0／k 一字未动**；
   上面 sha256 与现值就是证据，脚本每次跑都现场重算并重取。

## 本单在源码上的落点（三处，都不是常量）

- \`app/src/core/numeric/window-lines.ts\`：新增 \`deadbandByDimOf\`（逐维**调用** \`trendDeadbandOf\`，不新造函数）；
  \`WindowLineSet.readings\` 多一格 \`deadbandByDim\`；\`freqLevelByDim[dim] = 静息[dim] + deadbandByDim[dim]\`；
  \`windowVerdictsOf\` 的「持续偏高」改成三态（缺死区 ⇒ \`null\`／\`不可判\`）。
- \`app/src/adapters/window-readings.ts\`：读数多一格 \`sustainedHigh.judgement\`；\`lines.deadbandByDim\` 摊开。
- \`app/src/adapters/window-lines-wire.ts\`：缺易感度的原因句里写明「不退回池化值」（只改文案）。
- 常量件 \`app/data/window-lines.json\`：**未改**（sha256 见上；脚本读到的 w0／k 与 R73 报告所记逐位相同）。

> 未了项（如实登记）：\`windowLineSetOf\` 里 \`deadbandFloored\` 这颗读数仍把 \`w0·(1−k·易感度)\` 的表达式抄了一遍
> （R62 起就在），它**只喂读数、不进任何判定**；判定路径上的死区只有 \`trendDeadbandOf\` 一处。本单未动它，
> 因为动它就改了一个既有读数的口径，属另一件事。
`;
  fs.writeFileSync(path.join(OUT, 'consts.md'), md, 'utf8');
}

/* ── 收尾 ── */
fs.writeFileSync(path.join(OUT, 'checks.log'), `${log.join('\n')}\n`, 'utf8');
console.log(`\nR74 CHECK: ${pass} PASS / ${fail} FAIL`);
console.log(`读数：_tmp/r74/persona.md｜det.md｜neg.md｜consts.md（checks.log 为逐条 PASS/FAIL）`);
process.exit(fail === 0 ? 0 : 1);
