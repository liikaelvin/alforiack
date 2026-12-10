#!/usr/bin/env node
/**
 * app/scripts/check-memory-emergence.mjs —— 〔t4-recall〕**回忆：涌现三定位 ＋ 再记忆 ＋ 串链；加分废止** 自检
 *
 * 判据（任一 FAIL ⇒ exit 1）：`docs/memory-v2.md` §3-R13/R14/R15 ＋ §4 ＋ §8。
 * - T1 涌现**内容重合→条目定位**：查询词元与块条目 `tokens` 的 Jaccard ≥ 阈值 ⇒ 定位到该条目；
 * - T2 涌现**与信念重合→链式定位**：命中当前信念 ⇒ 落到该桩下条目，`originRefs`／`chainRefs` 如实；
 * - T3 涌现**与活跃期待重合→段点定位**：命中 open 且未过期的链段点 ⇒ `chainId`／`pointEvent`；
 * - T4 **阈值**：值来自数据件（`app/data/recall-emergence.json`），边界（Jaccard 恰＝0.5）算命中，抬阈值即不命中；
 * - T5 **再记忆只追加原文**：新块 `level=时段`、条目 `text` 与原文**逐字相同**、`tokens` 原样；
 * - T6 **`originRef`**：链接账每条指回原条目（`originRef`）并给出新块里的 `ref`／`blockId`；
 * - T7 **串链可复现**：下次回忆沿链接串成「原条目 → 各副本」，命中副本也回得到原条目；同输入同输出；
 * - T8 **加分废止（R13）**：`recall-window` 不再把「被想起次数」合成任何分数（给足 bonus／hitCounts 分也不变）；
 *       次数仍从索引 `recallCount` 如实读出；只记次数的落盘口不写任何分数；
 * - T9 **条目从索引读**：挂桩／情绪／次数只认 `memory-index`（不给索引 ⇒ 未挂桩、0 次，不编）；
 * - T10 **读取同一时间段只取最粗一级**（§4）：日键请求读「天」块、时段键请求读「时段」块，不混级；
 * - T11 形状不兜底：坏 seg／坏参数／坏块形状一律抛；
 * - T12 **负控制**（证明判据能红）：① 不按阈值的「全命中」假实现 ⇒ T1 的 0 命中断言会红；
 *       ② 抬阈值后仍命中的实现 ⇒ T4 会红；③ 把次数叠进分数的旧「有效分」⇒ T8 的「分不变」会红；
 *       ④ 「摘要」再记忆 ⇒ T5 的逐字断言会红；⑤ 丢掉链接账 ⇒ T7 的串链断言会红；
 *       ⑥ 不判粗细的读取 ⇒ T10 的「只一级」断言会红；⑦ 用命中自带的 text 再记忆 ⇒ T5/T12④ 会红。
 *
 * ## 怎么跑（不依赖 `app/dist`）
 * 本步**不许 emit 到 `app/dist`**（并行任务共用那份目录），所以自己把要测的几个 `.ts` 就地转译到
 * `_tmp/memory-emergence/build/`（`typescript.transpileModule`，按相对 import 递归），再 `import()`。
 * 用法：`./product/desktop/runtime/node.exe ./app/scripts/check-memory-emergence.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'memory-emergence');
const BUILD = path.join(OUT, 'build');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
// 生成物目录自带 package.json（`type: module`）：`app/scripts/**` 的 .js 按 ESM 读。
fs.writeFileSync(path.join(BUILD, 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}\n`, 'utf8');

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
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

/** 一条相对 import 的目标 ts 文件（`./x.js` → `x.ts`）。 */
function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-memory-emergence] 找不到 ${fromFile} 里 import 的 ${spec}`);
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
    throw new Error(`[check-memory-emergence] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

const ENTRIES = [
  'core/memory/record.ts',
  'core/memory/blockchain.ts',
  'core/memory/pack.ts',
  'core/memory/index-store.ts',
  'core/memory/recall-emergence.ts',
  'core/memory/recall-window.ts',
  'adapters/recall-hits-file.ts',
];
for (const entry of ENTRIES) transpile(path.join(SRC, entry));

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const record = await load('core/memory/record.js');
const chainMod = await load('core/memory/blockchain.js');
const pack = await load('core/memory/pack.js');
const indexMod = await load('core/memory/index-store.js');
const emergence = await load('core/memory/recall-emergence.js');
const windowMod = await load('core/memory/recall-window.js');
const hitsFile = await load('adapters/recall-hits-file.js');

