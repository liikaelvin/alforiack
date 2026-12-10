#!/usr/bin/env node
/**
 * app/scripts/h149-compound-tier-check.mjs —— 〔H149·ct〕**合并词中心名词定档＋赋义升 assigned**的仪器
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json` 出 `app/dist`）：
 *   <node> app/scripts/h149-compound-tier-check.mjs
 * 末行 `H149-COMPOUND PASS` / `FAIL`；任一红 ⇒ exit 1。只读 `app/dist/**`、`app/data/**`、`_tmp/h144/**`。
 *
 * ## 判据（每条读数都打出来）
 * - **① 无赋义 ⇒ 按中心名词 `keyframe`**：「蓝色大肥鱼」整组不在档表（今日 MISS 的由来），
 *   `reading.compoundTierOf` 给出 `kind=head-noun`、`headNoun=鱼`、`modifiers=蓝色大肥`、`tier=keyframe`，
 *   并打印**解析过程** `steps`（主体＝鱼的口径链）。
 * - **② 同词组加一条赋义 ⇒ `assigned` 且整组切成一个词元**：同一夹具只多一条 `personal.assigned`
 *   记录（`form=蓝色大肥鱼`）⇒ `compoundTierOf ⇒ assigned`；切分前后对比：
 *   `splitSenseGroups({lexicon: dictionaryForms})` 的段数 vs 再拼上 `reading.assignedForms` 的段数，
 *   后者里出现**恰好一段**＝`蓝色大肥鱼`。
 * - **③ 专名回归（不被误升）**：「杭州」⇒ `tierOf(档表)=keyframe` 且 `compoundTierOf=keyframe`；
 *   `tierOfPosTag` 的 `nr/ns/nt` 仍各为 `keyframe`（本单一行未改判）。
 * - **④ MISS 仍 <200**：`_tmp/h144/store.json` 2,043 个意群按产品读口复算，与 h147 同口径；
 *   另**只报读数**：这些 MISS 里有多少能被新解析器给出档（不并入档表、不改判定）。
 * - **NC**：`usePosTiers:false`（无词性档）⇒ 同一词组 `unresolved`（证明 ① 的档来自词性表，不是恒真）；
 *   「坨坨坨」⇒ `unresolved`（不猜档）；无赋义夹具里「蓝色大肥鱼」⇒ 不是 `assigned`。
 *
 * ## 不做什么
 * - **不改**档表生成／判定序／丢序排序（判档归 `core/memory/token-two-tier.ts`，本仪器只读）。
 * - 不写盘（只读 store／data），不改任何源文件。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = path.join(ROOT, 'app', 'dist');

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
  'core/memory/token-significance.js',
  'core/memory/token-two-tier.js',
  'core/memory/compound-tier.js',
  'core/subconscious/sense-group.js',
  'core/subconscious/state-file.js',
  'core/subconscious/token-dictionary.js',
  'core/salience-wire.js',
]) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}
const wire = await import(dist('core/salience-wire.js'));
const tsig = await import(dist('core/memory/token-significance.js'));
const compound = await import(dist('core/memory/compound-tier.js'));
const sense = await import(dist('core/subconscious/sense-group.js'));
const td = await import(dist('core/subconscious/token-dictionary.js'));
const state = await import(dist('core/subconscious/state-file.js'));

const MISSING_LIMIT = 200; // 判据④门（与 h147 同口径，非本件自定）
const PHRASE = '蓝色大肥鱼';
const SENTENCE = '那条蓝色大肥鱼游走了';

/* ───────────────────────── 装配两份夹具（唯一差别＝一条赋义） ───────────────────────── */
const plain = wire.loadSalienceTierSources();
const withAssign = wire.loadSalienceTierSources({
  personal: {
    merged: [],
    assigned: [{ form: PHRASE, evidenceIds: ['h149-fixture-assign-1'] }],
  },
});

/* ───────────────────────── ① 无赋义 ⇒ 中心名词定档 ───────────────────────── */
const plainRes = plain.compoundTierOf(PHRASE);
const wholeInTable = tsig.tierOf(plain.salience, PHRASE) ?? 'MISS（整组不在档表）';
check(
  '① 无赋义：「蓝色大肥鱼」按中心名词定档 ⇒ keyframe（主体＝鱼；修饰成分不进档）',
  plainRes.kind === 'head-noun'
    && plainRes.tier === 'keyframe'
    && plainRes.headNoun === '鱼'
    && plainRes.modifiers === '蓝色大肥'
    && plainRes.tier !== 'assigned',
  `整组在档表＝${wholeInTable}；解析 kind=${plainRes.kind} tier=${String(plainRes.tier)}`
    + ` 主体＝${String(plainRes.headNoun)}（词性 ${String(plainRes.headNounPos)}）修饰成分＝${String(plainRes.modifiers)}`
    + `；解析过程：${plainRes.steps.join(' ｜ ')}`,
);

/* ───────────────────────── ② 加一条赋义 ⇒ assigned ＋整组一个词元 ───────────────────────── */
const assignRes = withAssign.compoundTierOf(PHRASE);
check(
  '② 同词组加一条赋义 ⇒ assigned（唯一最高档）',
  assignRes.kind === 'assigned' && assignRes.tier === 'assigned' && withAssign.personalAssigned === 1,
  `personalAssigned=${String(withAssign.personalAssigned)} assignedForms=${JSON.stringify(withAssign.assignedForms)}`
    + `；解析 kind=${assignRes.kind} tier=${String(assignRes.tier)}；过程：${assignRes.steps.join(' ｜ ')}`,
);

