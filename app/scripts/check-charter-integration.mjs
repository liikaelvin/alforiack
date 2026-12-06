#!/usr/bin/env node
/**
 * app/scripts/check-charter-integration.mjs —— 〔B4〕**常驻调度器启动/停服 ＋ legacy 闸 ＋ 换件/断电判据** 自检
 *
 * 判据（任一 FAIL ⇒ exit 1），对应 `docs/plan-memory-v2-mainline.md` §二／§三／§四／§七／§十 B4：
 * - I1 **启动读数**：`createCharterRuntime` 建起来、`start()` 之后 `running=true`、泵不空转、能力表 10 个、
 *      章程 5 本（write／tidy／expectation／belief／maintain；B5b 拆链后的口径）；
 * - I2 **enqueue 只排队（但台账先落）**：没 `start()` 时入队一件写链活 ⇒ 队列 +1、**数据件一份都没写**
 *      （记录／块／索引），但〔B5c．N-1〕入队即写 run 台账（`runs/<runId>/state.json` 为 `running`、
 *      一行步骤都没有）；`start()` 后才真跑；
 * - I3 **停服**：在飞那一拍收尾（`stop()` 等到它回信号）、**队列不丢**（剩下的留在队里）、再 `start()` 接着跑完；
 * - I4 **断电续跑**：台账追加在第二行处硬失败 ⇒ 台账停在 `state.status='running'`；
 *      换一个 runtime（同一 `runsDir`、正常 io）`start()` ⇒ 从台账 **`params.job`** 把同一件活捞回来续跑，
 *      只补跑没跑完的两步（不重跑第一步、记录不重复追加）；
 * - I5 **换件**：`registerCapability` 挂一个新能力 ＋ 一件 `kind:'custom'` 的新章程 ⇒ 跑成；
 *      runtime 源码里**没有**这个新能力的名字（没有为它加分支）、`core/charter/**` 一行没改（哈希入读数）；
 * - I6 **legacy 硬闸**：`memoryRuntimeGateOf` 只出 `'legacy'`／`'charter'` 两种；
 *      `MEMORY_RUNTIME=v2|charter` 与 `MEMORY_RUNTIME_LEGACY=1` **同时开 ⇒ 抛**（点名两个变量，禁止双跑）；
 *      `residentCharterRuntime` 只许装一个（装第二个 ⇒ 抛）；没装时 `enqueueCharterSignal` ⇒ 抛（不偷偷退回直跑）；
 * - I7 **入口只做信号翻译**：`ui-api.ts` 里常驻 runtime 在时只 `enqueueCharterSignal`（不 await 跑完、不写数据件），
 *      runtime 不在时才走 B1 的 `runMemoryWriteCharter` 直跑；运行核：信号入队后数据件零写入、台账只落「待跑」那一份，
 *      `start()` 后才真跑；
 * - I8 **serve.ts 接线**：charter 模式才建 runtime（`memoryRuntimeGate.mode === 'charter'`）、`install` ＋ `start`、
 *      SIGINT／SIGTERM 上走〔B5c．N-5〕停服兜底 `stopCharterRuntimeWithin(runtime, timeoutMs)`（带等待上限）；
 *      legacy 分支不建对象（`legacy` 下 stdout 与改前逐字相同）；
 * - I9 `_tmp/charter-integration/readings.json` 落盘且逐字读回。
 *
 * ## 怎么跑（不依赖 `app/dist`、不 emit）
 * 就地转译要测的 `.ts` 到 `_tmp/charter-integration/build/`（`typescript.transpileModule`，按相对 import 递归），
 * 再 `import()`。第三方包（`flexsearch`，经 `core/memory/token-index.ts` 进来）靠 build 目录里的
 * `node_modules` 目录联接解析到 `app/node_modules`。
 * 用法：`node app/scripts/check-charter-integration.mjs`
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readUiApiSource } from './ui-api-source.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'charter-integration');
const BUILD = path.join(OUT, 'build');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.writeFileSync(path.join(BUILD, 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}\n`, 'utf8');
// 第三方包（flexsearch）解析：build 目录里放一个指向 app/node_modules 的目录联接（Windows 用 junction）。
fs.symlinkSync(path.join(ROOT, 'app', 'node_modules'), path.join(BUILD, 'node_modules'), 'junction');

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
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const readText = (file) => fs.readFileSync(file, 'utf8');
const rel = (file) => path.relative(ROOT, file).replace(/\\/gu, '/');

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-charter-integration] 找不到 ${fromFile} 里 import 的 ${spec}`);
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
    throw new Error(`[check-charter-integration] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

for (const entry of ['core/charter/index.ts', 'adapters/charter-runtime.ts']) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const charterCore = await load('core/charter/index.js');
const runtimeMod = await load('adapters/charter-runtime.js');

/* ── 夹具 ──────────────────────────────────────────────────────────────── */

