#!/usr/bin/env node
// 机检：impl-miss-*.md 声称覆盖的条目能否锚回主表（只读；--strict 时锚不回>0 ⇒ 1）。条目段＝报告内 `### ` 小节
// （读数/未决类标题跳过；无小节则整份为一段）。三锚：行锚＝主表文件名+L/第/冒号+行号（须为表行）；片锚＝同一行
// 片码+L号段（须落在该片条目区间）；格锚＝引号内含︱的引格（归一后须为≥12字主表原文子串）。三态：锚上＝任一成立；
// 锚不回＝锚料全不成立或整段无主表锚引；无法判定＝提到主表却无可判定位。
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MASTER = join(ROOT, 'app/reports/design-code-pending-master.md'), DIR = join(ROOT, 'app/reports'), ARCH = join(ROOT, 'app/reports/archive');
const PIAN = ['DL', 'VA', 'PA', 'PB', 'PC', 'DD', 'AFA', 'AFB', 'MEM', 'SA', 'SB', 'SC', 'WS', 'WP', 'WT', 'DY', 'IL', 'RI', 'FM', 'PL', 'PRA', 'PRB'];
const SKIP = /^###\s+(实跑|回归|证据|自验|未决|断言|负控制|指纹|交付物|增行|口径|核对|登记|豁免|总结|附|引用|交付|重复性)/;
const norm = (s) => s.replace(/[`\s*_>｜︱·…]/g, ''), sha16 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
function buildMaster(text) {
  const lines = text.split(/\r?\n/), row = new Map(), idx = new Map(); let cur = null;
  lines.forEach((ln, i) => {
    const n = i + 1, sum = ln.match(/^\|\s*([A-Z]{2,3})\s*\|\s*\d+\s*\|\s*\d+\s*\|/);
    if (sum) return row.set(n, sum[1]);
    if (!ln.startsWith('<tr>')) return;
    const td = [...ln.matchAll(/<td>(.*?)<\/td>/g)].map((x) => x[1]);
    if (PIAN.includes(td[0])) cur = td[0];
    row.set(n, cur);
    for (const cell of (td[2] || '').split('<br>')) {
      const mm = cell.match(/L(\d+)(?:~L(\d+))?/);
      if (!mm || !cur) continue;
      const lo = +mm[1], hi = +(mm[2] || mm[1]);
      if (!idx.has(cur)) idx.set(cur, []);
      idx.get(cur).push({ lo, hi, line: n });
    }
  });
  return { lines, row, idx, full: norm(text) };
}
function blocks(text) {
  const lines = text.split(/\r?\n/), at = [];
  lines.forEach((l, i) => { if (/^###\s+\S/.test(l) && !SKIP.test(l)) at.push(i); });
  if (!at.length) return [{ label: '（全文）', text }];
  return at.map((a) => {
    let e = a + 1;
    while (e < lines.length && !/^#{2,4}\s/.test(lines[e])) e += 1;
    return { label: lines[a].replace(/^###\s+/, '').slice(0, 44), text: lines.slice(a, e).join('\n') };
  });
}
function classify(text, M) {
  const ok = [], bad = [], put = (v, h) => (h ? ok : bad).push(v);
  for (const m of text.matchAll(/design-code-pending-master\.md[^\n]{0,40}?(?:L|第\s*|:)\s*(\d+)/g)) put({ via: `行锚 L${m[1]}`, raw: m[0] }, M.row.has(+m[1]));
  for (const line of text.split('\n')) {
    const codes = PIAN.filter((c) => new RegExp(`(^|[^A-Za-z0-9_])${c}([^A-Za-z0-9_]|$)`).test(line));
    if (!codes.length) continue;
    for (const m of line.matchAll(/L(\d+)(?:~L?(\d+))?/g)) {
      const lo = +m[1], hi = +(m[2] || m[1]);
      put({ via: `片锚 ${codes.join('/')} L${lo}${hi > lo ? '~L' + hi : ''}`, raw: m[0] }, codes.some((c) => (M.idx.get(c) || []).some((e) => e.lo <= hi && lo <= e.hi)));
    }
  }
  for (const m of text.matchAll(/[`「]([^`」\n]{6,})[`」]/g)) {
    if (!m[1].includes('︱')) continue;
    const q = norm(m[1]);
    put({ via: `格锚 ${q.slice(0, 20)}`, raw: m[0], quote: true }, q.length >= 12 && M.full.includes(q));
  }
  return { ok, bad, status: ok.length ? '锚上' : bad.length || !/design-code-pending-master\.md/.test(text) ? '锚不回' : '无法判定' };
}
// 扫描面：`app/reports/` 与 `app/reports/archive/` **两处都扫**（收敛后旧报告移入 archive，覆盖不降）
const listDir = (dir, prefix) => { try { return readdirSync(dir).filter((f) => /^impl-miss-.*\.md$/.test(f)).sort().map((f) => [prefix + f, join(dir, f)]); } catch { return []; } };
const masterText = readFileSync(MASTER, 'utf8'), M = buildMaster(masterText), files = [...listDir(DIR, ''), ...listDir(ARCH, 'archive/')];
const rows = [], agg = { 锚上: 0, 锚不回: 0, 无法判定: 0 };
for (const [f, p] of files) for (const b of blocks(readFileSync(p, 'utf8'))) {
  const r = classify(b.text, M);
  agg[r.status] += 1;
  rows.push({ file: f, label: b.label, status: r.status, ok: r.ok, bad: r.bad });
}
const fileOk = new Set(rows.filter((r) => r.status === '锚上').map((r) => r.file));
console.log(`[master-anchor] 报告级：锚上=${fileOk.size} 未锚=${files.length - fileOk.size}`);
console.log(`[master-anchor] 主表=${MASTER} 行数=${M.lines.length} 片=${M.idx.size} sha16=${sha16(masterText)}`);
console.log(`[master-anchor] 报告=${files.length} 条目=${rows.length} 锚上=${agg['锚上']} 锚不回=${agg['锚不回']} 无法判定=${agg['无法判定']}`);
for (const r of rows.filter((x) => x.status !== '锚上')) console.log(`[${r.status}] ${r.file} :: ${r.label} :: ${r.ok[0]?.via || r.bad[0]?.via || '无主表锚引'}`);
// 负控制：锚料单独成文（正控先立），只改锚料不改口径，不写盘
const pick = (f) => rows.find((r) => r.ok.some(f)), nc = [], lh = pick((h) => h.via.startsWith('行锚'))?.ok.find((x) => x.via.startsWith('行锚')), ch = pick((h) => h.quote)?.ok.find((x) => x.quote);
if (lh) nc.push(['PC1 孤行锚⇒锚上', classify(lh.raw, M).status === '锚上'], ['NC1 行锚号篡改⇒不得锚上', classify(lh.raw.replace(/\d+/, '99999'), M).status === '锚不回']);
if (ch) nc.push(['PC2 孤引格⇒锚上', classify(ch.raw, M).status === '锚上'], ['NC2 引格篡改⇒不得锚上', classify(ch.raw.slice(0, -1) + '篡改' + ch.raw.slice(-1), M).status !== '锚上']);
nc.push(['NC3 无锚料⇒锚不回', classify('本单落三条结构实现，未引任何清单。', M).status === '锚不回'], ['NC4 编造片+行号⇒锚不回', classify('WS 片 L999999~L999999', M).status === '锚不回']);
nc.forEach(([n, p]) => console.log(`${p ? 'PASS' : 'FAIL'} ${n}`));
const failed = nc.filter(([, p]) => !p).length, fin = `[master-anchor] nc=${nc.length} failed=${failed} script_sha16=${sha16(readFileSync(fileURLToPath(import.meta.url), 'utf8'))}`;
console.log(fin); if (failed || (process.argv.includes('--strict') && agg['锚不回'] > 0)) process.exit(failed ? 2 : 1);
