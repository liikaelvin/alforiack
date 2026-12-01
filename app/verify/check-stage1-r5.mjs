#!/usr/bin/env node
/**
 * app/verify/check-stage1-r5.mjs —— verifier 独立复核 **R5**（单进程、不 spawn、不用测试运行器）。
 *
 * R5：`app/src`、`app/cli`、`app/selfcheck` 中**不得残留指向旧工程 `harness/` 的路径**。
 * 判定：在这些目录的手写文件里搜子串 `harness`（大小写不敏感），0 命中 = PASS。
 * 说明：`app/node_modules` 与 `app/dist` **不在** R5 范围内（前者是依赖、后者是编译产物）。
 *
 * 退出码：0 = PASS；1 = 有残留。
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');

const targets = ['src', 'cli', 'selfcheck'].map((d) => join(APP, d));
const EXTS = ['.ts', '.mts', '.cts', '.js', '.mjs', '.cjs', '.json', '.md', '.txt'];

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (name !== 'node_modules') walk(p, acc); }
    else if (EXTS.some((e) => name.endsWith(e))) acc.push(p);
  }
  return acc;
}

let files = 0;
let totalHits = 0;
const perDir = [];
for (const dir of targets) {
  const label = relative(APP, dir);
  if (!existsSync(dir)) { perDir.push(`${label}: 目录不存在（跳过）`); continue; }
  const list = walk(dir);
  files += list.length;
  let hits = 0;
  for (const f of list) {
    const lines = readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      if (/harness/i.test(line)) {
        hits += 1;
        console.log(`HIT  ${relative(APP, f)}:${idx + 1}  ${line.trim()}`);
      }
    });
  }
  totalHits += hits;
  perDir.push(`${label}: ${list.length} 文件 / ${hits} 命中`);
}


// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (files.length === 0) { console.log('INVALID  check-stage1-r5:扫描文件 — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
console.log('[R5] 范围与命中 → ' + perDir.join(' | '));
console.log(`[R5] 合计扫描 ${files} 个文件，命中 ${totalHits} 处`);
console.log(`${totalHits === 0 ? 'PASS' : 'FAIL'}  R5  —  app/src、app/cli、app/selfcheck 中指向旧工程 harness/ 的路径残留 = ${totalHits} 处`);
process.exitCode = totalHits === 0 ? 0 : 1;
