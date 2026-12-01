// 独立复核 · A3d 计数三口径对账（源清单 / 总表逐行 / 产物自述）
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const L = (p) => readFileSync(ROOT + '/' + p, 'utf8').split(/\r?\n/);
const g = (l, i) => (l.split('|')[i] || '').trim();
const N = (s) => /机械/.test(s) ? '机械' : ((/语义/.test(s) || s === 'S') ? '语义' : (/^M$/.test(s) ? '机械' : 'NONE'));

// 源清单判级
const src = {};
for (const l of L('app/reports/inv-theory.md')) { const m = /^\|\s*(\d{1,3})\s*\|/.exec(l); if (m) src['理论总纲#' + m[1]] = N(g(l, 5)); }
for (const l of L('app/reports/inv-world.md')) { const m = /^\|\s*(I-\d{2})\s*\|/.exec(l); if (m) src['世界系统#' + m[1]] = N(g(l, 4)); }
for (const l of L('app/reports/inv-stim-def.md')) { const m = /^\|\s*([SD]\d{1,2})\s*\|/.exec(l); if (m) src['刺激与接口/定义层#' + m[1]] = N(g(l, 5)); }
const srcByFile = { 理论总纲: [], 世界系统: [], 刺激与接口: [], 定义层: [] };
for (const [k, v] of Object.entries(src)) {
  const f = k.startsWith('理论') ? '理论总纲' : k.startsWith('世界') ? '世界系统' : (k.includes('#S') ? '刺激与接口' : '定义层');
  srcByFile[f].push(v);
}
console.log('【A3d-1】源清单判级（我自己的口径）');
for (const [f, arr] of Object.entries(srcByFile)) {
  const m = arr.filter((x) => x === '机械').length, s = arr.filter((x) => x === '语义').length;
  console.log(`  ${f}: 条目=${arr.length} 机械=${m} 语义=${s} 未给=${arr.filter((x) => x === 'NONE').length}`);
}
console.log(`  四件合计=${Object.values(srcByFile).reduce((a, b) => a + b.length, 0)}`);

// 总表判级 + 主源归属
const MAPFILE = {};
const add = (id, f) => { MAPFILE[id] = f; };
['INV-001', 'INV-002', 'INV-003', 'INV-004', 'INV-005', 'INV-008', 'INV-009', 'INV-010', 'INV-011', 'INV-012', 'INV-013', 'INV-014', 'INV-015', 'INV-016', 'INV-017', 'INV-018', 'INV-019', 'INV-043', 'INV-044', 'INV-045', 'INV-046', 'INV-047', 'INV-048', 'INV-049', 'INV-050', 'INV-051', 'INV-052', 'INV-053', 'INV-054', 'INV-055', 'INV-056', 'INV-086', 'INV-087', 'INV-092', 'INV-091'].forEach((i) => add(i, '理论总纲'));
for (let n = 0; n < 20; n++) add('INV-' + String(57 + n).padStart(3, '0'), '刺激与接口');
['INV-006', 'INV-007', 'INV-027', 'INV-029', 'INV-028', 'INV-038', 'INV-039', 'INV-040', 'INV-041'].forEach((i) => add(i, '刺激与接口')); // INV-006/007 并列，主源标为刺激与接口（并列）
add('INV-077', '世界系统');
for (let n = 0; n < 15; n++) add('INV-' + String(78 + n).padStart(3, '0'), '定义层');
for (const i of ['INV-020', 'INV-021', 'INV-022', 'INV-023', 'INV-024', 'INV-025', 'INV-026']) add(i, '定义层');
for (let n = 30; n <= 37; n++) add('INV-' + String(n).padStart(3, '0'), '世界系统');
for (const i of ['INV-064', 'INV-065', 'INV-066', 'INV-067', 'INV-068', 'INV-069', 'INV-070', 'INV-071', 'INV-072', 'INV-073', 'INV-074', 'INV-075', 'INV-076', 'INV-088', 'INV-089', 'INV-090']) add(i, '世界系统');
for (let n = 42; n <= 42; n++) add('INV-' + String(n).padStart(3, '0'), '世界系统');
const tab = {};
for (const l of L('app/reports/god-block-invariants.md')) { const m = /^\|\s*(INV-\d{3})\s*\|/.exec(l); if (m) tab[m[1]] = N(g(l, 4)); }
console.log('【A3d-2】总表逐行判级按「主源件」归并（我自己的归属表）');
const perFile = {};
for (const [id, gr] of Object.entries(tab)) {
  const f = MAPFILE[id] || '未归属';
  perFile[f] = perFile[f] || { 机械: 0, 语义: 0, 待定: 0, 其它: 0, n: 0 };
  perFile[f].n++;
  if (gr in perFile[f]) perFile[f][gr]++; else perFile[f].其它++;
}
for (const [f, c] of Object.entries(perFile)) console.log(`  ${f}: 总表条目=${c.n} 机械=${c.机械} 语义=${c.语义} 待定=${c.待定} 其它=${c.其它}`);
console.log('  产物 L117 自述：理论 35(24/11)｜世界 26(19/7)｜刺激与接口 18(9/9)｜定义层 15(7/8)');
console.log('\n【A3d-3】「照抄来源原判级」核账（除待定 INV-077）');
const ids = Object.keys(tab).filter((i) => i !== 'INV-077');
let same = 0, none = 0, diff = 0; const diffL = [];
for (const id of ids) {
  const key = Object.keys(src).find((k) => k.includes('#' + (id === '' ? '' : ''))) || null;
  void key;
}
// 用 MAP 明确对应（与 a3c 同表，取主源）
const MAP = JSON.parse(readFileSync(ROOT + '/app/verify/god-inv-recheck/map.json', 'utf8'));
for (const [id, [f, num]] of Object.entries(MAP)) {
  if (id === 'INV-077') continue;
  const key = f === 'theory' ? '理论总纲#' + num : f === 'world' ? '世界系统#' + num : '刺激与接口/定义层#' + num;
  const s = src[key];
  if (!s || s === 'NONE') { none++; continue; }
  if (s === tab[id]) same++; else { diff++; diffL.push(`${id} 总表=${tab[id]} 源=${s}(${key})`); }
}
console.log(`  源清单有判级的条目中：与总表相同=${same} 不同=${diff}；源清单未给判级=${none}（待定 INV-077 已单列）`);
if (diffL.length) { console.log('  不同明细（前 20）:'); for (const d of diffL.slice(0, 20)) console.log('   ' + d); }
