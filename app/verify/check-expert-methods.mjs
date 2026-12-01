#!/usr/bin/env node
/**
 * app/verify/check-expert-methods.mjs
 * 对 `team/research/methods-01.md` 的**形式与可回查性**机械核验（单进程、不 spawn、不用测试运行器）。
 *
 * 只核（不评价学术正确性）：
 *  1. 每条是否**恰好一个**主证据等级（【查到】/【推断】/【仅书目】）；
 *  2. 【查到】⇒ 出处必须有 URL 或书目（作者+年份/期刊/出版社/DOI）；
 *  3. 【仅书目】⇒ 出处须有位置，且**显式声明原文未读/不可核**；
 *  4. 【推断】/【自有】⇒ 不得在主等级里冒充【查到】；
 *  5. 两栏分离：**证据等级** 与 **与正典的关系**（采纳/升华/纠错/自有）各一行，互不合并；
 *  6. 标「升华」的必须给出**改造理由**；
 *  7. 每条须有 锚点 行；文件头须**声明自己无法回填正典章节**。
 *
 * 退出码：0 = 全部通过；1 = 有 FAIL。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import { assertParseCount } from './parse-guard.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const DOC = resolve(APP, '..', 'team', 'research', 'methods-01.md');
const text = readFileSync(DOC, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const lines = text.split('\n');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

// ─────────── 解析条目 ───────────
const entries = [];
let cur = null;
for (let i = 0; i < lines.length; i += 1) {
  const m = /^###\s+(.*)$/.exec(lines[i]);
  if (m !== null) {
    cur = { title: m[1].trim(), line: i + 1, body: [] };
    entries.push(cur);
    continue;
  }
  if (/^#\s/.test(lines[i])) { cur = null; continue; }
  if (cur !== null) cur.body.push(lines[i]);
}
const field = (e, name) => {
  const hit = e.body.find((l) => l.startsWith(`- **${name}**`));
  return hit === undefined ? null : hit.replace(/^- \*\*[^*]*\*\*[：:]?\s*/, '').trim();
};
for (const e of entries) {
  e.grade = field(e, '证据等级');
  e.source = field(e, '出处');
  e.relation = field(e, '与正典的关系');
  e.anchor = field(e, '锚点');
  e.whatChanged = field(e, '我们改了什么');
}
console.log(`[解析] 条目数 = ${entries.length} 条（顶层 \`### \` 标题计数）`);
// L-57/R9 护栏：0 条 ⇒ 整轮判定为无效（本脚本第一版正是在此处空过）
assertParseCount('methods-01 条目', entries.length, undefined);
console.log(`  ${entries.map((e) => e.title.split(/[·（(]/)[0].trim()).join(' | ')}`);

// ─────────── 1 · 主等级恰好一个 ───────────
const GRADES = ['查到', '推断', '仅书目'];
const primaryOf = (g) => {
  const m = /^【([^】]+)】/.exec(g ?? '');
  return m === null ? null : m[1];
};
const bad1 = entries.filter((e) => !GRADES.includes(primaryOf(e.grade)));
report('1 每条都有唯一主等级（【查到】/【推断】/【仅书目】开头）', bad1.length === 0, bad1.length === 0 ? `${entries.length} 条均为三档之一` : bad1.map((e) => `${e.title}→${e.grade}`).join(' | '));

// ─────────── 2 · 【查到】必须有 URL 或书目 ───────────
const URLRE = /https?:\/\//;
const BIBRE = /(19|20)\d{2}|DOI|出版社|Press|期刊|Journal|arXiv|Biometrics|Lancet|PNAS|SIAM|MIT/;
const bad2 = entries.filter((e) => primaryOf(e.grade) === '查到' && (e.source === null || (!URLRE.test(e.source) && !BIBRE.test(e.source))));
report('2 凡【查到】都给可回查出处（URL 或书目）', bad2.length === 0, bad2.length === 0 ? '全部【查到】条目均有 URL/书目' : bad2.map((e) => e.title).join(' | '));

// ─────────── 3 · 【仅书目】须声明原文未读 ───────────
// 【仅书目】光有标签不够：必须说明**为什么只是书目**（未读到/不可核/仅摘要…）
const NOTREAD = /未读|不可读|不可核|未逐句|未逐字|未取到|未核|仅摘要|摘要级|检索摘要|抓取失败|付费墙|仅标题|无法逐字核实|未获全文/;
const bad3 = entries.filter((e) => primaryOf(e.grade) === '仅书目' && !(NOTREAD.test(e.grade ?? '') || NOTREAD.test(field(e, '局限') ?? '')));
report('3 凡【仅书目】都显式声明原文未读/不可核', bad3.length === 0, bad3.length === 0 ? `【仅书目】${entries.filter((e) => primaryOf(e.grade) === '仅书目').length} 条均已声明` : bad3.map((e) => e.title).join(' | '));