const forms = td.dictionaryForms(td.loadTokenDictionary());
const splitRequest = (lexicon) => ({ text: SENTENCE, sentenceId: 's-h149', t: 0, f: 0, scopes: [], lexicon });
const before = sense.splitSenseGroups(splitRequest(forms));
const after = sense.splitSenseGroups(splitRequest([...forms, ...withAssign.assignedForms]));
const beforeTexts = before.spans.map((span) => span.text);
const afterTexts = after.spans.map((span) => span.text);
const wholeTokenRows = after.spans.filter((span) => span.text === PHRASE);
check(
  '② 赋义后整组按专有名词切成一个词元（前后切分对比）',
  wholeTokenRows.length === 1
    && !beforeTexts.includes(PHRASE)
    && afterTexts.length < beforeTexts.length,
  `「${SENTENCE}」赋义前 ${String(beforeTexts.length)} 段 ${JSON.stringify(beforeTexts)}`
    + ` ⇒ 赋义后 ${String(afterTexts.length)} 段 ${JSON.stringify(afterTexts)}`
    + `；整组「${PHRASE}」成段次数：前 ${String(beforeTexts.filter((text) => text === PHRASE).length)}／后 ${String(wholeTokenRows.length)}`,
);

/* ───────────────────────── ③ 专名回归：仍是 keyframe ───────────────────────── */
const PLACES = ['杭州', '成都'];
const placeRows = PLACES.map((word) => ({
  word,
  tier: tsig.tierOf(plain.salience, word) ?? 'MISS',
  resolved: plain.compoundTierOf(word),
}));
const nounTags = ['nr', 'ns', 'nt'].map((tag) => ({ tag, tier: wire.tierOfPosTag(tag) }));
check(
  '③ 专名（地名）仍为 keyframe，不被误升 assigned；nr/ns/nt 未被改判',
  placeRows.every((row) => row.tier === 'keyframe' && row.resolved.tier === 'keyframe' && row.resolved.tier !== 'assigned')
    && nounTags.every((row) => row.tier === 'keyframe'),
  placeRows.map((row) => `${row.word}⇒档表 ${row.tier}／解析 ${String(row.resolved.tier)}（kind=${row.resolved.kind}）`).join('；')
    + `；tierOfPosTag ${nounTags.map((row) => `${row.tag}⇒${row.tier}`).join('／')}`,
);

/* ───────────────────────── ④ MISS 复算 <200（与 h147 同口径） ───────────────────────── */
const STORE = path.join(ROOT, '_tmp', 'h144', 'store.json');
const groupTexts = state.readSubconsciousState(STORE).store.senseGroups.map((group) => group.text);
const missTexts = groupTexts.filter((text) => tsig.tierOf(plain.salience, text) === undefined);
const resolvable = missTexts.filter((text) => plain.compoundTierOf(text).tier !== null);
const resolvableCounts = {};
for (const text of resolvable) resolvableCounts[text] = (resolvableCounts[text] ?? 0) + 1;
check(
  `④ MISS 复算 ${String(missTexts.length)} < ${String(MISSING_LIMIT)}（判据④，与 h147 同口径）`,
  missTexts.length < MISSING_LIMIT,
  `store=${path.relative(ROOT, STORE).split(path.sep).join('/')} 意群=${String(groupTexts.length)}`
    + `；档表 ${String(plain.tableRecords)} 条；MISS=${String(missTexts.length)}`
    + `；其中新解析器能给出档的 ${String(resolvable.length)} 条（只报读数：解析器未接入丢序主判据，档表一字未改）`
    + `=${JSON.stringify(Object.entries(resolvableCounts).slice(0, 8))}`,
);

/* ───────────────────────── NC：档来自词性表，不是恒真 ───────────────────────── */
const noPos = wire.loadSalienceTierSources({ usePosTiers: false });
const noPosRes = noPos.compoundTierOf(PHRASE);
const junkRes = plain.compoundTierOf('坨坨坨');
nc(
  'NC 无词性档 ⇒ 同一词组 unresolved；「坨坨坨」⇒ unresolved（不猜档）',
  noPosRes.tier === null
    && noPosRes.kind === 'unresolved'
    && junkRes.tier === null
    && plain.compoundTierOf(PHRASE).tier !== 'assigned',
  `usePosTiers:false ⇒ 「${PHRASE}」kind=${noPosRes.kind} tier=${String(noPosRes.tier)}`
    + `（档表 ${String(noPos.tableRecords)} 条）；「坨坨坨」kind=${junkRes.kind} tier=${String(junkRes.tier)}`
    + `；无赋义夹具里「${PHRASE}」tier=${String(plain.compoundTierOf(PHRASE).tier)}（≠assigned）`,
);

/* ───────────────────────── 收口 ───────────────────────── */
console.log(`H149-COMPOUND 规则=${compound.COMPOUND_TIER_RULE.id} pending=${JSON.stringify(compound.COMPOUND_TIER_RULE.pending)}`
  + `；读数 pending=${JSON.stringify(plain.pending)}`);
const failed = results.filter((row) => !row.ok);
console.log(`H149-COMPOUND 判据=${String(results.length)} 通过=${String(results.length - failed.length)} 红=${String(failed.length)}`);
for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H149-COMPOUND PASS' : 'H149-COMPOUND FAIL');
process.exit(failed.length === 0 ? 0 : 1);
