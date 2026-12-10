#!/usr/bin/env node
/**
 * app/scripts/check-charter-contract.mjs —— 〔B0〕**章程契约 ＋ 原子文件 ＋ run 台账 ＋ 调度器骨架** 自检
 *
 * 判据（任一 FAIL ⇒ exit 1）：`docs/plan-memory-v2-mainline.md` §二／§三／§四／§十 B0。
 *
 * - C1 失败动作写死在章程：`retry`／`silent-retry` 必须写 `maxAttempts`；`params`/`inputs`/`outputs` 形状；
 * - C2 成功序列：3 步全 ok ⇒ run `completed`，`steps.jsonl` 三行全 `ok`，`state.json` 指向跑完；
 * - C3 retry 后成功：前两次失败、第三次成功 ⇒ `completed`；台账留 `retry`、`retry`、`ok`（可复盘）；
 * - C4 silent-retry 静默：中间失败**不记行**，只记最后的 `ok`；
 * - C5 retry 用尽 ⇒ 停下（`failed` ＋ 后续步骤一发请求都不发）；
 * - C6 block ⇒ 停下（`blocked`），后续步骤不发；
 * - C7 skip-batch ⇒ `skipped-batch` 停在这一步，**下一批**再 `run` 能续上并跑完；
 * - C8 模拟断电（写完产出、追台账那一笔硬失败）⇒ 重启从台账续跑；产出**不重写**（幂等）；
 * - C9 幂等重跑：`completed` 的 run 再 `run` ⇒ 不发请求、`executed: []`、文件逐字不变；
 * - C10 未知 capability 加载时点名拒绝；未知 charterId／未 start 的 run 也点名拒绝；
 * - C11 原子写：`.tmp` 不残留、回读逐字相同；`rename` 失败 ⇒ 目标文件保持原样；
 * - C12 台账行/状态版本不对 ⇒ 抛并点名（不静默跳过）；`runId` 穿越路径 ⇒ 拒；
 * - C13 读回：`_tmp/charter-contract/readings.json` 落盘且逐字读回。
 *
 * ## 怎么跑（不依赖 `app/dist`）
 * 本步**不许 emit 到 `app/dist`**（并行任务共用那份目录），所以自己把要测的 `.ts` 就地转译到
 * `_tmp/charter-contract/build/`（`typescript.transpileModule`，按相对 import 递归），再 `import()`。
 * 用法：`node app/scripts/check-charter-contract.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'charter-contract');
const BUILD = path.join(OUT, 'build');
const RUNS = path.join(OUT, 'runs');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(RUNS, { recursive: true });
// 生成物目录自带 package.json（`type: module`）：避免依赖仓库根那份的空 package.json。
fs.writeFileSync(path.join(BUILD, 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}\n`, 'utf8');

let pass = 0;
let fail = 0;
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};
const throwsOf = (fn) => {
  try {
    fn();
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};
const throwsAsyncOf = async (fn) => {
  try {
    await fn();
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-charter-contract] 找不到 ${fromFile} 里 import 的 ${spec}`);
}

const done = new Set();
function transpile(file) {
  if (done.has(file)) return;
  done.add(file);
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/gu)) {
    const dependency = resolveImport(file, match[1]);
    if (dependency !== null) transpile(dependency);
  }
  const relative = path.relative(SRC, file);
  const output = path.join(BUILD, 'app', 'src', relative.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, sourceMap: false },
  });
  if (diagnostics !== undefined && diagnostics.length > 0) {
    const text = diagnostics.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')).join('；');
    throw new Error(`[check-charter-contract] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

for (const entry of ['core/charter/index.ts', 'adapters/charter-wire.ts']) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const charter = await load('core/charter/index.js');
const wire = await load('adapters/charter-wire.js');

/* ── 夹具：一个「会写产出」的假模块（按 (runId, stepId) 幂等）──────────────── */

const nowMs = () => Date.now();
/** 每个能力的真实写盘次数（断「不重复写」用，不信状态文件）。 */
const writeCount = new Map();
let requestCount = 0;

const outputPathOf = (runId, stepId) => path.join(RUNS, runId, 'out', `${stepId}.json`);

