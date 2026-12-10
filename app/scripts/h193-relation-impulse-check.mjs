#!/usr/bin/env node
/**
 * app/scripts/h193-relation-impulse-check.mjs —— H193「接趋近／疏离（滞后一轮）」的读数探针。
 *
 * 判据面（只读 `app/dist` 与 `app/data`；固定桩喂六数，**不调模型、不写产品态**）：
 *  T1 ① 手算 vs 实算 ｜`affectionPrevious={aff_intimacy:1,aff_trust:1,aff_attach_anx:1}` 且情绪全 0
 *                     ｜⇒ s6 的 `relationImpulse` 与探针手算式逐位相等（approach 0.7／distance clamp(−0.1)=0）。
 *  T2 ② 不给      ｜不给 `affectionPrevious` ⇒ 两维**保持上轮值**（0.8／0.2，不是 0）＋`source:'missing'`＋点名。
 *                     ｜负控制：把「保持」写成 0 时判红（断言 !== 0）。
 *  T3 ③ 只读不猜  ｜`affectionPrevious` 缺键（只给 `aff_intimacy`）⇒ `runPipeline` **reject**，错误原文点名缺的键；
 *                     ｜另证 `distanceOf` 自身只缺 `aff_intimacy` 时才抛（缺的是 `aff_attach_anx` 时 distance 仍算得出）。
 *  T4 ④ 端到端    ｜一轮：一句话 ⇒ 六数 ⇒ 九维（两维由**上一轮** s7 感情定）⇒ 唤醒＝`max(恐惧,怒,惊讶)`；
 *                     ｜负控制：只改 `affectionPrevious`（两维从 0.603／0.12 推到 0.94／0.08）⇒ 唤醒逐位不变；
 *                     ｜算式级负控制：两维 1／1 与 0／0 两种取值，`arousalOf` 同为 `max(恐惧,怒,惊讶)`。
 *  T5 ② 跨轮     ｜第 3 轮不给 `affectionPrevious`、入参＝第 2 轮 `nextState` ⇒ 两维仍是第 2 轮的值（不回落、不清零）。
 *
 * 用法：node app/scripts/h193-relation-impulse-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DATA = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', file), 'utf8'));
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;

const { EMOTION9_PERSISTENT, approachOf, arousalOf, distanceOf, levelsOf } = await import(dist('core/emotion9.js'));
const { runPipeline } = await import(dist('core/pipeline.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
const reading = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// ── 夹具（全部读既有数据件；不新造产品数值）────────────────────────────────────
// 情绪静息值 / 感情六维基线：`app/data/s4-defaults.json` 的 C1 类（既有产品夹具，按 `paramId` 取值）。
const c1 = DATA('s4-defaults.json').rows.filter((row) => row.classId === 'C1');
const c1Value = (id) => c1.find((row) => row.paramId === id)?.value;
const restingEmo = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, c1Value(dim)]));
const affBase = Object.fromEntries(['aff_intimacy', 'aff_commitment', 'aff_trust', 'aff_longing', 'aff_attach_anx', 'aff_attach_avo']
  .map((id) => [id, c1Value(id)]));
reading('夹具 affectionBase（s4-defaults.json:C1 的六个 aff_*）', affBase);
reading('夹具 情绪静息水平（s4-defaults.json:C1 的 emo_*）', restingEmo);
check('夹具齐全：八持续维＋六感情维都是有限数',
  Object.values(restingEmo).every((v) => typeof v === 'number' && Number.isFinite(v))
  && Object.values(affBase).every((v) => typeof v === 'number' && Number.isFinite(v)));

// 拉动系数＝已批准标量 `inertia.push_gain_k`（不是本脚本新定的数）。
const pushGain = DATA('approved-values-stage3.json').values.find((row) => row.id === 'inertia.push_gain_k')?.value;
const coeffs = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, pushGain]));
reading('夹具 coeffs（approved-values-stage3.json:inertia.push_gain_k，八维同值）', coeffs);

// 固定桩：一句话 ⇒ **六个数**（五 Δ ＋ surprise；本脚本不调模型）。
const SENTENCE = '你今天怎么这么晚才回我。';
const ZERO6 = JSON.stringify({ d_joy: 0, d_sadness: 0, d_disgust: 0, d_fear: 0, d_anger: 0, surprise: null });
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const fixtureDir = path.join(ROOT, '_tmp', 'h193');
fs.mkdirSync(fixtureDir, { recursive: true });
const memoryFile = path.join(fixtureDir, 'memory.json');
fs.writeFileSync(memoryFile, JSON.stringify({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const deps = { clock, readSide: { memoryFile }, appraisalDelta: { reply: ZERO6 } };
/** 快照最小集：形状照既有仪器 `h179-emotion-v4-wire-check.mjs`（worldShape＋worldBlock＋state.expression）。 */
const snapOf = ({ levels, state, affectionPrevious }) => ({
  sentence: SENTENCE,
  deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
  worldShape: { shape: shapeOf('山地', '孤居'), seed: 'h193-relation-impulse' },
  worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
  state: { emotion: { ...levels }, expression: NEUTRAL_EXPRESSION_BASELINE },
  affection: { resting: { ...affBase } },
  emotion9: { state, coeffs },
  ...(affectionPrevious === undefined ? {} : { affectionPrevious }),
});
const s6Of = (run) => run.readings['s6'];
const throwsAsync = async (fn) => { try { await fn(); return null; } catch (error) { return error; } };

