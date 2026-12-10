#!/usr/bin/env node
/**
 * app/scripts/h102-two-tier-check.mjs —— **H102 两层词库与显著性档**判据件
 * （单进程；末行 `H102-TWO-TIER PASS`／`FAIL`）
 *
 * 依据：派发简报的本轮所有者裁定（`team/**` 未载 ⇒ 文档未载，见报告「依据」节）＋
 * `team/spec-token-groups.md`（合并判据，H100 已落）。
 *
 * ## 被判件（只读；不写 app/dist／app/runtime／app/data）
 * - `app/src/core/memory/token-significance.ts`（四档枚举＋`assertTier`＋序）
 * - `app/src/core/memory/token-two-tier.ts`（`base`／`personal{merged,assigned}`＋关键帧库＋档位解析）
 * - `app/src/core/memory/token-lexicon.ts`（H100 合并判据，**引用不改**）
 *
 * ## 判据（任一红 ⇒ exit 1）
 * - **① 两类各自可查、不串**：同一夹具下 `mergedOf('开心但是')` 有记录、`assignedOf('雪')` 有记录；
 *   `mergedOf('雪')===undefined`、`assignedOf('开心但是')===undefined`；两套断言各认自己的字段集。
 * - **② 「丢下」不入关键帧库**：打印 `丢下 ∈ keyframe = false` 与剔除原因串
 *   （`无名词/形容词来源证据` ＋ 本轮裁定「动词靠语境不入」，**不声称机器判定了词性**）。
 * - **③ 「雪」被赋义 ⇒ 档位最高**：夹具赋义记录 ⇒ `tierOf('雪')==='assigned'`、`tierRank('assigned')===3`（序，非分值）。
 * - **④ 显著性字段是枚举不是数**：`assertTier(0.5)`／`assertTier(3)` 抛并点名；全库档位逐条 ∈ 四字符串；
 *   另打印负证据：两件里「给 tier 赋数字」的非注释行数（期望 0）。
 * - **⑤ 门禁**：tsc／layers／H100 回归由收尾命令分别跑（本件不代跑构建，避免 `app/dist` 共享写）。
 *
 * ## 负控制（每次运行都跑；任一不「真红」⇒ 本件自身失效）
 * - **NC1** 把 `TokenMergeRecord` 喂给 `assertAssignedRecords` ⇒ 必须抛且点名该词形。
 * - **NC2** 反向：赋义记录喂给 `assertMergedRecords` ⇒ 必须抛且点名该词形。
 * - **NC3** 把动词类来源塞进候选 ⇒ 必须 `excludedBy='verb-class'`；把该分支关掉后必须**不再是** `verb-class`
 *   （证明这条留痕来自动词过滤，不是恒绿）。
 * - **NC4** 撤掉「雪」的赋义记录 ⇒ `tierOf('雪')!=='assigned'`（证明③不是恒绿）。
 * - **NC5** 构造 `{form:'雪', tier:0.5}` ⇒ `makeSalienceTable` 必须抛并点名词形。
 *
 * ## 夹具纪律
 * 本件的 `mergeRatio: 1`、`minCount: 1`、语料与候选词表**都是判据输入，不是产品数值**：
 * 产品侧共现比阈值与词频下限的量化口径规格未给 ⇒ 仓内两件**无默认值**、缺了就抛。
 *
 * ## 为什么不 import `app/dist`
 * 同仓惯例（`h100-token-check.mjs`）：用 TypeScript 编译器 API 在**内存里**转译被检源到
 * `_tmp/h102/build/**` 再 import。只写 `_tmp/h102/**`。
 * 用法：`node app/scripts/h102-two-tier-check.mjs`（cwd 任意）；退出码 0＝全绿，1＝任一条红。
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = join(ROOT, 'app');
const SRC = join(APP, 'src');
const TMP = join(ROOT, '_tmp', 'h102');
const LEXICON_SRC = 'core/memory/token-lexicon.ts';
const SIGNIFICANCE_SRC = 'core/memory/token-significance.ts';
const TWO_TIER_SRC = 'core/memory/token-two-tier.ts';
const SOURCES = [LEXICON_SRC, SIGNIFICANCE_SRC, TWO_TIER_SRC];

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
    sig: await import(pathToFileURL(join(dir, 'core', 'memory', 'token-significance.js')).href),
    two: await import(pathToFileURL(join(dir, 'core', 'memory', 'token-two-tier.js')).href),
    dir,
  };
}

/** 补丁：源码里找不到 needle ⇒ 负控制无效（抛，不静默放过）。 */
const patch = (relative, needle, replacement) => {
  const text = readFileSync(join(SRC, relative), 'utf8');
  if (!text.includes(needle)) throw new Error(`负控制补丁未命中：${relative} 里找不到「${needle}」`);
  return { [relative]: text.split(needle).join(replacement) };
};