const writesOf = (runId, stepId) => writeCount.get(`write:${runId}/${stepId}`) ?? 0;

const stepOf = (id, capability, onError, extra = {}) => ({
  id,
  capability,
  params: { step: id },
  inputs: [],
  outputs: [outputPathOf('__RUN__', id)],
  onError,
  ...extra,
});

/** 造一本章程（`outputs` 里的 `__RUN__` 换成真 runId）。 */
const charterOf = (id, runId, steps) => ({
  id,
  version: 1,
  steps: steps.map((step) => ({
    ...step,
    outputs: (step.outputs ?? []).map((item) => item.replace('__RUN__', runId)),
  })),
});

const readLinesOf = (runId) => charter.readStepLines(charter.runDirOf(RUNS, runId), charter.NODE_IO);
const readStateOf = (runId) => charter.readRunState(charter.runDirOf(RUNS, runId), charter.NODE_IO);
const statusesOf = (runId) => readLinesOf(runId).map((line) => `${line.stepId}:${line.status}`);

const freshScheduler = (charters, extra = {}) => {
  const scheduler = charter.createCharterScheduler({ registry: extra.registry ?? makeRegistry(), runsDir: RUNS });
  for (const definition of charters) scheduler.registerCharter(definition);
  return scheduler;
};

const capabilities = ['probe.ok', 'probe.flaky', 'probe.fail', 'probe.block', 'probe.skip'];
const scripts = new Map();
const makeRegistry = () => {
  const registry = charter.createCapabilityRegistry();
  for (const capability of capabilities) {
    registry.register(capability, async (request) => {
      const script = scripts.get(capability) ?? (() => 'ok');
      requestCount += 1;
      const key = `${request.runId}/${request.stepId}`;
      const nth = (writeCount.get(`req:${key}`) ?? 0) + 1;
      writeCount.set(`req:${key}`, nth);
      if (script(request, nth) !== 'ok') {
        return { status: 'failed', outputs: [], errorCode: `boom-${nth}`, retryable: true };
      }
      const file = request.outputs[0];
      const existing = charter.readCharterOutput(file, charter.NODE_IO);
      if (existing !== null && existing.runId === request.runId && existing.stepId === request.stepId) {
        return { status: 'ok', outputs: [file] };
      }
      charter.writeCharterOutput(file, charter.charterOutputOf(request.runId, request.stepId, nowMs(), null, { capability, nth }), charter.NODE_IO);
      writeCount.set(`write:${key}`, (writeCount.get(`write:${key}`) ?? 0) + 1);
      return { status: 'ok', outputs: [file] };
    });
  }
  return registry;
};

/* ── C1 契约形状：失败动作写死、版本点名 ─────────────────────────────────── */

{
  const bad = throwsOf(() => charter.validateCharter({
    id: 'bad-retry', version: 1,
    steps: [{ id: 'a', capability: 'probe.ok', onError: { action: 'retry' } }],
  }));
  check('C1a retry 没写 maxAttempts ⇒ 加载时抛（点名）', bad.includes('maxAttempts') && bad.includes('a'), bad);

  const badVersion = throwsOf(() => charter.validateCharter({ id: 'v9', version: 9, steps: [] }));
  check('C1b 不支持的 version ⇒ 抛并点名', badVersion.includes('v9') && badVersion.includes('不受支持'), badVersion);

  const badAction = throwsOf(() => charter.validateCharter({
    id: 'x', version: 1, steps: [{ id: 'a', capability: 'probe.ok', onError: { action: '看情况' } }],
  }));
  check('C1c 非法 onError.action ⇒ 抛', badAction.includes('onError.action'), badAction);

  const badDup = throwsOf(() => charter.validateCharter({
    id: 'dup', version: 1,
    steps: [
      { id: 'a', capability: 'probe.ok', onError: { action: 'block' } },
      { id: 'a', capability: 'probe.ok', onError: { action: 'block' } },
    ],
  }));
  check('C1d 步骤 id 重复 ⇒ 抛', badDup.includes('重复'), badDup);

  const frozen = charter.validateCharter({
    id: 'ok-charter', version: 1,
    steps: [{ id: 'a', capability: 'probe.ok', params: { x: 1 }, inputs: ['in.json'], outputs: ['out.json'], onError: { action: 'block' } }],
  });
  check('C1e 合法章程逐字保留 params/inputs/outputs', same(frozen.steps[0].params, { x: 1 })
    && same(frozen.steps[0].inputs, ['in.json']) && same(frozen.steps[0].outputs, ['out.json']), frozen.steps[0]);
  check('C1f 校验后冻结（改不动）', Object.isFrozen(frozen) && Object.isFrozen(frozen.steps[0]), String(Object.isFrozen(frozen)));

  const badResponse = throwsOf(() => charter.validateResponse({ status: 'failed', outputs: [] }, '第 1 步'));
  check('C1g failed 不带 errorCode ⇒ 抛（台账要可判）', badResponse.includes('errorCode'), badResponse);
  const okResponse = charter.validateResponse({ status: 'ok', outputs: ['a.json'] }, '第 1 步');
  check('C1h 合法响应逐字保留', same(okResponse, { status: 'ok', outputs: ['a.json'] }), okResponse);
}

