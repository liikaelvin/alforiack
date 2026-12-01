#!/usr/bin/env node
/**
 * check-ui-spec.mjs —— `team/spec-ui.md` §3（C1–C7）**独立验收仪器**（verifier 自建）
 *
 * 冻结版指针（R-015）：`team/spec-ui.md` SHA-256 =
 *   c6c706440c8a612555581149fe0453fd1fd07ae95ddcb53015044ace67cf067d
 *
 * 纪律：
 * - **单进程、零 spawn**（R-005）：只用 node:fs / node:path；不做运行期 socket 枚举。
 * - **不引用被验方脚本、不共用真相源**（OBS-005）：全部枚举/模式扫描为本文件自写；
 *   产品 CLI 的产物只作「被检对象」，不作为判定来源。
 * - **口径预注册**（OBS-004，动手前登记、此后不改）：见下方 C5_PATTERNS / MUT_PATTERNS。
 * - 每步先断言「解析条数>0」，否则该步判 **无效**（R-008 硬化 / L-57）。
 *
 * 用法：
 *   node check-ui-spec.mjs --mode=all
 *   node check-ui-spec.mjs --mode=<shell|archive|c5|exit|uisurface|c4> --root=<dir>
 * 退出码：0=全部步骤无命中 2=有命中(FAIL) 3=有步骤无效(INVALID) 9=用法错
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, extname, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';

const argv = process.argv.slice(2);
const opt = (key, dflt) => {
  const eq = argv.find((a) => a.startsWith(`--${key}=`));
  if (eq !== undefined) return eq.slice(key.length + 3);
  const i = argv.indexOf(`--${key}`);
  const v = i === -1 ? undefined : argv[i + 1];
  return v === undefined || v.startsWith('--') ? dflt : v;
};
const MODE = opt('mode', 'all');
const OVERRIDE = opt('root', undefined);

// ───────────────────────── 预注册模式（OBS-004） ─────────────────────────
// C5：产品壳不得是「需要开浏览器访问的网页服务」；词边界，`express` 不得命中 `expression`
const C5_PATTERNS = [
  ['createServer-call', /\bcreateServer\s*\(/],
  ['listen-call', /\.\s*listen\s*\(/],
  ['http.Server', /\bhttp\.Server\b/],
  ['https.Server', /\bhttps\.Server\b/],
  ['net.Server', /\bnet\.Server\b/],
  ['express', /\bexpress\b(?![A-Za-z_$])/],
  ['fastify', /\bfastify\b/],
  ['koa', /\bkoa\b/],
  ['app.listen', /\bapp\.listen\b/],
  ['Bun.serve', /\bBun\.serve\b/],
  ['Deno.serve', /\bDeno\.serve\b/],
];
// C1：动作全集里「运转类」候选的识别词表
// v1（冻结版，OBS-004 预注册）：set|write|edit|mutate|update|delete|remove|add|put|patch|apply|commit|save|click ＋ on[A-Z]
// v2（**Lead 裁定追补**，2026-10-12，task-7 项一 → task-17 段A）：追加 record|mark|append|push|splice（write 已在 v1）
//   ★ 要求：命中后**分两栏**——「纯函数（无副作用）」vs「有副作用／写调用点」；
//     判据是**有没有副作用**，不是名字像不像写（逐条读码核，见 task-17 报告段A）。
const MUT_PATTERNS = [
  /^(set|write|edit|mutate|update|delete|remove|add|put|patch|apply|commit|save|click)[A-Z_$]/,
  /^on[A-Z]/,
  /^(record|mark|append|push|splice|write)[A-Z_$]/, // v2 追加（Lead 裁定）
];
// C2①：档案写入口
const ARCHIVE_WRITE_NAME = /^(write|save|edit|update|delete|remove|append|create)Archive[A-Za-z0-9_$]*/;
const ARCHIVE_WRITE_PATHS_DECL = /ARCHIVE_WRITE_PATHS\s*(?::[^=]*?)?=\s*\[([\s\S]*?)\]/;
// C6：退出/退潮语义
const EXIT_WORDS = ['exit', 'quit', 'leave', '退潮', '退出'];
// 界面层存在的形态（C3/C5/C6/C7 的检查对象）
const UI_ENTRY_EXT = new Set(['.html', '.htm', '.tsx', '.jsx', '.vue', '.svelte', '.css']);
const UI_WINDOW_PATTERNS = [
  ['electron', /\bBrowserWindow\b/],
  ['electron-app', /\bfrom\s+['"]electron['"]/],
  ['tauri', /\btauri\b/i],
  ['webview', /\bwebview\b/i],
  ['open-window', /\bnew\s+Window\s*\(/],
  ['serve-page', /\bcreateServer\b|\bserveStatic\b/],
];

const EXPORTED_ID = /export\s+(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z0-9_$]+)/g;
const MEMBER_ID = /^\s*(?:readonly\s+|public\s+|private\s+|protected\s+)?([A-Za-z0-9_$]+)\s*[?]?\s*[:=]/gm;

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist']);
const SRC_EXT = new Set(['.ts', '.js', '.mjs', '.cjs', '.tsx', '.jsx']);

function walk(dir, exts, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(p, exts, acc); }
    else if (exts.has(extname(name))) acc.push(p);
  }
  return acc;
}

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

