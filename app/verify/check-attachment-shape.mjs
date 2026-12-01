#!/usr/bin/env node
/**
 * check-attachment-shape.mjs —— `task-40` 独立验收仪器（verifier 自建，**不引用** `check-stage35.mjs`）
 *
 * 冻结判据（Lead 动手前冻结；本脚本不得改判据、不得加试，I-001）：
 * - V1 四类名与 `team/values-proposal-q005-attach.md` §六 第 39 行**逐字一致**（期望名**硬编码在下方**，不从实现 import）；
 * - V2 两坐标在场且值域＝`0 – 1`；两坐标**性质栏不同**（不同 ⇒ PASS；相同 ⇒ 只报事实 FACT，不据此判不通过）；
 * - V3 留档内**数值型 JSON 值＝0 处**（三重口径：JSON 解析后按类型走查／原文正则 `:\s*-?\d`／字符串感知扫描）；
 * - V4 空真护栏：**无出厂值时「落在值域内」空真 ⇒ 该步判 VACUOUS，不计为证据**；
 * - V5 追加式导出：结构级（新增块自足）＋契约级（下游 import 名仍在）＋行为级（与**变更前留档**逐字节）；
 *      ⚠️ **文本级**「既有 export 语句一字未动」需变更前文本（本工作区**无 VCS**）⇒ 该点单列**无法判定**；
 * - V6 四条缺口在场且指向 Q-011(暂缓)／G-028；**不得写成已完成**。
 *
 * 三态口径（照 `team/spec-ui.md` §3 通用条文）：通过／不通过／无法判定；**无法判定不得写成通过**。
 * 单进程、零 spawn（R-005）；只用 node:fs / node:crypto。退出码：0 全过 · 1 有 FAIL · 2 有无法判定 · 3 有步骤无效 · 9 用法错。
 *
 * 用法：node check-attachment-shape.mjs [--attachment=<p>] [--barrel=<p>] [--data=<p>]
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => {
  const eq = argv.find((a) => a.startsWith(`--${k}=`));
  if (eq !== undefined) return eq.slice(k.length + 3);
  const i = argv.indexOf(`--${k}`);
  const v = i === -1 ? undefined : argv[i + 1];
  return v === undefined || v.startsWith('--') ? d : v;
};
const P_ATTACH = opt('attachment', `${WS}/app/src/core/compile/attachment.ts`);
const P_BARREL = opt('barrel', `${WS}/app/src/core/compile/index.ts`);
const P_DATA = opt('data', `${WS}/app/data/stage35-attachment-shape.json`);

// ── V1/V2/V6 的期望值（**独立硬编码**；出处见冻结判据）──
const EXPECTED_TYPES = ['安全', '迷恋', '回避-轻视', '恐惧-回避']; // team/values-proposal-q005-attach.md §六 第 39 行
const EXPECTED_COORDS = ['aff_attach_anx', 'aff_attach_avo'];
const EXPECTED_RANGE = '0 – 1';
const EXPECTED_GAPS = ['Q-011', 'G-028', 'G-008', '未载·类↔坐标映射'];

const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

for (const [label, p] of [['attachment', P_ATTACH], ['barrel', P_BARREL], ['data', P_DATA]]) {
  if (!existsSync(p)) { push('输入', '无效', `${label} 不存在：${p}`); }
}
if (out.length > 0) { console.log(out.map((r) => `${r.mark}  ${r.id}  ${r.detail}`).join('\n')); process.exit(3); }

const attachRaw = readFileSync(P_ATTACH, 'utf8');
const barrelRaw = readFileSync(P_BARREL, 'utf8');
const dataRaw = readFileSync(P_DATA, 'utf8');
let rec;
try { rec = JSON.parse(dataRaw); } catch (e) { push('输入', '无效', `留档不是合法 JSON：${String(e.message)}`); }
if (out.length > 0) { console.log(out.map((r) => `${r.mark}  ${r.id}  ${r.detail}`).join('\n')); process.exit(3); }

console.log(`[指纹] attachment.ts=${sha(Buffer.from(attachRaw))}`);
console.log(`[指纹] index.ts=${sha(Buffer.from(barrelRaw))}`);
console.log(`[指纹] 留档=${sha(Buffer.from(dataRaw))}`);

// ── V1：四类名逐字一致（源 ＋ 留档两侧）──
const srcTypes = (attachRaw.match(/ATTACHMENT_TYPE_NAMES\s*=\s*\[([^\]]*)\]/s)?.[1] ?? '')
  .split(',').map((s) => s.trim()).filter((s) => s !== '').map((s) => s.replace(/^['"`]|['"`]$/g, ''));
const recTypes = Array.isArray(rec.types) ? rec.types : [];
const eqArr = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
push('V1a 源文件四类名', eqArr(srcTypes, EXPECTED_TYPES) ? 'PASS' : 'FAIL', `源=${JSON.stringify(srcTypes)} 期望=${JSON.stringify(EXPECTED_TYPES)}`);
push('V1b 留档四类名', eqArr(recTypes, EXPECTED_TYPES) ? 'PASS' : 'FAIL', `留档=${JSON.stringify(recTypes)}`);

// ── V2：两坐标在场＋值域＋性质 ──
const coords = Array.isArray(rec.coordinates) ? rec.coordinates : [];
const ids = coords.map((c) => c?.id);
push('V2a 两坐标在场(序同)', eqArr(ids, EXPECTED_COORDS) ? 'PASS' : 'FAIL', `留档=${JSON.stringify(ids)}`);
const rangeOk = coords.length === EXPECTED_COORDS.length && coords.every((c) => c?.rangeText === EXPECTED_RANGE);
push('V2b 值域＝`0 – 1`', rangeOk ? 'PASS' : 'FAIL', coords.map((c) => `${String(c?.id)}=${String(c?.rangeText)}`).join(' | '));
const props = coords.map((c) => c?.property);
const propDiff = props.length === 2 && props[0] !== props[1];
push('V2c 两坐标性质栏', propDiff ? 'PASS' : 'FACT', `性质=${JSON.stringify(props)}${propDiff ? '' : ' ⇒ **实现把两者当同性质 ⇒ 按冻结 V2 报事实（不据此判不通过）**'}`);

// ── V3：数值型 JSON 值 ──
// 口径①：JSON 解析后按类型走查（真值语义）
let jsonNumbers = 0, jsonNulls = 0, jsonBools = 0;
(function walk(v) {
  if (v === null) { jsonNulls += 1; return; }
  if (typeof v === 'number') { jsonNumbers += 1; return; }
  if (typeof v === 'boolean') { jsonBools += 1; return; }
  if (Array.isArray(v)) { for (const x of v) walk(x); return; }
  if (typeof v === 'object') { for (const x of Object.values(v)) walk(x); }
})(rec);
// 口径②：原文正则（含字符串内部；与实现口径可对照）
const regexHits = dataRaw.match(/:\s*-?\d/g) ?? [];
// 口径③：字符串感知（在 JSON 字符串外找 `:` + 数字）
let strAware = 0, inStr = false, esc = false;
for (let i = 0; i < dataRaw.length; i += 1) {
  const ch = dataRaw[i];
  if (esc) { esc = false; continue; }
  if (ch === '\\') { esc = true; continue; }
  if (ch === '"') { inStr = !inStr; continue; }
  if (!inStr && ch === ':') {
    let j = i + 1;
    while (j < dataRaw.length && /\s/.test(dataRaw[j])) j += 1;
    if (dataRaw[j] === '"') continue; // 字符串值（如 "0 – 1"）⇒ 不是数值型 JSON 值
    if (/-?\d/.test(dataRaw.slice(j, j + 2))) strAware += 1;
  }
}
push('V3a 数值型 JSON 值＝0', jsonNumbers === 0 ? 'PASS' : 'FAIL', `口径①JSON类型走查 数值=${jsonNumbers}（null=${jsonNulls}／boolean=${jsonBools} 单列，不计入数值）`);
push('V3b 原文正则 `:\\s*-?\\d`', regexHits.length === 0 ? 'PASS' : 'FAIL', `口径②命中=${regexHits.length}${regexHits.length ? `（${regexHits.slice(0, 3).join(',')}）` : ''}`);
push('V3c 字符串感知扫描', strAware === 0 ? 'PASS' : 'FAIL', `口径③（字符串外）命中=${strAware}`);
const slots = [...(rec.defaultTable ?? []).map((r) => r?.defaultValues), ...coords.map((c) => c?.defaultValue)];
const allNullSlots = slots.length > 0 && slots.every((v) => v === null);
push('V3d null 语义＝无值（非 0）', allNullSlots ? 'PASS' : 'FAIL', `${slots.length} 个值槽全为 JSON null；valueReason 在场=${typeof rec.defaultTable?.[0]?.valueReason === 'string'}`);

// ── V4：空真护栏 ──
const hasAnyValue = slots.some((v) => v !== null);
if (!hasAnyValue) {
  push('V4 无值时「落在值域内」', 'VACUOUS', '∃ 值＝0 ⇒ 空真；**不得判通过、不计为证据**（该步无输入 ⇒ 结论落「无法判定」）');
} else {
  const bad = slots.filter((v) => typeof v === 'number' && (v < 0 || v > 1));
  push('V4 有值时「落在值域内」', bad.length === 0 ? 'PASS' : 'FAIL', `有值 ⇒ 该步可判；越界=${bad.length}${bad.length ? `（${bad.slice(0, 3).join(',')}）` : ''}`);
}

// ── V5：追加式导出 ──
const attachBlockNames = [];
for (const m of barrelRaw.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]\.\/attachment\.js['"]/g)) {
  for (const n of m[1].split(',')) { const t = n.trim(); if (t !== '') attachBlockNames.push(t); }
}
const srcExports = [...attachRaw.matchAll(/^export\s+(?:const|function|type|interface)\s+([A-Za-z0-9_$]+)/gm)].map((m) => m[1]);
const missing = srcExports.filter((n) => !attachBlockNames.includes(n));
const extra = attachBlockNames.filter((n) => !srcExports.includes(n));
push('V5a 新增块自足（源导出 vs 桶转出）', missing.length === 0 && extra.length === 0 ? 'PASS' : 'FACT',
  `源导出=${srcExports.length} 个 · 块的转出名=${attachBlockNames.length} 个 · 缺=${JSON.stringify(missing)} · 多=${JSON.stringify(extra)}` +
  (missing.length || extra.length ? ' ⇒ **属"未转出"，不是"既有导出被改"**；冻结 V5 不要求 100% 转出 ⇒ 只报事实、不据此判不通过' : ''));
push('V5b 追加块连续（单一 from attachment.js 的值/类型块）', attachBlockNames.length > 0 ? 'PASS' : 'FAIL',
  `块内不含既有名字＝${attachBlockNames.every((n) => !/^(compileChain|EXTRACTOR_STABILITY_GAP|PRODUCTION_COUNT|countsAreConsistent)$/.test(n))}`);
push('V5c 文本级「既有 export 语句一字未动」', '无法判定', '本工作区**无 VCS**（`.git` 不存在）⇒ 拿不到变更前 `index.ts` 文本；**行为级／契约级不能替代文本级 diff** ⇒ 不得写成通过');

// V5d 契约级：下游 import 的名字必须仍被桶导出
const barrelExports = new Set();
for (const m of barrelRaw.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"][^'"]+['"]/g)) {
  for (const n of m[1].split(',')) { const t = n.trim(); if (t !== '') barrelExports.add(t); }
}
for (const m of barrelRaw.matchAll(/^export\s+(?:const|function|class|type|interface)\s+([A-Za-z0-9_$]+)/gm)) barrelExports.add(m[1]);
const srcRoot = opt('src', `${WS}/app/src`);
const importers = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== 'node_modules' && name !== 'dist') walk(p); continue; }
    if (!name.endsWith('.ts')) continue;
    const t = readFileSync(p, 'utf8');
    for (const m of t.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]*compile\/index\.js)['"]/g)) {
      for (const n of m[1].split(',')) { const x = n.trim().split(/\s+as\s+/)[0].trim(); if (x !== '') importers.push(x); }
    }
  }
})(srcRoot);
const brokenNames = [...new Set(importers)].filter((n) => !barrelExports.has(n));
if (importers.length === 0) {
  push('V5d 契约级：下游 import 名仍在', '无效', '解析出的下游 import 名＝0 ⇒ 判定无效（解析条数=0）');
} else {
  push('V5d 契约级：下游 import 名仍在', brokenNames.length === 0 ? 'PASS' : 'FAIL',
    `下游 import 名 ${new Set(importers).size} 个（${importers.length} 处）· 桶导出 ${barrelExports.size} 个 · 断链=${JSON.stringify(brokenNames)}`);
}

// V5e 行为级（可选）：变更前留档 vs 现 dist 产出，逐字节
const before = opt('before', undefined), after = opt('after', undefined);
if (before !== undefined && after !== undefined) {
  const okFiles = existsSync(before) && existsSync(after);
  if (!okFiles) push('V5e 行为级 diff', '无效', `缺文件 before=${before} after=${after}`);
  else {
    const b = readFileSync(before); const a = readFileSync(after);
    const same = b.equals(a);
    push('V5e 行为级 diff（变更前留档 vs 现产出）', same ? 'PASS' : 'FAIL', same
      ? `逐字节相同（各 ${b.length}B，SHA=${sha(b)}）⇒ 既有导出**语义**未变（**支持证据，不升格为文本级结论**）`
      : `逐字节不同：before=${sha(b)} after=${sha(a)}`);
  }
}

// ── V6：四条缺口在场且指向、且未写成已完成 ──
const gaps = Array.isArray(rec.gaps) ? rec.gaps : [];
const gapIds = gaps.map((g) => g?.id);
const allPresent = EXPECTED_GAPS.every((id) => gapIds.includes(id));
const notDone = Array.isArray(rec.notDone) ? rec.notDone : [];
const doneWords = /已完成|已解决|已实现/;
const wrong = gaps.filter((g) => doneWords.test(String(g?.status ?? '')) || doneWords.test(String(g?.what ?? '')));
const q11 = gaps.find((g) => g?.id === 'Q-011')?.status ?? '';
const g28 = gaps.find((g) => g?.id === 'G-028')?.status ?? '';
const mapGap = gaps.find((g) => String(g?.id).includes('映射'))?.status ?? '';
push('V6a 四条缺口在场', allPresent ? 'PASS' : 'FAIL', `留档 ids=${JSON.stringify(gapIds)}`);
push('V6b 指向 Q-011(暂缓)/G-028 且映射标未载', /暂缓/.test(q11) && /挂起|未载/.test(g28) && /未载/.test(mapGap) ? 'PASS' : 'FAIL',
  `Q-011=「${q11}」· G-028=「${g28}」· 映射=「${mapGap}」`);
push('V6c 未把缺口写成已完成', wrong.length === 0 && notDone.length > 0 ? 'PASS' : 'FAIL', `notDone=${notDone.length} 条；写成已完成的=${wrong.length}`);

// ── 汇总 ──
for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const undet = out.filter((r) => r.mark === '无法判定').length;
const vac = out.filter((r) => r.mark === 'VACUOUS').length;
const facts = out.filter((r) => r.mark === 'FACT').length;
console.log(`[summary] 项=${out.length} PASS=${out.filter((r) => r.mark === 'PASS').length} FAIL=${fails} 无法判定=${undet} VACUOUS=${vac} FACT=${facts}`);
process.exit(fails > 0 ? 1 : undet > 0 ? 2 : 0);
