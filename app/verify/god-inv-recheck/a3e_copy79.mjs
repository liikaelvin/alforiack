// 独立复核 · A3e 「照抄来源原判级」逐条对账（精确键位）
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const L = (p) => readFileSync(ROOT + '/' + p, 'utf8').split(/\r?\n/);
const cell = (l, i) => (l.split('|')[i] || '').trim();
const norm = (s) => /机械/.test(s) ? '机械' : ((/语义/.test(s) || s === 'S') ? '语义' : (s === 'M' ? '机械' : 'NONE'));
const src = {}, srcFile = {};
for (const l of L('app/reports/inv-theory.md')) { const m = /^\|\s*(\d{1,3})\s*\|/.exec(l); if (m) src['theory:' + m[1]] = norm(cell(l, 5)); }
for (const l of L('app/reports/inv-world.md')) { const m = /^\|\s*(I-\d{2})\s*\|/.exec(l); if (m) src['world:' + m[1]] = norm(cell(l, 4)); }
for (const l of L('app/reports/inv-stim-def.md')) { const m = /^\|\s*([SD]\d{1,2})\s*\|/.exec(l); if (m) src['stim:' + m[1]] = norm(cell(l, 5)); }
const tab = {}, tabRows = [];
for (let i = 0; i < L('app/reports/god-block-invariants.md').length; i++) {
  const l = L('app/reports/god-block-invariants.md')[i];
  const m = /^\|\s*(INV-\d{3})\s*\|/.exec(l); if (m) { tab[m[1]] = norm(cell(l, 4)); tabRows.push(m[1]); }
}
const MAP = JSON.parse(readFileSync(ROOT + '/app/verify/god-inv-recheck/map.json', 'utf8'));
const miss = [], ok = [], diff = [];
for (const [id, [f, num]] of Object.entries(MAP)) {
  const v = src[f + ':' + num];
  if (v === undefined) { miss.push(`${id}→${f}:${num}(键不存在)`); continue; }
  if (v === 'NONE') { miss.push(`${id}→${f}:${num}(源清单未给判级)`); continue; }
  if (v === tab[id]) ok.push(`${id}=${v}`); else diff.push(`${id} 总表=${tab[id]} 源=${v}(${f}:${num})`);
}
console.log(`【A3e】映射覆盖=${Object.keys(MAP).length}（总表行数=${tabRows.length}）`);
console.log(`  照抄一致=${ok.length}  判级不同=${diff.length}  源清单未给判级/无键=${miss.length}`);
const noGrade = miss.filter((x) => x.includes('未给判级'));
console.log(`  其中「源清单确实未给判级」=${noGrade.length}: ${noGrade.join(' ')}`);
const hardMiss = miss.filter((x) => !x.includes('未给判级'));
console.log(`  其中「键不存在(映射表有误)」=${hardMiss.length}: ${hardMiss.join(' ')}`);
if (diff.length) { console.log('  判级不同明细:'); for (const d of diff) console.log('   ' + d); }
console.log(`  产物 L103 自述：79 条照抄 / 13 条来源未给判级 / 1 条待定`);
console.log(`  实测：照抄一致=${ok.length} / 源清单未给判级=${noGrade.length} / 待定=1 ⇒ 79+13+? 与实测对照`);
// 多源覆盖：源清单有 94 行，总表 92 行，逐源覆盖计数
const byFile = {};
for (const k of Object.keys(src)) { const f = k.split(':')[0]; byFile[f] = (byFile[f] || 0) + 1; }
console.log('  源清单逐源行数=' + JSON.stringify(byFile));