const results = [];
function record(step, parse, hits, note, invalid = false) {
  results.push({ step, parse, hits, note, invalid });
  const tag = invalid ? 'INVALID' : hits > 0 ? 'FAIL' : 'PASS';
  console.log(`[${step}] ${tag} parse=${parse} hits=${hits}${note ? ` :: ${note}` : ''}`);
}

// ───────────────────────── 各步 ─────────────────────────

// C1：`app/src/core/shell` 呈现/动作导出面 → 动作全集与归类
function stepShell(root) {
  const files = walk(root, SRC_EXT);
  const ids = new Set();
  for (const f of files) {
    const t = readFileSync(f, 'utf8');
    for (const m of t.matchAll(EXPORTED_ID)) ids.add(m[1]);
    for (const m of t.matchAll(MEMBER_ID)) ids.add(m[1]);
  }
  if (files.length === 0 || ids.size === 0) return record('C1-shell-surface', `${files.length}文件/${ids.size}标识符`, 0, '解析条数=0 ⇒ 判定无效', true);
  const mut = [...ids].filter((n) => MUT_PATTERNS.some((re) => re.test(n)));
  record('C1-shell-surface', `${files.length}文件/${ids.size}标识符`, mut.length, `运转类候选=[${mut.join(',')}]`);
  return mut.length === 0;
}

// C2①：档案写入口 / 写档案路径表
function stepArchive(root) {
  const files = walk(root, SRC_EXT);
  const declarations = [];
  const nameHits = [];
  for (const f of files) {
    const t = readFileSync(f, 'utf8');
    const m = t.match(ARCHIVE_WRITE_PATHS_DECL);
    if (m) declarations.push({ file: relative(root, f), count: m[1].split(',').map((s) => s.trim()).filter((s) => s !== '').length });
    for (const id of t.matchAll(EXPORTED_ID)) if (ARCHIVE_WRITE_NAME.test(id[1])) nameHits.push(`${relative(root, f)}::${id[1]}`);
  }
  if (files.length === 0) return record('C2-archive-write', '0文件', 0, '解析条数=0 ⇒ 判定无效', true);
  const declCount = declarations.reduce((a, d) => a + d.count, 0);
  const hits = declCount + nameHits.length;
  record('C2-archive-write', `${files.length}文件/${declarations.length}处声明`, hits,
    `写档案路径表元素=${declCount}（${declarations.map((d) => `${d.file}:${d.count}`).join(' / ') || '无声明'}）· 写档案式导出=[${nameHits.join(',')}]`,
    declarations.length === 0);
  return hits === 0;
}

// C5：网页服务/对外监听
function stepC5(root) {
  const exts = new Set([...SRC_EXT, '.html', '.htm', '.css', '.vue', '.svelte']);
  const files = walk(root, exts);
  if (files.length === 0) return record('C5-no-web-service', '0文件', 0, '解析条数=0 ⇒ 判定无效', true);
  const hits = [];
  for (const f of files) {
    const t = readFileSync(f, 'utf8');
    for (const [label, re] of C5_PATTERNS) {
      const m = t.match(re);
      if (m) hits.push(`${label}@${relative(root, f)}`);
    }
  }
  record('C5-no-web-service', `${files.length}文件 × ${C5_PATTERNS.length}模式`, hits.length, hits.join(' | '));
  return hits.length === 0;
}

