#!/usr/bin/env node
/**
 * app/scripts/check-memory-pack.mjs —— 〔t1-source-pack〕**输入行带时刻 → 打包 → 区块 v8 → 索引 自检**
 *
 * 判据（任一 FAIL ⇒ exit 1）：`docs/memory-v2.md` §1／§3-R1／§3-R3／§8。
 * - T1 输入行带时刻：一行 = `<YYYY-MM-DD HH:MM:SS> <行文本>`；往返逐字；**旧格式（行首没时刻）⇒ 抛**；
 * - T2 同段归块：同一时段的行进同一块，条目 `at` 升序、`ref` 段内 1 起、`level=时段`、块链从创世接起；
 * - T3 跨段不混：只取本段的行，别段的行进 `skipped` 读数、不进块；空段 ⇒ 不落空块；
 * - T4 块形状 v8：`id/level/seg/entries[{ref,at,text,tokens,level}]/prevHash/hash/mergedFrom[]`，块里**没有** peg/score；
 * - T5 索引不改块（R3）：挂桩／情绪／主动标记／回忆次数／链引用写进 memory-index，**块哈希前后相同**，链仍通过；
 * - T6 追加不可改：同段再打包 ⇒ 不重复追加；同段再 `appendBlock` ⇒ 抛；
 * - T7 链断必红：改 `prevHash`／删一块／改条目一个字／改 `id`／`mergedFrom` 指向不存在的块 ⇒ `verifyChain` 红；
 * - T8 负控制（证明判据能红）：① 不按段过滤的「假打包」会把别段的行混进块 ⇒ T3 的断言会红；
 *      ② 把 peg 塞回块体的「假索引」会改块哈希 ⇒ T5 的断言会红；③ 关掉 `verifyChain` 的检查（假校验器）⇒ T7 会红。
 *
 * ## 怎么跑（不依赖 `app/dist`）
 * 本步**不许 emit 到 `app/dist`**（并行任务共用那份目录），所以自己把要测的几个 `.ts` 就地转译到
 * `_tmp/memory-pack/build/`（`typescript.transpileModule`，按相对 import 递归），再 `import()`。
 * 用法：`./product/desktop/runtime/node.exe ./app/scripts/check-memory-pack.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'memory-pack');
const BUILD = path.join(OUT, 'build');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
// 生成物目录自带 package.json（`type: module`）：`app/scripts/**` 的 .js 按 ESM 读，
// 而不必依赖仓库根的 package.json（本工作区根那份是空的，Node 会报 ERR_INVALID_PACKAGE_CONFIG）。
fs.writeFileSync(path.join(BUILD, 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}
`, 'utf8');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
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

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

/** 一条相对 import 的目标 ts 文件（`./x.js` → `x.ts`）。 */
function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-memory-pack] 找不到 ${fromFile} 里 import 的 ${spec}`);
}

/** 递归把入口文件及其相对依赖转译到 `_tmp/memory-pack/build/app/src/**`。 */
const done = new Set();
function transpile(file) {
  if (done.has(file)) return;
  done.add(file);
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/gu)) {
    const dependency = resolveImport(file, match[1]);
    if (dependency !== null) transpile(dependency);
  }
  const relative = path.relative(path.join(ROOT, 'app', 'src'), file);
  const output = path.join(BUILD, 'app', 'src', relative.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, sourceMap: false },
  });
  if (diagnostics !== undefined && diagnostics.length > 0) {
    const text = diagnostics.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')).join('；');
    throw new Error(`[check-memory-pack] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

const ENTRIES = ['core/memory/record.ts', 'core/memory/blockchain.ts', 'core/memory/pack.ts', 'core/memory/index-store.ts'];
for (const entry of ENTRIES) transpile(path.join(SRC, entry));

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const record = await load('core/memory/record.js');
const chain = await load('core/memory/blockchain.js');
const pack = await load('core/memory/pack.js');
const indexMod = await load('core/memory/index-store.js');

/* ── 夹具：一晚的输入行（本地时刻 → epoch 秒）──────────────────────────── */

const at = (y, mo, d, h, mi, s = 0) => Math.floor(new Date(y, mo - 1, d, h, mi, s, 0).getTime() / 1000);

const LINE = (atSeconds, lineText) => record.sourceLineOfRecordText(atSeconds, lineText);

/* ── T1 输入行带时刻 ─────────────────────────────────────────────────────── */
{
  const moment = at(2026, 11, 29, 21, 3, 7);
  const diskLine = record.recordLineOf({ at: moment, kind: 'user', text: '我回来了' });
  check('T1 磁盘行＝`时刻 空格 行文本`',
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} 用户：我回来了$/u.test(diskLine), diskLine);
  check('T1 行首时刻逐字＝本地墙上时间', diskLine.startsWith('2026-11-29 21:03:07 '), diskLine);
  const back = record.parseRecordLine(diskLine);
  check('T1 往返：时刻/类型/文本都对',
    back.at === moment && back.kind === 'user' && back.text === '我回来了', back);
  const work = record.recordLineOf({ at: moment, kind: 'work', text: 'memory.tidy', tool: 'memory.tidy' });
  check('T1 工作行带时刻且工具标识原文照抄',
    work === '2026-11-29 21:03:07 角色[工作：memory.tidy]', work);
  check('T1 旧格式（行首没时刻）⇒ 抛', throwsOf(() => record.parseRecordLine('用户：我回来了')) !== '');
  check('T1 负控制：旧格式的错误话术点明「旧格式作废」',
    /旧格式作废/u.test(throwsOf(() => record.parseRecordLine('角色：嗯'))),
    throwsOf(() => record.parseRecordLine('角色：嗯')));
  check('T1 未知行类型 ⇒ 抛', throwsOf(() => record.parseRecordLine('2026-11-29 21:03:07 旁白：谁')) !== '');
}

/* ── 夹具造两段的行：睡前（22:00–02:00）与晚上（18:00–22:00）────────────── */

const linesOfNight = [
  LINE(at(2026, 11, 29, 21, 40, 0), '用户：我困了'),
  LINE(at(2026, 11, 29, 22, 5, 0), '用户：你还醒着吗'),
  LINE(at(2026, 11, 29, 22, 6, 0), '角色[分析]：他在找我'),
  LINE(at(2026, 11, 29, 22, 7, 0), '角色：醒着。'),
  LINE(at(2026, 11, 29, 22, 9, 0), '角色[工作：memory.tidy]'),
];

/* 段键直接问 record/memory 之外的那份口径：用 pack 暴露的 `segmentKeyOfLine`（同 daypartKeyOf）。 */
const segNight = '2026-11-29#睡前';
const segEvening = '2026-11-29#晚上';
{
  const segOfEvening = [];
  for (const line of linesOfNight) segOfEvening.push(pack.segmentKeyOfLine(line));
  check('T1 夹具：21:40 落「晚上」、22:05 落「睡前」（时段真按时刻分）',
    segOfEvening[0] === segEvening && segOfEvening[1] === segNight, segOfEvening);
}

/* ── T2／T3 同段归块、跨段不混 ───────────────────────────────────────────── */
const tokensOf = (line) => line.text.split(/[，。、\s]+/u).filter((word) => word.length >= 2).slice(0, 3);
{
  const reading = pack.packSegmentOf({ seg: segNight, lines: linesOfNight, tokensOf });
  check('T2 睡前段归 4 条（21:40 那条属「晚上」⇒ 不进块）', reading.entryCount === 4, reading.entryCount);
  check('T2 跨段不混：别段那条进 skipped 读数', reading.skipped.length === 1 && reading.skipped[0].seg === segEvening, reading.skipped);
  check('T2 条目 at 升序', reading.draft.entries.every((entry, position) => position === 0 || entry.at >= reading.draft.entries[position - 1].at),
    reading.draft.entries.map((entry) => entry.at));
  check('T2 条目 ref＝段内 1 起且互不相同',
    reading.draft.entries.map((entry) => entry.ref).join('｜') === `raw#${segNight}#1｜raw#${segNight}#2｜raw#${segNight}#3｜raw#${segNight}#4`,
    reading.draft.entries.map((entry) => entry.ref));
  check('T2 条目 text＝行文本原文（含行类型标签）',
    reading.draft.entries.some((entry) => entry.text === '用户：你还醒着吗')
    && reading.draft.entries.some((entry) => entry.text === '角色[工作：memory.tidy]'),
    reading.draft.entries.map((entry) => entry.text));
  check('T2 块 level＝时段', reading.level === '时段' && reading.draft.level === '时段', { level: reading.level });
  check('T2 tokens 抽取结果进条目（去重、非空）',
    reading.draft.entries.every((entry) => entry.tokens.every((token) => typeof token === 'string' && token.trim() !== '')), reading.draft.entries.map((entry) => entry.tokens));

  const empty = pack.packSegmentOf({ seg: '2026-11-30#清晨', lines: linesOfNight, tokensOf });
  check('T3 空段（一条行都不属于它）⇒ 0 条、不编空块', empty.entryCount === 0 && empty.skipped.length === 5, empty.entryCount);

  // 负控制：不按段过滤的「假打包」⇒ T3 的断言会红
  const fakeEntries = linesOfNight.map((line, position) => ({
    ref: `raw#${segNight}#${String(position + 1)}`, at: line.at, text: record.recordLineTextOf(line), tokens: [], level: '时段',
  }));
  check('T3 负控制：不按段过滤 ⇒ 5 条（真实现 4 条）⇒ 同段归块的断言会红', fakeEntries.length !== reading.entryCount, fakeEntries.length);
}

