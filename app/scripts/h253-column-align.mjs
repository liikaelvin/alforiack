#!/usr/bin/env node
/**
 * app/scripts/h253-column-align.mjs —— H253·单 2「列对齐」三方核对器（缺一即 exit 非 0）
 *
 * 核什么（三方，逐位点名）：
 *   ① `app/data/parameters.json` 的 `id` 顺序（`index` 1..N 的权威列序）；
 *   ② 两张矩阵 `app/data/resting-weights.json` / `app/data/affection-weights.json` 的 `columns`
 *      （须与 ① **逐项同名同序、同长度**；`rows` 里出现的每个列 id 都须落在 `columns` 内）；
 *   ③ `app/data/preset-axis.json` 的 **param 引用**（`axes[].paramId/paramIds`、`personalityAxes[]` 同、
 *      `formulas[].paramId`、`_band.paramId`、`pending[]`）须逐个解析到 ① 的 id。
 *
 * 〔H254〕**判据换成「实际参与项」**：改前 A2 拿 `columns.length === 38` 硬对 parameters.json 全表 ——
 * 那 38 列里 9 列（世界枚举 #30／#31 ＋ 性格 #32–#38）从来不参与载荷（H253 的 `pendingColumns` 已删）。
 * 现在期望列集**由数据推出来**，不写死条数：
 *   `expected = parameters[].id − preset-axis.personalityAxes[].paramId − PARAM_RANGE_ENUMS 的 id`
 *   （性格七项归**两端表**处理：`resting-persona.json`／`affection-persona.json`；世界两维是枚举、无 `t` 可归一）
 * ⇒ 现为 29，且换一行参数表／换一根轴，本判据自动跟上（不再需要改脚本）。
 *   ④〔H254 新增〕`resting-persona.json` / `affection-persona.json` 的**轴集合**须**等于** `preset-axis.personalityAxes[].id`；
 *      且两表的 `dims` 须与「该维在矩阵里有基座／在参数表里有区间」对得上（逐格点名 null 格，只打印不判红）。
 *
 * 判据（任一红即非零退出，红行以 `FAIL` 开头并点名到 id／位次）：
 *   A1 ①的形状：`parameters[]` 非空、`id` 唯一、`index` 与数组位次一致（1..N，缺位即红）。
 *   A2 两份矩阵的 `columns` 长度＝expected.length，且与 expected **逐位相等**（第 i 位对第 i 位，错位也算红）。
 *   A3 每行 `rows[].d` ∈ `columns`；每个 `terms[].column` ∈ `columns`；同行同列不重复；不得自反（`column === d`）。
 *   A4 **不得再有 `pendingColumns`**（H254 删掉的错形态：那 9 列问「这一项参数对每一维有多少权重」，没有依据）；
 *      出现即红（并点名列），防止形态回潮。
 *   B1 ③ 的每条 param 引用都能解析到 ① 的 id（悬空即红，点名「字段路径 → 不存在的 id」）。
 *   B2 轴 id 唯一；`formulas[].fromAxis` 指向的轴存在（`axes[]` ∪ `personalityAxes[]`）。
 *   C1 覆盖读数（**只打印、不判红**）：① 里哪些 id 被 preset-axis 引用、哪些没有 —— 参数不必全被轴引用。
 *   D1〔H254〕两份两端表的 `axes` 集合＝＝`personalityAxes[].id` 集合（缺一根／多一根都红），轴 id 唯一。
 *   D2〔H254〕两端表的格形状：键 ⊆ 该表 `axes`；`low`／`high` 同为有限数或同为 null；有数值必带非空 `basis`，
 *      null 格必须 `basis: null`（半填即红 —— 那就是「编数」）。
 *
 * 不用什么判据：不看数值大小、不评权重合理性（那是 V 面的事）；本件只判「列序／引用／两端表的轴与格形状」一致性。
 *
 * 用法（cwd 任意）：
 *   node app/scripts/h253-column-align.mjs
 *   node app/scripts/h253-column-align.mjs --root=<另一份数据根>   （负控制用；根下须有 app/data/*.json）
 *   node app/scripts/h253-column-align.mjs --json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..');
const argOf = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
};
const ROOT = path.resolve(argOf('root', REPO));
const JSON_OUT = process.argv.includes('--json');

const FILES = {
  parameters: path.join(ROOT, 'app/data/parameters.json'),
  resting: path.join(ROOT, 'app/data/resting-weights.json'),
  affection: path.join(ROOT, 'app/data/affection-weights.json'),
  axis: path.join(ROOT, 'app/data/preset-axis.json'),
  restingPersona: path.join(ROOT, 'app/data/resting-persona.json'),
  affectionPersona: path.join(ROOT, 'app/data/affection-persona.json'),
};
const readJson = (p) => {
  if (!fs.existsSync(p)) throw new Error(`[column-align] 缺文件：${p}`);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
};

const fails = [];
const reads = [];
const fail = (code, detail) => fails.push(`FAIL ${code} ${detail}`);
const read = (msg) => reads.push(`READ ${msg}`);

/* ── ① parameters.json ─────────────────────────────────────────────────── */
const parameters = readJson(FILES.parameters).parameters;
if (!Array.isArray(parameters) || parameters.length === 0) throw new Error('[column-align] parameters.json 无 parameters[]');
const ids = parameters.map((p) => p.id);
const N = ids.length;
read(`parameters.json 项数=${N}；首=${ids[0]}；末=${ids[N - 1]}`);

