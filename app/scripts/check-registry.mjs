#!/usr/bin/env node
/**
 * app/scripts/check-registry.mjs —— 参数登记表**校验器**（A1；四条判据，缺一即退出非 0）
 *
 * 判据（口径逐字取 `team/spec-params.md` §3）：
 *   R1 有主        每条要么有 `producer`（derived＝函数＋文件:行＋输入），要么明确是外部输入。
 *   R2 输入闭环    `derived` 的每个输入都必须在表里；不许自指、不许成环。
 *   R3 未载范围不得用于判定  `thresholdSites` 里点名的参数必须 `range` 已载（非 null），且该位点锚仍命中。
 *   R4 断面无黑户  断面里出现的每个字段都必须在表里登记。
 * 另设（结构性，任一红即退出非 0）：
 *   S1 七字段齐全、id 唯一、class／droppable／source.kind 合法；`range=null` 必须有 `rangeGaps` 说明；
 *      `droppable=false` 的 derived 必须在 `droppableExceptions` 里给出理由；
 *      **非 derived 的 `producer.ref` 必须解析到 `file`＋`anchor`（或 `jsonPath`）**——机器可核的出处
 *      （`code-constant`／`data-file`）不许写散文，也不许把 `{external, ref}` 再嵌进 `ref` 里（会导致
 *      下游生成物印 undefined、且 R1 看不见内层锚＝假绿）；`source.ref` 里出现的仓内相对路径必须真实存在。
 *   S2 54 条派生对账：`d6-init-audit.md` §8 逐条登记到的 `derived` 条目必须一条不少、不多（断面派生面）。
 *
 * 负控制（必须真红）：`--neg-control` 在内存里造六条违规，逐条要求对应判据**报红**；
 *   六条都真红才退出 0（任何一条“假绿”即退出 1）。
 *
 * 用法（cwd 任意）：
 *   $n app/scripts/check-registry.mjs
 *   $n app/scripts/check-registry.mjs --neg-control
 *   $n app/scripts/check-registry.mjs --json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const argOf = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
};
const REGISTRY = argOf('registry', path.join(ROOT, 'app/data/param-registry.json'));
const SNAPSHOT = argOf('snapshot', path.join(ROOT, 'app/runtime/snapshot.json'));
const D6 = argOf('d6', path.join(ROOT, 'app/reports/d6-init-audit.md'));
const JSON_OUT = process.argv.includes('--json');

const abs = (p) => (path.isAbsolute(p) ? p : path.join(ROOT, p));
const readJson = (p) => JSON.parse(fs.readFileSync(abs(p), 'utf8'));
const readText = (p) => fs.readFileSync(abs(p), 'utf8');

const CLASSES = ['framework', 'persona', 'derived', 'state', 'learned'];
const MACHINE_REF_KINDS = ['code-constant', 'data-file'];
const FIELDS = ['id', 'class', 'range', 'source', 'producer', 'consumers', 'droppable'];

/* ── d6 §8 派生清单（照搬的对照面，不手抄：直接解析报告表格） ───────────────── */
function d6DerivedOf(text) {
  const start = text.indexOf('## 8 ·');
  const end = text.indexOf('### 真正该存的输入与状态');
  if (start < 0 || end < 0 || end <= start) throw new Error('[check-registry] d6 §8 找不到（报告结构变了 ⇒ 对账面失效，先修本函数）');
  const rows = [];
  for (const line of text.slice(start, end).split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 4) continue;
    const first = cells[1].replace(/`/g, '').trim();
    const last = cells[cells.length - 2];
    if (first === '' || first === '字段路径' || /^-+$/.test(first)) continue;
    if (!/^(是|否|\*\*是|\*\*否)/.test(last)) continue; // 末列只认「可丢后重算」列
    const id = first.replace(/（.*$/, '').trim();
    if (!/^[a-z][A-Za-z0-9_.]*$/.test(id)) continue;
    rows.push({ id, droppable: !last.includes('否') });
  }
  return rows;
}

/* ── 断面叶子路径（数组＝叶子；对象递归） ──────────────────────────────────── */
function snapshotPaths(value, prefix = '', out = []) {
  if (Array.isArray(value)) { out.push(prefix); return out; }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) snapshotPaths(v, prefix === '' ? k : `${prefix}.${k}`, out);
    return out;
  }
  out.push(prefix);
  return out;
}

/* ── 四条判据 ─────────────────────────────────────────────────────────────── */
function runChecks(registry, snapshot, d6Rows) {
  const fails = { S1: [], S2: [], R1: [], R2: [], R3: [], R4: [] };
  const entries = Array.isArray(registry.entries) ? registry.entries : [];
  const byId = new Map();
  const rangeGaps = registry.rangeGaps ?? {};
  const droppableExceptions = registry.droppableExceptions ?? {};
  const thresholdSites = Array.isArray(registry.thresholdSites) ? registry.thresholdSites : [];

  for (const [i, e] of entries.entries()) {
    const where = `entries[${i}](${String(e?.id)})`;
    const keys = Object.keys(e ?? {});
    if (keys.length !== FIELDS.length || FIELDS.some((f) => !keys.includes(f))) fails.S1.push(`${where} 字段不是恰好七字段：${keys.join(',')}`);
    if (typeof e?.id !== 'string' || e.id === '') { fails.S1.push(`${where} id 非法`); continue; }
    if (byId.has(e.id)) fails.S1.push(`${where} id 重复`);
    byId.set(e.id, e);
    if (!CLASSES.includes(e.class)) fails.S1.push(`${where} class 非法：${String(e.class)}`);
    if (typeof e.droppable !== 'boolean') fails.S1.push(`${where} droppable 不是布尔`);
    if (!e.source || !['owner', 'asset', 'team'].includes(e.source.kind)) fails.S1.push(`${where} source.kind 非法：${String(e.source?.kind)}`);
    if (e.source?.kind === 'owner' && (typeof e.source.quote !== 'string' || e.source.quote === '')) fails.S1.push(`${where} source.kind=owner 但没写原句`);
    if (typeof e.source?.ref === 'string') {
      for (const m of e.source.ref.matchAll(/(?:app|team|_tmp)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+/g)) {
        if (!fs.existsSync(abs(m[0]))) fails.S1.push(`${where} source.ref 指向不存在的文件：${m[0]}`);
      }
    }
    if (e.class !== 'derived') {
      const pr = e.producer;
      if (pr !== null && typeof pr === 'object') {
        if (pr.ref !== null && typeof pr.ref === 'object' && (pr.ref.ref !== undefined || pr.ref.external !== undefined)) {
          fails.S1.push(`${where} producer.ref 多套了一层（外层已有 producer.external，ref 里又出现 ${pr.ref.ref !== undefined ? 'ref' : 'external'}）`);
        } else if (MACHINE_REF_KINDS.includes(pr.external)) {
          const ref = pr.ref;
          if (ref === null || typeof ref !== 'object' || typeof ref.file !== 'string') fails.S1.push(`${where} producer.external=${String(pr.external)} 但 producer.ref 没解析到 file`);
          else if (typeof ref.jsonPath === 'string') { /* R1 复核解析 */ }
          else if (typeof ref.anchor !== 'string' || ref.anchor === '') fails.S1.push(`${where} producer.ref 既没有 jsonPath 也没有 anchor：${ref.file}`);
        } else if (typeof pr.ref !== 'string' || pr.ref === '') {
          fails.S1.push(`${where} producer.external=${String(pr.external)} 但 producer.ref 没写外部输入出处`);
        }
      }
    }
    if (!Array.isArray(e.consumers) || e.consumers.length === 0) fails.S1.push(`${where} consumers 为空`);
    const rangeOk = Array.isArray(e.range) && e.range.length === 2 && e.range.every((x) => typeof x === 'number' && Number.isFinite(x));
    if (e.range !== null && !rangeOk) fails.S1.push(`${where} range 既不是 null 也不是 [lo,hi]`);
    if (e.range === null && typeof rangeGaps[e.id] !== 'string') fails.S1.push(`${where} range=null 但没有 rangeGaps 说明`);
    if (e.class === 'derived' && e.droppable === false && typeof droppableExceptions[e.id] !== 'string') fails.S1.push(`${where} derived 且 droppable=false 但没登记例外理由`);
  }
  for (const id of Object.keys(rangeGaps)) {
    const e = byId.get(id);
    if (e === undefined) fails.S1.push(`rangeGaps 里有「${id}」，但表里没有这一条（陈旧说明）`);
    else if (e.range !== null) fails.S1.push(`rangeGaps 里有「${id}」，但它已有 range（陈旧说明）`);
  }
  for (const id of Object.keys(droppableExceptions)) {
    const e = byId.get(id);
    if (e === undefined) fails.S1.push(`droppableExceptions 里有「${id}」，但表里没有这一条（陈旧说明）`);
    else if (!(e.class === 'derived' && e.droppable === false)) fails.S1.push(`droppableExceptions 里有「${id}」，但它不是 droppable=false 的 derived（陈旧说明）`);
  }

  /* R1 有主 */
  for (const e of entries) {
    const pr = e.producer;
    if (pr === undefined || pr === null || typeof pr !== 'object') { fails.R1.push(`${e.id} 无 producer`); continue; }
    if (e.class === 'derived') {
      if (typeof pr.fn !== 'string' || pr.fn === '') { fails.R1.push(`${e.id} derived 缺 producer.fn`); continue; }
      if (pr.at === undefined || pr.at === null) { fails.R1.push(`${e.id} derived 缺 producer.at（文件:行）`); continue; }
      if (!Array.isArray(pr.inputs) || pr.inputs.length === 0) { fails.R1.push(`${e.id} derived 缺 producer.inputs`); continue; }
      if (pr.at.jsonPath !== undefined) {
        let cur = readJson(pr.at.file);
        let ok = true;
        for (const seg of String(pr.at.jsonPath).split('.')) { if (cur === null || typeof cur !== 'object' || !(seg in cur)) { ok = false; break; } cur = cur[seg]; }
        if (!ok) fails.R1.push(`${e.id} producer.at 的 jsonPath 解析不到：${pr.at.file}#${pr.at.jsonPath}`);
      } else {
        const text = readText(pr.at.file);
        const at = text.indexOf(String(pr.at.anchor));
        if (at < 0) fails.R1.push(`${e.id} producer.at 内容锚未命中：${pr.at.file} :: ${String(pr.at.anchor)}`);
        else if (text.indexOf(String(pr.at.anchor), at + 1) >= 0) fails.R1.push(`${e.id} producer.at 内容锚不唯一：${pr.at.file} :: ${String(pr.at.anchor)}`);
      }
    } else {
      if (typeof pr.external !== 'string' || pr.external === '') fails.R1.push(`${e.id} 非派生条目没有明确的外部输入（producer.external）`);
      if (pr.ref === undefined || pr.ref === null) fails.R1.push(`${e.id} 非派生条目缺 producer.ref（外部输入的出处）`);
      else if (typeof pr.ref === 'object' && pr.ref.jsonPath !== undefined) {
        let cur = readJson(pr.ref.file);
        let ok = true;
        for (const seg of String(pr.ref.jsonPath).split('.')) { if (cur === null || typeof cur !== 'object' || !(seg in cur)) { ok = false; break; } cur = cur[seg]; }
        if (!ok) fails.R1.push(`${e.id} producer.ref 的 jsonPath 解析不到：${pr.ref.file}#${pr.ref.jsonPath}`);
      } else if (typeof pr.ref === 'object' && pr.ref.anchor !== undefined) {
        const text = readText(pr.ref.file);
        if (!text.includes(String(pr.ref.anchor))) fails.R1.push(`${e.id} producer.ref 内容锚未命中：${pr.ref.file} :: ${String(pr.ref.anchor)}`);
      }
    }
  }

  /* R2 输入闭环 */
  for (const e of entries) {
    if (e.class !== 'derived') continue;
    const inputs = Array.isArray(e.producer?.inputs) ? e.producer.inputs : [];
    for (const inp of inputs) {
      if (inp === e.id) fails.R2.push(`${e.id} 自指（输入＝自身）`);
      else if (!byId.has(inp)) fails.R2.push(`${e.id} 的输入「${inp}」不在表里（表外引用）`);
    }
  }
  // 环检测（只在 derived 图上）
  const state = new Map();
  const visit = (id, trail) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'open') { fails.R2.push(`输入成环：${[...trail, id].join(' → ')}`); return; }
    state.set(id, 'open');
    const e = byId.get(id);
    for (const inp of (e?.producer?.inputs ?? [])) if (byId.has(inp) && byId.get(inp).class === 'derived') visit(inp, [...trail, id]);
    state.set(id, 'done');
  };
  for (const e of entries) if (e.class === 'derived') visit(e.id, []);

  /* R3 未载范围不得用于判定 */
  if (thresholdSites.length === 0) fails.R3.push('thresholdSites 为空：没有任何阈值位点被登记（无法证明未载范围没被当阈值）');
  for (const site of thresholdSites) {
    const e = byId.get(site.param);
    if (e === undefined) { fails.R3.push(`位点参数「${String(site.param)}」不在表里`); continue; }
    if (e.range === null) fails.R3.push(`位点参数「${e.id}」range=null（未载范围）却被当阈值/门槛用：${String(site.role)}`);
    if (site.site?.file === undefined || site.site?.anchor === undefined) { fails.R3.push(`位点「${e.id}」缺 site.file／site.anchor`); continue; }
    const text = readText(site.site.file);
    if (!text.includes(String(site.site.anchor))) fails.R3.push(`位点「${e.id}」的内容锚未命中：${site.site.file} :: ${String(site.site.anchor)}`);
  }

  /* R4 断面无黑户 */
  const paths = snapshotPaths(snapshot);
  for (const p of paths) if (!byId.has(p)) fails.R4.push(`断面字段「${p}」未登记（黑户）`);

  /* S2 54 条派生对账（断面派生面） */
  const snapshotPathSet = new Set(paths);
  const derivedInSnapshot = entries.filter((e) => e.class === 'derived' && snapshotPathSet.has(e.id)).map((e) => e.id);
  const d6Ids = d6Rows.map((r) => r.id);
  for (const r of d6Rows) {
    const e = byId.get(r.id);
    if (e === undefined) fails.S2.push(`d6 §8 的「${r.id}」未登记`);
    else if (e.class !== 'derived') fails.S2.push(`d6 §8 的「${r.id}」登记成 ${e.class}（应为 derived）`);
    else if (e.droppable !== r.droppable) fails.S2.push(`「${r.id}」droppable=${String(e.droppable)} 与 d6 §8（${r.droppable ? '是' : '否'}）不一致`);
  }
  for (const id of derivedInSnapshot) if (!d6Ids.includes(id)) fails.S2.push(`断面派生的「${id}」不在 d6 §8 清单里（多登记或清单漂移）`);
  if (d6Rows.length !== 54) fails.S2.push(`d6 §8 解析出 ${d6Rows.length} 条派生（口径应为 54）`);

  return { fails, stats: { entries: entries.length, byClass: countByClass(entries), d6: d6Rows.length, snapshotFields: paths.length, thresholdSites: thresholdSites.length } };
}
const countByClass = (entries) => entries.reduce((acc, e) => { acc[e.class] = (acc[e.class] ?? 0) + 1; return acc; }, {});

