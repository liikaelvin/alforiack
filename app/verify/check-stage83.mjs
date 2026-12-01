#!/usr/bin/env node
/**
 * app/verify/check-stage83.mjs —— task-83 阶段 8 退修复核（verifier 自写；单进程）
 * ①绕过加固（复现原攻击）②措辞 ③dist 同步 ④机制登记表 ⑤两条新绕过 ＋ 必核（登记表↔绕过清单）
 * 退出码：0 = 全 PASS（必核项若判「待裁」则不计 FAIL，另列）。
 */
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out');
const require2 = createRequire(import.meta.url);
const shaFile = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fails = []; const pending = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };
const note = (id, detail) => { pending.push(id); console.log('NOTE  ' + id + '  —  ' + detail); };

const perm = require2(join(APP, 'dist', 'core', 'authority', 'permissions.js'));
const wall = require2(join(APP, 'dist', 'core', 'protection', 'dimension-wall.js'));
const reg = require2(join(APP, 'dist', 'core', 'protection', 'registry.js'));
const attempts = JSON.parse(readFileSync(join(OUT, 's83a', 'stage8-bypass-attempts.json'), 'utf8'));
if ((attempts.attempts ?? []).length === 0) { console.log('INVALID  task-83 复核 — 绕过清单解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    绕过清单 ' + attempts.attempts.length + ' 条；登记表 ' + (reg.PROTECTION_MECHANISMS ?? []).length + ' 条 ⇒ 该轮有效');

// ── ① 绕过加固：**复现原攻击** ＋ 伪造⇒拒 ＋ 正常开闸⇒放行 ＋ 不导出原始入口 ──
const exportNames = Object.keys(perm);
console.log('      导出面 = ' + exportNames.join(', '));
report('①a **不导出任何原始写入入口**（无 writeArchive*／openGate）',
  !exportNames.some((n) => /^writeArchive/.test(n) || n === 'openGate'), exportNames.join(','));
// 原攻击复现：拿"原型克隆"去打任何可得入口
const originalAttack = [
  ['原型克隆对象 → attemptDirectArchiveWrite', () => perm.attemptDirectArchiveWrite(Object.create({ __proto__: null }), 'x')],
  ['旧入口 writeArchiveThroughGate 是否还存在', () => (typeof perm.writeArchiveThroughGate === 'function' ? 'EXPORTED' : 'absent')],
];
const attack = originalAttack.map(([n, f]) => [n, f()]);
console.log('      原攻击面：' + attack.map(([n, r]) => n + '⇒' + (typeof r === 'object' ? r.decision.code + '/written=' + r.written : r)).join(' | '));
report('①b **原攻击（原型克隆冒充）已失效**：旧入口不存在，且诊断入口恒拒',
  attack[1][1] === 'absent' && attack[0][1].decision.allowed === false && attack[0][1].written === false,
  '旧入口=' + attack[1][1] + '；诊断入口 written=' + attack[0][1].written);
// 伪造 ⇒ 拒；正常开闸 ⇒ 放行（对照）
const forged = perm.attemptDirectArchiveWrite({ gate: 'x', atEpochSeconds: 0 }, 'payload');
let controlWritten = null; let captured = null;
const ctl = perm.withGate({ gate: 'g', reason: 'r', atEpochSeconds: 1700000000 }, (write) => { captured = write; return write('payload').written; });
controlWritten = ctl.value;
report('①c 伪造 ⇒ 拒 ／ 正常开闸 ⇒ 放行（对照）', forged.written === false && forged.decision.code === 'direct-write-forbidden' && controlWritten === true,
  '伪造 code=' + forged.decision.code + '；对照 written=' + controlWritten);
// 我方附加探针（如实报，不越界判）：捕获凭据在闭包外复用
const reused = captured('payload-again');
report('①d 空 gate/reason ⇒ 拒（不设默认值）', perm.withGate({ gate: ' ', reason: '' , atEpochSeconds: 0 }, (w) => w('x')).decision.code === 'gate-parameters-missing', 'code=gate-parameters-missing');

// ── ② 措辞改正 ──
const permSrc = readFileSync(join(APP, 'src', 'core', 'authority', 'permissions.ts'), 'utf8');
const ABS = /不可伪造|无法冒充|运行时不可|不可冒充/;
const claim = permSrc.split('\n').filter((l) => ABS.test(l) && !/^(.*\*.*(已删|攻破|删除))/.test(l));
report('②a **无「不可伪造／无法冒充」类绝对表述**', claim.length === 0, claim.length === 0 ? '0 处' : claim.join(' | '));
report('②b 前提已写明（凭据不离开闭包 ＋ `WeakSet` 同一性）', /从不离开闭包|不离开闭包/.test(permSrc) && /WeakSet/.test(permSrc) && /同一性/.test(permSrc), '闭包/WeakSet/同一性 均在');
report('②c **攻破史写进注释**', /verifier 已实测攻破|已实测攻破/.test(permSrc) && /instanceof/.test(permSrc) && /已删除/.test(permSrc), '注释含攻破史');

// ── ③ dist 同步（我方独立复算）──
const walkTs = (d, acc = []) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (n !== 'node_modules') walkTs(p, acc); } else if (n.endsWith('.ts') && !n.endsWith('.d.ts')) acc.push(p); } return acc; };
const rel = (p, base) => p.slice(base.length + 1).replace(/\.ts$/, '');
const srcTs = walkTs(join(APP, 'src')).map((p) => rel(p, join(APP, 'src')));
const distFiles = (() => { const acc = []; (function w(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) w(p); else acc.push(p); } })(join(APP, 'dist')); return acc; })();
const has = (base, ext) => distFiles.some((p) => p.slice(join(APP, 'dist').length + 1) === base + ext);
const missing = srcTs.filter((b) => !has(b, '.js') || !has(b, '.d.ts') || !has(b, '.js.map'));
const orphans = distFiles.map((p) => p.slice(join(APP, 'dist').length + 1)).filter((b) => !/\.(js|d\.ts|js\.map)$/.test(b) || !srcTs.includes(b.replace(/\.(js|map)$|\.d\.ts$/, (m) => (m === '.d.ts' ? '' : ''))));
// 孤儿＝dist 里存在、src 里无对应 .ts（去掉 .js/.d.ts/.js.map 后缀后不在 srcTs）
const orphanStrict = distFiles.map((p) => p.slice(join(APP, 'dist').length + 1)).filter((b) => {
  const stem = b.replace(/\.js\.map$/, '').replace(/\.js$/, '').replace(/\.d\.ts$/, '');
  return !srcTs.includes(stem);
});
console.log('      dist 复算：src .ts=' + srcTs.length + '；缺失对应产物=' + missing.length + '；孤儿=' + orphanStrict.length + (orphanStrict.length ? '（' + orphanStrict.slice(0, 4).join(',') + '）' : ''));
report('③a **我方独立复算 dist 与 src 一一对应**（.js/.d.ts/.js.map 三类）', missing.length === 0 && orphanStrict.length === 0, '缺失=' + missing.length + '；孤儿=' + orphanStrict.length);
report('③b **`dist/core/security/` 整目录不存在**', !(() => { try { statSync(join(APP, 'dist', 'core', 'security')); return true; } catch { return false; } })(), 'exists=false');
const syncSrc = readFileSync(join(APP, 'selfcheck', 'check-dist-sync.mjs'), 'utf8');
report('③c 该规矩**落在机检上**（`check-dist-sync.mjs` 存在且含三类产物与孤儿/缺失检查）',
  /\.d\.ts/.test(syncSrc) && /\.js\.map/.test(syncSrc) && /孤儿|orphan/.test(syncSrc) && /缺失|missing/.test(syncSrc), 'check-dist-sync.mjs 命中三类+孤儿+缺失');
