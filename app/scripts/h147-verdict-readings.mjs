#!/usr/bin/env node
/**
 * app/scripts/h147-verdict-readings.mjs —— 〔H147·lex〕**六条判据总读数＋回归门**（只读仪器）
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json` 出 `app/dist`）：
 *   <node> app/scripts/h147-verdict-readings.mjs
 * 末行 `H147 PASS` / `H147 FAIL`；任一红 ⇒ exit 1。只读 `app/dist/**`、`app/data/**`、`_tmp/**`；
 * **不写** `app/runtime/**`、不改任何既有件。
 *
 * ## 六条判据（所有者口径，逐条读数；每个数附执行方式）
 * ① 目标句切分无单字碎片（开关开）　　　　→ 本件现算（`segmentWords`，见 `h147-segment-check` 同一判据）
 * ② MISS 从 1255 降到 <200　　　　　　　　→ 本件现算（`_tmp/h144/store.json` 2,043 群 × `tierOf`）
 * ③ keyframe 档 >0　　　　　　　　　　　　→ 产品装配读数 `tierCounts`
 * ④ `我⇒assigned`、`会⇒动词档（keyframe）` → 档表查表
 * ⑤ 丢序前 6 位不含「我」「朋友」　　　　　→ 本件现算（`mErosionInjectionOf({salience})` 的 `orderOf`）
 * ⑥ `tsc` ＋ `check-layers` 绿　　　　　　→ 本件**亲自跑**两条命令（子进程／import）
 *
 * ## 附：纪律指纹（D8）
 * `core/subconscious/sense-importance.ts`（排序）与 `core/numeric/retention-params.ts`（曲线）的 sha256
 * 前后比对——本件只打印现值；「是否等于改动前」由 `git diff --quiet -- <path>` 的退出码证明（同一文件未被改）。
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = path.join(ROOT, 'app');
const DIST = path.join(APP, 'dist');
const NODE = process.execPath;

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};

const dist = (file) => pathToFileURL(path.join(DIST, file)).href;
for (const file of [
  'core/memory/token-significance.js',
  'core/subconscious/sense-group.js',
  'core/subconscious/state-file.js',
  'core/subconscious/m-read-path.js',
  'core/subconscious/token-dictionary.js',
  'core/numeric/retention-params.js',
  'core/salience-wire.js',
]) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}
const wire = await import(dist('core/salience-wire.js'));
const tsig = await import(dist('core/memory/token-significance.js'));
const sg = await import(dist('core/subconscious/sense-group.js'));
const td = await import(dist('core/subconscious/token-dictionary.js'));
const state = await import(dist('core/subconscious/state-file.js'));
const mrp = await import(dist('core/subconscious/m-read-path.js'));
const rp = await import(dist('core/numeric/retention-params.js'));
const read = await import(dist('core/subconscious/readability.js'));
const model = await import(dist('core/subconscious/model.js'));

const reading = wire.loadSalienceTierSources();
const salience = reading.salience;
const forms = td.dictionaryForms(td.loadTokenDictionary());
const tierOfText = (text) => tsig.tierOf(salience, text);

/* ───────────────────────── ① 切分无单字碎片 ───────────────────────── */
const TARGET = '开完会的时候朋友们都在等我';
const spans = sg.segmentWords(TARGET, forms, true);
const unknown = spans.filter((span) => !span.known);
check(
  '① 目标句切分无单字碎片（开关开，known=false 段数＝0）',
  unknown.length === 0,
  `${TARGET} ⇒ ${String(spans.length)} 段 ${JSON.stringify(spans.map((span) => span.text))}；known=false=${String(unknown.length)}`,
);

/* ───────────────────────── ② MISS < 200 ───────────────────────── */
const real = state.readSubconsciousState(path.join(ROOT, '_tmp', 'h144', 'store.json'));
const groupTexts = real.store.senseGroups.map((group) => group.text);
const missNew = groupTexts.filter((text) => tierOfText(text) === undefined);
const baseline = wire.loadSalienceTierSources({ usePosTiers: false });
const missBase = groupTexts.filter((text) => tsig.tierOf(baseline.salience, text) === undefined);
check(
  `② MISS ${String(missBase.length)} → ${String(missNew.length)}（<200）`,
  missNew.length < 200,
  `store=_tmp/h144/store.json 意群=${String(groupTexts.length)}；基线（无词性档）MISS=${String(missBase.length)}`
    + `；新 MISS=${String(missNew.length)}；余量×${(200 / Math.max(missNew.length, 1)).toFixed(1)}；明细=${JSON.stringify([...new Set(missNew)])}`,
);

