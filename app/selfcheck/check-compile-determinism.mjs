#!/usr/bin/env node
/**
 * app/selfcheck/check-compile-determinism.mjs —— 阶段 2 **单进程自检**(R-005)
 *
 * 覆盖(实现者自用;**不构成验收证据**):
 * - spec §2 **A–D**:数值级**逐位**一致(零容差)、产出级**指纹**一致、顺序稳定、差异逐项呈现;
 * - spec §2 **E**:抽取段不稳定项只登记 `conflict` / `abstain` —— **4:1 多数也必须判冲突**(红线);
 * - spec §3:计数口径 **32 ＝ 29(由档案推演) ＋ 3(框架常数)**;
 * - 裁定 L-27:T1/T2 未实现、缺口 G-008 标记在代码内可见。
 *
 * ★ 本文件里的**数值全是测试用的假数值**(用于制造「完全相同 / 差 1 个 ULP / 顺序颠倒 / 缺项」四种输入),
 *   **不是任何角色参数**,也不来自任何资产。
 *
 * 运行顺序(必须先构建):
 *   1) <node> <tsc.js> -p app/tsconfig.build.json
 *   2) <node> app/selfcheck/check-compile-determinism.mjs
 * 退出码:0 = 全部通过;1 = 有断言不通过;2 = 前置条件不满足(未构建)。
 */

import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);

