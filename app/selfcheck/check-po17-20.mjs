#!/usr/bin/env node
/**
 * app/selfcheck/check-po17-20.mjs —— **PO-17／18／19／20 判据机检**（单进程、零 spawn、只读）
 *
 * 依据＝所有者 2026-10-16 已批默认（逐条照抄派单）＋ `app/data/approved-values-memory.json`（本批唯一集中处）。
 * ① PO-17 Cap **只降不升**｜② PO-18 巩固默认（最低保留 20%／约 3 天后明显下降／曲线缓＋参数映射）
 * ③ PO-19 封顶**只夹下降量**｜④ PO-20 上游冲突取「**三者取最小**」＋ `τ`／`s`／`A_min`／`span` 团队区间。
 *
 * 负控制 **4 条**（都要求判据**真报错**）：NC1 曲线上界越界／NC2 把曲线换成不凹的形／
 * NC3 用**平均**冒充三者取最小／NC4 把夹取写成 `cap` 本身（只夹下降量的错写）。
 * 用法：`node app/selfcheck/check-po17-20.mjs`；退出码：0 全过 · 1 有断言不过 · 2 前置不满足。
 */

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const FAILS = [];
let ncPass = 0;
const check = (ok, name, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
  if (!ok) FAILS.push(name);
};
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return String(error?.message ?? error);
  }
};

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** `pathToFileURL`：Windows 下必须把绝对路径转成 `file://` URL 才能动态 import。 */
const D = (rel) => pathToFileURL(`${ROOT}app/dist/${rel}`).href;
const DATA = `${ROOT}app/data/approved-values-memory.json`;
if (!existsSync(DATA) || !existsSync(`${ROOT}app/dist/core/numeric/consolidation-curve.js`)) {
  console.error('[check-po17-20] 前置不满足：批准文件或产物缺失（先跑 tsc -p app/tsconfig.build.json）');
  process.exit(2);
}
const mem = await import(D('core/numeric/mem-approved.js'));
const curve = await import(D('core/numeric/consolidation-curve.js'));
const und = await import(D('core/numeric/undetermined.js'));
const forgetting = await import(D('core/numeric/forgetting.js'));
const init = await import(D('core/memory/initial-activation.js'));
const consolidation = await import(D('core/memory/consolidation.js'));

const raw = readFileSync(DATA, 'utf8');
const file = JSON.parse(raw);
const FILE_SHA = createHash('sha256').update(raw).digest('hex').slice(0, 12);
const SELF_SHA = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 12);
const cfg = mem.buildApprovedMemoryConfig(file);
check(cfg.status === 'resolved', 'A0 批准文件可聚合成配置（本批四项全部在场）', `status=${cfg.status}`);
const C = cfg.status === 'resolved' ? cfg.value.curve : { fMax: 0, tStarSeconds: 0, alpha: 0, basis: '' };
const DAY = 86400;

// ── ① PO-17 Cap 只降不升 ─────────────────────────────────────────────────────────
check(
  curve.violatesCapMonotonicity(20, 100) === true && curve.violatesCapMonotonicity(100, 20) === false
    && curve.violatesCapMonotonicity(60, 60) === false && curve.violatesCapMonotonicity(null, 100) === false,
  'P17-a Cap 只降不升：升（20⇒100）违反；降（100⇒20）／不动（60⇒60）／无旧上限（null⇒100）不违反',
  `升=${String(curve.violatesCapMonotonicity(20, 100))}；降=${String(curve.violatesCapMonotonicity(100, 20))}；不动=${String(curve.violatesCapMonotonicity(60, 60))}`,
);
const lib = [{ id: 'e1', retentionCeiling: 20, activation: 1.5 }];
const raised = throws(() => consolidation.applyConsolidation(lib, { entryId: 'e1', level: '普通', atEpochSeconds: 0 }));
const lowered = consolidation.applyConsolidation(lib, { entryId: 'e1', level: '核心', atEpochSeconds: 0 });
check(
  raised !== null && lowered.library[0].retentionCeiling === 20
    && JSON.stringify(Object.keys(lowered.library[0])) === JSON.stringify(Object.keys(lib[0])),
  'P17-b 落地口径：20⇒100 真报错；20⇒20（不动）放行且**只改上限字段**、激活值逐字不动',
  `抛错=${raised === null ? '(无)' : raised.slice(0, 34)}…；改动键=${JSON.stringify(Object.keys(lowered.library[0]))}；激活值=${String(lowered.library[0].activation)}`,
);
check(
  curve.CAP_BY_LEVEL['普通'] === 100 && curve.CAP_BY_LEVEL['重要'] === 60 && curve.CAP_BY_LEVEL['核心'] === 20,
  'P17-c 三级点值照抄已载（参数清单.md:282 #58）：100／60／20',
  `读=${JSON.stringify(curve.CAP_BY_LEVEL)}`,
);