/* A1 形状 */
{
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length > 0) fail('A1', `id 重复：${[...new Set(dup)].join('、')}`);
  const empty = ids.map((id, i) => (typeof id === 'string' && id.length > 0 ? null : `#${i + 1}`)).filter(Boolean);
  if (empty.length > 0) fail('A1', `id 缺失／非串：位次 ${empty.join('、')}`);
  const badIndex = parameters.map((p, i) => (p.index === i + 1 ? null : `#${i + 1}（实 index=${String(p.index)}）`)).filter(Boolean);
  if (badIndex.length > 0) fail('A1', `index 与位次不一致：${badIndex.join('、')}`);
}

/* ── ② 两张矩阵 ────────────────────────────────────────────────────────── */
const axisDataEarly = readJson(FILES.axis);
const pAxesEarly = Array.isArray(axisDataEarly.personalityAxes) ? axisDataEarly.personalityAxes : [];
// 〔H257·T2〕合并轴（P2）辖两条参数：`paramId` 只是主参数、第二条在 `paramIds` 里 ⇒ 减项必须取并集，
// 否则 `per_forgiveness` 会被算进「实际参与项」（期望 30 而矩阵实有 29）。
const personaParamIds = new Set(pAxesEarly.flatMap((a) => [a.paramId, ...(Array.isArray(a.paramIds) ? a.paramIds : [])]).filter((id) => typeof id === 'string' && id !== ''));
// 〔H259·四层拆分〕表达层（`expressionAxes[]`，E1–E4）的参数同样**不进**两张矩阵：它们只决定「显示多少」，
// 不参与十维／六维的加权组合。不减就会把 4 个 `exp_*` 算进「实际参与项」（期望 36 而矩阵实有 29）。
const eAxesEarly = Array.isArray(axisDataEarly.expressionAxes) ? axisDataEarly.expressionAxes : [];
const expressionParamIds = new Set(eAxesEarly.flatMap((a) => [a.paramId, ...(Array.isArray(a.paramIds) ? a.paramIds : [])]).filter((id) => typeof id === 'string' && id !== ''));
// 〔H259〕**已废弃**参数（`deprecated:true`，行不删）也不再是矩阵列：`per_aggression`／`per_forgiveness`／`per_extraversion`
// 三行自本单起没有轴、也不参与任何加权组合（迁到 E1／E2／P2 回落），矩阵列里本来就没有它们。
const deprecatedIds = new Set(parameters.filter((p) => p.deprecated === true).map((p) => p.id));
// 枚举桶（世界两维）：`parameters.json` 里带 `values` 的那些行 —— 它们没有数值位（`range=null`、`kind=enum`）。
const enumIds = new Set(parameters.filter((p) => Array.isArray(p.values)).map((p) => p.id));
const expected = ids.filter((id) => !personaParamIds.has(id) && !expressionParamIds.has(id) && !deprecatedIds.has(id) && !enumIds.has(id));
read(`实际参与项（＝parameters.json 去掉性格轴所辖 ${String(personaParamIds.size)} 项、表达轴所辖 ${String(expressionParamIds.size)} 项、`
  + `已废弃 ${String(deprecatedIds.size)} 项、世界枚举 ${String(enumIds.size)} 项）＝${String(expected.length)} 列`);
