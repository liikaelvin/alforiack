#!/usr/bin/env node
/**
 * scripts/build-create-axes.mjs —— **建档案页的 13 根轴数据内联器**（R40）
 *
 * 为什么有这一件：页面 `team/ui/create.html` 是 `file://` 直开的静态页（不能 fetch），
 * 而轴的 id／问句／端点词**唯一权威**是 `app/data/preset-axis.json`（RULES §0.1）。
 * ⇒ 由本脚本从数据件读、生成页面里那段内联数据（BEGIN/END 标记之间），**页面不手抄任何轴数据**。
 *
 * 轴的来源（13 根，逐条来自数据件，不写死）：
 * - `axes[]`（S1–S8）＝关系层 6 根（S1–S6）＋ 底色层 2 根（S7–S8）——分组见数据件 `_schema` 首句；
 * - `personalityAxes[]`（P1–P5）＝性格层 5 根。
 *
 * 端点词（每个轴两端各一个）：
 * 1. `poles.left/right.semantics`（数据件给了就逐字用）；
 * 2. 该键缺 ⇒ 从 `app/data/parameters.json` 该 `paramId` 行的 `range:[min,max]` 取两端（写成 `区间 min＝…`／`区间 max＝…`）；
 * 3. 仍没有（参数无区间／无行）⇒ 写 `端点待定`（**不编**）。
 *
 * 〔R41〕**端点词只取词，不取工程括注**：性格层 P1–P5 的 `semantics` 原文尾部带着程序注释
 * （`（低神经质＝区间 min）` 之类，10 处，见 `_tmp/r41/data-issues.md`）——那是数据件写给实现的，
 * 不该出现在界面上。⇒ 本脚本在**取值这一步**剥掉尾部「含 `区间 min|max` 的全角括注」，
 * **数据件一字不动**（问题清单交所有者）；被剥的括注原样留在 `AXES[].trim` 里备查，
 * 且构完后断言「任何端点词都不再含 `区间 min|max`」，违反了就抛（fail loud）。
 *
 * 每条轴带 `src`：数据件里 id／question／左极／右极的**行号**（读数与报告据此复算，不写死行号）。
 *
 * 用法：`node app/scripts/build-create-axes.mjs [--check]`
 * - 默认：重写 `team/ui/create.html` 的 BEGIN/END 标记区（标记外一字不动）；
 * - `--check`：只比对，页面与数据件不同步 ⇒ exit 1（不写盘）；
 * - 附 `--json <path>`：把同一份清单（含行号）落成 JSON，供读数件引用。
 */
import { readFileSync, writeFileSync } from 'node:fs';

/* 缺省即产品口径；三个 `--preset／--params／--page` 只给**负控制与副本**用
   （拿真件之外的副本走同一条闸，证明「端点词回退」与「端点待定」两条支路真的会走）。 */
const argOfEarly = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? fallback : process.argv[at + 1];
};
const PRESET_FILE = argOfEarly('preset', 'app/data/preset-axis.json');
const PARAMS_FILE = argOfEarly('params', 'app/data/parameters.json');
const PAGE_FILE = argOfEarly('page', 'team/ui/create.html');
const BEGIN = '/* ── BEGIN AXES-INLINE（app/scripts/build-create-axes.mjs 生成，勿手改）── */';
const END = '/* ── END AXES-INLINE ── */';

const argv = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = argv.indexOf(name);
  return i < 0 ? fallback : argv[i + 1];
};
const checkOnly = argv.includes('--check');

/** 文本里第 `at` 个字符所在的行号（1 起）。 */
const lineAt = (text, at) => text.slice(0, at).split('\n').length;
/** 某个 JSON 片段（`needle`）首次出现的行号；找不到 ⇒ 抛（不写凭空的行号）。 */
function lineOf(text, needle, label) {
  const at = text.indexOf(needle);
  if (at < 0) throw new Error(`[build-create-axes] ${PRESET_FILE} 里查不到「${label}」（needle=${JSON.stringify(needle)}）—— 行号不许凭空写`);
  return lineAt(text, at);
}

const presetText = readFileSync(PRESET_FILE, 'utf8').replace(/^\uFEFF/u, '');
const preset = JSON.parse(presetText);
const paramsText = readFileSync(PARAMS_FILE, 'utf8').replace(/^\uFEFF/u, '');
const params = JSON.parse(paramsText);

