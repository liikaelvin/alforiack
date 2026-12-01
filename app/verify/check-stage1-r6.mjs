#!/usr/bin/env node
/**
 * app/verify/check-stage1-r6.mjs —— verifier 独立复核 **R6**（单进程可执行；禁测试运行器、禁 spawn）。
 *
 * 判定：`app/src` 与 `app/selfcheck` 的手写源码中，**剔除注释后**不得出现
 *   - 子进程能力：`child_process` / `spawn` / `exec` / `fork` / `worker_threads`
 *   - 测试运行器：`node:test` / `--test` / `vitest` / `jest` / `mocha` / `ava`
 * 并核对：verifier 自己的验收脚本同样满足（本目录另有一份 R6 自检表，见报告）。
 *
 * 退出码：0 = PASS；1 = 有命中。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');

function stripComments(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let state = 'code';
  while (i < n) {
    const c = src[i];
    const d = i + 1 < n ? src[i + 1] : '';
    if (state === 'code') {
      if (c === '/' && d === '/') { state = 'line'; out += '  '; i += 2; continue; }
      if (c === '/' && d === '*') { state = 'block'; out += '  '; i += 2; continue; }
      if (c === "'") { state = 'sq'; out += c; i += 1; continue; }
      if (c === '"') { state = 'dq'; out += c; i += 1; continue; }
      if (c === '`') { state = 'tpl'; out += c; i += 1; continue; }
      out += c; i += 1; continue;
    }
    if (state === 'line') { if (c === '\n') { state = 'code'; out += '\n'; } else out += ' '; i += 1; continue; }
    if (state === 'block') { if (c === '*' && d === '/') { state = 'code'; out += '  '; i += 2; continue; } out += c === '\n' ? '\n' : ' '; i += 1; continue; }
    if (state === 'sq' || state === 'dq') { if (c === '\\') { out += c + d; i += 2; continue; } if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"')) state = 'code'; out += c; i += 1; continue; }
    if (c === '\\') { out += c + d; i += 2; continue; }
    if (c === '`') state = 'code';
    out += c; i += 1; continue;
  }
  return out;
}

function walk(dir, exts, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (name !== 'node_modules') walk(p, exts, acc); }
    else if (exts.some((e) => name.endsWith(e))) acc.push(p);
  }
  return acc;
}

const PATTERNS = [
  ['child_process', /\bchild_process\b/],
  ['spawn', /\bspawn\s*\(/],
  ['exec', /(?<![.\w])exec(File|Sync)?\s*\(/],
  ['fork', /\bfork\s*\(/],
  ['worker_threads', /\bworker_threads\b/],
  ['node:test', /\bnode:test\b/],
  ['--test', /--test\b/],
  ['vitest/jest/mocha/ava', /\b(vitest|jest|mocha|ava)\b/],
  ['Worker(', /\bnew\s+Worker\s*\(/],
];

const files = [
  ...walk(join(APP, 'src'), ['.ts', '.mts', '.cts']),
  ...walk(join(APP, 'selfcheck'), ['.mjs', '.js']),
];


// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (files.length === 0) { console.log('INVALID  check-stage1-r6:扫描文件 — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
let hits = 0;
const rawHits = [];
for (const f of files) {
  const stripped = stripComments(readFileSync(f, 'utf8'));
  const lines = stripped.split('\n');
  lines.forEach((line, idx) => {
    for (const [name, re] of PATTERNS) {
      if (re.test(line)) {
        hits += 1;
        rawHits.push(`${relative(APP, f)}:${idx + 1} [${name}] ${line.trim()}`);
      }
    }
  });
}
console.log(`[R6] 扫描 ${files.length} 个手写源文件（已剔除注释）；命中 ${hits} 处`);
for (const h of rawHits) console.log('      ' + h);
console.log(`${hits === 0 ? 'PASS' : 'FAIL'}  R6  —  子进程 / 测试运行器关键词命中 ${hits} 处`);
process.exitCode = hits === 0 ? 0 : 1;
