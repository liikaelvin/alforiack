// 独立复核 · 终版 A3 汇总（判列含「待定」；逐源对账；照抄核账）
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const L = (p) => readFileSync(ROOT + '/' + p, 'utf8').split(/\r?\n/);
const cell = (l, i) => (l.split('|')[i] || '').trim();
const norm = (s) => {
  if (/待定/.test(s)) return '待定';
  if (/机械/.test(s) || s === 'M') return '机械';
  if (/语义/.test(s) || s === 'S') return '语义';
  return 'NONE';
};
const src = {};
for (const l of L('app/reports/inv-theory.md')) { const m = /^\|\s*(\d{1,3})\s*\|/.exec(l); if (m) src['theory:' + m[1]] = norm(cell(l, 5)); }
for (const l of L('app/reports/inv-world.md')) { const m = /^\|\s*(I-\d{2})\s*\|/.exec(l); if (m) src['world:' + m[1]] = norm(cell(l, 4)); }
for (const l of L('app/reports/inv-stim-def.md')) { const m = /^\|\s*([SD]\d{1,2})\s*\|/.exec(l); if (m) src['stim:' + m[1]] = norm(cell(l, 4)); }
const MAP = JSON.parse(readFileSync(ROOT + '/app/verify/god-inv-recheck/map.json', 'utf8'));
const tab = {};
for (const l of L('app/reports/god-block-invariants.md')) { const m = /^\|\s*(INV-\d{3})\s*\|/.exec(l); if (m) tab[m[1]] = { g: cell(l, 4), n: norm(cell(l, 4)) }; }
if (Object.keys(tab).length === 0) { console.log('FATAL 解析条数=0 ⇒ 本步无效'); process.exit(2); }
console.log('【A3 终版】取数(UTC)=' + new Date().toISOString() + '  指纹 invariants=eb98630183480c8d');
console.log(`解析条数：源清单行=${Object.keys(src).length}  总表行=${Object.keys(tab).length}`);

const tg = { 机械: 0, 语义: 0, 待定: 0, NONE: 0 };
for (const v of Object.values(tab)) tg[v.n]++;
console.log(`① 总表判列（逐行实测）：机械=${tg.机械} 语义=${tg.语义} 待定=${tg.待定} 未识别=${tg.NONE}`);
const selfOK = tg.机械 === 52 && tg.语义 === 39 && tg.待定 === 1 && tg.NONE === 0;
console.log(`   vs 自述「92＝机械 52／语义 39／待定 1」 ⇒ ${selfOK ? '自洽' : '不自洽'}`);
console.log(`   合计校验：52+39+1=${52 + 39 + 1}；表体行数=${Object.keys(tab).length} ⇒ ${52 + 39 + 1 === Object.keys(tab).length ? '加和成立' : '加和不成立'}`);

console.log('② 源清单逐源（我自己解析、不采信源件自述数字）：');
const per = {};
for (const [k, v] of Object.entries(src)) { const f = k.split(':')[0]; per[f] = per[f] || { 机械: 0, 语义: 0, 待定: 0, NONE: 0, n: 0 }; per[f].n++; per[f][v]++; }
for (const [f, c] of Object.entries(per)) console.log(`   ${f}: 行=${c.n} 机械=${c.机械} 语义=${c.语义} 待定=${c.待定} 未给=${c.NONE}`);
console.log(`   四件合计=${Object.values(per).reduce((a, b) => a + b.n, 0)}`);
const S = Object.entries(src).filter(([k]) => k.startsWith('stim:S')), D = Object.entries(src).filter(([k]) => k.startsWith('stim:D'));
const cnt = (a) => ({ n: a.length, M: a.filter(([, v]) => v === '机械').length, S: a.filter(([, v]) => v === '语义').length });
console.log(`   stim 拆分：S 段=${JSON.stringify(cnt(S))}  D 段=${JSON.stringify(cnt(D))}`);
console.log(`   vs 自述「理论 35 / 世界系统 26 / 刺激与接口 18 / 定义层 15 = 94」 ⇒ ` +
  (per.theory.n === 35 && per.world.n === 26 && cnt(S).n === 18 && cnt(D).n === 15 ? '条目数一致' : '条目数不一致'));
console.log(`   vs 自述逐源判级「theory 24/11、world 19/7、stim 9/9、def 7/8」 ⇒ 实测：theory ${per.theory.机械}/${per.theory.语义}、world ${per.world.机械}/${per.world.语义}、stim ${cnt(S).M}/${cnt(S).S}、def ${cnt(D).M}/${cnt(D).S}`);

console.log('③ 「照抄来源原判级」核账（映射表 map.json，覆盖 92 行）：');
let T100 = 0, T0 = 0; const t0 = [], d0 = [];
for (const [id, v] of Object.entries(tab)) {
  const m = MAP[id]; if (!m) { console.log(`   [!] ${id} 无映射`); continue; }
  const key = m[0] + ':' + m[1]; const s = src[key];
  if (s === undefined || s === 'NONE' || v.n === '待定') { T0++; t0.push(id + (v.n === '待定' ? '(总表待定)' : '')); continue; }
  if (s === v.n) T100++; else d0.push(`${id} 总表=${v.n} 源=${s}`);
}
console.log(`   逐字一致 T100=${T100}；源清单未给判级或总表待定 T0=${T0}；判级不同=${d0.length}`);
console.log(`   T0 明细：${t0.join(' ')}`);
if (d0.length) console.log(`   不同明细：${d0.join(' | ')}`);
console.log(`   vs 自述「79 条照抄＋13 条来源未给判级」 ⇒ 实测 ${T100}+${T0}=${T100 + T0}（自述 79+13=92）差值=${(79 - T100)}`);
console.log('④ 产物内部自述数字（原样摘录）：');
const T = L('app/reports/god-block-invariants.md');
for (const i of [2, 102, 116, 117, 118]) if (T[i]) console.log(`   L${i + 1}: ${T[i].replace(/\s+/g, ' ').slice(0, 260)}`);
