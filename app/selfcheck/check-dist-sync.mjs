#!/usr/bin/env node
/**
 * app/selfcheck/check-dist-sync.mjs —— **`dist` 与 `src` 一一对应**检查(团队规矩)
 *
 * ## 为什么有这条
 * **删除源码后 `dist` 会留下孤儿产物**(构建不清 `outDir`)⇒ **"代码里没有的东西,产物里还在"**,
 * 后人会读错 —— 属「**过期条目勿引**」的同族。
 * ⇒ 规矩:**构建前清 `outDir`**,或**每次构建后跑本脚本**核对一一对应。
 *
 * ## 判定(三类产物都核,**与 verifier 报的 9 个残留同口径**)
 * 源:`app/src/**` 的 `.ts`(**不含 `*.d.ts`**;它们不产生 `.js`)。
 * 产物:`app/dist/**` 的 `.js` ＋ `.d.ts` ＋ `.js.map`。
 * - **孤儿** = 有产物、无对应源 ⇒ 不通过;**缺失** = 有源、无产物 ⇒ 不通过。
 *
 * R9:源文件数必须 > 0(否则"零对零"会真空通过)。
 *
 * 运行:`node app/selfcheck/check-dist-sync.mjs`
 * 退出码:0 一一对应 · 1 不一致 · 2 前置不满足。
 */

import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));

/** 递归收集文件(相对路径,统一用 `/`)。 */
function collect(root, predicate) {
  const out = [];
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules') stack.push(full);
      } else if (entry.isFile() && predicate(entry.name)) {
        out.push(relative(root, full).split('\\').join('/'));
      }
    }
  }
  return out.sort();
}

const sources = collect(SRC, (name) => name.endsWith('.ts') && !name.endsWith('.d.ts'));
if (sources.length === 0) {
  console.error('[dist-sync] R9 前置不满足:源文件数为 0(拒绝真空通过)');
  process.exit(2);
}

const expected = {
  js: new Set(sources.map((file) => file.replace(/\.ts$/, '.js'))),
  dts: new Set(sources.map((file) => file.replace(/\.ts$/, '.d.ts'))),
  map: new Set(sources.map((file) => file.replace(/\.ts$/, '.js.map'))),
};
const distFiles = collect(DIST, (name) => name.endsWith('.js') || name.endsWith('.d.ts') || name.endsWith('.js.map'));
const actual = {
  js: distFiles.filter((file) => file.endsWith('.js')),
  dts: distFiles.filter((file) => file.endsWith('.d.ts')),
  map: distFiles.filter((file) => file.endsWith('.js.map')),
};

const actualSets = {
  js: new Set(actual.js),
  dts: new Set(actual.dts),
  map: new Set(actual.map),
};
const report = [];
let bad = 0;
for (const kind of ['js', 'dts', 'map']) {
  const orphans = actual[kind].filter((file) => !expected[kind].has(file)).sort();
  const missing = [...expected[kind]].filter((file) => !actualSets[kind].has(file)).sort();
  if (orphans.length > 0) {
    report.push(`[dist-sync] **孤儿 .${kind}**(${orphans.length}):${orphans.join(', ')}`);
  }
  if (missing.length > 0) {
    report.push(`[dist-sync] **缺失 .${kind}**(${missing.length}):${missing.join(', ')}`);
  }
  bad += orphans.length + missing.length;
}

console.log(`[dist-sync] 源 .ts=${sources.length};dist .js=${actual.js.length};.d.ts=${actual.dts.length};.js.map=${actual.map.length}`);
for (const line of report) console.log(line);
console.log(`[dist-sync] ${bad === 0 ? 'PASS' : 'FAIL'} —— 一一对应=${String(bad === 0)}`);
process.exitCode = bad === 0 ? 0 : 1;