/* ── T4 块形状 v8 ＋ 追加进链 ───────────────────────────────────────────── */
const nightPack = pack.packIntoChain([], { seg: segNight, lines: linesOfNight, tokensOf });
/** 两块链（晚上 → 睡前）：T7「删掉中间一块」需要一个真的有后续块的链。 */
let twoChain = null;
const eveningOnly = [LINE(at(2026, 11, 29, 20, 10, 0), '用户：晚饭吃什么')];
{
  const block = nightPack.block;
  check('T4 落了块', block !== null && nightPack.reason === '', nightPack.reason);
  const keys = Object.keys(block).sort().join(',');
  check('T4 块字段＝id/entries/hash/level/mergedFrom/prevHash/seg（形状 v8 逐字）',
    keys === 'entries,hash,id,level,mergedFrom,prevHash,seg', keys);
  check('T4 块携带 4 条条目', block.entries.length === 4, block.entries.length);
  check('T4 条目字段＝at/level/ref/text/tokens',
    Object.keys(block.entries[0]).sort().join(',') === 'at,level,ref,text,tokens', Object.keys(block.entries[0]));
  check('T4 块里没有 peg／score（R3：挂桩进索引）',
    !Object.keys(block).includes('peg') && !Object.keys(block).includes('types')
    && !Object.keys(block.entries[0]).includes('peg') && !Object.keys(block.entries[0]).includes('score'),
    Object.keys(block.entries[0]));
  check('T4 创世块 prevHash＝64 个 0', block.prevHash === chain.GENESIS_PREV_HASH, block.prevHash);
  check('T4 id＝`blk:`＋hash 前 16 位', block.id === `blk:${block.hash.slice(0, 16)}`, block.id);
  check('T4 mergedFrom＝空数组（非合并块）', Array.isArray(block.mergedFrom) && block.mergedFrom.length === 0, block.mergedFrom);
  check('T4 单块链校验通过', chain.verifyChain(nightPack.chain).ok === true, chain.verifyChain(nightPack.chain).red);

  // 第二段：晚上（seg 更小，但同层级必须严格递增 ⇒ 先晚上后睡前是本例的顺序）
  const evening = pack.packIntoChain([], { seg: segEvening, lines: eveningOnly, tokensOf });
  const two = pack.packIntoChain(evening.chain, { seg: segNight, lines: linesOfNight, tokensOf });
  check('T4 两段两块、链尾接上（prevHash＝上一块 hash）',
    two.chain.length === 2 && two.chain[1].prevHash === two.chain[0].hash, two.chain.map((item) => item.prevHash));
  check('T4 两块链校验通过', chain.verifyChain(two.chain).ok === true, chain.verifyChain(two.chain).red);
  twoChain = two.chain;
}

