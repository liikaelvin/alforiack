#!/usr/bin/env node
/**
 * app/scripts/check-charter-memory-write.mjs —— 〔B1〕**`charter.memory-write`（记录→块→索引链引用）** 自检
 *
 * 判据（任一 FAIL ⇒ exit 1），对应 `docs/plan-memory-v2-mainline.md` §三／§五／§十 B1：
 * - M1 章程形状：三步写死（`record.append` → `block.pack` → `index.chain`）、能力名、`retry`×2、`prev` 串起来；
 * - M2 未知能力点名拒绝（章程用到系统没有的能力 ⇒ 加载时抛）；
 * - M3 跑一轮：三步全 ok、台账三行、`state.json` completed、封套里的因果链接得上；
 * - M4 **记录带时刻**：每行 `YYYY-MM-DD HH:MM:SS 行文本`，解析回 `SourceLine.at` ＝ 输入时刻；
 * - M5 **块 v8**：`topic-store/v8`、`blocks[0]` 的 `level/seg/prevHash/hash/mergedFrom/entries`；
 * - M6 **索引 chainRefs**：每个 `ref` 指回块 `blockId/seg/at`；
 * - M7 幂等（`(runId, stepId)`）：同 runId 重跑 ⇒ 一发请求都不发、三份文件逐字不变；
 * - M8 幂等（产物层，封套丢了也能兜住）：换 runId 同输入重跑 ⇒ 记录不重复、块不重复、索引不重复；
 * - M9 第二轮（另一个时段）：记录 6 行、两块成链（第二块 `prevHash` ＝ 第一块 `hash`）、索引 6 条；
 * - M10 **与 legacy 路径逐字对比**：同一输入的剧本/块/索引与 `adapters/pack-wire.ts:packDaypartSegment` 一致
 *       （剧本逐字、块逐字、索引逐字，并落指纹）；
 * - M11 负控制：换一份词元 ⇒ 块 hash 必须不同（对比不是恒真）；
 * - M12 失败处理写在章程：产出写不进去 ⇒ 重试用尽后停下（`blocked`），台账留 `retry,failed`，
 *       且**重试没有重复追加记录**（记录 3 行，不是 6 行）、后续步骤一件文件都不写；
 * - M13 flag 闸：`MEMORY_RUNTIME` 只有 `v2`／`charter` 开新路径，其余（含 `legacy`／不设）一律 legacy；
 * - M14 `_tmp/charter-memory-write/readings.json` 落盘且逐字读回。
 *
 * ## 怎么跑（不依赖 `app/dist`、不 emit）
 * 就地转译要测的 `.ts` 到 `_tmp/charter-memory-write/build/`（`typescript.transpileModule`，按相对 import 递归），
 * 再 `import()`。第三方包（`flexsearch`，经 `core/memory/token-index.ts` 进来）靠 build 目录里的
 * `node_modules` 目录联接解析到 `app/node_modules`。
 * 用法：`node app/scripts/check-charter-memory-write.mjs`
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'charter-memory-write');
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
const diskOf = (file) => JSON.parse(readText(file));

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-charter-memory-write] 找不到 ${fromFile} 里 import 的 ${spec}`);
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
    throw new Error(`[check-charter-memory-write] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

for (const entry of [
  'core/charter/index.ts',
  'core/charter/memory-write.ts',
  'adapters/charter-memory-write-wire.ts',
  'adapters/pack-wire.ts',
  'adapters/memory-record-file.ts',
  'adapters/memory-index-file.ts',
  'adapters/topic-store-file.ts',
  'core/memory/topic-store.ts',
  'core/memory/record.ts',
  'core/memory/index-store.ts',
  'core/memory/blockchain.ts',
  'core/subconscious/daypart.ts',
]) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const charterCore = await load('core/charter/index.js');
const memoryWrite = await load('core/charter/memory-write.js');
const writeWire = await load('adapters/charter-memory-write-wire.js');
const packWire = await load('adapters/pack-wire.js');
const recordFile = await load('adapters/memory-record-file.js');
const topicStore = await load('core/memory/topic-store.js');
const indexStore = await load('core/memory/index-store.js');
const blockchain = await load('core/memory/blockchain.js');
const record = await load('core/memory/record.js');

/* ── 夹具：两轮输入（同一逻辑日、两个时段）＋ 确定性时钟与词元 ───────────────── */

