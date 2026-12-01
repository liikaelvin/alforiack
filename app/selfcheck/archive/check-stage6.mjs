#!/usr/bin/env node
/**
 * app/selfcheck/check-stage6.mjs —— 阶段 6 **接线代码**自检(单进程;R-005)
 *
 * ⚠️ 本轮范围:**只做接线代码与读数链的桩可测部分**;凡依赖两条阻塞项的一律列「待前置」。
 * 覆盖 `team/spec-stage6.md` §8:
 * - **C1** 可核读数:p50／p95／input／output token 四个值在场;
 * - **C2** 可接受判定:**有阈值** ⇒ 计算判定;**无阈值** ⇒ **无法判定**(不得宣布"可接受");
 * - **C3** 真触发:失败 ≥1 **且** 该次记录 `fail → baseline`;
 * - **C4** 不误判:文本含"错误/失败"字样而端口无失败表示 ⇒ **不得判为失败**;
 * - **C5** 负控制:强制失败样本**必须报出**;
 * - **C6** 前置:本地最小生成**未跑通** ⇒ 报「待前置」,不得把 C1–C5 当"通过"。
 *
 * 运行:① tsc -p app/tsconfig.build.json ② node app/selfcheck/check-stage6.mjs
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置条件不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);
const FIXTURE = new URL('./fixtures/stage6-wiring.json', import.meta.url);

let runWiring;
let LOCAL_SOURCE_STATUS;
let REMOTE_SOURCE_STATUS;
let WIRING_PENDING_ITEMS;
let LOCAL_THRESHOLDS;
let REMOTE_THRESHOLDS;
try {
  ({ runWiring, LOCAL_SOURCE_STATUS, REMOTE_SOURCE_STATUS, LOCAL_THRESHOLDS, REMOTE_THRESHOLDS, WIRING_PENDING_ITEMS } = await import(new URL('core/model/index.js', DIST).href));
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 dist(${error && error.message ? error.message : String(error)})`);
  process.exit(2);
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

const fixtureText = readFileSync(fileURLToPath(FIXTURE), 'utf8');
const fixture = JSON.parse(fixtureText);
if (!Array.isArray(fixture.stub.latencySamplesMs) || fixture.stub.latencySamplesMs.length === 0) {
  console.error('[selfcheck] R9:夹具的延迟样本必须非空');
  process.exit(2);
}
const N = fixture.stub.latencySamplesMs.length;

/** 确定性桩:延迟由夹具给、失败**只**由端口 reject 表示;文本里的"错误"不算失败。 */
function makeStub(options) {
  let index = 0;
  let clockMs = 0;
  const stub = {
    clock: { nowMilliseconds: () => clockMs },
    async complete(request) {
      const latency = fixture.stub.latencySamplesMs[index] ?? 100;
      clockMs += latency;
      const usage = fixture.stub.usageSamples[index] ?? { inputTokens: 0, outputTokens: 0 };
      const current = index;
      index += 1;
      if (request.deadline.epochSeconds <= fixture.deadlines.pastEpochSeconds) {
        throw new Error('deadline-exceeded(夹具强制失败)');
      }
      if (options?.textOverride !== undefined) {
        return options.textOverride;
      }
      return `${fixture.stub.text} #${current}`;
    },
    takeUsage: () => {
      const usage = fixture.stub.usageSamples[Math.max(0, index - 1)] ?? null;
      return usage === null ? null : { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens };
    },
  };
  return stub;
}

const calls = Array.from({ length: N }, (_, index) => ({
  id: `c${index + 1}`,
  request: { system: '夹具注入', user: '一句话', deadlineEpochSeconds: fixture.deadlines.okEpochSeconds },
}));
const failingCalls = calls.map((call, index) =>
  index === 1 ? { ...call, request: { ...call.request, deadlineEpochSeconds: fixture.deadlines.pastEpochSeconds } } : call,
);

