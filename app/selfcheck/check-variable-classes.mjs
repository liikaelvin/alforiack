#!/usr/bin/env node
// app/selfcheck/check-variable-classes.mjs —— 变量分类机检：初始值(I) 与 派生量(D) **同表混列**即报（只读，只报不改）
// 用法（工作目录＝工作区根）：<node> app/selfcheck/check-variable-classes.mjs [工作区根]
// 口径（照抄 team/spec-variable-classes.md §1）：I＝必须外部给；D＝由公式算出；同一张表/同一层不得混列。
// 读数只打 stdout（本单写域不含 app/reports）。退出码：0＝扫描完成（含混列计数）；1＝负控制未过或源件缺失。
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
const ROOT = resolve(process.argv[2] || process.cwd());
const DERIV = /⚙|^(派生|派生量|D)$/;              // 派生量标记（单元格含 ⚙ 或整格＝派生/D）
const INIT = /^(S|O|C|I|框架|人格|初始值|常量)$/;   // 初始值/非派生标记
const LIST_HEAD = /^(标识符|变量|项|#|字段|名称)$/; // 行清单表才扫；说明/图例表（表头＝类/列/量/类型/层/空）跳过
const MD_FILES = ['变量列表.md', '参数清单.md', '初始化清单.md', '角色初始化.md', '世界预设库.md'];
const JSON_FILES = ['app/data/preset-library.json', 'app/data/parameters.json'];
const cell = (s) => s.trim().replace(/^[*`~_]+\s*|\s*[*`~_]+$/g, '').trim();
const cols = (l) => l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(cell);
const isId = (c) => /^[a-z][a-z0-9_]{3,}$/.test(c);
// 扫一份 Markdown：逐块取表格，行清单表内数 I 行 / D 行，两类并存＝混列
export function scanMd(text) {
  const lines = text.split(/\r?\n/), tables = [], ids = new Set();
  let skipped = 0, i = 0;
  while (i < lines.length) {
    if (!/^\s*\|/.test(lines[i])) { i++; continue; }
    const start = i;
    while (i < lines.length && /^\s*\|/.test(lines[i])) i++;
    const block = lines.slice(start, i);
    if (block.length < 3) continue;
    const head = cols(block[0]);
    if (!LIST_HEAD.test(head[0])) { skipped++; continue; }
    let d = 0, n = 0;
    for (const row of block.slice(2)) {
      const cs = cols(row), rowIds = cs.filter(isId);
      if (cs.some((c) => DERIV.test(c))) { d++; rowIds.forEach((x) => ids.add(x)); }
      else if (cs.some((c) => INIT.test(c)) || rowIds.length) n++;
    }
    tables.push({ start: start + 1, end: i, head: head.slice(0, 3).join('|'), derived: d, init: n, mix: d > 0 && n > 0 });
  }
  return { tables, ids, skipped };
}
// 预设库 JSON：同一预设的同一字段组（options/world/initialValues…）里不得同时出现 I 与 D
export function scanPresetLib(obj, dSet) {
  const out = [];
  for (const preset of obj.presets || []) for (const [group, val] of Object.entries(preset)) {
    const refs = [];
    (function walk(o) {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) {
        if (k === 'paramId' || k === 'paramIds') refs.push(...[].concat(v));
        walk(v);
      }
    })(val);
    out.push({ preset: preset.id, group, refs: refs.length, derived: [...new Set(refs.filter((x) => dSet.has(x)))] });
  }
  return out;
}
// 负控制：≥2；检测器被削弱时必然报错（NC3 失守 ⇒ 退出码 1）
const neg = [
  ['NC1 纯初始值表不报', !scanMd('| 标识符 | 类 |\n|---|---|\n| `aff_intimacy` | S |\n| `emo_joy` | S |').tables[0].mix],
  ['NC2 纯派生量表不报', !scanMd('| 标识符 | 类 |\n|---|---|\n| `emo_valence` | ⚙ |\n| `aff_stage` | ⚙ |').tables[0].mix],
  ['NC3 混列表必报', scanMd('| 标识符 | 类 |\n|---|---|\n| `aff_intimacy` | S |\n| `aff_security` | ⚙ |').tables[0].mix],
  ['NC4 图例表（表头＝类）跳过', scanMd('| 类 | 来源 |\n|---|---|\n| 人格 | 由档案推演 |\n| **派生量** | 由已有参数算出 |').tables.length === 0],
];
let bad = 0;
const mix = [], dRoster = new Set();
for (const rel of [...MD_FILES, ...JSON_FILES]) if (!existsSync(join(ROOT, rel))) { console.error(`[varclass] 源件缺失：${rel}`); bad = 1; }
for (const rel of MD_FILES) {
  if (!existsSync(join(ROOT, rel))) continue;
  const r = scanMd(readFileSync(join(ROOT, rel), 'utf8'));
  r.ids.forEach((x) => dRoster.add(x));
  const m = r.tables.filter((t) => t.mix);
  for (const t of m) mix.push(`${rel}:${t.start}-${t.end} head=[${t.head}] derived=${t.derived} init=${t.init}`);
  console.log(`MD ${rel} tables=${r.tables.length} skipped=${r.skipped} mixed=${m.length}`);
}
for (const rel of JSON_FILES) {
  if (!existsSync(join(ROOT, rel))) continue;
  const obj = JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
  if (rel.endsWith('preset-library.json')) {
    const rows = scanPresetLib(obj, dRoster), hit = rows.filter((x) => x.derived.length);
    for (const h of hit) mix.push(`${rel}#${h.preset}.${h.group} head=[refs=${h.refs}] derived=${h.derived.length} init=${h.refs - h.derived.length}`);
    console.log(`JSON ${rel} presets=${(obj.presets || []).length} groups=${rows.length} mixed=${hit.length}`);
  } else {
    const g = {};
    for (const p of obj.parameters) (g[p.group] ||= []).push(p.id);
    const hit = Object.entries(g).filter(([, ids]) => ids.some((x) => dRoster.has(x)));
    for (const [k, ids] of hit) mix.push(`${rel}#${k} head=[group] derived=${ids.filter((x) => dRoster.has(x)).length} init=${ids.length}`);
    console.log(`JSON ${rel} groups=${Object.keys(g).length} mixed=${hit.length}`);
  }
}
console.log(`D_ROSTER n=${dRoster.size} :: ${[...dRoster].join(',')}`);
for (const m of mix) console.log(`MIX ${m}`);
for (const [n, ok] of neg) if (!ok) { console.error(`[varclass] 负控制未过：${n}`); bad = 1; }
console.log(`NEGCTL ${neg.filter(([, ok]) => ok).length}/${neg.length} ok`);
console.log(`VERDICT mixed=${mix.length} negativeControls=${neg.filter(([, ok]) => ok).length}/${neg.length} exit=${bad}`);
process.exit(bad);
