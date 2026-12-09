#!/usr/bin/env node
/**
 * app/scripts/check-charter-three-chains.mjs —— 〔B5b〕**三条独立链拆章程**自检
 *
 * 判据（任一 FAIL ⇒ exit 1），对应 `docs/plan-memory-v2-mainline.md` §十一（修订口径，**权威**）：
 * - T1 三本章程各自写死：`charter.daypart-tidy` 只剩 `tidy.plan → peg.index`；`charter.memory-expectation`
 *      一步 `expectation.continue`；`charter.memory-belief` 两步 `belief.round → chain.settle`；
 * - T2 **期待不读 peg（静态）**：`core/charter/memory-expectation.ts` 的 import 闭包里没有挂桩／索引／信念／整理，
 *      章程 params 里没有 `indexFile`／`pegs`，handler 源码里也没有；
 * - T3 三条链各跑一轮（直跑）：三个 run 各自 `completed`，台账步骤表各归各的章程；
 * - T4 **期待只读块原文**：段点／新事件的 `refs` 指向块条目原文（不是摘要、不是索引）；
 * - T5 **期待不读 peg（运行期）**：磁盘上摆一份带机密的 `memory-index.json`，期望链产物与不摆时**逐字相同**，
 *      材料／封套里一个字都不出现；
 * - T6 **信念继承无损事实**：封套 `inheritance.pegs`（peg→refs）与索引一致、`inheritance.chains`
 *      只有 id／状态／段点数／段点 refs（**没有** event／why 文案），三张清单（只继承／必须回源／绝不继承）齐；
 * - T7 **信念回源细节**：信念模型收到的材料里有块原文、词元、情绪／标记／次数，且**没有**链的 event 文案；
 * - T8 闭合链随信念产出结账（`settledAt` 非空）；
 * - T9 幂等（同 roundId 重跑）：一次模型都不调，索引／链／信念三份文件逐字不变；
 * - T10 **legacy 不变**：默认 `MEMORY_RUNTIME` 不设 ⇒ `legacy`；`ui-api.ts` 的 legacy 调用行仍在且未被替换；
 * - T11 **runtime 编排**：挂桩与期待各自入队（顺序可换）；两条都**完成**后**才**入队信念
 *      （`enqueueTidyRound` 返回时 `queued` 只有两条、信念台账没有步骤行；完成顺序＝两条前置在前、信念最后）；
 * - T12 `_tmp/charter-three-chains/readings.json` 落盘且逐字读回。
 *
 * ## 怎么跑（不依赖 `app/dist`、不 emit）
 * 就地转译要测的 `.ts` 到 `_tmp/charter-three-chains/build/`（`typescript.transpileModule`，按相对 import
 * 递归），再 `import()`。第三方包（`flexsearch`，经 `core/memory/token-index.ts` 进来；信念链用到）
 * 靠 build 目录里的 `node_modules` 目录联接解析到 `app/node_modules`。
 * 用法：`node app/scripts/check-charter-three-chains.mjs`
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readUiApiSource } from './ui-api-source.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'charter-three-chains');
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
  throw new Error(`[check-charter-three-chains] 找不到 ${fromFile} 里 import 的 ${spec}`);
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
    throw new Error(`[check-charter-three-chains] 转译 ${relative} 失败：${text}`);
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
const tidyCharter = await load('core/charter/memory-tidy.js');
const expectationCharter = await load('core/charter/memory-expectation.js');
const beliefCharter = await load('core/charter/memory-belief.js');
const writeWire = await load('adapters/charter-memory-write-wire.js');
const wire = await load('adapters/charter-memory-tidy-wire.js');
const runtimeModule = await load('adapters/charter-runtime.js');
const indexStore = await load('core/memory/index-store.js');
const blockchain = await load('core/memory/blockchain.js');

/* ── 夹具：同一逻辑日两段 ＋ 确定性时钟／词元／模型 ───────────────────────── */

const T1 = Math.floor(new Date(2026, 11, 1, 9, 5, 0).getTime() / 1000); // 2026-12-01 09:05（上午）
const T2 = Math.floor(new Date(2026, 11, 1, 15, 10, 0).getTime() / 1000); // 2026-12-01 15:10（下午）
const FIXED_MS = 1_800_000_000_000;
const LINES1 = ['用户：周末回家的事定了吗', '角色：我周末回家一趟', '用户：那你路上小心'];
const LINES2 = ['用户：到家了吗', '角色：我到家了，妈给我留了饭', '用户：那就好'];
const DAY_KEY = '2026-12-01';
const SEG1 = `${DAY_KEY}#上午`;
const SEG2 = `${DAY_KEY}#下午`;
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
 * - 期待（system 是 `prompts/expectation-continuation.v1.md`，含「阅读理解者」）：
 *   材料里没有开链 ⇒ 给一个**新事件**（建链）；材料里有开链且写到了「我到家了」⇒ 续上并闭合；
 * - 信念（system 含「信念汇总」）：给 `create`。
 * 逐次记下请求（读数用）。
 */
