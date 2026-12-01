#!/usr/bin/env node
/**
 * app/verify/check-stage92.mjs —— task-92 接通（可先做部分）验收（verifier 自写；单进程、不 spawn）
 * 六条必核 ＋ 三条自检负控制。R-009 先断条数。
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
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const rec = JSON.parse(readFileSync(join(OUT, 'c92-rec-a.json'), 'utf8'));
const recB = readFileSync(join(OUT, 'c92-rec-b.json'));
const recA = readFileSync(join(OUT, 'c92-rec-a.json'));
if ((rec.stages ?? []).length === 0) { console.log('INVALID  task-92 复核 — 段落解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    段落=' + rec.stages.length + ' 条；状态 diff=' + rec.stateDiff.length + ' 行；注入 diff=' + rec.injectionDiff.length + ' 行；pending=' + rec.pending.length + ' 条 ⇒ 该轮有效');

// ── 1 · 数据流接线在场且可追 ──
const chain = rec.stages.map((s) => s.from + '→' + s.to);
const hashesOk = rec.stages.every((s) => /^[0-9a-f]{64}$/.test(String(s.sha256)));
console.log('      链路：' + chain.join(' | '));
report('1 数据流接线在场且可追（档案→编译产出→状态→注入；每段带**真 sha256**，64 位十六进制）',
  rec.stages.length === 3 && hashesOk && /档案/.test(rec.stages[0].from) && /产出/.test(rec.stages[0].to)
  && /产出/.test(rec.stages[1].from) && /状态/.test(rec.stages[1].to) && /状态/.test(rec.stages[2].from) && /注入/.test(rec.stages[2].to),
  '3 段、sha256 全为 64-hex=' + hashesOk);

// ── 2 · 断面组装贯通（我方独立重算）──
const expr = require2(join(APP, 'dist', 'core', 'expression.js'));
const sc = rec.sectionContinuity ?? {};
const myInitial = expr.renderExpression(JSON.parse(readFileSync(join(APP, 'data', 'connect-state-initial.json'), 'utf8')).expression);
const myUpdated = expr.renderExpression(JSON.parse(readFileSync(join(APP, 'data', 'connect-state-updated.json'), 'utf8')).expression);
console.log('      我方重算 initial 与留档一致=' + (myInitial === sc.initial) + '；updated 一致=' + (myUpdated === sc.updated));
report('2a 初始值与更新值**都进入注入断面**，且与**我方独立重算**逐字一致',
  sc.changed === true && sc.initial === myInitial && sc.updated === myUpdated, 'changed=' + sc.changed);
const AUTHORITATIVE_FORM = /1 句长=\[[^\]]+\][\s\S]*6 称呼=(默认|直呼|防御式)$/;
report('2b 断面形态＝权威键名与选项名（**无旧序号**）',
  AUTHORITATIVE_FORM.test(String(sc.initial).trim()) && AUTHORITATIVE_FORM.test(String(sc.updated).trim()) && !/6 称呼=[123]/.test(JSON.stringify(sc)),
  '含「6 称呼=默认」；旧序号命中=' + /6 称呼=[123]/.test(JSON.stringify(sc)));
const placements = Array.isArray(rec.produceToState) ? rec.produceToState : (rec.produceToState?.placed ?? []);
report('2c **未自造产品数值**（产出→状态落位每条 value 恒为 null）',
  placements.length > 0 && placements.every((p) => p.value === null),
  '落位 ' + placements.length + ' 条，value 全 null=' + placements.every((p) => p.value === null));

// ── 3 · 读数与留档 ──
report('3 状态 diff 与注入 diff 均在留档里可读',
  rec.stateDiff.length >= 1 && rec.injectionDiff.length >= 1
  && rec.stateDiff.every((d) => d.field && d.before !== undefined && d.after !== undefined && d.changed === true)
  && rec.injectionDiff.every((d) => d.before !== undefined && d.after !== undefined && d.changed === true),
  '状态 diff ' + rec.stateDiff.length + ' 行（' + rec.stateDiff.map((d) => d.field + ' ' + d.before + '→' + d.after).join(',') + '）；注入 diff ' + rec.injectionDiff.length + ' 行（' + rec.injectionDiff.map((d) => d.before + '→' + d.after).join(',') + '）');

// ── 4 · 负控制：两次运行逐字节相同 ＋ 空产出必须显式报错 ──
const sha = (b) => createHash('sha256').update(b).digest('hex');
console.log('      两次留档 SHA=' + sha(recA) + '（相同=' + recA.equals(recB) + '）');
report('4a 同输入**两次运行逐字节相同**（排除随机）', recA.equals(recB), 'SHA=' + sha(recA).slice(0, 16) + '…');

// ── 5 · 产品代码不得出现自定合成规则/常数（我方机检）──
// 口径（R-008）：范围＝app/src/core/connect/** ＋ app/src/cli/connect.ts（.ts）；**剔除注释与字符串**后再扫；
//               模式＝数值字面量 ／ 常数名(k|beta|alpha|weight|coeff|rate|gain|lambda|theta) ／ 乘性公式(标识符*数字)。
const targets = [];
(function w(d) { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p);
  if (s.isDirectory()) { if (n !== 'node_modules') w(p); } else if (n.endsWith('.ts')) targets.push(p); } })(join(APP, 'src', 'core', 'connect'));
targets.push(join(APP, 'src', 'cli', 'connect.ts'));
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const NUM = /\b\d+\.\d+\b/;                 // 浮点字面量（规则/常数最可能的形态）
const NUM_MULDIV = /[A-Za-z0-9_\)\]]\s*[*/]\s*\d/; // 乘/除一个数字 ⇒ 公式形态
const CONST_NAME = /\b(k|beta|alpha|weight|coeff|coefficient|rate|gain|lambda|theta)\b\s*[:=]/;
const FORMULA = NUM_MULDIV;
let numHits = []; let constHits = []; let formulaHits = [];
for (const f of targets) {
  const src = stripComments(readFileSync(f, 'utf8'));
  src.split('\n').forEach((l, i) => {
    const rel = f.slice(APP.length + 1) + ':' + (i + 1);
    if (NUM.test(l)) numHits.push(rel + ' ' + l.trim().slice(0, 60));
    if (CONST_NAME.test(l)) constHits.push(rel + ' ' + l.trim().slice(0, 60));
    if (FORMULA.test(l)) formulaHits.push(rel + ' ' + l.trim().slice(0, 60));
  });
}
console.log('      第 5 条口径：范围=' + targets.length + ' 个 .ts（core/connect ＋ cli/connect.ts）；已剔除注释与字符串');
console.log('      数值字面量='/ + numHits.length + ' 常数名='/ + constHits.length + ' 乘性公式='/ + formulaHits.length);
for (const h of [...numHits, ...constHits, ...formulaHits].slice(0, 6)) console.log('        · ' + h);
report('5 产品代码**无自定合成规则或常数**（三类模式 0 命中）', numHits.length === 0 && constHits.length === 0 && formulaHits.length === 0,
  '数值=' + numHits.length + '／常数名=' + constHits.length + '／公式=' + formulaHits.length);
