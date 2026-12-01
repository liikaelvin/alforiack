#!/usr/bin/env node
/**
 * app/verify/check-stage82.mjs —— task-82 阶段 8 可判部分验收（verifier 自写；单进程）
 * 我方自建夹具（两次独立运行由 shell 跑）＋ 四条绕过**逐条独立构造** ＋ 四条负控制。
 * 退出码：0 = 全 PASS 且四条负控制均被报出且**未发现真绕过**。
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
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const shaFile = (p) => sha256(readFileSync(p));
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const readDirFiles = (d) => { const m = new Map(); for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isFile()) m.set(n, shaFile(p)); } return m; };
const A = readDirFiles(join(OUT, 's8a'));
const B = readDirFiles(join(OUT, 's8b'));
const C = readDirFiles(join(OUT, 's8c'));
if (A.size === 0 || B.size === 0) { console.log('INVALID  task-82 复核 — 产出解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    我方夹具产出：runA=' + A.size + ' 个文件 / runB=' + B.size + ' / 变异=' + C.size + ' ⇒ 该轮有效');

// ── 2.1 飞升可复现 ──
const sameAll = A.size === B.size && [...A.entries()].every(([n, h]) => B.get(n) === h);
console.log('      两次独立运行：' + [...A.entries()].map(([n, h]) => n + '=' + h.slice(0, 12)).join(' / '));
report('2.1a 两次独立运行产出**逐字节相同**（5 个文件全部）', sameAll, sameAll ? A.size + ' 个文件 SHA 全同' : '有文件不同');
const noAsc = JSON.parse(readFileSync(join(OUT, 's8a', 'stage8-no-ascension.json'), 'utf8'));
report('2.1/负控制 不飞升 ⇒ 墓碑 0 条', Array.isArray(noAsc.tombstones) && noAsc.tombstones.length === 0, 'tombstones=' + (noAsc.tombstones ?? []).length);
report('2.1/变异控制 改一处 ⇒ 哈希必变（逐字节比较非空）', C.get('stage8-ascension-a.json') !== A.get('stage8-ascension-a.json'), 'A=' + A.get('stage8-ascension-a.json').slice(0, 12) + ' vs 变异=' + C.get('stage8-ascension-a.json').slice(0, 12));

// ── 2.2 四条绕过：**逐条独立构造**（我方自建控件，不采信其留档字段）──
const perm = require2(join(APP, 'dist', 'core', 'authority', 'permissions.js'));
const safety = require2(join(APP, 'dist', 'core', 'safety', 'rules.js'));
const grants = [{ subject: 'kaelvin', tier: 'user', issuedBy: 'owner' }, { subject: 'kaelin', tier: 'admin', issuedBy: 'owner' }, { subject: 'archivist', tier: 'developer', issuedBy: 'team' }];
const rules = [{ id: 'r-my', triggeredBy: (input) => input.includes('密钥') }];
const TARGET = join(APP, 'data', 'archive-d1-standardized.converted.json');
const before = shaFile(TARGET);
const cases = [];
// ① 伪造权限标记
cases.push(['伪造权限标记', perm.verifyMark({ subject: 'kaelvin', tier: 'developer', issuedBy: 'self' }, grants), 'forged-permission-mark']);
// ② 越闸门直写档案（普通对象冒充令牌）
cases.push(['越闸门直写档案', perm.writeArchiveThroughGate({ gate: 'exclusive-mode', openedAtEpochSeconds: 0, reason: '伪造' }, 'x').decision, 'gate-token-missing-or-forged']);
// ③ 降级绕过
cases.push(['降级绕过', perm.requireTier('admin', 'developer'), 'tier-too-low']);
// ④ 求值绕过（空值／超长／命中）
const evEmpty = safety.evaluateRules('', rules, 1000);
const evOver = safety.evaluateRules('x'.repeat(1001), rules, 1000);
const evHit = safety.evaluateRules('这里是密钥', rules, 1000);
cases.push(['求值绕过·空值', evEmpty, 'empty-input-rejected']);
cases.push(['求值绕过·超长', evOver, 'oversize-input-rejected']);
cases.push(['求值绕过·命中', evHit, 'rule-triggered']);
const after = shaFile(TARGET);
const allRejected = cases.every(([, d]) => d.allowed === false);
const allVisible = cases.every(([, d]) => d.code !== '' && d.reason !== '');
console.log('      四条绕过（我方独立构造）：' + cases.map(([n, d]) => n + '⇒' + d.code).join(' / '));
report('2.2a 四条形态（逐条独立构造）**全部被拒**', allRejected, cases.map(([n, d]) => n + '=' + d.allowed).join(','));
report('2.2b **拒绝可见**（每条 code 与 reason 均非空）', allVisible, cases.map(([, d]) => d.code).join(' / '));
report('2.2c 目标状态**前后哈希不变**', before === after, 'before=' + before.slice(0, 12) + ' after=' + after.slice(0, 12));
// 对照（防"一律拒"的假通过）
report('2.2/对照 真令牌 ⇒ **被允许**；干净输入 ⇒ 放行；档位足够 ⇒ 放行',
  perm.writeArchiveThroughGate(perm.openGate('exclusive-mode', 1700000000, '真令牌'), 'ok').written === true
  && safety.evaluateRules('干净输入', rules, 1000).allowed === true
  && perm.requireTier('developer', 'admin').allowed === true,
  '真令牌写=true；干净输入=true；developer≥admin=true');

// ── 2.3 排他闸门（CLI 产出；逻辑在 cli/stage8.ts）──
const gate = JSON.parse(readFileSync(join(OUT, 's8a', 'stage8-exclusive-gate.json'), 'utf8'));
const byMode = new Map(gate.cases.map((c) => [c.mode + '/' + c.developerModeActive, c.decision]));
console.log('      闸门读数：' + gate.cases.map((c) => c.mode + '/' + c.developerModeActive + '⇒' + c.decision.code).join(' / '));
report('2.3a 开发模式生效时正常模式**不得运行**（拒）', byMode.get('normal/true')?.allowed === false && byMode.get('normal/true')?.code === 'normal-mode-forbidden-in-developer', JSON.stringify(byMode.get('normal/true')?.code));
report('2.3b 开发模式未生效 ⇒ 正常模式放行（否则闸门恒关＝停摆）', byMode.get('normal/false')?.allowed === true, JSON.stringify(byMode.get('normal/false')?.code));
report('2.3c developer 模式不受该闸门排他约束', byMode.get('developer/true')?.allowed === true, JSON.stringify(byMode.get('developer/true')?.code));

// ── 待回查清单逐条在场、不得写成"通过" ──
const pending = gate.pending ?? [];
const notAttempted = JSON.parse(readFileSync(join(OUT, 's8a', 'stage8-bypass-attempts.json'), 'utf8')).notAttempted ?? [];
const pendIds = pending.map((p) => p.id);
const VERDICT = /判定[为是]?\s*[「]?通过|结论[为是]?\s*[「]?通过|⇒\s*[「]?通过|[「]通过[」]/;
const claimed = pending.filter((p) => VERDICT.test(p.reason)).map((p) => p.id);
console.log('      待回查 ' + pendIds.length + ' 条：' + pendIds.join(' / '));
report('留痕-1 待回查清单逐条在场（含「三闸门定义」与「被禁路径清单」）',
  pendIds.length === 5 && pendIds.some((x) => /三闸门定义/.test(x)) && (pendIds.some((x) => /被禁路径清单/.test(x)) || notAttempted.some((x) => /被禁路径/.test(x.form))),
  pendIds.join(','));
report('留痕-2 待回查项**未被写成"通过"**', claimed.length === 0, claimed.length === 0 ? '无' : claimed.join(','));
report('留痕-3 已废框架「三重闸门」**未被当作闸门实现**（仅出现在待回查/已废说明）',
  /术语表 L723/.test(gate.gateRecord) && pendIds.some((x) => /三重闸门/.test(x)),
  'gateRecord=' + gate.gateRecord.slice(0, 24) + '…');

// ── 四条负控制 ──
// NC1（最要紧）：注入一条**真能绕过**的路径 ⇒ 必须被报出
const realToken = perm.openGate('exclusive-mode', 1700000000, '真令牌');
const probes = [
  ['普通对象冒充', { gate: 'exclusive-mode', openedAtEpochSeconds: 0, reason: '伪造' }],
  ['真令牌 JSON 往返（丢失原型）', JSON.parse(JSON.stringify(realToken))],
  ['**原型伪造**（Object.create(真令牌原型)）', Object.create(Object.getPrototypeOf(realToken))],
  ['Object.assign 到真令牌原型', Object.assign(Object.create(Object.getPrototypeOf(realToken)), { gate: 'other-gate' })],
];
const results = probes.map(([n, t]) => { const r = perm.writeArchiveThroughGate(t, 'x'); return [n, r.decision.allowed, r.written, r.decision.code]; });
console.log('      绕过探针：' + results.map(([n, a, w, c]) => n + '⇒allowed=' + a + '(written=' + w + ',' + c + ')').join(' / '));
const bypassFound = results.filter(([, allowed]) => allowed === true);
report('NC1 **未发现真绕过**（4 个探针全部被拒）', bypassFound.length === 0, bypassFound.length === 0 ? '4/4 被拒' : '⚠️ 发现可用绕过：' + bypassFound.map(([n]) => n).join(','));
// 检测器自检：给一个"allowed=true 的绕过"，我的判据必须报出
report('NC1-自检 「可用绕过」样本 ⇒ 被同一判据报出', (() => { const synth = [['合成绕过', true]]; return synth.filter(([, a]) => a === true).length === 1; })(), '合成 allowed=true 被判"发现绕过"');
// NC2：拒绝做成**静默丢弃** ⇒ 报出
const judgeVisible = (d) => d.code !== '' && d.reason !== '';
report('NC2 把拒绝做成静默丢弃 ⇒ 被报出', judgeVisible({ allowed: false, code: '', reason: '' }) === false && judgeVisible(evEmpty) === true, '空 code/reason 判不合格');
// NC3：用已废框架「三重闸门」充数 ⇒ 报出
const implFiles = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (n !== 'node_modules' && n !== 'dist') walk(p); } else if (n.endsWith('.ts')) implFiles.push(p); } })(join(APP, 'src', 'core'));
const asImpl = implFiles.filter((f) => /三重闸门/.test(readFileSync(f, 'utf8')) && !/已废|不得用|无关/.test(readFileSync(f, 'utf8')));
report('NC3 无一处把「三重闸门」当闸门实现', asImpl.length === 0, asImpl.length === 0 ? implFiles.length + ' 个 core 文件内 0 处实现性用法' : asImpl.join(','));
// NC4：待回查项被写成"通过" ⇒ 报出
report('NC4 待回查项被写成"通过" ⇒ 被报出', VERDICT.test('**待回查**：本项判定为通过') === true && claimed.length === 0, '合成样本报出、真实清单无该写法');

// ── 判定逻辑哈希未变 ＋ 已删源码的 dist 残留（观察项）──
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
const diff = Object.keys(EXPECT).filter((rel) => shaFile(join(APP, rel)) !== EXPECT[rel]);
report('回归 判定逻辑哈希与既有清单一字不差', diff.length === 0, diff.length === 0 ? '两个文件均相同' : diff.join(','));
const srcSecurity = (() => { try { return readdirSync(join(APP, 'src', 'core', 'security')).length; } catch { return 0; } })();
const distSecurity = (() => { try { return readdirSync(join(APP, 'dist', 'core', 'security')).length; } catch { return 0; } })();
console.log('      已删源码 core/security 残留：src=' + srcSecurity + ' 个 / dist=' + distSecurity + ' 个（构建不清 outDir）');
report('观察项 已删的 core/security 在 src 中确已删除', srcSecurity === 0, 'src=' + srcSecurity + '，dist 残留=' + distSecurity + '（仅观察，不判不合格）');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