const T1 = Math.floor(new Date(2026, 11, 1, 9, 5, 0).getTime() / 1000); // 2026-12-01 09:05（上午）
const T2 = Math.floor(new Date(2026, 11, 1, 15, 10, 0).getTime() / 1000); // 2026-12-01 15:10（下午）
const FIXED_MS = 1_800_000_000_000;
const LINES1 = ['用户：我回来了', '角色[分析]：他好像在生气', '角色：你回来了。'];
const LINES2 = ['用户：下午好', '角色[分析]：他心情不错', '角色：下午好呀。'];
const DAY_KEY = '2026-12-01';
const SEG1 = `${DAY_KEY}#上午`;
const SEG2 = `${DAY_KEY}#下午`;
/** 确定性词元抽取（夹具用；两侧注入同一份 ⇒ 对比只反映打包链本身）。 */
const tokensOf = (line) => line.text.split(/[，。！？；：、,.!?;:\s]+/u).filter((token) => token.length >= 2).slice(0, 4);

const CHARTER = {
  recordsDir: path.join(OUT, 'charter', 'records'),
  storeFile: path.join(OUT, 'charter', 'topic-store.json'),
  indexFile: path.join(OUT, 'charter', 'memory-index.json'),
  runsDir: path.join(OUT, 'charter', 'runs'),
};
const LEGACY = {
  recordsDir: path.join(OUT, 'legacy', 'records'),
  storeFile: path.join(OUT, 'legacy', 'topic-store.json'),
  indexFile: path.join(OUT, 'legacy', 'memory-index.json'),
};
for (const dir of [CHARTER.recordsDir, CHARTER.runsDir, LEGACY.recordsDir]) fs.mkdirSync(dir, { recursive: true });

const charterInputOf = (runId, recordLines, atEpochSeconds) => ({
  runId,
  runsDir: CHARTER.runsDir,
  recordsDir: CHARTER.recordsDir,
  storeFile: CHARTER.storeFile,
  indexFile: CHARTER.indexFile,
  atEpochSeconds,
  recordLines,
});
const runOf = (runId, recordLines, atEpochSeconds, extra = {}) => writeWire.runMemoryWriteCharter({
  runId,
  atEpochSeconds,
  recordLines,
  runsDir: CHARTER.runsDir,
  recordsDir: CHARTER.recordsDir,
  storeFile: CHARTER.storeFile,
  indexFile: CHARTER.indexFile,
  tokensOf,
  now: () => FIXED_MS,
  ...extra,
});
const recordsTextOf = (recordsDir) => {
  const file = path.join(recordsDir, `${DAY_KEY}.md`);
  return fs.existsSync(file) ? readText(file) : '';
};
const recordsLinesOf = (recordsDir) => recordsTextOf(recordsDir).split('\n').filter((line) => line.trim() !== '');
const statusesOf = (runId) => charterCore.readStepLines(
  charterCore.runDirOf(CHARTER.runsDir, runId), charterCore.NODE_IO,
).map((line) => `${line.stepId}:${line.status}`);

/* ── M1 章程形状：三步写死 ───────────────────────────────────────────────── */

const definition = memoryWrite.memoryWriteCharterOf(charterInputOf('run-turn1', LINES1, T1));
const files1 = memoryWrite.memoryWriteFilesOf(charterInputOf('run-turn1', LINES1, T1));
{
  const validated = charterCore.validateCharter(definition, 'charter.memory-write');
  check('M1a 章程 id/version 写死', validated.id === memoryWrite.MEMORY_WRITE_CHARTER_ID
    && validated.version === memoryWrite.MEMORY_WRITE_CHARTER_VERSION, validated.id);
  check('M1b 三步顺序写死：record.append → block.pack → index.chain',
    same(validated.steps.map((step) => step.id), ['record.append', 'block.pack', 'index.chain']),
    validated.steps.map((step) => step.id));
  check('M1c 能力名写死（memory.record.append／memory.block.pack／memory.index.chain）',
    same(validated.steps.map((step) => step.capability),
      ['memory.record.append', 'memory.block.pack', 'memory.index.chain']),
    validated.steps.map((step) => step.capability));
  check('M1d 三步失败处理都写死为 retry×2（用尽即 blocked，不静默跳过）',
    validated.steps.every((step) => step.onError.action === 'retry' && step.onError.maxAttempts === 2),
    validated.steps.map((step) => step.onError));
  check('M1e 时段键从时刻算（T1 ⇒ 2026-12-01#上午）', files1.seg === SEG1, files1.seg);
  check('M1f 当天剧本按行首时刻切日（…/records/2026-12-01.md）',
    files1.recordsFile === path.join(CHARTER.recordsDir, `${DAY_KEY}.md`), files1.recordsFile);
  check('M1g prev 串起来：block.pack.prev＝record.append 产出、index.chain.prev＝block.pack 产出',
    validated.steps[1].params.prev === files1.recordOutput
      && validated.steps[2].params.prev === files1.blockOutput,
    [validated.steps[1].params.prev, validated.steps[2].params.prev]);
  check('M1h 每步都声明写「本步封套 ＋ 本步产物」（先写文件再回信号）',
    validated.steps.every((step) => step.outputs.length === 2), validated.steps.map((step) => step.outputs));
  check('M1i 三步都声明了读的文件（模块只读声明过的文件）',
    validated.steps.every((step) => step.inputs.length >= 1), validated.steps.map((step) => step.inputs));
}

