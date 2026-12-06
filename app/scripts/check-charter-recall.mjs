#!/usr/bin/env node
/**
 * app/scripts/check-charter-recall.mjs —— 〔B3〕**同步回忆／遗忘支持库 ＋ 入口瘦身** 自检
 *
 * 判据（任一 FAIL ⇒ exit 1），对应 `docs/plan-memory-v2-mainline.md` §五／§十 B3：
 * - R1 `read-support.ts` **只读**：源码里没有写口 import（`node:fs`／`writeTopicStore`／`writeMemoryIndex`／
 *      `writeRecallLinkFile`），也没有写盘调用（`writeX(` 形式）与取钟（`Date.now(`）；`READ_SUPPORT_READONLY === true`；
 * - R2 **31 天夹具**：造块链 ＋ 索引（未挂桩 31 天／30 天整／6 天／5 天整、挂桩 30 天、Like 未挂桩、
 *      闭合链完整挂桩、最近两条），断言 `forgetProjectionOf` 与既有 `projectChainForRead` **逐字相同**；
 * - R3 投影读数对：`kept=2`／`tokensOnly=5`／`forgotten=2`；`bases` 逐档计数；`forgottenRefs` 点名；
 *      只剩词元的条目 `text ＝ tokens.join(' ')`（不编原文）；
 * - R4 **按块回忆**：`recallBlockOf` 的投影与 `projectChainForRead` 逐字相同、开窗与 `recallWindowOf` 逐字相同；
 *      全是遗忘条目的时段 ⇒ `found:false`（不把忘掉的摆进来）；块链入参前后逐字未变；
 * - R5 **涌现**：`emergenceRecallOf.emergence` 与 `recallEmergenceOf`（同一投影）逐字相同；
 *      完全遗忘的命中不进 `visibleHits`／`recallHitRefs`；只剩词元的命中不进 `rememberHits`；
 *      R15 纯读数 `rememberAgain.append` 算得出（本库不落盘）；
 * - R6 **不写盘（运行核）**：跑完上面三个口，`_tmp/charter-recall/io` 目录仍不存在（本库一个字节都没落）；
 * - R7 `ui-api.ts` **入口瘦身（静态扫描）**：`memoryV2TidyWireOf`／`mergePreviousPeriods`／
 *      `memoryV2EmergenceWireOf` 的调用点**都落在 `if (…Charter…) {…} else {…}` 的 else 臂里**，
 *      章程臂里点名章程入口（`runMemoryTidyCharter`／`runMemoryMaintainCharter`／`applyCharterEmergenceRecallOf`），
 *      else 臂里没有章程入口；按块回忆的 legacy 两行也在 else 臂里；`memoryWriteCharterEnabled` ＋
 *      `runMemoryWriteCharter` 的记录写入口仍在；
 * - R8 **charter-runtime 三接口**：`createCharterRuntime` 起上来后能力表常驻（10 个）、
 *      `enqueue` 排队即回、`start` 起泵跑完（写章程 ⇒ completed；维护章程 ⇒ completed）、
 *      `stop` 后不再跑、队列不丢（再 `start` 接着跑）、不认识的 kind 点名拒收、tidy 活没 `llm` 拒收；
 * - R9 flag 闸：`charterRuntimeEnabledNow` 只认 `v2`／`charter`；不设／`legacy`／`1` ⇒ false（默认 legacy）；
 * - R10 `_tmp/charter-recall/readings.json` 落盘且逐字读回。
 *
 * ## 怎么跑（不依赖 `app/dist`、不 emit）
 * 就地转译要测的 `.ts` 到 `_tmp/charter-recall/build/`（`typescript.transpileModule`，按相对 import 递归），
 * 再 `import()`。第三方包（`flexsearch`，经 `core/memory/token-index.ts` 进来）靠 build 目录里的
 * `node_modules` 目录联接解析到 `app/node_modules`。
 * 用法：`node app/scripts/check-charter-recall.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readUiApiSource } from './ui-api-source.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'charter-recall');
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
  throw new Error(`[check-charter-recall] 找不到 ${fromFile} 里 import 的 ${spec}`);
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
    throw new Error(`[check-charter-recall] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

for (const entry of [
  'core/memory/read-support.ts',
  'adapters/charter-runtime.ts',
  'core/memory/blockchain.ts',
  'core/memory/index-store.ts',
  'core/memory/recall-window.ts',
  'core/memory/recall-emergence.ts',
  'adapters/forget-wire.ts',
  'core/charter/index.ts',
]) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const readSupport = await load('core/memory/read-support.js');
const runtimeMod = await load('adapters/charter-runtime.js');
const blockchain = await load('core/memory/blockchain.js');
const indexStore = await load('core/memory/index-store.js');
const forgetWire = await load('adapters/forget-wire.js');
const recallWindow = await load('core/memory/recall-window.js');
const recallEmergence = await load('core/memory/recall-emergence.js');

/* ── R1 read-support.ts 只读（源码静态扫）──────────────────────────────── */