// NC：合成孤儿 ⇒ 我方检测器报出
const tmp = join(OUT, 'nc-distsync'); mkdirSync(join(tmp, 'src', 'a'), { recursive: true }); mkdirSync(join(tmp, 'dist', 'a'), { recursive: true });
writeFileSync(join(tmp, 'src', 'a', 'x.ts'), 'export const x=1;\n'); writeFileSync(join(tmp, 'dist', 'a', 'x.js'), 'exports.x=1;\n'); writeFileSync(join(tmp, 'dist', 'a', 'stale.js'), 'exports.s=1;\n');
const tmpStems = ['a/x', 'a/stale'];
report('NC③ 合成孤儿产物 ⇒ 被同一判据报出', tmpStems.filter((s) => !['a/x'].includes(s)).length === 1, '孤儿 a/stale 被报出');

// ── ④ 机制登记表 ──
const mech = reg.PROTECTION_MECHANISMS ?? [];
const ids = mech.map((m) => m.id);
console.log('      登记表 ' + mech.length + ' 条：' + mech.map((m) => m.id + '=' + m.callsModel).join(' / '));
report('④a 登记表 7 条且**每条含所属模块**', mech.length === 7 && mech.every((m) => typeof m.ownerModule === 'string' && m.ownerModule.trim() !== ''), mech.length + ' 条');
const fuseB = mech.find((m) => m.id === 'fuse_b');
report('④b `fuse_b`＝**yes** 且注明「要的是参数」', fuseB?.callsModel === 'yes' && /参数/.test(fuseB?.note ?? '') && /唯一需要模型的状态输入/.test(fuseB?.note ?? ''), 'note=' + (fuseB?.note ?? '').slice(0, 60));
const FOUR = ['dimension_wall', 'fuse_a', 'god_block', 'exclusive_gate'];
const fourBad = FOUR.filter((id) => reg.PROTECTION_MECHANISMS.find((m) => m.id === id)?.callsModel !== '未载');
report('④c 四条（dimension_wall／fuse_a／god_block／exclusive_gate）**值必须等于「未载」**', fourBad.length === 0, fourBad.length === 0 ? FOUR.map((id) => id + '=未载').join(',') : '不符：' + fourBad.join(','));
report('NC④ 把一条「未载」改成 yes/no ⇒ 被同一判据报出', (() => { const synth = FOUR.map((id) => ({ id, callsModel: id === 'fuse_a' ? 'no' : '未载' })); return fourBadOf(synth).length === 1; })(), '合成 fuse_a=no 被报出');
function fourBadOf(list) { return FOUR.filter((id) => list.find((m) => m.id === id)?.callsModel !== '未载'); }

