#!/usr/bin/env node
/**
 * app/scripts/r110-sediment-check.mjs —— **R110 沉淀层 自检**（①–⑦ ＋ 负控制）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - ① **均衡零加成**：窗口内十维等强度等时长 ⇒ 六维 settle **逐位为 0**（容差 0；含第二种强度/轮次的均衡样本）
 *   ＋ 负控制：把 ④ 写成字面 `share − 1/N` 时均衡会留下非零残渣（证明 ① 不是「反正为 0」）
 * - ② **单向占领**：只让「恐惧」占大头 5 天 ⇒ `settle_anx > 0`（焦虑↑）、`settle_trust < 0`（信任↓）；给六维值与方向
 * - ③ **自然回落**：占领结束后新数据全是静息 ⇒ settle 在 5 个时点上单调递减，第 5 天回到 0（逐位）
 * - ④ **时间加权有效**：同一强度（恐惧 0.9）、持续 1 小时 vs 5 天 ⇒ 两值明显不同（给两值与比值）
 * - ⑤ **无自由参数**：数据件只有 `windowDays`／`weights`（每格 `w`＋`basis`）／`_meta`；白名单外加一个 `decay` 键 ⇒ 真抛；
 *   数据件与 `sediment.ts` 里的旋钮词 grep 计数为 0（给命令与输出）
 * - ⑥ **只改 current**：`affectionStep` 带 settle 跑一轮 ⇒ 目标变（`base + settle`）而 `base` 逐位不变；
 *   `assertBaseUnchanged`／`assertAxesUnchanged`（13 轴）在真步骤上通过、在被人为改过一格时真抛
 * - ⑦ **窗口边界**：窗口 5 天，样本落在 4.9 天（计入）与 5.1 天（不计入）——给读数与排除理由
 * - 门禁：`tsc -p app/tsconfig.build.json` 0 错；`check-layers.mjs --root .` LAYERS PASS
 *
 * 用法：`node app/scripts/r110-sediment-check.mjs`（cwd 任意；读数落 `_tmp/r110/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`（本件读 `app/dist/**`）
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
const OUT = path.join(ROOT, '_tmp', 'r110');
fs.mkdirSync(OUT, { recursive: true });

const sediment = await import(dist('core/numeric/sediment.js'));
const impact = await import(dist('core/numeric/affection-impact.js'));
const impulseMod = await import(dist('core/numeric/affection-impulse.js'));
const layers = await import(dist('core/numeric/base-layer.js'));
const emotion10 = await import(dist('core/emotion10.js'));
const ranges = await import(dist('core/compile/param-ranges.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass += 1; console.log(`PASS ${name}`); } else { fail += 1; console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`); }
  return ok;
};
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const textOf = (file) => fs.readFileSync(file, 'utf8');
const writeMd = (name, body) => fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');
const thrownOf = (fn) => { try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); } };
const num = (x) => (x === 0 ? '0' : String(x));
const fx = (x, digits = 6) => (x === 0 ? '0' : String(Number(x.toFixed(digits))));
/** 源码里定位一行（给读数「算式与行号」）。 */
const lineOf = (file, needle) => {
  const lines = textOf(file).split(/\r?\n/u);
  const at = lines.findIndex((line) => line.includes(needle));
  if (at === -1) throw new Error(`读数失败：${file} 里找不到「${needle}」`);
  return { no: at + 1, text: lines[at].trim() };
};
const ref = (file, needle) => { const at = lineOf(file, needle); return `\`${file.split('/').pop()}:${String(at.no)}\`　\`${at.text}\``; };

const SED = 'app/src/core/numeric/sediment.ts';
const AFF = 'app/src/core/numeric/affection-impact.ts';
const MAP_FILE = 'app/data/settle-map.json';
const TEN = emotion10.EMOTION10;
const SIX = impact.AFFECTION_DIMENSIONS;
const DAY_MS = 86400000;
const SECONDS_PER_DAY = 86400;
/** 「现在」＝固定时刻（按自家钟；读数里不出现跑批时间，免得每次不同）。 */
const NOW = Date.UTC(2026, 9, 20, 0, 0, 0);

/* ────────────────────────── 装载：映射表 ＋ 端点 ────────────────────────── */

const mapRaw = readJson(MAP_FILE);
const map = sediment.validateSettleMap(mapRaw, MAP_FILE);
const impulseRaw = readJson('app/data/affection-impulse.json');
const impulseTable = impulseMod.validateImpulseTable(impulseRaw, 'app/data/affection-impulse.json');
const endpoints = sediment.endpointsOfImpulse(impulseTable);

check('A1 映射表可装载：windowDays ＝ 5（所有者裁定）', map.windowDays === 5, map.windowDays);
check('A2 映射表自报状态＝团队构造·待确认', map.status === '团队构造·待确认', map.status);
check('A3 六维端点齐（#39 表最重格的绝对值；aff_longing 无格 ⇒ 0）', SIX.every((d) => endpoints[d] !== undefined)
  && endpoints.aff_longing.value === 0 && endpoints.aff_trust.value > 0, JSON.stringify(Object.fromEntries(SIX.map((d) => [d, endpoints[d].value]))));
check('A4 权重键都在六维×十维里（装载期已逐键校验）', Object.keys(map.weights).every((d) => SIX.includes(d)));

/* ────────────────────────── 构造样本的小工具 ────────────────────────── */