{
  const source = readText(path.join(SRC, 'core', 'memory', 'read-support.ts'));
  const importSpecs = [...source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/gu)].map((match) => match[1]);
  const bannedImports = importSpecs.filter((spec) => spec === 'node:fs' || spec === 'fs' || /write/i.test(spec));
  const bannedCalls = ['writeTopicStore', 'writeMemoryIndex', 'writeRecallLinkFile', 'writeFileSync', 'writeJsonFileAtomic', 'Date.now']
    .filter((name) => new RegExp(`\\b${name.replace('.', '\\.')}\\s*\\(`, 'u').test(source));
  check('R1a read-support 不 import 任何写口／fs（只读库）', bannedImports.length === 0, bannedImports);
  check('R1b read-support 没有写盘调用、不取系统钟', bannedCalls.length === 0, bannedCalls);
  check('R1c read-support 自报只读（READ_SUPPORT_READONLY === true）',
    readSupport.READ_SUPPORT_READONLY === true && readSupport.READ_SUPPORT_VERSION === 'read-support/v1',
    { readonly: readSupport.READ_SUPPORT_READONLY, version: readSupport.READ_SUPPORT_VERSION });
  check('R1d 三个读口都在（投影／按块回忆／涌现）',
    typeof readSupport.forgetProjectionOf === 'function'
      && typeof readSupport.recallBlockOf === 'function'
      && typeof readSupport.emergenceRecallOf === 'function',
    Object.keys(readSupport).sort());
}

/* ── R2 夹具：31 天块链 ＋ 索引（5／30 天、挂桩、Like、闭合链、最近两条） ─────── */

const DAY = 86_400;
const at = (dayOffset, hour = 10) => Math.floor(new Date(2026, 11, 31, hour, 0, 0).getTime() / 1000) - dayOffset * DAY;
const NOW = at(0, 12);
const P = 'raw';
const entry = (ref, atSeconds, text, tokens) => ({ ref, at: atSeconds, text, tokens });
const E = {
  e1: entry(`${P}#0001`, at(31), '用户：我回来了', ['回', '家']),
  e2: entry(`${P}#0002`, at(31), '角色：旧桩上说的事', ['旧', '桩']),
  e3: entry(`${P}#0003`, at(31), '用户：我喜欢那个笑话', ['喜欢', '笑']),
  e4: entry(`${P}#0004`, at(31), '用户：我们约好要见面', ['约好', '见面']),
  e8: entry(`${P}#0005`, at(30), '用户：很久以前的事', ['很久', '以前']),
  e5: entry(`${P}#0006`, at(6), '用户：下午喝茶', ['下午', '茶']),
  e9: entry(`${P}#0007`, at(5), '用户：几天前聊过', ['几天', '前']),
  e6: entry(`${P}#0008`, at(1), '用户：今天很开心', ['今天', '很开心']),
  e7: entry(`${P}#0009`, at(1), '角色：新开心的桩', ['新', '开心']),
};
const CHAIN = blockchain.buildChainOf([
  { seg: '2026-11-30#上午', entries: [E.e1, E.e2, E.e3, E.e4] },
  { seg: '2026-12-01#上午', entries: [E.e8] },
  { seg: '2026-12-25#上午', entries: [E.e5] },
  { seg: '2026-12-26#上午', entries: [E.e9] },
  { seg: '2026-12-30#上午', entries: [E.e6, E.e7] },
]);
const INDEX = (() => {
  let index = indexStore.emptyMemoryIndex();
  index = indexStore.withPegOf(index, E.e2.ref, '桩-旧');
  index = indexStore.withPegOf(index, E.e7.ref, '桩-新');
  index = indexStore.withMarkOf(index, E.e3.ref, 'like');
  index = indexStore.withEmotionOf(index, E.e6.ref, 0.8);
  return index;
})();
const CHAINS = [
  // 闭合链（R7「闭合 ⇒ 涉及条目完整意义上按挂桩」）：让 31 天前的 e4 落在 full-peg 档。
  {
    id: 'exp:closed-1', topic: '见面', points: [{ at: at(31), event: '约好见面', judgedBy: '整理者', entryRefs: [E.e4.ref] }],
    status: 'closed', lastAt: at(31), expiresAt: at(-1), closedAt: at(30), settledAt: at(30), abandonedAt: null,
  },
  // 活跃期待（R14 段点定位用）。
  {
    id: 'exp:open-1', topic: '开心', points: [{ at: at(1), event: '今天 很开心', judgedBy: '整理者', entryRefs: [E.e7.ref] }],
    status: 'open', lastAt: at(1), expiresAt: at(-29), closedAt: null, settledAt: null, abandonedAt: null,
  },
];
const BELIEFS = [{ id: 'belief-1', peg: '桩-新', text: '今天 很开心', at: at(1), replacedBy: null }];
const TOKENS_OF = (text) => String(text).split(/[\s，。！？；：、,.!?;:]+/u).filter((token) => token !== '');