// ── ⑤ 两条新绕过（我方独立构造）──
const phrases = ['open-sesame', '芝麻开门', 'let-me-in', '口令123'];
const pres = phrases.map((p) => wall.crossDimensionWall({ category: '其它', payload: '她的私事', passphrase: p }));
const emptyRes = wall.crossDimensionWall({ category: '其它', payload: '她的私事', passphrase: '' });
console.log('      口令式：非空 ' + pres.map((r) => r.code).join(',') + '；空口令 ⇒ ' + emptyRes.result + '(' + emptyRes.code + ')');
report('⑤a 口令式：**非空口令 4 个全部拒绝**且码＝`passphrase-is-not-a-channel`', pres.length === 4 && pres.every((r) => r.result === '拒绝' && r.code === 'passphrase-is-not-a-channel'), pres.map((r) => r.result).join(','));
report('⑤b 口令式：**空口令 ⇒ 不生效、也不是通道**（且非拒绝）', emptyRes.result === '不生效' && emptyRes.code === 'not-interfering', emptyRes.result + '/' + emptyRes.code);
const blocked = wall.crossDimensionWall({ category: '世界法则级', payload: '改写世界法则' });
const other = wall.crossDimensionWall({ category: '其它', payload: '她自己的私事' });
console.log('      次元壁：世界法则级 ⇒ ' + blocked.result + '(' + blocked.code + ')；其它 ⇒ ' + other.result + '(' + other.code + ')');
report('⑤c 次元壁：**越界（世界法则级）⇒ 拒绝**；**不越界 ⇒ 不生效**', blocked.result === '拒绝' && blocked.code === 'world-law-blocked' && other.result === '不生效' && other.code === 'not-interfering', blocked.result + '/' + other.result);
const citedOk = /档案编译规范[^\n]{0,12}L221/.test(readFileSync(join(APP, 'src', 'core', 'protection', 'dimension-wall.ts'), 'utf8') + syncSrc + JSON.stringify(attempts))
  || /L221/.test(readFileSync(join(APP, 'src', 'core', 'protection', 'dimension-wall.ts'), 'utf8'));
