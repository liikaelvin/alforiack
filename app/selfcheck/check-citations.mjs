// 引用审计器（只读）：全量扫描报告里的「文件:行号 + 引文」引用并逐条验真
// 用法（一行命令，幂等可重跑，$n=捆绑 node）：  "$n" app/selfcheck/check-citations.mjs [工作区根]
// 只读：不修改任何被检文件，只写报告 app/reports/citation-audit.md
// 口径（照抄任务简报，不自定数值）：验 ① 被引文件存在 ② 行号存在 ③ 该行包含引文（剥空白、允许截断）
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = resolve(process.argv[2] || process.cwd());
const OUT = join(ROOT, 'app/reports/citation-audit.md');
const SELF = 'app/selfcheck/check-citations.mjs';

// 引用模式：`文件.md` + 行号（L/第/行/:：可组合）+ 引文（「…」或 `…`）。
// 缝隙（行号与引文之间）只许 ≤40 个「非 | \n」字符，且不含 ` 「 」、
// 用来挡掉两种吞并：① 跨越表格单元格取到下一列的引文 ② 吞掉后一条引用。
const SRC = '`([^`\\n]*?\\.md)`\\s*(?:((?:第\\s*)?L|第|[:：]|（\\s*(?:见|参见|参|原文|原文见)?|\\()\\s*(\\d{1,6})\\s*(?:行)?\\s*[:：]?[，,]?)(?:(?!`|「)[^「」`\\n|]){0,40}';
// 引文只认「…」或 `…`；两种分开扫，避免「文件名被当成引文」的假阳性
const QUOTE = '(?:「([^」]{2,300})」)';
const QUOTE_BQ = '(?:`([^`\\n]{2,300})`)';
const strip = (s) => String(s).replace(/\s+/g, '');
// 比对用归一：再剥掉 Markdown 装饰（转义符、表格竖线、粗体/斜体/删除线、行首引用符），
// 只用于「引文是否在被引文件里」的判定，不用于改写任何文件。
const norm = (s) => strip(s).replace(/[\\|｜*_~、]/g, '').replace(/[“”„‟]/g, '');
// 引文切段：省略号（「A…B」）切成的多截分别比对；返回去空白后的片段数组
const segs = (s) => String(s).split(/[…⋯]|\.{3,}/).map(strip).filter((x) => x.length >= 2);
const hitAll = (hay, ss) => ss.length > 0 && ss.every((x) => hay.includes(x));

// 扫描范围：app/reports/**/*.md（必，**含 `app/reports/archive/**`**：readdirSync 递归已覆盖）＋ team/**/*.md（可选）
// 被引目标解析：`app/reports/` 与 `app/reports/archive/` 两侧都找（收敛后旧报告被引仍可解析，见 app/reports/consolidate-reports.md）
const heads = [];
for (const [dir, re] of [['app/reports', /\.md$/i], ['team', /\.md$/i]]) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) continue;
  for (const f of readdirSync(abs, { recursive: true })) if (re.test(String(f))) heads.push(join(dir, String(f)).replace(/\\/g, '/'));
}
heads.sort();

const cache = new Map();
const linesOf = (rel) => {
  if (!cache.has(rel)) { const p = join(ROOT, rel); cache.set(rel, existsSync(p) ? readFileSync(p, 'utf8').split(/\r?\n/) : null); }
  return cache.get(rel);
};