const base = await buildVariant();
const { lex, sig, two } = base;

/* ── 夹具词表（全部来自仓内既有件，逐字照抄；不改被引件） ─────────────────── */
const wordClass = JSON.parse(readFileSync(join(APP, 'data', 'word-class.json'), 'utf8'));
const functionWords = wordClass.classes.function.words;
/**
 * 人称代词（8 个）：出处＝`app/data/word-class.json` `classes.function.source`「去代词：我／你／他／她／它／们」
 * 与 `app/src/core/subconscious/point.ts:309-311` 明列的 8 个（我／你／他／她／我们／你们／他们／她们）。
 * **判据输入，不是产品词表**：产品侧代词来源未单独立表（见报告未决）。
 */
const pronouns = ['我', '你', '他', '她', '我们', '你们', '他们', '她们'];
const classSource = {
  nounOrAdjective: [...wordClass.classes.entity.words, ...wordClass.classes.state.words]
    .filter((word) => !pronouns.includes(word) && !functionWords.includes(word)),
  verb: [...wordClass.classes.event.words],
  pronoun: pronouns,
  functionWord: [...functionWords],
};
console.log(
  `FIXTURE 词类来源（调用方给）＝entity(${wordClass.classes.entity.words.length})+state(${wordClass.classes.state.words.length})`
    + ` 减代词(${pronouns.length})减虚词 ⇒ nounOrAdjective=${classSource.nounOrAdjective.length}；`
    + `verb=${classSource.verb.length}；pronoun=${classSource.pronoun.length}；functionWord=${classSource.functionWord.length}`,
);

/* ── 合并类夹具：复用 H100 growTokenLexicon（不重写判据） ──────────────────── */
const SEED_FORMS = ['开心', '但是', '雪', '丢下', '妈妈', '冷'];
const seed = lex.makeTokenLexicon(SEED_FORMS);
const PROBE = ['开心', '但是'];
const grown = lex.growTokenLexicon({
  lexicon: seed,
  sequences: Array.from({ length: 6 }, () => PROBE),
  mergeRatio: 1, // 判据输入（产品无默认值）
});
const ASSIGNED = [{ form: '雪', evidenceIds: ['cog-fixture-雪-孤独'] }]; // 夹具赋义记录（非产品值）
const twoTier = two.makeTwoTierLexicon({
  base: seed,
  personal: { merged: grown.merged, assigned: ASSIGNED },
});
const sources = {
  lexicon: twoTier,
  keyframe: two.buildKeyframeLexicon({
    words: [...SEED_FORMS, '我们', '的', '走'],
    corpus: ['妈妈今天很冷', '雪落在开心之后', '她丢下了我们', '外面很冷'],
    classSource,
    minCount: 1, // 判据输入（产品无默认值）
  }),
  functionWords,
};

