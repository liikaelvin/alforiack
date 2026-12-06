import { readUiApiSource } from './ui-api-source.mjs';
/**
 * app/scripts/check-memory-v2-e2e.mjs —— 〔memory-v2 覆盖版〕**全链端到端**（gate S27）
 *
 * ## 它挡什么
 * T1–T4 各自的自检都只验自己那一段；**没有任何一支**把整条链按 §2 数据流走一遍：
 * ```
 * 输入行 ──打包──▶ 区块 v8 ──▶ 区块链
 *                          ├─整理挂桩──▶ 桩 →（R3）索引
 *                          │            ├─（R4）代码门 →（R5）模型汇总 → 信念 →（R7）闭合链结账
 *                          │            └─（R6）整理者判「事件」→ 期待链
 *                          └─（R14）涌现三定位 →（R15）再记忆（只追加原文）→（R13）只记次数
 * ```
 * 本步就走这一整条（**注入的记录目录 ＋ `_tmp` 落点**；真实 `app/runtime/**`、`product/**` 一个字节不碰），
 * 断言每一步的读数**与设计逐条对得上**，并给三条负控制证明判据能红。
 *
 * ## 判据
 * - E1 打包：同段输入行 ⇒ 1 块（`level=时段`）、条目带 `ref/at/text/tokens`、索引里有链引用；
 * - E2 整理：桩落下（本段有 entry）、库升 v8；
 * - E3 挂桩写索引（R3）：`pegIndexWritesOf` 的写单真的进了 `memory-index.json`，**块 hash 前后不变**；
 * - E4 期待（R6／R7）：模型判出段点 ⇒ 链落盘；判闭合 ⇒ 链状态 closed；
 * - E5 信念（R4／R5）：过门的桩**调了一次**模型 ⇒ 产生信念；闭合链随信念产出**结账**（settledAt 非空）；
 * - E6 涌现（R14）：内容重合 ⇒ 定位到条目（`kind:'entry'`）、挂桩与次数从索引读；
 * - E7 再记忆（R15）：**原文**追加为新区块（`originRef` 账落盘）；
 * - E8 串链：同一查询再涌一次 ⇒ 命中沿链接串到原条目（原条目在前）；
 * - E9 按块开窗走索引：条目带挂桩、次数，分只来自索引情绪（块里没有分）；
 * - N1 负控制（R3）：把挂桩写进**块**的假实现会让块 hash 变 ⇒ 与真实现（不变）结论相反；
 * - N2 负控制（R14/R13）：给空索引 ⇒ 命中照样有，但挂桩为空、次数为 0（索引真的是数据来源）；
 * - N3 负控制（R15）：原文被改写过的命中 ⇒ `rememberAgainOf` 记 gap、**不追加**（只追加原文）。
 *
 * 证据：`_tmp/memory-v2-e2e/readings.json`
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (rel) => pathToFileURL(path.join(ROOT, 'app', 'dist', rel)).href;
const OUT = path.join(ROOT, '_tmp', 'memory-v2-e2e');

const recordMod = await import(dist('core/memory/record.js'));
const packWire = await import(dist('adapters/pack-wire.js'));
const fileMod = await import(dist('adapters/topic-store-file.js'));
const ta = await import(dist('core/memory/topic-agent.js'));
const daypartMod = await import(dist('core/subconscious/daypart.js'));
const indexFileMod = await import(dist('adapters/memory-index-file.js'));
const indexStore = await import(dist('core/memory/index-store.js'));
const chainMod = await import(dist('core/memory/blockchain.js'));
const windowMod = await import(dist('core/memory/recall-window.js'));
const emergenceMod = await import(dist('core/memory/recall-emergence.js'));
const forgetWire = await import(dist('adapters/forget-wire.js'));
const mergeWire = await import(dist('adapters/merge-wire.js'));
const uiApi = await import(dist('adapters/ui-api.js'));

const rows = [];
let failed = 0;
function check(id, ok, detail) {
  rows.push({ id, ok: ok === true, detail: detail === undefined ? null : detail });
  if (ok !== true) failed += 1;
  console.log(`${ok === true ? 'PASS' : 'FAIL'} ${id}${detail === undefined ? '' : ` ｜${JSON.stringify(detail).slice(0, 260)}`}`);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const storeFile = path.join(OUT, 'topic-store.json');
const indexFile = path.join(OUT, 'memory-index.json');
const beliefFile = path.join(OUT, 'beliefs.json');
const chainFile = path.join(OUT, 'expectation-chains.json');
const linkFile = path.join(OUT, 'recall-links.json');
const beliefReadings = path.join(OUT, 'readings', 'beliefs.jsonl');
const recordsDir = path.join(OUT, 'records');
fs.mkdirSync(recordsDir, { recursive: true });

// 段 A：要打包／整理的那一段（夹具时刻落在哪个时段就用哪个）。
const atA = 1767225600; // 2026-01-01 00:00:00Z（与 S21／S22 同一夹具时刻）
const segA = daypartMod.daypartKeyOf(atA);
const linesA = [
  recordMod.recordLineOf({ at: atA, kind: 'user', text: '今晚在窗边修收音机，风很大。' }),
  recordMod.recordLineOf({ at: atA + 30, kind: 'her', text: '我把螺丝刀递给你了。' }),
];
fs.writeFileSync(path.join(recordsDir, `${segA.dayKey}.md`), `${linesA.join('\n')}\n`, 'utf8');

// ── E1 打包（R1） ─────────────────────────────────────────────────────────
const packed = packWire.packDaypartSegment({
  dayKey: segA.dayKey,
  daypart: segA.daypart,
  recordsDir,
  storeFile,
  indexFile,
});
const block0 = packed.block;
check('E1 打包：这一段落了块（reason 空）', packed.reason === '' && block0 !== null, { reason: packed.reason, note: packed.note });
check('E1 块形状 v8：level=时段、seg=该时段键、恰 2 条、ref=raw#seg#n',
  block0 !== null && block0.level === '时段' && block0.seg === segA.key && block0.entries.length === 2
    && block0.entries.every((entry) => entry.ref.startsWith(`raw#${segA.key}#`)),
  { level: block0?.level, seg: block0?.seg, want: segA.key, entries: block0?.entries?.length, refs: block0?.entries?.map((entry) => entry.ref) });
check('E1 索引里有链引用（blockId/seg/at 三格齐）',
  (() => {
    const index = indexFileMod.readMemoryIndex(indexFile).index;
    return block0 !== null && block0.entries.every((entry) => {
      const row = indexStore.indexEntryOf(index, entry.ref);
      return row.chainRefs.some((ref) => ref.blockId === block0.id && ref.seg === segA.key);
    });
  })(), indexFileMod.readMemoryIndex(indexFile).index.entries.length);
check('E1 块里没有 peg／score／emotion（可变数据只在索引）',
  block0 !== null && block0.entries.every((entry) => !('peg' in entry) && !('score' in entry) && !('emotion' in entry)),
  block0 === null ? null : Object.keys(block0.entries[0]));

// ── E2 整理：桩落下 ───────────────────────────────────────────────────────
const pegsTable = ta.loadTidyPegTable();
const { body } = ta.loadTidyPromptBody();
const posOf = new Map([['我', 'r'], ['她', 'r'], ['今晚', 't'], ['窗边', 'n'], ['风', 'n'], ['大', 'a']]);
const tidyModel = () => JSON.stringify({
  summaries: [
    { summary: '', sentences: [1], face: 'F01', peg: 'F01-P1', ties: 0, also: '', why: '' },
    { summary: '', sentences: [2], face: '', peg: '', ties: 0, also: '', why: '' },
  ],
});
const persisted = await fileMod.tidyDaypartPersistingStore({
  dayKey: segA.dayKey,
  daypart: segA.daypart,
  now: atA * 1000,
  //〔产品口径〕`eventsFromTurnRecords` 一个时段只产**一个**事件，`eventId` 就是时段键本身
  //（`adapters/daypart-tidy-wire.ts`）；桩上的 `entries[].segmentId` 因此等于块 `seg` ⇒ 挂桩能按 ref 对上。
  events: [{
    eventId: segA.key,
    daypartKey: segA.key,
    sentences: [{ speaker: '我', text: '今晚在窗边修收音机，风很大。' }, { speaker: '她', text: '我把螺丝刀递给你了。' }],
  }],
  askModel: tidyModel,
  posOf,
  promptBody: body,
  pegs: pegsTable,
  retriesPerRun: 0,
  storeFile,
});
const diskA = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
const segPegs = (diskA.pegs ?? []).filter((node) => (node.entries ?? []).some((entry) => entry.segmentId === segA.key));
check('E2 整理落桩（本段有 entry）且库是 v8',
  persisted.persisted === true && diskA.version === 'topic-store/v8' && segPegs.length >= 1,
  { version: diskA.version, pegs: segPegs.map((node) => node.peg) });

// ── E3–E5 整理之后那一段（挂桩写索引 → 期待 → 信念 → 结账） ─────────────────
const hashBefore = (JSON.parse(fs.readFileSync(storeFile, 'utf8')).blocks ?? [])[0]?.hash ?? null;
// 桩模型：同一次 `Llm` 口按 prompt 分流（段点／信念两段提示词各回各的 JSON）。
const llm = {
  complete: async (request) => {
    const system = String(request?.system ?? '');
    if (system.includes('期待段点')) {
      return JSON.stringify({
        points: [{ event: '他把收音机修好了', at: atA + 600, refs: [`raw#${segA.key}#1`] }],
        closes: true,
        why: '这件事有结论了',
      });
    }
    if (system.includes('信念汇总')) {
      return JSON.stringify({ action: 'create', text: '他在窗边把收音机修好了', why: '这一段的条目都指向这件事' });
    }
    throw new Error(`模型口收到不认识的提示词：${system.slice(0, 60)}`);
  },
};
const deadline = { __kind: 'timestamp', epochSeconds: atA + 3600 };
const tidyWire = await uiApi.memoryV2TidyWireOf({
  seg: segA.key,
  at: atA + 600,
  llm,
  deadline,
  pegs: segPegs.map((node) => ({
    peg: node.peg,
    topic: node.topic,
    entries: node.entries.map((entry) => ({ segmentId: entry.segmentId, sentences: entry.sentences })),
  })),
  topicStoreFile: storeFile,
  indexFile,
  beliefStoreFile: beliefFile,
  readingsFile: beliefReadings,
  chainFile,
  log: () => {},
});
const diskB = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
const hashAfter = (diskB.blocks ?? [])[0]?.hash ?? null;
const indexB = indexFileMod.readMemoryIndex(indexFile).index;
const peggedRefs = indexB.entries.filter((entry) => entry.pegs.length > 0).map((entry) => `${entry.ref}:${entry.pegs.join('|')}`);
check('E3 挂桩写索引（R3）：写单进了 memory-index.json',
  tidyWire.pegWrites >= 1 && tidyWire.indexWritten === true && peggedRefs.length >= 1, { pegWrites: tidyWire.pegWrites, peggedRefs });
check('E3 挂桩不改块（R3）：块 hash 前后逐字相同', hashBefore !== null && hashBefore === hashAfter, { before: hashBefore, after: hashAfter });
const chainDisk = JSON.parse(fs.readFileSync(chainFile, 'utf8'));
const chainsOut = chainDisk.chains ?? [];
check('E4 期待段点（R6）：模型判出段点 ⇒ 链落盘、状态 closed（判了闭合）',
  tidyWire.chains.points >= 1 && chainsOut.length === 1 && chainsOut[0].status === 'closed'
    && chainsOut[0].points.length === 1 && chainsOut[0].points[0].judgedBy === '整理者',
  { points: tidyWire.chains.points, chains: chainsOut.map((chain) => ({ id: chain.id, status: chain.status, points: chain.points.length })) });
const beliefDisk = JSON.parse(fs.readFileSync(beliefFile, 'utf8'));
const beliefs = beliefDisk.beliefs ?? [];
check('E5 信念（R4/R5）：过门 ⇒ 调了一次模型 ⇒ 产生信念（无信念 ⇒ create）',
  tidyWire.belief !== null && tidyWire.belief.calls >= 1 && beliefs.length === 1
    && beliefs[0].text === '他在窗边把收音机修好了' && (beliefs[0].replacedBy ?? null) === null,
  { calls: tidyWire.belief?.calls, created: tidyWire.belief?.created, beliefs: beliefs.map((belief) => belief.text) });
check('E5 闭合链随信念产出结账（R7）：settledAt 非空',
  tidyWire.settled.length === 1 && chainsOut[0].settledAt !== null && chainsOut[0].status === 'closed',
  { settled: tidyWire.settled, settledAt: chainsOut[0].settledAt });

// ── E6 涌现（R14）：内容重合 → 条目定位 ──────────────────────────────────────
const query = '窗边修收音机风很大';
// 再记忆的时段＝**次日同一时段**（`blockchain.ts:appendBlock` 的同层级「seg 严格递增」是字符串序，
//   同日不同时段的名字（清晨／中午）字符串序与时间序不一致 ⇒ 取次日，语义不变：被回忆到就追加原文。）
const atCopy = atA + 24 * 3600;
const emergence1 = uiApi.memoryV2EmergenceWireOf({
  queryText: query,
  at: atCopy,
  topicStoreFile: storeFile,
  indexFile,
  beliefStoreFile: beliefFile,
  chainFile,
  linkFile,
  log: () => {},
});
const entryHits = emergence1.emergence.hits.filter((hit) => hit.kind === 'entry');
check('E6 涌现（R14）：内容重合 ⇒ 条目定位（sim＝阈值以上）',
  entryHits.length >= 1 && entryHits[0].entryRef === `raw#${segA.key}#1`
    && entryHits[0].similarity >= emergence1.emergence.threshold,
  { hits: emergence1.emergence.hits.map((hit) => ({ kind: hit.kind, ref: hit.entryRef, sim: hit.similarity })), threshold: emergence1.emergence.threshold });
check('E6 挂桩从索引读（R3）', entryHits[0]?.peg === 'F01-P1', { peg: entryHits[0]?.peg });
// R13：命中**只记次数**。涌现读数里的 `recallCount` 是**命中那一刻之前**的次数（本次记完再看索引）。
const indexAfterHit = indexFileMod.readMemoryIndex(indexFile).index;
const hitsNow = indexStore.indexEntryOf(indexAfterHit, `raw#${segA.key}#1`).recallCount;
check('E6 命中记次数（R13）：本次记了 ≥1，索引里该 ref 的次数 ≥1', emergence1.recallHits >= 1 && hitsNow >= 1,
  { recallHits: emergence1.recallHits, recallCountInIndex: hitsNow, hitsAtHitTime: entryHits[0]?.recallCount });

// ── E7 再记忆（R15）：原文追加 ＋ originRef 账 ───────────────────────────────
check('E7 再记忆（R15）：原文追加为新区块（appended）',
  emergence1.rememberAgain !== null && emergence1.rememberAgain.appended === true
    && emergence1.rememberAgain.packedRefs.length >= 1,
  emergence1.rememberAgain);
const linksDisk = fs.existsSync(linkFile) ? JSON.parse(fs.readFileSync(linkFile, 'utf8')) : { links: [] };
check('E7 链接账落盘：每条新条目一条 originRef（指回原条目）',
  linksDisk.links.length >= 1 && linksDisk.links.every((link) => typeof link.originRef === 'string' && link.originRef !== ''
    && typeof link.ref === 'string' && typeof link.blockId === 'string'),
  linksDisk.links);

// ── E8 串链：同一查询再涌一次 ⇒ 沿链接串回原条目（原条目在前） ─────────────────
const emergence2 = uiApi.memoryV2EmergenceWireOf({
  queryText: query,
  at: atCopy,
  topicStoreFile: storeFile,
  indexFile,
  beliefStoreFile: beliefFile,
  chainFile,
  linkFile,
  log: () => {},
});
const chained = emergence2.emergence.hits.find((hit) => hit.chainRefs.length >= 2);
check('E8 串链：命中沿再记忆链接串链（原条目在前，至少 2 环）',
  chained !== undefined && chained.chainRefs[0] === `raw#${segA.key}#1`,
  emergence2.emergence.hits.map((hit) => hit.chainRefs));

// ── E9 按块开窗走索引（R9／R12／R13） ───────────────────────────────────────
const storeFinal = fileMod.readTopicStore(storeFile).store;
const indexFinal = indexFileMod.readMemoryIndex(indexFile).index;
const windowReading = windowMod.recallWindowOf({ chain: storeFinal.blocks ?? [], index: indexFinal, seg: segA.key });
check('E9 按块开窗：条目带挂桩、次数（都从索引来）、块里没有分',
  windowReading.found === true && windowReading.entries.length === 2
    && windowReading.entries.some((entry) => entry.peg === 'F01-P1')
    && windowReading.entries.every((entry) => entry.score === null && typeof entry.recallHits === 'number'),
  { orderedBy: windowReading.orderedBy, entries: windowReading.entries.map((entry) => ({ ref: entry.ref, peg: entry.peg, score: entry.score, hits: entry.recallHits })) });
check('E9 块链整体校验通过（全链走完没把链写坏）',
  chainMod.verifyChain(storeFinal.blocks ?? []).ok === true, chainMod.verifyChain(storeFinal.blocks ?? []).red);

// ── N1 负控制（R3）：挂桩写进「块」的假实现会让块 hash 变 ─────────────────────
{
  const block = block0;
  const tampered = {
    level: block.level,
    seg: block.seg,
    entries: block.entries.map((entry) => ({
      ...entry,
      // 假实现：把挂桩塞进块里（这正是 R3 禁止的事）
      peg: 'F01-P1',
    })),
    mergedFrom: block.mergedFrom,
    prevHash: block.prevHash,
  };
  const fakeHash = chainMod.memoryBlockHashOf(tampered);
  check('N1 负控制：把挂桩写进块的假实现会让块 hash 变（真实现 hash 前后不变）',
    fakeHash !== hashBefore && hashBefore === hashAfter, { fakeHash, realBefore: hashBefore, realAfter: hashAfter });
}

// ── N2 负控制（R14／R13）：给空索引 ⇒ 命中仍有，但挂桩空、次数 0 ────────────────
{
  const bare = emergenceMod.recallEmergenceOf({
    query: { text: query, tokens: ['窗边', '修', '收音机', '风', '大'] },
    blocks: storeFinal.blocks ?? [],
    index: indexStore.emptyMemoryIndex(),
    tokensOf: () => [],
    params: emergenceMod.recallEmergenceParamsOf(
      JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', 'recall-emergence.json'), 'utf8')),
    ),
    now: atCopy,
  });
  const hit = bare.hits.find((item) => item.entryRef === `raw#${segA.key}#1`);
  check('N2 负控制：空索引 ⇒ 命中还在，但挂桩为空、次数为 0（挂桩/次数真的来自索引）',
    hit !== undefined && hit.peg === '' && hit.recallCount === 0,
    { hit: hit === undefined ? null : { ref: hit.entryRef, peg: hit.peg, recallCount: hit.recallCount } });
}

// ── N3 负控制（R15）：原文被改写的命中 ⇒ 不追加（只追加原文） ─────────────────
{
  const block = block0;
  // 「被改写过」＝块里那句**不再是输入行的形状**（例如被摘要化）：R15 只许追加**原文**。
  const rewritten = {
    ...block,
    entries: block.entries.map((entry) => (entry.ref === `raw#${segA.key}#1`
      ? { ...entry, text: '摘要：他在窗边把收音机修好了' }
      : entry)),
  };
  const reading = emergenceMod.recallEmergenceOf({
    query: { text: query, tokens: ['窗边', '修', '收音机', '风', '大'] },
    blocks: [rewritten],
    index: indexStore.emptyMemoryIndex(),
    tokensOf: () => [],
    params: emergenceMod.recallEmergenceParamsOf(
      JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', 'recall-emergence.json'), 'utf8')),
    ),
    now: atCopy,
  });
  const again = emergenceMod.rememberAgainOf({ chain: [rewritten], hits: reading.hits, at: atCopy });
  check('N3 负控制：块里那句不是原文形状（被摘要化）⇒ rememberAgain 记 gap、不追加（只追加原文）',
    again.appended === false && again.gaps.length >= 1 && again.gaps.some((gap) => gap.includes('原文不是输入行形状')),
    { appended: again.appended, reason: again.reason, gaps: again.gaps });
}

// ── W：覆盖版「必接」——遗忘投影与周期合并必须接在产品路径上（不是只在自检里） ─────────
{
  /* 〔拆件跟进〕`ui-api.ts` 已按职责拆开 ⇒ 读同一实现域（断言与负控制一字未改）。 */
  const uiApiSource = readUiApiSource(path.join(ROOT, 'app', 'src'));
  // 去注释／字符串后再判：注释里留一句 `// projectChainForRead(...)` 不算接线（T6 的变异读数）。
  const stripCode = (source) => source
    .replace(/\/\*[\s\S]*?\*\//gu, '')
    .replace(/(^|[^:])\/\/[^\n]*/gu, '$1')
    .replace(/`(?:\\[\s\S]|[^`\\])*`/gu, '``')
    .replace(/'(?:\\[\s\S]|[^'\\])*'/gu, "''")
    .replace(/"(?:\\[\s\S]|[^"\\])*"/gu, '""');
  const uiCode = stripCode(uiApiSource);
  check('W1 遗忘投影已接进产品读路径（ui-api 可执行代码里调 projectChainForRead）',
    /projectChainForRead\s*\(/u.test(uiCode));
  check('W1b 周期合并已接进产品收尾（ui-api 可执行代码里调 mergePreviousPeriods）',
    /mergePreviousPeriods\s*\(/u.test(uiCode));
  check('W1c 负控制：注释／字符串里的名字不算接线',
    !/projectChainForRead\s*\(/u.test(stripCode('// projectChainForRead(x)'))
      && !/mergePreviousPeriods\s*\(/u.test(stripCode('const s = "mergePreviousPeriods(";')));

  const nowW = atCopy;
  const mk = (ref, ageDays, text, tokens) => ({ ref, at: nowW - ageDays * 86400, text, tokens, level: '时段' });
  const wChain = [{
    id: 'blk:w1', level: '时段', seg: segA.key,
    entries: [
      mk('raw#w-old31#1', 31, '用户：很久以前的事', ['很久', '以前']),
      mk('raw#w-old6#1', 6, '用户：六天前的事', ['六天', '事']),
      mk('raw#w-peg#1', 31, '用户：挂桩的旧事', ['挂桩', '旧事']),
      mk('raw#w-like#1', 31, '用户：我喜欢的旧事', ['喜欢', '旧事']),
      mk('raw#w-new#1', 0, '用户：刚刚', ['刚刚']),
    ],
    prevHash: '0'.repeat(64), hash: 'h', mergedFrom: [],
  }];
  const mkIndex = (ref, pegs, marks) => ({ ref, pegs, emotion: 0, marks, recallCount: 0, chainRefs: [] });
  const wIndex = {
    kind: 'memory-index', version: 'memory-index/v1',
    entries: [
      mkIndex('raw#w-old31#1', [], []),
      mkIndex('raw#w-old6#1', [], []),
      mkIndex('raw#w-peg#1', ['F01-P1'], []),
      mkIndex('raw#w-like#1', [], ['like']),
      mkIndex('raw#w-new#1', [], []),
    ],
  };
  const projected = forgetWire.projectChainForRead({ chain: wChain, index: wIndex, now: nowW, chains: [] });
  const hasRefIn = (chain, ref) => chain.some((block) => block.entries.some((entry) => entry.ref === ref));
  const textOfIn = (chain, ref) => chain.flatMap((block) => block.entries).find((entry) => entry.ref === ref)?.text ?? null;
  check('W2 31 天未挂桩 ⇒ 完全遗忘（不摆进回忆）', projected.forgotten >= 1 && !hasRefIn(projected.chain, 'raw#w-old31#1'));
  check('W2b 6 天未挂桩 ⇒ 只剩词元', hasRefIn(projected.chain, 'raw#w-old6#1') && textOfIn(projected.chain, 'raw#w-old6#1') === '六天 事');
  check('W2c 30 天挂桩 ⇒ 只剩词元', hasRefIn(projected.chain, 'raw#w-peg#1') && textOfIn(projected.chain, 'raw#w-peg#1') === '挂桩 旧事');
  check('W2d Like（未挂桩）⇒ 展示/遗忘按挂桩档（30 天仍只剩词元）', hasRefIn(projected.chain, 'raw#w-like#1') && textOfIn(projected.chain, 'raw#w-like#1') === '喜欢 旧事');
  check('W2e 年轻条目原样保留', hasRefIn(projected.chain, 'raw#w-new#1') && textOfIn(projected.chain, 'raw#w-new#1') === '用户：刚刚');
  check('W2f 三档划分不重不漏：kept＋tokensOnly＋forgotten ＝ 条目总数',
    projected.kept + projected.tokensOnly + projected.forgotten === wChain[0].entries.length,
    { kept: projected.kept, tokensOnly: projected.tokensOnly, forgotten: projected.forgotten });

  // A2：挂桩 + 31 天 + 空词元 ⇒ 仍看得见（R10），不能因为词元为空就整条消失。
  const emptyChain = [{
    id: 'blk:w2', level: '时段', seg: segA.key,
    entries: [mk('raw#w-peg-empty#1', 31, '用户：窗边的灯坏了', [])],
    prevHash: '0'.repeat(64), hash: 'h2', mergedFrom: [],
  }];
  const emptyIndex = {
    kind: 'memory-index', version: 'memory-index/v1',
    entries: [mkIndex('raw#w-peg-empty#1', ['F01-P1'], [])],
  };
  const emptyProjection = forgetWire.projectChainForRead({ chain: emptyChain, index: emptyIndex, now: nowW, chains: [] });
  check('W2g 挂桩＋31 天＋空词元 ⇒ 仍可见（不被静默拿掉，也不双计）',
    emptyProjection.forgotten === 0 && hasRefIn(emptyProjection.chain, 'raw#w-peg-empty#1')
      && emptyProjection.kept + emptyProjection.tokensOnly + emptyProjection.forgotten === 1);

  // 负控制：now＝条目时刻（龄 0）⇒ 31 天前原文仍在（投影真的按时间生效，不是恒删）。
  const noForget = forgetWire.projectChainForRead({ chain: wChain, index: wIndex, now: wChain[0].entries[0].at, chains: [] });
  check('N4 负控制：now＝条目时刻（龄 0）⇒ 31 天前原文仍在（投影真按时间生效）',
    hasRefIn(noForget.chain, 'raw#w-old31#1') && textOfIn(noForget.chain, 'raw#w-old31#1') === '用户：很久以前的事');

  const dayKey = daypartMod.daypartKeyOf(nowW).dayKey;
  const [wy, wm, wd] = dayKey.split('-').map(Number);
  const pad2 = (value) => String(value).padStart(2, '0');
  const utcOf = (y, mo, d) => Date.UTC(y, mo - 1, d);
  const keyOf = (ms) => {
    const date = new Date(ms);
    return `${String(date.getUTCFullYear())}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
  };
  const expectedDay = keyOf(utcOf(wy, wm, wd) - 86400000);
  const monday = utcOf(wy, wm, wd) - ((new Date(utcOf(wy, wm, wd)).getUTCDay() + 6) % 7) * 86400000;
  const expectedWeek = keyOf(monday - 7 * 86400000);
  const expectedMonth = `${String(wm === 1 ? wy - 1 : wy)}-${pad2(wm === 1 ? 12 : wm - 1)}-01`;
  const expectedYear = `${String(wy - 1)}-01-01`;
  check('W3 周期键（日）＝昨天', mergeWire.previousPeriodSegOf(nowW, '天') === expectedDay,
    { got: mergeWire.previousPeriodSegOf(nowW, '天'), expected: expectedDay });
  check('W3b 周期键（周）＝上一周的周一', mergeWire.previousPeriodSegOf(nowW, '周') === expectedWeek,
    { got: mergeWire.previousPeriodSegOf(nowW, '周'), expected: expectedWeek });
  check('W3c 周期键（月）＝上月 01', mergeWire.previousPeriodSegOf(nowW, '月') === expectedMonth,
    { got: mergeWire.previousPeriodSegOf(nowW, '月'), expected: expectedMonth });
  check('W3d 周期键（年）＝去年 01-01', mergeWire.previousPeriodSegOf(nowW, '年') === expectedYear,
    { got: mergeWire.previousPeriodSegOf(nowW, '年'), expected: expectedYear });

  // A1：断档补账——三天没开机、一次收尾要把三天的时段块补成粗块（不是只合「昨天」）。
  const mergeDir = path.join(OUT, 'merge-catchup-probe');
  fs.rmSync(mergeDir, { recursive: true, force: true });
  fs.mkdirSync(mergeDir, { recursive: true });
  const mergeStoreFile = path.join(mergeDir, 'topic-store.json');
  const emptyStore = fileMod.readTopicStore(mergeStoreFile).store;
  let catchChain = [];
  const secAt = (y, mo, d, h) => Math.floor(Date.UTC(y, mo - 1, d, h - 8) / 1000);
  for (const day of [27, 28, 29]) {
    for (const hour of [10, 20]) {
      const seconds = secAt(2026, 11, day, hour);
      const seg = daypartMod.daypartKeyOf(seconds).key;
      catchChain = chainMod.appendBlock(catchChain, {
        seg,
        entries: [{
          ref: `raw#${seg}#1`,
          at: seconds,
          text: `用户：${day} 号 ${String(hour)} 点的事`,
          tokens: ['事'],
        }],
      }).chain;
    }
  }
  fileMod.writeTopicStore(mergeStoreFile, { ...emptyStore, blocks: catchChain });
  const catchup = mergeWire.mergePreviousPeriods({ now: nowW, storeFile: mergeStoreFile });
  const catchStore = fileMod.readTopicStore(mergeStoreFile).store;
  const coarse = catchStore.blocks.filter((block) => block.level !== '时段');
  check('W4 断档补账：三天历史在第一次收尾时被补成粗块（merged≥3，不是只合昨天）',
    catchup.merged >= 3 && coarse.length >= 1,
    { merged: catchup.merged, coarse: coarse.map((block) => `${block.level}/${block.seg}`) });
  const catchup2 = mergeWire.mergePreviousPeriods({ now: nowW, storeFile: mergeStoreFile });
  check('W4b 补账幂等：同一时点再收尾 ⇒ 不再落新块', catchup2.merged === 0, { merged: catchup2.merged });
}

fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({
  what: 'memory-v2 覆盖版全链端到端：打包→整理→挂桩写索引→期待→信念→结账→涌现→再记忆→串链→按块开窗',
  at: new Date().toISOString(),
  fixture: { seg: segA.key, recordsDir: path.relative(ROOT, recordsDir), storeFile: path.relative(ROOT, storeFile), indexFile: path.relative(ROOT, indexFile) },
  packed: { blockId: block0?.id ?? null, entries: block0?.entryCount ?? 0 },
  tidyWire: { pegWrites: tidyWire.pegWrites, indexWritten: tidyWire.indexWritten, chains: tidyWire.chains, belief: tidyWire.belief, settled: tidyWire.settled, gaps: tidyWire.gaps },
  emergence1: { counts: emergence1.emergence.counts, rememberAgain: emergence1.rememberAgain, recallHits: emergence1.recallHits },
  emergence2: { counts: emergence2.emergence.counts, chained: emergence2.emergence.hits.map((hit) => hit.chainRefs) },
  rows,
}, null, 2)}\n`, 'utf8');

const passed = rows.filter((row) => row.ok).length;
console.log(`\n记忆 V2 全链端到端自检：${String(passed)}/${String(rows.length)} PASS`);
console.log(`证据：${path.relative(ROOT, path.join(OUT, 'readings.json'))}`);
process.exit(failed === 0 ? 0 : 1);
