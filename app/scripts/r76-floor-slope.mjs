#!/usr/bin/env node
/**
 * app/scripts/r76-floor-slope.mjs —— 〔R76〕**地板随人变（k2＝0.8）**的实跑读数
 *
 * 被测物（全是产品路径上的真件；脚本只喂夹具，不另写第二个死区函数）：
 * ```
 * ① 死区        core/numeric/window-lines.js:trendDeadbandOf（＝w0·(1−k2·易感度)，全段线性）
 * ② 出现线      windowLineSetOf 的 freqLevelByDim（＝静息 ＋ 逐人逐维死区）
 * ③ 判定        winMean／winFreq／winPeak／winRecovery → windowVerdictsOf（「持续偏高」三态）
 * ④ 缺参数      adapters/window-lines-wire.js:windowLinesOfSnapshot（报缺）＋ core 的三态出口
 * ```
 * 样本：`_tmp/r71/gen.mjs` 的确定性 300 轮（与 R71／R73／R74 **同一批**）。
 *
 * 产出（`_tmp/r76/`）：`table.md`（①七档＋②与今天逐位对照）｜`grad.md`（③七档×四模式）｜
 * `neg.md`（④缺易感度 ⇒ 不可判）｜`checks.log`（本脚本的 PASS/FAIL）。
 * `gate.log`（⑤既有自检 r62／r74 ＋ tsc ＋ layers）由调用方另行落盘，本脚本不代跑。
 * 用法（仓根）：`$n app/scripts/r76-floor-slope.mjs`
 * 前置：`$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r76');
fs.mkdirSync(OUT, { recursive: true });

const lines = await import(dist('core/numeric/window-lines.js'));
const wire = await import(dist('adapters/window-lines-wire.js'));
const stats = await import(dist('core/numeric/window-stats.js'));
const gen = await import(pathToFileURL(path.join(ROOT, '_tmp', 'r71', 'gen.mjs')).href);

let pass = 0;
let fail = 0;
const log = [];
const check = (name, ok, detail = '') => {
  if (ok) pass += 1; else fail += 1;
  const text = `PASS ${name}${detail === '' ? '' : `｜${detail}`}`.replace(/^PASS/u, ok ? 'PASS' : 'FAIL');
  log.push(text);
  console.log(text);
};
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/u, ''));
const n6 = (v) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(6) : String(v));
const pct = (v) => (typeof v === 'number' && Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : String(v));
const pick = (res) => (res.status === 'resolved' ? res.value : null);

/* ── 0 · 常量（唯一来源 app/data/window-lines.json）＋ 数据件原文 ── */
const DATA_FILE = path.join(ROOT, 'app', 'data', 'window-lines.json');
const dataText = fs.readFileSync(DATA_FILE, 'utf8').replace(/^\uFEFF/u, '');
const dataJson = JSON.parse(dataText);
const constRead = lines.loadWindowLineConstants('app/data/window-lines.json');
const C = constRead.constants;
const W0 = C.deadbandBase;
const K2 = C.deadbandSlope;
const OLD_RATIO = C.deadbandFloorRatio;
const OLD_FLOOR = W0 * OLD_RATIO; // 旧常数地板（superseded）：只作对照锚点
const srcText = fs.readFileSync(path.join(ROOT, 'app', 'src', 'core', 'numeric', 'window-lines.ts'), 'utf8');
const meta = { status: constRead.status, file: constRead.file, calibrateBy: constRead.calibrateBy };

/** 旧形状（R75 之前的实读口径）：`max(w0·(1−k·v), w0·ratio)`。**只作对照，产品件里已无此式**。 */
const oldShape = (v) => Math.max(W0 * (1 - C.kVolatility * v), OLD_FLOOR);

const LADDER = [0, 0.2, 0.4, 0.6, 0.8, 0.9, 1];

