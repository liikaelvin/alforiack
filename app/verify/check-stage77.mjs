#!/usr/bin/env node
/**
 * app/verify/check-stage77.mjs —— task-77 阶段 6 收官段验收（verifier 自写；单进程）
 * 四项 ＋ 两条负控制 ＋ Lead 追加的「产品自己的 HTTP 客户端是否真联通 / 谁发的」。
 * R-009 先断条数。退出码：0 = 全 PASS 且两条负控制均被报出。
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require2 = createRequire(import.meta.url);
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const shaFile = (p) => sha256(readFileSync(p));
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const D = join(APP, 'data');
const recSuccess = JSON.parse(readFileSync(join(D, 'local-model-call-record.json'), 'utf8'));
const recDeadline = JSON.parse(readFileSync(join(D, 'local-model-call-fail-deadline.json'), 'utf8'));
const recRefused = JSON.parse(readFileSync(join(D, 'local-model-call-fail-refused.json'), 'utf8'));
const real = JSON.parse(readFileSync(join(D, 'local-model-recorded.json'), 'utf8'));
const prompt2 = JSON.parse(readFileSync(join(D, 'prompt-instance-v2.json'), 'utf8'));
const fixture = JSON.parse(readFileSync(join(APP, 'selfcheck', 'fixtures', 'stage6-wiring.json'), 'utf8'));
if (!real.outputs || Object.keys(real.outputs).length === 0) { console.log('INVALID  task-77 复核 — 真模型留档解析出 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    真模型留档 outputs=' + Object.keys(real.outputs).length + ' 条；产品侧留档 3 份 ⇒ 该轮有效');

// ── 第 5 条（Lead 追加）：谁发的 —— 产品特征位 ＋ 请求 system 与产品提示**逐字一致** ──
const productMarks = (r) => typeof r.producedBy === 'string' && /cli\/probe-local\.ts/.test(r.producedBy)
  && typeof r.httpClient === 'string' && /^product\(adapters\/http-post\.ts/.test(r.httpClient)
  && r.externalToolsUsed === false;
const marks = [recSuccess, recDeadline, recRefused].map(productMarks);
const sysSha = sha256(prompt2.requestSentToModel.system);
const promptFileSha = shaFile(join(D, 'prompt-instance-v2.json'));
console.log('      prompt-instance-v2 文件 SHA=' + promptFileSha.slice(0, 16) + '…；其 system 的 SHA=' + sysSha.slice(0, 16) + '…');
console.log('      三份留档的 systemSha256 全同=' + (recSuccess.systemSha256 === recDeadline.systemSha256 && recRefused.systemSha256 === recSuccess.systemSha256));
report('5a 三份留档均带产品特征位（producedBy=产品 CLI／httpClient=product(adapters/http-post.ts)／externalToolsUsed=false）', marks.every(Boolean), JSON.stringify(marks));
report('5b **请求 system 与产品提示逐字一致**（留档 systemSha256 ＝ 我独立算的 prompt-instance-v2 的 system SHA）', recSuccess.systemSha256 === sysSha && recDeadline.systemSha256 === sysSha, '留档=' + recSuccess.systemSha256.slice(0, 16) + '… vs 我方=' + sysSha.slice(0, 16) + '…');
report('5c 留档 promptSha256 ＝ 我独立算的 prompt-instance-v2.json 文件 SHA', recSuccess.promptSha256 === promptFileSha, 'ok=' + (recSuccess.promptSha256 === promptFileSha));
// 「谁发的」可区分性：产品失败措辞 ≠ curl 措辞
const refusedMsg = recRefused.failureReason ?? '';
const curlRefused = String(real.outputs['real-refused']?.failure ?? '');
// 产品侧＝Node 套接字错误风格（product-http-error(...) + ECONNREFUSED，latencyMs=6）；
// curl 侧＝`curl: (7) Failed to connect …`（2036 ms）——★ 两条来源不同，**可分**
const prodSide = /^product-http-error\(/.test(refusedMsg) && /ECONNREFUSED/.test(refusedMsg) && !/^curl:/.test(refusedMsg);
const curlSide = /原文=curl: \(7\)/.test(curlRefused) && !/^product-http-error/.test(curlRefused);
report('5d 「谁发的」**可区分**：产品侧=product-http-error(...)＋ECONNREFUSED；curl 侧=curl: (7) Failed to connect（措辞与耗时都不同）', prodSide && curlSide,
  '产品=' + refusedMsg.slice(0, 52) + '（latencyMs=' + recRefused.latencyMs + '） / curl=' + curlRefused.slice(curlRefused.indexOf('原文='), curlRefused.indexOf('原文=') + 56));
report('5e 成功留档 ok=true 且 endpoint 指向本地服务（产品客户端真联通）', recSuccess.ok === true && /127\.0\.0\.1:8086/.test(recSuccess.endpoint) && typeof recSuccess.responseText === 'string' && recSuccess.responseText !== '', 'latencyMs=' + recSuccess.latencyMs + '；resp=' + JSON.stringify(recSuccess.responseText));

// ── 第 1 项：真触发由**真模型留档**驱动（我方独立构造，不采信其断言）──
const { runWiring } = require2(join(APP, 'dist', 'core', 'model', 'wiring.js'));
const { createLocalRecordedModel } = require2(join(APP, 'dist', 'adapters', 'model-local-recorded.js'));
const { LOCAL_THRESHOLDS, REMOTE_THRESHOLDS, WIRING_PENDING_ITEMS } = require2(join(APP, 'dist', 'core', 'model', 'sources.js'));
async function runRecorded(key, latency) {
  const seq = [0, latency]; let i = 0;
  const llm = createLocalRecordedModel({ recordPath: join(D, 'local-model-recorded.json'), key });
  return runWiring({ llm, clock: { nowMilliseconds: () => seq[i++] } }, [{ id: key, request: { system: 's', user: 'u', deadlineEpochSeconds: 2_000_000_000 } }], '[基线]', LOCAL_THRESHOLDS);
}
const runOk = await runRecorded('real-success', real.latencyReadings.steadyMs);
const runTo = await runRecorded('real-timeout', real.latencyReadings.loadMs);
const runRe = await runRecorded('real-refused', real.latencyReadings.steadyMs);
console.log('      留档驱动：成功⇒failureCount=' + runOk.failureCount + '/baseline=' + runOk.baselineFallbacks.length + '/status=' + runOk.verdict.status + '；超时⇒failureCount=' + runTo.failureCount + '/baseline=' + runTo.baselineFallbacks.join(','));
report('1a 真留档驱动·成功 ⇒ 不失败、**不退基线**、判通过', runOk.failureCount === 0 && runOk.baselineFallbacks.length === 0 && runOk.verdict.status === '通过', 'status=' + runOk.verdict.status);
report('1b 真留档驱动·超时 ⇒ failureCount=1 且记 **fail→baseline**', runTo.failureCount === 1 && runTo.baselineFallbacks.length === 1 && /deadline-exceeded/.test(runTo.calls[0].failureReason), 'reason=' + runTo.calls[0].failureReason.slice(0, 46));
report('1c 真留档驱动·拒连 ⇒ failureCount=1（失败只有一种表示）', runRe.failureCount === 1 && /connect-refused/.test(runRe.calls[0].failureReason), 'reason=' + runRe.calls[0].failureReason.slice(0, 42));
report('1d 驱动源＝**真模型留档**而非桩（留档 provenance 指向 expert 真运行 ＋ 有 sourceSha256）',
  /真模型留档/.test(real.provenance?.kind ?? '') && /stage6-real-trigger-run\.md/.test(real.provenance?.source ?? '') && /^[0-9a-f]{64}$/.test(real.provenance?.sourceSha256 ?? ''),
  'source=' + real.provenance?.source);

// ── 第 2 项：真实延迟读数 ＋ 写明用哪一个 ＋ 不得用夹具数值 ──
const lat = real.latencyReadings;
const fixtureSamples = fixture.stub.latencySamplesMs;
const usedSteady = /判定只采用\*\*同一来源内\*\*的真实读数|不跨轮混用/.test(readFileSync(join(APP, 'src', 'core', 'model', 'sources.ts'), 'utf8'));
console.log('      真实读数：loadMs=' + lat.loadMs + ' / steadyMs=' + lat.steadyMs + ' / firstMs=' + lat.firstMs + '；夹具样本=' + JSON.stringify(fixtureSamples));
report('2a 两个真实读数在场（含加载 3825ms ／ 稳态 131ms）', lat.loadMs === 3825 && lat.steadyMs === 131, 'load=' + lat.loadMs + ' steady=' + lat.steadyMs);
report('2b **未用夹具数值**（真实读数与夹具样本无交集）', ![lat.loadMs, lat.steadyMs, lat.firstMs, recSuccess.latencyMs].some((v) => fixtureSamples.includes(v)), '交集=0');
report('2c 「采用哪一个」的口径已落在产出里（sources.ts 写明：同来源内真实读数、不跨轮混用）', usedSteady, usedSteady ? 'sources.ts 有该口径' : '产出内未见该口径');

// ── 第 3 项：阈值 ──
report('3 本地＝10 秒（latency-only，kind 带 Lead 解读标注）＋ `REMOTE_THRESHOLDS === null`',
  LOCAL_THRESHOLDS.criteria === 'latency-only' && LOCAL_THRESHOLDS.p95LatencyMsMax === 10_000 && /Lead 解读/.test(LOCAL_THRESHOLDS.kind) && REMOTE_THRESHOLDS === null,
  'criteria=' + LOCAL_THRESHOLDS.criteria + '；上限=' + LOCAL_THRESHOLDS.p95LatencyMsMax + '；REMOTE=' + JSON.stringify(REMOTE_THRESHOLDS));
report('3b 用真实稳态读数（131ms ≤ 10000）判「通过」', runOk.calls[0].latencyMs === 131 && runOk.verdict.status === '通过', 'latencyMs=' + runOk.calls[0].latencyMs + ' ⇒ ' + runOk.verdict.status);

// ── 第 4 项：待前置只剩「远端凭证」＋ 判定逻辑哈希未变 ──
const pendIds = WIRING_PENDING_ITEMS.map((p) => p.id);
console.log('      待办 ' + pendIds.length + ' 条：' + pendIds.join(' / '));
report('4a 待前置清单**只剩「远端凭证」**一条', pendIds.length === 1 && /远端凭证/.test(pendIds[0]), pendIds.join(','));
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
const diff = Object.keys(EXPECT).filter((rel) => shaFile(join(APP, rel)) !== EXPECT[rel]);
report('4b 判定逻辑哈希与既有清单一字不差', diff.length === 0, diff.length === 0 ? '两个文件均相同' : diff.join(','));

// ── 负控制 1：用**桩**替换真留档 ⇒ 必须报出 ──
const judgeRealRecord = (r) => /真模型留档/.test(r?.provenance?.kind ?? '') && /^[0-9a-f]{64}$/.test(r?.provenance?.sourceSha256 ?? '') && Object.values(r?.outputs ?? {}).some((o) => typeof o?.text === 'string');
const stubRecord = { provenance: { kind: '测试输入 · 夹具', source: 'fixtures/stage6-wiring.json' }, outputs: { 'real-success': { text: '[桩] 固定输出' } } };
report('负控制1 用桩替换真留档 ⇒ 被报出', judgeRealRecord(real) === true && judgeRealRecord(stubRecord) === false, '真留档判真、桩留档判假');

// ── 负控制 2：用夹具延迟数值代替真实读数 ⇒ 必须报出 ──
const judgeRealLatency = (v) => !fixtureSamples.includes(v);
report('负控制2 用夹具延迟数值代替真实读数 ⇒ 被报出', judgeRealLatency(200) === false && judgeRealLatency(131) === true && judgeRealLatency(3825) === true, '夹具值被拒、真实值通过');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