/* ───────────────────────── ③ keyframe > 0 ───────────────────────── */
check(
  '③ keyframe 档条数 >0',
  reading.tierCounts.keyframe > 0,
  `档表 ${String(reading.tableRecords)} 条 ${JSON.stringify(reading.tierCounts)}；词性表 ${String(reading.posTierForms)} 条 ${JSON.stringify(reading.posTierCounts)}`,
);

/* ───────────────────────── ④ 我⇒assigned、会⇒动词档 ───────────────────────── */
const wo = tierOfText('我');
const hui = tierOfText('会');
check(
  '④ 我⇒assigned、会⇒keyframe（动词档）',
  wo === 'assigned' && hui === 'keyframe',
  `我⇒${String(wo)}；会⇒${String(hui)}（会 的 jieba 词性＝v ⇒ keyframe）`,
);

/* ───────────────────────── ⑤ 丢序前 6 位不含 我／朋友 ───────────────────────── */
const params = rp.loadRetentionParams();
const keyOf = (group) => read.senseKey(group.sentenceId, group.start);
const groupsBySentence = new Map();
for (const group of real.store.senseGroups) {
  const list = groupsBySentence.get(group.sentenceId) ?? [];
  list.push(group);
  groupsBySentence.set(group.sentenceId, list);
}
const injection = (table) => mrp.mErosionInjectionOf({
  params,
  ledger: real.readability,
  elapsedSecondsOf: () => 0,
  emotionStrengthOf: () => 0,
  coveredOf: () => false, // 〔H170〕覆盖事实（本仪器只测丢序，按未被覆盖取 L=0.20）
  ...(table === null ? {} : { salience: table }),
});
const withSal = injection(salience);
const positionOnly = injection(null);
const SENTENCE = '开完会的时候朋友们都在等我';
const samples = [];
for (const detail of real.store.details) {
  const groups = (groupsBySentence.get(detail.id) ?? []).slice().sort((a, b) => a.start - b.start);
  if (groups.length < 4) continue;
  const textOfKey = (key) => groups.find((row) => keyOf(row) === key)?.text ?? '?';
  const order = withSal.orderOf(detail, groups);
  samples.push({
    text: detail.text,
    top6: order.slice(0, 6).map(textOfKey),
    order: order.map(textOfKey),
    positionTop6: groups.map(keyOf).slice(0, 6).map(textOfKey),
  });
  if (samples.length >= 5) break;
}
const targetSample = (() => {
  const detail = real.store.details.find((row) => row.text === SENTENCE);
  if (detail === undefined) return null;
  const groups = (groupsBySentence.get(detail.id) ?? []).slice().sort((a, b) => a.start - b.start);
  const textOfKey = (key) => groups.find((row) => keyOf(row) === key)?.text ?? '?';
  const order = withSal.orderOf(detail, groups);
  return {
    text: detail.text,
    groups: groups.map((row) => row.text),
    order: order.map(textOfKey),
    top6: order.slice(0, 6).map(textOfKey),
    tierOf: (text) => tierOfText(text) ?? 'MISS',
    positionOnly: positionOnly.orderOf(detail, groups).map(textOfKey),
  };
})();
// 目标句夹具（store 里没有这句原句）：切分＝本单口径（词表＋单字开关），台账现场建；
// 目的＝给出**位置序**对照（位置序必然把我/朋友排在前 6 ⇒ 证明判据⑤不是恒真）。
const fixtureSplit = sg.splitSenseGroups({
  text: SENTENCE, sentenceId: 'h147-v5', t: 0, f: 0, scopes: [], lexicon: forms, singleCharWords: true,
});
let fixtureLedger = read.createLedger();
for (const group of fixtureSplit.groups) fixtureLedger = read.registerSenseGroup(fixtureLedger, { sentenceId: 'h147-v5', start: group.start });
const fixtureGroups = fixtureSplit.groups.slice().sort((a, b) => a.start - b.start);
const fixtureDetail = model.makeDetail({
  id: 'h147-v5',
  text: SENTENCE,
  t: 0,
  speaker: '她',
  senseGroupIds: fixtureGroups.map((group) => keyOf(group)),
  emotionTags: ['无情绪标签'],
  forgetting: { weight: 0, shock: false, consolidationLevel: '普通' },
});
const fixtureTextOf = (key) => fixtureGroups.find((row) => keyOf(row) === key)?.text ?? '?';
const fixtureInjection = mrp.mErosionInjectionOf({
  params,
  ledger: fixtureLedger,
  elapsedSecondsOf: () => 0,
  emotionStrengthOf: () => 0,
  coveredOf: () => false, // 〔H170〕覆盖事实（按未被覆盖取 L=0.20）
  salience,
});
const fixtureOrder = fixtureInjection.orderOf(fixtureDetail, fixtureGroups).map(fixtureTextOf);
const fixturePosition = fixtureGroups.map((group) => group.text);
const BANNED = ['我', '朋友'];
const hitsNew = [];
const hitsPosition = [];
for (const sample of samples) {
  for (const word of BANNED) {
    if (sample.top6.includes(word)) hitsNew.push(`${sample.text}:${word}`);
    if (sample.positionTop6.includes(word)) hitsPosition.push(`${sample.text}:${word}`);
  }
}
const fixtureTop6 = fixtureOrder.slice(0, 6);
const fixturePositionTop6 = fixturePosition.slice(0, 6);
const fixtureBannedInTop6 = BANNED.filter((word) => fixtureTop6.includes(word));
const positionBannedInTop6 = BANNED.filter((word) => fixturePositionTop6.includes(word));
check(
  '⑤ 丢序前 6 位不含「我」「朋友」（实盘 5 条＋目标句夹具，位置序作对照）',
  hitsNew.length === 0 && fixtureBannedInTop6.length === 0 && positionBannedInTop6.length > 0,
  `样本 ${String(samples.length)} 条（store 细节 ≥4 意群）：`
    + samples.map((sample) => `「${sample.text}」前6＝${JSON.stringify(sample.top6)}`).join('；')
    + (targetSample === null ? '' : `\n  目标句「${targetSample.text}」意群=${JSON.stringify(targetSample.groups)}`
      + `\n    丢序（词[档]）＝${JSON.stringify(targetSample.order.map((text) => `${text}[${targetSample.tierOf(text)}]`))}`
      + `\n    丢序前6＝${JSON.stringify(targetSample.top6)}；不给档表（＝位置序）＝${JSON.stringify(targetSample.positionOnly)}`)
    + `\n  前6命中去重＝${JSON.stringify([...new Set(hitsNew)])}（位置序前6命中，仅作对照＝${JSON.stringify([...new Set(hitsPosition)])}）`
    + `\n  目标句夹具「${SENTENCE}」：意群=${JSON.stringify(fixturePosition)}`
    + `\n    丢序（词[档]）＝${JSON.stringify(fixtureOrder.map((text) => `${text}[${tierOfText(text) ?? 'MISS'}]`))}`
    + `\n    丢序前6＝${JSON.stringify(fixtureTop6)}（含我/朋友＝${JSON.stringify(fixtureBannedInTop6)}）`
    + `；位置序前6＝${JSON.stringify(fixturePositionTop6)}（含我/朋友＝${JSON.stringify(positionBannedInTop6)}）`,
);

