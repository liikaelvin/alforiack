#!/usr/bin/env node
/**
 * app/scripts/check-charter-expectation-e2e.mjs —— 〔B5c〕**三链集成 / 保底（N-1／N-4／N-5）**自检
 *
 * 判据（任一 FAIL ⇒ exit 1），对应 `docs/plan-memory-v2-mainline.md` **§十一（修订口径，权威）**
 * 与 B5c 派单原文：
 * - E1 **三条链真跑（走常驻 runtime）**：`memory-tidy`（挂桩）与 `memory-expectation`（期待）各自入队、
 *      各自一份台账、两条都完成后**才**入队 `memory-belief`；三条都 `completed`，落点文件真的写出来；
 *      入队那一刻的读数是「queued 只有两条 ＋ 信念台账没有步骤行」（`runIds.belief:null` 只是时点语义，不作自证）；
 * - E2 **期待不读 peg（运行期）**：摆一份带机密的 `memory-index.json`，期待链的封套与链文件与不摆时**逐字相同**，
 *      封套里一个字都不出现机密；
 * - E3 **信念继承结构 ＋ 回源**：封套 `inheritance` 只有无损事实（peg→refs、链 id／状态／段点数／段点 refs），
 *      三张清单齐；信念模型收到的材料里有块原文／词元／情绪／标记／次数，**没有**链的解释文案（event／why）；
 *      闭合链随信念产出结账；
 * - E4 **N-1 停服窗口入队的活不丢**：入队（一条都还没跑）⇒ 盘上已有三份 `state.json`（`status:running`、
 *      `params.job`）；「进程死掉」后新 runtime `start()` 把它们全捞回来跑完，信念仍等前置到终态才跑；
 * - E5 **断电续跑不重复**：期待链卡在模型调用里（半路断电）⇒ 新 runtime 只续跑那一步；挂桩不重跑、
 *      段点／挂桩／信念**没有重复**（索引 3 条、链 1 段、信念 2 条）；
 * - E6 **N-4 runId 不撞**：`uniqueCharterRunIdOf` 只认时刻 ＋ 台账最大号 ＋ 随机兜底（不用进程内计数器）；
 *      `ui-api.ts` 的三处 runId 都改用它，源码里不再调 `memoryTidyRoundIdOf`；
 * - E7 **N-5 SIGINT 超时兜底**：`stopCharterRuntimeWithin` 在模型卡住时到点回 `timedOut:true`（不挂死）；
 *      正常停服回 `timedOut:false`；`serve.ts` 用这一个入口 ＋ `PRODUCT_SHUTDOWN_TIMEOUT_MS` ＋ 兜底退出；
 * - E8 **legacy 默认逐字不变**：默认 `MEMORY_RUNTIME` 不设 ⇒ `legacy`；`ui-api.ts` 的两条 legacy 调用行仍在、
 *      章程分支仍在 flag 之后；`serve.ts` 的 runtime 只在 charter 模式建；
 * - E9 `_tmp/charter-expectation-e2e/readings.json` 落盘且逐字读回。
 *
 * ## 怎么跑（不依赖 `app/dist`、不 emit）
 * 就地转译要测的 `.ts` 到 `_tmp/charter-expectation-e2e/build/`（`typescript.transpileModule`，按相对 import
 * 递归），再 `import()`。第三方包（`flexsearch`，经 `core/memory/token-index.ts` 进来）靠 build 目录里的
 * `node_modules` 目录联接解析到 `app/node_modules`。
 *
 * 「断电」怎么演：本进程里**把那个 runtime 丢掉不 await**（模型那一步回一个永不 resolve 的 Promise），
 * 于是它的泵停在半路；再用同一个 `runsDir` 造一个新 runtime —— 等价于「进程被杀，服务重启」。
 * 末尾 `process.exit` 收场，挂着的 Promise 不会拖住退出。
 *
 * 用法：`node app/scripts/check-charter-expectation-e2e.mjs`
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readUiApiSource } from './ui-api-source.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'charter-expectation-e2e');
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
/** `async` 版的 throwsOf（`async` 函数「抛」＝返回一个 rejected promise）。 */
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
  throw new Error(`[check-charter-expectation-e2e] 找不到 ${fromFile} 里 import 的 ${spec}`);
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
    throw new Error(`[check-charter-expectation-e2e] 转译 ${relative} 失败：${text}`);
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
  'adapters/charter-runtime.ts',
]) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const charterCore = await load('core/charter/index.js');
const runtimeModule = await load('adapters/charter-runtime.js');
const writeWire = await load('adapters/charter-memory-write-wire.js');
const wire = await load('adapters/charter-memory-tidy-wire.js');
const indexStore = await load('core/memory/index-store.js');
const blockchain = await load('core/memory/blockchain.js');

/* ── 夹具：同一逻辑日两段 ＋ 确定性时钟／词元／模型 ───────────────────────── */

const T1 = Math.floor(new Date(2026, 11, 1, 9, 5, 0).getTime() / 1000); // 2026-12-01 09:05（上午）
const T2 = Math.floor(new Date(2026, 11, 1, 15, 10, 0).getTime() / 1000); // 2026-12-01 15:10（下午）
const FIXED_MS = 1_800_000_000_000;
const LINES1 = ['用户：周末回家的事定了吗', '角色：我周末回家一趟', '用户：那你路上小心'];
const DAY_KEY = '2026-12-01';
const SEG1 = `${DAY_KEY}#上午`;
const PARAMS_FILE = path.join(ROOT, 'app', 'data', 'belief-params.json');
const SECRET_PEG = '桩-机密-期待不许读';
const SECRET_MARK = '机密标记';

