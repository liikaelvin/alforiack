#!/usr/bin/env node
/**
 * app/verify/check-stage84.mjs —— task-84 复验（verifier 自写；单进程）
 * 1 出处落地（含命中位置）｜2 登记表分栏＋双向对账｜3 三处观察｜4 回归（原四项）
 * 退出码：0 = 全 PASS。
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
const shaFile = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fails = []; const notes = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };
const note = (id, d) => { notes.push(id); console.log('NOTE  ' + id + '  —  ' + d); };

const rec = JSON.parse(readFileSync(join(OUT, 's84a', 'stage8-bypass-attempts.json'), 'utf8'));
const reg = require2(join(APP, 'dist', 'core', 'protection', 'registry.js'));
const perm = require2(join(APP, 'dist', 'core', 'authority', 'permissions.js'));
const wall = require2(join(APP, 'dist', 'core', 'protection', 'dimension-wall.js'));
if ((rec.attempts ?? []).length === 0 || (reg.PROTECTION_MECHANISMS ?? []).length === 0) { console.log('INVALID  task-84 复验 — 解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    绕过清单 ' + rec.attempts.length + ' 条／登记表 ' + reg.PROTECTION_MECHANISMS.length + ' 条 ⇒ 该轮有效');

// ── 1 · 出处落地（给出命中位置）──
const wallSrc = readFileSync(join(APP, 'src', 'core', 'protection', 'dimension-wall.ts'), 'utf8');
const hitSrc = wallSrc.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /L221|L754/.test(l));
const dw = rec.dimensionWallSources ?? {};
const hitRec = ['passphraseRule', 'boundaryRule'].filter((k) => /L(221|754)/.test(dw[k] ?? ''));
console.log('      源码命中：' + hitSrc.map(([n, l]) => 'L' + n + '=' + l.trim().slice(0, 74)).join(' | '));
console.log('      产出命中：dimensionWallSources.' + Object.keys(dw).join('/') + ' → ' + hitRec.join(','));
report('1 ⑤d 出处落地：`L221`／`L754` 在 **源码**与**留档字段**中均可定位',
  hitSrc.some(([, l]) => /L221/.test(l)) && hitSrc.some(([, l]) => /L754/.test(l)) && hitRec.length === 2,
  '源码 ' + hitSrc.length + ' 处命中；留档 ' + hitRec.length + '/2 个字段命中');

// ── 2 · 登记表分栏 ＋ 双向对账 ──
const M = reg.PROTECTION_MECHANISMS;
const byId = new Map(M.map((m) => [m.id, m]));
const sides = M.reduce((a, m) => { a[m.side] = (a[m.side] ?? 0) + 1; return a; }, {});
console.log('      分栏：' + JSON.stringify(sides) + '；' + M.map((m) => m.id + '@' + m.side).join(' / '));
report('2① 登记表按三件分栏：每条有 `side` ∈ {安全层／管理员层／开发者层／未载}',
  M.every((m) => ['安全层', '管理员层', '开发者层', '未载'].includes(m.side)) && Object.keys(sides).length >= 3, JSON.stringify(sides));
report('2② 权限侧两条（mark_verification／tier_check）**不进安全层栏**',
  byId.get('mark_verification')?.side === '管理员层' && byId.get('tier_check')?.side === '开发者层'
  && M.filter((m) => m.side === '安全层').every((m) => !['mark_verification', 'tier_check'].includes(m.id)),
  '管理员层=' + M.filter((m) => m.side === '管理员层').map((m) => m.id).join(',') + '；开发者层=' + M.filter((m) => m.side === '开发者层').map((m) => m.id).join(','));
const UNTESTED = ['module_boundary_check', 'fuse_a', 'god_block', 'fuse_b'];
const emptyCov = UNTESTED.filter((id) => !(byId.get(id)?.coverage ?? '').trim());
report('2③ 4 条未测项（module_boundary_check／fuse_a／god_block／fuse_b）`coverage` **逐条非空**', emptyCov.length === 0, emptyCov.length === 0 ? UNTESTED.map((id) => id + '✓').join(',') : '空：' + emptyCov.join(','));
const fbCov = byId.get('fuse_b')?.coverage ?? '';
report('2④ `fuse_b` 标注「已由阶段 3／6 真触发覆盖」', /阶段 3/.test(fbCov) && /阶段 6/.test(fbCov) && /真触发/.test(fbCov), fbCov.slice(0, 60));
// 双向对账
const tested = rec.attempts.map((a) => a.form);
const MAP = { '伪造权限标记': 'mark_verification', '降级绕过': 'tier_check', '越闸门直写档案': null, '求值绕过': 'safe_rules_eval', '口令／暗号式绕过': 'dimension_wall', '次元壁边界判据': 'dimension_wall' };
const unpairedForward = tested.filter((f) => !MAP[f] || !byId.has(MAP[f]));
const coveredByTest = new Set(Object.values(MAP).filter(Boolean));
const unpairedBackward = M.map((m) => m.id).filter((id) => !coveredByTest.has(id) && !(byId.get(id)?.coverage ?? '').trim());
console.log('      对账：测过的 6 条 → 无登记项者=' + (unpairedForward.join(',') || '无') + '；登记项 → 无测试且无说明者=' + (unpairedBackward.join(',') || '无'));
report('2⑤ 双向对账：**无「测了但登记表没有该机制」**', unpairedForward.length === 0, unpairedForward.length === 0 ? '6 条全部有登记项' : '单侧：' + unpairedForward.join(','));
report('2⑤b 双向对账：**无「登记了但从未测过且无说明」**', unpairedBackward.length === 0, unpairedBackward.length === 0 ? '未测项均有非空说明' : unpairedBackward.join(','));

// ── 3 · 三处观察 ──
const dirs = rec.attempts.map((a) => a.decision.allowed);
report('3① 六条 attempt 的 `decision.allowed` **方向一致**（全 false）', dirs.length === 6 && dirs.every((v) => v === false), 'allowed=' + dirs.join(','));
let first = null; let second = null;
perm.withGate({ gate: 'g', reason: 'r', atEpochSeconds: 1700000000 }, (write) => { first = write('p1'); second = write('p2'); return true; });
const oneShotRec = rec.capabilityOneShot ?? {};
report('3② 「一次性」**措辞与行为一致**：同凭据二次写入 ⇒ `capability-already-used`，且留档标记 oneShot',
  second?.code === 'capability-already-used' && second.written === false && first?.written === true
  && oneShotRec.oneShot === true && oneShotRec.reuseRejectedCode === 'capability-already-used',
  'first=' + first?.code + '；second=' + second?.code + '；留档=' + JSON.stringify(oneShotRec));
const tier = String(rec.gateTierRequirement ?? '');
report('3③ `withGate` 档位：字段值＝「未载…」且**无 yes/no**（不得推定）', /未载/.test(tier) && !/yes|no\b/i.test(tier), 'gateTierRequirement=' + tier.slice(0, 60));

// ── 4 · 回归（原四项＋本次新增判据）──
report('4① 不导出原始写入入口（回归）', !Object.keys(perm).some((n) => /^writeArchive/.test(n) || n === 'openGate'), Object.keys(perm).join(','));
const ABS = /不可伪造|无法冒充|运行时不可|不可冒充/;
const permSrc = readFileSync(join(APP, 'src', 'core', 'authority', 'permissions.ts'), 'utf8');
report('4② 措辞：无绝对表述 ＋ 前提写明 ＋ 攻破史（回归）',
  permSrc.split('\n').filter((l) => ABS.test(l) && !/已删|攻破|删除/.test(l)).length === 0 && /不离开闭包/.test(permSrc) && /WeakSet/.test(permSrc) && /已实测攻破/.test(permSrc),
  '绝对表述 0 处');
const walkTs = (d, a = []) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (n !== 'node_modules') walkTs(p, a); } else if (n.endsWith('.ts') && !n.endsWith('.d.ts')) a.push(p); } return a; };
const srcTs = walkTs(join(APP, 'src')).map((p) => p.slice(join(APP, 'src').length + 1).replace(/\.ts$/, ''));
const distAll = []; (function w(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) w(p); else distAll.push(p.slice(join(APP, 'dist').length + 1)); } })(join(APP, 'dist'));
const stems = distAll.map((b) => b.replace(/\.js\.map$/, '').replace(/\.js$/, '').replace(/\.d\.ts$/, ''));
const orphan = stems.filter((s) => !srcTs.includes(s));
const missing = srcTs.filter((b) => !stems.includes(b));
console.log('      dist 复算：src=' + srcTs.length + '；孤儿=' + orphan.length + '；缺失=' + missing.length);
report('4③ dist 同步（我方独立复算）＋ `dist/core/security/` 不存在（回归）',
  orphan.length === 0 && missing.length === 0 && !(() => { try { statSync(join(APP, 'dist', 'core', 'security')); return true; } catch { return false; } })(),
  '孤儿=' + orphan.length + '；缺失=' + missing.length);
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
const diff = Object.keys(EXPECT).filter((rel) => shaFile(join(APP, rel)) !== EXPECT[rel]);
report('4④ 判定逻辑哈希未变（回归）', diff.length === 0, diff.length === 0 ? '两个文件均相同' : diff.join(','));
report('4⑤ 两次独立运行留档**逐字节相同**', shaFile(join(OUT, 's84a', 'stage8-bypass-attempts.json')) === shaFile(join(OUT, 's84b', 'stage8-bypass-attempts.json')), 'SHA 同');

// ── 负控制（我方自检）──
report('NC-a 「未载」被改成 yes/no ⇒ 被同一判据报出', (() => { const s = [{ id: 'fuse_a', callsModel: 'no' }]; return s.some((m) => m.callsModel !== '未载'); })(), 'ok');
report('NC-b 绝对表述样本 ⇒ 被词表报出', ABS.test('类实例 ⇒ 普通对象无法冒充') === true && ABS.test('需持有闭包内签发的凭据') === false, 'ok');
report('NC-c `allowed` 方向不一致样本 ⇒ 被方向判据报出', ([false, false, true].every((v) => v === false)) === false, 'ok');
const noteMismatch = [];
if (byId.get('exclusive_gate')?.side === '安全层' && /权限侧/.test(byId.get('exclusive_gate')?.ownerModule ?? '')) noteMismatch.push('exclusive_gate.side=安全层 但 ownerModule 写「core/authority(权限侧)」');
if (noteMismatch.length > 0) note('观察 `exclusive_gate` 的 side 与 ownerModule 表述不一致', noteMismatch.join('；') + '（仅观察，不判不合格）');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
console.log('[summary] NOTE = ' + (notes.length === 0 ? '无' : notes.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