/* ── M2 未知能力 ⇒ 加载时点名拒绝（负控制）───────────────────────────────── */

{
  const emptyRegistry = charterCore.createCapabilityRegistry();
  const scheduler = charterCore.createCharterScheduler({ registry: emptyRegistry, runsDir: CHARTER.runsDir });
  const rejected = throwsOf(() => scheduler.registerCharter(definition, 'charter.memory-write'));
  check('M2 章程用到没注册的能力 ⇒ 加载时抛并点名能力',
    rejected.includes("'memory.record.append'") && rejected.includes('未知能力'), rejected);
}

/* ── M3 跑第一轮（记录 → 块 → 索引）─────────────────────────────────────── */

const run1 = await runOf('run-turn1', LINES1, T1);
{
  check('M3a 三步全 ok ⇒ status=completed', run1.outcome.status === 'completed', run1.outcome);
  check('M3b executed 三步顺序', same(run1.outcome.executed, ['record.append', 'block.pack', 'index.chain']),
    run1.outcome.executed);
  check('M3c 台账三行全 ok', same(statusesOf('run-turn1'),
    ['record.append:ok', 'block.pack:ok', 'index.chain:ok']), statusesOf('run-turn1'));
  const state = charterCore.readRunState(charterCore.runDirOf(CHARTER.runsDir, 'run-turn1'), charterCore.NODE_IO);
  check('M3d state.json 指到跑完（currentStepId=null）', state.status === 'completed' && state.currentStepId === null, state);
  const lines = charterCore.readStepLines(charterCore.runDirOf(CHARTER.runsDir, 'run-turn1'), charterCore.NODE_IO);
  check('M3e 台账行带 stepId/at/attempt/outputs（每步两件产出）',
    lines.every((line) => line.stepId !== '' && Number.isInteger(line.at) && line.attempt === 1 && line.outputs.length === 2),
    lines);
  check('M3f 三步各自产出封套都在（at/runId/stepId/prev）',
    fs.existsSync(files1.recordOutput) && fs.existsSync(files1.blockOutput) && fs.existsSync(files1.indexOutput),
    [files1.recordOutput, files1.blockOutput, files1.indexOutput]);
  const recordEnvelope = charterCore.readCharterOutput(files1.recordOutput, charterCore.NODE_IO);
  const blockEnvelope = charterCore.readCharterOutput(files1.blockOutput, charterCore.NODE_IO);
  const indexEnvelope = charterCore.readCharterOutput(files1.indexOutput, charterCore.NODE_IO);
  check('M3g 封套里的因果：record.prev=null、block.prev=record 产出、index.prev=block 产出',
    recordEnvelope.prev === null && blockEnvelope.prev === files1.recordOutput
      && indexEnvelope.prev === files1.blockOutput,
    [recordEnvelope.prev, blockEnvelope.prev, indexEnvelope.prev]);
  check('M3h 封套带 at（整数毫秒）与 runId/stepId',
    Number.isInteger(recordEnvelope.at) && recordEnvelope.at === FIXED_MS
      && recordEnvelope.runId === 'run-turn1' && recordEnvelope.stepId === 'record.append',
    { at: recordEnvelope.at, runId: recordEnvelope.runId, stepId: recordEnvelope.stepId });
}