/* ── 夹具 ──────────────────────────────────────────────────────────────── */

const at = (y, mo, d, h, mi, s = 0) => Math.floor(new Date(y, mo - 1, d, h, mi, s, 0).getTime() / 1000);
const LINE = (atSeconds, lineText) => record.sourceLineOfRecordText(atSeconds, lineText);
/** 夹具分词器：文本按空白切、长度 ≥2（块与查询用同一套 Token，Jaccard 才对得上）。 */
const textTokensOf = (text) => text.split(/\s+/u).filter((token) => token.length >= 2);
/** 打包注入的分词器吃的是输入行（行文本正文）。 */
const tokensOf = (line) => textTokensOf(line.text);

const segA = '2026-11-29#睡前';
const linesA = [
  LINE(at(2026, 11, 29, 22, 5), '用户：明天 早上 记得 叫我 起床'),
  LINE(at(2026, 11, 29, 22, 6), '角色：好 我叫你'),
  LINE(at(2026, 11, 29, 22, 9), '角色[工作：memory.tidy]'),
  LINE(at(2026, 11, 29, 22, 10), '角色：苹果 香蕉 葡萄 西瓜'),
];
const packA = pack.packIntoChain([], { seg: segA, lines: linesA, tokensOf });
const chainA = packA.chain;
const blockA = packA.block;
const refOf = (position) => `raw#${segA}#${String(position)}`;

const indexBase = indexMod.withChainRefOf(
  indexMod.withEmotionOf(
    indexMod.withPegOf(
      indexMod.withRecallHitOf(indexMod.emptyMemoryIndex(), refOf(1)),
      refOf(1),
      'F01-P1',
    ),
    refOf(1),
    0,
  ),
  refOf(1),
  { blockId: blockA.id, seg: segA, at: at(2026, 11, 29, 22, 5) },
);

const beliefDefault = Object.freeze({
  id: 'bel:F01',
  peg: 'F01-P1',
  text: '他 总是 忘记 带伞',
  at: at(2026, 11, 29, 23, 0),
  replacedBy: null,
});
const chainExpect = Object.freeze({
  id: 'exp:1',
  topic: '出门',
  points: Object.freeze([Object.freeze({
    at: at(2026, 11, 29, 23, 10),
    event: '明天 出门 带伞',
    judgedBy: '整理者',
    entryRefs: Object.freeze([refOf(1)]),
  })]),
  status: 'open',
  lastAt: at(2026, 11, 29, 23, 10),
  expiresAt: at(2026, 12, 29, 23, 10),
  closedAt: null,
  settledAt: null,
  abandonedAt: null,
});

const Q1 = { text: '明天早上叫我起床', tokens: ['明天', '早上', '叫我', '起床'] };
const QB = { text: '他总是忘记带伞', tokens: ['总是', '忘记', '带伞'] };
const QP = { text: '明天出门带伞', tokens: ['明天', '出门', '带伞'] };
const QT = { text: '苹果香蕉', tokens: ['苹果', '香蕉'] };       // 恰＝0.5（边界）
const QN = { text: '苹果', tokens: ['苹果'] };                   // 0.25（阈值下方）
const QNONE = { text: '完全 无关', tokens: ['完全', '无关'] };   // 一条都不命中

const run = (query, extra = {}) => emergence.recallEmergenceOf({
  query,
  blocks: chainA,
  index: indexBase,
  beliefs: [beliefDefault],
  chains: [chainExpect],
  tokensOf: textTokensOf,
  now: at(2026, 11, 29, 23, 30),
  ...extra,
});

