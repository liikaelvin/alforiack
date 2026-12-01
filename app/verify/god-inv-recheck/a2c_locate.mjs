// A2·附2 · 两处真未命中引文的定位（原文对读）
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
function show(file, lo, hi, note) {
  const L = readFileSync(`${ROOT}/${file}.md`, 'utf8').split(/\r?\n/);
  console.log(`### ${file} L${lo}-L${hi}  （${note}）`);
  for (let i = lo; i <= hi && i <= L.length; i++) {
    const phys = i - 1, ctx = i;
    console.log(`  ctx L${ctx} / 物理 L${phys}: ${L[phys]}`);
  }
}
show('世界系统', 415, 424, 'INV-032 引用 L420「随机源＝每世界种子 ⊕ 段序号」');
// 宽模式全文件搜（DF-014 要求写下模式原文）
for (const pat of ['随机源', '种子', 'random', '⊕', '段序号']) {
  const re = new RegExp(pat);
  const L = readFileSync(ROOT + '/世界系统.md', 'utf8').split(/\r?\n/);
  const hits = L.map((l, i) => [i + 1, l]).filter(([, l]) => re.test(l));
  console.log(`[宽模式] 世界系统.md /${pat}/ 命中 ${hits.length} 行: ` + hits.slice(0, 6).map(([n, l]) => `物理L${n}: ${l.slice(0, 90)}`).join(' || '));
}
show('刺激与接口', 310, 325, 'INV-029 引用 L312-319「三种结果：通过／由她回应／系统拒绝」');
for (const pat of ['三种结果', '通过', '系统拒绝', '由她回应']) {
  const re = new RegExp(pat);
  const L = readFileSync(ROOT + '/刺激与接口.md', 'utf8').split(/\r?\n/);
  const hits = L.map((l, i) => [i + 1, l]).filter(([, l]) => re.test(l));
  console.log(`[宽模式] 刺激与接口.md /${pat}/ 命中 ${hits.length} 行: ` + hits.slice(0, 5).map(([n, l]) => `物理L${n}: ${l.slice(0, 90)}`).join(' || '));
}