/* ── M4 记录带时刻 ──────────────────────────────────────────────────────── */

{
  const lines = recordsLinesOf(CHARTER.recordsDir);
  check('M4a 记录文件三行（这一轮三条）', lines.length === 3, lines.length);
  check('M4b 每行都以「YYYY-MM-DD HH:MM:SS 」开头',
    lines.every((line) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} \S/u.test(line)), lines);
  const parsed = lines.map((line) => record.parseRecordLine(line));
  check('M4c 解析回输入行：时刻＝这一轮的时刻、类型＝用户/分析/她',
    parsed.every((line) => line.at === T1) && same(parsed.map((line) => line.kind), ['user', 'analysis', 'her']),
    parsed.map((line) => `${line.kind}@${line.at}`));
  check('M4d 行文本逐字是 §9.1 的五种前缀之一',
    same(lines.map((line) => line.slice(20)), LINES1), lines.map((line) => line.slice(20)));
}

/* ── M5 块 v8 ──────────────────────────────────────────────────────────── */

const store1 = diskOf(CHARTER.storeFile);
const block1 = (store1.blocks ?? [])[0] ?? null;
{
  check('M5a topic-store 是 v8（kind/version）',
    store1.kind === topicStore.TOPIC_STORE_KIND && store1.version === topicStore.TOPIC_STORE_VERSION,
    { kind: store1.kind, version: store1.version });
  check('M5b 只落一块（这一轮一个时段）', (store1.blocks ?? []).length === 1, (store1.blocks ?? []).length);
  check('M5c 块体 v8：level=时段、seg=2026-12-01#上午、mergedFrom=[]',
    block1 !== null && block1.level === '时段' && block1.seg === SEG1 && same(block1.mergedFrom, []),
    block1 === null ? null : { level: block1.level, seg: block1.seg, mergedFrom: block1.mergedFrom });
  check('M5d 第一块 prevHash＝创世（64 个 0）、hash 是 64 位十六进制',
    block1 !== null && block1.prevHash === blockchain.GENESIS_PREV_HASH
      && /^[0-9a-f]{64}$/u.test(block1.hash),
    block1 === null ? null : { prevHash: block1.prevHash, hash: block1.hash });
  check('M5e 块 id 由 hash 派生（blk: 前缀）', block1 !== null && block1.id.startsWith('blk:'), block1?.id);
  check('M5f 条目带 ref/at/text/tokens/level（三条，at＝这一轮）',
    block1 !== null && block1.entries.length === 3
      && block1.entries.every((entry) => typeof entry.ref === 'string' && entry.at === T1
        && typeof entry.text === 'string' && Array.isArray(entry.tokens) && entry.level === '时段'),
    block1 === null ? null : block1.entries);
  check('M5g 条目 ref 形如 raw#<seg>#<序号>（段内 1 起）',
    block1 !== null && same(block1.entries.map((entry) => entry.ref), [`raw#${SEG1}#1`, `raw#${SEG1}#2`, `raw#${SEG1}#3`]),
    block1 === null ? null : block1.entries.map((entry) => entry.ref));
  check('M5h 词元注入了（确定性词元表非空）',
    block1 !== null && block1.entries.every((entry) => entry.tokens.length > 0),
    block1 === null ? null : block1.entries.map((entry) => entry.tokens));
}

/* ── M6 索引 chainRefs ─────────────────────────────────────────────────── */

const index1 = diskOf(CHARTER.indexFile);
{
  check('M6a 索引 kind/version 对（memory-index）',
    index1.kind === indexStore.MEMORY_INDEX_KIND && index1.version === indexStore.MEMORY_INDEX_VERSION,
    { kind: index1.kind, version: index1.version });
  const entries = index1.entries ?? [];
  check('M6b 三条条目（块里三个 ref）', entries.length === 3, entries.length);
  check('M6c 每条都挂了 chainRef，指回同一块 blockId',
    block1 !== null && entries.every((entry) => Array.isArray(entry.chainRefs) && entry.chainRefs.length === 1
      && entry.chainRefs[0].blockId === block1.id), entries.map((entry) => entry.chainRefs));
  check('M6d chainRef 带 seg 与时刻',
    entries.every((entry) => entry.chainRefs[0].seg === SEG1 && entry.chainRefs[0].at === T1),
    entries.map((entry) => entry.chainRefs[0]));
  check('M6e 索引只写了链引用（pegs/emotion/marks/recallCount 保持空值）',
    entries.every((entry) => same(entry.pegs, []) && entry.emotion === 0
      && same(entry.marks, []) && entry.recallCount === 0),
    entries[0]);
}

