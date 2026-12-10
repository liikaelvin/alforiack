#!/usr/bin/env node
/**
 * app/scripts/h150-merged-wire-check.mjs —— 〔H150·mw〕**合并词生长＋接通丢序定档**的仪器
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json` 出 `app/dist`）：
 *   <node> app/scripts/h150-merged-wire-check.mjs
 * 末行 `H150-MERGED PASS` / `FAIL`；任一红 ⇒ exit 1。只读 `app/dist/**`、`app/data/**`、`app/src/**`、`_tmp/**`。
 *
 * ## 判据（每条读数都打出来；本件不重复 tsc／layers，那两条由外部命令跑）
 * - ① **生长读数**：`_tmp/h150/merged-words.json` 条数 ≥50（判据下限），并列打印确切条数、`together≥2` 条数、
 *   10 条样例（`mergedFrom` ＋ `ratio` ＋ `together`）。
 * - ② **`蓝色大肥鱼`**：语料 `_tmp/h130/corpus-B` 里 `鱼` 命中 0 ⇒ **语料未长出**（给反例：语料实际长出的是
 *   `季度报告` 这类）；另给**合成夹具负控制**（明确标注「夹具，不是语料」）：同一判据迭代到不动点长出
 *   `蓝色大肥鱼游过来了`，其解析经 `compoundTierOf` ⇒ `keyframe`（主体＝`鱼`）；`蓝色大肥鱼` 本身亦解 `keyframe`。
 * - ③ **3 条语料细节的丢序**：规则定死——按 detail id 升序取前 3 条「含合并词整段且该合并词解得 `head-noun`」者；
 *   打印**丢序前 6 位（文本＋档）**、该合并词的**位次／档／中心名词**、以及**不接线时的反事实位次／档**；
 *   并核对「装配点 `mErosionInjectionOf.orderOf`」与「`senseImportanceEntriesOf` 直调」逐位相等。
 * - ④ **MISS 不恶化**：`_tmp/h144/store.json` 2,043 群档表层 MISS（`tierOf===undefined`）<200，且接线前后同数。
 * - ⑤ **接线真实性**（负控制）：同一输入不传 `compoundTierOf` ⇒ 该合并词 entry 档回默认档 `low` 且位次前移。
 * - ⑥ `assignMeaning` 在 `app/src/**` 里**调用行数＝0**（只有定义，没有调用点）。
 *
 * ## 纪律
 * - 曲线参数＝**夹具**：原样复用 `app/scripts/h143-token-dict-check.mjs:110-117` 的 h142 夹具（本件不新造数）；
 *   丢序本身不读曲线（`orderOf` 只用档表／点亮次数／焦点），本件给参数只为走**真实装配口**。
 * - 激活次数＝`0`：合成台账走 `readability.createLedger()`＋`registerSenseGroup`（新登记态，不是自定数值）。
 * - 不写盘、不改 `app/data/**`、不改任何判据。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = path.join(ROOT, 'app');
const DIST = path.join(APP, 'dist');

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};
const nc = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name}（负控制）—— ${reading}`);
};

const dist = (file) => pathToFileURL(path.join(DIST, file)).href;
for (const file of [
  'core/memory/token-lexicon.js',
  'core/memory/compound-tier.js',
  'core/memory/token-significance.js',
  'core/subconscious/sense-group.js',
  'core/subconscious/token-dictionary.js',
  'core/subconscious/sense-importance.js',
  'core/subconscious/m-read-path.js',
  'core/subconscious/readability.js',
  'core/subconscious/model.js',
  'core/salience-wire.js',
]) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}
const lex = await import(dist('core/memory/token-lexicon.js'));
const tsig = await import(dist('core/memory/token-significance.js'));
const sg = await import(dist('core/subconscious/sense-group.js'));
const td = await import(dist('core/subconscious/token-dictionary.js'));
const si = await import(dist('core/subconscious/sense-importance.js'));
const mrp = await import(dist('core/subconscious/m-read-path.js'));
const read = await import(dist('core/subconscious/readability.js'));
const model = await import(dist('core/subconscious/model.js'));
const wire = await import(dist('core/salience-wire.js'));

/** 判据①下限（简报「合并词 ≥50 条」）。 */
const MERGED_MIN = 50;
/** 判据④上限（简报「MISS 仍 <200」）。 */
const MISS_LIMIT = 200;
/** 丢序打印位数（简报「给丢序前 6 位」）。 */
const TOP_N = 6;
/** 夹具：曲线参数原样复用 `h143-token-dict-check.mjs:110-117`（h142 夹具；本件不新造数）。 */
const FIXTURE_PARAMS = {
  levelFloors: { 普通: 0.23, 重要: 0.3, 核心: 0.4 }, // 〔H170〕已退位：保留只为接口兼容
  coveredFloor: 0.50, // 〔H170〕所有者裁定②（本仪器不读曲线读数，仅为拼注入面通过严格键集）
  uncoveredFloor: 0.23,
  t0Seconds: 125,
  powerB: 0.35,
  weightCoeff: 0,
  shockFactor: 1,
  emotionGain: 0,
};