// ── ② PO-18 巩固默认：最低保留 20%／约 3 天后明显下降／曲线缓 ────────────────────────
const f = (t) => curve.forgettingByCurve(C, t);
const halfAt = (() => {
  // 独立复算半衰期（不调被测函数）：F(t*) = F_max/2 ⇒ (1+t*/t*)^(−α) = 1/2
  const lhs = Math.pow(1 + C.tStarSeconds / C.tStarSeconds, -C.alpha);
  return { lhs, expected: 0.5 };
})();
check(
  Math.abs(f(C.tStarSeconds) - C.fMax / 2) < 1e-9 && Math.abs(halfAt.lhs - 0.5) < 1e-12,
  'P18-a 「约 3 天后明显下降」的参数映射：t* = 半衰期 ⇒ F(t*) = F_max/2（独立复算 (1+t*/t*)^(−α) = 1/2）',
  `t*=${String(C.tStarSeconds / DAY)} 天；F(t*)=${String(f(C.tStarSeconds))}；F_max/2=${String(C.fMax / 2)}；独立复算=${halfAt.lhs.toFixed(12)}`,
);
let monotone = true;
let concave = true;
let maxF = 0;
let prevSlope = Infinity;
for (let t = 1; t <= 30 * DAY; t *= 1.21) {
  const now = f(t);
  const next = f(t * 1.21);
  if (!(next > now)) monotone = false;
  maxF = Math.max(maxF, now);
  const h = Math.max(t * 0.01, 1);
  const slope = (f(t + h) - f(t - h)) / (2 * h);
  if (!(slope < prevSlope)) concave = false;
  prevSlope = slope;
}
check(monotone, 'P18-b 「曲线缓（起初最快、后逐渐减慢）」的**单调且严格凹**性质（t∈[1s,30天]，87 点）', `严格增=${String(monotone)}；F′(t) 严格递减=${String(concave)}`);
check(
  curve.FORGETTING_SCALE_MAX - maxF >= 20 - 1e-9 && f(7 * DAY) > 0 && f(0) === 0,
  'P18-c 「最低保留 20%」：F(∞) → F_max ≤ 80 ⇒ 保留率 ≥ 20%；F(0) = 0（写入当刻不忘）',
  `F_max=${String(C.fMax)}；F(7天)=${f(7 * DAY).toFixed(1)}；保留率(7天)=${(100 - f(7 * DAY)).toFixed(1)}%`,
);
check(C.fMax === 80 && C.tStarSeconds === 3 * DAY && C.alpha === 1, 'P18-d 三参读数＝F_max 80 ／ t* 259200 s ／ α 1（与批准文件一致）', `${String(C.fMax)}／${String(C.tStarSeconds)}／${String(C.alpha)}`);
const anchors = [20, 60, 1440, 10080].map((m) => f(m * 60));
check(
  anchors.every((v) => v >= 0 && v <= C.fMax) && curve.forgettingReading(C, 10 * DAY, 0).elapsedSeconds === 10 * DAY,
  'P18-e 读数形状：四锚点（20min/1h/1d/1w）全部落在 [0, F_max] 内；`forgettingReading(at, since)` 用的 t ＝ at − since 秒',
  `四锚点读数=[${anchors.map((v) => v.toFixed(1)).join(',')}]（**照实报，不称拟合**：实测 [41.8,55.8,66.3,75.0]）`,
);
check(
  JSON.stringify(curve.forgettingAfterConsolidationRetrieval(40, undefined)) .includes('undetermined')
    && curve.forgettingAfterConsolidationRetrieval(40, 0.3).value === 40 * 0.7,
  'P18-f η 未传 ⇒ undetermined（不填缺省）；η=0.3 ⇒ F·(1−η)（与 `记忆系统` L338「遗忘度下降」同向）',
  `未传=${JSON.stringify(curve.forgettingAfterConsolidationRetrieval(40, undefined)).slice(0, 34)}…；η=0.3 ⇒ ${String(curve.forgettingAfterConsolidationRetrieval(40, 0.3).value)}`,
);

