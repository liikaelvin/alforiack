#!/usr/bin/env node
/**
 * app/scripts/h177-appraisal-delta-check.mjs —— H177「评价七数＋情绪九维」的行为单测＋负控制＋读数探针。
 *
 * 判据面（只读 `app/dist`；不调模型、不写产品态、不改 `app/data/**`）：
 *   T0 形状    ｜`EMOTION9` 恰好 9 个 id、无 `emo_anticipation`；`emo_surprise` 是瞬时维、不在持续维名单；
 *             ｜`PULL_PAIRS` 恰好 6 对，`surprise` 不在表里。
 *   T1 七数解析｜正常样例（裸 JSON／带 ```json 围栏）过；负控制 5 条（缺键／多键／推动量越界／
 *             ｜surprise 越界／非 JSON）每条必抛**且消息点名该字段**。
 *   T2 一轮寿命｜`applyDelta` ⇒ 有值；`clearInstant` ⇒ null；再 `applyDelta` 无惊讶 ⇒ **不残留**。
 *   T3 不带动  ｜只给 surprise（六推动量全 0）⇒ 八持续维水平与 `pushes` 全不变（负控制）；
 *             ｜`pushes`／`headrooms` 里**没有** `emo_surprise`；既有 `vad.ts` 价性分组里惊讶仍是中性维。
 *   T4 九维衰减｜八持续维用 `core/numeric/decay.ts` 的同一更新式跑 10 轮，打印逐维轨迹；
 *             ｜判据＝**单调回落、不回弹、不越界**；10 轮后剩余比例照 `(1−r)^10` 如实打印（不称「归零」）。
 *
 * 用法：node app/scripts/h177-appraisal-delta-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;

const {
  APPRAISAL_DELTA_DIMS, APPRAISAL_DELTA_SYSTEM, APPRAISAL_DELTA_OUTPUT_RULE, AppraisalDeltaError,
  SURPRISE_KEY, parseAppraisalDelta,
} = await import(dist('core/appraisal-delta.js'));
const {
  EMOTION9, EMOTION9_PERSISTENT, INSTANT_DIM, PULL_PAIRS, applyDelta, clearInstant, headroomsOf, levelsOf, pushesOf,
} = await import(dist('core/emotion9.js'));
const { NEGATIVE_DIMENSIONS, NEUTRAL_DIMENSIONS, POSITIVE_DIMENSIONS } = await import(dist('core/numeric/vad.js'));
const { decayIterate } = await import(dist('core/numeric/decay.js'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
function reading(name, value) { console.log(`READ ${name} ${JSON.stringify(value)}`); }
function throwsMentioning(fn, needle) {
  try { fn(); return { threw: false, message: null }; } catch (error) { return { threw: true, message: String(error && error.message), named: String(error && error.message).includes(needle) }; }
}

// ── T0 形状 ────────────────────────────────────────────────────────────────
check('T0 EMOTION9 恰好 9 个 id', EMOTION9.length === 9, [...EMOTION9]);
check('T0 无 emo_anticipation（期待已去掉）', !EMOTION9.includes('emo_anticipation'));
check('T0 瞬时维 emo_surprise 不在持续维名单', !EMOTION9_PERSISTENT.includes(INSTANT_DIM), { INSTANT_DIM, persistent: EMOTION9_PERSISTENT.length });
check('T0 持续维 8 个且＝九维去掉惊讶', EMOTION9_PERSISTENT.length === 8 && EMOTION9.length - EMOTION9_PERSISTENT.length === 1);
check('T0 推动配对恰好 6 对', PULL_PAIRS.length === 6, PULL_PAIRS);
check('T0 惊讶不是推动维', !PULL_PAIRS.some(([key, dim]) => key === 'surprise' || dim === 'emo_surprise'));
check('T0 七数键名恰好 6＋1', APPRAISAL_DELTA_DIMS.length === 6 && !APPRAISAL_DELTA_DIMS.includes(SURPRISE_KEY));
check('T0 提示词无档案／记忆段（无材料块标记）', !/【/.test(APPRAISAL_DELTA_SYSTEM) && !/【/.test(APPRAISAL_DELTA_OUTPUT_RULE), { SYSTEM: APPRAISAL_DELTA_SYSTEM, RULE: APPRAISAL_DELTA_OUTPUT_RULE });

// ── T1 七数严格解析 ─────────────────────────────────────────────────────────
const normal = '{"d_joy":0.4,"d_sadness":-0.2,"d_acceptance":0,"d_disgust":0,"d_fear":0.1,"d_anger":-0.05,"surprise":0.6}';
const parsed = parseAppraisalDelta(normal);
check('T1 正常样例逐键相等', parsed.d_joy === 0.4 && parsed.d_sadness === -0.2 && parsed.d_fear === 0.1 && parsed.d_anger === -0.05 && parsed.surprise === 0.6, parsed);
check('T1 带着色围栏也能解析', parseAppraisalDelta('```json\n' + normal + '\n```').d_joy === 0.4);
check('T1 surprise:null 收下（判不了，不补 0）', parseAppraisalDelta(normal.replace('"surprise":0.6', '"surprise":null')).surprise === null);

const negatives = [
  ['缺键 d_joy', '{"d_sadness":0,"d_acceptance":0,"d_disgust":0,"d_fear":0,"d_anger":0,"surprise":0}', 'd_joy'],
  ['缺键 surprise', '{"d_joy":0,"d_sadness":0,"d_acceptance":0,"d_disgust":0,"d_fear":0,"d_anger":0}', 'surprise'],
  ['多键 d_surprise', normal.replace('}', ',"d_surprise":0.3}'), 'd_surprise'],
  ['推动量越界', normal.replace('"d_fear":0.1', '"d_fear":1.5'), 'd_fear'],
  ['surprise 越界', normal.replace('"surprise":0.6', '"surprise":7'), 'surprise'],
  ['非 JSON', '{not json', '不是 JSON'],
];
for (const [label, text, needle] of negatives) {
  const r = throwsMentioning(() => parseAppraisalDelta(text), needle);
  check(`T1 负控制 ${label} ⇒ 抛且点名 ${needle}`, r.threw && r.named, r);
}
const typeErr = throwsMentioning(() => parseAppraisalDelta(normal.replace('"d_joy":0.4', '"d_joy":"0.4"')), 'd_joy');
check('T1 负控制 非数（字符串）⇒ 抛且点名 d_joy', typeErr.threw && typeErr.named, typeErr);
check('T1 错误类名 AppraisalDeltaError', throwsMentioning(() => parseAppraisalDelta('[]'), '不是对象').threw && new AppraisalDeltaError('x').name === 'AppraisalDeltaError');

// ── T2 惊讶只存在一轮 ───────────────────────────────────────────────────────
const zero = { d_joy: 0, d_sadness: 0, d_acceptance: 0, d_disgust: 0, d_fear: 0, d_anger: 0 };
const coeffs1 = { emo_joy: 1, emo_sadness: 1, emo_acceptance: 1, emo_disgust: 1, emo_fear: 1, emo_anger: 1 };
const baselineValues = levelsOf({ emo_joy: 0.5, emo_sadness: 0.5, emo_acceptance: 0.5, emo_disgust: 0.5, emo_fear: 0.5, emo_anger: 0.5, emo_approach: 0.5, emo_distance: 0.5 });
// ⚠️ 上面的 0.5 是**测试夹具**（基线入参由调用方给，本件不设默认静息值），不是产品数值。
let state = { levels: baselineValues, instantSurprise: null };
state = applyDelta(state, { ...zero, surprise: 0.8 }, coeffs1);
check('T2 applyDelta ⇒ 当轮有惊讶', state.instantSurprise === 0.8, state.instantSurprise);
const cleared = clearInstant(state);
check('T2 clearInstant ⇒ null（存在一轮）', cleared.instantSurprise === null);
const noSurprise = applyDelta(cleared, { ...zero, surprise: null }, coeffs1);
check('T2 再 applyDelta 无惊讶 ⇒ 不残留', noSurprise.instantSurprise === null, noSurprise.instantSurprise);
check('T2 惊讶不进 levels（键集不含 emo_surprise）', !Object.keys(state.levels).includes('emo_surprise'), Object.keys(state.levels));

// ── T3 惊讶不带动累积（负控制）──────────────────────────────────────────────
const surpriseOnly = applyDelta({ levels: baselineValues, instantSurprise: null }, { ...zero, surprise: 1 }, coeffs1);
const levelsSame = EMOTION9_PERSISTENT.every((dim) => surpriseOnly.levels[dim] === baselineValues[dim]);
check('T3 只给 surprise ⇒ 八维水平一字不动', levelsSame, Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, surpriseOnly.levels[dim]])));
const pushes1 = pushesOf({ ...zero, surprise: 1 }, coeffs1);
const pushes0 = pushesOf({ ...zero, surprise: 0 }, coeffs1);
check('T3 pushes 不含 emo_surprise', !Object.keys(pushes1).includes('emo_surprise'), Object.keys(pushes1));
check('T3 surprise 有值／无值 ⇒ pushes 完全相同', JSON.stringify(pushes1) === JSON.stringify(pushes0), pushes1);
const head1 = headroomsOf(surpriseOnly, baselineValues);
const head0 = headroomsOf({ levels: baselineValues, instantSurprise: null }, baselineValues);
check('T3 headrooms 不含 emo_surprise 且不随惊讶变', !Object.keys(head1).includes('emo_surprise') && JSON.stringify(head1) === JSON.stringify(head0), head1);
check('T3 既有 vad 价性分组：惊讶仍中性（不进 P/N）',
  !POSITIVE_DIMENSIONS.includes('emo_surprise') && !NEGATIVE_DIMENSIONS.includes('emo_surprise') && NEUTRAL_DIMENSIONS.includes('emo_surprise'),
  { POSITIVE_DIMENSIONS, NEGATIVE_DIMENSIONS, NEUTRAL_DIMENSIONS });

// ── T4 九维衰减：10 轮轨迹（速率取自已批准文件，不手填）────────────────────
const approved = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/data/approved-values-stage3.json'), 'utf8'));
const rates = new Map(approved.values.map((row) => [row.id, row.value]));
// approach／distance 不由评价七数拉动（不在 PULL_PAIRS）⇒ 用夹具给它们一个初始偏离，让衰减覆盖八持续维。
const perturbed = levelsOf({ ...baselineValues, emo_approach: 0.9, emo_distance: 0.1 });
const pushed = applyDelta({ levels: perturbed, instantSurprise: null },
  { d_joy: 0.6, d_sadness: 0.4, d_acceptance: 0.3, d_disgust: 0.2, d_fear: 0.5, d_anger: 0.25, surprise: 0.9 }, coeffs1);
const trajectory = {};
const converged = [];
for (const dim of EMOTION9_PERSISTENT) {
  const rate = rates.get(`emo.decay_rate.${dim}`);
  check(`T4 速率有出处 ${dim}`, typeof rate === 'number' && Number.isFinite(rate), rate);
  const deviation = pushed.levels[dim] - baselineValues[dim];
  const series = decayIterate(deviation, rate ?? 0, 10, 'multiplicative').map((d) => baselineValues[dim] + d);
  trajectory[dim] = series.map((v) => Number(v.toFixed(6)));
  const monotone = series.every((v, i) => i === 0 || Math.abs(v - baselineValues[dim]) <= Math.abs(series[i - 1] - baselineValues[dim]));
  const inRange = series.every((v) => v >= 0 && v <= 1);
  const backHome = Math.abs(series[series.length - 1] - baselineValues[dim]) < Math.abs(deviation);
  converged.push({ dim, rate, from: Number(deviation.toFixed(6)), after10: Number((series[series.length - 1] - baselineValues[dim]).toFixed(6)), remainingRatio: rate === undefined ? null : Number(Math.pow(1 - rate, 10).toFixed(4)) });
  check(`T4 ${dim} 10 轮单调回落且不越界`, monotone && inRange && backHome, { rate, series: trajectory[dim] });
}
check('T4 九维 decay 可跑：轨迹覆盖 8 持续维＋惊讶为瞬时（无累积轨迹）',
  Object.keys(trajectory).length === 8 && !('emo_surprise' in trajectory) && EMOTION9.length === 9, Object.keys(trajectory));
// 「收敛回基线」的量化口径：同一更新式 `|d_n| = |d_0|(1−r)^n` 反解到 |d_n| < 0.01 所需轮数
// （0.01 是**判据刻度**，不是产品值；产品速率全部取自已批准文件）。
const roundsToHome = converged.map((row) => ({
  dim: row.dim, rate: row.rate, from: row.from,
  roundsToUnder001: row.rate === undefined || row.from === 0 ? 0 : Math.ceil(Math.log(0.01 / Math.abs(row.from)) / Math.log(1 - row.rate)),
}));
reading('T4.轨迹', trajectory);
reading('T4.10轮后剩余', converged);
reading('T4.回到「|偏离|<0.01」所需轮数（同一更新式反解）', roundsToHome);

// ── 汇总 ───────────────────────────────────────────────────────────────────
const failed = results.filter((r) => !r.ok);
console.log(`\nH177 评价七数＋情绪九维：${results.length - failed.length}/${results.length} PASS`);
if (failed.length > 0) { console.log(`FAILED: ${failed.map((r) => r.name).join('｜')}`); process.exit(1); }
console.log('H177 PASS');
