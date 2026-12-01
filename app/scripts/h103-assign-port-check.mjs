#!/usr/bin/env node
/**
 * app/scripts/h103-assign-port-check.mjs —— **H103 赋义档「只留接口」判据件**
 * （单进程；末行 `H103-ASSIGN-PORT PASS`／`FAIL`）
 *
 * 依据：`team/spec-token-groups.md:56-89`（§8 四档，`assigned`＝被认知层重新解释过）；
 * `team/spec-cognition-todo.md:3`（认知层未完成设计）、`:20`（意义联系→升层「具体怎么查」未定）。
 *
 * ## 被判件（只读；不写 app/dist／app/runtime／app/data）
 * - `app/src/core/memory/token-assign-port.ts`（**本单新建**：写入通道，空实现）
 * - `app/src/core/memory/token-two-tier.ts`（`assignedOf`／`tierOf`／`makeTwoTierLexicon`，**引用不改**）
 * - `app/src/core/memory/token-significance.ts`（四档枚举，**引用不改**）
 *
 * ## 判据（任一红 ⇒ exit 1）
 * - **A 手动调用能打标并可读回**：`assignMeaning(lex,{form:'雪',evidenceIds:['ext-1']})` ⇒
 *   返回新对象（≠ 入参）＋ `assignedOf(next,'雪')` 有记录 ＋ `tierOf(...,'雪')==='assigned'`；
 *   **入参 `lex` 未被改动**（`personal.assigned` 条数、词形集合、merged 条数都不变）。
 * - **B 不调用时无人写入**：同一夹具**不调用** `assignMeaning` ⇒ `personal.assigned.length===0`，
 *   且对基础库／合并／关键帧／虚词的**每个**探针词 `tierOf` **永不**返 `assigned`。
 * - **C 与合并词撞车即抛**（沿用 H102，不重裁）：`form` 已在 `personal.merged` ⇒ 抛且点名该词形、
 *   串内含 `mem.token_tier_conflict`。
 * - **D 同词形重复赋义即抛**：抛且点名该词形、串内含 `mem.token_assign_duplicate`（不静默覆盖／不并 id）。
 * - **E 证据 id 不合即抛**：`evidenceIds: []` 与 `['ok', 1]` 各自抛并点名词形（沿用 `assertAssignedRecords`）。
 * - **F 现在没有任何东西往里写**（静态）：`app/src/**` 里 `assignMeaning` 的调用行数＝0（本件自身除外）；
 *   本件源码里 `core/cognition|cognition/|readCognition|resolveCurrent|selectCurrent|node:fs` 命中行＝0；
 *   本件**非注释**行里「比喻|象征|隐喻|推导|infer」命中＝0（不猜意义联系）。
 *
 * ## 负控制（每次运行都跑；不「真红」⇒ 本件自身失效）
 * - **NC1** 把「重复赋义」分支关掉（`if (false)`）⇒ 重复赋义**不再**报 `mem.token_assign_duplicate`
 *   （证明 D 的 id 来自本件的守卫，不是 `assertAssignedRecords` 顺带抛出的）。
 * - **NC2** 把写入改成「原样返回入参」（`if (form !== undefined) return lexicon;`）⇒ A 的
 *   「`assignedOf(next,'雪')` 有记录」必须为假（证明 A 不是恒绿）。
 * - **NC3** B 的计数器正控制：调用**一次**后 `personal.assigned.length` 必须变 1
 *   （证明 B 读到的 0 不是计数器坏掉）。
 *
 * ## 夹具纪律
 * `mergeRatio: 1`／`minCount: 1`／语料与词表**都是判据输入，不是产品数值**：产品侧共现比阈值
 * 与词频下限的量化口径规格未给（仓内两件无默认值、缺了就抛）。词类来源逐字取仓内 `app/data/word-class.json`。
 *
 * ## 为什么不 import `app/dist`
 * 同仓惯例（`h100-token-check.mjs`、`h102-two-tier-check.mjs`）：用 TypeScript 编译器 API 在**内存里**
 * 转译被检源到 `_tmp/h103/build/**` 再 import。只写 `_tmp/h103/**`。
 * 用法：`node app/scripts/h103-assign-port-check.mjs`（cwd 任意）；退出码 0＝全绿，1＝任一条红。
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = join(ROOT, 'app');
const SRC = join(APP, 'src');
const TMP = join(ROOT, '_tmp', 'h103');
const LEXICON_SRC = 'core/memory/token-lexicon.ts';
const SIGNIFICANCE_SRC = 'core/memory/token-significance.ts';
const TWO_TIER_SRC = 'core/memory/token-two-tier.ts';
const PORT_SRC = 'core/memory/token-assign-port.ts';
const SOURCES = [LEXICON_SRC, SIGNIFICANCE_SRC, TWO_TIER_SRC, PORT_SRC];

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
  const at = (relative) => pathToFileURL(join(dir, relative.replace(/\.ts$/, '.js'))).href;
  return {
    lex: await import(at(LEXICON_SRC)),
    sig: await import(at(SIGNIFICANCE_SRC)),
    two: await import(at(TWO_TIER_SRC)),
    port: await import(at(PORT_SRC)),
  };
}

/** 补丁：源码里找不到 needle ⇒ 负控制无效（抛，不静默放过）。 */
const patch = (relative, needle, replacement) => {
  const text = readFileSync(join(SRC, relative), 'utf8');
  if (!text.includes(needle)) throw new Error(`负控制补丁未命中：${relative} 里找不到「${needle}」`);
  return { [relative]: text.split(needle).join(replacement) };
};