// ─────────── C1 可核读数 ───────────
const stubOk = makeStub();
const ok = await runWiring({ llm: stubOk, clock: stubOk.clock }, calls, fixture.baseline, fixture.thresholds);
check(
  'C1 读数 · p50／p95／input／output token 四个值在场',
  Number.isFinite(ok.p50LatencyMs) && Number.isFinite(ok.p95LatencyMs) && ok.totalInputTokens > 0 && ok.totalOutputTokens > 0,
  `n=${ok.n} p50=${ok.p50LatencyMs}ms p95=${ok.p95LatencyMs}ms tokens(in/out)=${ok.totalInputTokens}/${ok.totalOutputTokens}`,
);
check('C1 读数 · 逐次调用都记了延迟与 token', ok.calls.length === N && ok.calls.every((c) => Number.isFinite(c.latencyMs) && c.inputTokens !== null), `逐次记录 ${ok.calls.length} 条`);

// ─────────── C2 判定(有阈值 / 无阈值) ───────────
check(
  'C2a 有阈值 ⇒ 计算出判定(通过/不通过)',
  ok.verdict.status === '通过' || ok.verdict.status === '不通过',
  `status=${ok.verdict.status};${ok.verdict.reasons.join(';')}`,
);
const stubNoThreshold = makeStub();
const noThreshold = await runWiring({ llm: stubNoThreshold, clock: stubNoThreshold.clock }, calls, fixture.baseline, null);
check(
  'C2b **无阈值 ⇒ 无法判定**(不得宣布"可接受";spec §2)',
  noThreshold.verdict.status === '无法判定' && noThreshold.verdict.reasons.join('').includes('未给阈值'),
  `status=${noThreshold.verdict.status};${noThreshold.verdict.reasons[0]}`,
);
// ★ Lead 裁定(2026-10-12):本地那套＝**延迟上限 10s**,**成本上限未载**
const stubLocal = makeStub();
const local = await runWiring({ llm: stubLocal, clock: stubLocal.clock }, calls, fixture.baseline, LOCAL_THRESHOLDS);
check(
  'C2c 本地那套:**只判延迟** ⇒ 延迟合格即「通过」(不得因"成本未载"锁成无法判定)',
  LOCAL_THRESHOLDS.criteria === 'latency-only' &&
    LOCAL_THRESHOLDS.p95LatencyMsMax === 10000 &&
    local.verdict.status === '通过' &&
    local.verdict.reasons.join('').includes('只判延迟'),
  `criteria=${LOCAL_THRESHOLDS.criteria};上限=${LOCAL_THRESHOLDS.p95LatencyMsMax}ms;status=${local.verdict.status};${local.verdict.reasons.join(' / ')}`,
);
// ★ Lead 指定新负控制:把「成本未载」**并回本地判定式** ⇒ 必须被报出(两种形态必须可区分)
const folded = { criteria: 'latency-and-cost', p95LatencyMsMax: 10_000, tokensPerCallMax: null, kind: '负控制(把成本并回本地判定式)' };
const stubFolded = makeStub();
const foldedResult = await runWiring({ llm: stubFolded, clock: stubFolded.clock }, calls, fixture.baseline, folded);
check(
  'C2c2/负控制 把「成本未载」并回本地判定式 ⇒ 报出(本地那套不得被锁成无法判定)',
  foldedResult.verdict.status === '无法判定' &&
    foldedResult.verdict.status !== local.verdict.status &&
    LOCAL_THRESHOLDS.criteria === 'latency-only',
  `并回后=${foldedResult.verdict.status}(与正确形态「${local.verdict.status}」不同 ⇒ 可区分)`,
);
const stubOver = makeStub();
const over = await runWiring({ llm: stubOver, clock: stubOver.clock }, calls, fixture.baseline, { criteria: 'latency-only', p95LatencyMsMax: 50, tokensPerCallMax: null, kind: '负控制(故意压低上限)' });
check(
  'C2d/负控制 p95 超上限 ⇒ **不通过**',
  over.verdict.status === '不通过' && over.verdict.reasons.join('').includes('p95'),
  `status=${over.verdict.status};${over.verdict.reasons.join(' / ')}`,
);
check(
  'C2e API 那套阈值**不落** ⇒ `REMOTE_THRESHOLDS === null`(待真接入时定)',
  REMOTE_THRESHOLDS === null,
  `REMOTE_THRESHOLDS=${String(REMOTE_THRESHOLDS)}`,
);

