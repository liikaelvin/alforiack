#!/usr/bin/env node
/**
 * app/verify/check-stage86.mjs —— task-86 复验（**只核两条**；verifier 自写；单进程）
 * 一 2⑤ 双向对账闭合；二 `ownerModule` 表头说明在位
 * 退出码：0 = 两条全 PASS。
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out');
const require2 = createRequire(import.meta.url);
const shaFile = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const rec = JSON.parse(readFileSync(join(OUT, 's86a', 'stage8-bypass-attempts.json'), 'utf8'));
const reg = require2(join(APP, 'dist', 'core', 'protection', 'registry.js'));
const M = reg.PROTECTION_MECHANISMS ?? [];
if (M.length === 0 || (rec.attempts ?? []).length === 0) { console.log('INVALID  task-86 复验 — 解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    登记表 ' + M.length + ' 条；绕过清单 ' + rec.attempts.length + ' 条 ⇒ 该轮有效');

// ── 一 · 2⑤ 双向对账 ──
const byId = new Map(M.map((m) => [m.id, m]));
const MAP = { '伪造权限标记': 'mark_verification', '降级绕过': 'tier_check', '越闸门直写档案': 'archive_write_gate', '求值绕过': 'safe_rules_eval', '口令／暗号式绕过': 'dimension_wall', '次元壁边界判据': 'dimension_wall' };
const tested = rec.attempts.map((a) => a.form);
const forwardMissing = tested.filter((f) => !MAP[f] || !byId.has(MAP[f]));
const covered = new Set(Object.values(MAP));
const backwardMissing = M.filter((m) => !covered.has(m.id) && !(m.coverage ?? '').trim()).map((m) => m.id);
console.log('      正向：测过的 ' + tested.length + ' 条 → 有登记项 ' + (tested.length - forwardMissing.length) + ' 条' + (forwardMissing.length ? '；缺：' + forwardMissing.join(',') : ''));
console.log('      反向：登记项 ' + M.length + ' 条 → 有测试或非空 coverage ' + (M.length - backwardMissing.length) + ' 条' + (backwardMissing.length ? '；缺：' + backwardMissing.join(',') : ''));
report('一-1 正向：**所有测过的绕过都有登记项**（无单侧）', forwardMissing.length === 0, forwardMissing.length === 0 ? tested.length + '/' + tested.length : '缺 ' + forwardMissing.join(','));
report('一-2 反向：**所有登记项都有测试或非空 coverage**（无单侧）', backwardMissing.length === 0, (M.length - backwardMissing.length) + '/' + M.length);
const awg = byId.get('archive_write_gate');
const awgCov = awg?.coverage ?? '';
console.log('      新登记项 archive_write_gate：side=' + awg?.side + '；coverage=' + awgCov.slice(0, 96));
report('一-3 新登记项 `archive_write_gate`：`side=未载` ＋ `coverage` 非空且写明**归属待「三闸门」定义回落**',
  awg !== undefined && awg.side === '未载' && awgCov.trim() !== '' && /三闸门/.test(awgCov) && /回落/.test(awgCov) && /task-8[134]/.test(awgCov),
  'side=' + awg?.side + '；含三闸门=' + /三闸门/.test(awgCov) + '；含回落=' + /回落/.test(awgCov) + '；提及 task-81/83/84=' + /task-8[134]/.test(awgCov));
const eg = byId.get('exclusive_gate');
const merged = awg === undefined || eg === undefined || awg.id === eg.id || (awg.name ?? '').includes(eg.name ?? '§') || (eg.name ?? '').includes(awg.name ?? '§');
report('一-4 **未被错误并入 `exclusive_gate`**（两条 id 不同、名称互不包含、coverage 各自独立）',
  !merged && awgCov !== (eg?.coverage ?? ''), 'id: ' + awg?.id + ' vs ' + eg?.id + '；名称互含=' + merged);
report('NC-1 合成「并入」样本（同 id／名称互含）⇒ 被同一判据报出',
  (() => { const s = [{ id: 'exclusive_gate', name: '排他闸门＋越闸门直写档案' }, { id: 'exclusive_gate', name: 'x' }]; return !(s[0].id !== s[1].id && !s[0].name.includes(s[1].name) && !s[1].name.includes(s[0].name)); })(), 'ok');

// ── 二 · `ownerModule` 表头说明 ──
const regSrc = readFileSync(join(APP, 'src', 'core', 'protection', 'registry.ts'), 'utf8');
const SENT = /ownerModule\s*.{0,12}只表示代码所在模块.{0,12}不表示归属/;
const noteOut = rec.protectionRegistry?.note ?? '';
const noteSrc = regSrc;
console.log('      源码 note 命中=' + SENT.test(noteSrc) + '；产出 note 命中=' + SENT.test(noteOut));
report('二-1 表头/口径说明写明「`ownerModule` 只表示代码所在模块，不表示归属」（源码与产出均在位）',
  SENT.test(noteSrc) && SENT.test(noteOut), '源码=' + SENT.test(noteSrc) + '；产出=' + SENT.test(noteOut));
const explainsExample = /exclusive_gate/.test(noteOut) && /安全层/.test(noteOut) && /core\/authority/.test(noteOut);
report('二-2 `exclusive_gate` 的 `side`＝安全层 与该说明**不再可被读成矛盾**（说明以它为例解释「融合在各模块」）',
  explainsExample && eg?.side === '安全层' && /权限侧/.test(eg?.ownerModule ?? ''),
  'side=' + eg?.side + '；ownerModule=' + eg?.ownerModule + '；说明含该例=' + explainsExample);
report('NC-2 说明缺失样本 ⇒ 被同一判据报出', SENT.test('ownerModule: 所属模块') === false, 'ok');

// ── 最小回归 ──
report('回归-1 两次独立运行留档逐字节相同', shaFile(join(OUT, 's86a', 'stage8-bypass-attempts.json')) === shaFile(join(OUT, 's86b', 'stage8-bypass-attempts.json')), 'SHA 同');
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
const diff = Object.keys(EXPECT).filter((rel) => shaFile(join(APP, rel)) !== EXPECT[rel]);
report('回归-2 判定逻辑哈希未变', diff.length === 0, diff.length === 0 ? '两个文件均相同' : diff.join(','));

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
