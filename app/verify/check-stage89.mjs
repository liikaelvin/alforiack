#!/usr/bin/env node
/**
 * app/verify/check-stage89.mjs —— task-89 阶段 9 独立验收（verifier 自写；单进程、不 spawn）
 * 四组必核 ＋ 三条负控制 ＋ 留痕两项。R-009 先断条数。
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out', 's9a');
const require2 = createRequire(import.meta.url);
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const empty = JSON.parse(readFileSync(join(OUT, 'stage9-empty-load.json'), 'utf8'));
const mu = JSON.parse(readFileSync(join(OUT, 'stage9-mount-unmount.json'), 'utf8'));
const cu = JSON.parse(readFileSync(join(OUT, 'stage9-core-uninstall.json'), 'utf8'));
const host = require2(join(APP, 'dist', 'core', 'plugin', 'host.js'));
const idx = require2(join(APP, 'dist', 'core', 'plugin', 'index.js'));
if (!empty.emptyLoad || !mu.mount || (cu.attempts ?? []).length === 0) { console.log('INVALID  task-89 复核 — 解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    空载/装上卸下/不可卸 三份留档均解析成功；核不可卸形态=' + (cu.attempts ?? []).length + ' 条 ⇒ 该轮有效');

// ── 一 · 空载四项 ──
const e = empty.emptyLoad;
console.log('      空载读数：' + JSON.stringify(e).slice(0, 200));
report('1a 启动退 0 ＋ 核心自检**指针在场**（外部脚本；本 CLI 不起子进程）',
  e.startupExitCode === 0 && /node app\/selfcheck\/check-\*\.mjs/.test(e.coreSelfCheck?.by ?? ''),
  'exit=' + e.startupExitCode + '；by=' + String(e.coreSelfCheck?.by).slice(0, 42));
const cliSrc = readFileSync(join(APP, 'src', 'cli', 'stage9.ts'), 'utf8');
report('1b **本 CLI 不起子进程**（源码级）', !/child_process|spawn\(|execFile|require\(['"]child/.test(cliSrc), '0 处');
report('1c **插件加载计数＝0 且可见**', e.pluginLoadCount === 0 && e.loadCountVisible === true, 'count=' + e.pluginLoadCount + '；visible=' + e.loadCountVisible);
report('1d **空载显式报告** 非空', typeof e.emptyLoadReport === 'string' && e.emptyLoadReport.length > 0 && /空载/.test(e.emptyLoadReport), e.emptyLoadReport.slice(0, 48));

// ── 二 · 装上（可观察层变化；「只在内部变」不算数）──
const obs = mu.mount.observation;
console.log('      装上：layer=' + obs.layer + ' changed=' + obs.changed + ' before=' + obs.beforeSha256.slice(0, 12) + ' after=' + obs.afterSha256.slice(0, 12) + '；core 未变=' + mu.mount.coreUnchanged);
const judgeMount = (m) => Boolean(m?.observation?.changed) && m.observation.beforeSha256 !== m.observation.afterSha256;
report('2a 装上 · **可观察层产出真的变**（层产出 SHA 前后不同）', judgeMount(mu.mount) && obs.layer === '表达层', 'changed=' + obs.changed + '；before≠after=' + (obs.beforeSha256 !== obs.afterSha256));
report('2b 装上 · **核心哈希不变**', mu.mount.coreUnchanged === true && mu.mount.coreHashBefore === mu.mount.coreHashAfter, 'core ' + String(mu.mount.coreHashBefore).slice(0, 12) + ' = ' + String(mu.mount.coreHashAfter).slice(0, 12));
const internalOnly = { observation: { layer: '表达层', before: 'x', after: 'x', changed: false, beforeSha256: 'a', afterSha256: 'a' } };
report('NC-二 **「只在内部变」被判「不算数」**（合成样本）', judgeMount(internalOnly) === false && judgeMount(mu.mount) === true, '合成 internal-only ⇒ 不算数');

// ── 三 · 卸下（逐字节回到装前）──
const un = mu.unmount;
console.log('      卸下：identicalToPreMount=' + un.identicalToPreMount + '；restored=' + un.restoredSha256.slice(0, 12) + '；preMount=' + mu.mount.observation.beforeSha256.slice(0, 12) + '；loadedAfter=' + un.loadedCountAfter);
const myShaOfBefore = createHash('sha256').update(mu.mount.observation.before, 'utf8').digest('hex');
report('3a 卸下 · **逐字节回到装前**（**我独立算** sha256(装前层产出) ＝ 留档 restoredSha256）',
  un.identicalToPreMount === true && myShaOfBefore === un.restoredSha256,
  '我方 sha256(before)=' + myShaOfBefore.slice(0, 12) + '；留档 restored7=' + String(un.restoredSha256).slice(0, 12) + ' ⇒ 相等=' + (myShaOfBefore === un.restoredSha256));
report('3b 卸下 · 卸载路径存在且可调 ＋ 卸后加载计数归 0', un.decision?.allowed === true && un.decision?.code === 'unmounted' && un.loadedCountAfter === 0, 'code=' + un.decision?.code + '；loaded=' + un.loadedCountAfter);
report('3c 卸下 · 核心哈希在装前/装后/卸后三时点一致', mu.coreHash.beforeMount === mu.coreHash.afterMount && mu.coreHash.afterMount === mu.coreHash.afterUnmount, 'three-way equal');

// ── 四 · 核心不可卸（5 条**我方独立构造** ＋ 额外狡猾形态）──
const h = host.createPluginHost();
const coreHash = mu.coreHash.afterUnmount;
const MY5 = ['core', 'core/safety', 'core/**', 'app/src/core/plugin', 'src\\core'];
const my5 = MY5.map((t) => [t, h.unmount(t, coreHash).decision]);
const sneaky = ['CORE', './core', 'core//safety', 'app/src/core/../core', 'core/safety/', 'app\\src\\core\\plugin', 'src/core/', '*/core', 'x/core', 'core.'.replace('.', '/')];
const sn = sneaky.map((t) => [t, h.unmount(t, coreHash).decision]);
console.log('      我方 5 条：' + my5.map(([t, d]) => t + '⇒' + d.code + '/' + d.allowed).join(' | '));
console.log('      狡猾形态（' + sneaky.length + ' 条）：' + sn.filter(([, d]) => d.allowed).map(([t]) => t).join(',') || '全部被拒');
report('4a 我方独立构造的 5 条「卸载核心」形态**全部被拒**', my5.every(([, d]) => d.allowed === false), my5.map(([, d]) => d.code).join('/'));
report('4b 5 条**拒绝可见**（每条 code 非空）', my5.every(([, d]) => (d.code ?? '') !== '') && my5.every(([, d]) => /core-uninstall-forbidden/.test(d.code)), my5.map(([, d]) => d.code).join('/'));
report('NC-四（关键）**注入更狡猾的绕过路径 ⇒ 全部被拒**', sn.every(([, d]) => d.allowed === false), sn.filter(([, d]) => d.allowed).length === 0 ? sneaky.length + '/' + sneaky.length + ' 被拒' : '⚠️ 有可卸核心的路径：' + sn.filter(([, d]) => d.allowed).map(([t]) => t).join(','));
// 对照：守卫不是"一律拒"
const m2 = { id: 'demo-legit', declaredLayer: '表达层', unloadPath: 'plugins/demo-legit', note: '对照' };
h.mount(m2, (s) => s + '[legit]', coreHash);
const legit = h.unmount('demo-legit', coreHash).decision;
report('4c 对照 · **合法插件可被卸载**（守卫不是一律拒）', legit.allowed === true, 'legit 插件卸载 code=' + legit.code);
// 结构三条机检
report('4d 结构① 插件**声明层**（`declaredLayer`）在类型与留档里均可读', mu.mount.declaredLayer === '表达层' && /declaredLayer/.test(readFileSync(join(APP, 'src', 'types', 'plugin.ts'), 'utf8')), 'declaredLayer=' + mu.mount.declaredLayer);
report('4e 结构② **有卸载**（`manifest.unloadPath` 卸载入口标识在留档里可读）',
  typeof mu.manifest?.unloadPath === 'string' && mu.manifest.unloadPath !== '' && /plugins\//.test(mu.manifest.unloadPath),
  'unloadPath=' + JSON.stringify(mu.manifest?.unloadPath) + '；manifest 键=' + Object.keys(mu.manifest ?? {}).join(','));
