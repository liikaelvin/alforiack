#!/usr/bin/env node
/**
 * app/selfcheck/check-compile-chain.mjs —— 阶段 2 **真实编译链**单进程自检(R-005)
 *
 * 覆盖(实现者自用;**不构成验收证据**):
 * - **真实编译链**:档案 → 证据 → 参数(**31 项** ＝ 29 附录项 ＋ 2 世界枚举项)+ 三块文本 ＋ 指纹;同一输入**编译两次**;
 *   （`task-164` R-031:改前「29 项」→ 改后「31 项」;**判据没变**,只是参数表项数跟随事实）
 * - **一致性边界**:逐位一致**只适用于 AI 之后的本地程序部分**(AI 抽取结果喂入同一份留档);
 * - **T3 / T4 / T6 / T7** 判定式;T1/T2 = `undetermined`(G-008);
 * - 计数口径 **31(参数表项数) / 32(独立集)** 与 **29(由档案推演) + 3(框架常数) = 32** —— **两个口径不是一回事**;
 * - **四条负控制**:坏 quote / 零覆盖 / deferred 冲突 / 全覆盖退化。
 *
 * 运行顺序(必须先构建):
 *   1) <node> <tsc.js> -p app/tsconfig.build.json
 *   2) <node> app/selfcheck/check-compile-chain.mjs
 * 退出码:0 = 全部通过;1 = 有断言不通过;2 = 前置条件不满足(未构建)。
 */

import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);
const DATA = new URL('../data/', import.meta.url);

