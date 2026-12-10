#!/usr/bin/env node
/**
 * app/scripts/check-charter-yellows.mjs —— 〔B6〕**B5d 复核 8 条黄项（YEL-1…YEL-8）自检**
 *
 * 判据（任一 FAIL ⇒ exit 1），逐条对应 `_tmp/charter-review3/REVIEW.md` §2 的黄项：
 * - YEL-1 信念只在两条前置都 **completed** 时入队；`blocked/failed/skipped-batch` 不删 remaining、
 *   不跑信念，记进 `status().blockedRounds` ＋ 日志；`remainingOfRoundAtResume` 只把 `completed` 当办成。
 *   负控制：blocked 的期待 ⇒ 信念一次都不跑（无封套／无信念库／无读数行），读数里看得到原因。
 * - YEL-2 崩溃后续跑重建的信念活仍用调用方给的 `beliefStoreFile`／`readingsFile` 等路径
 *   （负控制：封套落点不是产品缺省 `app/runtime/beliefs.json`）。
 * - YEL-3 期待步取不到块（`blockId=null`）不许记成「判过了」：不调模型、`written:false`、`llmCalls:0`，
 *   `gaps` 点名「段内没有块」；负控制：这时链文件一个字节都没写。
 * - YEL-4 `runIds.belief===null` 只是「未到入队时点」的时点语义，不再当自证；读数只看 `queued` 两条 ＋
 *   信念台账没有步骤行 ＋ 没有信念 outcome（并静态查两个旧自检不再拿 null 当证据）。
 * - YEL-5 `expectation-continuation` 的 `gaps` 真填：幂等跳过、同主题接续、id 撞链盐开、缺原文都有原因；
 *   封套 `gaps` 为空＝确实无 gap。
 * - YEL-6 `memory-tidy` 章程 version 1→2、`contract.ts:SUPPORTED_CHARTER_VERSIONS` 加 2；旧 v1 五步台账
 *   续跑不静默 `completed`（不排队、`resumeSkipped` 点名、`blockedRounds` 记 `stale-version`）。
 * - YEL-7 产品路径把事件标签（来源＝块条目的 `tokens`，**不读 peg／索引库**）传进 `judgeContinuationSegment`；
 *   没有标签就如实空并说明；摆敌对索引后材料逐字相同。
 * - YEL-8 `prompts/expectation-continuation.v1.md` 进了 `build-product.mjs` 的 `REQUIRED_PROMPT_FILES`
 *   （只改清单，不跑 build-product）。
 *
 * ## 怎么跑（不依赖 `app/dist`、不 emit）
 * 就地转译要测的 `.ts` 到 `_tmp/charter-yellows/build/`（`typescript.transpileModule`，按相对 import 递归），
 * 再 `import()`；第三方包（`flexsearch`，经 `core/memory/token-index.ts` 进来）靠 build 目录里的
 * `node_modules` 目录联接解析到 `app/node_modules`。
 * 用法：`node app/scripts/check-charter-yellows.mjs`
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'charter-yellows');
const BUILD = path.join(OUT, 'build');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.writeFileSync(path.join(BUILD, 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}\n`, 'utf8');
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
const asyncThrowsOf = async (fn) => {
  try {
    await fn();
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const readText = (file) => fs.readFileSync(file, 'utf8');
const diskOf = (file) => JSON.parse(readText(file));
const exists = (file) => fs.existsSync(file);

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-charter-yellows] 找不到 ${fromFile} 里 import 的 ${spec}`);
}

const done = new Set();
function transpile(file) {
  if (done.has(file)) return;
  done.add(file);
  const source = readText(file);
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
    throw new Error(`[check-charter-yellows] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

for (const entry of [
  'core/charter/index.ts',
  'core/charter/memory-tidy.ts',
  'core/charter/memory-expectation.ts',
  'core/charter/memory-belief.ts',
  'adapters/charter-memory-write-wire.ts',
  'adapters/charter-memory-tidy-wire.ts',
  'adapters/expectation-continuation-wire.ts',
  'adapters/charter-runtime.ts',
  'adapters/belief-wire.ts',
]) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const charterCore = await load('core/charter/index.js');
const tidyCharter = await load('core/charter/memory-tidy.js');
const runtimeModule = await load('adapters/charter-runtime.js');
const writeWire = await load('adapters/charter-memory-write-wire.js');
const wire = await load('adapters/charter-memory-tidy-wire.js');
const continuationWire = await load('adapters/expectation-continuation-wire.js');
const continuationCore = await load('core/memory/expectation-continuation.js');
const chainCore = await load('core/memory/expectation-chain.js');
const beliefWire = await load('adapters/belief-wire.js');

/* ── 夹具：同一逻辑日两段 ＋ 确定性时钟／词元／模型 ───────────────────────── */