/* ── C2 成功序列 ────────────────────────────────────────────────────────── */

const RUN_OK = 'run-ok';
{
  scripts.clear();
  const scheduler = freshScheduler([charterOf('charter.ok', RUN_OK, [
    stepOf('s1', 'probe.ok', { action: 'block' }),
    stepOf('s2', 'probe.ok', { action: 'block' }),
    stepOf('s3', 'probe.ok', { action: 'block' }),
  ])]);
  const outcome = await scheduler.start(RUN_OK, 'charter.ok', { who: 'check' });
  check('C2a 三步全 ok ⇒ status=completed', outcome.status === 'completed', outcome);
  check('C2b executed=[s1,s2,s3]（顺序）', same(outcome.executed, ['s1', 's2', 's3']), outcome.executed);
  check('C2c 台账三行全 ok', same(statusesOf(RUN_OK), ['s1:ok', 's2:ok', 's3:ok']), statusesOf(RUN_OK));
  const state = readStateOf(RUN_OK);
  check('C2d state.json 指到跑完（currentStepId=null，index=3）',
    state.status === 'completed' && state.currentStepId === null && state.currentStepIndex === 3, state);
  const lines = readLinesOf(RUN_OK);
  check('C2e 台账行带 at/runId/stepId/attempt/outputs',
    lines.every((line) => Number.isInteger(line.at) && line.runId === RUN_OK && line.stepId !== '' && line.attempt >= 1 && line.outputs.length === 1), lines[0]);
  const envelope = charter.readCharterOutput(outputPathOf(RUN_OK, 's1'), charter.NODE_IO);
  check('C2f 产出带封套（schema/version/runId/stepId/at/prev/body）',
    envelope !== null && envelope.runId === RUN_OK && envelope.stepId === 's1' && envelope.prev === null
      && envelope.schema === charter.CHARTER_OUTPUT_SCHEMA && envelope.version === charter.CHARTER_OUTPUT_VERSION, envelope);
  check('C2g 产出文件路径＝章程声明的 outputs', fs.existsSync(outputPathOf(RUN_OK, 's1')), outputPathOf(RUN_OK, 's1'));
}

/* ── C3 retry 后成功（可复盘）／C4 silent-retry 静默 ─────────────────────── */

const RUN_RETRY = 'run-retry';
{
  scripts.clear();
  scripts.set('probe.flaky', (_request, nth) => (nth < 3 ? 'failed' : 'ok'));
  const scheduler = freshScheduler([charterOf('charter.retry', RUN_RETRY, [
    stepOf('f1', 'probe.flaky', { action: 'retry', maxAttempts: 3, backoffMs: 1 }),
    stepOf('f2', 'probe.ok', { action: 'block' }),
  ])]);
  const outcome = await scheduler.start(RUN_RETRY, 'charter.retry');
  check('C3a retry 三次后成功 ⇒ completed', outcome.status === 'completed', outcome);
  check('C3b 台账 retry,retry,ok（每次失败都记）',
    same(statusesOf(RUN_RETRY), ['f1:retry', 'f1:retry', 'f1:ok', 'f2:ok']), statusesOf(RUN_RETRY));
  check('C3c 失败码进台账（boom-1/boom-2）',
    same(readLinesOf(RUN_RETRY).filter((line) => line.status === 'retry').map((line) => line.errorCode), ['boom-1', 'boom-2']),
    readLinesOf(RUN_RETRY).map((line) => line.errorCode));
  check('C3d attempts=4（3 次 f1 ＋ 1 次 f2）', outcome.attempts === 4, outcome.attempts);
}