// ── T1 ①：手算 vs 实算（情绪全 0；上一轮感情三键给满）────────────────────────────
const zeros = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, 0]));
const affPrevOne = { aff_intimacy: 1, aff_trust: 1, aff_attach_anx: 1 };
const handApproach = clamp01(0.5 * 1 + 0.3 * 0 + 0.2 * 1); // 0.7
const handDistance = clamp01(0.4 * 0 + 0.35 * 0 + 0.15 * 0 + -0.1 * 1); // −0.1 ⇒ clamp 0
const runOne = await runPipeline(deps, snapOf({ levels: zeros, state: { levels: levelsOf(zeros), instantSurprise: null }, affectionPrevious: affPrevOne }));
const t1 = s6Of(runOne).value.relationImpulse;
reading('T1 手算', { approach: 'clamp01(0.5·aff_intimacy + 0.3·emo_joy + 0.2·aff_attach_anx) = 0.7', distance: 'clamp01(0.4·emo_anger + 0.35·emo_disgust + 0.15·emo_fear − 0.1·aff_intimacy) = clamp01(−0.1) = 0' });
reading('T1 实算（s6.relationImpulse）', t1);
check('T1 ① approach 手算＝实算（0.7）', t1.approach === handApproach, { got: t1.approach, hand: handApproach });
check('T1 ① distance 手算＝实算（0，clamp 起作用）', t1.distance === handDistance, { got: t1.distance, hand: handDistance });
check('T1 ① 两维确实写进 s6.levels／nextState（不是只给读数）',
  s6Of(runOne).value.levels.emo_approach === t1.approach && s6Of(runOne).value.nextState.levels.emo_distance === t1.distance,
  { levels: { approach: s6Of(runOne).value.levels.emo_approach, distance: s6Of(runOne).value.levels.emo_distance }, next: s6Of(runOne).value.nextState.levels });
check('T1 ① source=previous-affection', t1.source === 'previous-affection', t1.source);

// ── T2 ②：不给 affectionPrevious ⇒ 保持上轮值＋missing 点名（负控制：写成 0 判红）──────────
const baseline = levelsOf(restingEmo);
const runNoPrev = await runPipeline(deps, snapOf({ levels: restingEmo, state: { levels: baseline, instantSurprise: null } }));
const t2 = s6Of(runNoPrev).value.relationImpulse;
reading('T2 不给 affectionPrevious ⇒ s6.relationImpulse', t2);
check('T2 ② 两维保持上轮值（0.8／0.2，逐位不变）',
  t2.approach === baseline.emo_approach && t2.distance === baseline.emo_distance,
  { got: { approach: t2.approach, distance: t2.distance }, prev: { approach: baseline.emo_approach, distance: baseline.emo_distance } });