const T1 = Math.floor(new Date(2026, 11, 1, 9, 5, 0).getTime() / 1000); // 2026-12-01 09:05（上午）
const T2 = Math.floor(new Date(2026, 11, 1, 15, 10, 0).getTime() / 1000); // 2026-12-01 15:10（下午）
const FIXED_MS = 1_800_000_000_000;
const LINES1 = ['用户：周末回家的事定了吗', '角色：我周末回家一趟', '用户：那你路上小心'];
const DAY_KEY = '2026-12-01';
const SEG1 = `${DAY_KEY}#上午`;
const SEG_MISSING = `${DAY_KEY}#晚上`;
const PARAMS_FILE = path.join(ROOT, 'app', 'data', 'belief-params.json');

// 〔真机暴露的回归〕合并块会原样复制来源块条目 ⇒ 同一 ref 多份；同内容必须去重，不同内容才是两份真相。
const mergedEntry = Object.freeze({ ref: 'raw#2026-12-01#下午#1', at: T2, text: '用户：同一句', tokens: Object.freeze(['同一句']), level: '时段' });
const sameBlocks = Object.freeze([{ entries: [mergedEntry] }, { entries: [{ ...mergedEntry }] }]);
const conflictingBlocks = Object.freeze([{ entries: [mergedEntry] }, { entries: [{ ...mergedEntry, text: '用户：另一句' }] }]);
check('Y10a 合并块同 ref 同内容 ⇒ 去重为一条（不抛「两份真相」）',
  beliefWire.blockEntryIndexOf(sameBlocks).size === 1,
  { size: beliefWire.blockEntryIndexOf(sameBlocks).size });
check('Y10b 合并块同 ref 不同内容 ⇒ 仍抛（内容冲突才是两份真相）',
  throwsOf(() => beliefWire.blockEntryIndexOf(conflictingBlocks)).includes('两份不同内容'),
  throwsOf(() => beliefWire.blockEntryIndexOf(conflictingBlocks)));

/** 确定性词元抽取（夹具用；与 B1／B2 自检同一份取料口）。 */
const tokensOf = (line) => line.text.split(/[，。！？；：、,.!?;:\s]+/u).filter((token) => token.length >= 2).slice(0, 4);

/** 整理者给的桩（主题 → 段内句序号）。 */
const PEGS1 = [
  { peg: '家', topic: '家', entries: [{ segmentId: SEG1, sentences: [1, 2] }] },
  { peg: '路上', topic: '路上', entries: [{ segmentId: SEG1, sentences: [3] }] },
];

/**
 * 夹具模型：
 * - 期待（system 是 `prompts/expectation-continuation.v1.md`，含「阅读理解者」）：
 *   `options.expectationThrows` ⇒ 抛（演「期待端点不吭声」⇒ 章程 retry×2 后 blocked）；
 *   没有开链 ⇒ 给一条新事件（建链）；有开链 ⇒ 不给后续（空判定）；
 * - 信念（system 含「信念汇总」）：`create`／`replace`。
 */
function fakeLlmOf(log, options = {}) {
  return {
    async complete(request) {
      const system = request.system;
      const user = request.messages.map((message) => message.content).join('\n');
      if (system.includes('阅读理解者')) {
        if (log !== null) log.push({ kind: 'expectation', user });
        if (options.expectationThrows === true) throw new Error('夹具：期待模型端点不吭声');
        const chainId = /### 链 ([^\s｜]+)｜/u.exec(user)?.[1] ?? null;
        if (chainId === null) {
          return JSON.stringify({
            chains: [],
            newEvents: [{ event: '角色说周末回家一趟', refs: [`raw#${SEG1}#2`], topic: '周末回家', at: T1 }],
            why: '夹具：冒出一件新事',
          });
        }
        return JSON.stringify({ chains: [], newEvents: [], why: '夹具：没有后续' });
      }
      const peg = /桩：(\S+)/u.exec(user)?.[1] ?? '未知';
      if (log !== null) log.push({ kind: 'belief', peg, user });
      if (system.includes('现在的信念是')) {
        return JSON.stringify({ action: 'replace', text: `夹具信念（替换）：${peg}这件事有了结论`, why: '夹具：替换' });
      }
      return JSON.stringify({ action: 'create', text: `夹具信念：${peg}这件事他放在心上`, why: '夹具' });
    },
  };
}

/** 一份夹具目录（每条夹具线一套，互不污染）。 */
function fixtureOf(name) {
  const base = path.join(OUT, name);
  const fix = {
    base,
    recordsDir: path.join(base, 'records'),
    storeFile: path.join(base, 'topic-store.json'),
    indexFile: path.join(base, 'memory-index.json'),
    chainFile: path.join(base, 'expectation-chains.json'),
    beliefStoreFile: path.join(base, 'beliefs.json'),
    readingsFile: path.join(base, 'readings', 'beliefs.jsonl'),
    runsDir: path.join(base, 'runs'),
  };
  for (const dir of [fix.recordsDir, fix.runsDir]) fs.mkdirSync(dir, { recursive: true });
  return fix;
}

/** 与 B1 同一套写口：跑一轮 `charter.memory-write`（记录 → 块 → 索引链引用）。 */
const writeTurn = (fix, runId, lines, atEpochSeconds, tokensFn = tokensOf) => writeWire.runMemoryWriteCharter({
  runId,
  atEpochSeconds,
  recordLines: lines,
  runsDir: fix.runsDir,
  recordsDir: fix.recordsDir,
  storeFile: fix.storeFile,
  indexFile: fix.indexFile,
  tokensOf: tokensFn,
  now: () => FIXED_MS,
});