const RUN_SILENT = 'run-silent';
{
  scripts.clear();
  scripts.set('probe.flaky', (_request, nth) => (nth < 3 ? 'failed' : 'ok'));
  const scheduler = freshScheduler([charterOf('charter.silent', RUN_SILENT, [
    stepOf('q1', 'probe.flaky', { action: 'silent-retry', maxAttempts: 3 }),
  ])]);
  const outcome = await scheduler.start(RUN_SILENT, 'charter.silent');
  check('C4a silent-retry 成功 ⇒ completed', outcome.status === 'completed', outcome);
  check('C4b 中间失败不记行（只有一行 ok）', same(statusesOf(RUN_SILENT), ['q1:ok']), statusesOf(RUN_SILENT));
  check('C4c 发了 3 次请求（静默重试真重试了）', outcome.attempts === 3, outcome.attempts);
}

/* ── C5 retry 用尽 / C6 block 都停下 ────────────────────────────────────── */

const RUN_EXHAUST = 'run-exhaust';
{
  scripts.clear();
  scripts.set('probe.fail', () => 'failed');
  const scheduler = freshScheduler([charterOf('charter.exhaust', RUN_EXHAUST, [
    stepOf('e1', 'probe.fail', { action: 'retry', maxAttempts: 2 }),
    stepOf('e2', 'probe.ok', { action: 'block' }),
  ])]);
  const before = requestCount;
  const outcome = await scheduler.start(RUN_EXHAUST, 'charter.exhaust');
  check('C5a retry 用尽 ⇒ 停下（blocked）', outcome.status === 'blocked', outcome);
  check('C5b stoppedAtStepId=e1、错误码=boom-2', outcome.stoppedAtStepId === 'e1' && outcome.errorCode === 'boom-2', outcome);
  check('C5c 台账 e1:retry,e1:failed（不给 ok）', same(statusesOf(RUN_EXHAUST), ['e1:retry', 'e1:failed']), statusesOf(RUN_EXHAUST));
  check('C5d 后续步骤一发请求都不发（只 2 次）', requestCount - before === 2, requestCount - before);
  check('C5e state 停在 e1', readStateOf(RUN_EXHAUST).status === 'blocked' && readStateOf(RUN_EXHAUST).currentStepId === 'e1');
}

const RUN_BLOCK = 'run-block';
{
  scripts.clear();
  scripts.set('probe.block', () => 'failed');
  const scheduler = freshScheduler([charterOf('charter.block', RUN_BLOCK, [
    stepOf('b1', 'probe.block', { action: 'block' }),
    stepOf('b2', 'probe.ok', { action: 'block' }),
  ])]);
  const outcome = await scheduler.start(RUN_BLOCK, 'charter.block');
  check('C6a block ⇒ blocked，台账 b1:failed', outcome.status === 'blocked' && same(statusesOf(RUN_BLOCK), ['b1:failed']), {
    status: outcome.status, lines: statusesOf(RUN_BLOCK),
  });
  check('C6b block 只发一次请求（不重试）', outcome.attempts === 1, outcome.attempts);
}

/* ── C7 skip-batch：这一批跳过，下一批续上 ───────────────────────────────── */

const RUN_SKIP = 'run-skip';
{
  scripts.clear();
  scripts.set('probe.skip', (_request, nth) => (nth === 1 ? 'failed' : 'ok'));
  const scheduler = freshScheduler([charterOf('charter.skip', RUN_SKIP, [
    stepOf('k1', 'probe.skip', { action: 'skip-batch' }),
    stepOf('k2', 'probe.ok', { action: 'block' }),
  ])]);
  const first = await scheduler.start(RUN_SKIP, 'charter.skip');
  check('C7a skip-batch ⇒ 停在 k1（skipped-batch）', first.status === 'skipped-batch' && first.stoppedAtStepId === 'k1', first);
  check('C7b 台账 k1:skipped，k2 一行都没有', same(statusesOf(RUN_SKIP), ['k1:skipped']), statusesOf(RUN_SKIP));
  const second = await scheduler.run(RUN_SKIP);
  check('C7c 下一批再 run ⇒ 续上并跑完', second.status === 'completed' && same(second.executed, ['k1', 'k2']), second);
  check('C7d 台账 k1:skipped,k1:ok,k2:ok', same(statusesOf(RUN_SKIP), ['k1:skipped', 'k1:ok', 'k2:ok']), statusesOf(RUN_SKIP));
}