/* ── M7 幂等：同 runId 重跑 ─────────────────────────────────────────────── */

{
  const recordBefore = recordsTextOf(CHARTER.recordsDir);
  const storeBefore = readText(CHARTER.storeFile);
  const indexBefore = readText(CHARTER.indexFile);
  const again = await runOf('run-turn1', LINES1, T1);
  check('M7a completed 的 run 再跑 ⇒ 一发请求都不发（executed=[]）',
    same(again.outcome.executed, []) && again.outcome.status === 'completed', again.outcome);
  check('M7b 剧本逐字未变（不重复追加记录）', recordsTextOf(CHARTER.recordsDir) === recordBefore, '剧本被改');
  check('M7c 块文件逐字未变（不重复落块）', readText(CHARTER.storeFile) === storeBefore, '块文件被改');
  check('M7d 索引文件逐字未变（不重复写链引用）', readText(CHARTER.indexFile) === indexBefore, '索引被改');
  check('M7e 台账不因重跑多行', statusesOf('run-turn1').length === 3, statusesOf('run-turn1').length);
}

/* ── M8 幂等（产物层）：换 runId、封套丢了、同输入再跑 ───────────────────── */

{
  const before = {
    records: recordsLinesOf(CHARTER.recordsDir).length,
    blocks: (diskOf(CHARTER.storeFile).blocks ?? []).length,
    entries: (diskOf(CHARTER.indexFile).entries ?? []).length,
  };
  const rerun = await runOf('run-turn1-again', LINES1, T1);
  const after = {
    records: recordsLinesOf(CHARTER.recordsDir).length,
    blocks: (diskOf(CHARTER.storeFile).blocks ?? []).length,
    entries: (diskOf(CHARTER.indexFile).entries ?? []).length,
  };
  check('M8a 新 run 同输入再跑 ⇒ completed', rerun.outcome.status === 'completed', rerun.outcome);
  check('M8b 记录不重复追加（3 行仍是 3 行）', after.records === before.records, { before, after });
  check('M8c 块不重复（同段已打过包 ⇒ 1 块仍是 1 块）', after.blocks === before.blocks, { before, after });
  check('M8d 索引不重复（3 条仍是 3 条）', after.entries === before.entries, { before, after });
  check('M8e record.append 的读数说清了「已经落过」',
    rerun.record !== null && rerun.record.alreadyAppended === true && rerun.record.appended === 0,
    rerun.record);
  check('M8f block.pack 的读数说清了「已经打过包」',
    rerun.block !== null && rerun.block.reason === 'already-packed' && rerun.block.blockId === null,
    rerun.block);
  check('M8g index.chain 仍指回同一块（没造第二块）',
    rerun.index !== null && rerun.index.blockId === block1.id && same(rerun.index.refs, block1.entries.map((entry) => entry.ref)),
    rerun.index);
}

/* ── M9 第二轮（另一个时段）─────────────────────────────────────────────── */

const run2 = await runOf('run-turn2', LINES2, T2);
const store2 = diskOf(CHARTER.storeFile);
const index2 = diskOf(CHARTER.indexFile);
{
  check('M9a 第二轮 completed', run2.outcome.status === 'completed', run2.outcome);
  check('M9b 剧本 6 行（两轮都带时刻）', recordsLinesOf(CHARTER.recordsDir).length === 6,
    recordsLinesOf(CHARTER.recordsDir).length);
  const second = recordsLinesOf(CHARTER.recordsDir).slice(3).map((line) => record.parseRecordLine(line));
  check('M9c 第二轮那 3 行的时刻＝T2、类型对',
    second.every((line) => line.at === T2) && same(second.map((line) => line.kind), ['user', 'analysis', 'her']),
    second.map((line) => `${line.kind}@${line.at}`));
  check('M9d 两块成链：第二块 prevHash＝第一块 hash',
    (store2.blocks ?? []).length === 2 && store2.blocks[1].prevHash === store2.blocks[0].hash,
    (store2.blocks ?? []).map((block) => ({ seg: block.seg, prevHash: block.prevHash, hash: block.hash })));
  check('M9e 第二块 seg=2026-12-01#下午、3 条条目',
    store2.blocks[1]?.seg === SEG2 && store2.blocks[1].entries.length === 3,
    store2.blocks[1] === undefined ? null : { seg: store2.blocks[1].seg, entries: store2.blocks[1].entries.length });
  check('M9f 索引 6 条（两段各 3 条）', (index2.entries ?? []).length === 6, (index2.entries ?? []).length);
  const secondRefs = (index2.entries ?? []).slice(3);
  check('M9g 第二段那 3 条指向第二块',
    secondRefs.every((entry) => entry.chainRefs[0].blockId === store2.blocks[1].id && entry.chainRefs[0].seg === SEG2),
    secondRefs.map((entry) => entry.chainRefs[0]));
}

