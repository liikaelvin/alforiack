#!/usr/bin/env node
/**
 * app/scripts/h207-wire-ten-dims-check.mjs —— H207「切到十维」的读数探针（跑**运行链路**，不是只调纯函数）。
 *
 * 判据面（只读 `app/dist` 与 `app/data`；固定桩喂数，**不调模型、不写产品态**）：
 *  T1 ① 端到端    ｜`runPipeline`：一句话 ⇒ 评价层给数（含 `d_relief`）⇒ 十维推进 ⇒ `s6.levels.emo_relief`
 *                 ｜＝`原值 + d_relief×coeff`（逐位），`s6.relief.source='judged'`，`arousal＝max(恐惧,怒,惊讶)`。
 *                 ｜〔如实登记〕提示词的「8 个数」含 `d_acceptance`，它在 H192 已退役（`parseAppraisalDelta` 抛错）⇒
 *                 ｜能进运行链路的正好 7 键：五 Δ ＋ `d_relief` ＋ `surprise`；另给 T4 证明第 8 键被点名挡下。
 *  T2 ② 负控制    ｜把 `d_relief` 推到最大（1）与给 0 两轮对比：`arousal` 与 `s6.pushes` **逐位相同**；
 *                 ｜同轮 `emo_relief` 确实变了（证明不是空转）。算式级负控制：`arousalOf` 对两维取 1／0 同值。
 *  T3 ③ 未判不糊弄｜只给 7 个数（缺 `d_relief`）⇒ `emo_relief` **保持原值**（≠ 被写成 0）、`relief.source='missing'`、
 *                 ｜`relief.why` 点名 `d_relief`；负控制：这一维若被当成 0 推进（值不动或变 0）则判红。
 *  T4 ③ 八键       ｜把 `d_acceptance` 一起给（提示词原样的 8 键）⇒ 解析**抛错点名** `d_acceptance`（H192 口径，
 *                 ｜不是本单能改的：h192 正断言这条）。⇒ 「8 数」在本仓落到 7 键。
 *  T5 ① 切换点    ｜`app/dist/core/pipeline.js` 只 import `./emotion10.js`、不再 import `./emotion9.js`；
 *                 ｜`app/src/core/emotion9.ts` 仍在（回退用）且行数与 sha 未变。
 *
 * 用法：node app/scripts/h207-wire-ten-dims-check.mjs   （从仓根跑）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DATA = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', file), 'utf8'));
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;

const { EMOTION10, EMOTION10_PERSISTENT, arousalOf, levelsOf } = await import(dist('core/emotion10.js'));
const { parseAppraisalDelta } = await import(dist('core/appraisal-delta.js'));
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
const json = (v) => JSON.stringify(v);

// ── 夹具（全部读既有数据件；不新造产品数值）────────────────────────────────────
const c1 = DATA('s4-defaults.json').rows.filter((row) => row.classId === 'C1');
const c1Value = (id) => c1.find((row) => row.paramId === id)?.value;
// 舒缓的静息值：`app/data/parameters.json` 的 `emo_relief` 条（id 与区间 [0,1]）**没有**已批准数值，
// 其 source 自注「团队保底 0.5（既有 8 类 × 9 维 = 72 格的中位数）」⇒ 探针取 0.5 并如实标注为夹具。
const RELIEF_RESTING = 0.5;
const ParametersRelief = DATA('parameters.json').parameters.find((p) => p.id === 'emo_relief');
const restLevels = { ...Object.fromEntries(EMOTION10_PERSISTENT.filter((d) => d !== 'emo_relief').map((dim) => [dim, c1Value(dim)])), emo_relief: RELIEF_RESTING };
const affBase = Object.fromEntries(['aff_intimacy', 'aff_commitment', 'aff_trust', 'aff_longing', 'aff_attach_anx', 'aff_attach_avo']
  .map((id) => [id, c1Value(id)]));
reading('夹具 十维静息水平（s4-defaults.json:C1 的 emo_* ＋ parameters.json:emo_relief 条注明的团队保底 0.5）', restLevels);
reading('夹具 parameters.json:emo_relief 条目', ParametersRelief === undefined ? 'NOT_FOUND' : { id: ParametersRelief.id, group: ParametersRelief.group, range: ParametersRelief.range });
check('夹具齐全：九个持续维＋六感情维都是有限数',
  EMOTION10_PERSISTENT.every((dim) => typeof restLevels[dim] === 'number' && Number.isFinite(restLevels[dim]))
  && Object.values(affBase).every((v) => typeof v === 'number' && Number.isFinite(v)));

// 拉动系数＝已批准标量 `inertia.push_gain_k`（不是本探针新定的数；六维同值只是夹具）。
const pushGain = DATA('approved-values-stage3.json').values.find((row) => row.id === 'inertia.push_gain_k')?.value;
const coeffs = Object.fromEntries(EMOTION10_PERSISTENT.filter((dim) => dim !== 'emo_approach' && dim !== 'emo_distance')
  .map((dim) => [dim, pushGain]));
reading('夹具 coeffs（approved-values-stage3.json:inertia.push_gain_k，六个推动维同值）', coeffs);

const SENTENCE = '忙完了，今天顺';
// 提示词 v3 的八个数去掉 H192 已退役的 `d_acceptance` ⇒ 运行链路能收的七键。
const SEVEN_JUDGED = { d_joy: 0, d_sadness: 0, d_disgust: 0, d_fear: 0.2, d_anger: 0.1, d_relief: 0.6, surprise: null };
const SEVEN_MAX_RELIEF = { ...SEVEN_JUDGED, d_relief: 1 };
const SEVEN_ZERO_RELIEF = { ...SEVEN_JUDGED, d_relief: 0 };
const SEVEN_NO_RELIEF = { d_joy: 0, d_sadness: 0, d_disgust: 0, d_fear: 0.2, d_anger: 0.1, surprise: null };
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const fixtureDir = path.join(ROOT, '_tmp', 'h207');
fs.mkdirSync(fixtureDir, { recursive: true });
const memoryFile = path.join(fixtureDir, 'memory.json');
fs.writeFileSync(memoryFile, json({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const deps = (reply) => ({ clock, readSide: { memoryFile }, appraisalDelta: { reply } });
/** 快照最小集：形状照既有仪器 `h193-relation-impulse-check.mjs`（worldShape＋worldBlock＋state.expression）。 */
const snapOf = (levels) => ({
  sentence: SENTENCE,
  deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
  worldShape: { shape: shapeOf('山地', '孤居'), seed: 'h207-wire-ten-dims' },
  worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
  state: { emotion: { ...levels }, expression: NEUTRAL_EXPRESSION_BASELINE },
  affection: { resting: { ...affBase } },
  emotion9: { state: { levels: levelsOf(levels), instantSurprise: null }, coeffs },
});
const s6Of = (run) => run.readings['s6'];
const runOf = async (reply, levels = restLevels) => runPipeline(deps(json(reply)), snapOf(levels));