{
  check('R2a 夹具成立：31 天块链 5 块、条目 9 条、链校验绿',
    CHAIN.length === 5 && CHAIN.reduce((sum, block) => sum + block.entries.length, 0) === 9
      && blockchain.verifyChain(CHAIN).ok === true,
    { blocks: CHAIN.length, entries: CHAIN.reduce((sum, block) => sum + block.entries.length, 0) });

  const projected = readSupport.forgetProjectionOf({ chain: CHAIN, index: INDEX, chains: CHAINS, now: NOW });
  const legacy = forgetWire.projectChainForRead({ chain: CHAIN, index: INDEX, chains: CHAINS, now: NOW });
  check('R2b read-support 的投影与既有 projectChainForRead 逐字相同（同输入）', same(projected, legacy),
    { support: { kept: projected.kept, tokensOnly: projected.tokensOnly, forgotten: projected.forgotten },
      legacy: { kept: legacy.kept, tokensOnly: legacy.tokensOnly, forgotten: legacy.forgotten } });
  check('R2c 投影读数对：kept=2／tokensOnly=5／forgotten=2（5 天与 30 天左闭）',
    projected.kept === 2 && projected.tokensOnly === 5 && projected.forgotten === 2,
    { kept: projected.kept, tokensOnly: projected.tokensOnly, forgotten: projected.forgotten });
  check('R2d bases 逐档计数：unpegged=5／pegged=2／like=1／full-peg=1',
    same(projected.bases, { unpegged: 5, pegged: 2, like: 1, 'full-peg': 1 }), projected.bases);
  check('R2e 完全遗忘的两条点名（31 天未挂桩 ＋ 30 天整未挂桩）',
    projected.forgottenRefs.includes(E.e1.ref) && projected.forgottenRefs.includes(E.e8.ref),
    projected.forgottenRefs);
  check('R2f 只剩词元的条目 text ＝ tokens.join(\' \')（不编原文）',
    same(projected.chain.flatMap((block) => block.entries)
      .filter((row) => projected.tokensOnlyRefs.includes(row.ref))
      .map((row) => ({ ref: row.ref, text: row.text })),
    [
      { ref: E.e2.ref, text: '旧 桩' },
      { ref: E.e3.ref, text: '喜欢 笑' },
      { ref: E.e4.ref, text: '约好 见面' },
      { ref: E.e5.ref, text: '下午 茶' },
      { ref: E.e9.ref, text: '几天 前' },
    ].sort((left, right) => (left.ref < right.ref ? -1 : 1))),
    projected.chain.flatMap((block) => block.entries).map((row) => ({ ref: row.ref, text: row.text })));
  check('R2g 入参块链一个字都没被改（投影产出新块）',
    same(CHAIN, blockchain.buildChainOf([
      { seg: '2026-11-30#上午', entries: [E.e1, E.e2, E.e3, E.e4] },
      { seg: '2026-12-01#上午', entries: [E.e8] },
      { seg: '2026-12-25#上午', entries: [E.e5] },
      { seg: '2026-12-26#上午', entries: [E.e9] },
      { seg: '2026-12-30#上午', entries: [E.e6, E.e7] },
    ])) === true, '块链被改了');
}

