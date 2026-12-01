#!/usr/bin/env node
/**
 * app/verify/check-stage6.mjs —— 阶段 6 接线段 独立验收（task-74；verifier 自写；单进程）
 * R-009：先断解析条数。3 条负控制：无阈值⇒无法判定 / 文本含"错误"当失败须报出 / 源码内嵌硬编码阈值须报出。
 * 退出码：0 = 全 PASS 且三条负控制均被报出；1 = 否则。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require2 = createRequire(import.meta.url);
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const fixture = JSON.parse(readFileSync(join(APP, 'selfcheck', 'fixtures', 'stage6-wiring.json'), 'utf8'));
const samples = fixture.stub.latencySamplesMs;
const usage = fixture.stub.usageSamples;
if (!Array.isArray(samples) || samples.length === 0 || usage.length !== samples.length) {
  console.log('INVALID  阶段6 复核 — 夹具解析出 0 条或延迟/token 数不匹配 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1);
}
console.log('GUARD    夹具样本 n=' + samples.length + ' 条；阈值=' + (fixture.thresholds === null ? 'null' : '有') + ' ⇒ 该轮有效');

const { runWiring, percentile } = require2(join(APP, 'dist', 'core', 'model', 'wiring.js'));

/** 我方独立桩：延迟由注入时钟给出；失败按 callId 集合强制。 */
function makeDeps(samplesMs, usageSamples, failIds = [], textWithWords = false) {
  const seq = [];
  let t = 0;
  for (const ms of samplesMs) { seq.push(t, t + ms); t += ms; }
  let i = 0;
  const clock = { nowMilliseconds: () => seq[i++] };
  let u = 0;
  const llm = {
    complete: async (req) => {
      const id = req.messages[0].content;
      if (failIds.includes(id)) { throw new Error('强制失败（我方负控制）'); }
      return { text: textWithWords ? '这里发生了错误与失败' : '[桩] 响应', __ok: true };
    },
    takeUsage: () => usageSamples[u++] ?? null,
  };
  return { llm, clock };
}
const calls = samples.map((_, k) => ({ id: 'c' + (k + 1), request: { system: 's', user: 'c' + (k + 1), deadlineEpochSeconds: fixture.deadlines.okEpochSeconds } }));

// 1 · 毫秒源注入 + 无默认阈值（源码层）
const wiringSrc = readFileSync(join(APP, 'src', 'core', 'model', 'wiring.ts'), 'utf8');
const HARDCODED = /p95LatencyMsMax\s*(?::\s*[A-Za-z]+)?\s*[:=]\s*\d|tokensPerCallMax\s*(?::\s*[A-Za-z]+)?\s*[:=]\s*\d/;
report('1 wiring.ts 毫秒源注入（deps.clock.nowMilliseconds）且无硬编码阈值', /deps\.clock\.nowMilliseconds\(\)/.test(wiringSrc) && !HARDCODED.test(wiringSrc.replace(/^\s*\*.*$/gm, '')), '阈值字面量命中=' + HARDCODED.test(wiringSrc));
report('负控制C 内嵌硬编码阈值 ⇒ 被同一检测器报出', HARDCODED.test('const p95LatencyMsMax: number = 300;') === true && HARDCODED.test('const x = thresholds.p95LatencyMsMax;') === false, '硬编码报出、变量引用不报');

// 2 · 5 · 桩读数可复现 + 有阈值⇒通过 + 无阈值⇒无法判定
const okDeps = makeDeps(samples, usage);
const withT = await runWiring(okDeps, calls, fixture.baseline, fixture.thresholds);
console.log('      有阈值读数：n=' + withT.n + ' p50=' + withT.p50LatencyMs + 'ms p95=' + withT.p95LatencyMs + 'ms tokens(in/out)=' + withT.totalInputTokens + '/' + withT.totalOutputTokens + ' verdict=' + withT.verdict.status);
report('5a 桩读数四值在场且与夹具一致（n=5／p50=110／p95=200／tokens 106/52）',
  withT.n === 5 && withT.p50LatencyMs === 110 && withT.p95LatencyMs === 200 && withT.totalInputTokens === 106 && withT.totalOutputTokens === 52,
  'n=' + withT.n + ' p50=' + withT.p50LatencyMs + ' p95=' + withT.p95LatencyMs + ' tokens=' + withT.totalInputTokens + '/' + withT.totalOutputTokens);
report('5b 有阈值 ⇒ 判定「通过」（p95 200≤300；单次峰值 37≤60）', withT.verdict.status === '通过', 'status=' + withT.verdict.status + '；' + withT.verdict.reasons.join('；'));
const noTDeps = makeDeps(samples, usage);
const noT = await runWiring(noTDeps, calls, fixture.baseline, null);
report('负控制A 无阈值 ⇒ 判「无法判定」（不得判通过）', noT.verdict.status === '无法判定', 'status=' + noT.verdict.status + '；' + noT.verdict.reasons[0]);

