#!/usr/bin/env node
/**
 * app/scripts/r96-no-silence-check.mjs —— 〔R96〕工具层去静默：六种「没有内容」的出口各留一条回执
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/r96-no-silence-check.mjs
 *
 * 产物（派单必交的五份；`c.md` 由 `r96-real-model.mjs` 写真模型台词，本件不碰）：
 *   `_tmp/r96/branches.md`（① 六条分支：位置／改前行为／改后实测）
 *   `_tmp/r96/after.md`   （② 六段回执原文：每条提示词里真的出现了「没有相关内容」＋原因）
 *   `_tmp/r96/hit.md`     （② 命中回执原文对照）
 *   `_tmp/r96/empty.md`   （③ ⑥ 空正文条目判 no-content，不是命中）
 *   `_tmp/r96/archive.md` （⑤ 轮档：查了什么、结果哪一类，六种 code 全录）
 *
 * 纪律：
 * - **模型口＝确定性桩**（不调真模型；真模型那一组在 `r96-real-model.mjs`）：桩只回结构化请求与台词，
 *   提示词全文由本件留档 ⇒ 判据看的是「模型到底会看到什么」；
 * - 检索一律走既有实现（`retrieval-tools.ts:searchMemory` → `memory/recall.ts:rankMemories`），夹具是仪器值；
 * - ③ 索引缺失用**子进程**（cwd＝空目录 ⇒ `loadSynonymTable` 真 ENOENT），不移动、不改动 `app/data` 任何文件。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'r96');
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const loop = await import(dist('core/retrieval-loop.js'));
const round = await import(dist('core/retrieval-round.js'));
const tools = await import(dist('core/retrieval-tools.js'));
const tokenIndex = await import(dist('core/memory/token-index.js'));
const store = await import(dist('adapters/memory-store.js'));

const box = (text) => '```text\n' + text + '\n```';
const tail = (text, n = 6) => text.split('\n').slice(-n).join('\n');
const chars = (text) => [...text].length;
const MARK = round.NO_CONTENT_MARK;
const hasMark = (text) => typeof text === 'string' && text.includes(MARK);
/** 改后源码里的行号（读源码现算；改前那一列是本单动手前读到的行号，见 `branches.md` 的表头说明）。 */
const lineOf = (file, needle) => {
  const lines = fs.readFileSync(path.join(ROOT, 'app', 'src', 'core', file), 'utf8').split('\n');
  const at = lines.findIndex((line) => line.includes(needle));
  return at < 0 ? '?' : String(at + 1);
};

/* ───────────── 夹具（仪器值，不是产品值） ───────────── */
const tokensOf = (text) => tokenIndex.extractTokens(text);
const FIXED = '固定部分（R96 仪器：状态／世界／处境／称呼）';
const MEM_TEXT = '他答应周日来';
const MEM = [{ id: 'm-p1', text: MEM_TEXT, tokens: tokensOf(MEM_TEXT), at: 1700000000, lastAt: 1700000000, weight: 0.6, arousal: 0.4, activation: 1.2, recallCount: 2 }];
/** 库里有意条：与「往事」无关的那一条（用来造 ⑤ 0 命中）。 */
const UNRELATED_TEXT = '院子里的石榴树今年结果了';
const UNRELATED = [{ id: 'm-y', text: UNRELATED_TEXT, tokens: tokensOf(UNRELATED_TEXT), at: 1699900000, lastAt: 1699900000, weight: 0.4, arousal: 0.2, activation: 0.8, recallCount: 0 }];
/** ⑥ 空正文条目：tokens 命中、正文是空串（工具层与循环层都不许把它当命中）。 */
const EMPTY_TEXT_ENTRY = [{ id: 'm-empty', text: '', tokens: tokensOf(MEM_TEXT), at: 1700000000, lastAt: 1700000000 }];
/** ② 全停用词／词表未收录：`extractTokens` 抽不出词元（⇒ 不是「库里没有」，是「查不了」）。 */
const NO_TOKEN_QUERY = '量子物理与星际航道';
/** ⑤ 能抽出词元（'她'）但库里没有命中。 */
const NO_HIT_QUERY = '她第一次提到海';