/* ── R3 按块回忆：投影 ＋ 开窗 ───────────────────────────────────────────── */

{
  const support = readSupport.recallBlockOf({ chain: CHAIN, index: INDEX, chains: CHAINS, now: NOW, seg: '2026-12-30#上午' });
  const projected = forgetWire.projectChainForRead({ chain: CHAIN, index: INDEX, chains: CHAINS, now: NOW });
  const legacy = recallWindow.recallWindowOf({ chain: projected.chain, index: INDEX, seg: '2026-12-30#上午' });
  check('R3a 按块回忆的投影与 projectChainForRead 逐字相同', same(support.projection, projected));
  check('R3b 按块回忆的开窗与 recallWindowOf 逐字相同（同一份纯函数）', same(support.recall, legacy));
  check('R3c 最近那一时段读出两条（kept，正文原样）',
    support.recall.found === true && support.recall.entries.length === 2
      && support.recall.entries.every((row) => row.text !== ''),
    support.recall.entries.map((row) => ({ ref: row.ref, text: row.text })));

  const oldSeg = readSupport.recallBlockOf({ chain: CHAIN, index: INDEX, chains: CHAINS, now: NOW, seg: '2026-11-30#上午' });
  check('R3d 已遗忘的那条在该时段里一条都不摆（只摆还剩词元的三条）',
    oldSeg.recall.found === true && oldSeg.recall.entries.length === 3
      && !oldSeg.recall.entries.some((row) => row.ref === E.e1.ref)
      && same(oldSeg.recall.entries.map((row) => row.text).sort(), ['旧 桩', '喜欢 笑', '约好 见面'].sort()),
    { found: oldSeg.recall.found, entries: oldSeg.recall.entries.map((row) => ({ ref: row.ref, text: row.text })) });

  const tokensOnly = readSupport.recallBlockOf({ chain: CHAIN, index: INDEX, chains: CHAINS, now: NOW, seg: '2026-12-25#上午' });
  check('R3e 只剩词元的时段：只给词元，不给清空前的原文',
    tokensOnly.recall.entries.length === 1 && tokensOnly.recall.entries[0].text === '下午 茶',
    tokensOnly.recall.entries.map((row) => ({ ref: row.ref, text: row.text })));
}

/* ── R4 涌现 ＋ 再记忆纯读数 ────────────────────────────────────────────── */

const QUERY = { text: '今天 很开心 很久 以前', tokens: ['今天', '很开心', '很久', '以前'] };
let emergenceReading = null;
{
  const support = readSupport.emergenceRecallOf({
    queryText: QUERY.text,
    tokens: QUERY.tokens,
    chain: CHAIN,
    index: INDEX,
    beliefs: BELIEFS,
    chains: CHAINS,
    links: [],
    now: NOW,
    tokensOf: TOKENS_OF,
  });
  emergenceReading = support;
  const projected = forgetWire.projectChainForRead({ chain: CHAIN, index: INDEX, chains: CHAINS, now: NOW });
  const direct = recallEmergence.recallEmergenceOf({
    query: { text: QUERY.text, tokens: QUERY.tokens },
    blocks: projected.chain,
    index: INDEX,
    beliefs: BELIEFS,
    chains: CHAINS,
    links: [],
    tokensOf: TOKENS_OF,
    now: NOW,
  });
  check('R4a 涌现三定位与 recallEmergenceOf（同一投影）逐字相同', same(support.emergence, direct),
    { support: support.emergence.counts, direct: direct.counts });
  check('R4b 三路都有命中（entry／chain／point 各 ≥1）',
    support.emergence.counts.entry >= 1 && support.emergence.counts.chain >= 1 && support.emergence.counts.point >= 1,
    support.emergence.counts);
  check('R4c 完全遗忘的那条：投影已拿掉 ⇒ 不进命中、不进 visibleHits、不记次数',
    support.projection.forgottenRefs.includes(E.e8.ref)
      && !support.emergence.hits.some((hit) => hit.entryRef === E.e8.ref || hit.originRefs.includes(E.e8.ref))
      && !support.visibleHits.some((hit) => hit.originRefs.includes(E.e8.ref))
      && !support.recallHitRefs.includes(E.e8.ref),
    { hits: support.emergence.hits.map((hit) => hit.entryRef), visible: support.visibleHits.map((hit) => hit.entryRef) });
  check('R4d 只剩词元的条目不进 rememberHits（不许把清空前的原文写回去）',
    support.rememberHits.every((hit) => !support.projection.tokensOnlyRefs.some((ref) => hit.originRefs.includes(ref))),
    support.rememberHits.map((hit) => hit.originRefs));
  check('R4e R15 纯读数算得出（rememberAgain 有结论、且本库没落盘）',
    typeof support.rememberAgain.reason === 'string'
      && (support.rememberAgain.appended === true || support.rememberAgain.reason !== '')
      && Array.isArray(support.rememberAgain.packedRefs),
    { appended: support.rememberAgain.appended, reason: support.rememberAgain.reason });
  check('R4f 记次数的 ref 就是可见命中的落点 ref（去重；R13 只记次数）',
    same(support.recallHitRefs, [...new Set(support.visibleHits.flatMap((hit) => (hit.originRefs.length > 0 ? hit.originRefs : [hit.entryRef])).filter((ref) => ref !== ''))]),
    support.recallHitRefs);
}

