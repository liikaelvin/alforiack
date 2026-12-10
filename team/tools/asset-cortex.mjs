#!/usr/bin/env node
/**
 * team/tools/asset-cortex.mjs —— 资产总目录生成器（机器产出 · 只读 · ESM · 零依赖 · 不 spawn）
 *
 * ## 它做什么
 * 把「读整篇」变成「按行号取段」。对一个路径输出**元数据**：
 *   字节 / 行数 / sha256 前 16 / 章节标题清单（行号＋标题，标题截断 60 字）/ 表格标题行清单（行号＋表头首行，截断 60 字）。
 * `--all` 扫「根目录 `*.md` ＋ `team/**\/*.md`」生成 Markdown 目录（主件默认上限 60 KB；超限按下面的阶梯降级）。
 *
 * ## 硬约束（输出永不包含正文）
 * 只放：**标题 / 表头 / 行号 / 指纹 / 体积**。标题与表头一律按 60 字截断，正文一个字都不进产出件。
 *
 * ## 用法
 *   node team/tools/asset-cortex.mjs <file|dir> [--json]     单点：把元数据打到 stdout
 *   node team/tools/asset-cortex.mjs --all [--out <path>] [--detail <path>] [--budget-kb 60]
 *   node team/tools/asset-cortex.mjs --all --verify          幂等验证：重算一遍与磁盘逐字节比对（不写盘）
 *
 * ## 复跑与幂等
 *   1) 生成：`node team/tools/asset-cortex.mjs --all`
 *   2) 验证：`node team/tools/asset-cortex.mjs --all --verify`   # 退出码 0 ⇒ 与磁盘字节/指纹完全相同
 *   产出件**不含任何时间戳**；同一输入集合 ⇒ 同一字节（顺序＝文件路径字节序＋行号序，与 locale/时区无关）。
 *   **自身产出件排除在扫描外**（本件、明细件、code-map 件）：否则第二遍会把自己的输出扫成输入 ⇒ 复跑不幂等。
 *
 * ## 降级阶梯（预算默认 60 KB；同一输入 ⇒ 同一档，档位与理由写在产出件头部）
 *   full   ：全量逐标题明细 ≤ 预算  ⇒ 单件，不产生明细件
 *   l1     ：全量超预算 ⇒ 主件只留**一级标题**＋全量表，逐标题全量明细拆到明细件
 *   counts ：一级标题仍超预算 ⇒ 主件只留「文件级一行＋标题数」，明细全在明细件
 *
 * ## 退出码
 *   0 成功（含 --verify 一致） · 1 用法错 · 2 路径错 · 4 --verify 不一致
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

const TITLE_MAX = 60; // 标题/表头截断上限（字）
const MAX_HEADINGS_PER_FILE = 2000; // 单文件标题条数硬上限（超限截断并标注）
const DEFAULT_BUDGET_KB = 60;
const DEFAULT_OUT = 'team/dsh/asset-catalog-20261015.md';
const DEFAULT_DETAIL = 'team/tools/asset-catalog-detail-20261015.md';
const GENERATOR_REL = 'team/tools/asset-cortex.mjs';

/** 自身产出件：排除在扫描外（自我循环会让复跑不幂等）。 */
const SELF_OUTPUTS = [
  DEFAULT_OUT,
  DEFAULT_DETAIL,
  'team/dsh/code-map-20261015.md',
  'team/tools/code-map-detail-20261015.md',
];

/** 未纳入 --all 默认扫描范围的资产区（只统计体积与文件数，**不读内容**）。 */
const REGIONS = ['harness', 'lan-anan-plugin', '_tools', '归档', '_备份', '_杂项'];

const exitCode = (code) => {
  process.exitCode = code;
};

function fail(code, msg) {
  process.stderr.write(`asset-cortex: ${msg}\n`);
  exitCode(code);
}

// ---------------------------------------------------------------- 工具

const sha16 = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16);

/** 路径字节序（不用 localeCompare：ICU 版本会影响顺序 ⇒ 影响幂等）。 */
const byPath = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const toRel = (abs) => relative(ROOT, abs).split(sep).join('/');

const cut = (s) => (s.length > TITLE_MAX ? `${s.slice(0, TITLE_MAX)}…` : s);

/** 行数口径：按 \n 切分，去掉末尾空行（末行无换行也算一行）。 */
function splitLines(text) {
  if (text.length === 0) return [];
  const parts = text.split('\n');
  if (parts[parts.length - 1] === '') parts.pop();
  return parts.map((l) => (l.endsWith('\r') ? l.slice(0, -1) : l));
}