/* ── M10 与 legacy 路径逐字对比（同一输入）──────────────────────────────── */

let legacy = null;
{
  // legacy 侧：用同一个写口把同两轮行写进另一份夹具，再跑 `packDaypartSegment`（产品里原来那条路）。
  recordFile.appendRecordLines({ atEpochSeconds: T1, lines: LINES1, dir: LEGACY.recordsDir });
  recordFile.appendRecordLines({ atEpochSeconds: T2, lines: LINES2, dir: LEGACY.recordsDir });
  const pack1 = packWire.packDaypartSegment({
    dayKey: DAY_KEY, daypart: '上午', recordsDir: LEGACY.recordsDir,
    storeFile: LEGACY.storeFile, indexFile: LEGACY.indexFile, tokensOf,
  });
  const pack2 = packWire.packDaypartSegment({
    dayKey: DAY_KEY, daypart: '下午', recordsDir: LEGACY.recordsDir,
    storeFile: LEGACY.storeFile, indexFile: LEGACY.indexFile, tokensOf,
  });
  legacy = {
    recordsText: recordsTextOf(LEGACY.recordsDir),
    storeText: readText(LEGACY.storeFile),
    indexText: readText(LEGACY.indexFile),
    blocks: diskOf(LEGACY.storeFile).blocks ?? [],
    entries: diskOf(LEGACY.indexFile).entries ?? [],
    packReasons: [pack1.reason, pack2.reason],
  };
  check('M10a legacy 侧两段都真落了块（reason=\'\'）', same(legacy.packReasons, ['', '']), legacy.packReasons);
  check('M10b 剧本逐字相同（同一输入的记录文本）',
    legacy.recordsText === recordsTextOf(CHARTER.recordsDir), '剧本不一致');
  check('M10c 块链逐字相同（同一输入的块）', same(legacy.blocks, store2.blocks),
    { charter: store2.blocks, legacy: legacy.blocks });
  check('M10d 索引逐字相同（同一输入的 chainRefs）', same(legacy.entries, index2.entries),
    { charter: index2.entries.length, legacy: legacy.entries.length });
  check('M10e 块文件指纹相同（sha256）',
    sha256(legacy.storeText) === sha256(readText(CHARTER.storeFile)),
    { charter: sha256(readText(CHARTER.storeFile)).slice(0, 16), legacy: sha256(legacy.storeText).slice(0, 16) });
  check('M10f 索引文件指纹相同（sha256）',
    sha256(legacy.indexText) === sha256(readText(CHARTER.indexFile)),
    { charter: sha256(readText(CHARTER.indexFile)).slice(0, 16), legacy: sha256(legacy.indexText).slice(0, 16) });
}

/* ── M11 负控制：换词元 ⇒ 块 hash 必须不同（对比不是恒真）────────────────── */

{
  const nc = {
    storeFile: path.join(OUT, 'nc', 'topic-store.json'),
    indexFile: path.join(OUT, 'nc', 'memory-index.json'),
  };
  const packed = packWire.packDaypartSegment({
    dayKey: DAY_KEY, daypart: '上午', recordsDir: LEGACY.recordsDir,
    storeFile: nc.storeFile, indexFile: nc.indexFile,
    tokensOf: () => [],
  });
  check('M11a 负控制：换词元打出来的块 hash 与章程那块不同',
    packed.block !== null && packed.block.hash !== block1.hash,
    { nc: packed.block?.hash, charter: block1.hash });
  check('M11b 负控制：条目的 tokens 也确实不同（空 vs 非空）',
    packed.block !== null && packed.block.entries.every((entry) => entry.tokens.length === 0),
    packed.block?.entries.map((entry) => entry.tokens));
}

