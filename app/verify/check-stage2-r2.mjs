#!/usr/bin/env node
/**
 * app/verify/check-stage2-r2.mjs
 * 阶段 2 第二轮 · verifier 自写的**独立判定**（单进程、不 spawn、不用测试运行器；R-005）
 *
 * 独立性声明：本脚本
 *  - **自己算 SHA-256**（node:crypto，不用 PowerShell Get-FileHash）；
 *  - **自己实现 T3 / T6 / T7 的判定式**（直接读 `app/data/*.json` 原文，不读实现者的判定结论）；
 *  - 只把实现者的产出当作**被检验对象**，并在末尾做「我的判定 vs 留档判定」的对照。
 *
 * 边界（L-33）：逐位一致**只适用于 AI 之后的本地程序部分**；本脚本不判 AI 段稳定性（G-010）。
 *
 * 退出码：0 = 全部与预期一致；1 = 有 FAIL。
 */

import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);

const DATA = join(APP, 'data');
const OUT = join(APP, 'verify', 'out');
const { compileChain, PRODUCTION_COUNT, EXTRACTOR_STABILITY_GAP } = require(join(APP, 'dist', 'core', 'compile', 'index.js'));

const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex').toUpperCase();

// ─────────────────── 读原始输入（判定式的唯一事实来源）───────────────────
const rawArchive = JSON.parse(readFileSync(join(DATA, 'archive.sample.json'), 'utf8'));
const rawExtraction = JSON.parse(readFileSync(join(DATA, 'extraction.sample-recorded.json'), 'utf8'));
const rawRegistry = JSON.parse(readFileSync(join(DATA, 'parameters.json'), 'utf8'));
const blocks = rawArchive.blocks;
const entries = rawExtraction.entries;

// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (entries.length === 0) { console.log('INVALID  check-stage2-r2:抽取留档条目 — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
const specs = rawRegistry.parameters;
const registryIds = new Set(specs.map((s) => s.id));

console.log(`[输入] 清单 ${specs.length} 项；证据条目 ${entries.length} 条（kind 计数：${['support', 'no_evidence', 'conflict', 'pair'].map((k) => `${k}=${entries.filter((e) => e.kind === k).length}`).join(' ')}）`);

// ─────────────────── 我自己实现的 T3 / T6 / T7 ───────────────────
const blockTextOf = (id) => {
  const b = blocks[id];
  if (b === undefined) return '';
  return typeof b === 'string' ? b : b.join('\n');
};
const paragraphsOf = (t) => t.split(/\n{2,}/).filter((p) => p !== '');

/** T3：① source 指向存在的区块 ② quote 在 source 处逐字命中 ③ parameter 是已登记标识符。 */
function myT3() {
  const bad = [];
  const validIds = new Set();
  for (const e of entries) {
    if (e.kind !== 'support') continue;
    const reasons = [];
    const text = blockTextOf(e.source?.block);
    if (text === '') reasons.push(`source 区块不存在/为空：${e.source?.block}`);
    else {
      const target = e.source?.paragraph === undefined ? text : paragraphsOf(text)[e.source.paragraph - 1];
      if (target === undefined) reasons.push(`source 段号不存在：${e.source.block}#${e.source.paragraph}`);
      else if (typeof e.quote !== 'string' || !target.includes(e.quote)) reasons.push(`quote 未逐字命中：${e.quote}`);
    }
    if (!registryIds.has(e.parameter)) reasons.push(`parameter 未登记：${e.parameter}`);
    if (reasons.length === 0) validIds.add(e.evidence_id);
    else bad.push(`${e.evidence_id}(${e.parameter}): ${reasons.join('；')}`);
  }
  return { status: bad.length === 0 ? 'pass' : 'fail', bad, validIds };
}