/* ── C8 模拟断电：产出已写、追台账那一笔硬失败 ⇒ 重启续跑，产出不重写 ────── */

const RUN_CRASH = 'run-crash';
{
  scripts.clear();
  // 断在「s2 的 ok 行追加」：产出文件已经写好，台账还没记。
  let appended = 0;
  const crashIo = {
    ...charter.NODE_IO,
    appendFileSync: (file, text) => {
      appended += 1;
      if (appended === 2) throw new Error('simulated power loss');
      charter.NODE_IO.appendFileSync(file, text);
    },
  };
  const crashing = charter.createCharterScheduler({ registry: makeRegistry(), runsDir: RUNS, io: crashIo });
  crashing.registerCharter(charterOf('charter.crash', RUN_CRASH, [
    stepOf('r1', 'probe.ok', { action: 'block' }),
    stepOf('r2', 'probe.ok', { action: 'block' }),
    stepOf('r3', 'probe.ok', { action: 'block' }),
  ]));
  const crashed = await throwsAsyncOf(() => crashing.start(RUN_CRASH, 'charter.crash'));
  check('C8a 模拟断电 ⇒ 抛（不假装成功）', crashed.includes('simulated power loss'), crashed);
  check('C8b 断电后台账只有 r1:ok', same(statusesOf(RUN_CRASH), ['r1:ok']), statusesOf(RUN_CRASH));
  check('C8c 但 s2 的产出已在盘上（写文件先于台账）', fs.existsSync(outputPathOf(RUN_CRASH, 'r2')), outputPathOf(RUN_CRASH, 'r2'));
  check('C8d state.json 停在 r2（running）', readStateOf(RUN_CRASH).currentStepId === 'r2', readStateOf(RUN_CRASH));

  const r2Before = fs.readFileSync(outputPathOf(RUN_CRASH, 'r2'), 'utf8');
  const restarted = charter.createCharterScheduler({ registry: makeRegistry(), runsDir: RUNS });
  restarted.registerCharter(charterOf('charter.crash', RUN_CRASH, [
    stepOf('r1', 'probe.ok', { action: 'block' }),
    stepOf('r2', 'probe.ok', { action: 'block' }),
    stepOf('r3', 'probe.ok', { action: 'block' }),
  ]));
  const resumed = await restarted.run(RUN_CRASH);
  check('C8e 重启从最后成功步的下一步续跑 ⇒ completed', resumed.status === 'completed' && same(resumed.executed, ['r2', 'r3']), resumed);
  check('C8f 续跑读数是 resumed=true', resumed.resumed === true, resumed.resumed);
  check('C8g 台账 r1:ok,r2:ok,r3:ok（不丢不重）', same(statusesOf(RUN_CRASH), ['r1:ok', 'r2:ok', 'r3:ok']), statusesOf(RUN_CRASH));
  check('C8h 幂等：r2 的产出逐字未变', fs.readFileSync(outputPathOf(RUN_CRASH, 'r2'), 'utf8') === r2Before, 'r2 产出被重写');
  check('C8i 幂等：r2 只写过一次（不重复写）', writesOf(RUN_CRASH, 'r2') === 1, writesOf(RUN_CRASH, 'r2'));
  check('C8j r1 没被重发（续跑不回头跑）', writesOf(RUN_CRASH, 'r1') === 1, writesOf(RUN_CRASH, 'r1'));
}

/* ── C9 幂等重跑：completed 的 run 再 run ⇒ 不发请求 ────────────────────── */

