#!/usr/bin/env node
/**
 * app/scripts/check-charter-tidy-maintain.mjs —— 〔B2／B5b／B7〕**`charter.daypart-tidy`／
 * `charter.memory-maintain`** 自检
 *
 * 判据（任一 FAIL ⇒ exit 1），对应 `docs/plan-memory-v2-mainline.md` §三／§五／§十一（修订口径，权威）／§十：
 * - T1 章程形状：tidy **两步**写死（`tidy.plan` → `peg.index`，B5b 拆链后的口径）、能力名、`retry`×2、
 *      `prev` 串起来、每步声明读／写的文件；**期待／信念已移出本章程**（`params` 里没有链／信念／llm 进料口）；
 * - T2 maintain 形状：两步写死、**两步失败处理不同**（合并 `retry`×2／过期 `skip-batch`）、`prev` 串起来；
 * - T3 未知能力点名拒绝（章程用到系统没有的能力 ⇒ 加载时抛并点名）；
 * - T4 夹具：先跑 B1 的 `charter.memory-write` 落下块与索引（同一套写口，不另造一份夹具真相）；
 * - T5 跑一轮 tidy（两步）：两步全 ok、台账两行、`state.json` completed、两份封套带 `at/runId/stepId/prev`；
 * - T6 挂桩：`memory-index.json` 里 `entries[].pegs` 按 `raw#<seg>#<n>` 挂上（块 hash 前后不变）；
 * - T7 期待独立链（`charter.memory-expectation`）：本段原文 ⇒ 建链、段点 ref 指块条目；续接／闭合细节由
 *      `check-charter-three-chains` 的 T4／T5／T8 与 `check-charter-expectation-e2e` 覆盖；30 天过期由本文件
 *      T14（40 天废弃）与 `check-charter-recall` 的 31 天投影覆盖；本件只钉「它不再是 tidy 的步骤、真的另起一次 run」；
 * - T8 信念汇总（`charter.memory-belief`）：每桩一条（`create`），读数 `calls＝桩数`；继承清单两桩齐；
 * - T9 结账：**开着的链不结账**（负控制）；续接闭合之后那一条链随信念产出结账（`settledAt` 非空）；
 * - T10 幂等（同 roundId）：重跑 ⇒ 三条链一发请求都不发、索引／链／信念三份文件逐字不变；
 * - T11 幂等（换 roundId 同输入）：索引 pegs 不重复、链段点不重复、信念不重复、结账不重复；
 * - T12 **断电续跑（两步之间）**：在第 2 步写封套时硬失败 ⇒ 章程写死的 `retry` 用尽后 `blocked`；
 *      重启后**从第 2 步续跑**；断言挂桩不重复、块 hash 不变；且 tidy 章程**从不碰**链文件／信念库；
 * - T13 维护章程合并：两个时段块 ⇒ 合出 1 个天块（源块 hash 不变）；再跑 ⇒ `merged=0`、块链逐字不变；
 * - T14 维护章程过期：40 天没活动的链 ⇒ `abandoned`；再跑 ⇒ `expired:[]`、链文件逐字不变；
 * - T15 `skip-batch` 现场：过期那一步读不到参数件 ⇒ 记 `skipped`、整轮 `skipped-batch`（不停在 `blocked`）；
 * - T16 flag 闸：`MEMORY_RUNTIME` 只有 `v2`／`charter` 开新路径，其余（含 `legacy`／不设）一律 legacy；
 * - T17 产品调用点：`ui-api.ts:postTurnWork` 里新路径在 flag 之后（三条链直跑／入队两处）、
 *      legacy 原路仍在（`memoryV2TidyWireOf` 与 `mergePreviousPeriods` 未被删）；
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
import { readUiApiSource } from './ui-api-source.mjs';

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
  'core/charter/memory-expectation.ts',
  'core/charter/memory-belief.ts',
  'core/charter/memory-maintain.ts',
  'adapters/charter-memory-write-wire.ts',
  'adapters/charter-memory-tidy-wire.ts',
]) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const charterCore = await load('core/charter/index.js');
const memoryTidy = await load('core/charter/memory-tidy.js');
const memoryExpectation = await load('core/charter/memory-expectation.js');
const memoryBelief = await load('core/charter/memory-belief.js');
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

/**
 * 夹具模型（三条链共用一份，按 system 分流）：
 * - 期待（system 含「阅读理解者」）：材料里没有开链 ⇒ 冒一件新事（建链）；
 *   有开链且本段写到「明天下午定」⇒ 续上并闭合（段点 ref 指本段第 3 句）；
 * - 信念（system 含「信念汇总」）：给 `create`。
 * 逐次记下调用（读数用）。
 */