check('T2 ② 负控制：没有被写成 0（两维都 ≠ 0）', t2.approach !== 0 && t2.distance !== 0, t2);
check('T2 ② source=missing 且点名 affectionPrevious', t2.source === 'missing' && String(t2.why).includes('affectionPrevious'), { source: t2.source, why: t2.why });

// ── T3 ③：缺键 ⇒ 抛错点名（不吞错、不按 0 顶）────────────────────────────────────
const distanceOnlyThrows = (() => { try { distanceOf({ affection: { aff_trust: 1 }, levels: restingEmo }); return null; } catch (error) { return error.message; } })();
const distancePartial = (() => { try { return distanceOf({ affection: { aff_intimacy: 1 }, levels: restingEmo }); } catch (error) { return `THROW:${error.message}`; } })();
const approachPartial = (() => { try { return approachOf({ affection: { aff_intimacy: 1 }, levels: restingEmo }); } catch (error) { return `THROW:${error.message}`; } })();
reading('T3 distanceOf({aff_intimacy:1})（只缺其它感情键）', distancePartial);
reading('T3 approachOf({aff_intimacy:1})（缺 aff_attach_anx）', approachPartial);
reading('T3 distanceOf({aff_trust:1})（缺 aff_intimacy）', distanceOnlyThrows);
check('T3 ③ approachOf 缺 aff_attach_anx ⇒ 抛错点名', typeof approachPartial === 'string' && approachPartial.includes('aff_attach_anx'), approachPartial);
check('T3 ③ distanceOf 缺 aff_intimacy ⇒ 抛错点名', typeof distanceOnlyThrows === 'string' && distanceOnlyThrows.includes('aff_intimacy'), distanceOnlyThrows);
const partialRun = await throwsAsync(() => runPipeline(deps, snapOf({ levels: restingEmo, state: { levels: baseline, instantSurprise: null }, affectionPrevious: { aff_intimacy: 1 } })));
reading('T3 runPipeline（affectionPrevious 只给 aff_intimacy）', partialRun === null ? 'NO_THROW' : { name: partialRun.name, message: partialRun.message });
check('T3 ③ runPipeline reject（不吞错）', partialRun !== null);
check('T3 ③ reject 原文点名缺的键 aff_attach_anx',
  partialRun !== null && partialRun.message.includes('aff_attach_anx') && partialRun.message.includes('趋近·感情层'),
  partialRun === null ? null : partialRun.message);

// ── T4 ④：端到端两轮（第 2 轮用第 1 轮 s7 的感情当前值，滞后一轮）＋唤醒负控制───────────
const s7one = runOne.readings['s7'];
reading('T4 第 1 轮 s7（感情段）状态', { status: s7one.status, current: s7one.status === 'produced' ? s7one.value.current : s7one.missing });
check('T4 第 1 轮 s7 有产出（感情当前值可供下一轮）', s7one.status === 'produced', s7one.status);
const affectionPrevious = s7one.value.current;
const runTwo = await runPipeline(deps, snapOf({ levels: restingEmo, state: { levels: baseline, instantSurprise: null }, affectionPrevious }));
const t4 = s6Of(runTwo).value.relationImpulse;
const lv2 = s6Of(runTwo).value.levels;
const handApproach2 = clamp01(0.5 * affectionPrevious.aff_intimacy + 0.3 * lv2.emo_joy + 0.2 * affectionPrevious.aff_attach_anx);
const handDistance2 = clamp01(0.4 * lv2.emo_anger + 0.35 * lv2.emo_disgust + 0.15 * lv2.emo_fear + -0.1 * affectionPrevious.aff_intimacy);
reading('T4 第 2 轮 手算（用第 1 轮感情 current）', { approach: handApproach2, distance: handDistance2, parts: { joy: lv2.emo_joy, anger: lv2.emo_anger, disgust: lv2.emo_disgust, fear: lv2.emo_fear, intimacy: affectionPrevious.aff_intimacy, anx: affectionPrevious.aff_attach_anx } });
reading('T4 第 2 轮 实算 s6.relationImpulse', t4);
check('T4 ④ 两维＝用上一轮感情手算的值（逐位相等）', t4.approach === handApproach2 && t4.distance === handDistance2, { got: t4, hand: { approach: handApproach2, distance: handDistance2 } });
const arousal2 = s6Of(runTwo).value.arousal;
const maxHand2 = Math.max(lv2.emo_fear, lv2.emo_anger, s6Of(runTwo).value.instantSurprise ?? -Infinity);
reading('T4 第 2 轮 唤醒', { got: arousal2, maxFearAnger: maxHand2, instantSurprise: s6Of(runTwo).value.instantSurprise });
check('T4 ④ 唤醒＝max(恐惧,怒,惊讶)', arousal2 === Math.max(lv2.emo_fear, lv2.emo_anger, s6Of(runTwo).value.instantSurprise === null ? -Infinity : s6Of(runTwo).value.instantSurprise), arousal2);

