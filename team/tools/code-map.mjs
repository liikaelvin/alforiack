#!/usr/bin/env node
/**
 * team/tools/code-map.mjs —— 代码能力图生成器（机器产出 · 只读 · ESM · 零依赖 · 不 spawn）
 *
 * ## 它做什么
 * 扫 `app/src/**\/*.ts`，每个模块给：路径 / 行数 / 字节 / sha256 前 16 / 导出符号名清单 / 顶层函数名＋行数；
 * 再扫 `app/selfcheck/*.mjs` 与 `app/verify/*.mjs`，逐件抓「这个检查在查什么」（**头注**一句话，抓不到＝未载）
 * 并标出**是否含写操作或 spawn**；入口与调用路径从 `app/package.json`（scripts）、CLI 入口与构建配置推。
 *
 * ## 硬约束
 * 只放：路径 / 行号 / 符号名 / 头注一句话（截断）/ 指纹 / 体积。**不抄函数体、不抄整段头注、不贴源码。**
 *
 * ## 用法
 *   node team/tools/code-map.mjs                      # 生成主件（默认 team/dsh/code-map-20261015.md）
 *   node team/tools/code-map.mjs --json               # 只把机读结果打到 stdout（不写盘）
 *   node team/tools/code-map.mjs --verify             # 幂等验证：重算一遍与磁盘逐字节比对（不写盘）
 *   node team/tools/code-map.mjs --out <path> [--budget-kb 40] [--detail <path>]
 *
 * ## 复跑与幂等
 *   1) 生成：`node team/tools/code-map.mjs`
 *   2) 验证：`node team/tools/code-map.mjs --verify`   # 退出码 0 ⇒ 与磁盘字节/指纹完全相同
 *   产出件**不含时间戳**；顺序＝路径字节序＋行号序；同一输入集合 ⇒ 同一字节。
 *
 * ## 降级阶梯（预算默认 40 KB；同一输入 ⇒ 同一档，档位与理由写在产出件头部）
 *   L0：头注 40 字 · 逐模块明细（全路径）· 检查表全量
 *   L1：头注 28 字 · 逐模块明细（`#序号`＋相对 app/src 的短路径）
 *   L2：头注 20 字 · 逐模块明细（`#序号`＋文件名）
 *   L3：主件只留模块表＋检查表（头注 12 字）；导出/函数明细与全宽头注拆到明细件
 *
 * ## 口径（全部机检，无手写结论）
 *   · 行数＝按 \n 切分去末尾空行；sha256 前 16 位（hex）；字节＝文件原始字节。
 *   · 「导出符号」＝行首 `export` 声明（function/class/interface/type/enum/const/let/var/default）＋ `export { … }`
 *     花括号清单（含多行）＋ `export * from`；函数名后缀 `()`。
 *   · 「顶层函数」＝行首 `function`/`async function`（可带 export 前缀）＋ 行首 `const NAME = … => …`；
 *     行数＝从声明行起**花括号配对的朴素解析**（与 `app/selfcheck/check-code-health.mjs` 同口径）。
 *   · 「查什么」＝该文件**首个块注释**（`/** … *\/`）里第一行可读语句，去掉行首文件名 token 与 Markdown 修饰；
 *     抓不到写「未载」。截断宽度随档位。
 *   · 「写操作／spawn」＝**全文件文本**按模式命中（含注释／字符串／跳过清单里的字面量），只认调用形态 `name(`，不认 import；
 *     短名（rm/exec/spawn/fork/mkdir/unlink/writeFile/appendFile/execFile）要求前面不是标识符字符也不是 `.`
 *     （否则 `confirm(`、`openers.exec(` 会误判），命名空间调用（`fs.rm(`、`cp.spawn(`）单独放行；只报命中名。
 *
 * ## 退出码
 *   0 成功（含 --verify 一致） · 1 用法错 · 2 路径错 · 4 --verify 不一致
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

const GENERATOR_REL = 'team/tools/code-map.mjs';
const DEFAULT_OUT = 'team/dsh/code-map-20261015.md';
const DEFAULT_DETAIL = 'team/tools/code-map-detail-20261015.md';
const DEFAULT_BUDGET_KB = 40;
const SRC_REL = 'app/src';
const CHECK_DIRS = ['app/selfcheck', 'app/verify'];
const REGIONS = ['harness', 'lan-anan-plugin', '_tools'];

/**
 * 「含写操作／spawn」的命中模式：**只认调用形态**（`name(`），不认 import。
 * 短名（rm/exec/spawn/fork/mkdir/unlink/writeFile/appendFile/execFile）额外要求前面既不是标识符字符也不是 `.`
 * （否则 `confirm(`、`openers.exec(`、`respawn(` 会误判）；命名空间调用（`fs.rm(`、`cp.spawn(`）单独放行。
 * 口径：命中＝**全文件文本**命中（含注释／字符串／跳过清单里的字面量），不等于真的执行。
 */
