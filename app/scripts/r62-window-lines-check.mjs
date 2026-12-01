#!/usr/bin/env node
/**
 * app/scripts/r62-window-lines-check.mjs —— 〔R62〕**窗口四线＝四个函数**的实跑读数
 *
 * 被测物（都是**产品路径上的真实函数**，不是本脚本另写一份）：
 * ```
 * ① 四个函数：core/numeric/window-lines.js 的 freqLineOf／trendDeadbandOf／lowBandOf／recoveryRoundsOf
 *    常量来源：app/data/window-lines.json（_meta.status＝「团队构造·待分布校准」）
 * ② 接线：adapters/window-lines-wire.js（断面 → 四根线）＋ adapters/window-readings.js（四量＋逐维判定）
 * ③ 两层分离：core/numeric/base-layer.js 的两道闸 ＋ core/memory/creed-growth.js:recomputeAffection（换核）
 * ④ 真跑：真服务（startLocalService ＋ buildAllRoutes）＋ 真 HTTP：/init/* → 4×/turn
 * ```
 * 四份读数（`_tmp/r62/`）：`functions.md`｜`patches.md`｜`layers.md`｜`turn.md`（数字全部现场算，不手抄）。
 *
 * 用法：`node app/scripts/r62-window-lines-check.mjs`（cwd 任意；前置 `tsc -p app/tsconfig.build.json`）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r62');
fs.mkdirSync(OUT, { recursive: true });

const lib = await import('./../../_tmp/r62/lib.mjs');
const lines = await import(dist('core/numeric/window-lines.js'));
const wire = await import(dist('adapters/window-lines-wire.js'));
const readings = await import(dist('adapters/window-readings.js'));
const baseLayer = await import(dist('core/numeric/base-layer.js'));
const creedGrowth = await import(dist('core/memory/creed-growth.js'));
const windowStats = await import(dist('core/numeric/window-stats.js'));

let pass = 0;
let fail = 0;
const log = [];
const check = (name, ok, detail = '') => {
  const text = `${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`;
  console.log(text);
  log.push(text);
  if (ok) pass += 1; else fail += 1;
  return ok;
};
const md = (name, rows) => fs.writeFileSync(path.join(OUT, name), `${rows.join('\n')}\n`, 'utf8');
const n6 = (v) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(6) : String(v));
const capture = (fn) => {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
};

/* ══════════════════════════════ 0 · 常量件（唯一来源） ══════════════════════════════ */
const constRead = lines.loadWindowLineConstants();
const C = constRead.constants;
// 〔R76〕数据件新增第 10 项 `deadbandSlope`（死区斜率 k2，取代常数地板；旧键 `deadbandFloorRatio` 仍留在册、
// 标 `_meta.superseded`）。本判据的本意是「常量**只**来自数据件、缺项即抛」，不是「数量永远是九」；
// 故计数随数据件同步改成 10（没有放宽任何一条）。
check('常量件读回（十项，全部来自 app/data/window-lines.json）', Object.keys(C).length === 10, JSON.stringify(C));
// 〔R71〕校准落盘后 `_meta.status` 从「团队构造·待分布校准」迁到「团队构造·待所有者确认（R71 校准）」。
// 判据随之改成**前缀**判据（「必须自报团队构造、不许冒充定稿」这条纪律不变）；出处见
// `core/numeric/window-lines.ts:WINDOW_LINES_STATUS_PREFIX`。
check('常量件状态以「团队构造」开头（构造值不冒充定稿）', constRead.status.startsWith('团队构造'), constRead.status);

/* ══════════════════════════════ 1 · 真服务：从零建档 ══════════════════════════════ */
const AXES = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const CLASS_ID = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((k) => (AXES[k] > 0 ? 'R' : 'L')).join('');
const WORLD = { nature: '山地', civ: '乡镇', seed: 'r62-seed-001' };
const SENTENCES = [
  '今天说好陪我，你又没来。',
  '算了，我自己待着。',
  '……你还在吗。',
  '我先睡了。',
];