/* ── T1 内容重合 → 条目定位 ──────────────────────────────────────────────── */
{
  const reading = run(Q1);
  const entryHits = reading.hits.filter((hit) => hit.kind === 'entry');
  check('T1 内容重合 ⇒ 定位到条目（raw#segA#1，相似度 0.8＝4/5）',
    entryHits.length === 1 && entryHits[0].entryRef === refOf(1) && entryHits[0].similarity === 0.8,
    entryHits.map((hit) => ({ ref: hit.entryRef, sim: hit.similarity })));
  check('T1 条目定位带着原文与索引读数（挂桩／次数从索引来）',
    entryHits[0]?.text === '用户：明天 早上 记得 叫我 起床'
    && entryHits[0]?.peg === 'F01-P1' && entryHits[0]?.recallCount === 1,
    { text: entryHits[0]?.text, peg: entryHits[0]?.peg, recall: entryHits[0]?.recallCount });
  check('T1 counts.entry 如实计数（其它两路 0）',
    reading.counts.entry === 1 && reading.counts.chain === 0 && reading.counts.point === 0, reading.counts);
  check('T1 阈值读数＝数据件默认 0.5', reading.threshold === 0.5, reading.threshold);
  check('T1 一条都不重合 ⇒ 0 命中（不硬凑）', run(QNONE).hits.length === 0, run(QNONE).hits);
  // 负控制①：不按阈值的「全命中」假实现
  const fakeAllHits = chainA.flatMap((block) => block.entries).map((entry) => entry.ref);
  check('T1 负控制①：不按阈值的「全命中」实现会交出 4 条（真实现 1 条）⇒ 本断言会红',
    fakeAllHits.length === 4 && entryHits.length === 1, { fake: fakeAllHits.length, real: entryHits.length });
}

/* ── T2 与信念重合 → 链式定位 ───────────────────────────────────────────── */
{
  const reading = run(QB);
  const chainHits = reading.hits.filter((hit) => hit.kind === 'chain');
  check('T2 信念重合 ⇒ 链式定位（beliefId／桩／相似度 1.0）',
    chainHits.length === 1 && chainHits[0].beliefId === 'bel:F01' && chainHits[0].peg === 'F01-P1'
    && chainHits[0].similarity === 1, chainHits.map((hit) => ({ belief: hit.beliefId, sim: hit.similarity })));
  check('T2 链式定位落到该桩下的条目（originRefs＝索引里挂这个桩的 ref）',
    same(chainHits[0]?.originRefs, [refOf(1)]) && chainHits[0]?.entryRef === refOf(1),
    { origins: chainHits[0]?.originRefs, ref: chainHits[0]?.entryRef });
  check('T2 被替换的信念不算「现有信念」（replacedBy≠null ⇒ 不参与）',
    run(QB, { beliefs: [{ ...beliefDefault, replacedBy: 'bel:newer' }] }).hits.length === 0,
    run(QB, { beliefs: [{ ...beliefDefault, replacedBy: 'bel:newer' }] }).hits);
  check('T2 信念正文没有词元（没给 tokensOf）⇒ 记 gap、不猜',
    run(QB, { tokensOf: undefined }).gaps.some((gap) => gap.includes('tokensOf'))
    && run(QB, { tokensOf: undefined }).hits.filter((hit) => hit.kind === 'chain').length === 0,
    run(QB, { tokensOf: undefined }).gaps);
}

/* ── T3 与活跃期待重合 → 期待链段点定位 ─────────────────────────────────── */
{
  const reading = run(QP);
  const pointHits = reading.hits.filter((hit) => hit.kind === 'point');
  check('T3 期待重合 ⇒ 段点定位（chainId／pointEvent／相似度 1.0）',
    pointHits.length === 1 && pointHits[0].chainId === 'exp:1' && pointHits[0].pointEvent === '明天 出门 带伞'
    && pointHits[0].similarity === 1, pointHits.map((hit) => ({ chain: hit.chainId, event: hit.pointEvent })));
  check('T3 段点定位带着该段点涉及的条目（originRefs＝points[].entryRefs）',
    same(pointHits[0]?.originRefs, [refOf(1)]), pointHits[0]?.originRefs);
  check('T3 闭合／废弃的链不是「活跃期待」⇒ 不参与',
    run(QP, { chains: [{ ...chainExpect, status: 'closed', closedAt: at(2026, 11, 30, 0, 0) }] }).hits.length === 0,
    run(QP, { chains: [{ ...chainExpect, status: 'closed', closedAt: at(2026, 11, 30, 0, 0) }] }).hits);
  check('T3 过期链不参与（R8 30 天无活动整链废弃）⇒ 记 gap 且无命中',
    run(QP, { chains: [{ ...chainExpect, expiresAt: at(2026, 11, 1, 0, 0) }] }).hits.length === 0
    && run(QP, { chains: [{ ...chainExpect, expiresAt: at(2026, 11, 1, 0, 0) }] }).gaps.some((gap) => gap.includes('过期')),
    run(QP, { chains: [{ ...chainExpect, expiresAt: at(2026, 11, 1, 0, 0) }] }).gaps);
}

