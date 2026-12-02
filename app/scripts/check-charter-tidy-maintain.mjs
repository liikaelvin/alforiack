#!/usr/bin/env node
/**
 * app/scripts/check-charter-tidy-maintain.mjs —— 〔B2〕**`charter.daypart-tidy`／`charter.memory-maintain`** 自检
 *
 * 判据（任一 FAIL ⇒ exit 1），对应 `docs/plan-memory-v2-mainline.md` §三／§五／§十 B2：
 * - T1 章程形状：tidy 五步写死（`tidy.plan` → `peg.index` → `expectation.points` → `belief.round` → `chain.settle`）、
 *      能力名、`retry`×2、`prev` 串起来、每步声明读／写的文件；
 * - T2 maintain 形状：两步写死、**两步失败处理不同**（合并 `retry`×2／过期 `skip-batch`）、`prev` 串起来；
 * - T3 未知能力点名拒绝（章程用到系统没有的能力 ⇒ 加载时抛并点名）；
 * - T4 夹具：先跑 B1 的 `charter.memory-write` 落下块与索引（同一套写口，不另造一份夹具真相）；
 * - T5 跑一轮 tidy：五步全 ok、台账五行、`state.json` completed、五份封套带 `at/runId/stepId/prev`；
 * - T6 挂桩：`memory-index.json` 里 `entries[].pegs` 按 `raw#<seg>#<n>` 挂上（块 hash 前后不变）；
 * - T7 期待段点：链文件里每个主题一条链、各 1 段、`closed`（模型判「事件」＋ 闭合）；
 * - T8 信念：`beliefs.json` 每桩一条（`create`），读数 `calls＝桩数`；
 * - T9 结账：闭合链 `settledAt` 非空（随信念产出结账）；
 * - T10 幂等（同 runId）：重跑 ⇒ 一发请求都不发、索引／链／信念三份文件逐字不变；
 * - T11 幂等（换 runId 同输入）：索引 pegs 不重复、链段点不重复、信念不重复、结账不重复；
 * - T12 **断电续跑（两步之间）**：在第 3 步写封套时硬失败 ⇒ 章程写死的 `retry` 用尽后 `blocked`；
 *       重启后**从第 3 步续跑**；断言段点不重复、挂桩不重复、模型不为同一主题重复判；
 * - T13 维护章程合并：两个时段块 ⇒ 合出 1 个天块（源块 hash 不变）；再跑 ⇒ `merged=0`、块链逐字不变；
 * - T14 维护章程过期：40 天没活动的链 ⇒ `abandoned`；再跑 ⇒ `expired:[]`、链文件逐字不变；
 * - T15 `skip-batch` 现场：过期那一步读不到参数件 ⇒ 记 `skipped`、整轮 `skipped-batch`（不停在 `blocked`）；
 * - T16 flag 闸：`MEMORY_RUNTIME` 只有 `v2`／`charter` 开新路径，其余（含 `legacy`／不设）一律 legacy；
 * - T17 产品调用点：`ui-api.ts:postTurnWork` 里新路径在 flag 之后、legacy 原路仍在（`memoryV2TidyWireOf`
 *      与 `mergePreviousPeriods` 未被删）；
 * - T18 `_tmp/charter-tidy/readings.json` 落盘且逐字读回。
 *
 * ## 怎么跑（不依赖 `app/dist`、不 emit）
 * 就地转译要测的 `.ts` 到 `_tmp/charter-tidy/build/`（`typescript.transpileModule`，按相对 import 递归），
 * 再 `import()`。第三方包（`flexsearch`，经 `core/memory/token-index.ts` 进来）靠 build 目录里的
 * `node_modules` 目录联接解析到 `app/node_modules`。
 * 用法：`node app/scripts/check-charter-tidy-maintain.mjs`
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'charter-tidy');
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
  throw new Error(`[check-charter-tidy-maintain] 找不到 ${fromFile} 里 import 的 ${spec}`);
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
    throw new Error(`[check-charter-tidy-maintain] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

for (const entry of [
  'core/charter/index.ts',
  'core/charter/memory-tidy.ts',
  'core/charter/memory-maintain.ts',
  'adapters/charter-memory-write-wire.ts',
  'adapters/charter-memory-tidy-wire.ts',
]) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const charterCore = await load('core/charter/index.js');
const memoryWrite = await load('core/charter/memory-write.js');
const memoryTidy = await load('core/charter/memory-tidy.js');
const memoryMaintain = await load('core/charter/memory-maintain.js');
const writeWire = await load('adapters/charter-memory-write-wire.js');
const tidyWire = await load('adapters/charter-memory-tidy-wire.js');
const beliefWire = await load('adapters/belief-wire.js');
const chainWire = await load('adapters/expectation-chain-wire.js');
const blockchain = await load('core/memory/blockchain.js');
const indexStore = await load('core/memory/index-store.js');
const expectationChain = await load('core/memory/expectation-chain.js');

/* ── 夹具：同一逻辑日两段 ＋ 确定性时钟／词元／模型 ───────────────────────── */

const T1 = Math.floor(new Date(2026, 11, 1, 9, 5, 0).getTime() / 1000); // 2026-12-01 09:05（上午）
const T2 = Math.floor(new Date(2026, 11, 1, 15, 10, 0).getTime() / 1000); // 2026-12-01 15:10（下午）
const FIXED_MS = 1_800_000_000_000;
const LINES1 = ['用户：我回来了', '角色[分析]：他好像在生气', '角色：你回来了。'];
const LINES2 = ['用户：方案定了吗', '角色[分析]：他在等答复', '角色：明天下午定。'];
const DAY_KEY = '2026-12-01';
const SEG1 = `${DAY_KEY}#上午`;
const SEG2 = `${DAY_KEY}#下午`;
const PARAMS_FILE = path.join(ROOT, 'app', 'data', 'belief-params.json');
/** 确定性词元抽取（夹具用；与 B1 自检同一份取料口）。 */
const tokensOf = (line) => line.text.split(/[，。！？；：、,.!?;:\s]+/u).filter((token) => token.length >= 2).slice(0, 4);

