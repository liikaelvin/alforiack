#!/usr/bin/env node
/**
 * app/selfcheck/check-code-health.mjs —— **代码体检常设化**（`task-120`；单进程；R-005）
 *
 * 依据 `team/eng-standards.md` **§1 结构红线**（阈值＝**团队构造 · 文档未载**；取数日随读数列出）。
 * 逐条机检＋**每步先断言"解析到的文件数 > 0"**（否则该步**判无效**，不得真空 PASS，`DF-013`）。
 *
 * | # | 红线 | 口径 |
 * |---|---|---|
 * | 1 | **单文件 ≤ 400 行**（例外须在例外表内，且例外表**可被读到**） | `app/src` 下全部 `.ts` 行数 |
 * | 2 | **单函数 ≤ 80 行** | 花括号配对的朴素解析 |
 * | 3 | **显式 `any` = 0** | `:\s*any`／`as any`／`<any>` |
 * | 4 | **`TODO/FIXME/HACK` = 0** | 同上范围 |
 * | 5 | **依赖方向单向**：`core/**` 不得 import `cli`／`adapters`／`selfcheck`／`verify` | 只看 import 说明符 |
 * | 6 | **写入口恰 5 条** | `adapters/ui-api.ts` 的 `WRITE_ACTIONS` |
 * | 7 | **`app/src/**` 不得 import `testkit`**（测试专用件进不了正式版） | import 说明符 |
 * | 8 | **生产代码无拨钟 API**（`setClock`／`useTestClock`／`overrideClock` = 0） | `app/src/**` 标识符 |
 *
 * 🔴 时钟边界（所有者原话，逐字）：「**这个时钟是用来代替系统时间用来测试的！！！一定明确。**」
 * ⇒ ⑦⑧ 把"它进不了正式版"钉成机检：测试钟只在测试里用，产品路径永远用系统钟。
 *
 * **负控制（必须真报错）**：临时造样本 ⇒ 对应红线**必须 FAIL**（500 行假文件／100 行假函数／`: any`／`TODO`／
 * `core` 里 import `cli`／写入口 6 条）。**不报错 ⇒ 该步判无效。**
 *
 * 用法：`node app/selfcheck/check-code-health.mjs [--json <out>] [--src <dir>]`
 * 退出码：0 通过 · 1 有红线不通过 · 2 前置不满足（解析数=0 等）。
 */

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const TAKE_DATE = '2026-10-13'; // 取数日（与本轮实测同日）
const srcIndex = process.argv.indexOf('--src');
const srcRoot = srcIndex === -1 ? join(root, 'app', 'src') : process.argv[srcIndex + 1];
const jsonIndex = process.argv.indexOf('--json');
const jsonOut = jsonIndex === -1 ? join(root, 'app', 'data', 'code-health.json') : process.argv[jsonIndex + 1];

/** 白名单例外（**必须能从 `eng-standards.md` 读到**，否则例外表判为不可读）。 */
const FILE_LENGTH_EXCEPTIONS = ['core/compile/chain.ts'];
/**
 * **函数级债表**（`eng-standards.md` §1.1「棘轮」；`task-121` 实现）。
 * 规则：**新超线（不在本表）⇒ FAIL**；**表内条目已不超线 ⇒ FAIL（陈旧例外）**；**打印债额、只许减**。
 * **R-031（`task-121`）**：**改前**＝5 条（`readExtractionFile` 110／`buildApprovedConfig` 98 也在表里）
 * → **改后**＝**3 条**——那两条**已拆到 ≤80**（31／76）⇒ 从表里**移除**，**债额 5→3**。
 */
const FUNCTION_LENGTH_EXCEPTIONS = [
  { file: 'core/compile/chain.ts', name: 'compileChain', lines: 227, reason: '在被独立复核过的链路上 ⇒ 拆分须与其复核同批排（R-020）' },
  { file: 'cli/stage5.ts', name: 'main', lines: 195, reason: '阶段脚本＝历史件，建议冻结；冻结后仍留债表、不新增' },
  { file: 'cli/main.ts', name: 'main', lines: 87, reason: '入口函数；本轮未拆（拆它会动入口编排，风险高于收益）' },
];
const WRITE_ACTIONS_EXPECTED = 5;
const MAX_FILE_LINES = 400;
const MAX_FUNCTION_LINES = 80;

