#!/usr/bin/env node
/**
 * app/scripts/h237-de-perdim-wire-check.mjs —— H237 单 B 的**接线**探针（跑运行链路 `runPipeline`，不是只调纯函数）。
 *
 * 判据面（只读 `app/dist` 与 `app/data`；桩喂数，不调模型、不写产品态）：
 *  W1 负控制   ｜`actDelta:true` 但**不给** `personaParams`／`affectionPrevious` ⇒ 全部轴 `skipped`
 *              ｜（轴数**不写死**：〔H243〕由 `act-persona.json`／`act-relation.json` 的 `axes.length` 求和，〔H259〕现 10＝P1／P3／P4／P5、R1–R6）、
 *              ｜`s5.actModulation.gainByDim` 全 1.0、`s5.actPush` 逐位＝矩阵行 × 力度 × 确定性（＝未接逐维调制）。
 *  W2 正接线   ｜给齐性格层现表 4 根＋关系 6 根参数（〔H259〕P2-回落／E1–E4 不在 D 矩阵，故不入参）⇒ `s5.actPush` 逐位＝行列值 × 力度 × 确定性 × **该维增益**（手算，逐位相等）；
 *              ｜且**逐维**增益各不相同（不是一刀切的总乘子）。
 *              ｜〔H259〕D 表现有 4 根（P1／P3／P4／P5），旧 P2／P3／P7 已移除 ⇒ 入参只给这 4 根的参数；缺失的轴仍被 `skipped` 登记（缺值不顶 0.5）。
 *  W3 平不动   ｜`吃了/嗯/知道了` 三句（judge ⇒ 平）在极端人格/关系下：`actPush` 逐维 0、
 *              ｜s6 十维逐位等于上式前一轮（变化 0 ≤ 0.001）。
 *  W4 能炸/能哄 ｜极端人格（P1=.95／P2=.85／R1=.9／信任 .1）下：
 *              ｜「你怎么又忘了」⇒ 怒推动量为正且被放大（幅度侧交单 A 的符号）；「对不起」⇒ 怒推动量为负（能哄）。
 *
 * 用法（仓根）：node app/scripts/h237-de-perdim-wire-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DATA = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', f), 'utf8'));
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;

const { runPipeline } = await import(dist('core/pipeline.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));
const { EMOTION10, EMOTION10_PERSISTENT, levelsOf } = await import(dist('core/emotion10.js'));
const { judgeAct, matrixRowOf, factorsOf } = await import(dist('core/act-judge.js'));
// 〔H242〕数据件改由初始化侧一次性装载（`core/act-*.ts` 模块顶层零 I/O）⇒ 本探针显式装载一次，
// 再经 `runPipeline({actData})` 注入；探针的手算分支同样用这一份数据。
const { loadActData } = await import(dist('core/init/act-data.js'));
const ACT = loadActData(ROOT);
// 〔H243〕**轴数不写死**：轴的总数＝D 张（`act-persona.json`）＋E 张（`act-relation.json`）的 `axes.length` 之和。
// H238 加 P7「宽恕」后由 12 变 13；以后再补轴，本探针的「全部轴 skipped」判据自动跟进，不要改数字。
const AXIS_IDS = [...ACT.persona.axes.map((a) => a.id), ...ACT.relation.axes.map((a) => a.id)];
const AXIS_TOTAL = AXIS_IDS.length;

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
const reading = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);
const json = (v) => JSON.stringify(v);
const clamp = (dim, v) => (dim === 'surprise' ? Math.min(1, Math.max(0, v)) : Math.min(1, Math.max(-1, v)));

// ── 夹具（照 h207 的形状；静息水平读 s4-defaults.json:C1，系数读已批准标量）────────────
const c1 = DATA('s4-defaults.json').rows.filter((row) => row.classId === 'C1');
const c1Value = (id) => c1.find((row) => row.paramId === id)?.value;
const pushGain = DATA('approved-values-stage3.json').values.find((row) => row.id === 'inertia.push_gain_k')?.value;
const coeffs = Object.fromEntries(EMOTION10_PERSISTENT.filter((d) => d !== 'emo_approach' && d !== 'emo_distance').map((d) => [d, pushGain]));
const RELIEF_RESTING = 0.5;
const restLevels = { ...Object.fromEntries(EMOTION10_PERSISTENT.filter((d) => d !== 'emo_relief').map((dim) => [dim, c1Value(dim)])), emo_relief: RELIEF_RESTING };
if (!EMOTION10_PERSISTENT.every((d) => typeof restLevels[d] === 'number' && Number.isFinite(restLevels[d]))) throw new Error('夹具不全：C1 静息水平缺维');
const affBase = Object.fromEntries(['aff_intimacy', 'aff_commitment', 'aff_trust', 'aff_longing', 'aff_attach_anx', 'aff_attach_avo'].map((id) => [id, c1Value(id)]));

const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const fixtureDir = path.join(ROOT, '_tmp', 'h237');
fs.mkdirSync(fixtureDir, { recursive: true });
const memoryFile = path.join(fixtureDir, 'memory.json');
fs.writeFileSync(memoryFile, json({ schema: 'memory-library/v1', entries: [] }), 'utf8');

const snapOf = (sentence, levels, withAffection, aff) => ({
  sentence,
  deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
  worldShape: { shape: shapeOf('山地', '孤居'), seed: 'h237-de-perdim' },
  worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
  state: { emotion: { ...levels }, expression: NEUTRAL_EXPRESSION_BASELINE },
  affection: { resting: { ...affBase } },
  ...(withAffection ? { affectionPrevious: { ...aff } } : {}),
  emotion9: { state: { levels: levelsOf(levels), instantSurprise: null }, coeffs },
});
// `aff` 只影响**给不给** `affectionPrevious`（E 张 R1–R6 的取值来源）；不给时快照里没有这个键 ⇒ 关系轴照旧 skipped。
const runOf = async (sentence, depsExtra, levels = restLevels, withAffection = false, aff = affBase) =>
  runPipeline({ clock, readSide: { memoryFile }, actDelta: true, actData: ACT, ...depsExtra }, snapOf(sentence, levels, withAffection, aff));

// 〔H259〕D 表的 4 根轴（P1 波动／P3 开放／P4 尽责／P5 吃醋）＋各自的参数名现取；
// 旧 P2（`per_aggression` 爆／隐）与旧 P3（`per_extraversion` 话量）、旧 P7（`per_forgiveness`）已迁表达层／λ ⇒ 不入 D 表入参。
const persona = Object.fromEntries(DATA('act-persona.json').axes.map((a) => [a.param, a.id === 'P1' ? 0.95 : 0.5]));
const relation = { aff_attach_anx: 0.9, aff_attach_avo: 0.5, aff_intimacy: 0.5, aff_commitment: 0.5, aff_trust: 0.1, aff_longing: 0.5 };
/** 手算：行列值 × 力度 × 确定性 × 逐维增益（再按口径界 clamp）。 */
function handPush(judged, gains) {
  const row = matrixRowOf(judged.act, ACT);
  const { forceFactor, certaintyFactor } = factorsOf(judged, ACT);
  const out = {};
  for (const [dim, w] of Object.entries(row)) out[dim] = clamp(dim, w * forceFactor * certaintyFactor * (gains?.[dim] ?? 1));
  return out;
}

