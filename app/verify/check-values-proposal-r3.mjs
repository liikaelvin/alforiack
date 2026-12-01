#!/usr/bin/env node
/**
 * app/verify/check-values-proposal-r3.mjs
 * 第三版增量复核（三项）：①计数只剩一套数字 ②事实栏引用合规（Lead 统一口径）③§八 全量覆盖 + 第三列不含内容。
 *
 * 口径（本脚本统一，全文一致）：
 *  ·「清单条目数」＝§八 的表行数（REF 行数）
 *  ·「不同被引位置数」＝按「文件+行号范围」去重后的位置数
 *  ·「被引出现次数」＝正文各处「文件+行号范围」的字面出现次数（「同上/同左」指针不计；台账列不计）
 * 只核形式与约束；不评价数值是否合理。
 *
 * 退出码：0 = 三项全过；1 = 有 FAIL。
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');

import { assertParseCount } from './parse-guard.mjs';
const DOC = resolve(APP, '..', 'team', 'values-proposal-stage3.md');
const raw = readFileSync(DOC);
const text = raw.toString('utf8');
const lines = text.split('\n');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

console.log(`[文件] ${DOC}`);
console.log(`[文件] SHA-256 = ${createHash('sha256').update(raw).digest('hex').toUpperCase()}`);
console.log(`[文件] 字节数 = ${raw.length}；行数 = ${lines.length}`);

// ─────────── ① 计数只剩一套数字 ───────────
console.log('==== ① 计数一致性（单位：项/组）====');
const hits18 = [];
lines.forEach((l, i) => { if (/18/.test(l)) hits18.push({ n: i + 1, l: l.trim() }); });
console.log(`  全文含「18」的行：${hits18.length} 行`);
for (const h of hits18) console.log(`      L${h.n}: ${h.l.slice(0, 130)}`);
const liveClaim18 = hits18.filter((h) => /②\s*档\s*18\s*项|②\s*=\s*18/.test(h.l) && !/更正记录|原\s*18|旧口径|已清除/.test(h.l));
report('①1 无「② 档 18 项」的现行口径（仅允许出现在更正记录里）', liveClaim18.length === 0, liveClaim18.length === 0 ? `含「18」的 ${hits18.length} 行均为更正记录/历史说明` : `${liveClaim18.length} 行仍是现行口径`);
const claim8 = lines.map((l, i) => ({ n: i + 1, l })).filter((x) => /②\s*8\s*项|②\s*8[^\d]/.test(x.l));
const claim14 = lines.map((l, i) => ({ n: i + 1, l })).filter((x) => /③\s*14\s*项/.test(x.l));
console.log(`  声明「② 8 项」的行：${claim8.map((x) => 'L' + x.n).join(', ') || '（无）'}`);
console.log(`  声明「③ 14 项」的行：${claim14.map((x) => 'L' + x.n).join(', ') || '（无）'}`);
report('①2 计数声明为唯一一套：①0／②8／③14／不推 1 组', claim8.length > 0 && claim14.length > 0 && liveClaim18.length === 0, `②8 出现 ${claim8.length} 处、③14 出现 ${claim14.length} 处、现行 18 出现 ${liveClaim18.length} 处`);

// ─────────── ② 事实栏引用合规 ───────────
console.log('==== ② 事实栏引用合规（Lead 统一口径）====');
/** 正文事实栏「出处」列里的**被引出现**（按「文件 + 行号范围」逐次转录；指针不计）。 */
const OCC = [
  ['§〇 r1', '参数清单 L164'], ['§〇 r1', '参数清单 L173–186'],
  ['§〇 r2', '参数清单 L256–258'],
  ['§〇 r3', '参数清单 L164'], ['§〇 r3', '参数清单 L178–186'],
  ['§一 r1', '派生量与动力学 L429–506'], ['§一 r1', '刺激与接口 L1119–1142'], ['§一 r1', '参数清单 L256–258'],
  ['§一 r2', '参数清单 L250–254'],
  ['§二 r1', '参数清单 L164'],
  ['§二 r2', '参数清单 L164'], ['§二 r2', '参数清单 L178–186'], ['§二 r2', '人格原型库 L544'],
  ['§二 r3', '派生量与动力学 L566–583'],
  ['§二 r4', '派生量与动力学 L566–583'], ['§二 r4', '派生量与动力学 L605–633'],
  ['§三 r1', '派生量与动力学 L654–674'], ['§三 r1', '派生量与动力学 L689–699'],
  ['§三 r2', '派生量与动力学 L575'],
  ['§三 r3', '参数清单 L227'], ['§三 r4', '参数清单 L227'], ['§三 r5', '参数清单 L227'],
  ['§三 r6', '参数清单 L237'], ['§三 r6', '参数清单 L772–889'],
  ['§四 r1', '参数清单 L250–254'],
  ['§四 r2', '派生量与动力学 L507–523'],
  ['§四 r3', '派生量与动力学 L566–583'],
  ['§四 r4', '派生量与动力学 L566–583'], ['§四 r4', '派生量与动力学 L605–633'],
  ['§四 r5', '派生量与动力学 L566–583'],
  ['§五 r1', '参数清单 L649'], ['§五 r1', '参数清单 L741–754'], ['§五 r1', '人格原型库 L642'], ['§五 r1', '人格原型库 L712'],
  ['§六 r1', '参数清单 L164'],
  ['§六 r3', '参数清单 L256–258'],
  ['§六 r4', '派生量与动力学 L689–699'], ['§六 r4', '参数清单 L301'],
  ['§六 r5', '参数清单 L741–754'],
  ['§六 r6', '参数清单 L237'],
];
// L-57/R9 护栏：解析条数为 0 ⇒ 整轮判定为无效
assertParseCount('正文被引出现（转录条数）', OCC.length, undefined);
const ASSET = /^(参数清单|派生量与动力学|人格原型库|刺激与接口|变量关系表|变量列表|人格分类|收束报告|落地顺序|施工决策|量化层设计)/;
const HAS_LINE = /L\d+/;
const judge = (cite) => {
  if (!ASSET.test(cite)) return { ok: false, why: '未以资产文件开头' };
  if (!HAS_LINE.test(cite)) return { ok: false, why: '无行号' };
  return { ok: true, why: '资产文件+行号' };
};
const bad = OCC.filter(([, c]) => !judge(c).ok);
console.log(`  事实栏被引出现（单位：次）＝ ${OCC.length}；不合格 ${bad.length}`);
for (const [w, c] of bad) console.log(`      ✗ ${w}：${c} ⇒ ${judge(c).why}`);
report('② 事实栏被引出现全部合规', bad.length === 0, `不合格 ${bad.length} / ${OCC.length} 次`);