const results = [];
const readings = [];
let quietGlobal = false;

const record = (name, ok, detail, parsed, extra = {}) => {
  if (quietGlobal) return;
  results.push({ name, ok: Boolean(ok), detail, parsed, ...extra });
  readings.push({ name, detail, parsed, ...extra });
};

const collectTs = (dir, acc = []) => {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectTs(full, acc);
    else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) acc.push(full);
  }
  return acc;
};

const rel = (path) => path.replace(/\\/gu, '/').split('/app/src/').slice(-1)[0];

/** 朴素函数长度解析：从 `function 名字(` 到其配对花括号结束。 */
function functionLengths(text) {
  const out = [];
  const openers = /(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/gu;
  let match;
  while ((match = openers.exec(text)) !== null) {
    const start = text.indexOf('{', match.index);
    if (start === -1) continue;
    let depth = 0;
    let end = start;
    for (let i = start; i < text.length; i += 1) {
      if (text[i] === '{') depth += 1;
      else if (text[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    out.push({ name: match[1], lines: text.slice(match.index, end).split(/\r?\n/u).length });
  }
  return out;
}

/** 单条红线的判据本体（对**任意一个 src 根**求值 ⇒ 负控制复用）。 */
function evaluate(srcDir, options = {}) {
  const previousQuiet = quietGlobal;
  quietGlobal = options.quiet === true;
  const files = collectTs(srcDir);
  const fileCount = files.length;
  const exceptions = options.exceptions ?? FILE_LENGTH_EXCEPTIONS;
  const writesExpected = options.writesExpected ?? WRITE_ACTIONS_EXPECTED;

  // ① 单文件行数
  const tooLong = [];
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/u).length;
    const key = file.replace(/\\/gu, '/').split('/app/src/').slice(-1)[0] ?? file;
    if (lines > MAX_FILE_LINES && !exceptions.some((exception) => key.endsWith(exception))) tooLong.push(`${key}:${String(lines)}`);
  }
  const exceptionsReadable = options.skipExceptionTableCheck === true ? true : readFileSync(join(root, 'team', 'eng-standards.md'), 'utf8').includes('core/compile/chain.ts');
  record('① 单文件 ≤ 400 行（例外表可读）', fileCount > 0 && tooLong.length === 0 && exceptionsReadable, `文件=${String(fileCount)};越线=${JSON.stringify(tooLong)};例外表可读=${String(exceptionsReadable)}`, fileCount);

  // ② 单函数行数
  // ② 单函数 ≤ 80 行 ＋ **棘轮**（§1.1：新超线⇒FAIL／表内已合规⇒FAIL／打印债额）
  const longFns = [];
  let fnCount = 0;
  for (const file of files) {
    const fns = functionLengths(readFileSync(file, 'utf8'));
    fnCount += fns.length;
    for (const fn of fns) if (fn.lines > MAX_FUNCTION_LINES) longFns.push({ file: rel(file), name: fn.name, lines: fn.lines });
  }
  const debtTable = options.functionExceptions ?? FUNCTION_LENGTH_EXCEPTIONS;
  const key = (item) => `${item.file}::${item.name}`;
  const newOverflow = longFns.filter((item) => !debtTable.some((entry) => key(entry) === key(item)));
  const staleExceptions = debtTable.filter((entry) => !longFns.some((item) => key(entry) === key(item)));
  record(
    '② 单函数 ≤ 80 行 ＋ 棘轮（新超线⇒FAIL／陈旧例外⇒FAIL；债额只许减）',
    fnCount > 0 && newOverflow.length === 0 && staleExceptions.length === 0,
    `函数=${String(fnCount)};**债额=${String(longFns.length)}**;新超线=${JSON.stringify(newOverflow.map((item) => `${item.file}:${item.name}:${String(item.lines)}`))};陈旧例外=${JSON.stringify(staleExceptions.map((entry) => `${entry.file}:${entry.name}`))};债表=${JSON.stringify(debtTable.map((entry) => `${entry.file}:${entry.name}`))}`,
    fnCount,
  );

  // ③ 显式 any
  const anyHits = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const hits = (text.match(/:\s*any\b|\bas\s+any\b|<any>/gu) ?? []).length;
    if (hits > 0) anyHits.push(`${rel(file)}:${String(hits)}`);
  }
  record('③ 显式 any = 0', fileCount > 0 && anyHits.length === 0, `文件=${String(fileCount)};命中=${JSON.stringify(anyHits)}`, fileCount);

  // ④ TODO/FIXME/HACK
  const todoHits = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const hits = (text.match(/\b(?:TODO|FIXME|HACK)\b/gu) ?? []).length;
    if (hits > 0) todoHits.push(`${rel(file)}:${String(hits)}`);
  }
  record('④ TODO/FIXME/HACK = 0', fileCount > 0 && todoHits.length === 0, `文件=${String(fileCount)};命中=${JSON.stringify(todoHits)}`, fileCount);

  // ⑤ 依赖方向：core/** 不得 import cli/adapters/selfcheck/verify
  const coreFiles = files.filter((file) => /[\\/]core[\\/]/u.test(file));
  const badImports = [];
  for (const file of coreFiles) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/from\s+'([^']+)'/gu)) {
      const spec = match[1];
      if (/(?:^|\/)(?:cli|adapters|selfcheck|verify)(?:\/|\.js$)/u.test(spec)) badImports.push(`${rel(file)}→${spec}`);
    }
  }
  record('⑤ 依赖方向单向（core/** 不 import cli/adapters/selfcheck/verify）', coreFiles.length > 0 && badImports.length === 0, `core 文件=${String(coreFiles.length)};违例=${JSON.stringify(badImports)}`, coreFiles.length);

  // ⑥ 写入口恰 5 条
  const uiApi = options.uiApiText ?? readFileSync(join(root, 'app', 'src', 'adapters', 'ui-api.ts'), 'utf8');
  const writesMatch = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/u.exec(uiApi);
  const writes = writesMatch === null ? [] : (writesMatch[1].match(/'[^']+'/gu) ?? []).map((item) => item.replace(/'/gu, ''));
  record('⑥ 写入口恰 5 条', writes.length === writesExpected, `条数=${String(writes.length)};期望=${String(writesExpected)};清单=${JSON.stringify(writes)}`, writes.length);

  // ⑦ app/src/** 不得 import testkit（测试钟只在测试里）；⑧ 正式版没有任何路径能改时间
  const testkit = testkitHits(srcDir);
  const clockSetters = clockSetterHits(srcDir);
  record('⑦ app/src/** 不得 import testkit', fileCount > 0 && testkit.length === 0, `文件=${String(fileCount)};命中=${JSON.stringify(testkit)}`, fileCount);
  record('⑧ 生产代码无拨钟 API（setClock/useTestClock/overrideClock = 0）', fileCount > 0 && clockSetters.length === 0, `文件=${String(fileCount)};命中=${JSON.stringify(clockSetters)}`, fileCount);
  quietGlobal = previousQuiet;
  return { fileCount, fnCount, writes: writes.length };
}