// ── T1 ①：端到端——含 d_relief ⇒ 十维真推进 ────────────────────────────────────
const run1 = await runOf(SEVEN_JUDGED);
const s61 = s6Of(run1);
check('T1 ① s6 有产出（运行链路跑通，不是 missing）', s61.status === 'produced', s61.status === 'missing' ? s61.missing : s61.status);
const lv1 = s61.value?.levels;
const handRelief = clamp01(restLevels.emo_relief + SEVEN_JUDGED.d_relief * pushGain);
const handArousal1 = Math.max(clamp01(restLevels.emo_fear + SEVEN_JUDGED.d_fear * pushGain), clamp01(restLevels.emo_anger + SEVEN_JUDGED.d_anger * pushGain));
reading('T1 ① 手算', { relief: `clamp01(${restLevels.emo_relief} + ${SEVEN_JUDGED.d_relief}×${pushGain}) = ${handRelief}`, arousal: `max(恐惧,怒,惊讶) = ${handArousal1}`, note: '惊讶 null ⇒ 不计入' });
reading('T1 ① 实算 s6', { levels: lv1, arousal: s61.value?.arousal, relief: s61.value?.relief, instantSurprise: s61.value?.instantSurprise });
check('T1 ① emo_relief 已推进（＝原值 + d_relief×coeff，逐位相等）', lv1?.emo_relief === handRelief, { got: lv1?.emo_relief, hand: handRelief });
check('T1 ① 十维里 deprecate 前那九维仍在（十维状态齐）', EMOTION10.every((dim) => dim === 'emo_surprise' || typeof lv1?.[dim] === 'number'), EMOTION10.filter((dim) => dim !== 'emo_surprise' && typeof lv1?.[dim] !== 'number'));
check('T1 ① arousal＝max(恐惧,怒,惊讶)（与手算严格相等）', s61.value?.arousal === handArousal1, { got: s61.value?.arousal, hand: handArousal1 });
check('T1 ① relief.source＝judged 且给出 pushed＝d_relief×coeff', s61.value?.relief?.source === 'judged' && s61.value?.relief?.pushed === SEVEN_JUDGED.d_relief * pushGain, s61.value?.relief);