/** T6：29 项每一项至少有 A（有效）/ B / C 之一。 */
function myT6(validIds) {
  const coverage = new Map(specs.map((s) => [s.id, { a: 0, b: 0, c: 0 }]));
  for (const e of entries) {
    if (e.kind === 'pair') continue;
    const c = coverage.get(e.parameter);
    if (c === undefined) continue;
    if (e.kind === 'support' && validIds.has(e.evidence_id)) c.a += 1;
    else if (e.kind === 'no_evidence') c.b += 1;
    else if (e.kind === 'conflict') c.c += 1;
  }
  const uncovered = specs.filter((s) => { const c = coverage.get(s.id); return c.a + c.b + c.c === 0; }).map((s) => `${s.index} ${s.id}`);
  return { status: uncovered.length === 0 ? 'pass' : 'fail', uncovered, coverage };
}

/** T7：所有 C 类 resolution 不处于 deferred。 */
function myT7() {
  const deferred = entries.filter((e) => e.kind === 'conflict' && e.resolution === 'deferred').map((e) => e.conflict_id);
  return { status: deferred.length === 0 ? 'pass' : 'fail', deferred };
}

/** T4-a / T4-b（附录 §1.1 有判据的两条；c/d/e 缺阈值/判据 ⇒ 不判）。 */
function myT4ab(validIds) {
  const bCount = entries.filter((e) => e.kind === 'no_evidence').length;
  const cov = myT6(validIds).coverage;
  const onlyA = specs.filter((s) => { const c = cov.get(s.id); return c.a > 0 && c.b === 0 && c.c === 0; }).length;
  const hitA = bCount === 0 && onlyA === specs.length;
  const validSupports = entries.filter((e) => e.kind === 'support' && validIds.has(e.evidence_id));
  const strengths = new Set(validSupports.map((e) => e.strength));
  const confidences = new Set(validSupports.map((e) => e.confidence));
  const hitB = validSupports.length > 0 && (strengths.size <= 1 || confidences.size <= 1);
  return { hitA, hitB, bCount, onlyA, strengths: strengths.size, confidences: confidences.size, validSupports: validSupports.length };
}

const t3 = myT3();
const t6 = myT6(t3.validIds);
const t7 = myT7();
const t4 = myT4ab(t3.validIds);
console.log('[我的判定] T3=%s（作废 %d 条） T6=%s（零覆盖 %d 项） T7=%s（deferred %d 条）',
  t3.status, t3.bad.length, t6.status, t6.uncovered.length, t7.status, t7.deferred.length);
console.log('[我的判定] T4-a 命中=%s（B类=%d，仅A覆盖=%d/%d）；T4-b 命中=%s（strength档=%d confidence档=%d 有效A=%d）',
  t4.hitA, t4.bCount, t4.onlyA, specs.length, t4.hitB, t4.strengths, t4.confidences, t4.validSupports);
report('T3 通过（我的独立判定）', t3.status === 'pass', t3.bad.join(' | ') || '无作废条目');
report('T6 通过（我的独立判定）', t6.status === 'pass', t6.uncovered.join(' | ') || '29 项全部有覆盖');
report('T7 通过（我的独立判定）', t7.status === 'pass', t7.deferred.join(' | ') || '无 deferred');
report('T4-a 未命中（我的独立判定）', t4.hitA === false, `B类=${t4.bCount}，仅A覆盖=${t4.onlyA}/${specs.length}`);
report('T4-b 未命中（我的独立判定）', t4.hitB === false, `strength档=${t4.strengths} confidence档=${t4.confidences}`);

// ─────────────────── 两次真实编译：独立取件与比较 ───────────────────
const f1 = join(OUT, 'rec-compile-1.json');
const f2 = join(OUT, 'rec-compile-2.json');
const b1 = readFileSync(f1);
const b2 = readFileSync(f2);
const h1 = sha256(b1);
const h2 = sha256(b2);
console.log(`[两次编译] rec1 SHA-256=${h1}`);
console.log(`[两次编译] rec2 SHA-256=${h2}`);
report('两次编译产出**逐字节相同**', h1 === h2 && b1.equals(b2), `SHA-256 相同=${h1 === h2}；字节相同=${b1.equals(b2)}（${b1.length} / ${b2.length} 字节）`);

