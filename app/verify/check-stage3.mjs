#!/usr/bin/env node
/**
 * app/verify/check-stage3.mjs —— 阶段 3 独立验收的机械部分（items 3–8）
 * 单进程、不 spawn、不用测试运行器（R-005）。只核形式与约束；不评价数值是否合理。
 *
 * R9/L-57 自我遵守：本脚本**先断言解析条数**，条数不符即把该轮判定为**无效**（不是 PASS）。
 *
 * 退出码：0 = 全部 PASS；1 = 有 FAIL/无效。
 */

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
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

// ── R9 护栏：解析条数断言（L-57）────────────────────────────────────────
const invalidRounds = [];
function assertParseCount(round, actual, expected) {
  // 负控制样本是**故意**触发无效的演示，不计入「本轮 INVALID 轮次」，以免污染退出码
  const isDemo = /负控制/.test(round);
  if (actual === 0) { if (!isDemo) invalidRounds.push(`${round}:解析出 0 条`); console.log(`INVALID  ${round} — 解析出 0 条 ⇒ 该轮判定为【无效】(L-57)${isDemo ? '（负控制演示，不计入退出码）' : ''}`); return false; }
  if (expected !== undefined && actual !== expected) { if (!isDemo) invalidRounds.push(`${round}:条数 ${actual}≠预期 ${expected}`); console.log(`INVALID  ${round} — 条数 ${actual} ≠ 预期 ${expected} ⇒ 该轮判定为【无效】(L-57)`); return false; }
  console.log(`GUARD    ${round} — 解析条数 = ${actual}（单位：条）⇒ 该轮有效`);
  return true;
}

const approved = require(join(APP, 'dist', 'adapters', 'approved-values.js'));
const compileInputs = require(join(APP, 'dist', 'adapters', 'compile-inputs.js'));
const chain = require(join(APP, 'dist', 'core', 'compile', 'chain.js'));
const numeric = require(join(APP, 'dist', 'core', 'index.js'));
const rounding = require(join(APP, 'dist', 'core', 'numeric', 'rounding.js'));
const distance = require(join(APP, 'dist', 'core', 'numeric', 'distance.js'));

// ───────────────────────── 3 · R8 来源标注可机检 ─────────────────────────
console.log('==== 3 · R8:22 项数值的来源标注 + 不推项留空 + 读入即抛错 ====');
const AV_PATH = join(DATA, 'approved-values-stage3.json');
const avFile = approved.readApprovedValues(AV_PATH);
if (!assertParseCount('已批准数值文件', avFile.values.length, approved.EXPECTED_APPROVED_COUNT)) {
  report('3 已批准数值 22 条', false, '解析条数不符 ⇒ 无效');
} else {
  const findings = approved.validateProvenance(avFile);
  const tiers = approved.countByTier(avFile.values);
  console.log(`      条数(单位:条)=${avFile.values.length}；档位分布=${JSON.stringify(tiers)}（单位：条）`);
  console.log(`      来源标注不合格项=${findings.length}：${findings.join(' | ') || '无'}`);
  report('3 每值带 tier(②/③)+approvalDate+approvalRef（且 proposal/proposalSection 非空）', findings.length === 0, `不合格 ${findings.length} 条`);
  report('3 档位分布 = ②8 / ③14（L-51）', tiers['②'] === 8 && tiers['③'] === 14, JSON.stringify(tiers));
  const np = avFile.notProposed;
  console.log(`      不推项(单位:条)=${np.length}：${np.map((n) => `${n.id}(${n.name}) value=${JSON.stringify(n.value)}`).join(' | ')}`);
  const bias = np.find((n) => n.id === 'appr.bias_w');
  report('3 「不推」的 appr.bias_w 36 元一处未填 value=null', np.length === 1 && bias !== undefined && bias.value === null, `不推项 ${np.length} 条；bias 的 value=${bias ? JSON.stringify(bias.value) : 'n/a'}`);
}

// 负控制：不推项被填值 ⇒ 读入即抛错（不是警告）
console.log('---- 负控制 3 · 不推项被填值 ⇒ 必须抛错 ----');
const poisoned = JSON.parse(readFileSync(AV_PATH, 'utf8'));
if (Array.isArray(poisoned.notProposed) && poisoned.notProposed.length > 0) {
  poisoned.notProposed[0].value = 0.42;
  const poisonedPath = join(OUT, 'approved-values.poisoned.json');
  writeFileSync(poisonedPath, JSON.stringify(poisoned, null, 2));
  let threw = false; let message = '';
  try { approved.readApprovedValues(poisonedPath); } catch (error) { threw = true; message = error.message; }
  console.log(`      ${threw ? 'PASS' : 'FAIL'}  填值后读取 ⇒ ${threw ? '抛错' : '未抛错'}：${message.slice(0, 120)}`);
  report('3负控制 不推项被填值 ⇒ 读入即抛错', threw, threw ? '抛错（非警告）' : '未抛错 ⇒ 该检查无效');
} else {
  report('3负控制 不推项被填值 ⇒ 读入即抛错', false, '未找到 notProposed 条目，无法构造负控制');
}

