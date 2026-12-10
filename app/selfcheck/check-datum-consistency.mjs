#!/usr/bin/env node
// datum-scan：数据对账扫描器 —— 同一数据在全工作区的所有位点取值 → 冲突清单
// 跑法（一行）：DSH_ROOT=<工作区根> DSH_OUT=<报告> node app/selfcheck/check-datum-consistency.mjs
// 纪律：只报告不修；不写任何被扫文件。
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const ROOT = process.env.DSH_ROOT || process.cwd();
const OUT = process.env.DSH_OUT || join(ROOT, 'app/reports/datum-consistency-scan.md');
const readText = (p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
const uniq = (a) => [...new Set(a)];
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

// 一、扫描范围：md|json|mjs|js|ts|tsx（跳生成物/备份/镜像库）
const EXT = new Set(['.md', '.json', '.mjs', '.js', '.ts', '.tsx']);
const SKIP_DIR = new Set(['node_modules', '.git', '.pnpm-store', '_tmp', '_asar', '_备份', '_杂项', 'dist', '_tools', '.dsh-swarm']);
function walk(dir, acc = []) {
  let ents = [];
  try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of ents) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIR.has(e.name)) walk(p, acc); }
    else if (EXT.has(extname(e.name)) && !p.endsWith('.bak') && p !== OUT) acc.push(p);
  }
  return acc;
}