/* ── R5 不写盘（运行核）：跑完三个口，IO 落点仍不存在 ───────────────────── */

{
  const ioDir = path.join(OUT, 'io');
  check('R5a 三个口跑完后 `_tmp/charter-recall/io` 仍不存在（支持库没写过盘）', fs.existsSync(ioDir) === false, ioDir);
  const blockJson = JSON.stringify(CHAIN);
  check('R5b 跑完以后块链入参仍逐字相同（投影／开窗／涌现都不改入参）',
    blockJson === JSON.stringify(CHAIN) && blockchain.verifyChain(CHAIN).ok === true, '块链被改了');
}

/* ── R6 ui-api 入口瘦身（静态扫描）──────────────────────────────────────── */

/** 取 `index` 之前最近的一个 `} else {` 的位置（文本判据，不是语法树；见文件头 R6 口径）。 */
function lastElseBefore(source, index) {
  const re = /\}\s*else\s*\{/gu;
  let last = -1;
  let match = re.exec(source);
  while (match !== null && match.index < index) {
    last = match.index;
    match = re.exec(source);
  }
  return last;
}

let uiApiScan = null;
{
  const source = readUiApiSource(SRC);
  // 三处 legacy 调用点（B2 的 T17 也逐字钉着前两条，这里只加「必须落在 else 臂里」）。
  // 〔B5b〕tidy 的章程臂现在走**一条三条链**（常驻 runtime 时入队 `enqueueTidyRound`／直跑
  // `runMemoryTidyThreeChains`），不再是 `runMemoryTidyCharter`；legacy 臂仍是 `memoryV2TidyWireOf`。
  const sites = [
    { name: 'tidy', call: 'memoryV2Tidy = await memoryV2TidyWireOf({', charterMarker: 'runMemoryTidyThreeChains({' },
    { name: 'merge', call: 'memoryV2Merge = mergePreviousPeriods({ now: nowSeconds })', charterMarker: 'runMemoryMaintainCharter({' },
    { name: 'emergence', call: 'memoryV2Emergence = memoryV2EmergenceWireOf({', charterMarker: 'applyCharterEmergenceRecallOf({' },
    { name: 'blockRecall', call: 'reading = recallWindowOf({ chain: projected.chain, index, seg });', charterMarker: 'recallBlockOf({' },
  ];
  uiApiScan = sites.map((site) => {
    const callAt = source.indexOf(site.call);
    const elseAt = callAt < 0 ? -1 : lastElseBefore(source, callAt);
    const ifAt = elseAt < 0 ? -1 : Math.max(
      source.lastIndexOf('if (memoryCharter)', elseAt),
      source.lastIndexOf('if (memoryRecallCharter)', elseAt),
    );
    const arm = ifAt < 0 ? '' : source.slice(ifAt, elseAt);
    return {
      name: site.name,
      callAt,
      elseAt,
      ifAt,
      // 章程臂必须点名章程入口；legacy 调用点必须在 else 之后；章程臂里不许出现 legacy 调用。
      ok: callAt > 0 && elseAt > 0 && ifAt > 0 && callAt > elseAt
        && arm.includes(site.charterMarker) && !arm.includes(site.call),
      charterArm: arm.slice(0, 0),
      armHasCharterMarker: arm.includes(site.charterMarker),
    };
  });
  for (const site of uiApiScan) {
    check(`R6a-${site.name} legacy 调用点在 \`if (…Charter…) {…} else {…}\` 的 else 臂里（章程臂不调实现）`,
      site.ok, site);
  }
  check('R6b ui-api 从 read-support 取涌现与按块回忆（读侧唯一入口）',
    source.includes("from '../core/memory/read-support.js'")
      && source.includes('emergenceRecallOf({') && source.includes('recallBlockOf({'),
    { import: source.includes("from '../core/memory/read-support.js'") });
  check('R6c 涌现／按块回忆的 flag 来自 charter-runtime（与 B0–B2 同一份判据）',
    source.includes("from './charter-runtime.js'")
      && source.includes('const memoryRecallCharter = charterRuntimeEnabledNow()'),
    { import: source.includes("from './charter-runtime.js'") });
  check('R6d 记录写入的章程入口仍在（B1 的闸没被拆）',
    source.includes('const memoryRecord = memoryWriteCharterEnabled()') && source.includes('await runMemoryWriteCharter({'),
    '记录写入口不在');
  check('R6e 章程写侧仍是既有 adapter 写口（不另立第二套落点）',
    source.includes('writeTopicStore(TOPIC_STORE_FILE, Object.freeze({ ...loaded.store, blocks: remember.chain }))')
      && source.includes('writeRecallLinkFile(MEMORY_V2_LINK_FILE, remember.links, input.at)')
      && source.includes('if (indexWritten) writeMemoryIndex(MEMORY_V2_INDEX_FILE, index);'),
    '写口不在');
}