{
  const before = requestCount;
  const file = outputPathOf(RUN_OK, 's1');
  const textBefore = fs.readFileSync(file, 'utf8');
  const sameRun = await (async () => {
    const scheduler = charter.createCharterScheduler({ registry: makeRegistry(), runsDir: RUNS });
    scheduler.registerCharter(charterOf('charter.ok', RUN_OK, [
      stepOf('s1', 'probe.ok', { action: 'block' }),
      stepOf('s2', 'probe.ok', { action: 'block' }),
      stepOf('s3', 'probe.ok', { action: 'block' }),
    ]));
    return scheduler.run(RUN_OK);
  })();
  check('C9a completed 的 run 再 run ⇒ executed=[]', same(sameRun.executed, []) && sameRun.status === 'completed', sameRun);
  check('C9b 一发请求都不发', requestCount === before, requestCount - before);
  check('C9c 产出逐字未变', fs.readFileSync(file, 'utf8') === textBefore, 's1 产出被重写');
  check('C9d 台账不因重跑多行', statusesOf(RUN_OK).length === 3, statusesOf(RUN_OK).length);
  check('C9e state.json 仍是 completed（重跑不改结论）', readStateOf(RUN_OK).status === 'completed', readStateOf(RUN_OK).status);
}

/* ── C10 未知 capability／章程／run 一律点名拒绝 ─────────────────────────── */

{
  const registry = makeRegistry();
  const scheduler = charter.createCharterScheduler({ registry, runsDir: RUNS });
  const unknownCapability = throwsOf(() => scheduler.registerCharter({
    id: 'charter.ghost', version: 1,
    steps: [{ id: 'g1', capability: 'memory.nope', onError: { action: 'block' } }],
  }));
  check('C10a 未知 capability ⇒ 加载时抛并点名能力',
    unknownCapability.includes("'memory.nope'") && unknownCapability.includes('未知能力') && unknownCapability.includes('charter.ghost'),
    unknownCapability);
  const unknownCharter = await throwsAsyncOf(() => scheduler.start('run-ghost', 'charter.unknown'));
  check('C10b 未加载的章程 ⇒ 抛并点名', unknownCharter.includes('charter.unknown'), unknownCharter);
  const noLedger = await throwsAsyncOf(() => scheduler.run('run-never-started'));
  check('C10c 没有台账的 run ⇒ 抛（不猜状态）', noLedger.includes('没有台账'), noLedger);
  const duplicateCap = throwsOf(() => registry.register('probe.ok', async () => ({ status: 'ok', outputs: [] })));
  check('C10d 能力重名 ⇒ 抛（不静默覆盖）', duplicateCap.includes('已注册'), duplicateCap);
  const missingHandler = throwsOf(() => registry.handlerOf('memory.nope'));
  check('C10e 取不到的能力 ⇒ 抛并点名', missingHandler.includes("'memory.nope'"), missingHandler);
  const traversal = throwsOf(() => charter.runDirOf(RUNS, '../escape'));
  check('C10f runId 穿越路径 ⇒ 拒', traversal.includes('不能当台账目录名'), traversal);
}

/* ── C11 原子写 ─────────────────────────────────────────────────────────── */