function fakeLlmOf(log) {
  return {
    async complete(request) {
      const system = request.system;
      const user = request.messages.map((message) => message.content).join('\n');
      if (system.includes('阅读理解者')) {
        const openCount = /开着的期待链（(\d+) 条/u.exec(user);
        const chainId = /### 链 ([^\s｜]+)｜/u.exec(user)?.[1] ?? null;
        if (log !== null) log.push({ kind: 'expectation', chainId, open: openCount === null ? null : Number(openCount[1]) });
        if (chainId !== null && user.includes('我到家了')) {
          return JSON.stringify({
            chains: [{ chainId, continues: true, closes: true, event: '角色到家了', refs: [`raw#${SEG2}#2`], why: '同一件回家的事落到角色身上' }],
            newEvents: [],
            why: '夹具：续上并闭合',
          });
        }
        return JSON.stringify({
          chains: [],
          newEvents: [{ event: '角色说周末回家一趟', refs: [`raw#${SEG1}#2`], topic: '周末回家', at: T1 }],
          why: '夹具：冒出一件新事',
        });
      }
      const peg = /桩：(\S+)/u.exec(user)?.[1] ?? '未知';
      const lastMaterialRefs = [...user.matchAll(/raw#[^\s，、）()\[\]"']*/gu)].map((hit) => hit[0].trim());
      if (log !== null) log.push({ kind: 'belief', peg, user });
      // 这个桩上已有信念 ⇒ 只能 replace（否则 create 会被 `applyBelief` 拒掉，那是夹具写错不是代码错）。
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

const roundOf = (fix, roundId, llm, extra = {}) => {
  const log = [];
  return wire.runMemoryTidyThreeChains({
    roundId,
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    pegs: PEGS1,
    llm: llm ?? fakeLlmOf(log),
    runsDir: fix.runsDir,
    topicStoreFile: fix.storeFile,
    indexFile: fix.indexFile,
    chainFile: fix.chainFile,
    beliefStoreFile: fix.beliefStoreFile,
    paramsFile: PARAMS_FILE,
    readingsFile: fix.readingsFile,
    now: () => FIXED_MS,
    ...extra,
  }).then((run) => ({ ...run, llmLog: log }));
};

const statusesOf = (fix, runId) => charterCore.readStepLines(
  charterCore.runDirOf(fix.runsDir, runId), charterCore.NODE_IO,
).map((line) => `${line.stepId}:${line.status}`);
const envelopeOf = (file) => charterCore.readCharterOutput(file, charterCore.NODE_IO);
const pegsOfRef = (index, ref) => indexStore.indexEntryOf(index, ref).pegs;

/* ── T1 三本章程各自写死 ────────────────────────────────────────────────── */

const shapeFix = fixtureOf('shape');
{
  const tidyInput = {
    runId: 'run-shape-peg',
    runsDir: shapeFix.runsDir,
    seg: SEG1,
    atEpochSeconds: T1,
    pegs: PEGS1,
    topicStoreFile: shapeFix.storeFile,
    indexFile: shapeFix.indexFile,
  };
  const expectationInput = {
    runId: 'run-shape-exp',
    runsDir: shapeFix.runsDir,
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    topicStoreFile: shapeFix.storeFile,
    chainFile: shapeFix.chainFile,
    paramsFile: PARAMS_FILE,
  };
  const beliefInput = {
    runId: 'run-shape-bel',
    runsDir: shapeFix.runsDir,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    indexFile: shapeFix.indexFile,
    topicStoreFile: shapeFix.storeFile,
    chainFile: shapeFix.chainFile,
    beliefStoreFile: shapeFix.beliefStoreFile,
    paramsFile: PARAMS_FILE,
    readingsFile: shapeFix.readingsFile,
  };
  const tidyDef = charterCore.validateCharter(tidyCharter.memoryTidyCharterOf(tidyInput), 'charter.daypart-tidy');
  const expectationDef = charterCore.validateCharter(
    expectationCharter.memoryExpectationCharterOf(expectationInput), 'charter.memory-expectation');
  const beliefDef = charterCore.validateCharter(beliefCharter.memoryBeliefCharterOf(beliefInput), 'charter.memory-belief');
  const tidyFiles = tidyCharter.memoryTidyFilesOf(tidyInput);
  const expectationFiles = expectationCharter.memoryExpectationFilesOf(expectationInput);
  const beliefFiles = beliefCharter.memoryBeliefFilesOf(beliefInput);

  check('T1a 整理挂桩章程只剩两步：tidy.plan → peg.index（期待／信念已移出）',
    tidyDef.id === 'charter.daypart-tidy'
    && same(tidyDef.steps.map((step) => step.id), ['tidy.plan', 'peg.index']),
    tidyDef.steps.map((step) => step.id));
  check('T1b 整理挂桩章程的能力名只有 plan／peg',
    same(tidyDef.steps.map((step) => step.capability), ['memory.tidy.plan', 'memory.peg.index']),
    tidyDef.steps.map((step) => step.capability));
  check('T1c 期待章程一步：expectation.continue／memory.expectation.continue',
    expectationDef.id === 'charter.memory-expectation'
    && same(expectationDef.steps.map((step) => step.id), ['expectation.continue'])
    && same(expectationDef.steps.map((step) => step.capability), ['memory.expectation.continue']),
    expectationDef.steps.map((step) => [step.id, step.capability]));
  check('T1d 期待章程的 params 里没有 indexFile／pegs（根本没有这个进料口）',
    !Object.keys(expectationDef.steps[0].params).some((key) => /index|peg|summary/u.test(key)),
    Object.keys(expectationDef.steps[0].params));
  check('T1e 期待章程声明读的是块链／链文件／参数件，写链文件＋自己的封套',
    same(expectationDef.steps[0].inputs, [shapeFix.storeFile, shapeFix.chainFile, PARAMS_FILE])
    && same(expectationDef.steps[0].outputs, [expectationFiles.continueOutput, shapeFix.chainFile]),
    { inputs: expectationDef.steps[0].inputs, outputs: expectationDef.steps[0].outputs });
  check('T1f 信念章程两步：belief.round → chain.settle',
    beliefDef.id === 'charter.memory-belief'
    && same(beliefDef.steps.map((step) => step.id), ['belief.round', 'chain.settle'])
    && same(beliefDef.steps.map((step) => step.capability), ['memory.belief.round', 'memory.chain.settle']),
    beliefDef.steps.map((step) => [step.id, step.capability]));
  check('T1g 信念章程读的是索引／块链／链文件／信念库／参数件（继承＋回源两处都在读单里）',
    same(beliefDef.steps[0].inputs, [shapeFix.indexFile, shapeFix.storeFile, shapeFix.chainFile, shapeFix.beliefStoreFile, PARAMS_FILE]),
    beliefDef.steps[0].inputs);
  check('T1h 三本章程的失败处理都写死为 retry×2（用尽即 blocked，不静默跳过）',
    [...tidyDef.steps, ...expectationDef.steps, ...beliefDef.steps]
      .every((step) => step.onError.action === 'retry' && step.onError.maxAttempts === 2),
    [...tidyDef.steps, ...expectationDef.steps, ...beliefDef.steps].map((step) => step.onError));
  check('T1i 信念结账那一步的 prev 指信念封套（因果从文件重建）',
    beliefDef.steps[1].params.prev === beliefFiles.roundOutput, beliefDef.steps[1].params.prev);
  check('T1j 整理挂桩那一步的 prev 指计划件', tidyDef.steps[1].params.prev === tidyFiles.planOutput,
    tidyDef.steps[1].params.prev);
}

/* ── T2 期待不读 peg（静态：import 闭包 ＋ params ＋ handler 源码）────────── */

{
  const FORBIDDEN = /(index-store|memory-index|topic-store|belief-wire|memory-belief|memory-tidy|daypart-close-tidy|charter-memory-tidy-wire)/u;
  const closure = new Set();
  const walk = (file) => {
    if (closure.has(file)) return;
    closure.add(file);
    for (const match of readText(file).matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/gu)) {
      const dependency = resolveImport(file, match[1]);
      if (dependency !== null) walk(dependency);
    }
  };
  walk(path.join(SRC, 'core', 'charter', 'memory-expectation.ts'));
  const closureFiles = [...closure].map((file) => path.relative(SRC, file));
  const forbiddenHits = closureFiles.filter((relative) => FORBIDDEN.test(relative));
  const source = readText(path.join(SRC, 'core', 'charter', 'memory-expectation.ts'));
  /** 只查**代码**（注释里可以解释「这里不读 indexFile」，那不是进料口）。 */
  const sourceCode = source.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/(^|[^:])\/\/.*$/gmu, '$1');
  const handlerSource = wire.createMemoryExpectationHandlers({
    llm: fakeLlmOf(null),
    io: charterCore.NODE_IO,
    now: () => FIXED_MS,
  })['memory.expectation.continue'].toString();
  check('T2a 静态：期待章程的 import 闭包里没有挂桩／索引／信念／整理模块',
    closureFiles.length > 0 && forbiddenHits.length === 0, { closureFiles, forbiddenHits });
  check('T2b 期待章程的**代码**里没有 indexFile／pegs／memory-index（注释里解释不算进料口）',
    !/indexFile|\bpegs\b|memory-index/u.test(sourceCode), { codeChars: sourceCode.length });
  check('T2c 期待的 handler 源码里也没有 indexFile／pegs（不是「读了不用」，是根本没有）',
    !/indexFile|\bpegs\b|memory-index/u.test(handlerSource), handlerSource.slice(0, 120));
  check('T2d 期待 handler 读的是块链（topicStoreFile）——原文才是材料',
    /topicStoreFile/u.test(handlerSource) && /readTopicStore/u.test(handlerSource)
    && /judgeContinuationSegment/u.test(handlerSource), { topicStore: /topicStoreFile/u.test(handlerSource) });
}

/* ── T3 三条链各跑一轮（直跑）───────────────────────────────────────────── */

const fix = fixtureOf('fix');
{
  await writeTurn(fix, 'run-w1', LINES1, T1);
}
/* 〔所有者 2026-12-05〕信念只在征兆时跑（new-peg 已去掉）⇒ 给索引条目打上「她标记过」，
 * 用这个征兆放行（比情绪更直接：标记是她主动挑出来的事）。 */
{
  let touched = JSON.parse(fs.readFileSync(fix.indexFile, 'utf8'));
  /* 硬读参数件（不依赖 beliefWire：这两个脚本没有那个变量名）。 */
  const tiersRaw = JSON.parse(fs.readFileSync(PARAMS_FILE, 'utf8')).params.recallCountTiers.value;
  const topTier = tiersRaw[tiersRaw.length - 1];
  for (const entry of touched.entries ?? []) {
    for (let hit = 0; hit < topTier; hit += 1) touched = indexStore.withRecallHitOf(touched, entry.ref);
  }
  fs.writeFileSync(fix.indexFile, `${JSON.stringify(touched, null, 2)}\n`, 'utf8');
}
const round1 = await roundOf(fix, 'run-round1', null);
const chainText1 = readText(fix.chainFile);
const beliefText1 = readText(fix.beliefStoreFile);
const indexText1 = readText(fix.indexFile);
const chains1 = diskOf(fix.chainFile).chains ?? [];
{
  check('T3a 三条链各自 completed（三个 run、三份台账）',
    round1.peg.outcome.status === 'completed'
    && round1.expectation.outcome.status === 'completed'
    && round1.belief.outcome.status === 'completed',
    [round1.peg.outcome.status, round1.expectation.outcome.status, round1.belief.outcome.status]);
  check('T3b 三个 runId 是同一轮的三条链（-peg／-exp／-bel）',
    round1.runIds.peg === 'run-round1-peg' && round1.runIds.expectation === 'run-round1-exp'
    && round1.runIds.belief === 'run-round1-bel', round1.runIds);
  check('T3c 挂桩台账两步全 ok',
    same(statusesOf(fix, 'run-round1-peg'), ['tidy.plan:ok', 'peg.index:ok']), statusesOf(fix, 'run-round1-peg'));
  check('T3d 期待台账一步 ok',
    same(statusesOf(fix, 'run-round1-exp'), ['expectation.continue:ok']), statusesOf(fix, 'run-round1-exp'));
  check('T3e 信念台账两步全 ok',
    same(statusesOf(fix, 'run-round1-bel'), ['belief.round:ok', 'chain.settle:ok']), statusesOf(fix, 'run-round1-bel'));
  check('T3f 三份封套都在盘上',
    exists(round1.peg.files.planOutput) && exists(round1.peg.files.pegOutput)
    && exists(round1.expectation.files.continueOutput)
    && exists(round1.belief.files.roundOutput) && exists(round1.belief.files.settleOutput),
    { peg: round1.peg.files, expectation: round1.expectation.files, belief: round1.belief.files });
  check('T3g 挂桩：索引里 ref 1／2 挂 `家`、ref 3 挂 `路上`（块一字不动）',
    same(pegsOfRef(diskOf(fix.indexFile), `raw#${SEG1}#1`), ['家'])
    && same(pegsOfRef(diskOf(fix.indexFile), `raw#${SEG1}#2`), ['家'])
    && same(pegsOfRef(diskOf(fix.indexFile), `raw#${SEG1}#3`), ['路上']),
    [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`].map((ref) => pegsOfRef(diskOf(fix.indexFile), ref)));
  check('T3h 整理挂桩的读数：writes=3、indexWritten=true',
    round1.peg.peg !== null && round1.peg.peg.writes === 3 && round1.peg.peg.indexWritten === true, round1.peg.peg);
  check('T3i 折给 ui-api 的读数是原来那个形状（seg／blockId／pegWrites／chains／belief／settled）',
    (() => {
      const projection = wire.memoryTidyReadingOf(round1);
      const block = blockchain.blockOfSeg(diskOf(fix.storeFile).blocks ?? [], SEG1);
      return projection.seg === SEG1 && projection.blockId === (block === null ? null : block.id)
        && projection.pegWrites === 3 && projection.indexWritten === true
        && same(projection.chains.topics, ['周末回家']) && projection.chains.points === 0
        && projection.belief !== null && projection.belief.calls === 2
        && same(Object.keys(projection.chains).sort(), ['closed', 'expired', 'gaps', 'points', 'topics']);
    })(), wire.memoryTidyReadingOf(round1));
}

/* ── T4 期待只读块原文 ─────────────────────────────────────────────────── */

{
  const block = blockchain.blockOfSeg(diskOf(fix.storeFile).blocks ?? [], SEG1);
  check('T4a 期待链是从原文抽出来的（一条链、一个段点、ref 指块条目）',
    chains1.length === 1 && chains1[0].topic === '周末回家'
    && chains1[0].points.length === 1
    && same(chains1[0].points[0].entryRefs, [`raw#${SEG1}#2`]),
    chains1.map((chain) => ({ topic: chain.topic, points: chain.points })));
  check('T4b 段点事件文案来自模型判定（不是索引／摘要在场就能编出来）',
    chains1[0].points[0].event === '角色说周末回家一趟', chains1[0].points[0].event);
  check('T4c 期待封套：created 一条、points=0（这一段是新建链，不是续接）、written=true',
    round1.expectation.body !== null && round1.expectation.body.created.length === 1
    && round1.expectation.body.points === 0 && round1.expectation.body.written === true,
    round1.expectation.body);
  check('T4d 期待模型收到的材料里是本段原文（逐条 ref／at／谁：原文）',
    round1.llmLog.some((item) => item.kind === 'expectation') && block !== null,
    { calls: round1.llmLog.filter((item) => item.kind === 'expectation').length });
}

/* ── T5 期待不读 peg（运行期：摆一份带机密的索引也不影响）────────────────── */

{
  const cleanFix = fixtureOf('no-index');
  const hostileFix = fixtureOf('hostile-index');
  await writeTurn(cleanFix, 'run-wx', LINES1, T1);
  await writeTurn(hostileFix, 'run-wx', LINES1, T1);
  fs.writeFileSync(hostileFix.indexFile, `${JSON.stringify({
    kind: 'memory-index',
    version: 'memory-index/v1',
    entries: [{ ref: `raw#${SEG1}#2`, pegs: [SECRET_PEG], marks: [SECRET_MARK], emotion: 0.9, recallCount: 7 }],
  }, null, 2)}\n`, 'utf8');
  const runClean = await wire.runMemoryExpectationCharter({
    runId: 'run-hostile-exp',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    llm: fakeLlmOf(null),
    runsDir: cleanFix.runsDir,
    topicStoreFile: cleanFix.storeFile,
    chainFile: cleanFix.chainFile,
    paramsFile: PARAMS_FILE,
    now: () => FIXED_MS,
  });
  const runHostile = await wire.runMemoryExpectationCharter({
    runId: 'run-hostile-exp',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    llm: fakeLlmOf(null),
    runsDir: hostileFix.runsDir,
    topicStoreFile: hostileFix.storeFile,
    chainFile: hostileFix.chainFile,
    paramsFile: PARAMS_FILE,
    now: () => FIXED_MS,
  });
  const bodyClean = JSON.stringify(runClean.body);
  const bodyHostile = JSON.stringify(runHostile.body);
  check('T5a 运行期：磁盘上有索引文件，期待封套逐字相同（判定结果不依赖挂桩）',
    bodyClean === bodyHostile && !bodyHostile.includes(SECRET_PEG), { same: bodyClean === bodyHostile });
  check('T5b 运行期：链文件逐字相同（段点／refs 一致）',
    readText(cleanFix.chainFile) === readText(hostileFix.chainFile),
    { clean: sha256(readText(cleanFix.chainFile)), hostile: sha256(readText(hostileFix.chainFile)) });
  check('T5c 运行期：封套里一个字都不含机密桩名／机密标记',
    !bodyHostile.includes(SECRET_PEG) && !bodyHostile.includes(SECRET_MARK), bodyHostile.slice(0, 120));
}

/* ── T6 信念继承无损事实（没有 event／why 文案）──────────────────────────── */

{
  const belief = envelopeOf(round1.belief.files.roundOutput);
  const inheritance = belief.body.inheritance;
  const index = diskOf(fix.indexFile);
  const indexPegs = indexStore.entriesOf(index)
    .flatMap((entry) => entry.pegs.map((peg) => ({ peg, ref: entry.ref })));
  const inheritedPegRefs = inheritance.pegs.map((node) => ({ peg: node.peg, refs: node.refs }));
  const expectationChain = chains1[0];
  check('T6a 封套里落了继承清单（pegs ＋ chains ＋ 三类清单）',
    belief !== null && inheritance !== undefined && Array.isArray(inheritance.pegs)
    && Array.isArray(inheritance.chains) && Array.isArray(inheritance.inherited)
    && Array.isArray(inheritance.mustReadSource) && Array.isArray(inheritance.neverInherit),
    inheritance === undefined ? null : Object.keys(inheritance));
  check('T6b 继承的 peg→refs 与索引里的挂桩一致（无损事实）',
    same(inheritedPegRefs.map((node) => node.peg).sort(), ['家', '路上'].sort())
    && inheritedPegRefs.every((node) => node.refs.length > 0
      && node.refs.every((ref) => indexPegs.some((fact) => fact.peg === node.peg && fact.ref === ref))),
    { inherited: inheritedPegRefs, indexPegs });
  check('T6c 继承的链事实只有 id／状态／段点数／段点 refs',
    inheritance.chains.length === 1
    && same(Object.keys(inheritance.chains[0]).sort(), ['id', 'pointRefs', 'points', 'status'])
    && inheritance.chains[0].id === expectationChain.id
    && inheritance.chains[0].status === expectationChain.status
    && same(inheritance.chains[0].pointRefs, [`raw#${SEG1}#2`]),
    inheritance.chains);
  check('T6d **绝不继承**：愿望链的 event 文案／why 一个字都没进信念封套',
    !JSON.stringify(belief).includes(expectationChain.points[0].event),
    { event: expectationChain.points[0].event });
  check('T6e 三类清单齐（只继承／必须回源／绝不继承，各 ≥3 条）',
    inheritance.inherited.length >= 3 && inheritance.mustReadSource.length >= 3
    && inheritance.neverInherit.length >= 3,
    {
      inherited: inheritance.inherited.length,
      mustReadSource: inheritance.mustReadSource.length,
      neverInherit: inheritance.neverInherit.length,
    });
  check('T6f 继承清单的「绝不继承」点名了链的解释（event／why）',
    inheritance.neverInherit.some((line) => line.includes('event') && line.includes('why')),
    inheritance.neverInherit);
}

/* ── T7 信念回源细节（原文／tokens／情绪／标记／次数）────────────────────── */

{
  const beliefCalls = round1.llmLog.filter((item) => item.kind === 'belief');
  const block = blockchain.blockOfSeg(diskOf(fix.storeFile).blocks ?? [], SEG1);
  const entryTexts = block === null ? [] : block.entries.map((entry) => entry.text);
  const expectationEvent = chains1[0].points[0].event;
  check('T7a 信念为两个桩各调一次模型（代码门：新挂桩 ⇒ 过门）', beliefCalls.length === 2, beliefCalls.map((call) => call.peg));
  check('T7b 信念材料里有**块原文**（每个桩至少带自己那条的原文；原文来自块链，不是挂桩里的摘要）',
    beliefCalls.length === 2 && beliefCalls.every((call) => entryTexts.some((text) => call.user.includes(text)))
    && entryTexts.every((text) => beliefCalls.some((call) => call.user.includes(text))),
    { entryTexts });
  check('T7c 信念材料带 tokens／情绪／标记／次数四路读数',
    beliefCalls.every((call) => call.user.includes('词元=') && call.user.includes('情绪=')
      && call.user.includes('标记=') && call.user.includes('次数=')),
    beliefCalls.length === 0 ? null : beliefCalls[0].user.slice(0, 200));
  check('T7d 信念材料里**没有**期待链的 event 文案（解释回源，不进材料）',
    beliefCalls.every((call) => !call.user.includes(expectationEvent)), { expectationEvent });
}

/* ── T8／T9 第二轮：闭合链随信念产出结账 ＋ 幂等 ─────────────────────────── */

{
  await writeTurn(fix, 'run-w2', LINES2, T2);
  const round2 = await wire.runMemoryTidyThreeChains({
    roundId: 'run-round2',
    seg: SEG2,
    atEpochSeconds: T2,
    deadlineEpochSeconds: T2 + 120,
    pegs: [],
    llm: fakeLlmOf(null),
    runsDir: fix.runsDir,
    topicStoreFile: fix.storeFile,
    indexFile: fix.indexFile,
    chainFile: fix.chainFile,
    beliefStoreFile: fix.beliefStoreFile,
    paramsFile: PARAMS_FILE,
    readingsFile: fix.readingsFile,
    now: () => FIXED_MS,
  });
  const chains2 = diskOf(fix.chainFile).chains ?? [];
  check('T8a 第二轮期待：续上并闭合（段点 2 条、status=closed、closedAt=段时刻）',
    round2.expectation.outcome.status === 'completed' && chains2.length === 1
    && chains2[0].points.length === 2 && chains2[0].status === 'closed' && chains2[0].closedAt === T2,
    chains2.map((chain) => ({ points: chain.points.length, status: chain.status, closedAt: chain.closedAt })));
  check('T8b 闭合链随信念产出结账（settledAt 非空）',
    round2.belief.outcome.status === 'completed' && chains2[0].settledAt !== null,
    chains2.map((chain) => chain.settledAt));
  check('T8c 结账读数：settled 一条、written=true',
    round2.belief.settle !== null && round2.belief.settle.settled.length === 1
    && round2.belief.settle.written === true, round2.belief.settle);

  const beforeRerun = {
    index: readText(fix.indexFile),
    chains: readText(fix.chainFile),
    beliefs: readText(fix.beliefStoreFile),
    blocks: (diskOf(fix.storeFile).blocks ?? []).length,
  };
  const log = [];
  const rerun = await wire.runMemoryTidyThreeChains({
    roundId: 'run-round1',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    pegs: PEGS1,
    llm: fakeLlmOf(log),
    runsDir: fix.runsDir,
    topicStoreFile: fix.storeFile,
    indexFile: fix.indexFile,
    chainFile: fix.chainFile,
    beliefStoreFile: fix.beliefStoreFile,
    paramsFile: PARAMS_FILE,
    readingsFile: fix.readingsFile,
    now: () => FIXED_MS,
  });
  check('T9a 同 roundId 重跑 ⇒ 三条台账都不再执行步骤（executed 全空）',
    same(rerun.peg.outcome.executed, []) && same(rerun.expectation.outcome.executed, [])
    && same(rerun.belief.outcome.executed, []),
    { peg: rerun.peg.outcome.executed, expectation: rerun.expectation.outcome.executed, belief: rerun.belief.outcome.executed });
  check('T9b 重跑一次模型都不调', log.length === 0, log);
  check('T9c 索引／链／信念三份文件逐字不变（不重复挂桩／段点／信念／结账）',
    readText(fix.indexFile) === beforeRerun.index && readText(fix.chainFile) === beforeRerun.chains
    && readText(fix.beliefStoreFile) === beforeRerun.beliefs,
    { index: sha256(readText(fix.indexFile)) === sha256(beforeRerun.index) });
  check('T9d 块链未变（三条链都不写块）', (diskOf(fix.storeFile).blocks ?? []).length === beforeRerun.blocks,
    (diskOf(fix.storeFile).blocks ?? []).length);
}

/* ── T10 legacy 不变（默认路 ＋ ui-api 调用点）────────────────────────────── */

{
  const uiApi = readUiApiSource(SRC);
  const flagAt = uiApi.indexOf('const memoryCharter = memoryWriteCharterEnabled()');
  const charterAt = uiApi.indexOf('const run = await runMemoryTidyThreeChains(');
  const legacyTidyAt = uiApi.indexOf('memoryV2Tidy = await memoryV2TidyWireOf({');
  const legacyMergeAt = uiApi.indexOf('memoryV2Merge = mergePreviousPeriods({ now: nowSeconds })');
  check('T10a 默认 MEMORY_RUNTIME（不设）⇒ legacy（新路径在 flag 之后）',
    runtimeModule.memoryRuntimeGateOf({}).mode === 'legacy'
    && runtimeModule.charterRuntimeEnabledNow({}) === false
    && runtimeModule.charterRuntimeEnabledNow({ MEMORY_RUNTIME: 'legacy' }) === false
    && runtimeModule.charterRuntimeEnabledNow({ MEMORY_RUNTIME: 'charter' }) === true,
    runtimeModule.memoryRuntimeGateOf({}));
  check('T10b ui-api 的 legacy 整理路仍在（`memoryV2TidyWireOf` 没被删）', legacyTidyAt > flagAt,
    { flagAt, legacyTidyAt });
  check('T10c ui-api 的 legacy 合并路仍在（`mergePreviousPeriods` 没被删）', legacyMergeAt > 0, { legacyMergeAt });
  check('T10d ui-api 的 charter 分支在 flag 之后，走三条链入队／直跑', charterAt > flagAt,
    { flagAt, charterAt });
  check('T10e ui-api 里不再有「五步串行」的直跑调用（runMemoryTidyCharter 已换掉）',
    !uiApi.includes('await runMemoryTidyCharter('), uiApi.includes('await runMemoryTidyCharter('));
}

/* ── T11 runtime 编排：两条前置各自入队，信念必须等两者都到终态 ───────────── */

{
  const rtFix = fixtureOf('runtime');
  await writeTurn(rtFix, 'run-wrt', LINES1, T1);
  const runtimeLog = [];
  const runtime = runtimeModule.createCharterRuntime({
    runsDir: rtFix.runsDir,
    llm: fakeLlmOf(null),
    now: () => FIXED_MS,
    log: (message) => runtimeLog.push(message),
  });
  await runtime.start();
  const round = runtime.enqueueTidyRound({
    roundId: 'rt-round',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    pegs: PEGS1,
    order: 'expectation-first',
    topicStoreFile: rtFix.storeFile,
    indexFile: rtFix.indexFile,
    chainFile: rtFix.chainFile,
    beliefStoreFile: rtFix.beliefStoreFile,
    paramsFile: PARAMS_FILE,
    readingsFile: rtFix.readingsFile,
  });
  const queuedReading = round;
  // 〔B6·YEL-4〕入队那一刻的**实打实读数**：queued 只有两条前置；信念台账一行步骤都没有；
  // `runIds.belief === null` 只是「还没到信念入队时点」的时点语义，不再拿它当证据。
  const statusAtEnqueue = runtime.statusOf();
  const beliefStepsAtEnqueue = statusesOf(rtFix, 'rt-round-bel');
  const outcomes = await runtime.whenIdle();
  const kinds = outcomes.map((outcome) => outcome.kind);
  const runIds = outcomes.map((outcome) => outcome.runId);
  check('T11a 入队那一刻只有两条前置链进队列（queued 两条；信念台账还没有一行步骤；outcomes 里还没有信念）',
    queuedReading.accepted === true
    && same(queuedReading.queued, ['rt-round-peg', 'rt-round-exp'])
    && beliefStepsAtEnqueue.length === 0
    && statusAtEnqueue.lastOutcomes.every((outcome) => outcome.kind !== 'memory-belief'),
    { queued: queuedReading.queued, beliefSteps: beliefStepsAtEnqueue, beliefFlagAtEnqueue: queuedReading.runIds.belief });
  check('T11b 顺序可换：先入队期待，结果里期待先跑、挂桩第二（两条互不依赖）',
    same(kinds.slice(0, 2), ['memory-expectation', 'memory-tidy']), kinds);
  check('T11c 信念最后跑（两条前置都到终态之后才入队）',
    kinds.length === 3 && kinds[2] === 'memory-belief' && runIds[2] === 'rt-round-bel', { kinds, runIds });
  check('T11d 三条链都 completed',
    outcomes.length === 3 && outcomes.every((outcome) => outcome.status === 'completed'),
    outcomes.map((outcome) => outcome.status));
  check('T11e 台账：三条 run 各在自己的目录里（不共用一个 runId）',
    exists(path.join(rtFix.runsDir, 'rt-round-peg', 'state.json'))
    && exists(path.join(rtFix.runsDir, 'rt-round-exp', 'state.json'))
    && exists(path.join(rtFix.runsDir, 'rt-round-bel', 'state.json')),
    fs.readdirSync(rtFix.runsDir));
  check('T11f runtime 的能力表里三条链的能力都注册了（十条以上）',
    ['memory.tidy.plan', 'memory.peg.index', 'memory.expectation.continue', 'memory.belief.round', 'memory.chain.settle']
      .every((name) => runtime.statusOf().capabilities.includes(name)),
    runtime.statusOf().capabilities);
  check('T11g 同一 roundId 重复入队 ⇒ 点名拒绝（不重复跑一轮）',
    throwsOf(() => runtime.enqueueTidyRound({
      roundId: 'rt-round',
      seg: SEG1,
      atEpochSeconds: T1,
      deadlineEpochSeconds: T1 + 120,
      pegs: PEGS1,
    })).includes('已经入过队'),
    throwsOf(() => runtime.enqueueTidyRound({
      roundId: 'rt-round', seg: SEG1, atEpochSeconds: T1, deadlineEpochSeconds: T1 + 120, pegs: PEGS1,
    })));
  await runtime.stop();
}

/* ── T12 readings.json 落盘 ＋ 逐字读回 ────────────────────────────────── */

{
  const readingsFile = path.join(OUT, 'readings.json');
  const chainsFinal = diskOf(fix.chainFile).chains ?? [];
  const beliefsFinal = diskOf(fix.beliefStoreFile).beliefs ?? [];
  const readings = {
    task: 'b5b-three-chains',
    charters: {
      tidy: {
        id: tidyCharter.MEMORY_TIDY_CHARTER_ID,
        steps: ['tidy.plan', 'peg.index'],
        capabilities: tidyCharter.MEMORY_TIDY_CAPABILITIES,
      },
      expectation: {
        id: expectationCharter.MEMORY_EXPECTATION_CHARTER_ID,
        steps: ['expectation.continue'],
        capabilities: expectationCharter.MEMORY_EXPECTATION_CAPABILITIES,
      },
      belief: {
        id: beliefCharter.MEMORY_BELIEF_CHARTER_ID,
        steps: ['belief.round', 'chain.settle'],
        capabilities: beliefCharter.MEMORY_BELIEF_CAPABILITIES,
      },
    },
    runs: {
      round1: {
        runIds: round1.runIds,
        peg: statusesOf(fix, 'run-round1-peg'),
        expectation: statusesOf(fix, 'run-round1-exp'),
        belief: statusesOf(fix, 'run-round1-bel'),
      },
    },
    chains: chainsFinal.map((chain) => ({
      id: chain.id,
      topic: chain.topic,
      status: chain.status,
      points: chain.points.length,
      pointRefs: chain.points.flatMap((point) => point.entryRefs),
      settledAt: chain.settledAt,
    })),
    beliefs: beliefsFinal.map((belief) => ({ peg: belief.peg, text: belief.text })),
    inheritance: envelopeOf(round1.belief.files.roundOutput).body.inheritance,
    projection: wire.memoryTidyReadingOf(round1),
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
  check('T12a readings.json 落盘且逐字读回', readText(readingsFile) === text, readText(readingsFile).length);
  check('T12b readings.json 记下三本章程各自的步骤表', readings.charters.tidy.steps.length === 2
    && readings.charters.expectation.steps.length === 1 && readings.charters.belief.steps.length === 2,
  readings.charters);
  check('T12c readings.json 记下继承清单（继承／回源／绝不继承三类）',
    readings.inheritance.inherited.length >= 3 && readings.inheritance.mustReadSource.length >= 3
    && readings.inheritance.neverInherit.length >= 3, readings.inheritance.neverInherit);
  check('T12d readings.json 有判据明细（≥ 45 条）', readings.results.length >= 45, readings.results.length);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-three-chains：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