const T1 = Math.floor(new Date(2026, 11, 1, 9, 5, 0).getTime() / 1000); // 2026-12-01 09:05（上午）
const DAY_KEY = '2026-12-01';
const LINES1 = ['用户：我回来了', '角色[分析]：他好像在生气', '角色：你回来了。'];
const PARAMS_FILE = path.join(ROOT, 'app', 'data', 'belief-params.json');

/** 一份夹具落点（每个场景各自一份，不互相踩）。 */
function fixtureOf(name) {
  const dir = path.join(OUT, name);
  const files = {
    dir,
    runsDir: path.join(dir, 'runs'),
    recordsDir: path.join(dir, 'records'),
    storeFile: path.join(dir, 'topic-store.json'),
    indexFile: path.join(dir, 'memory-index.json'),
    chainFile: path.join(dir, 'expectation-chains.json'),
  };
  fs.mkdirSync(files.recordsDir, { recursive: true });
  fs.mkdirSync(files.runsDir, { recursive: true });
  return files;
}

const recordFileOf = (fixture) => path.join(fixture.recordsDir, `${DAY_KEY}.md`);
const recordLineCountOf = (fixture) => {
  const file = recordFileOf(fixture);
  return fs.existsSync(file) ? readText(file).split('\n').filter((line) => line.trim() !== '').length : 0;
};
const stepLinesOf = (fixture, runId) => charterCore.readStepLines(
  charterCore.runDirOf(fixture.runsDir, runId), charterCore.NODE_IO,
).map((line) => `${line.stepId}:${line.status}`);

/* ── I1 启动读数 ───────────────────────────────────────────────────────── */

const boot = fixtureOf('boot');
let bootRuntime = null;
{
  bootRuntime = runtimeMod.createCharterRuntime({ runsDir: boot.runsDir });
  const before = bootRuntime.statusOf();
  check('I1a 建起来还没 start：running=false、pumping=false、队列空、没有捞回任何 run',
    before.running === false && before.pumping === false && before.queued === 0
      && before.resumed.length === 0 && before.resumeSkipped.length === 0, before);
  check('I1b 台账落点＝注入的 runsDir（不偷写产品 app/runtime）',
    before.runsDir === boot.runsDir, before.runsDir);
  const started = await bootRuntime.start();
  check('I1c start() 之后 running=true（起泵），空队列时泵不空转（pumping=false）',
    started.running === true && started.pumping === false, { running: started.running, pumping: started.pumping });
  check('I1d 能力表常驻 10 个、认 5 本内建章程（write／tidy／expectation／belief／maintain）',
    started.capabilities.length === 10 && started.charters.length === 5
      && same([...started.charters].sort(), [
        'charter.daypart-tidy', 'charter.memory-belief', 'charter.memory-expectation',
        'charter.memory-maintain', 'charter.memory-write',
      ]),
    { capabilities: started.capabilities, charters: started.charters });
  check('I1e 空台账目录 ⇒ start 不捞任何 run（读数点名 0 件）',
    started.resumed.length === 0 && started.resumeSkipped.length === 0, started.resumed);
}

/* ── I2 enqueue 只排队（未 start 不跑、盘上零写入）─────────────────────── */

