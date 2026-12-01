// 独立复核 · A2b-v3 两处「两口径皆未落地」引文的更宽模式复核（DF-014）
// 宽模式原文：只保留 汉字/字母/数字/下划线（[^\u4e00-\u9fa5A-Za-z0-9_] 全部删除），
//             即在标点/空白/全半角/粗体标记/表格竖线上放宽到极限；只有「字」的增删改会红。
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const SRC = {};
for (const f of ['理论总纲', '世界系统', '刺激与接口', '定义层']) SRC[f] = readFileSync(`${ROOT}/${f}.md`, 'utf8').split(/\r?\n/);
const wide = (s) => s.replace(/[^\u4e00-\u9fa5A-Za-z0-9_]/g, '');
const cases = [
  { id: 'INV-029', file: '刺激与接口', lo: 312, hi: 319, q: '三种结果：通过／由她回应／系统拒绝', bad: '三种结果：通过／由他回应／系统拒绝' },
  { id: 'INV-032', file: '世界系统', lo: 420, hi: 420, q: '随机源＝每世界种子 ⊕ 段序号', bad: '随机源＝每世界种子 ⊕ 段号序' },
];
console.log('【A2b-v3】宽模式原文：s.replace(/[^\\u4e00-\\u9fa5A-Za-z0-9_]/g, "")');
let grounded = 0;
for (const c of cases) {
  const nq = wide(c.q);
  for (const off of [0, 1]) {
    let a = c.lo + off - 1, z = c.hi + off; if (a < 0) a = 0; if (z > SRC[c.file].length) z = SRC[c.file].length;
    const win = wide(SRC[c.file].slice(a, z).join('\n'));
    const ok = win.includes(nq);
    if (ok) grounded++;
    console.log(`  ${c.id} ${c.file} L${c.lo}${c.hi !== c.lo ? '-L' + c.hi : ''} off+${off} ⇒ ${ok ? '落地' : '仍未落地'}`);
  }
  // 负控制：把一个字改掉（非删减），宽模式必须红
  let a = c.lo - 1, z = c.hi;
  const win0 = wide(SRC[c.file].slice(a, z).join('\n'));
  const badHit = win0.includes(wide(c.bad));
  console.log(`  [负控制·改字] 「${c.bad}」宽模式命中=${badHit}（要求 false）⇒ ${badHit ? '未红·该检查无效' : '红·检查有效'}`);
}
console.log(`小结：2 条此前两口径皆未落地的引文，在宽模式下落地数=${grounded}/4 次尝试（off+0/off+1 各 2 条）`);
// 原文对读（供报告引用）
console.log('原文对读：');
console.log('  ' + SRC['刺激与接口'][318].slice(0, 120) + '   ← 刺激与接口 物理L319');
console.log('  ' + SRC['世界系统'][419].slice(0, 120) + '   ← 世界系统 物理L420');
