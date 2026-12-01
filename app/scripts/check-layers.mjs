#!/usr/bin/env node
/**
 * app/scripts/check-layers.mjs —— **A1 分层检查器（模块互调机器拦）**
 *
 * ## 挡什么（所有者裁定：「产品是链式的：所有启动与交接必须走 main」「不准一个函数去关联另一个函数」）
 * 模块之间**不许互相 import 实现**（`import type` 不算）；交接只走 main 给的缓存片区。
 * 本件把这条裁定落成**可执行判据**：扫 import 图，模块之间的**值 import／值 re-export** 一律红。
 *
 * ## 扫描面（任务简报逐字规定，非本件自选）
 * - `app/src/core/modules/**\/*.ts`   —— 模块层（分派表里的模块体：turn-chain／turn-segments／due-settlement）
 * - `app/src/core/subconscious/**\/*.ts` —— 潜意识库层
 * - `app/src/core/*.ts`（只本层，不递归） —— core 层（含装配层 `main.ts`）
 *
 * ## 分层与违规判定（规则 id 逐条；改动规则须改本节）
 * | 层 | 判据 | 说明 |
 * |---|---|---|
 * | `main` | `app/src/core/main.ts` | **装配层**：唯一允许 import 模块层的文件（登记＋排序归它） |
 * | `module` | `app/src/core/modules/**` | 模块层：只许 import 类型，不许 import 别的模块实现 |
 * | `subsystem` | `app/src/core/subconscious/**` | 潜意识库层 |
 * | `core` | `app/src/core/*.ts`（除 `main.ts`） | core 库层 |
 * | `outside` | 上面三条以外的任何落点 | **不在本件扫描面**：不算违规、也不放过（见下「不做什么」） |
 *
 * 违规（任一条命中即 **exit 1**）：
 * - **L-R1 模块↔模块**：`module` 文件值 import 另一个 `module` 文件（同文件自引不算）。
 * - **L-R2 模块→潜意识库**：`module` 值 import `subsystem`（＝模块自己去找依赖，应由 main 注入）。
 * - **L-R3 潜意识库→模块**：`subsystem` 值 import `module`（＝库反向调模块）。
 * - **L-R4 core 库→模块**：`core`（非 main）值 import `module`（＝绕过 main 的登记/分派）。
 * - **L-R5 回流装配层**：扫描面内任何文件**值** import `main.ts`（＝与装配层成环；`import type` 允许）。
 *
 * 判「值」还是「类型」：`import type ...`／全部具名说明符都带 `type` 前缀 ⇒ 类型（不算）；
 * 默认导入／命名空间导入／副作用导入 `import './x.js'`／混有值说明符 ⇒ 值（算）。
 * `export {..} from './x.js'` 同口径处理（re-export 实现＝同一根连接）。
 *
 * ## 不做什么（如实登记，免得把「没查」当「查过」）
 * - **不查**扫描面之外的落点（如 `app/src/adapters/**` import `core/modules/**`）：那不在本件扫描面，
 *   本件不为其背书；读数里单独打印 `outside` 落点数，供装配侧自己判断。
 * - **不查**模块→`core` 库（如 `../scheduler.js`）：那不是「模块之间的实现 import」，
 *   属「模块自己找依赖」（A2 的口径），本件只报计数、不判红。
 * - **不重写**任何文件的 import；**不改**被扫描文件；只读。不写 `app/runtime/**`、不碰真实运行态。
 * - 不判 `requires/provides/runners` 装配完整性（那是 A4 `main` 启动自检的事）。
 *
 * ## 负控制（`--neg-control`；证明本件**能红也能绿**，不是恒绿/恒红）
 * 在 `<root>/_tmp/h33l/` 下造两棵假树（各含最小的 `app/src/core/{main.ts,modules/,subconscious/}`）：
 * - **NC-1 干净树**：模块之间只有 `import type` ⇒ 必须 **exit 0**（绿）。
 * - **NC-2 污染树**：在 NC-1 的同位置上**加一行** `import { helper } from './b.js'` ⇒ 必须 **exit 1**，
 *   且输出里点名 `modules/a.ts:<行> → modules/b`（证明判据真扫到了那一行，不是"反正红"）。
 * - **NC-3 删掉那行**（用 NC-1 原件再跑一次）⇒ 必须 **再绿**（证明结论跟着那一行走）。
 * 三条都对 ⇒ 打印 `LAYERS NEG CONTROL PASS` 且 exit 0；任一条不对 ⇒ 本件自身失效，exit 1。
 *
 * ## 用法（cwd 任意；全部参数都有缺省，缺省即产品口径）
 *   node app/scripts/check-layers.mjs                 # 扫真实仓库；有违规 ⇒ exit 1
 *   node app/scripts/check-layers.mjs --json          # 机器读（stdout 只有一行 JSON）
 *   node app/scripts/check-layers.mjs --strict-siblings # 追加读数：潜意识库**内部**值 import 计数（只报不判红）
 *   node app/scripts/check-layers.mjs --root <dir>    # 指定工作区根（负控制／副本用）
 *   node app/scripts/check-layers.mjs --neg-control   # 只跑负控制（NC-1／NC-2／NC-3）
 * 退出码：0＝零违规（且负控模式下三条都对）；1＝有违规，或本件自身失效（找不到扫描面／负控不过）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..', '..');
const SELF = fileURLToPath(import.meta.url);

const argOf = (name, fallback = null) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? fallback : process.argv[at + 1];
};
const hasFlag = (name) => process.argv.includes(`--${name}`);

const ROOT = path.resolve(argOf('root', DEFAULT_ROOT));
const JSON_OUT = hasFlag('json');
const STRICT_SIBLINGS = hasFlag('strict-siblings');
const NEG = hasFlag('neg-control');

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

/* ────────────────────────── 扫描面 ────────────────────────── */

