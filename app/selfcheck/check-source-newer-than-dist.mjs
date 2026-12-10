#!/usr/bin/env node
/** app/selfcheck/check-source-newer-than-dist.mjs —— 「改源即构建」机检（规矩七的判据）
 * ## 为什么有这条
 * 有人把「拆源文件」与「重建 dist」拆成两单 ⇒ 中间窗口期 `dist` 落后于源，跑 dist 的人用旧码。
 * ⇒ 规矩：凡编辑 `app/src/**` 的单，**末尾必须自己构建**，不得把重建挪作后置任务。
 * 本器把「窗口期」变成可机检读数：**源 mtime 晚于产物 mtime ＝ 一件 stale**。
 * ## 判定
 * 源：`app/src/**\/*.ts`（不含 `*.d.ts`，它们不产出 `.js`）。产物：`app/dist/**\/*.js`（`tsconfig.build.json` outDir=dist／rootDir=src）。
 * stale ＝ `mtime(src) > mtime(dist.js)`；missing ＝ 有源无产物。二者都算 dist 落后。
 * **遗留产物**（2026-10-18 补）：`dist` 下的 `.js`／`.js.map`／`.d.ts` 若没有对应源 `.ts` ⇒ orphan，同样算红。
 * 缘由：`src/cli/extract-real.ts` 已删，`dist/cli/extract-real.{js,js.map,d.ts}` 却留着 —— 跑 dist 的人用上已删模块。
 * ## 退出码
 * 0＝stale 0 件且 orphan 0 件 · 1＝有 stale/missing/orphan · 2＝**本检失效**（前置不满足或负控制没响 ⇒ 读数无法判定）。
 * 用法：`node app/selfcheck/check-source-newer-than-dist.mjs [--negcontrol]`（`--negcontrol` 先跑四项控制，须全部真报错/真不报错）。
 * 调试用：环境变量 `SRC_NEWER_SRC`／`SRC_NEWER_DIST` 可替换两棵树的根（只给负控制样本用）。
 */
import { readdirSync, statSync, mkdirSync, writeFileSync, utimesSync, rmSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(import.meta.url);
const root = resolve(dirname(here), '../..');
const SRC = process.env.SRC_NEWER_SRC ? resolve(process.env.SRC_NEWER_SRC) : join(root, 'app/src');
const DIST = process.env.SRC_NEWER_DIST ? resolve(process.env.SRC_NEWER_DIST) : join(root, 'app/dist');

/** 递归收集源 .ts（相对路径统一 `/`）；node_modules 跳过。 */
function walkTs(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walkTs(full, out); }
    else if (e.isFile() && e.name.endsWith('.ts') && !e.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

/** 纯判定：给两个根，返回 {checked, stale[], missing[]}。同一函数既跑真树也跑负控制样本。 */
export function staleness(srcRoot, distRoot) {
  const files = walkTs(srcRoot);
  const stale = [], missing = [];
  for (const file of files) {
    const rel = relative(srcRoot, file).split('\\').join('/');
    const out = join(distRoot, rel.replace(/\.ts$/, '.js'));
    let dm;
    try { dm = statSync(out).mtimeMs; } catch { missing.push(rel); continue; }
    const sm = statSync(file).mtimeMs;
    if (sm > dm) stale.push({ rel, deltaMs: Math.round(sm - dm) });
  }
  stale.sort((a, b) => b.deltaMs - a.deltaMs);
  return { checked: files.length, stale, missing };
}

/** 递归收集 dist 下的产物（`.js`／`.js.map`／`.d.ts`）。 */
function walkArtifacts(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walkArtifacts(full, out); }
    else if (e.isFile() && /\.(js|js\.map|d\.ts)$/.test(e.name)) out.push(full);
  }
  return out;
}

/** 纯判定：dist 里没有对应源 `.ts` 的产物 ⇒ orphan。source 删了产物必须一起删。 */
export function orphans(distRoot, srcRoot) {
  const have = new Set(walkTs(srcRoot).map((f) => relative(srcRoot, f).split('\\').join('/').replace(/\.ts$/, '')));
  const bogus = [];
  for (const file of walkArtifacts(distRoot)) {
    const rel = relative(distRoot, file).split('\\').join('/');
    const stem = rel.replace(/\.d\.ts$/, '').replace(/\.js\.map$/, '').replace(/\.js$/, '');
    if (!have.has(stem)) bogus.push(rel);
  }
  bogus.sort();
  return { artifacts: walkArtifacts(distRoot).length, orphans: bogus };
}