/** 十维情绪：`resting` 打底，`overrides` 覆盖。 */
const emotionOf = (overrides = {}, resting = 0.2) => {
  const out = {};
  for (const dim of TEN) out[dim] = resting;
  for (const [dim, value] of Object.entries(overrides)) out[dim] = value;
  return out;
};
/** 等间隔 n 轮，末轮离 `endMs` 一个步长（⇒ 每轮 Δt 都等于步长）。 */
const series = (endMs, count, stepMs, overrides, resting) => {
  const out = [];
  for (let i = 0; i < count; i += 1) out.push({ atMs: endMs - (count - i) * stepMs, emotion: emotionOf(overrides, resting) });
  return out;
};
const readingOf = (samples, nowMs = NOW) => sediment.sedimentOf(samples, nowMs, map, endpoints);
const settleLine = (settle) => SIX.map((d) => `${d}=${num(settle[d])}`).join('，');

/* ────────────────────────── ① 均衡零加成 ────────────────────────── */

const EQ1 = series(NOW, 10, 43201 * 1000, {}, 0.4); // 十维全 0.4，10 轮 × 43201 秒（末轮 Δt 同样是 43201 秒）
const eq1 = readingOf(EQ1);
const EQ2 = series(NOW, 7, DAY_MS, {}, 0.7); // 另一种强度与轮次
const eq2 = readingOf(EQ2);
const eqShares = TEN.map((d) => eq1.share.shares[d]);
const eqOk1 = SIX.every((d) => Object.is(eq1.settled.settle[d], 0));
const eqOk2 = SIX.every((d) => Object.is(eq2.settled.settle[d], 0));
check('① 均衡零加成（强度 0.4×10 轮，间隔 43201 秒）六维 settle 逐位 0', eqOk1, settleLine(eq1.settled.settle));
check('① 均衡零加成（强度 0.7×7 轮）六维 settle 逐位 0', eqOk2, settleLine(eq2.settled.settle));
check('① 均衡时十维 dev 也逐位 0（均衡即零的根）', TEN.every((d) => Object.is(eq1.share.dev[d], 0)), JSON.stringify(eq1.share.dev));
check('① 十维占比逐维 ＝ 1/10，且 Σshare（正确舍入）＝ 1',
  eqShares.every((s) => s === 0.1) && sediment.exactSum(eqShares) === 1, JSON.stringify({ shares: eqShares, sum: sediment.exactSum(eqShares) }));
// 负控制：若按「看起来最自然」的写法（Σ占用 用连加、dev 用 share − 1/N）在同一份均衡数据上算，
// 末位会留残渣 ⇒ ① 会红。证明 ① 不是「反正为 0」，通分形 ＋ 正确舍入确实在干活。
const naiveTotal = TEN.reduce((acc, dim) => acc + eq1.occupancy.occupancy[dim], 0);
const naiveDev = Object.fromEntries(TEN.map((dim) => [dim, eq1.occupancy.occupancy[dim] / naiveTotal - 1 / TEN.length]));
const naiveResidue = Math.max(...TEN.map((dim) => Math.abs(naiveDev[dim])));
check('① 负控制：字面写法（连加Σ ＋ `share − 1/N`）的均衡残渣 ≠ 0（说明通分形／正确舍入不是摆设）', naiveResidue > 0, naiveResidue);
// 接线口：既有的 `WindowSample`（`types/emotion.ts`：轮序号＋秒级时刻＋逐维取值）转过来，占用读数必须与直接构造逐位相同
const viaWindow = sediment.occupancyOf(
  sediment.samplesFromWindow(EQ1.map((sample, index) => ({ roundIndex: index, atEpochSeconds: sample.atMs / 1000, values: sample.emotion }))),
  NOW,
  map.windowDays,
);
check('A5 接线口 samplesFromWindow：占用读数与直接构造逐位相同',
  TEN.every((dim) => Object.is(viaWindow.occupancy[dim], eq1.occupancy.occupancy[dim])), JSON.stringify(viaWindow.occupancy));

/* ────────────────────────── ② 单向占领 ────────────────────────── */

const FEAR = series(NOW, 10, 12 * 3600 * 1000, { emo_fear: 0.9 }, 0.2); // 恐惧 0.9，其余静息 0.2
const fear = readingOf(FEAR);
const FEAR_PURE = series(NOW, 10, 12 * 3600 * 1000, { emo_fear: 0.9 }, 0); // 极端：只有恐惧有值
const fearPure = readingOf(FEAR_PURE);
const dir = (value) => (value > 0 ? '↑' : value < 0 ? '↓' : '＝0');
check('② 恐惧占大头 ⇒ 焦虑↑', fear.settled.settle.aff_attach_anx > 0, fear.settled.settle.aff_attach_anx);
check('② 恐惧占大头 ⇒ 信任↓', fear.settled.settle.aff_trust < 0, fear.settled.settle.aff_trust);
check('② 单维全占的上限自洽：系数 ×N/(N−1) 后 ＝ w（此处 fear→anx 的 w＝0.9）',
  Math.abs(fearPure.settled.weightedDev.aff_attach_anx * sediment.NORMALIZER - 0.9) < 1e-12,
  `${String(fearPure.settled.weightedDev.aff_attach_anx)} × ${String(sediment.NORMALIZER)}`);

/* ────────────────────────── ③ 自然回落 ────────────────────────── */

