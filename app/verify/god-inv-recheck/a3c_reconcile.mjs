// 独立复核 · A3c 逐源判级原样打印 + 「照抄 79 条」双向对账
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const L = (p) => readFileSync(ROOT + '/' + p, 'utf8').split(/\r?\n/);
const col = (l, i) => (l.split('|')[i] || '').trim();   // 判级列：按列号取（不用 last，避免空尾列）
console.log('【A3c-1】源清单判级列 原样摘录（列号：inv-theory=5、inv-world=4、inv-stim-def=5）');
for (const [name, path, re, ci] of [
  ['inv-theory', 'app/reports/inv-theory.md', /^\|\s*(\d{1,3})\s*\|/, 5],
  ['inv-world', 'app/reports/inv-world.md', /^\|\s*(I-\d{2})\s*\|/, 4],
  ['inv-stim-def', 'app/reports/inv-stim-def.md', /^\|\s*([SD]\d{1,2})\s*\|/, 5],
]) {
  const seen = new Map();
  let n = 0;
  for (const l of L(path)) { if (!re.test(l)) continue; n++; const g = col(l, ci); seen.set(g, (seen.get(g) || 0) + 1); }
  console.log(`  ${name} rows=${n} 判级取值分布=` + JSON.stringify([...seen.entries()]));
}

console.log('\n【A3c-2】总表判级 vs 源清单判级 双向对账（按「溯源方向」的人工对照表）');
// 总表 id → 源清单 id 的映射（按条文语义人工建立，写在脚本里便于复算）
const MAP = {
  // 总表 id: [源清单文件, 源清单号]
  'INV-001': ['theory', 1], 'INV-002': ['theory', 2], 'INV-003': ['theory', 3], 'INV-004': ['theory', 4],
  'INV-005': ['theory', 5], 'INV-006': ['theory', 7], 'INV-007': ['stim', 'S2'], 'INV-008': ['theory', 10],
  'INV-009': ['theory', 11], 'INV-010': ['theory', 12], 'INV-011': ['theory', 13], 'INV-012': ['theory', 14],
  'INV-013': ['theory', 15], 'INV-014': ['theory', 22], 'INV-015': ['theory', 19], 'INV-016': ['theory', 20],
  'INV-017': ['theory', 21], 'INV-018': ['theory', 23], 'INV-019': ['theory', 24], 'INV-020': ['def', 'D9'],
  'INV-021': ['def', 'D8'], 'INV-022': ['def', 'D7'], 'INV-023': ['def', 'D10'], 'INV-024': ['def', 'D14'],
  'INV-025': ['def', 'D2'], 'INV-026': ['def', 'D4'], 'INV-027': ['stim', 'S6'], 'INV-028': ['stim', 'S8'],
  'INV-029': ['stim', 'S6'], 'INV-030': ['world', 'I-10'], 'INV-031': ['world', 'I-16'], 'INV-032': ['world', 'I-19'],
  'INV-033': ['world', 'I-18'], 'INV-034': ['world', 'I-22'], 'INV-035': ['world', 'I-21'], 'INV-036': ['world', 'I-24'],
  'INV-037': ['world', 'I-25'], 'INV-038': ['stim', 'S9'], 'INV-039': ['stim', 'S10'], 'INV-040': ['stim', 'S13'],
  'INV-041': ['stim', 'S15'], 'INV-042': ['world', 'I-17'], 'INV-043': ['theory', 25], 'INV-044': ['theory', 26],
  'INV-045': ['theory', 27], 'INV-046': ['theory', 28], 'INV-047': ['theory', 29], 'INV-048': ['theory', 30],
  'INV-049': ['theory', 31], 'INV-050': ['theory', 32], 'INV-051': ['theory', 33], 'INV-052': ['theory', 34],
  'INV-053': ['theory', 35], 'INV-054': ['theory', 16], 'INV-055': ['theory', 17], 'INV-056': ['theory', 18],
  'INV-057': ['stim', 'S1'], 'INV-058': ['stim', 'S5'], 'INV-059': ['stim', 'S3'], 'INV-060': ['stim', 'S7'],
  'INV-061': ['stim', 'S11'], 'INV-062': ['stim', 'S14'], 'INV-063': ['stim', 'S17'], 'INV-064': ['world', 'I-06'],
  'INV-065': ['world', 'I-07'], 'INV-066': ['world', 'I-01'], 'INV-067': ['world', 'I-02'], 'INV-068': ['world', 'I-03'],
  'INV-069': ['world', 'I-04'], 'INV-070': ['world', 'I-05'], 'INV-071': ['world', 'I-08'], 'INV-072': ['world', 'I-09'],
  'INV-073': ['world', 'I-11'], 'INV-074': ['world', 'I-13'], 'INV-075': ['world', 'I-14'], 'INV-076': ['world', 'I-15'],
  'INV-077': ['world', 'I-04'], 'INV-078': ['def', 'D1'], 'INV-079': ['def', 'D3'], 'INV-080': ['def', 'D5'],
  'INV-081': ['def', 'D6'], 'INV-082': ['def', 'D11'], 'INV-083': ['def', 'D12'], 'INV-084': ['def', 'D13'],
  'INV-085': ['def', 'D15'], 'INV-086': ['theory', 8], 'INV-087': ['theory', 9], 'INV-088': ['world', 'I-23'],
  'INV-089': ['world', 'I-26'], 'INV-090': ['world', 'I-20'], 'INV-091': ['theory', 'X'], 'INV-092': ['theory', 'X'],
};
const srcGrade = {};
for (const l of L('app/reports/inv-theory.md')) { const m = /^\|\s*(\d{1,3})\s*\|/.exec(l); if (m) srcGrade['theory:' + m[1]] = col(l, 5); }
for (const l of L('app/reports/inv-world.md')) { const m = /^\|\s*(I-\d{2})\s*\|/.exec(l); if (m) srcGrade['world:' + m[1]] = col(l, 4); }
for (const l of L('app/reports/inv-stim-def.md')) { const m = /^\|\s*([SD]\d{1,2})\s*\|/.exec(l); if (m) srcGrade['stim:' + m[1]] = col(l, 5); }
const tabGrade = {};
for (const l of L('app/reports/god-block-invariants.md')) { const m = /^\|\s*(INV-\d{3})\s*\|/.exec(l); if (m) tabGrade[m[1]] = col(l, 4); }
const normG = (g) => /机械/.test(g) ? '机械' : (/语义/.test(g) ? '语义' : 'NONE');
let same = 0, diff = 0, noSrc = 0; const noSrcIds = [], diffList = [];
for (const [id, [src, num]] of Object.entries(MAP)) {
  const key = src + ':' + num;
  const sg = srcGrade[key];
  if (sg === undefined) { noSrc++; noSrcIds.push(id); continue; }
  const a = normG(sg), b = tabGrade[id];
  if (a === b) same++; else { diff++; diffList.push(`${id}(总表${b}) vs ${key}(${a}: ${sg})`); }
}
console.log(`  映射覆盖=${Object.keys(MAP).length}  源清单有判级且相同=${same}  不同=${diff}  源清单无判级(未给)=${noSrc}`);
console.log(`  源清单未给判级的 id（${noSrc}）: ${noSrcIds.join(' ')}`);
if (diffList.length) { console.log('  判级不同明细:'); for (const d of diffList) console.log('   ' + d); }
console.log(`  产物 L103 自述「79 条照抄＋13 条来源未给判级」 ⇒ 实测：相同 ${same} / 未给 ${noSrc} / 不同 ${diff}`);
