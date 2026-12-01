#!/usr/bin/env node
/**
 * app/verify/apply-parse-guards.mjs —— **一次性 codemod**：给「解析／扫描型」脚本插入 L-57 护栏。
 *
 * 护栏语义（L-57／R9）：**解析或扫描得到的集合为 0 ⇒ 该轮判定为【无效】**，
 * 而不是让所有「每一条」式断言真空通过。插在**集合构建之后**、任何断言之前。
 *
 * 幂等：文件里已含 `L-57` 标记则跳过。
 * 本脚本只改 `app/verify/*.mjs`；不触碰 `app/src`、不触碰 `team/`。
 *
 * 用法：& <node> app\verify\apply-parse-guards.mjs        （默认 dry-run=否，直接写）
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));

/** 每条：文件 / 锚点正则（插在匹配段之后）/ 被断言的集合变量 / 轮次说明 */
const TARGETS = [
  ['check-static.mjs', /const srcFiles = walk\(join\(APP, 'src'\), \['\.ts'\]\);\n/, 'srcFiles', 'check-static:app/src 源文件'],
  ['check-b5-b6.mjs', /const files = walk\(join\(APP, 'src'\)\);\n/, 'files', 'check-b5-b6:app/src 源文件'],
  ['check-stage2-no-invented-values.mjs', /const FILES = \[\.\.\.SRC, \.\.\.DATA\];\n/, 'FILES', 'check-stage2-no-invented-values:扫描文件'],
  ['check-stage2-r2-no-synthesis.mjs', /const SRC = walk\(join\(APP, 'src'\), \['\.ts', '\.mts', '\.cts'\]\);\n/, 'SRC', 'check-stage2-r2-no-synthesis:app/src 源文件'],
  ['check-stage2-r2.mjs', /const entries = rawExtraction\.entries;\n/, 'entries', 'check-stage2-r2:抽取留档条目'],
  ['check-values-proposal-r2-incr.mjs', /const lines = text\.split\('\\n'\);\n/, 'lines', 'check-values-proposal-r2-incr:提案行'],
  ['check-stage1-r5.mjs', /console\.log\('\[R5\] 范围与命中/, 'files', 'check-stage1-r5:扫描文件', 'before'],
  ['check-stage1-r6.mjs', /let hits = 0;\n/, 'files', 'check-stage1-r6:扫描文件', 'before'],
];

let changed = 0; const skipped = []; const missing = [];
for (const [file, re, coll, round, mode] of TARGETS) {
  const path = join(HERE, file);
  let src;
  try { src = readFileSync(path, 'utf8'); } catch { missing.push(`${file}(读不到)`); continue; }
  if (src.includes('L-57')) { skipped.push(file); continue; }
  const m = re.exec(src);
  if (m === null) { missing.push(`${file}(锚点未匹配)`); continue; }
  const guard =
    `\n// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）\n` +
    `if (${coll}.length === 0) { console.log('INVALID  ${round} — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }\n`;
  const at = mode === 'before' ? m.index : m.index + m[0].length;
  src = src.slice(0, at) + guard + src.slice(at);
  writeFileSync(path, src);
  changed += 1;
  console.log(`INSERTED  ${file}  ← guard on \`${coll}\`（${round}）`);
}
console.log(`\n[summary] 已插入 ${changed} 个；已有护栏跳过 ${skipped.length} 个（${skipped.join(', ') || '无'}）；锚点未匹配 ${missing.length} 个（${missing.join(', ') || '无'}）`);
process.exitCode = missing.length === 0 ? 0 : 1;