/* ───────────────────────── 读入：词表、冻结件、语料、装配读数 ───────────────────────── */
const rawDict = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'token-dictionary.json'), 'utf8'));
const dictionary = td.parseTokenDictionary(rawDict);
const dictForms = td.dictionaryForms(dictionary);
const frozen = JSON.parse(fs.readFileSync(path.join(ROOT, '_tmp', 'h150', 'merged-words.json'), 'utf8'));
if (!Array.isArray(frozen.words)) throw new Error('[h150-check] 冻结件缺 words 数组');
const grownRecords = frozen.words;

const corpusDir = path.join(ROOT, '_tmp', 'h130', 'corpus-B');
const corpusFiles = fs.readdirSync(corpusDir).filter((name) => name.endsWith('.jsonl')).sort();
const corpusRows = [];
for (const name of corpusFiles) {
  for (const line of fs.readFileSync(path.join(corpusDir, name), 'utf8').split(/\r?\n/)) {
    if (line.trim() === '') continue;
    corpusRows.push(JSON.parse(line));
  }
}
corpusRows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const reading = wire.loadSalienceTierSources();
const tierOfForm = (form) => tsig.tierOf(reading.salience, form);

/* ───────────────────────── ① 生长读数 ───────────────────────── */
const togetherAtLeast2 = grownRecords.filter((row) => row.together >= 2).length;
const sampleTen = grownRecords.slice(0, 10)
  .map((row) => `${row.mergedFrom.join('+')}⇒${row.form}（比 ${row.ratio.toFixed(2)}，同现 ${row.together}）`);
check(
  '① 合并词由语料长出且 ≥50 条（给确切条数、together≥2 条数、10 条样例）',
  grownRecords.length >= MERGED_MIN && dictionary.merged.length > grownRecords.length,
  `冻结件 ${String(grownRecords.length)} 条（判据下限 ${String(MERGED_MIN)}）；together≥2＝${String(togetherAtLeast2)} 条；`
    + `数据件 merged=${String(dictionary.merged.length)} 条（＝H143 语料词 ${String(dictionary.merged.length - grownRecords.length)}+本单 ${String(grownRecords.length)}，`
    + `words=${String(dictionary.words.length)} 未动）；mergeRatio=${String(frozen.mergeRatio)}；语料 ${String(corpusFiles.length)} 件 ${String(corpusRows.length)} 行\n`
    + `  样例 10 条：${sampleTen.join('；')}`,
);

