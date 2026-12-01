#!/usr/bin/env node
/**
 * app/selfcheck/check-init-partial.mjs —— C 类第四批机检（单进程；只读）
 *
 * 被测＝`app/src/core/init/s3.mjs`／`s3-checks.mjs`（`.mjs` 源件直接 import，同 `check-init-s3.mjs` 惯例）。
 * 三条改动各有 1 条正样本断言 ＋ 1 条负控制（**必须真报错；不报 ⇒ 本检查判无效**）。
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足（读不到数据件）。
 */

import { loadDesign, d1, pointCoords, POINT_KEY_FORMS, AXIS_KEY_MAP, L1_IDS } from '../src/core/init/s3.mjs';
import { inspectS3, AXIS_SPEC } from '../src/core/init/s3-checks.mjs';

const fails = [];
const notes = [];
const clone = (o) => JSON.parse(JSON.stringify(o));
const throws = (fn) => { try { fn(); return false; } catch { return true; } };

let design;
try {
  design = loadDesign();
} catch (err) {
  console.error(`[check-init-partial] 前置不满足：${err.message}`);
  process.exit(2);
}

// 判据 A：d1 的样本点两式（u/v 已归一化、anx/avo 原始值）都能收；缺键／混填／乱键名必须报错
const CENTER = { u: 0, v: 0 };
notes.push(`判据A 两式=${POINT_KEY_FORMS.map((f) => f.form).join('｜')}；轴映射=${AXIS_KEY_MAP.map((a) => `${a.symbol}:${a.id}→${a.normKey}/${a.rawKey}`).join('／')}`);
notes.push(`判据A d1(u/v 中点,中点)=${d1({ u: 0, v: 0 }, CENTER)}；d1(anx/avo 中点,中点)=${d1({ anx: 0.5, avo: 0.5 }, CENTER)}`);
if (d1({ u: 0, v: 0 }, CENTER) !== 0) fails.push('判据A：u/v 同点距离应为 0');
if (d1({ anx: 0.5, avo: 0.5 }, CENTER) !== 0) fails.push('判据A：anx/avo 中点同点距离应为 0');
if (!throws(() => d1({ anx: 0.5 }, CENTER))) fails.push('判据A：anx 单键未报错（键名不齐必须报错）');
if (!throws(() => d1({ foo: 0.5, bar: 0.5 }, CENTER))) fails.push('判据A：乱键名未报错（键名不符必须报错）');
if (!throws(() => d1({ u: 0.5, avo: 0.5 }, CENTER))) fails.push('判据A：混填 u/avo 未报错（混填必须报错）');
if (pointCoords({ u: 0, v: 1 }, '样本').v !== 1) fails.push('判据A：pointCoords u/v 取值错');
if (Math.abs(pointCoords({ anx: 0, avo: 1 }, '样本').v - 1) > 1e-12) fails.push('判据A：pointCoords anx/avo 归一化错');