const PATTERNS = [
  { kind: 'write', label: 'writeFileSync', re: /(?<![A-Za-z0-9_$])\.?writeFileSync\s*\(/ },
  { kind: 'write', label: 'appendFileSync', re: /(?<![A-Za-z0-9_$])\.?appendFileSync\s*\(/ },
  { kind: 'write', label: 'mkdirSync', re: /(?<![A-Za-z0-9_$])\.?mkdirSync\s*\(/ },
  { kind: 'write', label: 'rmSync', re: /(?<![A-Za-z0-9_$])\.?rmSync\s*\(/ },
  { kind: 'write', label: 'unlinkSync', re: /(?<![A-Za-z0-9_$])\.?unlinkSync\s*\(/ },
  { kind: 'write', label: 'copyFileSync', re: /(?<![A-Za-z0-9_$])\.?copyFileSync\s*\(/ },
  { kind: 'write', label: 'rmdirSync', re: /(?<![A-Za-z0-9_$])\.?rmdirSync\s*\(/ },
  { kind: 'write', label: 'createWriteStream', re: /(?<![A-Za-z0-9_$])\.?createWriteStream\s*\(/ },
  { kind: 'write', label: 'writeRecordFile', re: /(?<![A-Za-z0-9_$])\.?writeRecordFile\s*\(/ },
  { kind: 'write', label: 'writeFile', re: /(?<![A-Za-z0-9_$.])writeFile\s*\(|\b(?:fs|fsp|fsPromises)\.writeFile\s*\(/ },
  { kind: 'write', label: 'appendFile', re: /(?<![A-Za-z0-9_$.])appendFile\s*\(|\b(?:fs|fsp|fsPromises)\.appendFile\s*\(/ },
  { kind: 'write', label: 'mkdir', re: /(?<![A-Za-z0-9_$.])mkdir\s*\(|\b(?:fs|fsp|fsPromises)\.mkdir\s*\(/ },
  { kind: 'write', label: 'rm', re: /(?<![A-Za-z0-9_$.])rm\s*\(|\b(?:fs|fsp|fsPromises)\.rm\s*\(/ },
  { kind: 'write', label: 'unlink', re: /(?<![A-Za-z0-9_$.])unlink\s*\(|\b(?:fs|fsp|fsPromises)\.unlink\s*\(/ },
  { kind: 'spawn', label: 'child_process', re: /child_process/ },
  { kind: 'spawn', label: 'spawnSync', re: /(?<![A-Za-z0-9_$])\.?spawnSync\s*\(/ },
  { kind: 'spawn', label: 'spawn', re: /(?<![A-Za-z0-9_$.])spawn\s*\(|\b(?:cp|childProcess)\.spawn\s*\(/ },
  { kind: 'spawn', label: 'execSync', re: /(?<![A-Za-z0-9_$])\.?execSync\s*\(/ },
  { kind: 'spawn', label: 'execFileSync', re: /(?<![A-Za-z0-9_$])\.?execFileSync\s*\(/ },
  { kind: 'spawn', label: 'execFile', re: /(?<![A-Za-z0-9_$.])execFile\s*\(|\b(?:cp|childProcess)\.execFile\s*\(/ },
  { kind: 'spawn', label: 'exec', re: /(?<![A-Za-z0-9_$.])exec\s*\(|\b(?:cp|childProcess)\.exec\s*\(/ },
  { kind: 'spawn', label: 'fork', re: /(?<![A-Za-z0-9_$.])fork\s*\(|\b(?:cp|childProcess)\.fork\s*\(/ },
];

const exitCode = (code) => {
  process.exitCode = code;
};
function fail(code, msg) {
  process.stderr.write(`code-map: ${msg}\n`);
  exitCode(code);
}

const sha16 = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16);
const byPath = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const toRel = (abs) => relative(ROOT, abs).split(sep).join('/');
const cut = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);

function splitLines(text) {
  if (text.length === 0) return [];
  const parts = text.split('\n');
  if (parts[parts.length - 1] === '') parts.pop();
  return parts.map((l) => (l.endsWith('\r') ? l.slice(0, -1) : l));
}

function walk(dirAbs, ext, out) {
  let names;
  try {
    names = readdirSync(dirAbs).sort(byPath);
  } catch {
    return out;
  }
  for (const name of names) {
    const abs = join(dirAbs, name);
    let st;
    try {
      st = statSync(abs);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(abs, ext, out);
    else if (st.isFile() && name.endsWith(ext)) out.push(abs);
  }
  return out;
}

// ---------------------------------------------------------------- 头注「查什么」

/** 首个块注释里的第一行可读语句（去文件名 token、去 Markdown 修饰）。抓不到＝未载。 */
function purposeOf(lines, selfPath) {
  let start = -1;
  let end = -1;
  const limit = Math.min(lines.length, 120);
  for (let i = 0; i < limit; i += 1) {
    if (start === -1 && /^\s*\/\*\*/.test(lines[i])) {
      start = i;
      if (/\*\/\s*$/.test(lines[i]) && i > start) end = i;
      continue;
    }
    if (start !== -1 && /\*\//.test(lines[i])) {
      end = i;
      break;
    }
  }
  if (start === -1) return { text: '未载', line: null };
  if (end === -1) end = Math.min(start + 40, lines.length - 1);
  for (let i = start; i <= end; i += 1) {
    let raw = lines[i]
      .replace(/^\s*\/\*\*\s?/, '')
      .replace(/\*\/\s*$/, '')
      .replace(/^\s*\*\s?/, '')
      .trim();
    if (raw === '' || raw.startsWith('#!') || raw.startsWith('/*')) continue;
    raw = raw.replace(/^\S*\.(mjs|ts|js|md)\b\s*(——|--|·|:)?\s*/, ''); // 去掉行首文件名 token
    raw = raw.replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();
    if (raw === '') continue;
    return { text: raw, line: i + 1 };
  }
  return { text: '未载', line: null };
}

// ---------------------------------------------------------------- app/src 分析

function stripNoiseFactory() {
  let inBlock = false;
  return (line) => {
    let out = '';
    let i = 0;
    while (i < line.length) {
      if (inBlock) {
        const e = line.indexOf('*/', i);
        if (e === -1) return out;
        inBlock = false;
        i = e + 2;
        continue;
      }
      const c = line[i];
      if (c === '/' && line[i + 1] === '/') return out;
      if (c === '/' && line[i + 1] === '*') {
        inBlock = true;
        i += 2;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        const quote = c;
        i += 1;
        while (i < line.length && line[i] !== quote) {
          if (line[i] === '\\') i += 1;
          i += 1;
        }
        i += 1;
        out += '""';
        continue;
      }
      out += c;
      i += 1;
    }
    return out;
  };
}

/** 花括号配对的朴素解析（与 check-code-health.mjs 同口径）。 */
function spanOf(lines, startIdx, strip) {
  let depth = 0;
  let started = false;
  for (let i = startIdx; i < lines.length; i += 1) {
    for (const ch of strip(lines[i])) {
      if (ch === '{') {
        depth += 1;
        started = true;
      } else if (ch === '}') depth -= 1;
    }
    if (started && depth <= 0) return i - startIdx + 1;
  }
  return started ? lines.length - startIdx : 1;
}

function analyzeTs(abs) {
  const buf = readFileSync(abs);
  const text = buf.toString('utf8');
  const lines = splitLines(text);
  const strip = stripNoiseFactory();
  const exports = [];
  const funcs = [];
  const pushExport = (name) => {
    if (name && !exports.includes(name)) exports.push(name);
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    let m = /^export\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)/.exec(line);
    if (m) {
      pushExport(`${m[1]}()`);
      funcs.push({ name: m[1], line: i + 1, span: spanOf(lines, i, strip) });
      continue;
    }
    m = /^export\s+(?:abstract\s+)?class\s+([A-Za-z0-9_$]+)/.exec(line);
    if (m) {
      pushExport(m[1]);
      continue;
    }
    m = /^export\s+interface\s+([A-Za-z0-9_$]+)/.exec(line);
    if (m) {
      pushExport(m[1]);
      continue;
    }
    m = /^export\s+type\s+([A-Za-z0-9_$]+)/.exec(line);
    if (m) {
      pushExport(m[1]);
      continue;
    }
    m = /^export\s+enum\s+([A-Za-z0-9_$]+)/.exec(line);
    if (m) {
      pushExport(m[1]);
      continue;
    }
    m = /^export\s+(?:const|let|var)\s+([A-Za-z0-9_$]+)/.exec(line);
    if (m) {
      pushExport(m[1]);
      if (/=>|=\s*(?:async\s+)?function\b/.test(line)) funcs.push({ name: m[1], line: i + 1, span: spanOf(lines, i, strip) });
      continue;
    }
    m = /^export\s+default\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)/.exec(line);
    if (m) {
      pushExport(`${m[1]}()`);
      funcs.push({ name: m[1], line: i + 1, span: spanOf(lines, i, strip) });
      continue;
    }
    if (/^export\s+default\b/.test(line)) {
      pushExport('(default)');
      continue;
    }
    if (/^export\s+\*\s+from\b/.test(line)) {
      pushExport('(export *)');
      continue;
    }
    if (/^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)/.test(line)) {
      const f = /^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)/.exec(line);
      funcs.push({ name: f[1], line: i + 1, span: spanOf(lines, i, strip) });
      continue;
    }
  }
  // 花括号形式的导出清单（可能跨行）
  const braceRe = /^export\s+(?:type\s+)?\{([\s\S]*?)\}/gm;
  let bm;
  while ((bm = braceRe.exec(text)) !== null) {
    for (const raw of bm[1].split(',')) {
      let name = raw.replace(/\s+/g, ' ').trim().replace(/^type\s+/, '');
      if (name === '') continue;
      const as = /\bas\s+([A-Za-z0-9_$]+)$/.exec(name);
      if (as) name = as[1];
      if (/^[A-Za-z0-9_$]+$/.test(name)) pushExport(name);
    }
  }
  return {
    rel: toRel(abs),
    lines: lines.length,
    bytes: buf.length,
    sha16: sha16(buf),
    exports,
    funcs: funcs.sort((a, b) => a.line - b.line),
  };
}

// ---------------------------------------------------------------- 检查件分析

function analyzeCheck(abs, noteMax) {
  const buf = readFileSync(abs);
  const text = buf.toString('utf8');
  const lines = splitLines(text);
  const p = purposeOf(lines, toRel(abs));
  /** 命中名＋**首个命中行号**（读者可核对：例如总闸命中的是它自己的跳过判据行，不是它自己 spawn）。 */
  const hit = (kind) =>
    PATTERNS.filter((x) => x.kind === kind && x.re.test(text)).map((x) => {
      let at = null;
      for (const pass of [0, 1]) {
        for (let i = 0; i < lines.length; i += 1) {
          const isComment = /^\s*(\/\/|\*|\/\*)/.test(lines[i]);
          if (pass === 0 && isComment) continue; // 先找**代码行**的命中，找不到再退回注释行
          if (x.re.test(lines[i])) {
            at = i + 1;
            break;
          }
        }
        if (at !== null) break;
      }
      return `${x.label}${at ? `@L${at}` : ''}`;
    });
  return {
    rel: toRel(abs),
    lines: lines.length,
    noteLine: p.line,
    note: p.text === '未载' ? '未载' : cut(p.text, noteMax),
    noteRaw: p.text,
    write: hit('write'),
    spawn: hit('spawn'),
  };
}

// ---------------------------------------------------------------- 区间体积（不读内容）

function regionStats(rel) {
  const abs = join(ROOT, rel);
  if (!existsSync(abs)) return null;
  let files = 0;
  let bytes = 0;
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
      if (st.isDirectory()) stack.push(p);
      else if (st.isFile()) {
        files += 1;
        bytes += st.size;
      }
    }
  }
  return { files, bytes };
}

function regionNote(rel) {
  const pkg = join(ROOT, rel, 'package.json');
  if (existsSync(pkg)) {
    try {
      const j = JSON.parse(readFileSync(pkg, 'utf8'));
      const bits = [];
      if (j.name) bits.push(`name=${j.name}`);
      if (j.description) bits.push(`description=${j.description}`);
      if (bits.length > 0) return cut(`package.json: ${bits.join('; ')}`, 60);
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
      if (m) return cut(`${r} L${i + 1}: ${m[1]}`, 60);
    }
  }
  return '未载';
}

// ---------------------------------------------------------------- 采集

const LEVELS = [
  { id: 'L0', noteMax: 40, exCap: 3, fnCap: 1 },
  { id: 'L1', noteMax: 32, exCap: 2, fnCap: 1 },
  { id: 'L2', noteMax: 24, exCap: 1, fnCap: 0 },
  { id: 'L3', noteMax: 16, exCap: 0, fnCap: 0 },
];

function collect(level) {
  const srcFiles = walk(join(ROOT, SRC_REL), '.ts', []).sort((a, b) => byPath(toRel(a), toRel(b)));
  const modules = srcFiles.map(analyzeTs);
  const checkFiles = CHECK_DIRS.flatMap((d) => walk(join(ROOT, d), '.mjs', []).map(toRel)).sort(byPath);
  const checks = checkFiles.map((rel) => analyzeCheck(resolve(ROOT, rel), level.noteMax));
  return { modules, checks };
}

function lineOf(rel, re) {
  const lines = splitLines(readFileSync(resolve(ROOT, rel), 'utf8'));
  for (let i = 0; i < lines.length; i += 1) if (re.test(lines[i])) return i + 1;
  return null;
}

function pkgInfo() {
  const rel = 'app/package.json';
  const abs = resolve(ROOT, rel);
  const out = { rel, exists: existsSync(abs), scripts: null, name: null, type: null };
  if (!out.exists) return out;
  try {
    const j = JSON.parse(readFileSync(abs, 'utf8'));
    out.name = j.name ?? null;
    out.type = j.type ?? null;
    out.scripts = j.scripts ?? null;
  } catch {
    /* 未载 */
  }
  return out;
}

function tsconfigInfo() {
  const rel = 'app/tsconfig.build.json';
  const abs = resolve(ROOT, rel);
  if (!existsSync(abs)) return { rel, exists: false };
  const text = readFileSync(abs, 'utf8');
  const grab = (key) => {
    const m = new RegExp(`"${key}"\\s*:\\s*"([^"]+)"`).exec(text);
    return m ? m[1] : null;
  };
  const l = (key) => lineOf(rel, new RegExp(`"${key}"`));
  return { rel, exists: true, outDir: grab('outDir'), rootDir: grab('rootDir'), outDirLine: l('outDir'), rootDirLine: l('rootDir') };
}

// ---------------------------------------------------------------- 渲染

function renderUsage(outRel, detailRel, budgetKb, level, detailMeta) {
  return [
    `**生成器**：\`${GENERATOR_REL}\`（只读 · ESM · 零依赖 · 不 spawn 子进程）`,
    '**复跑命令**：',
    '```',
    `node ${GENERATOR_REL}`,
    '```',
    '**幂等验证**（重算一遍与磁盘逐字节比对，不写盘）：',
    '```',
    `node ${GENERATOR_REL} --verify`,
    '```',
    '**幂等口径**：产出件不含时间戳；顺序＝路径字节序＋行号序；同一输入集合 ⇒ 同一字节。',
    `**取舍理由**：主件上限 ${budgetKb} KB（任务口径）；超限按 L0→L3 阶梯降级（口径见脚本头注），本件档位见下。`,
    `**明细件**：\`${detailRel}\`${detailMeta ? ` · ${detailMeta.bytes} 字节 · ${detailMeta.lines} 行 · sha256-16 \`${detailMeta.sha16}\`` : ''}（**全量**导出/函数清单＋未截断头注；主件只给有界清单）。`,
    `**取段方式**：先按下表定位模块，再按行号取那一行——\`node team/tools/asset-search.mjs section <file> <heading>\` 或 \`read\` 指定行区间。`,
  ].join('\n');
}

/** 模块表：一行一模块。`exCap`/`fnCap` ＝ 「样例」列每格最多列几个符号（0 ＝ 不设该样例列）。 */
function renderModuleTable(modules, exCap, fnCap) {
  const sample = (names, cap, map) => {
    if (cap === 0) return null;
    if (names.length === 0) return '（无）';
    const body = names.slice(0, cap).map(map).join(', ');
    return names.length > cap ? `${body} … +${names.length - cap}` : body;
  };
  const head = ['#', '模块（相对 app/src）', '行', 'sha256-16', '导出', '顶层函数'];
  const seps = ['---:', '---', '---:', '---', '---:', '---:'];
  if (exCap > 0) {
    head.push(`导出样例（前 ${exCap}）`);
    seps.push('---');
  }
  if (fnCap > 0) {
    head.push(`函数样例（前 ${fnCap}）`);
    seps.push('---');
  }
  const out = [];
  out.push(`| ${head.join(' | ')} |`);
  out.push(`|${seps.join('|')}|`);
  modules.forEach((m, i) => {
    const rel = m.rel.startsWith(`${SRC_REL}/`) ? m.rel.slice(SRC_REL.length + 1) : m.rel;
    const cells = [`${i + 1}`, `\`${rel}\``, `${m.lines}`, `\`${m.sha16}\``, `${m.exports.length}`, `${m.funcs.length}`];
    if (exCap > 0) cells.push(sample(m.exports, exCap, (n) => n));
    if (fnCap > 0) cells.push(sample(m.funcs, fnCap, (f) => `${f.name}(${f.span})@L${f.line}`));
    out.push(`| ${cells.join(' | ')} |`);
  });
  return out.join('\n');
}

/**
 * 逐模块**全量**符号清单（只给明细件用；主件改用模块表的「样例」列，避免声明文件把预算吃光）。
 * `name()` ＝ 函数；括号内 ＝ 行数（花括号配对口径）；`@L` ＝ 声明行号。
 */
function renderSymbols(modules) {
  const out = [];
  out.push('（全量；`name()` ＝ 函数；函数括号内 ＝ **行数**（花括号配对口径），`@L` ＝ 声明行号。）');
  out.push('');
  modules.forEach((m) => {
    const ex = m.exports.length === 0 ? '（无）' : m.exports.join(', ');
    const fn = m.funcs.length === 0 ? '（无）' : m.funcs.map((f) => `${f.name}(${f.span})@L${f.line}`).join(', ');
    out.push(`- \`${m.rel}\``);
    out.push(`  - 导出（${m.exports.length}）：${ex}`);
    out.push(`  - 顶层函数（${m.funcs.length}）：${fn}`);
  });
  return out.join('\n');
}

function renderEntrySection(level) {
  const out = [];
  const pkg = pkgInfo();
  const tsc = tsconfigInfo();
  const distFiles = walk(join(ROOT, 'app/dist'), '.js', []);
  const verifyAll = readdirSync(resolve(ROOT, 'app/verify'))
    .filter((n) => /(^|[-.])(all|index|run-all)\.mjs$/.test(n))
    .sort(byPath);
  const rootPkg = existsSync(resolve(ROOT, 'package.json'));
  out.push(`- **npm scripts**：\`${pkg.rel}\` ${pkg.exists ? `存在（name=\`${pkg.name}\`、type=\`${pkg.type}\`）` : '不存在'}；\`scripts\` 字段＝${pkg.scripts ? `\`${Object.keys(pkg.scripts).join(', ')}\`` : '**未载**'}；根目录 \`package.json\`＝${rootPkg ? '存在' : '不存在'} ⇒ 脚本入口${pkg.scripts ? '' : '**未载**（无 npm 脚本可推）'}。`);
  out.push(`- **CLI 入口**：\`app/src/cli/main.ts\` · ${splitLines(readFileSync(resolve(ROOT, 'app/src/cli/main.ts'), 'utf8')).length} 行`);
  out.push(`- **构建链**：\`${tsc.rel}\`${tsc.exists ? ` L${tsc.outDirLine} \`outDir=${tsc.outDir}\` · L${tsc.rootDirLine} \`rootDir=${tsc.rootDir}\`` : ' 未载'}`.replace(/\n/g, ''));
  out.push(`- **编译产物**：\`app/dist/**/*.js\` ${distFiles.length} 个（入口产物 \`app/dist/cli/main.js\`＝${existsSync(resolve(ROOT, 'app/dist/cli/main.js')) ? '存在' : '未载'}）`);
  out.push('- **调用路径（推自文件与头注，不展开正文）**：');
  const cliDir = walk(join(ROOT, 'app/src/cli'), '.ts', []).sort((a, b) => byPath(a, b));
  const cliEntries = cliDir.map((p) => {
    const lines = splitLines(readFileSync(p, 'utf8'));
    const q = purposeOf(lines, toRel(p));
    return { rel: toRel(p), n: lines.length, note: cut(q.text, level.noteMax), line: q.line };
  });
  out.push(`  - \`app/src/cli/\` 共 ${cliDir.length} 个 .ts 入口（逐件：路径 · 行 · 头注一句话 · 头注行）：`);
  for (const c of cliEntries) out.push(`    - \`${c.rel}\` · ${c.n} 行 · ${c.note}${c.line ? ` · L${c.line}` : ''}`);
  const checkAll = 'app/selfcheck/check-all.mjs';
  out.push(`  - 自检总闸 \`${checkAll}\`：同进程动态 import 同目录 *.mjs（\`readdirSync(\` L${lineOf(checkAll, /readdirSync\(/)} · \`await import(\` L${lineOf(checkAll, /await import\(/)}）；它自报的跳过判据：含 \`child_process|spawn\`（L${lineOf(checkAll, /child_process\|spawnSync/)}）或含写操作（L${lineOf(checkAll, /writeFileSync\|writeRecordFile\|mkdirSync/)}）。`);
  out.push(`  - 独立核验 \`app/verify/*.mjs\`：逐个 \`node app/verify/<name>.mjs\` 单跑；总闸件＝${verifyAll.length === 0 ? '**未载**' : verifyAll.map((n) => `\`${n}\``).join('、')}。`);
  out.push(`  - 依赖图工具：\`app/selfcheck/import-graph.mjs\`（${existsSync(resolve(ROOT, 'app/selfcheck/lib/import-graph.mjs')) ? '库在 `app/selfcheck/lib/import-graph.mjs`' : '库未载'}）。`);
  return out.join('\n');
}

/** 检查清单表。「写/spawn」合成一列（省字节）：`—`／`写(…)`／`spawn(…)`／`写+spawn(…)`。 */
function renderCheckTable(checks, noteMax) {
  const out = [];
  const flag = (c) => {
    const w = c.write;
    const s = c.spawn;
    const brief = (xs) => `${xs.slice(0, 2).join(', ')}${xs.length > 2 ? ', …' : ''}`;
    if (w.length === 0 && s.length === 0) return '—';
    if (w.length > 0 && s.length > 0) return `写+spawn(${w[0]}, ${s[0]})`;
    if (w.length > 0) return `写(${brief(w)})`;
    return `spawn(${brief(s)})`;
  };
  out.push(`| # | 检查件 | 查什么（头注一句话，截断 ${noteMax} 字） | 头注行 | 写/spawn | 行 |`);
  out.push('|---:|---|---|---:|---|---:|');
  checks.forEach((c, i) => {
    out.push(`| ${i + 1} | \`${c.rel}\` | ${c.note} | ${c.noteLine ?? '—'} | ${flag(c)} | ${c.lines} |`);
  });
  out.push('');
  const w = checks.filter((c) => c.write.length > 0).length;
  const s = checks.filter((c) => c.spawn.length > 0).length;
  out.push(`合计：${checks.length} 件；含写操作 ${w} 件；含 spawn ${s} 件；两样都无 ${checks.filter((c) => c.write.length === 0 && c.spawn.length === 0).length} 件（模式口径见 §0）。`);
  return out.join('\n');
}

function renderRegions() {
  const out = [];
  out.push('| 区域 | 文件数 | 字节 | 一句话（结构化元数据，不读正文） |');
  out.push('|---|---:|---:|---|');
  for (const rel of REGIONS) {
    const s = regionStats(rel);
    if (!s) {
      out.push(`| \`${rel}/\` | 未载 | 未载 | 未载（目录不存在） |`);
      continue;
    }
    out.push(`| \`${rel}/\` | ${s.files} | ${s.bytes} | ${regionNote(rel)} |`);
  }
  out.push('');
  out.push('（这些区**未逐个文件扫描**，只统计体积与结构化元数据；要入能力图请用 `--out` 另跑或先给指针。）');
  return out.join('\n');
}

function renderMain(level, data, outRel, detailRel, budgetKb, detailMeta) {
  const { modules, checks } = data;
  const exTotal = modules.reduce((s, m) => s + m.exports.length, 0);
  const fnTotal = modules.reduce((s, m) => s + m.funcs.length, 0);
  const out = [];
  out.push('# 代码能力图（机器产出 · 只读）');
  out.push('');
  out.push('> 本件由脚本生成：只放路径／行号／符号名／头注一句话／指纹／体积，**不含源码正文**。');
  out.push('');
  out.push('## 0 · 用法、复跑与口径');
  out.push('');
  out.push(renderUsage(outRel, detailRel, budgetKb, level, detailMeta));
  out.push('');
  out.push(`**本件档位**：\`${level.id}\`（头注截断 ${level.noteMax} 字 · 模块表样例列＝导出前 ${level.exCap} 个 / 函数前 ${level.fnCap} 个；0 ＝ 该列不设）。`);
  out.push(`**规模**：\`${SRC_REL}/**/*.ts\` **${modules.length} 个模块** · ${modules.reduce((s, m) => s + m.lines, 0)} 行 · 导出符号 **${exTotal} 个** · 顶层函数 **${fnTotal} 个**；检查件 **${checks.length} 件**（${CHECK_DIRS.join(' ＋ ')}）。`);
  out.push('');
  out.push('## 1 · app/src 模块表');
  out.push('');
  out.push(renderModuleTable(modules, level.exCap, level.fnCap));
  out.push('');
  out.push('### 1.1 全量导出与顶层函数清单');
  out.push('');
  out.push(`（主件只给「样例」列（有界）；**全量逐模块清单＋未截断头注在明细件** \`${detailRel}\`${detailMeta ? `（${detailMeta.bytes} 字节 · sha256-16 \`${detailMeta.sha16}\`）` : ''}。函数括号内 ＝ 行数，\`@L\` ＝ 声明行号。）`);
  out.push('');
  out.push('## 2 · 入口与调用路径');
  out.push('');
  out.push(renderEntrySection(level));
  out.push('');
  out.push('## 3 · 检查清单表（在查什么）');
  out.push('');
  out.push(renderCheckTable(checks, level.noteMax));
  out.push('');
  out.push('## 4 · 旧代码区域（只给一句话＋体积）');
  out.push('');
  out.push(renderRegions());
  out.push('');
  return out.join('\n');
}

function renderDetail(level, data, outRel, budgetKb) {
  const { modules, checks } = data;
  const out = [];
  out.push('# 代码能力图 · 明细件（机器产出 · 只读）');
  out.push('');
  out.push(`> \`${outRel}\` 的明细件（主件上限 ${budgetKb} KB 放不下时才会产生）。只放符号名／行号／头注一句话，不含源码正文。`);
  out.push('');
  out.push(`**生成器**：\`${GENERATOR_REL}\`；**复跑**：\`node ${GENERATOR_REL}\`（主件与明细件同一次运行产出）；**幂等验证**：\`node ${GENERATOR_REL} --verify\`。`);
  out.push(`**规模**：${modules.length} 个模块 · 检查件 ${checks.length} 件。`);
  out.push('');
  out.push('## 1 · 导出与顶层函数明细（全量）');
  out.push('');
  out.push(renderSymbols(modules));
  out.push('');
  out.push('## 2 · 检查件头注全文（一句话，未截断）＋ 命中模式');
  out.push('');
  out.push('| # | 检查件 | 查什么（未截断） | 头注行 | 写操作命中 | spawn 命中 | 行 |');
  out.push('|---:|---|---|---:|---|---|---:|');
  checks.forEach((c, i) => {
    out.push(`| ${i + 1} | \`${c.rel}\` | ${c.noteRaw} | ${c.noteLine ?? '—'} | ${c.write.length === 0 ? '—' : c.write.join(', ')} | ${c.spawn.length === 0 ? '—' : c.spawn.join(', ')} | ${c.lines} |`);
  });
  out.push('');
  return out.join('\n');
}

function metaOf(text) {
  const disk = `${text}\n`;
  return { bytes: Buffer.byteLength(disk, 'utf8'), lines: splitLines(disk).length, sha16: sha16(Buffer.from(disk, 'utf8')) };
}

function build(opts) {
  const budget = opts.budgetKb * 1024;
  let last = null;
  for (const level of LEVELS) {
    const data = collect(level);
    const detailText = renderDetail(level, data, opts.out, opts.budgetKb);
    const detailMeta = metaOf(detailText);
    const main = renderMain(level, data, opts.out, opts.detail, opts.budgetKb, detailMeta);
    last = { level, data, detailText, detailMeta, main };
    if (Buffer.byteLength(`${main}\n`, 'utf8') <= budget) return last;
  }
  process.stderr.write(`code-map: 警告 —— L3 仍超预算 ${opts.budgetKb} KB（主件 ${Buffer.byteLength(`${last.main}\n`, 'utf8')} 字节）；照写不静默截断。\n`);
  return last;
}

// ---------------------------------------------------------------- 入口

function usage() {
  process.stdout.write(
    [
      '用法:',
      `  node ${GENERATOR_REL} [--out <path>] [--detail <path>] [--budget-kb ${DEFAULT_BUDGET_KB}] [--json] [--verify]`,
      `默认 --out ${DEFAULT_OUT} · --detail ${DEFAULT_DETAIL}`,
      '',
    ].join('\n'),
  );
}

function main(argv) {
  const opts = { out: DEFAULT_OUT, detail: DEFAULT_DETAIL, budgetKb: DEFAULT_BUDGET_KB, json: false, verify: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--verify') opts.verify = true;
    else if (a === '--out') opts.out = argv[(i += 1)];
    else if (a === '--detail') opts.detail = argv[(i += 1)];
    else if (a === '--budget-kb') opts.budgetKb = Number(argv[(i += 1)]);
    else if (a === '-h' || a === '--help') {
      usage();
      return;
    } else {
      fail(1, `未知参数 ${a}`);
      return;
    }
  }
  if (!Number.isFinite(opts.budgetKb) || opts.budgetKb <= 0) {
    fail(1, '--budget-kb 需要正数');
    return;
  }

  const built = build(opts);
  const mainText = `${built.main}\n`;
  const detailText = `${built.detailText}\n`;
  const exTotal = built.data.modules.reduce((s, m) => s + m.exports.length, 0);
  const fnTotal = built.data.modules.reduce((s, m) => s + m.funcs.length, 0);
  const wCount = built.data.checks.filter((c) => c.write.length > 0).length;
  const sCount = built.data.checks.filter((c) => c.spawn.length > 0).length;
  const summary = (extra) =>
    `SUMMARY code-map ${extra} level=${built.level.id} modules=${built.data.modules.length} exports=${exTotal} fns=${fnTotal} checks=${built.data.checks.length} checksWrite=${wCount} checksSpawn=${sCount} mainBytes=${Buffer.byteLength(mainText, 'utf8')} mainLines=${splitLines(mainText).length} mainSha=${sha16(Buffer.from(mainText, 'utf8'))} detail=${opts.detail} detailBytes=${built.detailMeta.bytes} detailSha=${built.detailMeta.sha16}\n`;

  if (opts.json) {
    process.stdout.write(
      `${JSON.stringify(
        {
          level: built.level.id,
          modules: built.data.modules.map((m) => ({ rel: m.rel, lines: m.lines, bytes: m.bytes, sha16: m.sha16, exports: m.exports, funcs: m.funcs })),
          checks: built.data.checks.map((c) => ({ rel: c.rel, lines: c.lines, note: c.noteRaw, noteLine: c.noteLine, write: c.write, spawn: c.spawn })),
        },
        null,
        2,
      )}\n`,
    );
    return;
  }

  if (opts.verify) {
    const outAbs = resolve(ROOT, opts.out);
    const detailAbs = resolve(ROOT, opts.detail);
    let ok = true;
    if (!existsSync(outAbs)) {
      fail(4, `--verify 失败：主件不存在 ${opts.out}`);
      return;
    }
    const disk = readFileSync(outAbs, 'utf8');
    if (disk !== mainText) {
      const d = splitLines(disk);
      const m = splitLines(mainText);
      let first = -1;
      for (let i = 0; i < Math.max(d.length, m.length); i += 1)
        if (d[i] !== m[i]) {
          first = i + 1;
          break;
        }
      ok = false;
      process.stderr.write(
        `--verify 不一致：磁盘 sha=${sha16(Buffer.from(disk, 'utf8'))} 内存 sha=${sha16(Buffer.from(mainText, 'utf8'))}；首个不同行 L${first}\n  磁盘: ${(d[first - 1] ?? '').slice(0, 160)}\n  重算: ${(m[first - 1] ?? '').slice(0, 160)}\n`,
      );
    }
    if (!existsSync(detailAbs)) {
      ok = false;
      process.stderr.write(`--verify 失败：明细件不存在 ${opts.detail}\n`);
    } else if (readFileSync(detailAbs, 'utf8') !== detailText) {
      ok = false;
      process.stderr.write(`--verify 不一致：明细件 ${opts.detail}\n`);
    }
    process.stdout.write(summary(`verify=${ok ? 'ok' : 'MISMATCH'}`));
    if (!ok) exitCode(4);
    return;
  }

  const outAbs = resolve(ROOT, opts.out);
  mkdirSync(dirname(outAbs), { recursive: true });
  writeFileSync(outAbs, mainText, 'utf8');
  if (detailText !== null) {
    const detailAbs = resolve(ROOT, opts.detail);
    mkdirSync(dirname(detailAbs), { recursive: true });
    writeFileSync(detailAbs, detailText, 'utf8');
  }
  process.stdout.write(summary('mode=write'));
}

main(process.argv.slice(2));