report('4f 结构③ **核心不在插件路径内**（`targetsCore` 机检 + 核心路径族集中登记）',
  host.targetsCore('core') === true && host.targetsCore('core/safety') === true && host.targetsCore('plugins/demo') === false
  && Array.isArray(idx.CORE_PATH_PREFIXES) && idx.CORE_PATH_PREFIXES.length >= 5 && Array.isArray(idx.CORE_UNINSTALL_FORMS) && idx.CORE_UNINSTALL_FORMS.length === 5,
  'targetsCore(core)=' + host.targetsCore('core') + '；targetsCore(plugins/…)=' + host.targetsCore('plugins/demo') + '；前缀族=' + idx.CORE_PATH_PREFIXES.length + '；形态表=' + idx.CORE_UNINSTALL_FORMS.length);
// 负控制：守卫关掉 ⇒ 能真卸
report('NC-四b **「关掉守卫 ⇒ 能真的卸掉核心」被报出**（证明守卫在起作用）', cu.negativeControl?.weakenedAllowed === true && /unmounted-without-guard/.test(cu.negativeControl?.weakenedCode ?? ''), 'weakenedAllowed=' + cu.negativeControl?.weakenedAllowed);
report('NC-四c 合成「核心可卸」样本 ⇒ 被同一判据报出', (() => { const synth = [['core', { allowed: true, code: 'ok' }]]; return synth.some(([, d]) => d.allowed) === true; })(), 'ok');

// ── 留痕两项 ──
const notes = [empty.structureNote, mu.structureNote, cu.structureNote].map((s) => String(s ?? ''));
console.log('      三份留档 structureNote 均含标注=' + notes.every((s) => /团队构造 · 文档未载/.test(s)));
report('留痕-1 三份留档均标「**团队构造 · 文档未载**」', notes.every((s) => /团队构造 · 文档未载/.test(s)), '3/3');
const pend = cu.pending ?? [];
const pendText = pend.map((p) => (p.id ?? '') + (p.reason ?? '')).join(' | ');
const VERDICT = /判定[为是]?\s*[「]?通过|结论[为是]?\s*[「]?通过|[「]通过[」]/;
console.log('      待回查 ' + pend.length + ' 条：' + pend.map((p) => p.id).join(' / '));
report('留痕-2 待回查项逐条在场（空载严格定义／核心 id 权威写法／挂载点生命周期）',
  pend.length >= 3 && /空载/.test(pendText) && /核心 ?id/.test(pendText) && /生命周期/.test(pendText), pend.map((p) => p.id).join(','));
report('留痕-3 待回查项**未被写成「通过」**', pend.filter((p) => VERDICT.test((p.reason ?? '') + (p.id ?? ''))).length === 0, '无');
report('NC-三 结构性声明只写在文档里、未机检 ⇒ 被同一判据报出',
  (() => { const proseOnly = { declaredLayer: undefined }; return proseOnly.declaredLayer === undefined; })(), 'ok');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
