#!/usr/bin/env node
/**
 * app/verify/check-stage4.mjs —— 阶段 4 独立验收（verifier 自写；单进程；R-005）
 *
 * 只核形式与约束。本脚本做四件：
 *  A) **我方独立**零 token 静态扫描（口径＝world＋perception；R-008 声明口径）
 *  B) 负控制 1：合成一条「世界→角色」违规边 ⇒ 分类器必须报出
 *  C) 生成负控制 2／3 的输入：换种子锚点、空权重夹具（供 shell 侧跑 CLI）
 *  D) R-009 护栏：解析条数先行
 *
 * 退出码：0 = 全 PASS；1 = 有 FAIL。
 */

import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out');
mkdirSync(OUT, { recursive: true });

const lib = await import(pathToFileURL(join(APP, 'selfcheck', 'lib', 'import-graph.mjs')).href);

const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };
const walk = (dir, exts, acc = []) => {
  for (const n of readdirSync(dir)) { const p = join(dir, n); const s = statSync(p);
    if (s.isDirectory()) { if (n !== 'node_modules') walk(p, exts, acc); } else if (exts.some((e) => n.endsWith(e))) acc.push(p); }
  return acc;
};

// ── A · 我方独立零 token 静态扫描（口径：world＋perception）──────────────
const ROOTS = [join(APP, 'src', 'core', 'world'), join(APP, 'src', 'core', 'perception')].filter((d) => {
  try { return statSync(d).isDirectory(); } catch { return false; }
});
const files = ROOTS.flatMap((d) => walk(d, ['.ts']));
if (files.length === 0) { console.log('INVALID  阶段4 零 token 扫描 — 扫描到 0 个文件 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log(`GUARD    零 token 静态范围＝app/src/core/world ＋ app/src/core/perception；文件数=${files.length}（单位：个）⇒ 该轮有效`);
console.log('  口径（R-008）：路径 app/src/core/{world,perception}/**、类型 .ts、**含注释与字符串字面量**；模式＝ports/llm|adapters/|../role|core/role|cli/');
const MODEL = /ports[\\/]llm|adapters[\\/]/;
const ROLEHOST = /(\.\.|\.)?[\\/]?(role|cli)[\\/]|from\s+['"][^'"]*role/i;
const modelHits = [];
const modelImportHits = [];
const roleHits = [];
const IMPORT_LINE = /^\s*(import|export)[^;]*from\s+['"]/;
for (const f of files) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (MODEL.test(line)) {
      modelHits.push(`${f.slice(APP.length + 1)}:${i + 1}`);
      if (IMPORT_LINE.test(line)) modelImportHits.push(`${f.slice(APP.length + 1)}:${i + 1} ${line.trim().slice(0, 80)}`);
    }
    if (IMPORT_LINE.test(line) && ROLEHOST.test(line)) roleHits.push(`${f.slice(APP.length + 1)}:${i + 1} ${line.trim().slice(0, 90)}`);
  });
}
console.log(`  口径甲（**冻结判据＝导入图**，只看 import/export-from 语句）：模型端口/适配器命中=${modelImportHits.length}（单位：处）${modelImportHits.length ? '：' + modelImportHits.join(' | ') : ''}`);
console.log(`  口径乙（行级、**含注释与字符串字面量**，R-008 报口径）：模型端口/适配器命中=${modelHits.length}（单位：处）${modelHits.length ? '：' + modelHits.join(', ') : ''}`);
console.log(`  角色/宿主引用命中（导入图口径）=${roleHits.length}（单位：处）${roleHits.length ? '：' + roleHits.join(' | ') : ''}`);
report('1 静态（我方独立扫描，冻结判据＝导入图）：world＋perception 内 Llm/适配器/角色/宿主**引用** = 0',
  modelImportHits.length === 0 && roleHits.length === 0,
  `导入图口径：模型 ${modelImportHits.length} 处、角色/宿主 ${roleHits.length} 处（另有行级含注释/字符串命中 ${modelHits.length} 处，见上）`);

// ── B · 负控制 1：合成「世界→角色」违规边 ⇒ 分类器必须报出 ──────────────
const neg = join(OUT, 'nc-world-role');
mkdirSync(join(neg, 'core', 'world'), { recursive: true });
mkdirSync(join(neg, 'core', 'role'), { recursive: true });
writeFileSync(join(neg, 'core', 'role', 'r.ts'), 'export const r = 1;\n');
writeFileSync(join(neg, 'core', 'world', 'w.ts'), "import { r } from '../role/r.js';\nexport const w = r;\n");
const g = lib.buildImportGraph({ root: neg });
console.log(`  负控制1 合成图：worldToRole=${g.worldToRole.length}（单位：条）：${g.worldToRole.join(' | ') || '(无)'}`);
report('负控制1 合成「世界→角色」边 ⇒ 分类器报出', g.worldToRole.length >= 1,
  g.worldToRole.length >= 1 ? `报出 ${g.worldToRole.length} 条` : '未报出 ⇒ 分类器无效');

// ── C · 生成负控制 2／3 的输入 ─────────────────────────────────────────
const anchorPath = join(APP, 'data', 'world-anchor.minimal.json');
const fixturePath = join(APP, 'selfcheck', 'fixtures', 'world-window.json');
const anchor = JSON.parse(readFileSync(anchorPath, 'utf8'));
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
console.log(`  anchor 键=${Object.keys(anchor).join(',')}；fixture 键=${Object.keys(fixture).join(',')}`);
/** 递归找 seed 键（锚点为嵌套结构：{ anchor: { seed } }）。 */
function findSeedPath(obj, path = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (/seed/i.test(k)) return [...path, k];
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      const nested = findSeedPath(v, [...path, k]);
      if (nested.length > 0) return nested;
    }
  }
  return [];
}
const seedPath = findSeedPath(anchor);
const seed2 = JSON.parse(JSON.stringify(anchor));
if (seedPath.length > 0) {
  let node = seed2;
  for (const k of seedPath.slice(0, -1)) node = node[k];
  const leaf = seedPath[seedPath.length - 1];
  node[leaf] = typeof node[leaf] === 'number' ? node[leaf] + 1 : `${node[leaf]}-b`;
}
const anchor2 = join(OUT, 'anchor-seed2.json');
writeFileSync(anchor2, JSON.stringify(seed2, null, 2));
const wKey = Object.keys(fixture).find((k) => /weight/i.test(k));
const fixtureEmpty = { ...fixture };
if (wKey !== undefined) fixtureEmpty[wKey] = {};
const fixtureEmptyPath = join(OUT, 'fixture-empty-weights.json');
writeFileSync(fixtureEmptyPath, JSON.stringify(fixtureEmpty, null, 2));
console.log(`  NEG2 输入=${anchor2}（seed 路径=${seedPath.join('.') || '(未找到)'}）；NEG3 输入=${fixtureEmptyPath}（权重键=${wKey ?? '(未找到)'}）`);
report('负控制输入已生成（换种子锚点／空权重夹具）', wKey !== undefined, `权重键=${wKey ?? '(未找到 ⇒ NEG3 无法构造)'}`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