// ───────────────────────── 4 · R9 解析条数护栏 ─────────────────────────
console.log('==== 4 · R9/L-57:解析类脚本须先断言条数 ====');
// 4a 实现侧：0 条必须抛错
const emptyPath = join(OUT, 'approved-values.empty.json');
writeFileSync(emptyPath, JSON.stringify({ values: [], notProposed: [] }, null, 2));
let threwEmpty = false; let emptyMsg = '';
try { approved.readApprovedValues(emptyPath); } catch (error) { threwEmpty = true; emptyMsg = error.message; }
console.log(`      实现侧 readApprovedValues(空 values) ⇒ ${threwEmpty ? '抛错' : '未抛错'}：${emptyMsg.slice(0, 140)}`);
report('4 实现侧：0 条即抛错', threwEmpty, threwEmpty ? '抛错（非静默通过）' : '未抛错 ⇒ 无效');
// 4b 本脚本护栏自证：拿「0 条」样本走一遍护栏 ⇒ 该轮必须无效
const guardPassed = assertParseCount('负控制样本(0 条)', 0, 22);
report('4负控制 「解析出 0 条」的样本被判定为无效', guardPassed === false, `护栏返回 ${guardPassed}（false ＝ 判为无效）`);
// 4c verifier 自己的解析类脚本审计
const mine = readdirSync(HERE).filter((f) => f.endsWith('.mjs'));
const withGuard = []; const withoutGuard = [];
for (const f of mine) {
  const src = readFileSync(join(HERE, f), 'utf8');
  const hasGuard = /assertParseCount|条数\s*===?\s*0|length === 0\)\s*\{\s*throw|EXPECTED_|expectedCount|L-57/.test(src);
  (hasGuard ? withGuard : withoutGuard).push(f);
}
console.log(`      verifier 自己的解析类脚本（单位：个）= ${mine.length}`);
console.log(`      有「条数>0/等于预期」护栏的 = ${withGuard.length}：${withGuard.join(', ') || '（无）'}`);
console.log(`      没有护栏的 = ${withoutGuard.length}：${withoutGuard.join(', ') || '（无）'}`);
// 按 Lead 裁定：L-57 只管「解析/扫描 ＋ 逐条校验」型（A 类 15 个）；
// A3（常量转录，5 个）与 B（非该类，7 个）**裁定豁免**，不因缺护栏判 FAIL。
const A_CLASS = [
  'check-expert-methods.mjs', 'check-values-proposal-r3.mjs', 'check-values-proposal-r2.mjs',
  'check-values-proposal-r2-incr.mjs', 'check-stage2-r2.mjs', 'check-stage1-abd.mjs', 'check-stage3.mjs',
  'check-static.mjs', 'check-b5-b6.mjs', 'check-stage1-r5.mjs', 'check-stage1-r6.mjs',
  'check-stage2-no-invented-values.mjs', 'check-stage2-r2-no-synthesis.mjs', 'parse-guard.mjs', 'apply-parse-guards.mjs',
];
const aMissing = A_CLASS.filter((f) => !withGuard.includes(f));
console.log(`      A 类（须有护栏，含护栏库与 codemod 工具）＝ ${A_CLASS.length} 个；缺护栏的 ＝ ${aMissing.length}`);
console.log(`      裁定豁免：A3 常量转录型 5 个 ＋ B 非该类 7 个（理由见 app/reports/parse-guard-backlog.md §1.3／§1.4）`);
report('4 A 类脚本（须有护栏者）全部带条数护栏', aMissing.length === 0, aMissing.length === 0 ? `A 类 ${A_CLASS.length}/${A_CLASS.length} 已带护栏` : `缺：${aMissing.join(', ')}`);