/** 一轮三条链的入队入参（走 runtime 的产品形状）。 */
const roundInputOf = (fix, roundId, extra = {}) => ({
  roundId,
  seg: SEG1,
  atEpochSeconds: T1,
  deadlineEpochSeconds: T1 + 120,
  pegs: PEGS1,
  topicStoreFile: fix.storeFile,
  indexFile: fix.indexFile,
  chainFile: fix.chainFile,
  beliefStoreFile: fix.beliefStoreFile,
  paramsFile: PARAMS_FILE,
  readingsFile: fix.readingsFile,
  ...extra,
});

const statusesOf = (fix, runId) => charterCore.readStepLines(
  charterCore.runDirOf(fix.runsDir, runId), charterCore.NODE_IO,
).map((line) => `${line.stepId}:${line.status}`);
const stateOf = (fix, runId) => charterCore.readRunState(charterCore.runDirOf(fix.runsDir, runId), charterCore.NODE_IO);
const envelopeOf = (file) => charterCore.readCharterOutput(file, charterCore.NODE_IO);
const envelopeBodyOf = (file) => {
  const envelope = envelopeOf(file);
  return envelope === null ? null : envelope.body;
};

/* ── YEL-1 信念只在两条前置都 completed 时入队（blocked 不触发，点名）────── */

{
  const fix = fixtureOf('y1-blocked-precondition');
  await writeTurn(fix, 'run-y1w', LINES1, T1);
  const runtime = runtimeModule.createCharterRuntime({
    runsDir: fix.runsDir,
    llm: fakeLlmOf(null, { expectationThrows: true }),
    now: () => FIXED_MS,
  });
  await runtime.start();
  runtime.enqueueTidyRound(roundInputOf(fix, 'tr-y1'));
  const outcomes = await runtime.whenIdle();
  const status = runtime.statusOf();
  await runtime.stop();
  const kinds = outcomes.map((outcome) => outcome.kind);
  const blockedEntry = status.blockedRounds.find((entry) => entry.runId === 'tr-y1-exp');
  const beliefEnvelopeFile = path.join(fix.runsDir, 'tr-y1-bel', 'outputs', 'belief.round.json');
  check('Y1a 期待链 blocked（模型端点不吭声）⇒ 信念一次都不跑：outcomes 只有两条前置、没有 memory-belief',
    outcomes.length === 2 && kinds.includes('memory-tidy') && kinds.includes('memory-expectation')
    && !kinds.includes('memory-belief')
    && outcomes.find((outcome) => outcome.kind === 'memory-expectation').status === 'blocked',
    outcomes.map((outcome) => `${outcome.kind}:${outcome.status}`));
  check('Y1b status().blockedRounds 点名：哪一轮／哪条链／状态／原因（欠账看得见）',
    blockedEntry !== undefined && blockedEntry.roundId === 'tr-y1'
    && blockedEntry.kind === 'memory-expectation' && blockedEntry.status === 'blocked'
    && blockedEntry.reason.includes('没有 completed'),
    status.blockedRounds);
  check('Y1c 负控制：信念真的没跑（无封套、无信念库、无读数行）',
    !exists(beliefEnvelopeFile) && !exists(fix.beliefStoreFile) && !exists(fix.readingsFile),
    { envelope: exists(beliefEnvelopeFile), store: exists(fix.beliefStoreFile), readings: exists(fix.readingsFile) });

  // 续跑：`remainingOfRoundAtResume` 也只把 completed 当办成（blocked 留欠账、信念不排、点名）。
  const reborn = runtimeModule.createCharterRuntime({ runsDir: fix.runsDir, llm: fakeLlmOf(null), now: () => FIXED_MS });
  const started = await reborn.start();
  const outcomes2 = await reborn.whenIdle();
  await reborn.stop();
  const blockedAtResume = started.blockedRounds.filter((entry) => entry.runId === 'tr-y1-exp');
  check('Y1d 续跑：blocked 的期待留欠账 ⇒ 信念不排（resumeSkipped 点名）、blockedRounds 仍能看到原因',
    started.resumeSkipped.includes('tr-y1-bel')
    && blockedAtResume.length === 1 && blockedAtResume[0].status === 'blocked'
    && !outcomes2.some((outcome) => outcome.kind === 'memory-belief'),
    { skipped: started.resumeSkipped, outcomes: outcomes2.map((outcome) => `${outcome.kind}:${outcome.status}`) });

  // 反面对照：把期待台账**改成 completed** 后，信念才会入队并跑完 —— 证明 Y1a–d 不是「信念永远不跑」。
  const expState = stateOf(fix, 'tr-y1-exp');
  charterCore.writeRunState(charterCore.runDirOf(fix.runsDir, 'tr-y1-exp'), {
    ...expState,
    status: 'completed',
    currentStepId: null,
    currentStepIndex: 1,
    lastErrorCode: null,
    updatedAt: FIXED_MS,
  }, charterCore.NODE_IO);
  const flipped = runtimeModule.createCharterRuntime({ runsDir: fix.runsDir, llm: fakeLlmOf(null), now: () => FIXED_MS });
  await flipped.start();
  const outcomes3 = await flipped.whenIdle();
  await flipped.stop();
  check('Y1e 反面对照：期待台账变成 completed 后信念才入队并 completed（不是「信念永远不跑」）',
    outcomes3.some((outcome) => outcome.kind === 'memory-belief' && outcome.status === 'completed'),
    outcomes3.map((outcome) => `${outcome.kind}:${outcome.status}`));

  // 正控制：两条前置都 completed ⇒ 信念入队、三件都完成。
  const goodFix = fixtureOf('y1-two-completed');
  await writeTurn(goodFix, 'run-y1w2', LINES1, T1);
  const good = runtimeModule.createCharterRuntime({ runsDir: goodFix.runsDir, llm: fakeLlmOf(null), now: () => FIXED_MS });
  await good.start();
  good.enqueueTidyRound(roundInputOf(goodFix, 'tr-y1g'));
  const goodOutcomes = await good.whenIdle();
  const goodStatus = good.statusOf();
  await good.stop();
  check('Y1f 正控制：两条前置都 completed ⇒ 信念入队并 completed（三条都完成、blockedRounds 为空）',
    goodOutcomes.length === 3 && goodOutcomes.every((outcome) => outcome.status === 'completed')
    && goodStatus.blockedRounds.length === 0,
    { outcomes: goodOutcomes.map((outcome) => `${outcome.kind}:${outcome.status}`), blocked: goodStatus.blockedRounds });
}