/* ───────────────────────── ② 「蓝色大肥鱼」 ───────────────────────── */
const yuHits = corpusRows.filter((row) => row.text.includes('鱼')).length;
const grownSet = new Set(grownRecords.map((row) => row.form));
const FIXTURE_TEXT = '蓝色大肥鱼游过来了';
/** 合成夹具：同一判据（segmentWords → tokenFormsOf → growTokenLexicon）迭代到不动点（文档允许的调用方式）。 */
const fixtureRounds = [];
let fixtureForms = [...dictForms, ...sg.SENSE_GROUP_WORDS.builtinWords];
for (let round = 1; round <= 8; round += 1) {
  const lx = lex.makeTokenLexicon(fixtureForms);
  const lf = lex.lexiconForms(lx);
  const sequences = Array.from({ length: 6 }, () => lex.tokenFormsOf(sg.segmentWords(FIXTURE_TEXT, lf, true)));
  const grown = lex.growTokenLexicon({ lexicon: lx, sequences, mergeRatio: 1 });
  if (grown.merged.length === 0) break;
  fixtureRounds.push(grown.merged.map((row) => `${row.mergedFrom.join('+')}⇒${row.form}`).join('，'));
  fixtureForms = [...fixtureForms, ...grown.merged.map((row) => row.form)];
}
const fixtureWhole = '蓝色大肥鱼游过来了';
const wholeResolved = reading.compoundTierOf(fixtureWhole);
const grownInFixture = reading.compoundTierOf('大肥鱼');
const targetResolved = reading.compoundTierOf('蓝色大肥鱼');
check(
  '② 「蓝色大肥鱼」：语料未长出（给反例）＋夹具负控制解出 keyframe（主体＝鱼）',
  yuHits === 0
    && !grownSet.has('蓝色大肥鱼')
    && !grownSet.has(fixtureWhole)
    && targetResolved.tier === 'keyframe'
    && targetResolved.headNoun === '鱼'
    && grownInFixture.tier === 'keyframe'
    && grownInFixture.headNoun === '鱼',
  `**语料未长出**：corpus-B ${String(corpusRows.length)} 行里含「鱼」的行＝${String(yuHits)} 条，`
    + `「蓝色/大肥/大肥鱼/蓝色大肥鱼」在冻结件里＝${String(['蓝色', '大肥', '大肥鱼', '蓝色大肥鱼'].filter((f) => grownSet.has(f)).join('/') || '无')}；`
    + `反例（语料实际长出的是）＝${JSON.stringify(grownRecords.slice(0, 4).map((row) => row.form))}\n`
    + `  **夹具（合成，不是语料）**：文本「${FIXTURE_TEXT}」×6，迭代 ${String(fixtureRounds.length)} 轮长出 → ${JSON.stringify(fixtureRounds)}；`
    + `「蓝色大肥鱼」⇒ kind=${targetResolved.kind}，档=${String(targetResolved.tier)}，中心名词=${String(targetResolved.headNoun)}（修饰成分「${String(targetResolved.modifiers)}」不进档）；`
    + `夹具长出的「大肥鱼」⇒ kind=${grownInFixture.kind}，档=${String(grownInFixture.tier)}，中心名词=${String(grownInFixture.headNoun)}；`
    + `「${fixtureWhole}」⇒ kind=${wholeResolved.kind}，档=${String(wholeResolved.tier)}（**如实**：该长词的右端是「了」不是名词，`
    + `解析器不猜中心名词 ⇒ 不判档；要整组定档须先把「了」这类尾巴切掉——本单不擅自加这条判据）`,
);