const REQUEST = (queries, why = '仪器：她要求检索') => JSON.stringify({ need: true, queries, why });
const ASK_MARK = '=== 这一轮先决定：要不要查记忆？查什么？ ===';
/** 〔R97〕一次送模型的**整份输入**（system ＋ 当时那条流）：第二段看到的检索段就在这里面。 */
const inputOf = (row) => (row === undefined ? '' : [row.system, ...row.messages.map((message) => `${message.role}:${message.content}`)].join('\n'));
const stubOf = (decisionAnswer, speakAnswer = '嗯，我想想。') => {
  const seen = [];
  const complete = (request) => {
    seen.push(request);
    // 〔R97〕第二段与第一段 system 逐字同一份 ⇒ 判「哪一次是第一段」只看 `phase`（不再看提示词差异）。
    if (request.phase === 'first' && request.system.includes(ASK_MARK)) return decisionAnswer;
    return speakAnswer;
  };
  return { complete, seen };
};

const ARCHIVE = new loop.RetrievalArchive();
const RUNS = [];
async function runCase(input) {
  const stub = stubOf(input.decisionAnswer, input.speakAnswer);
  // 〔R96〕③ 那一条要在「词根表真的读不到」的 cwd 里跑（相对路径 `app/data/synonyms.json` 落空 ⇒ ENOENT）。
  const before = process.cwd();
  if (input.cwd !== undefined) process.chdir(input.cwd);
  let result;
  try {
    result = await loop.runRetrievalLoop({
      turn: RUNS.length + 1,
      fixedPrompt: FIXED,
      userMessage: '你还记得我们第一次见面吗',
      complete: stub.complete,
      memories: input.memories,
      ...(input.memoryOptions === undefined ? {} : { memoryOptions: input.memoryOptions }),
      ...(input.decision === undefined ? {} : { decision: input.decision }),
    }, ARCHIVE);
  } finally {
    if (input.cwd !== undefined) process.chdir(before);
  }
  const row = {
    id: input.id, label: input.label, result,
    /** 第二段送模型的**整份输入**（system ＋ 当时那条流）；没有任何检索段时＝system＋那两句。 */
    secondPrompt: inputOf(stub.seen.at(-1)),
    firstPrompt: inputOf(stub.seen[0]),
    retrievalSection: result.block === null ? null : loop.framesSection(result.block, result.requests),
  };
  RUNS.push(row);
  return row;
}

/* 〔R96〕③ 用的空 cwd：`app/data/synonyms.json` 在那里不存在 ⇒ `loadSynonymTable` 真 ENOENT（不动仓库里的任何文件）。 */
const NOWHERE = path.join(OUT, 'nowhere');
fs.rmSync(NOWHERE, { recursive: true, force: true });
fs.mkdirSync(NOWHERE, { recursive: true });
/* 子进程只作**旁证**（同一个 ENOENT，独立进程再跑一次；读数进 after.md 的脚注）。 */
const PROBE = path.join(OUT, '_probe-index-missing.mjs');
fs.writeFileSync(PROBE, `// 由 r96-no-silence-check.mjs 生成：在**空 cwd** 里独立进程跑一轮检索（词根表读不到 ⇒ index-missing）
import { pathToFileURL } from 'node:url';
const dist = (f) => pathToFileURL(${JSON.stringify(path.join(ROOT, 'app', 'dist'))} + '/' + f).href;
const loop = await import(dist('core/retrieval-loop.js'));
const round = await import(dist('core/retrieval-round.js'));
const result = await loop.runRetrievalLoop({
  turn: 1,
  fixedPrompt: '固定部分（R96 仪器：状态／世界／处境／称呼）',
  complete: (request) => (request.phase === 'first' ? JSON.stringify({ need: true, queries: ['${MEM_TEXT}'], why: '仪器：她要求检索' }) : '嗯，我想想。'),
  memories: [{ id: 'm-p1', text: '${MEM_TEXT}', tokens: ['他', '来'], at: 1700000000, lastAt: 1700000000, weight: 0.6, arousal: 0.4, activation: 1.2, recallCount: 2 }],
}, new loop.RetrievalArchive());
console.log(JSON.stringify({ outcome: result.archive.outcome, code: result.block?.receipt?.code ?? null, mark: round.NO_CONTENT_MARK }));
`, 'utf8');
const indexMissingChild = JSON.parse(execFileSync(process.execPath, [PROBE], { cwd: NOWHERE, encoding: 'utf8' }).trim());