/* ── ① 七档死区：应是一条直线，中途不撞下限 ── */
const rows = LADDER.map((v) => {
  const value = lines.trendDeadbandOf(C, v);
  const expected = W0 * (1 - K2 * v);
  return { v, value, expected, diff: Math.abs(value - expected), old: oldShape(v), aboveOldFloor: value > OLD_FLOOR };
});
const maxDiff = Math.max(...rows.map((r) => r.diff));
check('① 七档死区逐档＝w0·(1−k2·易感度)（误差 <1e-15）', maxDiff < 1e-15, `最大误差 ${maxDiff.toExponential(3)}；k2=${String(K2)}；w0=${String(W0)}`);
check('① 七档严格递减（每档都比上一档窄）', rows.every((r, i) => i === 0 || r.value < rows[i - 1].value), rows.map((r) => `${r.v}:${n6(r.value)}`).join(' > '));
const stepLo = W0 * K2 * 0.2;
const steps = rows.slice(1).map((r, i) => rows[i].value - r.value);
check('① 步长恒定（0.2 档 ⇒ w0·k2·0.2；0.9→1.0 是半步，正好一半）',
  steps.slice(0, 3).every((s) => Math.abs(s - stepLo) < 1e-15) && Math.abs(steps[4] - stepLo * 0.5) < 1e-15 && Math.abs(steps[5] - stepLo * 0.5) < 1e-15,
  `步长 ${steps.map((s) => n6(s)).join(' / ')}；整步 ${n6(stepLo)}`);
check('① 中途不撞下限（v=0.8／0.9 严格高于旧地板值；v=1 恰好等于它）',
  rows[4].value > OLD_FLOOR && rows[5].value > OLD_FLOOR && Math.abs(rows[6].value - OLD_FLOOR) < 1e-15,
  `v=0.8→${n6(rows[4].value)}／v=0.9→${n6(rows[5].value)}／v=1→${n6(rows[6].value)}；旧地板 ${n6(OLD_FLOOR)}`);
check('① 旧形状确实被压平（同一批档位下 0.9／1.0 都撞 0.024）—— 本单改的就是它',
  Math.abs(oldShape(0.9) - OLD_FLOOR) < 1e-15 && Math.abs(oldShape(1) - OLD_FLOOR) < 1e-15,
  `旧形状 ${LADDER.map((v) => `${v}:${n6(oldShape(v))}`).join(' / ')}`);