/** 确定性词元抽取（夹具用；与 B1／B2 自检同一份取料口）。 */
const tokensOf = (line) => line.text.split(/[，。！？；：、,.!?;:\s]+/u).filter((token) => token.length >= 2).slice(0, 4);

/** 整理者给的桩（主题 → 段内句序号）：`家` 挂第 1／2 句、`路上` 挂第 3 句。 */
const PEGS1 = [
  { peg: '家', topic: '家', entries: [{ segmentId: SEG1, sentences: [1, 2] }] },
  { peg: '路上', topic: '路上', entries: [{ segmentId: SEG1, sentences: [3] }] },
];

/**
 * 夹具模型：
 * - 期待（system 是 `prompts/expectation-continuation.v1.md`，含「阅读理解者」）：材料里没有开链 ⇒ 给一条**新事件**；
 *   `options.hangExpectation` ⇒ 回一个**永不 resolve** 的 Promise（演「断电卡在模型调用里」）；
 * - 信念（system 含「信念汇总」）：`create`／`replace`。
 * 逐次记下请求（读数用）。
 */
function fakeLlmOf(log, options = {}) {
  /** 证据 ref 指向哪一段的哪一条（缺省＝第一段第 2 句；第二轮要指到第二段，`at` 才不是重复的段点）。 */
  const evidenceRef = options.evidenceRef ?? `raw#${SEG1}#2`;
  return {
    async complete(request) {
      const system = request.system;
      const user = request.messages.map((message) => message.content).join('\n');
      if (system.includes('阅读理解者')) {
        if (log !== null) log.push({ kind: 'expectation', userId: sha256(user).slice(0, 12) });
        if (options.hangExpectation === true) return new Promise(() => { /* 永不 resolve：演断电 */ });
        const chainId = /### 链 ([^\s｜]+)｜/u.exec(user)?.[1] ?? null;
        if (chainId !== null && user.includes('我到家了')) {
          return JSON.stringify({
            chains: [{ chainId, continues: true, closes: true, event: '角色到家了', refs: [evidenceRef], why: '同一件回家的事' }],
            newEvents: [],
            why: '夹具：续上并闭合',
          });
        }
        return JSON.stringify({
          chains: [],
          newEvents: [{ event: '角色说周末回家一趟', refs: [evidenceRef], topic: '周末回家', at: T1 }],
          why: '夹具：冒出一件新事',
        });
      }
      const peg = /桩：(\S+)/u.exec(user)?.[1] ?? '未知';
      const lastMaterialRefs = [...user.matchAll(/raw#[^\s，、）()\[\]"']*/gu)].map((hit) => hit[0].trim());
      if (log !== null) log.push({ kind: 'belief', peg, user });
      if (system.includes('现在的信念是')) {
        /* 〔2026-12-09〕refs 现在过**引用闸**（材料里没有的 ref 会被拒）⇒ 夹具用材料里真有的 ref。 */
        if (lastMaterialRefs.length === 0) throw new Error('夹具：看不到材料里的 ref（提示词里应有 ref）');
        return JSON.stringify({ action: 'replace', text: `夹具信念（替换）：${peg}这件事有了结论`, why: '夹具：替换', refs: [lastMaterialRefs[0]] });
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
const writeTurn = (fix, runId, lines, atEpochSeconds) => writeWire.runMemoryWriteCharter({
  runId,
  atEpochSeconds,
  recordLines: lines,
  runsDir: fix.runsDir,
  recordsDir: fix.recordsDir,
  storeFile: fix.storeFile,
  indexFile: fix.indexFile,
  tokensOf,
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
const okCountOf = (fix, runId) => charterCore.readStepLines(
  charterCore.runDirOf(fix.runsDir, runId), charterCore.NODE_IO,
).filter((line) => line.status === 'ok').length;
const stateOf = (fix, runId) => charterCore.readRunState(charterCore.runDirOf(fix.runsDir, runId), charterCore.NODE_IO);
const envelopeOf = (file) => charterCore.readCharterOutput(file, charterCore.NODE_IO);
const pegsOfRef = (index, ref) => indexStore.indexEntryOf(index, ref).pegs;

/** 等一个条件（断电／半路状态的观察窗；不是业务轮询）。 */
const waitUntil = async (predicate, timeoutMs = 8000, stepMs = 15) => {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (predicate()) return true;
    await new Promise((resolve) => { setTimeout(resolve, stepMs); });
  }
  return false;
};

/* ── E1 三条链真跑（常驻 runtime 的产品形状）────────────────────────────── */

const fix = fixtureOf('e1-run');
const log1 = [];
let round1 = null;
let roundId1 = null;
{
  await writeTurn(fix, 'run-w1', LINES1, T1);
  /* 〔所有者 2026-12-05〕信念只在征兆时跑（new-peg 已去掉；「她标记过」也已去掉）⇒ 用**回忆跨档**当征兆。 */
  {
    let touched = JSON.parse(fs.readFileSync(fix.indexFile, 'utf8'));
    const tiersRaw = JSON.parse(fs.readFileSync(PARAMS_FILE, 'utf8')).params.recallCountTiers.value;
    const topTier = tiersRaw[tiersRaw.length - 1];
    for (const entry of touched.entries ?? []) {
      for (let hit = 0; hit < topTier; hit += 1) touched = indexStore.withRecallHitOf(touched, entry.ref);
    }
    fs.writeFileSync(fix.indexFile, `${JSON.stringify(touched, null, 2)}\n`, 'utf8');
  }
  const runtime = runtimeModule.createCharterRuntime({
    runsDir: fix.runsDir,
    llm: fakeLlmOf(log1),
    now: () => FIXED_MS,
  });
  const started = await runtime.start();
  roundId1 = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T1, runsDir: fix.runsDir });
  round1 = runtime.enqueueTidyRound(roundInputOf(fix, roundId1));
  // 〔B6·YEL-4〕证据换成实打实的读数：queued 只两条 ＋ 信念台账还没有步骤行 ＋ 还没有信念 outcome。
  // `runIds.belief === null` 只是「这一刻还没到信念入队时点」的时点语义，同义反复，不再当自证。
  const statusAtEnqueue = runtime.statusOf();
  const beliefStepsAtEnqueue = statusesOf(fix, `${roundId1}-bel`);
  const outcomes = await runtime.whenIdle();
  const kinds = outcomes.map((outcome) => outcome.kind);
  const runIds = round1.runIds;

  check('E1a 入队那一刻只有两条前置链进队列（queued 两条；信念台账无步骤；outcomes 无信念）',
    round1.accepted === true
    && same(round1.queued, [`${roundId1}-peg`, `${roundId1}-exp`])
    && beliefStepsAtEnqueue.length === 0
    && statusAtEnqueue.lastOutcomes.every((outcome) => outcome.kind !== 'memory-belief'),
    { queued: round1.queued, beliefSteps: beliefStepsAtEnqueue, beliefFlagAtEnqueue: round1.runIds.belief });
  check('E1b 三条链都在 runtime 里真跑完（三条台账、三次 run、全 completed）',
    outcomes.length === 3 && outcomes.every((outcome) => outcome.status === 'completed'),
    outcomes.map((outcome) => `${outcome.kind}:${outcome.status}`));
  check('E1c 信念最后跑（挂桩与期待都到终态之后才入队）',
    same(kinds, ['memory-tidy', 'memory-expectation', 'memory-belief'])
    && outcomes[2].runId === `${roundId1}-bel`, { kinds, runIds });
  check('E1d 三条链各一份台账、步骤表各归各的章程',
    same(statusesOf(fix, `${roundId1}-peg`), ['tidy.plan:ok', 'peg.index:ok'])
    && same(statusesOf(fix, `${roundId1}-exp`), ['expectation.continue:ok'])
    && same(statusesOf(fix, `${roundId1}-bel`), ['belief.round:ok', 'chain.settle:ok']),
    {
      peg: statusesOf(fix, `${roundId1}-peg`),
      expectation: statusesOf(fix, `${roundId1}-exp`),
      belief: statusesOf(fix, `${roundId1}-bel`),
    });
  check('E1e 三个落点文件真的写出来（索引／链／信念）',
    exists(fix.indexFile) && exists(fix.chainFile) && exists(fix.beliefStoreFile),
    { index: exists(fix.indexFile), chain: exists(fix.chainFile), beliefs: exists(fix.beliefStoreFile) });
  check('E1f 挂桩：三个 ref 全挂上（块一字不动）',
    same(pegsOfRef(diskOf(fix.indexFile), `raw#${SEG1}#1`), ['家'])
    && same(pegsOfRef(diskOf(fix.indexFile), `raw#${SEG1}#2`), ['家'])
    && same(pegsOfRef(diskOf(fix.indexFile), `raw#${SEG1}#3`), ['路上']),
    [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`].map((ref) => pegsOfRef(diskOf(fix.indexFile), ref)));
  check('E1g 期待：链与段点从原文抽出来（一条链、一个段点）',
    (diskOf(fix.chainFile).chains ?? []).length === 1
    && (diskOf(fix.chainFile).chains ?? [])[0].points.length === 1, diskOf(fix.chainFile).chains);
  check('E1h runtime 读数：跑完 3 件、失败 0、表里登记三条链的能力',
    started.capabilities.includes('memory.expectation.continue')
    && started.capabilities.includes('memory.belief.round')
    && (await runtime.stop()).completed === 3,
    started.capabilities);
}

/* ── E2 期待不读 peg（运行期：摆一份带机密的索引也不影响）────────────────── */

{
  const cleanFix = fixtureOf('e2-no-index');
  const hostileFix = fixtureOf('e2-hostile-index');
  await writeTurn(cleanFix, 'run-wx', LINES1, T1);
  await writeTurn(hostileFix, 'run-wx', LINES1, T1);
  fs.writeFileSync(hostileFix.indexFile, `${JSON.stringify({
    kind: 'memory-index',
    version: 'memory-index/v1',
    entries: [{ ref: `raw#${SEG1}#2`, pegs: [SECRET_PEG], marks: [SECRET_MARK], emotion: 0.9, recallCount: 7 }],
  }, null, 2)}\n`, 'utf8');

  const runExpectationThroughRuntime = async (target, runId) => {
    const runtime = runtimeModule.createCharterRuntime({ runsDir: target.runsDir, llm: fakeLlmOf(null), now: () => FIXED_MS });
    await runtime.start();
    runtime.enqueue({
      kind: 'memory-expectation',
      runId,
      seg: SEG1,
      atEpochSeconds: T1,
      deadlineEpochSeconds: T1 + 120,
      topicStoreFile: target.storeFile,
      chainFile: target.chainFile,
      paramsFile: PARAMS_FILE,
    });
    const outcomes = await runtime.whenIdle();
    await runtime.stop();
    return outcomes;
  };
  const outcomes = [
    ...(await runExpectationThroughRuntime(cleanFix, 'e2-clean-exp')),
    ...(await runExpectationThroughRuntime(hostileFix, 'e2-hostile-exp')),
  ];

  const cleanBody = envelopeOf(path.join(cleanFix.runsDir, 'e2-clean-exp', 'outputs', 'expectation.continue.json'));
  const hostileBody = envelopeOf(path.join(hostileFix.runsDir, 'e2-hostile-exp', 'outputs', 'expectation.continue.json'));
  const cleanJson = JSON.stringify(cleanBody === null ? null : cleanBody.body);
  const hostileJson = JSON.stringify(hostileBody === null ? null : hostileBody.body);
  check('E2a 两条期待链在 runtime 里 completed（真跑，不是走直跑路径）',
    outcomes.length === 2 && outcomes.every((outcome) => outcome.status === 'completed' && outcome.kind === 'memory-expectation')
    && cleanBody !== null && hostileBody !== null,
    outcomes.map((outcome) => `${outcome.runId}:${outcome.status}`));
  check('E2b 盘上有带机密的索引，期待封套逐字相同（判定不依赖挂桩）',
    cleanJson === hostileJson && !hostileJson.includes(SECRET_PEG), { same: cleanJson === hostileJson });
  check('E2c 链文件逐字相同（段点／refs 一致）',
    readText(cleanFix.chainFile) === readText(hostileFix.chainFile),
    { clean: sha256(readText(cleanFix.chainFile)), hostile: sha256(readText(hostileFix.chainFile)) });
  check('E2d 期待封套里一个字都不含机密桩名／机密标记',
    !hostileJson.includes(SECRET_PEG) && !hostileJson.includes(SECRET_MARK), hostileJson.slice(0, 120));
}

/* ── E3 信念继承结构 ＋ 回源细节 ───────────────────────────────────────── */

const chains1 = diskOf(fix.chainFile).chains ?? [];
const beliefRound = envelopeOf(path.join(fix.runsDir, `${roundId1}-bel`, 'outputs', 'belief.round.json'));
{
  const inheritance = beliefRound === null ? undefined : beliefRound.body.inheritance;
  const index = diskOf(fix.indexFile);
  const indexPegs = indexStore.entriesOf(index).flatMap((entry) => entry.pegs.map((peg) => ({ peg, ref: entry.ref })));
  const inheritedPegRefs = (inheritance?.pegs ?? []).map((node) => ({ peg: node.peg, refs: node.refs }));
  const chain = chains1[0];

  check('E3a 信念封套里落了继承清单（pegs ＋ chains ＋ 三类清单）',
    inheritance !== undefined && Array.isArray(inheritance.pegs) && Array.isArray(inheritance.chains)
    && Array.isArray(inheritance.inherited) && Array.isArray(inheritance.mustReadSource)
    && Array.isArray(inheritance.neverInherit),
    inheritance === undefined ? null : Object.keys(inheritance));
  check('E3b 继承的 peg→refs 与索引里的挂桩一致（无损事实，不是解释）',
    same(inheritedPegRefs.map((node) => node.peg).sort(), ['家', '路上'].sort())
    && inheritedPegRefs.every((node) => node.refs.length > 0
      && node.refs.every((ref) => indexPegs.some((fact) => fact.peg === node.peg && fact.ref === ref))),
    { inherited: inheritedPegRefs, indexPegs });
  check('E3c 继承的链事实只有 id／状态／段点数／段点 refs（类型层面就没有 event／why）',
    inheritance.chains.length === 1
    && same(Object.keys(inheritance.chains[0]).sort(), ['id', 'pointRefs', 'points', 'status'])
    && inheritance.chains[0].id === chain.id
    && inheritance.chains[0].status === chain.status
    && same(inheritance.chains[0].pointRefs, [`raw#${SEG1}#2`]),
    inheritance.chains);
  check('E3d 绝不继承：链的 event 文案一个字都没进信念封套',
    !JSON.stringify(beliefRound).includes(chain.points[0].event), { event: chain.points[0].event });
  check('E3e 三类清单齐（只继承／必须回源／绝不继承，各 ≥3 条）',
    inheritance.inherited.length >= 3 && inheritance.mustReadSource.length >= 3
    && inheritance.neverInherit.length >= 3,
    {
      inherited: inheritance.inherited.length,
      mustReadSource: inheritance.mustReadSource.length,
      neverInherit: inheritance.neverInherit.length,
    });

  const beliefCalls = log1.filter((item) => item.kind === 'belief');
  const block = blockchain.blockOfSeg(diskOf(fix.storeFile).blocks ?? [], SEG1);
  const entryTexts = block === null ? [] : block.entries.map((entry) => entry.text);
  check('E3f 信念回源：材料里有块原文（每个桩都带自己那条；原文来自块链）',
    beliefCalls.length === 2 && beliefCalls.every((call) => entryTexts.some((text) => call.user.includes(text))),
    { calls: beliefCalls.length, entryTexts });
  check('E3g 信念回源：材料带 tokens／情绪／标记／次数四路读数',
    beliefCalls.length === 2 && beliefCalls.every((call) => call.user.includes('词元=')
      && call.user.includes('情绪=') && call.user.includes('标记=') && call.user.includes('次数=')),
    beliefCalls.length === 0 ? null : beliefCalls[0].user.slice(0, 160));
  check('E3h 信念材料里没有链的解释文案（event 不进材料）',
    beliefCalls.every((call) => !call.user.includes(chain.points[0].event)), chain.points[0].event);

  // 第二轮（同一条夹具、同一个 runtime 形状）：这一段里「角色到家了」⇒ 链闭合 ⇒ 信念结账那一步落到 settledAt。
  await writeTurn(fix, 'run-w2', ['用户：到家了吗', '角色：我到家了，妈给我留了饭', '用户：那就好'], T2);
  const settleRuntime = runtimeModule.createCharterRuntime({
    runsDir: fix.runsDir,
    llm: fakeLlmOf(null, { evidenceRef: `raw#${DAY_KEY}#下午#2` }),
    now: () => FIXED_MS,
  });
  await settleRuntime.start();
  const round2Id = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T2, runsDir: fix.runsDir });
  settleRuntime.enqueueTidyRound({
    ...roundInputOf(fix, round2Id, {
      seg: `${DAY_KEY}#下午`,
      atEpochSeconds: T2,
      deadlineEpochSeconds: T2 + 120,
      pegs: [],
    }),
  });
  const round2Outcomes = await settleRuntime.whenIdle();
  await settleRuntime.stop();
  const chains2 = diskOf(fix.chainFile).chains ?? [];
  check('E3i 第二轮闭合链随信念产出结账（status=closed ⇒ settledAt 非空）',
    round2Outcomes.every((outcome) => outcome.status === 'completed')
    && chains2.length === 1 && chains2[0].status === 'closed'
    && chains2[0].settledAt !== null && chains2[0].settledAt !== undefined,
    chains2.map((item) => ({ status: item.status, points: item.points.length, settledAt: item.settledAt })));
}

/* ── E4 N-1：停服窗口里入队的活（一条都没跑）不丢 ───────────────────────── */

{
  const n1Fix = fixtureOf('e4-queued-then-die');
  await writeTurn(n1Fix, 'run-w4', LINES1, T1);
  /* 同上：信念只在征兆时跑 ⇒ 给条目打标记。 */
  {
    let touched = JSON.parse(fs.readFileSync(n1Fix.indexFile, 'utf8'));
    const tiersRaw = JSON.parse(fs.readFileSync(PARAMS_FILE, 'utf8')).params.recallCountTiers.value;
    const topTier = tiersRaw[tiersRaw.length - 1];
    for (const entry of touched.entries ?? []) {
      for (let hit = 0; hit < topTier; hit += 1) touched = indexStore.withRecallHitOf(touched, entry.ref);
    }
    fs.writeFileSync(n1Fix.indexFile, `${JSON.stringify(touched, null, 2)}\n`, 'utf8');
  }
  const roundId = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T1, runsDir: n1Fix.runsDir });
  // 「进程 A」：runtime 建起来、活入队，**一件都不跑**就被丢掉（最坏情况：入队后立刻断电）。
  const dead = runtimeModule.createCharterRuntime({ runsDir: n1Fix.runsDir, llm: fakeLlmOf(null), now: () => FIXED_MS });
  dead.enqueueTidyRound(roundInputOf(n1Fix, roundId)); // 不 start ⇒ 泵不转 ⇒ 一步都没跑
  const pendingStates = [`${roundId}-peg`, `${roundId}-exp`, `${roundId}-bel`].map((runId) => stateOf(n1Fix, runId));
  check('E4a 入队即写台账：三份 state.json 已在盘上（status=running、params.job 是这件活）',
    pendingStates.every((state) => state !== null && state.status === 'running'
      && state.currentStepIndex === 0 && state.currentStepId === null
      && typeof state.params.job === 'object' && state.params.job !== null),
    pendingStates.map((state) => (state === null ? null : { status: state.status, kind: state.params.job?.kind })));
  check('E4b 三份待跑台账的章程 id 对得上（续跑不会被判「章程混跑」）',
    pendingStates[0]?.charterId === 'charter.daypart-tidy'
    && pendingStates[1]?.charterId === 'charter.memory-expectation'
    && pendingStates[2]?.charterId === 'charter.memory-belief',
    pendingStates.map((state) => state?.charterId));

  // 「进程 B」：同一个 runsDir 起一个新 runtime（＝服务重启）⇒ 按台账把三件活捞回来。
  const log4 = [];
  const reborn = runtimeModule.createCharterRuntime({ runsDir: n1Fix.runsDir, llm: fakeLlmOf(log4), now: () => FIXED_MS });
  const started = await reborn.start();
  const resumedNow = [...started.resumed];
  const skippedNow = [...started.resumeSkipped];
  const outcomes = await reborn.whenIdle();
  await reborn.stop();
  const kinds = outcomes.map((outcome) => `${outcome.kind}:${outcome.status}`);
  check('E4c 重启后按台账捞回两条前置链（没丢）',
    resumedNow.includes(`${roundId}-peg`) && resumedNow.includes(`${roundId}-exp`), { resumedNow, skippedNow });
  check('E4d 重启后信念仍等前置到终态（start 那一刻没排它，点名在 resumeSkipped 里）',
    skippedNow.includes(`${roundId}-bel`), { skippedNow });
  check('E4e 三件活最终都跑完（信念在前置之后由依赖账入队）',
    outcomes.length === 3 && outcomes.every((outcome) => outcome.status === 'completed')
    && same([...outcomes.map((outcome) => outcome.kind)].sort(), ['memory-belief', 'memory-expectation', 'memory-tidy'])
    && outcomes[outcomes.length - 1].kind === 'memory-belief',
    kinds);
  check('E4f 三份台账都是「跑完」的两步／一步表（不是停在 running）',
    same(statusesOf(n1Fix, `${roundId}-peg`), ['tidy.plan:ok', 'peg.index:ok'])
    && same(statusesOf(n1Fix, `${roundId}-exp`), ['expectation.continue:ok'])
    && same(statusesOf(n1Fix, `${roundId}-bel`), ['belief.round:ok', 'chain.settle:ok']),
    {
      peg: statusesOf(n1Fix, `${roundId}-peg`),
      expectation: statusesOf(n1Fix, `${roundId}-exp`),
      belief: statusesOf(n1Fix, `${roundId}-bel`),
    });
  check('E4g 落点没有重复（索引 3 条、链 1 段、信念 2 条）',
    indexStore.entriesOf(diskOf(n1Fix.indexFile)).length === 3
    && (diskOf(n1Fix.chainFile).chains ?? []).length === 1
    && (diskOf(n1Fix.chainFile).chains ?? [])[0].points.length === 1
    && (diskOf(n1Fix.beliefStoreFile).beliefs ?? []).length === 2,
    {
      index: indexStore.entriesOf(diskOf(n1Fix.indexFile)).length,
      chains: (diskOf(n1Fix.chainFile).chains ?? []).length,
      points: (diskOf(n1Fix.chainFile).chains ?? [])[0].points.length,
      beliefs: (diskOf(n1Fix.beliefStoreFile).beliefs ?? []).length,
    });
}

/* ── E5 断电续跑不重复（半路停在模型调用里）────────────────────────────── */

{
  const crashFix = fixtureOf('e5-crash-mid-run');
  await writeTurn(crashFix, 'run-w5', LINES1, T1);
  {
    let touched = JSON.parse(fs.readFileSync(crashFix.indexFile, 'utf8'));
    const tiersRaw = JSON.parse(fs.readFileSync(PARAMS_FILE, 'utf8')).params.recallCountTiers.value;
    const topTier = tiersRaw[tiersRaw.length - 1];
    for (const entry of touched.entries ?? []) {
      for (let hit = 0; hit < topTier; hit += 1) touched = indexStore.withRecallHitOf(touched, entry.ref);
    }
    fs.writeFileSync(crashFix.indexFile, `${JSON.stringify(touched, null, 2)}\n`, 'utf8');
  }
  const roundId = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T1, runsDir: crashFix.runsDir });
  const crashed = runtimeModule.createCharterRuntime({
    runsDir: crashFix.runsDir,
    llm: fakeLlmOf(null, { hangExpectation: true }), // 期待那一步永不返回 ⇒ 泵停在半路
    now: () => FIXED_MS,
  });
  await crashed.start();
  crashed.enqueueTidyRound(roundInputOf(crashFix, roundId));
  const reached = await waitUntil(() => {
    const peg = stateOf(crashFix, `${roundId}-peg`);
    const exp = stateOf(crashFix, `${roundId}-exp`);
    return peg !== null && peg.status === 'completed' && exp !== null && exp.currentStepId === 'expectation.continue';
  });
  const pegBefore = statusesOf(crashFix, `${roundId}-peg`);
  const indexBefore = readText(crashFix.indexFile);
  check('E5a 断电点到了：挂桩已 completed、期待停在 expectation.continue（status=running）',
    reached && stateOf(crashFix, `${roundId}-exp`).status === 'running', {
      peg: pegBefore,
      exp: stateOf(crashFix, `${roundId}-exp`)?.status,
      currentStepId: stateOf(crashFix, `${roundId}-exp`)?.currentStepId,
    });

  // 「重启」：同一个 runsDir，新 runtime ＋ 能返回的模型。
  const log5 = [];
  const restarted = runtimeModule.createCharterRuntime({ runsDir: crashFix.runsDir, llm: fakeLlmOf(log5), now: () => FIXED_MS });
  const started = await restarted.start();
  const outcomes = await restarted.whenIdle();
  await restarted.stop();
  const pegAfter = statusesOf(crashFix, `${roundId}-peg`);
  check('E5b 重启只续跑没跑完的那一段（挂桩不再重跑：台账行数不变、索引逐字不变）',
    same(pegAfter, pegBefore) && readText(crashFix.indexFile) === indexBefore, { pegBefore, pegAfter });
  check('E5c 重启后期待那一步补上（一步 ok，不重复追加段点）',
    same(statusesOf(crashFix, `${roundId}-exp`), ['expectation.continue:ok'])
    && (diskOf(crashFix.chainFile).chains ?? []).length === 1
    && (diskOf(crashFix.chainFile).chains ?? [])[0].points.length === 1,
    {
      exp: statusesOf(crashFix, `${roundId}-exp`),
      chains: (diskOf(crashFix.chainFile).chains ?? []).length,
      points: (diskOf(crashFix.chainFile).chains ?? [])[0]?.points.length,
    });
  check('E5d 重启后信念补跑（登记在台账里没丢；期望最后一条）',
    outcomes.some((outcome) => outcome.kind === 'memory-belief' && outcome.status === 'completed')
    && outcomes[outcomes.length - 1].kind === 'memory-belief',
    outcomes.map((outcome) => `${outcome.kind}:${outcome.status}`));
  check('E5e 不重复写：索引 3 条、信念 2 条、挂桩两步各只 ok 一次',
    indexStore.entriesOf(diskOf(crashFix.indexFile)).length === 3
    && (diskOf(crashFix.beliefStoreFile).beliefs ?? []).length === 2
    && okCountOf(crashFix, `${roundId}-peg`) === 2
    && okCountOf(crashFix, `${roundId}-exp`) === 1
    && okCountOf(crashFix, `${roundId}-bel`) === 2,
    {
      index: indexStore.entriesOf(diskOf(crashFix.indexFile)).length,
      beliefs: (diskOf(crashFix.beliefStoreFile).beliefs ?? []).length,
      pegOk: okCountOf(crashFix, `${roundId}-peg`),
      expOk: okCountOf(crashFix, `${roundId}-exp`),
      beliefOk: okCountOf(crashFix, `${roundId}-bel`),
    });
}