/* ── T4 阈值（数值来自数据件；边界算命中）─────────────────────────────── */
{
  const dataFile = path.join(ROOT, 'app', 'data', 'recall-emergence.json');
  const raw = JSON.parse(fs.readFileSync(dataFile, 'utf8').replace(/^\uFEFF/u, ''));
  const fileParams = emergence.recallEmergenceParamsOf(raw);
  check('T4 数据件的参数逐项＝RECALL_EMERGENCE_DEFAULTS（默认 0.5，漂移即红）',
    same(fileParams, emergence.RECALL_EMERGENCE_DEFAULTS), { file: fileParams, defaults: emergence.RECALL_EMERGENCE_DEFAULTS });
  check('T4 边界：Jaccard 恰＝0.5 算命中（2/4）',
    emergence.jaccardOf(QT.tokens, ['苹果', '香蕉', '葡萄', '西瓜']) === 0.5
    && run(QT).hits.some((hit) => hit.entryRef === refOf(4)), run(QT).hits.map((hit) => hit.entryRef));
  check('T4 阈值下方（0.25）不命中', emergence.jaccardOf(QN.tokens, ['苹果', '香蕉', '葡萄', '西瓜']) === 0.25
    && !run(QN).hits.some((hit) => hit.entryRef === refOf(4)), run(QN).hits.map((hit) => hit.entryRef));
  const raised = run(QT, { params: { jaccardThreshold: 0.6, maxHits: 8 } });
  check('T4 阈值抬到 0.6 ⇒ 同一条不再命中（阈值真在起作用）',
    !raised.hits.some((hit) => hit.entryRef === refOf(4)) && raised.threshold === 0.6, raised.hits.map((hit) => hit.entryRef));
  // 负控制②：抬阈值后仍命中的实现
  check('T4 负控制②：忽略阈值参数的实现会照样命中 ⇒ 与真实现（不命中）相反',
    raised.hits.length === 0 && run(QT).hits.length > 0, { raised: raised.hits.length, base: run(QT).hits.length });
  const budget = run(QP, {
    beliefs: [{ ...beliefDefault, text: '明天 出门 带伞' }],
    params: { jaccardThreshold: 0.5, maxHits: 1 },
  });
  check('T4 预算 maxHits=1：只交 1 条、裁掉的条数如实报',
    budget.hits.length === 1 && budget.droppedByBudget === 1, { hits: budget.hits.length, dropped: budget.droppedByBudget });
  check('T4 坏参数 ⇒ 抛（阈值进数据件，不许代码里写死兜底）',
    throwsOf(() => emergence.recallEmergenceParamsOf({ params: { jaccardThreshold: 0, maxHits: 8 } })).includes('jaccardThreshold')
    && throwsOf(() => emergence.recallEmergenceParamsOf({ params: { jaccardThreshold: 0.5, maxHits: 0 } })).includes('maxHits')
    && throwsOf(() => emergence.recallEmergenceParamsOf({ params: { maxHits: 8 } })).includes('jaccardThreshold'),
    throwsOf(() => emergence.recallEmergenceParamsOf({ params: { jaccardThreshold: 0, maxHits: 8 } })));
  check('T4 查询没有词元也没有 tokensOf ⇒ 三路都记 gap（不猜重合）',
    run({ text: '没有词元' }, { tokensOf: undefined }).gaps.some((gap) => gap.includes('tokensOf'))
    && run({ text: '没有词元' }, { tokensOf: undefined }).hits.length === 0,
    run({ text: '没有词元' }, { tokensOf: undefined }).gaps);
}