const r1 = JSON.parse(b1.toString('utf8'));
const r2 = JSON.parse(b2.toString('utf8'));
report('产出级指纹相同', r1.output.fingerprint === r2.output.fingerprint, `${r1.output.fingerprint}`);
const ids1 = r1.output.items.map((i) => i.id);
const ids2 = r2.output.items.map((i) => i.id);
report('项序相同', ids1.length === ids2.length && ids1.every((v, i) => v === ids2[i]), `共 ${ids1.length} 项`);

const kindCount = (ids, items) => {
  const c = { parameter: 0, text: 0, evidence: 0 };
  for (const it of items) c[it.kind] = (c[it.kind] ?? 0) + 1;
  return c;
};
const kc = kindCount(ids1, r1.output.items);
console.log(`[两次编译] 项数=${ids1.length}（parameter=${kc.parameter} text=${kc.text} evidence=${kc.evidence}）`);
report('项数＝29 参数 ＋ 3 文本 ＋ 证据集合', kc.parameter === 29 && kc.text === 3 && kc.evidence === entries.length && ids1.length === 29 + 3 + entries.length,
  `29 + 3 + ${entries.length} = ${29 + 3 + entries.length}，实际 ${ids1.length}`);
report('独立集口径＝32', r1.output.counts.independentSet === PRODUCTION_COUNT && PRODUCTION_COUNT === 32, `independentSet=${r1.output.counts.independentSet}`);

// 29 项参数 value 恒为 null
const notNull = r1.output.parameters.filter((p) => p.value !== null);
report('29 项参数的 value 恒为 null', r1.output.parameters.length === 29 && notNull.length === 0,
  `参数 ${r1.output.parameters.length} 项；非 null 的 ${notNull.length} 项`);

// 我的判定 vs 留档判定
const byId = new Map(r1.output.checks.map((c) => [c.id, c]));
for (const [id, mine] of [['T3', t3.status], ['T6', t6.status], ['T7', t7.status]]) {
  report(`我的 ${id} 判定与留档一致`, byId.get(id).status === mine, `留档=${byId.get(id).status} 我的=${mine}`);
}
report('留档 T1/T2 记为 undetermined（未执行）', byId.get('T1').status === 'undetermined' && byId.get('T2').status === 'undetermined',
  `T1=${byId.get('T1').status} T2=${byId.get('T2').status}`);
report('留档里「因文档未载」清单非空且含 G-010/G-008', r1.output.undetermined.some((s) => s.includes('G-010')) && r1.output.undetermined.some((s) => s.includes('G-008')),
  `${r1.output.undetermined.length} 条`);

// ─────────────────── 负控制（用同一份已记录的抽取结果驱动）───────────────────
const clone = (v) => JSON.parse(JSON.stringify(v));
const run = (mut) => compileChain({ archive: mut.archive ?? rawArchive, extraction: mut.extraction ?? rawExtraction, registry: specs, independentSetCount: PRODUCTION_COUNT });
/** 原始基线（未做任何变异）—— 负控制 1/3/4 必须与它比，不能互相比。 */
const outBase = run({});
console.log(`[负控制基线] 未变异产出的指纹 = ${outBase.fingerprint}`);

console.log('==== 负控制 1 · 坏 quote ⇒ T3 必须不通过且该条作废 ====');
const nc1 = clone(rawExtraction);
nc1.entries[0].quote = '这句话在档案里根本不存在';
const out1 = run({ extraction: nc1 });
const t3nc = out1.checks.find((c) => c.id === 'T3');
console.log(`  T3=${t3nc.status} :: ${t3nc.findings.join(' | ')}`);
report('负控制1 T3 必须不通过', t3nc.status === 'fail', `T3=${t3nc.status}`);
report('负控制1 该条证据被作废（且定位到 aff_intimacy）', t3nc.findings.some((f) => f.includes('作废') && f.includes('aff_intimacy')), t3nc.findings.join(' | '));
report('T3 判定有效性', t3nc.status === 'fail', '坏 quote 能被抓到 ⇒ T3 判定有效（若仍 pass 则该判定无效）');