/* ── M12 失败处理写在章程：产出写不进去 ⇒ 重试用尽停下 ───────────────────── */

{
  const crash = {
    recordsDir: path.join(OUT, 'crash', 'records'),
    storeFile: path.join(OUT, 'crash', 'topic-store.json'),
    indexFile: path.join(OUT, 'crash', 'memory-index.json'),
    runsDir: path.join(OUT, 'crash', 'runs'),
  };
  fs.mkdirSync(crash.recordsDir, { recursive: true });
  fs.mkdirSync(crash.runsDir, { recursive: true });
  const isOutputPath = (file) => file.includes(`${path.sep}outputs${path.sep}`) || file.includes('/outputs/');
  const crashingIo = {
    ...charterCore.NODE_IO,
    writeFileSync: (file, text) => {
      if (isOutputPath(file)) throw new Error('simulated power loss: 产出写不进去');
      charterCore.NODE_IO.writeFileSync(file, text);
    },
  };
  const crashed = await writeWire.runMemoryWriteCharter({
    runId: 'run-crash',
    atEpochSeconds: T1,
    recordLines: LINES1,
    runsDir: crash.runsDir,
    recordsDir: crash.recordsDir,
    storeFile: crash.storeFile,
    indexFile: crash.indexFile,
    tokensOf,
    now: () => FIXED_MS,
    io: crashingIo,
  });
  const lines = charterCore.readStepLines(charterCore.runDirOf(crash.runsDir, 'run-crash'), charterCore.NODE_IO)
    .map((line) => `${line.stepId}:${line.status}:${line.errorCode}`);
  check('M12a 产出写不进去 ⇒ 章程写的 retry 用尽后停下（blocked）',
    crashed.outcome.status === 'blocked' && crashed.outcome.stoppedAtStepId === 'record.append',
    { status: crashed.outcome.status, stoppedAt: crashed.outcome.stoppedAtStepId });
  check('M12b 台账留 retry ＋ failed（可复盘，不静默）',
    same(lines, ['record.append:retry:output-write-failed', 'record.append:failed:output-write-failed']), lines);
  check('M12c 重试没有重复追加记录（3 行，不是 6 行）',
    recordsLinesOf(crash.recordsDir).length === 3, recordsLinesOf(crash.recordsDir).length);
  check('M12d 后续步骤一件文件都不写（块／索引都没出现）',
    !fs.existsSync(crash.storeFile) && !fs.existsSync(crash.indexFile),
    { store: fs.existsSync(crash.storeFile), index: fs.existsSync(crash.indexFile) });
}

/* ── M13 flag 闸：只有 v2／charter 开新路径 ─────────────────────────────── */

const flagOn = [...writeWire.MEMORY_WRITE_FLAG_VALUES];
const flagOff = ['legacy', '', '1', 'on', 'true', 'V2', ' v2', 'charter '];
{
  check('M13a MEMORY_RUNTIME=v2／charter ⇒ 开新路径',
    same(flagOn, ['v2', 'charter'])
      && flagOn.every((value) => writeWire.memoryWriteCharterEnabled({ MEMORY_RUNTIME: value }) === true), flagOn);
  check('M13b 其余（含不设／legacy／1／on）⇒ 一律 legacy',
    writeWire.memoryWriteCharterEnabled({}) === false
      && flagOff.every((value) => writeWire.memoryWriteCharterEnabled({ MEMORY_RUNTIME: value }) === false),
    flagOff);
}

/* ── M15 产品调用点存在：ui-api 的 flag 闸 ＋ legacy 原路 ─────────────────── */