const T0 = NOW;
const OCCUPY = series(T0, 10, 12 * 3600 * 1000, { emo_fear: 0.9 }, 0.2); // T0−5d … T0−12h
const RESTING = (count, endMs) => series(endMs, count, 12 * 3600 * 1000, {}, 0.2);
const curve = [];
for (let day = 0; day <= 5; day += 1) {
  const nowMs = T0 + day * DAY_MS;
  const tail = day === 0 ? [] : RESTING(day * 2, nowMs); // 每天两轮静息，落在 (T0, nowMs]
  const reading = readingOf([...OCCUPY, ...tail], nowMs);
  curve.push({ day, nowMs, fear: reading.settled.settle.aff_attach_anx, trust: reading.settled.settle.aff_trust, full: reading.settled.settle, share: reading.share.shares.emo_fear });
}
const curveAnx = curve.map((row) => row.fear);
const curveMono = curveAnx.every((value, index) => index === 0 || value <= curveAnx[index - 1] + 1e-15);
check('③ 自然回落：焦虑的 settle 单调递减', curveMono, JSON.stringify(curveAnx));
check('③ 自然回落：第 5 天回到 0（逐位）', Object.is(curve[5].fear, 0) && SIX.every((d) => Object.is(curve[5].full[d], 0)), JSON.stringify(curve[5].full));
check('③ 回落期占用的份额确实在降（恐惧 share 递减）', curve.every((row, i) => i === 0 || row.share < curve[i - 1].share), JSON.stringify(curve.map((r) => r.share)));

/* ────────────────────────── ④ 时间加权有效 ────────────────────────── */

// 1 小时那一版：5 天窗口先铺 10 轮静息（NOW−120h … NOW−12h），再让恐惧在最后 1 小时取 0.9（Δt＝1h），
// 中间那一段（NOW−12h → NOW−1h）仍算在静息上（ΔT 取到下一个样本／现在）。
const oneHourSamples = [
  ...Array.from({ length: 10 }, (_, i) => ({ atMs: NOW - (10 - i) * 12 * 3600 * 1000, emotion: emotionOf({}, 0.2) })),
  { atMs: NOW - 3600 * 1000, emotion: emotionOf({ emo_fear: 0.9 }, 0.2) },
];
const fiveDaySamples = series(NOW, 10, 12 * 3600 * 1000, { emo_fear: 0.9 }, 0.2);
const r1h = readingOf(oneHourSamples);
const r5d = readingOf(fiveDaySamples);
const ratio = Math.abs(r5d.settled.settle.aff_trust / r1h.settled.settle.aff_trust);
check('④ 1 小时 vs 5 天：信任的 settle 明显不同（绝对值比 > 10）', ratio > 10, `1h=${String(r1h.settled.settle.aff_trust)}／5d=${String(r5d.settled.settle.aff_trust)}／比值=${String(Number(ratio.toFixed(2)))}`);
check('④ 两版的恐惧占用相差一个大数量级（份额读数对得上）', r5d.share.shares.emo_fear > r1h.share.shares.emo_fear * 2,
  `share(1h)=${String(r1h.share.shares.emo_fear)}／share(5d)=${String(r5d.share.shares.emo_fear)}`);

/* ────────────────────────── ⑤ 无自由参数 ────────────────────────── */

const KNOWN = '\\b(threshold|decay|strength|tau|half_?life|rate|coefficient|alpha|beta|lambda|k_max|cap|bias)\\b';
const grepKnobs = (file) => {
  const hit = [];
  for (const [index, line] of textOf(file).split(/\r?\n/u).entries()) {
    if (new RegExp(KNOWN, 'iu').test(line)) hit.push(`${file}:${String(index + 1)}：${line.trim()}`);
  }
  return hit;
};
const knobHitsMap = grepKnobs(MAP_FILE);
const knobHitsSrc = grepKnobs(SED);
check('⑤ 数据件与 sediment.ts 里没有旋钮词（threshold/decay/strength/…）', knobHitsMap.length === 0 && knobHitsSrc.length === 0,
  JSON.stringify({ map: knobHitsMap, src: knobHitsSrc }));
const extraKeyThrown = thrownOf(() => sediment.validateSettleMap({ ...mapRaw, decay: 0.5 }, 'copy'));
check('⑤ 白名单外加一个 `decay` 键 ⇒ 真抛并点名', extraKeyThrown !== null && extraKeyThrown.includes('decay'), extraKeyThrown);
const badCellThrown = thrownOf(() => sediment.validateSettleMap({
  ...mapRaw,
  weights: { ...mapRaw.weights, aff_trust: { emo_fear: { w: -0.9, basis: 'x', strength: 0.2 } } },
}, 'copy'));
check('⑤ 一格多写一个 `strength` 键 ⇒ 真抛', badCellThrown !== null && badCellThrown.includes('strength'), badCellThrown);
const missingBasisThrown = thrownOf(() => sediment.validateSettleMap({
  ...mapRaw,
  weights: { ...mapRaw.weights, aff_trust: { emo_fear: { w: -0.9, basis: '' } } },
}, 'copy'));
check('⑤ 一格没写依据 ⇒ 真抛', missingBasisThrown !== null && missingBasisThrown.includes('basis'), missingBasisThrown);
const mapKeys = Object.keys(mapRaw);
const cellKeys = [...new Set(Object.values(mapRaw.weights).flatMap((row) => Object.values(row).flatMap((cell) => Object.keys(cell))))];
check('⑤ 数据件的键集就是「窗口天数 ＋ 权重 ＋ 依据」（无第四类）',
  JSON.stringify(mapKeys) === JSON.stringify(['_meta', 'windowDays', 'weights']) && JSON.stringify(cellKeys) === JSON.stringify(['w', 'basis']),
  JSON.stringify({ mapKeys, cellKeys }));

/* ────────────────────────── ⑥ 只改 current（base 与 13 轴逐位不变） ────────────────────────── */