/** 扫描面：三段（模块层递归／潜意识库层递归／core 层只本层）。 */
export function surfaceOf(root) {
  const core = path.join(root, 'app', 'src', 'core');
  return {
    core,
    modules: path.join(core, 'modules'),
    subconscious: path.join(core, 'subconscious'),
  };
}

/** 递归取 `.ts`（含 `.d.ts`，本层不读其内容判据）；不跟随符号链接。 */
function listTs(dir, recursive) {
  const out = [];
  const walk = (d) => {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) {
        if (recursive) walk(p);
      } else if (entry.isFile() && entry.name.endsWith('.ts')) {
        out.push(p);
      }
    }
  };
  walk(dir);
  return out;
}

/** 层归属：main／module／subsystem／core／outside。 */
export function layerOf(absPath, surface) {
  const p = path.resolve(absPath);
  const inDir = (dir) => p === dir || p.startsWith(dir + path.sep);
  if (p === path.join(surface.core, 'main.ts')) return 'main';
  if (inDir(surface.modules)) return 'module';
  if (inDir(surface.subconscious)) return 'subsystem';
  if (path.dirname(p) === surface.core && p.endsWith('.ts')) return 'core';
  return 'outside';
}

/* ────────────────────────── import 解析 ────────────────────────── */

const IDENT_START = /[A-Za-z_$]/;
const IDENT_PART = /[A-Za-z0-9_$]/;

/**
 * 把源码扫成 import／export-from 记录（跳过注释与字符串正文，`//` `/* *​/` 里的字样不算）。
 * 返回 `{ kind:'value'|'type', specifier, index, clause }`；`index` 用来算行号。
 */
