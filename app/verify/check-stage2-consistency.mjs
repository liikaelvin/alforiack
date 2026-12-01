#!/usr/bin/env node
/**
 * app/verify/check-stage2-consistency.mjs
 * verifier 自写的**阶段 2 一致性独立验收**（单进程、不 spawn、不用测试运行器；R-005）。
 *
 * 判定对象（`team/spec-stage2.md` §2 判定 A–E 的可执行部分）：
 *  A 数值级逐位一致 + 产出级指纹一致
 *  B 浮点零容差（G-007）
 *  C 输出顺序稳定
 *  D 差异逐项呈现
 *  E 抽取段不稳定项只登记 conflict / abstain（无计票、无挑选）
 *  §3 计数口径 32 = 29 + 3
 *
 * ⚠️ 本脚本用的数值**全是 verifier 自造的测试假值**（含浮点边界），不是任何角色参数。
 * ⚠️ 真实「档案 → 证据 → 参数」编译链**不存在**（见 `scope.ts` 的 UNIMPLEMENTED_THIS_ROUND），
 *    因此本脚本判的是**已可执行的确定性部分**，不是端到端产出。
 *
 * 退出码：0 = 全部 PASS；1 = 有 FAIL。
 */

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);

const C = require(join(APP, 'dist', 'core', 'compile', 'index.js'));
const { fingerprintItems, compareCompilations, renderComparison, canonicalize, adjudicateStability,
        countsAreConsistent, PRODUCTION_COUNT, DERIVED_FROM_ARCHIVE_COUNT, FRAMEWORK_CONSTANT_COUNT,
        PROTOTYPE_LIBRARY_GAP, UNIMPLEMENTED_THIS_ROUND } = C;

const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

/** 造一份产出（确定性生成器：同一调用 ⇒ 同一内容）。 */
function makeItems() {
  return [
    { id: 'n.001', kind: 'number', value: 0.3, check: 'T5' },
    { id: 'n.002', kind: 'number', value: 0.1 + 0.2, check: 'T5' },
    { id: 'n.003', kind: 'number', value: -0, check: 'T5' },
    { id: 'n.004', kind: 'number', value: 1 / 3, check: 'T5' },
    { id: 'n.005', kind: 'number', value: 1e-7, check: 'T5' },
    { id: 'n.006', kind: 'number', value: Number.MAX_SAFE_INTEGER, check: 'T5' },
    { id: 't.001', kind: 'text', value: '文本块一', check: 'T3' },
    { id: 'e.001', kind: 'evidence', value: ['A|依据一', 'C|冲突一'], check: 'T3' },
  ];
}
const makeOut = (items) => ({ items, fingerprint: fingerprintItems(items) });

console.log('==== A · 同一份产出两次（两次编译）====');
const out1 = makeOut(makeItems());
const out2 = makeOut(makeItems());
const same = compareCompilations(out1, out2);
console.log(renderComparison(same));
report('A 两次编译完全一致', same.identical, `总判据=${same.identical}`);
report('A 产出级指纹一致', same.fingerprintEqual && out1.fingerprint === out2.fingerprint, `${out1.fingerprint}`);
report('A/B 数值级逐位一致（零容差）', same.numericBitwiseEqual, `numericBitwiseEqual=${same.numericBitwiseEqual}`);
report('C 输出顺序稳定', same.orderStable, `orderStable=${same.orderStable}`);
report('D 无差异项时不产生噪声', same.diffs.length === 0, `diffs=${same.diffs.length}`);

console.log('==== B · 浮点边界：逐位口径与 -0 / NaN / Infinity ====');
report('B 0.1+0.2 ≠ 0.3（Decimal 表示不同）', canonicalize(0.1 + 0.2) !== canonicalize(0.3), `${canonicalize(0.1 + 0.2)} vs ${canonicalize(0.3)}`);
report('B -0 与 0 不混同', canonicalize(-0) === '-0' && canonicalize(0) === '0', `${canonicalize(-0)} / ${canonicalize(0)}`);
report('B NaN / Infinity 有显式十进制形式（不落成 null）', canonicalize(NaN) === 'NaN' && canonicalize(Infinity) === 'Infinity' && canonicalize(-Infinity) === '-Infinity', `${canonicalize(NaN)} / ${canonicalize(Infinity)} / ${canonicalize(-Infinity)}`);
report('B 1/3 的十进制表示可复现', canonicalize(1 / 3) === canonicalize((1 / 3)), `${canonicalize(1 / 3)}`);

console.log('==== 负控制 1 · 指纹有效性（改一个产出数值 ⇒ 指纹必须变）====');
const mutated = makeItems().map((it) => (it.id === 'n.005' ? { ...it, value: 1e-7 + Number.EPSILON } : it));
const outMut = makeOut(mutated);
const mutRes = compareCompilations(out1, outMut);
console.log(renderComparison(mutRes));
report('负控制1 指纹必须变化', outMut.fingerprint !== out1.fingerprint, `${out1.fingerprint} → ${outMut.fingerprint}`);
report('负控制1 比较必须报不通过且定位到该项', !mutRes.identical && mutRes.diffs.length === 1 && mutRes.diffs[0].itemId === 'n.005', JSON.stringify(mutRes.diffs[0]));
report('指纹有效性结论', outMut.fingerprint !== out1.fingerprint, '指纹敏感 ⇒ 判定有效（若不变则指纹判为无效）');