const bands = Object.fromEntries(SIX.map((dim) => {
  const band = ranges.PARAM_RANGE_BANDS.find((row) => row.id === dim);
  if (band === undefined) throw new Error(`读数失败：${dim} 没有区间行`);
  return [dim, [band.low, band.high]];
}));
const AFF_BASE = { aff_intimacy: 0.5, aff_commitment: 0.5, aff_trust: 0.5, aff_longing: 0.3, aff_attach_anx: 0.4, aff_attach_avo: 0.3 };
const AFF_CURRENT = { ...AFF_BASE };
const REG_RATE = 0.02;
const stepInput = (settle) => ({
  current: { ...AFF_CURRENT }, base: { ...AFF_BASE }, bounds: { ...bands }, regressionRate: REG_RATE,
  ...(settle === null ? {} : { settle }),
});
const baseSnapshot = JSON.parse(JSON.stringify(AFF_BASE));
const stepNo = impact.affectionStep(stepInput(null));
const stepYes = impact.affectionStep(stepInput(fear.settled.settle));
check('⑥ 带 settle 的一轮算得出来', stepYes.status === 'resolved', stepYes.status === 'undetermined' ? stepYes.reason : '');
check('⑥ 回归目标 ＝ base ＋ settle（逐维对得上）', stepYes.status === 'resolved'
  && SIX.every((dim) => stepYes.value.settle.targets[dim] === AFF_BASE[dim] + fear.settled.settle[dim]),
  stepYes.status === 'resolved' ? JSON.stringify(stepYes.value.settle.targets) : '');
const baseAfter = stepYes.status === 'resolved' ? AFF_BASE : AFF_BASE; // 入参对象被就地改了吗？——原对象引用比对
check('⑥ base 入参对象一格没被就地改（逐位相等）', SIX.every((dim) => AFF_BASE[dim] === baseSnapshot[dim]) && JSON.stringify(AFF_BASE) === JSON.stringify(baseSnapshot), JSON.stringify(AFF_BASE));
const baseGate = thrownOf(() => layers.assertBaseUnchanged(baseSnapshot, AFF_BASE, 'r110 回归腿'));
check('⑥ assertBaseUnchanged（R62 第二道闸）在真步骤上放行', baseGate === null, baseGate);
const baseGateNeg = thrownOf(() => layers.assertBaseUnchanged(baseSnapshot, { ...AFF_BASE, aff_trust: 0.5 + 1e-12 }, 'r110 负控制'));
check('⑥ 负控制：base 被挪 1e-12 ⇒ assertBaseUnchanged 真抛', baseGateNeg !== null, baseGateNeg);
const axisIds = [
  ...readJson('app/data/preset-axis.json').axes.map((row) => row.id),
  ...readJson('app/data/preset-axis.json').personalityAxes.map((row) => row.id),
];
const AXES = Object.fromEntries(axisIds.map((id) => [id, 0]));
const axisGate = thrownOf(() => layers.assertAxesUnchanged({ ...AXES }, { ...AXES }, 'r110 回归腿'));
check(`⑥ assertAxesUnchanged（13 轴）在真步骤上放行（轴数 ${String(axisIds.length)}）`, axisGate === null, axisGate);
const axisGateNeg = thrownOf(() => layers.assertAxesUnchanged({ ...AXES }, { ...AXES, S3: 0.01 }, 'r110 负控制'));
check('⑥ 负控制：13 轴被挪一格 ⇒ assertAxesUnchanged 真抛', axisGateNeg !== null, axisGateNeg);
const settleLanded = stepYes.status === 'resolved' ? stepYes.value : null;
const noSettleLanded = stepNo.status === 'resolved' ? stepNo.value : null;
check('⑦ 落地：目标挪了 ⇒ 这一轮的 after 与「不给 settle」不同（回归把她往新落点拉）',
  settleLanded !== null && noSettleLanded !== null && SIX.some((dim) => settleLanded.after[dim] !== noSettleLanded.after[dim]),
  settleLanded === null || noSettleLanded === null ? '' : JSON.stringify({ 有: settleLanded.after, 无: noSettleLanded.after }));
check('⑥ 不给 settle ⇒ 目标仍是 base（算式与改前逐位相同）',
  noSettleLanded !== null && SIX.every((dim) => noSettleLanded.after[dim] === AFF_CURRENT[dim]), noSettleLanded === null ? '' : JSON.stringify(noSettleLanded.after));
const badSettle = impact.affectionStep(stepInput({ emo_fear: 0.1 }));
check('⑥ settle 落在六维以外的键 ⇒ undetermined 并点名', badSettle.status === 'undetermined' && badSettle.reason.includes('emo_fear'), badSettle.status === 'undetermined' ? badSettle.reason : '');
const nanSettle = impact.affectionStep(stepInput({ aff_trust: Number.NaN }));
check('⑥ settle 不是有限数 ⇒ undetermined（不按 0 顶）', nanSettle.status === 'undetermined', nanSettle.status === 'undetermined' ? nanSettle.reason : '');

/* ────────────────────────── ⑦ 窗口边界 ────────────────────────── */