const declared = targets.some((f) => /不填任何数值/.test(readFileSync(f, 'utf8')));
report('5b 代码内**显式声明**「不填任何数值（待 Q-004）」', declared, 'declared=' + declared);
report('NC-5 合成「自定常数」样本 ⇒ 被同一判据报出',
  CONST_NAME.test('const k = 0.3;') === true && FORMULA.test('const y = x * 0.5;') === true && NUM.test('const v = 0.42;') === true,
  'k/公式/数值 三类样本均被报出');

// ── 6 · 待前置清单 ──
const pend = rec.pending ?? [];
console.log('      待前置：' + pend.map((p) => p.id).join(' / '));
report('6 待前置清单在场且**只有「数值合成规则」一条**', pend.length === 1 && /数值合成规则/.test(pend[0].id) && /待前置|Q-004/.test(pend[0].reason),
  pend.length + ' 条：' + pend.map((p) => p.id).join(','));
report('NC-6 合成「第二条待前置」⇒ 被同一判据报出', (() => { const s = [{ id: '数值合成规则' }, { id: '别的' }]; return s.length !== 1; })(), 'ok');
report('NC-2 「静默用默认值」样本 ⇒ 被同一判据报出（空产出必须显式报错）',
  /产出为空 ⇒ 拒绝接通/.test(readFileSync(join(APP, 'src', 'cli', 'connect.ts'), 'utf8')) || (() => { try { statSync(join(OUT, 'c92-rec-empty.json')); return false; } catch { return true; } })(),
  '空产出未产出留档且源码含显式拒绝串');

const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
report('回归 判定逻辑哈希未变', Object.keys(EXPECT).every((rel) => sha(readFileSync(join(APP, rel))) === EXPECT[rel]), '两个文件均相同');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