const lazy = fixtureOf('lazy');
let lazyRuntime = null;
{
  lazyRuntime = runtimeMod.createCharterRuntime({ runsDir: lazy.runsDir });
  const queued = lazyRuntime.enqueue({
    kind: 'memory-write', runId: 'run-lazy-1', atEpochSeconds: T1, recordLines: LINES1,
    recordsDir: lazy.recordsDir, storeFile: lazy.storeFile, indexFile: lazy.indexFile,
  });
  check('I2a 未 start 时 enqueue 只排队（accepted、位次 0、不跑）',
    queued.accepted === true && queued.position === 0 && lazyRuntime.statusOf().queued === 1
      && lazyRuntime.statusOf().pumping === false, lazyRuntime.statusOf());
  // 〔B5c．N-1〕入队即写 run 台账：`state.json` 为 `running`、`params.job` 存着这件活本身；步骤一行都还没有。
  const lazyRunDir = path.join(lazy.runsDir, 'run-lazy-1');
  const lazyState = fs.existsSync(path.join(lazyRunDir, 'state.json'))
    ? charterCore.readRunState(lazyRunDir, charterCore.NODE_IO)
    : null;
  const lazySteps = fs.existsSync(path.join(lazyRunDir, 'steps.jsonl'))
    ? readText(path.join(lazyRunDir, 'steps.jsonl')).split('\n').filter((line) => line.trim() !== '').length
    : 0;
  check('I2b 入队即写 run 台账（N-1：`state.json` running ＋ params.job），但**数据件一件没落**（记录／块／索引都不在）',
    !fs.existsSync(recordFileOf(lazy)) && !fs.existsSync(lazy.storeFile) && !fs.existsSync(lazy.indexFile)
      && lazyState !== null && lazyState.status === 'running'
      && lazyState.params?.job?.runId === 'run-lazy-1' && lazySteps === 0
      && same(fs.readdirSync(lazy.runsDir), ['run-lazy-1']),
    {
      records: fs.existsSync(recordFileOf(lazy)),
      store: fs.existsSync(lazy.storeFile),
      index: fs.existsSync(lazy.indexFile),
      runs: fs.readdirSync(lazy.runsDir),
      state: lazyState === null ? null : { status: lazyState.status, currentStepId: lazyState.currentStepId },
      steps: lazySteps,
    });
  await lazyRuntime.start();
  const lazyOutcomes = await lazyRuntime.whenIdle();
  check('I2c 起了泵才真写：写链那一件跑成 completed（三步都过）',
    lazyOutcomes.length === 1 && lazyOutcomes[0].runId === 'run-lazy-1'
      && lazyOutcomes[0].status === 'completed'
      && same(lazyOutcomes[0].executed, ['record.append', 'block.pack', 'index.chain']),
    lazyOutcomes.map((outcome) => ({ runId: outcome.runId, status: outcome.status, executed: outcome.executed })));
  check('I2d 盘上确实落了：记录 3 行、块 1 块、索引 3 条',
    recordLineCountOf(lazy) === 3
      && ((JSON.parse(readText(lazy.storeFile)).blocks ?? []).length === 1)
      && ((JSON.parse(readText(lazy.indexFile)).entries ?? []).length === 3),
    { records: recordLineCountOf(lazy) });
  await lazyRuntime.stop();
}

/* ── I3 停服：在飞收尾、队列不丢、再 start 接着跑 ───────────────────────── */

const stopCase = fixtureOf('stop');
let stopRuntime = null;
const gateState = { release: null, used: false };
let stopReading = null;
{
  stopRuntime = runtimeMod.createCharterRuntime({ runsDir: stopCase.runsDir });
  // 只有**第一件**挂在门上（用来造「在飞那一拍」）；后面的件直接回 ok（不另造第二个门）。
  stopRuntime.registerCapability('demo.gate', async () => {
    if (gateState.used) return { status: 'ok', outputs: [] };
    gateState.used = true;
    await new Promise((resolve) => { gateState.release = resolve; });
    return { status: 'ok', outputs: [] };
  });
  await stopRuntime.start();
  check('I3a 换件：新能力挂上后能力表读数＋1（10 → 11）',
    stopRuntime.statusOf().capabilities.length === 11
      && stopRuntime.statusOf().capabilities.includes('demo.gate'),
    stopRuntime.statusOf().capabilities);
  const gateCharter = {
    id: 'charter.demo-gate', version: 1,
    steps: [{ id: 'gate.step', capability: 'demo.gate', params: {}, inputs: [], outputs: [], onError: { action: 'block' } }],
  };
  for (const runId of ['run-gate-1', 'run-gate-2', 'run-gate-3']) {
    stopRuntime.enqueue({ kind: 'custom', runId, charter: gateCharter });
  }
  // 等第一件真的进在飞（泵是异步起的，条件式等一小会儿；不 sleep 猜时长）。
  for (let tick = 0; tick < 200 && stopRuntime.statusOf().inFlight === null; tick += 1) {
    await new Promise((resolve) => { setImmediate(resolve); });
  }
  const stopping = stopRuntime.stop();
  check('I3b stop() 一叫就停收新活（running=false），在飞那一件还挂着（inFlight 非空）',
    stopRuntime.statusOf().running === false && stopRuntime.statusOf().inFlight === 'run-gate-1',
    stopRuntime.statusOf());
  check('I3c 队里剩下两件没被静默丢（queued=2）', stopRuntime.statusOf().queued === 2, stopRuntime.statusOf().queued);
  check('I3d 在飞那一件没被强行掐断（stop 还没返回）', stopRuntime.statusOf().completed === 0, stopRuntime.statusOf().completed);
  if (typeof gateState.release === 'function') gateState.release();
  stopReading = await stopping;
  check('I3e stop() 等在飞那一拍收尾后才返回（completed=1、队列留 2 件）',
    stopReading.running === false && stopReading.completed === 1 && stopReading.queued === 2,
    { completed: stopReading.completed, queued: stopReading.queued, running: stopReading.running });
  await stopRuntime.start();
  const resumedOutcomes = await stopRuntime.whenIdle();
  check('I3f 再 start() 把队里那两件接着跑完（三件全 completed，不是从头造）',
    same(resumedOutcomes.map((outcome) => outcome.runId), ['run-gate-1', 'run-gate-2', 'run-gate-3'])
      && resumedOutcomes.every((outcome) => outcome.status === 'completed'),
    resumedOutcomes.map((outcome) => ({ runId: outcome.runId, status: outcome.status })));
  await stopRuntime.stop();
}