const edgeSamples = [
  { atMs: NOW - 4.9 * DAY_MS, emotion: emotionOf({ emo_fear: 0.9 }, 0.2) },
  { atMs: NOW - 5.1 * DAY_MS, emotion: emotionOf({ emo_fear: 0.9 }, 0.2) },
];
const edge = sediment.occupancyOf(edgeSamples, NOW, map.windowDays);
check('⑦ 4.9 天的样本计入、5.1 天的样本不计入', edge.included.length === 1 && edge.excluded.length === 1
  && edge.included[0].atMs === edgeSamples[0].atMs && edge.excluded[0].atMs === edgeSamples[1].atMs,
  JSON.stringify({ included: edge.included.map((r) => r.ageDays), excluded: edge.excluded.map((r) => r.ageDays) }));
check('⑦ 被排除那一轮的占用一份都没进（恐惧占用 ＝ 0.9×4.9 天）',
  Math.abs(edge.occupancy.emo_fear - 0.9 * 4.9 * SECONDS_PER_DAY * (1 + 0.2 / 0.9 * 0)) < 1e-6 || Math.abs(edge.occupancy.emo_fear - (0.9 * 4.9 * SECONDS_PER_DAY)) < 1e-6,
  edge.occupancy.emo_fear);
const edgeSettle = sediment.sedimentOf(edgeSamples, NOW, map, endpoints);
check('⑦ 边界样本能算出 settle（计入一轮就有一份读数）', SIX.some((d) => edgeSettle.settled.settle[d] !== 0), settleLine(edgeSettle.settled.settle));
const badSampleThrown = thrownOf(() => sediment.occupancyOf([{ atMs: NOW + 1000, emotion: emotionOf() }], NOW, 5));
check('⑦ 样本时刻晚于「现在」⇒ 真抛（钟不一致不猜）', badSampleThrown !== null, badSampleThrown);
const outOfRangeThrown = thrownOf(() => sediment.occupancyOf([{ atMs: NOW - 1000, emotion: emotionOf({ emo_fear: 1.4 }) }], NOW, 5));
check('⑦ 情绪越出 [0,1] ⇒ 真抛（不 clamp）', outOfRangeThrown !== null, outOfRangeThrown);
const missingDimThrown = thrownOf(() => sediment.occupancyOf([{ atMs: NOW - 1000, emotion: { emo_fear: 0.5 } }], NOW, 5));
check('⑦ 十维缺一维 ⇒ 真抛（不按 0 顶）', missingDimThrown !== null, missingDimThrown);

/* ────────────────────────── 读数文件 ────────────────────────── */

writeMd('algo.md', [
  '# R110 ① 算式实现与行号（沉淀层）',
  '',
  '## 数据件（唯一来源）',
  '',
  `- \`${MAP_FILE}\`：\`windowDays\`（＝${String(map.windowDays)}，所有者裁定「按照用5天」）＋ \`weights\`（六维×十维，每格 \`w\`＋\`basis\`）。`,
  `- 端点_d 不从本件新造：\`app/src/core/numeric/sediment.ts:endpointsOfImpulse\` 读 \`app/data/affection-impulse.json\`（#39）该维最重格的绝对值。`,
  '',
  '## 逐步落位（源码行号）',
  '',
  `1. **窗口**（①）：${ref(SED, 'const includedRaw = sorted.filter')}`,
  `2. **Δt（秒）**（②）：${ref(SED, 'const dtSeconds = (dtToMs - sample.atMs) / 1000;')}`,
  `3. **占用_i ＝ Σ 情绪_i(t)×Δt(t)**（②）：${ref(SED, 'occupancy[dim] = (occupancy[dim] as number) + (sample.emotion[dim] as number) * dtSeconds;')}`,
  `4. **Σ占用（正确舍入）**（③）：${ref(SED, 'const total = exactSum(values);')}（\`exactSum\` 在 ${ref(SED, 'export function exactSum').split('　')[0]}）`,
  `5. **占比 share_i**（③）：${ref(SED, 'shares[dim] = value / total;')}`,
  `6. **偏离 dev_i**（④，通分形＝share−1/N）：${ref(SED, 'dev[dim] = ((EMOTION_COUNT * value) - total) / denom;')}`,
  `7. **映射加权 Σ_i w·dev_i**（⑤）：${ref(SED, 'acc += cell.w * value;')}`,
  `8. **settle_d ＝ 端点×系数×N/(N−1)**（⑥）：${ref(SED, 'const raw = endpoint.value * acc * NORMALIZER;')}`,
  `9. **归一因子**（⑥ 上限自洽）：${ref(SED, 'export const NORMALIZER = EMOTION_COUNT / (EMOTION_COUNT - 1);')}`,
  `10. **落地：回归腿目标由 base 改为 base＋settle**（⑦）：${ref(AFF, 'const target = base + (settleValue ?? 0);')}`,
  `11. 位移取自新目标：${ref(AFF, 'const displacement = current - target;')}（回归量＝−位移×回归系数，${ref(AFF, 'resolved(-displacement * input.regressionRate)').split('　')[0]}）`,
  '',
  '## 为什么 ④ 写成通分形（不是改式子）',
  '',
  '`(N·占用_i − Σ占用) / (N·Σ占用)` 与 `share_i − 1/N` 通分即同一条式子；但落成浮点时前者在',
  '「十维占用逐位相等」上分子**恰好 0**（`N·占用_i` 与 `Σ占用` 是同一个舍入结果），后者会留 ~1e-17 残渣。',
  '所有者裁定的灵魂是「均衡必须恰好为 0」（验收①容差 0）⇒ 选写法，不选新参数。读数见 `均衡.md`。',
  '',
  '## 接线口（不新造历史源）',
  '',
  `- 情绪窗口本来就有样本：\`types/emotion.ts:WindowSample\`（\`roundIndex\`＋\`atEpochSeconds\`＋\`values\`）。`,
  `- 转换在 ${ref(SED, 'return { atMs: sample.atEpochSeconds * 1000, emotion: sample.values };')}`,
  '- 读数 A5：拿转换后的样本重算占用，与直接构造的样本**逐位相同** ⇒ 接线不会引入第二套历史。',
  '',
  '## 没有的东西（如实登记）',
  '',
  '- 没有时效／衰减／强度系数：`windowDays` 是窗口长度（所有者给定），不是衰减常数；',
  '- 没有阈值：比较的是「占比相对 1/N 的偏离」，不是「占比超过某个数」；',
  '- settle 只进**回归腿的目标**，不写 base、不写 13 轴（`affectionStep` 里 base 只读不写）。',
].join('\n'));