// ─────────── 正样本（真 src） ───────────
if (collectTs(srcRoot).length === 0) {
  console.error(`[check-code-health] 前置不满足：${srcRoot} 下解析到 0 个 .ts ⇒ 本轮判定无效（DF-013）`);
  process.exit(2);
}
const real = evaluate(srcRoot);

// ─────────── 负控制（真实造样本；跑完删除） ───────────
const ncDir = join(root, 'app', 'data', 'health-nc');
let negativeControl = null;
try {
  rmSync(ncDir, { recursive: true, force: true });
  mkdirSync(join(ncDir, 'core'), { recursive: true });
  writeFileSync(join(ncDir, 'big.ts'), `${Array.from({ length: 500 }, (_, i) => `const v${String(i)} = ${String(i)};`).join('\n')}\n`, 'utf8');
  writeFileSync(join(ncDir, 'longfn.ts'), `export function longOne() {\n${Array.from({ length: 100 }, (_, i) => `  const a${String(i)} = ${String(i)};`).join('\n')}\n  return 1;\n}\n`, 'utf8');
  writeFileSync(join(ncDir, 'any.ts'), 'export const x: any = 1;\n', 'utf8');
  writeFileSync(join(ncDir, 'todo.ts'), '// TODO: 负控制样本\nexport const y = 1;\n', 'utf8');
  writeFileSync(join(ncDir, 'core', 'bad-deps.ts'), "import { x } from '../cli/main.js';\nexport const z = x;\n", 'utf8');

  // 负控制是否"真报错"：逐条用**同一判据**在样本上求值
  const ncBigOk = fileOk(ncDir); // 期望 false（样本里确有 500 行文件）
  const ncRatchet = ratchetVerdict(ncDir, []); // 空债表 ⇒ 100 行函数属"新超线" ⇒ 期望 FAIL
  const ncAnyCount = anyCount(ncDir); // 期望 > 0
  const ncTodoCount = todoCount(ncDir); // 期望 > 0
  // **新判据的负控制**：造一个"已合规"的假例外 ⇒ **陈旧例外** ⇒ 必须 FAIL
  const staleDir = join(ncDir, 'stale-case');
  mkdirSync(staleDir, { recursive: true });
  writeFileSync(join(staleDir, 'stale.ts'), 'export function shortOne() {\n  return 1;\n}\n', 'utf8');
  const ncStale = ratchetVerdict(staleDir, [{ file: 'stale.ts', name: 'shortOne', lines: 99, reason: '假例外' }]);
  const ncBadDeps = (() => {
    const bad = [];
    for (const file of collectTs(ncDir).filter((item) => /[\\/]core[\\/]/u.test(item))) {
      for (const match of readFileSync(file, 'utf8').matchAll(/from\s+'([^']+)'/gu)) {
        if (/(?:^|\/)(?:cli|adapters|selfcheck|verify)(?:\/|\.js$)/u.test(match[1])) bad.push(`${file}→${match[1]}`);
      }
    }
    return bad;
  })();
  const ncWrites = evaluate(join(root, 'app', 'src'), { uiApiText: "export const WRITE_ACTIONS: readonly string[] = ['POST /a', 'POST /b', 'POST /c', 'POST /d', 'POST /e', 'POST /f'];", quiet: true }).writes;
  // ⑦⑧ 负控制：造"src 里 import testkit""src 里出现 setClock"⇒ 必须真报错
  const ncClock = join(ncDir, 'clock-case');
  mkdirSync(ncClock, { recursive: true });
  writeFileSync(join(ncClock, 'uses-testkit.ts'), "import { TestClock } from '../../testkit/test-clock.js';\nexport const c = TestClock;\n", 'utf8');
  writeFileSync(join(ncClock, 'clock-api.ts'), 'export function setClock(): void {}\n', 'utf8');
  const ncTestkit = testkitHits(ncClock);
  const ncClockSetters = clockSetterHits(ncClock);
  negativeControl = {
    bigFile: { failed: !ncBigOk, note: '临时 500 行文件 ⇒ ① 必须 FAIL' },
    longFunction: { failed: ncRatchet.newOverflow.length > 0, note: '临时 100 行函数（空债表）⇒ ② 新超线必须 FAIL' },
    staleException: { failed: ncStale.stale.length > 0, note: '把表里某条改成"已合规"的假条目 ⇒ ② 陈旧例外必须 FAIL' },
    anyToken: { failed: ncAnyCount > 0, note: ': any ⇒ ③ 必须命中' },
    todoToken: { failed: ncTodoCount > 0, note: 'TODO ⇒ ④ 必须命中' },
    badDeps: { failed: ncBadDeps.length > 0, hits: ncBadDeps, note: 'core 里 import cli ⇒ ⑤ 必须 FAIL' },
    writes6: { failed: ncWrites === 6, note: '写入口 6 条 ⇒ ⑥ 必须 FAIL' },
    testkitImport: { failed: ncTestkit.length > 0, hits: ncTestkit, note: 'src 里 import testkit ⇒ ⑦ 必须 FAIL' },
    clockSetter: { failed: ncClockSetters.length > 0, hits: ncClockSetters, note: 'src 里出现 setClock ⇒ ⑧ 必须 FAIL' },
  };
  negativeControl.allFailed =
    negativeControl.bigFile.failed &&
    negativeControl.longFunction.failed &&
    negativeControl.staleException.failed &&
    negativeControl.anyToken.failed &&
    negativeControl.todoToken.failed &&
    negativeControl.badDeps.failed &&
    negativeControl.writes6.failed &&
    negativeControl.testkitImport.failed &&
    negativeControl.clockSetter.failed;
} finally {
  rmSync(ncDir, { recursive: true, force: true });
}