/* ───────────── 跑六种分支 ＋ 命中对照 ───────────── */
const c1 = await runCase({ id: '①', label: '库为空（0 条记忆）', memories: [], decisionAnswer: REQUEST([MEM_TEXT]) });
const c2 = await runCase({ id: '②a', label: '查询词抽不出词元（空／全停用词／词表未收录）', memories: MEM, decisionAnswer: REQUEST([NO_TOKEN_QUERY]) });
const c2b = await runCase({ id: '②b', label: '要求检索但查询词为空（请求不成形）', memories: MEM, decisionAnswer: REQUEST([]) });
const c3 = await runCase({ id: '③', label: '索引缺失（词根表读不到：cwd 里没有 app/data/synonyms.json）', memories: MEM, decisionAnswer: REQUEST([MEM_TEXT]), cwd: NOWHERE });
const c4 = await runCase({ id: '④', label: '检索抛异常（rankMemories 抛：maxRank 非法）', memories: MEM, memoryOptions: { maxRank: 0 }, decisionAnswer: REQUEST([MEM_TEXT]) });
const c5 = await runCase({ id: '⑤', label: '检索执行了但 0 命中', memories: UNRELATED, decisionAnswer: REQUEST([NO_HIT_QUERY]) });
const c6 = await runCase({ id: '⑥', label: '命中数>0 但条目正文为空串', memories: EMPTY_TEXT_ENTRY, decisionAnswer: REQUEST([MEM_TEXT]) });
const hit = await runCase({ id: '命中', label: '命中路径（对照）', memories: MEM, decisionAnswer: REQUEST([MEM_TEXT]) });

/** ⑥ 的库文件路径：正文为空 ⇒ `readMemoryEntriesForRetrieval` 不进切片（空正文连切片都进不去）。 */
const EMPTY_LIB_FILE = path.join(OUT, 'empty-text-library.json');
fs.writeFileSync(EMPTY_LIB_FILE, `${JSON.stringify({
  schema: 'memory-library/v1',
  entries: [
    { id: 'm-blank', text: '', at: 1764000000, lastAt: 1764000000, useCount: 0, activation: 0.5 },
    { id: 'm-ok', text: MEM_TEXT, at: 1764000000, lastAt: 1764000000, useCount: 0, activation: 0.5 },
  ],
  atoms: [],
}, null, 2)}\n`, 'utf8');
const emptyLibRead = store.readMemoryEntriesForRetrieval(EMPTY_LIB_FILE);
const emptyLibCase = await runCase({ id: '⑥-store', label: '库文件里正文为空 ⇒ 不进检索切片（查另一条无关词）', memories: emptyLibRead.entries, decisionAnswer: REQUEST([NO_HIT_QUERY]) });