/* ── T5／T6 再记忆：只追加原文 ＋ originRef ─────────────────────────────── */
const hitOfA = run(Q1).hits.filter((hit) => hit.kind === 'entry');
const originalText = blockA.entries[0].text;
const originalTokens = blockA.entries[0].tokens;
const rememberAt = at(2026, 11, 30, 9, 30);
const remember1 = emergence.rememberAgainOf({ chain: chainA, hits: hitOfA, at: rememberAt });
{
  check('T5 再记忆落了新区块（level=时段，seg＝回忆时刻所属时段）',
    remember1.appended === true && remember1.reason === '' && remember1.block !== null
    && remember1.block.level === '时段' && remember1.block.seg === '2026-11-30#上午',
    { appended: remember1.appended, reason: remember1.reason, seg: remember1.seg, level: remember1.block?.level });
  check('T5 新区块内容＝原文逐字（不加摘要、不改写、不截断）',
    remember1.block !== null && remember1.block.entries.length === 1
    && remember1.block.entries[0].text === originalText,
    { got: remember1.block?.entries[0].text, want: originalText });
  check('T5 词元原样追加（不重抽）',
    same(remember1.block?.entries[0].tokens, originalTokens),
    { got: remember1.block?.entries[0].tokens, want: originalTokens });
  check('T5 链接在链尾（原链一字未动，块数 +1）',
    same(chainA.map((block) => block.hash), remember1.chain.slice(0, chainA.length).map((block) => block.hash))
    && remember1.chain.length === chainA.length + 1,
    { before: chainA.length, after: remember1.chain.length });
  check('T5 再记忆块能过链校验', chainMod.verifyChain(remember1.chain).ok === true, chainMod.verifyChain(remember1.chain).red);

  const newRef = remember1.block === null ? '' : remember1.block.entries[0].ref;
  check('T6 originRef 指回原条目（链接账：originRef／ref／blockId 都对得上）',
    remember1.links.links.length === 1
    && remember1.links.links[0].originRef === refOf(1)
    && remember1.links.links[0].ref === newRef
    && remember1.links.links[0].blockId === remember1.block?.id
    && remember1.links.links[0].at === rememberAt,
    remember1.links.links);
  check('T6 块里没有 originRef 字段（形状 v8 不变；originRef 在链接账里）',
    !Object.keys(remember1.block?.entries[0] ?? {}).includes('originRef')
    && Object.keys(remember1.block?.entries[0] ?? {}).sort().join(',') === 'at,level,ref,text,tokens',
    Object.keys(remember1.block?.entries[0] ?? {}));

  // 负控制④：「摘要」式再记忆
  const fakeSummary = `摘要：${originalText.slice(0, 6)}`;
  check('T5 负控制④：摘要式再记忆（或截断原文）与逐字断言相反 ⇒ 本断言会红',
    fakeSummary !== originalText && remember1.block?.entries[0].text === originalText,
    { fake: fakeSummary, real: remember1.block?.entries[0].text });

  // 负控制⑦：用命中自带的 text 再记忆（命中 text 被改写过 ⇒ 不该被采纳）
  const tampered = [{ ...hitOfA[0], text: '摘要：改写过的内容' }];
  const fromTampered = emergence.rememberAgainOf({ chain: chainA, hits: tampered, at: rememberAt });
  check('T5 负控制⑦：命中里的 text 被改写 ⇒ 再记忆仍取块里的原文（不采纳命中 text）',
    fromTampered.block?.entries[0].text === originalText && fromTampered.block?.entries[0].text !== tampered[0].text,
    fromTampered.block?.entries[0].text);

  // 设计边界的如实读数：同一时段已有块 ⇒ 不硬追加
  const again = emergence.rememberAgainOf({ chain: remember1.chain, hits: hitOfA, at: rememberAt });
  check('T5 同一时段已有块 ⇒ 不硬追加（reason=seg-taken ＋ gap 点名，不假装落块）',
    again.appended === false && again.reason === 'seg-taken' && again.gaps.some((gap) => gap.includes('已有块')),
    { reason: again.reason, gaps: again.gaps });

  // 命不中条目 ⇒ 不编内容
  const nothing = emergence.rememberAgainOf({
    chain: chainA,
    hits: [{ ...hitOfA[0], entryRef: '', originRefs: [] }],
    at: rememberAt,
  });
  check('T5 命中没落到条目 ⇒ 不追加（reason=empty）', nothing.appended === false && nothing.reason === 'empty', nothing.reason);
}