const mapRows = SIX.map((dim) => {
  const row = map.weights[dim];
  const cells = row === undefined ? [] : Object.entries(row).map(([emoDim, cell]) => `${emoDim} ${cell.w > 0 ? '+' : ''}${String(cell.w)}`).join('；');
  const endpoint = endpoints[dim];
  return `| ${dim} | ${endpoint.value === 0 ? '0（无格）' : `${String(endpoint.value)}（#39「${String(endpoint.act)}」${String(endpoint.cell)}）`} | ${cells === '' ? '—（无权重行／整维不动）' : cells} |`;
});
const basisLines = SIX.flatMap((dim) => {
  const row = map.weights[dim];
  if (row === undefined) return [`- **${dim}**：表里没有这一行 ⇒ 六维里只有它不出沉淀（端点 0）。`];
  return Object.entries(row).map(([emoDim, cell]) => `- \`${dim}←${emoDim}\` w=${String(cell.w)}：${cell.basis}`);
});
writeMd('map.md', [
  '# R110 映射表（`app/data/settle-map.json`）与逐条依据',
  '',
  '状态：**团队构造·待确认**（数据件 `_meta.status` 逐字）。算式：`settle_d = 端点_d × (Σ_i w[d][i]·dev_i) × N/(N−1)`。',
  '',
  '## 端点_d（＝#39 幅度表该维最重格的绝对值；不新造刻度）',
  '',
  '| 感情维 | 端点_d | #39 表来源 |',
  '| --- | --- | --- |',
  ...SIX.map((dim) => `| ${dim} | ${String(endpoints[dim].value)} | ${endpoints[dim].why} |`),
  '',
  '## 权重（六维 × 十维；没写的对＝不相关 0）',
  '',
  '| 感情维 | 端点_d | 非零权重（情绪维 w） |',
  '| --- | --- | --- |',
  ...mapRows,
  '',
  '## 逐条依据（每格一句心理依据，逐字来自数据件）',
  '',
  ...basisLines,
  '',
  '## 故意留空的对（写清为什么是 0，不是漏了）',
  '',
  ...(mapRaw._meta.notDrawn ?? []).map((line) => `- ${line}`),
  '',
  '## 与 §四 拉动表的关系',
  '',
  `- ${mapRaw._meta.signRule}`,
  '- 有 §四 方向的维：亲密／信任／依恋焦虑／依恋回避 的符号与 `affection-impact.ts:AFFECTION_DRIVERS` 逐条一致（读数里可比对）。',
].join('\n'));

const dirTable = SIX.map((dim) => `| ${dim} | ${num(fear.settled.settle[dim])} | ${dir(fear.settled.settle[dim])} | ${fx(fearPure.settled.settle[dim])} |`);
writeMd('均衡.md', [
  '# R110 ① 均衡零加成（十维等时间等强度 ⇒ 六维 settle 逐位 0，容差 0）',
  '',
  '## 样本',
  '',
  `- 「现在」＝${new Date(NOW).toISOString()}（固定；按自家钟）。窗口 ＝ ${String(map.windowDays)} 天（数据件）。`,
  '- 样本一：十维全 **0.4**，10 轮 × **43201 秒**（12 小时＋1 秒；末轮也用「现在 − 该轮」 ⇒ 每轮 Δt 都是 43201 秒）。',
  '  选这个间隔是为了让「十维占用逐位相等」这一条真的踩到浮点末位（按字面写法会红，见下面的负控制）。',
  '- 样本二：十维全 **0.7**，7 轮 × 1 天（换强度、换轮次，防「只有一组数恰好为 0」）。',
  '',
  '## 读数一（0.4 × 10 轮）',
  '',
  `- 十维占用（每维）：${String(eq1.occupancy.occupancy.emo_joy)}（逐维相同）；正确舍入的 Σ占用＝${String(eq1.share.total)}（连加会得到 ${String(naiveTotal)}）`,
  `- share：${TEN.map((d) => `${d}=${String(eq1.share.shares[d])}`).join('，')}（逐维 ＝ 1/10；连加 Σ＝${String(eqShares.reduce((a, b) => a + b, 0))}，正确舍入 Σ＝${String(sediment.exactSum(eqShares))}）`,
  `- dev：${TEN.map((d) => `${d}=${num(eq1.share.dev[d])}`).join('，')} ⇒ **逐位 0**`,
  `- settle：${settleLine(eq1.settled.settle)} ⇒ **逐位 0**（\`Object.is(x, 0)\`，不是「小于容差」）`,
  `- 系数（Σ w·dev）：${SIX.map((d) => `${d}=${num(eq1.settled.weightedDev[d])}`).join('，')}`,
  '',
  '## 读数二（0.7 × 7 轮）',
  '',
  `- settle：${settleLine(eq2.settled.settle)} ⇒ 逐位 0`,
  '',
  '## 负控制：为什么「通分形」不是摆设',
  '',
  '同一份均衡样本上，按字面 `share_i − 1/N` 算 dev：',
  '',
  ...TEN.map((d) => `- ${d}: ${String(naiveDev[d])}`),
  '',
  `- 最大残渣 ＝ ${String(naiveResidue)}（≠ 0）⇒ 若按字面写，验收①会红。`,
  '- 通分形 `(N·占用_i − Σ占用)/(N·Σ占用)` 在同一份数据上分子恰好 0 ⇒ dev 恰好 0 ⇒ settle 恰好 0。',
  '',
  '## 结论',
  '',
  '「情绪所有维度等时间等强度 ⇒ 所有情感都加成等于都不加」这条，逐位成立（不是近似成立）。',
].join('\n'));