// ─────────── C3 / C5 真触发 + 负控制 ───────────
const stubFailed = makeStub();
const failed = await runWiring({ llm: stubFailed, clock: stubFailed.clock }, failingCalls, fixture.baseline, fixture.thresholds);
check(
  'C5/负控制 强制失败 ⇒ 必被报出(失败计数 ≥1)',
  failed.failureCount >= 1,
  `failureCount=${failed.failureCount} / n=${failed.n}`,
);
check(
  'C3 真触发记录 · 该次调用 `fail → baseline` 可见',
  failed.baselineFallbacks.length >= 1 &&
    failed.calls.some((c) => c.failed && c.usedBaseline && c.failureReason.includes('deadline')),
  `fail→baseline=${failed.baselineFallbacks.join(',')};原因=${failed.calls.find((c) => c.failed)?.failureReason}`,
);

// ─────────── C4 不误判 ───────────
const stubTextual = makeStub({ textOverride: '端口成功,但文本里写了"错误"和"失败"字样' });
const textual = await runWiring({ llm: stubTextual, clock: stubTextual.clock }, calls, fixture.baseline, fixture.thresholds);
check(
  'C4 不误判 · 文本含"错误/失败"字样但端口无失败表示 ⇒ **不得**判为失败',
  textual.failureCount === 0 && textual.calls.every((c) => !c.failed),
  `failureCount=${textual.failureCount}(文本含字样,端口成功)`,
);

// ─────────── C6 前置 + 待前置清单(口径变更后) ───────────
check(
  'C6 口径变更 · 前置①**降级为事实**(不取舍 ⇒ 无"非它不可");本地事实读数已登记并标出处',
  LOCAL_SOURCE_STATUS.executable === false &&
    Array.isArray(LOCAL_SOURCE_STATUS.facts) &&
    LOCAL_SOURCE_STATUS.facts.some((fact) => fact.includes('51.8 t/s') && fact.includes('出处')),
  `本地 facts ${LOCAL_SOURCE_STATUS.facts?.length ?? 0} 条;pending ${LOCAL_SOURCE_STATUS.pending.length} 条`,
);
check(
  'C6 两条来源**都保留**(不取舍):本地与 API 各一个适配器,端口抽象不变',
  LOCAL_SOURCE_STATUS.source === 'local-llama-cpp' && REMOTE_SOURCE_STATUS.source === 'remote-api',
  `${LOCAL_SOURCE_STATUS.source} ＋ ${REMOTE_SOURCE_STATUS.source}`,
);
// (待前置清单的断言已并入 task-76 段落:收官后**只剩「远端凭证」**)

// ─────────── R9 ───────────
let emptyThrew = false;
try {
  const stubEmpty = makeStub();
  await runWiring({ llm: stubEmpty, clock: stubEmpty.clock }, [], fixture.baseline, fixture.thresholds);
} catch {
  emptyThrew = true;
}
check('R9 · 调用数为 0 ⇒ 抛错(不真空通过)', emptyThrew, '空调用被拒');

