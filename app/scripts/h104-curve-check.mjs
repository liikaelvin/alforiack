#!/usr/bin/env node
/**
 * app/scripts/h104-curve-check.mjs —— 〔H104·F-02／F-05〕保留曲线**三项结构**的仪器（自写；只读 `app/dist/**` 与源码文本）
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h104-curve-check.mjs      # 末行 H104 CURVE CHECK PASS，exit 0
 *
 * 检查项（对应派单判据）：
 *   C1 结构：`保留 = 曲线 × 情绪调制 × 激活叠加` 三项各自有读数（`curve`／`emotionFactor`／`activationFactor`）
 *   C2 情绪方向：同一 `t`、`emotionStrength` 递增 ⇒ 保留率**严格递增**（spec-forgetting.md:29「情绪越强越慢」）
 *   C3 **四点残差如实打印**（20min／1h／1d／1w），两组参数都打：
 *      (a) h84 已登记的全局最优（`app/reports/h84-forgetting-core.md`／`retention-curve.ts:26-29` 的 L=0.3084、τ=27.03min）
 *      (b) 本仪器的三级夹具（**仪器自选，非产品值**）
 *      〔H136〕形状已由单指数换为**幂律**：C3-a 原来那条「复现 h84 的 5.85pp」**随形状换代作废**（单指数口径），
 *      本脚本现在只断言「同夹具在新形状下**不再**复现 5.85pp」并把作废登记在 `app/reports/h136-power-law.md`；
 *      **不**把新形状的残差改写成原判据，也不写成「达标」。
 *      四点「≤5pp」判据本件**不改写为达标**：C3-b 只要求「残差原样报出（仍未达）」。
 *   C4 负控制（必须真抛）：`emotionStrength` 缺键／NaN ⇒ 抛；`shock` 非布尔 ⇒ 抛；参数缺 `emotionGain` ⇒ 抛；
 *      `activationFactor` 为负 ⇒ 抛。
 *
 * 夹具数值的来源：`(a)` 取 h84 报告登记值；`(b)` 取 `_tmp/h84/fg/selftest.mjs` 里已存在的夹具（L 三级／τ₀／a／k），
 * 仅有 `emotionGain` 与 `emotionStrength` 是本单新字段 ⇒ 夹具自选（**不是产品值**：登记表 `RETENTION_PARAM_PENDING`
 * 里这两项都只有 id／理由／出处，没有数）。`shockFactor` 夹具里的 `2` 亦为夹具自选。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (f) => pathToFileURL(path.join(ROOT, 'app', 'dist', f)).href;
const src = (f) => path.join(ROOT, 'app', 'src', f);

for (const file of ['core/numeric/retention-curve.js', 'core/subconscious/detail-forgetting-payload.js']) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const rc = await import(dist('core/numeric/retention-curve.js'));
const pl = await import(dist('core/subconscious/detail-forgetting-payload.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
function thrown(fn) {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
}
const pct = (x) => `${(x * 100).toFixed(2)}%`;
const pp = (x) => `${(x * 100).toFixed(2)}pp`;

/* ───────── 夹具（仪器自选；非产品值，产品值仍挂在 RETENTION_PARAM_PENDING） ─────────
 * 〔H136〕形状由单指数换为幂律：夹具随之加 `powerB`、`tau0Seconds`→`t0Seconds`。
 * `powerB=0.335` 取自 H136 报告的字面组（**夹具自选，不是产品值**；产品值待所有者裁，见 E1）。 */
/* 〔H170〕覆盖二分下界（所有者裁定②）：夹具补 `coveredFloor`／`uncoveredFloor` 两键（严格键集），
 * `levelFloors` 退位但仍必填（本仪器沿用旧三级点值，只为不让夹具失形）。本仪器的读数一律取
 * **未被覆盖**分支（`uncoveredFloor` ＝ 改前「普通」档点值）⇒ C1/C2/C3 的数值与前一轮逐位对齐；
 * 覆盖两分支的对照读数由 `h170-covered-floor-check.mjs` 专测（本仪器不重复、不自证）。 */