/* ───────────── 判据（不是打印；不合格 exit 1） ───────────── */
const PROBLEMS = [];
let CHECKS = 0;
function check(name, ok, detail) {
  CHECKS += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  PROBLEMS.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
const CASES = [
  ['①', c1, 'library-empty'],
  ['②a', c2, 'query-empty'],
  ['②b', c2b, 'query-empty'],
  ['③', c3, 'index-missing'],
  ['④', c4, 'retrieval-error'],
  ['⑤', c5, 'no-hits'],
  ['⑥', c6, 'empty-text'],
  ['⑥-store', emptyLibCase, 'no-hits'],
];
for (const [id, row, code] of CASES) {
  const receipt = row.result.block?.receipt ?? null;
  check(`${id} 回执带 code=${code}`, receipt !== null && receipt.code === code, JSON.stringify(receipt));
  check(`${id} 回执文本非空且含「${MARK}」`, receipt !== null && hasMark(receipt.text) && receipt.text.trim() !== '', JSON.stringify(receipt?.text));
  check(`${id} 回执带原因（非空串、不是「（无）」）`, receipt !== null && (receipt.reason ?? '').trim() !== '' && !(receipt.reason ?? '').includes('（无）'), JSON.stringify(receipt?.reason));
  check(`${id} 提示词里真的出现这段回执（模型不是看到空白）`, row.secondPrompt.includes(receipt?.text ?? '\u0000'), `len=${String(chars(row.secondPrompt))}`);
  check(`${id} 第二段提示词里有检索段（没有被静默省略）`, row.result.block !== null && row.result.archive.promptHasRetrievalSection === true && row.secondPrompt !== FIXED, JSON.stringify({ block: row.result.block !== null, has: row.result.archive.promptHasRetrievalSection }));
  check(`${id} 没有把空内容当命中（items 为空）`, row.result.block?.items.length === 0, JSON.stringify(row.result.block?.items.map((item) => item.id)));
  check(`${id} 轮档结果类别＝${code}`, row.result.archive.outcome === code, JSON.stringify(row.result.archive.outcome));
  check(`${id} 帧块正文非空串`, (row.retrievalSection ?? '').trim() !== '', JSON.stringify(row.retrievalSection));
}
/* ②b 是「请求不成形」：还要核 violation 与 need 记为她要求过 */
check('②b 请求不成形仍记 violation（原文不吞）', c2b.result.violations.length === 1 && c2b.result.violations[0].kind === 'no-request' && c2b.result.violations[0].raw.includes('"queries":[]'), JSON.stringify(c2b.result.violations));
check('②b need 记 true（她确实要求过检索）', c2b.result.need === true, String(c2b.result.need));
/* ⑥ 库文件那一侧：空正文条目**根本不进切片**（`memory-store.ts:701-703` 的现有口径），更不会变成命中 */
check('⑥-store 空正文条目不进检索切片（只读现有实现）', emptyLibRead.entries.length === 1 && emptyLibRead.entries[0].id === 'm-ok' && emptyLibRead.gaps.some((gap) => gap.includes('缺 text')), JSON.stringify({ entries: emptyLibRead.entries.map((entry) => entry.id), gaps: emptyLibRead.gaps }));
check('⑥-store 空正文条目没有被当成命中', (emptyLibCase.result.block?.items ?? []).every((item) => item.id !== 'm-blank' && item.text.trim() !== ''), JSON.stringify(emptyLibCase.result.block?.items.map((item) => item.id)));
/* 命中路径不受影响 */
check('命中：items 有 1 条、正文＝帧原文', hit.result.block?.items.length === 1 && hit.result.block?.items[0].text === MEM_TEXT, JSON.stringify(hit.result.block?.items));
check('命中：回执＝R95 命中回执（首行＝补全口径那句、末行含帧原文）', (() => {
  const section = hit.retrievalSection ?? '';
  const lines = section.split('\n');
  return lines.includes(round.COMPLETION_RULE_LINE) && lines.some((line) => line === `1. [${hit.result.block.items[0].id}] ${MEM_TEXT}`);
})(), JSON.stringify(hit.retrievalSection));
check('命中：轮档结果类别＝hit、没有 no-content 回执', hit.result.archive.outcome === 'hit' && hit.result.block?.receipt === null && hit.result.archive.receipt === null, JSON.stringify({ outcome: hit.result.archive.outcome, receipt: hit.result.archive.receipt }));
check('命中：提示词里没有「没有相关内容」（命中路径不被回执污染）', !hasMark(hit.secondPrompt), JSON.stringify(tail(hit.secondPrompt, 3)));
/* 没要求检索 ⇒ 不是「没有内容」分支（老行为不变） */
const notRequested = await runCase({ id: '—', label: 'need=false（她没要求检索）', memories: MEM, decisionAnswer: JSON.stringify({ need: false, queries: [], why: '仪器：她这轮不查' }) });
check('need=false：没有检索段、轮档记 not-requested（这不是静默，是没查）', notRequested.result.block === null && notRequested.result.archive.outcome === 'not-requested' && !hasMark(notRequested.secondPrompt), JSON.stringify({ outcome: notRequested.result.archive.outcome, hasMark: hasMark(notRequested.secondPrompt) }));

/* ───────────── 负控制（证明这些判据会红，不是恒绿） ───────────── */
check('NC-1 负控制：「没有相关内容」判据对缺这六个字的文本会红', hasMark('没有找到相关记忆（查过：量子物理）') === false, '判据恒真');
check('NC-2 负控制：没有回执的空块也会被补一条（不返回空串）', (() => {
  const text = loop.framesSection({ items: [], text: '', empties: [] }, ['量子物理']);
  return text.trim() !== '' && hasMark(text) && text.includes('量子物理');
})(), '空块兜底失效');
check('NC-3 负控制：空正文条目在工具层就判 empty（不是命中）', tools.searchMemory(MEM_TEXT, EMPTY_TEXT_ENTRY).empty === true && tools.searchMemory(MEM_TEXT, EMPTY_TEXT_ENTRY).code === 'empty-text', JSON.stringify(tools.searchMemory(MEM_TEXT, EMPTY_TEXT_ENTRY)));
check('NC-4 负控制：正常 cwd 下不会误报 index-missing（空 cwd 里才报）', tools.searchMemory(MEM_TEXT, MEM).code !== 'index-missing' && c3.result.block.receipt.code === 'index-missing', JSON.stringify({ normal: tools.searchMemory(MEM_TEXT, MEM).code, sandbox: c3.result.block.receipt.code }));
check('NC-4b 旁证：空 cwd 的独立进程也判 index-missing（同一个 ENOENT，不是本进程的偶然）', indexMissingChild.code === 'index-missing' && indexMissingChild.outcome === 'index-missing' && indexMissingChild.mark === MARK, JSON.stringify(indexMissingChild));
check('NC-5 负控制：空原因／空检索词的回执仍非空且带那六个字', (() => {
  const receipt = round.noContentReceipt({ code: 'no-hits', reason: '   ', queries: [] });
  return hasMark(receipt.text) && receipt.text.includes('（无检索词）') && receipt.text.includes('（工具未给原因）') && receipt.reason === '（工具未给原因）';
})(), '空入参把回执做成空串');
check('NC-6 负控制：命中目录里塞空正文 ⇒ 工具不返回该条（不许把空正文当帧）', (() => {
  const mixed = [{ id: 'm-empty', text: '', tokens: tokensOf(MEM_TEXT) }, ...MEM];
  const result = tools.searchMemory(MEM_TEXT, mixed);
  return result.empty === false && result.hits.every((item) => item.text.trim() !== '') && result.hits.length === 1;
})(), JSON.stringify(tools.searchMemory(MEM_TEXT, [{ id: 'm-empty', text: '', tokens: tokensOf(MEM_TEXT) }, ...MEM])));
/* ⑤ 轮档：六种 code 都真的记下来了（不是只写在文档里） */
check('⑤ 轮档里六种 code 都有记录', round.NO_CONTENT_CODES.every((code) => ARCHIVE.records().some((row) => row.outcome === code || row.outcomes.some((o) => o.code === code))), JSON.stringify(round.NO_CONTENT_CODES.map((code) => [code, ARCHIVE.records().some((row) => row.outcome === code || row.outcomes.some((o) => o.code === code))])));
check('⑤ 轮档每条都带 outcome 与 outcomes（机读列存在）', ARCHIVE.records().every((row) => typeof row.outcome === 'string' && Array.isArray(row.outcomes)), JSON.stringify(ARCHIVE.records().map((row) => row.outcome)));

/* ───────────── 读数 ───────────── */
const archiveMarkdown = ARCHIVE.toMarkdown();
const write = (name, body) => fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');

/* ① branches.md：六条分支的位置／改前行为／改后实测 */
const BRANCHES = [
  {
    id: '① 库为空（0 条记忆）',
    before: [
      '`retrieval-tools.ts:100`（改前）`entries.length === 0` ⇒ `empty:true`，原因「记忆库未注入或为空（0 条候选）」；',
      '`retrieval-loop.ts:259-269`（改前 `blockOf`）把它压成**一条泛化原因**「检索词在记忆库里 0 条命中」⇒ 回执说「没有找到相关记忆（查过：…）」，',
      '库里到底是空的、还是只是没命中——模型看不出。回执文本不含「没有相关内容」。',
      '库文件缺失时 `memory-store.ts:691-692` 也走这条（`entries: []` ＋ gap「缺文件」）。',
    ],
    afterAt: 'retrieval-tools.ts:' + lineOf('retrieval-tools.ts', '记忆库未注入或为空'),
    code: 'library-empty',
  },
  {
    id: '② 查询词为空／全是停用词',
    before: [
      '`retrieval-tools.ts:99`（改前）`query === \'\'` ⇒ 只有工具层知道；**loop 根本走不到**：`retrieval-loop.ts:170`（改前 `parseStructuredRequest`）',
      '把 `need:true` ＋ `queries:[]` 判成坏请求 ⇒ `:304-307` 记 violation 后 `request.need=false`',
      '⇒ `:333` `executed=[]` ⇒ `block=null` ⇒ `:336` 第二段提示词＝`fixedPrompt` 原文（**一个字的检索段都没有**）**← 真·静默**。',
      '另一支：查询词全是停用词／词表未收录 ⇒ `extractTokens` 空 ⇒ `recall.ts:130` 查询词元空 ⇒ 相关路 `null` ⇒ 命中 `matched` 空 ⇒ 报成「0 条命中」（把「查不了」误报成「查不到」）。',
    ],
    afterAt: 'retrieval-tools.ts:' + lineOf('retrieval-tools.ts', '抽不出任何可检索词元') + ' ／ retrieval-loop.ts:' + lineOf('retrieval-loop.ts', 'badRequestReceipt = noContentReceipt'),
    code: 'query-empty',
  },
  {
    id: '③ 索引缺失／构建失败',
    before: [
      '`recall.ts:123`（改前）`loadSynonymTable()` 在词根表缺文件／形状不符时**抛**（`token-index.ts:37-48`）；',
      '`retrieval-tools.ts:101` 不接异常 ⇒ 冒到 `retrieval-loop.ts:325`（无 try/catch）⇒ 冒到接线层',
      '`reply.ts:784-790` 的 `catch` ⇒ **降级按 need=false 重出一次话**（提示词＝改前那一份，**没有检索段**）⇒ 模型看到空白，',
      '只知道读数里有个 `degraded` 字符串（模型自己看不到）。',
    ],
    afterAt: 'retrieval-tools.ts:' + lineOf('retrieval-tools.ts', '检索用词元索引缺失或构建失败'),
    code: 'index-missing',
  },
  {
    id: '④ 检索抛异常／超时',
    before: [
      '`recall.ts:124-125`（`maxRank`／`now` 校验抛）、`rankMemories` 内任何抛错 ⇒ 与 ③ 同一条路',
      '（`retrieval-tools.ts:101` → `retrieval-loop.ts:325` → `reply.ts:784-790` 降级）**没有任何回执**。',
    ],
    afterAt: 'retrieval-loop.ts:' + lineOf('retrieval-loop.ts', '检索执行时抛异常'),
    code: 'retrieval-error',
  },
  {
    id: '⑤ 检索执行了但 0 命中',
    before: [
      '`retrieval-tools.ts:114-116`（改前）`rows.length === 0` ⇒ 原因「检索词「…」在 N 条候选里 0 条命中」；',
      '`retrieval-round.ts:66-69`（改前 `missReceipt`）把它写成「没有找到相关记忆（查过：…）」⇒ **有回执**，但不含所有者要的「没有相关内容」六个字，',
      '也没说清是哪一类空（库空／查不了／查了没有）。',
    ],
    afterAt: 'retrieval-tools.ts:' + lineOf('retrieval-tools.ts', '0 条命中（不按'),
    code: 'no-hits',
  },
  {
    id: '⑥ 命中数>0 但条目正文为空串',
    before: [
      '`retrieval-tools.ts:111`（改前）`if (typeof text !== \'string\' || text === \'\') continue;` ⇒ **悄悄丢**，最后按「0 条命中」上报；',
      '`retrieval-loop.ts:267`（改前 `blockOf`）把 `hits` 一律当帧 ⇒ 若上游没筛（loop 自己没护栏），空正文会**当成命中进帧块**。',
      '`memory-store.ts:701-703`（改前）正文空／缺 ⇒ 不进检索切片（这一条已经是对的，保留）。',
    ],
    afterAt: 'retrieval-tools.ts:' + lineOf('retrieval-tools.ts', '条但条目正文为空串') + ' ／ retrieval-loop.ts:' + lineOf('retrieval-loop.ts', 'emptyText'),
    code: 'empty-text',
  },
];
write('branches.md', `# branches.md —— ① 六种「没有内容」的出口：位置／改前行为／改后实测〔R96〕

> 口径（所有者逐字）：「让工具层更聪明。模型要求检索，如果检索后库里没有，就返回没有相关内容，而不是静默。」
> 「改前」的行号＝本单动手前读到的行号（源码已改，故只作文本引用）；「改后」的行号＝现算（\`r96-no-silence-check.mjs:lineOf\`）。

| 分支 | 改后落点（现算） | 改前行为（返回什么、提示词里出现什么） | 改后（实测 code） |
|---|---|---|---|
${BRANCHES.map((row) => `| ${row.id} | \`${row.afterAt}\` | ${row.before.join(' ')} | \`${row.code}\` |`).join('\n')}