/** 整理者给的桩（主题 → 段内句序号）：`工作` 挂第 1／2 句、`见面` 挂第 3 句。 */
const PEGS = [
  { peg: '工作', topic: '工作', entries: [{ segmentId: SEG1, sentences: [1, 2] }] },
  { peg: '见面', topic: '见面', entries: [{ segmentId: SEG1, sentences: [3] }] },
];

/** 夹具模型：段点提示词判「事件并闭合」，信念提示词给 `create`；逐次记下系统提示词头以便数调用。 */
function fakeLlmOf(log) {
  return {
    async complete(request) {
      const system = request.system;
      const user = request.messages.map((message) => message.content).join('\n');
      if (system.includes('整理者')) {
        const topic = /主题：(\S+)/u.exec(user)?.[1] ?? '未知';
        if (log !== null) log.push({ kind: 'expectation', topic });
        const ref = topic === '见面' ? `raw#${SEG1}#3` : `raw#${SEG1}#1`;
        return JSON.stringify({ points: [{ event: `${topic}这件事落定了`, refs: [ref] }], closes: true, why: '夹具：一段即闭合' });
      }
      const peg = /桩：(\S+)/u.exec(user)?.[1] ?? '未知';
      if (log !== null) log.push({ kind: 'belief', peg });
      return JSON.stringify({ action: 'create', text: `夹具信念：${peg}这件事他放在心里`, why: '夹具' });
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

const tidyOf = (fix, runId, extra = {}) => {
  const log = [];
  return tidyWire.runMemoryTidyCharter({
    runId,
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    pegs: PEGS,
    llm: fakeLlmOf(log),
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

const maintainOf = (fix, runId, nowEpochSeconds, extra = {}) => tidyWire.runMemoryMaintainCharter({
  runId,
  nowEpochSeconds,
  runsDir: fix.runsDir,
  topicStoreFile: fix.storeFile,
  chainFile: fix.chainFile,
  paramsFile: PARAMS_FILE,
  now: () => FIXED_MS,
  ...extra,
});

const statusesOf = (fix, runId) => charterCore.readStepLines(
  charterCore.runDirOf(fix.runsDir, runId), charterCore.NODE_IO,
).map((line) => `${line.stepId}:${line.status}`);
const envelopeOf = (file) => charterCore.readCharterOutput(file, charterCore.NODE_IO);
const pegsOfRef = (index, ref) => indexStore.indexEntryOf(index, ref).pegs;

/* ── T1 tidy 章程形状：五步写死 ─────────────────────────────────────────── */

const tidyInputOf = (fix, runId) => ({
  runId,
  runsDir: fix.runsDir,
  seg: SEG1,
  atEpochSeconds: T1,
  deadlineEpochSeconds: T1 + 120,
  pegs: PEGS,
  topicStoreFile: fix.storeFile,
  indexFile: fix.indexFile,
  chainFile: fix.chainFile,
  beliefStoreFile: fix.beliefStoreFile,
  paramsFile: PARAMS_FILE,
  readingsFile: fix.readingsFile,
});
const shapeFix = fixtureOf('shape');
const tidyDefinition = memoryTidy.memoryTidyCharterOf(tidyInputOf(shapeFix, 'run-shape'));
const tidyFiles = memoryTidy.memoryTidyFilesOf(tidyInputOf(shapeFix, 'run-shape'));
{
  const validated = charterCore.validateCharter(tidyDefinition, 'charter.daypart-tidy');
  check('T1a 章程 id/version 写死', validated.id === memoryTidy.MEMORY_TIDY_CHARTER_ID
    && validated.version === memoryTidy.MEMORY_TIDY_CHARTER_VERSION, validated.id);
  check('T1b 五步顺序写死：tidy.plan → peg.index → expectation.points → belief.round → chain.settle',
    same(validated.steps.map((step) => step.id),
      ['tidy.plan', 'peg.index', 'expectation.points', 'belief.round', 'chain.settle']),
    validated.steps.map((step) => step.id));
  check('T1c 能力名写死（memory.tidy.plan／memory.peg.index／memory.expectation.points／memory.belief.round／memory.chain.settle）',
    same(validated.steps.map((step) => step.capability), [
      'memory.tidy.plan', 'memory.peg.index', 'memory.expectation.points', 'memory.belief.round', 'memory.chain.settle',
    ]),
    validated.steps.map((step) => step.capability));
  check('T1d 五步失败处理都写死为 retry×2（用尽即 blocked，不静默跳过）',
    validated.steps.every((step) => step.onError.action === 'retry' && step.onError.maxAttempts === 2),
    validated.steps.map((step) => step.onError));
  check('T1e prev 串起来：第 2 步指计划件、第 3 步指挂桩件、第 4 步指段点件、第 5 步指信念件',
    validated.steps[1].params.prev === tidyFiles.planOutput
      && validated.steps[2].params.prev === tidyFiles.pegOutput
      && validated.steps[3].params.prev === tidyFiles.expectationOutput
      && validated.steps[4].params.prev === tidyFiles.beliefOutput,
    validated.steps.map((step) => step.params.prev));
  check('T1f 每步都声明读 ≥1 件、写 ≥1 件（模块只读／只写声明过的文件）',
    validated.steps.every((step) => step.inputs.length >= 1 && step.outputs.length >= 1),
    validated.steps.map((step) => ({ inputs: step.inputs, outputs: step.outputs })));
  check('T1g 五份封套落点在本 run 的 outputs/ 下（路径由 filesOf 算死，不在运行时拼）',
    validated.steps.every((step, index) => {
      const want = [tidyFiles.planOutput, tidyFiles.pegOutput, tidyFiles.expectationOutput, tidyFiles.beliefOutput, tidyFiles.settleOutput][index];
      return step.params.outputFile === want;
    }),
    validated.steps.map((step) => step.params.outputFile));
  check('T1h 计划件带整理者的桩（`工作`／`见面` 两个主题）',
    same(validated.steps[0].params.pegs.map((node) => node.peg), ['工作', '见面']),
    validated.steps[0].params.pegs.map((node) => node.peg));
}

/* ── T2 maintain 章程形状：两步、失败处理不同 ───────────────────────────── */

const maintainInputOf = (fix, runId, nowEpochSeconds) => ({
  runId,
  runsDir: fix.runsDir,
  nowEpochSeconds,
  topicStoreFile: fix.storeFile,
  chainFile: fix.chainFile,
  paramsFile: PARAMS_FILE,
});
const maintainDefinition = memoryMaintain.memoryMaintainCharterOf(maintainInputOf(shapeFix, 'run-shape-m', T2));
const maintainFiles = memoryMaintain.memoryMaintainFilesOf(maintainInputOf(shapeFix, 'run-shape-m', T2));
{
  const validated = charterCore.validateCharter(maintainDefinition, 'charter.memory-maintain');
  check('T2a 章程 id/version 写死', validated.id === memoryMaintain.MEMORY_MAINTAIN_CHARTER_ID
    && validated.version === memoryMaintain.MEMORY_MAINTAIN_CHARTER_VERSION, validated.id);
  check('T2b 两步顺序写死：merge.periods → chain.expire',
    same(validated.steps.map((step) => step.id), ['merge.periods', 'chain.expire']),
    validated.steps.map((step) => step.id));
  check('T2c 能力名写死（memory.merge.periods／memory.chain.expire）',
    same(validated.steps.map((step) => step.capability), ['memory.merge.periods', 'memory.chain.expire']),
    validated.steps.map((step) => step.capability));
  check('T2d **两步失败处理不同**：合并 retry×2（不丢粗块）／过期 skip-batch（等下一批）',
    validated.steps[0].onError.action === 'retry' && validated.steps[0].onError.maxAttempts === 2
      && validated.steps[1].onError.action === 'skip-batch',
    validated.steps.map((step) => step.onError));
  check('T2e prev 串起来：过期那一步指合并件', validated.steps[1].params.prev === maintainFiles.mergeOutput,
    validated.steps[1].params.prev);
}

/* ── T3 未知能力 ⇒ 加载时点名拒绝（负控制）──────────────────────────────── */

{
  const emptyRegistry = charterCore.createCapabilityRegistry();
  const scheduler = charterCore.createCharterScheduler({ registry: emptyRegistry, runsDir: shapeFix.runsDir });
  const rejectedTidy = throwsOf(() => scheduler.registerCharter(tidyDefinition, 'charter.daypart-tidy'));
  const scheduler2 = charterCore.createCharterScheduler({ registry: charterCore.createCapabilityRegistry(), runsDir: shapeFix.runsDir });
  const rejectedMaintain = throwsOf(() => scheduler2.registerCharter(maintainDefinition, 'charter.memory-maintain'));
  check('T3a tidy 章程用到没注册的能力 ⇒ 加载时抛并点名（memory.tidy.plan）',
    rejectedTidy.includes("'memory.tidy.plan'") && rejectedTidy.includes('未知能力'), rejectedTidy);
  check('T3b maintain 章程用到没注册的能力 ⇒ 加载时抛并点名（memory.merge.periods）',
    rejectedMaintain.includes("'memory.merge.periods'") && rejectedMaintain.includes('未知能力'), rejectedMaintain);
}

/* ── T4 夹具：先用同一条写口落块（记录 → 块 → 索引）───────────────────────── */

const fix = fixtureOf('fix');
const write1 = await writeTurn(fix, 'run-w1', LINES1, T1);
const write2 = await writeTurn(fix, 'run-w2', LINES2, T2);
const block1 = blockchain.blockOfSeg(diskOf(fix.storeFile).blocks ?? [], SEG1);
{
  check('T4a 夹具两轮写链都 completed', write1.outcome.status === 'completed' && write2.outcome.status === 'completed',
    [write1.outcome.status, write2.outcome.status]);
  check('T4b 夹具落了两块（上午／下午）', (diskOf(fix.storeFile).blocks ?? []).length === 2,
    (diskOf(fix.storeFile).blocks ?? []).map((block) => block.seg));
  check('T4c 上午那块 3 条条目、ref 是 raw#<seg>#<n>', block1 !== null && block1.entries.length === 3
    && same(block1.entries.map((entry) => entry.ref), [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`]),
    block1 === null ? null : block1.entries.map((entry) => entry.ref));
}
const block1HashBefore = block1 === null ? null : block1.hash;

/* ── T5 跑一轮 tidy（五步）──────────────────────────────────────────────── */

const run1 = await tidyOf(fix, 'run-tidy1');
const chainText1 = readText(fix.chainFile);
const beliefText1 = readText(fix.beliefStoreFile);
const indexText1 = readText(fix.indexFile);
{
  check('T5a 五步全 ok ⇒ status=completed', run1.outcome.status === 'completed', run1.outcome);
  check('T5b executed 五步顺序', same(run1.outcome.executed,
    ['tidy.plan', 'peg.index', 'expectation.points', 'belief.round', 'chain.settle']), run1.outcome.executed);
  check('T5c 台账五行全 ok', same(statusesOf(fix, 'run-tidy1'), [
    'tidy.plan:ok', 'peg.index:ok', 'expectation.points:ok', 'belief.round:ok', 'chain.settle:ok',
  ]), statusesOf(fix, 'run-tidy1'));
  const state = charterCore.readRunState(charterCore.runDirOf(fix.runsDir, 'run-tidy1'), charterCore.NODE_IO);
  check('T5d state.json 指到跑完（currentStepId=null）', state.status === 'completed' && state.currentStepId === null, state);
  const lines = charterCore.readStepLines(charterCore.runDirOf(fix.runsDir, 'run-tidy1'), charterCore.NODE_IO);
  check('T5e 台账行带 stepId/at/attempt（每步都落了盘）',
    lines.every((line) => line.stepId !== '' && Number.isInteger(line.at) && line.attempt === 1), lines);
  check('T5f 五份封套都在盘上', exists(run1.files.planOutput) && exists(run1.files.pegOutput)
    && exists(run1.files.expectationOutput) && exists(run1.files.beliefOutput) && exists(run1.files.settleOutput),
  run1.files);
  const planEnvelope = envelopeOf(run1.files.planOutput);
  const pegEnvelope = envelopeOf(run1.files.pegOutput);
  const expectationEnvelope = envelopeOf(run1.files.expectationOutput);
  const beliefEnvelope = envelopeOf(run1.files.beliefOutput);
  const settleEnvelope = envelopeOf(run1.files.settleOutput);
  check('T5g 封套里的因果：plan.prev=null、后四步各指上一步产出',
    planEnvelope.prev === null && pegEnvelope.prev === run1.files.planOutput
      && expectationEnvelope.prev === run1.files.pegOutput && beliefEnvelope.prev === run1.files.expectationOutput
      && settleEnvelope.prev === run1.files.beliefOutput,
    [planEnvelope.prev, pegEnvelope.prev, expectationEnvelope.prev, beliefEnvelope.prev, settleEnvelope.prev]);
  check('T5h 封套带 at（注入时钟）与 runId/stepId',
    [planEnvelope, pegEnvelope, expectationEnvelope, beliefEnvelope, settleEnvelope]
      .every((envelope) => envelope.at === FIXED_MS && envelope.runId === 'run-tidy1'),
    [planEnvelope.at, planEnvelope.runId]);
  check('T5i 计划件记下段与块（blockId 指回块链）',
    run1.plan !== null && run1.plan.seg === SEG1 && run1.plan.blockId === block1.id, run1.plan);
  check('T5j 计划件带索引写单 3 条 ＋ 判段材料 3 条',
    run1.plan !== null && run1.plan.pegWrites.length === 3 && run1.plan.facts.length === 3,
    run1.plan === null ? null : { writes: run1.plan.pegWrites.length, facts: run1.plan.facts.length });

  /* ── T6 挂桩（只改索引的 pegs）──────────────────────────────────────── */
  const indexAfter1 = diskOf(fix.indexFile);
  const block1After = blockchain.blockOfSeg(diskOf(fix.storeFile).blocks ?? [], SEG1);
  check('T6a 索引里 ref 1／2 挂 `工作`、ref 3 挂 `见面`',
    same(pegsOfRef(indexAfter1, `raw#${SEG1}#1`), ['工作'])
      && same(pegsOfRef(indexAfter1, `raw#${SEG1}#2`), ['工作'])
      && same(pegsOfRef(indexAfter1, `raw#${SEG1}#3`), ['见面']),
    [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`].map((ref) => pegsOfRef(indexAfter1, ref)));
  check('T6b 挂桩不碰块（上午块 hash 前后相同）', block1After !== null && block1After.hash === block1HashBefore,
    { before: block1HashBefore, after: block1After === null ? null : block1After.hash });
  check('T6c 挂桩读数：writes=3、indexWritten=true、readBackEquals=true',
    run1.peg !== null && run1.peg.writes === 3 && run1.peg.indexWritten === true && run1.peg.readBackEquals === true,
    run1.peg);
  check('T6d 计划件没报缺口（桩的句序号都在块里）', run1.plan !== null && run1.plan.gaps.length === 0,
    run1.plan === null ? null : run1.plan.gaps);

  /* ── T7 期待段点 ───────────────────────────────────────────────────── */
  const chains1 = diskOf(fix.chainFile).chains ?? [];
  check('T7a 链文件里两条链（`工作`／`见面`）', chains1.length === 2 && same(chains1.map((chain) => chain.topic).sort(), ['工作', '见面']),
    chains1.map((chain) => chain.topic));
  check('T7b 每条链各 1 段，段点时刻＝本段时刻', chains1.every((chain) => chain.points.length === 1
    && chain.points[0].at === T1 && chain.points[0].judgedBy === '整理者'), chains1.map((chain) => chain.points));
  check('T7c 每条链都闭合（模型判 `closes:true`）',
    chains1.every((chain) => chain.status === 'closed' && chain.closedAt === T1), chains1.map((chain) => chain.status));
  check('T7d 段点读数：points=2、closed 两条、written=true',
    run1.expectation !== null && run1.expectation.points === 2 && run1.expectation.closed.length === 2
      && run1.expectation.written === true, run1.expectation);
  check('T7e 模型只为两个主题各判一次（段点 2 次调用）',
    run1.llmLog.filter((item) => item.kind === 'expectation').length === 2, run1.llmLog);

  /* ── T8 信念 ──────────────────────────────────────────────────────── */
  const beliefs1 = diskOf(fix.beliefStoreFile).beliefs ?? [];
  check('T8a 信念库每桩一条（两条）', beliefs1.length === 2 && same(beliefs1.map((belief) => belief.peg).sort(), ['工作', '见面']),
    beliefs1.map((belief) => ({ peg: belief.peg, text: belief.text })));
  check('T8b 信念读数：calls=2、created 两条、settleChainIds 两条',
    run1.belief !== null && run1.belief.calls === 2 && run1.belief.created.length === 2
      && run1.belief.settleChainIds.length === 2, run1.belief);
  check('T8c 模型只为两个桩各调一次（信念 2 次调用）',
    run1.llmLog.filter((item) => item.kind === 'belief').length === 2, run1.llmLog);

  /* ── T9 结账 ──────────────────────────────────────────────────────── */
  const chainsAfterSettle = diskOf(fix.chainFile).chains ?? [];
  check('T9a 两条闭合链都结了账（settledAt 非空）',
    chainsAfterSettle.every((chain) => chain.settledAt === T1), chainsAfterSettle.map((chain) => chain.settledAt));
  check('T9b 结账读数：settled 两条、written=true',
    run1.settle !== null && run1.settle.settled.length === 2 && run1.settle.written === true, run1.settle);
  check('T9c 折给 ui-api 的读数形状对（pegWrites=3、belief.calls=2、settled 两条）',
    (() => {
      const projection = tidyWire.memoryTidyReadingOf(run1);
      return projection.seg === SEG1 && projection.blockId === block1.id && projection.pegWrites === 3
        && projection.indexWritten === true && projection.chains.points === 2
        && projection.belief?.calls === 2 && projection.settled.length === 2;
    })(), tidyWire.memoryTidyReadingOf(run1));
}

/* ── T10 幂等（同 runId）────────────────────────────────────────────────── */

{
  const again = await tidyOf(fix, 'run-tidy1');
  check('T10a completed 的 run 再跑 ⇒ 一发请求都不发（executed=[]）',
    same(again.outcome.executed, []) && again.outcome.status === 'completed', again.outcome);
  check('T10b 索引逐字未变（不重复挂桩）', readText(fix.indexFile) === indexText1, sha256(readText(fix.indexFile)));
  check('T10c 链文件逐字未变（不重复段点／结账）', readText(fix.chainFile) === chainText1, sha256(readText(fix.chainFile)));
  check('T10d 信念库逐字未变（不重复信念）', readText(fix.beliefStoreFile) === beliefText1, sha256(readText(fix.beliefStoreFile)));
  check('T10e 台账不因重跑多行', statusesOf(fix, 'run-tidy1').length === 5, statusesOf(fix, 'run-tidy1').length);
}

/* ── T11 幂等（换 runId、同输入）────────────────────────────────────────── */

{
  const before = {
    indexText: readText(fix.indexFile),
    chainText: readText(fix.chainFile),
    beliefText: readText(fix.beliefStoreFile),
    blocks: (diskOf(fix.storeFile).blocks ?? []).length,
  };
  const rerun = await tidyOf(fix, 'run-tidy1-again');
  check('T11a 新 run 同输入再跑 ⇒ completed', rerun.outcome.status === 'completed', rerun.outcome);
  check('T11b 索引逐字未变（withPegOf 幂等）', readText(fix.indexFile) === before.indexText, '索引被改');
  check('T11c 链逐字未变（同主题同段不再判，0 段点）',
    readText(fix.chainFile) === before.chainText
      && rerun.expectation !== null && rerun.expectation.points === 0 && rerun.expectation.written === false,
    rerun.expectation);
  check('T11d 信念库逐字未变（代码门：备忘已前进 ⇒ 一个模型都不调）',
    readText(fix.beliefStoreFile) === before.beliefText
      && rerun.belief !== null && rerun.belief.calls === 0, rerun.belief);
  check('T11e 块链未变（整理不写块）', (diskOf(fix.storeFile).blocks ?? []).length === before.blocks,
    (diskOf(fix.storeFile).blocks ?? []).length);
  check('T11f 结账不重复（settleChainIds 空 ⇒ settled 空）',
    rerun.settle !== null && rerun.settle.settled.length === 0 && rerun.settle.written === false, rerun.settle);
  check('T11g 新 run 同输入再跑 ⇒ 一次模型调用都没有（同主题同段不再判、信念门不过门）',
    rerun.llmLog.length === 0, rerun.llmLog);
}

/* ── T12 断电续跑（第 3 步写封套时硬失败）───────────────────────────────── */

const crashFix = fixtureOf('crash');
{
  await writeTurn(crashFix, 'run-cw', LINES1, T1);
  const crashIo = {
    ...charterCore.NODE_IO,
    writeFileSync: (file, text) => {
      if (file.includes('expectation.points.json')) throw new Error('simulated power loss：段点封套写不进去');
      charterCore.NODE_IO.writeFileSync(file, text);
    },
  };
  const crashedLog = [];
  const crashed = await tidyWire.runMemoryTidyCharter({
    runId: 'run-tidy-crash',
    seg: SEG1,
    atEpochSeconds: T1,
    deadlineEpochSeconds: T1 + 120,
    pegs: PEGS,
    llm: fakeLlmOf(crashedLog),
    runsDir: crashFix.runsDir,
    topicStoreFile: crashFix.storeFile,
    indexFile: crashFix.indexFile,
    chainFile: crashFix.chainFile,
    beliefStoreFile: crashFix.beliefStoreFile,
    paramsFile: PARAMS_FILE,
    readingsFile: crashFix.readingsFile,
    now: () => FIXED_MS,
    io: crashIo,
  });
  const crashedLines = statusesOf(crashFix, 'run-tidy-crash');
  check('T12a 段点封套写不进去 ⇒ 章程写的 retry 用尽后停在 blocked（第 3 步）',
    crashed.outcome.status === 'blocked' && crashed.outcome.stoppedAtStepId === 'expectation.points',
    { status: crashed.outcome.status, stoppedAt: crashed.outcome.stoppedAtStepId });
  check('T12b 台账留 retry ＋ failed（可复盘，不静默）',
    same(crashedLines, ['tidy.plan:ok', 'peg.index:ok', 'expectation.points:retry', 'expectation.points:failed']),
    crashedLines);
  check('T12c 重试没有为同一主题重复判段（模型只判 2 次，不是 4 次）',
    crashedLog.filter((item) => item.kind === 'expectation').length === 2, crashedLog);
  const crashedChains = diskOf(crashFix.chainFile).chains ?? [];
  check('T12d 断电时链已落盘（每主题 1 段，没被重试写两遍）',
    crashedChains.length === 2 && crashedChains.every((chain) => chain.points.length === 1),
    crashedChains.map((chain) => chain.points.length));
  check('T12e 断电时后续两步一件文件都没写（信念库／结账封套都没出现）',
    !exists(crashFix.beliefStoreFile) && !exists(crashed.files.settleOutput),
    { beliefs: exists(crashFix.beliefStoreFile), settle: exists(crashed.files.settleOutput) });

  // 重启：同一 runId、正常 io ⇒ 从最后一条 ok 的下一步续跑。
  const restarted = await tidyOf(crashFix, 'run-tidy-crash');
  const restartedChains = diskOf(crashFix.chainFile).chains ?? [];
  const restartedIndex = diskOf(crashFix.indexFile);
  check('T12f 重启后续跑 ⇒ completed，从第 3 步接着跑（前两步不重发）',
    restarted.outcome.status === 'completed' && restarted.outcome.resumed === true
      && same(restarted.outcome.executed, ['expectation.points', 'belief.round', 'chain.settle']),
    { status: restarted.outcome.status, resumed: restarted.outcome.resumed, executed: restarted.outcome.executed });
  check('T12g 续跑不重复写段点（每主题仍是 1 段）',
    restartedChains.length === 2 && restartedChains.every((chain) => chain.points.length === 1),
    restartedChains.map((chain) => chain.points.length));
  check('T12h 续跑不重复挂桩（每个 ref 的 pegs 仍是一条）',
    [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`].every((ref) => pegsOfRef(restartedIndex, ref).length === 1),
    [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`].map((ref) => pegsOfRef(restartedIndex, ref)));
  check('T12i 续跑之后的台账：第 3 步 ok、第 4／5 步 ok（五步各一行 ok ＋ 一行重试痕迹）',
    same(statusesOf(crashFix, 'run-tidy-crash'), [
      'tidy.plan:ok', 'peg.index:ok', 'expectation.points:retry', 'expectation.points:failed',
      'expectation.points:ok', 'belief.round:ok', 'chain.settle:ok',
    ]), statusesOf(crashFix, 'run-tidy-crash'));
  check('T12j 续跑这一段模型只为信念调 2 次（段点没再判）',
    restarted.llmLog.filter((item) => item.kind === 'expectation').length === 0
      && restarted.llmLog.filter((item) => item.kind === 'belief').length === 2, restarted.llmLog);
}

/* ── T13／T14／T15 维护章程：合并 → 过期 ─────────────────────────────────── */

const maintFix = fixtureOf('maintain');
{
  await writeTurn(maintFix, 'run-mw1', LINES1, T1);
  await writeTurn(maintFix, 'run-mw2', LINES2, T2);
  const before = diskOf(maintFix.storeFile).blocks ?? [];
  // 过期夹具：一条 40 天没活动、**还开着**的链（用同一份判段函数造，不手写磁盘形状；闭合的链不再过期）。
  const chainParams = beliefWire.loadBeliefParams(PARAMS_FILE);
  const oldAt = T1 - 40 * 86400;
  const judged = await chainWire.judgeExpectationPoints({
    llm: {
      async complete() {
        return JSON.stringify({ points: [{ event: '旧事一桩还没结论', refs: [`raw#${SEG1}#1`] }], closes: false, why: '夹具：留一条开着的链' });
      },
    },
    deadline: { __kind: 'timestamp', epochSeconds: oldAt + 60 },
    topic: '旧事',
    chain: null,
    lines: [{ ref: `raw#${SEG1}#1`, at: oldAt, text: '旧事一桩' }],
    at: oldAt,
    params: chainParams,
  });
  chainWire.writeExpectationChainStore(
    maintFix.chainFile,
    {
      kind: expectationChain.EXPECTATION_CHAIN_KIND,
      version: expectationChain.EXPECTATION_CHAIN_VERSION,
      chains: [judged.chain],
    },
    oldAt,
    chainParams,
  );
  const chainTextBefore = readText(maintFix.chainFile);
  check('T13a 夹具：两个时段块 ＋ 一条 40 天没活动的链',
    before.length === 2 && before.every((block) => block.level === '时段')
      && (diskOf(maintFix.chainFile).chains ?? []).length === 1,
    { blocks: before.length, chains: (diskOf(maintFix.chainFile).chains ?? []).length });

  const m1 = await maintainOf(maintFix, 'run-m1', T2);
  const afterMerge = diskOf(maintFix.storeFile).blocks ?? [];
  const dayBlock = afterMerge.find((block) => block.level === '天') ?? null;
  check('T13b 合并那一步 ok ⇒ 两步全 completed', m1.outcome.status === 'completed'
    && same(m1.outcome.executed, ['merge.periods', 'chain.expire']), m1.outcome);
  check('T13c 合出 1 个天块（吃掉两个时段块）', dayBlock !== null && dayBlock.mergedFrom.length === 2
    && afterMerge.length === 6, { blocks: afterMerge.length, mergedFrom: dayBlock === null ? null : dayBlock.mergedFrom });
  check('T13d 源块 hash 一个都没变（「原块一字不改」）',
    same(before.map((block) => block.hash), afterMerge.filter((block) => block.level === '时段').map((block) => block.hash)),
    afterMerge.map((block) => `${block.level}:${block.hash.slice(0, 8)}`));
  check('T13e 合并读数：merged=4（天／周／月／年各补一块）、天层 mergedBlocks=1／entries=6',
    m1.merge !== null && m1.merge.merged === 4
      && m1.merge.levels.find((level) => level.level === '天')?.mergedBlocks === 1
      && m1.merge.levels.find((level) => level.level === '天')?.entries === 6, m1.merge);
  const chainsAfterExpire = diskOf(maintFix.chainFile).chains ?? [];
  check('T14a 40 天没活动的链被废弃（status=abandoned）',
    chainsAfterExpire.length === 1 && chainsAfterExpire[0].status === 'abandoned', chainsAfterExpire.map((chain) => chain.status));
  check('T14b 过期读数：expired 一条、written=true',
    m1.expire !== null && m1.expire.expired.length === 1 && m1.expire.written === true, m1.expire);

  const mergedStoreText = readText(maintFix.storeFile);
  const expiredChainText = readText(maintFix.chainFile);
  const m2 = await maintainOf(maintFix, 'run-m2', T2);
  check('T13f 再跑一轮：不重复合并（merged=0、块链逐字不变）',
    m2.merge !== null && m2.merge.merged === 0 && readText(maintFix.storeFile) === mergedStoreText,
    { merged: m2.merge === null ? null : m2.merge.merged });
  check('T14c 再跑一轮：没有可废弃的链（expired:[]、链文件逐字不变、一个字节都没写）',
    m2.expire !== null && m2.expire.expired.length === 0 && m2.expire.written === false
      && readText(maintFix.chainFile) === expiredChainText, m2.expire);

  const m3 = await maintainOf(maintFix, 'run-m3', T2, { paramsFile: path.join(OUT, 'no-such-params.json') });
  const m3Lines = statusesOf(maintFix, 'run-m3');
  check('T15a 过期那一步读不到参数件 ⇒ 记 skipped、整轮 skipped-batch（不是 blocked）',
    m3.outcome.status === 'skipped-batch' && m3.outcome.stoppedAtStepId === 'chain.expire',
    { status: m3.outcome.status, stoppedAt: m3.outcome.stoppedAtStepId });
  check('T15b 台账现场：合并 ok ＋ 过期 skipped（两种失败处理各归各的步子）',
    same(m3Lines, ['merge.periods:ok', 'chain.expire:skipped']), m3Lines);
  check('T15c 过期那一步真没写链文件（skip-batch 之后不静默改数据）',
    readText(maintFix.chainFile) === expiredChainText, '链文件被改');
  check('T13g 合并读数折给 ui-api：形状与 legacy 同款',
    (() => {
      const projection = tidyWire.memoryMaintainMergeReadingOf(m1);
      return projection !== null && projection.now === T2 && projection.merged === 4
        && projection.levels.length === 4;
    })(), tidyWire.memoryMaintainMergeReadingOf(m1));
}

/* ── T16 flag 闸 ────────────────────────────────────────────────────────── */

const flagOn = [...tidyWire.MEMORY_TIDY_FLAG_VALUES];
const flagOff = ['legacy', '', '1', 'on', 'true', 'V2', ' v2', 'charter '];
{
  check('T16a MEMORY_RUNTIME=v2／charter ⇒ 开新路径（与 B1 同一份口径）',
    same(flagOn, ['v2', 'charter'])
      && flagOn.every((value) => tidyWire.memoryTidyCharterEnabled({ MEMORY_RUNTIME: value }) === true), flagOn);
  check('T16b 其余（含不设／legacy／1／on）⇒ 一律 legacy',
    tidyWire.memoryTidyCharterEnabled({}) === false
      && flagOff.every((value) => tidyWire.memoryTidyCharterEnabled({ MEMORY_RUNTIME: value }) === false), flagOff);
}

/* ── T17 产品调用点：ui-api 的 flag 闸 ＋ legacy 原路 ─────────────────────── */

let uiApiWiring = null;
{
  const uiApi = readText(path.join(SRC, 'adapters', 'ui-api.ts'));
  const importAt = uiApi.indexOf("from './charter-memory-tidy-wire.js'");
  const flagAt = uiApi.indexOf('const memoryCharter = memoryWriteCharterEnabled()');
  const tidyCharterAt = uiApi.indexOf('await runMemoryTidyCharter({');
  const maintainCharterAt = uiApi.indexOf('await runMemoryMaintainCharter({');
  const legacyTidyAt = uiApi.indexOf('memoryV2Tidy = await memoryV2TidyWireOf({');
  const legacyMergeAt = uiApi.indexOf('memoryV2Merge = mergePreviousPeriods({ now: nowSeconds })');
  uiApiWiring = {
    importsWire: importAt > 0,
    flagGateAt: flagAt,
    tidyCharterAt,
    maintainCharterAt,
    legacyTidyAt,
    legacyMergeAt,
    legacyTidyShapeIntact: uiApi.includes('blockId: memoryV2Tidy.blockId,') && uiApi.includes('pegWrites: memoryV2Tidy.pegWrites,'),
  };
  check('T17a ui-api 从章程 wire 取新路径入口（产品调用点存在）', importAt > 0, uiApiWiring);
  check('T17b tidy 章程在 flag 之后（flag 开才走章程）',
    flagAt > 0 && tidyCharterAt > flagAt, { flagAt, tidyCharterAt });
  check('T17c maintain 章程在 flag 之后', flagAt > 0 && maintainCharterAt > flagAt, { flagAt, maintainCharterAt });
  check('T17d legacy 原路仍在：`memoryV2TidyWireOf` 在 flag 之后',
    legacyTidyAt > flagAt, { flagAt, legacyTidyAt });
  check('T17e legacy 原路仍在：`mergePreviousPeriods` 的调用行没被删',
    legacyMergeAt > 0, { legacyMergeAt });
  check('T17f 回给页面的读数形状没改（仍读 memoryV2Tidy.* 那几格）', uiApiWiring.legacyTidyShapeIntact, uiApiWiring);
}

/* ── T18 readings 落盘 ＋ 逐字读回 ──────────────────────────────────────── */

{
  const readingsFile = path.join(OUT, 'readings.json');
  const indexFinal = diskOf(fix.indexFile);
  const chainsFinal = diskOf(fix.chainFile).chains ?? [];
  const beliefsFinal = diskOf(fix.beliefStoreFile).beliefs ?? [];
  const readings = {
    task: 'b2-tidy-maintain',
    tidy: {
      charterId: memoryTidy.MEMORY_TIDY_CHARTER_ID,
      charterVersion: memoryTidy.MEMORY_TIDY_CHARTER_VERSION,
      capabilities: memoryTidy.MEMORY_TIDY_CAPABILITIES,
      steps: ['tidy.plan', 'peg.index', 'expectation.points', 'belief.round', 'chain.settle'],
      onError: memoryTidy.MEMORY_TIDY_ON_ERROR,
      files: {
        plan: path.relative(ROOT, run1.files.planOutput).replace(/\\/gu, '/'),
        peg: path.relative(ROOT, run1.files.pegOutput).replace(/\\/gu, '/'),
        expectation: path.relative(ROOT, run1.files.expectationOutput).replace(/\\/gu, '/'),
        belief: path.relative(ROOT, run1.files.beliefOutput).replace(/\\/gu, '/'),
        settle: path.relative(ROOT, run1.files.settleOutput).replace(/\\/gu, '/'),
      },
    },
    maintain: {
      charterId: memoryMaintain.MEMORY_MAINTAIN_CHARTER_ID,
      charterVersion: memoryMaintain.MEMORY_MAINTAIN_CHARTER_VERSION,
      capabilities: memoryMaintain.MEMORY_MAINTAIN_CAPABILITIES,
      steps: ['merge.periods', 'chain.expire'],
      onError: memoryMaintain.MEMORY_MAINTAIN_ON_ERROR,
    },
    runs: {
      tidy1: statusesOf(fix, 'run-tidy1'),
      tidy1Again: statusesOf(fix, 'run-tidy1-again'),
      crash: statusesOf(crashFix, 'run-tidy-crash'),
      maintain1: statusesOf(maintFix, 'run-m1'),
      maintain2: statusesOf(maintFix, 'run-m2'),
      maintainSkipBatch: statusesOf(maintFix, 'run-m3'),
    },
    readings: {
      seg: SEG1,
      blockId: block1.id,
      blockHash: block1.hash,
      pegs: [
        { ref: `raw#${SEG1}#1`, pegs: pegsOfRef(indexFinal, `raw#${SEG1}#1`) },
        { ref: `raw#${SEG1}#2`, pegs: pegsOfRef(indexFinal, `raw#${SEG1}#2`) },
        { ref: `raw#${SEG1}#3`, pegs: pegsOfRef(indexFinal, `raw#${SEG1}#3`) },
      ],
      chains: chainsFinal.map((chain) => ({
        id: chain.id,
        topic: chain.topic,
        status: chain.status,
        points: chain.points.length,
        settledAt: chain.settledAt,
      })),
      beliefs: beliefsFinal.map((belief) => ({ peg: belief.peg, text: belief.text })),
      tidyRun: tidyWire.memoryTidyReadingOf(run1),
    },
    fingerprints: {
      index: sha256(readText(fix.indexFile)),
      chains: sha256(readText(fix.chainFile)),
      beliefs: sha256(readText(fix.beliefStoreFile)),
    },
    uiApiWiring,
    flagValues: { on: flagOn, off: flagOff },
    results: checks,
    pass,
    fail,
  };
  const text = `${JSON.stringify(readings, null, 2)}\n`;
  fs.writeFileSync(readingsFile, text, 'utf8');
  check('T18a readings.json 落盘且逐字读回', readText(readingsFile) === text, readText(readingsFile).length);
  check('T18b readings.json 有判据明细（≥ 45 条）', readings.results.length >= 45, readings.results.length);
  check('T18c readings.json 记下了断电续跑的台账现场',
    same(readings.runs.crash, [
      'tidy.plan:ok', 'peg.index:ok', 'expectation.points:retry', 'expectation.points:failed',
      'expectation.points:ok', 'belief.round:ok', 'chain.settle:ok',
    ]), readings.runs.crash);
  check('T18d readings.json 记下了两步不同的失败处理（retry／skip-batch）',
    readings.maintain.onError.merge.action === 'retry' && readings.maintain.onError.expire.action === 'skip-batch',
    readings.maintain.onError);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-tidy-maintain：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