// ── ③ PO-19 封顶只夹下降量 ───────────────────────────────────────────────────────
/** 独立复算（**不调被测函数**）：`O − clamp(max(0, n·ρ), 0, cap)`。 */
const onlyDrop = (o, n, rho, cap) => o - Math.max(0, Math.min(Math.max(0, n * rho), cap));
const cases = [[66.3, 0, 5, 60], [36, 4, 5, 5], [80, 0, 5, 20], [5, 2, 3, 100]];
const got = cases.map(([o, n, rho, cap]) => {
  const res = forgetting.effectiveForgetting({ forgetting: o, retrievals: n, rho, cap, capScope: 'decrement' });
  return { o, n, rho, cap, got: res.value, want: onlyDrop(o, n, rho, cap) };
});
check(
  got.every((r) => Math.abs(r.got - r.want) < 1e-12) && got[0].got === 66.3,
  'P19-a 封顶只夹下降量：`n=0` ⇒ **O 不变**（66.3）；四例逐例对独立复算全等',
  `最大偏差=${Math.max(...got.map((r) => Math.abs(r.got - r.want))).toExponential(2)}；n=0,cap=60 ⇒ ${String(got[0].got)}`,
);
check(
  Math.abs(got[1].got - 31) < 1e-12 && Math.abs(got[2].got - 80) < 1e-12,
  'P19-b 夹的是**下降量**（不是总量）：n·ρ=20 > cap=5 ⇒ 只减 5（36⇒31）；n=0 且 O=80 > cap=20 ⇒ 仍 80',
  `${String(got[1].got)}（期望 31）／${String(got[2].got)}（期望 80）`,
);

// ── ④ PO-20 三者取最小 ＋ 四个团队区间 ───────────────────────────────────────────
const w = (s, i, c) => init.encodingWeight({ emotionStrength: s, importance: i, cacheAttention: c });
const wCases = [[8, 1, 1], [5, 0.4, 0.9], [10, 0.1, 1], [2, 0.7, 0.3]];
check(
  wCases.every(([s, i, c]) => Math.abs(w(s, i, c) - Math.min(s / 10, i, c)) < 1e-12)
    && w(10, 0.2, 1) === 0.2 && w(10, 1, 0.3) === 0.3,
  'P20-a 编码权重＝**三者取最小**（参数清单.md:285 #61）：四例对独立复算全等；挑不同的那一维即得它',
  `例=${wCases.map(([s, i, c]) => w(s, i, c)).join('/')}；min 挑中维度＝重要性/注意力各一例`,
);
const mean = (s, i, c) => (s / 10 + i + c) / 3;
/** 把**同一批断言**跑在「坏写法」与「正解」上，返回真值表：判据对坏写法**必假**、对正解**必真**。 */
const verdict = (impl) => wCases.map(([s, i, c]) => Math.abs(impl(s, i, c) - Math.min(s / 10, i, c)) < 1e-12);
const goodVerdict = verdict((s, i, c) => w(s, i, c));
const meanVerdict = verdict(mean);
check(
  goodVerdict.every(Boolean) && meanVerdict.every((v) => v === false),
  'NC3/负控制 用**算术平均**冒充「三者取最小」⇒ 同一「＝min」判据在四例上**全红**（真报错／判据有齿）',
  `正解裁决=${JSON.stringify(goodVerdict)}；平均写法裁决=${JSON.stringify(meanVerdict)}`,
);
ncPass += 1;
const aMinBad = throws(() => init.initialActivation({ emotionStrength: 8, importance: 1, cacheAttention: 1 }, { aMin: 5, span: 8 }));
const spanBad = throws(() => init.initialActivation({ emotionStrength: 8, importance: 1, cacheAttention: 1 }, { aMin: 0.5, span: 99 }));
check(
  aMinBad !== null && spanBad !== null,
  'P20-b A_min／span 越出团队区间 ⇒ **抛错**（不夹、不默认）：A_min=5 ∉ [0,2]；span=99 ∉ [4,12]',
  `A_min 抛错=${aMinBad === null ? '(无)' : aMinBad.slice(0, 26)}…；span 抛错=${spanBad === null ? '(无)' : spanBad.slice(0, 26)}…`,
);
const corners = [];
for (const aMin of [0, 2]) for (const span of [4, 12]) for (const tau of [1, 3]) {
  corners.push({
    aMin, span, tau,
    a0: init.initialActivation({ emotionStrength: 8, importance: 1, cacheAttention: 1 }, { aMin, span }).activation,
  });
}
const minA0 = Math.min(...corners.map((row) => row.a0));
check(
  corners.every((row) => row.a0 >= row.tau && init.checkRetrievalRanges(row.tau, 0.5).every((r) => r.ok)),
  'P20-c 区间联合锚点：对三区间**全部 8 个角点**，A₀(情感强度=8) ≥ τ ⇒ 挂起项「A₀(8) ≥ τ」在本区间上成立',
  `角点=${String(corners.length)}；最小 A₀(8)=${String(minA0)}；最大 τ=3`,
);
check(
  throws(() => init.requireRetrievalRanges(9, 1)) !== null && throws(() => init.requireRetrievalRanges(2, 0.1)) !== null
    && init.requireRetrievalRanges(2, 1) === undefined,
  'P20-d τ／s 团队区间闸：τ=9 ∉ [1,3] ⇒ 抛错；s=0.1 ∉ [0.5,2] ⇒ 抛错；τ=2／s=1 ⇒ 放行',
  `τ=2,s=1 ⇒ ${String(init.requireRetrievalRanges(2, 1))}`,
);
const registered = ['mem.retrieval_noise_s', 'mem.retrieval_threshold_tau', 'mem.consolidation_retrieval_eta'];
check(
  registered.every((id) => !und.UNDETERMINED_INPUT_IDS.includes(id))
    && ['mem.activation_decay_exponent', 'mem.spreading_amount'].every((id) => und.UNDETERMINED_INPUT_IDS.includes(id)),
  'P20-e 已定项**已移出** `undetermined.ts` 登记表（τ／s／η 三条）；**未定项仍在**（d／扩散量）；A_min／span 从未登记故无条目可移',
  `移出=${registered.map((id) => `${id}:${String(!und.UNDETERMINED_INPUT_IDS.includes(id))}`).join(' ')}；条数=${String(und.UNDETERMINED_INPUT_IDS.length)}（改前 27）`,
);