/* ── T6 追加不可改 ──────────────────────────────────────────────────────── */
{
  const again = pack.packIntoChain(nightPack.chain, { seg: segNight, lines: linesOfNight, tokensOf });
  check('T6 同段再打包 ⇒ 不重复追加（reason=already-packed）',
    again.reason === 'already-packed' && again.block === null && again.chain.length === 1, { reason: again.reason });
  check('T6 同段再 appendBlock ⇒ 抛（同段只许一块）',
    /同一时段同一层级不许再追加/u.test(throwsOf(() => chain.appendBlock(nightPack.chain, nightPack.block))),
    throwsOf(() => chain.appendBlock(nightPack.chain, nightPack.block)));
  const emptyAppend = pack.packIntoChain([], { seg: '2026-11-30#清晨', lines: linesOfNight, tokensOf });
  check('T6 空段不落块（reason=empty）', emptyAppend.reason === 'empty' && emptyAppend.block === null, emptyAppend.reason);
}

/* ── T5 索引不改块（R3）────────────────────────────────────────────────── */
let indexEvidence = null;
{
  const beforeChain = nightPack.chain;
  const beforeHash = beforeChain[0].hash;
  const ref = beforeChain[0].entries[1].ref;
  let index = indexMod.emptyMemoryIndex();
  index = indexMod.withPegOf(index, ref, 'F01-P1');
  index = indexMod.withEmotionOf(index, ref, 0.62);
  index = indexMod.withMarkOf(index, ref, 'like');
  index = indexMod.withRecallHitOf(index, ref);
  index = indexMod.withRecallHitOf(index, ref);
  index = indexMod.withChainRefOf(index, ref, { blockId: beforeChain[0].id, seg: segNight, at: beforeChain[0].entries[1].at });
  const entry = indexMod.indexEntryOf(index, ref);
  check('T5 挂桩记进索引', JSON.stringify(entry.pegs) === '["F01-P1"]', entry.pegs);
  check('T5 情绪记进索引', entry.emotion === 0.62, entry.emotion);
  check('T5 主动标记记进索引', JSON.stringify(entry.marks) === '["like"]', entry.marks);
  check('T5 回忆次数＝2（只记次数，不加分）', entry.recallCount === 2, entry.recallCount);
  check('T5 链引用指回块（blockId／seg／at）',
    entry.chainRefs.length === 1 && entry.chainRefs[0].blockId === beforeChain[0].id
    && entry.chainRefs[0].seg === segNight, entry.chainRefs);
  check('T5 索引不改块：块哈希前后相同', beforeChain[0].hash === beforeHash
    && beforeChain[0].hash === nightPack.chain[0].hash, { beforeHash, afterHash: beforeChain[0].hash });
  check('T5 索引不改块：块体逐字相同（深浅比对）',
    JSON.stringify(beforeChain[0]) === JSON.stringify(nightPack.chain[0]), 'block 内容有变');
  check('T5 索引写完链仍通过', chain.verifyChain(beforeChain).ok === true, chain.verifyChain(beforeChain).red);
  check('T5 缺省值：没记过的 ref 是空值（不编）',
    (() => { const empty = indexMod.indexEntryOf(index, 'raw#2026-11-29#晚上#1');
      return empty.pegs.length === 0 && empty.emotion === 0 && empty.marks.length === 0
        && empty.recallCount === 0 && empty.chainRefs.length === 0; })(), '缺省值不对');
  const disk = indexMod.memoryIndexToDiskShape(index);
  const backIndex = indexMod.fromMemoryIndexDiskShape(JSON.parse(JSON.stringify(disk)));
  check('T5 索引可往返（磁盘形状 → 索引）', JSON.stringify(backIndex) === JSON.stringify(disk), '往返不一致');

  // 负控制：把 peg 塞回块体（假索引）⇒ 块哈希必变 ⇒ T5 的「哈希前后相同」会红
  const peggedBlockBody = {
    level: nightPack.block.level,
    seg: nightPack.block.seg,
    entries: nightPack.block.entries.map((item) => ({ ...item, peg: 'F01-P1' })),
    mergedFrom: nightPack.block.mergedFrom,
    prevHash: nightPack.block.prevHash,
  };
  const fakeHash = chain.memoryBlockHashOf(peggedBlockBody);
  check('T5 负控制：把挂桩写进块体 ⇒ 块哈希变 ⇒「索引不改块」的断言会红', fakeHash !== beforeHash, { fakeHash, beforeHash });

  indexEvidence = { ref, entry, blockId: nightPack.block.id, blockHash: nightPack.block.hash, index };
}