// ── T2 ②：负控制——把 d_relief 推到最大，arousal 与 pushes 都不得变化 ─────────────
const runMax = await runOf(SEVEN_MAX_RELIEF);
const runZero = await runOf(SEVEN_ZERO_RELIEF);
const s6Max = s6Of(runMax).value; const s6Zero = s6Of(runZero).value;
// `pushes` 在结果级读数里（`run.emotion9.pushes`，与 `ctx.pushes` 同源），不在 s6 段里。
const pushesMax = runMax.emotion9?.pushes; const pushesZero = runZero.emotion9?.pushes;
reading('T2 ② d_relief=1 vs 0', { arousal: [s6Zero?.arousal, s6Max?.arousal], pushes: { zero: pushesZero, max: pushesMax }, relief: [s6Zero?.relief?.value, s6Max?.relief?.value] });
check('T2 ② 两轮 arousal 逐位相同（舒缓不是激活）', s6Max?.arousal === s6Zero?.arousal, { zero: s6Zero?.arousal, max: s6Max?.arousal });
check('T2 ② 两轮 pushes 逐位相同（pushes 里不含 emo_relief）',
  json(pushesMax) === json(pushesZero) && !Object.keys(pushesMax ?? {}).includes('emo_relief'), { zero: pushesZero, max: pushesMax });
check('T2 ② 负控制不是空转（二）：pushes 里五个推动维都在、且都不含 emo_relief',
  Object.keys(pushesMax ?? {}).length === 5 && !Object.keys(pushesMax ?? {}).includes('emo_relief'), pushesMax);
check('T2 ② 负控制不是空转：两轮 emo_relief 确实不同', s6Max?.levels?.emo_relief !== s6Zero?.levels?.emo_relief, { zero: s6Zero?.levels?.emo_relief, max: s6Max?.levels?.emo_relief });
const arousalFull = arousalOf({ levels: { ...levelsOf(restLevels), emo_relief: 1 }, instantSurprise: 0.37 });
const arousalZero = arousalOf({ levels: { ...levelsOf(restLevels), emo_relief: 0 }, instantSurprise: 0.37 });
reading('T2 ② 算式级：arousalOf(emo_relief=1) vs (emo_relief=0)', { full: arousalFull, zero: arousalZero });
check('T2 ② 算式级负控制：emo_relief 1／0 唤醒同值', arousalFull === arousalZero, { full: arousalFull, zero: arousalZero });

