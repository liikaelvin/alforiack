#!/usr/bin/env node
/**
 * team/tools/asset-search.mjs —— 资产检索工具:把「读整篇」变成「读位置」
 *
 * 零依赖(只用 node 内置模块)、单进程、不 spawn 子进程(团队规则 R-005)。
 *
 * 四种模式:
 *   heads   <file>                 标题树 + 行号(不含正文)
 *   find    <pattern> --root <dir>  子串命中:文件 + 行号 + 有界上下文
 *   section <file> <heading>       章节的行号范围(不返回正文)
 *   index   <root>                 目录的标题级索引(文件 + 章节 + 行号范围)
 *
 * 范围控制(`find` / `index`;**task-19 新增**):
 *   --exclude <dir>    反选一个目录(可重复);**指到不存在的目录 ⇒ 报错**(不静默忽略)
 *   --no-recurse       只扫 `--root` 这一层(非递归)——"只扫资产根目录"用这个
 *
 * 硬约束(全部模式):**任何模式都不得输出整份文件**;所有输出都有上限:
 *   --max           条数上限(heads 标题数默认 100 / **find 命中数默认 20、硬上限 200**)※task-19:原硬上限＝20,`--max 400` 会被静默钳成 20(假 0 命中的根因),现提到 200(仍有界)
 *   --context       find 每侧上下文行数(默认 1,硬上限 10)
 *   --maxCols       每行输出字符上限(默认 200)
 *   --maxFiles      index 扫描文件数上限(默认 200)
 *   --maxHeadings   index 每文件标题上限(默认 50)
 *   --maxLines      总输出行数上限(默认 400,任何模式都生效)
 *
 * ★ 安全设计:`find` 与 `index` **必须显式给 `--root` / `<root>`**,
 *   没有「默认扫当前目录」——避免误把整个工作区倒出来。
 *
 * 退出码:0 成功(含 0 命中) · 1 用法错 · 2 文件/目录错。
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

/** 硬上限:用户只能在下限内调整,不能取消上限。 */
const CAPS = {
  headsMax: 100,
  /** `find` 的**条数上限**:默认 20;**硬上限 200**(task-19:原为 20 ⇒ `--max 400` 被静默钳成 20,
   *  是"资产命中被顶掉"的根因;仍保持有界,不设"无上限")。 */
  findMax: 200,
  findDefault: 20,
  contextMax: 10,
  maxColsMin: 20,
  filesScanned: 500,
  outLines: 400,
};

const USAGE = `资产检索工具(零依赖 · 单进程)

用法:
  node team/tools/asset-search.mjs heads   <file> [--max N] [--maxLines N]
  node team/tools/asset-search.mjs find    <pattern> --root <dir> [--max N] [--context N] [--case] [--maxCols N] [--maxLines N]
                                           [--exclude <dir>]... [--no-recurse]
  node team/tools/asset-search.mjs section <file> <heading> [--max N]
  node team/tools/asset-search.mjs index   <root> [--maxFiles N] [--maxHeadings N] [--maxCols N] [--maxLines N]
                                           [--exclude <dir>]... [--no-recurse]

说明:
  - 任何模式都**不输出整份文件**;输出一律有上限(见文件头)。
  - find / index 必须显式给根目录(无默认值),以免误扫整个工作区。
  - **--exclude <dir>** 反选一个目录(可重复;相对路径按 --root 解析;**指到不存在的目录 ⇒ 报错**);
  - **--no-recurse** 只扫 --root 这一层(非递归)= "只扫资产根目录"。
  - find 默认**不区分大小写**;加 --case 区分。匹配方式为**子串**匹配。
  - 上下文行前缀是 '-' ,命中行前缀是 ':' 。
退出码:0 成功 · 1 用法错 · 2 文件/目录错。`;