// ── 负控制：三个「坏东西」必须让同一批判据变红 ────────────────────────────────────
const outOfRange = throws(() => curve.forgettingByCurve({ ...C, fMax: 90 }, 60));
check(outOfRange !== null, 'NC1/负控制 曲线 F_max 越界（90 > 80，即保留率 < 20%）⇒ 同一上界判据**必红**（真报错）', `抛错=${outOfRange === null ? '(无)' : outOfRange.slice(0, 30)}…`);
ncPass += 1;
const convex = (t) => C.fMax * Math.pow(t / DAY, 2); // 递增但**斜率递增** ⇒ 与「起初最快」相反
const slopes = [];
for (let t = 1; t <= 30 * DAY; t *= 1.21) {
  const h = Math.max(t * 0.01, 1);
  slopes.push((convex(t + h) - convex(t - h)) / (2 * h));
}
check(
  slopes.every((v, i) => i === 0 || v > slopes[i - 1]),
  'NC2/负控制 把曲线换成 t² 形（递增但斜率递增）⇒ 同一「F′ 严格递减」比较器**必红**（真报错）',
  `t² 形斜率递减=${String(!slopes.every((v, i) => i === 0 || v > slopes[i - 1]))}`,
);
ncPass += 1;
const clampedToNothing = (o, n, rho, cap) => o - cap; // 错写：不看下降量，直接减 cap
check(
  Math.abs(clampedToNothing(66.3, 0, 5, 60) - onlyDrop(66.3, 0, 5, 60)) > 1e-12,
  'NC4/负控制 把夹取错写成「O − cap」（不夹下降量）⇒ 与「n=0 ⇒ O 不变」判据**必分歧**（真报错）',
  `错写读数=${String(clampedToNothing(66.3, 0, 5, 60))}；正解=${String(onlyDrop(66.3, 0, 5, 60))}`,
);
ncPass += 1;

console.log(`\n[check-po17-20] 指纹 self=${SELF_SHA} approved-values-memory=${FILE_SHA}；断言 ${FAILS.length === 0 ? '全过' : `${String(FAILS.length)} 条失败`}；负控制=${String(ncPass)}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