/* ── I4 断电续跑：台账写到一半硬失败 ⇒ 新 runtime 按台账续跑 ─────────────── */

const crash = fixtureOf('crash');
let crashOutcome = null;
let crashState = null;
let resumedOutcome = null;
let resumedSteps = null;
{
  // 「断电」＝台账第 2 行追加时硬失败（第一行 ok 已经落稳，state.json 停在 running 的第二步）。
  let appends = 0;
  const crashingIo = {
    ...charterCore.NODE_IO,
    appendFileSync: (file, text) => {
      appends += 1;
      if (appends === 2) throw new Error('simulated power loss：台账第二行写不进去');
      charterCore.NODE_IO.appendFileSync(file, text);
    },
  };
  const doomed = runtimeMod.createCharterRuntime({ runsDir: crash.runsDir, io: crashingIo });
  await doomed.start();
  doomed.enqueue({
    kind: 'memory-write', runId: 'run-crash-1', atEpochSeconds: T1, recordLines: LINES1,
    recordsDir: crash.recordsDir, storeFile: crash.storeFile, indexFile: crash.indexFile,
  });
  const doomedOutcomes = await doomed.whenIdle();
  crashOutcome = doomedOutcomes[0] ?? null;
  await doomed.stop();
  crashState = charterCore.readRunState(charterCore.runDirOf(crash.runsDir, 'run-crash-1'), charterCore.NODE_IO);
  check('I4a 「断电」现场：runtime 记一条 failed（runtime-error），台账只落了第一行 ok',
    crashOutcome !== null && crashOutcome.status === 'failed'
      && String(crashOutcome.errorCode).startsWith('runtime-error:')
      && same(stepLinesOf(crash, 'run-crash-1'), ['record.append:ok']),
    { outcome: crashOutcome, steps: stepLinesOf(crash, 'run-crash-1') });
  check('I4b 台账 state.json 停在 running（断电不是 completed，也不是 blocked）',
    crashState !== null && crashState.status === 'running' && crashState.currentStepId === 'block.pack',
    crashState === null ? null : { status: crashState.status, currentStepId: crashState.currentStepId });
  check('I4c 台账 params 里存着这件活本身（params.job 带 kind／runId／行文本 ⇒ 重启能把它重新造出来）',
    crashState !== null && crashState.params.job !== undefined
      && crashState.params.job.kind === 'memory-write'
      && crashState.params.job.runId === 'run-crash-1'
      && same(crashState.params.job.recordLines, LINES1),
    crashState === null ? null : crashState.params.job);
  const recordsBefore = recordLineCountOf(crash);

  // 「重启」：同一 runsDir、正常 io、全新 runtime ⇒ start() 扫台账捞回那件没跑完的活。
  const reborn = runtimeMod.createCharterRuntime({ runsDir: crash.runsDir });
  const started = await reborn.start();
  check('I4d 重启 start() 从台账捞回 1 件（读数点名 run-crash-1），没有跳过项',
    same(started.resumed, ['run-crash-1']) && started.resumeSkipped.length === 0,
    { resumed: started.resumed, skipped: started.resumeSkipped });
  const refreshed = await reborn.whenIdle();
  resumedOutcome = refreshed[0] ?? null;
  await reborn.stop();
  resumedSteps = stepLinesOf(crash, 'run-crash-1');
  check('I4e 续跑跑成 completed，且**只补跑没跑完的两步**（不重跑 record.append）',
    resumedOutcome !== null && resumedOutcome.status === 'completed'
      && same(resumedOutcome.executed, ['block.pack', 'index.chain']),
    resumedOutcome === null ? null : { status: resumedOutcome.status, executed: resumedOutcome.executed });
  check('I4f 续跑后端到端台账三行全 ok（第一步没重写、后两步补上）',
    same(resumedSteps, ['record.append:ok', 'block.pack:ok', 'index.chain:ok']), resumedSteps);
  check('I4g 续跑没有重复追加记录（3 行仍是 3 行）',
    recordLineCountOf(crash) === recordsBefore && recordsBefore === 3,
    { before: recordsBefore, after: recordLineCountOf(crash) });
  const finalState = charterCore.readRunState(charterCore.runDirOf(crash.runsDir, 'run-crash-1'), charterCore.NODE_IO);
  check('I4h 续跑后 state.json 指到 completed（currentStepId=null）',
    finalState !== null && finalState.status === 'completed' && finalState.currentStepId === null,
    finalState === null ? null : { status: finalState.status, currentStepId: finalState.currentStepId });
}