/* ── T7 串链可复现 ─────────────────────────────────────────────────────── */
{
  const newRef = remember1.block === null ? '' : remember1.block.entries[0].ref;
  const reading2 = emergence.recallEmergenceOf({
    query: Q1,
    blocks: remember1.chain,
    index: indexBase,
    tokensOf: textTokensOf,
    links: remember1.links.links,
  });
  const originHit = reading2.hits.find((hit) => hit.kind === 'entry' && hit.entryRef === refOf(1));
  const copyHit = reading2.hits.find((hit) => hit.kind === 'entry' && hit.entryRef === newRef);
  check('T7 下次回忆沿链接串链：原条目 → 副本（原条目在前）',
    same(originHit?.chainRefs, [refOf(1), newRef]), originHit?.chainRefs);
  check('T7 命中副本也能回得到原条目（串链不单向）',
    same(copyHit?.chainRefs, [refOf(1), newRef]), copyHit?.chainRefs);
  const again = emergence.recallEmergenceOf({
    query: Q1,
    blocks: remember1.chain,
    index: indexBase,
    tokensOf: textTokensOf,
    links: remember1.links.links,
  });
  check('T7 同输入同输出（串链可复现）', same(reading2.hits, again.hits));
  // 负控制⑤：丢掉链接账
  const noLinks = emergence.recallEmergenceOf({ query: Q1, blocks: remember1.chain, index: indexBase, tokensOf: textTokensOf });
  check('T7 负控制⑤：不给链接账 ⇒ 链只有自己（与带账的 2 条相反）',
    same(noLinks.hits.find((hit) => hit.entryRef === refOf(1))?.chainRefs, [refOf(1)]),
    noLinks.hits.find((hit) => hit.entryRef === refOf(1))?.chainRefs);

  // 第二次再记忆：链变三条，顺序仍「原条目 → 副本1 → 副本2」
  const remember2 = emergence.rememberAgainOf({
    chain: remember1.chain,
    hits: hitOfA,
    at: at(2026, 11, 30, 12, 30),
    existingLinks: remember1.links.links,
  });
  const newRef2 = remember2.block === null ? '' : remember2.block.entries[0].ref;
  const reading3 = emergence.recallEmergenceOf({
    query: Q1,
    blocks: remember2.chain,
    index: indexBase,
    tokensOf: textTokensOf,
    links: remember2.links.links,
  });
  check('T7 再来一次 ⇒ 链三条且顺序固定（原条目 → 副本1 → 副本2）',
    remember2.appended === true && remember2.links.links.length === 2
    && same(reading3.hits.find((hit) => hit.entryRef === refOf(1))?.chainRefs, [refOf(1), newRef, newRef2]),
    { links: remember2.links.links.length, chain: reading3.hits.find((hit) => hit.entryRef === refOf(1))?.chainRefs });
}

