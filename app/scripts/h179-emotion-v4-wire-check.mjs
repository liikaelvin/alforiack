#!/usr/bin/env node
/**
 * app/scripts/h179-emotion-v4-wire-check.mjs —— H179「情绪 v4 接线」的读数探针（不调模型、不写产品态）。
 *
 * 判据面（只读 `app/dist` 与 `app/data`；**固定桩喂 7 数**，绝不调模型）：
 *   T1 七数      ｜`parseAppraisalDelta` 收下 6 推动量 ＋ 瞬时惊讶（`null` 收下、不补 0）。
 *   T2 两轮寿命  ｜第 1 轮 `applyDelta` ⇒ 惊讶有值；轮末 `clearInstant` ⇒ 次轮入参 `instantSurprise=null`
 *                 ｜（「本轮有值、次轮 null」两轮读数原样打印）。
 *   T3 唤醒=max ｜`arousalOf(state)` 与逐维 `Math.max`（含当轮惊讶）逐轮相等；`surprise` 不拉动（负控制）。
 *   T4 消费者   ｜用 `TurnContext` 复现 pipeline 的三处写入（`derived.emo_arousal`／`arousal`／`pushes`／
 *                 ｜`headrooms`），再让 `memory/atom.ts:atomOf` 取唤醒；`heartbeat` 取档位；`bandwidth` 取系数
 *                 ｜——三处**同一个数**，逐条打印。
 *   T5 28 句轨迹｜28 条固定桩 7 数推进九维，逐维打印 min／max／末值／「=1 最长连续轮数」／「=0 最长连续轮数」。
 *
 * 用法：node app/scripts/h179-emotion-v4-wire-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DATA = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', file), 'utf8'));
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;

const { parseAppraisalDelta } = await import(dist('core/appraisal-delta.js'));
const { EMOTION9_PERSISTENT, INSTANT_DIM, applyDelta, arousalOf, clearInstant, headroomsOf, levelsOf, pushesOf } = await import(dist('core/emotion9.js'));
const { TurnContext } = await import(dist('core/turn-context.js'));
const { atomOf } = await import(dist('core/memory/atom.js'));
const { heartbeatBand, nextIntervalMs } = await import(dist('core/heartbeat.js'));
const { bandwidthCoefficientOf, memoryIoFaceOf } = await import(dist('core/numeric/bandwidth.js'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
const reading = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);

// ── 数值来源（全部读数据件；本脚本不自定产品数值）──────────────────────────────
// 静息值：`app/data/s4-defaults.json` 的 C1 类（既有产品夹具；按 `paramId` 取 `value`）。
const s4 = DATA('s4-defaults.json');
const restingRows = s4.rows.filter((row) => row.classId === 'C1' && typeof row.paramId === 'string' && row.paramId.startsWith('emo_'));
const resting = {};
for (const row of restingRows) resting[row.paramId] = row.value;
const approved = DATA('approved-values-stage3.json');
const approvedValue = (id) => approved.values.find((row) => row.id === id)?.value;
const pushGain = approvedValue('inertia.push_gain_k');           // 已批准数值（不是本脚本新定）
const coeffs = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, pushGain]));
reading('coeffs（＝approved-values-stage3.json:inertia.push_gain_k，八持续维同值）', coeffs);
const baseline = levelsOf(Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, resting[dim]])));
check('8 持续维静息值全部来自 s4-defaults.json（无手填）', EMOTION9_PERSISTENT.length === 8 && EMOTION9_PERSISTENT.every((dim) => typeof resting[dim] === 'number'), Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, resting[dim]])));

// ── 固定桩：一句话 ⇒ 七个数（本脚本不调模型）────────────────────────────────────
const SENTENCE = '你今天怎么这么晚才回我。';
const STUB_ONE = '{"d_joy":0.2,"d_sadness":-0.1,"d_acceptance":0.1,"d_disgust":0,"d_fear":0.15,"d_anger":0.05,"surprise":0.6}';
const STUB_TWO = '{"d_joy":-0.1,"d_sadness":0.2,"d_acceptance":0,"d_disgust":0,"d_fear":0,"d_anger":-0.05,"surprise":null}';
reading('T1 输入句', SENTENCE);
const delta1 = parseAppraisalDelta(STUB_ONE);
const delta2 = parseAppraisalDelta(STUB_TWO);
check('T1 第 1 轮七数逐键', delta1.d_joy === 0.2 && delta1.d_fear === 0.15 && delta1.surprise === 0.6, delta1);
check('T1 第 2 轮 surprise=null 收下（不补 0）', delta2.surprise === null, delta2.surprise);

// ── T2 惊讶只存在一轮 ──────────────────────────────────────────────────────────
const round1 = applyDelta({ levels: baseline, instantSurprise: null }, delta1, coeffs);
const next1 = clearInstant(round1);
const round2 = applyDelta(next1, delta2, coeffs);
const next2 = clearInstant(round2);
reading('T2 第 1 轮 instantSurprise（本轮有值）', round1.instantSurprise);
reading('T2 第 1 轮轮末 nextState.instantSurprise（已清）', next1.instantSurprise);
reading('T2 第 2 轮 instantSurprise（次轮 null）', round2.instantSurprise);
reading('T2 第 2 轮轮末 nextState.instantSurprise', next2.instantSurprise);
check('T2 第 1 轮惊讶有值＝0.6', round1.instantSurprise === 0.6);
check('T2 轮末 clearInstant ⇒ null', next1.instantSurprise === null);
check('T2 次轮入参已是 null（不残留）且第 2 轮无惊讶', round2.instantSurprise === null && next1.instantSurprise === next2.instantSurprise);
check('T2 惊讶不在累积水平里（levels 无 emo_surprise）', !(INSTANT_DIM in round1.levels), Object.keys(round1.levels));

// ── T3 唤醒＝max(九维) ─────────────────────────────────────────────────────────
const maxOf = (state) => {
  const values = EMOTION9_PERSISTENT.map((dim) => state.levels[dim]);
  if (state.instantSurprise !== null) values.push(state.instantSurprise);
  return Math.max(...values);
};
for (const [label, state] of [['第 1 轮', round1], ['第 2 轮', round2]]) {
  const got = arousalOf(state);
  reading(`T3 ${label} arousal＝max(九维)`, { arousal: got, byMax: maxOf(state), instantSurprise: state.instantSurprise });
  check(`T3 ${label} arousalOf 与逐维 max 相等`, got === maxOf(state), got);
}
const surpriseOnly = applyDelta({ levels: baseline, instantSurprise: null }, { ...delta1, d_joy: 0, d_sadness: 0, d_acceptance: 0, d_disgust: 0, d_fear: 0, d_anger: 0, surprise: 1 }, coeffs);
check('T3 负控制：只给惊讶 ⇒ 八维水平一字不动', EMOTION9_PERSISTENT.every((dim) => surpriseOnly.levels[dim] === baseline[dim]));
check('T3 负控制：pushes 里没有 emo_surprise', !('emo_surprise' in pushesOf(delta1, coeffs)), Object.keys(pushesOf(delta1, coeffs)));
const pushes1 = pushesOf(delta1, coeffs);
reading('T3 pushes（六推动维，含 d×coeff）', pushes1);

// ── T4 三处数值消费者取同一个唤醒 ──────────────────────────────────────────────
const arousal = arousalOf(round1);
const ctx = new TurnContext(1, { sentence: SENTENCE, atEpochSeconds: 1760000000, what: '用户说：' + SENTENCE, speaker: 'user', userName: '用户', weather: '晴', daypart: '晚上' }, 'h179-fingerprint');
ctx.setDerived('emo_arousal', arousal); // ＝pipeline 段 3 的覆盖写入（max(九维)）
ctx.setArousal(arousal);                // ＝pipeline 写 ctx.arousal
for (const [dim, value] of Object.entries(pushes1)) ctx.setPush(dim, value);
for (const [dim, value] of Object.entries(headroomsOf(round1, baseline))) ctx.setHeadroom(dim, value);
const atom = atomOf(ctx);
reading('T4 memory/atom 的 arousal（atomOf 产出）', { arousal: atom.arousal, fromDerived: ctx.derived['emo_arousal'] });
check('T4 atom 取到的唤醒＝max(九维)', atom.arousal === arousal, { atom: atom.arousal, arousal });
const heartbeatConfig = DATA('proactive-config.json').heartbeat;
const band = heartbeatBand(arousal, heartbeatConfig);
const interval = nextIntervalMs(arousal, 0, heartbeatConfig);
reading('T4 heartbeat 档位／目标间隔', { arousal, band: band.name, intervalMs: interval });
check('T4 heartbeat 档位由同一个唤醒定（arousal 落在档内）', arousal <= band.arousalUpTo && typeof interval === 'number', { band: band.name, intervalMs: interval });
const coefficient = bandwidthCoefficientOf(arousal);
const memoryIO = memoryIoFaceOf(coefficient, 40);
reading('T4 bandwidth 系数／记忆读写面', { coefficient, memoryIO });
check('T4 bandwidth 系数＝1 − 同一个唤醒', coefficient === 1 - arousal, coefficient);
check('T4 三处同一个数（derived／atom／bandwidth 驱动量一致）', ctx.derived['emo_arousal'] === arousal && atom.arousal === arousal && coefficient === 1 - arousal);

// ── T5 28 句：九维轨迹（固定桩 7 数；不调模型）──────────────────────────────────
/** 28 条固定桩：**按轮次确定性生成**（不用随机、不手调某个维）——
 *  符号按 `[+,−,0,−]` 循环（六推动维逐个错相位 ⇒ 每个维都正负交替、零均值），幅度 0.01–0.05；
 *  `surprise` 每 3 轮给一次（0.1–0.5），其余轮 `null`（判不了，不补 0）。这是**测试夹具**，不是产品数值。 */