const base = await buildVariant();
const { lex, two, port } = base;

/* ── 夹具（全部来自仓内既有件，逐字照抄；不改被引件） ─────────────────────── */
const wordClass = JSON.parse(readFileSync(join(APP, 'data', 'word-class.json'), 'utf8'));
const functionWords = wordClass.classes.function.words;
/** 人称代词（8 个）：出处同 `h102-two-tier-check.mjs:104-109`（判据输入，不是产品词表）。 */
const pronouns = ['我', '你', '他', '她', '我们', '你们', '他们', '她们'];
const classSource = {
  nounOrAdjective: [...wordClass.classes.entity.words, ...wordClass.classes.state.words]
    .filter((word) => !pronouns.includes(word) && !functionWords.includes(word)),
  verb: [...wordClass.classes.event.words],
  pronoun: pronouns,
  functionWord: [...functionWords],
};
const SEED_FORMS = ['开心', '但是', '雪', '丢下', '妈妈', '冷'];
const seed = lex.makeTokenLexicon(SEED_FORMS);
const grown = lex.growTokenLexicon({
  lexicon: seed,
  sequences: Array.from({ length: 6 }, () => ['开心', '但是']),
  mergeRatio: 1, // 判据输入（产品无默认值）
});
const keyframe = two.buildKeyframeLexicon({
  words: [...SEED_FORMS, '我们', '的', '走'],
  corpus: ['妈妈今天很冷', '雪落在开心之后', '她丢下了我们', '外面很冷'],
  classSource,
  minCount: 1, // 判据输入（产品无默认值）
});
const emptyAssigned = () => two.makeTwoTierLexicon({
  base: seed,
  personal: { merged: grown.merged, assigned: [] },
});
const sourcesOf = (lexicon) => ({ lexicon, keyframe, functionWords });
const thrown = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return String(error?.message ?? error);
  }
};
const fingerprint = (lexicon) => JSON.stringify({
  assigned: lexicon.personal.assigned.map((row) => [row.form, [...row.evidenceIds]]),
  merged: lexicon.personal.merged.map((row) => row.form),
  base: lexicon.base.entries.map((row) => row.form),
});
console.log(
  `FIXTURE 基础库=${seed.entries.length} 合并词=${JSON.stringify(grown.merged.map((row) => row.form))}`
    + ` 关键帧库=${keyframe.entries.length} 虚词=${functionWords.length}（判据输入，非产品数值）`,
);

/* ── A 手动调用能打标并可读回 ──────────────────────────────────────────── */
const lexA = emptyAssigned();
const beforeA = fingerprint(lexA);
const nextA = port.assignMeaning(lexA, { form: '雪', evidenceIds: ['ext-1'] });
const afterA = fingerprint(lexA);
const hitA = two.assignedOf(nextA, '雪');
const tierA = two.tierOf(sourcesOf(nextA), '雪');
check(
  'A 手动调用 assignMeaning ⇒ 打标并可读回（入参不动）',
  nextA !== lexA
    && hitA !== undefined
    && Array.isArray(hitA.evidenceIds) && hitA.evidenceIds.length === 1 && hitA.evidenceIds[0] === 'ext-1'
    && tierA === 'assigned'
    && beforeA === afterA
    && lexA.personal.assigned.length === 0
    && nextA.personal.assigned.length === 1
    && Object.isFrozen(nextA.personal.assigned),
  `新对象≠入参=${nextA !== lexA}；assignedOf(next,'雪').evidenceIds=${JSON.stringify(hitA?.evidenceIds)}；`
    + `tierOf(next,'雪')=${JSON.stringify(tierA)}；入参指纹不变=${beforeA === afterA}；`
    + `入参 assigned=${lexA.personal.assigned.length}／返回 assigned=${nextA.personal.assigned.length}；`
    + `返回的 assigned 已冻结=${Object.isFrozen(nextA.personal.assigned)}`,
);