## 改后逐条（实测，非推断）

${CASES.map(([id, row, code]) => `- **${id}** \`${code}\`：${box(tail(row.retrievalSection ?? '（无检索段）', 3))}`).join('\n')}

## 一以贯之的三条纪律（改后）

1. **没有一条路返回空串**：六条出口都走 \`retrieval-round.ts:noContentReceipt\`（唯一实现），文本含「${MARK}（查过：…；原因：…）」；
2. **「要求过检索」⇒ 第二段一定有检索段**（命中＝帧块／没有内容＝回执）；只有「她明确不查」或"根本没给请求"才不带检索段——那不是没有内容，是没查；
3. **⑥ 空正文不算命中**：工具层 \`empty-text\`、循环层再兜一层，帧块里一个空正文都进不去。
`);

/* ② after.md：六段回执原文 */
write('after.md', `# after.md —— ② 六种「没有内容」各造一次：提示词里出现的回执原文〔R96〕

> 仪器：\`app/scripts/r96-no-silence-check.mjs\`（模型口＝确定性桩：第一段回结构化请求、第二段回台词）；
> 提示词原文由仪器留档，下面每段都是**模型真会看到的那一段**（第二段提示词的尾部）。

${CASES.map(([id, row, code]) => `## ${id} —— \`${code}\`

- 她这轮查的词：${row.result.archive.queries.length === 0 ? '（没有可执行的检索词）' : row.result.archive.queries.map((q) => `\`${q}\``).join('、')}｜检索次数=${String(row.result.retrievalCalls)}
- 第二段提示词里出现（原文，尾部 4 行）：

${box(tail(row.secondPrompt, 4))}

- 回执对象（\`block.receipt\`，机读）：\`${JSON.stringify(row.result.block?.receipt ?? null)}\`
`).join('\n')}
## 汇总：六种 code 都出现过，且每段都带那六个字

