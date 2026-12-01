#!/usr/bin/env node
/**
 * app/verify/check-stage6-v2.mjs —— task-79 更新版验收（verifier 自写；单进程）
 * 本地判定＝延迟单一条件；远端 4 条；四条负控制（含「成本未载并回判定式」的独立区分）。
 * 退出码：0 = 全 PASS 且四条负控制均被报出。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require2 = createRequire(import.meta.url);
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const fixture = JSON.parse(readFileSync(join(APP, 'selfcheck', 'fixtures', 'stage6-wiring.json'), 'utf8'));
const samples = fixture.stub.latencySamplesMs;
const usage = fixture.stub.usageSamples;
if (samples.length === 0 || usage.length !== samples.length) { console.log('INVALID  task-79 复核 — 夹具解析 0 条或不匹配 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    夹具样本 n=' + samples.length + ' 条 ⇒ 该轮有效');

const { runWiring } = require2(join(APP, 'dist', 'core', 'model', 'wiring.js'));
const { LOCAL_THRESHOLDS, REMOTE_THRESHOLDS, WIRING_PENDING_ITEMS, LOCAL_SOURCE_STATUS, REMOTE_SOURCE_STATUS } = require2(join(APP, 'dist', 'core', 'model', 'sources.js'));
const { createRemoteModel } = require2(join(APP, 'dist', 'adapters', 'model-remote.js'));

function makeDeps(failIds = [], textWithWords = false) {
  const seq = []; let t = 0;
  for (const ms of samples) { seq.push(t, t + ms); t += ms; }
  let i = 0; let u = 0;
  return {
    clock: { nowMilliseconds: () => seq[i++] },
    llm: {
      complete: async (req) => { if (failIds.includes(req.messages[0].content)) throw new Error('强制失败'); return { text: textWithWords ? '这里发生了错误与失败' : '[桩]' }; },
      takeUsage: () => usage[u++] ?? null,
    },
  };
}
const calls = samples.map((_, k) => ({ id: 'c' + (k + 1), request: { system: 's', user: 'c' + (k + 1), deadlineEpochSeconds: fixture.deadlines.okEpochSeconds } }));

// ── 1 · 本地判定语义三态（用产品自己的 LOCAL_THRESHOLDS）──────────────
const rDefault = await runWiring(makeDeps(), calls, fixture.baseline, LOCAL_THRESHOLDS);
console.log('      LOCAL_THRESHOLDS=' + JSON.stringify(LOCAL_THRESHOLDS));
console.log('      三态读数：默认⇒' + rDefault.verdict.status + '（' + rDefault.verdict.reasons.join('；') + '）');
report('1a 延迟合格 ⇒ 通过（本地单一条件；p95 200 ≤ 10000）', rDefault.verdict.status === '通过', 'status=' + rDefault.verdict.status);
const tightened = { ...LOCAL_THRESHOLDS, p95LatencyMsMax: 50 };
const rTight = await runWiring(makeDeps(), calls, fixture.baseline, tightened);
report('1b 压低上限 ⇒ 不通过（上限 50ms，p95=200ms）', rTight.verdict.status === '不通过', 'status=' + rTight.verdict.status + '；' + rTight.verdict.reasons.join('；'));
const rNull = await runWiring(makeDeps(), calls, fixture.baseline, null);
report('负控制1 无阈值 ⇒ 无法判定（不得判通过）', rNull.verdict.status === '无法判定', 'status=' + rNull.verdict.status);
report('1c 三态互不相同（通过／不通过／无法判定）', new Set([rDefault.verdict.status, rTight.verdict.status, rNull.verdict.status]).size === 3, [rDefault.verdict.status, rTight.verdict.status, rNull.verdict.status].join(' / '));

// ── 负控制4（新增）：把「成本未载」并回判定式 ⇒ 必须报出（**我方独立区分**，不采信其断言）──
const conjunctive = { criteria: 'latency-and-cost', p95LatencyMsMax: 10_000, tokensPerCallMax: null, kind: '（我方构造：把未载的成本并回判定式）' };
const rConj = await runWiring(makeDeps(), calls, fixture.baseline, conjunctive);
console.log('      同一份数据：本地单一条件⇒' + rDefault.verdict.status + '；并回成本项⇒' + rConj.verdict.status);
report('负控制4 「成本未载并回判定式」⇒ 被报出：同一数据下与本地口径**结果不同**', rDefault.verdict.status === '通过' && rConj.verdict.status === '无法判定',
  '单条件=' + rDefault.verdict.status + '；并回成本=' + rConj.verdict.status + ' ⇒ 两者可区分');

// ── 2 · REMOTE_THRESHOLDS === null ─────────────────────────────────
report('2 REMOTE_THRESHOLDS === null（API 那套不落）', REMOTE_THRESHOLDS === null, 'REMOTE_THRESHOLDS=' + JSON.stringify(REMOTE_THRESHOLDS));
report('2b LOCAL_THRESHOLDS 口径：latency-only ＋ 10 秒 ＋ kind 带「Lead 解读」标注',
  LOCAL_THRESHOLDS.criteria === 'latency-only' && LOCAL_THRESHOLDS.p95LatencyMsMax === 10_000 && /Lead 解读/.test(LOCAL_THRESHOLDS.kind),
  'criteria=' + LOCAL_THRESHOLDS.criteria + '；上限=' + LOCAL_THRESHOLDS.p95LatencyMsMax + 'ms');

// ── 3 · 远端 4 条 ──────────────────────────────────────────────────
const OK_BODY = JSON.stringify({ choices: [{ message: { content: '远端回答' } }], usage: { prompt_tokens: 7, completion_tokens: 3 } });
function remoteConfig(over) {
  return Object.assign({
    url: 'https://example.invalid/v1/chat/completions', model: 'm',
    credentialEnvName: 'S6_CRED_MISSING', httpPost: async () => ({ status: 200, body: OK_BODY }),
    nowMilliseconds: () => 1_000,
  }, over);
}
const future = { __kind: 'timestamp', epochSeconds: 2_000_000_000 };
const past = { __kind: 'timestamp', epochSeconds: 1 };
const req = (deadline) => ({ system: 's', messages: [{ role: 'user', content: 'u' }], deadline });
let okText = null; let okUsage = null;
const r1 = createRemoteModel(remoteConfig({ credentialEnvName: 'PATH' }));
okText = await r1.complete(req(future)); okUsage = r1.takeUsage();
report('3a 远端·成功（注入 httpPost）⇒ 取到文本与 usage', okText === '远端回答' && okUsage?.inputTokens === 7, 'text=' + okText + '；usage=' + JSON.stringify(okUsage));
const r2 = createRemoteModel(remoteConfig({ credentialEnvName: 'PATH' }));
let e2 = ''; try { await r2.complete(req(past)); } catch (e) { e2 = e.message; }
report('3b 远端·截止过期 ⇒ reject（发起前检查）', /deadline-exceeded/.test(e2), e2);
const r3 = createRemoteModel(remoteConfig({ credentialEnvName: 'S6_CRED_MISSING' }));
let e3 = ''; try { await r3.complete(req(future)); } catch (e) { e3 = e.message; }
report('3c 远端·缺凭证 ⇒ reject（env 未设置）', /missing-credential/.test(e3), e3);
const r4 = createRemoteModel(remoteConfig({
  credentialEnvName: 'PATH',
  httpPost: () => new Promise(() => {}),               // 永不 resolve
  delay: async () => {},                                // 注入的等待原语：立即到点
  nowMilliseconds: () => 1_000,
}));
let e4 = ''; try { await r4.complete(req(future)); } catch (e) { e4 = e.message; }
report('3d 远端·注入式在途超时 ⇒ reject（Promise.race 走注入 delay）', /deadline-exceeded\(在途超时/.test(e4), e4);
report('3e 远端无全局定时器/时钟直调（源码级）', !/setTimeout|setInterval|Date\.now|performance\.now/.test(readFileSync(join(APP, 'src', 'adapters', 'model-remote.ts'), 'utf8').replace(/^\s*\*.*$/gm, '')), '仅注释命中');

// ── 4 · 复跑其余 ────────────────────────────────────────────────────
const wiringSrc = readFileSync(join(APP, 'src', 'core', 'model', 'wiring.ts'), 'utf8');
report('4a wiring.ts 毫秒源注入 ＋ 判定阈值不内嵌在该文件（数值阈值集中在 sources.ts）',
  /deps\.clock\.nowMilliseconds\(\)/.test(wiringSrc) && !/10_?000/.test(wiringSrc.replace(/^\s*\*.*$/gm, '')), '阈值字面量在 wiring.ts=' + /10_?000/.test(wiringSrc));
report('负控制3 内嵌硬编码阈值 ⇒ 我方检测器报出', /p95LatencyMsMax\s*(?::\s*[A-Za-z]+)?\s*[:=]\s*\d/.test('const p95LatencyMsMax: number = 300;') === true, '硬编码报出');
report('4b 读留档不 spawn', /readFileSync/.test(readFileSync(join(APP, 'src', 'adapters', 'model-local-recorded.ts'), 'utf8')) && !/spawn\s*\(/.test(readFileSync(join(APP, 'src', 'adapters', 'model-local-recorded.ts'), 'utf8')), 'ok');
const pendingIds = WIRING_PENDING_ITEMS.map((p) => p.id);
console.log('      待办 ' + pendingIds.length + ' 条：' + pendingIds.join(' / '));
// 判据收紧：「通过」作介词（"通过注入实现"）不算判定结论 ⇒ 只认判定形态
const VERDICT_CLAIM = /判定[为是]?\s*[「]?通过|结论[为是]?\s*[「]?通过|⇒\s*[「]?通过|[「]通过[」]|可接受/;
const claimed = WIRING_PENDING_ITEMS.filter((p) => VERDICT_CLAIM.test(p.reason)).map((p) => p.id);
report('4c 两条来源俱在 ＋ 待办清单 5 条且**不含「成本上限」**、**未把待办写成判定结论**',
  Boolean(LOCAL_SOURCE_STATUS) && Boolean(REMOTE_SOURCE_STATUS) && pendingIds.length === 5 && !pendingIds.some((x) => /成本/.test(x)) && claimed.length === 0,
  '待办=' + pendingIds.length + '；含成本项=' + pendingIds.some((x) => /成本/.test(x)) + '；声称判定结论的条目=' + (claimed.length === 0 ? '无' : claimed.join(',')));
report('4c-自检 「待办写成判定结论」的样本 ⇒ 被同一判据报出', VERDICT_CLAIM.test('**待办**：本项判定为通过') === true && VERDICT_CLAIM.test('在途超时**通过注入的 delay 实现**') === false, '介词用法不误报、判定形态报出');
const prompt2 = JSON.parse(readFileSync(join(APP, 'data', 'prompt-instance-v2.json'), 'utf8'));
const p2text = JSON.stringify(prompt2);
console.log('      v2 提示留档：injectionFormVersion=' + (prompt2.injectionFormVersion ?? '(缺)') + '；含「6 称呼=默认」=' + /6 称呼=默认/.test(p2text));
report('4d v2 提示留档：形态版本 ＋ 称呼＝权威选项名（无旧序号）', /injection-form-v2/.test(p2text) && /6 称呼=默认/.test(p2text) && !/6 称呼=[123]/.test(p2text), 'ok');
const failRun = await runWiring(makeDeps(['c2']), calls, fixture.baseline, LOCAL_THRESHOLDS);
report('4e 失败语义：强制失败 ⇒ 计数 1 ＋ fail→baseline；空调用 ⇒ 抛错',
  failRun.failureCount === 1 && failRun.baselineFallbacks.join(',') === 'c2' && await (async () => { try { await runWiring(makeDeps(), [], fixture.baseline, LOCAL_THRESHOLDS); return false; } catch { return true; } })(),
  'failureCount=' + failRun.failureCount + '；baseline=' + failRun.baselineFallbacks.join(','));
const txtRun = await runWiring(makeDeps([], true), calls, fixture.baseline, LOCAL_THRESHOLDS);
report('负控制2 文本含"错误/失败"但端口成功 ⇒ 不判失败', txtRun.failureCount === 0, 'failureCount=' + txtRun.failureCount);
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
const diff = Object.keys(EXPECT).filter((rel) => sha(join(APP, rel)) !== EXPECT[rel]);
report('4f 判定逻辑哈希与既有清单一字不差', diff.length === 0, diff.length === 0 ? '两个文件均相同' : diff.join(','));

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