/* ── E6 N-4：runId 不撞（时间 ＋ 台账最大号 ＋ 随机兜底，不用进程内计数器）── */

{
  const idFix = fixtureOf('e6-run-id');
  const fresh = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T1, runsDir: idFix.runsDir });
  check('E6a 空台账：第一号是 tr-<at>-1（时间打头，可读）', fresh === `tr-${String(T1)}-1`, fresh);
  fs.mkdirSync(path.join(idFix.runsDir, `${fresh}-peg`), { recursive: true });
  const second = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T1, runsDir: idFix.runsDir });
  check('E6b 台账里已有 1 号 ⇒ 下一个从最大号 +1 起（重启不撞）', second === `tr-${String(T1)}-2`, { fresh, second });
  const third = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T1, runsDir: idFix.runsDir });
  check('E6c 上一轮已落台账时同秒再造就往后挪（同一秒连造两个也不同号）',
    third === `tr-${String(T1)}-2`, { second, third });
  fs.mkdirSync(path.join(idFix.runsDir, `${third}-exp`), { recursive: true });
  const fourth = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T1, runsDir: idFix.runsDir });
  check('E6c2 台账最大号是读盘读出来的（2 号落盘后下一个是 3 号）', fourth === `tr-${String(T1)}-3`,
    { third, fourth });
  const avoided = runtimeModule.uniqueCharterRunIdOf({
    prefix: 'tr', atEpochSeconds: T1, runsDir: idFix.runsDir, taken: [`tr-${String(T1)}-2`],
  });
  check('E6d 调用方点名的占用也避开（撞了就往后挪）', avoided === `tr-${String(T1)}-3`, avoided);
  const other = runtimeModule.uniqueCharterRunIdOf({ prefix: 'mt', atEpochSeconds: T1, runsDir: idFix.runsDir });
  check('E6e 前缀分开算（维护章程 mt 与三链 tr 互不影响）', other === `mt-${String(T1)}-1`, other);

  const uiApiText = readUiApiSource(SRC);
  const counterUses = uiApiText.match(/memoryTidyRoundIdOf\s*\(/gu) ?? [];
  const uniqueUses = uiApiText.match(/uniqueCharterRunIdOf\s*\(/gu) ?? [];
  check('E6f ui-api 里不再调进程内计数器的 memoryTidyRoundIdOf（三处 runId 都改用台账最大号）',
    counterUses.length === 0 && uniqueUses.length >= 3, { counterUses: counterUses.length, uniqueUses: uniqueUses.length });
  check('E6g 三处 runId 各自给了前缀（三链 tr／维护 mt）',
    uiApiText.includes("prefix: 'tr'") && uiApiText.includes("prefix: 'mt'"), {
      tr: uiApiText.includes("prefix: 'tr'"),
      mt: uiApiText.includes("prefix: 'mt'"),
    });
}

/* ── E7 N-5：SIGINT 超时兜底（不挂死）────────────────────────────────── */

{
  const stopFix = fixtureOf('e7-stop-timeout');
  await writeTurn(stopFix, 'run-w7', LINES1, T1);
  const roundId = runtimeModule.uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: T1, runsDir: stopFix.runsDir });
  const hung = runtimeModule.createCharterRuntime({
    runsDir: stopFix.runsDir,
    llm: fakeLlmOf(null, { hangExpectation: true }),
    now: () => FIXED_MS,
  });
  await hung.start();
  hung.enqueueTidyRound(roundInputOf(stopFix, roundId));
  const hungReached = await waitUntil(() => stateOf(stopFix, `${roundId}-exp`)?.currentStepId === 'expectation.continue');
  const startedAt = Date.now();
  const timedOut = await runtimeModule.stopCharterRuntimeWithin(hung, 120);
  const elapsedMs = Date.now() - startedAt;
  check('E7a 模型卡住时停服有上限：到点回 timedOut（不无限等）',
    hungReached && timedOut.timedOut === true && elapsedMs < 5000, { timedOut: timedOut.timedOut, elapsedMs });
  check('E7b 兜底读数点明在飞的那一件（好让人知道断了什么）',
    timedOut.status.inFlight === `${roundId}-exp`, { inFlight: timedOut.status.inFlight });

  const idleRuntime = runtimeModule.createCharterRuntime({ runsDir: fixtureOf('e7-idle').runsDir, llm: fakeLlmOf(null) });
  await idleRuntime.start();
  const normal = await runtimeModule.stopCharterRuntimeWithin(idleRuntime, 5000);
  check('E7c 正常停服回 timedOut:false（不是每次都走兜底）',
    normal.timedOut === false && normal.status.running === false, { timedOut: normal.timedOut, running: normal.status.running });
  const badTimeout = await asyncThrowsOf(() => runtimeModule.stopCharterRuntimeWithin(idleRuntime, 0));
  check('E7d 等待上限必须是正数（不静默当 0）', badTimeout.includes('正数'), badTimeout);

  const serveText = readText(path.join(SRC, 'cli', 'serve.ts'));
  check('E7e serve.ts 的 SIGINT／SIGTERM 走 stopCharterRuntimeWithin（带 env 上限 ＋ 兜底退出）',
    serveText.includes('stopCharterRuntimeWithin(') && serveText.includes('PRODUCT_SHUTDOWN_TIMEOUT_MS')
    && serveText.includes('兜底退出') && serveText.includes("on('SIGINT'"),
    {
      helper: serveText.includes('stopCharterRuntimeWithin('),
      env: serveText.includes('PRODUCT_SHUTDOWN_TIMEOUT_MS'),
      fallback: serveText.includes('兜底退出'),
    });
}

