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
// 〔TASK-REMEASURE-P0〕函数长度改**按 AST 计**：字符串找 `{` 会被"参数默认值 `{}`／解构参数"骗过
// （实测漏掉 `createDueSettlement` 789 行这类）。typescript 已在 `app/node_modules`（devDependency）。
import ts from '../node_modules/typescript/lib/typescript.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const TAKE_DATE = '2026-12-06'; // 取数日（重新基线日期；历史取数日见 eng-standards §0）
const srcIndex = process.argv.indexOf('--src');
const srcRoot = srcIndex === -1 ? join(root, 'app', 'src') : process.argv[srcIndex + 1];
const jsonIndex = process.argv.indexOf('--json');
const jsonOut = jsonIndex === -1 ? join(root, 'app', 'data', 'code-health.json') : process.argv[jsonIndex + 1];

/**
 * **结构债登记表（棘轮）**＝`app/selfcheck/code-health-baseline.json`（`TASK-STRUCTURE-DEBT-20261206`）。
 *
 * 阈值**不放宽**（单文件 400／单函数 80）。① 原先只有一张「白名单」（仅 `core/compile/chain.ts`），
 * 与 ② 的棘轮不是一套；现在两条共用同一套规则，登记表逐条带可复算的 reason：
 *  - **新出现的越线**（不在表里）⇒ FAIL；
 *  - **表内条目继续变长**（当前行数 > 登记行数）⇒ FAIL；
 *  - **表内条目已回到线内、或文件已删**（陈旧登记）⇒ FAIL；
 *  - 打印债额（当前条数）；**只许减、不许增**。
 *
 * `--baseline <path>` 可换表（负控制与单件复跑用它造「空表／假表」）；缺表 ⇒ 前置不满足（exit 2），
 * 不许悄悄退化成「没有例外」或「全是例外」。
 * 「登记表可读」的判据＝表在、`why` 非空、且 `team/eng-standards.md` 提到这个文件名。
 */
const baselineIndex = process.argv.indexOf('--baseline');
const baselinePath = baselineIndex === -1 ? join(root, 'app', 'selfcheck', 'code-health-baseline.json') : process.argv[baselineIndex + 1];
const readBaseline = (file) => {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    return {
      files: Array.isArray(raw.files) ? raw.files : [],
      functions: Array.isArray(raw.functions) ? raw.functions : [],
      why: typeof raw.why === 'string' ? raw.why : '',
      ok: true,
    };
  } catch (error) {
    return { files: [], functions: [], why: '', ok: false, error: error instanceof Error ? error.message : String(error) };
  }
};
const BASELINE = readBaseline(baselinePath);
if (BASELINE.ok !== true) {
  console.error(`[check-code-health] 前置不满足：读不到结构债登记表 ${baselinePath}（${String(BASELINE.error ?? '')}）⇒ 本轮判定无效（DF-013）`);
  process.exit(2);
}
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

/**
 * **函数长度解析（AST 口径；`TASK-REMEASURE-P0` R1）**
 *
 * 计法（与 `eng-standards` §1 的「单函数」同义：一个可独立命名的执行体）：
 * - **算**：`FunctionDeclaration`、`MethodDeclaration`、`Constructor`、`GetAccessor`／`SetAccessor`、
 *   以及赋值给变量的 `FunctionExpression`／`ArrowFunction`；
 * - **不算**：作为实参／返回值直接出现的匿名回调（不构成独立"函数"单元；若它 >80，它会在拆件时被看见，
 *   但本红线不以它为记账单位）；
 * - **行数**＝从 `getStart()` 所在行到 `getEnd()` 所在行（首尾都算）；
 * - **名字**：函数声明用函数名；类成员用 `类名.成员名`（构造器 `类名.constructor`）；
 *   赋值给变量的用变量名；其余回落 `(anon@行号)`（保证基线 key 稳定）。
 *
 * 为什么必须按 AST：朴素字符串解析把**参数默认值的 `{}`** 当成函数体起点（`function f(a = {}) {`），
 * 于是 `createDueSettlement`（789 行）被算成几十行、直接从债表里消失。
 */