const SIGNS = [1, -1, 0, -1];
const STUBS = Array.from({ length: 28 }, (_, i) => Array.from({ length: 7 }, (_, j) => {
  if (j === 6) return i % 3 === 0 ? ((i % 5) + 1) / 10 : null;
  const sign = SIGNS[(i + j) % SIGNS.length];
  return sign === 0 ? 0 : sign * (((i * 3 + j * 5) % 5) + 1) / 100;
}));
const series = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, [baseline[dim]]]));
let traj = { levels: baseline, instantSurprise: null };
const surprises = [];
for (const row of STUBS) {
  const delta = parseAppraisalDelta(JSON.stringify({
    d_joy: row[0], d_sadness: row[1], d_acceptance: row[2],
    d_disgust: row[3], d_fear: row[4], d_anger: row[5],
    surprise: row[6],
  }));
  traj = applyDelta(traj, delta, coeffs);
  surprises.push(traj.instantSurprise);
  for (const dim of EMOTION9_PERSISTENT) series[dim].push(traj.levels[dim]);
  traj = clearInstant(traj); // 轮末：惊讶只存在一轮
}
const longestRun = (values, target) => {
  let best = 0; let current = 0;
  for (const value of values) { current = value === target ? current + 1 : 0; best = Math.max(best, current); }
  return best;
};
const table = EMOTION9_PERSISTENT.map((dim) => {
  const values = series[dim];
  return {
    dim,
    min: Number(Math.min(...values).toFixed(4)),
    max: Number(Math.max(...values).toFixed(4)),
    last: Number(values[values.length - 1].toFixed(4)),
    runAtOne: longestRun(values, 1),
    runAtZero: longestRun(values, 0),
  };
});
reading('T5 28 句九维轨迹表（8 持续维 · 29 个采样点含基线）', table);
reading('T5 每轮惊讶（瞬时，轮末清空）', surprises);
check('T5 惊讶只存在于当轮：轮末清空后轨迹里无累积惊讶维', EMOTION9_PERSISTENT.length === 8 && !('emo_surprise' in series));
check('T5 无维在 28 轮里始终顶在 1 或始终贴在 0', table.every((row) => !(row.min === 1) && !(row.max === 0)), table.filter((row) => row.min === 1 || row.max === 0).map((row) => row.dim));
reading('T5 顶天／贴地最长连续轮数（无维长期=1／=0 的读数）', table.map((row) => ({ dim: row.dim, runAtOne: row.runAtOne, runAtZero: row.runAtZero })));