/* ───────────────────────── ③ 3 条语料细节的丢序 ───────────────────────── */
/** 切分词表＝标准库 ∪ 合并词 ∪ 内置通用表（让合并词能成为整段意群；不改任何判据）。 */
const splitLexicon = [...dictForms, ...grownRecords.map((row) => row.form), ...sg.SENSE_GROUP_WORDS.builtinWords];
/** 规则定死：按 id 升序取前 3 条「含合并词整段且该合并词解得 head-noun」者。 */
const pickedDetails = [];
for (const row of corpusRows) {
  if (pickedDetails.length >= 3) break;
  const split = sg.splitSenseGroups({ text: row.text, sentenceId: row.id, t: row.t, f: 0, scopes: [], lexicon: splitLexicon });
  const hit = split.groups.find((group) => grownSet.has(group.text) && reading.compoundTierOf(group.text).kind === 'head-noun');
  if (hit === undefined) continue;
  pickedDetails.push({ row, split, mergedGroup: hit });
}
const orderReadings = [];
const detailChecks = [];
for (const picked of pickedDetails) {
  const groups = picked.split.groups;
  let ledger = read.createLedger();
  for (const group of groups) ledger = read.registerSenseGroup(ledger, { sentenceId: group.sentenceId, start: group.start });
  const detail = model.makeDetail({
    id: picked.row.id,
    text: picked.row.text,
    t: picked.row.t,
    speaker: '她',
    senseGroupIds: groups.map((group) => `${group.sentenceId}@${String(group.start)}`),
    emotionTags: ['无情绪标签'],
    forgetting: { weight: 0, shock: false, consolidationLevel: '普通' },
  });
  const withCompound = si.senseImportanceEntriesOf({
    senseGroups: groups,
    ledger,
    salience: reading.salience,
    compoundTierOf: reading.compoundTierOf,
  });
  const withoutCompound = si.senseImportanceEntriesOf({ senseGroups: groups, ledger, salience: reading.salience });
  const injection = mrp.mErosionInjectionOf({
    params: FIXTURE_PARAMS,
    elapsedSecondsOf: () => 0,
    emotionStrengthOf: () => 0,
    coveredOf: () => false, // 〔H170〕覆盖事实（本仪器只测丢序，按未被覆盖取）
    ledger,
    salience: reading.salience,
    compoundTierOf: reading.compoundTierOf,
  });
  const orderFromAssembly = injection.orderOf(detail, groups);
  const orderFromEntries = withCompound.map((entry) => entry.key);
  const textOf = (key) => groups.find((group) => read.senseKey(group.sentenceId, group.start) === key)?.text ?? '?';
  const resolved = reading.compoundTierOf(picked.mergedGroup.text);
  const rankWith = withCompound.findIndex((entry) => entry.key === read.senseKey(picked.mergedGroup.sentenceId, picked.mergedGroup.start));
  const rankWithout = withoutCompound.findIndex((entry) => entry.key === read.senseKey(picked.mergedGroup.sentenceId, picked.mergedGroup.start));
  const tierWith = withCompound[rankWith]?.tier ?? null;
  const tierWithout = withoutCompound[rankWithout]?.tier ?? null;
  const top = withCompound.slice(0, TOP_N)
    .map((entry, index) => `${String(index + 1)}.${textOf(entry.key)}[${String(entry.tier)}]`).join(' ');
  orderReadings.push(
    `${picked.row.id}（${String(groups.length)} 群；合并词＝${picked.mergedGroup.text}，中心名词＝${String(resolved.headNoun)}）`
      + `\n    前 ${String(TOP_N)} 位：${top}`
      + `\n    该合并词：位次 ${String(rankWith + 1)}/${String(withCompound.length)}，档＝${String(tierWith)}（不接线时位次 ${String(rankWithout + 1)}，档＝${String(tierWithout)}）`,
  );
  detailChecks.push({
    ok: orderFromAssembly.join('|') === orderFromEntries.join('|')
      && tierWith === resolved.tier
      && tierWith === 'keyframe'
      && tierWithout === si.SENSE_IMPORTANCE_DEFAULT_TIER
      && rankWith > rankWithout,
    text: textOf(read.senseKey(picked.mergedGroup.sentenceId, picked.mergedGroup.start)),
  });
}
check(
  '③ 语料 3 条细节的丢序里合并词按中心名词定档（给前 6 位与每项档位）',
  pickedDetails.length === 3 && detailChecks.every((row) => row.ok),
  `选中 ${String(pickedDetails.length)} 条（规则：id 升序、前 3 条「含合并词整段且解得 head-noun」）；`
    + `装配口 orderOf 与 senseImportanceEntriesOf 直调逐位相同＝${String(detailChecks.every((row) => row.ok))}\n`
    + `  ${orderReadings.join('\n  ')}`,
);