/* ── I5 换件：新章程 ＋ 新能力，调度器零改动 ───────────────────────────── */

const swap = fixtureOf('swap');
const runtimeSource = readText(path.join(SRC, 'adapters', 'charter-runtime.ts'));
let swapOutcome = null;
{
  const swapRuntime = runtimeMod.createCharterRuntime({ runsDir: swap.runsDir });
  const echoes = [];
  swapRuntime.registerCapability('demo.echo', async (request) => {
    echoes.push(`${request.stepId}:${String(request.params.tag ?? '')}`);
    return { status: 'ok', outputs: [] };
  });
  await swapRuntime.start();
  const swapCharter = {
    id: 'charter.demo-swap', version: 1,
    steps: [
      { id: 'echo.one', capability: 'demo.echo', params: { tag: 'one' }, inputs: [], outputs: [], onError: { action: 'block' } },
      { id: 'echo.two', capability: 'demo.echo', params: { tag: 'two' }, inputs: [], outputs: [], onError: { action: 'block' } },
    ],
  };
  swapRuntime.enqueue({ kind: 'custom', runId: 'run-swap-1', charter: swapCharter });
  const outcomes = await swapRuntime.whenIdle();
  swapOutcome = outcomes[0] ?? null;
  await swapRuntime.stop();
  check('I5a 新章程（两步）用新能力跑成 completed，两步按写死顺序都过',
    swapOutcome !== null && swapOutcome.status === 'completed'
      && same(swapOutcome.executed, ['echo.one', 'echo.two'])
      && same(echoes, ['echo.one:one', 'echo.two:two']),
    { outcome: swapOutcome, echoes });
  check('I5b 台账照常落盘（换件不绕过台账）：两行 ok ＋ state completed',
    same(stepLinesOf(swap, 'run-swap-1'), ['echo.one:ok', 'echo.two:ok'])
      && charterCore.readRunState(charterCore.runDirOf(swap.runsDir, 'run-swap-1'), charterCore.NODE_IO)?.status === 'completed',
    stepLinesOf(swap, 'run-swap-1'));
  check('I5c runtime 源码里没有为新能力加的专属分支（只认 kind=custom，不认能力名）',
    !runtimeSource.includes('demo.echo') && !runtimeSource.includes('demo.'),
    { hasDemoEcho: runtimeSource.includes('demo.echo') });
  check('I5d 换件走的就是常用调度器（runtime 不自己发请求：源码里没有直接调 handler）',
    runtimeSource.includes('createCharterScheduler(') && !runtimeSource.includes('handlerOf('),
    { scheduler: runtimeSource.includes('createCharterScheduler(') });
  check('I5e 不认识的 kind 仍点名拒收（换件入口没把闸拆了）',
    throwsOf(() => swapRuntime.enqueue({ kind: 'memory-unknown', runId: 'x-1' })).includes('不认识的活的 kind'),
    throwsOf(() => swapRuntime.enqueue({ kind: 'memory-unknown', runId: 'x-1' })));
}

/* ── I6 legacy／charter 二选一硬闸 ─────────────────────────────────────── */