const dir = lib.sandbox('sandbox-turn');
const snapshotFile = path.join(dir, 'app/runtime/snapshot.json');
const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
const svc = await lib.startService(dir, session);
const steps = [];
try {
  steps.push(['/init/archive', await svc.call('/init/archive', lib.archiveBody(dir, { classId: CLASS_ID, world: WORLD }))]);
  steps.push(['/init/profile', await svc.call('/init/profile', {
    axes: AXES, name: '程小满', sex: '女', ageAtBirth: 20, bornAt: '2006-03-04',
    identityTags: ['慢热'], callTags: ['小满'], user: { name: '大肥鱼', gender: '男' }, world: { nature: WORLD.nature, civ: WORLD.civ },
  })]);
  steps.push(['/init/compile', await svc.call('/init/compile', {})]);
  steps.push(['/init/confirm', await svc.call('/init/confirm', { atEpochSeconds: lib.seconds() })]);
  const bad = steps.filter(([, r]) => r.status !== 200);
  check('建档四步全 200', bad.length === 0, bad.map(([n, r]) => `${n}:${String(r.status)} ${JSON.stringify(r.body).slice(0, 160)}`).join(' | '));

  const snapAtConfirm = lib.readJson(snapshotFile);
  const initParams = snapAtConfirm.initParams;
  check('断面 initParams 落盘（四根线的自变量来路）', initParams !== undefined && Object.keys(initParams.personaAxes).length >= 2 && Object.keys(initParams.resting).length >= 5,
    `personaAxes=${JSON.stringify(initParams?.personaAxes)}｜resting ${String(Object.keys(initParams?.resting ?? {}).length)} 维｜affectionBase ${String(Object.keys(initParams?.affectionBase ?? {}).length)} 维`);

  /* ═══════════════ 2 · 四个函数的曲线（同一角色，三点） ═══════════════ */
  // 真角色的三个自变量（P1＝易感度、P2＝恢复速度、承诺＝此刻 aff_commitment）＋ 真静息（十维）
  const personaAxes = initParams.personaAxes;
  const resting = initParams.resting;
  const commitmentReal = lib.readJson(snapshotFile).character.affection.aff_commitment;
  const volatilityReal = personaAxes.P1;
  const recoveryReal = personaAxes.P2;
  const restExample = resting['emo_joy'];
  const freqPoints = [-1, 0, 1].map((c) => ({ c, value: lines.freqLineOf(C, c), n: lines.commitmentNormalized(c) }));
  // 对照读法（教科书归一 `(承诺+1)/2`）：只用来把「简报与设计稿的张力」摊开，不参与判定。
  const freqPointsAlt = [-1, 0, 1].map((c) => ({ c, value: C.freqBase * (1 - C.kCommit * ((c + 1) / 2)) }));
  // 〔R76〕死区改成全段线性（`deadbandSlope` 取代旧常数地板）⇒ 本表不再有「地板踢上了吗」一栏，改列斜率。
  const deadbandPoints = [0, 0.5, 1].map((v) => ({ v, value: lines.trendDeadbandOf(C, v), linear: true }));
  const lowBandPoints = [restExample, restExample + 0.2, restExample + 0.55].map((peak) => ({ peak, value: lines.lowBandOf(C, peak, restExample) }));
  const roundsPoints = [1, 0.5, 0.1].map((s) => ({ s, value: lines.recoveryRoundsOf(C, s), raw: C.recoveryBase / s }));

  const realSet = wire.windowLinesOfSnapshot(snapAtConfirm);
  check('断面 → 四根线（真角色的四根线算得出来）', realSet.set !== null, realSet.reason ?? `freqLine=${n6(realSet.set?.readings.freqLine)} deadband=${n6(realSet.set?.readings.trendDeadband)} rounds=${String(realSet.set?.readings.recoveryRounds)}`);
  const R = realSet.set.readings;

  const functionsMd = [
    '# R62 · 一 · 四个函数（实际曲线 ＋ 常量初值 ＋ 数据件位置）',
    '',
    `> 数据件：\`${constRead.file}\`（\`_meta.status\`＝**${constRead.status}**，version＝${constRead.version}）`,
    `> 校准办法（数据件原文）：${constRead.calibrateBy}`,
    '',
    '## 常量初值（九项，全部只在数据件里；代码里没有这四个数）',
    '',
    '| 常量 | 值 | 用途 |',
    '|---|---|---|',
    `| freqBase | ${C.freqBase} | ① 频率线基准 |`,
    `| kCommit | ${C.kCommit} | ① 承诺灵敏度 |`,
    `| deadbandBase（w0） | ${C.deadbandBase} | ② 死区基数 |`,
    `| kVolatility | ${C.kVolatility} | ② 易感度灵敏度 |`,
    `| recoveryBase（R0） | ${C.recoveryBase} | ④ 轮数基数 |`,
    `| lowBandAlpha（α） | ${C.lowBandAlpha} | ③ 落点 |`,
    `| deadbandFloorRatio | ${C.deadbandFloorRatio} | ② 补丁：地板＝w0×本比例 |`,
    `| recoveryRoundsMin／Max | ${C.recoveryRoundsMin}／${C.recoveryRoundsMax} | ④ 补丁：上下限 |`,
    '',
    '## 真角色（本例）的三个自变量',
    '',
    `- 承诺（断面 \`character.affection.aff_commitment\`）＝**${commitmentReal}** ⇒ 承诺n＝${n6(R.inputs.commitmentNormalized)}`,
    `- 易感度（\`initParams.personaAxes.P1\`）＝**${volatilityReal}**`,
    `- 恢复速度（\`initParams.personaAxes.P2\`）＝**${recoveryReal}**`,
    `- 静息（\`initParams.resting\`，${String(Object.keys(resting).length)} 维；此处取 \`emo_joy\`）＝**${restExample}**`,
    '',
    '## ① 频率线（承诺 −1 / 0 / +1 三点）',
    '',
    '| 承诺 | 承诺n | freqLine |',
    '|---|---|---|',
    ...freqPoints.map((p) => `| ${p.c} | ${n6(p.n)} | **${n6(p.value)}** |`),
    '',
    `> 同一式、教科书归一 \`(承诺+1)/2\` 的对照读数（**仅登记张力，不参与判定**）：${freqPointsAlt.map((p) => `承诺=${p.c}⇒${n6(p.value)}`).join('；')}`,
    '> 两句必须同时成立：spec §二①「越认定这段关系，她越不肯把偶尔的冷落算成『经常』」（承诺高⇒线高）＋ 补丁①「承诺为负⇒线往下走」（更敏感）。',
    '> **只有 \`承诺n=(1−承诺)/2\` 能同时满足这两句**；`(承诺+1)/2` 会让「越认定⇒线越低」，两句同时反。方向归所有者裁定（spec §六③ 正是在问这一条）。',
    '',
    '## ② 趋势死区（易感度 0 / 0.5 / 1 三点；〔R76〕起全段线性、无下界夹取）',
    '',
    '| 易感度 | 死区 | 形状 |',
    '|---|---|---|',
    ...deadbandPoints.map((p) => `| ${p.v} | **${n6(p.value)}** | ${p.linear ? '线性（deadbandSlope；不撞下限）' : ''} |`),
    `> 〔R76〕死区＝w0·(1−${String(C.deadbandSlope)}·易感度)；旧常数地板（w0×${C.deadbandFloorRatio}＝${n6(C.deadbandBase * C.deadbandFloorRatio)}）已 superseded——易感度＝1 时新死区与它同值。`,
    '',
    '## ③ 落点（同一维静息，峰值三点）',
    '',
    `> 静息＝${restExample}（emo_joy）；落点式：静息 + α·(峰值 − 静息)，钳到 [静息, 峰值]。`,
    '',
    '| 峰值 | 落点 |',
    '|---|---|',
    ...lowBandPoints.map((p) => `| ${n6(p.peak)} | **${n6(p.value)}** |`),
    '',
    '## ④ 回落轮数（恢复速度 1 / 0.5 / 0.1 三点）',
    '',
    '| 恢复速度 | R0/速度（未钳） | recoveryRounds |',
    '|---|---|---|',
    ...roundsPoints.map((p) => `| ${p.s} | ${n6(p.raw)} | **${p.value}** |`),
    '',
    '## 真角色一条完整四根线（断面实读）',
    '',
    '```json',
    JSON.stringify({
      freqLine: R.freqLine,
      trendDeadband: R.trendDeadband,
      trendDeadbandSlope: R.deadbandSlope,
      trendDeadbandFloorRatioSuperseded: R.deadbandFloorRatioSuperseded,
      recoveryRounds: R.recoveryRounds,
      recoveryRoundsRaw: R.recoveryRoundsRaw,
      inputs: R.inputs,
      freqLevelByDim: R.freqLevelByDim,
    }, null, 2),
    '```',
    '',
    `> 「出现线」（\`win_freq\` 的「某水平」）＝该维静息值：\`${lines.WINDOW_LINE_LEVEL_NOTE}\``,
  ];
  md('functions.md', functionsMd);
  check('① 频率线随承诺单调（−1 < 0 < +1）', freqPoints[0].value < freqPoints[1].value && freqPoints[1].value < freqPoints[2].value,
    freqPoints.map((p) => `${p.c}⇒${n6(p.value)}`).join(' < '));
  check('② 死区随易感度单调不增', deadbandPoints[0].value >= deadbandPoints[1].value && deadbandPoints[1].value >= deadbandPoints[2].value,
    deadbandPoints.map((p) => `${p.v}⇒${n6(p.value)}`).join(' ≥ '));
  check('③ 落点夹在 [静息, 峰值]', lowBandPoints.every((p) => p.value >= restExample - 1e-12 && p.value <= p.peak + 1e-12),
    lowBandPoints.map((p) => `峰值${n6(p.peak)}⇒${n6(p.value)}`).join('；'));
  check('④ 轮数在 1–12 且随恢复速度单调不增', roundsPoints.every((p) => p.value >= 1 && p.value <= 12) && roundsPoints[0].value <= roundsPoints[2].value,
    roundsPoints.map((p) => `${p.s}⇒${p.value}`).join(' ≤ '));

  /* ═══════════════ 3 · 四个补丁的边界读数 ═══════════════ */
  // 补丁①：承诺＝−1 ⇒ 线往下走（不截成 0）
  const commitMinus1 = lines.freqLineOf(C, -1);
  const commitClamped = C.freqBase * (1 - C.kCommit * ((Math.max(0, -1) + 1) / 2)); // 「截成 0」的那种写法
  const commitZero = lines.freqLineOf(C, 0);
  const baselineFreq = C.freqBase;
  // 补丁②：易感度＝1 ⇒ 地板
  const dbAtOne = lines.trendDeadbandOf(C, 1);
  const dbFloor = C.deadbandBase * C.deadbandFloorRatio;
  const dbRawAtOne = C.deadbandBase * (1 - C.kVolatility * 1);
  // 补丁③：峰值 < 静息 ⇒ 落点＝静息
  const rest3 = 0.42;
  const lowBelow = lines.lowBandOf(C, rest3 - 0.2, rest3);
  const lowAtRest = lines.lowBandOf(C, rest3, rest3);
  const lowAbove = lines.lowBandOf(C, rest3 + 0.4, rest3);
  // 补丁④：恢复速度→0
  const roundsZero = lines.recoveryRoundsOf(C, 0);
  const roundsTiny = lines.recoveryRoundsOf(C, 0.01);
  const roundsOne = lines.recoveryRoundsOf(C, 1);
  // 负控制：自变量越界 ⇒ 抛（不 clamp 成安静值）
  const outOfRange = capture(() => lines.trendDeadbandOf(C, 1.5));
  const commitOut = capture(() => lines.freqLineOf(C, 2));
  const negNaN = capture(() => lines.recoveryRoundsOf(C, Number.NaN));

  const patchesMd = [
    '# R62 · 二 · 四个补丁的边界读数',
    '',
    '> 四个函数照设计稿；四个补丁是本单钉住的四处**边界行为**。下面每条给一次边界读数（数字现场算）。',
    '',
    '## 补丁① 承诺为负 ⇒ 线往下走（**不许截成 0**）',
    '',
    '| 情形 | freqLine |',
    '|---|---|',
    `| 承诺＝−1（真读） | **${n6(commitMinus1)}** |`,
    `| 承诺＝0 | ${n6(commitZero)} |`,
    `| 承诺＝+1 | ${n6(lines.freqLineOf(C, 1))} |`,
    `| 承诺＝−1，但**先把负承诺截成 0** 的那种写法 | ${n6(commitClamped)}（＝承诺 0 的线，负区间整条压平 ⇒ 丢掉了「更敏感」那一支） |`,
    '',
    `> 判据：\`freqLine(−1) < freqLine(0)\`（更敏感＝线更低）。实读 ${n6(commitMinus1)} < ${n6(commitZero)} ⇒ **${commitMinus1 < commitZero ? '成立' : '不成立'}**。`,
    `> 同一支的基准：承诺＝0 时线＝${n6(baselineFreq)}×？ 实读 ${n6(commitZero)}（＝freqBase·(1−k·0.5)）。`,
    '',
    '## 补丁② 死区 〔R76〕改版：易感度＝1 时死区＝旧地板值（**同值，但不是夹出来的**）',
    '',
    '| 情形 | 死区 |',
    '|---|---|',
    `| 易感度＝1（旧式 \`w0·(1−k·v)\`，仅作对照） | ${n6(dbRawAtOne)} |`,
    `| 易感度＝1（**函数实读**，\`w0·(1−k2·v)\`） | **${n6(dbAtOne)}** |`,
    `| 旧常数地板 w0×${C.deadbandFloorRatio}（superseded） | ${n6(dbFloor)} |`,
    '',
    `> 判据：\`deadband(1) ＝ 旧地板值\` ⇒ ${n6(dbAtOne)} ＝ ${n6(dbFloor)} ⇒ **${Math.abs(dbAtOne - dbFloor) < 1e-12 ? '成立' : '不成立'}**。`,
    `> 〔R76〕这不再是「地板托住」：死区全段线性（k2），易感度＝1 这一档**自然落在**旧地板的值上；旧式与实读之差 ${n6(dbRawAtOne)} vs ${n6(dbAtOne)} 说明的不是夹取，是 k→k2。`,
    '',
    '## 补丁③ 落点钳到 [静息, 峰值]，峰值<静息 ⇒ 落点＝静息',
    '',
    `> 静息取 0.42（夹具，只为把边界摆出来）。`,
    '',
    '| 峰值 | 落点 | 说明 |',
    '|---|---|---|',
    `| 0.22（< 静息） | **${n6(lowBelow)}** | 补丁③后半：不许低于静息 ⇒ 落点＝静息 |`,
    `| 0.42（＝静息） | ${n6(lowAtRest)} | 峰值＝静息 ⇒ 落点＝静息 |`,
    `| 0.82（> 静息） | ${n6(lowAbove)} | 静息 + α·(0.82−0.42) ＝ ${n6(lowAbove)}，钳在 [0.42, 0.82] 内 |`,
    '',
    `> 判据：\`lowBand(<静息) == 静息\` ⇒ ${n6(lowBelow)} === 0.42 ⇒ **${lowBelow === 0.42 ? '成立' : '不成立'}**。`,
    '',
    '## 补丁④ 轮数 clamp 1–12（恢复速度→0 不发散）',
    '',
    '| 恢复速度 | R0/速度 | recoveryRounds |',
    '|---|---|---|',
    `| 0（**边界**） | ∞ | **${roundsZero}** |`,
    `| 0.01 | ${n6(C.recoveryBase / 0.01)} | ${roundsTiny} |`,
    `| 1 | ${n6(C.recoveryBase)} | ${roundsOne} |`,
    '',
    `> 判据：\`recoveryRounds(0) == 12\` ⇒ ${roundsZero} ⇒ **${roundsZero === C.recoveryRoundsMax ? '成立' : '不成立'}**；下限 \`≥1\` ⇒ ${roundsOne} ⇒ **${roundsOne >= 1 ? '成立' : '不成立'}**。`,
    '',
    '## 负控制（同一批函数，坏自变量必须抛）',
    '',
    '| 输入 | 结果原文 |',
    '|---|---|',
    `| 易感度＝1.5 | ${outOfRange === null ? '**未抛（错）**' : `\`${outOfRange}\``} |`,
    `| 承诺＝2 | ${commitOut === null ? '**未抛（错）**' : `\`${commitOut}\``} |`,
    `| 恢复速度＝NaN | ${negNaN === null ? '**未抛（错）**' : `\`${negNaN}\``} |`,
    '',
    '> 三个坏输入全部**抛并点名**（不 clamp、不按 0 顶）⇒ 四根线不会因为坏数据悄悄变成一条安静的值。',
  ];
  md('patches.md', patchesMd);
  check('补丁①：承诺 −1 的线低于承诺 0（不截成 0）', commitMinus1 < commitZero, `${n6(commitMinus1)} < ${n6(commitZero)}；截成 0 的写法给 ${n6(commitClamped)}`);
  check('补丁②〔R76〕：易感度=1 时死区＝旧地板值（线性落点，不是夹取）', Math.abs(dbAtOne - dbFloor) < 1e-12, `实读 ${n6(dbAtOne)}；旧地板值 ${n6(dbFloor)}；旧式对照 ${n6(dbRawAtOne)}`);
  check('补丁③：峰值<静息 ⇒ 落点＝静息', lowBelow === rest3 && lowAtRest === rest3 && lowAbove > rest3, `${n6(lowBelow)}／${n6(lowAtRest)}／${n6(lowAbove)}`);
  check('补丁④：恢复速度→0 ⇒ 轮数＝上限 12，下限 ≥1', roundsZero === C.recoveryRoundsMax && roundsOne >= 1, `0⇒${roundsZero}；0.01⇒${roundsTiny}；1⇒${roundsOne}`);
  check('负控制：三个坏自变量全部抛', outOfRange !== null && commitOut !== null && negNaN !== null, `${String(outOfRange !== null)}/${String(commitOut !== null)}/${String(negNaN !== null)}`);

  /* ═══════════════ 4 · 真跑四轮 /turn（四量实读 ＋ 感情 Δ） ═══════════════ */
  const rounds = [];
  for (const [index, sentence] of SENTENCES.entries()) {
    const rawBefore = lib.readJson(snapshotFile);
    const turn = await svc.call('/turn', { sentence, atEpochSeconds: lib.seconds(), deadlineEpochSeconds: lib.seconds() + 180, window: { windowRounds: 20 } });
    const rawAfter = lib.readJson(snapshotFile);
    rounds.push({ index: index + 1, sentence, status: turn.status, body: turn.body, rawBefore, rawAfter });
    console.log(`[/turn ${String(index + 1)}] ${String(turn.status)} ${sentence}`);
    if (turn.status !== 200) console.log(`   << ${JSON.stringify(turn.body).slice(0, 400)}`);
  }
  check('四轮 /turn 全 200', rounds.every((r) => r.status === 200), rounds.map((r) => `${r.index}:${String(r.status)}`).join(','));

  const last = rounds[rounds.length - 1];
  const ws = last.body?.result?.readings?.windowStats ?? last.body?.readings?.windowStats;
  check('最后一轮带 windowStats 读数', ws !== undefined && ws !== null, ws === undefined ? '（读数为空）' : `样本 ${String(ws.storedSamples)}／窗口 ${String(ws.windowSamples)}`);

  const qStatus = Object.fromEntries((ws?.quantities ?? []).map((q) => [q.id, q.status]));
  check('四量全部 resolved（不再全 undetermined）', ['win_mean', 'win_freq', 'win_peak', 'win_recovery'].every((id) => qStatus[id] === 'resolved'), JSON.stringify(qStatus));
  check('四根线由四函数供给（不再是 null）', ws?.windowLines !== null && ws?.windowLines !== undefined, ws?.windowLines === null ? 'windowLines:null' : `freqLine=${n6(ws?.windowLines?.freqLine)} deadband=${n6(ws?.windowLines?.trendDeadband)} rounds=${String(ws?.windowLines?.recoveryRounds)}`);
  check('「持续偏高」「未被安抚」两条既有读法状态', ws?.sustainedHigh?.status === 'resolved' && ws?.unsoothed?.status === 'resolved',
    `sustainedHigh=${String(ws?.sustainedHigh?.status)}；unsoothed=${String(ws?.unsoothed?.status)}`);

  const verdicts = ws?.verdicts ?? [];
  const pushedDims = verdicts.filter((v) => v.pushed).map((v) => v.dim);

  /**
   * **逐轮把两条腿独立复算一遍**（不读 s7 的 `drift` 字段：`/turn` 的响应只带 `readings.pipeline` 的摘要，
   * s7 的完整值不在响应里）：
   * ```
   * 预测（两条腿）＝ clamp( current ＋ (−(current−base)·0.02) ＋ (窗口统计值−current)·0.03 , 该维区间 )
   * 预测（只回归腿）＝ clamp( current ＋ (−(current−base)·0.02) , 该维区间 )
   * ```
   * 系数 0.02／0.03 取自 `app/data/approved-values-stage3.json`（#30／#29），区间取自 `PARAM_RANGE_BANDS`。
   * 与**盘上实读**的 after 逐位比对 ⇒ 对上了就是「这一轮的 Δ 里确实含漂移腿那一份」。
   */
  const bands = wire.affectionBoundsOf();
  const approved = lib.readJson(path.join(ROOT, 'app/data/approved-values-stage3.json'));
  const pickValue = (id) => {
    const row = (approved.values ?? []).find((r) => r.id === id);
    return typeof row?.value === 'number' ? row.value : null;
  };
  const REG = pickValue('aff.regression_coefficient') ?? pickValue('aff.regression') ?? 0.02;
  const DRIFT = pickValue('aff.drift_coefficient') ?? 0.03;
  const clampTo = (value, band) => (band === undefined ? value : Math.min(Math.max(value, band[0]), band[1]));
  const legRows = rounds.map((r) => {
    const stat = (r.body?.result?.readings?.windowStat?.stat ?? r.body?.readings?.windowStat?.stat ?? {}) ?? {};
    // 〔R71·#39〕**第三条腿**：事件推动（幅度表）——s7 的 `step.impulse.magnitudes` 从响应里原样搬出来。
    // 本脚本的预测式原来是「回归＋漂移」两腿；加了这条腿后必须把它算进去，否则「两腿预测＝实读」的比对会假红。
    const impulseDims = (r.body?.result?.readings?.affectionImpulse?.step?.magnitudes ?? r.body?.readings?.affectionImpulse?.step?.magnitudes ?? {}) ?? {};
    const cur = r.rawBefore.character.affection ?? {};
    const aft = r.rawAfter.character.affection ?? {};
    const base = r.rawBefore.initParams?.affectionBase ?? {};
    const perDim = Object.keys(cur).map((dim) => {
      const c = cur[dim];
      const b = base[dim];
      const s = stat[dim];
      const band = bands[dim];
      const regression = typeof b === 'number' ? -(c - b) * REG : null;
      const drift = typeof s === 'number' ? (s - c) * DRIFT : 0;
      const impulse = typeof impulseDims[dim] === 'number' ? impulseDims[dim] : 0;
      const withDrift = regression === null ? null : clampTo(c + regression + drift + impulse, band);
      const regressionOnly = regression === null ? null : clampTo(c + regression, band);
      return { dim, current: c, base: b, stat: typeof s === 'number' ? s : null, observed: aft[dim], withDrift, regressionOnly, driftAmount: typeof s === 'number' ? drift : null, impulseAmount: impulse };
    });
    const driftFired = perDim.some((row) => row.stat !== null && Math.abs((row.observed ?? 0) - (row.withDrift ?? 0)) < 1e-12 && Math.abs((row.withDrift ?? 0) - (row.regressionOnly ?? 0)) > 1e-12);
    return { round: r.index, statDims: Object.keys(stat).length, impulseDims: Object.keys(impulseDims).length, perDim, driftFired };
  });
  const driftFired = legRows.filter((row) => row.driftFired);
  check('漂移腿（§9.3 偏移量，0.03）在产品轮上真的落了（不只是回归腿）', driftFired.length > 0,
    driftFired.length === 0
      ? JSON.stringify(legRows.map((row) => ({ r: row.round, statDims: row.statDims, perDim: row.perDim.map((d) => [d.dim, d.withDrift, d.observed]) })))
      : `第 ${driftFired.map((r) => String(r.round)).join('／')} 轮；逐维（实读＝盘上 after）：${driftFired[driftFired.length - 1].perDim.filter((d) => d.stat !== null).map((d) => `${d.dim} 窗口统计值 ${n6(d.stat)}／漂移 ${n6(d.driftAmount)}／两腿预测 ${n6(d.withDrift)}＝实读 ${n6(d.observed)}（只回归腿会得 ${n6(d.regressionOnly)}）`).join('；')}`);

  /* ═══════════════ 5 · 抖动 vs 基线（两层分离 ＋ 负控制） ═══════════════ */
  // ① 抖动一轮（最后一轮）后的读数：current 变、base 不变
  const jitterRound = rounds[rounds.length - 1];
  const affBefore = jitterRound.rawBefore.character.affection ?? {};
  const affAfter = jitterRound.rawAfter.character.affection ?? {};
  const baseBefore = jitterRound.rawBefore.initParams?.affectionBase ?? {};
  const baseAfter = jitterRound.rawAfter.initParams?.affectionBase ?? {};
  const changedDims = Object.keys({ ...affBefore, ...affAfter }).filter((d) => affBefore[d] !== affAfter[d])
    .map((d) => ({ dim: d, before: affBefore[d], after: affAfter[d], delta: (affAfter[d] ?? 0) - (affBefore[d] ?? 0) }));
  const baseSame = JSON.stringify(baseBefore) === JSON.stringify(baseAfter);
  check('① 抖动一轮：current 有维变了（不是全 0）', changedDims.length > 0, changedDims.map((d) => `${d.dim} ${n6(d.before)}→${n6(d.after)}（Δ${d.delta >= 0 ? '+' : ''}${n6(d.delta)}）`).join('；') || '（五维全未变）');
  check('① 抖动一轮：base（initParams.affectionBase）一格未变', baseSame, baseSame ? JSON.stringify(baseBefore) : `${JSON.stringify(baseBefore)} ≠ ${JSON.stringify(baseAfter)}`);
  // 两道闸（步级／断面级）在此轮上都没抛 ⇒ 上面这条路本来就干净
  const jitterReject = capture(() => baseLayer.assertBaseWriteSource('jitter', 'R62 检查脚本'));
  check('第一道闸：来路「jitter」被拒（有原文）', jitterReject !== null, jitterReject ?? '（未抛）');

  // ② 换核（升核 ⇒ 底色重算）前后 base 变；抖动前后 base 不变
  const creedFixture = [{ id: 'creed-r62-1', status: 'standing', affectionPush: { aff_intimacy: 0.05, aff_trust: 0.03, aff_attach_anx: -0.02 } }];
  const recomputed = creedGrowth.recomputeAffection(baseBefore, { creedIds: ['creed-r62-1'] }, creedFixture, { maxPushAbs: 1, ranges: wire.affectionBoundsOf() });
  const coreDelta = Object.keys(recomputed.affection).filter((d) => recomputed.affection[d] !== baseBefore[d])
    .map((d) => ({ dim: d, base: baseBefore[d], after: recomputed.affection[d], delta: recomputed.affection[d] - baseBefore[d] }));
  check('② 换核（底色重算）前后：base 变了（升核是唯一改基线的来路）', coreDelta.length > 0, coreDelta.map((d) => `${d.dim} ${n6(d.base)}→${n6(d.after)}（Δ+${n6(d.delta)}）`).join('；'));
  const coreReject = capture(() => baseLayer.assertBaseWriteSource('core-swap', 'R62 检查脚本'));
  check('允许表：升核／换核／初始化在册（不误伤）', coreReject === null, coreReject ?? '未抛（在册）');

  // ③ 反证：把「抖动写 base」的路径**人为打开**（临时）⇒ 必须被断言挡住
  const negDir = path.join(OUT, 'neg-open');
  fs.rmSync(negDir, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'app/dist'), path.join(negDir, 'dist'), { recursive: true });
  const negBaseFile = path.join(negDir, 'dist/core/numeric/base-layer.js');
  const original = fs.readFileSync(negBaseFile, 'utf8');
  // 只把「允许表」改成也认 jitter（＝把那条路人为打开；这一步**只发生在沙盒副本里**，产品件一行不动）
  const opened = original.replace(
    "export const BASE_WRITE_SOURCES = ['init', 'ascension', 'core-swap'];",
    "export const BASE_WRITE_SOURCES = ['init', 'ascension', 'core-swap', 'jitter'];",
  );
  check('反证准备：沙盒副本里「允许表」已加上 jitter（产品件未改）', opened !== original, `原文替换 ${opened !== original ? '成功' : '未命中'}`);
  fs.writeFileSync(negBaseFile, opened, 'utf8');
  const negLayer = await import(new URL(`file:///${negBaseFile.replace(/\\/g, '/')}`).href);
  const openedPasses = capture(() => negLayer.assertBaseWriteSource('jitter', 'R62 反证：路径已人为打开'));
  check('反证-甲：路径打开后，第一道闸（按来路）确实放行了', openedPasses === null, openedPasses ?? '未抛（＝路径已打开）');
  // 抖动写进了 base 的那份断面（人为构造：把这一轮 after 的感情当前值当基线）
  const openedSnapshot = JSON.parse(JSON.stringify(jitterRound.rawAfter));
  openedSnapshot.character.affectionBase = { ...affAfter };
  const secondGate = capture(() => baseLayer.assertSnapshotBaseUnchanged(
    baseLayer.baseBlocksOf(jitterRound.rawBefore), baseLayer.baseBlocksOf(openedSnapshot), 'R62 反证：抖动写 base',
  ));
  check('反证-乙：路径打开后，第二道闸（按值）仍拦住（有被拒原文）', secondGate !== null, secondGate ?? '（未抛）');
  const secondGateOpenedCopy = capture(() => negLayer.assertSnapshotBaseUnchanged(
    negLayer.baseBlocksOf(jitterRound.rawBefore), negLayer.baseBlocksOf(openedSnapshot), 'R62 反证：抖动写 base（打开版）',
  ));
  check('反证-丙：连打开版的模块也照样拦住（第二道闸不依赖允许表）', secondGateOpenedCopy !== null, secondGateOpenedCopy ?? '（未抛）');

  const layersMd = [
    '# R62 · 三 · 抖动 / 基线两层分离（负控制）',
    '',
    '> 所有者裁定：「这个算作情感的短期抖动，而长期（就是成长）依靠核心记忆直接动基线。」',
    '> 判据落在 `core/numeric/base-layer.ts` 的两道闸：**第一道按来路**（抖动不在允许表）、**第二道按值**（基线逐维比对）。',
    '> 调用点：步级＝`core/segments/steps.ts:affectionOfEmotion`（感情一步＝抖动）；断面级＝`adapters/ui-api.ts` 回合末写盘前。',
    '',
    '## ① 抖动只改 current，永不写 base（真 /turn 的一轮）',
    '',
    `轮次：第 ${jitterRound.index} 轮｜句子「${jitterRound.sentence}」`,
    '',
    '| 感情维 | 抖动前 current | 抖动后 current | Δ |',
    '|---|---|---|---|',
    ...changedDims.map((d) => `| ${d.dim} | ${n6(d.before)} | ${n6(d.after)} | **${d.delta >= 0 ? '+' : ''}${n6(d.delta)}** |`),
    changedDims.length === 0 ? '| （五维全未变） | — | — | 0 |' : '',
    '',
    `- **base（\`initParams.affectionBase\`）前后**：\`${JSON.stringify(baseBefore)}\` → \`${JSON.stringify(baseAfter)}\` ⇒ **${baseSame ? '逐位相同（未被抖动污染）' : '变了（红）'}**`,
    '- 同一轮的**步级闸（按值）**：`core/segments/steps.ts:affectionOfEmotion` 在抖动一步前后比过基线、**没有抛**（＝这一步确实一格没动 base）；',
    '  断面级闸（`adapters/ui-api.ts` 回合末写盘前）同样比过 `character.affectionBase`／`initParams.affectionBase`、没有抛。',
    '',
    '## ①′ 第一道闸（按来路）的被拒原文——「抖动」这条路根本没有写基线的入口',
    '',
    '调用点：`adapters/creed-induction-wire.ts:⑦ 底色重算（升核／换核）` 里先过 `assertBaseWriteSource(\'ascension\')`；',
    '抖动那几条路（回归腿／偏移量腿／冲击位移）**在这一格里没有入口**。直接把 `jitter` 拿去进闸 ⇒ 原文：',
    '```text',
    jitterReject ?? '（未抛——错）',
    '```',
    '',
    '## ② base 只在升核／换核时变（换核前后 vs 抖动前后）',
    '',
    '### ②-甲 换核（升核 ⇒ 底色重算 `recomputeAffection`）前后：base **变**',
    '',
    `基线（换核前）＝\`initParams.affectionBase\`；核心集 fixture＝\`{creedIds:['creed-r62-1']}\`（push：intimacy +0.05／trust +0.03／attach_anx −0.02）。`,
    '',
    '| 感情维 | 换核前 base | 换核后 base | Δ |',
    '|---|---|---|---|',
    ...coreDelta.map((d) => `| ${d.dim} | ${n6(d.base)} | ${n6(d.after)} | **+${n6(d.delta)}** |`),
    '',
    '### ②-乙 抖动前后：base **不变**',
    '',
    `同一份断面连跑两轮（第 ${String(jitterRound.index - 1)} → ${String(jitterRound.index)} 轮）：\`initParams.affectionBase\` 前后 \`${JSON.stringify(baseBefore)}\` → \`${JSON.stringify(baseAfter)}\` ⇒ **${baseSame ? '不变' : '变了（红）'}**；同期 current 变了 ${String(changedDims.length)} 维（上表）。`,
    '',
    '## ③ 反证：把「抖动写 base」的路径人为打开（临时）⇒ 必须被断言挡住',
    '',
    '做法（**只动沙盒副本**，产品件一行未改）：把 `_tmp/r62/neg-open/dist/core/numeric/base-layer.js` 的允许表改成',
    "`['init','ascension','core-swap','jitter']`（＝路径人为打开），再把这一轮的感情当前值当成 `character.affectionBase` 写进断面。",
    '',
    `- 反证-甲（打开后第一道闸放行）：${openedPasses === null ? '**未抛**（＝路径确实被打开了）' : `仍抛：\`${openedPasses}\``}`,
    '',
    '- 反证-乙（第二道闸按值拦住）被拒原文：',
    '',
    '```text',
    secondGate ?? '（未抛——错）',
    '```',
    '',
    '```text',
    secondGateOpenedCopy ?? '（未抛——错）',
    '```',
    '',
    `> 结论：允许表被放宽也挡得住——**第二道闸不依赖第一道**。基线一旦被短期抖动改过，「成长」与「此刻」两层读数就再也分不开，故这里是硬抛（不 clamp、不静默收下）。`,
  ];
  md('layers.md', layersMd);
  check('③ 抖动写 base 被第二道闸挡住（两道独立）', secondGate !== null && secondGateOpenedCopy !== null && openedPasses === null,
    `甲=${openedPasses === null ? '放行' : '仍抛'}／乙=${secondGate !== null ? '拦住' : '未拦'}／丙=${secondGateOpenedCopy !== null ? '拦住' : '未拦'}`);

  /* ═══════════════ 6 · turn.md（真跑一轮：四量＋感情 Δ 与来源） ═══════════════ */
  const turnRows = rounds.map((r, index) => {
    const wsr = r.body?.result?.readings?.windowStats ?? r.body?.readings?.windowStats;
    const leg = legRows[index];
    const cur = r.rawBefore.character.affection ?? {};
    const aft = r.rawAfter.character.affection ?? {};
    const deltas = Object.keys(cur).filter((dim) => cur[dim] !== aft[dim]).map((dim) => ({ dim, delta: (aft[dim] ?? 0) - cur[dim] }));
    return {
      round: r.index,
      sentence: r.sentence,
      windowSamples: wsr?.windowSamples ?? null,
      verdictsPushed: (wsr?.verdicts ?? []).filter((v) => v.pushed).map((v) => v.dim),
      deltas,
      leg,
    };
  });
  const turnMd = [
    '# R62 · 四 · 真跑一轮 /turn（四量实读 ＋ 感情 Δ 与来源）',
    '',
    `> 真服务（\`startLocalService\` ＋ \`buildAllRoutes\`）＋ 真 HTTP：\`POST /init/archive → /init/profile → /init/compile → /init/confirm\`，`,
    `> 再连跑 ${String(rounds.length)} 轮 \`POST /turn\`（每轮带 \`window:{windowRounds:20}\`）。沙盒＝\`_tmp/r62/sandbox-turn\`（\`app/data\` 全拷、\`app/runtime\` 清空）。`,
    '> 模型口＝离线确定性桩（评价六维／越界判断／台词各一句；本机无模型端点，未起 llama-server）。',
    '> 感情 Δ ＝**盘上断面**前后（`character.affection`）实读；来源用两条腿的式子**独立复算**核对（`/turn` 响应只带 `readings.pipeline` 摘要，s7 的完整值不在响应里）。',
    '',
    '## ① 最后一轮 windowStats：四量实读（不再全 undetermined）',
    '',
    `- 样本：断面 \`character.windowHistory\` 共 **${String(ws?.storedSamples)}** 条；未整理段 **${String(ws?.untidiedSamples)}** 条；进统计 **${String(ws?.windowSamples)}** 条`,
    `- 四根线（四函数实读）：频率线 **${n6(ws?.windowLines?.freqLine)}**｜死区 **${n6(ws?.windowLines?.trendDeadband)}**（斜率 k2＝${String(ws?.windowLines?.deadbandSlope)}，全段线性；旧地板比例 ${String(ws?.windowLines?.deadbandFloorRatioSuperseded)} 已 superseded）｜轮数 **${String(ws?.windowLines?.recoveryRounds)}** 轮｜落点＝逐维 \`静息+α·(peak−静息)\``,
    `- 常量件状态：**${String(ws?.windowLines?.constantsStatus)}**`,
    '',
    '| 量 | 状态 | ' + (ws?.quantities?.[0]?.perDim ? Object.keys(ws.quantities[0].perDim).join(' | ') : '') + ' |',
    '|---|---|' + (ws?.quantities?.[0]?.perDim ? Object.keys(ws.quantities[0].perDim).map(() => '---').join('|') + '|' : ''),
    ...(ws?.quantities ?? []).map((q) => `| ${q.id} | ${q.status} | ${(ws.quantities[0]?.perDim ? Object.keys(q.perDim) : []).map((d) => (typeof q.values[d] === 'boolean' ? String(q.values[d]) : n6(q.values[d]))).join(' | ')} |`),
    '',
    `- 「持续偏高」读法：**${String(ws?.sustainedHigh?.status)}**${ws?.sustainedHigh?.reason === null ? '' : `（${String(ws?.sustainedHigh?.reason)}）`}`,
    `- 「未被安抚」读法：**${String(ws?.unsoothed?.status)}**${ws?.unsoothed?.reason === null ? '' : `（${String(ws?.unsoothed?.reason)}）`}`,
    '',
    '## ② 逐维两个条件的实判（最后一轮）',
    '',
    '| 情绪维 | win_mean | 出现线（静息） | win_freq | 频率线 | 持续偏高 | win_peak | 落点 | win_recovery | 未被安抚 | 推动 |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
    ...verdicts.map((v) => `| ${v.dim} | ${n6(v.win_mean)} | ${n6(v.freqLevel)} | ${n6(v.win_freq)} | ${n6(v.freqLine)} | ${String(v.sustainedHigh)} | ${n6(v.win_peak)} | ${n6(v.lowBandAtPeak)} | ${String(v.win_recovery)} | ${String(v.unsoothed)} | ${v.pushed ? '**是**' : '否'} |`),
    '',
    `被推动的情绪维：${pushedDims.length === 0 ? '（无）' : pushedDims.join('／')}`,
    '',
    '## ③ 感情逐维 Δ 与来源标注（逐轮）',
    '',
    `> 两条腿：回归腿 \`(base − current)×${String(REG)}\`（#30）／漂移腿 \`(窗口统计值 − current)×${String(DRIFT)}\`（#29）。`,
    `> 「两腿预测」＝\`clamp(current + 回归 + 漂移, 该维区间)\`；「只回归腿」＝\`clamp(current + 回归, 该维区间)\`。`,
    '',
    '| 轮 | 句子 | 窗口样本 | 被推动的情绪维 | 感情逐维 Δ（盘上实读） | 两腿预测 vs 实读（逐维，仅漂移腿有输入的维） | 来源 |',
    '|---|---|---|---|---|---|---|',
    ...turnRows.map((r) => {
      const withStat = r.leg.perDim.filter((d) => d.stat !== null);
      return `| ${String(r.round)} | ${r.sentence} | ${String(r.windowSamples)} | ${r.verdictsPushed.length === 0 ? '—' : r.verdictsPushed.join('／')} | ${r.deltas.length === 0 ? '（无数值变化）' : r.deltas.map((c) => `${c.dim} ${c.delta >= 0 ? '+' : ''}${n6(c.delta)}`).join('；')} | ${withStat.length === 0 ? '（这一轮没有漂移腿输入）' : withStat.map((d) => `${d.dim} 预测 ${n6(d.withDrift)}／实读 ${n6(d.observed)}（只回归腿 ${n6(d.regressionOnly)}）`).join('；')} | ${withStat.length === 0 ? '回归腿（§9.3 #30）' : '**漂移腿（§9.3 #29，0.03）＋回归腿（#30，0.02）**'} |`;
    }),
    '',
    '## ④ 「窗口统计值」是怎么来的（团队构造映射，逐条登记）',
    '',
    `- 判定依据的那一段窗口（**回合开始时**，不含本轮）：样本 ${String(rounds[rounds.length - 1].body?.result?.readings?.windowStat?.basedOn?.samples ?? '—')} 条`,
    `- 最后一轮 \`readings.windowStat\`：\`stat\`＝${JSON.stringify(rounds[rounds.length - 1].body?.result?.readings?.windowStat?.stat ?? null)}`,
    `- 逐维方向与驱动维：${JSON.stringify(rounds[rounds.length - 1].body?.result?.readings?.windowStat?.perDim ?? null)}`,
    `- 口径原话：${String(rounds[rounds.length - 1].body?.result?.readings?.windowStat?.note ?? '—')}`,
    '',
    '> ⚠️ **未载项如实登记**：`参数清单 #39`（各维冲击的幅度表）仍缺 ⇒ 上面的映射**不代定幅度**，',
    '> 只把「窗口说这一维被推着往哪个方向」落成「窗口统计值＝该维区间的那一端」（幅度由她自己的区间与当前值决定，见 `core/numeric/window-lines.ts:affectionWindowStatOf`）。',
  ];
  md('turn.md', turnMd);

  /* ═══════════════ 7 · 既有读法未被改写（源码行锚） ═══════════════ */
  // 缺参数报缺：把断面里的 `initParams` 摘掉（＝旧断面／没走 /init/profile 的落盘）⇒ 四根线一根都不给。
  const noParamsSnapshot = JSON.parse(JSON.stringify(snapAtConfirm));
  delete noParamsSnapshot.initParams;
  const noParams = wire.windowLinesOfSnapshot(noParamsSnapshot);
  check('缺参数报缺：断面没有 initParams ⇒ 四根线一根都不给（不按 0 顶）', noParams.set === null && typeof noParams.reason === 'string',
    noParams.set === null ? noParams.reason : '（竟然给了线——错）');
  const stepsSrc = fs.readFileSync(path.join(ROOT, 'app/src/core/segments/steps.ts'), 'utf8');
  const creedSrc = fs.readFileSync(path.join(ROOT, 'app/src/adapters/creed-induction-wire.ts'), 'utf8');
  check('两道闸都真的挂在产品路径上（步级按值／升核按来路）',
    stepsSrc.includes('assertBaseUnchanged(baseBefore, s.base') && creedSrc.includes("assertBaseWriteSource('ascension'"),
    `steps=${stepsSrc.includes('assertBaseUnchanged(baseBefore, s.base')}；creed=${creedSrc.includes("assertBaseWriteSource('ascension'")}`);
  const statsSrc = fs.readFileSync(path.join(ROOT, 'app/src/core/numeric/window-stats.ts'), 'utf8');
  check('既有四量算式未改（winMean／winFreq／winPeak／winRecovery 仍在，且只多了逐维取线一行）',
    statsSrc.includes('export function winMean') && statsSrc.includes('export function winFreq') && statsSrc.includes('export function winPeak') && statsSrc.includes('export function winRecovery')
    && statsSrc.includes('config.recoveryLowBandByDim?.[dim] ?? config.recoveryLowBand'));
  const readSrc = fs.readFileSync(path.join(ROOT, 'app/src/adapters/window-readings.ts'), 'utf8');
  check('两条读法的判据未改写（sustainedHigh 仍读 win_mean／win_freq；unsoothed 仍读 win_peak 出现＋win_recovery 不成立）',
    readSrc.includes("freq.status === 'undetermined'") && readSrc.includes("recovery.status === 'undetermined'"));
} finally {
  await svc.close();
}

console.log('');
console.log(`R62 CHECK: ${String(pass)} PASS / ${String(fail)} FAIL`);
fs.writeFileSync(path.join(OUT, 'check.log'), `${log.join('\n')}\n\nR62 CHECK: ${String(pass)} PASS / ${String(fail)} FAIL\n`, 'utf8');
process.exit(fail === 0 ? 0 : 1);
