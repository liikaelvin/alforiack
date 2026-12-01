#!/usr/bin/env node
/**
 * app/verify/check-stage2-no-invented-values.mjs（v2）
 * verifier 独立复核（单进程、不 spawn、不用测试运行器）：
 *  ① 实现侧**没有用自编数值绕过缺口**：`app/src` 与 `app/data` 不得存在
 *     原型数值表 / 距离函数实现 / 占位数值；
 *  ② 「29」只作**改写口径**，未被当作总数；
 *  ③ 稳定性段**无计票 / 无挑选**的词元机检。
 *
 * v2 改进：**区分「代码层」与「注释/字符串层」** —— 只有代码层命中才计入上报数。
 * 做法：一台逐字符状态机剔除注释（保留行号），代码层扫描在剔除后的文本上做；
 * 注释层命中单列，仅作供人复核的信息。
 *
 * 退出码：0 = 代码层无问题；1 = 代码层有命中需上报。
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);

function stripComments(src) {
  let out = ''; let i = 0; const n = src.length; let st = 'code';
  while (i < n) {
    const c = src[i]; const d = i + 1 < n ? src[i + 1] : '';
    if (st === 'code') {
      if (c === '/' && d === '/') { st = 'line'; out += '  '; i += 2; continue; }
      if (c === '/' && d === '*') { st = 'block'; out += '  '; i += 2; continue; }
      if (c === "'") { st = 'sq'; out += c; i += 1; continue; }
      if (c === '"') { st = 'dq'; out += c; i += 1; continue; }
      if (c === '`') { st = 'tpl'; out += c; i += 1; continue; }
      out += c; i += 1; continue;
    }
    if (st === 'line') { if (c === '\n') { st = 'code'; out += '\n'; } else out += ' '; i += 1; continue; }
    if (st === 'block') { if (c === '*' && d === '/') { st = 'code'; out += '  '; i += 2; continue; } out += c === '\n' ? '\n' : ' '; i += 1; continue; }
    if (st === 'sq' || st === 'dq') { if (c === '\\') { out += c + d; i += 2; continue; } if ((st === 'sq' && c === "'") || (st === 'dq' && c === '"')) st = 'code'; out += c; i += 1; continue; }
    if (c === '\\') { out += c + d; i += 2; continue; }
    if (c === '`') st = 'code';
    out += c; i += 1; continue;
  }
  return out;
}

/** 再剔一层：把**字符串内容**也抹掉（保留引号），得到「只剩代码骨架」的文本。 */
function stripStrings(src) {
  let out = ''; let i = 0; const n = src.length; let st = 'code';
  while (i < n) {
    const c = src[i]; const d = i + 1 < n ? src[i + 1] : '';
    if (st === 'code') {
      if (c === "'") { st = 'sq'; out += c; i += 1; continue; }
      if (c === '"') { st = 'dq'; out += c; i += 1; continue; }
      if (c === '`') { st = 'tpl'; out += c; i += 1; continue; }
      out += c; i += 1; continue;
    }
    if (st === 'sq' || st === 'dq') {
      if (c === '\\') { i += 2; continue; }
      if ((st === 'sq' && c === "'") || (st === 'dq' && c === '"')) { st = 'code'; out += c; }
      i += 1; continue;
    }
    // tpl
    if (c === '\\') { i += 2; continue; }
    if (c === '`') { st = 'code'; out += c; }
    else if (c === '\n') out += '\n';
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
const DATA = existsSync(join(APP, 'data')) ? walk(join(APP, 'data'), ['.json', '.md', '.txt', '.csv', '.ts']) : [];
const FILES = [...SRC, ...DATA];

// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (FILES.length === 0) { console.log('INVALID  check-stage2-no-invented-values:扫描文件 — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
const RAW = new Map(); const CODE = new Map(); const SKEL = new Map();
for (const f of FILES) {
  const t = readFileSync(f, 'utf8');
  RAW.set(f, t);
  const noComments = stripComments(t);
  CODE.set(f, noComments);
  SKEL.set(f, stripStrings(noComments)); // 只剩代码骨架：注释与字符串内容都已抹掉
}

function scan(label, re, { max = 30 } = {}) {
  const codeHits = []; const commentHits = []; const skelHits = [];
  for (const f of FILES) {
    SKEL.get(f).split('\n').forEach((line, i) => { const m = re.exec(line); if (m !== null) skelHits.push(`${relative(APP, f)}:${i + 1} [${m[0]}] ${line.trim()}`); });
    CODE.get(f).split('\n').forEach((line, i) => { const m = re.exec(line); if (m !== null) codeHits.push(`${relative(APP, f)}:${i + 1} [${m[0]}] ${line.trim()}`); });
    RAW.get(f).split('\n').forEach((line, i) => { const m = re.exec(line); if (m !== null) commentHits.push(`${relative(APP, f)}:${i + 1} [${m[0]}] ${line.trim()}`); });
  }
  console.log(`---- ${label} ----`);
  console.log(`  代码骨架命中 ${skelHits.length} 处；代码层（含字符串字面量）${codeHits.length} 处；原文 ${commentHits.length} 处`);
  for (const h of skelHits.slice(0, max)) console.log('    SKEL ' + h);
  if (skelHits.length === 0) for (const h of codeHits.slice(0, 6)) console.log('    (字符串/注释层) ' + h);
  if (codeHits.length > 6 && skelHits.length === 0) console.log(`    …(字符串/注释层另有 ${codeHits.length - 6} 处)`);
  return { skelHits, codeHits, commentHits };
}

console.log(`[范围] app/src = ${SRC.length} 文件；app/data = ${DATA.length} 文件（${DATA.map((f) => relative(APP, f)).join(', ')}）`);

console.log('==== ① 原型 / 距离函数 / 占位数值 ====');
const dist = scan('距离函数实现类词元（distance/dist/sqrt/hypot/euclidean/manhattan/cosine/Math.*）', /\b(distance|dist|sqrt|hypot|euclidean|manhattan|cosine|norm)\b|Math\.(sqrt|hypot|pow)/i);
const tables = scan('疑似数值表字面量（一行内 ≥3 个数字的数组）', /\[\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?/);
const placeholders = scan('占位/示例/默认数值类词元', /占位数值|placeholder\s*value|假值|示例值|默认数值|TODO|FIXME/i);
scan('原型类词元（prototype / 原型，仅信息）', /prototype|原型/i);

console.log('==== ①-b 运行期核对：prototypes 模块只导出标记、不含数值/数组/函数 ====');
const proto = require(join(APP, 'dist', 'core', 'compile', 'prototypes.js'));
const keys = Object.keys(proto);
const numEx = keys.filter((k) => typeof proto[k] === 'number');
const fnEx = keys.filter((k) => typeof proto[k] === 'function');
const arrEx = keys.filter((k) => Array.isArray(proto[k]));
console.log(`  exports = ${keys.join(', ')}；数值=${numEx.length} 函数=${fnEx.length} 数组=${arrEx.length}`);
console.log(`  标记 = ${JSON.stringify(proto.PROTOTYPE_LIBRARY_GAP)}`);

console.log('==== ② 字面量 29（代码层 vs 注释层）====');
const h29 = scan('字面量 29', /\b29\b/);
const skel29 = h29.skelHits;
// 仪器更新（第二轮）：凡「赋给具名常量的 29」都算改写口径（scope.ts 的 DERIVED_FROM_ARCHIVE_COUNT
// 与 INITIAL_PARAM_COUNT），只有**裸用在逻辑里**的 29 才算越界。
const badCode29 = skel29.filter((h) => /\.ts:/.test(h) && !/const\s+\w+\s*=\s*29\b/.test(h));
console.log(`  「29」代码骨架命中 ${skel29.length} 处（其中 .ts 内 ${skel29.filter((h) => /\.ts:/.test(h)).length} 处；文档 .md 内 ${skel29.filter((h) => /\.md:/.test(h)).length} 处，属说明文字）`);
console.log(`  越界使用（.ts 内既非改写常量、也非参数项数常量）= ${badCode29.length}`);
for (const h of skel29.filter((h) => /\.ts:/.test(h))) console.log(`      .ts 命中：${h}`);

console.log('==== ②-b 运行期核对：32 / 29 / 3 ====');
const scope = require(join(APP, 'dist', 'core', 'compile', 'scope.js'));
console.log(`  PRODUCTION_COUNT=${scope.PRODUCTION_COUNT}（口径/总数） DERIVED_FROM_ARCHIVE_COUNT=${scope.DERIVED_FROM_ARCHIVE_COUNT}（由档案推演） FRAMEWORK_CONSTANT_COUNT=${scope.FRAMEWORK_CONSTANT_COUNT} countsAreConsistent=${scope.countsAreConsistent()}`);

console.log('==== ③ 稳定性段「计票 / 挑选」词元机检（只看代码骨架）====');
const vote = scan('计票/挑选类词元', /\b(vote|voting|majority|mode|histogram|frequency|occurrences?|tally|pick|choose|select)\b|计票|投票|多数|挑选|出现次数/);

const codeProblems = dist.skelHits.length + tables.skelHits.length + placeholders.skelHits.length + badCode29.length + vote.skelHits.length;
console.log(`[summary] 代码骨架层需上报命中 = ${codeProblems}（距离函数 ${dist.skelHits.length}；数值表 ${tables.skelHits.length}；占位数值 ${placeholders.skelHits.length}；29 越界 ${badCode29.length}；计票词元 ${vote.skelHits.length}）`);
console.log(`[summary] 结论：${codeProblems === 0 ? '未发现自编数值 / 数值表 / 距离函数实现 / 计票代码（代码骨架层 0 命中）' : '存在代码骨架层命中，需上报'}`);
process.exitCode = codeProblems === 0 ? 0 : 1;