function functionLengths(file, text = readFileSync(file, 'utf8')) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const out = [];
  const nameOf = (node) => {
    if ((ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) && node.name !== undefined) return node.name.getText();
    if (ts.isConstructorDeclaration(node)) return `${node.parent?.name?.getText() ?? 'class'}.constructor`;
    if (ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
      const owner = node.parent?.name?.getText?.() ?? 'class';
      const kind = ts.isGetAccessorDeclaration(node) ? 'get' : ts.isSetAccessorDeclaration(node) ? 'set' : '';
      return `${owner}.${kind === '' ? '' : kind + ' '}${node.name.getText()}`.replace(/\s+/gu, ' ');
    }
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
      const parent = node.parent;
      if (parent !== undefined && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) return parent.name.text;
      if (parent !== undefined && ts.isPropertyAssignment(parent)) return parent.name.getText();
    }
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    return `(anon@${String(line)})`;
  };
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isConstructorDeclaration(node)
      || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)
      || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) {
      const name = nameOf(node);
      // 匿名回调（实参／返回值里直接出现）不算"独立函数单元"：名字会随行号漂移，记账也无可操作性。
      if (!name.startsWith('(anon@')) {
        const lines = source.getLineAndCharacterOfPosition(node.getEnd()).line - source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        out.push({ name, lines });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}
/** 单条红线的判据本体（对**任意一个 src 根**求值 ⇒ 负控制复用）。 */
function evaluate(srcDir, options = {}) {
  const previousQuiet = quietGlobal;
  quietGlobal = options.quiet === true;
  const files = collectTs(srcDir);
  const fileCount = files.length;
  const writesExpected = options.writesExpected ?? WRITE_ACTIONS_EXPECTED;

  // ① 单文件行数（棘轮：新超线／变长／陈旧登记 ⇒ FAIL）
  const fileTable = options.baseline?.files ?? BASELINE.files;
  const overFiles = [];
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/u).length;
    const key = file.replace(/\\/gu, '/').split('/app/src/').slice(-1)[0] ?? file;
    if (lines > MAX_FILE_LINES) overFiles.push({ file: key, lines });
  }
  const fileEntry = new Map(fileTable.map((entry) => [entry.file, entry]));
  const newFileOverflow = overFiles.filter((item) => !fileEntry.has(item.file));
  const grewFiles = overFiles.filter((item) => fileEntry.has(item.file) && item.lines > (Number(fileEntry.get(item.file).lines) || 0));
  const staleFiles = fileTable.filter((entry) => !overFiles.some((item) => item.file === entry.file));
  const exceptionsReadable = options.skipExceptionTableCheck === true
    ? true
    /* 〔2026-12-10〕发布口径：`team/` 不进版本库 ⇒ 这条「登记表可读性」改看 `CONTRIBUTING.md`
     * （它同样写明了 `code-health-baseline.json` 的棘轮规则）。文件缺失也不打死这一轮。 */
    : (BASELINE.why !== '' && (() => {
      try { return readFileSync(join(root, 'CONTRIBUTING.md'), 'utf8').includes('code-health-baseline.json'); } catch { return false; }
    })());
  const filesOk = fileCount > 0 && newFileOverflow.length === 0 && grewFiles.length === 0 && staleFiles.length === 0 && exceptionsReadable;
  record('① 单文件 ≤ 400 行（棘轮：新超线／变长／陈旧登记 ⇒ FAIL；登记表可读）', filesOk, `文件=${String(fileCount)};越线=${String(overFiles.length)};新超线=${JSON.stringify(newFileOverflow.map((item) => `${item.file}:${String(item.lines)}`))};变长=${JSON.stringify(grewFiles.map((item) => `${item.file}:${String(item.lines)}>${String(fileEntry.get(item.file).lines)}`))};陈旧登记=${JSON.stringify(staleFiles.map((entry) => entry.file))};登记表可读=${String(exceptionsReadable)}`, fileCount);

  // ② 单函数 ≤ 80 行 ＋ 棘轮（新超线⇒FAIL／变长⇒FAIL／陈旧登记⇒FAIL；债额只许减）
  const longFns = [];
  let fnCount = 0;
  for (const file of files) {
    const fns = functionLengths(file);
    fnCount += fns.length;
    for (const fn of fns) if (fn.lines > MAX_FUNCTION_LINES) longFns.push({ file: rel(file), name: fn.name, lines: fn.lines });
  }
  const debtTable = options.functionExceptions ?? BASELINE.functions;
  const key = (item) => `${item.file}::${item.name}`;
  const debtEntry = new Map(debtTable.map((entry) => [key(entry), entry]));
  const newOverflow = longFns.filter((item) => !debtEntry.has(key(item)));
  const staleExceptions = debtTable.filter((entry) => !longFns.some((item) => key(entry) === key(item)));
  const grewFunctions = longFns.filter((item) => debtEntry.has(key(item)) && item.lines > (Number(debtEntry.get(key(item)).lines) || 0));
  record(
    '② 单函数 ≤ 80 行 ＋ 棘轮（新超线⇒FAIL／变长⇒FAIL／陈旧登记⇒FAIL；债额只许减）',
    fnCount > 0 && newOverflow.length === 0 && staleExceptions.length === 0 && grewFunctions.length === 0,
    `函数=${String(fnCount)};**债额=${String(longFns.length)}**;新超线=${JSON.stringify(newOverflow.map((item) => `${item.file}:${item.name}:${String(item.lines)}`))};变长=${JSON.stringify(grewFunctions.map((item) => `${item.file}:${item.name}:${String(item.lines)}>${String(debtEntry.get(key(item)).lines)}`))};陈旧登记=${JSON.stringify(staleExceptions.map((entry) => `${entry.file}:${entry.name}`))};登记表条数=${String(debtTable.length)}`,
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

// ─────────── 工具模式：`--list-overflow`（只列不判；给"诚实订正基线"用） ───────────
if (process.argv.includes('--list-overflow')) {
  const filesOver = [];
  const fnsOver = [];
  for (const file of collectTs(srcRoot)) {
    const text = readFileSync(file, 'utf8');
    const lines = text.split(/\r?\n/u).length;
    if (lines > MAX_FILE_LINES) filesOver.push({ file: rel(file), lines });
    for (const fn of functionLengths(file, text)) if (fn.lines > MAX_FUNCTION_LINES) fnsOver.push({ file: rel(file), name: fn.name, lines: fn.lines });
  }
  filesOver.sort((a, b) => b.lines - a.lines);
  fnsOver.sort((a, b) => b.lines - a.lines);
  process.stdout.write(`${JSON.stringify({ files: filesOver, functions: fnsOver }, null, 1)}\n`);
  process.exit(0);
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
  // 〔TASK-REMEASURE-P0〕尺子的三个负控形态：参数默认值 `{}`、解构参数、声明 vs 箭头同形。
  const body = Array.from({ length: 100 }, (_, i) => `  const d${String(i)} = ${String(i)};`).join('\n');
  mkdirSync(join(ncDir, 'default-obj'), { recursive: true });
  writeFileSync(join(ncDir, 'default-obj', 'sample.ts'), `export function longDefault(a = {}) {\n${body}\n  return a;\n}\n`, 'utf8');
  mkdirSync(join(ncDir, 'destructured'), { recursive: true });
  writeFileSync(join(ncDir, 'destructured', 'sample.ts'), `export function longDestructured({ a, b }: { a: number; b: number }) {\n${body}\n  return a + b;\n}\n`, 'utf8');
  writeFileSync(join(ncDir, 'same-decl.ts'), `export function sameShape() {\n${body}\n  return 1;\n}\n`, 'utf8');
  writeFileSync(join(ncDir, 'same-arrow.ts'), `export const sameShape = () => {\n${body}\n  return 1;\n};\n`, 'utf8');

  // 负控制是否"真报错"：逐条用**同一判据**在样本上求值
  const ncFileNew = fileRatchetVerdict(ncDir, []); // 500 行假文件 ＋ 空表 ⇒ 「新超线」⇒ 期望 FAIL
  const ncFileGrew = fileRatchetVerdict(ncDir, [{ file: 'big.ts', lines: 400, reason: '假登记' }]); // 500 > 400 ⇒ 「变长」
  const ncRatchet = ratchetVerdict(ncDir, []); // 空债表 ⇒ 100 行函数属"新超线" ⇒ 期望 FAIL
  const ncDefaultObj = ratchetVerdict(join(ncDir, 'default-obj'), []);
  const ncDestructured = ratchetVerdict(join(ncDir, 'destructured'), []);
  const shapeOf = (file) => functionLengths(file).find((fn) => fn.name === 'sameShape')?.lines ?? -1;
  const ncShapeEqual = shapeOf(join(ncDir, 'same-decl.ts')) === shapeOf(join(ncDir, 'same-arrow.ts')) && shapeOf(join(ncDir, 'same-decl.ts')) > 80;
  const ncGrewFn = ratchetVerdict(ncDir, [{ file: 'longfn.ts', name: 'longOne', lines: 90, reason: '假债' }]); // 100 > 90 ⇒ 「变长」
  const ncAnyCount = anyCount(ncDir); // 期望 > 0
  const ncTodoCount = todoCount(ncDir); // 期望 > 0
  // **新判据的负控制**：造一个"已合规"的假例外 ⇒ **陈旧例外** ⇒ 必须 FAIL
  const staleDir = join(ncDir, 'stale-case');
  mkdirSync(staleDir, { recursive: true });
  writeFileSync(join(staleDir, 'stale.ts'), 'export function shortOne() {\n  return 1;\n}\n', 'utf8');
  const ncStale = ratchetVerdict(staleDir, [{ file: 'stale.ts', name: 'shortOne', lines: 99, reason: '假例外' }]);
  const ncFileStale = fileRatchetVerdict(staleDir, [{ file: 'stale.ts', lines: 401, reason: '假登记' }]); // 已回线内 ⇒ 「陈旧登记」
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
    bigFile: { failed: ncFileNew.newOverflow.length > 0, note: '临时 500 行文件（空登记表）⇒ ① 新超线必须 FAIL' },
    fileGrew: { failed: ncFileGrew.grew.length > 0, note: '登记 400 行、当前 500 行 ⇒ ① 变长必须 FAIL' },
    fileStale: { failed: ncFileStale.stale.length > 0, note: '登记项已回到线内 ⇒ ① 陈旧登记必须 FAIL' },
    fnGrew: { failed: ncGrewFn.grew.length > 0, note: '登记 90 行、当前 100 行 ⇒ ② 变长必须 FAIL' },
    longFunction: { failed: ncRatchet.newOverflow.length > 0, note: '临时 100 行函数（空债表）⇒ ② 新超线必须 FAIL' },
    defaultObjParam: { failed: ncDefaultObj.newOverflow.length > 0, note: '参数默认值 `{}` 的 100 行函数 ⇒ AST 必须量到（旧朴素解析会漏）' },
    destructuredParam: { failed: ncDestructured.newOverflow.length > 0, note: '解构参数的 100 行函数 ⇒ AST 必须量到' },
    declArrowSame: { failed: ncShapeEqual, note: '同一函数体的声明写法与箭头写法 ⇒ 行数必须一致且都 >80' },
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
    negativeControl.fileGrew.failed &&
    negativeControl.fileStale.failed &&
    negativeControl.fnGrew.failed &&
    negativeControl.longFunction.failed &&
    negativeControl.defaultObjParam.failed &&
    negativeControl.destructuredParam.failed &&
    negativeControl.declArrowSame.failed &&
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
  return collectTs(dir).every((file) => functionLengths(file).every((fn) => fn.lines <= MAX_FUNCTION_LINES));
}

/** **棘轮判据**（§1.1）：对任意根与任意债表求 `{newOverflow, stale, debt}`（供正样本与负控制复用）。 */
function ratchetVerdict(dir, table) {
  const over = [];
  for (const file of collectTs(dir)) {
    for (const fn of functionLengths(file)) if (fn.lines > MAX_FUNCTION_LINES) over.push({ file: file.replace(/\\/gu, '/').split('/').slice(-1)[0] ?? file, name: fn.name, lines: fn.lines });
  }
  const key = (item) => `${item.file}::${item.name}`;
  return {
    debt: over.length,
    newOverflow: over.filter((item) => !table.some((entry) => key(entry) === key(item))),
    stale: table.filter((entry) => !over.some((item) => key(entry) === key(item))),
    grew: over.filter((item) => {
      const entry = table.find((one) => key(one) === key(item));
      return entry !== undefined && item.lines > (Number(entry.lines) || 0);
    }),
  };
}

/** **文件级棘轮**（与 ① 同一套判据）：对任意根与任意登记表求 `{newOverflow, grew, stale}`。 */
function fileRatchetVerdict(dir, table) {
  const over = collectTs(dir)
    .map((file) => ({ file: file.replace(/\\/gu, '/').split('/').slice(-1)[0] ?? file, lines: readFileSync(file, 'utf8').split(/\r?\n/u).length }))
    .filter((item) => item.lines > MAX_FILE_LINES);
  return {
    debt: over.length,
    newOverflow: over.filter((item) => !table.some((entry) => entry.file === item.file)),
    grew: over.filter((item) => {
      const entry = table.find((one) => one.file === item.file);
      return entry !== undefined && item.lines > (Number(entry.lines) || 0);
    }),
    stale: table.filter((entry) => !over.some((item) => item.file === entry.file)),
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
console.log(`[check-code-health] 负控制：500 行假文件（空表） ⇒ ${negativeControl?.bigFile?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；默认参数为 {} 的 100 行函数 ⇒ ${negativeControl?.defaultObjParam?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；解构参数 100 行 ⇒ ${negativeControl?.destructuredParam?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；声明 vs 箭头同形 ⇒ ${negativeControl?.declArrowSame?.failed === true ? '一致（有效）' : '**不一致 ⇒ 无效**'}；登记 400 行/当前 500 行 ⇒ ${negativeControl?.fileGrew?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；登记项已回线内 ⇒ ${negativeControl?.fileStale?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；函数登记 90 行/当前 100 行 ⇒ ${negativeControl?.fnGrew?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；100 行假函数（空债表）⇒ ${negativeControl?.longFunction?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；**陈旧例外（假条目）** ⇒ ${negativeControl?.staleException?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；:any ⇒ ${negativeControl?.anyToken?.failed === true ? '命中（有效）' : '**未报出 ⇒ 无效**'}；TODO ⇒ ${negativeControl?.todoToken?.failed === true ? '命中（有效）' : '**未报出 ⇒ 无效**'}；core 里 import cli ⇒ ${negativeControl?.badDeps?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；写入口 6 条 ⇒ ${negativeControl?.writes6?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；src 里 import testkit ⇒ ${negativeControl?.testkitImport?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；src 里出现 setClock ⇒ ${negativeControl?.clockSetter?.failed === true ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`);

writeFileSync(jsonOut, JSON.stringify({ takeDate: TAKE_DATE, scope: 'app/src/**/*.ts (excl .d.ts)', readings, negativeControl }, null, 2), 'utf8');

const failed = results.filter((result) => !result.ok).length;
process.exitCode = failed === 0 && negativeControl?.allFailed === true ? 0 : 1;