/* ── YEL-2 崩溃后续跑重建的信念活仍用调用方给的路径 ─────────────────────── */

{
  const fix = fixtureOf('y2-crash-belief-ledger');
  await writeTurn(fix, 'run-y2w', LINES1, T1);
  let writes = 0;
  let armed = true;
  const crashIo = { ...charterCore.NODE_IO };
  crashIo.writeFileSync = (file, text) => {
    if (armed && String(file).endsWith('state.json.tmp')) {
      writes += 1;
      if (writes === 3) throw new Error('夹具：断电（第 3 份台账写到一半）');
    }
    return charterCore.NODE_IO.writeFileSync(file, text);
  };
  const dead = runtimeModule.createCharterRuntime({
    runsDir: fix.runsDir,
    llm: fakeLlmOf(null),
    now: () => FIXED_MS,
    io: crashIo,
  });
  const crashError = await asyncThrowsOf(async () => { dead.enqueueTidyRound(roundInputOf(fix, 'tr-y2')); });
  armed = false;
  const belStateBefore = stateOf(fix, 'tr-y2-bel');
  const reborn = runtimeModule.createCharterRuntime({ runsDir: fix.runsDir, llm: fakeLlmOf(null), now: () => FIXED_MS });
  await reborn.start();
  const outcomes = await reborn.whenIdle();
  await reborn.stop();
  const belState = stateOf(fix, 'tr-y2-bel');
  const beliefBody = envelopeBodyOf(path.join(fix.runsDir, 'tr-y2-bel', 'outputs', 'belief.round.json'));
  check('Y2a 断电真的落在信念那份台账上（入队抛错、重启前没有信念 state.json）',
    crashError !== '' && belStateBefore === null, { crashError, belStateBefore });
  check('Y2b 重启后按整轮规格补账：信念补跑并 completed',
    outcomes.some((outcome) => outcome.kind === 'memory-belief' && outcome.status === 'completed')
    && belState !== null && belState.status === 'completed',
    outcomes.map((outcome) => `${outcome.kind}:${outcome.status}`));
  check('Y2c 重建的信念活仍用调用方给的路径（封套 storeFile ＋ 台账 params.job 的 beliefStoreFile／readingsFile）',
    beliefBody !== null && beliefBody.storeFile === fix.beliefStoreFile
    && belState !== null && belState.params.job !== undefined
    && belState.params.job.beliefStoreFile === fix.beliefStoreFile
    && belState.params.job.readingsFile === fix.readingsFile,
    { envelopeStoreFile: beliefBody === null ? null : beliefBody.storeFile, job: belState === null ? null : belState.params.job });
  check('Y2d 负控制：落点不是产品缺省 app/runtime/beliefs.json（否则就是回到 YEL-2 的 bug）',
    beliefBody !== null && beliefBody.storeFile !== 'app/runtime/beliefs.json',
    beliefBody === null ? null : beliefBody.storeFile);
}

/* ── YEL-3 期待步取不到块（blockId=null）不许记成「判过了」─────────────── */