const matrices = [
  ['resting-weights.json', readJson(FILES.resting)],
  ['affection-weights.json', readJson(FILES.affection)],
];
for (const [name, data] of matrices) {
  if (!Array.isArray(data.columns)) { fail('A2', `${name} 缺 columns[]`); continue; }
  const cols = data.columns;
  read(`${name}：columns=${cols.length}（期望 ${expected.length}）；rows=${Array.isArray(data.rows) ? data.rows.length : 'NA'}；loadable 列=${new Set((data.rows ?? []).flatMap((r) => r.terms.map((t) => t.column))).size}`);
  if (cols.length !== expected.length) fail('A2', `${name} columns 长度 ${cols.length} ≠ 实际参与项 ${expected.length}`);
  const width = Math.max(cols.length, expected.length);
  const off = [];
  for (let i = 0; i < width; i += 1) if (cols[i] !== expected[i]) off.push(`#${i + 1} 列=${String(cols[i])} 参数=${String(expected[i])}`);
  if (off.length > 0) fail('A2', `${name} columns 与「实际参与项」逐位不一致 ${off.length} 处：${off.slice(0, 6).join('；')}${off.length > 6 ? '；…' : ''}`);
  const set = new Set(cols);
  /* A3 行／term 的列 id */
  const loaded = new Set();
  for (const row of data.rows ?? []) {
    if (!set.has(row.d)) fail('A3', `${name} 行维「${row.d}」不在 columns`);
    const seen = new Set();
    for (const term of row.terms) {
      if (!set.has(term.column)) fail('A3', `${name} 行「${row.d}」的列「${term.column}」不在 columns`);
      if (!ids.includes(term.column)) fail('A3', `${name} 行「${row.d}」的列「${term.column}」不在 parameters.json`);
      if (seen.has(term.column)) fail('A3', `${name} 行「${row.d}」列「${term.column}」重复登记`);
      seen.add(term.column);
      loaded.add(term.column);
      if (term.column === row.d) fail('A3', `${name} 行「${row.d}」含自反列（d→d 必须结构性 0）`);
    }
  }
  /* A4〔H254〕**不得再有 pendingColumns**（那是被换掉的错形态：问「这一项参数对每一维有多少权重」，没有依据） */
  if (Object.prototype.hasOwnProperty.call(data, 'pendingColumns')) {
    const pend = data.pendingColumns;
    if (!Array.isArray(pend)) fail('A4', `${name} pendingColumns 不是数组（H254 起本键不许出现）`);
    else fail('A4', `${name} 仍有 pendingColumns ${String(pend.length)} 条：${pend.map((p) => String(p?.column)).join('、')}（H254 已删该形态；性格七项归两端表 resting-persona／affection-persona，世界两维是枚举不进矩阵）`);
  }
  read(`${name}：pendingColumns 键存在=${String(Object.prototype.hasOwnProperty.call(data, 'pendingColumns'))}（H254 起须为 false）`);
  const unexplained = cols.filter((c) => !loaded.has(c));
  read(`${name}：未载荷（＝结构性 0）${unexplained.length} 列${unexplained.length > 0 ? `：${unexplained.join('、')}` : ''}`);
}

/* ── ③ preset-axis.json 的 param 引用 ─────────────────────────────────── */
const axisData = readJson(FILES.axis);
const known = new Set(ids);
const refs = []; // {site, id}
const pushAll = (site, value) => {
  if (value === null || value === undefined) return;
  if (Array.isArray(value)) { for (const v of value) pushAll(site, v); return; }
  refs.push({ site, id: String(value) });
};
const axes = Array.isArray(axisData.axes) ? axisData.axes : [];
const pAxes = Array.isArray(axisData.personalityAxes) ? axisData.personalityAxes : [];
read(`preset-axis.json：axes=${axes.length}；personalityAxes=${pAxes.length}；formulas=${(axisData.formulas ?? []).length}；pending=${(axisData.pending ?? []).length}`);
{
  const axisIds = [...axes, ...pAxes].map((a) => a.id);
  const dupAxis = axisIds.filter((id, i) => axisIds.indexOf(id) !== i);
  if (dupAxis.length > 0) fail('B2', `轴 id 重复：${[...new Set(dupAxis)].join('、')}`);
  for (const [listName, list] of [['axes', axes], ['personalityAxes', pAxes]]) {
    list.forEach((a, i) => {
      pushAll(`${listName}[${i}:${String(a.id)}].paramId`, a.paramId);
      pushAll(`${listName}[${i}:${String(a.id)}].paramIds`, a.paramIds);
    });
  }
  ;(axisData.formulas ?? []).forEach((f, i) => pushAll(`formulas[${i}:${String(f.paramId)}].paramId`, f.paramId));
  pushAll('_band.paramId', axisData._band?.paramId);
  pushAll('pending[]', axisData.pending);
  const dangling = refs.filter((r) => !known.has(r.id));
  if (dangling.length > 0) fail('B1', `param 引用解析不到 parameters.json：${dangling.map((d) => `${d.site} → 「${d.id}」`).join('；')}`);
  const axisSet = new Set(axisIds);
  ;(axisData.formulas ?? []).forEach((f, i) => {
    for (const from of Array.isArray(f.fromAxis) ? f.fromAxis : [f.fromAxis]) {
      if (from === undefined || from === null) continue;
      if (!axisSet.has(from)) fail('B2', `formulas[${i}:${String(f.paramId)}].fromAxis =「${String(from)}」不在轴表内`);
    }
  });
  read(`preset-axis param 引用 ${refs.length} 处（去重 ${new Set(refs.map((r) => r.id)).size} 个 id），悬空 0 处`);
  const referenced = new Set(refs.map((r) => r.id));
  const uncovered = ids.filter((id) => !referenced.has(id));
  read(`C1 未被 preset-axis 引用的参数 ${uncovered.length} 个（不判红）：${uncovered.join('、')}`);
}

