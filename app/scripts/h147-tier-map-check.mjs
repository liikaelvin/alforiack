#!/usr/bin/env node
/**
 * app/scripts/h147-tier-map-check.mjs —— 〔H147·lex〕**按词性定四档**的仪器（读判据②③④）
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json` 出 `app/dist`）：
 *   <node> app/scripts/h147-tier-map-check.mjs
 * 末行 `H147-TIER-MAP PASS` / `FAIL`；任一红 ⇒ exit 1。只读 `app/dist/**`、`app/data/**`、`_tmp/**`。
 *
 * ## 判据（每条读数都打出来）
 * - **① 词性表覆盖 55 个标签**：`tierOfPosTag` 对 `meta.posTags` 每个标签都给档（未定义字母抛）；
 *   逐档计数（`none/low/keyframe/assigned`）与逐标签计数一并打印。
 * - **② MISS 复算 <200**：`_tmp/h144/store.json`（2,043 个意群）逐群用**产品读口** `tierOf(salience, text)` 取档，
 *   取不到即 MISS；基线（`usePosTiers:false`，＝今日装配前）同口径复算，两数都打印。
 * - **③ keyframe 档 >0**：词性表与档表里 `keyframe` 条数各自打印。
 * - **④ 逐词读数**：`我⇒assigned`、`会⇒keyframe`（动词档）、`的/都/在/等⇒none`、`朋友⇒assigned`（entity 表先于词性）、
 *   `开完⇒keyframe`（合并词同标准级）、`时候⇒keyframe`；不存在的词 ⇒ `MISS`（不补默认档）。
 * - **⑤ 装配耗时**：`loadSalienceTierSources()` 冷启动 ≤ 2000 ms（PLAN §2 T2 门）。
 * - **NC**：不传 `posTiers`（`usePosTiers:false`）⇒ ④ 的读数回到基线（`会=undefined`）且 MISS 回到基线数。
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
  'core/memory/token-significance.js',
  'core/memory/token-two-tier.js',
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
const td = await import(dist('core/subconscious/token-dictionary.js'));
const state = await import(dist('core/subconscious/state-file.js'));

const MISSING_LIMIT = 200;
const BASELINE_MISS = 1255; // H147 PLAN §0 F5 的实盘基线（今日装配＝无词性档时的 MISS）
const ASSEMBLY_LIMIT_MS = 2000; // PLAN §2 T2 门

/* ───────────────────────── ① 词性 → 档（55 标签全表） ───────────────────────── */
const dictionary = td.loadTokenDictionary();
const tagRows = dictionary.meta.posTags.map((tag) => ({ tag, tier: wire.tierOfPosTag(tag) }));
const byTier = { none: [], low: [], keyframe: [], assigned: [] };
for (const row of tagRows) byTier[row.tier].push(row.tag);
let undefinedTagCaught = null;
try {
  wire.tierOfPosTag('Qq');
} catch (error) {
  undefinedTagCaught = String(error.message);
}
check(
  '① 55 个词性标签全部有档（未定义字母抛，不静默落 low）',
  tagRows.length === 55 && tagRows.every((row) => typeof row.tier === 'string') && undefinedTagCaught !== null,
  `标签 ${String(tagRows.length)} 个：`
    + Object.entries(byTier).map(([tier, tags]) => `${tier}=${String(tags.length)}${tags.length === 0 ? '' : `[${tags.join(',')}]`}`).join('；')
    + `；未定义标签 Qq ⇒ 抛＝${JSON.stringify(undefinedTagCaught)}`,
);

/* ───────────────────────── 装配（产品同一份） ───────────────────────── */
const started = Date.now();
const reading = wire.loadSalienceTierSources();
const assemblyMs = Date.now() - started;
const salience = reading.salience;
const tierOfText = (text) => tsig.tierOf(salience, text);

/* ───────────────────────── ③ keyframe >0 ───────────────────────── */
check(
  '③ keyframe 档条数 >0（词性表与档表两处读数）',
  reading.posTierCounts.keyframe > 0 && reading.tierCounts.keyframe > 0,
  `词性表 ${String(reading.posTierForms)} 条：${JSON.stringify(reading.posTierCounts)}`
    + `；档表 ${String(reading.tableRecords)} 条：${JSON.stringify(reading.tierCounts)}`
    + `；合并词无词性 ${String(reading.mergedWithoutPos)} 条（不进表，pending mem.merged_word_pos_source）`,
);

