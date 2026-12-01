// 独立复核 · A3b 逐源重算判级 + 产物自述集合核对（不采信被验方读数）
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const L = (p) => readFileSync(ROOT + '/' + p, 'utf8').split(/\r?\n/);

// ① 源清单判级（逐行取最后一列，按 token 分类）
function srcGrades(path, re) {
  const out = { 机械: 0, 语义: 0, 其它: 0, rows: 0, ids: [] };
  for (const l of L(path)) {
    const m = re.exec(l); if (!m) continue;
    out.rows++; out.ids.push(m[1]);
    const cells = l.split('|').map((s) => s.trim()).filter((s) => s.length > 0);
    const g = cells[cells.length - 1];
    if (/机械/.test(g)) out.机械++;
    else if (/语义/.test(g)) out.语义++;
    else { out.其它++; out.ids[out.ids.length - 1] += `(<${g}>)`; }
  }
  return out;
}
const th = srcGrades('app/reports/inv-theory.md', /^\|\s*(\d{1,3})\s*\|/);
const wo = srcGrades('app/reports/inv-world.md', /^\|\s*(I-\d{2})\s*\|/);
const sd = srcGrades('app/reports/inv-stim-def.md', /^\|\s*([SD]\d{1,2})\s*\|/);
console.log('【A3b】源清单判级重算（取每行最后一列）；取数(UTC)=' + new Date().toISOString());
console.log(`  inv-theory(理论总纲) rows=${th.rows} 机械=${th.机械} 语义(含需语义)=${th.语义} 其它=${th.其它}`);
console.log(`  inv-world(世界系统)  rows=${wo.rows} 机械=${wo.机械} 语义=${wo.语义} 其它=${wo.其它}`);
console.log(`  inv-stim-def(S+D)    rows=${sd.rows} 机械=${sd.机械} 语义=${sd.语义} 其它=${sd.其它}`);

// ② 产物 L117 自述 vs ①
console.log('  产物 L117 自述：理论 35(机械 24/语义 11)｜世界 26(机械 19/语义 7)｜刺激与接口 18(机械 9/语义 9)｜定义层 15(机械 7/语义 8)');
const sdSplit = { S: { 机械: 0, 语义: 0, rows: 0 }, D: { 机械: 0, 语义: 0, rows: 0 } };
for (const l of L('app/reports/inv-stim-def.md')) {
  const m = /^\|\s*([SD])(\d{1,2})\s*\|/.exec(l); if (!m) continue;
  const cells = l.split('|').map((s) => s.trim()).filter((s) => s.length > 0);
  const g = cells[cells.length - 1];
  const k = m[1]; sdSplit[k].rows++;
  if (/机械/.test(g)) sdSplit[k].机械++; else if (/语义/.test(g)) sdSplit[k].语义++;
}
console.log(`  实测拆分：刺激与接口 rows=${sdSplit.S.rows} 机械=${sdSplit.S.机械} 语义=${sdSplit.S.语义}｜定义层 rows=${sdSplit.D.rows} 机械=${sdSplit.D.机械} 语义=${sdSplit.D.语义}`);

// ③ 产物 L103 自述「13 条来源未给判级」集合核对：列举的 id 是否真是「来源清单里无判级」
const named = ['INV-023', 'INV-031', 'INV-034', 'INV-059', 'INV-070', 'INV-071', 'INV-074', 'INV-080', 'INV-084', 'INV-090', 'INV-091', 'INV-092'];
console.log(`  L103 自述「13 条来源未给判级」，但同句列举的 id 个数=${named.length}（＋待定 INV-077 另行标注）⇒ 列举数=${named.length} vs 自述数=13`);
console.log(`  L103 又自述「79 条照抄来源清单原判级」⇒ 79+13=${79 + 13}（总表 92）；而 79+${named.length}=${79 + named.length}；92-${named.length}=${92 - named.length}`);
// 逐源、逐 id 的可核对照：把总表某 id 的判级与「其同名条目在源清单中的判级」对读
console.log('  注：本项只做「产物内部数字 vs 自身列举」的对读，不评审源清单判级本身是否恰当。');
