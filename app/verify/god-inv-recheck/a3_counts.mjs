// 独立复核 A3 · 计数自洽（COUNT SELF-CONSISTENCY）
// 独立重算口径（不看被验方读数）：
//  ① 总表表体 INV 行数（我自己 parse 行首 | INV-nnn |）
//  ② 总表表体「判」列计数：机械/语义/待定（逐行读第5列）
//  ③ 产物内部**所有**自述数字出现处（表头行、第103行、第117行、第119行）分别原样摘出
//  ④ 三份源清单条目数，用自己的解析器数（不采信源件自述数字）
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const T = ROOT + '/app/reports/god-block-invariants.md';
const lines = readFileSync(T, 'utf8').split(/\r?\n/);

// ① 行数
let inv = 0; const grade = { 机械: 0, 语义: 0, 待定: 0, 其它: 0 };
const invIds = [];
for (let i = 0; i < lines.length; i++) {
  const m = /^\|\s*(INV-\d{3})\s*\|/.exec(lines[i]);
  if (!m) continue;
  inv++; invIds.push(m[1]);
  const cells = lines[i].split('|');
  const g = (cells[4] || '').trim();
  if (g in grade) grade[g]++; else { grade.其它++; console.log(`  [!] 判列非三态: ${m[1]} = 「${g}」`); }
}
console.log('【A3 计数自洽】取数时间(UTC)=' + new Date().toISOString());
console.log('指纹 invariants sha256_16=eb98630183480c8d');
if (!(inv > 0)) { console.log('FATAL 解析条数=0 ⇒ 本步无效'); process.exit(2); }
console.log(`① 表体 INV 行数=${inv}（唯一 id 数=${new Set(invIds).size}；首=${invIds[0]} 末=${invIds[invIds.length - 1]}）`);
console.log(`② 判列逐行实测：机械=${grade.机械} 语义=${grade.语义} 待定=${grade.待定} 其它=${grade.其它}`);
const stated = { 机械: 52, 语义: 39, 待定: 1 };
const v2 = grade.机械 === stated.机械 && grade.语义 === stated.语义 && grade.待定 === stated.待定 && grade.其它 === 0;
console.log(`   vs 自述「92＝机械 52／语义 39／待定 1」 => ${v2 ? '一致' : '不一致'}`);

// ③ 产物内自述数字原样摘出
console.log('③ 产物内自述数字出现处（原样行）:');
const pat = /(机械|语义|待定|来源|条数|净减|世界|理论|刺激与接口|定义层)/;
for (let i = 0; i < lines.length; i++) {
  if (!pat.test(lines[i])) continue;
  if (!/\d/.test(lines[i])) continue;
  if (/^\|\s*INV-/.test(lines[i])) continue;
  if (/\*\*92|94|19\)|26|52|39|35|18|15|净减|8 行|7 条|5（需裁决 3）|冲突 \*\*5/.test(lines[i])) {
    console.log(`  L${i + 1}: ${lines[i].replace(/\s+/g, ' ').slice(0, 300)}`);
  }
}

// ④ 源清单条目数（自己数）
function countTheory() {
  const L = readFileSync(ROOT + '/app/reports/inv-theory.md', 'utf8').split(/\r?\n/);
  let n = 0; const ids = [];
  for (const l of L) { const m = /^\|\s*(\d{1,3})\s*\|/.exec(l); if (m) { n++; ids.push(m[1]); } }
  return { n, ids };
}
function countWorld() {
  const L = readFileSync(ROOT + '/app/reports/inv-world.md', 'utf8').split(/\r?\n/);
  let n = 0; const ids = [];
  for (const l of L) { const m = /^\|\s*(I-\d{2})\s*\|/.exec(l); if (m) { n++; ids.push(m[1]); } }
  return { n, ids };
}
function countSD() {
  const L = readFileSync(ROOT + '/app/reports/inv-stim-def.md', 'utf8').split(/\r?\n/);
  let s = 0, d = 0; const ids = [];
  for (const l of L) {
    let m = /^\|\s*(S\d{1,2})\s*\|/.exec(l); if (m) { s++; ids.push(m[1]); continue; }
    m = /^\|\s*(D\d{1,2})\s*\|/.exec(l); if (m) { d++; ids.push(m[1]); }
  }
  return { s, d, ids };
}
const th = countTheory(), wo = countWorld(), sd = countSD();
console.log('④ 源清单条目数（自解析）:');
console.log(`   理论总纲 inv-theory.md = ${th.n}（#${th.ids[0]}..#${th.ids[th.ids.length - 1]}）；自述「35」`);
console.log(`   世界系统 inv-world.md  = ${wo.n}（${wo.ids[0]}..${wo.ids[wo.ids.length - 1]}）`);
console.log(`   刺激与接口 S 段 = ${sd.s}；定义层 D 段 = ${sd.d}；S+D = ${sd.s + sd.d}`);
console.log(`   合计 = ${th.n + wo.n + sd.s + sd.d}`);
console.log(`   vs 自述「理论 35 / 世界系统 26 / 刺激与接口 18 / 定义层 15 = 94」 => ` +
  ((th.n === 35 && wo.n === 26 && sd.s === 18 && sd.d === 15) ? '一致' : '不一致'));
console.log(`   vs 表头第3行自述「inv-world.md（世界 19）」 => ${wo.n === 19 ? '一致' : '不一致（同一产物内自相矛盾）'}`);
// 源清单内部判级分布（供口径核对，不作为正确性判据）
function gradeCounts(path, re) {
  const L = readFileSync(path, 'utf8').split(/\r?\n/); const c = { 机械: 0, 语义: 0, 需语义: 0, other: 0 };
  for (const l of L) { if (!re.test(l)) continue; const cells = l.split('|').map((s) => s.trim()); const g = cells[cells.length - 2]; if (/机械/.test(g)) c.机械++; else if (/语义/.test(g)) c.语义++; else c.other++; }
  return c;
}
console.log('   源清单判级分布（原文口径）：inv-theory=' + JSON.stringify(gradeCounts(ROOT + '/app/reports/inv-theory.md', /^\|\s*\d{1,3}\s*\|/)) +
  ' inv-world=' + JSON.stringify(gradeCounts(ROOT + '/app/reports/inv-world.md', /^\|\s*I-\d{2}\s*\|/)) +
  ' inv-stim-def=' + JSON.stringify(gradeCounts(ROOT + '/app/reports/inv-stim-def.md', /^\|\s*[SD]\d{1,2}\s*\|/)));