/* ── ① 两类各自可查、不串 ────────────────────────────────────────────────── */
const mergedHit = two.mergedOf(twoTier, '开心但是');
const assignedHit = two.assignedOf(twoTier, '雪');
let nc1Message = null;
try {
  two.assertAssignedRecords(grown.merged);
} catch (error) {
  nc1Message = String(error.message);
}
let nc2Message = null;
try {
  two.assertMergedRecords(ASSIGNED);
} catch (error) {
  nc2Message = String(error.message);
}
check(
  '① 合并词元与赋义词元各自可查、不串',
  mergedHit !== undefined
    && assignedHit !== undefined
    && two.mergedOf(twoTier, '雪') === undefined
    && two.assignedOf(twoTier, '开心但是') === undefined
    && nc1Message !== null
    && nc2Message !== null,
  `merged(${twoTier.personal.merged.length})=${JSON.stringify(mergedHit?.form)}`
    + ` assigned(${twoTier.personal.assigned.length})=${JSON.stringify(assignedHit?.form)}`
    + ` mergedOf('雪')=${String(two.mergedOf(twoTier, '雪'))}`
    + ` assignedOf('开心但是')=${String(two.assignedOf(twoTier, '开心但是'))}`
    + ` 断言分开：merge 记录喂 assigned ⇒ 抛=${nc1Message !== null}；assigned 记录喂 merged ⇒ 抛=${nc2Message !== null}`,
);
nc('NC1 合并记录喂给 assertAssignedRecords ⇒ 抛并点名', nc1Message !== null && nc1Message.includes('开心但是'),
  `抛=${nc1Message !== null} 点名「开心但是」=${nc1Message?.includes('开心但是')} 原文=${(nc1Message ?? '').slice(0, 80)}…`);
nc('NC2 赋义记录喂给 assertMergedRecords ⇒ 抛并点名', nc2Message !== null && nc2Message.includes('雪'),
  `抛=${nc2Message !== null} 点名「雪」=${nc2Message?.includes('雪')} 原文=${(nc2Message ?? '').slice(0, 80)}…`);

/* ── ②「丢下」不入关键帧库（附剔除原因串） ────────────────────────────────── */
const diuXiaEntry = two.keyframeEntryOf(sources.keyframe, '丢下');
const diuXiaExclusion = two.keyframeExclusionOf(sources.keyframe, '丢下');
const keyframeForms = sources.keyframe.entries.map((entry) => entry.form);
check(
  '②「丢下」不入关键帧库（给剔除原因读数）',
  diuXiaEntry === undefined && diuXiaExclusion !== undefined,
  `丢下 ∈ keyframe = ${diuXiaEntry !== undefined}；`
    + `剔除原因=${JSON.stringify(diuXiaExclusion?.excludedBy)}「${diuXiaExclusion?.detail ?? ''}」＋`
    + ` 本轮裁定（文档口径，非机器判定）：动词靠语境不入；`
    + `关键帧库条数=${sources.keyframe.entries.length}（${JSON.stringify(keyframeForms)}）`
    + ` 档位=${JSON.stringify([...new Set(sources.keyframe.entries.map((entry) => entry.tier))])}`,
);

/* ── ③「雪」被赋义 ⇒ 档位最高 ────────────────────────────────────────────── */
const tierOfSnow = two.tierOf(sources, '雪');
const assignedRank = sig.tierRank('assigned');
check(
  '③「雪」若被赋义 ⇒ 档位最高（assigned）',
  tierOfSnow === 'assigned' && assignedRank === 3,
  `tierOf('雪')=${JSON.stringify(tierOfSnow)}；tierRank('assigned')=${assignedRank}（序，不是分值）；`
    + `ordinal=${JSON.stringify(sig.SALIENCE_TIER_ORDER)}`,
);
const noAssignSources = {
  lexicon: two.makeTwoTierLexicon({ base: seed, personal: { merged: grown.merged, assigned: [] } }),
  keyframe: sources.keyframe,
  functionWords,
};
nc('NC4 撤掉「雪」的赋义记录 ⇒ 档位不再是最高的赋义档',
  two.tierOf(noAssignSources, '雪') !== 'assigned',
  `撤记录后 tierOf('雪')=${JSON.stringify(two.tierOf(noAssignSources, '雪'))}（证明③不是恒绿）`);