export function parseImportRecords(source) {
  const records = [];
  const n = source.length;
  let i = 0;

  const skipString = (at) => {
    const quote = source[at];
    let j = at + 1;
    while (j < n) {
      const c = source[j];
      if (c === '\\') {
        j += 2;
        continue;
      }
      if (c === quote) return j + 1;
      j++;
    }
    return n;
  };

  /**
   * 从关键字之后扫「clause」，找模块说明符。
   * - 只认 `from '<spec>'`（import／export-from 皆为这个形状）；
   * - 裸副作用 `import './x.js'` ⇒ clause 为空也认；
   * - 见到 `=`／`(`／`)`／`;`／顶层换行说明这不是 from 形式（如 `export const A = '..'`／`export function f()`），返回 null。
   */
  const readHeader = (at) => {
    let j = at;
    let depth = 0;
    let clause = '';
    while (j < n) {
      const c = source[j];
      if (c === '/' && source[j + 1] === '/') {
        while (j < n && source[j] !== '\n') j++;
        continue;
      }
      if (c === '/' && source[j + 1] === '*') {
        j += 2;
        while (j < n && !(source[j] === '*' && source[j + 1] === '/')) j++;
        j += 2;
        clause += ' ';
        continue;
      }
      if (c === '{' || c === '}' || c === '*' ) {
        if (c === '{') depth++;
        else if (c === '}') depth--;
        clause += c;
        j++;
        continue;
      }
      if (c === '(' || c === ')' || c === '=') {
        if (depth === 0) return null;
        clause += c;
        j++;
        continue;
      }
      if (c === ';' && depth === 0) return null;
      if (c === '\n' && depth === 0) {
        // 允许 `}\n  from './x.js'` 这种折行；其余情况视为语句结束
        let k = j;
        while (k < n && /\s/.test(source[k])) k++;
        if (!/^from\b/.test(source.slice(k, k + 5))) return null;
        clause += ' ';
        j = k;
        continue;
      }
      if (c === "'" || c === '"') {
        const end = skipString(j);
        const text = clause.trim();
        const isFrom = /\bfrom$/.test(text);
        const bare = text.length === 0;
        return { spec: source.slice(j + 1, end - 1), end, clause, isFrom, bare };
      }
      clause += c;
      j++;
    }
    return null;
  };

  /** 判 clause 是否「全类型」：`import type ...` 或 `{ type A, type B }`。 */
  const isTypeOnly = (clause) => {
    const text = clause.trim();
    if (/^type\b/.test(text)) return true;
    const brace = text.match(/\{([\s\S]*)\}/);
    if (!brace) return false;
    const names = brace[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return false;
    return names.every((name) => /^type\s+/.test(name));
  };

  while (i < n) {
    const c = source[i];
    if (c === '/' && source[i + 1] === '/') {
      while (i < n && source[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && source[i + 1] === '*') {
      i += 2;
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      i = skipString(i);
      continue;
    }
    if (IDENT_START.test(c)) {
      const start = i;
      while (i < n && IDENT_PART.test(source[i])) i++;
      const word = source.slice(start, i);
      if (word !== 'import' && word !== 'export') continue;
      const after = source[i];
      // 词边界：`imports`／`exported` 不是关键字
      if (after !== undefined && IDENT_PART.test(after)) continue;
      const found = readHeader(i);
      if (!found) continue;
      // `import './x.js'`（副作用）与 `<clause> from './x.js'` 才算 import/export-from
      if (!found.isFrom && !(found.bare && word === 'import')) continue;
      records.push({ kind: isTypeOnly(found.clause) ? 'type' : 'value', specifier: found.spec, index: start });
      i = found.end;
      continue;
    }
    i++;
  }
  return records;
}

/** 行号表：给定字符下标 ⇒ 1 基行号。 */
function lineIndex(source) {
  const starts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
  return (index) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

/** 相对说明符 → 绝对 `.ts` 落点（本仓 `import './x.js'` 指 `x.ts`）；找不到返回 null。 */
function resolveSpecifier(fromFile, spec) {
  if (!spec.startsWith('.')) return null; // 包/绝对路径不在扫描面
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [];
  if (target.endsWith('.js')) candidates.push(target.slice(0, -3) + '.ts');
  if (target.endsWith('.mjs')) candidates.push(target.slice(0, -4) + '.mts');
  candidates.push(target, target + '.ts', path.join(target, 'index.ts'));
  for (const c of candidates) {
    try {
      if (fs.statSync(c).isFile()) return c;
    } catch {
      /* 继续试下一个 */
    }
  }
  return null;
}

/* ────────────────────────── 判据 ────────────────────────── */

const RULE_OF = {
  'module->module': 'L-R1',
  'module->subsystem': 'L-R2',
  'subsystem->module': 'L-R3',
  'core->module': 'L-R4',
  '*->main': 'L-R5',
};

const RULE_TEXT = {
  'L-R1': '模块↔模块：模块之间不许 import 实现（只可 import type；交接走 main 的缓存片区）',
  'L-R2': '模块→潜意识库：模块不许自己去找库实现（应由 main 注入）',
  'L-R3': '潜意识库→模块：库不许反向调模块',
  'L-R4': 'core 库→模块：core（非 main）不许值 import 模块（绕过 main 的登记/分派）',
  'L-R5': '回流装配层：扫描面内不许值 import main.ts（只可 import type）',
};

/**
 * 跑一次判据。返回读数（不打印、不退出）：违规列表＋各类计数。
 * 判据只看得到的东西：文件清单、import 记录、层归属；任何一项缺 ⇒ 读数里 `error` 非空。
 */
export function checkLayers(root) {
  const surface = surfaceOf(root);
  const files = [
    ...listTs(surface.modules, true),
    ...listTs(surface.subconscious, true),
    ...listTs(surface.core, false).filter((f) => path.dirname(f) === surface.core),
  ].sort();

  const surfaceExists = [surface.modules, surface.subconscious, surface.core].every((d) => {
    try {
      return fs.statSync(d).isDirectory();
    } catch {
      return false;
    }
  });
  if (!surfaceExists) {
    return {
      root,
      error: `扫描面不存在：需要 ${rel(surface.modules)}／${rel(surface.subconscious)}／${rel(surface.core)}`,
      files: [], violations: [], stats: {},
    };
  }

  const violations = [];
  const stats = {
    files: files.length,
    importStatements: 0,
    typeOnly: 0,
    valueInternal: 0,
    unresolvedRelative: [],
    outsideTargets: 0,
    moduleToCore: 0,
    subsystemSiblings: [],
    mainValueImportsBySurface: 0,
  };

  for (const file of files) {
    let source;
    try {
      source = fs.readFileSync(file, 'utf8');
    } catch (e) {
      return { root, error: `读不了 ${rel(file)}：${e.code || e.message}`, files: [], violations: [], stats };
    }
    const lineOf = lineIndex(source);
    const fromLayer = layerOf(file, surface);
    for (const record of parseImportRecords(source)) {
      const target = resolveSpecifier(file, record.specifier);
      stats.importStatements++;
      if (record.kind === 'type') {
        stats.typeOnly++;
        continue;
      }
      if (!target) {
        if (record.specifier.startsWith('.')) stats.unresolvedRelative.push(`${rel(file)}:${lineOf(record.index)} → ${record.specifier}`);
        continue;
      }
      const toLayer = layerOf(target, surface);
      if (toLayer === 'outside') {
        stats.outsideTargets++;
        continue;
      }
      stats.valueInternal++;
      if (toLayer === 'core' && fromLayer === 'module') stats.moduleToCore++;

      let rule = null;
      if (fromLayer !== 'main' && toLayer === 'main') rule = RULE_OF['*->main'];
      else if (fromLayer === 'module' && toLayer === 'module' && file !== target) rule = RULE_OF['module->module'];
      else if (fromLayer === 'module' && toLayer === 'subsystem') rule = RULE_OF['module->subsystem'];
      else if (fromLayer === 'subsystem' && toLayer === 'module') rule = RULE_OF['subsystem->module'];
      else if (fromLayer === 'core' && toLayer === 'module') rule = RULE_OF['core->module'];
      else if (
        STRICT_SIBLINGS &&
        fromLayer === 'subsystem' &&
        toLayer === 'subsystem' &&
        file !== target
      ) {
        stats.subsystemSiblings.push(`${rel(file)}:${lineOf(record.index)} → ${rel(target)}`);
        continue;
      }

      if (rule) {
        violations.push({
          rule,
          file: rel(file),
          line: lineOf(record.index),
          target: rel(target),
          fromLayer,
          toLayer,
          specifier: record.specifier,
        });
      }
    }
  }

  violations.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
  return { root, error: null, files, violations, stats, surface };
}

/* ────────────────────────── 输出 ────────────────────────── */

const printReport = (reading) => {
  if (reading.error) {
    console.error(`LAYERS FAIL ${reading.error}`);
    return;
  }
  const { stats, violations } = reading;
  console.log(`LAYERS surface: core/modules/** core/subconscious/** core/*.ts`);
  console.log(
    `LAYERS scanned: files=${stats.files} imports=${stats.importStatements} typeOnly=${stats.typeOnly} valueInternal=${stats.valueInternal} outside=${stats.outsideTargets} moduleToCore=${stats.moduleToCore}`,
  );
  if (stats.unresolvedRelative.length > 0) {
    console.log(`LAYERS UNRESOLVED ${stats.unresolvedRelative.length}（相对说明符找不到 .ts 落点 ⇒ 判据看不清，按红）`);
    for (const line of stats.unresolvedRelative) console.log(`  UNRESOLVED ${line}`);
  }
  if (STRICT_SIBLINGS) {
    console.log(`LAYERS strict-siblings: 潜意识库内部值 import ${stats.subsystemSiblings.length} 条（只报不判红）`);
    for (const line of stats.subsystemSiblings) console.log(`  SIBLING ${line}`);
  }
  console.log(`LAYERS violations: ${violations.length}`);
  for (const v of violations) {
    console.log(`  VIOLATION ${v.file}:${v.line} → ${v.target}  [${v.rule} ${v.fromLayer}->${v.toLayer}]`);
  }
  if (violations.length === 0 && stats.unresolvedRelative.length === 0) console.log('LAYERS PASS');
  else console.log('LAYERS FAIL');
};

/* ────────────────────────── 负控制 ────────────────────────── */

const FIXTURE_CLEAN_B = `/** 假树 modules/b.ts：只导出实现与类型。 */
export interface BType {
  readonly n: number;
}
export function helper(n: number): number {
  return n;
}
`;

const FIXTURE_A = (withViolation) => `/** 假树 modules/a.ts：${withViolation ? '污染版（跨模块值 import）' : '干净版（只 import type）'} */
import type { BType } from './b.js';
${withViolation ? "import { helper } from './b.js';\n" : ''}
export function run(input: BType): number {
  return ${withViolation ? 'helper(input.n)' : 'input.n'};
}
`;

const FIXTURE_SUB = `/** 假树 subconscious/x.ts：只声明自己的实现，不碰模块层。 */
export const X_SCHEMA = 'x/1';
`;

const FIXTURE_MAIN = `/** 假树 core/main.ts：装配层，允许 import 模块层。 */
import { run } from './modules/a.js';
import type { BType } from './modules/b.js';
export const boot = (input: BType): number => run(input);
`;

function makeFixture(root, { dirty }) {
  const core = path.join(root, 'app', 'src', 'core');
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(path.join(core, 'modules'), { recursive: true });
  fs.mkdirSync(path.join(core, 'subconscious'), { recursive: true });
  fs.writeFileSync(path.join(core, 'main.ts'), FIXTURE_MAIN);
  fs.writeFileSync(path.join(core, 'modules', 'a.ts'), FIXTURE_A(dirty));
  fs.writeFileSync(path.join(core, 'modules', 'b.ts'), FIXTURE_CLEAN_B);
  fs.writeFileSync(path.join(core, 'subconscious', 'x.ts'), FIXTURE_SUB);
  return root;
}

function runNegControl() {
  const base = path.join(ROOT, '_tmp', 'h33l', 'neg');
  const clean = makeFixture(path.join(base, 'clean'), { dirty: false });
  const dirty = makeFixture(path.join(base, 'dirty'), { dirty: true });
  const fails = [];

  const cleanReading = checkLayers(clean);
  if (cleanReading.error || cleanReading.violations.length !== 0) {
    fails.push(`NC-1 干净树应绿：error=${cleanReading.error} violations=${cleanReading.violations.length}`);
  }

  const dirtyReading = checkLayers(dirty);
  const hit = dirtyReading.violations.find((v) => v.file.endsWith('modules/a.ts') && v.target.endsWith('modules/b.ts'));
  if (dirtyReading.violations.length !== 1 || !hit) {
    fails.push(
      `NC-2 污染树应红且点名 modules/a.ts → modules/b：violations=${dirtyReading.violations.length} ${JSON.stringify(
        dirtyReading.violations.map((v) => `${v.file}:${v.line}→${v.target}`),
      )}`,
    );
  }

  // NC-3：删掉那一行 ⇒ 必须再绿（用同一棵树的干净原件重跑，证明结论跟着那一行走）
  const again = checkLayers(clean);
  if (again.violations.length !== 0) fails.push(`NC-3 删掉那行后应再绿：violations=${again.violations.length}`);

  console.log(`NC-1 干净树 ${rel(clean)} ⇒ violations=${cleanReading.violations.length} ${cleanReading.violations.length === 0 ? 'GREEN' : 'RED'}`);
  console.log(
    `NC-2 污染树 ${rel(dirty)} ⇒ violations=${dirtyReading.violations.length} ${hit ? `点名 ${hit.file}:${hit.line} → ${hit.target} [${hit.rule}]` : '未点名'}`,
  );
  console.log(`NC-3 删掉那行 ⇒ violations=${again.violations.length} ${again.violations.length === 0 ? 'GREEN' : 'RED'}`);

  if (fails.length > 0) {
    for (const f of fails) console.error(`LAYERS NEG CONTROL FAIL ${f}`);
    return 1;
  }
  console.log('LAYERS NEG CONTROL PASS');
  return 0;
}

/* ────────────────────────── main ────────────────────────── */

/**
 * 只在**被当 CLI 直接执行**时跑判据并设退出码；被 `import`（负控制以外的仪器）时只提供函数，
 * 不打印、不退出——否则引用本件当库的脚本会被 CLI 的 exit 顺手带走。
 */
const AS_CLI = (() => {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return path.resolve(entry) === path.resolve(SELF);
  } catch {
    return false;
  }
})();

if (AS_CLI) {
  if (NEG) {
    process.exit(runNegControl());
  } else {
    const reading = checkLayers(ROOT);
    if (JSON_OUT) {
      const payload = {
        root: reading.root,
        error: reading.error,
        rules: RULE_TEXT,
        violations: reading.violations ?? [],
        stats: reading.stats ?? {},
        scriptSha256: null,
      };
      console.log(JSON.stringify(payload));
      process.exit(reading.error || (reading.violations ?? []).length > 0 ? 1 : 0);
    }
    printReport(reading);
    const red =
      Boolean(reading.error) ||
      (reading.violations ?? []).length > 0 ||
      (reading.stats?.unresolvedRelative ?? []).length > 0;
    process.exit(red ? 1 : 0);
  }
}

// 供负控制/自检引用（本文件既是 CLI 也被 import 时用）
export { SELF, RULE_TEXT, RULE_OF };