function fakeLlmOf(log) {
  return {
    async complete(request) {
      const system = request.system;
      const user = request.messages.map((message) => message.content).join('\n');
      if (system.includes('阅读理解者')) {
        const chainId = /### 链 ([^\s｜]+)｜/u.exec(user)?.[1] ?? null;
        if (log !== null) log.push({ kind: 'expectation', chainId });
        if (chainId !== null && user.includes('明天下午定')) {
          return JSON.stringify({
            chains: [{ chainId, continues: true, closes: true, event: '方案明天下午定', refs: [`raw#${SEG2}#3`], why: '夹具：同一件方案的事有了答复' }],
            newEvents: [],
            why: '夹具：续上并闭合',
          });
        }
        return JSON.stringify({
          chains: [],
          newEvents: [{ event: '工作这件事落定了', refs: [`raw#${SEG1}#2`], topic: '工作落定', at: T1 }],
          why: '夹具：冒出一件新事',
        });
      }
      const peg = /桩：(\S+)/u.exec(user)?.[1] ?? '未知';
      const lastMaterialRefs = [...user.matchAll(/raw#[^\s，、）()\[\]"']*/gu)].map((hit) => hit[0].trim());
      if (log !== null) log.push({ kind: 'belief', peg });
      // 这个桩上已有信念 ⇒ 只能 replace（否则 create 会被 `applyBelief` 拒掉，那是夹具写错不是代码错）。
      if (system.includes('现在的信念是')) {
        /* 〔2026-12-09〕refs 现在过**引用闸**（材料里没有的 ref 会被拒）⇒ 夹具必须用材料里真有的 ref。 */
        if (lastMaterialRefs.length === 0) throw new Error('夹具：看不到材料里的 ref（提示词里应有「ref=…」）');
        return JSON.stringify({ action: 'replace', text: `夹具信念（替换）：${peg}这件事有了结论`, why: '夹具：替换', refs: [lastMaterialRefs[0]] });
      }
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

/** 跑一轮三条链（挂桩 → 期待 → 信念；与 `ui-api.ts` 直跑那条路同一个口）。 */
const roundOf = (fix, roundId, seg, atEpochSeconds, pegs, extra = {}) => {
  const log = [];
  return tidyWire.runMemoryTidyThreeChains({
    roundId,
    seg,
    atEpochSeconds,
    deadlineEpochSeconds: atEpochSeconds + 120,
    pegs,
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

/* ── T1 tidy 章程形状：两步写死 ─────────────────────────────────────────── */

const tidyInputOf = (fix, runId) => ({
  runId,
  runsDir: fix.runsDir,
  seg: SEG1,
  atEpochSeconds: T1,
  pegs: PEGS,
  topicStoreFile: fix.storeFile,
  indexFile: fix.indexFile,
});
const shapeFix = fixtureOf('shape');
const tidyDefinition = memoryTidy.memoryTidyCharterOf(tidyInputOf(shapeFix, 'run-shape'));
const tidyFiles = memoryTidy.memoryTidyFilesOf(tidyInputOf(shapeFix, 'run-shape'));
{
  const validated = charterCore.validateCharter(tidyDefinition, 'charter.daypart-tidy');
  check('T1a 章程 id/version 写死', validated.id === memoryTidy.MEMORY_TIDY_CHARTER_ID
    && validated.version === memoryTidy.MEMORY_TIDY_CHARTER_VERSION, { id: validated.id, version: validated.version });
  check('T1b **两步**顺序写死：tidy.plan → peg.index（B5b 拆链后的口径；期待／信念不再在本章程里）',
    same(validated.steps.map((step) => step.id), ['tidy.plan', 'peg.index']),
    validated.steps.map((step) => step.id));
  check('T1c 能力名写死（memory.tidy.plan／memory.peg.index）',
    same(validated.steps.map((step) => step.capability), ['memory.tidy.plan', 'memory.peg.index']),
    validated.steps.map((step) => step.capability));
  check('T1d 两步失败处理都写死为 retry×2（用尽即 blocked，不静默跳过）',
    validated.steps.every((step) => step.onError.action === 'retry' && step.onError.maxAttempts === 2),
    validated.steps.map((step) => step.onError));
  check('T1e prev 串起来：第 2 步指计划件', validated.steps[1].params.prev === tidyFiles.planOutput,
    validated.steps.map((step) => step.params.prev));
  check('T1f 每步都声明读 ≥1 件、写 ≥1 件（模块只读／只写声明过的文件）',
    validated.steps.every((step) => step.inputs.length >= 1 && step.outputs.length >= 1),
    validated.steps.map((step) => ({ inputs: step.inputs, outputs: step.outputs })));
  check('T1g 两份封套落点在本 run 的 outputs/ 下（路径由 filesOf 算死，不在运行时拼）',
    validated.steps.every((step, index) => {
      const want = [tidyFiles.planOutput, tidyFiles.pegOutput][index];
      return step.params.outputFile === want;
    }),
    validated.steps.map((step) => step.params.outputFile));
  check('T1h 计划件带整理者的桩（`工作`／`见面` 两个主题）',
    same(validated.steps[0].params.pegs.map((node) => node.peg), ['工作', '见面']),
    validated.steps[0].params.pegs.map((node) => node.peg));
  // 拆链的边界：tidy 的进料口里没有链文件／信念库／参数件／模型端口（不是「读了不用」，是根本没有）。
  // 三本新章程各自一步／两步的形状由 `check-charter-three-chains` 的 T1a–T1j 逐字钉着。
  check('T1i 整理挂桩章程里没有期待／信念的进料口（无 chainFile／beliefStoreFile／paramsFile／llm；那三件不归本章程）',
    validated.steps.every((step) => !Object.keys(step.params)
      .some((key) => /chainFile|beliefStoreFile|readingsFile|paramsFile|llm/u.test(key))
      && !/expectation|belief|chain\./u.test(step.capability)),
    validated.steps.map((step) => Object.keys(step.params)));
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

/* ── T5 跑一轮三条链：先看挂桩那本（两步）────────────────────────────────── */

/* 〔所有者 2026-12-05〕信念只在「征兆」时跑（new-peg 已去掉）⇒ 这一套夹具用**回忆跨档**当征兆：
 * 把索引里每个条目的回忆次数打到最高档（`recallCountTiers` 的最大值），两个桩就都能过门。
 * 不用「链闭合」当征兆——那会让夹具链在第一轮就被结账，打乱 T9 的「开着的链不结账」断言。 */
{
  let touched = diskOf(fix.indexFile);
  const tiers = beliefWire.loadBeliefParams(PARAMS_FILE).recallCountTiers;
  const topTier = tiers[tiers.length - 1];
  for (const entry of touched.entries ?? []) {
    for (let hit = 0; hit < topTier; hit += 1) touched = indexStore.withRecallHitOf(touched, entry.ref);
  }
  fs.writeFileSync(fix.indexFile, `${JSON.stringify(touched, null, 2)}\n`, 'utf8');
}
const round1 = await roundOf(fix, 'run-tidy1', SEG1, T1, PEGS);
const tidyRun1 = round1.peg;
const chainText1 = readText(fix.chainFile);
const beliefText1 = readText(fix.beliefStoreFile);
const indexText1 = readText(fix.indexFile);
{
  check('T5a 挂桩那本章程两步全 ok ⇒ status=completed', tidyRun1.outcome.status === 'completed', tidyRun1.outcome);
  check('T5b executed 两步顺序（tidy.plan → peg.index）', same(tidyRun1.outcome.executed, ['tidy.plan', 'peg.index']),
    tidyRun1.outcome.executed);
  check('T5c 挂桩台账两行全 ok', same(statusesOf(fix, 'run-tidy1-peg'), ['tidy.plan:ok', 'peg.index:ok']),
    statusesOf(fix, 'run-tidy1-peg'));
  const state = charterCore.readRunState(charterCore.runDirOf(fix.runsDir, 'run-tidy1-peg'), charterCore.NODE_IO);
  check('T5d state.json 指到跑完（currentStepId=null）', state.status === 'completed' && state.currentStepId === null, state);
  const lines = charterCore.readStepLines(charterCore.runDirOf(fix.runsDir, 'run-tidy1-peg'), charterCore.NODE_IO);
  check('T5e 台账行带 stepId/at/attempt（每步都落了盘）',
    lines.every((line) => line.stepId !== '' && Number.isInteger(line.at) && line.attempt === 1), lines);
  check('T5f 两份封套都在盘上', exists(tidyRun1.files.planOutput) && exists(tidyRun1.files.pegOutput), tidyRun1.files);
  const planEnvelope = envelopeOf(tidyRun1.files.planOutput);
  const pegEnvelope = envelopeOf(tidyRun1.files.pegOutput);
  check('T5g 封套里的因果：plan.prev=null、peg.prev=计划件',
    planEnvelope.prev === null && pegEnvelope.prev === tidyRun1.files.planOutput,
    [planEnvelope.prev, pegEnvelope.prev]);
  check('T5h 封套带 at（注入时钟）与 runId/stepId',
    [planEnvelope, pegEnvelope].every((envelope) => envelope.at === FIXED_MS && envelope.runId === 'run-tidy1-peg'),
    [planEnvelope.at, planEnvelope.runId]);
  check('T5i 计划件记下段与块（blockId 指回块链）',
    tidyRun1.plan !== null && tidyRun1.plan.seg === SEG1 && tidyRun1.plan.blockId === block1.id, tidyRun1.plan);
  check('T5j 计划件带索引写单 3 条 ＋ 判段材料 3 条',
    tidyRun1.plan !== null && tidyRun1.plan.pegWrites.length === 3 && tidyRun1.plan.facts.length === 3,
    tidyRun1.plan === null ? null : { writes: tidyRun1.plan.pegWrites.length, facts: tidyRun1.plan.facts.length });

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
    tidyRun1.peg !== null && tidyRun1.peg.writes === 3 && tidyRun1.peg.indexWritten === true && tidyRun1.peg.readBackEquals === true,
    tidyRun1.peg);
  check('T6d 计划件没报缺口（桩的句序号都在块里）', tidyRun1.plan !== null && tidyRun1.plan.gaps.length === 0,
    tidyRun1.plan === null ? null : tidyRun1.plan.gaps);

  /* ── T7 期待：独立章程、另起一次 run（不再挂在 tidy 的两步里）───────────── */
  const chains1 = diskOf(fix.chainFile).chains ?? [];
  check('T7a 期待是**另一本**章程的 run：它自己 completed、台账一步 ok（不与 tidy 共用目录）',
    round1.expectation.outcome.status === 'completed'
      && same(statusesOf(fix, 'run-tidy1-exp'), ['expectation.continue:ok'])
      && round1.runIds.expectation !== round1.runIds.peg,
    { status: round1.expectation.outcome.status, steps: statusesOf(fix, 'run-tidy1-exp'), runIds: round1.runIds });
  /* 夹具里预置了两条闭合链（当「征兆」用）⇒ 本轮新建的那条是第三条。 */
  {
    const fresh = chains1.filter((chain) => chain.topic === '工作落定');
    check('T7b 期待链从本段原文建起来（一条链、一个段点、ref 指块条目；链是开的）',
      fresh.length === 1 && fresh[0].status === 'open' && fresh[0].points.length === 1
        && same(fresh[0].points[0].entryRefs, [`raw#${SEG1}#2`]),
      chains1.map((chain) => ({ topic: chain.topic, status: chain.status, points: chain.points })));
  }
  check('T7c 期待封套：created 一条、written=true、llmCalls=1',
    round1.expectation.body !== null && round1.expectation.body.created.length === 1
      && round1.expectation.body.written === true && round1.expectation.body.llmCalls === 1,
    round1.expectation.body);
  check('T7d 期待那一段只为本段调一次模型（不按桩数调）',
    round1.llmLog.filter((item) => item.kind === 'expectation').length === 1, round1.llmLog);
  // 续接／闭合／30 天过期这些 B5a 判据的细节判在别处；这里机器核对覆盖文件确实还在判它们（不许静默丢判据）。
  // 过期判据在本文件 T14（40 天废弃）与 check-charter-recall 的 31 天投影里，不在 three-chains／e2e 里。
  const coveringFiles = ['check-charter-tidy-maintain.mjs', 'check-charter-recall.mjs'];
  const coveringSource = coveringFiles.map((name) => readText(path.join(HERE, name))).join('\n');
  check('T7e 期待链细节（续接／闭合／过期）判据在别处仍在跑：本文件 T14（过期）＋ check-charter-recall 的 31 天投影',
    ['T14a', 'T14b', 'T14c'].every((id) => coveringSource.includes(`check('${id}`))
      && coveringSource.includes('31 天'),
    { coveringFiles });

  /* ── T8 信念汇总：独立章程，每桩一条 ─────────────────────────────────── */
  const beliefs1 = diskOf(fix.beliefStoreFile).beliefs ?? [];
  const beliefEnvelope = envelopeOf(round1.belief.files.roundOutput);
  const inheritance = beliefEnvelope.body.inheritance;
  check('T8a 信念是**另一本**章程的 run（两步台账 ok）',
    round1.belief.outcome.status === 'completed'
      && same(statusesOf(fix, 'run-tidy1-bel'), ['belief.round:ok', 'chain.settle:ok'])
      && round1.runIds.belief !== round1.runIds.peg,
    { status: round1.belief.outcome.status, steps: statusesOf(fix, 'run-tidy1-bel') });
  check('T8b 信念库每桩一条（两条）', beliefs1.length === 2 && same(beliefs1.map((belief) => belief.peg).sort(), ['工作', '见面']),
    beliefs1.map((belief) => ({ peg: belief.peg, text: belief.text })));
  check('T8c 信念读数：calls=2、created 两条', round1.belief.round !== null && round1.belief.round.calls === 2
    && round1.belief.round.created.length === 2, round1.belief.round);
  check('T8d 模型只为两个桩各调一次（信念 2 次调用）',
    round1.llmLog.filter((item) => item.kind === 'belief').length === 2, round1.llmLog);
  check('T8e 继承清单两桩齐（peg→refs 与索引一致，无损事实）',
    inheritance !== undefined && Array.isArray(inheritance.pegs) && inheritance.pegs.length === 2
      && inheritance.pegs.every((node) => node.refs.length > 0), inheritance === undefined ? null : inheritance.pegs);

  /* ── T9 结账：开着的链不结账（负控制）────────────────────────────────── */
  check('T9a 开着的链 / 新建的链**不结账**：settled 空、written=false（结账只认闭合链）',
    round1.belief.settle !== null && round1.belief.settle.settled.length === 0
      && round1.belief.settle.written === false, round1.belief.settle);
  check('T9b 折给 ui-api 的读数形状对（seg／blockId／pegWrites=3／belief.calls=2／settled 空）',
    (() => {
      const projection = tidyWire.memoryTidyReadingOf(round1);
      return projection.seg === SEG1 && projection.blockId === block1.id && projection.pegWrites === 3
        && projection.indexWritten === true && projection.belief?.calls === 2
        && projection.settled.length === 0
        && same(Object.keys(projection.chains).sort(), ['closed', 'expired', 'gaps', 'points', 'topics']);
    })(), tidyWire.memoryTidyReadingOf(round1));
}

/* ── T10 幂等（同 roundId）──────────────────────────────────────────────── */

{
  const again = await roundOf(fix, 'run-tidy1', SEG1, T1, PEGS);
  check('T10a completed 的 run 再跑 ⇒ 三条链都一发请求都不发（executed 全空）',
    same(again.peg.outcome.executed, []) && same(again.expectation.outcome.executed, [])
      && same(again.belief.outcome.executed, []) && again.peg.outcome.status === 'completed',
    { peg: again.peg.outcome, expectation: again.expectation.outcome, belief: again.belief.outcome });
  check('T10b 索引逐字未变（不重复挂桩）', readText(fix.indexFile) === indexText1, sha256(readText(fix.indexFile)));
  check('T10c 链文件逐字未变（不重复段点）', readText(fix.chainFile) === chainText1, sha256(readText(fix.chainFile)));
  check('T10d 信念库逐字未变（不重复信念）', readText(fix.beliefStoreFile) === beliefText1, sha256(readText(fix.beliefStoreFile)));
  check('T10e 挂桩台账不因重跑多行', statusesOf(fix, 'run-tidy1-peg').length === 2, statusesOf(fix, 'run-tidy1-peg'));
  check('T10f 重跑一次模型都不调', again.llmLog.length === 0, again.llmLog);
}

/* ── T11 幂等（换 roundId、同输入）────────────────────────────────────────── */

{
  const before = {
    indexText: readText(fix.indexFile),
    chainText: readText(fix.chainFile),
    beliefText: readText(fix.beliefStoreFile),
    blocks: (diskOf(fix.storeFile).blocks ?? []).length,
  };
  const rerun = await roundOf(fix, 'run-tidy1-again', SEG1, T1, PEGS);
  check('T11a 新 round 同输入再跑 ⇒ 三条链都 completed', rerun.peg.outcome.status === 'completed'
    && rerun.expectation.outcome.status === 'completed' && rerun.belief.outcome.status === 'completed',
  [rerun.peg.outcome.status, rerun.expectation.outcome.status, rerun.belief.outcome.status]);
  check('T11b 索引逐字未变（withPegOf 幂等）', readText(fix.indexFile) === before.indexText, '索引被改');
  check('T11c 链逐字未变（同主题同段不再建链：段点 0、跳过一条并点名原因）',
    readText(fix.chainFile) === before.chainText
      && rerun.expectation.body !== null && rerun.expectation.body.points === 0
      && rerun.expectation.body.skipped.length === 1
      && String(rerun.expectation.body.skipped[0]).includes('已经落过'),
    rerun.expectation.body);
  check('T11d 信念库逐字未变（代码门：备忘已前进 ⇒ 一个模型都不调）',
    readText(fix.beliefStoreFile) === before.beliefText
      && rerun.belief.round !== null && rerun.belief.round.calls === 0, rerun.belief.round);
  check('T11e 块链未变（三条链都不写块）', (diskOf(fix.storeFile).blocks ?? []).length === before.blocks,
    (diskOf(fix.storeFile).blocks ?? []).length);
  check('T11f 结账不重复（settleChainIds 空 ⇒ settled 空）',
    rerun.belief.settle !== null && rerun.belief.settle.settled.length === 0 && rerun.belief.settle.written === false,
    rerun.belief.settle);
  check('T11g 新 round 同输入再跑 ⇒ 模型判过的都是「已落过」（链文件逐字不变、不重复落点）',
    readText(fix.chainFile) === before.chainText
      && rerun.llmLog.filter((item) => item.kind === 'expectation').length === 1
      && rerun.llmLog.filter((item) => item.kind === 'belief').length === 0,
    rerun.llmLog);

  /* ── T9c–T9e 续接闭合之后：那一条链随信念产出结账（补上 T9 的正向）────── */
  const round2 = await roundOf(fix, 'run-tidy2', SEG2, T2, []);
  const chains2 = diskOf(fix.chainFile).chains ?? [];
  check('T9c 第二轮期待：续上并闭合（段点 2 条、status=closed、closedAt=段时刻）',
    round2.expectation.outcome.status === 'completed' && chains2.length === 1
      && chains2[0].points.length === 2 && chains2[0].status === 'closed' && chains2[0].closedAt === T2,
    chains2.map((chain) => ({ points: chain.points.length, status: chain.status, closedAt: chain.closedAt })));
  check('T9d 闭合链随信念产出结账（settledAt=段时刻；结账读数 settled 一条、written=true）',
    round2.belief.outcome.status === 'completed' && chains2[0].settledAt === T2
      && round2.belief.settle !== null && round2.belief.settle.settled.length === 1
      && round2.belief.settle.written === true,
    { settledAt: chains2[0].settledAt, settle: round2.belief.settle });
  check('T9e 折给 ui-api 的读数在新一轮里也带结账（settled 一条）',
    (() => {
      const projection = tidyWire.memoryTidyReadingOf(round2);
      return projection.seg === SEG2 && projection.settled.length === 1
        && projection.chains.points === 1 && projection.chains.closed.length === 1;
    })(), tidyWire.memoryTidyReadingOf(round2));
}

/* ── T12 断电续跑（第 2 步写封套时硬失败）─────────────────────────────────
 * 旧 T12c/T12j（重试/续跑不重复调模型）在拆链后对 tidy 已不适用：tidy 两步都不调模型，
 * 由 T1i（params 里不许有 llm）结构性钉住；续跑不重复落点由 check-charter-expectation-e2e 的
 * E5c/E5e 覆盖。“续跑不重复调模型”这一层目前未单独断言（E5 的 log5 未入判），如实记在这里。 */

const crashFix = fixtureOf('crash');
{
  await writeTurn(crashFix, 'run-cw', LINES1, T1);
  const crashIo = {
    ...charterCore.NODE_IO,
    writeFileSync: (file, text) => {
      if (file.includes('peg.index.json')) throw new Error('simulated power loss：挂桩封套写不进去');
      charterCore.NODE_IO.writeFileSync(file, text);
    },
  };
  const crashed = await tidyWire.runMemoryTidyCharter({
    runId: 'run-tidy-crash',
    seg: SEG1,
    atEpochSeconds: T1,
    pegs: PEGS,
    runsDir: crashFix.runsDir,
    topicStoreFile: crashFix.storeFile,
    indexFile: crashFix.indexFile,
    now: () => FIXED_MS,
    io: crashIo,
  });
  const crashedLines = statusesOf(crashFix, 'run-tidy-crash');
  check('T12a 挂桩封套写不进去 ⇒ 章程写的 retry 用尽后停在 blocked（第 2 步）',
    crashed.outcome.status === 'blocked' && crashed.outcome.stoppedAtStepId === 'peg.index',
    { status: crashed.outcome.status, stoppedAt: crashed.outcome.stoppedAtStepId });
  check('T12b 台账留 retry ＋ failed（可复盘，不静默）',
    same(crashedLines, ['tidy.plan:ok', 'peg.index:retry', 'peg.index:failed']),
    crashedLines);
  check('T12c 断电时链文件／信念库一件都没被 tidy 写（那两件不归本章程）',
    !exists(crashFix.chainFile) && !exists(crashFix.beliefStoreFile),
    { chain: exists(crashFix.chainFile), beliefs: exists(crashFix.beliefStoreFile) });

  // 重启：同一 runId、正常 io ⇒ 从最后一条 ok 的下一步续跑。
  const restarted = await tidyWire.runMemoryTidyCharter({
    runId: 'run-tidy-crash',
    seg: SEG1,
    atEpochSeconds: T1,
    pegs: PEGS,
    runsDir: crashFix.runsDir,
    topicStoreFile: crashFix.storeFile,
    indexFile: crashFix.indexFile,
    now: () => FIXED_MS,
  });
  const restartedIndex = diskOf(crashFix.indexFile);
  const crashBlockAfter = blockchain.blockOfSeg(diskOf(crashFix.storeFile).blocks ?? [], SEG1);
  check('T12d 重启后续跑 ⇒ completed，从第 2 步接着跑（计划那步不重发）',
    restarted.outcome.status === 'completed' && restarted.outcome.resumed === true
      && same(restarted.outcome.executed, ['peg.index']),
    { status: restarted.outcome.status, resumed: restarted.outcome.resumed, executed: restarted.outcome.executed });
  check('T12e 续跑不重复挂桩（每个 ref 的 pegs 仍是一条）',
    [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`].every((ref) => pegsOfRef(restartedIndex, ref).length === 1),
    [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`].map((ref) => pegsOfRef(restartedIndex, ref)));
  check('T12f 续跑之后块 hash 仍不变（挂桩不写块）',
    crashBlockAfter !== null && crashBlockAfter.hash === block1HashBefore,
    { before: block1HashBefore, after: crashBlockAfter === null ? null : crashBlockAfter.hash });
  check('T12g 续跑之后的台账：两步各一行 ok ＋ 一行重试痕迹',
    same(statusesOf(crashFix, 'run-tidy-crash'), [
      'tidy.plan:ok', 'peg.index:retry', 'peg.index:failed', 'peg.index:ok',
    ]), statusesOf(crashFix, 'run-tidy-crash'));
  check('T12h 续跑也没让 tidy 去写链文件／信念库（拆链边界仍然成立）',
    !exists(crashFix.chainFile) && !exists(crashFix.beliefStoreFile),
    { chain: exists(crashFix.chainFile), beliefs: exists(crashFix.beliefStoreFile) });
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
  const uiApi = readUiApiSource(SRC);
  const importAt = uiApi.indexOf("from './charter-memory-tidy-wire.js'");
  const flagAt = uiApi.indexOf('const memoryCharter = memoryWriteCharterEnabled()');
  const roundCharterAt = uiApi.indexOf('await runMemoryTidyThreeChains({');
  const enqueueCharterAt = uiApi.indexOf('memoryTidyEnqueuedReadingOf({');
  const maintainCharterAt = uiApi.indexOf('await runMemoryMaintainCharter({');
  const legacyTidyAt = uiApi.indexOf('memoryV2Tidy = await memoryV2TidyWireOf({');
  const legacyMergeAt = uiApi.indexOf('memoryV2Merge = mergePreviousPeriods({ now: nowSeconds })');
  uiApiWiring = {
    importsWire: importAt > 0,
    flagGateAt: flagAt,
    roundCharterAt,
    enqueueCharterAt,
    maintainCharterAt,
    legacyTidyAt,
    legacyMergeAt,
    legacyTidyShapeIntact: uiApi.includes('blockId: memoryV2Tidy.blockId,') && uiApi.includes('pegWrites: memoryV2Tidy.pegWrites,'),
  };
  check('T17a ui-api 从章程 wire 取新路径入口（产品调用点存在）', importAt > 0, uiApiWiring);
  check('T17b 直跑三条链那一路在 flag 之后（flag 开才走章程）',
    flagAt > 0 && roundCharterAt > flagAt, { flagAt, roundCharterAt });
  check('T17c 入队三条链那一路（常驻 runtime）也在 flag 之后',
    flagAt > 0 && enqueueCharterAt > flagAt && enqueueCharterAt < roundCharterAt,
  { flagAt, enqueueCharterAt, roundCharterAt });
  check('T17d maintain 章程在 flag 之后', flagAt > 0 && maintainCharterAt > flagAt, { flagAt, maintainCharterAt });
  check('T17e legacy 原路仍在：`memoryV2TidyWireOf` 在 flag 之后',
    legacyTidyAt > flagAt, { flagAt, legacyTidyAt });
  check('T17f legacy 原路仍在：`mergePreviousPeriods` 的调用行没被删',
    legacyMergeAt > 0, { legacyMergeAt });
  check('T17g 回给页面的读数形状没改（仍读 memoryV2Tidy.* 那几格）', uiApiWiring.legacyTidyShapeIntact, uiApiWiring);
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
      steps: ['tidy.plan', 'peg.index'],
      onError: memoryTidy.MEMORY_TIDY_ON_ERROR,
      files: {
        plan: path.relative(ROOT, tidyRun1.files.planOutput).replace(/\\/gu, '/'),
        peg: path.relative(ROOT, tidyRun1.files.pegOutput).replace(/\\/gu, '/'),
      },
    },
    chained: {
      expectation: {
        charterId: memoryExpectation.MEMORY_EXPECTATION_CHARTER_ID,
        steps: ['expectation.continue'],
      },
      belief: {
        charterId: memoryBelief.MEMORY_BELIEF_CHARTER_ID,
        steps: ['belief.round', 'chain.settle'],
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
      tidy1: statusesOf(fix, 'run-tidy1-peg'),
      tidy1Expectation: statusesOf(fix, 'run-tidy1-exp'),
      tidy1Belief: statusesOf(fix, 'run-tidy1-bel'),
      tidy1Again: statusesOf(fix, 'run-tidy1-again-peg'),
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
      tidyRun: tidyWire.memoryTidyReadingOf(round1),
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
  check('T18b readings.json 有判据明细（≥ 50 条）', readings.results.length >= 50, readings.results.length);
  check('T18c readings.json 记下了断电续跑的台账现场（两步 ＋ 一行重试痕迹）',
    same(readings.runs.crash, [
      'tidy.plan:ok', 'peg.index:retry', 'peg.index:failed', 'peg.index:ok',
    ]), readings.runs.crash);
  check('T18d readings.json 记下了两步不同的失败处理（retry／skip-batch）',
    readings.maintain.onError.merge.action === 'retry' && readings.maintain.onError.expire.action === 'skip-batch',
    readings.maintain.onError);
  check('T18e readings.json 记下三本章程各自的步骤表（tidy 2／期待 1／信念 2）',
    readings.tidy.steps.length === 2 && readings.chained.expectation.steps.length === 1
      && readings.chained.belief.steps.length === 2, readings.chained);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-tidy-maintain：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