{
  const fix = fixtureOf('y3-empty-segment');
  await writeTurn(fix, 'run-y3w', LINES1, T1);
  const missLog = [];
  const missing = await wire.runMemoryExpectationCharter({
    runId: 'y3-missing-exp',
    seg: SEG_MISSING,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    llm: fakeLlmOf(missLog),
    runsDir: fix.runsDir,
    topicStoreFile: fix.storeFile,
    chainFile: fix.chainFile,
    paramsFile: PARAMS_FILE,
    now: () => FIXED_MS,
  });
  const body = missing.body;
  check('Y3a 段内没有块 ⇒ 不调模型、written:false、llmCalls:0，gaps 点名「段内没有块」',
    body !== null && body.blockId === null && body.written === false && body.llmCalls === 0
    && missLog.length === 0 && body.gaps.some((gap) => gap.includes('段内没有块')),
    body);
  check('Y3b 负控制：不许记成「判过了」——points／continued／created 全空、链文件一个字节都没写',
    body !== null && body.points === 0 && body.continued.length === 0 && body.created.length === 0
    && !exists(fix.chainFile),
    { points: body === null ? null : body.points, chainFile: exists(fix.chainFile) });

  const okLog = [];
  const ok = await wire.runMemoryExpectationCharter({
    runId: 'y3-ok-exp',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    llm: fakeLlmOf(okLog),
    runsDir: fix.runsDir,
    topicStoreFile: fix.storeFile,
    chainFile: fix.chainFile,
    paramsFile: PARAMS_FILE,
    now: () => FIXED_MS,
  });
  check('Y3c 正控制：有块的段照常判（llmCalls:1、written:true、blockId 非空、gaps 没有「段内没有块」）',
    ok.body !== null && ok.body.blockId !== null && ok.body.written === true && ok.body.llmCalls === 1
    && okLog.filter((entry) => entry.kind === 'expectation').length === 1
    && !ok.body.gaps.some((gap) => gap.includes('段内没有块')),
    ok.body);
}

/* ── YEL-4 runIds.belief=null 只当「未到入队时点」，不再当自证 ─────────── */

{
  const fix = fixtureOf('y4-enqueue-reading');
  await writeTurn(fix, 'run-y4w', LINES1, T1);
  const runtime = runtimeModule.createCharterRuntime({ runsDir: fix.runsDir, llm: fakeLlmOf(null), now: () => FIXED_MS });
  await runtime.start();
  const reading = runtime.enqueueTidyRound(roundInputOf(fix, 'tr-y4'));
  const beliefStepsAtEnqueue = statusesOf(fix, 'tr-y4-bel');
  const statusAtEnqueue = runtime.statusOf();
  await runtime.whenIdle();
  await runtime.stop();
  check('Y4a 入队那一刻的实打实读数：queued 只有两条前置、信念台账没有一行步骤、outcomes 里还没有信念',
    reading.accepted === true
    && same(reading.queued, ['tr-y4-peg', 'tr-y4-exp'])
    && beliefStepsAtEnqueue.length === 0
    && statusAtEnqueue.lastOutcomes.every((outcome) => outcome.kind !== 'memory-belief'),
    { queued: reading.queued, beliefSteps: beliefStepsAtEnqueue, beliefFlagAtEnqueue: reading.runIds.belief });

  const runtimeSource = readText(path.join(SRC, 'adapters', 'charter-runtime.ts'));
  const threeChains = readText(path.join(ROOT, 'app', 'scripts', 'check-charter-three-chains.mjs'));
  const e2e = readText(path.join(ROOT, 'app', 'scripts', 'check-charter-expectation-e2e.mjs'));
  const selfProof = /(?:round1|queuedReading)\.runIds\.belief === null/u;
  check('Y4b 负控制：null 的时点语义写进注释，两个旧自检不再拿 `runIds.belief === null` 当证据',
    runtimeSource.includes('还没到信念入队时点')
    && runtimeSource.includes('不是「信念没入队」的自证')
    && !selfProof.test(threeChains)
    && !selfProof.test(e2e),
    {
      nullSemantics: runtimeSource.includes('还没到信念入队时点'),
      threeChainsSelfProof: selfProof.test(threeChains),
      e2eSelfProof: selfProof.test(e2e),
    });
}

/* ── YEL-5 gaps 真填：幂等跳过／接续／盐开／缺原文都有原因 ───────────────── */