let compareCompilations;
let fingerprintItems;
let renderComparison;
let canonicalize;
let adjudicateStability;
let countsAreConsistent;
let PRODUCTION_COUNT;
let DERIVED_FROM_ARCHIVE_COUNT;
let FRAMEWORK_CONSTANT_COUNT;
let PROTOTYPE_LIBRARY_GAP;
let UNIMPLEMENTED_THIS_ROUND;
let dispositionFor;
try {
  const compile = await import(new URL('core/compile/index.js', DIST).href);
  ({ compareCompilations, fingerprintItems, renderComparison } = compile);
  ({ canonicalize } = await import(new URL('core/compile/fingerprint.js', DIST).href));
  ({ adjudicateStability } = compile);
  ({ countsAreConsistent, PRODUCTION_COUNT, DERIVED_FROM_ARCHIVE_COUNT, FRAMEWORK_CONSTANT_COUNT } = compile);
  ({ PROTOTYPE_LIBRARY_GAP, UNIMPLEMENTED_THIS_ROUND, dispositionFor } = compile);
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 ${fileURLToPath(DIST)}`);
  console.error(`[selfcheck] 原因:${error && error.message ? error.message : String(error)}`);
  console.error('[selfcheck] 请先构建:tsc -p app/tsconfig.build.json');
  process.exit(2);
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}

/** 造一次编译产出(指纹一次算好、随产出留档)。 */
function makeOutput(items) {
  return { items, fingerprint: fingerprintItems(items) };
}

// 测试用假数据(与任何角色参数无关):
const BASE_ITEMS = [
  { id: 'num.a', kind: 'number', value: 0.3, check: 'T5' },
  { id: 'num.b', kind: 'number', value: 1.25, check: 'T5' },
  { id: 'text.block1', kind: 'text', value: '文本块一', check: 'T3' },
  { id: 'evidence.set', kind: 'evidence', value: ['A|依据一', 'C|冲突一'], check: 'T3' },
];

// ---- A:同一产出两次 ⇒ 完全一致 ------------------------------------------------------
const outA1 = makeOutput(BASE_ITEMS);
const outA2 = makeOutput(BASE_ITEMS);
const same = compareCompilations(outA1, outA2);
check(
  'A · 同一产出两次 ⇒ 指纹/数值/顺序全一致、无差异项',
  same.identical && same.fingerprintEqual && same.numericBitwiseEqual && same.orderStable && same.diffs.length === 0,
  renderComparison(same).split('\n')[0],
);

// ---- 指纹:确定性(键顺序无关) -------------------------------------------------------
/** 把每个项的**键插入顺序**颠倒(数组顺序保持不变)。 */
function scrambleKeys(item) {
  const out = {};
  for (const [key, value] of Object.entries(item).reverse()) {
    out[key] = value;
  }
  return out;
}
check(
  '指纹 · 确定性:同一内容、不同键顺序 ⇒ 同一指纹',
  makeOutput(BASE_ITEMS.map(scrambleKeys)).fingerprint === outA1.fingerprint,
  `指纹 = ${outA1.fingerprint}`,
);

// ---- 负控制 1:差 1 个 ULP 必须被抓到(零容差) ---------------------------------------
const ulpItems = BASE_ITEMS.map((item) =>
  item.id === 'num.a' ? { ...item, value: 0.1 + 0.2 } : item,
);
const ulp = compareCompilations(outA1, makeOutput(ulpItems));
check(
  'B/负控制 · 数值差 1 个 ULP(0.3 vs 0.1+0.2)⇒ 判不通过、逐项呈现',
  !ulp.identical && !ulp.numericBitwiseEqual && !ulp.fingerprintEqual && ulp.diffs.length === 1,
  renderComparison(ulp).split('\n').slice(1).join(' / '),
);
check(
  'B · 差异项含 项名/两次取值/归属/处置',
  ulp.diffs[0].itemId === 'num.a' &&
    ulp.diffs[0].runA === '0.3' &&
    ulp.diffs[0].runB === '0.30000000000000004' &&
    ulp.diffs[0].check === 'T5' &&
    ulp.diffs[0].disposition === '挂起',
  JSON.stringify(ulp.diffs[0]),
);
check(
  '处置映射 · 按附录 §6 失败矩阵:T1/T2/T6 ⇒ 硬拒;T3/T4/T5/T7 ⇒ 挂起',
  dispositionFor('T1') === '硬拒' &&
    dispositionFor('T2') === '硬拒' &&
    dispositionFor('T6') === '硬拒' &&
    ['T3', 'T4', 'T5', 'T7'].every((id) => dispositionFor(id) === '挂起'),
  `T1=${dispositionFor('T1')} T3=${dispositionFor('T3')} T5=${dispositionFor('T5')}`,
);

// ---- 负控制 2:顺序颠倒(值相同)也必须抓到 -------------------------------------------
const reversed = makeOutput([...BASE_ITEMS].reverse());
const orderResult = compareCompilations(outA1, reversed);
check(
  'C/负控制 · 顺序颠倒 ⇒ 顺序不稳定即判不通过(即使值全同)',
  !orderResult.orderStable && !orderResult.identical && orderResult.numericBitwiseEqual,
  `指纹一致=${orderResult.fingerprintEqual} 顺序稳定=${orderResult.orderStable}`,
);

// ---- 负控制 3:缺项 ------------------------------------------------------------------
const missing = makeOutput(BASE_ITEMS.filter((item) => item.id !== 'text.block1'));
const missingResult = compareCompilations(outA1, missing);
check(
  'A/负控制 · 缺一个项 ⇒ 判不通过,且差异项标 missing',
  !missingResult.identical && missingResult.diffs.length === 1 && missingResult.diffs[0].kind === 'missing',
  JSON.stringify(missingResult.diffs[0]),
);

// ---- 负控制 4:文本块改动 ⇒ 指纹必变(敏感性) ---------------------------------------
const textChanged = makeOutput(
  BASE_ITEMS.map((item) => (item.id === 'text.block1' ? { ...item, value: '文本块一(改)' } : item)),
);
check(
  '指纹 · 敏感性:文本块改一个字 ⇒ 指纹不同',
  textChanged.fingerprint !== outA1.fingerprint,
  `${outA1.fingerprint} → ${textChanged.fingerprint}`,
);
check(
  '规范化 · 证据集合的顺序被当作内容(不排序)',
  (() => {
    const swapped = makeOutput(
      BASE_ITEMS.map((item) =>
        item.id === 'evidence.set' ? { ...item, value: ['C|冲突一', 'A|依据一'] } : item,
      ),
    );
    return swapped.fingerprint !== outA1.fingerprint;
  })(),
  '证据顺序变化 ⇒ 指纹变化',
);
check('规范化 · -0 与 0 不混同', canonicalize(-0) === '-0' && canonicalize(0) === '0', `-0 ⇒ ${canonicalize(-0)}`);

// ---- E:稳定性红线(不稳定只能登记冲突/弃权,不得取多数) -----------------------------
const runs = [
  { runId: 'r1', triples: [{ parameter: '参数甲', direction: '升', strength: '强' }, { parameter: '参数乙', direction: '升', strength: '弱' }] },
  { runId: 'r2', triples: [{ parameter: '参数甲', direction: '升', strength: '强' }, { parameter: '参数乙', direction: '升', strength: '弱' }] },
  { runId: 'r3', triples: [{ parameter: '参数甲', direction: '升', strength: '强' }, { parameter: '参数乙', direction: '升', strength: '弱' }] },
  { runId: 'r4', triples: [{ parameter: '参数甲', direction: '升', strength: '强' }, { parameter: '参数乙', direction: '升', strength: '弱' }] },
  { runId: 'r5', triples: [{ parameter: '参数甲', direction: '降', strength: '弱' }, { parameter: '参数乙', direction: '升', strength: '弱' }] },
];
const stability = adjudicateStability(runs);
const jia = stability.find((item) => item.parameter === '参数甲');
const yi = stability.find((item) => item.parameter === '参数乙');
check(
  'E/负控制 · 4:1 多数 ⇒ 判冲突(不得取多数)',
  jia !== undefined && jia.verdict === 'conflict' && jia.observed.length === 2,
  `参数甲 ⇒ ${jia?.verdict}(${jia?.observed.join(' vs ')})`,
);
check(
  'E · 全部运行一致 ⇒ stable',
  yi !== undefined && yi.verdict === 'stable' && yi.observed.length === 1,
  `参数乙 ⇒ ${yi?.verdict}`,
);
const abstain = adjudicateStability([
  { runId: 'a1', triples: [{ parameter: '参数丙', direction: '升', strength: '强' }] },
  { runId: 'a2', triples: [] },
]);
check(
  'E · 有运行缺席 ⇒ abstain(弃权)',
  abstain[0] !== undefined && abstain[0].verdict === 'abstain',
  `参数丙 ⇒ ${abstain[0]?.verdict}`,
);

// ---- 口径 32 / 29 -------------------------------------------------------------------
check(
  '口径 · 29(由档案推演) + 3(框架常数) = 32(总口径)',
  countsAreConsistent() &&
    DERIVED_FROM_ARCHIVE_COUNT === 29 &&
    FRAMEWORK_CONSTANT_COUNT === 3 &&
    PRODUCTION_COUNT === 32,
  `${DERIVED_FROM_ARCHIVE_COUNT} + ${FRAMEWORK_CONSTANT_COUNT} = ${PRODUCTION_COUNT}`,
);

// ---- L-27:T1/T2 未实现、G-008 标记在代码内可见 --------------------------------------
check(
  'L-27 · 代码内有 G-008 标记且标明未实现',
  PROTOTYPE_LIBRARY_GAP.gap === 'G-008' &&
    PROTOTYPE_LIBRARY_GAP.implemented === false &&
    PROTOTYPE_LIBRARY_GAP.reason.includes('原型预设值与距离函数文档未载'),
  PROTOTYPE_LIBRARY_GAP.reason,
);
const scopes = UNIMPLEMENTED_THIS_ROUND.map((entry) => entry.scope).join(' ');
check(
  'L-27 · 未实现登记表覆盖 T1/T2,且**不**再把 T3/T4/T6/T7 列为未实现(第二轮已落地)',
  scopes.includes('T1') && scopes.includes('T2') && !scopes.includes('T3 / T4 / T6 / T7'),
  `${UNIMPLEMENTED_THIS_ROUND.length} 条登记:${UNIMPLEMENTED_THIS_ROUND.map((entry) => entry.scope).join(' · ')}`,
);

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-compile-determinism] ${results.length - failed}/${results.length} 通过`);
process.exitCode = failed === 0 ? 0 : 1;
