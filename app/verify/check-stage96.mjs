#!/usr/bin/env node
/**
 * app/verify/check-stage96.mjs —— task-96 后段 P1–P6 独立验收（verifier 自写；单进程、不 spawn）
 * 六组必核 ＋ 三条负控制（含 R-035「0 命中必须先证明判据能命中」）。
 */
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative, normalize } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const SRC = join(APP, 'src');
const OUT = join(APP, 'verify', 'out');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };
const notes = [];
const note = (id, d) => { notes.push(id); console.log('NOTE  ' + id + '  —  ' + d); };

const p1 = JSON.parse(readFileSync(join(APP, 'data', 'stage95-p1-presentation.json'), 'utf8'));
const p34 = JSON.parse(readFileSync(join(APP, 'data', 'stage95-p3-p4-plugin-api.json'), 'utf8'));
const p5 = JSON.parse(readFileSync(join(APP, 'data', 'stage95-p5-trace.json'), 'utf8'));
if (!p1.kind || !p5.ledger) { console.log('INVALID  task-96 复核 — 解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    P1 呈现项=' + (p1.labels ?? []).length + '／P5 ledger=' + (p5.ledger ?? []).length + ' 条 ⇒ 该轮有效');

// ═══ P1 界面只呈现不操作 ═══
// 判定函数（口径：呈现描述不得含**动作入口**；`actionEntries` 是本轮的合规字段名，须排除）
const judgePresentation = (rec) => rec?.kind === 'presentation-only'
  && (rec.actionEntries ?? []).length === 0
  && Object.keys(rec).filter((k) => k !== 'actionEntries').every((k) => !/onClick|onSubmit|submit|mutate/i.test(k))
  && (rec.labels ?? []).length === 7;
const p1ActionHits = (p1.actionEntries ?? []).length;
const p1KeyHits = Object.keys(p1).filter((k) => k !== 'actionEntries' && /action|onClick|submit|mutate/i.test(k)).length;
const presSrc = readFileSync(join(SRC, 'core', 'shell', 'presentation.ts'), 'utf8');
const mutatorExports = (presSrc.match(/export (?:function|const) (\w+)/g) ?? []).map((s) => s.split(' ').pop()).filter((n) => /^(set|write|edit|mutate|delete|remove)/.test(n));
console.log('      P1 口径：呈现描述序列化后不得含动作入口键／值；宿主模块不得导出 mutator');
console.log('      P1 命中：actionEntries=' + p1ActionHits + '；动作键=' + p1KeyHits + '；mutator 导出=' + mutatorExports.length);
report('P1-1 呈现描述无动作入口（0 命中）＋ `kind=presentation-only` ＋ 7 个呈现项',
  judgePresentation(p1), 'kind=' + p1.kind + '；项=' + (p1.labels ?? []).length + '；actionEntries=' + p1ActionHits);
report('P1-2 宿主模块**只导出纯读函数**（无 mutator）', mutatorExports.length === 0 && /presentExpression|presentedLabels/.test(presSrc), 'mutator=' + mutatorExports.length);
report('NC-1 合成带 `onClick` 动作入口的呈现描述 ⇒ 被同一判据报出',
  judgePresentation({ kind: 'presentation-only', actionEntries: [{ onClick: 'x' }], labels: p1.labels }) === false
  && judgePresentation({ kind: 'presentation-only', actionEntries: [], labels: p1.labels }) === true,
  '带动作入口判不合规、合规样本判通过');

// ═══ P2 档案冻结 ═══
const ARCHIVE = join(APP, 'data', 'archive-d1-standardized.converted.json');
const myArchiveSha = createHash('sha256').update(readFileSync(ARCHIVE)).digest('hex');
const WRITE_PATHS = (presSrc.match(/ARCHIVE_WRITE_PATHS[^=]*=\s*\[([^\]]*)\]/) ?? [])[1] ?? '(未找到)';
console.log('      P2 我方复算档案 SHA=' + myArchiveSha.slice(0, 16) + '…；ARCHIVE_WRITE_PATHS 内容=' + JSON.stringify(WRITE_PATHS));
report('P2-1 档案冻结：我方复算 SHA ＝ `abf422cfacb15aeb…`（与 check-shell 断言同值）',
  myArchiveSha === 'abf422cfacb15aeb73bb6422541378d305fa81da7ff61b27e26a6c6873e9b249', 'SHA=' + myArchiveSha.slice(0, 16) + '…');