const paramIndex = new Map();
for (const row of params.parameters) {
  const at = paramsText.indexOf(`"id": ${JSON.stringify(row.id)}`);
  paramIndex.set(row.id, { range: Array.isArray(row.range) ? row.range : null, line: at < 0 ? null : lineAt(paramsText, at) });
}

/** 尾部工程括注（全角括注里出现「区间 min／区间 max」）——界面不显示，只在 `trim` 留痕。 */
const ENGINEERING_NOTE = /\s*（[^（）]*区间\s*(?:min|max)[^（）]*）\s*$/u;

/** 语义串 ⇒ 端点词（去尾部工程括注）。`note` 非 null 即被剥掉的那一段。 */
function endpointWordOf(semantics) {
  const note = ENGINEERING_NOTE.exec(semantics);
  if (note === null) return { text: semantics, note: null };
  const text = semantics.slice(0, note.index).trim();
  if (text === '') return { text: semantics, note: null }; /* 剥完就空 ⇒ 宁可原样露出来，也不出空端点词 */
  return { text, note: note[0].trim() };
}

/** 某一端的端点词：数据件语义 → 参数区间 → 「端点待定」。 */
function endpointOf(pole, side, axisId, paramId) {
  const semantics = pole === undefined || pole === null ? undefined : pole.semantics;
  if (typeof semantics === 'string' && semantics.trim() !== '') {
    const needle = `"semantics": ${JSON.stringify(semantics)}`;
    const word = endpointWordOf(semantics);
    return { text: word.text, note: word.note, from: `${PRESET_FILE}:${String(lineOf(presetText, needle, `${axisId}.poles.${side}.semantics`))}` };
  }
  const param = paramIndex.get(paramId);
  if (param !== undefined && param.range !== null && param.range.length === 2 && param.line !== null) {
    const [min, max] = param.range;
    return { text: side === 'left' ? `区间 min＝${String(min)}` : `区间 max＝${String(max)}`, note: null, from: `${PARAMS_FILE}:${String(param.line)}（${paramId}.range）` };
  }
  return { text: '端点待定', note: null, from: `数据件未给端点词（${PRESET_FILE} poles.${side}.semantics 缺；${PARAMS_FILE} 该参数无区间）` };
}

/**
 * 一根轴一行。`group`：S1–S6＝rel（关系层）、S7–S8＝base（底色层）、P1–P5＝per（性格层）
 * —— 分组口径逐字取 `preset-axis.json:_schema` 首句（「S1–S6＝关系层，S7–S8＝底色层」）。
 */
function rowOf(entry, group, sourceBlock) {
  const id = entry.id;
  const question = entry.question;
  const paramId = entry.paramId;
  if (typeof id !== 'string' || typeof question !== 'string' || typeof paramId !== 'string') {
    throw new Error(`[build-create-axes] ${sourceBlock} 里有轴缺 id／question／paramId：${JSON.stringify(entry).slice(0, 120)}`);
  }
  const left = endpointOf(entry.poles && entry.poles.left, 'left', id, paramId);
  const right = endpointOf(entry.poles && entry.poles.right, 'right', id, paramId);
  const row = {
    group,
    code: id,
    param: paramId,
    q: question,
    left: left.text,
    right: right.text,
    src: {
      axis: `${PRESET_FILE}:${String(lineOf(presetText, `"id": ${JSON.stringify(id)}`, id))}`,
      question: `${PRESET_FILE}:${String(lineOf(presetText, `"question": ${JSON.stringify(question)}`, `${id}.question`))}`,
      left: left.from,
      right: right.from,
    },
  };
  /* `trim`（被剥掉的括注原文）只随 `--json` 清单落盘备查，**不进页面**：
     页面内联块里一出现「区间 min／max」就没人说得清是不是又漏渲染了。 */
  const trimmed = {};
  if (left.note !== null) trimmed.left = left.note;
  if (right.note !== null) trimmed.right = right.note;
  if (Object.keys(trimmed).length > 0) row.trim = trimmed;
  return row;
}

const axes = [];
for (const [index, entry] of preset.axes.entries()) {
  const group = index < 6 ? 'rel' : 'base';
  axes.push(rowOf(entry, group, `axes[${String(index)}]`));
}
for (const [index, entry] of preset.personalityAxes.entries()) {
  axes.push(rowOf(entry, 'per', `personalityAxes[${String(index)}]`));
}

