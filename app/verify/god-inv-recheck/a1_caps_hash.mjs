// 独立复核 A1 · 行数封顶 + 指纹（判据原文见 app/verify/god-inv-recheck/CRITERIA.md）
// 自写脚本；不引用被验方脚本。口径：LF 计数（\n 的个数），与 wc -l 同口径。
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ROOT = process.cwd();
const TARGETS = [
  { p: 'app/reports/god-block-invariants.md', cap: 120 },
  { p: 'app/reports/god-block-onepage.md', cap: 60 },
  { p: 'app/reports/inv-theory.md', cap: null },
  { p: 'app/reports/inv-world.md', cap: null },
  { p: 'app/reports/inv-stim-def.md', cap: null },
  { p: '理论总纲.md', cap: null },
  { p: '世界系统.md', cap: null },
  { p: '刺激与接口.md', cap: null },
  { p: '定义层.md', cap: null },
];

function countLF(buf) { let n = 0; for (const b of buf) if (b === 0x0a) n++; return n; }

console.log('【A1 行数封顶＋指纹】工具=node(node:fs/node:crypto)，口径=LF计数');
console.log('取数时间(UTC)=' + new Date().toISOString());
let parsed = 0;
const rows = [];
for (const t of TARGETS) {
  const buf = readFileSync(ROOT + '/' + t.p);
  const lf = countLF(buf);
  const sha = createHash('sha256').update(buf).digest('hex');
  const crlf = (buf.toString('latin1').match(/\r\n/g) || []).length;
  rows.push({ ...t, bytes: buf.length, lf, sha16: sha.slice(0, 16), crlf });
  parsed++;
}
// 断言解析条数 > 0（DF-013）
if (!(parsed > 0)) { console.log('FATAL 解析条数=0 ⇒ 本步无效'); process.exit(2); }
console.log('解析条数=' + parsed);
for (const r of rows) {
  const verdict = r.cap === null ? 'n/a' : (r.lf <= r.cap ? 'PASS' : 'FAIL');
  console.log(`[${verdict}] ${r.p} | LF=${r.lf} | cap=${r.cap === null ? '-' : r.cap} | bytes=${r.bytes} | CRLF=${r.crlf} | sha256_16=${r.sha16}`);
}
// 末行是否以换行结尾（影响 wc -l 与实际行数的差别）
for (const t of TARGETS.slice(0, 2)) {
  const buf = readFileSync(ROOT + '/' + t.p);
  console.log(`末字节=0x${buf[buf.length - 1].toString(16)} (${buf[buf.length - 1] === 0x0a ? 'LF结尾' : '非LF结尾'}) | ${t.p}`);
}