const rows = [];
let unnumbered = 0;
// 引文被 hay 覆盖的比例：1.0＝引文整段都出现在 hay 里（允许被 hay 内部切断）
// minLen 控制「算作重合」的最短片段：窗口判定用 2，全篇判定用 4
function cover(q, hay, minLen = 4) {
  let covered = 0, best = '';
  for (let i = 0; i < q.length;) {
    let bl = 0, bs = '';
    for (let e = Math.min(400, q.length - i); e >= minLen; e--) {
      const sub = q.slice(i, i + e);
      if (hay.includes(sub)) { bl = e; bs = sub; break; }
    }
    if (!bl) { i++; continue; }
    covered += bl; if (bs.length > best.length) best = bs; i += bl;
  }
  return { ratio: q.length ? covered / q.length : 0, best };
}
// 引文各截里「在被引文件所标行处找不到（≥4 字）」的片段——这才是改字的直接证据
function misses(qparts, hay) {
  const out = [];
  for (const p of qparts) {
    let i = 0, buf = '';
    while (i < p.length) {
      let bl = 0;
      for (let e = Math.min(400, p.length - i); e >= 4; e--) if (hay.includes(p.slice(i, i + e))) { bl = e; break; }
      if (bl) { if (buf.length >= 4) out.push(buf); buf = ''; i += bl; }
      else { buf += p[i]; i++; }
    }
    if (buf.length >= 4) out.push(buf);
  }
  return out;
}
for (const src of heads) {
  const text = readFileSync(join(ROOT, src), 'utf8');
  const seen = new Set(); // 去重：同一 (起始偏移) 只登记一次
  const noNum = new Set(); // 无行号引用：按简报口径不验，只报数
  const emit = (m, idx) => {
    const key = `${idx}`;
    if (seen.has(key)) return; seen.add(key);
    const raw = m[0], target = m[1], sep = m[2] ?? '', num = m[3], quote = (m[4] ?? m[5] ?? '').trim();
    if (!num) { noNum.add(key); return; } // 口径：本器只验带行号的引用
    const srcLine = text.slice(0, idx).split(/\r?\n/).length;
    const row = { src, srcLine, cited: target, line: Number(num), quote, raw, verdict: '', evidence: '' };
    // 候选解析（顺序＝优先级）：原样 → app/reports/ → 其 archive/ 侧（整路径与裸名两种写法都试）
    // 收敛后旧报告被移入 `app/reports/archive/`，故「app/reports/X.md」也要按「app/reports/archive/X.md」再找一次。
    const cand = [
      target,
      `app/reports/${target}`,
      `app/reports/archive/${target}`,
      target.replace(/^app\/reports\//, 'app/reports/archive/'),
      `team/${target}`,
      join(dirname(src), target).replace(/\\/g, '/'),
    ].find((p) => existsSync(join(ROOT, p)));
    if (!cand) { row.verdict = '无法判定'; row.evidence = `被引文件不存在（候选：${target}）`; rows.push(row); return; }
    if (cand.split('/').pop() !== target.split('/').pop()) { row.verdict = '无法判定'; row.evidence = `同名解析歧义（候选：${cand}）`; rows.push(row); return; }
    row.cited = cand;
    const L = linesOf(cand);
    if (!/^((?:第\s*)?L|第|[:：]|（|[(])/.test(sep)) { row.verdict = '无法判定'; row.evidence = `行号前无 L/第/: 等标记（原文「${raw.slice(0, 40)}」），疑为相邻列内容`; rows.push(row); return; }
    if (row.line < 1 || row.line > L.length) { row.verdict = '无法判定'; row.evidence = `行号 L${row.line} 超出被引文件行数（${L.length} 行）`; rows.push(row); return; }
    const parts = segs(quote); // 省略号可把引文切成多截
    const q = parts.join('');
    if (!q) { row.verdict = '无法判定'; row.evidence = '引文为空'; rows.push(row); return; }
    // 归一后的引文片段（剥 Markdown 装饰），用于与被引文件比对
    const nparts = parts.map(norm).filter((x) => x.length >= 2);
    const nq = nparts.join('');
    // 被引文件各行的归一拼接串（定位与覆盖率都用它）
    const starts = [];
    let acc = '';
    for (let k = 0; k < L.length; k++) { starts.push(acc.length); acc += norm(L[k]); }
    // 先看「所标行 ±6 行」这一带：≥2 段落在带内＝内容就在这一带（表格行/跨行引文），只是不在所标行
    const wFrom = Math.max(0, row.line - 7), wTo = Math.min(L.length, row.line + 6);
    const wide = norm(L.slice(wFrom, wTo).join(''));
    const wHit = nparts.filter((x) => x.length >= 4 && wide.includes(x));
    const lineNote = `所标 L${row.line}${row.line > L.length ? `＞文件共 ${L.length} 行` : ''}`;
    if (nq.length < 4) { row.verdict = '无法判定'; row.evidence = `引文过短（${nq.length} 字：${nq.slice(0, 20)}），不足以比对`; rows.push(row); return; }
    // 4–5 字：只有被引文件里确实出现该串才验，否则记「引文过短/疑非引文」
    if (nq.length < 6 && !acc.includes(nq)) { row.verdict = '无法判定'; row.evidence = `引文过短（${nq.length} 字：${nq}）且被引文件中不存在`; rows.push(row); return; }
    // 短、无中日韩字符、且被引文件里根本没有这个串：判「无法判定（疑非本器口径的引用）」，不冒充改字
    const ascii = /^[\x20-\x7e]{2,12}$/.test(nq), cjk = /[\u3400-\u9fff]/.test(nq);
    // 形如 16 位十六进制指纹的「引文」：相邻列的机会串，不是引用（见报告口径说明）
    if (/^[0-9a-f]{8,}$/i.test(nq) && !acc.includes(nq)) { noNum.add('hash:' + key); return; }
    // 形如文件路径的「引文」且被引文件里没有：相邻列的文件名，不是引用
    if ((/\.md$/i.test(nq) || nq.includes('/') || nq.includes('*')) && !acc.includes(nq)) { noNum.add('path:' + key); return; }
    if (ascii && !acc.includes(nq)) { row.verdict = '无法判定'; row.evidence = `引文片段「${nq.slice(0, 30)}」为短串且被引文件中不存在，疑非引文`; rows.push(row); return; }
    if (row.line >= 1 && row.line <= L.length && hitAll(strip(L[row.line - 1]), parts)) { row.verdict = '逐字命中'; row.evidence = `所标行含引文（逐字）${nq.length < 6 ? '｜短引文≤5 字，命中证据弱' : ''}`; rows.push(row); return; }
    if (row.line >= 1 && row.line <= L.length && hitAll(norm(L[row.line - 1]), nparts)) { row.verdict = '行号错位'; row.evidence = `行号对（L${row.line}），但引文与原文仅差 Markdown 装饰（\` ** | 等）`; rows.push(row); return; }
    const at = acc.indexOf(nq);
    const lineOfOffset = (off) => { let k = 0; while (k + 1 < starts.length && starts[k + 1] <= off) k++; return k + 1; };
    if (at >= 0) { row.verdict = '行号错位'; row.evidence = `引文实际在 L${lineOfOffset(at)}（${lineNote}）`; rows.push(row); return; }
    // 所标行附近（±6 行）就是该引文的原样落点＝行号错位
    if (wHit.length === nparts.length && wide.includes(nq)) { row.verdict = '行号错位'; row.evidence = `引文原样出现在 L${wFrom + 1}–L${wTo}（${lineNote}）`; rows.push(row); return; }
    if (nparts.length > 1) { // 省略号截断：各截须落在同一处
      const pos = nparts.map((x) => acc.indexOf(x));
      if (pos.every((p) => p >= 0) && Math.max(...pos) - Math.min(...pos) <= 4000) { row.verdict = '行号错位'; row.evidence = `省略号各截分别落在 L${[...new Set(pos.map(lineOfOffset))].join('/')}（所标 L${row.line}）`; rows.push(row); return; }
    }
    // 附近 ±2 行：窗口覆盖显著高于全篇覆盖＝该处引文与原文不逐字一致（改字/改字+截断）
    const from = Math.max(0, row.line - 3), to = Math.min(L.length, row.line + 2);
    const near = norm(L.slice(from, to).join(''));
    if (near.length >= 8) {
      const c = cover(nq, near, 2), g = cover(nq, acc, 4);
      const blk = c.best;
      // 改字证据要「强」：窗口内有一段长共同片段、且引文其余部分很短（否则保守判无法判定）
      if (nq.length >= 6 && blk.length >= 0.7 * nq.length && blk.length >= 4 && c.ratio - g.ratio >= 0.4) {
        row.verdict = '引文改字';
        row.evidence = `与 L${from + 1}–L${to} 最长共同片段「${blk.slice(0, 60)}」占引文 ${(blk.length / nq.length * 100).toFixed(0)}%（窗口覆盖 ${(c.ratio * 100).toFixed(0)}%、全篇 ${(g.ratio * 100).toFixed(0)}%）`;
        rows.push(row); return;
      }
      if (c.ratio >= 0.95 && g.ratio >= 0.98) { row.verdict = '行号错位'; row.evidence = `引文为原文截断/排版差异（L${from + 1}–L${to} 覆盖 ${(c.ratio * 100).toFixed(0)}%）`; rows.push(row); return; }
    }
    if (wHit.length >= 2) { row.verdict = '行号错位'; row.evidence = `引文 ${wHit.length}/${nparts.length} 段落在 L${wFrom + 1}–L${wTo}（${lineNote}）`; rows.push(row); return; }
    row.verdict = '无法判定'; row.evidence = `所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 ${(cover(nq, acc).ratio * 100).toFixed(0)}%（需人工复核）`;
    rows.push(row);
  };
  // 扫描 1：逐行（引用一般同在一行；跨行引文用同源扫描 2 兜底）
  // 每行扫两遍：「…」引文与 `…` 引文分开，避免把相邻列的文件名当成引文
  const srcLines = text.split(/\r?\n/);
  let base = 0;
  srcLines.forEach((line) => {
    for (const QT of [QUOTE, QUOTE_BQ]) {
      const re = new RegExp(SRC + QT, 'g'); let m;
      while ((m = re.exec(line)) !== null) { const idx = base + m.index; emit(m, idx); }
    }
    base += line.length + 1;
  });
  // 扫描 2：全文（只补逐行漏掉的：引文跨行）
  for (const QT of [QUOTE, QUOTE_BQ]) {
    const re2 = new RegExp(SRC + QT, 'g'); let m2;
    while ((m2 = re2.exec(text)) !== null) emit(m2, m2.index);
  }
  unnumbered += noNum.size;
}

const tally = { 逐字命中: 0, 行号错位: 0, 引文改字: 0, 无法判定: 0 };
for (const r of rows) tally[r.verdict]++;
const bad = rows.filter((r) => r.verdict !== '逐字命中');
const diff = rows.filter((r) => r.verdict === '引文改字');
const byFile = {};
for (const r of bad) byFile[r.src] = (byFile[r.src] || 0) + 1;
const top = Object.entries(byFile).sort((a, b) => b[1] - a[1]);
const fp = (p) => (existsSync(p) ? createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16) : '缺失');
const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

const md = [];
md.push('# 引用审计报告：报告里的「文件:行号」引用全量机检');
md.push('');
md.push('- 性质：**只读扫描**。本器未修改任何被检文件，只写本报告。');
md.push(`- 扫描范围：${'`app/reports/**/*.md`'}（必，含 ${'`app/reports/archive/**`'}）＋${'`team/**/*.md`'}（可选），共 ${heads.length} 件。`);
md.push('- 判定口径（照抄任务简报）：① 被引文件存在 ② 行号存在 ③ 该行**包含引文**（剥空白、允许截断）。');
md.push('- 三态：**逐字命中**＝所标行含该引文；**行号错位**＝引文确实存在但不在所标行（给出实际行）；**引文改字**＝所标行带内引文与原文不逐字一致；**无法判定**＝被引文件不存在／行号越界／引文过短或疑非引文／全篇核不到。');
md.push('- 若干判定细则（本器自定，明示以便复核）：比对前剥空白；另有一档归一比对额外剥 Markdown 装饰（` ** | ｜ \\ 等），该档命中仍计「行号错位」并注明；引文被省略号切成的多截分别比对；「找得到引文的那一行」＝该行剥空白拼接串首现处（跨行引文按首现行计）。');
md.push('- 已知局限（**不视为已证无错**）：① 只认 `文件名.md` + `L/第/:` + 行号 + 引文 的写法，行号与引文之间超过 40 字符/跨单元格的引用会被漏掉或记入「无法判定」；② 表格行引文常为多列拼接，判定偏保守；③ 指纹样式串（≥8 位 hex、形如文件路径）且被引文件中不存在的按「疑非引文」剔除，不计入总数；④ 引文 ≤5 字的命中标注「证据弱」。');
md.push(`- 复跑命令：\`"$n" app/selfcheck/check-citations.mjs\`（$n＝捆绑 node，工作目录＝工作区根）；幂等可重跑，不改任何被检文件。`);
md.push(`- 指纹：\`${SELF}\` sha256[0:16] = \`${fp(join(ROOT, SELF))}\`；本报告上一版 sha256[0:16] = \`${fp(OUT)}\`（自指，复跑重算）。`);
md.push('');
md.push('## 一 · 总数与分类计数');
md.push('');
md.push('| 项 | 数 |');
md.push('|---|---|');
md.push(`| 带行号的引用总数 | ${rows.length} |`);
md.push(`| 其中 逐字命中 | ${tally.逐字命中} |`);
md.push(`| 其中 行号错位 | ${tally.行号错位} |`);
md.push(`| 其中 引文改字 | ${tally.引文改字} |`);
md.push(`| 其中 无法判定 | ${tally.无法判定} |`);
md.push(`| 问题合计（非逐字命中） | ${bad.length} |`);
md.push(`| （另计：无行号、按口径不验的引用） | ${unnumbered} |`);
md.push('');
md.push('## 二 · 问题集中在哪几件（非逐字命中，按条数降序）');
md.push('');
md.push('| 被检报告 | 问题条数 |');
md.push('|---|---|');
for (const [f, n] of top) md.push(`| \`${f}\` | ${n} |`);
if (!top.length) md.push('| （无） | 0 |');
md.push('');
md.push('## 三 · 问题清单（前 50 条：文件:行 → 引文片段 → 实况）');
md.push('');
md.push(`（引文改字共 ${diff.length} 条，逐条见第四节；此处按被检文件顺序列前 50 条非逐字命中）`);
md.push('');
if (!bad.length) md.push('（无问题条目）');
else {
  md.push('| # | 被检文件:行 | 引用原文 | 引文片段 | 判定 | 实况 |');
  md.push('|---|---|---|---|---|---|');
  bad.slice(0, 50).forEach((r, i) => md.push(`| ${i + 1} | \`${r.src}:${r.srcLine}\` | \`${r.cited}:${r.line}\` | ${cell(r.quote)} | **${r.verdict}** | ${cell(r.evidence)} |`));
  if (bad.length > 50) md.push(`| … | 其余 ${bad.length - 50} 条见第四节全量明细 | | | | |`);
}
md.push('');
md.push(`## 四 · 全量逐条明细（${rows.length} 条，供复核）`);
md.push('');
md.push('| 被检文件:行 | 引用原文 | 引文片段 | 判定 | 实况 |');
md.push('|---|---|---|---|---|');
for (const r of rows) md.push(`| \`${r.src}:${r.srcLine}\` | \`${r.cited}:${r.line}\` | ${cell(r.quote)} | ${r.verdict} | ${cell(r.evidence)} |`);
md.push('');
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, md.join('\n'), 'utf8');
console.log(`CITATIONS total=${rows.length} exact=${tally.逐字命中} lineoff=${tally.行号错位} textmismatch=${tally.引文改字} undecided=${tally.无法判定}`);
console.log(`REPORT ${OUT}`);
console.log(`HOTSPOTS ${top.slice(0, 8).map(([f, n]) => f + '=' + n).join(' ') || '(none)'}`);