/* ── B 不调用时无人写入（全库 assigned 为 0 的可机检形式） ────────────────── */
const lexB = emptyAssigned();
const probes = [...new Set([
  ...lexB.base.entries.map((row) => row.form),
  ...lexB.personal.merged.map((row) => row.form),
  ...keyframe.entries.map((row) => row.form),
  ...functionWords,
])];
const tiersB = probes.map((form) => [form, two.tierOf(sourcesOf(lexB), form)]);
const assignedB = tiersB.filter(([, tier]) => tier === 'assigned');
check(
  'B 不调用 ⇒ 无任何 assigned（探针逐词读数）',
  lexB.personal.assigned.length === 0 && assignedB.length === 0 && probes.length > 0,
  `personal.assigned.length=${lexB.personal.assigned.length}；探针词=${probes.length}；`
    + `tierOf 返 assigned 的词=${assignedB.length}；档位分布=${JSON.stringify(
      tiersB.reduce((acc, [, tier]) => ({ ...acc, [String(tier)]: (acc[String(tier)] ?? 0) + 1 }), {}),
    )}`,
);
nc('NC3 B 的计数器正控制：调用一次后 assigned 条数必须变 1',
  port.assignMeaning(lexB, { form: '雪', evidenceIds: ['e'] }).personal.assigned.length === 1,
  `调用后=${port.assignMeaning(lexB, { form: '雪', evidenceIds: ['e'] }).personal.assigned.length}（证明 B 读到的 0 不是计数器坏掉）`);

/* ── C 与合并词撞车即抛（沿用 H102） ─────────────────────────────────────── */
const mergedForm = grown.merged[0]?.form;
const throwC = mergedForm === undefined ? null : thrown(() => port.assignMeaning(emptyAssigned(), {
  form: mergedForm,
  evidenceIds: ['ext-2'],
}));
check(
  'C 词形已在 personal.merged ⇒ 抛并点名（串含 mem.token_tier_conflict）',
  mergedForm !== undefined && throwC !== null
    && throwC.includes('mem.token_tier_conflict') && throwC.includes(mergedForm),
  `被撞词形=${JSON.stringify(mergedForm)}；抛=${throwC !== null}；含 mem.token_tier_conflict=${Boolean(throwC?.includes('mem.token_tier_conflict'))}；`
    + `点名词形=${Boolean(mergedForm && throwC?.includes(mergedForm))}；原文=${(throwC ?? '').slice(0, 90)}…`,
);

/* ── D 同词形重复赋义即抛 ──────────────────────────────────────────────── */
const once = port.assignMeaning(emptyAssigned(), { form: '雪', evidenceIds: ['ext-3'] });
const throwD = thrown(() => port.assignMeaning(once, { form: '雪', evidenceIds: ['ext-4'] }));
check(
  'D 同词形重复赋义 ⇒ 抛并点名（串含 mem.token_assign_duplicate）',
  throwD !== null && throwD.includes('雪')
    && throwD.includes('mem.token_assign_duplicate')
    && once.personal.assigned.length === 1,
  `抛=${throwD !== null}；点名词形=${Boolean(throwD?.includes('雪'))}；`
    + `含 mem.token_assign_duplicate=${Boolean(throwD?.includes('mem.token_assign_duplicate'))}；`
    + `被拒后 assigned 条数=${once.personal.assigned.length}；原文=${(throwD ?? '').slice(0, 90)}…`,
);

/* ── E 证据 id 不合即抛 ────────────────────────────────────────────────── */
const throwE1 = thrown(() => port.assignMeaning(emptyAssigned(), { form: '雪', evidenceIds: [] }));
const throwE2 = thrown(() => port.assignMeaning(emptyAssigned(), { form: '雪', evidenceIds: ['ok', 1] }));
const throwE3 = thrown(() => port.assignMeaning(emptyAssigned(), { form: '', evidenceIds: ['ok'] }));
check(
  'E evidenceIds 空／含非串、form 空 ⇒ 抛并点名（沿用 assertAssignedRecords）',
  throwE1 !== null && throwE1.includes('雪') && throwE1.includes('evidenceIds')
    && throwE2 !== null && throwE2.includes('雪') && throwE2.includes('evidenceIds')
    && throwE3 !== null && throwE3.includes('form'),
  `evidenceIds=[] ⇒ 抛=${throwE1 !== null} 点名=${Boolean(throwE1?.includes('雪'))}；`
    + `evidenceIds=['ok',1] ⇒ 抛=${throwE2 !== null} 点名=${Boolean(throwE2?.includes('雪'))}；`
    + `form='' ⇒ 抛=${throwE3 !== null}；原文=${(throwE1 ?? '').slice(0, 70)}…／${(throwE2 ?? '').slice(0, 70)}…`,
);

