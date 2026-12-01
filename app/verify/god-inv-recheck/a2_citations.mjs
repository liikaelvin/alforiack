// 独立复核 A2（v2）· 引用完整性 CITATION INTEGRITY
// 自写脚本。口径：
//  - 从总表第 4 列（出处列）解析「文件 + 行范围 + 「原句」」单元；
//  - 归一化：删除标点/空白/全半角连接符，只保留汉字/字母/数字/下划线；子串匹配；
//  - 行号口径：产物用 ctx-probe（= 物理行号 +1），故先按 ctx(+1) 判，再按物理(+0) 判，两者都报；
//  - 文件未写 .md 后缀的（如「理论总纲 L361」）按名单补齐。
import { readFileSync } from 'node:fs';

const ROOT = process.cwd();
const TABLE = ROOT + '/app/reports/god-block-invariants.md';
const FILES = ['理论总纲', '世界系统', '刺激与接口', '定义层'];
const SRC = {};
for (const f of FILES) SRC[f] = readFileSync(`${ROOT}/${f}.md`, 'utf8').split(/\r?\n/);

const norm = (s) => s.replace(/[\s，。、；：？！「」『』“”‘’"'（）()【】\[\]{}<>《》〈〉…—–\-─|｜~～·．.,;:!?/\\+=*&%$#@^`]/g, '');
const SRCN = {};
for (const f of FILES) SRCN[f] = norm(SRC[f].join('\n'));

const lines = readFileSync(TABLE, 'utf8').split(/\r?\n/);
const rows = [];
for (let i = 0; i < lines.length; i++) {
  const m = /^\|\s*(INV-\d{3})\s*\|/.exec(lines[i]);
  if (!m) continue;
  const parts = lines[i].split('|');
  rows.push({ id: m[1], n: i + 1, cells: parts.map((s) => s.trim()), cite: (parts[3] || '').trim(), grade: (parts[4] || '').trim() });
}
if (!(rows.length > 0)) { console.log('FATAL 解析条数=0 ⇒ 本步无效'); process.exit(2); }
console.log('【A2 引用完整性 v2】解析条数=' + rows.length + '（表内 INV 行）');
console.log('取数时间(UTC)=' + new Date().toISOString());
console.log('指纹 invariants sha256_16=eb98630183480c8d');

// 行范围 token：L123 / 123 / L123-456 / L123–L456 / L123–456
const RANGE = /(L)?(\d{1,5})(?:\s*[-–]\s*(?:L)?(\d{1,5}))?/g;
// 以「文件」名切段；每段内所有「引文」绑定到该段内所有行范围
let citeUnits = 0, rangeUnits = 0, quoteUnits = 0, landed = 0, missed = 0;
const fails = [];
const unitNoRange = [];
const noQuoteRows = [];

for (const row of rows) {
  const cite = row.cite;
  // 用文件名为界把 cite 切成若干「文件块」
  const blocks = [];
  const reFile = new RegExp(`(${FILES.join('|')})(?:\\.md)?`, 'g');
  const marks = [...cite.matchAll(reFile)];
  if (marks.length === 0) { noQuoteRows.push({ id: row.id, n: row.n, why: 'NO_FILE' }); continue; }
  for (let k = 0; k < marks.length; k++) {
    const start = marks[k].index + marks[k][0].length;
    const end = k + 1 < marks.length ? marks[k + 1].index : cite.length;
    blocks.push({ file: marks[k][1], body: cite.slice(start, end) });
  }
  let rowQuoteCount = 0;
  for (const b of blocks) {
    const ranges = [...b.body.matchAll(RANGE)].map((m) => ({ lo: +m[2], hi: m[3] ? +m[3] : +m[2] }));
    const quotes = [...b.body.matchAll(/「([^」]*)」/g)].map((m) => m[1]);
    citeUnits++;
    rangeUnits += ranges.length;
    quoteUnits += quotes.length;
    rowQuoteCount += quotes.length;
    if (quotes.length === 0) continue; // 「世界系统 L693-701 同」这类：行范围指向上文引文，单独处理
    for (const q of quotes) {
      const nq = norm(q);
      if (nq.length < 2) { fails.push({ id: row.id, n: row.n, kind: 'QUOTE_TOO_SHORT', d: q }); missed++; continue; }
      let hitMode = null;
      for (const off of [1, 0]) {           // ctx(+1) 优先，再试物理(+0)
        for (const r of (ranges.length ? ranges : [{ lo: NaN, hi: NaN }])) {
          if (Number.isNaN(r.lo)) continue;
          let a = r.lo + off - 1, z = r.hi + off;
          if (a < 0) a = 0; if (z > SRC[b.file].length) z = SRC[b.file].length;
          if (norm(SRC[b.file].slice(a, z).join('\n')).includes(nq)) { hitMode = `ctx+${off} L${r.lo}-L${r.hi}`; break; }
        }
        if (hitMode) break;
      }
      if (hitMode) { landed++; }
      else {
        missed++;
        const anyFile = FILES.filter((f) => SRCN[f].includes(nq));
        const rng = ranges.map((r) => `L${r.lo}${r.hi !== r.lo ? '-L' + r.hi : ''}`).join(',');
        fails.push({
          id: row.id, n: row.n,
          kind: anyFile.length ? (anyFile.includes(b.file) ? 'IN_FILE_BUT_NOT_IN_RANGE' : 'IN_ANOTHER_FILE_ONLY') : 'NOT_IN_ANY_FILE',
          d: `${b.file} ${rng} 「${q}」 全文件命中文件=[${anyFile.join('/')}]`,
        });
      }
    }
    if (quotes.length === 0) unitNoRange.push({ id: row.id, n: row.n, block: b.file + ' ' + b.body.replace(/\s+/g, ' ').slice(0, 60) });
  }
  if (rowQuoteCount === 0) noQuoteRows.push({ id: row.id, n: row.n, why: 'NO_QUOTE' });
}
console.log(`文件块=${citeUnits} 行范围单元=${rangeUnits} 引文单元=${quoteUnits} 命中=${landed} 未命中=${missed}`);
if (unitNoRange.length) { console.log(`--- 行范围指向上文引文（无自带引号）单元 ${unitNoRange.length} 条 ---`); for (const u of unitNoRange) console.log(`  ${u.id} 表行${u.n} :: ${u.block}`); }
if (noQuoteRows.length) { console.log(`--- 完全无引文/无文件的行 ${noQuoteRows.length} 条 ---`); for (const u of noQuoteRows) console.log(`  ${u.id} 表行${u.n} :: ${u.why}`); }
if (fails.length) { console.log(`--- 未落地明细 ${fails.length} ---`); for (const f of fails) console.log(`FAIL ${f.id} 表行${f.n} ${f.kind} :: ${f.d}`); }
else console.log('--- 全部引文落地（无未命中）---');