> ③ 那一轮在**空 cwd**（\`_tmp/r96/nowhere\`）里跑：那里没有 \`app/data/synonyms.json\` ⇒ \`loadSynonymTable\` 真 ENOENT。
> 旁证（独立进程再跑一次）：\`${JSON.stringify(indexMissingChild)}\`。

| 分支 | code | 含「${MARK}」 | 含原因 | 提示词里出现 |
|---|---|---|---|---|
${CASES.map(([id, row, code]) => {
  const receipt = row.result.block?.receipt ?? null;
  return `| ${id} | \`${code}\` | ${String(hasMark(receipt?.text ?? ''))} | ${String((receipt?.reason ?? '').trim() !== '')} | ${String(row.secondPrompt.includes(receipt?.text ?? '\u0000'))} |`;
}).join('\n')}
`);

/* ② hit.md：命中回执对照 */
write('hit.md', `# hit.md —— ② 命中路径不受影响（对照）〔R96〕

- 库：1 条 \`m-p1\`＝「${MEM_TEXT}」（带 tokens）｜她查的词：\`${MEM_TEXT}\`
- 提示词里的检索段（原文）：

${box(hit.retrievalSection ?? '')}

- 轮档：\`outcome=${hit.result.archive.outcome}\`｜命中=${hit.result.block.items.map((item) => item.id).join('、')}｜\`block.receipt=null\`（命中路径没有 no-content 回执）
- 提示词里有没有「${MARK}」：**${String(hasMark(hit.secondPrompt))}**（必须 false）
- 与 R95 的命中回执逐字一致：${String((hit.retrievalSection ?? '').includes(round.hitReceipt(hit.result.block.items)))}

## 对照：同一句桩话，未命中那一轮（⑤）

${box(tail(c5.secondPrompt, 4))}
`);