// C6：退出/退潮是否被实现为角色机制（核心侧的写入口）
// 口径（预注册）：扫描范围＝root 下全部源文件，**剔除路径含 /shell/ 或 /plugin/ 者**
//（动作全集归 C1；插件宿主不属「角色机制/数值层」）；
// 判据＝**剔除注释后**的导出名/成员名里出现退出词（子串、大小写不敏感）；
// `exitCode` 一类适配层命名不在此范围（本步不扫 cli/adapters）。
function stepExit(root) {
  const all = walk(root, SRC_EXT);
  const files = all.filter((f) => !/[\\/](shell|plugin)[\\/]/.test(f));
  if (files.length === 0) return record('C6-exit-not-core-mechanism', '0文件', 0, '解析条数=0 ⇒ 判定无效', true);
  const hits = [];
  let idCount = 0;
  for (const f of files) {
    const code = stripComments(readFileSync(f, 'utf8'));
    const ids = new Set([...code.matchAll(EXPORTED_ID)].map((m) => m[1]).concat([...code.matchAll(MEMBER_ID)].map((m) => m[1])));
    idCount += ids.size;
    for (const id of ids) {
      const lower = id.toLowerCase();
      if (EXIT_WORDS.some((w) => lower.includes(w.toLowerCase()))) hits.push(`${relative(root, f)}::${id}`);
    }
  }
  record('C6-exit-not-core-mechanism', `${files.length}文件/${idCount}标识符（已剔除 shell·plugin）`, hits.length,
    `口径=剔除注释后的标识符子串命中；命中=${hits.join(' | ') || '无'}`);
  return hits.length === 0;
}

// C3/C5/C6/C7 的共同前置：界面层是否落地
function stepUiSurface(root) {
  const all = walk(root, new Set(['.ts', '.js', '.mjs', '.cjs', '.tsx', '.jsx', '.html', '.htm', '.vue', '.svelte', '.css']));
  const entry = all.filter((f) => UI_ENTRY_EXT.has(extname(f)));
  const win = [];
  for (const f of all) {
    const t = readFileSync(f, 'utf8');
    for (const [label, re] of UI_WINDOW_PATTERNS) if (re.test(t)) win.push(`${label}@${relative(root, f)}`);
  }
  record('UI-surface-exists', `${all.length}文件`, entry.length + win.length,
    `界面入口文件=[${entry.map((f) => relative(root, f)).join(',')}] · 窗口/服务模式=[${win.join(',')}]`);
  return entry.length + win.length === 0;
}

// C4：声明侧（插件源文件 manifest）↔ 运行时权威侧（core/plugin 宿主 mount 留档）
// v3（task-24）：追加 ①「只装不卸 ⇒ pendingRestoreLayers() 非空」负控制
//                 ②「卸载后残留表内该层键不存在」残留清理判据（**预注册，不换**）
async function stepC4() {
  const pluginDir = join(WS, 'app/src/plugins');
  const declFiles = existsSync(pluginDir) ? walk(pluginDir, SRC_EXT) : [];
  const declared = [];
  for (const f of declFiles) {
    const t = readFileSync(f, 'utf8');
    const id = t.match(/^\s*id:\s*['"]([^'"]+)['"]/m);
    const layer = t.match(/^\s*declaredLayer:\s*['"]([^'"]+)['"]/m);
    if (id && layer) declared.push({ id: id[1], layer: layer[1], file: relative(WS, f) });
  }
  const hostMod = await import(pathToFileURL(join(WS, 'app/dist/core/plugin/index.js')).href);
  const host = hostMod.createPluginHost();
  const hasAccessor = typeof host.pendingRestoreLayers === 'function';
  const mounted = [];
  for (const d of declared) {
    const rec = host.mount(
      { id: d.id, declaredLayer: d.layer, unloadPath: `plugins/${d.id}` },
      (surface) => `${surface}\n[plugin:${d.id}]`,
      'ui-spec-verify',
    );
    if (rec.decision.allowed) mounted.push(d.id);
  }
  // 双侧条数>0 断言（否则判无效，不得真空 PASS）
  const ok = declared.length > 0 && mounted.length > 0;
  const consistent = declared.length === mounted.length && declared.every((d) => mounted.includes(d.id));
  record('C4-declared-vs-mount', `声明${declared.length}项/在载${host.loadCount()}项`, consistent ? 0 : 1,
    `声明=[${declared.map((d) => `${d.id}(${d.layer})`).join(',')}] · mount 留档=[${mounted.join(',')}]`, !ok);

  if (!hasAccessor) {
    record('C4-residue-cleanup', '访问器缺失', 0, 'pendingRestoreLayers 不存在 ⇒ 判定无效（dist 可能未重建）', true);
    record('C4-NC-mountonly-pending', '访问器缺失', 0, '同上 ⇒ 判定无效', true);
    return false;
  }

  // 负控制：只装不卸 ⇒ 残留表必须非空（不非空 ⇒ 该检查无法报出残留 ⇒ 判无效）
  const pendingAfterMount = [...host.pendingRestoreLayers()];
  const ncFires = pendingAfterMount.length > 0;
  record('C4-NC-mountonly-pending', `只装不卸 · 待还原层=${pendingAfterMount.length}`, 0,
    `pendingRestoreLayers()=[${pendingAfterMount.join(',')}] ⇒ ${ncFires ? '负控制报出（有效）' : '为空 ⇒ 无法报出残留 ⇒ 判定无效'}`,
    !ncFires);

  // 残留清理：卸载全部后，该层键必须不存在
  const unmounted = [];
  for (const d of declared) {
    const r = host.unmount(d.id, 'ui-spec-verify');
    unmounted.push(`${d.id}:${r.decision.allowed ? 'ok' : 'deny'}`);
  }
  const pendingAfterUnmount = [...host.pendingRestoreLayers()];
  const cleanupOk = pendingAfterUnmount.length === 0;
  record('C4-residue-cleanup', `卸后待还原层=${pendingAfterUnmount.length} · loadCount=${host.loadCount()}`, cleanupOk ? 0 : 1,
    `卸载=[${unmounted.join(',')}] · 残留表=[${pendingAfterUnmount.join(',')}] ⇒ ${cleanupOk ? '该层键不存在' : '仍有残留'}`);
  return consistent && ncFires && cleanupOk;
}