/** 单文件红线在**任意根**上的求值（供负控制真报错判定）。 */
function fileOk(dir) {
  return collectTs(dir).every((file) => readFileSync(file, 'utf8').split(/\r?\n/u).length <= MAX_FILE_LINES);
}

/** 单函数红线在任意根上的求值。 */
function longFunctionOk(dir) {
  return collectTs(dir).every((file) => functionLengths(readFileSync(file, 'utf8')).every((fn) => fn.lines <= MAX_FUNCTION_LINES));
}

/** **棘轮判据**（§1.1）：对任意根与任意债表求 `{newOverflow, stale, debt}`（供正样本与负控制复用）。 */
function ratchetVerdict(dir, table) {
  const over = [];
  for (const file of collectTs(dir)) {
    for (const fn of functionLengths(readFileSync(file, 'utf8'))) if (fn.lines > MAX_FUNCTION_LINES) over.push({ file: file.replace(/\\/gu, '/').split('/').slice(-1)[0] ?? file, name: fn.name, lines: fn.lines });
  }
  const key = (item) => `${item.file}::${item.name}`;
  return {
    debt: over.length,
    newOverflow: over.filter((item) => !table.some((entry) => key(entry) === key(item))),
    stale: table.filter((entry) => !over.some((item) => key(entry) === key(item))),
  };
}

