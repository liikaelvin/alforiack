#!/usr/bin/env node
/**
 * app/scripts/h100-token-check.mjs —— **H100 词元库**判据件（单进程；末行 `H100-TOKEN PASS`／`FAIL`）
 *
 * 依据：`team/spec-token-groups.md`（所有者定稿）。被检件两件：
 * `app/src/core/memory/token-lexicon.ts`（自增长＋显著性位）与 `app/src/core/subconscious/sense-group.ts`（词元库优先）。
 *
 * ## 判据（任一红 ⇒ exit 1）
 * - **A2 自增长与覆盖**：高频共现语料（`开心` 后面总是 `但是`）⇒ 合并出 `开心但是`，原两词元**退场**
 *   （`retired`），词条数**下降 1**；同一串输入的**词元切分前后对比**逐项打印（前＝`开心`,`但是`；后＝`开心但是`）。
 * - **A3 判据是比例不是次数**：`开心` 出现 100 次、`但是` 只跟 3 次（共现比 0.03）⇒ **不合并**（负控制证明不是看次数）。
 * - **A4 显著性只许 null**：全库 `salience` 逐条 `null`；构造一个 `salience=0.5` 的条目 ⇒ `assertTokenLexicon`
 *   **必须抛并点名词形**（防占位数混入；显著性数值来源未定）。
 * - **B2 冲突样例词库胜出**：同一句，旧词库切在「开心｜但是」之间；词表长成后该处落在新词条**内部** ⇒
 *   不再切在那里（改走词元边界），且 `flags` 里查得到被丢弃的规则候选。
 * - **B1 词元边界优先（规则让路）**：夹具词表给两个长词 ⇒ 旧件按规则 6 切在「的」后，新件切在**词元边界**，
 *   `flags` 里有 `rule-defer`（规则让路留痕）。
 * - **C2 不重切**：历史意群入 `Store`（真实 `model.ts`）后让词表增长，历史指纹**逐字不变**；
 *   互锁：同一句用新词库**重切会变**（证明指纹真能抓到重切，也证明新词条确实生效）。
 * - **A5 纯函数**：同一输入跑两遍逐字相同。
 *
 * ## 负控制（每次运行都跑；任一不「真红」⇒ 本件自身失效）
 * - **NC1** 把合并判据改成**永不合并** ⇒ A2 的断言必须变假。
 * - **NC2** 把合并判据改成**不看比例** ⇒ A3 的断言必须变假（证明 A3 不是恒绿）。
 * - **NC3** 把词元证据层关掉（`if (evidence.length > 0)` → `if (false)`）⇒ B1 的断言必须变假。
 * - **NC4** 把「重切历史」显式插进去 ⇒ 历史指纹必须**变**（证明 C2 的指纹不是恒同）。
 *
 * ## 夹具纪律
 * 判据件里的阈值（`mergeRatio: 1`／`0.9`）、语料与夹具词表**都是判据输入，不是产品数值**：
 * 产品侧「共现比接近 1」的量化口径规格未给 ⇒ `growTokenLexicon` **无默认值**、缺了就抛。
 *
 * ## 为什么不 import `app/dist`
 * 同仓惯例（`h78-cognition-check.mjs`）：用 TypeScript 编译器 API 在**内存里**转译被检源到 `_tmp/h100/build/**`，
 * 再从那里 import。只写 `_tmp/h100/**`；不写 `app/dist`／`app/runtime`／`app/data`，不改被检件。
 * 用法：`node app/scripts/h100-token-check.mjs`（cwd 任意；路径由脚本自身位置推出）
 * 退出码：0＝全绿；1＝任一条红或任一负控制无效。
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = join(ROOT, 'app');
const SRC = join(APP, 'src');
const TMP = join(ROOT, '_tmp', 'h100');
const LEXICON_SRC = 'core/memory/token-lexicon.ts';
const SENSE_SRC = 'core/subconscious/sense-group.ts';
const SOURCES = [LEXICON_SRC, SENSE_SRC, 'core/subconscious/model.ts', 'core/memory/consolidation-level.ts'];

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};
const nc = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name}（负控制）—— ${reading}`);
};

/* ── 转译到 _tmp（变体各一棵独立树；被检源只读） ───────────────────────────── */
const render = (relative, overrides = {}) => {
  const text = overrides[relative] ?? readFileSync(join(SRC, relative), 'utf8');
  return ts.transpileModule(text, {
    fileName: join(SRC, relative),
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
};

let variantSeq = 0;
async function buildVariant(overrides = {}) {
  const dir = join(TMP, 'build', `v${variantSeq++}`);
  rmSync(dir, { recursive: true, force: true });
  for (const relative of SOURCES) {
    const target = join(dir, relative.replace(/\.ts$/, '.js'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, render(relative, overrides), 'utf8');
  }
  return {
    lex: await import(pathToFileURL(join(dir, 'core', 'memory', 'token-lexicon.js')).href),
    sense: await import(pathToFileURL(join(dir, 'core', 'subconscious', 'sense-group.js')).href),
    model: await import(pathToFileURL(join(dir, 'core', 'subconscious', 'model.js')).href),
  };
}

const base = await buildVariant();
const { lex, sense, model } = base;

/** 补丁：源码里找不到 needle ⇒ 负控制无效（抛，不静默放过）。 */
const patch = (relative, needle, replacement) => {
  const text = readFileSync(join(SRC, relative), 'utf8');
  if (!text.includes(needle)) throw new Error(`负控制补丁未命中：${relative} 里找不到「${needle}」`);
  return { [relative]: text.split(needle).join(replacement) };
};

/* ── 通用词表（切分件的内置通用表 ∪ 仓内既有两件，逐字照抄；只读，不改） ──────── */
const synonyms = JSON.parse(readFileSync(join(APP, 'data', 'synonyms.json'), 'utf8'));
const wordClass = JSON.parse(readFileSync(join(APP, 'data', 'word-class.json'), 'utf8'));
const seedForms = [
  ...sense.SENSE_GROUP_WORDS.builtinWords,
  ...synonyms.groups.filter((group) => group.lang === 'zh').flatMap((group) => group.roots),
  ...['state', 'event', 'entity'].flatMap((cls) => wordClass.classes[cls].words),
];
const seed = lex.makeTokenLexicon(seedForms);
console.log(
  `SEED 通用词表＝sense-group.builtinWords(${sense.SENSE_GROUP_WORDS.builtinWords.length})`
    + ` ∪ synonyms.json(zh roots) ∪ word-class.json(state/event/entity) ⇒ 去重后 ${seed.entries.length} 条（原文 ${seedForms.length} 条）`,
);

/* ── 取词序列（切法由切分件给：segmentWords 是唯一取词口） ───────────────── */
const sequenceOf = (text, forms) => lex.tokenFormsOf(sense.segmentWords(text, forms));
const senseSpansOf = (text, forms) => sense.splitSenseSpans(text, forms);

/* ── A2 自增长＋覆盖＋前后切分对比 ──────────────────────────────────────── */
const PROBE = '她说开心但是我没有回答';
const CO_GROW = Array.from({ length: 6 }, () => PROBE);
const beforeSeq = sequenceOf(PROBE, lex.lexiconForms(seed));
const grown = lex.growTokenLexicon({
  lexicon: seed,
  sequences: CO_GROW.map((text) => sequenceOf(text, lex.lexiconForms(seed))),
  mergeRatio: 1, // 判据输入（产品无默认值）
});
const grownForms = lex.lexiconForms(grown.lexicon);
const afterSeq = sequenceOf(PROBE, grownForms);
const mergedEntry = lex.tokenEntryOf(grown.lexicon, '开心但是');
check(
  'A2 共现比=1 ⇒ 合并并覆盖原两词元',
  grown.merged.length === 1
    && mergedEntry !== undefined
    && mergedEntry.mergedFrom !== null
    && mergedEntry.mergedFrom.join('+') === '开心+但是'
    && mergedEntry.salience === null
    && grown.retired.map((row) => row.form).sort().join('+') === '但是+开心'
    && grown.lexicon.entries.length === seed.entries.length - 1,
  `合并=${JSON.stringify(grown.merged.map((row) => `${row.mergedFrom.join('+')}→${row.form}(比 ${row.ratio})`))}`
    + ` 退场=${JSON.stringify(grown.retired.map((row) => `${row.form}→${row.mergedInto}`))}`
    + ` 词条数 ${seed.entries.length}→${grown.lexicon.entries.length}`
    + ` 切分对比：前=${JSON.stringify(beforeSeq)} 后=${JSON.stringify(afterSeq)}`
    + ` 意群：前=${JSON.stringify(senseSpansOf(PROBE, lex.lexiconForms(seed)).map((s) => s.text))}`
    + ` 后=${JSON.stringify(senseSpansOf(PROBE, grownForms).map((s) => s.text))}`,
);
const A2_OK = (variant) => {
  const forms = variant.lex.lexiconForms(variant.lex.makeTokenLexicon(seedForms));
  const row = variant.lex.growTokenLexicon({
    lexicon: variant.lex.makeTokenLexicon(seedForms),
    sequences: CO_GROW.map((text) => variant.lex.tokenFormsOf(variant.sense.segmentWords(text, forms))),
    mergeRatio: 1,
  });
  return row.merged.length === 1 && row.merged[0].form === '开心但是';
};

/* ── A3 比例不是次数 ───────────────────────────────────────────────────── */
const CO_ALONE = Array.from({ length: 97 }, () => '她说开心');
const CO_WITH = Array.from({ length: 3 }, () => PROBE);
const a3 = lex.growTokenLexicon({
  lexicon: seed,
  sequences: [...CO_ALONE, ...CO_WITH].map((text) => sequenceOf(text, lex.lexiconForms(seed))),
  mergeRatio: 1, // 判据输入（产品无默认值）
});
const a3Stat = a3.stats.find((row) => row.from === '开心' && row.to === '但是');
check(
  'A3 共现比 3/100 ⇒ 不合并（判据是比例不是次数）',
  a3.merged.length === 0 && a3Stat !== undefined && a3Stat.fromCount === 100 && a3Stat.together === 3 && a3Stat.ratio < 1,
  `合并条数=${a3.merged.length}；开心出现 ${a3Stat?.fromCount} 次、跟「但是」${a3Stat?.together} 次、共现比=${a3Stat?.ratio}`,
);
const A3_OK = (variant, mergeRatio) => {
  const forms = variant.lex.lexiconForms(variant.lex.makeTokenLexicon(seedForms));
  const row = variant.lex.growTokenLexicon({
    lexicon: variant.lex.makeTokenLexicon(seedForms),
    sequences: [...CO_ALONE, ...CO_WITH].map((text) => variant.lex.tokenFormsOf(variant.sense.segmentWords(text, forms))),
    mergeRatio,
  });
  return row.merged.length === 0;
};

/* ── A4 显著性只许 null ────────────────────────────────────────────────── */
const salienceAllNull = grown.lexicon.entries.every((entry) => entry.salience === null);
let a4Threw = null;
try {
  lex.assertTokenLexicon({
    entries: [{ form: '开心但是', size: 4, salience: 0.5, mergedFrom: null }],
  });
} catch (error) {
  a4Threw = String(error.message);
}
check(
  'A4 显著性只许 null（非 null 抛并点名）',
  salienceAllNull && a4Threw !== null && a4Threw.includes('开心但是'),
  `全库 salience=null：${salienceAllNull}；构造 salience=0.5 ⇒ 抛=${a4Threw !== null} 点名=${a4Threw?.includes('开心但是')} 原文=${(a4Threw ?? '').slice(0, 70)}…`,
);

/* ── B2 冲突样例：旧件切在「开心｜但是」之间，新件不切在词内 ─────────────── */
/* 〔H142〕切分口径换代：**一个 token 一个意群**（逐段落刀），故「不再切在新词条内部」用
   `checkWordBoundaries`（任一切点两侧都是完整词）复核；不再靠 `word-cut` 标记计数（逐段落刀后规则不参与裁决，
   该标记在产品路径上没有生产者——见 `app/reports/h142-token-groups.md`「未决」）。判据性质不变：**不切在词内**。 */
const CONFLICT = '我们大家开心但是她真的没有回答';
const oldSpans = senseSpansOf(CONFLICT, lex.lexiconForms(seed));
const conflictSplit = sense.splitSenseGroups({
  text: CONFLICT, sentenceId: 's-h100-conflict', t: 0, f: 0, scopes: [], lexicon: grownForms,
});
const newSpans = conflictSplit.spans;
const insidePos = CONFLICT.indexOf('开心但是') + 2; // 「开心｜但是」之间
const cutsOf = (spans) => spans.slice(0, -1).map((span) => span.end);
const conflictBoundaries = sense.checkWordBoundaries(CONFLICT, newSpans, grownForms);
check(
  'B2 冲突时词库胜出（不切在新词条内部）',
  cutsOf(oldSpans).includes(insidePos)
    && !cutsOf(newSpans).includes(insidePos)
    && conflictBoundaries.ok === true,
  `切点：旧=${JSON.stringify(cutsOf(oldSpans))}（含 ${insidePos}=${cutsOf(oldSpans).includes(insidePos)}）`
    + ` 新=${JSON.stringify(cutsOf(newSpans))}（含 ${insidePos}=${cutsOf(newSpans).includes(insidePos)}）`
    + ` 新意群=${JSON.stringify(newSpans.map((span) => span.text))}`
    + ` 词边界复核 ok=${conflictBoundaries.ok} violations=${conflictBoundaries.violations}`
    + ` 标记=${JSON.stringify(conflictSplit.flags.map((flag) => flag.kind))}`,
);

/* ── B1 词元边界优先（〔H142〕逐段落刀；规则不参与裁决） ────────────────── */
const EVIDENCE_TEXT = '我们大家开心但是她真的没有回答';
const evidenceSplit = sense.splitSenseGroups({
  text: EVIDENCE_TEXT, sentenceId: 's-h100-evidence', t: 0, f: 0, scopes: [], lexicon: lex.lexiconForms(seed),
});
const evidenceSpans = evidenceSplit.spans;
/** 该句的词元边界（`segmentWords` 的段首，去掉块首 0）——H142 的正确切点集。 */
const tokenBoundaryCuts = sense.segmentWords(EVIDENCE_TEXT, lex.lexiconForms(seed))
  .slice(1)
  .map((span) => span.start);
const evidenceTrace = sense.splitSenseGroupsTrace({
  text: EVIDENCE_TEXT, sentenceId: 's-h100-evidence', t: 0, f: 0, scopes: [], lexicon: lex.lexiconForms(seed),
});
check(
  'B1 切点由词元序列产生（规则未参与裁决）',
  cutsOf(evidenceSpans).join(',') === tokenBoundaryCuts.join(',')
    && evidenceTrace.ruleBoundaries === 0
    && evidenceTrace.tokenBoundaries > 0,
  `切点=${JSON.stringify(cutsOf(evidenceSpans))}（词元边界=${JSON.stringify(tokenBoundaryCuts)}）`
    + ` 意群=${JSON.stringify(evidenceSpans.map((span) => span.text))}`
    + ` trace：tokenBoundaries=${evidenceTrace.tokenBoundaries} ruleBoundaries=${evidenceTrace.ruleBoundaries}`
    + ` evidenceCount=${JSON.stringify(evidenceTrace.choices.map((choice) => choice.evidenceCount))}`,
);

/* ── C2 不重切：历史指纹前后同 ＋ 互锁（重切会变） ───────────────────────── */
const fingerprint = (groups) => createHash('sha256')
  .update(groups.map((group) => `${group.sentenceId}@${group.start}:${group.end}:${group.text}`).join('\u0001'))
  .digest('hex');
const OLD_SENTENCE = CONFLICT;
const oldGroups = sense.splitSenseGroups({
  text: OLD_SENTENCE, sentenceId: 's-h100-history', t: 0, f: 0, scopes: [], lexicon: lex.lexiconForms(seed),
}).groups;
let store = model.createStore();
for (const group of oldGroups) store = model.storeAddSenseGroup(store, group);
const historyBefore = fingerprint(model.storeSenseGroupsOf(store, 's-h100-history'));
// 词表增长（同 A2 的语料）＋ 新句入空间（新句用新词库切）
const newSentence = '今天大家开心但是我真的没有回答';
const newGroups = sense.splitSenseGroups({
  text: newSentence, sentenceId: 's-h100-new', t: 1, f: 0, scopes: [], lexicon: grownForms,
}).groups;
for (const group of newGroups) store = model.storeAddSenseGroup(store, group);
const historyAfter = fingerprint(model.storeSenseGroupsOf(store, 's-h100-history'));
const newSentenceUsesMerged = sense.segmentWords(newSentence, grownForms).some((span) => span.known && span.text === '开心但是');
const recutSpans = senseSpansOf(OLD_SENTENCE, grownForms);
const recutDiffers = JSON.stringify(cutsOf(recutSpans)) !== JSON.stringify(cutsOf(oldGroups.map((group) => ({ end: group.end, start: group.start }))));
check(
  'C2 历史细节不重切（指纹同，且新词条确实生效）',
  historyBefore === historyAfter && newSentenceUsesMerged && recutDiffers,
  `历史指纹 前=${historyBefore.slice(0, 16)} 后=${historyAfter.slice(0, 16)} 同=${historyBefore === historyAfter}；`
    + `历史意群=${JSON.stringify(oldGroups.map((group) => group.text))}；`
    + `新句用到「开心但是」=${newSentenceUsesMerged}；新句意群=${JSON.stringify(newGroups.map((group) => group.text))}；`
    + `互锁：同句用新词库重切切点=${JSON.stringify(cutsOf(recutSpans))}（历史切点=${JSON.stringify(oldGroups.slice(0, -1).map((group) => group.end))}）重切会变=${recutDiffers}`,
);
/** NC4 用：把历史换成「重切结果」后重算指纹 ⇒ 必须变。 */
const recutFingerprint = fingerprint(recutSpans.map((span, index) => ({
  sentenceId: 's-h100-history', start: span.start, end: span.end, text: span.text, index,
})));

/* ── A5 纯函数：同输入两遍逐字同 ───────────────────────────────────────── */
const twiceA = JSON.stringify(sense.splitSenseGroups({
  text: CONFLICT, sentenceId: 's-h100-twice', t: 0, f: 0, scopes: [], lexicon: grownForms,
}));
const twiceB = JSON.stringify(sense.splitSenseGroups({
  text: CONFLICT, sentenceId: 's-h100-twice', t: 0, f: 0, scopes: [], lexicon: grownForms,
}));
check('A5 纯函数（同输入两遍逐字同）', twiceA === twiceB, `两次输出等长同文=${twiceA === twiceB} 字节=${twiceA.length}`);

/* ── 负控制 ─────────────────────────────────────────────────────────────── */
const MERGE_GATE = '    if (stat.ratio < mergeRatio) continue;';
const neverMerge = await buildVariant(patch(LEXICON_SRC, MERGE_GATE, '    if (true) continue;'));
nc('NC1 改成永不合并 ⇒ A2 变假', A2_OK(neverMerge) === false, `合并出条数=${(A2_OK(neverMerge) ? '虚假通过' : '0（真红）')}`);

const alwaysMerge = await buildVariant(patch(LEXICON_SRC, MERGE_GATE, '    if (false) continue;'));
nc('NC2 改成不看比例 ⇒ A3 变假', A3_OK(alwaysMerge, 1) === false && A3_OK(base, 1) === true,
  `不看比例时 A3 仍绿=${A3_OK(alwaysMerge, 1)}（真值：A3 的红来自那条比例判据）`);

/* 〔H142〕负控制改成关掉**词元层**（`if (tokenSpans.length > 1)` → `if (false)`）：
   逐段落刀那一支被关掉后，切点回落成规则给的（该句规则切在 8），B1 的「切点＝词元边界」必须变假。
   原来的补丁点是 `if (evidence.length > 0)`（H100 的证据层），该分支现在只在块内不足两段时可及；
   判据性质不变：**关掉词元层 ⇒ B1 必假**。 */
const noTokenLayer = await buildVariant(patch(SENSE_SRC, '  if (tokenSpans.length > 1) {', '  if (false) {'));
const noEvidenceCuts = (() => {
  const split = noTokenLayer.sense.splitSenseGroups({
    text: EVIDENCE_TEXT, sentenceId: 's-h100-nc3', t: 0, f: 0, scopes: [], lexicon: lex.lexiconForms(seed),
  });
  return cutsOf(split.spans);
})();
nc('NC3 关掉词元层 ⇒ B1 变假', noEvidenceCuts.join(',') !== tokenBoundaryCuts.join(','),
  `关掉后切点=${JSON.stringify(noEvidenceCuts)}（真值：B1 的切点集来自词元序列逐段落刀；规则单独会切在 8）`);

nc('NC4 若重切历史 ⇒ 指纹必变', historyAfter !== recutFingerprint,
  `历史指纹=${historyAfter.slice(0, 16)} 重切指纹=${recutFingerprint.slice(0, 16)} 不同=${historyAfter !== recutFingerprint}`);

/* ── 收口 ───────────────────────────────────────────────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H100 判据=${results.length} 通过=${results.length - failed.length} 红=${failed.length}`);
if (failed.length > 0) for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H100-TOKEN PASS' : 'H100-TOKEN FAIL');
process.exit(failed.length === 0 ? 0 : 1);