// ── W1 负控制：不给人格/关系 ⇒ 未接调制 ─────────────────────────────────────
{
  const run = await runOf('你怎么又忘了', {});
  const s5 = run.readings['s5'].value;
  const judged = judgeAct('你怎么又忘了', ACT);
  const hand = handPush(judged, undefined);
  reading('W1 s5（负控制）', { axisTotal: AXIS_TOTAL, act: s5.act, gainByDim: s5.actModulation.gainByDim, skipped: s5.actModulation.skipped.length, actPush: s5.actPush });
  const skippedIds = s5.actModulation.skipped.map((s) => s.axis);
  check(`W1 负控制：全部 ${AXIS_TOTAL} 轴 skipped`, skippedIds.length === AXIS_TOTAL && [...skippedIds].sort().join(',') === [...AXIS_IDS].sort().join(','), { axisTotal: AXIS_TOTAL, skippedIds });
  check('W1 负控制：逐维增益全 1.0', Object.values(s5.actModulation.gainByDim).every((g) => g === 1), s5.actModulation.gainByDim);
  check('W1 负控制：actPush 逐位＝行列值×力度×确定性（未接调制）', json(s5.actPush) === json(hand), { got: s5.actPush, hand });
  check('W1 负控制：s5.source＝act（走的第 0 档）', s5.source === 'act', s5.source);
}