// ─────────── 4 · 【推断】/【自有】不得冒充【查到】 ───────────
const bad4 = entries.filter((e) => ['推断'].includes(primaryOf(e.grade)) && /【查到】/.test(e.grade) && !/（.*【查到】.*）/.test(e.grade));
console.log('4 主等级为【推断】却把【查到】当主级的条目：');
for (const e of entries) console.log(`      ${e.title} → 主级=${primaryOf(e.grade)}；等级行=${(e.grade ?? '').slice(0, 60)}`);
report('4 【推断】条目的主级未被【查到】顶替', bad4.length === 0, bad4.length === 0 ? '无顶替' : bad4.map((e) => e.title).join(' | '));

// ─────────── 5 · 两栏分离 ───────────
const RELATIONS = ['采纳', '升华', '纠错', '自有'];
const bad5 = entries.filter((e) => e.relation === null || !RELATIONS.includes(e.relation.trim()));
report('5 两栏分离：每条都有独立的「与正典的关系」（采纳/升华/纠错/自有）', bad5.length === 0, bad5.length === 0 ? `${entries.length} 条齐全` : bad5.map((e) => `${e.title}→${e.relation}`).join(' | '));
const gradeLineHasRelation = entries.filter((e) => /采纳|升华|纠错|自有/.test(e.grade ?? ''));
report('5b 证据等级行里未混入「与正典的关系」', gradeLineHasRelation.length === 0, gradeLineHasRelation.length === 0 ? '未混栏' : gradeLineHasRelation.map((e) => e.title).join(' | '));

// ─────────── 6 · 升华必须附改造理由 ───────────
const bad6 = entries.filter((e) => e.relation?.trim() === '升华' && !/改造理由|理由/.test(e.whatChanged ?? ''));
report('6 标「升华」的都附了改造理由', bad6.length === 0, bad6.length === 0 ? `升华 ${entries.filter((e) => e.relation?.trim() === '升华').length} 条均有理由` : bad6.map((e) => e.title).join(' | '));

// ─────────── 7 · 锚点 + 头部声明 ───────────
const bad7 = entries.filter((e) => e.anchor === null || e.anchor === '');
report('7 每条都有锚点行', bad7.length === 0, bad7.length === 0 ? `${entries.length} 条齐全` : bad7.map((e) => e.title).join(' | '));
const declares = lines.some((l) => /我不可读资产|无法自行定位正典章节|正典章节名由 Lead／档案官回填|正典章节待 Lead/.test(l));
report('7b 文件头/锚点声明了「自己无法回填正典章节」', declares, declares ? '已声明（非缺陷）' : '未见声明');

// ─────────── 分布统计 ───────────
const byG = {}; const byR = {};
for (const e of entries) { const g = primaryOf(e.grade); byG[g] = (byG[g] ?? 0) + 1; byR[e.relation?.trim()] = (byR[e.relation?.trim()] ?? 0) + 1; }
console.log(`[分布] 证据等级（单位：条）：${JSON.stringify(byG)}`);
console.log(`[分布] 与正典的关系（单位：条）：${JSON.stringify(byR)}`);
console.log(`[对照] 交付说明称「六题，38 条记录」；本脚本按 \`### \` 标题数得 ${entries.length} 条（差 ${entries.length - 38}）。`);

// ─────────── 负控制 ───────────
console.log('==== 负控制：构造「把【推断】标成【查到】且无出处」的样本 ====');
const NEG = [
  { title: '样本·推断冒充查到（无出处）', grade: '【查到】（我方归纳）', source: null, relation: '自有', anchor: 'G-000', whatChanged: '无' },
  { title: '样本·查到无出处', grade: '【查到】', source: null, relation: '采纳', anchor: 'G-000', whatChanged: '直接采纳。理由：无' },
  { title: '样本·仅书目但未声明未读', grade: '【仅书目】', source: '某书 1999', relation: '采纳', anchor: 'G-000', whatChanged: '直接采纳。理由：无' },
  { title: '样本·升华无理由', grade: '【查到】', source: 'https://example.org', relation: '升华', anchor: 'G-000', whatChanged: '直接采纳。' },
];
const judgeSample = (s) => {
  const problems = [];
  const p = primaryOf(s.grade);
  if (!GRADES.includes(p)) problems.push('主等级不合法');
  if (p === '查到' && (s.source === null || (!URLRE.test(s.source) && !BIBRE.test(s.source)))) problems.push('【查到】无出处');
  if (p === '仅书目' && !NOTREAD.test(s.grade)) problems.push('【仅书目】未声明未读');
  if (s.relation === '升华' && !/理由/.test(s.whatChanged)) problems.push('升华无理由');
  return problems;
};
let negCaught = 0;
for (const s of NEG) {
  const problems = judgeSample(s);
  if (problems.length > 0) negCaught += 1;
  console.log(`      ${problems.length > 0 ? 'PASS(被判不合规)' : 'FAIL(未抓到⇒检查无效)'}  ${s.title} ⇒ ${problems.join('；') || '未发现问题'}`);
}
report('负控制：4 个违规样本全部被判不合规（检查有效）', negCaught === NEG.length, `${negCaught}/${NEG.length}`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