/* ───────────────────────── ④ 逐词读数 ───────────────────────── */
const PROBES = [
  ['我', 'assigned'],
  ['会', 'keyframe'],
  ['的', 'none'],
  ['都', 'none'],
  ['在', 'none'],
  ['等', 'none'],
  ['时候', 'keyframe'],
  ['朋友', 'assigned'],
  ['开完', 'keyframe'],
];
const probeRows = PROBES.map(([word, want]) => ({ word, want, got: tierOfText(word) ?? 'MISS' }));
const probeBad = probeRows.filter((row) => row.got !== row.want);
check(
  '④ 我⇒assigned；会⇒keyframe（动词档）；的/都/在/等⇒none；朋友⇒assigned；开完⇒keyframe',
  probeBad.length === 0,
  probeRows.map((row) => `${row.word}⇒${row.got}${row.got === row.want ? '' : `（期望 ${row.want}）`}`).join('；')
    + `；不存在的词「坨坨坨」⇒${tierOfText('坨坨坨') ?? 'MISS'}`,
);
const conflictRows = reading.posTierConflicts;
console.log(`词性 vs 粗表判定不一致 ${String(conflictRows.length)} 处（逐条打印，不静默）`
  + (conflictRows.length === 0 ? '' : `：${JSON.stringify(conflictRows.slice(0, 40))}`));

/* ───────────────────────── ② MISS 复算（store 2,043 群） ───────────────────────── */
const STORE = path.join(ROOT, '_tmp', 'h144', 'store.json');
const real = state.readSubconsciousState(STORE);
const groupTexts = real.store.senseGroups.map((group) => group.text);
const missOf = (table) => groupTexts.filter((text) => tsig.tierOf(table, text) === undefined).map((text) => text);
const missNew = missOf(salience);
const missCounts = {};
for (const text of missNew) missCounts[text] = (missCounts[text] ?? 0) + 1;
const topMiss = Object.entries(missCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
const baseline = wire.loadSalienceTierSources({ usePosTiers: false });
const missBase = missOf(baseline.salience);
check(
  `② MISS 复算 ${String(missNew.length)} < ${String(MISSING_LIMIT)}（判据②；基线 ${String(missBase.length)}）`,
  missNew.length < MISSING_LIMIT,
  `store=${path.relative(ROOT, STORE).split(path.sep).join('/')} 意群=${String(groupTexts.length)}`
    + `；新（含词性档）MISS=${String(missNew.length)}；旧（无词性档）MISS=${String(missBase.length)}`
    + `；新 MISS 明细=${JSON.stringify(topMiss)}`,
);

/* ───────────────────────── ⑤ 装配耗时 ───────────────────────── */
check(
  `⑤ 装配冷启动 ${String(assemblyMs)} ms ≤ ${String(ASSEMBLY_LIMIT_MS)} ms（PLAN §2 T2 门）`,
  assemblyMs <= ASSEMBLY_LIMIT_MS,
  `loadSalienceTierSources() 一次：${String(assemblyMs)} ms；档表 ${String(reading.tableRecords)} 条；词性表 ${String(reading.posTierForms)} 条`
    + `；读数 assemblyMs=${String(reading.assemblyMs)} ms；pending=${JSON.stringify(reading.pending)}`,
);

/* ───────────────────────── NC：不传 posTiers ⇒ 回到基线 ───────────────────────── */
nc(
  'NC 不传 posTiers ⇒ 会 回落 undefined 且 MISS 回到基线数',
  tsig.tierOf(baseline.salience, '会') === undefined
    && missBase.length === BASELINE_MISS
    && missBase.length > missNew.length,
  `无词性档时：档表 ${String(baseline.tableRecords)} 条；会⇒${tsig.tierOf(baseline.salience, '会') ?? 'undefined'}`
    + `；MISS=${String(missBase.length)}（PLAN §0 F5 基线 ${String(BASELINE_MISS)}，一致=${String(missBase.length === BASELINE_MISS)}）`,
);

/* ───────────────────────── 收口 ───────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H147-TIER-MAP 判据=${String(results.length)} 通过=${String(results.length - failed.length)} 红=${String(failed.length)}`);
for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H147-TIER-MAP PASS' : 'H147-TIER-MAP FAIL');
process.exit(failed.length === 0 ? 0 : 1);