/* ── F 现在没有任何东西往里写（静态判据，收窄到新件可执行版） ────────────── */
const tsFiles = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.ts')) tsFiles.push(full);
  }
};
walk(SRC);
const callSites = [];
for (const file of tsFiles) {
  const relative = file.slice(SRC.length + 1).split('\\').join('/');
  if (relative === PORT_SRC) continue;
  readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, index) => {
    if (line.includes('assignMeaning')) callSites.push(`${relative}:${index + 1}`);
  });
}
const portText = readFileSync(join(SRC, PORT_SRC), 'utf8');
const portLines = portText.split(/\r?\n/);
const forbiddenImport = [];
const semanticWords = [];
const SEMANTIC = /比喻|象征|隐喻|推导|infer/;
portLines.forEach((line, index) => {
  const trimmed = line.trim();
  if (/core\/cognition|cognition\/|readCognition|resolveCurrent|selectCurrent|node:fs/.test(line)) {
    forbiddenImport.push(`${PORT_SRC}:${index + 1}`);
  }
  if (trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('//')) return;
  if (SEMANTIC.test(line.replace(/\/\/.*$/, ''))) semanticWords.push(`${PORT_SRC}:${index + 1}`);
});
check(
  'F 无自动调用点／无认知层 import／非注释行无语义推导词',
  callSites.length === 0 && forbiddenImport.length === 0 && semanticWords.length === 0,
  `app/src/** 中 assignMeaning 调用行（本件除外）=${callSites.length}${callSites.length ? JSON.stringify(callSites) : ''}；`
    + `本件认知层/fs 命中行=${forbiddenImport.length}；本件非注释行语义推导词=${semanticWords.length}`
    + `${semanticWords.length ? JSON.stringify(semanticWords) : ''}；扫描 .ts=${tsFiles.length} 个`,
);

/* ── 负控制：本件的两条守卫必须真在起作用 ──────────────────────────────── */
const noDup = await buildVariant(patch(
  PORT_SRC,
  '  if (assignedOf(lexicon, form as string) !== undefined) {',
  '  if (false) {',
));
const noDupOnce = noDup.port.assignMeaning(noDup.two.makeTwoTierLexicon({
  base: noDup.lex.makeTokenLexicon(SEED_FORMS),
  personal: { merged: noDup.lex.growTokenLexicon({
    lexicon: noDup.lex.makeTokenLexicon(SEED_FORMS),
    sequences: Array.from({ length: 6 }, () => ['开心', '但是']),
    mergeRatio: 1,
  }).merged, assigned: [] },
}), { form: '雪', evidenceIds: ['ext-3'] });
const noDupThrow = thrown(() => noDup.port.assignMeaning(noDupOnce, { form: '雪', evidenceIds: ['ext-4'] }));
nc(
  'NC1 关掉重复赋义分支 ⇒ 不再报 mem.token_assign_duplicate（证明 D 的 id 来自本件守卫）',
  throwD?.includes('mem.token_assign_duplicate') === true
    && noDupThrow !== null
    && !noDupThrow.includes('mem.token_assign_duplicate'),
  `原版含该 id=${Boolean(throwD?.includes('mem.token_assign_duplicate'))}；`
    + `关掉后仍抛=${noDupThrow !== null} 但含该 id=${Boolean(noDupThrow?.includes('mem.token_assign_duplicate'))}；`
    + `关掉后原文=${(noDupThrow ?? '').slice(0, 80)}…`,
);

const passthrough = await buildVariant(patch(
  PORT_SRC,
  '  return makeTwoTierLexicon({',
  '  if (form !== undefined) return lexicon;\n  return makeTwoTierLexicon({',
));
const lexNc2 = passthrough.two.makeTwoTierLexicon({
  base: passthrough.lex.makeTokenLexicon(SEED_FORMS),
  personal: { merged: [], assigned: [] },
});
const nextNc2 = passthrough.port.assignMeaning(lexNc2, { form: '雪', evidenceIds: ['ext-1'] });
nc(
  'NC2 写入改成「原样返回入参」⇒ A 的读回必须为假（证明 A 不是恒绿）',
  two.assignedOf(lexA, '雪') === undefined
    && passthrough.two.assignedOf(nextNc2, '雪') === undefined,
  `原版读回=${hitA !== undefined}；改成直返后 assignedOf(next,'雪')=${String(passthrough.two.assignedOf(nextNc2, '雪'))}`
    + `（真值：A 的读回来自 assignMeaning 的追加动作）`,
);

/* ── 收口 ─────────────────────────────────────────────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H103 判据=${results.length} 通过=${results.length - failed.length} 红=${failed.length}`);
if (failed.length > 0) for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H103-ASSIGN-PORT PASS' : 'H103-ASSIGN-PORT FAIL');
process.exit(failed.length === 0 ? 0 : 1);