/** 输出收集器:统一执行「总行数上限」,并在截断时显式说明。 */
function makeEmitter(limit) {
  const lines = [];
  let truncated = false;
  return {
    push(line) {
      if (lines.length >= limit) {
        truncated = true;
        return;
      }
      lines.push(line);
    },
    finish() {
      const out = lines.slice();
      if (truncated) {
        out.push(`# …(输出已达上限 ${limit} 行,后续省略)`);
      }
      return out;
    },
  };
}

/** 超长行截断,避免单行也是一个全文转储。 */
function clip(text, maxCols) {
  return text.length <= maxCols ? text : `${text.slice(0, maxCols)}…`;
}

/** 可重复的旗标(`--exclude` 可以出现多次)。 */
const REPEATABLE_FLAGS = new Set(['exclude']);

/** 解析 `--k v` 与布尔 `--flag`;可重复旗标收集成数组。 */
function parseFlags(args) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = args[i + 1];
      const boolean = next === undefined || next.startsWith('--');
      const value = boolean ? true : next;
      if (!boolean && REPEATABLE_FLAGS.has(key)) {
        const prev = flags[key];
        flags[key] = Array.isArray(prev) ? [...prev, value] : [value];
      } else {
        flags[key] = value;
      }
      if (!boolean) i += 1;
    } else {
      rest.push(token);
    }
  }
  return { flags, rest };
}

function intFlag(flags, key, fallback, min, max) {
  const raw = flags[key];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new UsageError(`--${key} 必须是非负数值,收到:${String(raw)}`);
  }
  const floored = Math.floor(value);
  if (floored < min) return min;
  if (max !== undefined && floored > max) return max;
  return floored;
}

class UsageError extends Error {}