// 6 · 失败语义
const failDeps = makeDeps(samples, usage, ['c2']);
const failRun = await runWiring(failDeps, calls, fixture.baseline, fixture.thresholds);
report('6a 强制失败 ⇒ 失败计数 1 且记 fail→baseline', failRun.failureCount === 1 && failRun.baselineFallbacks.join(',') === 'c2', 'failureCount=' + failRun.failureCount + '；fail→baseline=' + failRun.baselineFallbacks.join(','));
report('6b 该次记录带 failureReason', failRun.calls.find((c) => c.id === 'c2').failureReason !== '', 'reason=' + failRun.calls.find((c) => c.id === 'c2').failureReason);
const txtDeps = makeDeps(samples, usage, [], true);
const txtRun = await runWiring(txtDeps, calls, fixture.baseline, fixture.thresholds);
report('负控制B 文本含"错误/失败"但端口成功 ⇒ 不判失败', txtRun.failureCount === 0, 'failureCount=' + txtRun.failureCount);
let threw = false; let msg = '';
try { await runWiring(makeDeps(samples, usage), [], fixture.baseline, fixture.thresholds); } catch (e) { threw = true; msg = e.message; }
report('6c 空调用 ⇒ 抛错（R9，不真空通过）', threw, msg.slice(0, 60));
report('6d percentile 空样本 ⇒ 抛错', (() => { try { percentile([], 0.5); return false; } catch { return true; } })(), '空样本被拒');

// 3 · 本地接入＝读留档、不 spawn
const localSrc = readFileSync(join(APP, 'src', 'adapters', 'model-local-recorded.ts'), 'utf8');
report('3 model-local-recorded.ts 读留档、不 spawn（无 child_process/spawn/exec）', /readFileSync/.test(localSrc) && !/child_process|spawn\s*\(|exec\s*\(/.test(localSrc.replace(/^\s*\*.*$/gm, '')), '读留档=true；spawn 命中=' + /spawn\s*\(/.test(localSrc));

// 2 · 远端凭证走环境变量；失败＝reject
const remoteSrc = readFileSync(join(APP, 'src', 'adapters', 'model-remote.ts'), 'utf8');
report('2 model-remote.ts 凭证走环境变量 + 以 reject 失败（单一失败表示）',
  (/from 'node:process'|process\.env|env\[config\./.test(remoteSrc)) && /throw new Error/.test(remoteSrc) && !/\benv\[[^\]]+\]\s*=/.test(remoteSrc),
  'env 读取=' + (/from 'node:process'|env\[config\./.test(remoteSrc)) + '；抛错失败=' + /throw new Error/.test(remoteSrc) + '；写 env=' + /\benv\[[^\]]+\]\s*=/.test(remoteSrc));

// 4 · sources.ts 两条来源 + 待前置清单在场且未混成「通过」
const { LOCAL_SOURCE_STATUS, REMOTE_SOURCE_STATUS, WIRING_PENDING_ITEMS } = require2(join(APP, 'dist', 'core', 'model', 'sources.js'));
const sources = [LOCAL_SOURCE_STATUS, REMOTE_SOURCE_STATUS];
const pendingText = WIRING_PENDING_ITEMS.map((p) => p.id + '：' + p.reason).join(' | ');
console.log('      来源=' + sources.map((s) => s.source + ':executable=' + s.executable).join(' / ') + '；待前置=' + WIRING_PENDING_ITEMS.length + ' 条');
const pendingNotPass = WIRING_PENDING_ITEMS.every((p) => !/通过|可接受/.test(p.reason)) && !/判定[为]{0,1}\s*通过/.test(pendingText);
report('4 两条来源俱在 + 待前置清单在场且未被混成「通过」', sources.length === 2 && WIRING_PENDING_ITEMS.length >= 5 && pendingNotPass && sources.every((s) => s.executable === false),
  '来源 ' + sources.length + ' 条（executable 均 false=' + sources.every((s) => s.executable === false) + '）；待前置 ' + WIRING_PENDING_ITEMS.length + ' 条；无「通过/可接受」字样=' + pendingNotPass);
report('4b 本地事实读数登记且标出处（Lead 转述，非本文件测得）', (LOCAL_SOURCE_STATUS.facts ?? []).some((f) => /Lead 转述/.test(f)) && /未给阈值|无法判定/.test(JSON.stringify(WIRING_PENDING_ITEMS[0])), '本地 facts=' + (LOCAL_SOURCE_STATUS.facts ?? []).length + ' 条');

// 7 · 判定逻辑未改 + 静态（定时器仅注释 / core/model 裸包 0）
import { createHash } from 'node:crypto';
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
const diff = Object.keys(EXPECT).filter((rel) => sha(join(APP, rel)) !== EXPECT[rel]);
report('7a 判定逻辑文件哈希与既有清单一字不差', diff.length === 0, diff.length === 0 ? '两个文件均相同' : '不同：' + diff.join(','));
const modelFiles = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p); if (s.isDirectory()) walk(p); else if (n.endsWith('.ts')) modelFiles.push(p); } })(join(APP, 'src', 'core', 'model'));
const timerHits = []; const bareHits = [];
for (const f of modelFiles) readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
  if (/setTimeout|setInterval|Date\.now|performance\.now|hrtime/.test(l) && !/^\s*(\*|\/\/)/.test(l)) timerHits.push(f.slice(APP.length + 1) + ':' + (i + 1));
  if (/^\s*(import|export)[^;]*from\s+['"][^.'"]/.test(l)) bareHits.push(f.slice(APP.length + 1) + ':' + (i + 1) + ' ' + l.trim().slice(0, 50));
});
report('7b core/model 内零全局定时器/时钟直调（非注释）', timerHits.length === 0, timerHits.length === 0 ? '0 处（' + modelFiles.length + ' 个文件）' : timerHits.join(','));
report('7c core/model 内裸包导入 = 0', bareHits.length === 0, bareHits.length === 0 ? '0 处' : bareHits.join(' | '));

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
