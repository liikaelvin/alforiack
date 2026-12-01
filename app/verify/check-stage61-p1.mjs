#!/usr/bin/env node
/**
 * app/verify/check-stage61-p1.mjs —— task-65 独立验收（task-61 的 P1）
 * 单进程；R-009 先断条数；含两条负控制（旧序号选择器 / 缺集中声明）。
 * 退出码：0 = 全 PASS 且两条负控制均被报出；1 = 否则。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out');
const require2 = createRequire(import.meta.url);
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const rec = JSON.parse(readFileSync(join(OUT, 'rec-s5-6.json'), 'utf8'));
const triggers = rec.triggers ?? [];
if (triggers.length === 0 || typeof rec.teamInventedFields !== 'string' || rec.teamInventedFields === '') {
  console.log('INVALID  task-65 复核 — 解析出 0 条 ⇒ 该轮判定为【无效】(R-009)');
  process.exit(1);
}
console.log('GUARD    triggers=' + triggers.length + ' 条；teamInventedFields 长度=' + rec.teamInventedFields.length + '（单位：字符）⇒ 该轮有效');

const OK_CHOICES = ['默认', '直呼', '防御式'];
const judgeSelector = (v) => OK_CHOICES.indexOf(v) >= 0;

// 1 · 三项替换：集中映射一处
const chain = require2(join(APP, 'dist', 'core', 'compile', 'chain.js'));
const terms = chain.BLOCK_TERMS;
console.log('      BLOCK_TERMS=' + JSON.stringify(terms));
const mappingOk = Object.keys(terms).length === 2 && terms['address_terms'] === '称呼词表' && terms['notice_whitelist'] === '抓取白名单'
  && chain.blockTerm('address_terms') === '称呼词表' && chain.blockTerm('zzz') === 'zzz';
report('1 三项替换：集中映射一处（address_terms→称呼词表、notice_whitelist→抓取白名单）', mappingOk, JSON.stringify(terms));
const chainSrc = readFileSync(join(APP, 'src', 'core', 'compile', 'chain.ts'), 'utf8');
report('1b 产出 findings 走 blockTerm(id)（权威写法）', chainSrc.indexOf('必需区块缺失:${blockTerm(id)}') >= 0, 'findings 走 blockTerm');

// 2 · 选择器＝权威选项名
const state = JSON.parse(readFileSync(join(APP, 'selfcheck', 'fixtures', 'state-a.json'), 'utf8'));
const value = state.expression['称呼'];
console.log('      夹具 state-a 的称呼值=' + JSON.stringify(value));
report('2 夹具选择器值＝权威选项名（非序号）', judgeSelector(value), '值=' + JSON.stringify(value));
const files = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p);
  if (s.isDirectory()) { if (n !== 'node_modules') walk(p); } else if (n.endsWith('.ts')) files.push(p); } })(join(APP, 'src'));
const residueRe = /addressForm\s*:\s*[123]\b|['"]称呼['"]\s*:\s*[123]\b/;
const residue = [];
for (const f of files) { readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (residueRe.test(l)) residue.push(f.slice(APP.length + 1) + ':' + (i + 1)); }); }
report('2b app/src 无旧序号残留（addressForm/称呼: 1|2|3）', residue.length === 0, residue.length === 0 ? '0 处' : residue.join(', '));
report('负控制A 选择器＝1 / "1" 判不合规（旧形式）', judgeSelector(1) === false && judgeSelector('1') === false && judgeSelector('默认') === true, '1 与 "1" 均不合规，"默认" 合规');

// 3 · 集中声明只一处且覆盖十个字段名
const TEN = ['retrievalThreshold', 'capImpactSteps', 'capImpactMagnitude', 'position', 'zeroTokenScope', 'INJECTION_UNIT_NOTE', 'shapeStatus', 'freeze', 'integerSemantics', 'modelCallCount'];
const missing = TEN.filter((n) => rec.teamInventedFields.indexOf(n) < 0);
report('3 产出携带集中声明且覆盖十个自造字段名', missing.length === 0, missing.length === 0 ? '十个名字全在' : '缺 ' + missing.join(','));
const judgeDecl = (r) => typeof r.teamInventedFields === 'string' && r.teamInventedFields.length > 0 && TEN.every((n) => r.teamInventedFields.indexOf(n) >= 0);
const stripped = Object.assign({}, rec);
delete stripped.teamInventedFields;
report('负控制B 删掉集中声明 ⇒ 判定报出', judgeDecl(stripped) === false, '缺声明被判不合规');

// 4 · 未逐个标注
const withNote = [];
for (const f of files) { if (readFileSync(f, 'utf8').indexOf('团队自造') >= 0) withNote.push(f.slice(APP.length + 1)); }
console.log('      含「团队自造」的文件=' + withNote.length + ' 个：' + withNote.join(', '));
report('4 未逐个标注（仅集中声明 1 处 ＋ 指针 1 处）', withNote.length === 2 && withNote.some((f) => /provenance\.ts$/.test(f)), withNote.length + ' 个文件');

// 5 · 判定逻辑未改
const EXPECT = {
  'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e',
  'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863',
};
const diff = Object.keys(EXPECT).filter((rel) => sha(join(APP, rel)) !== EXPECT[rel]);
report('5 判定逻辑文件哈希与 task-57/63 批次清单一字不差', diff.length === 0, diff.length === 0 ? '两个文件均相同' : '不同：' + diff.join(', '));

// 6 · C 段影响已写明
const v = rec.injectionFormVersion ?? '';
const vOk = v.indexOf('v2') >= 0 && v.indexOf('默认／直呼／防御式') >= 0 && v.indexOf('仍有效') >= 0 && v.indexOf('重跑并重新登记') >= 0;
report('6 产出写明注入形态版本与 C 段影响', vOk, v.slice(0, 110));

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