// ───────────────────────── 5 · §2.7① 判据精确化 ─────────────────────────
console.log('==== 5 · §2.7①:「名称 = 数字」判据 ====');
console.log(`      FREE_TEXT_NUMERIC_PROXY_LEGACY 存在 = ${typeof chain.FREE_TEXT_NUMERIC_PROXY_LEGACY === 'string'}`);
console.log(`      PARAM_VALUE_RULE = ${chain.PARAM_VALUE_RULE.slice(0, 80)}…`);
console.log(`      PARAM_VALUE_PATTERN = ${chain.PARAM_VALUE_PATTERN}`);
const sampleProbe = '依恋焦虑 = 0.7';
console.log(`      对「${sampleProbe}」命中 = ${JSON.stringify(chain.PARAM_VALUE_PATTERN.exec(sampleProbe)?.[0] ?? null)}`);
report('5 旧代理判据痕迹保留（FREE_TEXT_NUMERIC_PROXY_LEGACY）', typeof chain.FREE_TEXT_NUMERIC_PROXY_LEGACY === 'string' && chain.FREE_TEXT_NUMERIC_PROXY_LEGACY.length > 0, '痕迹在（注释写明「不得删此痕迹」）');
report('5 现行判据＝「名称 = 数字」', chain.PARAM_VALUE_PATTERN.test(sampleProbe) === true, `命中「${chain.PARAM_VALUE_PATTERN.exec(sampleProbe)?.[0]}」`);
// 负控制：往 trait 写「依恋焦虑 = 0.7」⇒ 档案校验必须 FAIL
const baseArchive = compileInputs.readArchiveJsonFile(join(DATA, 'archive-d1-standardized.converted.json'));
const badArchive = JSON.parse(JSON.stringify(baseArchive));
badArchive.blocks.trait = `${String(badArchive.blocks.trait ?? '')}\n依恋焦虑 = 0.7`;
const badCheck = chain.validateArchive(badArchive);
const badHit = badCheck.findings.some((f) => f.includes('参数取值写法'));
console.log(`      负控制：档案校验 status=${badCheck.status}；findings=${badCheck.findings.join(' | ').slice(0, 160)}`);
report('5负控制 trait 写「依恋焦虑 = 0.7」⇒ 档案校验 FAIL', badCheck.status === 'fail' && badHit, `status=${badCheck.status}`);

// ───────────────────────── 6 · T5（§2.8 / L-62 新签名）─────────────────────────
console.log('==== 6 · T5(L-62):产出侧三块注入文本 + 反事实检验 ====');
console.log(`      T5_RULE = ${chain.T5_RULE.slice(0, 220)}`);
console.log(`      INJECTION_UNIT_NOTE = ${chain.INJECTION_UNIT_NOTE.slice(0, 120)}`);
console.log(`      T5_COUNTERFACTUAL_SCOPE = ${chain.T5_COUNTERFACTUAL_SCOPE.slice(0, 120)}`);
report('6 单位口径已标注（INJECTION_UNIT_NOTE 含「推断」留痕）', typeof chain.INJECTION_UNIT_NOTE === 'string' && /推断/.test(chain.INJECTION_UNIT_NOTE), '含「原文未界定粒度 ⇒ 标推断」');
report('6 反事实范围与已知限制已标注', typeof chain.T5_COUNTERFACTUAL_SCOPE === 'string' && /已知限制|待数值合成规则/.test(chain.T5_COUNTERFACTUAL_SCOPE), '含范围 + 已知限制');
report('6 已作废常量 INJECTION_LIST_SCOPE 已删除（无兼容垫片）', chain.INJECTION_LIST_SCOPE === undefined, `chain.INJECTION_LIST_SCOPE = ${String(chain.INJECTION_LIST_SCOPE)}`);
// 负控制：把某条 A 类 quote 放进**产出侧注入文本**（整块／逐项相等）⇒ T5 必须 FAIL
const extraction = compileInputs.readExtractionFile(join(DATA, 'extraction.standard-sample.json'));
const registry29 = compileInputs.readParametersFile(join(DATA, 'parameters.json'));
if (!assertParseCount('标准样本抽取留档', extraction.entries.length, undefined)) {
  report('6负控制 A 类 quote 进入注入侧 ⇒ T5 FAIL', false, '抽取留档解析 0 条 ⇒ 无效');
} else {
  assertParseCount('29 项清单', registry29.length, 29);
  const norm = chain.normalizeEvidence(extraction.entries);
  const firstSupport = norm.find((x) => x.entry.kind === 'support');
  const quote = firstSupport.entry.quote;
  const baseOut = chain.compileChain({ archive: baseArchive, extraction, registry: registry29, independentSetCount: 32 });
  const t5Clean = chain.checkT5(baseOut.textBlocks, norm, registry29);
  console.log(`      正样本：T5=${t5Clean.status}（${t5Clean.detail}）`);
  // 把该 quote 作为独立一行塞进第 1 块注入文本（比对单位＝整块／逐项相等）
  const poisonedBlocks = baseOut.textBlocks.map((b, i) => (i === 0 ? { id: b.id, text: `${b.text}\n${quote}` } : b));
  const t5 = chain.checkT5(poisonedBlocks, norm, registry29);
  console.log(`      负控制：把 quote「${quote}」放进注入文本块「${poisonedBlocks[0].id}」⇒ T5=${t5.status}；候选命中=${t5.hits.length} 处，越界=${t5.hits.filter((h) => h.verdict === '越界').length} 处`);
  for (const f of t5.findings.slice(0, 3)) console.log(`        · ${f}`);
  report('6负控制 A 类 quote 进入注入侧 ⇒ T5 FAIL', t5.status === 'fail' && t5.hits.some((h) => h.verdict === '越界'), `T5=${t5.status}`);
  // 子串不命中（L-62:整块／逐项相等,不取子串）
  const subBlocks = baseOut.textBlocks.map((b, i) => (i === 0 ? { id: b.id, text: `${b.text}\n前缀${quote}后缀` } : b));
  const t5Sub = chain.checkT5(subBlocks, norm, registry29);
  report('6 子串形态**不**判命中（整块／逐项相等）', t5Sub.hits.length === 0, `子串版候选命中 ${t5Sub.hits.length} 处`);
}

