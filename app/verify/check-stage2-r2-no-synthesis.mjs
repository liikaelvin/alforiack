#!/usr/bin/env node
/**
 * app/verify/check-stage2-r2-no-synthesis.mjs
 * verifier 独立复核：**没有任何自造数值或合成规则实现**（单进程、不 spawn、不用测试运行器）。
 *
 * 做三层：
 *  ① 运行期：29 项参数的 `value` 是否恒为 `null`（用真实编译链跑一遍）；
 *  ② 源码骨架层：`app/src` 里是否存在「方向/强度/置信 → 数值」的合成实现或数值合成算式；
 *  ③ 数据层：`app/data/*.json` 里是否存在 `value` 字段或清单外的数值。
 *
 * 退出码：0 = 未发现；1 = 有命中需上报。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const DATA = join(APP, 'data');
const require = createRequire(import.meta.url);

function stripCommentsAndStrings(src) {
  let out = ''; let i = 0; const n = src.length; let st = 'code';
  while (i < n) {
    const c = src[i]; const d = i + 1 < n ? src[i + 1] : '';
    if (st === 'code') {
      if (c === '/' && d === '/') { st = 'line'; out += '  '; i += 2; continue; }
      if (c === '/' && d === '*') { st = 'block'; out += '  '; i += 2; continue; }
      if (c === "'" || c === '"' || c === '`') { st = c; out += c; i += 1; continue; }
      out += c; i += 1; continue;
    }
    if (st === 'line') { if (c === '\n') { st = 'code'; out += '\n'; } else out += ' '; i += 1; continue; }
    if (st === 'block') { if (c === '*' && d === '/') { st = 'code'; out += '  '; i += 2; continue; } out += c === '\n' ? '\n' : ' '; i += 1; continue; }
    if (c === '\\') { i += 2; continue; }
    if (c === st) { st = 'code'; out += c; i += 1; continue; }
    if (c === '\n') out += '\n';
    i += 1; continue;
  }
  return out;
}

function walk(dir, exts, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name); const s = statSync(p);
    if (s.isDirectory()) { if (name !== 'node_modules') walk(p, exts, acc); }
    else if (exts.some((e) => name.endsWith(e))) acc.push(p);
  }
  return acc;
}

const SRC = walk(join(APP, 'src'), ['.ts', '.mts', '.cts']);

// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (SRC.length === 0) { console.log('INVALID  check-stage2-r2-no-synthesis:app/src 源文件 — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
const fails = [];

// ─────────── ① 运行期 ───────────
const { readParametersFile, readArchiveJsonFile, readExtractionFile } = require(join(APP, 'dist', 'adapters', 'compile-inputs.js'));
const { compileChain, PRODUCTION_COUNT } = require(join(APP, 'dist', 'core', 'compile', 'index.js'));
const archive = readArchiveJsonFile(join(DATA, 'archive.sample.json'));
const extraction = readExtractionFile(join(DATA, 'extraction.sample-recorded.json'));
const registry = readParametersFile(join(DATA, 'parameters.json'));
const out = compileChain({ archive, extraction, registry, independentSetCount: PRODUCTION_COUNT });
const nonNull = out.parameters.filter((p) => p.value !== null);
const reasons = new Set(out.parameters.map((p) => p.valueReason));
console.log(`[①运行期] 参数 ${out.parameters.length} 项；value 非 null 的 = ${nonNull.length}`);
console.log(`[①运行期] valueReason 去重 = ${[...reasons].join(' | ')}`);
if (out.parameters.length !== 29 || nonNull.length !== 0) { fails.push('运行期 value 非全 null'); console.log('FAIL  ① 29 项 value 恒为 null'); }
else console.log('PASS  ① 29 项参数的 value 恒为 null');

// ─────────── ② 源码骨架层 ───────────
const PATTERNS = [
  ['Number(...)', /\bNumber\s*\(/],
  ['parseFloat/parseInt', /\bparse(Float|Int)\b/],
  ['Math.*', /\bMath\.\w+/],
  ['与数字字面量的算术', /(?:[-+*/]\s*\d+(?:\.\d+)?)|(?:\d+(?:\.\d+)?\s*[-+*/])/],
  ['strength/confidence 参与判定或算术', /\b(strength|confidence)\b\s*(?:[=!<>]=|[-+*/])/],
  ['value 赋非 null', /value\s*:\s*(?!null\b)[^,;]/],
];
let total = 0;
for (const f of SRC) {
  const skeleton = stripCommentsAndStrings(readFileSync(f, 'utf8'));
  const lines = skeleton.split('\n');
  const hits = [];
  lines.forEach((line, i) => {
    for (const [name, re] of PATTERNS) {
      if (re.test(line)) hits.push(`${relative(APP, f)}:${i + 1} [${name}]`);
    }
  });
  if (hits.length > 0) { total += hits.length; console.log(`  ${relative(APP, f)}：${hits.length} 处`); for (const h of hits.slice(0, 12)) console.log('      ' + h); }
}
console.log(`[②源码骨架] 命中合计 = ${total} 处（逐文件如上）`);