const counts = { rel: 0, base: 0, per: 0 };
for (const row of axes) counts[row.group] += 1;
if (counts.rel !== 6 || counts.base !== 2 || counts.per !== 5 || axes.length !== 13) {
  throw new Error(`[build-create-axes] 轴分组数与产品 13 根不符：${JSON.stringify(counts)}（总 ${String(axes.length)}；期望 6／2／5＝13）`);
}
const pending = axes.filter((row) => row.left === '端点待定' || row.right === '端点待定').map((row) => row.code);

/* 〔R41〕界面口径：端点词里不许再出现工程括注（数据件里那 10 处已被剥到 `trim`）。违反即抛。 */
const dirty = [];
for (const row of axes) {
  for (const side of ['left', 'right']) {
    if (/区间\s*(?:min|max)/u.test(row[side])) dirty.push(`${row.code}.${side}`);
  }
}
if (dirty.length > 0) throw new Error(`[build-create-axes] 端点词里仍有工程括注：${dirty.join('、')}（只允许留在 AXES[].trim）`);
const trimmedNotes = [];
for (const row of axes) {
  if (row.trim === undefined) continue;
  if (row.trim.left !== undefined) trimmedNotes.push(`${row.code}.left`);
  if (row.trim.right !== undefined) trimmedNotes.push(`${row.code}.right`);
}

/* 页面里只放界面要用的键（`trim` 是审计痕迹，只进 `--json` 清单）。 */
const pageAxes = axes.map((row) => {
  const copy = { group: row.group, code: row.code, param: row.param, q: row.q, left: row.left, right: row.right, src: row.src };
  return copy;
});

const block = [
  BEGIN,
  `  /* 来源：${PRESET_FILE}（${String(preset.version)}）＋ ${PARAMS_FILE}（端点词缺项时取区间）；共 ${String(axes.length)} 根（关系 6／底色 2／性格 5）。`,
  '     本段由 `app/scripts/build-create-axes.mjs` 生成，改数据件后重跑，勿手改。 */',
  `  var AXES = ${JSON.stringify(pageAxes, null, 4).replace(/\n/g, '\n  ')};`,
  `  var AXES_META = { source: ${JSON.stringify(PRESET_FILE)}, version: ${JSON.stringify(preset.version)}, count: ${String(axes.length)}, groups: ${JSON.stringify(counts)}, endpointPending: ${JSON.stringify(pending)} };`,
  `  ${END}`,
].join('\n');

const page = readFileSync(PAGE_FILE, 'utf8');
const beginAt = page.indexOf(BEGIN);
const endAt = page.indexOf(END);
if (beginAt < 0 || endAt < 0 || endAt < beginAt) throw new Error(`[build-create-axes] ${PAGE_FILE} 里缺 BEGIN/END AXES-INLINE 标记`);
const next = page.slice(0, beginAt) + block + page.slice(endAt + END.length);

const jsonPath = argOf('--json', null);
if (jsonPath !== null) {
  writeFileSync(jsonPath, `${JSON.stringify({ file: PRESET_FILE, paramsFile: PARAMS_FILE, version: preset.version, count: axes.length, groups: counts, endpointPending: pending, axes }, null, 2)}\n`);
}

if (checkOnly) {
  if (next !== page) {
    process.stdout.write(`[build-create-axes] --check：页面与数据件不同步（${PAGE_FILE} 需重跑本脚本）\n`);
    process.exit(1);
  }
  process.stdout.write(`[build-create-axes] --check：同步（${String(axes.length)} 根；端点待定 ${String(pending.length)} 根；剥掉工程括注 ${String(trimmedNotes.length)} 处）\n`);
  process.exit(0);
}
writeFileSync(PAGE_FILE, next);
process.stdout.write(`[build-create-axes] 写入 ${PAGE_FILE}：${String(axes.length)} 根（rel ${String(counts.rel)}／base ${String(counts.base)}／per ${String(counts.per)}），端点待定 ${String(pending.length)} 根，剥掉工程括注 ${String(trimmedNotes.length)} 处${jsonPath === null ? '' : `；清单 ${jsonPath}`}\n`);
for (const row of axes) process.stdout.write(`  ${row.code} ${row.param} ｜${row.q} ｜${row.left} ↔ ${row.right} ｜${row.src.axis}\n`);
