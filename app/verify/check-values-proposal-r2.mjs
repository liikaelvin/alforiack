#!/usr/bin/env node
/**
 * app/verify/check-values-proposal-r2.mjs
 * 第二版数值提案的机械核验（单进程、不 spawn、不用测试运行器）。只核**形式与约束**。
 *
 * 三块：
 *  A · 三档计数（逐项转录后自行计数，与文件声明的 ①0／②8／③14 对照）
 *  B · 界内自检（沿用）＋ 越界注入负控制
 *  C · 事实栏出处「文件+行号」合规检查（新增）＋ 「引用无行号」样本负控制
 *
 * 退出码：0 = 全部与预期一致；1 = 有 FAIL。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const DOC = resolve(APP, '..', 'team', 'values-proposal-stage3.md');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

// ─────────────────── A · 三档计数 ───────────────────
/** 逐项转录：文档正文里每项标注的强度（情绪十维按 §七 的展开口径展开为 10 项）。 */
const ITEMS = [
  { id: '情绪十维·喜悦', tier: '3' }, { id: '情绪十维·期待', tier: '3' }, { id: '情绪十维·惊讶', tier: '3' },
  { id: '情绪十维·悲伤', tier: '3' }, { id: '情绪十维·恐惧', tier: '3' }, { id: '情绪十维·愤怒', tier: '3' },
  { id: '情绪十维·接纳', tier: '3' }, { id: '情绪十维·厌恶', tier: '3' }, { id: '情绪十维·趋近', tier: '3' }, { id: '情绪十维·疏离', tier: '3' },
  { id: '#29 漂移系数', tier: '2' },
  { id: '漂移分维（一组）', tier: '2' },
  { id: '关系阶段·亲密轴', tier: '2' }, { id: '关系阶段·渴望+承诺轴', tier: '2' }, { id: '关系阶段·承诺+安全轴', tier: '2' },
  { id: '非对称性倍率', tier: '2' },
  { id: 'θ 冲击阈值', tier: '2' }, { id: 'C 冲击封顶', tier: '2' },
  { id: '#30 回归系数', tier: '3' }, { id: 'β_emo', tier: '3' }, { id: 'β_aff', tier: '3' }, { id: 'k 推动增益', tier: '3' },
];
const tally = { '1': 0, '2': 0, '3': 0 };
for (const it of ITEMS) tally[it.tier] += 1;
console.log(`[A] 逐项计数：①=${tally['1']} ②=${tally['2']} ③=${tally['3']}；项数合计=${ITEMS.length}；另「不推」1 组`);
report('A 逐项计数与文件声明的 ①0／②8／③14 一致', tally['1'] === 0 && tally['2'] === 8 && tally['3'] === 14, `①${tally['1']}／②${tally['2']}／③${tally['3']}，合计 ${ITEMS.length} 项`);

// 文档自身的计数表述（直接从文件读，避免转述）
const docText = readFileSync(DOC, 'utf8');
const docLines = docText.split('\n');
// L-57/R9 护栏：解析出 0 行 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (docLines.length === 0) { console.log('INVALID  check-values-proposal-r2:提案行 — 解析出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
console.log('[A] 文件里出现「18」的行（自查是否残留旧口径）：');
docLines.forEach((l, i) => { if (/18/.test(l)) console.log(`      L${i + 1}: ${l.trim().slice(0, 160)}`); });
const stale18 = docLines.filter((l) => /②\s*档\s*18\s*项/.test(l));
report('A 文件内不存在与「② 8」冲突的旧口径「② 档 18 项」', stale18.length === 0, stale18.length === 0 ? '未发现' : `发现 ${stale18.length} 行：${stale18.map((l) => l.trim().slice(0, 80)).join(' | ')}`);

// ─────────────────── B · 界内自检 ───────────────────
const BANDS = [
  { where: '§二 #29 漂移系数（唯一受 0.02–0.05 管辖的项）', value: 0.03, band: [0.02, 0.05] },
  { where: '§三 θ 基准', value: 0.60, band: [0, 1] },
  { where: '§三 θ_min', value: 0.35, band: [0, 1] },
  { where: '§三 C 封顶', value: 1.00, band: [0, 1] },
  { where: '§三 关系阶段边界 ×3', value: 0.50, band: [0, 1] },
  { where: '§三 非对称倍率 端点 1.1', value: 1.1, band: [1.1, 2.2] },
  { where: '§三 非对称倍率 端点 2.2', value: 2.2, band: [1.1, 2.2] },
];
console.log('[B] 界内自检（沿用）：');
const inBand = (v, [lo, hi]) => v >= lo && v <= hi;
for (const b of BANDS) {
  const ok = inBand(b.value, b.band);
  console.log(`      ${ok ? 'PASS' : 'FAIL'}  ${b.where} = ${b.value} ∈ [${b.band[0]}, ${b.band[1]}]`);
  if (!ok) fails.push(`越界：${b.where}`);
}
console.log('      N/A  §二 漂移分维倍率 0.06/0.03/0.015 —— 本版已裁定「带宽管基准、不管档位」⇒ 不做界内判定（不是通过，是无可判之界）');
console.log('      N/A  §一 情绪十维衰减率 0.05/0.02/0.03 —— 本版已裁定「该套无带宽」⇒ 无可判之界');

