#!/usr/bin/env node
/**
 * app/verify/diag-heading-match.mjs
 * 成因对齐实测（task-45 补充）：CRLF / 行尾锚定 / 正则差异 三者到底各起什么作用。
 * 只读 `team/research/methods-01.md`；不修改任何 team/ 或 app/src 文件。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const DOC = resolve(APP, '..', 'team', 'research', 'methods-01.md');

const raw = readFileSync(DOC, 'utf8');
const lf = raw.replace(/\r\n?/g, '\n');
const parts = [['原始（CRLF）', raw], ['归一后（LF）', lf]];

console.log('==== 0 · 文件属性 ====');
console.log(`  bytes=${raw.length}  CR 数=${(raw.match(/\r/g) ?? []).length}  LF 数=${(raw.match(/\n/g) ?? []).length}  BOM=${raw.charCodeAt(0) === 0xfeff}`);
const crlfLines = raw.split('\n');
const lfLines = lf.split('\n');
const h1 = crlfLines.find((l) => l.startsWith('### Q1-1'));
const h1lf = lfLines.find((l) => l.startsWith('### Q1-1'));
console.log(`  首个标题行的尾字符码（CRLF 版）= ${h1.charCodeAt(h1.length - 1)}`);
console.log(`  首个标题行的尾字符码（LF 版）  = ${h1lf.charCodeAt(h1lf.length - 1)}`);

console.log('==== 1 · JS 的 `.` 是否匹配 `\\r`（实测，不凭印象）====');
const dotTests = [
  ['/^\\r$/.test("\\r")', /^\r$/.test('\r')],
  ['/^.$/.test("\\r")', /^.$/.test('\r')],
  ['/^.$/.test("\\n")', /^.$/.test('\n')],
  ['/^.$/.test("a")', /^.$/.test('a')],
  ['/^a(.*)$/.test("a\\r")', /^a(.*)$/.test('a\r')],
  ['/^a(.*)$/.test("a")', /^a(.*)$/.test('a')],
];
for (const [expr, val] of dotTests) console.log(`  ${val ? 'true ' : 'false'}  ${expr}`);

console.log('==== 2 · 我当时的正则（未删改）====');
const MINE = /^###\s+(.*)$/;
console.log('  正则字面量 = /^###\\s+(.*)$/   ；用法 = 对 text.split("\\n") 的每一行做 exec');
console.log(`  对【CRLF 行】匹配：${MINE.exec(h1) === null ? 'null（失败）' : '成功'}`);
console.log(`  对【LF   行】匹配：${MINE.exec(h1lf) === null ? 'null（失败）' : '成功'}`);
for (const [name, text] of parts) {
  let n = 0;
  for (const l of text.split('\n')) if (MINE.exec(l) !== null) n += 1;
  console.log(`  我的正则在整个文件上的命中数（${name}）= ${n}`);
}

console.log('==== 3 · expert 附录 A 的三条正则（原样复现）====');
const PATS = [
  ['patA (?m)^### (Q\\d+-\\d+)$', /^### (Q\d+-\d+)$/m],
  ['patB (?m)^### (Q\\d+-\\d+)', /^### (Q\d+-\d+)/m],
  ['patC (?m)^### (Q\\d+-\\d+)\\r?$', /^### (Q\d+-\d+)\r?$/m],
];
for (const [name, re] of PATS) {
  const count = (s) => (s.match(new RegExp(re.source, re.flags + 'g')) ?? []).length;
  console.log(`  ${name}  在 CRLF 上 = ${count(raw)}   在 LF 上 = ${count(lf)}`);
}

console.log('==== 4 · 结论用到的两个判别事实 ====');
console.log(`  (a) 我的正则去掉行尾锚定后（/^###\\s+(.*)/）在 CRLF 上命中 = ${crlfLines.filter((l) => /^###\s+(.*)/.test(l)).length}`);
console.log('  (b) expert 的 patB 在 CRLF 与 LF 上都是 37 ⇒ 无行尾锚定时 CRLF 不构成障碍');
console.log('  (c) expert 的 patA/patC 在 LF 上仍是 0 ⇒ 即使在 LF 下，其行尾锚定（要求编号后即行尾）也匹配不上带标题文字的标题行');