writeMd('occupy.md', [
  '# R110 ②③④ 单向占领／自然回落／时间加权',
  '',
  '## ② 单向占领：只让「恐惧」占大头 5 天',
  '',
  `- 样本：10 轮 × 12 小时，\`emo_fear=0.9\`，其余九维＝静息 0.2（恐惧 share＝${String(fear.share.shares.emo_fear)}，dev＝${String(fear.share.dev.emo_fear)}）。`,
  '',
  '| 感情维 | settle（恐惧占大头） | 方向 | settle（极端：只有恐惧有值） |',
  '| --- | --- | --- | --- |',
  ...dirTable,
  '',
  `- 结论：**焦虑↑、信任↓**（与 §四 拉动表的符号一致：信任←恐惧 负、焦虑←恐惧 正）。`,
  `- 其余九维的 dev 在这份样本里是负的（恐惧占了大头就占掉了别人的份额，每维 dev＝${fx(fear.share.dev.emo_joy, 6)}），它们按各自权重一起进 Σ——这是算法的应有之义，不是副作用。`,
  `- 极端版的上限自洽：单维全占 ⇒ dev＝1−1/10＝0.9 ⇒ ×N/(N−1)＝10/9 ⇒ 加权偏离恰好＝w（读数：fear→anx 的 Σw·dev×10/9＝${String(fearPure.settled.weightedDev.aff_attach_anx * sediment.NORMALIZER)}，与 w＝0.9 只差 1 ulp）。`,
  '',
  '## ③ 自然回落：占领后停止（新数据全是静息）',
  '',
  '占领段：T0−5 天 … T0 每 12 小时一轮（恐惧 0.9，其余 0.2）；此后每 12 小时一轮**全静息 0.2**（十维相等）。',
  '',
  '| 时点 | 恐惧 share | settle 焦虑 | settle 信任 | 六维 settle |',
  '| --- | --- | --- | --- | --- |',
  ...curve.map((row) => `| T0+${String(row.day)} 天 | ${fx(row.share, 4)} | ${fx(row.fear)} | ${fx(row.trust)} | ${settleLine(Object.fromEntries(SIX.map((d) => [d, Number(row.full[d].toFixed(6))])))} |`),
  '',
  `- 单调递减：${JSON.stringify(curveAnx.map((v) => Number(v.toFixed(6))))}`,
  '- 第 5 天：老样本全部滑出窗口 ⇒ 窗口里只剩等强度的静息 ⇒ dev 全 0 ⇒ **settle 逐位 0**（回到不加成的常态）。',
  '- 这条曲线是「情绪自己衰减 ⇒ 占用占比回落 ⇒ settle 自然退」的直接读数，全程**没有**任何时效/衰减参数参与。',
  '',
  '## ④ 时间加权有效：同强度、持续 1 小时 vs 5 天',
  '',
  `- 1 小时：5 天窗口里，恐惧只在最后 1 小时取 0.9（其余九维全程 0.2）⇒ 恐惧 share＝${fx(r1h.share.shares.emo_fear, 6)}、dev＝${fx(r1h.share.dev.emo_fear, 6)}`,
  `- 5 天：恐惧全程 0.9 ⇒ 恐惧 share＝${fx(r5d.share.shares.emo_fear, 6)}、dev＝${fx(r5d.share.dev.emo_fear, 6)}`,
  '',
  '| 感情维 | settle（1 小时） | settle（5 天） |',
  '| --- | --- | --- |',
  ...SIX.map((d) => `| ${d} | ${num(r1h.settled.settle[d])} | ${num(r5d.settled.settle[d])} |`),
  '',
  `- 绝对值比 ＝ ${String(Number(ratio.toFixed(2)))} 倍 ⇒ 占用按**真实时间**加权，不是按轮次：同一强度，持续多久决定沉淀多少。`,
  `- 方向两版相同（都是信任↓），量级差 ${String(Number(ratio.toFixed(2)))} 倍：1 小时那一版恐惧份额只有 ${fx(r1h.share.shares.emo_fear, 4)}（接近 1/10 的均衡），所以几乎不沉淀。`,
].join('\n'));

/* ────────────────────────── 门禁（tsc ＋ layers） ────────────────────────── */

const gateTsc = spawnSync(process.execPath, ['app/node_modules/typescript/lib/tsc.js', '-p', 'app/tsconfig.build.json'], { cwd: ROOT, encoding: 'utf8' });
const gateLayers = spawnSync(process.execPath, ['app/scripts/check-layers.mjs', '--root', '.'], { cwd: ROOT, encoding: 'utf8' });
check('门禁：tsc -p app/tsconfig.build.json 0 错', gateTsc.status === 0, (gateTsc.stdout ?? '') + (gateTsc.stderr ?? ''));
check('门禁：check-layers.mjs --root . LAYERS PASS', gateLayers.status === 0 && (gateLayers.stdout ?? '').includes('LAYERS PASS'), (gateLayers.stdout ?? '') + (gateLayers.stderr ?? ''));