/** 显式 any 计数（任意根）。 */
function anyCount(dir) {
  return collectTs(dir).reduce((sum, file) => sum + ((readFileSync(file, 'utf8').match(/:\s*any\b|\bas\s+any\b|<any>/gu) ?? []).length), 0);
}

/** TODO/FIXME/HACK 计数（任意根）。 */
function todoCount(dir) {
  return collectTs(dir).reduce((sum, file) => sum + ((readFileSync(file, 'utf8').match(/\b(?:TODO|FIXME|HACK)\b/gu) ?? []).length), 0);
}

function tag(file) {
  return file.replace(/\\/gu, '/').split('/app/src/').slice(-1)[0];
}

function testkitHits(dir) {
  return collectTs(dir).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)'([^']*)'/gu)]
      .filter((match) => /(?:^|\/)testkit(?:\/|$)/u.test(match[1]))
      .map((match) => `${tag(file)}→${match[1]}`),
  );
}

function clockSetterHits(dir) {
  return collectTs(dir).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/\b(?:setClock|useTestClock|overrideClock)\b/gu)].map((match) => `${tag(file)}→${match[0]}`),
  );
}

for (const result of results) console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name}  —  ${result.detail}`);
console.log(`[check-code-health] 口径＝app/src/**/*.ts（不含 .d.ts）；取数日＝${TAKE_DATE}；文件=${String(real.fileCount)}；函数=${String(real.fnCount)}；写入口=${String(real.writes)}`);
console.log(`[check-code-health] 负控制：500 行假文件 ⇒ ${negativeControl?.bigFile?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；100 行假函数（空债表）⇒ ${negativeControl?.longFunction?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；**陈旧例外（假条目）** ⇒ ${negativeControl?.staleException?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；:any ⇒ ${negativeControl?.anyToken?.failed === true ? '命中（有效）' : '**未报出 ⇒ 无效**'}；TODO ⇒ ${negativeControl?.todoToken?.failed === true ? '命中（有效）' : '**未报出 ⇒ 无效**'}；core 里 import cli ⇒ ${negativeControl?.badDeps?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；写入口 6 条 ⇒ ${negativeControl?.writes6?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；src 里 import testkit ⇒ ${negativeControl?.testkitImport?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；src 里出现 setClock ⇒ ${negativeControl?.clockSetter?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`);

writeFileSync(jsonOut, JSON.stringify({ takeDate: TAKE_DATE, scope: 'app/src/**/*.ts (excl .d.ts)', readings, negativeControl }, null, 2), 'utf8');

const failed = results.filter((result) => !result.ok).length;
process.exitCode = failed === 0 && negativeControl?.allFailed === true ? 0 : 1;