{
  const gateOf = (table) => {
    try {
      return runtimeMod.memoryRuntimeGateOf(table);
    } catch (error) {
      return `THROW: ${error instanceof Error ? error.message : String(error)}`;
    }
  };
  const legacyGate = gateOf({});
  check('I6a 默认（不设 MEMORY_RUNTIME）⇒ legacy',
    typeof legacyGate === 'object' && legacyGate.mode === 'legacy' && legacyGate.flag === null, legacyGate);
  const charterGate = gateOf({ MEMORY_RUNTIME: 'charter' });
  check('I6b MEMORY_RUNTIME=charter ⇒ charter；v2 同义',
    typeof charterGate === 'object' && charterGate.mode === 'charter'
      && gateOf({ MEMORY_RUNTIME: 'v2' }).mode === 'charter', charterGate);
  check('I6c MEMORY_RUNTIME=legacy／1／空 ⇒ legacy（口径与 B1／B2 同一份）',
    gateOf({ MEMORY_RUNTIME: 'legacy' }).mode === 'legacy'
      && gateOf({ MEMORY_RUNTIME: '1' }).mode === 'legacy'
      && gateOf({ MEMORY_RUNTIME: '' }).mode === 'legacy',
    gateOf({ MEMORY_RUNTIME: 'legacy' }));
  const both = gateOf({ MEMORY_RUNTIME: 'charter', MEMORY_RUNTIME_LEGACY: '1' });
  check('I6d **两边同时开 ⇒ 抛**（消息点名两个变量，禁止双跑、不静默选一边）',
    typeof both === 'string' && both.startsWith('THROW:')
      && both.includes('MEMORY_RUNTIME_LEGACY') && both.includes('MEMORY_RUNTIME=charter')
      && both.includes('二选一'), both);
  check('I6e 只开 legacy 开关（MEMORY_RUNTIME 没开）⇒ 仍是 legacy，不抛',
    gateOf({ MEMORY_RUNTIME_LEGACY: '1' }).mode === 'legacy', gateOf({ MEMORY_RUNTIME_LEGACY: '1' }));
  check('I6f 只要模式：legacy 默认、charter 显式；两边同时开照抛',
    runtimeMod.memoryRuntimeModeNow({}) === 'legacy'
      && runtimeMod.memoryRuntimeModeNow({ MEMORY_RUNTIME: 'charter' }) === 'charter'
      && String(throwsOf(() => runtimeMod.memoryRuntimeModeNow({ MEMORY_RUNTIME: 'v2', MEMORY_RUNTIME_LEGACY: '1' }))).includes('二选一'),
    { legacy: runtimeMod.memoryRuntimeModeNow({}) });

  // 常驻句柄：只许一个；没装时信号没有去处（不偷偷退回直跑写盘）。
  const handleRuntime = runtimeMod.createCharterRuntime({ runsDir: swap.runsDir });
  runtimeMod.installCharterRuntime(handleRuntime);
  check('I6g installCharterRuntime 后 residentCharterRuntime() 拿到同一个句柄',
    runtimeMod.residentCharterRuntime() === handleRuntime, '句柄不一致');
  const doubleInstall = throwsOf(() => runtimeMod.installCharterRuntime(runtimeMod.createCharterRuntime({ runsDir: swap.runsDir })));
  check('I6h 已装一个还装第二个 ⇒ 抛（台账单写者，双跑即错）', doubleInstall.includes('拒绝装第二个'), doubleInstall);
  runtimeMod.installCharterRuntime(null);
  check('I6i 卸下后 residentCharterRuntime() 是 null（legacy 形态）', runtimeMod.residentCharterRuntime() === null,
    runtimeMod.residentCharterRuntime());
  const noRuntime = throwsOf(() => runtimeMod.enqueueCharterSignal({
    kind: 'memory-write', atEpochSeconds: T1, recordLines: LINES1,
  }));
  check('I6j 没有常驻 runtime 时投信号 ⇒ 抛并点名（不退回直跑写盘）',
    noRuntime.includes('没有常驻 runtime'), noRuntime);
}

/* ── I7 入口只做信号翻译（静态扫描 ＋ 运行核）───────────────────────────── */