const FIXTURE = { levelFloors: { 普通: 0.25, 重要: 0.32, 核心: 0.45 }, coveredFloor: 0.45, uncoveredFloor: 0.25, t0Seconds: 1800, powerB: 0.335, weightCoeff: 0.5, shockFactor: 2, emotionGain: 0.5 };
const H84_OPTIMUM = { levelFloors: { 普通: 0.3084, 重要: 0.3084, 核心: 0.3084 }, coveredFloor: 0.31, uncoveredFloor: 0.3084, t0Seconds: 1621.8, powerB: 0.335, weightCoeff: 0, shockFactor: 1, emotionGain: 0.5 };
/** 〔H170〕本仪器的曲线读数一律按「未被覆盖」取（覆盖事实进 `retentionOf` 后为必填布尔）。 */
const readingOf = (input) => rc.retentionOf({ covered: false, ...input });
const payloadOf = (over = {}) => pl.makeDetailForgettingPayload({
  detailId: 'd1', text: '我想吃冰激凌', weight: 1, emotionTags: ['喜悦'], emotionStrength: 0, shock: false,
  consolidationLevel: '普通', ...over,
});
/** spec-forgetting.md:19-26 的四点基数（表格逐字：20 分钟 58%／1 小时 44%／1 天 34%／1 周 25%）。 */
const ANCHORS_SPEC = [
  { label: '20min', t: 1200, want: 0.58 },
  { label: '1h', t: 3600, want: 0.44 },
  { label: '1d', t: 86400, want: 0.34 },
  { label: '1w', t: 604800, want: 0.25 },
];
/** h84 当时用的同一批锚点（带一位小数：44.2／33.7；`app/reports/h84-forgetting-core.md` 与 `_tmp/h84/fg/anchor-fit.mjs`）。 */
const ANCHORS_H84 = [
  { label: '20min', t: 1200, want: 0.58 },
  { label: '1h', t: 3600, want: 0.442 },
  { label: '1d', t: 86400, want: 0.337 },
  { label: '1w', t: 604800, want: 0.25 },
];

/* ───────── C1：三项结构各有读数 ───────── */
const params = rc.requireRetentionParams(FIXTURE);
const reading = readingOf({ params, payload: payloadOf(), elapsedSeconds: 3600 });
check('C1-a 读数含三项（curve／emotionFactor／activationFactor）',
  typeof reading.curve === 'number' && typeof reading.emotionFactor === 'number' && typeof reading.activationFactor === 'number',
  JSON.stringify(reading));
check('C1-b 未注入激活因子 ⇒ 恒等 1（h84 已登记读法，不是新造数值）',
  reading.activationFactor === 1 && reading.retention === reading.curve * reading.emotionFactor,
  JSON.stringify(reading));
const injected = readingOf({ params, payload: payloadOf(), elapsedSeconds: 3600, activationFactor: 1.1 });
check('C1-c 注入激活因子 ⇒ 真进乘积（不是摆设）', injected.retention > reading.retention && injected.activationFactor === 1.1,
  `${pct(reading.retention)} → ${pct(injected.retention)}`);
check('C1-d 乘积越界被钳且 clamped 如实标出',
  readingOf({ params, payload: payloadOf({ emotionStrength: 10 }), elapsedSeconds: 10 }).clamped === true,
  JSON.stringify(readingOf({ params, payload: payloadOf({ emotionStrength: 10 }), elapsedSeconds: 10 })));

/* ───────── C2：情绪方向单调 ─────────
 * 〔H136〕幂律尾比单指数厚得多（同 `t_eff` 下 1h 处保留 0.81 vs 旧 0.45），乘上情绪因子后很快越过 1 被钳；
 * 「严格 ↑」只在**未钳区间**成立 ⇒ 夹具强度阶梯收到 `[0,0.1,0.2,0.3]`，并逐点断言 `clamped === false`
 * （钳制一旦发生，两个不同强度会映到同一个 1，严格单调就是一条注定假红的断言）。
 * 这是形状换代的既有交互，登记在 `app/reports/h136-power-law.md` §四。 */
const at = (strength) => readingOf({ params, payload: payloadOf({ emotionStrength: strength }), elapsedSeconds: 3600 });
const ladderStrengths = [0, 0.1, 0.2, 0.3];
const ladderReadings = ladderStrengths.map(at);
const ladder = ladderReadings.map((reading) => reading.retention);
check('C2-a 情绪强度 ↑ ⇒ 同一 t 的保留率严格 ↑（未钳区间）',
  ladder.every((value, index) => index === 0 || value > ladder[index - 1])
  && ladderReadings.every((reading) => reading.clamped === false),
  ladder.map(pct).join(' → '));
check('C2-b 三项读数逐一交出（可复算）',
  Math.abs(readingOf({ params, payload: payloadOf({ emotionStrength: 0.5 }), elapsedSeconds: 3600 }).emotionFactor - (1 + 0.5 * 0.5)) < 1e-12,
  String(readingOf({ params, payload: payloadOf({ emotionStrength: 0.5 }), elapsedSeconds: 3600 }).emotionFactor));