let uiApiWiring = null;
{
  // 〔拆分跟进〕产品侧章程写链的调用点已随 `ui-api.ts` 的职责拆分搬到 `ui-api-turn-report.ts`
  // （同一条断言：flag 闸＋章程入口＋legacy 原路都在产品调用点上；只改读哪个文件，判据未放宽）。
  const uiApi = readText(path.join(SRC, 'adapters', 'ui-api-turn-report.ts'));
  const importAt = uiApi.indexOf("from './charter-memory-write-wire.js'");
  const flagAt = uiApi.indexOf('const memoryRecord = memoryWriteCharterEnabled()');
  const charterAt = uiApi.indexOf('await runMemoryWriteCharter({');
  const legacyAt = uiApi.indexOf('const written = appendRecordLines({', flagAt);
  uiApiWiring = {
    importsWire: importAt > 0,
    flagGateAt: flagAt,
    charterCallAt: charterAt,
    legacyCallAt: legacyAt,
    legacyTextIntact: uiApi.includes("const gap = `剧本没落上：${error instanceof Error ? error.message : String(error)}`"),
  };
  check('M15a ui-api 从章程 wire 取 flag 闸与章程入口（产品调用点存在）',
    importAt > 0 && flagAt > 0 && charterAt > 0, uiApiWiring);
  check('M15b flag 开的那个分支确实走章程（runMemoryWriteCharter 在 flag 之后）',
    flagAt > 0 && charterAt > flagAt, { flagAt, charterAt });
  check('M15c flag 关时仍走原来的 appendRecordLines（legacy 原路在，且在 flag 之后）',
    legacyAt > flagAt, { flagAt, legacyAt });
  check('M15d legacy 分支的读数字面没被改（`剧本没落上：…`）', uiApiWiring.legacyTextIntact, uiApiWiring);
}

/* ── M14 readings 落盘 ＋ 逐字读回 ──────────────────────────────────────── */

{
  const readingsFile = path.join(OUT, 'readings.json');
  const readings = {
    task: 'b1-memory-write',
    charterId: memoryWrite.MEMORY_WRITE_CHARTER_ID,
    charterVersion: memoryWrite.MEMORY_WRITE_CHARTER_VERSION,
    capabilities: memoryWrite.MEMORY_WRITE_CAPABILITIES,
    steps: ['record.append', 'block.pack', 'index.chain'],
    onError: memoryWrite.MEMORY_WRITE_ON_ERROR,
    files: {
      records: path.relative(ROOT, path.join(CHARTER.recordsDir, `${DAY_KEY}.md`)).replace(/\\/gu, '/'),
      store: path.relative(ROOT, CHARTER.storeFile).replace(/\\/gu, '/'),
      index: path.relative(ROOT, CHARTER.indexFile).replace(/\\/gu, '/'),
      runs: path.relative(ROOT, CHARTER.runsDir).replace(/\\/gu, '/'),
    },
    runs: {
      turn1: statusesOf('run-turn1'),
      turn1Again: statusesOf('run-turn1-again'),
      turn2: statusesOf('run-turn2'),
      crash: statusesOf('run-crash'),
    },
    readings: {
      records: recordsLinesOf(CHARTER.recordsDir),
      blocks: store2.blocks.map((block) => ({ id: block.id, seg: block.seg, level: block.level, hash: block.hash, prevHash: block.prevHash, entries: block.entries.length })),
      indexEntries: index2.entries.map((entry) => ({ ref: entry.ref, chainRefs: entry.chainRefs })),
    },
    legacyCompare: {
      recordsEqual: legacy !== null && legacy.recordsText === recordsTextOf(CHARTER.recordsDir),
      blocksEqual: legacy !== null && same(legacy.blocks, store2.blocks),
      indexEqual: legacy !== null && same(legacy.entries, index2.entries),
      storeFingerprint: sha256(readText(CHARTER.storeFile)),
      legacyStoreFingerprint: legacy === null ? null : sha256(legacy.storeText),
      indexFingerprint: sha256(readText(CHARTER.indexFile)),
      legacyIndexFingerprint: legacy === null ? null : sha256(legacy.indexText),
    },
    flagValues: { on: flagOn, off: flagOff },
    uiApiWiring,
    results: checks,
    pass,
    fail,
  };
  const text = `${JSON.stringify(readings, null, 2)}\n`;
  fs.writeFileSync(readingsFile, text, 'utf8');
  check('M14a readings.json 落盘且逐字读回', readText(readingsFile) === text, readText(readingsFile).length);
  check('M14b readings.json 有判据明细（≥ 35 条）', readings.results.length >= 35, readings.results.length);  check('M14c readings.json 里记下了两轮的块与索引读数',
    readings.readings.blocks.length === 2 && readings.readings.indexEntries.length === 6,
    { blocks: readings.readings.blocks.length, entries: readings.readings.indexEntries.length });
  check('M14d readings.json 里记下了与 legacy 的对比结论',
    readings.legacyCompare.recordsEqual === true && readings.legacyCompare.blocksEqual === true
      && readings.legacyCompare.indexEqual === true, readings.legacyCompare);
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-memory-write：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