/* ── ④ 显著性字段是枚举不是数 ────────────────────────────────────────────── */
const thrown = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return String(error.message);
  }
};
const throw05 = thrown(() => sig.assertTier(0.5));
const throw3 = thrown(() => sig.assertTier(3));
const table = two.salienceTableOf(sources);
const tiersInTable = [...new Set(table.records.map((record) => record.tier))];
const allEnum = tiersInTable.every((tier) => sig.SALIENCE_TIERS.includes(tier));
const numericTierLines = [];
for (const relative of [SIGNIFICANCE_SRC, TWO_TIER_SRC]) {
  const lines = readFileSync(join(SRC, relative), 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('//')) return;
    const code = line.replace(/\/\/.*$/, '');
    if (/\btier\b\s*[:=]\s*[-+]?[0-9]/.test(code)) numericTierLines.push(`${relative}:${index + 1}`);
  });
}
check(
  '④ 显著性字段是枚举不是数（数值即抛）',
  throw05 !== null && throw3 !== null && allEnum && numericTierLines.length === 0,
  `assertTier(0.5) 抛=${throw05 !== null}；assertTier(3) 抛=${throw3 !== null}；`
    + `全库档位=${JSON.stringify(tiersInTable)} 全在四枚举内=${allEnum}（${table.records.length} 条）；`
    + `「给 tier 赋数字」的非注释行=${numericTierLines.length}${numericTierLines.length ? JSON.stringify(numericTierLines) : ''}`,
);
const throwSnow05 = thrown(() => sig.makeSalienceTable([{ form: '雪', tier: 0.5 }]));
nc('NC5 构造 {form:\'雪\', tier:0.5} ⇒ 抛并点名', throwSnow05 !== null && throwSnow05.includes('雪'),
  `抛=${throwSnow05 !== null} 点名「雪」=${throwSnow05?.includes('雪')} 原文=${(throwSnow05 ?? '').slice(0, 80)}…`);

/* ── 负控制：动词分支必须真在起作用（NC3） ────────────────────────────────── */
const verbBranch = '    if (verb.has(word)) {';
const noVerb = await buildVariant(patch(TWO_TIER_SRC, verbBranch, '    if (false) {'));
const noVerbKeyframe = noVerb.two.buildKeyframeLexicon({
  words: [...SEED_FORMS, '我们', '的', '走'],
  corpus: ['妈妈今天很冷', '雪落在开心之后', '她丢下了我们', '外面很冷'],
  classSource,
  minCount: 1,
});
const verbExclusion = two.keyframeExclusionOf(sources.keyframe, '走');
const noVerbExclusion = noVerb.two.keyframeExclusionOf(noVerbKeyframe, '走');
nc(
  'NC3 动词类来源 ⇒ 必须按 verb-class 剔除（关掉该分支后不再是 verb-class）',
  verbExclusion?.excludedBy === 'verb-class'
    && noVerbExclusion !== undefined
    && noVerbExclusion.excludedBy !== 'verb-class',
  `「走」原剔除原因=${JSON.stringify(verbExclusion?.excludedBy)}；`
    + `关掉动词分支后=${JSON.stringify(noVerbExclusion?.excludedBy)}（真值：verb-class 这条留痕来自动词过滤）`,
);

/* ── 收口 ───────────────────────────────────────────────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H102 判据=${results.length} 通过=${results.length - failed.length} 红=${failed.length}`);
if (failed.length > 0) for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H102-TWO-TIER PASS' : 'H102-TWO-TIER FAIL');
process.exit(failed.length === 0 ? 0 : 1);
