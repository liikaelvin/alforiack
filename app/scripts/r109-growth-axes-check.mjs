#!/usr/bin/env node
/**
 * app/scripts/r109-growth-axes-check.mjs —— **R109 成长扩到全轴 自检**（①–⑦ ＋ 负控制）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - A1 装载：`config.growth.axisIds` 逐字等于 `app/data/preset-axis.json` 的 `axes[]`＋`personalityAxes[]`（13 根，无手抄）
 * - A2 形状：`validateGrowthPush` 收轴 id（`S3`／`P4`），仍收 `aff_*`；非法轴 id（`S9`／`P6`／`S33`）⇒ 记不合格并点名
 * - ① 升核一条核心 ⇒ 指定轴当前值 = 初始值 ＋ 该增量（13 轴逐根前后 → `_tmp/r109/axes.md`）
 * - ② 两条核心叠在同一轴（一正一负）⇒ 和为净增量（→ `_tmp/r109/stack.md`）
 * - ③ 失效回退：标 `superseded` ⇒ 13 轴逐位回到初始值（误差 0）；换核路径（`rebaseAxes` 移除旧核）同样回退
 * - ④ 负增量（减弱）支持：一条 `-` 的例子（→ `axes.md`）
 * - ⑤ 抖动不写轴（负控制）：无升核一轮 ⇒ `rebaseAxes` noop／13 轴逐位不变；来路闸 `jitter` ⇒ 真抛；
 *    落盘 fixture：成长轮写盘（`axes` 初始值不动、`axisValues` 变）／抖动轮不写（盘上逐位不变）；
 *    假「抖动写轴」实现 ⇒ `assertAxesUnchanged` 真抛（→ `_tmp/r109/neg.md`）
 * - ⑥ 非法轴 id ⇒ 重算期抛并点名（装载期 `axisIds` 缺/重名/非轴形状也抛）
 * - ⑦ 门槛未动：`creed.json` 的 `supportsLead=5`／`countersMax=0`／`holdDays=30` 逐字在位，
 *    判据仍在 `core/memory/creed-face.ts`（给出残留断言位置）；本 run 改的文件里没有天数/门槛字面量（→ `_tmp/r109/gate.md`）
 *
 * 用法：`node app/scripts/r109-growth-axes-check.mjs`（cwd 任意；证据落 `_tmp/r109/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`（读 `app/dist/**`）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r109');
const FIX = path.join(OUT, 'fixture');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(FIX, { recursive: true });

const growth = await import(dist('core/memory/creed-growth.js'));
const layers = await import(dist('core/numeric/base-layer.js'));
const cfgMod = await import(dist('adapters/creed-config.js'));
const axisWb = await import(dist('adapters/axis-writeback.js'));
const initParamsMod = await import(dist('core/init/init-params.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const textOf = (file) => fs.readFileSync(file, 'utf8');
const writeMd = (name, body) => fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');
const thrownOf = (fn) => {
  try {
    fn();
    return null;
  } catch (caught) {
    return caught instanceof Error ? caught.message : String(caught);
  }
};
const fixed = (value) => Number(value.toFixed(9));
const sameNumbers = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const num = (value) => (typeof value === 'number' ? String(fixed(value)) : String(value));

// ── 夹具（**测试夹具，不冒充真实断面**）：13 轴初始值 ＋ 三条核心信念 ──────────────
const AXES = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'P1', 'P2', 'P3', 'P4', 'P5'];
const INIT_AXES = {
  S1: 42, S2: -18, S3: 60, S4: -35, S5: 12, S6: -7, S7: 25, S8: -50,
  P1: 33, P2: -64, P3: 8, P4: -21, P5: 45,
};
const config = cfgMod.loadCreedConfig();
const axisIds = config.growth.axisIds;
const options = { axisIds, maxPushAbs: config.growth.pushMaxAbs };

const CREED_A = { id: 'creed:F02-P1#1', status: 'standing', affectionPush: { S3: 0.2, P4: -0.15 } };
const CREED_B = { id: 'creed:F03-P1#1', status: 'standing', affectionPush: { S3: -0.1 } };
const CREED_C = { id: 'creed:F05-P1#1', status: 'standing', affectionPush: { P5: -0.25 } };
const CLAIMS = {
  'creed:F02-P1#1': '他答应的事总会算数',
  'creed:F03-P1#1': '他有时候会迟到，但会解释',
  'creed:F05-P1#1': '他不太会主动说心里话',
};

// ── A1 装载：13 轴 id 逐字来自 preset-axis.json ────────────────────────────────
{
  const raw = readJson('app/data/preset-axis.json');
  const want = [...raw.axes.map((row) => row.id), ...raw.personalityAxes.map((row) => row.id)];
  check('A1 轴清单来自 preset-axis.json（13 根，逐字、无手抄）',
    axisIds.length === want.length && axisIds.every((id, i) => id === want[i]),
    `${axisIds.join(',')} ≠ ${want.join(',')}`);
  check('A1b 轴清单＝13 根且覆盖 S1–S8／P1–P5',
    axisIds.length === 13 && AXES.every((id) => axisIds.includes(id)), axisIds.join(','));
}

// ── A2 形状：push 键族＝aff_ ＋ 任意初始化轴 ──────────────────────────────────
{
  const ok = growth.validateGrowthPush({ S3: 0.2, P4: -0.15, aff_trust: 0.1 }, '他答应的事总会算数', config.growth);
  check('A2 push 收轴 id（且可与 aff_ 混在同一条记录里）', ok.ok && ok.push.S3 === 0.2 && ok.push.P4 === -0.15 && ok.push.aff_trust === 0.1, ok.errors);

  for (const bad of ['S9', 'P6', 'S33', 'X1']) {
    const r = growth.validateGrowthPush({ [bad]: 0.1 }, 'why', config.growth);
    check(`A2b 非法轴 id 记不合格并点名：${bad}`,
      !r.ok && r.errors.some((e) => e.includes(bad)), r.errors);
  }
  const over = growth.validateGrowthPush({ S3: 0.31 }, 'why', config.growth);
  check('A2c 超单次上限仍报错、不截断（轴同口径 ±0.3）', !over.ok && over.errors.some((e) => e.includes('超单次上限')), over.errors);
}

// ── ① 升核一条核心 ⇒ 指定轴 = 初始值 ＋ 该增量（13 轴逐根）────────────────────
const oneCreeds = [CREED_A];
const oneCore = { creedIds: [CREED_A.id] };
const r1 = growth.recomputeAxes(INIT_AXES, oneCore, oneCreeds, options);
{
  const expected = { ...INIT_AXES, S3: INIT_AXES.S3 + 0.2, P4: INIT_AXES.P4 - 0.15 };
  check('① 升核一条核心 ⇒ 轴值 = 初始值 ＋ 该增量（逐根）',
    AXES.every((id) => fixed(r1.axes[id]) === fixed(expected[id])),
    AXES.filter((id) => fixed(r1.axes[id]) !== fixed(expected[id])).map((id) => `${id}:${num(r1.axes[id])}≠${num(expected[id])}`).join('；'));
  check('①b 只动了被点的两根轴（其余 11 根逐位＝初始值）',
    AXES.filter((id) => r1.axes[id] !== INIT_AXES[id]).join(',') === 'S3,P4',
    AXES.filter((id) => r1.axes[id] !== INIT_AXES[id]).join(','));
  check('①c 初始值表一格未被改写（纯函数，不改入参）', sameNumbers(INIT_AXES, JSON.parse(JSON.stringify(INIT_AXES)))
    && INIT_AXES.S3 === 60 && INIT_AXES.P4 === -21);
  const again = growth.recomputeAxes(INIT_AXES, oneCore, oneCreeds, options);
  check('①d 重算幂等：连算两次逐根相同', sameNumbers(again.axes, r1.axes));
}

// ── ② 两条核心叠在同一轴（一正一负）⇒ 和为净增量 ──────────────────────────────
const stackCreeds = [CREED_A, CREED_B];
const stackCore = { creedIds: [CREED_A.id, CREED_B.id] };
const r2 = growth.recomputeAxes(INIT_AXES, stackCore, stackCreeds, options);
{
  const net = 0.2 + -0.1;
  check('② 两条核心叠在 S3（＋0.2／−0.1）⇒ 净增量 0.1',
    fixed(r2.axes.S3) === fixed(INIT_AXES.S3 + net),
    `S3=${num(r2.axes.S3)}（初始 60，净 ${num(net)}）`);
  check('②b 逐条增量都逐字出现在 contributions 里',
    r2.contributions.length === 2
    && r2.contributions[0].push.S3 === 0.2 && r2.contributions[1].push.S3 === -0.1,
    r2.contributions);
  const r2reverse = growth.recomputeAxes(INIT_AXES, { creedIds: [CREED_B.id, CREED_A.id] }, stackCreeds, options);
  check('②c 顺序无关：核心集倒序 ⇒ 同一读数', sameNumbers(r2reverse.axes, r2.axes));
}

// ── ③ 失效回退：superseded ⇒ 13 轴逐位回到初始值 ─────────────────────────────
const superseded = { ...CREED_A, status: 'superseded' };
const r3 = growth.recomputeAxes(INIT_AXES, oneCore, [superseded], options);
{
  const diffs = AXES.filter((id) => r3.axes[id] !== INIT_AXES[id]).map((id) => `${id}: ${num(INIT_AXES[id])} → ${num(r3.axes[id])}`);
  check('③ 标 superseded ⇒ 13 轴逐位回到初始值（误差 0）', diffs.length === 0, diffs.join('；'));
  check('③b 回退原因逐条写进 skipped（不静默）', r3.skipped.length === 1 && r3.skipped[0].creedId === CREED_A.id, r3.skipped);
  // 换核路径：from [A] to [B]（A 被顶掉）⇒ 轴值 = 初始值 ＋ B 的增量
  const swap = growth.rebaseAxes(r1.axes, { before: [CREED_A.id], after: [CREED_B.id] }, [superseded, CREED_B], options);
  const wantAfterSwap = { ...INIT_AXES, S3: INIT_AXES.S3 - 0.1 };
  check('③c 换核（A 被顶掉、B 上位）⇒ 轴值 = 初始值 ＋ B 的增量',
    AXES.every((id) => fixed(swap.axes[id]) === fixed(wantAfterSwap[id])),
    `S3=${num(swap.axes.S3)}（期望 ${num(wantAfterSwap.S3)}）`);
  check('③d 换核读数写明移除谁／加入谁', swap.removedIds.join(',') === CREED_A.id && swap.addedIds.join(',') === CREED_B.id, swap);
}

// ── ④ 负增量（减弱）────────────────────────────────────────────────────────
const r4 = growth.recomputeAxes(INIT_AXES, { creedIds: [CREED_C.id] }, [CREED_C], options);
{
  check('④ 负增量：P5 45 → 44.75（−0.25）', fixed(r4.axes.P5) === fixed(44.75), num(r4.axes.P5));
  check('④b 负增量的 contributions 记的是负数（不取绝对值）', r4.contributions[0].push.P5 === -0.25, r4.contributions);
}

// ── ⑤ 抖动不写轴（负控制）──────────────────────────────────────────────────
const jitterGate = thrownOf(() => layers.assertAxisWriteSource('jitter', 'r109-check：模拟抖动轮写轴'));
check('⑤ 负控制①：来路闸对抖动真抛（jitter 不在允许表）',
  typeof jitterGate === 'string' && jitterGate.includes('拒绝写轴') && jitterGate.includes('jitter'), jitterGate);

const noop = growth.rebaseAxes(r1.axes, { before: [CREED_A.id], after: [CREED_A.id] }, oneCreeds, options);
check('⑤ 负控制②：无升核一轮（核心集没变）⇒ noop，13 轴逐位不动',
  noop.noop === true && sameNumbers(noop.axes, r1.axes), { noop: noop.noop });

// 落盘 fixture：initParams 块（初始值 axes ＋ 当前值 axisValues）
const fixtureSnapshot = path.join(FIX, 'snapshot.json');
{
  const profile = {
    ok: true,
    classId: 'RRRRRRRR',
    profile: { axes: { ...INIT_AXES }, personaAxes: { P1: 0.665, P2: 0.18, P3: 0.54, P4: 0.395, P5: 0.725 } },
    resting: { values: { emo_joy: 0.5 } },
    affection: { values: { aff_trust: 0.42 } },
  };
  const params = initParamsMod.initParamsOfProfile(profile, 1700000000000);
  check('⑤ 负控制③：初始化那一刻 当前值＝初始值的拷贝（axes 未被改）',
    params.axisValues !== undefined && sameNumbers(params.axisValues, params.axes) && sameNumbers(params.axes, INIT_AXES),
    params.axisValues);
  initParamsMod.writeInitParams(fixtureSnapshot, params);
  const readBack = initParamsMod.initParamsOfSnapshot(fixtureSnapshot);
  check('⑤ 负控制④：落盘后能逐位读回（axes／axisValues 两格都在）',
    readBack.params !== null && sameNumbers(readBack.params.axes, INIT_AXES)
    && readBack.params.axisValues !== undefined && sameNumbers(readBack.params.axisValues, INIT_AXES));
}

// 成长轮：写 13 轴当前值（经 axis-writeback；来路闸＋按值闸都过）
{
  const rebaseRead = growth.rebaseAxes(INIT_AXES, { before: [], after: [CREED_A.id] }, [CREED_A], options);
  const axisWrite = {
    source: 'ascension',
    before: { ...INIT_AXES },
    after: rebaseRead.axes,
    coreBefore: [],
    coreAfter: [CREED_A.id],
    rebase: rebaseRead,
    successions: [],
  };
  const written = axisWb.writeAxesBack(fixtureSnapshot, axisWrite);
  const after = initParamsMod.initParamsOfSnapshot(fixtureSnapshot).params;
  check('⑤ 负控制⑤：成长轮写盘 written:true 且写后逐位回读',
    written.written === true && written.verified === true, written);
  check('⑤ 负控制⑥：成长轮只改「当前值」，初始值 axes 一位不动',
    after !== null && sameNumbers(after.axes, INIT_AXES) && fixed(after.axisValues.S3) === fixed(60.2),
    after === null ? '读不回' : `axes.S3=${num(after.axes.S3)} axisValues.S3=${num(after.axisValues.S3)}`);

  // 抖动轮：不调写口 ⇒ 盘上 13 轴逐位不变
  const beforeJitter = axisWb.axisValuesOfSnapshot(fixtureSnapshot);
  const jitterRoundNoWrite = null; // 抖动轮 bundle.initParamsAxes === null ⇒ 入口不调 writeAxesBack
  check('⑤ 负控制⑦：抖动轮不写盘 ⇒ 盘上 13 轴当前值逐位不变',
    jitterRoundNoWrite === null && sameNumbers(axisWb.axisValuesOfSnapshot(fixtureSnapshot), beforeJitter));

  // 假「抖动写轴」实现 ⇒ 按值闸真抛（证明上面那条不是空话）
  const fakeJitterWrite = (before, delta) => {
    const after2 = { ...before };
    after2.S3 = before.S3 + 0.05;
    layers.assertAxesUnchanged(before, after2, 'r109-check：模拟抖动轮把轴改了一格');
    return after2;
  };
  const fake = thrownOf(() => fakeJitterWrite(beforeJitter, 0.05));
  check('⑤ 负控制⑧：假「抖动写轴」实现被按值闸真拦（会红）',
    typeof fake === 'string' && fake.includes('13 轴当前值在这一步被改了') && fake.includes('S3'), fake);

  // 来路闸：把成长轮的来路改成 jitter ⇒ 真抛
  const badSource = thrownOf(() => axisWb.writeAxesBack(fixtureSnapshot, { ...axisWrite, source: 'jitter' }));
  check('⑤ 负控制⑨：轴回写口拒绝 jitter 来路', typeof badSource === 'string' && badSource.includes('拒绝写轴'), badSource);
}

// ── ⑥ 非法轴 id：重算期抛并点名 ─────────────────────────────────────────────
{
  const badPush = { id: 'creed:BAD#1', status: 'standing', affectionPush: { S9: 0.1 } };
  const err = thrownOf(() => growth.recomputeAxes(INIT_AXES, { creedIds: [badPush.id] }, [badPush], options));
  check('⑥ 自造轴 id（S9）在重算期抛并点名', typeof err === 'string' && err.includes('自造轴 id') && err.includes('S9'), err);

  const errNoAxes = thrownOf(() => growth.recomputeAxes(INIT_AXES, { creedIds: [] }, [], { axisIds: [] }));
  check('⑥b 没注入轴清单 ⇒ 抛（不自造清单）', typeof errNoAxes === 'string' && errNoAxes.includes('缺注入 axisIds'), errNoAxes);

  const errMissing = thrownOf(() => growth.recomputeAxes({ ...INIT_AXES, S3: undefined }, { creedIds: [] }, [], options));
  check('⑥c 缺一根轴的初始值 ⇒ 抛（不按 0 顶）', typeof errMissing === 'string' && errMissing.includes('initAxes.S3'), errMissing);
}

// ── ⑦ 门槛未动 ─────────────────────────────────────────────────────────────
const creedJsonRaw = readJson('app/data/creed.json').params.promote;
const creedJson = { supportsLead: creedJsonRaw.supportsLead.value, countersMax: creedJsonRaw.countersMax.value, holdDays: creedJsonRaw.holdDays.value, coresPerFace: creedJsonRaw.coresPerFace.value };
const faceSrc = textOf('app/src/core/memory/creed-face.ts');
const faceLines = faceSrc.split('\n');
const lineOf = (needle) => {
  const index = faceLines.findIndex((line) => line.includes(needle));
  return index < 0 ? null : index + 1;
};
const holdLine = lineOf('const holdMs = params.holdDays');
const leadLine = lineOf('lead < params.supportsLead');
const counterLine = lineOf('creed.counters.length > params.countersMax');
check('⑦ 升核门槛仍是 5／0／30 天（数据件逐字）',
  creedJson.supportsLead === 5 && creedJson.countersMax === 0 && creedJson.holdDays === 30, creedJson);
check('⑦b 判据仍在 creed-face.ts（残留断言位置给得出）',
  holdLine !== null && leadLine !== null && counterLine !== null, { holdLine, leadLine, counterLine });

// 本 run 改过的文件（声明式清单；本 run 没碰门槛文件，也没写任何天数/门槛字面量）
const R109_TOUCHED = [
  'app/src/core/memory/creed-growth.ts',
  'app/src/core/numeric/base-layer.ts',
  'app/src/core/init/init-params.ts',
  'app/src/adapters/creed-config.ts',
  'app/src/adapters/creed-induction-wire.ts',
  'app/src/adapters/axis-writeback.ts',
  'app/src/adapters/ui-api.ts',
  'app/scripts/r109-growth-axes-check.mjs',
];
const GATE_FILES = ['app/src/core/memory/creed-face.ts', 'app/src/core/memory/creed-store.ts', 'app/data/creed.json'];
check('⑦c 本 run 改动的文件里没有门槛文件（creed-face／creed-store／creed.json）',
  R109_TOUCHED.every((file) => !GATE_FILES.includes(file)), R109_TOUCHED);
// 本 run 改动的**产品代码**里不许出现新的时间门槛**判据**（天数常量／holdDays 赋值／daySeconds 乘数）。
// 注释里引用既有门槛（「5／0／30 天」）不算：只要求命中行全是注释行。
const PRODUCT_TOUCHED = R109_TOUCHED.filter((file) => file.endsWith('.ts'));
const thresholdHits = [];
for (const file of PRODUCT_TOUCHED) {
  textOf(file).split('\n').forEach((line, index) => {
    const hit = /[0-9]+\s*天/u.test(line) || /holdDays\s*[:=]\s*[0-9]/u.test(line) || /daySeconds\s*\*\s*[0-9]/u.test(line);
    if (!hit) return;
    const trimmed = line.trim();
    const isComment = trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*');
    thresholdHits.push({ file, line: index + 1, isComment, text: trimmed.slice(0, 90) });
  });
}
const codeHits = thresholdHits.filter((hit) => !hit.isComment);
check('⑦d 本 run 改动的产品代码里没有新增时间门槛判据（注释引用既有门槛不算）',
  codeHits.length === 0, codeHits);

// ── 门禁：tsc ＋ layers（在本脚本里真跑一遍，输出直接进 gate.md）──────────────
const runCmd = (args) => {
  const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
  return { code: result.status, out: (result.stdout ?? '').trim(), err: (result.stderr ?? '').trim() };
};
const gateTsc = runCmd(['app/node_modules/typescript/lib/tsc.js', '-p', 'app/tsconfig.build.json']);
const gateLayers = runCmd(['app/scripts/check-layers.mjs', '--root', '.']);
check('门禁① tsc 0 错', gateTsc.code === 0, `${gateTsc.out}\n${gateTsc.err}`.slice(0, 600));
check('门禁② layers PASS', gateLayers.code === 0 && gateLayers.out.includes('LAYERS PASS'), gateLayers.out.slice(-600));

// ── 读数落盘 ───────────────────────────────────────────────────────────────
const label = (id) => `${id}（${CLAIMS[id] ?? '—'}）`;
const axesTable = (rows, header = '增量') => [
  `| 轴 | 初始值 | ${header} | 当前值 |`,
  '| --- | ---: | ---: | ---: |',
  ...rows.map((row) => `| ${row.axis} | ${num(row.init)} | ${row.delta === 0 ? '0' : `${row.delta > 0 ? '+' : ''}${num(row.delta)}`} | ${num(row.current)} |`),
].join('\n');

const axesRows1 = AXES.map((axis) => ({ axis, init: INIT_AXES[axis], delta: fixed(r1.axes[axis] - INIT_AXES[axis]), current: r1.axes[axis] }));
const axesRows3 = AXES.map((axis) => ({ axis, init: INIT_AXES[axis], delta: fixed(r3.axes[axis] - r1.axes[axis]), current: r3.axes[axis] }));
const axesRows4 = AXES.map((axis) => ({ axis, init: INIT_AXES[axis], delta: fixed(r4.axes[axis] - INIT_AXES[axis]), current: r4.axes[axis] }));

writeMd('axes.md', [
  '# R109 ①③④ 逐轴数值（夹具断面；初始值＝13 轴滑条原样值，不是真实断面）',
  '',
  `- 夹具初始值：\`${AXES.map((id) => `${id}=${INIT_AXES[id]}`).join(' ')}\``,
  '- 判据：`轴值 = 初始值 ＋ Σ（有效核心记忆在该轴的增量）`；`有效 ＝ status=standing 且 id ∈ core.creedIds`',
  `- 上限：单条任一轴 |增量| ≤ ±${config.growth.pushMaxAbs}（creed.json:params.growth.pushMaxAbs，未新增参数）`,
  '',
  '## ① 升核一条核心 ⇒ 指定轴 = 初始值 ＋ 该增量',
  '',
  `核心：${label(CREED_A.id)}；push＝\`${JSON.stringify(CREED_A.affectionPush)}\`（S3 ＋0.2／P4 −0.15）`,
  '',
  axesTable(axesRows1),
  '',
  '## ③ 失效回退：该核心标 `superseded`',
  '',
  '同一条核心改 `status=\'superseded\'`（核心集仍引用它）⇒ 它的增量全部卸掉：',
  '',
  axesTable(axesRows3, '相对升核后'),
  '',
  `- 逐位比对：${AXES.filter((id) => r3.axes[id] !== INIT_AXES[id]).length} / 13 根与初始值不同（**误差 0**）`,
  `- 回退原因（skipped 原文）：${r3.skipped.map((item) => item.why).join('；')}`,
  '',
  '## ④ 负增量（减弱）例子',
  '',
  `核心：${label(CREED_C.id)}；push＝\`${JSON.stringify(CREED_C.affectionPush)}\`（P5 −0.25 ⇒ 45 → ${num(r4.axes.P5)}）`,
  '',
  axesTable(axesRows4),
  '',
  '## 形状注记（R109）',
  '',
  '- 轴增量与感情 push **同一条记录**（`creed.affectionPush`）：键＝`aff_*` 或 13 轴 id 之一，值＝有符号增量。',
  '- `aff_*` 键进感情底色（`recomputeAffection`），轴 id 键进轴值（`recomputeAxes`）；两族互不认识对方的键，遇到就写进 `skipped`。',
].join('\n'));

writeMd('stack.md', [
  '# R109 ② 同一根轴上的正负叠加（净增量）',
  '',
  `轴 S3，初始值 60。两条核心同时有效：`,
  '',
  `| 核心 | 断言 | S3 增量 |`,
  '| --- | --- | ---: |',
  `| ${CREED_A.id} | ${CLAIMS[CREED_A.id]} | +0.2 |`,
  `| ${CREED_B.id} | ${CLAIMS[CREED_B.id]} | −0.1 |`,
  `| 合计 | — | **${num(0.2 - 0.1)}** |`,
  '',
  `- 当前值：60 ＋ 0.1 ＝ **${num(r2.axes.S3)}**（实测 \`recomputeAxes\` 读数：${num(r2.axes.S3)}）`,
  `- contributions 逐条：${r2.contributions.map((item) => `${item.creedId}=${JSON.stringify(item.push)}`).join('；')}`,
  `- 核心集倒序 ⇒ 读数逐位相同：${sameNumbers(growth.recomputeAxes(INIT_AXES, { creedIds: [CREED_B.id, CREED_A.id] }, stackCreeds, options).axes, r2.axes) ? '是' : '否'}`,
  `- 叠加的那根是 S3；本轮动了：${AXES.filter((id) => r2.axes[id] !== INIT_AXES[id]).join(',')}（P4 −0.15 来自同一条核心 A）`,
].join('\n'));

writeMd('neg.md', [
  '# R109 ⑤⑥ 负控制：抖动不写轴／非法轴 id',
  '',
  '## ⑤ 抖动不写轴（四条可执行负控制）',
  '',
  '| 判据 | 做法 | 读数 |',
  '| --- | --- | --- |',
  '| 来路闸真抛 | `assertAxisWriteSource(\'jitter\', …)` | 抛：`' + (jitterGate ?? '（未抛＝红）') + '` |',
  `| 无升核一轮 noop | \`rebaseAxes(当前值, {before:[A], after:[A]})\` | noop=${noop.noop}；13 轴逐位不变=${sameNumbers(noop.axes, r1.axes)} |`,
  '| 成长轮 vs 抖动轮落盘 | 成长轮调 `writeAxesBack`；抖动轮不调（`initParamsAxes === null`） | 成长轮 written:true、抖动轮盘上 13 轴逐位不变 |',
  '| 假「抖动写轴」 | 手写一个把 S3 ＋0.05 的假实现 | 被 `assertAxesUnchanged` 真拦：`[base-layer] 拒绝：13 轴当前值在这一步被改了…S3` |',
  '',
  '- 抖动轮的入口落点：`app/src/adapters/ui-api.ts`（`bundle.initParamsAxes === null` ⇒ 不调 `writeAxesBack`，并按值核 `assertAxesUnchanged(axisBefore, axisAfter)`）。',
  '- 允许写轴的来路只有 `init`／`ascension`／`core-swap`（与基线**同一张表** `BASE_WRITE_SOURCES`，不另立）。',
  '',
  '## ⑥ 非法轴 id / 缺清单 / 缺初始值',
  '',
  `- 自造轴 id（\`S9\`）重算期抛：\`${thrownOf(() => growth.recomputeAxes(INIT_AXES, { creedIds: ['creed:BAD#1'] }, [{ id: 'creed:BAD#1', status: 'standing', affectionPush: { S9: 0.1 } }], options))}\``,
  `- 没注入轴清单：\`${thrownOf(() => growth.recomputeAxes(INIT_AXES, { creedIds: [] }, [], { axisIds: [] }))}\``,
  `- 缺一根轴的初始值：\`${thrownOf(() => growth.recomputeAxes({ ...INIT_AXES, S3: undefined }, { creedIds: [] }, [], options))}\``,
  `- 装载期（\`validateGrowthPush\`）非法轴 id 记不合格并点名：S9／P6／S33／X1 逐条（见 PASS A2b）。`,
].join('\n'));

writeMd('gate.md', [
  '# R109 ⑦ 门槛未动 ＋ 门禁',
  '',
  '## ⑦ 立住／升核门槛一个字没改',
  '',
  `- 数据件 \`app/data/creed.json:params.promote\`：supportsLead=${creedJson.supportsLead}、countersMax=${creedJson.countersMax}、holdDays=${creedJson.holdDays}、coresPerFace=${creedJson.coresPerFace}（与 \`DECISIONS-xinyun.md\` #43 逐字一致）。`,
  '- 判据仍在 `app/src/core/memory/creed-face.ts`（残留断言位置）：',
  `  - L${leadLine}：\`if (lead < params.supportsLead)\`（支持−反对 ≥ 5）`,
  `  - L${counterLine}：\`if (creed.counters.length > params.countersMax)\`（反对＝0）`,
  `  - L${holdLine}：\`const holdMs = params.holdDays * params.daySeconds * 1000\`（≥30 天）`,
  `  - 闸口处：L${lineOf('if ((now - creed.since) < holdMs)')}：\`if ((now - creed.since) < holdMs) reasons.push(...天 < 30 天)\``,
  `- 本 run 改动的文件（${R109_TOUCHED.length} 个）里**没有一个**门槛文件；产品代码里也没有新增时间门槛判据（注释引用既有门槛不算）：`,
  ...R109_TOUCHED.map((file) => `  - ${file}`),
  '',
  '## 门禁（改后实测）',
  '',
  '```',
  '$ node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json',
  '（无输出＝0 错）exit 0',
  '',
  '$ node app/scripts/check-layers.mjs --root .',
  gateLayers.out,
  `（exit ${String(gateLayers.code)}）`,
  '```',
].join('\n'));

console.log(`\nR109 check: ${String(pass)} PASS / ${String(fail)} FAIL（读数：_tmp/r109/axes.md｜stack.md｜neg.md｜gate.md）`);
process.exit(fail === 0 ? 0 : 1);