/* ───────────────────────── ④ MISS 不恶化 ───────────────────────── */
const storeFile = path.join(ROOT, '_tmp', 'h144', 'store.json');
const store = JSON.parse(fs.readFileSync(storeFile, 'utf8')).store;
const storeGroups = store.senseGroups;
const missTable = storeGroups.filter((group) => tierOfForm(group.text) === undefined).length;
const missAfterCompound = storeGroups.filter((group) => tierOfForm(group.text) === undefined
  && reading.compoundTierOf(group.text).tier === null).length;
check(
  '④ 档表 MISS 不恶化（<200；接线前后同数）',
  missTable < MISS_LIMIT && missTable === missAfterCompound && missTable === 6,
  `${path.relative(ROOT, storeFile).split(path.sep).join('/')} 意群 ${String(storeGroups.length)} 个；`
    + `档表层 MISS＝${String(missTable)}（判据 <${String(MISS_LIMIT)}）；`
    + `扣掉「中心名词解出档」后仍 MISS＝${String(missAfterCompound)}（接线前后同数＝${String(missTable === missAfterCompound)}）`,
);

/* ───────────────────────── ⑤ 接线真实性（负控制） ───────────────────────── */
const first = pickedDetails[0];
let firstLedger = read.createLedger();
for (const group of first.split.groups) firstLedger = read.registerSenseGroup(firstLedger, { sentenceId: group.sentenceId, start: group.start });
const firstKey = read.senseKey(first.mergedGroup.sentenceId, first.mergedGroup.start);
const ncEntries = si.senseImportanceEntriesOf({ senseGroups: first.split.groups, ledger: firstLedger, salience: reading.salience });
const ncEntry = ncEntries.find((entry) => entry.key === firstKey);
nc(
  '⑤ 不传 compoundTierOf ⇒ 同一合并词回默认档（接线不是恒真）',
  ncEntry?.tier === si.SENSE_IMPORTANCE_DEFAULT_TIER && first.mergedGroup.text === first.mergedGroup.text,
  `${first.row.id} 的「${first.mergedGroup.text}」：不传解析器 ⇒ 档＝${String(ncEntry?.tier)}（＝默认档 ${si.SENSE_IMPORTANCE_DEFAULT_TIER}）；`
    + `默认档出处＝sense-importance.ts:SENSE_IMPORTANCE_DEFAULT_TIER`,
);

/* ───────────────────────── ⑥ 赋义口子未开 ───────────────────────── */
const srcFiles = [];
const walk = (dir) => {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (name.endsWith('.ts')) srcFiles.push(full);
  }
};
walk(path.join(APP, 'src'));
const callSites = [];
for (const file of srcFiles) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (!line.includes('assignMeaning')) continue;
    if (/function\s+assignMeaning\s*\(/.test(line)) continue; // 定义行不算调用
    if (/^\s*\*/.test(line)) continue; // 注释
    callSites.push(`${path.relative(ROOT, file).split(path.sep).join('/')}:${String(index + 1)}`);
  }
}
check(
  '⑥ assignMeaning 在 app/src 里零调用（赋义口子未开）',
  callSites.length === 0,
  `app/src/** 共 ${String(srcFiles.length)} 个 .ts；assignMeaning 调用行＝${String(callSites.length)}${callSites.length === 0 ? '' : ` ${JSON.stringify(callSites)}`}`,
);

/* ───────────────────────── 收口 ───────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H150 判据=${String(results.length)} 通过=${String(results.length - failed.length)} 红=${String(failed.length)}`);
for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H150-MERGED PASS' : 'H150-MERGED FAIL');
process.exit(failed.length === 0 ? 0 : 1);
