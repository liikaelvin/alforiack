#!/usr/bin/env node
/**
 * app/verify/check-stage99.mjs —— task-99 独立验收（D3 留档 ＋ Q-004 落地；verifier 自写；单进程、不 spawn）
 * 新口径（Lead 冻结）：「常数必须可溯源到获批」。R-009 先断条数。
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require2 = createRequire(import.meta.url);
const fails = []; const notes = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };
const note = (id, d) => { notes.push(id); console.log('NOTE  ' + id + '  —  ' + d); };

const d3 = JSON.parse(readFileSync(join(APP, 'data', 'poststage-d3-status.json'), 'utf8'));
const q4 = JSON.parse(readFileSync(join(APP, 'data', 'stage97-q004.json'), 'utf8'));
const off = require2(join(APP, 'dist', 'core', 'connect', 'offset.js'));
if (!d3.status || !q4.kTrace || (q4.rangeAuthority ?? []).length === 0) { console.log('INVALID  task-99 复核 — 解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    D3 status=' + d3.status + '；kTrace 字段=' + Object.keys(q4.kTrace).length + '；rangeAuthority=' + q4.rangeAuthority.length + ' 条 ⇒ 该轮有效');

// ── 1 · D3 持久落点 ──
report('1 D3 结论在**留档字段**里可读（不只 stdout）：`status=暂缓 · 保留可选` ＋ item/reason/notDoing',
  d3.item === 'D3(阶段 7 / DSH 适配器)' && d3.status === '暂缓 · 保留可选' && /暂缓/.test(d3.reason ?? '')
  && (d3.notDoing ?? []).length === 2 && /持久落点/.test(d3.note ?? ''),
  'status=' + d3.status + '；notDoing=' + (d3.notDoing ?? []).join('/'));

// ── 2 · Q-004 规则＋四项性质（我方独立实测）──
const range = { parameterId: 'emo_joy', rangeUpper: 1, rangeSource: 'x' };
const call = (direction, strength, confidence, r = range) => off.offsetOf({ direction, strength, confidence }, r);
const pos = call(1, 1, 1); const neg = call(-1, 1, 1); const zero = call(0, 1, 1);
console.log('      实测：kFor=' + off.kFor(range) + '；(+1,1,1)=' + pos + '；(-1,1,1)=' + neg + '；(0,1,1)=' + zero);
report('2a 符号随 `direction`（+1→正／−1→负／0→0）', pos > 0 && neg < 0 && zero === 0, pos + '/' + neg + '/' + zero);
const s1 = Math.abs(call(1, 0.2, 1)); const s2 = Math.abs(call(1, 0.5, 1)); const s3 = Math.abs(call(1, 0.9, 1));
report('2b 量级**单调于 `strength`**', s1 < s2 && s2 < s3, [s1, s2, s3].join('<'));
const c1 = Math.abs(call(1, 0.5, 1)); const c05 = Math.abs(call(1, 0.5, 0.5)); const c0 = Math.abs(call(1, 0.5, 0));
report('2c `confidence` 作**乘子**（1.0→k·s／0.5→半／0→0）', Math.abs(c05 - c1 / 2) < 1e-12 && c0 === 0 && c1 > 0, c1 + '/' + c05 + '/' + c0);
const huge = call(1, 10, 1);
report('2d **钳制在值域内**（越界输入 strength=10 ⇒ 压到 rangeUpper=1）', huge === range.rangeUpper, 'offset=' + huge + '（rangeUpper=1）');
report('2e `k` **由推导得出**（kFor＝rangeUpper/2；rangeUpper=1 ⇒ 0.5），非写死', off.kFor(range) === range.rangeUpper / 2, 'kFor=' + off.kFor(range));
report('2f 留档 `properties` 四条与**我方实测一致**', Object.values(q4.properties ?? {}).every((v) => v === true) && pos > 0 && s1 < s3 && c0 === 0 && huge === 1, JSON.stringify(q4.properties));

// ── 3 · 来源标注 ＋ k 溯源 ──
const kt = q4.kTrace;
const auth = q4.rangeAuthority ?? [];
const tierOk = auth.every((a) => ['②', '③'].includes(a.tier) && typeof a.rangeSource === 'string' && a.rangeSource.trim() !== '');
console.log('      kTrace=' + JSON.stringify(kt));
console.log('      值域：' + auth.map((a) => a.parameterId + ':' + a.tier + '(' + a.rangeUpper + ')').join(' / '));
report('3a `kTrace` 四字段齐且 `derivation=\'rangeUpper / 2\'`、`approvedBy=\'Q-004=A\'`',
  ['derivation', 'approvedBy', 'approvalSource', 'valueUsed'].every((k) => k in kt)
  && kt.derivation === 'rangeUpper / 2' && kt.approvedBy === 'Q-004=A' && String(kt.approvalSource).trim() !== '',
  'derivation=' + kt.derivation + '；approvedBy=' + kt.approvedBy);
report('3b 值域**逐项带 `tier`∈{②,③} ＋ 出处**', tierOk, auth.length + '/' + auth.length);
const approveQ4 = (q4.approvals ?? []).find((a) => a.id === 'Q-004' && a.decision === 'A');
report('3c 批准记录含 `Q-004=A`（结构化条目 ＋ 出处非空）',
  approveQ4 !== undefined && String(approveQ4.source ?? '').trim() !== '',
  'approvals=' + (q4.approvals ?? []).map((a) => a.id + '=' + a.decision).join(',') + '；Q-004 出处=' + String(approveQ4?.source ?? '').slice(0, 42));

// ── 4 · 常量纪律（我方机检 ＋ R-035 能命中）──
const src = readFileSync(join(APP, 'src', 'core', 'connect', 'offset.ts'), 'utf8');
const stripped = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const FLOAT = /\b\d+\.\d+\b/;
const HARD_K = /\b(k|K)\s*[:=]\s*-?\d/;
const GREEK = /\b(beta|alpha|gamma|lambda|theta)\b\s*[:=]/;
const floatHits = stripped.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => FLOAT.test(l));
const kHits = stripped.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => HARD_K.test(l));
const greekHits = stripped.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => GREEK.test(l));
console.log('      第 4 条口径：范围=`app/src/core/connect/offset.ts`（.ts，**剔除注释与字符串**）；三类模式＝浮点字面量／`k=`数字／希腊常数');
console.log('      命中数：浮点=' + floatHits.length + '；写死 k=' + kHits.length + '；希腊常数=' + greekHits.length);
for (const [n, l] of [...floatHits, ...kHits, ...greekHits].slice(0, 5)) console.log('        · L' + n + ' ' + l.trim().slice(0, 70));
report('4a `offset.ts` 剔除注释后**浮点字面量 0 处、无写死 k、无希腊常数**（只允许 `rangeUpper / 2` 这一处推导）',
  floatHits.length === 0 && kHits.length === 0 && greekHits.length === 0 && /rangeUpper\s*\/\s*2/.test(stripped),
  '浮点=' + floatHits.length + '／写死k=' + kHits.length + '／希腊=' + greekHits.length + '；推导在场=' + /rangeUpper\s*\/\s*2/.test(stripped));
report('NC-4（R-035）合成「写死 k」与「浮点常数」样本 ⇒ 被同一判据报出',
  HARD_K.test('const k = 0.5;') && FLOAT.test('return 0.5 * s;') && GREEK.test('const beta = 1;')
  && !HARD_K.test('  return range.rangeUpper / 2;') && !FLOAT.test('  return range.rangeUpper / 2;'),
  '三类样本报出、合法推导不报');

// ── 负控制（三条）──
const judgeKTrace = (t) => ['derivation', 'approvedBy', 'approvalSource', 'valueUsed'].every((k) => k in (t ?? {}))
  && t.derivation === 'rangeUpper / 2' && t.approvedBy === 'Q-004=A';
report('NC-a **不可溯源的 k**（写死／缺 `approvedBy`）⇒ 报出', judgeKTrace({ derivation: 'hardcoded 0.5', valueUsed: 0.5 }) === false && judgeKTrace(kt) === true, 'ok');
const judgeTier = (list) => list.every((a) => ['②', '③'].includes(a.tier) && String(a.rangeSource ?? '').trim() !== '');
report('NC-b **缺 `tier` 的取值**（`tier: undefined`）⇒ 报出', judgeTier([{ parameterId: 'x', rangeUpper: 1, rangeSource: 'y' }]) === false && judgeTier(auth) === true, 'ok');
const judgeClamp = (v, r) => Math.abs(v) <= r.rangeUpper + 1e-12;
report('NC-c **越界未钳制**（合成 offset=5 > rangeUpper=1）⇒ 报出', judgeClamp(5, range) === false && judgeClamp(huge, range) === true, 'ok');

// ── 5 · 边界 ──
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
report('5 既有判定逻辑哈希未变', Object.keys(EXPECT).every((rel) => sha(join(APP, rel)) === EXPECT[rel]), '两个文件均相同');
note('观察 常量纪律的口径边界', '本轮口径只扫**代码**（`offset.ts`）；`values-g012-approved.json`／`stage97-q004.json` 里的数值属**数据**，按 Lead 冻结口径**不受限**且已带 tier＋出处。');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
console.log('[summary] NOTE = ' + (notes.length === 0 ? '无' : notes.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