/** 章节标题（跳过围栏代码块）＋ Markdown 表格的表头行（首行，跳过分隔行）。 */
function scanStructure(lines) {
  const headings = [];
  const tables = [];
  let fence = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const f = /^\s*(`{3,}|~{3,})/.exec(line);
    if (f) {
      const mark = f[1][0];
      if (fence === null) fence = mark;
      else if (fence === mark) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) {
      headings.push({ line: i + 1, level: h[1].length, title: cut(h[2]) });
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      tables.push({ line: i + 1, title: cut(line.trim()) });
      i += 1; // 跳过分隔行
    }
  }
  const truncated = headings.length > MAX_HEADINGS_PER_FILE;
  return { headings: headings.slice(0, MAX_HEADINGS_PER_FILE), tables, truncated };
}

function analyzeFile(abs) {
  const buf = readFileSync(abs);
  const text = buf.toString('utf8');
  const broken = text.includes('\uFFFD');
  const lines = splitLines(text);
  const st = broken ? { headings: [], tables: [], truncated: false } : scanStructure(lines);
  return {
    rel: toRel(abs),
    bytes: buf.length,
    lines: lines.length,
    sha16: sha16(buf),
    broken,
    headings: st.headings,
    tables: st.tables,
    truncated: st.truncated,
  };
}

function walkMd(absDir, out) {
  let names;
  try {
    names = readdirSync(absDir).sort(byPath);
  } catch {
    return out;
  }
  for (const name of names) {
    const abs = join(absDir, name);
    let st;
    try {
      st = statSync(abs);
    } catch {
      continue;
    }
    if (st.isDirectory()) walkMd(abs, out);
    else if (st.isFile() && name.endsWith('.md')) out.push(abs);
  }
  return out;
}

function jsonSafe(v) {
  return JSON.stringify(v, null, 2);
}

// ---------------------------------------------------------------- 区间统计（只看体积）

function regionStats(rel) {
  const abs = join(ROOT, rel);
  if (!existsSync(abs)) return null;
  let files = 0;
  let bytes = 0;
  let filesNoNm = 0;
  let bytesNoNm = 0;
  let hasNodeModules = false;
  const stack = [abs];
  while (stack.length > 0) {
    const dir = stack.pop();
    let names;
    try {
      names = readdirSync(dir).sort(byPath);
    } catch {
      continue;
    }
    for (const name of names) {
      const p = join(dir, name);
      let st;
      try {
        st = statSync(p);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        if (name === 'node_modules') hasNodeModules = true;
        stack.push(p);
      } else if (st.isFile()) {
        files += 1;
        bytes += st.size;
        if (!p.includes(`${sep}node_modules${sep}`)) {
          filesNoNm += 1;
          bytesNoNm += st.size;
        }
      }
    }
  }
  return { files, bytes, filesNoNm, bytesNoNm, hasNodeModules };
}

/** 区间「一句话」：只取结构化元数据（package.json 的 name/description）或 README 的一级标题；抓不到＝未载。 */
function regionNote(rel) {
  const pkg = join(ROOT, rel, 'package.json');
  if (existsSync(pkg)) {
    try {
      const j = JSON.parse(readFileSync(pkg, 'utf8'));
      const bits = [];
      if (j.name) bits.push(`name=${j.name}`);
      if (j.description) bits.push(`description=${j.description}`);
      if (bits.length > 0) return cut(`package.json: ${bits.join('; ')}`);
    } catch {
      /* 未载 */
    }
  }
  for (const r of ['README.md', 'readme.md', 'INDEX.md']) {
    const p = join(ROOT, rel, r);
    if (!existsSync(p)) continue;
    const lines = splitLines(readFileSync(p, 'utf8'));
    for (let i = 0; i < Math.min(lines.length, 40); i += 1) {
      const m = /^#\s+(.*?)\s*#*\s*$/.exec(lines[i]);
      if (m) return cut(`${r} L${i + 1}: ${m[1]}`);
    }
  }
  return '未载';
}

// ---------------------------------------------------------------- 渲染

/** 只看一层：根目录 *.md（**不递归**，避免把 app/node_modules、harness/node_modules 拖进来）。 */
function listRootMd() {
  const out = [];
  for (const name of readdirSync(ROOT).sort(byPath)) {
    if (!name.endsWith('.md')) continue;
    const abs = join(ROOT, name);
    try {
      if (statSync(abs).isFile()) out.push(abs);
    } catch {
      /* 跳过 */
    }
  }
  return out;
}

function collect(opts) {
  const excluded = new Set(SELF_OUTPUTS);
  // 计数**在排除之后**：否则第二次运行会把上一次的产出件算进「范围」，同一输入却给出不同数字（破坏幂等）。
  const rootFiles = listRootMd().filter((p) => !excluded.has(toRel(p)));
  const teamFiles = walkMd(join(ROOT, 'team'), []).filter((p) => !excluded.has(toRel(p)));
  const seen = new Set();
  const uniq = [];
  for (const p of rootFiles.concat(teamFiles)) {
    const rel = toRel(p);
    if (seen.has(rel)) continue;
    seen.add(rel);
    uniq.push(p);
  }
  uniq.sort((a, b) => byPath(toRel(a), toRel(b)));
  const analyses = uniq.map(analyzeFile);
  const totals = {
    rootCount: rootFiles.length,
    teamCount: teamFiles.length,
    files: analyses.length,
    lines: analyses.reduce((s, f) => s + f.lines, 0),
    bytes: analyses.reduce((s, f) => s + f.bytes, 0),
    headings: analyses.reduce((s, f) => s + f.headings.length, 0),
    tables: analyses.reduce((s, f) => s + f.tables.length, 0),
    broken: analyses.filter((f) => f.broken).map((f) => f.rel),
  };
  return { analyses, totals, opts };
}

function renderUsage(outRel, detailRel, budgetKb) {
  return [
    `**生成器**：\`${GENERATOR_REL}\`（只读 · ESM · 零依赖 · 不 spawn 子进程）`,
    '**复跑命令**：',
    '```',
    `node ${GENERATOR_REL} --all`,
    '```',
    '**幂等验证**（重算一遍与磁盘逐字节比对，不写盘）：',
    '```',
    `node ${GENERATOR_REL} --all --verify`,
    '```',
    '**幂等口径**：产出件不含时间戳；扫描顺序＝文件路径字节序＋行号序；自身产出件排除在扫描外。',
    `**取舍理由**：主件上限 ${budgetKb} KB（任务口径）；超限时按 full→l1→counts 阶梯降级，档位写在下面「本件档位」里。`,
    `**取段方式**：先用「资产总表」挑文件，再 \`node ${GENERATOR_REL} <file>\` 或 \`node team/tools/asset-search.mjs heads <file>\` 按行号取段。`,
    `**明细件**：\`${detailRel}\`（逐标题全量明细；非必要不要整份读）。`,
  ].join('\n');
}