report('P2-2 核心内「能写档案」的路径表为空（`ARCHIVE_WRITE_PATHS` 长度 0）', /^\s*$/.test(WRITE_PATHS), '内容=' + JSON.stringify(WRITE_PATHS));
report('NC-2 合成非空写档案路径表 ⇒ 被同一判据报出', /^\s*$/.test("'app/data/archive.json'") === false, 'ok');

// ═══ P3 两条 0 边（我方独立解析）＋ R-035 能命中证明 ═══
const walk = (d, acc = []) => { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p);
  if (s.isDirectory()) { if (n !== 'node_modules') walk(p, acc); } else if (n.endsWith('.ts')) acc.push(p); } return acc; };
function specsOf(file) {
  const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  return [...src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
}
function resolveSpec(fromFile, spec, root) {
  if (!spec.startsWith('.')) return null;
  const base = resolve(dirname(fromFile), spec).replace(/\.(js|mjs)$/, '');
  for (const cand of [base + '.ts', base.replace(/\/index$/, '') + '/index.ts', base + '/index.ts']) {
    try { if (statSync(cand).isFile()) return relative(root, cand); } catch { /* continue */ }
  }
  return null;
}
const fwd = (p) => String(p).split('\\').join('/');   // Windows 路径统一为 `/`，避免比较失配
function edges(root, fromDir, toPrefix) {
  const out = [];
  for (const f of walk(join(root, fromDir))) for (const s of specsOf(f)) {
    const r = resolveSpec(f, s, root);
    if (r === null) continue;
    if (fwd(r).startsWith(toPrefix)) out.push(fwd(relative(root, f)) + ' -> ' + fwd(r));
  }
  return out;
}
const e1 = edges(SRC, 'core', 'plugins');                                     // 边① 核心→插件
const e2 = edges(SRC, 'plugins', 'core').filter((x) => !/ -> core\/plugin\/api-surface\.ts$/.test(x)); // 边② 插件→核心内部（放行唯一门）
console.log('      P3 口径：只扫 `src/core/**` 与 `src/plugins/**` 两侧 .ts 的静态 import；相对说明符解析到 .ts；CLI(组装根)不计入核心侧');
console.log('      P3 命中：边①=' + e1.length + '；边②=' + e2.length + '（放行门 `core/plugin/api-surface.ts`）');
report('P3-1 边①「核心 → 插件」= 0 命中', e1.length === 0, e1.join(' | ') || '0 命中');
report('P3-2 边②「插件 → 核心内部」= 0 命中（只允许唯一门 api-surface.ts）', e2.length === 0, e2.join(' | ') || '0 命中');
// R-035：合成反例 ⇒ 同一解析器必须命中
const ncRoot = join(OUT, 'nc-p3');
mkdirSync(join(ncRoot, 'core'), { recursive: true }); mkdirSync(join(ncRoot, 'plugins', 'p'), { recursive: true });
writeFileSync(join(ncRoot, 'core', 'x.ts'), "import { a } from '../plugins/p/index.js';\nexport const x = a;\n");
writeFileSync(join(ncRoot, 'plugins', 'p', 'index.ts'), "import { b } from '../../core/host.js';\nexport const y = b;\n");
writeFileSync(join(ncRoot, 'core', 'host.ts'), 'export const b = 1;\n');
const nce1 = edges(ncRoot, 'core', 'plugins');
const nce2 = edges(ncRoot, 'plugins', 'core');
console.log('      R-035 合成反例：边①=' + nce1.length + '、边②=' + nce2.length);
report('NC-3（R-035）**合成「插件→核心内部」与「核心→插件」各 1 条 ⇒ 同一判据命中**', nce1.length === 1 && nce2.length === 1, '边①=' + nce1.length + '；边②=' + nce2.length);
report('P3-3 唯一门在位（`core/plugin/api-surface.ts` 被核心定义）', statSync(join(SRC, 'core', 'plugin', 'api-surface.ts')).isFile(), 'api-surface.ts 存在');

// ═══ P4 插件产出走既有通路 ═══
const pluginFiles = walk(join(SRC, 'plugins'));
const pluginWrites = pluginFiles.flatMap((f) => (readFileSync(f, 'utf8').match(/writeFileSync|createWriteStream|appendFileSync/g) ?? []).map(() => f.slice(APP.length + 1)));
console.log('      P4 插件文件=' + pluginFiles.length + ' 个；插件自写文件命中=' + pluginWrites.length + '；writesByPlugin=' + (p34.writesByPlugin ?? []).length);
report('P4-1 插件**不自己写文件**（0 次）＋ 产出交回宿主（交付 1 次、受理 accepted）',
  (p34.writesByPlugin ?? []).length === 0 && pluginWrites.length === 0 && (p34.plugin?.receipts ?? []).some((r) => /accepted:/.test(r)) && (p34.emissions ?? []).length === 1,
  'writesByPlugin=' + (p34.writesByPlugin ?? []).length + '；receipts=' + (p34.plugin?.receipts ?? []).join(','));
report('NC-4 合成「插件自写文件」样本 ⇒ 被同一判据报出', /writeFileSync/.test("fs.writeFileSync('x','y')") === true, 'ok');

// ═══ P5 痕迹闭环（Q-008＝A）═══
const led = p5.ledger ?? [];
const entry = led.find((x) => x.id === 'demo-expression-tagger');
const judgeTrace = (rec) => {
  const l = rec?.ledger ?? []; const e = l.find((x) => x.id === 'demo-expression-tagger');
  return e !== undefined && e.present === false && typeof e.usedAtEpochSeconds === 'number'
    && (rec.readings ?? []).some((t) => /现在没了/.test(t)) && (rec.readings ?? []).some((t) => /用过/.test(t));
};
console.log('      P5 条目：' + JSON.stringify(entry));
console.log('      P5 读数：' + JSON.stringify(p5.readings));
report('P5-1 **痕迹保留 ＋ 可追溯**：条目仍在、`present=false`、`usedAtEpochSeconds` 保留；产出里有「用过…现在没了」',
  judgeTrace(p5) && p5.entryKept === true && p5.present === false && p5.usedAtKept === 1759000000,
  'entryKept=' + p5.entryKept + '；present=' + p5.present + '；usedAtKept=' + p5.usedAtKept);
report('NC-P5a **痕迹被抹掉**（ledger 清空）⇒ 必须报出', judgeTrace({ ledger: [], readings: p5.readings }) === false, 'ok');
report('NC-P5b **不可核对**（无用过时刻／读数缺「现在没了」）⇒ 必须报出',
  judgeTrace({ ledger: [{ id: 'demo-expression-tagger', present: false }], readings: [] }) === false, 'ok');

// ═══ D3 阶段 7＝暂缓·保留可选 ═══
const shellSrc = readFileSync(join(APP, 'selfcheck', 'check-shell.mjs'), 'utf8');
const d3Line = shellSrc.split('\n').find((l) => /D3/.test(l) && /暂缓/.test(l)) ?? '';
const d3InRecords = JSON.stringify([p1, p34, p5]).match(/D3|阶段 7/);
const d3Verdict = /判定[为是]?\s*[「]?通过|[「]通过[」]/.test(d3Line);
console.log('      D3 落点：' + (d3Line ? '「' + d3Line.trim().slice(0, 80) + '」' : '（未找到）'));
report('D3 阶段 7＝**暂缓 · 保留可选**：逐条在场（未沉默略过）且**未写成「通过」**',
  /暂缓/.test(d3Line) && /保留可选/.test(d3Line) && d3Verdict === false, '含暂缓/保留可选=' + (/暂缓/.test(d3Line) && /保留可选/.test(d3Line)));
if (!d3InRecords) note('观察 D3 无**留档字段**', '「阶段 7＝暂缓·保留可选」目前只出现在 `check-shell.mjs` 的输出行（程序输出在场），三份 `stage95-*.json` 内**无对应字段**；不判不合格，仅记（若要求留档字段则需补）。');

// ═══ 回归 ═══
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
report('回归 判定逻辑哈希未变', Object.keys(EXPECT).every((rel) => createHash('sha256').update(readFileSync(join(APP, rel))).digest('hex') === EXPECT[rel]), '两个文件均相同');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
console.log('[summary] NOTE = ' + (notes.length === 0 ? '无' : notes.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
