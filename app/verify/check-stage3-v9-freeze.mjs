#!/usr/bin/env node
/**
 * app/verify/check-stage3-v9-freeze.mjs —— 批次第 9 版 **freeze 部分**针对性复核
 * 单进程、不 spawn、不用测试运行器（R-005）。只核形式与约束。
 *
 * 方法（Lead 认可的形态）：**逐触发单独构造输入并断言标签** —— 不靠「读代码看着在」。
 *   变体 V-T3：坏 quote ⇒ 期望 reasons 含 T3
 *   变体 V-T4：标准样本天然命中 T4-b ⇒ 期望含 T4
 *   变体 V-T5：把 A 类 quote 作为独立一行塞进注入侧区块 ⇒ 期望含 T5
 *   变体 V-T7：追加 `resolution: deferred` 的 C 类 ⇒ 期望含 T7
 * 并断言 **T1/T2 未执行** 这一条在**全部变体**中恒在（含基线）。
 *
 * R9/L-57：先断言解析条数。
 * 退出码：0 = 全 PASS；1 = 有 FAIL。
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const DATA = join(APP, 'data');
const OUT = join(APP, 'verify', 'out');
const require = createRequire(import.meta.url);

const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

const compileInputs = require(join(APP, 'dist', 'adapters', 'compile-inputs.js'));
const chain = require(join(APP, 'dist', 'core', 'compile', 'chain.js'));

// ── R9/L-57 护栏（解析条数）──────────────
const registry = compileInputs.readParametersFile(join(DATA, 'parameters.json'));
const extraction = compileInputs.readExtractionFile(join(DATA, 'extraction.standard-sample.json'));
const baseArchive = compileInputs.readArchiveJsonFile(join(DATA, 'archive-d1-standardized.converted.json'));
if (registry.length === 0 || extraction.entries.length === 0) {
  console.log(`INVALID  批次9 freeze 复核 — 解析出 0 条（清单 ${registry.length} / 条目 ${extraction.entries.length}）⇒ 该轮判定为【无效】(L-57/R9)`);
  process.exit(1);
}
console.log(`GUARD    清单 ${registry.length} 条（单位：项）／抽取条目 ${extraction.entries.length} 条（单位：条）⇒ 该轮有效`);

const clone = (v) => JSON.parse(JSON.stringify(v));
const run = (mut) => chain.compileChain({
  archive: mut.archive ?? baseArchive,
  extraction: mut.extraction ?? extraction,
  registry,
  independentSetCount: 32,
});
const has = (reasons, re) => reasons.some((r) => re.test(r));

// ── 变量体构造 ───────────────────────────────
const supports = extraction.entries.filter((x) => x.kind === 'support');
const quote = supports[0].quote;
const firstSupportId = supports[0].evidence_id;

// V-T3：坏 quote
const e3 = clone(extraction);
e3.entries = e3.entries.map((x) => (x.kind === 'support' && x.evidence_id === firstSupportId ? { ...x, quote: '这一句在档案里根本不存在' } : x));
// V-T5：把 quote 作为独立一行放进 notice_whitelist（⇒ 进入产出侧「抓取白名单」文本块）
const a5 = clone(baseArchive);
const wl = Array.isArray(a5.blocks.notice_whitelist) ? a5.blocks.notice_whitelist : [];
a5.blocks.notice_whitelist = [...wl, quote];
// V-T7：追加 deferred 的 C 类（引用两条已存在的 A 类 id）
const e7 = clone(extraction);
e7.entries = [...e7.entries, {
  conflict_id: 'cf-v9-deferred', kind: 'conflict', parameter: supports[0].parameter,
  evidence_refs: [supportIdA(), supportIdB()], pattern: 'contradictory_direction', resolution: 'deferred',
}];
function supportIdA() { return supports[0].evidence_id; }
function supportIdB() { return (supports[1] ?? supports[0]).evidence_id; }

const VARIANTS = [
  ['基线（标准样本）', run({})],
  ['V-T3（坏 quote）', run({ extraction: e3 })],
  ['V-T5（quote 进注入侧区块）', run({ archive: a5 })],
  ['V-T7（deferred 冲突）', run({ extraction: e7 })],
];

console.log('==== 各变体的 freeze 读数 ====');
for (const [name, out] of VARIANTS) {
  const f = out.freeze ?? { status: '(缺 freeze 字段)', reasons: [] };
  console.log(`  ${name}: status=${f.status}；reasons(${f.reasons.length} 条，单位：条)=`);
  for (const r of f.reasons) console.log(`      · ${r}`);
}
writeFileSync(join(OUT, 'v9-freeze-variants.json'), JSON.stringify(
  Object.fromEntries(VARIANTS.map(([n, o]) => [n, o.freeze])), null, 2));

// ── 第 1 项：T1/T2 未执行那一条恒在 ─────────────────
const T12 = /T1\/T2|T1／T2/;
const t12Always = VARIANTS.every(([, o]) => has(o.freeze?.reasons ?? [], T12));
report('1 freezeReasons 含「T1／T2 未执行」（依据附录 §6）', t12Always,
  `4 个变体中含该条的 = ${VARIANTS.filter(([, o]) => has(o.freeze?.reasons ?? [], T12)).length}/4`);
const t12Detail = VARIANTS[0][1].freeze.reasons.find((r) => T12.test(r)) ?? '(缺)';
report('1 该条内容含未执行依据（G-008／未执行）', /未执行/.test(t12Detail) && /G-008/.test(t12Detail), `逐字：${t12Detail.slice(0, 110)}`);

// ── 第 3 项：四条既有触发各自单独命中（防「加一条、丢一条」）─────
const EXPECT = [
  ['T3', /^T3/, 'V-T3（坏 quote）'],
  ['T4', /^T4/, '基线（标准样本）'],
  ['T5', /^T5/, 'V-T5（quote 进注入侧区块）'],
  ['T7', /^T7/, 'V-T7（deferred 冲突）'],
];
for (const [label, re, variantName] of EXPECT) {
  const target = VARIANTS.find(([n]) => n === variantName);
  const reasons = target[1].freeze?.reasons ?? [];
  const hit = has(reasons, re);
  console.log(`      ${label} 触发：变体「${variantName}」的 reasons 中命中 = ${hit}；该变体 reasons = [${reasons.map((r) => r.split(':')[0]).join(', ')}]`);
  report(`3 既有触发 ${label} 仍会发生（逐触发构造输入验证）`, hit, hit ? `变体「${variantName}」命中 ${label}` : `未命中 ⇒ 疑似「丢一条」`);
}
// 反向核对：变体 V-T3 不应把 T4/T5/T7 弄丢（其他触发仍在）
const vT3Reasons = VARIANTS[1][1].freeze.reasons;
report('3 变体 V-T3 中 T4 仍在（新增不挤掉既有）', has(vT3Reasons, /^T4/), `reasons=[${vT3Reasons.map((r) => r.split(':')[0]).join(', ')}]`);

// ── 补充（Lead 裁定）：顺序稳定性 —— 同一输入两次，reasons 逐项相同 ──
// 理由：留档要能**逐字节比较**；若同输入两次 reasons 排列不同，两份留档就会不同，
//       一致性判据会被误判为失败。这是**验证动作**，不改产品代码。
console.log('==== 补充 · 顺序稳定性（同输入两次，reasons 逐项相同）====');
const STABILITY_MUTS = [
  ['基线', {}],
  ['V-T3（坏 quote）', { extraction: e3 }],
  ['V-T5（quote 进注入侧区块）', { archive: a5 }],
  ['V-T7（deferred 冲突）', { extraction: e7 }],
];
let unstable = 0;
for (const [name, mut] of STABILITY_MUTS) {
  const firstRun = run(mut).freeze.reasons;
  const secondRun = run(mut).freeze.reasons;
  const same = firstRun.length === secondRun.length && firstRun.every((x, i) => x === secondRun[i]);
  if (!same) unstable += 1;
  console.log(`      顺序稳定性 · ${name}：条数 ${firstRun.length} vs ${secondRun.length}（单位：条）；逐项相同 = ${same}`);
}
report('补充 · 顺序稳定性：同一输入两次 reasons 逐项相同', unstable === 0,
  `${STABILITY_MUTS.length} 个变体中不稳定的 = ${unstable} 个${unstable === 0 ? '' : ' ⇒ 须立即上报（顺序不稳定会让逐字节一致性判据误判）'}`);

// ── 第 2 项：留档字段（CLI 行与留档的同步由 shell 侧对比，这里核产出内自洽）──
const base = VARIANTS[0][1];
report('2 产出带 freeze 字段且 status 与 reasons 自洽',
  base.freeze?.status === (base.freeze.reasons.length === 0 ? '已过校验' : '未过校验的冻结'),
  `status=${base.freeze?.status}；reasons=${base.freeze?.reasons.length} 条`);
report('2 产出带 integerSemantics（批次8 项未回退）', base.integerSemantics?.id === 'delayed-rounding', `id=${base.integerSemantics?.id}`);

// ── 负控制（沿用两项）─────────────────────────
const badArchive = clone(baseArchive);
badArchive.blocks.trait = `${String(badArchive.blocks.trait ?? '')}\n依恋焦虑 = 0.7`;
const badCheck = chain.validateArchive(badArchive);
report('负控制1 trait 写「依恋焦虑 = 0.7」⇒ 档案 FAIL', badCheck.status === 'fail', `status=${badCheck.status}`);
const norm = chain.normalizeEvidence(extraction.entries);
const v5out = VARIANTS.find(([n]) => n.startsWith('V-T5'))[1];
const t5 = chain.checkT5(v5out.textBlocks, norm, registry);
report('负控制2 quote 进注入侧 ⇒ T5 FAIL', t5.status === 'fail', `T5=${t5.status}；候选命中 ${t5.hits.length} 处`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