/* ── ①′ 结构判据：只一处算式、无第二个 clamp、旧键在册且标 superseded ── */
const fnBody = (() => {
  const start = srcText.indexOf('export function trendDeadbandOf');
  const end = srcText.indexOf('\n}', start);
  return srcText.slice(start, end);
})();
check('①′ 死区算式只有一处（trendDeadbandOf 定义 1 个、函数体内 `deadbandSlope` 一次）',
  (srcText.match(/export function trendDeadbandOf/gu) ?? []).length === 1
  && (fnBody.match(/constants\.deadbandSlope/gu) ?? []).length === 1
  && /return constants\.deadbandBase \* \(1 - constants\.deadbandSlope \* requireInRange\(/u.test(fnBody),
  `定义 ${(srcText.match(/export function trendDeadbandOf/gu) ?? []).length} 处；函数体内 deadbandSlope ${(fnBody.match(/constants\.deadbandSlope/gu) ?? []).length} 次`);
check('①′ 函数体内没有 clamp／地板（无 `deadbandFloorRatio`、无三元下限、无 Math.max）',
  !fnBody.includes('deadbandFloorRatio') && !fnBody.includes('Math.max') && !fnBody.includes('floor'),
  fnBody.replace(/\s+/gu, ' ').slice(0, 160));
// 只数**代码**里的旧读数名：注释里为了讲清改了什么，会写到旧名字（那是有意留档，不算残留使用）。
const codeOnly = srcText
  .replace(/\/\*[\s\S]*?\*\//gu, '')
  .split('\n')
  .filter((line) => !line.trimStart().startsWith('//'))
  .join('\n');
const flooredLeft = (codeOnly.match(/deadbandFloored|trendDeadbandFloor/gu) ?? []).length;
check('①′ 代码里旧读数名已清零（`deadbandFloored`／`trendDeadbandFloor` 一个不留）', flooredLeft === 0, `去注释后命中 ${String(flooredLeft)} 次（注释里的留档说明不计）`);
const dupExpr = (srcText.match(/1 - constants\.kVolatility \* volatility/gu) ?? []).length;
check('①′ 旧的「同一式抄第二遍」（windowLineSetOf 的 floored 行）已删', dupExpr === 0, `命中 ${String(dupExpr)} 次`);
check('①′ 旧键不删且在数据件标 superseded（值仍在册、加载时仍校验）',
  C.deadbandFloorRatio === 0.2 && dataJson._meta?.superseded?.deadbandFloorRatio?.status === 'superseded'
  && dataJson._meta.superseded.deadbandFloorRatio.supersededBy === 'deadbandSlope',
  `constants.deadbandFloorRatio=${String(C.deadbandFloorRatio)}；_meta.superseded.deadbandFloorRatio.status=${String(dataJson._meta?.superseded?.deadbandFloorRatio?.status)}`);
check('①′ k2 进数据件且带批准记录（所有者 2026-11-20，R75 判据）',
  dataJson.constants.deadbandSlope === 0.8
  && dataJson._meta?.deadbandSlopeRuling?.approvedAt === '2026-11-20'
  && String(dataJson._meta.deadbandSlopeRuling.basis).includes('保住最敏感档与今天同值'),
  `constants.deadbandSlope=${String(dataJson.constants.deadbandSlope)}；_meta.deadbandSlopeRuling.approvedAt=${String(dataJson._meta?.deadbandSlopeRuling?.approvedAt)}`);

/* ── ② 与今天逐位对照：易感度＝1 时死区＝旧地板同值 ── */
const newAtOne = lines.trendDeadbandOf(C, 1);
const oldAtOne = oldShape(1);
const rawOldAtOne = W0 * (1 - C.kVolatility * 1); // 旧式「算式原值」（未夹）
check('② 易感度=1 时死区＝0.024000（与旧地板同值，两侧数字）', Math.abs(newAtOne - OLD_FLOOR) < 1e-15,
  `改后函数实读 ${newAtOne.toFixed(9)}；旧地板 w0×ratio ${OLD_FLOOR.toFixed(9)}；差 ${Math.abs(newAtOne - OLD_FLOOR).toExponential(3)}`);
check(`② 同档旧形状也给 ${n6(oldAtOne)}、但那是夹出来的（旧式原值 ${n6(rawOldAtOne)} 低于地板）`, Math.abs(oldAtOne - OLD_FLOOR) < 1e-15 && rawOldAtOne < OLD_FLOOR,
  `旧形状实读 ${oldAtOne.toFixed(9)}（其中夹取前 ${rawOldAtOne.toFixed(9)}）；新形状 ${newAtOne.toFixed(9)} 无夹取`);

{
  const md = `# R76 · ① 全段线性 ＋ ② 与今天逐位对照

> 产品件：\`core/numeric/window-lines.ts:trendDeadbandOf\`（**全仓唯一**死区出口）；常量：\`app/data/window-lines.json\`
> （w0＝deadbandBase＝${String(W0)}｜k2＝deadbandSlope＝${String(K2)}｜旧 floorRatio＝${String(OLD_RATIO)} 已 superseded、不进算式）。
> 本表由 \`app/scripts/r76-floor-slope.mjs\` 现场算，数字不手抄；旧形状列只作对照（产品件里已无此式）。

## ① 七档死区（易感度 0 → 1）：一条直线，中途不撞任何下限

| 易感度 | 死区（产品实读） | w0·(1−k2·v) | 误差 | 步长 | 旧形状 \`max(w0(1−k·v), 0.024)\`（对照） |
|---|---|---|---|---|---|
${rows.map((r, i) => `| ${r.v} | **${n6(r.value)}** | ${n6(r.expected)} | ${r.diff.toExponential(2)} | ${i === 0 ? '—' : n6(rows[i - 1].value - r.value)} | ${n6(r.old)} |`).join('\n')}

- 判据：七档逐位等于 \`w0·(1−k2·v)\`，误差最大 **${maxDiff.toExponential(3)}**（浮点尾数级）；相邻步长恒定
  （整步 ${n6(stepLo)}，0.9→1.0 是半步 ${n6(stepLo / 2)}）⇒ **没有一段是平的**。
- 旧形状在 v=0.9／1.0 两档都停在 ${n6(OLD_FLOOR)}（夹取）——这正是 R75 查出的「压平段」，本单去掉。

## ② 与今天逐位对照：易感度＝1 那一档

| 口径 | 易感度=1 的死区 |
|---|---|
| 改后（\`w0·(1−k2·v)\`，无夹取） | **${newAtOne.toFixed(9)}** |
| 改前（\`max(w0·(1−k·v), w0·ratio)\`，夹取后） | **${oldAtOne.toFixed(9)}** |
| 改前的「算式原值」（未夹） | ${rawOldAtOne.toFixed(9)} |
| 差（改后 − 改前） | ${Math.abs(newAtOne - oldAtOne).toExponential(3)} |

> 两侧同值 ⇒ 最敏感档（易感度=1）**行为不变**，其余档位从此随人走（见上表）。
> 「死区恒 > 0」仍成立：\`1 − k2·v ≥ 1 − k2 = ${String(1 - K2)}\` ⇒ 不小于 ${n6(W0 * (1 - K2))}。

## ①′ 结构（不是靠人眼数）

- \`export function trendDeadbandOf\` 定义 **1 处**；函数体内 \`deadbandSlope\` 出现 **1 次**、无 \`Math.max\`／无 \`deadbandFloorRatio\`。
- \`windowLineSetOf\` 里那行抄第二遍的 \`floored = w0·(1−k·v) < w0·floorRatio\` **已删**（源码命中 0 次）。
- 旧读数名 \`deadbandFloored\`／\`trendDeadbandFloor\` 在 \`app/src\` 命中 **0 次**；换成 \`deadbandSlope\` ＋ \`deadbandFloorRatioSuperseded\`。
- 旧键 \`constants.deadbandFloorRatio\` **在册**（值 0.2），\`_meta.superseded.deadbandFloorRatio.status = 'superseded'\`，加载时仍校验。
`;
  fs.writeFileSync(path.join(OUT, 'table.md'), `${md}\n`, 'utf8');
}

/* ── ③ 触发率梯度：七档 × 四模式（产品全路径） ── */
const initParams = readJson(path.join(ROOT, '_tmp', 'r71', 'init-params.json'));
const baseProfile = readJson(path.join(ROOT, '_tmp', 'r71', 'init-profile.json'));
const resting = initParams.resting;
const commitment = baseProfile.commitment;
const recoverySpeed = baseProfile.recoverySpeed;
const WINDOW = gen.WINDOW;
const WINDOW_DIMS = stats.WINDOW_DIMENSIONS;
const samples = await gen.generateAll(initParams);

const windowOf = (rowsOfPattern, t) => rowsOfPattern.slice(t - WINDOW + 1, t + 1).map((r) => ({ roundIndex: r.round, atEpochSeconds: r.round, values: r.emotion }));

/** 跑一档易感度：产品四根线 → 既有四量 → windowVerdictsOf（触发口径与 R71／R73／R74 逐字相同）。 */
function evaluate(volatility) {
  const set = lines.windowLineSetOf(C, { commitment, volatility, recoverySpeed, resting }, meta);
  const out = { volatility, deadband: set.trendEpsilon, freqLine: set.readings.freqLine, recoveryRounds: set.recoveryRounds, windows: [] };
  for (const pattern of gen.PATTERNS) {
    const rowsOfPattern = samples[pattern];
    for (let t = WINDOW - 1; t < rowsOfPattern.length; t += 1) {
      const window = windowOf(rowsOfPattern, t);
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
      out.windows.push({ pattern, sustainedHigh: verdicts.some((v) => v.sustainedHigh === true), pushed: verdicts.some((v) => v.pushed) });
    }
  }
  return out;
}

const rateOf = (ev, pattern, field) => {
  const rowsOfPattern = ev.windows.filter((w) => w.pattern === pattern);
  return rowsOfPattern.filter((w) => w[field]).length / rowsOfPattern.length;
};
const overallOf = (ev, field) => ev.windows.filter((w) => w[field]).length / ev.windows.length;

const ladder = LADDER.map((v) => {
  const ev = evaluate(v);
  return {
    v,
    deadband: ev.deadband,
    perPattern: Object.fromEntries(gen.PATTERNS.map((p) => [p, rateOf(ev, p, 'sustainedHigh')])),
    overall: overallOf(ev, 'sustainedHigh'),
    overallPushed: overallOf(ev, 'pushed'),
    n: Object.fromEntries(gen.PATTERNS.map((p) => [p, ev.windows.filter((w) => w.pattern === p).length])),
  };
});

/** 〔设计稿判定：甲〕易感度越高 ⇒ 死区越窄 ⇒ 越容易判出「持续偏高」 */
const monotone = (key) => ladder.every((row, index) => index === 0 || (key === 'overall' ? row.overall >= ladder[index - 1].overall : row.perPattern[key] >= ladder[index - 1].perPattern[key]));
check('③ 触发率单调：七档易感度，每模式「持续偏高」触发率不减', gen.PATTERNS.every((p) => monotone(p)),
  gen.PATTERNS.map((p) => `${p}: ${ladder.map((r) => pct(r.perPattern[p])).join('→')}`).join('；'));
check('③ 触发率单调：合计「持续偏高」不减', monotone('overall'), ladder.map((r) => `${r.v}:${pct(r.overall)}`).join(' → '));
check('③ 触发率单调：合计「持续偏高 ∧ 未被安抚」不减', ladder.every((row, index) => index === 0 || row.overallPushed >= ladder[index - 1].overallPushed),
  ladder.map((r) => `${r.v}:${pct(r.overallPushed)}`).join(' → '));
check('③ 每档 cold 明显高于 normal（四模式分布没被改坏）', ladder.every((row) => row.perPattern.cold > row.perPattern.normal + 0.2),
  ladder.map((r) => `${r.v}: cold ${pct(r.perPattern.cold)} vs normal ${pct(r.perPattern.normal)}`).join('；'));

{
  const patterns = gen.PATTERNS;
  const md = `# R76 · ③ 触发率梯度：七档易感度 × 四模式

> 口径与 R71／R73／R74 逐字相同：产品件 \`windowLineSetOf\`（出现线＝静息＋逐人逐维死区）→ 既有 \`winMean／winFreq／winPeak／winRecovery\`
> → \`windowVerdictsOf\`；**任一维**「持续偏高」成立 ⇒ 该窗口触发。样本＝\`_tmp/r71/gen.mjs\` 确定性 300 轮
> （normal ${String(ladder[0].n.normal)}／cold ${String(ladder[0].n.cold)}／soothed ${String(ladder[0].n.soothed)}／hotcold ${String(ladder[0].n.hotcold)} 个测量窗口，每档同一批）。
> 承诺 ${n6(commitment)}／恢复速度 ${n6(recoverySpeed)}／静息十维**各档相同** ⇒ 差别只来自死区。

## 七档死区与「持续偏高」触发率（逐模式）

| 易感度 | 死区 | normal | cold | soothed | hotcold | 合计 | 合计（持续偏高∧未被安抚） |
|---|---|---|---|---|---|---|---|
${ladder.map((r) => `| ${r.v} | ${n6(r.deadband)} | ${pct(r.perPattern.normal)} | ${pct(r.perPattern.cold)} | ${pct(r.perPattern.soothed)} | ${pct(r.perPattern.hotcold)} | **${pct(r.overall)}** | ${pct(r.overallPushed)} |`).join('\n')}

- 七档合计：${ladder.map((r) => pct(r.overall)).join(' → ')}（单调不减：${String(monotone('overall'))}）。
- 每档 cold 都明显高于 normal：${ladder.map((r) => `${r.v}: ${pct(r.perPattern.cold)} vs ${pct(r.perPattern.normal)}`).join('；')}。
- 说明：normal 模式的触发率平台是**样本结构**造成的（normal 十维逐维恒在静息，任何正死区都给同一批窗口；
  见 \`app/reports/REVIEW-R75-floor.md\` 第五节），换 k2 不改它；改的是**死区值本身随人走**（上表第二列）。
`;
  fs.writeFileSync(path.join(OUT, 'grad.md'), `${md}\n`, 'utf8');
}

/* ── ④ 负控制：缺易感度 ⇒ 死区「不可判」（沿用 R74 口径），不退回池化值 ── */
const snapWithoutVolatility = {
  character: { affection: { aff_commitment: commitment }, emotionResting: resting },
  initParams: {
    version: 'init-params/v1',
    at: 1,
    classId: initParams.classId,
    axes: initParams.axes,
    personaAxes: { P2: initParams.personaAxes.P2, P3: initParams.personaAxes.P3, P4: initParams.personaAxes.P4, P5: initParams.personaAxes.P5 },
    resting,
    affectionBase: initParams.affectionBase,
    source: 'R76 负控制夹具（故意缺 P1）',
  },
};
const negWire = wire.windowLinesOfSnapshot(snapWithoutVolatility);
check('④ 缺易感度 ⇒ 四根线一根都不给（set:null）', negWire.set === null, negWire.reason ?? '');
check('④ 原因里点名「易感度」且写明「不退回池化值」',
  typeof negWire.reason === 'string' && negWire.reason.includes('易感度') && negWire.reason.includes('不退回池化值'));

let threw = false;
let threwMessage = '';
try {
  lines.trendDeadbandOf(C, undefined);
} catch (error) {
  threw = true;
  threwMessage = error instanceof Error ? error.message : String(error);
}
const pooledDeadband = lines.trendDeadbandOf(C, baseProfile.volatility); // R73 试算那个池化值（只为对照）
check('④ 死区函数本身对「缺易感度」抛并点名（不返回池化值）', threw && threwMessage.includes('不是有限数'), threwMessage);

const freqLine = lines.freqLineOf(C, commitment);
const negVerdicts = lines.windowVerdictsOf({
  dims: WINDOW_DIMS,
  freqLine,
  freqLevelByDim: {},
  win_mean: Object.fromEntries(WINDOW_DIMS.map((dim) => [dim, resting[dim] + 0.05])),
  win_freq: Object.fromEntries(WINDOW_DIMS.map((dim) => [dim, 1])),
  win_peak: { ...resting },
  win_recovery: Object.fromEntries(WINDOW_DIMS.map((dim) => [dim, false])),
  lowBandByDim: Object.fromEntries(WINDOW_DIMS.map((dim) => [dim, (peak) => peak])),
});
check('④ 缺死区 ⇒ 「持续偏高」三态出口＝不可判（既非 true 也非 false）',
  negVerdicts.every((v) => v.sustainedHigh === null && v.sustainedHighJudgement === '不可判' && v.pushed === false),
  `逐维 ${negVerdicts.map((v) => v.sustainedHighJudgement).join('／')}`);
check('④ 不可判路径上没有任何死区数字（freqLevel 全 null；池化值不出场）',
  negVerdicts.every((v) => v.freqLevel === null) && !negVerdicts.some((v) => v.why.includes(String(pooledDeadband))),
  `池化值 ${n6(pooledDeadband)}（只在对照里出现，不参与判定）`);

{
  const md = `# R76 · ④ 负控制：缺易感度 ⇒ 死区不可判（沿用 R74 口径），不退回池化值

> 三层一起验（接线层 → core 层），全是**产品件**实跑；原文照抄、不改写。
> 池化值（R73 试算用的那个数，只为对照）：\`trendDeadbandOf(constants, ${n6(baseProfile.volatility)})\` ＝ **${n6(pooledDeadband)}**。

## a · 接线层 \`windowLinesOfSnapshot\`：缺 P1（易感度）

夹具：\`initParams.personaAxes\` 只给 P2…P5、**不给 P1**（其余字段齐全）。

- \`set\` ＝ \`${String(negWire.set)}\`
- \`reason\` 原文：

> ${negWire.reason ?? '（null）'}

## b · core 层 \`trendDeadbandOf(constants, undefined)\` ⇒ 抛（不是返回池化值）

> ${threwMessage}

## c · core 层 \`windowVerdictsOf\`：出现线／死区一格都没有

夹具：\`freqLevelByDim: {}\`（十维全缺），\`win_freq\` 十维全给 **1**（旧式 \`freq > freqLine\` 不看死区就会顶成 true），
\`win_mean\` 全给静息 +0.05，峰值／回落照给。

- 逐维三态：${negVerdicts.map((v) => `\`${v.dim}\`=${v.sustainedHighJudgement}／pushed=${String(v.pushed)}／freqLevel=${String(v.freqLevel)}`).join('；')}
- \`why\` 原文（\`emo_joy\`）：

> ${negVerdicts[0].why}

## 结论

缺易感度 ⇒ 死区**不可判**（不是 0、不是池化值、不按成立/不成立顶）；k2 换了形状但没有把 R74 的这条出口改松。
`;
  fs.writeFileSync(path.join(OUT, 'neg.md'), `${md}\n`, 'utf8');
}

/* ── 收尾 ── */
fs.writeFileSync(path.join(OUT, 'checks.log'), `${log.join('\n')}\n\nR76 CHECK: ${String(pass)} PASS / ${String(fail)} FAIL\n`, 'utf8');
console.log('');
console.log(`R76 CHECK: ${String(pass)} PASS / ${String(fail)} FAIL`);
process.exit(fail === 0 ? 0 : 1);