/** 五项控制：各自建一支固定 mtime／固定结构的样本，判定通路必须响/不响。 */
function controls() {
  const FIX = join(root, '_tmp/build-rule/nc');
  const mk = (name, srcAge, distAge) => {
    rmSync(join(FIX, name), { recursive: true, force: true }); // 每次重建样本（否则上一轮残留会污染判定）
    const s = join(FIX, name, 'src/a/x.ts'), d = join(FIX, name, 'dist/a/x.js');
    mkdirSync(dirname(s), { recursive: true }); mkdirSync(dirname(d), { recursive: true });
    writeFileSync(s, 'export const a = 1;\n');
    const t = 1_700_000_000_000;
    utimesSync(s, new Date(t + srcAge), new Date(t + srcAge));
    if (distAge !== null) { writeFileSync(d, 'export const a = 1;\n'); utimesSync(d, new Date(t + distAge), new Date(t + distAge)); }
    return [join(FIX, name, 'src'), join(FIX, name, 'dist')];
  };
  const nc1 = staleness(...mk('nc1-src-newer', 9000, 0));      // 源新 ⇒ 必须报 stale
  const nc2 = staleness(...mk('nc2-dist-newer', 0, 9000));      // 产物新 ⇒ 必须不报
  const nc3 = staleness(...mk('nc3-missing-dist', 0, null));    // 无产物 ⇒ 必须报 missing
  // nc4/nc5（2026-10-18 补）：源删产物留 ⇒ 必报 orphan；源产物齐 ⇒ 必不报。
  const FIX2 = join(root, '_tmp/f/nc');
  const mkOrph = (name, withDead) => {
    const base = join(FIX2, name);
    rmSync(base, { recursive: true, force: true });
    mkdirSync(join(base, 'src/a'), { recursive: true });
    mkdirSync(join(base, 'dist/a'), { recursive: true });
    writeFileSync(join(base, 'src/a/x.ts'), 'export const a = 1;\n');
    writeFileSync(join(base, 'dist/a/x.js'), 'export const a = 1;\n');
    if (withDead) for (const ext of ['js', 'js.map', 'd.ts']) writeFileSync(join(base, `dist/a/y.${ext}`), '');
    return orphans(join(base, 'dist'), join(base, 'src'));
  };
  const nc4 = mkOrph('nc4-source-deleted', true);
  const nc5 = mkOrph('nc5-source-present', false);
  return [
    ['负·源比 dist 新⇒必报 stale', nc1.stale.length === 1 && nc1.checked === 1],
    ['正·dist 比源新⇒必不报', nc2.stale.length === 0 && nc2.missing.length === 0],
    ['负·缺产物⇒必报 missing', nc3.missing.length === 1],
    ['负·源删产物留⇒必报 orphan', nc4.orphans.length === 3 && nc4.orphans.every((p) => p.startsWith('a/y.'))],
    ['正·源产物齐⇒必不报 orphan', nc5.orphans.length === 0],
  ];
}

const C = process.argv.includes('--negcontrol') ? controls() : [];
if (C.some(([, ok]) => !ok)) {
  for (const [k, ok] of C) console.log(`[src-newer] 控制 ${k}：${ok ? '响' : '**没响（本检失效）**'}`);
  console.log('[src-newer] VERDICT: FAIL(本检失效) —— 负控制没响，读数无法判定');
  process.exit(2);
}
for (const [k] of C) console.log(`[src-newer] 控制 ${k}：响`);

const r = staleness(SRC, DIST);
const o = orphans(DIST, SRC);
if (r.checked === 0) {
  console.log('[src-newer] 前置不满足：app/src 下源 .ts 数为 0（拒绝真空通过）');
  process.exit(2);
}
if (o.artifacts === 0) {
  console.log('[src-newer] 前置不满足：app/dist 下产物数为 0（拒绝真空通过）');
  process.exit(2);
}
const bad = r.stale.length + r.missing.length + o.orphans.length;
if (bad > 0) {
  console.log(`[src-newer] 源比产物新（窗口期）${r.stale.length} 件：${r.stale.slice(0, 10).map((s) => `${s.rel}(+${s.deltaMs}ms)`).join('、') || '无'}`);
  if (r.missing.length > 0) console.log(`[src-newer] 缺产物 ${r.missing.length} 件：${r.missing.slice(0, 10).join('、')}`);
  if (o.orphans.length > 0) console.log(`[src-newer] 遗留产物（源已不存在）${o.orphans.length} 件：${o.orphans.slice(0, 10).join('、')}`);
}
console.log(`[src-newer] 源 .ts=${r.checked}；产物=${o.artifacts}；stale=${r.stale.length}；missing=${r.missing.length}；orphan=${o.orphans.length}`);
console.log(`[src-newer] ${bad === 0 ? 'PASS' : 'FAIL'} —— stale=${r.stale.length}；orphan=${o.orphans.length}${C.length ? `（控制 ${C.length} 项全响）` : ''}`);
process.exit(bad === 0 ? 0 : 1);
