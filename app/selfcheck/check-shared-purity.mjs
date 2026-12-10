#!/usr/bin/env node
/**
 * app/selfcheck/check-shared-purity.mjs —— **`core/shared/**` 纯度机检**（`TASK-INV034-SHARED` P1–P3）
 *
 * ## 它挡什么
 * `core/shared/**` 是"世界与角色都能依赖的纯共享层"。一旦有人往里塞 I/O、钟、随机源、
 * 或者让它反过来 import 世界/感知/角色/adapters/cli，这个层就会变成垃圾抽屉，
 * INV-034／035 的"世界状态只由感知层读"也会被绕开。所以这里把它钉成硬闸：
 *
 * | 判据 | 规则 |
 * |---|---|
 * | 纯函数 | 只许 **相对导入** 且目标在 `core/shared/**` 或 `types/**`；不许裸包（含 `node:*`） |
 * | 无 I/O | 不许 `node:fs`／`node:http`／`node:net`／`fetch(`／`XMLHttpRequest`／`process.` |
 * | 无钟／随机 | 不许 `Date.now`／`new Date`／`performance.now`／`setTimeout`／`setInterval`／`Math.random` |
 * | 无状态 | 不许 `node:fs` 读写、不许 `readFileSync`／`writeFileSync`／`appendFileSync` 等；**不许模块级 `let`／`var`、不许可变导出**（`export let`／`export var`） |
 *
 * ## 负控制（必须真红，不许真空通过）
 * 1. shared 里 import `node:fs`；2. shared 里出现 `Date.now`；3. shared 里 import `core/world`。
 * 三条都用**同一个判据**在样本上求值 ⇒ 必须各报一条。
 *
 * 用法：`node app/selfcheck/check-shared-purity.mjs`；末行 `SHARED-PURITY PASS/FAIL`；exit 0/1。
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
// 〔T5／T4〕模块级可变状态按 AST 判（正则判不出"顶层 if 块里的 let"）。typescript 在 app/node_modules。
import ts from '../node_modules/typescript/lib/typescript.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = join(ROOT, 'app', 'src');
const SHARED = 'core/shared';

const collect = (dir, acc = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collect(full, acc);
    else if (entry.isFile() && entry.name.endsWith('.ts')) acc.push(full);
  }
  return acc;
};

const toPosix = (p) => p.split(sep).join('/');
const relOf = (file) => toPosix(relative(SRC, file));

/** 把相对说明符解析成相对 `app/src` 的路径（posix）。 */
const resolveSpec = (relFile, spec) => {
  const parts = [...relFile.split('/').slice(0, -1), ...spec.split('/')];
  const stack = [];
  for (const part of parts) {
    if (part === '' || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
};

const FORBIDDEN = [
  { name: 'I/O：文件/网络', re: /(?:node:fs|node:http|node:https|node:net|node:dgram|readFileSync|writeFileSync|appendFileSync|createReadStream|createWriteStream|\bfetch\s*\(|XMLHttpRequest)/u },
  { name: '钟：墙钟', re: /(?:\bDate\.now\b|\bnew\s+Date\s*\(|performance\.now|\bsetTimeout\s*\(|\bsetInterval\s*\()/u },
  { name: '随机源', re: /Math\.random\s*\(/u },
  { name: '进程/环境', re: /(?:\bprocess\.(?:env|argv|cwd|exit|platform)\b|\b__dirname\b|\b__filename\b)/u },
];

/** 函数类节点（判定"这条 let 是不是在函数体里"）。 */
const FUNCTION_LIKE = (node) => ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)
  || ts.isMethodDeclaration(node) || ts.isConstructorDeclaration(node)
  || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node);

/**
 * 〔TASK-MODEL-REASONING·T4〕**模块级可变状态**：`let`／`var` 只要不在任何函数体内，就算
 * （含模块顶层的 `if (true) { let x = 1 }`／顶层 `for (let i…` 这类块内声明）。函数体内的 `let` 不算。
 * 用 AST 判，不用缩进正则——块内顶层声明的缩进与函数体一样，正则分不开。
 */
function mutableModuleState(text) {
  const source = ts.createSourceFile('shared.ts', text, ts.ScriptTarget.Latest, true);
  const out = [];
  const inFunction = (node) => {
    for (let parent = node.parent; parent !== undefined; parent = parent.parent) if (FUNCTION_LIKE(parent)) return true;
    return false;
  };
  const visit = (node) => {
    if (ts.isVariableDeclarationList(node)) {
      const kind = (node.flags & ts.NodeFlags.Let) !== 0 ? 'let' : (node.flags & ts.NodeFlags.Const) !== 0 ? 'const' : 'var';
      if ((kind === 'let' || kind === 'var') && !inFunction(node)) {
        const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        out.push(`第 ${String(line)} 行 ${kind}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

/** 单文件的纯度判据（对**任意相对路径＋文本**求值 ⇒ 负控制复用）。 */
function purityViolations(relFile, text) {
  const out = [];
  if (!relFile.startsWith(`${SHARED}/`)) out.push(`${relFile}：不在 ${SHARED}/ 下`);
  // 只判**代码**：注释里提到 `readFileSync`（例如"本件不碰 fs"的说明）不是 I/O。
  const code = text
    .replace(/\/\*[\s\S]*?\*\//gu, '')
    .replace(/(^|[^:])\/\/[^\n]*/gu, '$1');
  for (const rule of FORBIDDEN) {
    if (rule.re.test(code)) out.push(`${relFile}：命中「${rule.name}」`);
  }
  const mutable = mutableModuleState(code);
  if (mutable.length > 0) out.push(`${relFile}：模块级可变状态（${mutable.join('；')}）`);
  const specs = [...code.matchAll(/(?:\bfrom\s*|import\s*\(\s*|^[ \t]*import\s+)['"]([^'"]+)['"]/gu)].map((m) => m[1]);
  for (const spec of specs) {
    if (!spec.startsWith('.')) { out.push(`${relFile}：裸包导入「${spec}」（shared 只许相对导入）`); continue; }
    const target = resolveSpec(relFile, spec);
    if (!(target.startsWith(`${SHARED}/`) || target.startsWith('types/'))) {
      out.push(`${relFile}：越界导入「${spec}」→ ${target}（只许 ${SHARED}/ 或 types/）`);
    }
  }
  return out;
}

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ' ｜ ' + detail}`);
};

try {
  const files = collect(join(SRC, 'core', 'shared'));
  check('前置：core/shared 下有文件（否则不得真空 PASS）', files.length > 0, `files=${String(files.length)}`);

  const realViolations = files.flatMap((file) => purityViolations(relOf(file), readFileSync(file, 'utf8')));
  check('core/shared/** 零 I/O／零钟／零随机／零越界导入', realViolations.length === 0, realViolations.length === 0 ? `files=${String(files.length)}` : realViolations.join('；'));

  // ── 负控制：同一判据在三条坏样本上必须各报一条 ──
  const samples = [
    ['import fs', `${SHARED}/nc-fs.ts`, "import { readFileSync } from 'node:fs';\nexport const read = readFileSync;\n"],
    ['Date.now', `${SHARED}/nc-clock.ts`, 'export const now = (): number => Date.now();\n'],
    ['import core/world', `${SHARED}/nc-world.ts`, "import { runWorld } from '../world/world.js';\nexport const run = runWorld;\n"],
    ['模块级可变状态', `${SHARED}/nc-mutable.ts`, 'export let counter = 0;\nexport const bump = (): number => (counter += 1);\n'],
    ['顶层块内 let', `${SHARED}/nc-block-mutable.ts`, 'if (true) {\n  let hidden = 1;\n  hidden += 1;\n}\n'],
  ];
  for (const [label, rel, text] of samples) {
    const hits = purityViolations(rel, text);
    check(`负控制「${label}」⇒ 必须真红`, hits.length > 0, hits.join('；') || '未报出（判据无效）');
  }
  check('负控制「干净样本」⇒ 不许误报', purityViolations(`${SHARED}/clean.ts`, "import { daypartOf } from './daypart.js';\nexport const d = daypartOf;\n").length === 0);
  check('负控制「函数内 let」⇒ 不算模块级可变状态', purityViolations(`${SHARED}/clean-local.ts`, "export function f(): number {\n  let n = 0;\n  n += 1;\n  return n;\n}\n").length === 0);
} catch (error) {
  check('执行', false, error instanceof Error ? error.message : String(error));
}

console.log(failed === 0 ? 'SHARED-PURITY PASS' : `SHARED-PURITY FAIL(${String(failed)})`);
process.exitCode = failed === 0 ? 0 : 1;