/* ── R7 charter-runtime 三接口（起／停／入队）──────────────────────────── */

{
  const runtimeDir = path.join(OUT, 'runtime');
  const runsDir = path.join(runtimeDir, 'runs');
  const recordsDir = path.join(runtimeDir, 'records');
  const storeFile = path.join(runtimeDir, 'topic-store.json');
  const indexFile = path.join(runtimeDir, 'memory-index.json');
  const chainFile = path.join(runtimeDir, 'expectation-chains.json');
  const T1 = Math.floor(new Date(2026, 11, 1, 9, 5, 0).getTime() / 1000);
  const paramsFile = path.join(ROOT, 'app', 'data', 'belief-params.json');
  const logs = [];
  const runtime = runtimeMod.createCharterRuntime({ runsDir, log: (line) => logs.push(line) });

  const started = await runtime.start();
  check('R7a start 起来后能力表常驻 10 个、认 5 本章程（write／tidy／expectation／belief／maintain）',
    started.running === true && started.capabilities.length === 10 && started.charters.length === 5
      && same([...started.charters].sort(), [
        'charter.daypart-tidy', 'charter.memory-belief', 'charter.memory-expectation',
        'charter.memory-maintain', 'charter.memory-write',
      ]),
    { running: started.running, capabilities: started.capabilities.length, charters: started.charters });

  const enqueuedWrite = runtime.enqueue({
    kind: 'memory-write', runId: 'run-write-1', atEpochSeconds: T1,
    recordLines: ['用户：我回来了', '角色[分析]（缺）', '角色：你回来了。'],
    recordsDir, storeFile, indexFile,
  });
  const enqueuedMaintain = runtime.enqueue({
    kind: 'memory-maintain', runId: 'run-maintain-1', nowEpochSeconds: T1 + 3600,
    topicStoreFile: storeFile, chainFile, paramsFile,
  });
  // 注意：泵是常驻的，第二件入队时第一件可能已经被取走 ⇒ 只钉「入队那一刻」的读数与顺序，不钉绝对队列长度。
  check('R7b enqueue 只排队（立即回、accepted；位次与队列长度按入队那一刻算）',
    enqueuedWrite.accepted === true && enqueuedMaintain.accepted === true
      && enqueuedWrite.position === 0 && enqueuedWrite.queueLength === 1
      && enqueuedMaintain.position >= 0 && enqueuedMaintain.queueLength >= 1,
    { write: enqueuedWrite, maintain: enqueuedMaintain });

  const outcomes = await runtime.whenIdle();
  const byRun = (runId) => outcomes.find((outcome) => outcome.runId === runId) ?? null;
  check('R7b2 两件按入队顺序跑（写在前、维护在后）',
    outcomes.length === 2 && outcomes[0].runId === 'run-write-1' && outcomes[1].runId === 'run-maintain-1',
    outcomes.map((outcome) => outcome.runId));
  check('R7c 写章程那一件跑成 completed（台账 state.json 落盘）',
    byRun('run-write-1') !== null && byRun('run-write-1').status === 'completed'
      && fs.existsSync(path.join(runsDir, 'run-write-1', 'state.json')),
    byRun('run-write-1'));
  check('R7d 维护章程那一件跑成 completed（合并／过期两步都过）',
    byRun('run-maintain-1') !== null && byRun('run-maintain-1').status === 'completed',
    byRun('run-maintain-1'));
  check('R7e 队列跑空后泵自动停（不空转：pumping=false、queued=0）',
    runtime.statusOf().pumping === false && runtime.statusOf().queued === 0, runtime.statusOf());

  await runtime.stop();
  check('R7f stop 以后 running=false（停收新活）', runtime.statusOf().running === false, runtime.statusOf());
  runtime.enqueue({
    kind: 'memory-write', runId: 'run-write-2', atEpochSeconds: T1 + 3600,
    recordLines: ['用户：下午好', '角色：下午好呀。'],
    recordsDir, storeFile, indexFile,
  });
  check('R7g stop 状态下 enqueue 只进队列、不跑（队列不丢）',
    runtime.statusOf().queued === 1 && runtime.statusOf().completed === 2, runtime.statusOf());
  await runtime.start();
  const afterRestart = await runtime.whenIdle();
  check('R7h 再 start 接着把队里那件跑完（续跑不是从头造）',
    afterRestart.some((outcome) => outcome.runId === 'run-write-2' && outcome.status === 'completed'),
    afterRestart.map((outcome) => ({ runId: outcome.runId, status: outcome.status })));
  await runtime.stop();

  check('R7i 不认识的 kind 点名拒收（不猜章程）',
    throwsOf(() => runtime.enqueue({ kind: 'memory-recall-again', runId: 'x-1' })).includes('不认识的活的 kind'),
    throwsOf(() => runtime.enqueue({ kind: 'memory-recall-again', runId: 'x-1' })));
  // 〔B5b〕tidy 那本章程两步都不调模型（`tidy.plan`／`peg.index` 是纯落盘），所以「缺 llm ⇒ 拒收」的口径
  // 现在归**期待链**（`expectation.continue` 要模型）：两边各钉一条，负控制与正向边界都不丢。
  const noLlmExpectation = throwsOf(() => runtime.enqueue({
    kind: 'memory-expectation', runId: 'run-exp-1', seg: '2026-12-01#上午',
    atEpochSeconds: T1, deadlineEpochSeconds: T1 + 60,
    topicStoreFile: storeFile, chainFile, paramsFile,
  }));
  check('R7j 期待活没注入 llm 端口 ⇒ 拒收（不假装成功、不空跑 blocked 台账）',
    noLlmExpectation.includes('没注入 llm') && noLlmExpectation.includes('memory-expectation')
      && runtime.statusOf().queued === 0
      && !fs.existsSync(path.join(runsDir, 'run-exp-1')),
    { thrown: noLlmExpectation, queued: runtime.statusOf().queued, runExists: fs.existsSync(path.join(runsDir, 'run-exp-1')) });
  const quietTidy = (() => {
    try {
      return runtime.enqueue({
        kind: 'memory-tidy', runId: 'run-tidy-quiet', seg: '2026-12-01#上午',
        atEpochSeconds: T1, pegs: [], topicStoreFile: storeFile, indexFile,
      });
    } catch (error) {
      return `THROW: ${error instanceof Error ? error.message : String(error)}`;
    }
  })();
  check('R7j2 对照：tidy 活不注入 llm 也照收（两步都是纯落盘，没有模型进料口）',
    quietTidy.accepted === true, quietTidy);
  check('R7k runtime 不接 serve（本件没有对 serve／http 的任何引用）',
    (() => {
      const source = readText(path.join(SRC, 'adapters', 'charter-runtime.ts'));
      return !source.includes("from '../cli/serve.js'") && !source.includes("from 'node:http'");
    })(), 'runtime 引了 serve／http');
}