console.log('==== 负控制 2 · 删掉某项全部证据 ⇒ T6 必须报缺项 ====');
const nc2 = clone(rawExtraction);
const target = 'aff_longing';
const beforeN = nc2.entries.length;
nc2.entries = nc2.entries.filter((e) => e.parameter !== target);
const out2 = run({ extraction: nc2 });
const t6nc = out2.checks.find((c) => c.id === 'T6');
console.log(`  条目 ${beforeN} → ${nc2.entries.length}；T6=${t6nc.status} :: ${t6nc.findings.join(' | ')}`);
report('负控制2 T6 必须报缺项', t6nc.status === 'fail' && t6nc.findings.some((f) => f.includes(target)), `T6=${t6nc.status}`);
report('T6 判定有效性', t6nc.status === 'fail', '删证据能被抓到 ⇒ T6 判定有效');

console.log('==== 负控制 3 · 改一个产出项 ⇒ 指纹必变 ====');
const nc3 = clone(rawArchive);
nc3.blocks.identity = `${nc3.blocks.identity}\n多出来的一行(只改动一个文本产出项)。`;
const out3 = run({ archive: nc3 });
console.log(`  指纹 ${outBase.fingerprint} → ${out3.fingerprint}`);
report('负控制3 指纹必变', out3.fingerprint !== outBase.fingerprint, `${outBase.fingerprint} → ${out3.fingerprint}`);
report('指纹有效性', out3.fingerprint !== outBase.fingerprint, '指纹敏感 ⇒ 判定有效（若不变则指纹判为无效）');

console.log('==== 负控制 4 · 输入顺序颠倒 ⇒ 指纹不变（规范化生效）====');
const nc4 = clone(rawExtraction);
nc4.entries = [...nc4.entries].reverse();
const out4 = run({ extraction: nc4 });
console.log(`  指纹 ${outBase.fingerprint} → ${out4.fingerprint}；项序首项=${out4.items[0].id} 末项=${out4.items[out4.items.length - 1].id}`);
report('负控制4 输入顺序颠倒 ⇒ 指纹不变', out4.fingerprint === outBase.fingerprint, `${outBase.fingerprint} vs ${out4.fingerprint}`);
report('规范化有效性', out4.fingerprint === outBase.fingerprint, '规范化生效 ⇒ 该项判定有效（若变了则规范化未生效、该项判为无效）');
const idsReverseEqual = out4.items.map((i) => i.id).join('|') === outBase.items.map((i) => i.id).join('|');
report('负控制4 附加：项序也不变', idsReverseEqual, `项序相同=${idsReverseEqual}`);

console.log('==== 诊断 · 为什么本脚本的基线指纹与 CLI 留档不同（如实查因）====');
const { readExtractionFile } = require(join(APP, 'dist', 'adapters', 'compile-inputs.js'));
const parsedExtraction = readExtractionFile(join(DATA, 'extraction.sample-recorded.json'));
const rawConflict = rawExtraction.entries.find((e) => e.kind === 'conflict');
const parsedConflict = parsedExtraction.entries.find((e) => e.kind === 'conflict');
const parsedFp = compileChain({ archive: rawArchive, extraction: parsedExtraction, registry: specs, independentSetCount: PRODUCTION_COUNT }).fingerprint;
console.log(`  原始 conflict 条目字段 = ${Object.keys(rawConflict).join(',')}`);
console.log(`  解析后 conflict 条目字段 = ${Object.keys(parsedConflict).join(',')}`);
console.log(`  仅此差异导致的指纹 = ${parsedFp}（CLI 留档 = ${r1.output.fingerprint}）`);
console.log(`  ⇒ 差异来源 = 适配层解析时未保留 conflict 的 notes（${rawConflict.notes !== undefined && parsedConflict.notes === undefined ? '已确认' : '未确认'}）`);

console.log('==== 边界与未判项声明 ====');
console.log(`  AI 段稳定性缺口常量 = ${EXTRACTOR_STABILITY_GAP}`);
console.log(`  本次只证「AI 之后的本地程序部分」的确定性；未判 AI 段一致率（G-010）`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(',')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