/* ───────────────────────── ⑥ tsc ＋ layers ───────────────────────── */
let tscExit = null;
let tscTail = '';
try {
  const out = execFileSync(NODE, [path.join(APP, 'node_modules', 'typescript', 'lib', 'tsc.js'), '-p', path.join(APP, 'tsconfig.build.json')], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  tscExit = 0;
  tscTail = out.trim().split('\n').slice(-3).join(' | ');
} catch (error) {
  tscExit = error.status ?? 1;
  tscTail = `${String(error.stdout ?? '')}${String(error.stderr ?? '')}`.trim().split('\n').slice(-6).join(' | ');
}
const layers = await import(pathToFileURL(path.join(APP, 'scripts', 'check-layers.mjs')).href);
const layersReading = layers.checkLayers(ROOT);
check(
  '⑥ tsc exit 0 ＋ check-layers 零违规',
  tscExit === 0 && layersReading.error === null && layersReading.violations.length === 0,
  `tsc exit=${String(tscExit)}${tscTail === '' ? '（无输出）' : `；尾=${JSON.stringify(tscTail)}`}`
    + `；layers violations=${String(layersReading.violations.length)} error=${JSON.stringify(layersReading.error)}`
    + `；未解析相对 import=${String(layersReading.stats.unresolvedRelative.length)}`,
);

/* ───────────────────────── 纪律指纹（D8） ───────────────────────── */
const FINGERPRINT_FILES = [
  'app/src/core/subconscious/sense-importance.ts',
  'app/src/core/numeric/retention-params.ts',
];
for (const rel of FINGERPRINT_FILES) {
  const digest = createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex');
  let gitDiff = 'unavailable';
  try {
    execFileSync('git', ['diff', '--quiet', '--', rel], { cwd: ROOT, stdio: 'ignore' });
    gitDiff = 'unmodified';
  } catch (error) {
    gitDiff = `diff-exit=${String(error.status ?? '?')}`;
  }
  console.log(`指纹 ${rel} sha256=${digest.slice(0, 16)}… git diff --quiet ⇒ ${gitDiff}（未改＝不改曲线／不改排序）`);
}

/* ───────────────────────── 收口 ───────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H147 判据=${String(results.length)} 通过=${String(results.length - failed.length)} 红=${String(failed.length)}`);
for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H147 PASS' : 'H147 FAIL');
process.exit(failed.length === 0 ? 0 : 1);