function renderMain(mode, ctx, section, detailMeta, budgetKb) {
  const { analyses, totals, opts } = ctx;
  const out = [];
  out.push('# 资产总目录（机器产出 · 只读）');
  out.push('');
  out.push('> 本件由脚本生成：**只放标题／表头／行号／指纹／体积，不含任何正文**。');
  out.push('');
  out.push('## 0 · 用法、复跑与口径');
  out.push('');
  out.push(renderUsage(opts.out, opts.detail, budgetKb));
  out.push('');
  out.push(`**扫描范围**：根目录 \`*.md\` ${totals.rootCount} 份 ＋ \`team/**/*.md\` ${totals.teamCount} 份 － 自身产出件 ${SELF_OUTPUTS.length} 条 ⇒ **入册 ${totals.files} 份**。`);
  out.push(`**自身产出件（已排除）**：${SELF_OUTPUTS.map((p) => `\`${p}\``).join('、')}。`);
  out.push(`**合计**：${totals.lines} 行 · ${totals.bytes} 字节 · 标题 ${totals.headings} 条 · 表格 ${totals.tables} 张。`);
  out.push(`**本件档位**：\`${mode}\`${mode === 'full' ? '（全量逐标题明细在预算内 ⇒ 单件，无明细件）' : '（全量逐标题明细超预算 ⇒ 明细拆到明细件）'}。`);
  if (detailMeta) {
    out.push(`**明细件**：\`${opts.detail}\` · ${detailMeta.bytes} 字节 · ${detailMeta.lines} 行 · sha256-16 \`${detailMeta.sha16}\`（指纹＝磁盘上那一份，含末尾换行）。`);
  }
  out.push(`**未解码文件**（含 U+FFFD，标题清单记 0）：${totals.broken.length === 0 ? '无' : totals.broken.map((p) => `\`${p}\``).join('、')}。`);
  out.push('');
  out.push('## 1 · 资产总表（文件级一行）');
  out.push('');
  out.push('| # | 文件 | 行 | 字节 | sha256-16 | 标题 | 表格 |');
  out.push('|---:|---|---:|---:|---|---:|---:|');
  analyses.forEach((f, i) => {
    out.push(`| ${i + 1} | \`${f.rel}\` | ${f.lines} | ${f.bytes} | \`${f.sha16}\` | ${f.headings.length}${f.truncated ? '+' : ''} | ${f.tables.length} |`);
  });
  out.push('');
  out.push('## 2 · 章节标题与表格表头');
  out.push('');
  out.push(section);
  out.push('');
  out.push('## 3 · 未纳入 --all 扫描范围的资产区（只给体积；内容未读）');
  out.push('');
  out.push('| 区域 | 文件数 | 字节 | 不含 node_modules | 一句话（结构化元数据） |');
  out.push('|---|---:|---:|---|---|');
  for (const rel of REGIONS) {
    const s = regionStats(rel);
    if (!s) {
      out.push(`| \`${rel}/\` | 未载 | 未载 | 未载 | 未载（目录不存在） |`);
      continue;
    }
    const noNm = s.hasNodeModules ? `${s.filesNoNm} 文件 / ${s.bytesNoNm} 字节` : '—';
    out.push(`| \`${rel}/\` | ${s.files} | ${s.bytes} | ${noNm} | ${regionNote(rel)} |`);
  }
  out.push('');
  out.push('（口径：区域体积＝递归 statSync 求和，含 node_modules；「不含 node_modules」列仅在存在 node_modules 时有值。这些区的正文**未扫描、未入册**，需要时用 `--out`/单点模式另跑。）');
  out.push('');
  return out.join('\n');
}