{
  const PARAMS = chainCore.chainParamsOf({ daySeconds: 86400, expiryDays: 30 });
  const SEGMENT = {
    seg: 'seg-y5',
    at: 2000,
    entries: [{ ref: 'raw#y5#1', at: 1900, speaker: '用户', text: '原话一' }],
  };
  const LIBRARY = [{ ref: 'raw#y5#1', at: 1900, speaker: '用户', text: '原话一' }];
  const pointOf = (at, event, refs) => ({ at, event, judgedBy: '整理者', entryRefs: refs });
  const chainOf = (topic, points) => chainCore.expectationChainOf({ topic, points }, PARAMS);
  const answerOf = (chains, newEvents = []) => ({ chains, newEvents, why: '夹具' });

  const judged = chainOf('幂等主题', [pointOf(2000, '已判过的一段', ['raw#y5#1'])]);
  const a = continuationCore.applyContinuationAnswerOf({
    answer: answerOf([{ chainId: judged.id, continues: true, closes: false, event: '又判一次', refs: ['raw#y5#1'] }]),
    chains: [judged], segment: SEGMENT, library: LIBRARY, params: PARAMS,
  });
  check('Y5a 幂等跳过有原因：skipped 与 gaps 各一条（gaps 不再恒空）',
    a.skipped.length === 1 && a.continued.length === 0 && a.gaps.some((gap) => gap.includes('幂等跳过')),
    a.gaps);

  const open = chainOf('回家', [pointOf(1000, '第一次回家', ['raw#old#1'])]);
  const b = continuationCore.applyContinuationAnswerOf({
    answer: answerOf([], [{ event: '又回家了', at: 2000, refs: ['raw#y5#1'], topic: '回家' }]),
    chains: [open], segment: SEGMENT, library: LIBRARY, params: PARAMS,
  });
  check('Y5b 新事件撞开链 ⇒ 接上（continued）且 gaps 点名「按同主题后续接上」',
    b.continued.length === 1 && b.created.length === 0
    && b.gaps.some((gap) => gap.includes('按同主题后续接上')),
    b.gaps);

  const closed = chainCore.closeChainOf(chainOf('体检', [pointOf(1000, '第一次体检', ['raw#old#2'])]), 1500, PARAMS);
  const c = continuationCore.applyContinuationAnswerOf({
    answer: answerOf([], [{ event: '又体检', at: 2000, refs: ['raw#y5#1'], topic: '体检' }]),
    chains: [closed], segment: SEGMENT, library: LIBRARY, params: PARAMS,
  });
  check('Y5c id 撞已闭合链 ⇒ 时间盐新开一条链，gaps 点名（不抛、不静默）',
    c.created.length === 1 && c.created[0] !== closed.id
    && c.created[0] === chainCore.chainIdOfTopicAt('体检', 2000)
    && c.gaps.some((gap) => gap.includes('时间盐')),
    { created: c.created, gaps: c.gaps });

  const missingSource = chainOf('缺原文主题', [pointOf(1000, '没原文的段点', ['raw#gone#1'])]);
  const d = continuationCore.applyContinuationAnswerOf({
    answer: answerOf([{ chainId: missingSource.id, continues: true, closes: false, event: '续上但证据缺', refs: ['raw#gone#1'] }]),
    chains: [missingSource], segment: SEGMENT, library: LIBRARY, params: PARAMS,
  });
  check('Y5d 缺原文有原因：gaps 含「缺原文」（照实报，不编原文）且段点仍按本段落',
    d.continued.length === 1 && d.gaps.some((gap) => gap.includes('缺原文')),
    d.gaps);

  const clean = chainOf('干净主题', [pointOf(1000, '第一次', ['raw#old#3'])]);
  const e = continuationCore.applyContinuationAnswerOf({
    answer: answerOf([{ chainId: clean.id, continues: true, closes: false, event: '续上', refs: ['raw#y5#1'] }]),
    chains: [clean], segment: SEGMENT, library: LIBRARY, params: PARAMS,
  });
  check('Y5e 封套 gaps 为空＝确实无 gap：干净续接的 gaps 为空（不是「没填」）',
    e.continued.length === 1 && e.gaps.length === 0, e.gaps);

  const wireLog = [];
  const wireReading = await continuationWire.judgeContinuationSegment({
    llm: fakeLlmOf(wireLog),
    deadline: { __kind: 'timestamp', epochSeconds: 2000 },
    segment: SEGMENT,
    chains: [missingSource],
    library: LIBRARY,
    tags: [],
    promptBody: '阅读理解者（夹具）',
    params: PARAMS,
  });
  check('Y5f 材料层缺原文也进封套 gaps（原因点名到具体 ref，不是恒空读数）',
    wireReading.missingRefs.length === 1
    && wireReading.gaps.some((gap) => gap.includes('raw#gone#1') && gap.includes('在原文里找不到')),
    { missingRefs: wireReading.missingRefs, gaps: wireReading.gaps });
}

/* ── YEL-6 章程 version 1→2；旧 v1 五步台账续跑不静默 completed ─────────── */