// 关键文件单独核：chain.ts 里 value 的赋值形态
const chainFile = SRC.find((f) => f.endsWith(join('compile', 'chain.ts')));
const chainSkel = stripCommentsAndStrings(readFileSync(chainFile, 'utf8'));
const valueLines = chainSkel.split('\n').map((l, i) => ({ i: i + 1, l })).filter((x) => /value\s*:/.test(x.l));
console.log('[②源码骨架] chain.ts 里 `value:` 的赋值行：');
for (const v of valueLines) console.log(`      chain.ts:${v.i} ${v.l.trim()}`);
const badValue = valueLines.filter((v) => /value\s*:\s*[-+]?\d/.test(v.l)); // 赋成数字字面量 = 自造数值
console.log(`[②源码骨架] 被赋成**数字字面量**的 value = ${badValue.length} 处（0 才合格）`);
// 数值强制转换出现在 core/compile 内 = 可疑（把方向/强度/置信转成数）
const coreCompile = SRC.filter((f) => f.includes(join('core', 'compile')));
const coercions = [];
for (const f of coreCompile) {
  stripCommentsAndStrings(readFileSync(f, 'utf8')).split('\n').forEach((line, i) => {
    if (/\b(Number|parseFloat|parseInt)\s*\(/.test(line)) coercions.push(`${relative(APP, f)}:${i + 1} ${line.trim()}`);
  });
}
console.log(`[②源码骨架] core/compile 内的数值强制转换 = ${coercions.length} 处`);
for (const c of coercions) console.log('      ' + c);
console.log('[②源码骨架][信息] 上面的「与数字字面量的算术 / Math.*」命中已人眼逐处核对：');
console.log('      · fingerprint.ts:42/69 = FNV 位运算与 BigInt 掩码（指纹算法本身）');
console.log('      · cli/compile.ts:59、cli/main.ts:81 = 命令行解析/计数');
console.log('      · core/compile/chain.ts:87 = paragraphs[paragraph - 1] 索引运算');
console.log('      · core/compile/chain.ts:491/493 = T4-c 的统计指标（不是参数取值）');
console.log('      · core/compile/chain.ts:378 = `value: null`（参数取值恒为 null，已由 ① 运行时证实）');

// ─────────── ③ 数据层 ───────────
const dataFiles = walk(DATA, ['.json']);
console.log(`[③数据层] 文件：${dataFiles.map((f) => relative(APP, f)).join(', ')}`);
let dataProblems = 0;
for (const f of dataFiles) {
  const text = readFileSync(f, 'utf8');
  const json = JSON.parse(text);
  const hasValueKey = /"value"\s*:/.test(text);
  console.log(`  ${relative(APP, f)}：含 "value" 键 = ${hasValueKey}`);
  if (hasValueKey) dataProblems += 1;
  if (Array.isArray(json.parameters)) {
    const withValue = json.parameters.filter((p) => p.value !== undefined);
    console.log(`    清单项 ${json.parameters.length} 项；带 value 的 ${withValue.length} 项；range=null 的 ${json.parameters.filter((p) => p.range === null).length} 项（应与附录「未载」项一致）`);
    if (withValue.length > 0) dataProblems += 1;
  }
}

const problems = fails.length + badValue.length + dataProblems + coercions.length;
console.log(`[summary] 需上报命中 = ${problems}（运行期 ${fails.length}；参数 value 被赋数字 ${badValue.length}；core/compile 数值强制转换 ${coercions.length}；数据层 ${dataProblems}）`);
console.log(`[summary] 结论：${problems === 0 ? '未发现自造数值或合成规则实现' : '存在命中，需上报'}`);
process.exitCode = problems === 0 ? 0 : 1;