let compileChain;
let compareCompilations;
let countsAreConsistent;
let INITIAL_PARAM_COUNT;
let PRODUCTION_COUNT;
let readArchiveJsonFile;
let readExtractionFile;
let readParametersFile;
let isWorldParamId;
let PROTOTYPE_LIBRARY_GAP;
try {
  const compile = await import(new URL('core/compile/index.js', DIST).href);
  ({ compileChain, compareCompilations, countsAreConsistent, INITIAL_PARAM_COUNT, PRODUCTION_COUNT, PROTOTYPE_LIBRARY_GAP } = compile);
  ({ readArchiveJsonFile, readExtractionFile, readParametersFile } = await import(new URL('adapters/compile-inputs.js', DIST).href));
  ({ isWorldParamId } = await import(new URL('core/compile/world.js', DIST).href));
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

const archive = readArchiveJsonFile(fileURLToPath(new URL('archive.sample.json', DATA)));
const extraction = readExtractionFile(fileURLToPath(new URL('extraction.sample-recorded.json', DATA)));
const registry = readParametersFile(fileURLToPath(new URL('parameters.json', DATA)));
const inputs = { archive, extraction, registry, independentSetCount: PRODUCTION_COUNT };

/** 改一份抽取留档(负控制用;不改原对象)。 */
function withEntries(entries) {
  return { extractor: extraction.extractor, entries };
}
function runWith(entries) {
  return compileChain({ ...inputs, extraction: withEntries(entries) });
}

// ---- 1 · 真实编译两次(同一份输入) -------------------------------------------------
const runA = compileChain(inputs);
const runB = compileChain(inputs);
const comparison = compareCompilations(
  { items: runA.items, fingerprint: runA.fingerprint },
  { items: runB.items, fingerprint: runB.fingerprint },
);
check(
  '一致性 · 真实编译两次 ⇒ 指纹/逐位/顺序全一致、零差异项',
  comparison.identical && comparison.fingerprintEqual && comparison.numericBitwiseEqual && comparison.orderStable,
  `指纹=${runA.fingerprint} 差异项=${comparison.diffs.length}`,
);
check(
  '边界 · 比较对象是 AI 之后的本地程序部分(喂入同一份已记录抽取结果)',
  Object.is(extraction, inputs.extraction) && runA.items.length > 0,
  `可比项=${runA.items.length}(参数 ${runA.counts.params} + 文本 ${runA.textBlocks.length} + 证据 ${extraction.entries.length})`,
);

// ---- 2 · 产出结构 -------------------------------------------------------------------
check('产出 · 参数项 = 31', runA.counts.params === INITIAL_PARAM_COUNT && INITIAL_PARAM_COUNT === 31, `参数项=${runA.counts.params}`);
check('产出 · 独立集口径 = 32 且 29 + 3 = 32', runA.counts.independentSet === 32 && countsAreConsistent(), `独立集=${runA.counts.independentSet}`);
check('产出 · 三块文本产出', runA.textBlocks.length === 3, runA.textBlocks.map((block) => block.id).join(' / '));
check(
  '产出 · 31 项数值一律为 null(合成规则文档未载 ⇒ 不自造)',
  runA.parameters.every((parameter) => parameter.value === null && parameter.valueReason.includes('文档未载')),
  `首次原因:${runA.parameters[0]?.valueReason}`,
);

// ---- 3 · T3 / T4 / T6 / T7 ----------------------------------------------------------
const byId = new Map(runA.checks.map((outcome) => [outcome.id, outcome]));
check('T3 · 证据链完整 = pass', byId.get('T3')?.status === 'pass', byId.get('T3')?.detail ?? '(缺)');
check('T6 · 无缺项 = pass', byId.get('T6')?.status === 'pass', byId.get('T6')?.detail ?? '(缺)');
check('T7 · 无未决冲突 = pass(样例 C 类 resolution=flagged_user)', byId.get('T7')?.status === 'pass', byId.get('T7')?.detail ?? '(缺)');
check('T4 · a/b 已判、c/d/e 未判(阈值未载)', byId.get('T4')?.status === 'undetermined', byId.get('T4')?.detail ?? '(缺)');
const t4 = new Map(runA.degeneration.map((metric) => [metric.key, metric]));
check('T4-a · 未命中(存在 B 类)', t4.get('a')?.status === 'pass', t4.get('a')?.metric ?? '(缺)');
check('T4-b · 未命中(档位不止一个)', t4.get('b')?.status === 'pass', t4.get('b')?.metric ?? '(缺)');
check(
  'T4-c/d/e · 未判且给出指标',
  ['c', 'd', 'e'].every((key) => t4.get(key)?.status === 'undetermined' && (t4.get(key)?.metric ?? '') !== ''),
  ['c', 'd', 'e'].map((key) => `${key}:${t4.get(key)?.metric}`).join(' | '),
);
check(
  'T1 / T2 · 本次未执行(缺口 G-008)',
  byId.get('T1')?.status === 'undetermined' &&
    byId.get('T2')?.status === 'undetermined' &&
    (byId.get('T1')?.detail ?? '').includes('G-008') &&
    PROTOTYPE_LIBRARY_GAP.implemented === false,
  byId.get('T1')?.detail ?? '(缺)',
);

// ---- 4 · 证据 id 由代码规范化(输入顺序变了、产出不变) ------------------------------
const shuffled = [...extraction.entries].reverse();
const runShuffled = runWith(shuffled);
check(
  '确定性 · 抽取条目输入顺序颠倒 ⇒ 同一指纹(id 由代码按规范化顺序生成)',
  runShuffled.fingerprint === runA.fingerprint,
  `${runA.fingerprint} vs ${runShuffled.fingerprint}`,
);

// ---- 5 · 负控制 ---------------------------------------------------------------------
// 5.1 坏 quote ⇒ 该条 A 作废 ⇒ T3 不通过
const badQuote = extraction.entries.map((entry) =>
  entry.kind === 'support' && entry.evidence_id === 'in-001' ? { ...entry, quote: '这句话档案里没有。' } : entry,
);
const runBadQuote = runWith(badQuote);
const t3Bad = runBadQuote.checks.find((outcome) => outcome.id === 'T3');
check(
  '负控制 1 · 坏 quote ⇒ T3 不通过且该条作废',
  t3Bad?.status === 'fail' && (t3Bad?.findings ?? []).some((finding) => finding.includes('未在 source 处逐字命中')),
  t3Bad?.detail ?? '(缺)',
);

// 5.2 删掉某参数的全部条目 ⇒ T6 缺项
const dropped = extraction.entries.filter((entry) => entry.parameter !== 'appr_bias');
const runDropped = runWith(dropped);
const t6Dropped = runDropped.checks.find((outcome) => outcome.id === 'T6');
check(
  '负控制 2 · 删掉一项的全部证据 ⇒ T6 缺项不通过',
  t6Dropped?.status === 'fail' && (t6Dropped?.findings ?? []).some((finding) => finding.includes('appr_bias')),
  t6Dropped?.detail ?? '(缺)',
);

// 5.3 C 类改成 deferred ⇒ T7 未决冲突
const deferred = extraction.entries.map((entry) =>
  entry.kind === 'conflict' ? { ...entry, resolution: 'deferred' } : entry,
);
const runDeferred = runWith(deferred);
const t7Deferred = runDeferred.checks.find((outcome) => outcome.id === 'T7');
check(
  '负控制 3 · C 类 deferred ⇒ T7 未决冲突不通过',
  t7Deferred?.status === 'fail',
  t7Deferred?.detail ?? '(缺)',
);

// 5.4 **由档案推演的全 29 项**只有 A、零 B、且 strength/confidence 单值 ⇒ T4-a 与 T4-b 命中
// （`task-164`：**域＝由档案推演的那 29 项**；世界两维枚举**不由档案推演** ⇒ 不在这条负控制里 ——
//   否则会给它们造出"未登记"的合成证据，把 T3 也带崩，掩盖本负控制真正要证的 T4-a／T4-b）
const allA = registry
  .filter((spec) => !isWorldParamId(spec.id))
  .map((spec) => ({
    evidence_id: `synthetic-${spec.index}`,
    kind: 'support',
    parameter: spec.id,
    source: { block: 'trait', paragraph: 1 },
    quote: '她待人格外亲近,愿意先迈出一步。',
    direction: 'high',
    strength: '高',
    confidence: '高',
    rationale: '负控制用的合成条目。',
    dual_use: false,
  }));
const runAllA = runWith(allA);
const t4AllA = new Map(runAllA.degeneration.map((metric) => [metric.key, metric]));
check(
  '负控制 4 · 全 A 零 B ⇒ T4-a 命中;档位单值 ⇒ T4-b 命中',
  t4AllA.get('a')?.status === 'fail' && t4AllA.get('b')?.status === 'fail',
  `a=${t4AllA.get('a')?.status}(${t4AllA.get('a')?.metric}) b=${t4AllA.get('b')?.status}(${t4AllA.get('b')?.metric})`,
);
check(
  '负控制 4b · 输入变了 ⇒ 指纹必变(比较层不是空的)',
  runAllA.fingerprint !== runA.fingerprint,
  `${runA.fingerprint} → ${runAllA.fingerprint}`,
);

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-compile-chain] ${results.length - failed}/${results.length} 通过`);
process.exitCode = failed === 0 ? 0 : 1;