function renderFullSections(analyses) {
  const out = [];
  out.push(`### 逐文件明细（标题：行号＋级别＋标题截断 ${TITLE_MAX} 字；表头：行号＋首行截断 ${TITLE_MAX} 字）`);
  out.push('');
  for (const f of analyses) {
    out.push(`#### \`${f.rel}\` · ${f.lines} 行 · ${f.bytes} 字节 · sha \`${f.sha16}\` · 标题 ${f.headings.length}${f.truncated ? '+（超单文件上限，已截断）' : ''} · 表格 ${f.tables.length}`);
    for (const h of f.headings) out.push(`- L${h.line} H${h.level} ${h.title}`);
    for (const t of f.tables) out.push(`- L${t.line} 表头 ${t.title}`);
    if (f.headings.length === 0 && f.tables.length === 0) out.push('- （无标题、无表格）');
    out.push('');
  }
  return out.join('\n');
}

function renderL1Sections(analyses) {
  const out = [];
  out.push(`（本档只列**一级标题**；全部级别（H1–H6）＋表格表头的全量明细在明细件里。）`);
  out.push('');
  for (const f of analyses) {
    const l1 = f.headings.filter((h) => h.level === 1);
    const parts = l1.map((h) => `L${h.line} ${h.title}`);
    out.push(`- \`${f.rel}\`：${parts.length === 0 ? '（无一级标题）' : parts.join(' · ')}`);
  }
  out.push('');
  return out.join('\n');
}

function countsSection(analyses, detailRel) {
  const out = [];
  out.push(`（本档不含逐标题明细：预算内放不下。逐标题＋表头全量明细见 \`${detailRel}\`。）`);
  out.push('');
  out.push('文件级一行见上面的「资产总表」（路径／行／字节／sha256-16／标题数／表格数）。');
  out.push('');
  return out.join('\n');
}

function renderDetailFile(ctx, budgetKb) {
  const { analyses, totals, opts } = ctx;
  const out = [];
  out.push('# 资产逐标题明细（机器产出 · 只读）');
  out.push('');
  out.push('> 本件是 `asset-catalog` 的**明细件**：只放标题／表头／行号／指纹／体积，不含正文。');
  out.push('');
  out.push(`**生成器**：\`${GENERATOR_REL}\`；**复跑**：\`node ${GENERATOR_REL} --all\`（主件与明细件同一次运行产出）。`);
  out.push(`**幂等验证**：\`node ${GENERATOR_REL} --all --verify\`（比对主件与明细件，均逐字节相同才退出 0）。`);
  out.push(`**主件**：\`${opts.out}\`（上限 ${budgetKb} KB；本件无上限，是它的明细来源）。`);
  out.push(`**范围**：${totals.files} 份（根目录 ${totals.rootCount} ＋ team ${totals.teamCount} － 自身产出件 ${SELF_OUTPUTS.length}）；标题 ${totals.headings} 条 · 表格 ${totals.tables} 张 · ${totals.lines} 行 · ${totals.bytes} 字节。`);
  out.push('');
  out.push(renderFullSections(analyses));
  return out.join('\n');
}

