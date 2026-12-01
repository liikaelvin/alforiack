// check-ts-refs.mjs — .ts 引用审计（只读；治 F4 根因：`.ts` 行号漂）。用法：node app/selfcheck/check-ts-refs.mjs [被扫.md ...] [--strict] ｜ --selftest
// 判据（原文）：扫「.ts 文件:行号」与「符号名」引用；验行号存在且含该符号或全文有该符号；不符即报；负控制 ≥2
// 五态：HIT＝该行含符号｜DRIFT＝全文有符号但不在该行（行号已漂，判据上算过）｜FAIL＝文件缺／行号越界／符号全无｜BARE＝无符号名可验｜AMBIG＝裸基名多处同名，无法判定。退出码：0＝无 FAIL；1＝有 FAIL（--strict：DRIFT 也算红）；2＝selftest 不符
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'; import { join } from 'node:path';
const ROOT = process.cwd(), DEF = ['team/spec-ui-answers.md'], cache = new Map();
const A = /`([^`\n]*?)`\s*:\s*(\d{1,5})(?:\s*[–\-−~]\s*(\d{1,5}))?/g;   // `路径.ts`:N ／ `路径.ts`:N–M
const B = /`([^`\n]*?\.ts):(\d{1,5})(?:\s*[–\-−]\s*(\d{1,5}))?`?/g;    // `路径.ts:N`
const C = /`:\s*(\d{1,5})(?:\s*[–\-−]\s*(\d{1,5}))?`/g;                 // `:N`（承前同件）
const W = /^[^`「」|。；\n↔→＋+]{0,10}?[`「]([^`」\n]{1,200})[`」]/;      // 行号后 ≤10 字内符号名：`sym` 或「sym」
const symAfter = (s, end) => { const w = s.slice(end), m = w.match(W); if (!m) return '';
  return !m[1].trim() || /\.(ts|tsx|md|js|json)$/i.test(m[1]) || /^:\s*\d/.test(w.slice(m[0].length)) ? '' : m[1].trim(); }; // 挡「把下条引用的路径当符号」
const idx = new Map();   // 裸基名索引：`ui-api.ts` 这类无目录引用 → app/ 下同名唯一者
(function walk(d) { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = d + '/' + e.name;
  if (e.isDirectory()) { if (!/^(node_modules|dist|\.git)$/.test(e.name)) walk(p); } else if (/\.ts$/.test(e.name)) idx.set(e.name, [...(idx.get(e.name) || []), p]); } })('app');
function lines(rel) { if (!cache.has(rel)) { const p = join(ROOT, rel); cache.set(rel, existsSync(p) ? readFileSync(p, 'utf8').split(/\r?\n/) : null); } return cache.get(rel); }
function refs(line) {   // 一行内全部引用，按出现顺序：① `路径.ts`:N ② `路径.ts:N` ③ `:N`（承前一同件路径）
  const raw = [];
  for (const [re, kind, g] of [[A, 'path', 2], [B, 'path', 2], [C, 'rel', 1]]) { re.lastIndex = 0; let m;
    while ((m = re.exec(line))) raw.push({ i: m.index, kind, path: kind === 'path' ? m[1] : '', a: +m[g], b: +m[g + 1] || 0, end: m.index + m[0].length }); }
  raw.sort((x, y) => x.i - y.i); let last = '';
  for (const r of raw) { if (r.kind === 'path') { if (!/\.ts$/.test(r.path)) { r.path = ''; continue; } last = r.path; } else r.path = last;
    if (r.path) r.sym = symAfter(line, r.end); }
  return raw.filter((r) => r.path);
}
// 判据：行号存在 且（该行含符号 ∨ 全文含符号）⇒ 通过；否则报
function judge(r) {
  if (!r.path.includes('/')) { const a = idx.get(r.path) || [];
    if (a.length !== 1) return { v: a.length ? 'AMBIG' : 'FAIL', why: a.length ? `裸基名同名 ${a.length} 处` : '文件不存在' }; r.path = a[0]; }
  const L = lines(r.path), max = r.b || r.a;
  if (!L || !(r.a >= 1) || max > L.length) return { v: 'FAIL', why: L ? `行号越界（文件仅 ${L.length} 行）` : '文件不存在' };
  if (!r.sym) return { v: 'BARE', why: '无符号名（只验行号存在）' };
  if ((L[r.a - 1] || '').includes(r.sym)) return { v: 'HIT', why: '该行含符号' };
  const k = L.findIndex((s) => s.includes(r.sym));
  return k >= 0 ? { v: 'DRIFT', why: `该行无符号；全文首现 L${k + 1}` } : { v: 'FAIL', why: '全文无该符号' };
}
function audit(files) {
  const rows = [], tally = { HIT: 0, DRIFT: 0, FAIL: 0, BARE: 0, AMBIG: 0 };
  for (const f of files) { const L = lines(f);
    if (!L) { rows.push({ md: f, ln: 0, path: f, a: 0, sym: '', v: 'FAIL', why: '被扫 .md 不存在' }); continue; }
    L.forEach((line, i) => { for (const r of refs(line)) { const j = judge(r); rows.push({ md: f, ln: i + 1, path: r.path, a: r.b ? `${r.a}–${r.b}` : r.a, sym: r.sym || '', v: j.v, why: j.why }); } }); }
  for (const r of rows) tally[r.v]++; return { rows, tally };
}
function selftest() {   // 负控制：正例 1 ＋ 负例 4（行号漂／符号全无／行号越界／缺文件）；夹具只落 _tmp/ts-refs/
  const D = '_tmp/ts-refs', ref = (n, s) => '`' + D + '/fixture.ts`:' + n + '「' + s + '」';
  mkdirSync(join(ROOT, D), { recursive: true });
  writeFileSync(join(ROOT, D, 'fixture.ts'), '// 夹具\nexport const ALPHA = 1;\nconst BETA = 2;\nconst GAMMA = 3;\nconst DELTA = 4;\nexport { ALPHA };\n');
  writeFileSync(join(ROOT, D, 'fixture.md'), ['| 正例 | ' + ref(2, 'ALPHA') + ' |', '| 负例1 行号漂 | ' + ref(5, 'ALPHA') + ' |',
    '| 负例2 符号全无 | ' + ref(2, 'NOSUCH_SYMBOL') + ' |', '| 负例3 行号越界 | ' + ref(99, 'ALPHA') + ' |', '| 负例4 缺文件 | `' + D + '/nope.ts`:1「X」 |'].join('\n'));
  const { rows, tally } = audit([`${D}/fixture.md`]), want = { HIT: 1, DRIFT: 1, FAIL: 3, BARE: 0, AMBIG: 0 };
  const ok = Object.keys(want).every((k) => tally[k] === want[k]);
  console.log(`[selftest] 期望 ${JSON.stringify(want)}｜实得 ${JSON.stringify(tally)} ⇒ ${ok ? '正负分明，检查有效' : '不符'}`);
  for (const r of rows) console.log(`  ${r.v.padEnd(5)} ${r.path}:${r.a}「${r.sym}」 ${r.why}`);
  return ok ? 0 : 2;
}
const args = process.argv.slice(2), files = args.filter((a) => !a.startsWith('--')), isST = args.includes('--selftest');
if (isST) process.exit(selftest());
const { rows, tally } = audit(files.length ? files : DEF);
for (const r of rows) console.log(`${r.v.padEnd(5)} ${r.md}:${r.ln} → ${r.path}:${r.a}${r.sym ? `「${r.sym}」` : ''} — ${r.why}`);
console.log(`\n读数：引用 ${rows.length} 条｜HIT ${tally.HIT}｜DRIFT ${tally.DRIFT}｜FAIL ${tally.FAIL}｜BARE ${tally.BARE}｜AMBIG ${tally.AMBIG}`);
process.exit(tally.FAIL || (tally.DRIFT && args.includes('--strict')) ? 1 : 0);