// C2③：两次编译留档的「本地程序部分」逐字节比较（task-17 段B）
function stepC2Compare(a, b) {
  if (!a || !b || !existsSync(a) || !existsSync(b)) {
    return record('C2-local-identical', '缺文件', 0, `a=${String(a)} b=${String(b)} ⇒ 判定无效`, true);
  }
  const bufA = readFileSync(a);
  const bufB = readFileSync(b);
  if (bufA.length === 0 || bufB.length === 0) {
    return record('C2-local-identical', '0 字节', 0, '解析条数=0 ⇒ 判定无效', true);
  }
  const sha = (buf) => createHash('sha256').update(buf).digest('hex');
  const same = bufA.equals(bufB);
  record('C2-local-identical', `${bufA.length}B vs ${bufB.length}B`, same ? 0 : 1,
    `a=${sha(bufA)} b=${sha(bufB)} ⇒ ${same ? '逐字节相同' : '逐字节不同'}`);
  return same;
}

// ───────────────────────── 主流程 ─────────────────────────
const runs = [];
if (MODE === 'all') {
  runs.push(['C1-shell-surface', () => stepShell(join(WS, 'app/src/core/shell'))]);
  runs.push(['C2-archive-write', () => stepArchive(join(WS, 'app/src'))]);
  runs.push(['C5-no-web-service', () => stepC5(join(WS, 'app/src'))]);
  runs.push(['C6-exit-not-core-mechanism', () => stepExit(join(WS, 'app/src/core'))]);
  runs.push(['UI-surface-exists', () => stepUiSurface(join(WS, 'app/src'))]);
  runs.push(['C4-declared-vs-mount', () => stepC4()]);
} else if (MODE === 'shell') runs.push(['C1-shell-surface', () => stepShell(OVERRIDE ?? join(WS, 'app/src/core/shell'))]);
else if (MODE === 'archive') runs.push(['C2-archive-write', () => stepArchive(OVERRIDE ?? join(WS, 'app/src'))]);
else if (MODE === 'c5') runs.push(['C5-no-web-service', () => stepC5(OVERRIDE ?? join(WS, 'app/src'))]);
else if (MODE === 'exit') runs.push(['C6-exit-not-core-mechanism', () => stepExit(OVERRIDE ?? join(WS, 'app/src/core'))]);
else if (MODE === 'uisurface') runs.push(['UI-surface-exists', () => stepUiSurface(OVERRIDE ?? join(WS, 'app/src'))]);
else if (MODE === 'c4') runs.push(['C4-declared-vs-mount', () => stepC4()]);
else if (MODE === 'c2') runs.push(['C2-local-identical', () => stepC2Compare(opt('a', undefined), opt('b', undefined))]);
else { console.log(`unknown mode: ${MODE}`); process.exit(9); }

for (const [, fn] of runs) {
  try { await fn(); } catch (err) {
    record('ERROR', '-', 0, String(err && err.message ? err.message : err), true);
  }
}

const invalid = results.filter((r) => r.invalid).length;
const failed = results.filter((r) => !r.invalid && r.hits > 0).length;
console.log(`[summary] steps=${results.length} FAIL=${failed} INVALID=${invalid}`);
process.exit(invalid > 0 ? 3 : failed > 0 ? 2 : 0);