{
  const target = path.join(OUT, 'atomic', 'a.json');
  const written = charter.writeJsonFileAtomic(target, { hello: '世界' }, charter.NODE_IO);
  const back = fs.readFileSync(target, 'utf8');
  check('C11a 原子写：回读逐字相同', written.verified === true && back === `${JSON.stringify({ hello: '世界' }, null, 2)}\n`, back);
  check('C11b 不留 .tmp', !fs.existsSync(`${target}.tmp`), `${target}.tmp 还在`);
  check('C11c 目录 fsync 尽量做了（读数不撒谎）', typeof written.dirSync === 'boolean', written);

  const textFile = path.join(OUT, 'atomic', 'b.txt');
  const textWrite = charter.writeTextAtomic(textFile, '第一行\n第二行\n', charter.NODE_IO);
  check('C11d 纯文本原子写＋回读', textWrite.verified && fs.readFileSync(textFile, 'utf8') === '第一行\n第二行\n', textWrite);

  // rename 必抛 ⇒ 目标文件保持原样、.tmp 被清掉。
  const guarded = path.join(OUT, 'atomic', 'c.json');
  charter.writeJsonFileAtomic(guarded, { keep: true }, charter.NODE_IO);
  const before = fs.readFileSync(guarded, 'utf8');
  const brokenIo = { ...charter.NODE_IO, renameSync: () => { throw new Error('模拟 rename 失败'); } };
  const atomicError = throwsOf(() => charter.writeJsonFileAtomic(guarded, { keep: false }, brokenIo));
  check('C11e 原子写中途失败 ⇒ 抛', atomicError.includes('原子写失败'), atomicError);
  check('C11f 目标文件保持原样', fs.readFileSync(guarded, 'utf8') === before, '目标文件被改');
  check('C11g 不留 .tmp（失败清理）', !fs.existsSync(`${guarded}.tmp`), `${guarded}.tmp 还在`);

  const parseError = throwsOf(() => charter.parseCharterOutput({ schema: 'x' }, 'bad.json'));
  check('C11h 产出封套 schema 不对 ⇒ 抛并点名文件', parseError.includes('bad.json') && parseError.includes('schema'), parseError);
  check('C11i isCharterOutputOf：runId 不同 ⇒ false（幂等判据不放水）',
    charter.isCharterOutputOf(charter.charterOutputOf('run-a', 's1', 1, null, {}), { runId: 'run-b', stepId: 's1' }) === false, 'runId 不同却为 true');
}

/* ── C12 台账坏件/版本闸 ────────────────────────────────────────────────── */

{
  const dir = path.join(OUT, 'badledger');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'state.json'), `${JSON.stringify({ stateVersion: 99, runId: 'r', charterId: 'c' })}\n`, 'utf8');
  const badState = throwsOf(() => charter.readRunState(dir, charter.NODE_IO));
  check('C12a state.json 版本不对 ⇒ 抛并点名文件', badState.includes('stateVersion') && badState.includes('state.json'), badState);
  fs.writeFileSync(path.join(dir, 'steps.jsonl'), '{not json}\n', 'utf8');
  const badLines = throwsOf(() => charter.readStepLines(dir, charter.NODE_IO));
  check('C12b steps.jsonl 坏行 ⇒ 抛并点行号（不静默跳过）', badLines.includes('第 1 行'), badLines);
  fs.writeFileSync(path.join(dir, 'steps.jsonl'), `${JSON.stringify({ lineVersion: 99 })}\n`, 'utf8');
  const badLineVersion = throwsOf(() => charter.readStepLines(dir, charter.NODE_IO));
  check('C12c 台账行版本不对 ⇒ 抛', badLineVersion.includes('lineVersion'), badLineVersion);
}

/* ── C13 readings 落盘 ＋ 逐字读回 ──────────────────────────────────────── */

{
  const readingsFile = path.join(OUT, 'readings.json');
  const readings = {
    task: 'b0-contract',
    charterContractVersion: charter.CHARTER_CONTRACT_VERSION,
    supportedCharterVersions: [...charter.SUPPORTED_CHARTER_VERSIONS],
    runsDir: path.relative(ROOT, RUNS).replace(/\\/gu, '/'),
    checks: checks.map((entry) => entry.name),
    results: checks,
    pass,
    fail,
    runs: {
      ok: statusesOf(RUN_OK),
      retry: statusesOf(RUN_RETRY),
      silent: statusesOf(RUN_SILENT),
      exhausted: statusesOf(RUN_EXHAUST),
      block: statusesOf(RUN_BLOCK),
      skip: statusesOf(RUN_SKIP),
      crash: statusesOf(RUN_CRASH),
    },
    writeCounts: Object.fromEntries([...writeCount.entries()].filter(([key]) => key.startsWith('write:')).sort()),
  };
  fs.writeFileSync(readingsFile, `${JSON.stringify(readings, null, 2)}\n`, 'utf8');
  const back = fs.readFileSync(readingsFile, 'utf8');
  check('C13a readings.json 落盘且逐字读回', back === `${JSON.stringify(readings, null, 2)}\n`, back.length);
  check('C13b readings.json 有判据明细（≥ 20 条）', readings.results.length >= 20, readings.results.length);
  check('C13c readings.json 记下每本 run 的台账状态', Object.keys(readings.runs).length === 7, Object.keys(readings.runs));
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-contract：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