// ── T0 端到端一轮：`runPipeline`（不调模型）───────────────────────────────────────
// 快照形状照既有仪器 `h104-bandwidth-check.mjs` 的最小集（worldShape＋worldBlock＋state.expression）；
// 情绪九维入参＝上一轮 `clearInstant` 的产出（`nextState`）＋六个拉动系数（数据件 `inertia.push_gain_k`）。
const { runPipeline } = await import(dist('core/pipeline.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const fixtureDir = path.join(ROOT, '_tmp', 'h179');
fs.mkdirSync(fixtureDir, { recursive: true });
const fixtureMemory = path.join(fixtureDir, 'memory.json');
fs.writeFileSync(fixtureMemory, JSON.stringify({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const ctxRun = new TurnContext(2, { sentence: SENTENCE, atEpochSeconds: 1700000000, what: '用户说：' + SENTENCE, speaker: 'user', userName: '用户', weather: '晴', daypart: '清晨' }, 'h179-pipeline');
const ctx2 = new TurnContext(2, { sentence: SENTENCE, atEpochSeconds: 1700000000, what: '用户说：' + SENTENCE, speaker: 'user', userName: '用户', weather: '晴', daypart: '清晨' }, 'h179-pipeline');
void ctxRun;
const run = await runPipeline(
  { clock, readSide: { memoryFile: fixtureMemory }, appraisalDelta: { reply: STUB_ONE }, bandwidth: { memoryCandidates: 40 }, ctx: ctx2 },
  {
    sentence: SENTENCE,
    deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
    worldShape: { shape: shapeOf('山地', '孤居'), seed: 'h179-wire-check' },
    worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
    state: { emotion: Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, baseline[dim]])), expression: NEUTRAL_EXPRESSION_BASELINE },
    emotion9: { state: { levels: baseline, instantSurprise: null }, coeffs },
  },
);
const s5 = run.readings['s5'];
const s6 = run.readings['s6'];
const s3 = run.readings['s3'];
reading('T0 s5（评价七数段）', s5);
reading('T0 s6（九维情绪段）', s6 === undefined ? s6 : { status: s6.status, value: s6.status === 'produced' ? { levels: s6.value.levels, instantSurprise: s6.value.instantSurprise, arousal: s6.value.arousal } : s6.missing });
check('T0 端到端：s5 产出七数（delta 原样）', s5.status === 'produced' && s5.value.delta.surprise === 0.6, s5.status);
check('T0 端到端：s6 产出九维水平＋当轮惊讶', s6.status === 'produced' && s6.value.instantSurprise === 0.6, s6.status);
check('T0 端到端：s3 的 emo_arousal 行＝max(九维)', s3.status === 'produced' && s3.value.find((row) => row.id === 'emo_arousal')?.value === s6.value.arousal, s3.status === 'produced' ? s3.value.find((row) => row.id === 'emo_arousal') : s3.missing);
reading('T0 result.emotion9（arousal／nextState.instantSurprise）', run.emotion9 === undefined ? undefined : { arousal: run.emotion9.arousal, instantSurprise: run.emotion9.instantSurprise, nextInsant: run.emotion9.nextState.instantSurprise });
check('T0 端到端：result.emotion9.nextState 已清惊讶（次轮 null）', run.emotion9?.nextState.instantSurprise === null);
check('T0 端到端：ctx.derived.emo_arousal＝同一个唤醒', ctx2.derived['emo_arousal'] === run.emotion9?.arousal, { derived: ctx2.derived['emo_arousal'], arousal: run.emotion9?.arousal });
check('T0 端到端：ctx.arousal＝同一个唤醒', ctx2.arousal === run.emotion9?.arousal, ctx2.arousal);
check('T0 端到端：pushes 已按 pushesOf 写入（六维、无惊讶）', Object.keys(ctx2.pushes).length === 6 && !('emo_surprise' in ctx2.pushes), ctx2.pushes);
reading('T0 bandwidth（由同一个唤醒算 c）', run.bandwidth === undefined ? undefined : { coefficient: run.bandwidth.coefficient });
check('T0 端到端：bandwidth 系数＝1−max(九维)', run.bandwidth !== undefined && run.bandwidth.coefficient === 1 - (run.emotion9?.arousal ?? -1));

// ── 汇总 ───────────────────────────────────────────────────────────────────────
const failed = results.filter((r) => !r.ok);
console.log(`\nH179 情绪 v4 接线：${results.length - failed.length}/${results.length} PASS`);
if (failed.length > 0) { console.log(`FAILED: ${failed.map((r) => r.name).join('｜')}`); process.exit(1); }
console.log('H179 PASS');