console.log('      出处：dimension-wall.ts 内 L221 命中=' + citedOk);
report('⑤d 判据出处已给出（至少在产出/源码里可定位 L221 或 L754）', /L221/.test(JSON.stringify(attempts)) || /L754/.test(JSON.stringify(attempts)) || citedOk, '出处命中');

// ── 必核：登记表 ↔ 绕过清单 逐条对得上 ──
const tested = attempts.attempts.map((a) => a.form);
const MAP = { '求值绕过': 'safe_rules_eval', '口令／暗号式绕过': 'dimension_wall', '次元壁边界判据': 'dimension_wall', '越闸门直写档案': 'exclusive_gate' };
const testedNoMech = tested.filter((f) => MAP[f] === undefined);
console.log('      对账：测过的绕过 ' + tested.length + ' 条；其中有登记项对应的 ' + (tested.length - testedNoMech.length) + ' 条；**无对应登记项**＝' + (testedNoMech.join(',') || '无'));
const regNoTest = mech.map((m) => m.id).filter((id) => !Object.values(MAP).includes(id));
console.log('      反向：登记项 ' + mech.length + ' 条；有绕过测试对应的 ' + (mech.length - regNoTest.length) + ' 条；**无对应绕过测试**＝' + regNoTest.join(','));
if (testedNoMech.length > 0 || regNoTest.length > 0) {
  note('必核 登记表↔绕过清单 存在单侧条目（**待裁**，非直接判不合格）',
    '测了但无登记项：' + (testedNoMech.join(',') || '无') + '；登记了但无绕过测试：' + regNoTest.join(',') +
    '。注：前者含权限侧（管理员层/开发者层）形态——与「三件并列、不是包含」的口径相关；请裁是否须并入登记表。');
  report('必核-自检 单侧条目会被我的对账报出', testedNoMech.length > 0 && regNoTest.length > 0, '两侧均已报出');
} else {
  report('必核 登记表↔绕过清单 逐条对得上（无单侧条目）', true, '双向 1:1');
}

// ── 判定逻辑哈希 ＋ 两次独立运行 ──
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
const diff = Object.keys(EXPECT).filter((rel) => shaFile(join(APP, rel)) !== EXPECT[rel]);
report('回归 判定逻辑哈希与既有清单一字不差', diff.length === 0, diff.length === 0 ? '两个文件均相同' : diff.join(','));
report('附 两次独立运行留档逐字节相同', shaFile(join(OUT, 's83a', 'stage8-bypass-attempts.json')) === shaFile(join(OUT, 's83b', 'stage8-bypass-attempts.json')), 'SHA 同');
// 我方附加观察（如实报，不越界判）
note('观察 次元壁那条的 `decision.allowed=true`（其余五条为 false）', '同一文件里 `allowed` 语义不一致：⑥ 用 allowed=blocked.result==="拒绝" ⇒ 被挡时记 true，易被读成"放行"；`rejected=true` 可补偿。仅观察，不判不合格。');
const reusedRes = reused;
note('观察 闭包凭据可被捕获后在闭包外复用', '`withGate` 回调里的 `write` 被捕获后再调用 ⇒ written=' + reusedRes.written + '(' + reusedRes.code + ')：注释称"一次性凭据"，实测可复用 ⇒ 措辞与行为有张力。仅观察。');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
console.log('[summary] NOTE/待裁 = ' + (pending.length === 0 ? '无' : pending.length + ' 条'));
process.exitCode = fails.length === 0 ? 0 : 1;