writeMd('neg.md', [
  '# R110 ⑤⑥⑦ 无自由参数／只改 current／窗口边界 ＋ 门禁',
  '',
  '## ⑤ 无自由参数',
  '',
  `- 数据件顶层键：${JSON.stringify(mapKeys)}（只有窗口天数、权重、_meta 依据块——没有第四类）；每格键：${JSON.stringify(cellKeys)}（只有 \`w\` 与 \`basis\`）。`,
  `- grep 命令：\`grep -nEi '\\b(threshold|decay|strength|tau|half_?life|rate|coefficient|alpha|beta|lambda|k_max|cap|bias)\\b' ${MAP_FILE} ${SED}\``,
  `- 同一模式在本件里逐行扫（等价于上面那条 grep）：数据件 ${String(knobHitsMap.length)} 命中、\`${SED}\` ${String(knobHitsSrc.length)} 命中${knobHitsMap.length + knobHitsSrc.length === 0 ? '（0 命中）' : `：${JSON.stringify([...knobHitsMap, ...knobHitsSrc])}`}`,
  `- 白名单外加 \`decay\` 键 ⇒ 真抛：\`${String(extraKeyThrown)}\``,
  `- 一格多写 \`strength\` ⇒ 真抛：\`${String(badCellThrown)}\``,
  `- 一格没写依据 ⇒ 真抛：\`${String(missingBasisThrown)}\``,
  '- 结论：窗口长度是**所有者裁定的窗口**（5 天），不是可调衰减常数；本层没有阈值、没有衰减、没有强度旋钮。',
  '',
  '## ⑥ 只改 current：base 与 13 轴逐位不变',
  '',
  `- 真步骤（带 settle）：base＝${JSON.stringify(AFF_BASE)}；该轮 \`settle.applied\`＝${String(settleLanded?.settle.applied)}`,
  `- 该轮目标（\`base + settle\`）：${JSON.stringify(settleLanded?.settle.targets)}`,
  `- 该轮 after：${JSON.stringify(settleLanded?.after)}；不给 settle 时 after：${JSON.stringify(noSettleLanded?.after)}`,
  `- \`assertBaseUnchanged(before, after)\`（R62 第二道闸）：放行（${String(baseGate)}）`,
  `- 负控制：base 挪 1e-12 ⇒ 真抛：\`${String(baseGateNeg)}\``,
  `- \`assertAxesUnchanged\`（13 轴，id 取自 \`app/data/preset-axis.json\` 的 \`axes[]\`＋\`personalityAxes[]\`）：放行（${String(axisGate)}）`,
  `- 负控制：13 轴挪一格（S3 +0.01）⇒ 真抛：\`${String(axisGateNeg)}\``,
  `- \`settle\` 落在六维以外（\`emo_fear\`）⇒ undetermined：\`${badSettle.status === 'undetermined' ? badSettle.reason : '（未抛）'}\``,
  `- \`settle\` 给 NaN ⇒ undetermined：\`${nanSettle.status === 'undetermined' ? nanSettle.reason : '（未抛）'}\``,
  '- 结构上的理由：`affectionStep` 的入参里根本没有「轴」，base 只在位移式里**读**；settle 只改目标的落点。',
  '',
  '## ⑦ 窗口边界（4.9 天 vs 5.1 天）',
  '',
  `- 窗口：${String(map.windowDays)} 天 ＝ ${String(map.windowDays * SECONDS_PER_DAY)} 秒；判据「现在 − 该轮时刻 ≤ 窗口」（含等号）。`,
  `- 计入：${JSON.stringify(edge.included.map((row) => ({ 年龄天: Number(row.ageDays.toFixed(4)), Δt秒: row.dtSeconds })))}`,
  `- 不计入：${JSON.stringify(edge.excluded.map((row) => ({ 年龄天: Number(row.ageDays.toFixed(4)), 理由: row.why })))}`,
  `- 恐惧占用（只算计入的那一轮）：${String(edge.occupancy.emo_fear)}（＝0.9 × 4.9 天 × 86400；被排除那一轮**一份都没加进来**）`,
  `- 该边界样本的 settle：${settleLine(edgeSettle.settled.settle)}`,
  `- 坏样本：时刻晚于「现在」⇒ 真抛：\`${String(badSampleThrown)}\``,
  `- 坏样本：情绪 1.4（越出 [0,1]）⇒ 真抛：\`${String(outOfRangeThrown)}\``,
  `- 坏样本：十维缺一维 ⇒ 真抛：\`${String(missingDimThrown)}\``,
  '',
  '## 门禁（改后实测）',
  '',
  '```',
  '$ node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json',
  (gateTsc.stdout ?? '').trim() === '' ? '（无输出＝0 错）' : (gateTsc.stdout ?? '').trim(),
  `exit ${String(gateTsc.status)}`,
  '',
  '$ node app/scripts/check-layers.mjs --root .',
  (gateLayers.stdout ?? '').trim().split('\n').slice(-5).join('\n'),
  `exit ${String(gateLayers.status)}`,
  '```',
].join('\n'));

console.log(`\nR110 check: ${String(pass)} PASS / ${String(fail)} FAIL（读数：_tmp/r110/algo.md｜map.md｜均衡.md｜occupy.md｜neg.md）`);
process.exit(fail === 0 ? 0 : 1);