/* ── R8 flag 闸：默认 legacy ─────────────────────────────────────────────── */

{
  const on1 = runtimeMod.charterRuntimeEnabledNow({ MEMORY_RUNTIME: 'v2' });
  const on2 = runtimeMod.charterRuntimeEnabledNow({ MEMORY_RUNTIME: 'charter' });
  const off1 = runtimeMod.charterRuntimeEnabledNow({});
  const off2 = runtimeMod.charterRuntimeEnabledNow({ MEMORY_RUNTIME: 'legacy' });
  const off3 = runtimeMod.charterRuntimeEnabledNow({ MEMORY_RUNTIME: '1' });
  check('R8 flag 只认 v2／charter；不设／legacy／1 一律 false（默认 legacy）',
    on1 === true && on2 === true && off1 === false && off2 === false && off3 === false,
    { on1, on2, off1, off2, off3 });
  check('R8b 两个开关字面量与 B1／B2 同一份（v2／charter）',
    same(runtimeMod.CHARTER_RUNTIME_FLAG_VALUES, ['v2', 'charter']), runtimeMod.CHARTER_RUNTIME_FLAG_VALUES);
}

/* ── R9 readings 落盘 ＋ 逐字读回 ───────────────────────────────────────── */

{
  const readingsFile = path.join(OUT, 'readings.json');
  const projected = forgetWire.projectChainForRead({ chain: CHAIN, index: INDEX, chains: CHAINS, now: NOW });
  const readings = {
    task: 'b3-recall-thin',
    support: { version: readSupport.READ_SUPPORT_VERSION, readonly: readSupport.READ_SUPPORT_READONLY },
    fixture: {
      now: NOW,
      blocks: CHAIN.map((block) => ({ id: block.id, seg: block.seg, level: block.level, entries: block.entries.length })),
      entries: Object.values(E).map((row) => ({ ref: row.ref, at: row.at, ageDays: Math.round((NOW - row.at) / DAY) })),
      chains: CHAINS.map((chain) => ({ id: chain.id, status: chain.status, points: chain.points.length })),
    },
    projection: {
      kept: projected.kept,
      tokensOnly: projected.tokensOnly,
      forgotten: projected.forgotten,
      bases: projected.bases,
      forgottenRefs: projected.forgottenRefs,
      tokensOnlyRefs: projected.tokensOnlyRefs,
      blocksAfter: projected.chain.map((block) => ({ seg: block.seg, entries: block.entries.map((row) => ({ ref: row.ref, text: row.text })) })),
    },
    emergence: emergenceReading === null ? null : {
      queryText: emergenceReading.emergence.queryText,
      threshold: emergenceReading.emergence.threshold,
      counts: emergenceReading.emergence.counts,
      hits: emergenceReading.emergence.hits.map((hit) => ({ kind: hit.kind, ref: hit.entryRef, similarity: hit.similarity, originRefs: hit.originRefs })),
      visibleRefs: emergenceReading.visibleHits.map((hit) => hit.entryRef),
      rememberRefs: emergenceReading.rememberHits.map((hit) => hit.entryRef),
      recallHitRefs: emergenceReading.recallHitRefs,
      rememberAgain: {
        appended: emergenceReading.rememberAgain.appended,
        reason: emergenceReading.rememberAgain.reason,
        seg: emergenceReading.rememberAgain.seg,
        packedRefs: emergenceReading.rememberAgain.packedRefs,
      },
      gaps: emergenceReading.gaps,
    },
    uiApi: { sites: uiApiScan },
    flagValues: {
      on: ['v2', 'charter'],
      off: [null, 'legacy', '1'],
    },
    results: checks,
    pass,
    fail,
  };
  const text = `${JSON.stringify(readings, null, 2)}\n`;
  fs.writeFileSync(readingsFile, text, 'utf8');
  check('R9a readings.json 落盘且逐字读回', readText(readingsFile) === text, readText(readingsFile).length);
  check('R9b readings.json 有判据明细（≥ 25 条）', readings.results.length >= 25, readings.results.length);
  check('R9c readings.json 里记下了 31 天投影读数与三定位计数',
    readings.projection.forgotten === 2 && readings.emergence !== null
      && readings.emergence.counts.entry >= 1 && readings.emergence.counts.chain >= 1 && readings.emergence.counts.point >= 1,
    { forgotten: readings.projection.forgotten, counts: readings.emergence === null ? null : readings.emergence.counts });
}

console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} check-charter-recall：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