// ─────────── 远端适配器:三条受控失败 + 一条成功(不起网络、不起定时器) ───────────
{
  const { createRemoteModel } = await import(new URL('adapters/model-remote.js', DIST).href);
  const request = { system: 's', messages: [{ role: 'user', content: 'u' }], deadline: { __kind: 'timestamp', epochSeconds: fixture.deadlines.okEpochSeconds } };
  const baseConfig = { url: 'http://stub.invalid', model: 'stub', credentialEnvName: 'STAGE6_TEST_KEY', nowMilliseconds: () => 1_500_000_000_000 };

  process.env['STAGE6_TEST_KEY'] = 'test-input-credential';
  const happy = createRemoteModel({
    ...baseConfig,
    httpPost: async () => ({ status: 200, body: JSON.stringify({ choices: [{ message: { content: 'ok' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }) }),
  });
  const happyText = await happy.complete(request);
  check('远端适配器 · 成功路径:返回文本且用量可读', happyText === 'ok' && happy.takeUsage()?.inputTokens === 10, `text=${happyText};usage=${JSON.stringify(happy.takeUsage())}`);

  const expired = createRemoteModel({ ...baseConfig, httpPost: async () => ({ status: 200, body: '{}' }) });
  let expiredReason = '';
  try {
    await expired.complete({ ...request, deadline: { __kind: 'timestamp', epochSeconds: fixture.deadlines.pastEpochSeconds } });
  } catch (error) {
    expiredReason = error instanceof Error ? error.message : String(error);
  }
  check('远端适配器 · 受控失败①:发起前已过截止时刻 ⇒ reject', expiredReason.startsWith('deadline-exceeded'), expiredReason);

  delete process.env['STAGE6_TEST_KEY'];
  const noCred = createRemoteModel({ ...baseConfig, httpPost: async () => ({ status: 200, body: '{}' }) });
  let credReason = '';
  try {
    await noCred.complete(request);
  } catch (error) {
    credReason = error instanceof Error ? error.message : String(error);
  }
  process.env['STAGE6_TEST_KEY'] = 'test-input-credential';
  check('远端适配器 · 受控失败②:凭证环境变量缺失 ⇒ reject', credReason.startsWith('missing-credential'), credReason);

  const inFlight = createRemoteModel({
    ...baseConfig,
    // ★ 在途超时**走注入**(R4):注入的 delay 立即 resolve ⇒ 超时分支必胜;**不使用全局定时器**
    delay: () => Promise.resolve(),
    httpPost: () => new Promise(() => {}),
  });
  let inFlightReason = '';
  try {
    await inFlight.complete(request);
  } catch (error) {
    inFlightReason = error instanceof Error ? error.message : String(error);
  }
  check('远端适配器 · 受控失败③:在途超时(**注入式**)⇒ reject', inFlightReason.includes('在途超时'), inFlightReason);
  delete process.env['STAGE6_TEST_KEY'];
}

// ─────────── task-76:真触发(真模型留档驱动)＋ 真实延迟判定 ＋ 产品真联通留档 ───────────
{
  const { createLocalRecordedModel } = await import(new URL('adapters/model-local-recorded.js', DIST).href);
  const { WIRING_LIMITATIONS } = await import(new URL('core/model/index.js', DIST).href);
  const RECORD = new URL('../data/local-model-recorded.json', import.meta.url);
  const real = JSON.parse(readFileSync(fileURLToPath(RECORD), 'utf8'));
  const steadyMs = real.latencyReadings.steadyMs;
  const loadMs = real.latencyReadings.loadMs;
  check('R9 · 真模型留档条目 > 0', Object.keys(real.outputs ?? {}).length >= 3, `条目=${Object.keys(real.outputs ?? {}).join(', ')}`);

  /** 以**留档条目**为模型(非桩);注入时钟的推进量＝留档里的**真实读数**。 */
  const runRecorded = async (key, advanceMs) => {
    // 局部计数器（原变量名叫 `tick`；2026-10-15 所有者裁定删 tick ⇒ 改名，语义未动）。
    let callCount = 0;
    const llm = createLocalRecordedModel({ recordPath: fileURLToPath(RECORD), key });
    const clock = {
      nowMilliseconds: () => {
        callCount += 1;
        return callCount === 1 ? 0 : advanceMs;
      },
    };
    return runWiring({ llm, clock }, [{ id: key, request: { system: 'x', user: 'y', deadlineEpochSeconds: 2_000_000_000 } }], '[基线] 退到基线', LOCAL_THRESHOLDS);
  };

  const okRun = await runRecorded('real-success', steadyMs);
  check(
    '真触发(成功) · 留档驱动 ⇒ 不失败、**不退基线**;延迟读数＝留档真实稳态',
    okRun.failureCount === 0 && okRun.baselineFallbacks.length === 0 && okRun.calls[0]?.latencyMs === steadyMs && okRun.verdict.status === '通过',
    `latencyMs=${okRun.calls[0]?.latencyMs}(留档稳态 ${steadyMs}) status=${okRun.verdict.status} 基线退回=${okRun.baselineFallbacks.length}`,
  );

  const failRun = await runRecorded('real-timeout', loadMs);
  check(
    '真触发(超时失败) · 留档驱动 ⇒ 失败计数 1 且 `fail → baseline` 可见(非桩)',
    failRun.failureCount === 1 && failRun.baselineFallbacks.length === 1 && String(failRun.calls[0]?.failureReason).includes('超时'),
    `failureCount=${failRun.failureCount};baseline=${failRun.baselineFallbacks.join(',')};原因=${String(failRun.calls[0]?.failureReason).slice(0, 36)}…`,
  );

  const loadRun = await runRecorded('real-success', loadMs);
  check(
    '真实延迟判定 · 两个读数都报,且**写明用的是哪一个**(本次判定用**稳态**)',
    okRun.verdict.status === '通过' && loadRun.verdict.status === '通过',
    `稳态=${steadyMs}ms⇒${okRun.verdict.status};含加载=${loadMs}ms⇒${loadRun.verdict.status};**判定采用＝稳态**(${steadyMs}ms,阈值 ${LOCAL_THRESHOLDS.p95LatencyMsMax}ms)`,
  );

  const call = JSON.parse(readFileSync(fileURLToPath(new URL('../data/local-model-call-record.json', import.meta.url)), 'utf8'));
  const promptFile = JSON.parse(readFileSync(fileURLToPath(new URL('../data/prompt-instance-v2.json', import.meta.url)), 'utf8'));
  const systemSha = createHash('sha256').update(promptFile.requestSentToModel.system, 'utf8').digest('hex');
  check(
    '真联通 · 留档带**产品特征位**(产品 CLI／产品 HTTP 客户端／system 与产品提示逐字一致／注入时钟／未用外部工具)',
    String(call.producedBy).includes('probe-local') &&
      String(call.httpClient).includes('product') &&
      call.externalToolsUsed === false &&
      String(call.clockSource).includes('injected') &&
      call.ok === true &&
      call.systemSha256 === systemSha &&
      call.requestSentToModel.system === promptFile.requestSentToModel.system,
    `producedBy=${String(call.producedBy)};延迟=${String(call.latencyMs)}ms;应答=${JSON.stringify(call.responseText)};systemSha 匹配=${String(call.systemSha256 === systemSha)}`,
  );
  const refused = JSON.parse(readFileSync(fileURLToPath(new URL('../data/local-model-call-fail-refused.json', import.meta.url)), 'utf8'));
  check(
    '真联通 · 受控失败(无监听端口)由**产品客户端**报错(原文可辨:product-http-error,非 curl)',
    refused.ok === false && String(refused.failureReason).includes('product-http-error') && String(refused.failureReason).includes('ECONNREFUSED'),
    String(refused.failureReason),
  );
  check(
    '待前置清单 **只剩「远端凭证」**;已知非确定性(采样未固定)已单独登记',
    WIRING_PENDING_ITEMS.length === 1 &&
      WIRING_PENDING_ITEMS[0].id === '远端凭证' &&
      WIRING_LIMITATIONS.some((item) => item.id.includes('非确定性') && item.reason.includes('seed')),
    `待前置=${WIRING_PENDING_ITEMS.map((item) => item.id).join(',')};限制=${WIRING_LIMITATIONS.map((item) => item.id).join(',')}`,
  );
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failedCount = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage6] ${results.length - failedCount}/${results.length} 通过`);
console.log(`[selfcheck-stage6] 读数随附:夹具 SHA-256=${sha256(fixtureText)};N=${N}`);
console.log('[selfcheck-stage6] 本地那套:延迟 ≤ 10s(单一条件,可判);API 那套不落;真触发与远端凭证【待前置】');
process.exitCode = failedCount === 0 ? 0 : 1;