{
  check('Y6a 整理章程 version=2，契约支持表含 1 与 2',
    tidyCharter.MEMORY_TIDY_CHARTER_VERSION === 2
    && charterCore.SUPPORTED_CHARTER_VERSIONS.includes(1)
    && charterCore.SUPPORTED_CHARTER_VERSIONS.includes(2),
    { tidyVersion: tidyCharter.MEMORY_TIDY_CHARTER_VERSION, supported: charterCore.SUPPORTED_CHARTER_VERSIONS });

  const fix = fixtureOf('y6-version');
  await writeTurn(fix, 'run-y6w', LINES1, T1);
  const ok = await wire.runMemoryTidyCharter({
    runId: 'y6-ok-peg',
    seg: SEG1,
    atEpochSeconds: T1,
    pegs: PEGS1,
    llm: fakeLlmOf(null),
    runsDir: fix.runsDir,
    topicStoreFile: fix.storeFile,
    indexFile: fix.indexFile,
    now: () => FIXED_MS,
  });
  check('Y6b 正控制：v2 两步台账照常跑完（completed、executed 两步）',
    ok.outcome.status === 'completed' && same(ok.outcome.executed, ['tidy.plan', 'peg.index']),
    { status: ok.outcome.status, executed: ok.outcome.executed });

  // 造一份**旧 v1 五步台账**：停在旧第 4 步（belief.round），正是会「静默标 completed」的那一格。
  const oldRunId = 'tr-y6-peg';
  const oldState = charterCore.newRunState({
    runId: oldRunId,
    charterId: 'charter.daypart-tidy',
    charterVersion: 1,
    params: { seg: SEG1, atEpochSeconds: T1 },
    at: T1,
  });
  charterCore.writeRunState(charterCore.runDirOf(fix.runsDir, oldRunId), {
    ...oldState,
    status: 'running',
    currentStepId: 'belief.round',
    currentStepIndex: 3,
    attempt: 0,
  }, charterCore.NODE_IO);
  const runtime = runtimeModule.createCharterRuntime({ runsDir: fix.runsDir, llm: fakeLlmOf(null), now: () => FIXED_MS });
  const started = await runtime.start();
  const outcomes = await runtime.whenIdle();
  await runtime.stop();
  const after = stateOf(fix, oldRunId);
  const stale = started.blockedRounds.filter((entry) => entry.runId === oldRunId);
  check('Y6c 旧 v1 五步台账续跑：不排队、resumeSkipped 点名、blockedRounds 记 stale-version（带原因）',
    started.resumeSkipped.includes(oldRunId)
    && stale.length === 1 && stale[0].status === 'stale-version'
    && stale[0].reason.includes('v1') && stale[0].reason.includes('v2'),
    { skipped: started.resumeSkipped, blocked: stale });
  check('Y6d 负控制：旧台账没有被静默标 completed（belief.round／chain.settle 没被跳过）',
    after !== null && after.status === 'running'
    && !outcomes.some((outcome) => outcome.runId === oldRunId && outcome.status === 'completed'),
    { status: after === null ? null : after.status, outcomes: outcomes.map((outcome) => `${outcome.runId}:${outcome.status}`) });
  check('Y6e 负控制：契约仍拒绝不认识的章程 version（3）',
    throwsOf(() => charterCore.validateCharter({
      id: 'charter.y6-probe',
      version: 3,
      steps: [{ id: 'a', capability: 'memory.tidy.plan', params: {}, inputs: [], outputs: [], onError: { action: 'block' } }],
    })).includes('不受支持'));
}

/* ── YEL-7 产品路径把事件标签（tokens，不读 peg）传进材料 ───────────────── */

