#!/usr/bin/env node
/**
 * app/selfcheck/check-init-s3.mjs —— **S3（原型集合／距离函数／阈值）落地机检**（`impl-s3`；单进程；只读）
 *
 * ## 查什么（出处 `app/reports/init-S3-design.md`）
 * - ① 原型集合：L1 判定原型**恰 4 只**（四象限），逐位对上设计名单（§1 表）；
 * - ② 量纲：两轴＝`parameters.json` 的 #5 `aff_attach_anx`／#6 `aff_attach_avo`，`rangeStatus: documented`、区间 `[0,1]`（§2）；
 * - ③ 距离：默认 `d1` 在册且标 `default`；可选 `d2` 允许只登记形状，但未实现必须写理由（§2）；
 * - ④ 阈值形状：`B`／`δ_proto`／`δ_assign` 三项在册（§3）；
 * - ⑤ 归一化：公式含中点 `0.5` 且来源可追（§3，采 `定义层.md` L721 口径）；
 * - ⑥ 相容条件：`δ_proto ≤ 2|B_u|`、`δ_assign ≤ |B_u|`、自洽不变量 `2|B_u| > 2δ_assign`；
 *   **`B_u = 0` 必须报错而不是静默通过**（§3／§5.2）。
 *
 * ## 数值口径
 * `q_i`／`B`／`δ_proto`／`δ_assign` **一个都没取值**（设计 §5）⇒ 本单**只测形状**，
 * 现值一律记 `未取值`；⑥ 在给值前**只核标记**，不得悄悄填数。
 *
 * ## 负控制（4 条，**必须真报错**；不报 ⇒ 本检查判无效）
 * NC1 阈值 `delta_assign` 整项缺失 ⇒ 必红；　NC2 原型集合少一只（`fearful`）⇒ 必红；
 * NC3 `B = 0.5`（`B_u = 0`，退化）⇒ 必红；　NC4 `d1.default` 改 `false` ⇒ 必红。
 *
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足（读不到数据件）。
 */

import { readFileSync } from 'node:fs';
import { loadDesign, L1_IDS, normalize, d1 } from '../src/core/init/s3.mjs';
import { inspectS3 } from '../src/core/init/s3-checks.mjs';

const fails = [];
const notes = [];
const clone = (o) => JSON.parse(JSON.stringify(o));
const throws = (fn) => { try { fn(); return false; } catch { return true; } };

let design;
try {
  design = loadDesign();
} catch (err) {
  console.error(`[check-init-s3] 前置不满足：${err.message}`);
  process.exit(2);
}

const pos = inspectS3(design);
notes.push(`L1=${pos.readings.l1Ids} ；距离=${pos.readings.distanceIds} ；阈值=${pos.readings.thresholdKeys}`);
notes.push(`B_u=${pos.readings.Bu} ；已判相容=${pos.readings.compatChecked} ；未取值=${pos.readings.pending}`);
if (!pos.ok) fails.push(`正样本不过：${pos.fails.join(' ｜ ')}`);

// 非零断言：数据件必须真读到东西，否则"全过"是真空（OBS-014）
if (!Array.isArray(pos.readings.l1Ids) || pos.readings.l1Ids.length === 0) fails.push('真空：LR 原型一条没读到');
if (pos.readings.l1Ids && pos.readings.l1Ids.length !== L1_IDS.length) fails.push('真空：原型数与设计不符，判据①无对象');
if (pos.readings.distanceIds.length === 0) fails.push('真空：距离函数一条没读到');
if (pos.readings.thresholdKeys.length === 0) fails.push('真空：阈值一条没读到');
// 距离函数本身的机械性（零参数段）：中点→0、端点→±1、对称
if (normalize(0.5) !== 0 || normalize(0) !== -1 || normalize(1) !== 1) fails.push('归一化不符：0.5→0、0→-1、1→1');
if (d1({ anx: 0.5, avo: 0.5 }, { u: 0, v: 0 }) !== 0) fails.push('d1 不符：同点距离应为 0');
if (Math.abs(d1({ anx: 0, avo: 0 }, { u: 0, v: 0 }) - Math.SQRT2) > 1e-12) fails.push('d1 不符：(0,0) 到中点应为 √2');
for (const x of [-0.1, 1.1]) {
  if (!throws(() => normalize(x))) fails.push(`越界未报错：normalize(${x}) 应当抛错`);
}
// q_i 未取值时 d1 必须抛错（不得当 0 用，设计 §2）
if (!throws(() => d1({ anx: 0.2, avo: 0.2 }, { u: '未取值', v: '未取值' }))) fails.push('q_i 未取值时 d1 未报错（不得当 0 用）');
// 负控制：坏样本必须被同一支逻辑判红
const negatives = [
  ['NC1 阈值 delta_assign 缺失', () => { const b = clone(design); delete b.data.thresholds.delta_assign; return b; }],
  ['NC2 原型集合少一只（fearful）', () => { const b = clone(design); b.data.prototypesL1 = b.data.prototypesL1.filter((p) => p.id !== 'fearful'); return b; }],
  ['NC3 B=0.5（B_u=0，边界退化）', () => { const b = clone(design); b.data.thresholds.B.value = 0.5; return b; }],
  ['NC4 d1 未标 default', () => { const b = clone(design); b.data.distances.find((x) => x.id === 'd1').default = false; return b; }],
];
const ncReadings = [];
for (const [label, mutate] of negatives) {
  const r = inspectS3(mutate());
  ncReadings.push(`${label} ⇒ ${r.ok ? '未报错(不合格)' : '已红'}`);
  if (r.ok) fails.push(`负控制失效：${label} 竟然通过`);
}

console.log('[check-init-s3] 读数：');
for (const line of notes) console.log(`  · ${line}`);
console.log(`  · 负控制：${ncReadings.join(' ； ')}`);
console.log(`[check-init-s3] ${fails.length === 0 ? 'PASS' : 'FAIL'}｜原型 L1 ${pos.readings.l1Ids ? pos.readings.l1Ids.length : 0} 只／距离 ${pos.readings.distanceIds.length} 个：${fails.length === 0 ? '断言全过' : fails.join(' ｜ ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