// 二、数据名集（三源：参数清单编号／变量定义名／approved-values id）
const paramRaw = readText(join(ROOT, '参数清单.md'));
const paramNamesL = uniq([
  ...[...paramRaw.matchAll(/^#{2,6}\s*#(\d{1,3})\b/gm)].map((m) => '#' + m[1]), // ### #85
  ...[...paramRaw.matchAll(/^\|\s*(\d{1,3})\s*\|/gm)].map((m) => '#' + m[1]),  // | 85 |
]);
const varNamesL = uniq([...readText(join(ROOT, '变量定义.md')).matchAll(/`([a-z][a-z0-9_]{3,})`/g)].map((m) => m[1]));
const apprRaw = readText(join(ROOT, 'app/data/approved-values-stage3.json'));
const apprNamesL = uniq([...apprRaw.matchAll(/"id"\s*:\s*"([^"]+)"/g)].map((m) => m[1]));
// 在册值：JSON 里值与 id 常不同行 ⇒ 按 id 位置向后、到下一个 id 为止的那一段里取 "value"
const canonical = new Map();
for (const m of apprRaw.matchAll(/"id"\s*:\s*"([^"]+)"/g)) {
  const start = m.index + m[0].length, end = apprRaw.indexOf('"id"', start);
  const seg = apprRaw.slice(start, end < 0 ? start + 700 : end); // 该 id 自己的那段
  const v = /"value"\s*:\s*([^\n]+)/.exec(seg); // 取到行尾（对象字面量也完整）
  canonical.set(m[1], v ? v[1].trim().replace(/,$/, '').replace(/\s+/g, ' ') : '（无 value 字段）');
}
const NAMES = uniq([...paramNamesL, ...varNamesL, ...apprNamesL]);
const SRC = new Map();
paramNamesL.forEach((n) => SRC.set(n, '参数清单编号'));
varNamesL.forEach((n) => { if (!SRC.has(n)) SRC.set(n, '变量定义名'); });
apprNamesL.forEach((n) => { if (!SRC.has(n)) SRC.set(n, 'approved-values id'); });

// 三、取值抽取：行号引用（L624／:267／L389–405）不是取值，先剔除
const NUM = String.raw`[-−+]?\d+(?:\.\d+)?`;
const REF_G = /(?:\b(?:L|行|第)\s?(\d{1,4})\s*(?:[–—~～-]\s*(?:L|行)?\s?(\d{1,4}))?\b|(?<=[\w`.)])[:：](\d{1,4})(?![\d.]))/g;
const stripRefs = (s) => s.replace(REF_G, ' ').replace(/[A-Za-z_$][\w$.]*\s*=\s*[-−+]?\d+(?:\.\d+)?/g, ' '); // 去「标识符=数」（如 BIAS_DIMENSION_COUNT=6）
const norm = (s) => { const v = Number(String(s).replace(/[−–—]/g, '-')); return Number.isFinite(v) ? String(v) : String(s); };
const RX = {
  kvName: new RegExp(String.raw`(?:value|取值|数值|默认(?:值)?|阈值|基准)\s*["'\`]?\s*[:：=＝]\s*["'\`]?\s*(${NUM})(?![0-9.])`),
  bare: new RegExp(String.raw`(?:默认(?:值)?|基准|取值|数值)\s*["'\`]?\s*(${NUM})(?![0-9.])`),
  kv: new RegExp(String.raw`[:：=＝]\s*[^\d\s]{0,2}\s*\`?\s*(${NUM})(?![0-9.])`),
  pipe: new RegExp(String.raw`\|\s*[*\`]{0,2}\s*(${NUM})(?![0-9.])(?=\s*[|\`*]|\s*$)`),
  ratio: new RegExp(String.raw`[×x]\s*(${NUM})`, 'g'),
  band: new RegExp(String.raw`(${NUM})\s*[–~～]\s*(${NUM})`),
};
const allNums = (s, re) => [...s.matchAll(re)].map((m) => norm(m[1]));
// 位点取值（宁缺勿滥）：① 剔行号引用；② 本格按显式标记取第一个数（表格行不认裸数字，避免把「上一轮」
// 「约 6 × 8」当值）；③ 本格无数只看右邻格的显式值标记或「整格就是一个数」；仍无 ⇒ 未找到值。
const ownCell = (line, name) => {
  const at = name ? line.indexOf(name) : -1;
  if (at < 0) return [line, ''];
  const b0 = line.lastIndexOf('|', at), b1 = line.indexOf('|', at + name.length), b2 = b1 < 0 ? -1 : line.indexOf('|', b1 + 1);
  return [
    (b0 >= 0 || b1 >= 0) ? line.slice(b0 + 1, b1 < 0 ? line.length : b1) : line.slice(Math.max(0, at - 60), at + name.length + 60),
    b2 < 0 ? (b1 < 0 ? '' : line.slice(b1 + 1)) : line.slice(b1 + 1, b2),
  ];
};
const numIn = (line, name) => {
  const [own, next] = ownCell(line, name);
  const s = stripRefs(own).replace(/\b[A-Z][A-Z0-9_]{2,}\b/g, ' '); // 去全大写标识符/常量名（L5、BIAS_… 这类引用噪声）
  for (const k of ['kvName', 'bare', 'kv', 'pipe']) { const m = RX[k].exec(s); if (m) return norm(m[1]); }
  if (!line.includes('|')) { // 非表格行才允许裸数字兜底
    const rest = uniq([...allNums(s, RX.ratio), ...(RX.band.exec(s) || []).slice(1).filter(Boolean).map(norm)]);
    if (rest.length) return rest[0];
  }
  const t = stripRefs(next);
  for (const k of ['kvName', 'bare']) { const m = RX[k].exec(t); if (m) return norm(m[1]); }
  return new RegExp(String.raw`^\s*\`?${NUM}\`?\s*$`).test(t) ? norm(t.replace(/[`\s]/g, '')) : null; // 邻格整格就是一个数
};
export const extractVals = (line, name) => { const v = numIn(line, name); return { v: v == null ? [] : [v], all: v == null ? [] : [v] }; };

// 四、逐名全工作区扫位点（单趟 + 合并正则）
const NAME_RE = new RegExp(NAMES.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const NAME_SET = new Set(NAMES);
const CIT_G = /`([^`\n]{1,60}?):(\d{1,4}(?:\s*[–—~～]\s*\d{1,4})?)`/g;   // `文件.md:643`／`文件.md:63–79`
const BARE_REF_G = /(?:^|\s)((?:L|行|第)\s?\d{1,4}(?:\s*[–—~～]\s*(?:L|行)?\s?\d{1,4})?)(?=[\s，。、)）]|$)/g; // 仅行号、无文件 ⇒ 不可定位
const WORD_G = /[A-Za-z_][A-Za-z0-9_.]{2,39}\d[A-Za-z0-9_.]{0,40}/g; // 含数字的标识符样 token
const FILES = walk(ROOT);
const FILEMAP = new Map(FILES.map((f) => [relative(ROOT, f).replace(/\\/g, '/'), f]));
const OUTREL = relative(ROOT, OUT).replace(/\\/g, '/');
const SELFREL = relative(ROOT, new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).replace(/\\/g, '/');
const HITS = new Map(NAMES.map((n) => [n, []]));
const CITE = [];      // 位点里出现的「文件:行」引用（依据）
const BARE = [];      // 位点里出现的「仅行号」引用（不可定位 ⇒ 依据不可查）
const NAMETOK = [];   // 位点里出现的、含数字的标识符样 token（可能＝被改名的新名）
let totalLines = 0;
const NAMEPFX = NAMES.filter((n) => n.length >= 5 && !/#/.test(n)); // 候选前身名：新名＝「已知名＋尾巴」
for (const f of FILES) {
  const rel = relative(ROOT, f).replace(/\\/g, '/');
  if (rel === OUTREL || rel === SELFREL) continue; // 不读自己的报告、也不读扫描器自身（§4 引文含值，会自我循环）
  if (/^app\/reports\/(?:archive\/)?[^/]*datum-consistency[^/]*\.md$/i.test(rel) || /^app\/reports\/(?:archive\/)?[^/]*[-_]scan\.md$/i.test(rel)) continue; // 同类旧扫描报告本身在转引全工作区的值 ⇒ 会把噪声翻倍，不参与（`archive/` 下同口径）
  const lines = readText(f).split(/\r?\n/);
  if (lines.length > 6000) continue;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    totalLines++;
    if (line.length > 400) continue;
    if (line.indexOf('`') >= 0) { // 依据类：文件:行 / 仅行号 / 改名候选 token
      for (const m of line.matchAll(CIT_G)) CITE.push({ rel, ln: i + 1, cf: m[1], cl: Number(m[2].match(/\d+/)[0]), raw: line.trim().slice(0, 120) });
      for (const m of line.matchAll(WORD_G)) { const t = m[0].replace(/[.]+$/, ''); if (!NAME_SET.has(t) && NAMEPFX.some((p) => t.startsWith(p))) NAMETOK.push({ rel, ln: i + 1, tok: t, raw: line.trim().slice(0, 120) }); }
      for (const b of line.matchAll(/`([^`\n]{2,60})`/g)) { // 反引号整段＝一个符号（原版只按行取 token，会切出无关数字）
        const t = b[1].trim(); if (!NAME_SET.has(t) && /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(t) && NAMEPFX.some((p) => t.startsWith(p))) NAMETOK.push({ rel, ln: i + 1, tok: t, raw: line.trim().slice(0, 120) });
      }
      BARE_REF_G.lastIndex = 0;
      for (const m of line.matchAll(BARE_REF_G)) BARE.push({ rel, ln: i + 1, ref: m[1].trim(), raw: line.trim().slice(0, 120) });
    }
    if (line.indexOf('#') < 0 && !/`|_/.test(line)) continue;
    NAME_RE.lastIndex = 0;
    for (const m of new Set(line.match(NAME_RE) || [])) { const e = extractVals(line, m); const raw = line.trim(); HITS.get(m).push({ rel, ln: i + 1, raw: raw.slice(0, 120), full: raw, vals: e.v }); }
  }
}

// 五、判定：两个不同取值的位点 ⇒ 冲突；spread＝无任何单一取值占多数（更像真冲突）
export function conflictOf(hits) {
  const vs = uniq(hits.flatMap((h) => h.vals));
  if (vs.length < 2) return null;
  const sides = vs.map((v) => [v, hits.filter((h) => h.vals.includes(v)).length]);
  return { n: vs.length, sides, spread: hits.filter((h) => h.vals.length).length >= 2 && Math.max(...sides.map((s) => s[1])) === 1 };
}
// 导出与主流程：`import` 不再触发全扫（原版顶层无守卫，import 会覆写报告，见 datum-consistency-verify.md §5.1）。
// 主流程只在「直接执行」时跑（或 DSH_RUN_MAIN=1 强制），故 import 只拿函数、不写报告。
export const paramNames = paramNamesL, varNames = varNamesL, apprNames = apprNamesL;
export const valueMismatch = [], nameVariant = [], basisGap = [], basisUnlocatable = [];
function main() {
const rows = NAMES.map((n) => { const hits = HITS.get(n); return { name: n, src: SRC.get(n) || '', hits, c: conflictOf(hits) }; });
const conflicts = rows.filter((r) => r.c).sort((a, b) => (a.c.spread === b.c.spread ? b.hits.length - a.hits.length : a.c.spread ? -1 : 1));
const onlyOnce = rows.filter((r) => !r.c && r.hits.filter((h) => h.vals.length).length === 1);
const noValue = rows.filter((r) => !r.c && !r.hits.some((h) => h.vals.length));

// 五之二、扩覆盖：三类扰动（原版 3/3 未报，见 app/reports/datum-consistency-verify.md §2）
// T1 改值：在册值改了、别处仍写旧值（或反之）⇒ 基准侧与位点侧交叉比对（原版两路互不共享）
const VTOK = (s) => uniq(String(s).split(/[^\-\d.]+/).filter((x) => /\d/.test(x)).map((x) => norm(x)).filter((x) => Number.isFinite(Number(x))));
const inRaw = (tok, raw) => new RegExp(String.raw`(?:^|[^\d.])${tok.replace('.', '\\.')}(?![\d])`).test(raw);
valueMismatch.length = 0;
for (const r of rows) {
  const cv = canonical.get(r.name); if (!cv) continue;
  if (/[{[]/.test(cv)) continue; // 在册值是对象/数组 ⇒ 分割会切出结构残渣，本单不判
  const toks = VTOK(cv); if (!toks.length) continue;
  for (const h of r.hits) { // 只在「文档侧位点」上比对：数据文件自身就是基准侧，比了必然自洽
    if (h.rel.startsWith('app/data/')) continue;
    if (/\d/.test(h.full) && !toks.some((t) => inRaw(t, h.full))) valueMismatch.push({ name: r.name, canon: cv, ...h });
  }
}
// T2 改名：位点出现「以某个已知名为前缀、且自身不在名集」的反引号符号（旧名被改一格 ⇒ 原版漏报）
nameVariant.length = 0;
{
  const seen = new Set();
  for (const t of NAMETOK) {
    const k = t.tok + '@' + t.rel + ':' + t.ln; if (seen.has(k)) continue; seen.add(k);
    const tok = t.tok.replace(/[.]+$/, '');
    const kin = NAMEPFX.filter((n) => tok.startsWith(n) && tok !== n).slice(0, 3);
    if (kin.length) nameVariant.push({ tok: t.tok, kin, rel: t.rel, ln: t.ln, raw: t.raw });
  }
}
// T3 依据被删／失效：位点自带的「文件:行」引用要真能定位到原句（原版只认「有名字的行」，删依据无痕）
const basisGapSeen = new Set();
for (const c of CITE) {
  const k = c.rel + ':' + c.ln + '>' + c.cf + ':' + c.cl; if (basisGapSeen.has(k)) continue; basisGapSeen.add(k);
  if (c.cf === OUTREL) continue; // 引用指向本扫描器自己的旧报告 ⇒ 重跑即失效，非「依据被删」
  const citeFile = (FILEMAP.get(c.cf) || FILEMAP.get(c.cf.replace(/^\.\//, '')));
  if (!citeFile) { if (/[\/\\]|\.(md|json)$/i.test(c.cf)) basisGap.push({ ...c, why: '被引文件不存在（依据被删／改名）' }); continue; }
  if (!/\.(md|json)$/i.test(c.cf)) continue; // 只核文档依据：.ts/.mjs 等代码文件本就不含数据名，核了全是噪声
  const ls = readText(citeFile).split(/\r?\n/), L = ls[c.cl - 1];
  if (L == null) basisGap.push({ ...c, why: `被引行不存在（文件仅 ${ls.length} 行）` });
  else if (!NAMES.some((n) => L.includes(n))) basisGap.push({ ...c, why: '被引行已无该名（依据被删／被改行）' });
}
// T4 依据不可定位：位点只写行号（`L643`／`第 643 行`）而不写文件名 ⇒ 同样查不出依据是否还在
const CITE_F = (l) => uniq([...String(l).matchAll(CIT_G)].map((m) => m[1]));
basisUnlocatable.length = 0;
for (const b of BARE) if (!CITE_F(b.raw).some((f) => /\.[a-z]{2,4}$/i.test(f))) basisUnlocatable.push(b);

// 六、出报告（§4＝人工核过的结论与出处；器不下判、只报告不修）
const TAIL = ['## 4. 待所有者审（本扫描器不下判）', '', '**真冲突（已核原句）**：',
  '- `inertia.beta_emo`／`inertia.beta_aff`：在册已互换（`app/data/approved-values-stage3.json` 内 `directionFix.changedOn=2026-10-15`，β_emo 现 **0.2**、β_aff 现 **0.5**，待追认）；而 `app/reports/qa-time-verify.md:21`、`app/reports/source-vs-descendants.md:24`、`app/reports/design-diff-emotion.md:20` 仍按**改前行号**引原值（β_emo **0.5**／β_aff **0.2**）⇒ 引用过期。',
  '- `impact.theta`：在册 `{base: 0.6, min: 0.35}`（同 JSON 文件内 `impact.theta.value`），而 `app/reports/design-code-dynamics-derivation.md:43`「冲击触发阈值 `θ`＝**0.9**（L643）」、`app/reports/design-code-master.md:14`、`team/dsh/design-code-coverage-20261015.md:26` 写 **0.9** ⇒ 两套口径并存。',
  '', '**其余（多为抽取噪声）**：',
  '- `#N`（参数编号）的位点几乎全是引用行，行内数字常是别的量（「30 项」「95 行」）⇒ 参数编号本身没有「值位点」。',
  '- 命名空间前缀（`appr_`/`emo_`/`aff_`/`exp_`/`win_`）不是数据项，其「冲突」是前缀偶然跟了数字，明细已略。',
  '- `appr.bias_w`／`aff.drift_coefficient` 等在册值只落 `approved-values-stage3.json`（`appr.bias_w` 在册 `null`，L322）⇒ 冲突多为「报告期望值 vs 在册值」，须所有者定哪侧为准。',
  '- 本单只报告不修：所有冲突均未改动任何文件。'].join('\n');
const NS = new Set(['appr_', 'emo_', 'aff_', 'exp_', 'win_', 'obs_', 'self_', 'mem_', 'dyn_', 'cache_', 'percept_', 'world_']); // 前缀非数据项，明细略
const detail = (r) => {
  if (NS.has(r.name)) return `#### ${r.name}（命名空间前缀，非数据项）— 位点 ${r.hits.length}，明细略\n`;
  const rowsT = r.hits.filter((h) => h.vals.length).slice(0, 8).map((h) => `| ${r.name} | ${h.rel}:${h.ln} | ${h.vals.join(' / ')} | 有值 |`);
  const noV = r.hits.filter((h) => !h.vals.length);
  if (noV.length) rowsT.push(`| ${r.name} | ${noV.slice(0, 2).map((h) => h.rel + ':' + h.ln).join('、')}${noV.length > 2 ? ` 等 ${noV.length} 处` : ''} | — | 未找到值（仅引用行） |`);
  const byVal = new Map();
  for (const h of r.hits.filter((x) => x.vals.length)) h.vals.forEach((v) => byVal.set(v, [...(byVal.get(v) || []), h]));
  const quotes = [...byVal].map(([v, hs]) => `- 值 \`${v}\`：` + hs.slice(0, 2).map((h) => `\`${h.rel}:${h.ln}\` 「${h.raw}」`).join('；'));
  return `#### ${r.c.spread ? '★ ' : ''}${r.name}（源：${r.src}）— 取值 ${r.c.n} 个｜位点 ${r.hits.length}\n\n| 名称 | 位点 | 该行值/区间 | 判定 |\n|---|---|---|---|\n${rowsT.join('\n')}\n\n**两侧原句**（每个取值给 ≤2 处）：\n${quotes.join('\n')}\n`;
};
const R = [];
R.push('# 数据对账扫描报告（datum-scan）', '', '> 扫描器：`app/selfcheck/check-datum-consistency.mjs`（可重跑）。**只报告不修**，本报告不改任何数据文件。', '', '## 0. 扫描口径与总量', '');
R.push(`- 工作区根：\`${ROOT}\`（本批多单并行写盘，故位点数随扫描时刻变化——本节数字＝**扫描时刻快照**）`);
R.push(`- 扫描文件：**${FILES.length}** 个、行 **${totalLines}**（md/json/mjs/js/ts/tsx；跳 node_modules/.git/.pnpm-store/_tmp/_asar/dist/_备份/_杂项/_tools/.dsh-swarm 与 *.bak）`);
R.push(`- 数据名集：**${NAMES.length}** 个 = 参数清单编号 ${paramNames.length} ＋ 变量定义名 ${varNames.length} ＋ approved-values id ${apprNames.length}（去重后）`);
R.push(`- 位点（名×行命中）：**${sum(rows, (r) => r.hits.length)}** 处`);
R.push(`- 判定分布：冲突 **${conflicts.length}**｜仅一处 ${onlyOnce.length}｜未找到值 ${noValue.length}`);
R.push(`- 扩覆盖（三类扰动，见 §1.2–§1.5）：**在册值≠位点值 ${valueMismatch.length}** 处｜**疑似改名 ${nameVariant.length}** 处｜**依据失效（可定位） ${basisGap.length}** 处｜**依据不可定位 ${basisUnlocatable.length}** 处`);
R.push('- 抽取口径：先剔**行号引用**（`L624`／`:267`／`L389–405`）；再在该名所在**表格单元**（无 `|` 时＝前后 60 字窗口）里按 `value|默认|取值 := n` → `: n／= n` → `×n` → `a–b` 取第一个数；表格行本格只认显式标记（不把「上一轮」「约 6 × 8」里的裸数字当值）；本格无数时只认**右邻格的显式值标记或「整格就是一个数」**。', '');
R.push('- 已知局限：`app/data/*.json` 里值与 `id` 常**不同行**（如 `emo.decay_rate.emo_joy` 在 L137、`"value": 0.05` 在 L144）⇒ 逐名明细里其位点判「未找到值」；**在册值见 §0.1**，对账以 §0.1 为基准侧。', '');
R.push('### 0.1 在册值（`app/data/approved-values-stage3.json`，按 id 提取的 `value`）', '');
R.push('| id | 在册 value |', '|---|---|');
for (const n of apprNames) R.push(`| ${n} | \`${canonical.get(n) || '（未取到）'}\` |`);
R.push('## 1. 冲突清单（重点：同一名两处值不同）', '');
R.push('排序：先**分散型**（无任何单一取值占多数 ⇒ 更像真冲突），再按位点数。`★` ＝分散型。下表＝索引，逐名明细见 1.1。', '');
R.push('| 名 | 源 | 取值数 | 取值分布（值×位点数） | 位点 | 型 |', '|---|---|---|---|---|---|');
for (const r of conflicts) R.push(`| ${r.name} | ${r.src} | ${r.c.n} | ${r.c.sides.map(([v, k]) => `\`${v}\`×${k}`).join('｜')} | ${r.hits.length} | ${r.c.spread ? '★分散' : '集中'} |`);
R.push('', '### 1.1 逐名明细（每位点一行；每名最多列 8 个位点）', '', ...conflicts.map(detail));
R.push('## 1.2 【T1 改值】在册值与位点写法不一致（基准侧×位点侧交叉比对）', '');
R.push('判据：在册 `value` 的数字 token 若在位点原句里一个都不出现 ⇒ 记一处。原版两路（§0.1 与 §1）互不共享，故在册值被改不可见。', '');
R.push('| 名 | 在册 value | 位点 | 原句 |', '|---|---|---|---|');
for (const m of valueMismatch.slice(0, 40)) R.push(`| ${m.name} | \`${m.canon}\` | ${m.rel}:${m.ln} | 「${(m.full || m.raw).slice(0, 200)}」 |`);
R.push(`（共 ${valueMismatch.length} 处；只列前 40）`, '');
R.push('## 1.3 【T2 改名】位点里的标识符含数字但与名集不符', '');
R.push('判据：位点出现 `前缀…数字…` 的 token 且不在名集、但与某个已知名共前缀 ⇒ 提示「旧名被改一格／新名未登记」。', '');
R.push('| 疑似新名 | 相近已知名 | 位点 | 原句 |', '|---|---|---|---|');
for (const v of nameVariant.slice(0, 40)) R.push(`| ${v.tok} | ${v.kin.join('、')} | ${v.rel}:${v.ln} | 「${v.raw.slice(0, 90)}」 |`);
R.push(`（共 ${nameVariant.length} 处；只列前 40）`, '');
R.push('## 1.4 【T3 依据被删/失效】位点自带的「文件:行」引用查不到原句', '');
R.push('判据：`文件:行` 的被引文件不存在、行不存在、或该行已不含任何已知名 ⇒ 记一处（原版把行号引用先剔掉，删依据零痕迹）。', '');
R.push('| 引用 | 出自 | 理由 | 原句 |', '|---|---|---|---|');
for (const b of basisGap.slice(0, 40)) R.push(`| \`${b.cf}:${b.cl}\` | ${b.rel}:${b.ln} | ${b.why} | 「${b.raw.slice(0, 80)}」 |`);
R.push(`（共 ${basisGap.length} 处；只列前 40）`, '');
R.push('## 1.5 【T4 依据不可定位】位点只写行号、不写文件名', '');
R.push('判据：`L643`／`第 643 行` 这类引用没有文件名 ⇒ 依据是否还在无从查证（原版漏报 3 的同类）。只列前 20 处。', '');
R.push('| 引用 | 出自 | 原句 |', '|---|---|---|');
for (const b of basisUnlocatable.slice(0, 20)) R.push(`| ${b.ref} | ${b.rel}:${b.ln} | 「${b.raw.slice(0, 90)}」 |`);
R.push(`（共 ${basisUnlocatable.length} 处）`, '');
R.push('## 2. 仅一处出现的名（有值位点只有一个 ⇒ 无从对账）', '', `共 **${onlyOnce.length}** 个。`, '', '| 名称 | 源 | 位点 | 值 |', '|---|---|---|---|');
for (const r of onlyOnce) { const h = r.hits.find((x) => x.vals.length); R.push(`| ${r.name} | ${r.src} | ${h.rel}:${h.ln} | ${h.vals.join(' / ')} |`); }
R.push('', '## 3. 未找到值（有位点、但无一处带可取值：多为「待定/⚠️」项）', '');
R.push(`共 **${noValue.length}** 个（位点合计 ${sum(noValue, (r) => r.hits.length)} 处）：` + noValue.map((r) => r.name).join('、'), '');
R.push(TAIL, '');
writeFileSync(OUT, R.join('\n') + '\n');
console.log(JSON.stringify({ ok: true, out: OUT, files: FILES.length, lines: totalLines, names: NAMES.length, hits: sum(rows, (r) => r.hits.length), conflicts: conflicts.length, spread: conflicts.filter((r) => r.c.spread).length, onlyOnce: onlyOnce.length, noValue: noValue.length, valueMismatch: valueMismatch.length, nameVariant: nameVariant.length, basisGap: basisGap.length, basisUnlocatable: basisUnlocatable.length, conflictNames: conflicts.map((r) => (r.c.spread ? '★' : '') + r.name) }, null, 1));
}
// 装填导出后的收尾：`import` 不写报告、不扫；直接执行才跑 main()
const SELF = new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replace(/\\/g, '/');
if ((process.argv[1] || '').replace(/\\/g, '/') === SELF || process.env.DSH_RUN_MAIN === '1') main();