// 负控制 A：只改 affectionPrevious（两维推到 0.94／0.08），唤醒必须逐位不变。
const runPushed = await runPipeline(deps, snapOf({
  levels: restingEmo, state: { levels: baseline, instantSurprise: null },
  affectionPrevious: { ...affectionPrevious, aff_intimacy: 1, aff_trust: 1, aff_attach_anx: 1 },
}));
const t4p = s6Of(runPushed).value.relationImpulse;
const arousalP = s6Of(runPushed).value.arousal;
reading('T4 负控制 A：把两维推高后的读数', { approach: t4p.approach, distance: t4p.distance, arousal: arousalP, arousalBefore: arousal2 });
check('T4 负控制 A：两维确实变大了（不是空转）', t4p.approach !== t4.approach || t4p.distance !== t4.distance, { before: t4, after: t4p });
check('T4 负控制 A：唤醒逐位不变（趋近／疏离不影响唤醒）', arousalP === arousal2, { before: arousal2, after: arousalP });

// 负控制 B（算式级）：两维 1／1 与 0／0，`arousalOf` 同值。
const withRel = (a, d) => ({ levels: { ...baseline, emo_approach: a, emo_distance: d }, instantSurprise: 0.37 });
const arousalFull = arousalOf(withRel(1, 1));
const arousalZero = arousalOf(withRel(0, 0));
reading('T4 负控制 B：arousalOf(两维=1/1) vs (两维=0/0)', { full: arousalFull, zero: arousalZero, maxFearAngerSurprise: Math.max(baseline.emo_fear, baseline.emo_anger, 0.37) });
check('T4 负控制 B：把这两维推满，唤醒不变（＝max(恐惧,怒,惊讶)）',
  arousalFull === arousalZero && arousalFull === Math.max(baseline.emo_fear, baseline.emo_anger, 0.37), { full: arousalFull, zero: arousalZero });

// ── T5 ②跨轮：第 3 轮不给 affectionPrevious、入参＝第 2 轮 nextState ⇒ 两维仍保持 ────────────
const next2 = s6Of(runTwo).value.nextState;
const runThree = await runPipeline(deps, snapOf({ levels: { ...next2.levels }, state: next2 }));
const t5 = s6Of(runThree).value.relationImpulse;
reading('T5 第 3 轮（不给 affectionPrevious，入参＝第 2 轮 nextState）', { relationImpulse: t5, approachIn: next2.levels.emo_approach, distanceIn: next2.levels.emo_distance });
check('T5 ② 跨轮保持：两维＝第 2 轮的值（不回落、不清零）',
  t5.approach === next2.levels.emo_approach && t5.distance === next2.levels.emo_distance && t5.approach !== baseline.emo_approach,
  { got: { approach: t5.approach, distance: t5.distance }, prevRound: { approach: next2.levels.emo_approach, distance: next2.levels.emo_distance }, source: t5.source });

// ── 汇总 ───────────────────────────────────────────────────────────────────────
const failed = results.filter((r) => !r.ok);
console.log(`\nH193 趋近/疏离接线：${results.length - failed.length}/${results.length} PASS`);
if (failed.length > 0) { console.log(`FAILED: ${failed.map((r) => r.name).join('｜')}`); process.exit(1); }
console.log('H193 PASS');