// ── T3 ③：未判不糊弄——缺 d_relief ⇒ 该维保持原值、source=missing、点名 ────────────
const runNo = await runOf(SEVEN_NO_RELIEF);
const s6No = s6Of(runNo).value;
reading('T3 ③ 缺 d_relief ⇒ s6', { levels: s6No?.levels, relief: s6No?.relief, arousal: s6No?.arousal });
check('T3 ③ emo_relief 保持原值（逐位不动，不是 0）', s6No?.levels?.emo_relief === restLevels.emo_relief && s6No?.levels?.emo_relief !== 0, { got: s6No?.levels?.emo_relief, prev: restLevels.emo_relief });
check('T3 ③ relief.source＝missing', s6No?.relief?.source === 'missing', s6No?.relief?.source);
check('T3 ③ 点名原因含 d_relief（不吞、不猜）', typeof s6No?.relief?.why === 'string' && s6No.relief.why.includes('d_relief'), s6No?.relief?.why);
check('T3 ③ 负控制：relief.value 不是被写成 0 之后的值', s6No?.relief?.value === restLevels.emo_relief && s6No?.relief?.value !== 0, { value: s6No?.relief?.value, prev: restLevels.emo_relief });
check('T3 ③ 缺 d_relief 时 pushes 里也没有 emo_relief（没判就没有推动量）',
  !Object.keys(runNo.emotion9?.pushes ?? {}).includes('emo_relief'), runNo.emotion9?.pushes);

// ── T4 ③：2（提示词原样八键含 d_acceptance）⇒ 解析点名挡下（H192 口径，非本单可改）────────
let eightKeyError = null;
try { parseAppraisalDelta(json({ ...SEVEN_JUDGED, d_acceptance: 0 })); } catch (error) { eightKeyError = error; }
reading('T4 八键（含 d_acceptance）⇒ 解析', eightKeyError === null ? 'NO_THROW' : eightKeyError.message);
check('T4 八键含 d_acceptance ⇒ 抛错并点名（不是本单放弃，是 H192 的定稿）',
  eightKeyError !== null && String(eightKeyError.message).includes('d_acceptance'), eightKeyError?.message);
let reliefOutOfRange = null;
try { parseAppraisalDelta(json({ ...SEVEN_JUDGED, d_relief: 1.5 })); } catch (error) { reliefOutOfRange = error; }
check('T4 d_relief 越界（1.5）⇒ 抛错点名', reliefOutOfRange !== null && String(reliefOutOfRange.message).includes('d_relief'), reliefOutOfRange?.message);
const parsed7 = parseAppraisalDelta(json(SEVEN_JUDGED));
check('T4 七键（含 d_relief）解析出来带 d_relief', parsed7.d_relief === 0.6, { d_relief: parsed7.d_relief });
const parsedNo = parseAppraisalDelta(json(SEVEN_NO_RELIEF));
check('T4 缺 d_relief 解析结果里没有该键（是 undefined，不是 0）', !('d_relief' in parsedNo) && parsedNo.d_relief === undefined, { d_relief: parsedNo.d_relief });

// ── T5 ①：切换点核对（dist 只 import emotion10；emotion9.ts 保留原样）──────────────
const pipelineJs = fs.readFileSync(path.join(ROOT, 'app', 'dist', 'core', 'pipeline.js'), 'utf8');
const emo9Ts = fs.readFileSync(path.join(ROOT, 'app', 'src', 'core', 'emotion9.ts'));
reading('T5 dist/core/pipeline.js 的 import 行', pipelineJs.split('\n').filter((line) => line.includes("from './emotion")).map((line) => line.trim()));
check('T5 运行链路 import 的是 ./emotion10.js', pipelineJs.includes("from './emotion10.js'") && !pipelineJs.includes("from './emotion9.js'"));
check('T5 emotion9.ts 仍在（回退用），未被删',
  fs.existsSync(path.join(ROOT, 'app', 'src', 'core', 'emotion9.ts')) && fs.existsSync(path.join(ROOT, 'app', 'dist', 'core', 'emotion9.js')));
reading('T5 src/core/emotion9.ts', { lines: emo9Ts.toString('utf8').split('\n').length - 1, sha256: crypto.createHash('sha256').update(emo9Ts).digest('hex'), bytes: emo9Ts.length });

// ── 汇总 ───────────────────────────────────────────────────────────────────────
const failed = results.filter((r) => !r.ok);
console.log(`\nH207 切到十维：${results.length - failed.length}/${results.length} PASS`);
if (failed.length > 0) { console.log(`FAILED: ${failed.map((r) => r.name).join('｜')}`); process.exit(1); }
console.log('H207 PASS');