const uiApiSource = readUiApiSource(SRC);
let uiApiScan = null;
{
  const importAt = uiApiSource.indexOf("from './charter-runtime.js'");
  const residentAt = uiApiSource.indexOf('const resident = residentCharterRuntime();');
  const signalAt = uiApiSource.indexOf('enqueueCharterSignal({');
  const directAt = uiApiSource.indexOf('await runMemoryWriteCharter({');
  const legacyAt = uiApiSource.indexOf('const written = appendRecordLines({');
  uiApiScan = { importAt, residentAt, signalAt, directAt, legacyAt };
  check('I7a ui-api 从 charter-runtime 取常驻句柄与信号翻译口（同一处 import）',
    importAt > 0 && uiApiSource.includes('residentCharterRuntime') && uiApiSource.includes('enqueueCharterSignal'),
    uiApiScan);
  check('I7b 常驻 runtime 在时先走信号翻译（resident 判定在 enqueueCharterSignal 之前）',
    residentAt > 0 && signalAt > residentAt, uiApiScan);
  check('I7c 直跑那条路还在、且在常驻分支之后（runtime 不在时＝B1 原样）',
    directAt > signalAt && legacyAt > directAt, uiApiScan);
  check('I7d legacy 记录写的读数字面没被改（`剧本没落上：…`）',
    uiApiSource.includes('const gap = `剧本没落上：${error instanceof Error ? error.message : String(error)}`'), '字面被改');
  check('I7e 信号翻译那条分支不 await 章程跑完（分支里没有 `await enqueueCharterSignal`）',
    !uiApiSource.includes('await enqueueCharterSignal('), '仍在 await');

  // 运行核：信号入队后盘上零写入；start() 起泵后才真落。
  const signalCase = fixtureOf('signal');
  const signalRuntime = runtimeMod.createCharterRuntime({ runsDir: signalCase.runsDir });
  runtimeMod.installCharterRuntime(signalRuntime);
  // 信号里带落点覆盖 ⇒ 自检不碰产品 `app/runtime/**`（产品里 ui-api 不给这几格，就是产品落点）。
  const signal = {
    kind: 'memory-write', atEpochSeconds: T1, recordLines: LINES1,
    recordsDir: signalCase.recordsDir, storeFile: signalCase.storeFile, indexFile: signalCase.indexFile,
  };
  const queued = runtimeMod.enqueueCharterSignal(signal);
  check('I7f 信号翻译出的 runId 由内容算死（同一信号同一 runId；字符集能当台账目录名）',
    queued.runId === runtimeMod.memoryWriteRunIdOf(signal)
      && /^[A-Za-z0-9][A-Za-z0-9._-]*$/u.test(queued.runId),
    { runId: queued.runId, again: runtimeMod.memoryWriteRunIdOf(signal) });
  check('I7g 信号入队后数据件一件没写（记录／块／索引都不在）；台账只落「待跑」那一份（N-1）',
    !fs.existsSync(recordFileOf(signalCase)) && !fs.existsSync(signalCase.storeFile)
      && !fs.existsSync(signalCase.indexFile)
      && same(fs.readdirSync(signalCase.runsDir), [queued.runId])
      && charterCore.readRunState(path.join(signalCase.runsDir, queued.runId), charterCore.NODE_IO)?.status === 'running',
    { runs: fs.readdirSync(signalCase.runsDir), runId: queued.runId });
  await signalRuntime.start();
  const signalOutcomes = await signalRuntime.whenIdle();
  await signalRuntime.stop();
  runtimeMod.installCharterRuntime(null);
  check('I7h start() 之后信号真的被跑成 completed（翻译没丢活）',
    signalOutcomes.length === 1 && signalOutcomes[0].runId === queued.runId
      && signalOutcomes[0].status === 'completed' && recordLineCountOf(signalCase) === 3,
    signalOutcomes.map((outcome) => ({ runId: outcome.runId, status: outcome.status })));
}

/* ── I8 serve.ts 接线：charter 才建、起停挂上、legacy 不建 ──────────────── */

let serveScan = null;
{
  const serveSource = readText(path.join(SRC, 'cli', 'serve.ts'));
  const gateAt = serveSource.indexOf('memoryRuntimeGateOf()');
  const createAt = serveSource.indexOf('createCharterRuntime(');
  const installAt = serveSource.indexOf('installCharterRuntime(memoryRuntime)');
  const startAt = serveSource.indexOf('await memoryRuntime.start()');
  const stopAt = serveSource.indexOf('void stopCharterRuntimeWithin(runtime, shutdownTimeoutMs)');
  const stopTimeoutAt = serveSource.indexOf("envNumber('PRODUCT_SHUTDOWN_TIMEOUT_MS', DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS)");
  const shutdownAt = serveSource.indexOf('const shutdown = (signal: string): void => {');
  const sigintAt = serveSource.indexOf("on('SIGINT'");
  const sigtermAt = serveSource.indexOf("on('SIGTERM'");
  const legacyGuardAt = serveSource.indexOf("memoryRuntimeGate.mode === 'charter'");
  serveScan = {
    gateAt, createAt, installAt, startAt, shutdownAt, stopAt, stopTimeoutAt, sigintAt, sigtermAt, legacyGuardAt,
  };
  check('I8a serve 从 charter-runtime 取起停口（create／install／闸／停服兜底）',
    serveSource.includes("from '../adapters/charter-runtime.js'")
      && serveSource.includes('createCharterRuntime') && serveSource.includes('installCharterRuntime')
      && serveSource.includes('stopCharterRuntimeWithin'), serveScan);
  check('I8b 先过 legacy 硬闸，再建 runtime（gate 在 create 之前）',
    gateAt > 0 && createAt > gateAt, serveScan);
  check('I8c 只有 charter 模式才建（`memoryRuntimeGate.mode === \'charter\'` 在 create 之前）',
    legacyGuardAt > 0 && createAt > legacyGuardAt, serveScan);
  check('I8d 建好就 install ＋ start（起泵／扫台账续跑在起服务前）',
    installAt > createAt && startAt > installAt, serveScan);
  check('I8e 停服：同一条 shutdown 里走 `stopCharterRuntimeWithin(runtime, shutdownTimeoutMs)`（停收新活＋在飞收尾，带等待上限），SIGINT／SIGTERM 都挂到它上',
    shutdownAt > 0 && stopAt > shutdownAt
      && stopTimeoutAt > 0 && stopTimeoutAt < shutdownAt && stopAt > shutdownAt
      && serveSource.includes('stopping = true')
      && serveSource.includes('if (reading.timedOut)')
      && serveSource.includes("on('SIGINT', () => { shutdown('SIGINT'); })")
      && serveSource.includes("on('SIGTERM', () => { shutdown('SIGTERM'); })"),
    serveScan);
  check('I8f legacy 分支不建对象（runtime 为 null 时 start／stop／install 一段都不执行：都在 if 里）',
    serveSource.includes('if (memoryRuntime !== null) {') && serveSource.split('if (memoryRuntime !== null) {').length === 3,
    { blocks: serveSource.split('if (memoryRuntime !== null) {').length - 1 });
}