/** 指纹/体积一律算在**写入磁盘的那一份**上（含末尾换行）——否则件内自报的 sha 与磁盘不符。 */
function metaOf(text) {
  const disk = `${text}\n`;
  return {
    bytes: Buffer.byteLength(disk, 'utf8'),
    lines: splitLines(disk).length,
    sha16: sha16(Buffer.from(disk, 'utf8')),
  };
}

function build(ctx, budgetKb, detailRel) {
  const detailText = renderDetailFile(ctx, budgetKb);
  const detailMeta = metaOf(detailText);
  const budget = budgetKb * 1024;
  const full = renderMain('full', ctx, renderFullSections(ctx.analyses), detailMeta, budgetKb);
  if (Buffer.byteLength(full, 'utf8') <= budget) {
    return { mode: 'full', main: full, detail: null, detailMeta };
  }
  const l1 = renderMain('l1', ctx, renderL1Sections(ctx.analyses), detailMeta, budgetKb);
  if (Buffer.byteLength(l1, 'utf8') <= budget) {
    return { mode: 'l1', main: l1, detail: detailText, detailMeta };
  }
  const counts = renderMain('counts', ctx, countsSection(ctx.analyses, detailRel), detailMeta, budgetKb);
  return { mode: 'counts', main: counts, detail: detailText, detailMeta };
}

// ---------------------------------------------------------------- 入口

function usage() {
  process.stdout.write(
    [
      '用法:',
      `  node ${GENERATOR_REL} <file|dir> [--json]`,
      `  node ${GENERATOR_REL} --all [--out <path>] [--detail <path>] [--budget-kb ${DEFAULT_BUDGET_KB}]`,
      `  node ${GENERATOR_REL} --all --verify`,
      '',
      `默认 --out ${DEFAULT_OUT} · --detail ${DEFAULT_DETAIL}`,
      '',
    ].join('\n'),
  );
}