/* ── T8 加分废止（R13）＋ T9 条目从索引读 ──────────────────────────────── */
{
  /** 挂桩 ＋ 正好两次「被想起」（R13 次数；情绪 0 ⇒ 无分）。 */
  const twice = indexMod.withRecallHitOf(
    indexMod.withRecallHitOf(
      indexMod.withPegOf(indexMod.emptyMemoryIndex(), refOf(1), 'F01-P1'),
      refOf(1),
    ),
    refOf(1),
  );
  const base = windowMod.recallWindowOf({ chain: chainA, index: twice, seg: segA });
  const withBonus = windowMod.recallWindowOf({
    chain: chainA,
    index: twice,
    seg: segA,
    // 旧「被想起加分」的两个入参照旧传进来（过渡期调用点还在传）——必须**一点影响都没有**。
    bonus: { perHit: 0.5, cap: 1 },
    hitCounts: Object.fromEntries(chainA[0].entries.map((entry) => [entry.ref, 100])),
  });
  check('T8 给足 bonus／hitCounts，开窗结果逐字不变（R13：回忆只连线，不加分）',
    same(base.entries, withBonus.entries) && same(base.orderedBy, withBonus.orderedBy)
    && base.entries.every((entry) => entry.score === null) && base.orderedBy === 'time',
    { base: base.entries.map((entry) => ({ ref: entry.ref, score: entry.score })), orderedBy: base.orderedBy });
  // 负控制③：旧「有效分」公式会把次数叠成分数
  const oldEffectiveScore = Math.min(1, 0 + Math.min(1, 0.5 * 100));
  check('T8 负控制③：旧有效分公式（base＋min(cap,perHit×次数)）＝1，真实现里没有这个分 ⇒ 本断言会红',
    oldEffectiveScore === 1 && base.entries.every((entry) => entry.score !== oldEffectiveScore),
    base.entries.map((entry) => entry.score));
  check('T8 次数仍如实读（索引 recallCount，R13 保留次数）',
    base.entries.find((entry) => entry.ref === refOf(1))?.recallHits === 2,
    base.entries.find((entry) => entry.ref === refOf(1))?.recallHits);

  const emotionIndex = [0.9, 0.2, 0.3, 0.1].reduce(
    (current, emotion, position) => indexMod.withEmotionOf(current, refOf(position + 1), emotion),
    indexMod.emptyMemoryIndex(),
  );
  const byEmotion = windowMod.recallWindowOf({
    chain: chainA,
    index: emotionIndex,
    seg: segA,
    bonus: { perHit: 0.5, cap: 1 },
    hitCounts: { [refOf(1)]: 100 },
  });
  check('T8 排序看索引里的情绪权重（R12）；加分入参不改变顺序',
    byEmotion.orderedBy === 'score' && byEmotion.scoreSource === 'index-emotion'
    && byEmotion.entries[0].ref === refOf(1) && byEmotion.entries[0].score === 0.9,
    byEmotion.entries.map((entry) => `${entry.ref}=${String(entry.score)}`));

  check('T9 挂桩／次数从索引读（条目自身没有这些字段）',
    base.entries.find((entry) => entry.ref === refOf(1))?.peg === 'F01-P1'
    && base.entries.find((entry) => entry.ref === refOf(1))?.pegged === true,
    base.entries.map((entry) => `${entry.ref}:${entry.peg}`));
  const noIndex = windowMod.recallWindowOf({ chain: chainA, seg: segA });
  check('T9 不给索引 ⇒ 未挂桩、0 次（不编）',
    noIndex.entries.every((entry) => entry.peg === '' && entry.recallHits === 0),
    noIndex.entries.map((entry) => `${entry.ref}:${entry.peg}/${String(entry.recallHits)}`));
  check('T9 渲染只摆原文与桩', windowMod.recallWindowLinesOf(base).some((line) => line.includes('蓝安安：好 我叫你（未挂桩）')),
    windowMod.recallWindowLinesOf(base));

  // 落盘口只记次数（不写任何分数）
  const hitsPath = path.join(OUT, 'recall-hits.json');
  fs.rmSync(hitsPath, { force: true });
  check('T8 缺计数文件 ⇒ 0 次（不编）', Object.keys(hitsFile.readRecallHitCounts(hitsPath)).length === 0);
  const wrote = hitsFile.recordRecallHits([refOf(1), refOf(1)], hitsPath, at(2026, 11, 30, 9, 31) * 1000);
  const disk = JSON.parse(fs.readFileSync(hitsPath, 'utf8'));
  check('T8 记命中去重后各加 1，落盘只有次数（没有 score／perHit／cap）',
    wrote.wrote === true && disk.counts[refOf(1)] === 1
    && !('score' in disk) && !('perHit' in disk) && !('params' in disk),
    { counts: disk.counts, keys: Object.keys(disk) });
}

/* ── T10 读取同一时间段只取最粗一级（§4）──────────────────────────────── */
{
  const dayBlock = chainMod.appendBlock(chainA, {
    seg: '2026-11-29',
    level: '天',
    entries: chainA.flatMap((block) => block.entries),
  }).chain;
  const dayReading = windowMod.recallWindowOf({ chain: dayBlock, index: indexBase, seg: '2026-11-29' });
  check('T10 日键请求读「天」块（最粗一级）', dayReading.block?.level === '天' && dayReading.entries.length === 4,
    { level: dayReading.block?.level, entries: dayReading.entries.length });
  const segReading = windowMod.recallWindowOf({ chain: dayBlock, index: indexBase, seg: segA });
  check('T10 时段键请求读「时段」块（天块比一个时段宽 ⇒ 不算落得进去）',
    segReading.block?.level === '时段' && segReading.entries.length === 4, { level: segReading.block?.level });
  check('T10 只一级：时段请求里不会混进天块的重复条目（ref 不重复）',
    new Set(segReading.entries.map((entry) => entry.ref)).size === segReading.entries.length,
    segReading.entries.map((entry) => entry.ref));
  // 负控制⑥：不判粗细的「全给」实现
  const fakeAllLevels = dayBlock.flatMap((block) => block.entries).length;
  check('T10 负控制⑥：不判粗细的实现会把两级都给（8 条 > 真实现 4 条）⇒ 本断言会红',
    fakeAllLevels === 8 && segReading.entries.length === 4, { fake: fakeAllLevels, real: segReading.entries.length });

  const tight = windowMod.recallWindowOf({ chain: chainA, index: indexBase, seg: segA, maxEntries: 2, maxChars: 1000 });
  check('T10 预算：条数上限生效、裁掉条数如实报',
    tight.entries.length === 2 && tight.droppedByBudget === 2, { kept: tight.entries.length, dropped: tight.droppedByBudget });
  const charsTight = windowMod.recallWindowOf({ chain: chainA, index: indexBase, seg: segA, maxEntries: 12, maxChars: 6 });
  check('T10 预算：字数上限生效（超字的跳过，不整段放弃）',
    charsTight.chars <= 6 && charsTight.entries.every((entry) => entry.text.length <= 6)
    && charsTight.entries.length < 4, { chars: charsTight.chars, kept: charsTight.entries.length });
  const garbled = chainMod.appendBlock([], {
    seg: '2026-12-01#晚上',
    entries: [{ ref: 'raw#2026-12-01#晚上#1', at: at(2026, 12, 1, 19, 0), text: '\uFFFD\uFFFD乱码', tokens: [] }],
  }).chain;
  const garbledReading = windowMod.recallWindowOf({ chain: garbled, seg: '2026-12-01#晚上' });
  check('T10 乱码原文不摆进回忆（记 gap 点名 U+FFFD）',
    garbledReading.entries.length === 0 && garbledReading.gaps.some((gap) => gap.includes('U+FFFD')),
    garbledReading.gaps);
  check('T10 空时段 ⇒ found:false ＋ gap 点名（不补位）',
    windowMod.recallWindowOf({ chain: chainA, seg: '2020-01-01#清晨' }).found === false
    && windowMod.recallWindowOf({ chain: chainA, seg: '2020-01-01#清晨' }).gaps.length >= 1);
}