/* ── I9 readings 落盘 ＋ 逐字读回 ──────────────────────────────────────── */

const readingsFile = path.join(OUT, 'readings.json');
{
  const coreFiles = ['core/charter/scheduler.ts', 'core/charter/contract.ts', 'core/charter/ledger.ts', 'core/charter/atomic.ts'];
  const readings = {
    task: 'b4-boot-integration',
    runsDirs: {
      boot: rel(boot.runsDir),
      lazy: rel(lazy.runsDir),
      stop: rel(stopCase.runsDir),
      crash: rel(crash.runsDir),
      swap: rel(swap.runsDir),
    },
    boot: {
      capabilities: bootRuntime.statusOf().capabilities,
      charters: bootRuntime.statusOf().charters,
      started: bootRuntime.statusOf().running,
    },
    stop: stopReading === null ? null : { completed: stopReading.completed, queued: stopReading.queued, running: stopReading.running },
    crash: {
      stateAfterCrash: crashState === null ? null : { status: crashState.status, currentStepId: crashState.currentStepId },
      outcomeAfterCrash: crashOutcome === null ? null : { status: crashOutcome.status, errorCode: crashOutcome.errorCode },
      resumed: resumedOutcome === null ? null : { status: resumedOutcome.status, executed: resumedOutcome.executed },
      stepsAfterResume: resumedSteps,
      records: recordLineCountOf(crash),
    },
    swap: {
      charterId: 'charter.demo-swap',
      capabilities: ['demo.echo'],
      outcome: swapOutcome === null ? null : { status: swapOutcome.status, executed: swapOutcome.executed },
      schedulerCoreUntouched: Object.fromEntries(coreFiles.map((file) => [file, sha256(readText(path.join(SRC, file)))])),
    },
    gate: {
      legacy: runtimeMod.memoryRuntimeGateOf({}),
      charter: runtimeMod.memoryRuntimeGateOf({ MEMORY_RUNTIME: 'charter' }),
      bothOnError: throwsOf(() => runtimeMod.memoryRuntimeGateOf({ MEMORY_RUNTIME: 'charter', MEMORY_RUNTIME_LEGACY: '1' })),
    },
    uiApiScan,
    serveScan,
    results: checks,
    pass,
    fail,
  };
  const text = `${JSON.stringify(readings, null, 2)}\n`;
  fs.writeFileSync(readingsFile, text, 'utf8');
  check('I9a readings.json 落盘且逐字读回', readText(readingsFile) === text, readText(readingsFile).length);
  check('I9b readings.json 有判据明细（≥ 40 条）', readings.results.length >= 40, readings.results.length);
  check('I9c readings.json 里记下了断电续跑的现场（崩溃后 running、续跑只补两步）',
    readings.crash.stateAfterCrash?.status === 'running'
      && readings.crash.outcomeAfterCrash?.status === 'failed'
      && same(readings.crash.resumed?.executed, ['block.pack', 'index.chain']),
    readings.crash);
  check('I9d readings.json 里记下了硬闸的原文（同时开的那条错误消息）',
    readings.gate.bothOnError.includes('二选一'), readings.gate.bothOnError);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-integration：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