/* ── T7 链断／篡改必红 ─────────────────────────────────────────────────── */
{
  const chain2 = nightPack.chain;
  const clone = () => JSON.parse(JSON.stringify(chain2));
  const ok = chain.verifyChain(chain2);
  check('T7 正控制：未改动的链通过（判据不是恒红）', ok.ok === true, ok.red);

  const brokenPrev = clone();
  brokenPrev[0].prevHash = chain.GENESIS_PREV_HASH.replace(/0$/, '1');
  check('T7 断链（prevHash 被改）⇒ 红', chain.verifyChain(brokenPrev).ok === false,
    chain.verifyChain(brokenPrev).red.slice(0, 2));

  const tamperedText = clone();
  tamperedText[0].entries[0] = { ...tamperedText[0].entries[0], text: `${tamperedText[0].entries[0].text}（改过）` };
  check('T7 篡改（条目 text 改一个字）⇒ 红', chain.verifyChain(tamperedText).ok === false,
    chain.verifyChain(tamperedText).red.slice(0, 2));

  const tamperedId = clone();
  tamperedId[0].id = 'blk:0000000000000000';
  check('T7 篡改（id 与 hash 不符）⇒ 红', chain.verifyChain(tamperedId).ok === false,
    chain.verifyChain(tamperedId).red.slice(0, 2));

  // 断链：从两块链里删掉第一块（后一块的 prevHash 就接不上了）
  const dropped = JSON.parse(JSON.stringify(twoChain));
  dropped.splice(0, 1);
  check('T7 删掉中间一块（断链）⇒ 红', chain.verifyChain(dropped).ok === false,
    chain.verifyChain(dropped).red.slice(0, 2));

  const rehashed = clone();
  rehashed[0].entries[0].text = '换成别的';
  rehashed[0].hash = chain.memoryBlockHashOf({
    level: rehashed[0].level, seg: rehashed[0].seg, entries: rehashed[0].entries,
    mergedFrom: rehashed[0].mergedFrom, prevHash: rehashed[0].prevHash,
  });
  check('T7 改内容又重算 hash（但 id 没跟着改）⇒ 红', chain.verifyChain(rehashed).ok === false,
    chain.verifyChain(rehashed).red.slice(0, 2));

  const bogusMerge = clone();
  bogusMerge[0].mergedFrom = ['blk:ffffffffffffffff'];
  bogusMerge[0].hash = chain.memoryBlockHashOf({
    level: bogusMerge[0].level, seg: bogusMerge[0].seg, entries: bogusMerge[0].entries,
    mergedFrom: bogusMerge[0].mergedFrom, prevHash: bogusMerge[0].prevHash,
  });
  bogusMerge[0].id = `blk:${bogusMerge[0].hash.slice(0, 16)}`;
  check('T7 mergedFrom 指向不存在的块 ⇒ 红（合并来源不许凭空造）', chain.verifyChain(bogusMerge).ok === false,
    chain.verifyChain(bogusMerge).red.slice(0, 2));

  // 负控制：把校验器换成「恒 ok」的假实现 ⇒ T7 的断言会红（证明判据不是摆设）
  const fakeVerify = () => ({ ok: true, red: [], blocks: 0, headHash: '', ids: [] });
  check('T7 负控制：假校验器（恒 ok）⇒ 篡改块被判绿 ⇒ 本步必红',
    fakeVerify(tamperedText).ok === true && chain.verifyChain(tamperedText).ok === false);
}

/* ── 证据 ───────────────────────────────────────────────────────────────── */
{
  const evidence = {
    segs: { night: segNight, evening: segEvening },
    lines: linesOfNight.map((line) => record.recordLineOf(line)),
    block: {
      id: nightPack.block.id,
      level: nightPack.block.level,
      seg: nightPack.block.seg,
      entries: nightPack.block.entries,
      prevHash: nightPack.block.prevHash,
      hash: nightPack.block.hash,
      mergedFrom: nightPack.block.mergedFrom,
    },
    index: indexEvidence === null ? null : {
      ref: indexEvidence.ref,
      entry: indexEvidence.entry,
      blockId: indexEvidence.blockId,
      blockHash: indexEvidence.blockHash,
    },
    verification: chain.verifyChain(nightPack.chain),
  };
  fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
}

console.log('');
console.log(`打包／区块 v8／索引 自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-pack/readings.json');
process.exitCode = fail === 0 ? 0 : 1;
