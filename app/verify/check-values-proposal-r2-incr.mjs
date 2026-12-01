#!/usr/bin/env node
/**
 * app/verify/check-values-proposal-r2-incr.mjs
 * 增量复核（三项）：①计数是否只剩一套数字 ②事实栏引用是否按 Lead 新口径合规 ③§八 是否全量覆盖正文引用。
 *
 * Lead 统一的新口径（本脚本照此执行）：
 *   合格 ＝ （a）资产文件 + 行号范围，或（b）资产文件 + 精确到唯一的章节名
 *   不合格 ＝ 只给台账编号（PN-xx、G-xxx）；文件内部相对引用（只写「§七」）也不合格
 *
 * 只核形式与约束；不评价数值是否合理。
 * 退出码：0 = 三项全过；1 = 有 FAIL。
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const DOC = resolve(APP, '..', 'team', 'values-proposal-stage3.md');
const raw = readFileSync(DOC);
const text = raw.toString('utf8');
const lines = text.split('\n');

// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (lines.length === 0) { console.log('INVALID  check-values-proposal-r2-incr:提案行 — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

console.log(`[文件] ${DOC}`);
console.log(`[文件] SHA-256 = ${createHash('sha256').update(raw).digest('hex').toUpperCase()}（${raw.length} 字节，${lines.length} 行）`);

// ─────────────────── ① 计数：全文是否只剩一套数字 ───────────────────
console.log('==== ① 计数一致性 ====');
const stale = [];
lines.forEach((l, i) => { if (/②\s*档\s*18\s*项|②\s*=\s*18|②\s*18/.test(l)) stale.push(`L${i + 1}: ${l.trim().slice(0, 120)}`); });
console.log(`  旧口径「② 18」命中 ${stale.length} 处：`);
for (const s of stale) console.log(`      ✗ ${s}`);
const countClaims = [];
lines.forEach((l, i) => { if (/①\s*0|②\s*8|③\s*14|不推\s*1\s*组/.test(l)) countClaims.push(`L${i + 1}`); });
console.log(`  声明「①0／②8／③14／不推 1 组」的行：${countClaims.join(', ')}`);
report('①1 旧口径「② 档 18 项」已清除', stale.length === 0, stale.length === 0 ? '未发现' : `${stale.length} 处仍在：${stale.map((s) => s.slice(0, 20)).join(' | ')}`);
report('①2 全文只剩一套计数（①0／②8／③14／不推 1 组）', stale.length === 0, stale.length === 0 ? '仅一套' : `并存两套（18 与 8）`);

// ─────────────────── ② 事实栏引用合规（新口径）───────────────────
console.log('==== ② 事实栏引用合规（Lead 新口径）====');
/** 事实栏里的**被引位置**（逐条转录；cell 内以「；」「／」拆开后的单条）。 */
const CITATIONS = [
  ['§〇 ①②③', '参数清单 #29，L164'],
  ['§〇 ①②③', '层次划分 L173–186'],
  ['§〇 ②', '参数清单 L256–258'],
  ['§〇 ③', '参数清单 L164'],
  ['§〇 ③', '参数清单 L178–186'],
  ['§一 正性维', '派生量与动力学 §6.2'],
  ['§一 正性维', '刺激与接口 §5.13 tick 注'],
  ['§一 正性维', '参数清单 L256–258'],
  ['§一 负性维', '参数清单 L250–254'],
  ['§二 #29', '参数清单 #29，L164'],
  ['§二 漂移分维', '参数清单 L164'],
  ['§二 漂移分维', '参数清单 L178–186'],
  ['§二 漂移分维', '人格原型库 L544'],
  ['§二 β_emo', '派生量与动力学 §七，L566–583'],
  ['§二 β_aff', '派生量与动力学 §七，L605–633'],
  ['§三 θ', '派生量与动力学 L654–674'],
  ['§三 θ', '派生量与动力学 L689–699'],
  ['§三 C', '派生量与动力学 L575'],
  ['§三 关系阶段', '参数清单 #41（L227）'],
  ['§三 关系阶段', 'pending-numbers PN-06'],
  ['§三 非对称', '参数清单 #44（L237）'],
  ['§三 非对称', '参数清单 L772–889'],
  ['§四 情绪十维', '参数清单 L250–254'],
  ['§四 #30', '派生量与动力学 §6.3（L507–523）'],
  ['§四 β_emo', '§七'],
  ['§四 β_aff', '§七'],
  ['§四 k', '§七'],
  ['§五 w', '参数清单 §十七·二（L649）'],
  ['§五 w', '参数清单 §十七·五（L741–754）'],
  ['§五 w', '人格原型库 L642'],
  ['§五 w', '人格原型库 L712'],
  ['§五 w', 'G-014'],
];
const ASSET = /(参数清单|派生量与动力学|人格原型库|刺激与接口|变量关系表|变量列表|人格分类|收束报告|落地顺序|施工决策|量化层设计|记忆系统|日记系统|感情更新机制|世界系统|角色初始化|刺激与接口)/;
const LINENO = /L\d+/;
const SECT = /§|#\d|\d+\.\d/;
const LEDGER = /^(PN-|G-|G\d|OBS-)/;
const judge = (cite) => {
  const hasLine = LINENO.test(cite);
  const hasAsset = ASSET.test(cite);
  const hasSect = SECT.test(cite);
  if (hasLine) return { ok: true, why: '资产文件+行号' };
  if (hasAsset && hasSect) return { ok: true, why: '资产文件+章节名（口径 b）' };
  if (hasAsset) return { ok: false, why: '有文件名但无行号/章节名' };
  if (LEDGER.test(cite)) return { ok: false, why: '只给台账编号（二手）' };
  return { ok: false, why: '文件内部相对引用（只写 §X，无文件名）' };
};
const bad = [];
let okCount = 0;
for (const [where, cite] of CITATIONS) {
  const v = judge(cite);
  if (v.ok) okCount += 1; else bad.push(`${where}：${cite} ⇒ ${v.why}`);
}
console.log(`  被引位置共 ${CITATIONS.length} 条：合格 ${okCount}；**不合格 ${bad.length}**`);
for (const b of bad) console.log(`      ✗ ${b}`);
report('② 事实栏被引位置全部合规（新口径）', bad.length === 0, `不合格 ${bad.length} 条`);