// 台账列检查：台账编号只能出现在「依据（台账）」列，不得在「出处（事实）」列
const factColHasLedger = OCC.filter(([, c]) => /\b(PN-\d+|G-\d+|OBS-\d+|L-\d+)\b/.test(c));
report('②2 台账编号未混入「出处（事实）」列', factColHasLedger.length === 0, factColHasLedger.length === 0 ? '出处列 0 处台账编号' : `${factColHasLedger.length} 处`);
const ledgerCol = lines.filter((l) => /^\|\s*(关系阶段|评价偏见)/.test(l));
console.log('  台账列抽样（含 PN/G/L- 编号的行）：');
for (const l of ledgerCol) console.log(`      ${l.slice(0, 150)}`);

// 负控制
console.log('  负控制（沿用有效项）：');
const NEG = [['台账编号 PN-06', 'pending-numbers PN-06', false], ['台账编号 G-014', 'G-014', false], ['内部相对引用 §七', '§七', false], ['资产文件+行号', '参数清单 L164', true]];
let negOk = 0;
for (const [name, cite, expect] of NEG) { const v = judge(cite); const good = v.ok === expect; if (good) negOk += 1; console.log(`      ${good ? 'PASS' : 'FAIL'}  ${name}：「${cite}」⇒ ${v.ok ? '合格' : '不合格'}（期望 ${expect ? '合格' : '不合格'}）`); }
report('② 负控制：台账编号 / 内部相对引用判不合格', negOk === NEG.length, `${negOk}/${NEG.length}`);