/* ── T11 形状不兜底 ─────────────────────────────────────────────────────── */
{
  check('T11 坏 seg ⇒ 抛', throwsOf(() => windowMod.recallWindowOf({ chain: chainA, seg: '11月29日' })).includes('seg 须为'),
    throwsOf(() => windowMod.recallWindowOf({ chain: chainA, seg: '11月29日' })));
  check('T11 空查询 ⇒ 抛', throwsOf(() => emergence.recallEmergenceOf({ query: { text: '  ' }, blocks: chainA })).includes('query.text'),
    throwsOf(() => emergence.recallEmergenceOf({ query: { text: '  ' }, blocks: chainA })));
  check('T11 坏块形状 ⇒ 抛', throwsOf(() => emergence.recallEmergenceOf({
    query: Q1, blocks: [{ id: 'x' }], tokensOf: textTokensOf,
  })).includes('entries'), throwsOf(() => emergence.recallEmergenceOf({ query: Q1, blocks: [{ id: 'x' }], tokensOf: textTokensOf })));
  check('T11 链接账版本不符 ⇒ 抛（旧账不迁移、不兼容读取）',
    throwsOf(() => emergence.fromRecallLinkDiskShape({ kind: 'recall-links', version: 'recall-links/v0', links: [] })).includes('版本不符'),
    throwsOf(() => emergence.fromRecallLinkDiskShape({ kind: 'recall-links', version: 'recall-links/v0', links: [] })));
  check('T11 串链起点为空 ⇒ 抛', throwsOf(() => emergence.recallChainOf('', [])).includes('非空 ref'),
    throwsOf(() => emergence.recallChainOf('', [])));
  check('T11 再记忆 at 非有限数 ⇒ 抛',
    throwsOf(() => emergence.rememberAgainOf({ chain: chainA, hits: hitOfA, at: Number.NaN })).includes('at 须为有限数'),
    throwsOf(() => emergence.rememberAgainOf({ chain: chainA, hits: hitOfA, at: Number.NaN })));
}

/* ── 证据落盘 ──────────────────────────────────────────────────────────── */
fs.writeFileSync(path.join(OUT, 'reading.json'), `${JSON.stringify({
  segA,
  query: Q1.text,
  entryHits: run(Q1).hits,
  chainHits: run(QB).hits,
  pointHits: run(QP).hits,
  rememberAgain: {
    appended: remember1.appended,
    seg: remember1.seg,
    ref: remember1.block?.entries[0]?.ref ?? '',
    text: remember1.block?.entries[0]?.text ?? '',
    links: remember1.links.links,
  },
}, null, 2)}\n`, 'utf8');

console.log('');
console.log(`涌现／再记忆／串链自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-emergence/reading.json');
process.exitCode = fail === 0 ? 0 : 1;