/* ───────── C3：四点残差如实打印（两组；不改判据） ───────── */
function residualsOf(label, rawParams, anchors) {
  const p = rc.requireRetentionParams(rawParams);
  console.log(`[残差·${label}] 夹具 ${JSON.stringify(rawParams)}；锚点 ${anchors === ANCHORS_H84 ? 'h84（44.2%／33.7%）' : 'spec 表（44%／34%）'}`);
  const rows = [];
  for (const anchor of anchors) {
    const got = readingOf({ params: p, payload: payloadOf({ weight: rawParams.weightCoeff === 0 ? 0 : 1 }), elapsedSeconds: anchor.t }).retention;
    const dev = got - anchor.want;
    rows.push({ anchor: anchor.label, want: anchor.want, got, dev });
    console.log(`  ${anchor.label}: spec ${pct(anchor.want)} / 实测 ${pct(got)} / 偏差 ${pp(dev)}`);
  }
  const worst = rows.reduce((acc, row) => Math.max(acc, Math.abs(row.dev)), 0);
  console.log(`  ${label} 最大偏差 ${pp(worst)}（判据「四分点 ≤5pp」${worst <= 0.05 ? '按读数达标' : '**仍未达**'}）`);
  return { rows, worst };
}
const h84 = residualsOf('h84 登记最优 L=0.3084/τ=27.03min · spec 表锚点', H84_OPTIMUM, ANCHORS_SPEC);
const h84b = residualsOf('h84 登记最优 L=0.3084/τ=27.03min · h84 锚点', H84_OPTIMUM, ANCHORS_H84);
const fixture = residualsOf('本仪器三级夹具 · spec 表锚点', FIXTURE, ANCHORS_SPEC);
check('C3-a 〔H136 作废登记〕h84「5.85pp」是**单指数口径**的读数：形状换代后同夹具不再复现该值 ⇒ 本断言改为「不复现」',
  Math.abs(h84b.worst - 0.0585) > 0.01, `h84锚点 worst=${pp(h84b.worst)}（新形状读数，仅证明旧断言作废，**不冒充**原判据）`);
check('C3-b 残差原样报出（判据未达就写未达，不改写成达标）', h84.worst > 0.05 && h84b.worst > 0.05,
  `spec锚点 worst=${pp(h84.worst)}；h84锚点 worst=${pp(h84b.worst)}；fixture worst=${pp(fixture.worst)}`);
check('C3-c 四级锚点全部打印（条数=4）', h84.rows.length === 4 && h84b.rows.length === 4 && fixture.rows.length === 4,
  `${h84.rows.length}/${h84b.rows.length}/${fixture.rows.length}`);

/* ───────── C4：负控制（必须真抛） ───────── */
const noStrength = thrown(() => pl.makeDetailForgettingPayload({
  detailId: 'd1', text: 'x', weight: 1, emotionTags: [], shock: false, consolidationLevel: '普通',
}));
check('C4-a 负控制：payload 缺 emotionStrength ⇒ 抛', noStrength !== null && noStrength.includes('emotionStrength'), String(noStrength));
const nanStrength = thrown(() => pl.makeDetailForgettingPayload({
  detailId: 'd1', text: 'x', weight: 1, emotionTags: [], emotionStrength: Number.NaN, shock: false, consolidationLevel: '普通',
}));
check('C4-b 负控制：emotionStrength=NaN ⇒ 抛', nanStrength !== null && nanStrength.includes('emotionStrength'), String(nanStrength));
const badShock = thrown(() => pl.makeDetailForgettingPayload({
  detailId: 'd1', text: 'x', weight: 1, emotionTags: [], emotionStrength: 0, shock: 'no', consolidationLevel: '普通',
}));
check('C4-c 负控制：shock 非布尔 ⇒ 抛', badShock !== null && badShock.includes('shock'), String(badShock));
const noGain = thrown(() => rc.requireRetentionParams({ levelFloors: { 普通: 0.25, 重要: 0.32, 核心: 0.45 }, coveredFloor: 0.45, uncoveredFloor: 0.25, t0Seconds: 1800, powerB: 0.335, weightCoeff: 0.5, shockFactor: 2 }));
check('C4-d 负控制：参数缺 emotionGain ⇒ 抛并点名 mem.retention_emotion_gain',
  noGain !== null && noGain.includes('mem.retention_emotion_gain'), String(noGain));
const negActivation = thrown(() => readingOf({ params, payload: payloadOf(), elapsedSeconds: 60, activationFactor: -1 }));
check('C4-e 负控制：activationFactor 为负 ⇒ 抛', negActivation !== null && negActivation.includes('activationFactor'), String(negActivation));
const pendingIds = rc.RETENTION_PARAM_PENDING.map((item) => item.id);
check('C4-f 登记表含 emotion_gain，且登记项**没有数**（只有 id／reason／source）',
  pendingIds.includes('mem.retention_emotion_gain')
  && rc.RETENTION_PARAM_PENDING.every((item) => Object.keys(item).every((key) => ['id', 'name', 'reason', 'source'].includes(key))),
  JSON.stringify(pendingIds));

/* ───────── 源码面读数（只打印，不判红） ───────── */
const srcText = fs.readFileSync(src('core/numeric/retention-curve.ts'), 'utf8');
console.log(`[源] retention-curve.ts 含三项结构：curve=${srcText.includes('const curve =')} emotionFactor=${srcText.includes('const emotionFactor =')} activationFactor=${srcText.includes('const activationFactor =')}`);
console.log(`[源] 公式行：${srcText.split('\n').find((line) => line.includes('const product ='))?.trim() ?? '(未见)'}`);

if (problems.length > 0) {
  for (const problem of problems) console.error(`H104 CURVE CHECK FAIL ${problem}`);
  process.exit(1);
}
console.log(`H104 CURVE CHECK PASS checks=${checks}`);
process.exit(0);