console.log('  负控制（新口径下的样本）：');
const NEG = [
  ['只给台账编号 PN-06', 'pending-numbers PN-06', false],
  ['只给台账编号 G-014', 'G-014', false],
  ['文件内部相对引用「§七」', '§七', false],
  ['资产文件+行号', '参数清单 L164', true],
  ['资产文件+章节名', '派生量与动力学 §6.2', true],
];
let negOk = 0;
for (const [name, cite, expectOk] of NEG) {
  const v = judge(cite);
  const correct = v.ok === expectOk;
  if (correct) negOk += 1;
  console.log(`      ${correct ? 'PASS' : 'FAIL'}  ${name}：「${cite}」⇒ 判为「${v.ok ? '合格' : '不合格'}（${v.why}）」，期望 ${expectOk ? '合格' : '不合格'}`);
}
report('② 负控制：台账编号与内部相对引用被判不合格', negOk === NEG.length, `${negOk}/${NEG.length}`);

// ─────────────────── ③ §八 是否全量覆盖正文引用 ───────────────────
console.log('==== ③ §八 抽验清单覆盖率（Lead 裁定：必须全量）====');
const refLines = lines.filter((l) => /^\|\s*REF-\d+/.test(l));
const refCount = refLines.length;
console.log(`  §八 条目数 = ${refCount}（${refLines.map((l) => l.split('|')[1].trim()).join(', ')}）`);
// REF 覆盖判定：把 REF 行的「引用位置」按同一口径归一，再看正文每个被引位置是否被覆盖
const refCells = refLines.map((l) => l.split('|')[2].trim());
const covered = (cite) => {
  const key = cite.replace(/[（(].*?[)）]/g, '').replace(/§[^／/；;]*?（[^）]*）/g, '').trim();
  // 覆盖判据：REF 里出现同一行号，或同一 文件+章节名
  const lineNos = (cite.match(/L\d+(?:[–-]L?\d+)?/g) ?? []);
  if (lineNos.some((n) => refCells.some((c) => c.includes(n)))) return true;
  const sect = cite.match(/§[\u4e00-\u9fa5·\d]+/g) ?? [];
  const assetName = cite.match(ASSET);
  if (assetName !== null && sect.some((s) => refCells.some((c) => c.includes(assetName[0]) && c.includes(s)))) return true;
  return false;
};
const uncovered = CITATIONS.filter(([, cite]) => !covered(cite));
console.log(`  正文被引位置 ${CITATIONS.length} 条；REF 覆盖 ${CITATIONS.length - uncovered.length} 条；**未覆盖 ${uncovered.length} 条**：`);
for (const [where, cite] of uncovered) console.log(`      ✗ 未覆盖  ${where}：${cite}`);
report('③ §八 全量覆盖正文被引位置', uncovered.length === 0, `未覆盖 ${uncovered.length}/${CITATIONS.length}（REF 现有 ${refCount} 条）`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