// 判据 B：轴数＝2 且逐位对上数据件 axes 与 parameters.json 的两行
const okAxes = design.data.axes;
notes.push(`判据B 轴数=${okAxes.length}；名单=${AXIS_SPEC.map((a) => `${a.symbol}:${a.id}#${a.paramIndex}`).join('／')}`);
if (okAxes.length !== AXIS_SPEC.length) fails.push(`判据B：数据件轴数 ${okAxes.length} ≠ ${AXIS_SPEC.length}`);
for (const [i, a] of AXIS_SPEC.entries()) {
  const got = okAxes[i];
  if (!got || got.symbol !== a.symbol || got.id !== a.id || got.paramIndex !== a.paramIndex) {
    fails.push(`判据B：第 ${i} 轴不符（期望 ${a.symbol}:${a.id}#${a.paramIndex}）`);
  }
}

// 判据 C：阈值读数须含「未取值」名单；4 只 L1 原型的 q 未取值时须带 qStatus 标记
const pos = inspectS3(design);
notes.push(`判据C 阈值未取值=${JSON.stringify(pos.readings.pending)}；L1 未取值=${JSON.stringify(pos.readings.l1Pending)}`);
for (const k of ['B', 'delta_proto', 'delta_assign']) {
  const entry = design.data.thresholds[k];
  if (entry && !pos.readings.pending.includes(k)) fails.push(`判据C：阈值 ${k} 未取值却不在读数名单里`);
}
for (const p of design.data.prototypesL1) {
  if (p.q === null && !(typeof p.qStatus === 'string' && p.qStatus.length > 0)) fails.push(`判据C：原型 ${p.id} 的 q 未取值却无 qStatus 标记`);
}

// 负控制（4 条；每条都要：坏样本必红 ＋ 探针演示样本确实被该条判据抓出）
const AX = { symbol: 'x', paramIndex: 5, id: 'aff_attach_anx' };
const AY = { symbol: 'y', paramIndex: 6, id: 'aff_attach_avo' };
const L1OK = L1_IDS.map((id) => ({ id, q: null, qStatus: '未取值' }));
const good = { axes: [AX, AY], prototypesL1: L1OK, distances: [{ id: 'd1', default: true }], thresholds: { B: { value: null, status: '未取值' }, delta_proto: { value: null, status: '未取值' }, delta_assign: { value: null, status: '未取值' } }, normalization: { form: 'u = (x - 0.5) / 0.5' } };
// 量纲行的取值逐字照抄 parameters.json #5／#6（好样本其余判据须全过，负控制才只命中本单那一条）
const paramRow = (p) => ({ index: p.paramIndex, id: p.id, range: [0, 1], rangeStatus: 'documented' });
const goodParams = [paramRow(AX), paramRow(AY)];
const idAxes = (o) => o.axes.map((a) => `${a.symbol}:${a.id}#${a.paramIndex}`).join('／');
const negatives = [
  { n: 'NC1 乱键名＋混填', fn: () => d1({ u: 0.5, avo: 0.5 }, CENTER), want: 'd1 的样本键名' },
  { n: 'NC2 少一轴', sample: () => ({ ...clone(good), axes: [AX] }), read: idAxes, want: '轴数不符' },
  { n: 'NC3 阈值名称少一项', sample: () => { const s = clone(good); s.thresholds = {}; return s; }, read: (o) => Object.keys(o.thresholds).join(',') || '（空）', want: '阈值缺失' },
  { n: 'NC4 原型 q 未取值且无 qStatus', sample: () => { const s = clone(good); s.prototypesL1 = L1OK.map((p) => ({ ...p, qStatus: undefined })); return s; }, read: () => 'qStatus 全缺（q 仍 null）', want: '既无取值也无「未取值」标记' },
];
const ncReadings = [];
for (const nc of negatives) {
  let caught = null;
  if (nc.fn) {
    try { nc.fn(); } catch (e) { caught = e.message; }
  } else {
    const bad = nc.sample ? nc.sample() : null;
    const r = inspectS3({ data: bad, params: goodParams });
    caught = r.fails.find((f) => f.includes(nc.want)) || null;
    notes.push(`　探针 ${nc.n}：${nc.read(nc.sample())} ⇒ 失败 ${r.fails.length} 条，首条「${r.fails[0] || '（无）'}」`);
  }
  ncReadings.push(`${nc.n} ⇒ ${caught ? `已红：${caught}` : '未报错(不合格)'}`);
  if (!caught) fails.push(`负控制失效：${nc.n} 未按该条判据报错（捕获到：${caught || '无'}）`);
}

console.log('[check-init-partial] 读数：');
for (const l of notes) console.log(`  · ${l}`);
console.log(`  · 负控制：${ncReadings.join(' ； ')}`);
console.log(`[check-init-partial] ${fails.length === 0 ? 'PASS' : 'FAIL'}｜轴 ${okAxes.length} 条／点键名两式 ${POINT_KEY_FORMS.map((f) => f.form).join('+')}：${fails.length === 0 ? '断言全过' : fails.join(' ｜ ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