{
  const fix = fixtureOf('y7-tags');
  await writeTurn(fix, 'run-y7w', LINES1, T1);
  const log = [];
  await wire.runMemoryExpectationCharter({
    runId: 'y7-exp',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    llm: fakeLlmOf(log),
    runsDir: fix.runsDir,
    topicStoreFile: fix.storeFile,
    chainFile: fix.chainFile,
    paramsFile: PARAMS_FILE,
    now: () => FIXED_MS,
  });
  const user = log.find((entry) => entry.kind === 'expectation')?.user ?? '';
  const store = diskOf(fix.storeFile);
  const block = (store.blocks ?? []).find((item) => item.seg === SEG1) ?? null;
  const token = block === null || block.entries.length < 2 ? '' : (block.entries[1].tokens[0] ?? '');
  check('Y7a 标签真的进了材料（不是恒空）：材料里有本段条目的 tokens 标签行',
    user.includes('事件标签') && !user.includes('（这一段没有事件标签）')
    && token !== '' && user.includes(`[raw#${SEG1}#2] ${token}`),
    { token, tail: user.slice(-260) });

  // 负控制：块条目没有词元 ⇒ 材料如实写「这一段没有事件标签」（不编标签）。
  const noTagFix = fixtureOf('y7-no-tags');
  await writeTurn(noTagFix, 'run-y7w2', LINES1, T1, () => []);
  const noTagLog = [];
  await wire.runMemoryExpectationCharter({
    runId: 'y7-exp',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    llm: fakeLlmOf(noTagLog),
    runsDir: noTagFix.runsDir,
    topicStoreFile: noTagFix.storeFile,
    chainFile: noTagFix.chainFile,
    paramsFile: PARAMS_FILE,
    now: () => FIXED_MS,
  });
  const noTagUser = noTagLog.find((entry) => entry.kind === 'expectation')?.user ?? '';
  check('Y7b 负控制：没有标签就如实空并说明（材料写「这一段没有事件标签」）',
    noTagUser.includes('（这一段没有事件标签）'), noTagUser.slice(-200));

  // 负控制：标签来源不是索引／桩——摆一份敌对索引，材料逐字相同。
  const hostileFix = fixtureOf('y7-hostile-index');
  await writeTurn(hostileFix, 'run-y7w', LINES1, T1);
  fs.writeFileSync(hostileFix.indexFile, `${JSON.stringify({
    kind: 'memory-index',
    version: 'memory-index/v1',
    entries: [{ ref: `raw#${SEG1}#2`, pegs: ['桩-机密'], marks: ['机密标记'], emotion: 0.9, recallCount: 7 }],
  }, null, 2)}\n`, 'utf8');
  const hostileLog = [];
  await wire.runMemoryExpectationCharter({
    runId: 'y7-exp',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    llm: fakeLlmOf(hostileLog),
    runsDir: hostileFix.runsDir,
    topicStoreFile: hostileFix.storeFile,
    chainFile: hostileFix.chainFile,
    paramsFile: PARAMS_FILE,
    now: () => FIXED_MS,
  });
  const hostileUser = hostileLog.find((entry) => entry.kind === 'expectation')?.user ?? '';
  check('Y7c 负控制：标签不读桩／索引（摆敌对索引后材料逐字相同、不含机密）',
    user !== '' && hostileUser === user && !hostileUser.includes('桩-机密'),
    { same: hostileUser === user, secret: hostileUser.includes('桩-机密') });
}

/* ── YEL-8 成品必需提示词清单含 expectation-continuation.v1.md ─────────── */

{
  const buildSource = readText(path.join(ROOT, 'app', 'scripts', 'build-product.mjs'));
  const start = buildSource.indexOf('const REQUIRED_PROMPT_FILES = [');
  const end = start < 0 ? -1 : buildSource.indexOf('];', start);
  const block = start < 0 || end < 0 ? '' : buildSource.slice(start, end);
  check('Y8a 必需提示词清单里有 prompts/expectation-continuation.v1.md',
    block.includes("file: 'prompts/expectation-continuation.v1.md'"), block.slice(0, 400));
  check('Y8b 负控制：不是替换清单——原有四条必需件仍在（creed×3 ＋ topic-merge）',
    ['creed-recommend.v1.md', 'creed-elect.v1.md', 'creed-growth.v1.md', 'topic-merge.v22.md']
      .every((name) => block.includes(`file: 'prompts/${name}'`)),
    block);
  const promptFile = path.join(ROOT, 'prompts', 'expectation-continuation.v1.md');
  check('Y8c 清单引用的提示词文件真的在仓库里（不是空指）',
    exists(promptFile) && fs.statSync(promptFile).size > 0,
    { exists: exists(promptFile), size: exists(promptFile) ? fs.statSync(promptFile).size : 0 });
}

/* ── 读数落盘 ＋ 逐字读回 ────────────────────────────────────────────────── */

{
  const readingsFile = path.join(OUT, 'readings.json');
  const readings = {
    task: 'b6-yellows',
    source: '_tmp/charter-review3/REVIEW.md §2（YEL-1…YEL-8）',
    yellows: {
      'YEL-1': '信念只在两条前置都 completed 时入队；blocked/failed/skipped-batch 留欠账 + status().blockedRounds + 日志；续跑只把 completed 当办成',
      'YEL-2': '崩溃后续跑重建的信念活仍带调用方给的 beliefStoreFile／readingsFile（封套 storeFile ＋ 台账 params.job 双证）',
      'YEL-3': '段内没有块 ⇒ 不调模型、written:false、llmCalls:0，gaps 点名「段内没有块」；链文件不写',
      'YEL-4': 'runIds.belief 的 null 只是「未到入队时点」；读数看 queued 两条 ＋ 信念台账无步骤行 ＋ 无信念 outcome',
      'YEL-5': 'gaps 真填：幂等跳过／同主题接续／时间盐新开／缺原文都有原因；空 gaps＝确实无 gap',
      'YEL-6': 'memory-tidy 章程 version=2、SUPPORTED_CHARTER_VERSIONS=[1,2]；旧 v1 五步台账续跑记 stale-version、不标 completed',
      'YEL-7': '产品路径把块条目 tokens 当事件标签传进材料（不读 peg／索引）；无标签如实空',
      'YEL-8': 'build-product.mjs 的 REQUIRED_PROMPT_FILES 含 prompts/expectation-continuation.v1.md（未跑 build-product）',
    },
    evidence: {
      tidyVersion: tidyCharter.MEMORY_TIDY_CHARTER_VERSION,
      supportedCharterVersions: [...charterCore.SUPPORTED_CHARTER_VERSIONS],
      runtimeSource: path.relative(ROOT, path.join(SRC, 'adapters', 'charter-runtime.ts')).replace(/\\/gu, '/'),
      checkScript: path.relative(ROOT, path.join(ROOT, 'app', 'scripts', 'check-charter-yellows.mjs')).replace(/\\/gu, '/'),
    },
    results: checks,
    pass,
    fail,
  };
  const text = `${JSON.stringify(readings, null, 2)}\n`;
  fs.writeFileSync(readingsFile, text, 'utf8');
  check('Y9a _tmp/charter-yellows/readings.json 落盘且逐字读回', readText(readingsFile) === text, readText(readingsFile).length);
  check('Y9b readings.json 覆盖 8 条黄项（逐条有读数）',
    Object.keys(readings.yellows).length === 8
    && checks.filter((entry) => /^Y[1-8][a-z]/.test(entry.name)).length >= 20,
    { yellows: Object.keys(readings.yellows).length, checks: checks.filter((entry) => /^Y[1-8][a-z]/.test(entry.name)).length });
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-yellows：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