// ───────────────────────── 7 · L-55 惯例落地 ─────────────────────────
console.log('==== 7 · L-55:延迟舍入 / 1e-9 判据 / 距离默认 ====');
console.log(`      INTEGER_SEMANTICS=${rounding.INTEGER_SEMANTICS}；NOTE=${rounding.INTEGER_SEMANTICS_NOTE}`);
const scale = 1000n;
const vals = [0.0004, 0.0004, 0.0004];
const delayed = rounding.delayedSum(vals, scale).quantized;
const immediate = rounding.immediateSum(vals, scale);
console.log(`      延迟舍入=${delayed}；即时舍入=${immediate} ⇒ 可区分=${delayed !== immediate}`);
report('7 整数语义已声明（delayed-rounding + 说明）', rounding.INTEGER_SEMANTICS === 'delayed-rounding' && typeof rounding.INTEGER_SEMANTICS_NOTE === 'string', `${rounding.INTEGER_SEMANTICS}`);
report('7 延迟与即时两种语义可区分', delayed !== immediate, `延迟 ${delayed} vs 即时 ${immediate}`);
report('7 相对偏差度量函数存在（覆盖范围内最大相对偏差）', typeof rounding.maxRelativeDeviation === 'function', `maxRelativeDeviation([0.1],[0.1])=${rounding.maxRelativeDeviation([0.1], [0.1])}`);
// 距离：同变换硬要求
const fit = distance.fitStandardizer([[1, 2], [3, 4]]);
const dSelf = fit.status === 'resolved' ? distance.sameTransformDistance([1, 2], [1, 2], [[1, 2], [3, 4]]) : null;
console.log(`      距离唯一入口 sameTransformDistance：样本与自身距离 = ${dSelf?.status === 'resolved' ? dSelf.value.distance : 'n/a'}`);
report('7 距离默认欧氏＋z-score、且「原型与样本同变换」为结构硬要求', typeof distance.sameTransformDistance === 'function' && typeof distance.euclidean === 'function' && dSelf !== null && dSelf.status === 'resolved' && dSelf.value.distance === 0, '唯一入口在样本上拟合、同一次变换两者');

// ───────────────────────── 8 · G-019/20/21 挂起项 ─────────────────────────
console.log('==== 8 · 挂起项 G-019/20/21 ====');
const suspended = numeric.SUSPENDED_WITH_TRIGGERS;
const gaps = suspended.map((s) => s.gap);
console.log(`      SUSPENDED_WITH_TRIGGERS 条数(单位:条)=${suspended.length}：${gaps.join(', ')}`);
for (const s of suspended) console.log(`        ${s.gap} ← ${s.id}；state=${s.state.slice(0, 40)}…；trigger=${s.trigger.slice(0, 40)}…`);
report('8 G-019/G-020/G-021 三条挂起项俱在（含 trigger）', ['G-019', 'G-020', 'G-021'].every((g) => gaps.includes(g)) && suspended.every((s) => typeof s.trigger === 'string' && s.trigger !== ''), `${suspended.length} 条`);
const numericFields = [];
for (const s of suspended) for (const [k, v] of Object.entries(s)) if (typeof v === 'number') numericFields.push(`${s.gap}.${k}=${v}`);
report('8 三处挂起项未被注入任何数值', numericFields.length === 0, numericFields.length === 0 ? '0 个数值字段' : numericFields.join(', '));

// ───────────────────────── 汇总 ─────────────────────────
console.log(`[summary] INVALID 轮次 = ${invalidRounds.length === 0 ? '无' : invalidRounds.join(' | ')}`);
console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 && invalidRounds.length === 0 ? 0 : 1;