console.log('==== 负控制 2 · 顺序敏感性（打乱产出顺序 ⇒ 必须报不通过）====');
const shuffled = [...makeItems()].reverse();
const outShuf = makeOut(shuffled);
const shufRes = compareCompilations(out1, outShuf);
console.log(renderComparison(shufRes));
report('负控制2 打乱顺序必须报不通过', !shufRes.identical, `identical=${shufRes.identical}`);
report('负控制2 顺序稳定判据必须为 false', shufRes.orderStable === false, `orderStable=${shufRes.orderStable}`);
report('顺序敏感性结论', !shufRes.identical && shufRes.orderStable === false, '比较把顺序算进去了 ⇒ 判定有效（若仍通过则该比较判为无效）');

console.log('==== 负控制 3 · 键插入顺序不得影响指纹（确定性）====');
const scramble = (it) => { const o = {}; for (const [k, v] of Object.entries(it).reverse()) o[k] = v; return o; };
const outScr = makeOut(makeItems().map(scramble));
report('负控制3 键顺序不同 ⇒ 指纹相同', outScr.fingerprint === out1.fingerprint, `${outScr.fingerprint}`);

console.log('==== E · 抽取段稳定性红线 ====');
const runs41 = [
  ...Array.from({ length: 4 }, (_, i) => ({ runId: `r${i + 1}`, triples: [{ parameter: '参数甲', direction: '升', strength: '强' }] })),
  { runId: 'r5', triples: [{ parameter: '参数甲', direction: '降', strength: '弱' }] },
];
const v41 = adjudicateStability(runs41).find((x) => x.parameter === '参数甲');
report('E 4:1 多数 ⇒ conflict（不得取多数）', v41 !== undefined && v41.verdict === 'conflict' && v41.observed.length === 2, `verdict=${v41?.verdict} observed=${JSON.stringify(v41?.observed)}`);
const runs14 = [
  { runId: 'r1', triples: [{ parameter: '参数甲', direction: '升', strength: '强' }] },
  ...Array.from({ length: 4 }, (_, i) => ({ runId: `r${i + 2}`, triples: [{ parameter: '参数甲', direction: '降', strength: '弱' }] })),
];
const v14 = adjudicateStability(runs14).find((x) => x.parameter === '参数甲');
report('E 1:4 多数（反向）⇒ 同样判 conflict（计票无关）', v14 !== undefined && v14.verdict === 'conflict' && JSON.stringify(v14.observed) === JSON.stringify(v41?.observed), `verdict=${v14?.verdict}`);
const vAll = adjudicateStability([{ runId: 'a', triples: [{ parameter: '甲', direction: '升', strength: '强' }] }, { runId: 'b', triples: [{ parameter: '甲', direction: '升', strength: '强' }] }]);
report('E 全部一致 ⇒ stable', vAll[0].verdict === 'stable' && vAll[0].observed.length === 1, `verdict=${vAll[0].verdict}`);
const vAbs = adjudicateStability([{ runId: 'a', triples: [{ parameter: '甲', direction: '升', strength: '强' }] }, { runId: 'b', triples: [] }]);
report('E 有一次缺席 ⇒ abstain', vAbs[0].verdict === 'abstain', `verdict=${vAbs[0].verdict}`);
report('E 冲突时保留全部观测值（不隐藏少数派）', JSON.stringify(v41?.observed) === JSON.stringify(['升|强', '降|弱']), JSON.stringify(v41?.observed));

console.log('==== §3 · 计数口径 ====');
report('口径 29 + 3 = 32 且自洽', countsAreConsistent() && DERIVED_FROM_ARCHIVE_COUNT === 29 && FRAMEWORK_CONSTANT_COUNT === 3 && PRODUCTION_COUNT === 32, `${DERIVED_FROM_ARCHIVE_COUNT} + ${FRAMEWORK_CONSTANT_COUNT} = ${PRODUCTION_COUNT}`);

console.log('==== L-27 · 未实现登记 ====');
report('G-008 标记可见且标明未实现', PROTOTYPE_LIBRARY_GAP.gap === 'G-008' && PROTOTYPE_LIBRARY_GAP.implemented === false, PROTOTYPE_LIBRARY_GAP.reason);
const scopes = UNIMPLEMENTED_THIS_ROUND.map((e) => e.scope).join(' ');
// 仪器更新（第二轮）：T3/T4/T6/T7 已落地，登记表不再登记「判定式未载」；现应仍登记 T1/T2（G-008）。
report('未实现登记仍覆盖 T1/T2（G-008）', ['T1', 'T2'].every((n) => scopes.includes(n)), `${UNIMPLEMENTED_THIS_ROUND.length} 条`);
console.log('未实现登记逐条:');
for (const e of UNIMPLEMENTED_THIS_ROUND) console.log(`  - ${e.scope} :: ${e.reason}`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(',')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
