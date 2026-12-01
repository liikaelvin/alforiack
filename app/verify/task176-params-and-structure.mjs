#!/usr/bin/env node
/**
 * app/verify/task176-params-and-structure.mjs —— verifier 自建（`task-176`）
 * 覆盖：① 参数表 29→31 逐项 diff（独立第二侧＝`team/spec-param-29.md`）
 *       ② 计数常量（scope.ts 真身，经 dist 读）
 *       ④ §4 结构决定（T3–T7 域 vs 产出；独立对比）
 *       ⑫ 既有红：单函数 ≤ 80 行的**独立**复算（不跑被验方的 check-code-health —— 它会写盘）
 * 单进程；只读；不 import 被验方脚本。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const rows = [];
const push = (id, ok, detail) => { rows.push({ id, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };
const invalid = [];
const norm = (s) => String(s).replace(/−/g, '-').replace(/\+/g, '');

// ─────────────── ① 参数表 diff ───────────────
const spec = readFileSync(join(ROOT, 'team', 'spec-param-29.md'), 'utf8');
const specRows = new Map();
let lastRange = '';
let lastAuth = '';
for (const line of spec.split(/\r?\n/)) {
  const m = line.match(/^\|\s*(\d+)\s*\|/u);
  if (m === null) continue;
  const c = line.split('|').map((s) => s.trim());
  const idx = Number(c[1]);
  const id = (c[3] ?? '').replace(/`/gu, '');
  let rangeText = (c[5] ?? '').replace(/\*\*/gu, '');
  const status = (c[6] ?? '').replace(/\*\*/gu, '').replace(/[（(].*$/u, '').trim();
  let auth = (c[8] ?? '').replace(/\*\*/gu, '');
  if (/同上|同（/u.test(rangeText)) rangeText = lastRange; else lastRange = rangeText;
  if (/同上|同（/u.test(auth)) auth = lastAuth; else lastAuth = auth;
  const rm = norm(rangeText).match(/(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)/u);
  specRows.set(idx, { id, status, auth, lo: rm ? Number(rm[1]) : null, hi: rm ? Number(rm[2]) : null });
}
const pj = JSON.parse(readFileSync(join(ROOT, 'app', 'data', 'parameters.json'), 'utf8'));
const P = pj.parameters;
console.log(`[GUARD] spec 行解析=${String(specRows.size)}；json 行解析=${String(P.length)}（DF-013：>0）`);
if (specRows.size !== 29 || P.length !== 31) { invalid.push('①'); }
const indices = P.map((p) => Number(p.index));
const contiguous = indices.every((v, i) => v === i + 1);
push('①-a 参数表项数＝31 且 index 连续 1..31', P.length === 31 && contiguous, `项数=${String(P.length)};连续=${String(contiguous)};首末=${String(indices[0])}..${String(indices[indices.length - 1])}`);
const ids29 = P.slice(0, 29).map((p) => p.id);
const specIds = [...specRows.keys()].sort((a, b) => a - b).map((k) => specRows.get(k).id);
const idDiff = specIds.filter((v, i) => ids29[i] !== v);
push('①-b 既有 29 行的 id 与独立依据面（`spec-param-29.md`）逐项一致', idDiff.length === 0 && ids29.length === 29, `逐项差异=${JSON.stringify(idDiff)}`);
const rangeDiff = [];
const statusDiff = [];
for (const p of P.slice(0, 29)) {
  const s = specRows.get(Number(p.index));
  if (s === undefined) { rangeDiff.push(`#${p.index} spec 无行`); continue; }
  const st = String(p.rangeStatus ?? '').replace(/[（(].*$/u, '').trim();
  if (st !== s.status) statusDiff.push(`#${p.index}:${st}≠${s.status}`);
  if (s.lo === null) { if (p.range !== null) rangeDiff.push(`#${p.index} spec 无值域但 json=${JSON.stringify(p.range)}`); }
  else if (!Array.isArray(p.range) || p.range[0] !== s.lo || p.range[1] !== s.hi) rangeDiff.push(`#${p.index} json=${JSON.stringify(p.range)}≠spec=[${String(s.lo)},${String(s.hi)}]`);
}
push('①-c 既有 29 行的 range／rangeStatus 与依据面逐项一致', rangeDiff.length === 0 && statusDiff.length === 0, `range 差异=${JSON.stringify(rangeDiff)};status 差异=${JSON.stringify(statusDiff)}`);
const newRows = P.slice(29);
const expectNew = [
  { index: 30, id: 'env_nature', values: ['海洋性', '内陆平原', '高纬', '山地'] },
  { index: 31, id: 'env_civ', values: ['城市', '乡镇', '孤居', '府邸'] },
];
const newBad = [];
for (let i = 0; i < 2; i += 1) {
  const r = newRows[i]; const e = expectNew[i];
  if (r === undefined) { newBad.push(`#${e.index} 缺行`); continue; }
  if (Number(r.index) !== e.index) newBad.push(`index=${String(r.index)}≠${e.index}`);
  if (r.id !== e.id) newBad.push(`id=${String(r.id)}≠${e.id}`);
  if (r.group !== '世界') newBad.push(`group=${String(r.group)}≠世界`);
  if (r.hasNumberedCell !== false) newBad.push('hasNumberedCell≠false');
  if (r.range !== null) newBad.push(`range=${JSON.stringify(r.range)}≠null`);
  if (r.idAuthority !== '团队构造 · 文档未载') newBad.push(`idAuthority=${String(r.idAuthority)}`);
  if (!Array.isArray(r.values) || r.values.length !== 4 || r.values.some((v, k) => v !== e.values[k])) newBad.push(`values=${JSON.stringify(r.values)}`);
  if (!/世界标签库/u.test(String(r.source)) || !/L\d+/u.test(String(r.source))) newBad.push(`source 未引世界标签库行号：${String(r.source)}`);
}
push('①-d 新增恰 2 行且字段合乎规格（id/group/values 4 值/hasNumberedCell=false/idAuthority/source 引世界标签库行号）', newRows.length === 2 && newBad.length === 0, `新增行数=${String(newRows.length)};字段问题=${JSON.stringify(newBad)}`);
const kinds = P.reduce((a, p) => { a[p.kind] = (a[p.kind] ?? 0) + 1; return a; }, {});
const numbered = P.filter((p) => p.hasNumberedCell === true).length;
push('①-e `_counts` 与行内一致性（initialParamCount=31／numbered=28／kind 分布 28+1+2）',
  pj._counts?.initialParamCount === 31 && pj._counts?.numberedParamCount === 28 && kinds['number-cell'] === 28 && kinds.rule === 1 && kinds.enum === 2 && numbered === 28,
  `_counts=${JSON.stringify({ i: pj._counts?.initialParamCount, n: pj._counts?.numberedParamCount })};kinds=${JSON.stringify(kinds)};hasNumberedCell=true 数=${String(numbered)}`);
// 结构证据：新行只在尾部（既有 29 行未被插入/重排）
const rawLines = readFileSync(join(ROOT, 'app', 'data', 'parameters.json'), 'utf8').split(/\r?\n/u);
const lineOf = (idx) => rawLines.findIndex((l) => new RegExp(`"index":\\s*${String(idx)}\\b`, 'u').test(l)) + 1;
const ln = [lineOf(29), lineOf(30), lineOf(31)];
push('①-f 结构：新行追加在尾（#29 行号 < #30 < #31，无插入重排）', ln[0] > 0 && ln[1] > ln[0] && ln[2] > ln[1], `#29→L${String(ln[0])};#30→L${String(ln[1])};#31→L${String(ln[2])}（共 ${String(rawLines.length)} 行）`);

// ─────────────── ② 计数常量 ＋ ④ 结构决定 ───────────────
const scope = await import(new URL('../dist/core/compile/scope.js', import.meta.url).href);
const chain = await import(new URL('../dist/core/compile/chain.js', import.meta.url).href);
const world = await import(new URL('../dist/core/compile/world.js', import.meta.url).href);
push('② 计数常量（经 dist 读；真身 scope.ts）',
  scope.INITIAL_PARAM_COUNT === 31 && scope.NUMBERED_PARAM_COUNT === 28 && JSON.stringify(scope.RULE_PARAM_IDS) === '["aff_drift_band"]' && scope.PRODUCTION_COUNT === 32 && scope.DERIVED_FROM_ARCHIVE_COUNT === 29 && scope.countsAreConsistent() === true,
  `INITIAL=${String(scope.INITIAL_PARAM_COUNT)};NUMBERED=${String(scope.NUMBERED_PARAM_COUNT)};RULE=${JSON.stringify(scope.RULE_PARAM_IDS)};32=${String(scope.PRODUCTION_COUNT)};DERIVED=${String(scope.DERIVED_FROM_ARCHIVE_COUNT)};自洽=${String(scope.countsAreConsistent())}`);
const registry = readJsonSafe('app/data/parameters.json').parameters;
function readJsonSafe(rel) { return JSON.parse(readFileSync(join(ROOT, rel), 'utf8')); }
const archiveRegistry = registry.filter((s) => !world.isWorldParamId(s.id));
const archIds = archiveRegistry.map((s) => s.id);
push('④-a 域「由档案推演的那一段」恰 29 项，且与 `spec-param-29.md` 的 29 个 id 逐项相同',
  archiveRegistry.length === 29 && archIds.every((v, i) => v === specIds[i]),
  `archiveRegistry=${String(archiveRegistry.length)};逐项差异=${JSON.stringify(specIds.filter((v, i) => archIds[i] !== v))}`);
const extraction = readJsonSafe('app/data/extraction.sample-recorded.json');
const archive = readJsonSafe('app/data/archive.sample.json');
const out31 = chain.compileChain({ archive, extraction, registry, independentSetCount: 32 });
push('④-b 产出**遍历完整注册表 31 项**（不是 29）', out31.parameters.length === 31 && out31.parameters.filter((p) => world.isWorldParamId(p.id)).length === 2,
  `产出项数=${String(out31.parameters.length)};其中世界两维=${String(out31.parameters.filter((p) => world.isWorldParamId(p.id)).length)};counts.params=${String(out31.counts?.params)}`);
const t6 = (out31.checks ?? []).find((c) => c.id === 'T6');
push('④-c T6 的域仍写「29 项」且 detail 报 29（判据条数与强度未变）',
  t6 !== undefined && /29 项/u.test(t6.title) && /^29 项/u.test(String(t6.detail)),
  `T6.title=${JSON.stringify(t6?.title)};T6.detail=${JSON.stringify(t6?.detail)};T6.status=${String(t6?.status)}`);
const worldProd = out31.parameters.filter((p) => world.isWorldParamId(p.id));
push('④-d 世界两维在产出里 **value=null 且无档案覆盖率**（未被要求有档案证据 ⇒ 未变相改严）',
  worldProd.every((p) => p.value === null && Array.isArray(p.coverage) && p.coverage.length === 0),
  `世界产出=${JSON.stringify(worldProd.map((p) => ({ id: p.id, value: p.value, coverage: p.coverage })))}`);
const archProd = out31.parameters.filter((p) => !world.isWorldParamId(p.id));
push('④-e 29 项产出仍按覆盖率分类（域未被放宽：29 项一项不少）',
  archProd.length === 29 && archProd.every((p) => Array.isArray(p.coverage) && p.coverage.length >= 0),
  `非世界产出=${String(archProd.length)};有覆盖率类别的=${String(archProd.filter((p) => p.coverage.length > 0).length)}`);

// ─────────────── ⑫ 单函数 ≤ 80 行的独立复算（不跑被验方的 check-code-health） ───────────────
import { readdirSync, statSync } from 'node:fs';
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    const s = statSync(p);
    if (s.isDirectory()) { if (!['node_modules', 'dist'].includes(n)) walk(p); }
    else if (n.endsWith('.ts') && !n.endsWith('.d.ts')) files.push(p);
  }
})(join(ROOT, 'app', 'src'));
let fnCount = 0; const over = [];
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split(/\r?\n/u);
  let i = 0;
  while (i < lines.length) {
    const m = lines[i].match(/^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)/u);
    if (m !== null) {
      let depth = 0; let end = i; let seen = false;
      for (let k = i; k < lines.length; k += 1) {
        for (const ch of lines[k]) { if (ch === '{') { depth += 1; seen = true; } else if (ch === '}') depth -= 1; }
        if (seen && depth === 0) { end = k; break; }
      }
      const len = end - i + 1;
      fnCount += 1;
      if (len > 80) over.push({ f: f.slice(ROOT.length + 1).replace(/\\/gu, '/'), name: m[1], line: i + 1, len });
      i = end + 1; continue;
    }
    i += 1;
  }
}
if (fnCount === 0) invalid.push('⑫');
console.log(`[GUARD] 单函数复算：文件=${String(files.length)}；函数=${String(fnCount)}（DF-013：>0）`);
push('⑫ 单函数 ≤ 80 行的独立复算（口径：`function` 声明＋花括号配平；不是 `check-code-health` 的解析器）',
  over.length === 0,
  `超 80 行者=${JSON.stringify(over)}`);

console.log(`[summary] 项=${String(rows.length)} PASS=${String(rows.filter((r) => r.ok).length)} FAIL=${String(rows.filter((r) => !r.ok).length)} 无效节=${JSON.stringify(invalid)}`);
process.exitCode = invalid.length > 0 ? 3 : rows.some((r) => !r.ok) ? 1 : 0;