const NEG_BAND = [
  ['负控制·#29 取到界外高', 0.06, [0.02, 0.05]],
  ['负控制·#29 取到界外低', 0.015, [0.02, 0.05]],
  ['负控制·非对称锚点越界', 2.3, [1.1, 2.2]],
  ['负控制·归一项越界', 1.2, [0, 1]],
];
let caught = 0;
for (const [name, v, band] of NEG_BAND) { const ok = inBand(v, band); if (!ok) caught += 1; console.log(`      ${ok ? 'FAIL(未抓到⇒自检无效)' : 'PASS(正确抓到)'}  ${name} = ${v}`); }
report('B 越界注入负控制 4/4 被抓到（自检有效）', caught === NEG_BAND.length, `${caught}/${NEG_BAND.length}`);

// ─────────────────── C · 事实栏出处「文件+行号」合规 ───────────────────
/** 每条 ＝ 事实栏里一个**被引位置**（以「；」或「／」拆开后的单条）。 */
const CITATIONS = [
  ['§〇 行①②③', '参数清单 #29，L164', true],
  ['§〇 行①②③', '层次划分 L173–186', true],
  ['§〇 行②', '参数清单 L256–258', true],
  ['§〇 行③', '参数清单 L164', true],
  ['§〇 行③', '参数清单 L178–186', true],
  ['§一 正性维', '派生量与动力学 §6.2', false],
  ['§一 正性维', '刺激与接口 §5.13 tick 注', false],
  ['§一 正性维', '参数清单 L256–258', true],
  ['§一 负性维', '参数清单 L250–254', true],
  ['§二 #29', '参数清单 #29，L164', true],
  ['§二 漂移分维', '参数清单 L164', true],
  ['§二 漂移分维', '参数清单 L178–186', true],
  ['§二 漂移分维', '人格原型库 L544', true],
  ['§二 β_emo', '派生量与动力学 §七，L566–583', true],
  ['§二 β_aff', '派生量与动力学 §七，L605–633', true],
  ['§三 θ', '派生量与动力学 L654–674', true],
  ['§三 θ', '派生量与动力学 L689–699', true],
  ['§三 C', '派生量与动力学 L575', true],
  ['§三 关系阶段', '参数清单 #41（L227）', true],
  ['§三 关系阶段', 'pending-numbers PN-06', false],
  ['§三 非对称', '参数清单 #44（L237）', true],
  ['§三 非对称', '参数清单 L772–889', true],
  ['§四 情绪十维', '参数清单 L250–254', true],
  ['§四 #30', '派生量与动力学 §6.3（L507–523）', true],
  ['§四 β_emo', '派生量与动力学 §七', false],
  ['§四 β_aff', '派生量与动力学 §七', false],
  ['§四 k', '派生量与动力学 §七', false],
  ['§五 w', '参数清单 §十七·二（L649）', true],
  ['§五 w', '参数清单 §十七·五（L741–754）', true],
  ['§五 w', '人格原型库 L642', true],
  ['§五 w', '人格原型库 L712', true],
  ['§五 w', 'G-014（缺口编号，非行号）', false],
];
const HAS_LINE = /L\d+/;
// 逐条判定：是否含行号
const violations = [];
const oks = [];
for (const [where, cite] of CITATIONS) {
  if (HAS_LINE.test(cite)) oks.push(`${where}：${cite}`);
  else violations.push(`${where}：${cite}`);
}
console.log(`[C] 事实栏被引位置共 ${CITATIONS.length} 条：含行号 ${oks.length} 条；**无行号 ${violations.length} 条**`);
for (const v of violations) console.log(`      ✗ 无行号  ${v}`);
report('C 事实栏所有被引位置都带「文件+行号」', violations.length === 0, `无行号 ${violations.length} 条：${violations.join(' | ')}`);

// 负控制：构造「事实栏引用无行号」的样本，检查本合规检查是否判为不合规
console.log('[C] 负控制 · 「事实栏引用无行号」样本必须被判为不合规：');
const NEG_CITE = [
  ['样本·无行号（应判不合规）', '某文档 §6.2', false],
  ['样本·只有条目号（应判不合规）', '参数清单 #29', false],
  ['样本·有行号（应判合规）', '某文档 L164', true],
];
let negOk = 0;
for (const [name, cite, expectOk] of NEG_CITE) {
  const isOk = HAS_LINE.test(cite);
  const judged = !isOk; // 判为「不合规」
  const correct = judged === !expectOk;
  if (correct) negOk += 1;
  console.log(`      ${correct ? 'PASS' : 'FAIL'}  ${name}：${cite} ⇒ 本检查判为「${judged ? '不合规' : '合规'}」（期望 ${expectOk ? '合规' : '不合规'}）`);
}
report('C 负控制：无行号样本被正确判为不合规（合规检查有效）', negOk === NEG_CITE.length, `${negOk}/${NEG_CITE.length}`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