/* ③ empty.md：空正文条目 */
write('empty.md', `# empty.md —— ③ ⑥ 空正文条目判 no-content（不是命中）〔R96〕

## 一、工具层（\`retrieval-tools.ts:searchMemory\`）

夹具：\`[{ id:'m-empty', text:'', tokens:${JSON.stringify(tokensOf(MEM_TEXT))} }]\`，查 \`${MEM_TEXT}\`（tokens 真命中）

${box(JSON.stringify(tools.searchMemory(MEM_TEXT, EMPTY_TEXT_ENTRY), null, 2))}

⇒ \`empty:true\`、\`code:'empty-text'\`、原因点名「命中 1 条但条目正文为空串（m-empty）」——**不当命中**。

## 二、循环层（\`retrieval-loop.ts:runRetrievalLoop\` → 第二段提示词）

${box(tail(c6.secondPrompt, 4))}

- 轮档：\`outcome=${c6.result.archive.outcome}\`｜逐条类别＝\`${JSON.stringify(c6.result.archive.outcomes)}\`
- 帧块（模型看到的那一段）：\`${(c6.retrievalSection ?? '').split('\n').join(' / ')}\`

## 三、库文件那一侧（\`memory-store.ts:readMemoryEntriesForRetrieval\`，只读现有实现）

夹具：\`${path.relative(ROOT, EMPTY_LIB_FILE).split(path.sep).join('/')}\` 里一条 \`text:''\`、一条正常。

- \`entries=${String(emptyLibRead.entries.length)}\`（空正文那条**不进切片**）｜gaps：\`${emptyLibRead.gaps.join('；')}\`
- 于是这一轮的可检索面只剩 1 条；查 \`${MEM_TEXT}\`：

${box(tail(emptyLibCase.secondPrompt, 4))}

⇒ \`code='${emptyLibCase.result.block?.receipt?.code}'\`（正文空的那条**没有**被当成命中；原因里点的是「它没进切片」而不是「库里没有」——两条原因都来自现有实现，不新造）。
`);