/** 扫出标题(`#` 到 `######`),并跳过 ``` / ~~~ 围栏内的伪标题。 */
function scanHeadings(text) {
  const lines = text.split(/\r?\n/);
  const heads = [];
  let fence = null;
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const fenceMatch = /^\s*(```+|~~~+)/.exec(raw);
    if (fenceMatch) {
      if (fence === null) {
        fence = fenceMatch[1][0];
      } else if (fenceMatch[1][0] === fence) {
        fence = null;
      }
      continue;
    }
    if (fence !== null) continue;
    const m = /^(#{1,6})\s+(.*\S)\s*$/.exec(raw);
    if (m) heads.push({ level: m[1].length, title: m[2], line: i + 1 });
  }
  return { lines, heads };
}

/** 把 `--exclude`(可重复)解析成"相对 root 的 posix 目录路径";**不存在 ⇒ 报错(不静默忽略)**。 */
function excludeList(flags, root) {
  const raw = flags['exclude'];
  const list = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const item of list) {
    if (typeof item !== 'string') throw new UsageError('--exclude 需要一个目录名');
    const abs = isAbsolute(item) ? item : resolve(root, item);
    let stat;
    try {
      stat = statSync(abs);
    } catch {
      throw new IoError(`--exclude 指向的目录不存在或读不到:${item}(解析为 ${abs})`);
    }
    if (!stat.isDirectory()) throw new IoError(`--exclude 必须是目录,收到文件:${item}`);
    const rel = relative(root, abs).replace(/\\/g, '/');
    out.push(rel === '' ? '.' : rel);
  }
  return out;
}

/** 这个目录是否被 `--exclude` 反选(相对路径、前缀路径、或同名目录皆算)。 */
function isExcluded(dirPath, root, excludes) {
  if (excludes.length === 0) return false;
  const rel = relative(root, dirPath).replace(/\\/g, '/');
  const base = rel.split('/').pop() ?? rel;
  return excludes.some((ex) => rel === ex || rel.startsWith(`${ex}/`) || base === ex);
}

/** 递归收集 .md(带上限;跳过依赖目录;支持 --exclude 与 --no-recurse)。 */
function walkMarkdown(root, maxFiles, options = {}) {
  const skip = new Set(['node_modules', '.git', '.pnpm-store', '.cache']);
  const excludes = options.excludes ?? [];
  const recurse = options.recurse !== false;
  const found = [];
  const stack = [root];
  while (stack.length > 0 && found.length < maxFiles) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      throw new IoError(`读不到目录:${dir}(${error.message})`);
    }
    for (const entry of entries) {
      if (found.length >= maxFiles) break;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!recurse) continue; // --no-recurse:只扫根这一层
        if (skip.has(entry.name)) continue;
        if (isExcluded(full, root, excludes)) continue;
        stack.push(full);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
        found.push(full);
      }
    }
  }
  return found.sort();
}

class IoError extends Error {}

function readText(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    throw new IoError(`读不到文件:${file}(${error.message})`);
  }
}

function writeLines(lines) {
  stdout.write(`${lines.join('\n')}\n`);
}

// ---- 模式 1:heads -----------------------------------------------------------
function cmdHeads(rest, flags, maxLines) {
  const file = rest[0];
  if (file === undefined) throw new UsageError('heads 需要 <file>');
  const max = intFlag(flags, 'max', CAPS.headsMax, 1, CAPS.headsMax);
  const { heads } = scanHeadings(readText(file));
  const em = makeEmitter(maxLines);
  em.push(`# ${file} —— 标题 ${heads.length} 个(本次上限 ${max})`);
  for (let i = 0; i < heads.length && i < max; i += 1) {
    const h = heads[i];
    em.push(`L${h.line}\t${'  '.repeat(h.level - 1)}${'#'.repeat(h.level)} ${h.title}`);
  }
  if (heads.length > max) {
    em.push(`# …(已截断:还有 ${heads.length - max} 个标题未列出)`);
  }
  writeLines(em.finish());
}

// ---- 模式 2:find ------------------------------------------------------------
function cmdFind(rest, flags, maxLines) {
  const pattern = rest[0];
  if (pattern === undefined) throw new UsageError('find 需要 <pattern>');
  const root = flags['root'];
  if (typeof root !== 'string') {
    throw new UsageError('find 必须显式给 --root <dir>(没有默认值,以免误扫整个工作区)');
  }
  const max = intFlag(flags, 'max', CAPS.findDefault, 1, CAPS.findMax);
  const context = intFlag(flags, 'context', 1, 0, CAPS.contextMax);
  const maxCols = intFlag(flags, 'maxCols', 200, CAPS.maxColsMin);
  const caseSensitive = flags['case'] === true;
  const excludes = excludeList(flags, root);
  const recurse = flags['no-recurse'] !== true;

  const needle = caseSensitive ? pattern : pattern.toLowerCase();
  const em = makeEmitter(maxLines);
  const files = walkMarkdown(root, CAPS.filesScanned, { excludes, recurse });
  let hits = 0;

  for (const file of files) {
    if (hits >= max) break;
    const lines = readText(file).split(/\r?\n/);
    for (let i = 0; i < lines.length && hits < max; i += 1) {
      const hay = caseSensitive ? lines[i] : lines[i].toLowerCase();
      if (!hay.includes(needle)) continue;
      hits += 1;
      const from = Math.max(0, i - context);
      const to = Math.min(lines.length - 1, i + context);
      for (let j = from; j <= to; j += 1) {
        const sep = j === i ? ':' : '-';
        em.push(`${file}${sep}${j + 1}${sep} ${clip(lines[j], maxCols)}`);
      }
    }
  }

  const scope = `${excludes.length > 0 ? `;排除 ${excludes.join(',')}` : ''}${recurse ? '' : ';非递归(只扫根目录)'}`;
  const footer = `# 命中 ${hits} 条(上限 ${max};上下文每侧 ${context} 行;扫描 ${files.length} 个 .md${scope})`;
  writeLines([...em.finish(), footer]);
}

// ---- 模式 3:section ---------------------------------------------------------
function cmdSection(rest, flags) {
  const file = rest[0];
  const query = rest[1];
  if (file === undefined || query === undefined) throw new UsageError('section 需要 <file> <heading>');
  const max = intFlag(flags, 'max', 5, 1, 20);
  const { heads, lines } = scanHeadings(readText(file));
  const needle = query.toLowerCase();
  const matches = [];
  for (let i = 0; i < heads.length; i += 1) {
    if (heads[i].title.toLowerCase().includes(needle)) matches.push(i);
  }
  if (matches.length === 0) {
    writeLines([`# 未找到匹配标题:${query}`]);
    return;
  }
  const out = [`# ${file} —— 标题匹配 ${matches.length} 个(本次列上限 ${max};**只给行号范围,不给正文**)`];
  for (const idx of matches.slice(0, max)) {
    const h = heads[idx];
    let end = lines.length;
    for (let j = idx + 1; j < heads.length; j += 1) {
      if (heads[j].level <= h.level) {
        end = heads[j].line - 1;
        break;
      }
    }
    out.push(`L${h.line}-${end}\t${'#'.repeat(h.level)} ${h.title}`);
  }
  if (matches.length > max) out.push(`# …(已截断:还有 ${matches.length - max} 个匹配未列出)`);
  writeLines(out);
}

// ---- 模式 4:index -----------------------------------------------------------
function cmdIndex(rest, flags, maxLines) {
  const root = rest[0];
  if (root === undefined) throw new UsageError('index 需要 <root>');
  const maxFiles = intFlag(flags, 'maxFiles', 200, 1, CAPS.filesScanned);
  const maxHeadings = intFlag(flags, 'maxHeadings', 50, 1, CAPS.headsMax);
  const excludes = excludeList(flags, root);
  const recurse = flags['no-recurse'] !== true;
  const em = makeEmitter(maxLines);
  const files = walkMarkdown(root, maxFiles, { excludes, recurse });
  const scope = `${excludes.length > 0 ? `;排除 ${excludes.join(',')}` : ''}${recurse ? '' : ';非递归(只扫根目录)'}`;
  em.push(`# ${root} —— .md 文件 ${files.length} 个(上限 ${maxFiles};每文件标题上限 ${maxHeadings}${scope})`);
  for (const file of files) {
    em.push(relative(root, file));
    const { heads, lines } = scanHeadings(readText(file));
    const shown = Math.min(heads.length, maxHeadings);
    for (let i = 0; i < shown; i += 1) {
      const h = heads[i];
      let end = lines.length;
      for (let j = i + 1; j < heads.length; j += 1) {
        if (heads[j].level <= h.level) {
          end = heads[j].line - 1;
          break;
        }
      }
      em.push(`  L${h.line}-${end}\t${'  '.repeat(h.level - 1)}${'#'.repeat(h.level)} ${h.title}`);
    }
    if (heads.length > shown) {
      em.push(`  # …(已截断:还有 ${heads.length - shown} 个标题未列出)`);
    }
  }
  writeLines(em.finish());
}

// ---- 入口 -------------------------------------------------------------------
function main(args) {
  const { flags, rest } = parseFlags(args);
  const mode = rest.shift();
  const maxLines = intFlag(flags, 'maxLines', CAPS.outLines, 1, CAPS.outLines);

  if (mode === undefined || flags['help'] === true) {
    stdout.write(`${USAGE}\n`);
    return 0;
  }
  switch (mode) {
    case 'heads':
      cmdHeads(rest, flags, maxLines);
      return 0;
    case 'find':
      cmdFind(rest, flags, maxLines);
      return 0;
    case 'section':
      cmdSection(rest, flags);
      return 0;
    case 'index':
      cmdIndex(rest, flags, maxLines);
      return 0;
    default:
      throw new UsageError(`未知模式:${mode}(见 --help)`);
  }
}

try {
  exit(main(argv.slice(2)));
} catch (error) {
  if (error instanceof UsageError) {
    stderr.write(`[asset-search] 用法错:${error.message}\n`);
    exit(1);
  }
  if (error instanceof IoError) {
    stderr.write(`[asset-search] 输入错:${error.message}\n`);
    exit(2);
  }
  stderr.write(`[asset-search] 未预期错误:${error.message}\n`);
  exit(2);
}