/* ── E8 legacy 默认逐字不变 ───────────────────────────────────────────── */

{
  const uiApiText = readUiApiSource(SRC);
  const serveText = readText(path.join(SRC, 'cli', 'serve.ts'));
  const flagAt = uiApiText.indexOf('const memoryCharter = memoryWriteCharterEnabled()');
  const charterQueueAt = uiApiText.indexOf('runtime.enqueueTidyRound({');
  const legacyTidyAt = uiApiText.indexOf('memoryV2Tidy = await memoryV2TidyWireOf({');
  const legacyMergeAt = uiApiText.indexOf('memoryV2Merge = mergePreviousPeriods({ now: nowSeconds })');
  check('E8a 默认 MEMORY_RUNTIME（不设）⇒ legacy；显式 legacy 也是 legacy；只有 charter／v2 开',
    runtimeModule.memoryRuntimeGateOf({}).mode === 'legacy'
    && runtimeModule.memoryRuntimeGateOf({ MEMORY_RUNTIME: 'legacy' }).mode === 'legacy'
    && runtimeModule.memoryRuntimeGateOf({ MEMORY_RUNTIME: 'charter' }).mode === 'charter'
    && runtimeModule.memoryRuntimeGateOf({ MEMORY_RUNTIME: 'v2' }).mode === 'charter',
    runtimeModule.memoryRuntimeGateOf({}));
  check('E8b 二选一硬闸仍在（legacy 开关与 charter 同时开 ⇒ 抛，不双跑）',
    throwsOf(() => runtimeModule.memoryRuntimeGateOf({ MEMORY_RUNTIME: 'charter', MEMORY_RUNTIME_LEGACY: '1' }))
      .includes('二选一'),
    throwsOf(() => runtimeModule.memoryRuntimeGateOf({ MEMORY_RUNTIME: 'charter', MEMORY_RUNTIME_LEGACY: '1' })));
  check('E8c ui-api 的两条 legacy 调用仍在（整理 wire／合并 没被删、没被换）',
    legacyTidyAt > flagAt && legacyMergeAt > 0, { flagAt, legacyTidyAt, legacyMergeAt });
  check('E8d charter 分支仍在 flag 之后（legacy 不会走到三条链）',
    charterQueueAt > flagAt, { flagAt, charterQueueAt });
  check('E8e ui-api 里不再有「五步串行」的直跑（runMemoryTidyCharter 已换掉）',
    !uiApiText.includes('await runMemoryTidyCharter('), uiApiText.includes('await runMemoryTidyCharter('));
  check('E8f serve.ts 只在 charter 模式建 runtime（legacy ⇒ null，一格不建）',
    /memoryRuntimeGate\.mode === 'charter'[\s\S]{0,80}\? createCharterRuntime\(/u.test(serveText)
    && serveText.includes(': null;'), {
      ternary: /memoryRuntimeGate\.mode === 'charter'[\s\S]{0,80}\? createCharterRuntime\(/u.test(serveText),
      nullArm: serveText.includes(': null;'),
    });
}

/* ── E9 readings.json 落盘 ＋ 逐字读回 ─────────────────────────────────── */

{
  const readingsFile = path.join(OUT, 'readings.json');
  const readings = {
    task: 'b5c-expectation-e2e',
    charters: {
      tidy: { id: 'charter.daypart-tidy', steps: ['tidy.plan', 'peg.index'] },
      expectation: { id: 'charter.memory-expectation', steps: ['expectation.continue'] },
      belief: { id: 'charter.memory-belief', steps: ['belief.round', 'chain.settle'] },
    },
    round: {
      roundId: roundId1,
      runIds: round1.runIds,
      peg: statusesOf(fix, `${roundId1}-peg`),
      expectation: statusesOf(fix, `${roundId1}-exp`),
      belief: statusesOf(fix, `${roundId1}-bel`),
    },
    round2: {
      chains: (diskOf(fix.chainFile).chains ?? []).map((chain) => ({
        status: chain.status,
        points: chain.points.length,
        settledAt: chain.settledAt,
      })),
    },
    inheritance: beliefRound === null ? null : beliefRound.body.inheritance,
    chains: (diskOf(fix.chainFile).chains ?? []).map((chain) => ({
      id: chain.id,
      topic: chain.topic,
      status: chain.status,
      points: chain.points.length,
      pointRefs: chain.points.flatMap((point) => point.entryRefs),
      settledAt: chain.settledAt,
    })),
    beliefs: (diskOf(fix.beliefStoreFile).beliefs ?? []).map((belief) => ({ peg: belief.peg, text: belief.text })),
    safeguards: {
      'N-1': '入队即写台账（三份 state.json）＋ 重启按 params.job 捞回；信念等前置到终态才入队',
      'N-4': 'uniqueCharterRunIdOf：时刻 ＋ 台账最大号 ＋ 随机兜底；ui-api 三处 runId 不再用进程内计数器',
      'N-5': 'stopCharterRuntimeWithin：停服等待有上限，到点回 timedOut（serve.ts 报一行后退出）',
      'legacy': '默认 legacy；ui-api 的 legacy 两条调用行未动；serve.ts 只在 charter 模式建 runtime',
    },
    fingerprints: {
      index: sha256(readText(fix.indexFile)),
      chains: sha256(readText(fix.chainFile)),
      beliefs: sha256(readText(fix.beliefStoreFile)),
    },
    results: checks,
    pass,
    fail,
  };
  const text = `${JSON.stringify(readings, null, 2)}\n`;
  fs.writeFileSync(readingsFile, text, 'utf8');
  check('E9a readings.json 落盘且逐字读回', readText(readingsFile) === text, readText(readingsFile).length);
  check('E9b readings.json 记下三条链的步骤表与三份台账', readings.charters.tidy.steps.length === 2
    && readings.charters.expectation.steps.length === 1 && readings.charters.belief.steps.length === 2
  && readings.round.peg.length === 2 && readings.round.expectation.length === 1 && readings.round.belief.length === 2,
  readings.charters);
  check('E9c readings.json 记下三条保底项（N-1／N-4／N-5）与 legacy 口径',
    ['N-1', 'N-4', 'N-5', 'legacy'].every((key) => typeof readings.safeguards[key] === 'string'),
    Object.keys(readings.safeguards));
  check('E9d readings.json 有判据明细（≥ 40 条）', readings.results.length >= 40, readings.results.length);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-expectation-e2e：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