// ── W2 正接线：给齐参数 ⇒ 逐维增益真落地 ───────────────────────────────────
{
  const run = await runOf('你怎么又忘了', { personaParams: persona }, restLevels, true, relation);
  const s5 = run.readings['s5'].value;
  const gains = s5.actModulation.gainByDim;
  const hand = handPush(judgeAct('你怎么又忘了', ACT), gains);
  reading('W2 s5（接调制）', { gainByDim: gains, dominantDim: s5.actModulation.factor, actPush: s5.actPush });
  check('W2 逐维增益不全等于同一个数（不是一刀切总乘子）', new Set(Object.values(gains).map((g) => g.toFixed(6))).size > 1, gains);
  check('W2 actPush 逐位＝行列值×力度×确定性×该维增益（手算）', json(s5.actPush) === json(hand), { got: s5.actPush, hand });
  check('W2 怒维被放大（gain>1）', gains.d_anger > 1, gains.d_anger);
  check('W2 delta 里 d_anger＝actPush.d_anger（不是另一份算的）', s5.delta.d_anger === s5.actPush.d_anger, { delta: s5.delta.d_anger, push: s5.actPush.d_anger });
}

// ── W3 平不动：三句平 ⇒ 推动量 0、十维逐位不动 ──────────────────────────────
// 先跑一句热身：夹具的 C1 静息水平不是不动点（接纳/趋近/疏离由感情＋情绪现算，第一轮会落位一次），
// 热身把它吃掉，再测三句平——否则测到的是夹具非平衡，不是「平推动情绪」。
{
  const warm = await runOf('吃了', { personaParams: persona }, restLevels, true, relation);
  let prev = warm.readings['s6'].value.levels;
  reading('W3 热身（第一句平）后的十维', prev);
  const dims = [];
  const pushes = [];
  for (const s of ['吃了', '嗯', '知道了']) {
    const run = await runOf(s, { personaParams: persona }, prev, true, relation);
    const s5 = run.readings['s5'].value;
    const lv = run.readings['s6'].value.levels;
    const changed = EMOTION10_PERSISTENT.filter((d) => Math.abs(lv[d] - prev[d]) > 0);
    const maxChange = Math.max(...EMOTION10_PERSISTENT.map((d) => Math.abs(lv[d] - prev[d])));
    reading(`W3 「${s}」`, { act: s5.act.act, actPush: s5.actPush, gainByDim: s5.actModulation.gainByDim, maxChange, changed });
    dims.push({ s, act: s5.act.act, maxChange, changed });
    pushes.push(s5.actPush);
    prev = lv;
  }
  check('W3 三句都被判为「平」', dims.every((d) => d.act === '平'), dims.map((d) => [d.s, d.act]));
  check('W3 三句推动量逐维 0（极端增益下仍 0）', pushes.every((p) => Object.values(p).every((v) => v === 0)), pushes);
  check('W3 十维变化 ≤0.001（三句全）', dims.every((d) => d.maxChange <= 0.001), dims.map((d) => d.maxChange));
}

// ── W4 能炸/能哄 的幅度侧（符号归单 A）──────────────────────────────────────
{
  const atk = (await runOf('你怎么又忘了', { personaParams: persona }, restLevels, true, relation)).readings['s5'].value;
  const apo = (await runOf('对不起', { personaParams: persona }, restLevels, true, relation)).readings['s5'].value;
  reading('W4 「你怎么又忘了」', { act: atk.act, d_anger: atk.actPush.d_anger, gain: atk.actModulation.gainByDim.d_anger });
  reading('W4 「对不起」', { act: apo.act, d_anger: apo.actPush.d_anger, gain: apo.actModulation.gainByDim.d_anger });
  check('W4 极端人格：攻的怒推动量 > 0（能炸）', atk.actPush.d_anger > 0, atk.actPush.d_anger);
  check('W4 极端人格：退的怒推动量 < 0（能哄）', apo.actPush.d_anger < 0, apo.actPush.d_anger);
  check('W4 极端人格：退的怒增益 > 1（同一人格道歉压得更狠）', apo.actModulation.gainByDim.d_anger > 1, apo.actModulation.gainByDim.d_anger);
  reading('W4 极端人格 s6 十维（攻一轮后）', (await runOf('你怎么又忘了', { personaParams: persona }, restLevels, true, relation)).readings['s6'].value.levels);
  reading('W4 EMOTION10', EMOTION10);
}

const failed = results.filter((r) => !r.ok);
console.log(`\nH237-de-perdim-wire: total=${results.length} passed=${results.length - failed.length} failed=${failed.length}`);
process.exit(failed.length === 0 ? 0 : 1);