// ─────────── ③ §八 全量覆盖 + 第三列不含内容 ───────────
console.log('==== ③ §八 抽验清单（口径：位置 / 出现次数）====');
const refRows = lines.filter((l) => /^\|\s*REF-\d+\s*\|/.test(l));
assertParseCount('§八 REF 清单行', refRows.length, undefined);
console.log(`  清单条目数（表行数）＝ ${refRows.length}`);
const refPos = new Map(); // 归一化位置 -> {次数, 用途}
/** 归一化：去掉反引号/加粗、去掉括号注、压缩空白 —— 两侧用同一口径。 */
const norm = (s) => s.replace(/[`*]/g, '').replace(/[（(][^）)]*[）)]/g, '').replace(/\s+/g, ' ').trim();
for (const row of refRows) {
  const cells = row.split('|').map((c) => c.trim());
  const id = cells[1]; const pos = cells[2]; const purpose = cells[3]; const times = Number(cells[4]);
  const key = norm(pos);
  refPos.set(key, { id, pos, purpose, times, raw: row });
}
const distinct = new Set(OCC.map(([, c]) => norm(c)));
console.log(`  正文不同被引位置数（按文件+行号去重）＝ ${distinct.size}`);
console.log(`  正文被引出现次数（逐次计）＝ ${OCC.length}`);
const timesSum = [...refPos.values()].reduce((s, v) => s + (Number.isFinite(v.times) ? v.times : 0), 0);
console.log(`  清单「出现次数」列之和 ＝ ${timesSum}`);
const claimed = /合计[^。]*?(\d+)\s*次出现/.exec(text);
console.log(`  文件自述合计 ＝ ${claimed ? claimed[1] + ' 次出现' : '（未匹配到）'}`);
report('③1 清单条目数＝不同被引位置数（22/22）', refRows.length === 22 && distinct.size === 22, `条目 ${refRows.length} / 不同位置 ${distinct.size}`);
// 覆盖：每个出现是否都能在清单里找到同位置
const uncovered = OCC.filter(([, c]) => !refPos.has(norm(c)));
console.log(`  未覆盖的出现次数 ＝ ${uncovered.length}`);
for (const [w, c] of uncovered) console.log(`      ✗ 未覆盖 ${w}：${c}`);
report('③2 全部被引出现都被清单覆盖（按位置匹配）', uncovered.length === 0, `未覆盖 ${uncovered.length} / ${OCC.length} 次`);
// 出现次数列逐位置核对
const mismatches = [];
const myCount = new Map();
for (const [, c] of OCC) { const k = norm(c); myCount.set(k, (myCount.get(k) ?? 0) + 1); }
for (const [key, v] of refPos) {
  const mine = myCount.get(key) ?? 0;
  if (mine !== v.times) mismatches.push(`${v.id} ${key}：清单记 ${v.times} 次 / 我数 ${mine} 次`);
}
console.log(`  「出现次数」列与我的复算不一致的位置数 ＝ ${mismatches.length}`);
for (const m of mismatches) console.log(`      ✗ ${m}`);
report('③3 「出现次数」列与复算一致，且与声明的合计数一致', mismatches.length === 0 && timesSum === OCC.length && (!claimed || Number(claimed[1]) === OCC.length),
  `列和 ${timesSum} / 复算 ${OCC.length} / 文件自述 ${claimed ? claimed[1] : 'n/a'}；逐位置不符 ${mismatches.length}`);
// 第三列不得含内容
const CONTENT_MARK = /[「『][^」』]{6,}[」』]|\d+\.\d+(?!\s*–)|值\s*[=＝]\s*[\d.]/;
const purposes = [...refPos.values()].map((v) => v.purpose);
const contentish = purposes.filter((p) => CONTENT_MARK.test(p));
console.log(`  第三列命中「疑似内容」模式（长引号串 / 小数 / 值=…）的条数 ＝ ${contentish.length}`);
for (const c of contentish) console.log(`      ? ${c}`);
report('③4 第三列只写用途、不含资产内容', contentish.length === 0, contentish.length === 0 ? `${purposes.length} 条均为用途描述` : `${contentish.length} 条疑似含内容`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