/* ── ④〔H254〕两份两端表：轴集合 ＝ personalityAxes，格形状不许半填 ───────── */
{
  const axisIds = pAxes.map((a) => a.id);
  const axisSet = new Set(axisIds);
  for (const [name, file] of [['resting-persona.json', FILES.restingPersona], ['affection-persona.json', FILES.affectionPersona]]) {
    if (!fs.existsSync(file)) { fail('D1', `缺文件：${name}`); continue; }
    const table = readJson(file);
    const tableAxes = Array.isArray(table.axes) ? table.axes.map(String) : [];
    const dup = tableAxes.filter((a, i) => tableAxes.indexOf(a) !== i);
    if (dup.length > 0) fail('D1', `${name} 的 axes 重复：${[...new Set(dup)].join('、')}`);
    const missing = axisIds.filter((a) => !tableAxes.includes(a));
    const extra = tableAxes.filter((a) => !axisSet.has(a));
    if (missing.length > 0) fail('D1', `${name} 的 axes 缺 personalityAxes 里的轴：${missing.join('、')}`);
    if (extra.length > 0) fail('D1', `${name} 的 axes 有 personalityAxes 之外的轴：${extra.join('、')}`);
    const dims = Object.keys(table.dims ?? {});
    let filled = 0, nulls = 0;
    for (const dim of dims) {
      const row = table.dims[dim];
      const cells = row?.cells;
      if (cells === undefined || typeof cells !== 'object') { fail('D2', `${name}：dims.${dim} 缺 cells 对象`); continue; }
      for (const [axis, cell] of Object.entries(cells)) {
        if (!tableAxes.includes(axis)) fail('D2', `${name}：dims.${dim}.cells.${axis} 的轴不在该表 axes 内`);
        const low = cell?.low, high = cell?.high, basis = cell?.basis;
        const bothNull = low === null && high === null;
        const bothNum = typeof low === 'number' && Number.isFinite(low) && typeof high === 'number' && Number.isFinite(high);
        if (!bothNull && !bothNum) fail('D2', `${name}：dims.${dim}.cells.${axis} 的 low／high 半填（${JSON.stringify({ low, high })}）——那叫编数`);
        if (bothNum && (typeof basis !== 'string' || basis.length === 0)) fail('D2', `${name}：dims.${dim}.cells.${axis} 有数值却没 basis`);
        if (bothNull && basis !== null) fail('D2', `${name}：dims.${dim}.cells.${axis} 无依据时 basis 必须 null（读到 ${JSON.stringify(basis)}）`);
        if (bothNum) filled += 1; else nulls += 1;
      }
    }
    read(`${name}：axes=${tableAxes.length}（＝personalityAxes ${axisIds.length}）；dims=${dims.length}；有值格=${filled}；null 格=${nulls}`);
    const perDim = dims.map((d) => `${d}:${table.axes.filter((a) => table.dims[d]?.cells?.[a]?.low !== null && table.dims[d]?.cells?.[a]?.low !== undefined).length}`).join('、');
    read(`${name}：逐维有值格数 ${perDim}`);
  }
}

/* ── 汇总 ──────────────────────────────────────────────────────────────── */
const ok = fails.length === 0;
if (JSON_OUT) {
  console.log(JSON.stringify({ ok, root: ROOT, params: N, fails, reads }, null, 2));
} else {
  for (const line of reads) console.log(line);
  for (const line of fails) console.log(line);
  console.log(`COLUMN-ALIGN ${ok ? 'PASS' : `FAIL（${fails.length} 条）`} root=${ROOT}`);
}
process.exit(ok ? 0 : 1);