/* ⑤ archive.md：轮档 */
write('archive.md', `# archive.md —— ⑤ 轮档：查了什么、结果哪一类（六种 code 都记）〔R96〕

出处：\`core/retrieval-loop.ts:RetrievalArchive\`（每轮一条 \`RoundArchiveRecord\`；本件与产品读数读同一份）。
R96 新增两列：\`outcome\`（整轮结果类别）与 \`outcomes\`（逐条类别，六种 code 都在这里留痕）。

## 一、轮档表（\`toMarkdown()\` 原样）

${archiveMarkdown}

## 二、逐轮明细（机读字段）

${RUNS.map((row, index) => `${String(index + 1)}. **${row.id} ${row.label}**（turn=${String(row.result.archive.turn)}）
   - need=${String(row.result.archive.need)}｜why=${row.result.archive.why}
   - 她查的词：${row.result.archive.queries.join('、') || '（没查）'}｜检索次数=${String(row.result.retrievalCalls)}
   - **结果类别**：\`${row.result.archive.outcome}\`；逐条：${row.result.archive.outcomes.map((o) => `\`${o.query}\`→\`${o.code}\`（命中 ${String(o.hits)}）`).join('、') || '—'}
   - 命中：${row.result.archive.hits.map((hit) => hit.id).join('、') || '—'}｜未命中：${String(row.result.archive.miss)}
   - 回执：${row.result.archive.receipt === null ? '—（命中／没查）' : `\`${row.result.archive.receipt.split('\n').join(' ')}\``}`).join('\n')}

## 三、六种 code 都在轮档里出现过（机读核）

${round.NO_CONTENT_CODES.map((code) => `- \`${code}\`：${String(ARCHIVE.records().some((row) => row.outcome === code || row.outcomes.some((o) => o.code === code)))}`).join('\n')}

## 四、一句话

轮档现在一眼能答「她查了什么（\`queries\`）、每一次的结果是哪一类（\`outcomes\`）、这一轮整体算什么（\`outcome\`）」——
六种 \`no-content\` 全在里面，没有「什么都没记」这一档。
`);

console.log('');
console.log(`[R96] 读数已写：_tmp/r96/{branches,after,hit,empty,archive}.md`);
console.log(`  六种 code：${CASES.map(([, , code]) => code).join('、')}｜轮档轮数=${String(ARCHIVE.records().length)}`);
if (PROBLEMS.length > 0) {
  for (const problem of PROBLEMS) console.error(`R96 CHECK FAIL ${problem}`);
  process.exit(1);
}
console.log(`R96 NO-SILENCE CHECK PASS checks=${String(CHECKS)}`);