function main(argv) {
  const opts = {
    all: false,
    verify: false,
    json: false,
    out: DEFAULT_OUT,
    detail: DEFAULT_DETAIL,
    budgetKb: DEFAULT_BUDGET_KB,
    targets: [],
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--all') opts.all = true;
    else if (a === '--verify') opts.verify = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--out') opts.out = argv[(i += 1)];
    else if (a === '--detail') opts.detail = argv[(i += 1)];
    else if (a === '--budget-kb') opts.budgetKb = Number(argv[(i += 1)]);
    else if (a === '-h' || a === '--help') {
      usage();
      return;
    } else if (a.startsWith('--')) {
      fail(1, `未知选项 ${a}`);
      return;
    } else opts.targets.push(a);
  }
  if (!Number.isFinite(opts.budgetKb) || opts.budgetKb <= 0) {
    fail(1, '--budget-kb 需要正数');
    return;
  }

  // 单点 / 单目录模式
  if (!opts.all) {
    if (opts.targets.length === 0) {
      fail(1, '需要 <file|dir> 或 --all');
      return;
    }
    const abs = resolve(ROOT, opts.targets[0]);
    if (!existsSync(abs)) {
      fail(2, `路径不存在: ${opts.targets[0]}`);
      return;
    }
    const st = statSync(abs);
    const list = st.isDirectory() ? walkMd(abs, []).sort((a, b) => byPath(toRel(a), toRel(b))) : [abs];
    if (list.length === 0) {
      fail(2, `没有 .md 文件: ${opts.targets[0]}`);
      return;
    }
    const analyses = list.map(analyzeFile);
    if (opts.json) {
      process.stdout.write(`${jsonSafe(st.isDirectory() ? analyses : analyses[0])}\n`);
      return;
    }
    for (const f of analyses) {
      process.stdout.write(`== ${f.rel} · ${f.lines} 行 · ${f.bytes} 字节 · sha256-16 ${f.sha16} · 标题 ${f.headings.length} · 表格 ${f.tables.length}\n`);
      for (const h of f.headings) process.stdout.write(`  L${h.line} H${h.level} ${h.title}\n`);
      for (const t of f.tables) process.stdout.write(`  L${t.line} 表头 ${t.title}\n`);
    }
    return;
  }

  const ctx = collect(opts);
  const built = build(ctx, opts.budgetKb, opts.detail);
  const mainText = `${built.main}\n`;
  const detailText = built.detail === null ? null : `${built.detail}\n`;

  if (opts.verify) {
    const outAbs = resolve(ROOT, opts.out);
    const detailAbs = resolve(ROOT, opts.detail);
    if (!existsSync(outAbs)) {
      fail(4, `--verify 失败：主件不存在 ${opts.out}`);
      return;
    }
    const disk = readFileSync(outAbs, 'utf8');
    const diskSha = sha16(Buffer.from(disk, 'utf8'));
    const memSha = sha16(Buffer.from(mainText, 'utf8'));
    let ok = disk === mainText;
    if (!ok) {
      const d = splitLines(disk);
      const m = splitLines(mainText);
      let first = -1;
      for (let i = 0; i < Math.max(d.length, m.length); i += 1) {
        if (d[i] !== m[i]) {
          first = i + 1;
          break;
        }
      }
      const diff = d.filter((l, i) => m[i] !== l).length;
      process.stderr.write(`--verify 不一致：磁盘 sha=${diskSha} 内存 sha=${memSha}；首个不同行 L${first}（差异行数 ${diff}）\n`);
      if (first > 0) {
        process.stderr.write(`  磁盘: ${(d[first - 1] ?? '').slice(0, 160)}\n`);
        process.stderr.write(`  重算: ${(m[first - 1] ?? '').slice(0, 160)}\n`);
      }
    }
    if (built.detail === null) {
      if (existsSync(detailAbs)) process.stderr.write(`提示：本档 full ⇒ 不需要明细件，但磁盘上存在 ${opts.detail}（陈旧件，未比对）\n`);
    } else if (!existsSync(detailAbs)) {
      process.stderr.write(`--verify 失败：明细件不存在 ${opts.detail}\n`);
      ok = false;
    } else {
      const dDetail = readFileSync(detailAbs, 'utf8');
      if (dDetail !== detailText) {
        process.stderr.write(`--verify 不一致：明细件 ${opts.detail} 磁盘 sha=${sha16(Buffer.from(dDetail, 'utf8'))} 内存 sha=${sha16(Buffer.from(detailText, 'utf8'))}\n`);
        ok = false;
      }
    }
    process.stdout.write(
      `SUMMARY asset-cortex verify=${ok ? 'ok' : 'MISMATCH'} mode=${built.mode} files=${ctx.totals.files} root=${ctx.totals.rootCount} team=${ctx.totals.teamCount} headings=${ctx.totals.headings} tables=${ctx.totals.tables} mainBytes=${Buffer.byteLength(mainText, 'utf8')} mainLines=${splitLines(mainText).length} mainSha=${memSha} detail=${built.detail ? opts.detail : '-'} detailSha=${built.detail ? built.detailMeta.sha16 : '-'}\n`,
    );
    if (!ok) exitCode(4);
    return;
  }

  const outAbs = resolve(ROOT, opts.out);
  mkdirSync(dirname(outAbs), { recursive: true });
  writeFileSync(outAbs, mainText, 'utf8');
  let detailSha = '-';
  if (detailText !== null) {
    const detailAbs = resolve(ROOT, opts.detail);
    mkdirSync(dirname(detailAbs), { recursive: true });
    writeFileSync(detailAbs, detailText, 'utf8');
    detailSha = built.detailMeta.sha16;
  }
  process.stdout.write(
    `SUMMARY asset-cortex mode=${built.mode} files=${ctx.totals.files} root=${ctx.totals.rootCount} team=${ctx.totals.teamCount} headings=${ctx.totals.headings} tables=${ctx.totals.tables} mainBytes=${Buffer.byteLength(mainText, 'utf8')} mainLines=${splitLines(mainText).length} mainSha=${sha16(Buffer.from(mainText, 'utf8'))} detail=${built.detail ? opts.detail : '-'} detailBytes=${built.detail ? built.detailMeta.bytes : '-'} detailSha=${detailSha}\n`,
  );
}

main(process.argv.slice(2));