const RULE_NAMES = { S1: 'S1 结构（七字段／出处形状／必填说明）', S2: 'S2 54 条派生对账', R1: 'R1 有主', R2: 'R2 输入闭环', R3: 'R3 未载范围不得作阈值', R4: 'R4 断面无黑户' };

function report(result) {
  const lines = [];
  lines.push('── 参数登记表校验（app/scripts/check-registry.mjs）──');
  lines.push(`登记条数：${result.stats.entries}（${Object.entries(result.stats.byClass).map(([k, v]) => `${k}=${v}`).join('／')}）｜d6 §8 派生 ${result.stats.d6} 条｜断面字段 ${result.stats.snapshotFields} 个｜阈值位点 ${result.stats.thresholdSites} 处`);
  let red = 0;
  for (const [id, name] of Object.entries(RULE_NAMES)) {
    const list = result.fails[id];
    const ok = list.length === 0;
    if (!ok) red += 1;
    lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `（${list.length} 处）`}`);
    for (const f of list.slice(0, 12)) lines.push(`   - ${f}`);
    if (list.length > 12) lines.push(`   - …另 ${list.length - 12} 处`);
  }
  lines.push(red === 0 ? '结论：全绿（退出 0）' : `结论：红 ${red} 条判据（退出 1）`);
  return { text: lines.join('\n'), red };
}

/* ── 主判定 ───────────────────────────────────────────────────────────────── */
const registry = readJson(REGISTRY);
const snapshot = readJson(SNAPSHOT);
const d6Rows = d6DerivedOf(readText(D6));

if (process.argv.includes('--neg-control')) {
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const cases = [
    { rule: 'R1', name: '造违规①：derived 条目删掉 producer.fn（无主）', mutate: (r) => { delete r.entries.find((e) => e.class === 'derived').producer.fn; } },
    { rule: 'R2', name: '造违规②：derived 的输入写成表外量', mutate: (r) => { r.entries.find((e) => e.class === 'derived').producer.inputs.push('nope.not.registered'); } },
    { rule: 'R3', name: '造违规③：把一个 range=null 的参数当阈值位点', mutate: (r) => { r.thresholdSites.push({ param: 'world.weather', site: { file: 'app/src/core/shared/weather.ts', anchor: 'export function initialWeather(' }, role: '负控制' }); } },
    { rule: 'R4', name: '造违规④：删掉断面里出现的一个字段的登记', mutate: (r) => { r.entries = r.entries.filter((e) => e.id !== 'character.memory.count'); } },
    { rule: 'S1', name: '造违规⑤：code-constant 的 producer.ref 再套一层 {external, ref}', mutate: (r) => { const e = r.entries.find((x) => x.class === 'framework' && x.producer.external === 'code-constant'); e.producer.ref = { external: 'code-constant', ref: e.producer.ref }; } },
    { rule: 'S1', name: '造违规⑥：source.ref 指向不存在的文件', mutate: (r) => { r.entries.find((x) => x.id === 'schema').source.ref = 'app/reports/spec-snapshot.md §一／§二（负控制：故意写坏）'; } },
  ];
  const out = ['── 负控制：六条违规必须全红 ──'];
  let bad = 0;
  for (const c of cases) {
    const broken = clone(registry);
    c.mutate(broken);
    const res = runChecks(broken, snapshot, d6Rows);
    const list = res.fails[c.rule];
    const red = list.length > 0;
    if (!red) bad += 1;
    out.push(`${red ? 'RED ' : 'GREEN(假绿!)'} ${c.name} ⇒ ${c.rule} 命中 ${list.length} 处${red ? `：${list[0]}` : ''}`);
  }
  out.push(bad === 0 ? '负控制结论：六条全红（退出 0）' : `负控制结论：${bad} 条假绿（退出 1）`);
  console.log(out.join('\n'));
  process.exit(bad === 0 ? 0 : 1);
}

const result = runChecks(registry, snapshot, d6Rows);
if (JSON_OUT) console.log(JSON.stringify({ ...result, registry: REGISTRY, snapshot: SNAPSHOT, d6: D6 }, null, 2));
else console.log(report(result).text);
process.exit(report(result).red === 0 ? 0 : 1);
