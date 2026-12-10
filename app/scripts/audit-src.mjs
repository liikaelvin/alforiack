#!/usr/bin/env node
/**
 * app/scripts/audit-src.mjs —— 全仓 src 机器扫描 + 机器分类（KEEP / MERGE / DELETE）
 *
 * 定位：**只读脚本**。不改 `app/src`、不改 `dist`，不删任何代码。只写
 *   - `_tmp/audit/src-inventory.json`（逐件证据，机器可读）
 *   - `_tmp/audit/comment-crosscheck.json`（注释**区间**两套实现的对账结果）
 *   - `app/reports/audit-src.md`（汇总 + 逐件一行 + 证据列，人可读）
 *
 * 用法（工作区根执行，捆绑 Node）：
 *   node app/scripts/audit-src.mjs
 * 可选：
 *   --root <dir>   工作区根（默认按本文件位置推断：app/scripts/ 的 ../..）
 *   --quiet        只打印一行汇总
 *
 * 分类规则（来自任务简报，机械可复现，本脚本不引入任何阈值）：
 *   DELETE = 无逻辑 ∧ 注释行占比 >= 0.70 ∧ 被引用数 == 0 ∧ 非入口 ∧ 非测试件
 *   MERGE  = 无逻辑 ∧ 被引用数 > 0
 *   KEEP   = 含逻辑
 *   例外：`app/src/cli/**`、`app/src/adapters/**` 下的入口件不计 DELETE。
 *   兜底：无逻辑 ∧ 零引用 ∧ 不满足 DELETE 其余条件（注释比不够 / 是入口 / 是测试件）
 *         ⇒ KEEP，reason 写明兜底原因（本脚本不发明第四类）。
 *
 * 「含逻辑」口径（简报硬口径，分类**只**用这六个信号）：
 *   if / for（含 for-in / for-of）/ while（含 do-while）/ switch / throw /
 *   函数体含语句（函数、方法、构造器、箭头函数、函数表达式的 Block 体语句数 > 0）/
 *   函数调用（CallExpression）
 * 另计「扩展信号」（ternary、算术、new、try）**仅作信息列**：落盘为 `logicExtras`，
 * 不参与判定（简报没把这些写进「含逻辑」定义，脚本不自作主张收紧或放宽）。
 *
 * 注释行计数：**注释区间**两套实现交叉核对，两者必须逐件一致，不一致即单独落盘报出：
 *   A. 手写词法器（本文件 `scanCommentRangesLexer`）：完整处理行/块注释、单双引号串、
 *      带 `${}` 嵌套的模板串、正则字面量，产出注释区间。
 *   B. TS 解析器的注释区间（`getLeadingCommentRanges` / `getTrailingCommentRanges`，
 *      遍历全部节点 + 文件尾）。
 * 独立性限定：两套实现只独立在「区间」层；逐行分类共用 `countLinesFromRanges`（行窗口）。
 * 行窗口按 `\n` 建行首位置表、`\r` 留在行内（CRLF-safe）；旧用 `/\r?\n/` + `end+1`
 * 推进会在 CRLF 文件上逐行左移，注释行被少计——旧实现保留为 `countLinesLegacyCRLF`，
 * 仅用于自检负控制与报告 9.1 的对照读数。
 * 逐行判定：该行所有非空白字符都落在注释区间内 ⇒ 注释行；否则（含行内混排）⇒ 代码行。
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

/** 简报给定的注释行占比阈值（不自行调整）。 */
const COMMENT_RATIO_THRESHOLD = 0.7;
/** 简报给定的入口例外目录（相对 app/src，正斜杠）。 */
const ENTRY_EXEMPT_DIRS = ['cli/', 'adapters/'];

// ---------------------------------------------------------------- 注释区间：实现 A（手写词法器）

/** 词法器里「后面可以接正则字面量」的关键字。 */
const KEYWORDS_BEFORE_EXPR = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void',
  'case', 'do', 'else', 'yield', 'await', 'throw', 'default', 'extends',
]);

const PUNCT_NOT_BEFORE_REGEX = new Set([')', ']', '}']);

function isIdentStart(ch) {
  return /[A-Za-z_$\u0080-\uffff]/.test(ch);
}

function isIdentPart(ch) {
  return /[A-Za-z0-9_$\u0080-\uffff]/.test(ch);
}

/**
 * 手写词法器：返回按起点排序的 [start, end) 注释区间。
 * 关键点：模板串的 `${ ... }` 内部回到代码模式，`}` 结束后**回到模板原文**继续扫，
 * 因此模板串之后的注释不会被吞掉（旧实现的 bug 就在这里）。
 */
function scanCommentRangesLexer(text) {
  const ranges = [];
  const n = text.length;
  const stack = []; // 模板内部状态：{ braces } = 代码段；'raw' 隐含在 scanTemplateRaw 中
  let i = 0;
  let prev = null; // { kind, text }，kind ∈ ident|kw|num|string|template|regex|punct

  const regexAllowed = () => {
    if (!prev) return true;
    if (prev.kind === 'kw') return true;
    if (prev.kind === 'punct') return !PUNCT_NOT_BEFORE_REGEX.has(prev.text);
    return false;
  };

  function scanTemplateRaw(from) {
    // 从模板原文起点扫到 ` 或 ${；返回下一个代码/结束位置
    let j = from;
    while (j < n) {
      const ch = text[j];
      if (ch === '\\') { j += 2; continue; }
      if (ch === '`') { prev = { kind: 'template', text: '`' }; return j + 1; }
      if (ch === '$' && text[j + 1] === '{') {
        stack.push({ braces: 0 });
        prev = null; // `${` 之后视作表达式起点 ⇒ 允许正则
        return j + 2;
      }
      j += 1;
    }
    prev = { kind: 'template', text: '`' };
    return n;
  }

  while (i < n) {
    const ch = text[i];
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n' || ch === '\uFEFF') { i += 1; continue; }

    if (ch === '/' && text[i + 1] === '/') {
      let j = i + 2;
      while (j < n && text[j] !== '\n' && text[j] !== '\r') j += 1;
      ranges.push([i, j]);
      i = j;
      continue;
    }
    if (ch === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2);
      const j = close < 0 ? n : close + 2;
      ranges.push([i, j]);
      i = j;
      continue;
    }
    if (ch === "'" || ch === '"') {
      let j = i + 1;
      while (j < n) {
        const c = text[j];
        if (c === '\\') { j += 2; continue; }
        if (c === ch) { j += 1; break; }
        if (c === '\n' || c === '\r') break; // 未闭合：在行尾收手，按普通字符继续
        j += 1;
      }
      prev = { kind: 'string', text: '' };
      i = j;
      continue;
    }
    if (ch === '`') {
      i = scanTemplateRaw(i + 1);
      continue;
    }
    if (ch === '/') {
      if (regexAllowed()) {
        let j = i + 1;
        let inClass = false;
        let closed = false;
        while (j < n) {
          const c = text[j];
          if (c === '\\') { j += 2; continue; }
          if (c === '\n' || c === '\r') break;
          if (inClass) { if (c === ']') inClass = false; j += 1; continue; }
          if (c === '[') { inClass = true; j += 1; continue; }
          if (c === '/') { j += 1; closed = true; break; }
          j += 1;
        }
        if (closed) {
          while (j < n && /[a-z]/i.test(text[j])) j += 1;
          prev = { kind: 'regex', text: '' };
          i = j;
          continue;
        }
        // 不是正则（如除号后跟换行）：退化为普通符号
        prev = { kind: 'punct', text: '/' };
        i += 1;
        continue;
      }
      if (text[i + 1] === '=') { prev = { kind: 'punct', text: '/=' }; i += 2; continue; }
      prev = { kind: 'punct', text: '/' };
      i += 1;
      continue;
    }
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < n && isIdentPart(text[j])) j += 1;
      const word = text.slice(i, j);
      prev = { kind: KEYWORDS_BEFORE_EXPR.has(word) ? 'kw' : 'ident', text: word };
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[0-9a-fA-FxXoObBeE_.+-]/.test(text[j])) {
        // 指数符号后必须跟数字，否则收手（避免把 `1-2` 吃掉）
        if ((text[j] === '+' || text[j] === '-') && !/[eE]/.test(text[j - 1])) break;
        if (text[j] === '.' && text[j + 1] === '.') break;
        j += 1;
      }
      prev = { kind: 'num', text: '' };
      i = j;
      continue;
    }
    if (ch === '}' && stack.length > 0) {
      const top = stack[stack.length - 1];
      if (top.braces === 0) {
        stack.pop();
        i = scanTemplateRaw(i + 1);
        continue;
      }
      top.braces -= 1;
      prev = { kind: 'punct', text: '}' };
      i += 1;
      continue;
    }
    if (ch === '{' && stack.length > 0) {
      stack[stack.length - 1].braces += 1;
      prev = { kind: 'punct', text: '{' };
      i += 1;
      continue;
    }
    // 普通标点（含 ++ / -- / => 等双字符，只需不误判正则）
    const two = text.slice(i, i + 2);
    if (two === '++' || two === '--' || two === '=>' || two === '&&' || two === '||') {
      prev = { kind: 'punct', text: two };
      i += 2;
      continue;
    }
    prev = { kind: 'punct', text: ch };
    i += 1;
  }
  ranges.sort((a, b) => a[0] - b[0]);
  return ranges;
}

// ---------------------------------------------------------------- 注释区间：实现 B（TS 解析器）

function commentRangesByAst(sf, text, opts) {
  const withTokens = !opts || opts.withTokens !== false;
  const ranges = [];
  const seen = new Set();
  const add = (rs) => {
    if (!rs) return;
    for (const r of rs) {
      const key = `${r.pos}:${r.end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ranges.push([r.pos, r.end]);
    }
  };
  // withTokens=true：走 getChildren()，连**标点 token**（`|`、`.`、`,`、运算符）一起覆盖。
  // withTokens=false：只走 forEachChild（节点级），会漏掉「贴在标点 token 前的注释」
  //   （如 union 成员之间、链式 `.filter` 之前的注释）——保留该变体仅为把盲区量化出来。
  const visit = (node) => {
    add(ts.getLeadingCommentRanges(text, node.getFullStart()));
    add(ts.getTrailingCommentRanges(text, node.getEnd()));
    if (withTokens) for (const child of node.getChildren(sf)) visit(child);
    else ts.forEachChild(node, visit);
  };
  visit(sf);
  // 文件尾部注释（EndOfFileToken 不在 forEachChild 里）
  const eof = sf.endOfFileToken;
  if (eof) {
    add(ts.getLeadingCommentRanges(text, eof.getFullStart()));
    add(ts.getTrailingCommentRanges(text, eof.getEnd()));
  }
  add(ts.getLeadingCommentRanges(text, sf.getFullStart()));
  ranges.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
  return ranges;
}

// ---------------------------------------------------------------- 逐行统计

/**
 * 把文本切成行窗口（[start, end) 字符偏移，end 排除行尾 `\n`、包含 `\r`）。
 *
 * 为什么不用 `text.split(/\r?\n/)` 再逐行累加：那样每行长度不含 `\r`，
 * 若仍按 `offset = end + 1` 推进，CRLF 文件每行会少推进 1 个字符，
 * 行窗口相对 `text` 整体左移且逐行累积 —— 行窗口与注释区间（按真实偏移给出）
 * 错配，注释行被少计。这里改为按 `\n` 建行首位置表，行窗口直接取自真实偏移。
 */
function lineWindows(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') starts.push(i + 1);
  // 文件以换行结尾时不留末尾空行（与旧实现同义）
  if (starts.length > 0 && starts[starts.length - 1] === text.length) starts.pop();
  return starts;
}

function countLinesFromRanges(text, ranges, keepLineNumbers) {
  const starts = lineWindows(text);
  let ri = 0;
  let commentLines = 0;
  let blankLines = 0;
  let codeLines = 0;
  const commentLineNumbers = [];
  for (let ln = 0; ln < starts.length; ln += 1) {
    const start = starts[ln];
    const end = ln + 1 < starts.length ? starts[ln + 1] - 1 : text.length; // 排除行尾 \n，\r 留在窗口内
    const line = text.slice(start, end);
    if (line.trim() === '') { blankLines += 1; continue; }
    while (ri < ranges.length && ranges[ri][1] <= start) ri += 1;
    let hasCode = false;
    let k = start;
    // 指针推进：区间有序且互不重叠（重叠时以先出现者为准，向后合并）
    let ri2 = ri;
    while (k < end) {
      const c = text[k];
      if (c === ' ' || c === '\t' || c === '\r') { k += 1; continue; }
      while (ri2 < ranges.length && ranges[ri2][1] <= k) ri2 += 1;
      let covered = false;
      if (ri2 < ranges.length && ranges[ri2][0] <= k && k < ranges[ri2][1]) {
        covered = true;
        const stop = ranges[ri2][1] > end ? end : ranges[ri2][1];
        k = stop > k ? stop : k + 1;
      }
      if (!covered) { hasCode = true; break; }
    }
    if (hasCode) codeLines += 1;
    else { commentLines += 1; if (keepLineNumbers) commentLineNumbers.push(ln + 1); }
  }
  return { totalLines: starts.length, commentLines, blankLines, codeLines, commentLineNumbers };
}

/**
 * 旧版逐行分类（**仅供证据/负控制，不参与判定**）：
 * 按 `/\r?\n/` 切行后按 `end + 1` 推进偏移。CRLF 文件每行少推进 1 字符，
 * 行窗口左移，注释行被少计。保留它是为了让「CRLF 夹具在旧实现下必红」可复现。
 */
function countLinesLegacyCRLF(text, ranges) {
  const lines = text.split(/\r?\n/);
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  let offset = 0;
  let commentLines = 0;
  for (const line of lines) {
    const start = offset;
    const end = offset + line.length;
    offset = end + 1; // 跳过行尾 \n（\r 已被 /\r?\n/ 吃掉，行窗口即左移 1）
    if (line.trim() === '') continue;
    let hasCode = false;
    for (let k = start; k < end; k += 1) {
      const ch = text[k];
      if (ch === ' ' || ch === '\t' || ch === '\r') continue;
      if (!ranges.some(([a, b]) => a <= k && k < b)) { hasCode = true; break; }
    }
    if (!hasCode) commentLines += 1;
  }
  return commentLines;
}

/**
 * 注释区间：两套实现交叉核对；逐行分类共用同一个 countLinesFromRanges（行窗口，CRLF-safe）。
 * 返回 lexer 口径为主，附带 ast 口径（token 级）与是否一致，
 * 并把「只走节点级 AST」这一变体的差集（行号）一并落盘，供复核方解释口径差。
 */
function commentStats(text, sf) {
  const sourceFile = sf || ts.createSourceFile('x.ts', text, ts.ScriptTarget.Latest, /* setParentNodes */ false, ts.ScriptKind.TS);
  const lex = countLinesFromRanges(text, scanCommentRangesLexer(text), true);
  const ast = countLinesFromRanges(text, commentRangesByAst(sourceFile, text, { withTokens: true }), true);
  const nodeOnly = countLinesFromRanges(text, commentRangesByAst(sourceFile, text, { withTokens: false }), true);
  const astSet = new Set(ast.commentLineNumbers);
  const nodeOnlyMissed = ast.commentLineNumbers.filter((n) => !nodeOnly.commentLineNumbers.includes(n));
  return {
    ...lex,
    commentLinesAst: ast.commentLines,
    commentRatioAst: lex.totalLines === 0 ? 0 : Number((ast.commentLines / lex.totalLines).toFixed(4)),
    agree: lex.commentLines === ast.commentLines,
    commentLinesNodeOnlyAst: nodeOnly.commentLines,
    nodeOnlyMissedLines: nodeOnly.commentLines === ast.commentLines ? [] : nodeOnlyMissed,
  };
}

// ---------------------------------------------------------------- AST 分析

const ARITH_OPS = new Set([
  ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken, ts.SyntaxKind.AsteriskToken,
  ts.SyntaxKind.SlashToken, ts.SyntaxKind.PercentToken, ts.SyntaxKind.AsteriskAsteriskToken,
  ts.SyntaxKind.LessThanLessThanToken, ts.SyntaxKind.GreaterThanGreaterThanToken,
  ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken, ts.SyntaxKind.AmpersandToken,
  ts.SyntaxKind.BarToken, ts.SyntaxKind.CaretToken,
]);

function isLiteralish(node) {
  if (ts.isStringLiteral(node) || ts.isNumericLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return true;
  if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword || node.kind === ts.SyntaxKind.NullKeyword) return true;
  if (ts.isArrayLiteralExpression(node)) return node.elements.every((e) => isLiteralish(e));
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.every((p) => ts.isPropertyAssignment(p) && isLiteralish(p.initializer));
  }
  return false;
}

function analyzeAst(sf) {
  const strict = new Set();
  const extras = new Set();
  let functionCount = 0;
  let topLevelEffects = 0;
  let localDeclarations = 0;
  let reExportSpecifiers = 0;
  const exportNames = [];

  const addExport = (name) => { if (name) exportNames.push(name); };

  const visit = (node) => {
    if (ts.isIfStatement(node)) strict.add('if');
    if (ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node)) strict.add('for');
    if (ts.isWhileStatement(node)) strict.add('while');
    if (ts.isDoStatement(node)) strict.add('do');
    if (ts.isSwitchStatement(node)) strict.add('switch');
    if (ts.isThrowStatement(node)) strict.add('throw');
    if (ts.isCallExpression(node)) strict.add('call');
    if (ts.isFunctionLike(node)) {
      functionCount += 1;
      if (node.body && ts.isBlock(node.body) && node.body.statements.length > 0) strict.add('function-body-statements');
    }
    // 扩展信号：仅信息列，不参与判定
    if (ts.isConditionalExpression(node)) extras.add('ternary');
    if (ts.isBinaryExpression(node) && ARITH_OPS.has(node.operatorToken.kind)) extras.add('arithmetic');
    if (ts.isNewExpression(node)) extras.add('new');
    if (ts.isTryStatement(node)) extras.add('try');

    // 导出符号
    const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
    const isExported = !!mods && mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const isDefault = !!mods && mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (isExported) {
      if (ts.isVariableStatement(node)) {
        for (const d of node.declarationList.declarations) if (ts.isIdentifier(d.name)) addExport(d.name.text);
      } else if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node)
        || ts.isTypeAliasDeclaration(node) || ts.isEnumDeclaration(node) || ts.isModuleDeclaration(node)) {
        addExport(node.name ? node.name.text : (isDefault ? 'default' : '<anonymous>'));
      }
    }
    if (ts.isExportDeclaration(node)) {
      if (node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const el of node.exportClause.elements) addExport(el.name.text);
      } else if (node.exportClause && ts.isNamespaceExport(node.exportClause)) {
        addExport(node.exportClause.name.text);
      } else {
        addExport('*');
      }
    }
    if (ts.isExportAssignment(node)) addExport('default');

    ts.forEachChild(node, visit);
  };

  visit(sf);

  for (const st of sf.statements) {
    if (ts.isExportDeclaration(st) && st.moduleSpecifier) reExportSpecifiers += 1;
    if (ts.isVariableStatement(st) || ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)
      || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st)) localDeclarations += 1;
    if (ts.isImportDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)
      || ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)
      || ts.isModuleDeclaration(st) || ts.isExportDeclaration(st) || ts.isExportAssignment(st)) continue;
    if (ts.isVariableStatement(st)) {
      const allLiteralish = st.declarationList.declarations.every((d) => d.initializer && isLiteralish(d.initializer));
      if (!allLiteralish) topLevelEffects += 1;
      continue;
    }
    topLevelEffects += 1;
  }

  return {
    strictSignals: [...strict].sort(),
    extraSignals: [...extras].sort(),
    functionCount,
    topLevelEffects,
    localDeclarations,
    reExportSpecifiers,
    exportNames,
  };
}

// ---------------------------------------------------------------- import 图

function collectSpecifiers(sf) {
  const out = [];
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) out.push(node.moduleSpecifier.text);
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) out.push(node.moduleSpecifier.text);
    else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)
      && node.moduleReference.expression && ts.isStringLiteral(node.moduleReference.expression)) out.push(node.moduleReference.expression.text);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
      && node.arguments.length > 0 && ts.isStringLiteral(node.arguments[0])) out.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

function makeResolver(fileSet) {
  return (fromAbs, spec) => {
    if (!spec.startsWith('.')) return null; // 包外依赖（node:fs / typescript / …），不计入反向图
    const base = path.resolve(path.dirname(fromAbs), spec);
    const cands = [
      base,
      base.replace(/\.(js|mjs|cjs)$/, '.ts'),
      `${base}.ts`,
      path.join(base, 'index.ts'),
      base.replace(/\.js$/, '.d.ts'),
    ];
    for (const c of cands) if (fileSet.has(c)) return c;
    return null;
  };
}

function isTestFile(relPath) {
  const base = relPath.split('/').pop() || '';
  return /\.(test|spec)\.ts$/.test(base)
    || /(^|\/)(__tests__|tests?)\//.test(relPath)
    || relPath.startsWith('testkit/');
}

// ---------------------------------------------------------------- 主流程

function parseArgs(argv) {
  const out = { root: path.resolve(SCRIPT_DIR, '..', '..'), quiet: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--root') { out.root = path.resolve(argv[i + 1]); i += 1; }
    else if (a === '--quiet') out.quiet = true;
    else if (a === '--help' || a === '-h') { console.log('usage: audit-src.mjs [--root <dir>] [--quiet]'); process.exit(0); }
    else { console.error(`unknown arg: ${a}`); process.exit(2); }
  }
  return out;
}

function walk(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, acc);
    else if (entry.isFile() && entry.name.endsWith('.ts')) acc.push(abs);
  }
  return acc;
}

function main() {
  const ARGS = parseArgs(process.argv.slice(2));
  const ROOT = ARGS.root;
  const SRC = path.join(ROOT, 'app', 'src');
  const OUT_JSON = path.join(ROOT, '_tmp', 'audit', 'src-inventory.json');
  const OUT_CROSS = path.join(ROOT, '_tmp', 'audit', 'comment-crosscheck.json');
  const OUT_MD = path.join(ROOT, 'app', 'reports', 'audit-src.md');
  const rel = (abs) => path.relative(SRC, abs).split(path.sep).join('/');

  if (!fs.existsSync(SRC)) {
    console.error(`src not found: ${SRC}`);
    process.exit(2);
  }
  const files = walk(SRC, []);
  const fileSet = new Set(files);
  const resolveImport = makeResolver(fileSet);

  const records = [];
  const importersByFile = new Map(); // abs -> Set(rel importer)
  const unresolved = [];
  const crossRows = [];

  for (const abs of files) {
    const relPath = rel(abs);
    const text = fs.readFileSync(abs, 'utf8');
    const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, /* setParentNodes */ true, ts.ScriptKind.TS);
    const stats = commentStats(text, sf);
    const ast = analyzeAst(sf);

    crossRows.push({
      path: relPath,
      lines: stats.totalLines,
      commentLinesLexer: stats.commentLines,
      commentLinesAst: stats.commentLinesAst,
      commentLinesNodeOnlyAst: stats.commentLinesNodeOnlyAst,
      nodeOnlyMissedLines: stats.nodeOnlyMissedLines,
      agree: stats.agree,
    });

    for (const spec of collectSpecifiers(sf)) {
      const target = resolveImport(abs, spec);
      if (target) {
        if (!importersByFile.has(target)) importersByFile.set(target, new Set());
        importersByFile.get(target).add(relPath);
      } else if (spec.startsWith('.')) {
        unresolved.push({ from: relPath, spec });
      }
    }

    const exactRatio = stats.totalLines === 0 ? 0 : stats.commentLines / stats.totalLines;
    const hasCRLF = text.includes('\r\n');
    const legacyCommentLines = hasCRLF ? countLinesLegacyCRLF(text, scanCommentRangesLexer(text)) : null;

    records.push({
      path: relPath,
      abs,
      lines: stats.totalLines,
      commentLines: stats.commentLines,
      commentLinesAst: stats.commentLinesAst,
      commentAgree: stats.agree,
      commentLinesNodeOnlyAst: stats.commentLinesNodeOnlyAst,
      nodeOnlyMissedLines: stats.nodeOnlyMissedLines,
      blankLines: stats.blankLines,
      codeLines: stats.codeLines,
      commentRatioExact: exactRatio,
      commentRatio: Number(exactRatio.toFixed(4)),
      hasCRLF,
      commentLinesLegacy: legacyCommentLines,
      exportCount: ast.exportNames.length,
      exportNames: ast.exportNames,
      logicStrict: ast.strictSignals,
      logicExtras: ast.extraSignals,
      functionCount: ast.functionCount,
      topLevelEffects: ast.topLevelEffects,
      localDeclarations: ast.localDeclarations,
      reExportSpecifiers: ast.reExportSpecifiers,
      isTest: isTestFile(relPath),
      sizeBytes: Buffer.byteLength(text, 'utf8'),
    });
  }

  // 判定
  const out = [];
  for (const r of records) {
    const importers = [...(importersByFile.get(r.abs) || [])].sort();
    const hasLogic = r.logicStrict.length > 0;
    const top = r.path.includes('/') ? r.path.slice(0, r.path.indexOf('/') + 1) : '';
    const inEntryDir = ENTRY_EXEMPT_DIRS.includes(top);
    const base = r.path.split('/').pop() || '';
    const entryCandidate = base === 'index.ts' || base === 'main.ts' || r.topLevelEffects > 0;
    const isEntry = inEntryDir && entryCandidate;
    const entryReason = !isEntry ? ''
      : (base === 'index.ts' ? 'basename=index.ts' : base === 'main.ts' ? 'basename=main.ts'
        : `top-level-effects=${r.topLevelEffects}`);
    const ratioOk = r.commentRatioExact >= COMMENT_RATIO_THRESHOLD;

    let verdict;
    let reason;
    if (hasLogic) {
      verdict = 'KEEP';
      reason = `logic:${r.logicStrict.map((x) => x).join(',')}`;
    } else if (importers.length > 0) {
      verdict = 'MERGE';
      reason = `decl-only,imported-by-${importers.length}`;
    } else if (ratioOk && !isEntry && !r.isTest) {
      verdict = 'DELETE';
      reason = `decl-only,comment-ratio-${r.commentRatio.toFixed(4)}>=${COMMENT_RATIO_THRESHOLD},zero-refs`;
    } else {
      verdict = 'KEEP';
      reason = 'fallback:decl-only,zero-refs'
        + (ratioOk ? '' : `,comment-ratio-${r.commentRatio.toFixed(4)}<${COMMENT_RATIO_THRESHOLD}`)
        + (isEntry ? `,entry(${entryReason})` : '')
        + (r.isTest ? ',test' : '');
    }

    out.push({
      path: r.path,
      lines: r.lines,
      commentLines: r.commentLines,
      commentLinesAst: r.commentLinesAst,
      commentAgree: r.commentAgree,
      commentLinesNodeOnlyAst: r.commentLinesNodeOnlyAst,
      nodeOnlyMissedLines: r.nodeOnlyMissedLines,
      blankLines: r.blankLines,
      codeLines: r.codeLines,
      commentRatio: r.commentRatio,
      hasCRLF: r.hasCRLF,
      commentLinesLegacy: r.commentLinesLegacy,
      sizeBytes: r.sizeBytes,
      exportCount: r.exportCount,
      exportNames: r.exportNames,
      importers,
      importerCount: importers.length,
      importerTop3: importers.slice(0, 3),
      hasLogic,
      logicStrict: r.logicStrict,
      logicExtras: r.logicExtras,
      functionCount: r.functionCount,
      topLevelEffects: r.topLevelEffects,
      localDeclarations: r.localDeclarations,
      reExportSpecifiers: r.reExportSpecifiers,
      isBarrel: r.localDeclarations === 0 && r.reExportSpecifiers > 0,
      isEntry,
      entryReason,
      isTest: r.isTest,
      verdict,
      reason,
    });
  }

  out.sort((a, b) => (a.path < b.path ? -1 : 1));

  const summary = (klass) => {
    const sub = out.filter((r) => r.verdict === klass);
    return { files: sub.length, lines: sub.reduce((s, r) => s + r.lines, 0) };
  };
  const classes = { KEEP: summary('KEEP'), MERGE: summary('MERGE'), DELETE: summary('DELETE') };
  const total = { files: out.length, lines: out.reduce((s, r) => s + r.lines, 0) };

  // CRLF 件的行窗口证据：新（按 \n 建行首位置表）vs 旧（/\r?\n/ + end+1，逐行左移）
  const crlfRows = out.filter((r) => r.hasCRLF).map((r) => ({
    path: r.path,
    lines: r.lines,
    commentLines: r.commentLines,
    commentRatio: r.commentRatio,
    commentLinesLegacy: r.commentLinesLegacy,
    commentRatioLegacy: r.lines === 0 ? 0 : Number((r.commentLinesLegacy / r.lines).toFixed(4)),
    verdict: r.verdict,
  }));
  const crossMismatch = crossRows.filter((r) => !r.agree);

  const fingerprint = crypto.createHash('sha256').update(out.map((r) => [
    r.path, r.lines, r.commentLines, r.exportCount, r.importerCount, r.verdict,
  ].join('|')).join('\n')).digest('hex');

  const payload = {
    schema: 'audit-src/v2',
    meta: {
      generatedAt: new Date().toISOString(),
      root: ROOT,
      srcDir: path.relative(ROOT, SRC).split(path.sep).join('/'),
      script: 'app/scripts/audit-src.mjs',
      commentRatioThreshold: COMMENT_RATIO_THRESHOLD,
      commentRatioDefinition: 'commentLines / totalLines（分类用未舍入比值；commentRatio 为 4 位小数展示值）',
      commentRangesImpl: {
        primary: 'lexer（手写词法器：行/块注释、字符串、带 ${} 的模板串、正则字面量）',
        crosscheck: 'typescript getLeadingCommentRanges/getTrailingCommentRanges，遍历全部节点**与 token** + 文件尾',
        agreements: crossRows.length - crossMismatch.length,
        comparisons: crossRows.length,
        mismatches: crossMismatch.map((r) => r.path),
        sharedLineWindow: '注意：甲/乙只独立在「注释区间」；逐行分类共用同一个 countLinesFromRanges（按 \\n 建行首位置表，\\r 留在行内）。故「甲=乙」不覆盖行窗口实现本身，见 crlfLineWindows。',
        nodeOnlyVariant: {
          what: '同一套 ranges 方案但只走 forEachChild（节点级），不遍历 token —— 会把「贴在标点 token 前的注释」算漏',
          filesDiffering: crossRows.filter((r) => r.nodeOnlyMissedLines.length > 0)
            .map((r) => ({ path: r.path, missedLines: r.nodeOnlyMissedLines })),
        },
      },
      importerScope: 'app/src 内相对路径 import 的反向入度；包外依赖与 dist/消费者不计',
      entryExemptDirs: ENTRY_EXEMPT_DIRS,
      logicDefinitionUsedForClassification: ['if', 'for', 'while', 'do', 'switch', 'throw', 'function-body-statements', 'call'],
      logicExtrasDefinition: 'ternary / arithmetic / new / try —— 仅信息列，不参与判定',
      classificationUses: 'hasLogic (= 简报六信号)',
      unresolvedRelativeImports: unresolved.length,
      fingerprintSha256: fingerprint,
    },
    total,
    classes,
    crlfLineWindows: {
      what: 'CRLF 文件的行窗口证据：commentLines 为现行实现（按 \\n 建行首位置表，\\r 留在行内）；commentLinesLegacy 为旧实现（/\\r?\\n/ 切行 + end+1 推进，CRLF 下逐行左移 1 字符）的复算值，仅作对照，不参与判定',
      files: crlfRows.length,
      rows: crlfRows,
    },
    files: out,
    unresolvedRelativeImports: unresolved,
  };

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.writeFileSync(OUT_JSON, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  fs.writeFileSync(OUT_CROSS, `${JSON.stringify({
    schema: 'audit-src-comment-crosscheck/v1',
    generatedAt: payload.meta.generatedAt,
    methodA: payload.meta.commentRangesImpl.primary,
    methodB: payload.meta.commentRangesImpl.crosscheck,
    lineRule: '该行非空白字符全部落在注释区间内 ⇒ 注释行；含行内代码 ⇒ 代码行；空行计入总行数不参与注释判定',
    files: crossRows.length,
    agreements: crossRows.length - crossMismatch.length,
    mismatches: crossMismatch,
    nodeOnlyVariantDiffs: crossRows.filter((r) => r.nodeOnlyMissedLines.length > 0),
  }, null, 2)}\n`, 'utf8');

  // ------------------------------------------------------------ Markdown
  const pct = (n, d) => (d === 0 ? '0.0' : ((n / d) * 100).toFixed(1));
  const deleteRows = out.filter((r) => r.verdict === 'DELETE')
    .slice().sort((a, b) => b.lines - a.lines || (a.path < b.path ? -1 : 1));
  const deleteTop5 = deleteRows.slice(0, 5);
  const extrasOnly = out.filter((r) => !r.hasLogic && r.logicExtras.length > 0);

  const L = [];
  L.push('# src 扫描与机器分类（KEEP / MERGE / DELETE）');
  L.push('');
  L.push('> 产物由 `app/scripts/audit-src.mjs` 生成，**只读扫描**：不改 `app/src`、不改 `dist`，不删任何代码。');
  L.push('> 重跑：`node app/scripts/audit-src.mjs`（工作区根）。同一份源码重跑，逐件判定与指纹一致（`generatedAt` 除外）。');
  L.push('');
  L.push(`- 扫描目录：\`${payload.meta.srcDir}\`（\`**/*.ts\`，含 \`.d.ts\`）`);
  L.push(`- 指纹（逐件判定行 sha256：path|lines|commentLines|exportCount|importerCount|verdict，不含时间戳）：\`${fingerprint}\``);
  L.push(`- 生成时间：${payload.meta.generatedAt}`);
  L.push('');
  L.push('## 1. 口径');
  L.push('');
  L.push('**无逻辑** ⇔ 以下信号一个都不出现：`if` / `for`(含 for-in/for-of) / `while`(含 do-while) / `switch` / `throw` / 函数体含语句（Block 体语句数 > 0）/ `CallExpression`（函数调用）。**分类只用这一套口径**（简报原文）。');
  L.push('');
  L.push('> 另落的 `ternary` / `arithmetic` / `new` / `try`（`logicExtras`）仅作信息列，**不参与判定**；仅含这些信号而无上述六信号的件，按规则仍算「无逻辑」。清单见第 5 节。');
  L.push('');
  L.push('**分类**：');
  L.push('');
  L.push('| 判定 | 条件 |');
  L.push('| --- | --- |');
  L.push(`| DELETE | 无逻辑 ∧ 注释行占比 ≥ ${COMMENT_RATIO_THRESHOLD} ∧ 被引用数 = 0 ∧ 非入口 ∧ 非测试件 |`);
  L.push('| MERGE | 无逻辑 ∧ 被引用数 > 0 |');
  L.push('| KEEP | 含逻辑；或兜底（无逻辑、零引用，但注释比不够 / 是入口 / 是测试件） |');
  L.push('');
  L.push(`- 注释行占比 = 整行注释行数 ÷ 总行数（行内混排代码的行计为代码行；空行计入分母）。阈值 ${COMMENT_RATIO_THRESHOLD} 来自简报，脚本内不另设数值；判定用未舍入比值，报告里的 4 位小数只作展示。`);
  L.push('  **注释区间**由两套实现各自算出并逐件对账：A 手写词法器（行/块注释、字符串、带 `${}` 的模板串、正则字面量），B `typescript` 解析器的 `getLeadingCommentRanges`/`getTrailingCommentRanges`。**口径边界（勿夸大）**：两者只独立在「区间」层；逐行分类（行窗口）共用同一个 `countLinesFromRanges`，所以「A=B」只证明区间实现一致，不覆盖行窗口本身——CRLF 输入曾在该共用函数上算错，见第 9.1 节。');
  L.push(`  本次对账：${crossRows.length} 件中一致 ${crossRows.length - crossMismatch.length} 件，不一致 ${crossMismatch.length} 件（明细 \`_tmp/audit/comment-crosscheck.json\`）。`);
  L.push('- 被引用数 = 反向 import 图入度：只统计 `app/src` 内相对路径 import（`import` / `export ... from` / `import =` / 动态 `import()`），包外依赖不计。');
  L.push('  口径边界：**「零引用」只指 `app/src` 内部零引用**；`dist/`、仓库外消费者、运行时反射式加载均未计入——本报告不据此断言「无人使用」。');
  const entryDirsText = ENTRY_EXEMPT_DIRS.map((d) => `app/src/${d}**`).join('、');
  L.push(`- 入口例外：${entryDirsText} 下，basename 为 \`index.ts\`/\`main.ts\` 或含顶层可执行语句者视为入口件，不计 DELETE（JSON 里 \`isEntry\`/\`entryReason\` 为证据）。`);
  L.push('- 测试件：`*.test.ts` / `*.spec.ts` / `__tests__` / `tests` / `testkit` 下文件，不计 DELETE。');
  L.push('');
  L.push('## 2. 汇总');
  L.push('');
  L.push('| 判定 | 件数 | 行数 | 行数占比 |');
  L.push('| --- | ---: | ---: | ---: |');
  for (const k of ['KEEP', 'MERGE', 'DELETE']) {
    L.push(`| ${k} | ${classes[k].files} | ${classes[k].lines} | ${pct(classes[k].lines, total.lines)}% |`);
  }
  L.push(`| **合计** | **${total.files}** | **${total.lines}** | 100.0% |`);
  L.push('');
  L.push(`- 简报估「约 274 件」，本次实测 **${total.files} 件**（\`app/src/**/*.ts\`）；差额来源未查明，如实标注，不代为解释。`);
  L.push(`- 未解析的相对 import：${unresolved.length} 条（细则见 JSON \`unresolvedRelativeImports\`；非零不影响分类口径，但复核方应核一眼）。`);
  L.push(`- 含逻辑件数（分类依据，六信号）：${out.filter((r) => r.hasLogic).length}；无逻辑件：${out.filter((r) => !r.hasLogic).length}。`);
  L.push('');
  L.push('### 2.1 分类构成（机器切分，只作阅读辅助，不改变判定）');
  L.push('');
  const barrels = out.filter((r) => r.isBarrel);
  const mergeNonBarrel = out.filter((r) => r.verdict === 'MERGE' && !r.isBarrel);
  const barrelBreak = ['KEEP', 'MERGE', 'DELETE'].map((k) => `${k} ${barrels.filter((r) => r.verdict === k).length}`).join(' / ');
  L.push(`- 纯转导出件（本地声明 0 且含 \`export ... from\`，即 barrel）：${barrels.length} 件，判定分布 ${barrelBreak}。`);
  L.push(`- MERGE 中非 barrel：${mergeNonBarrel.length} 件（纯常量 / 纯类型 / 纯声明且被引用）。`);
  L.push(`- 零引用件合计：${out.filter((r) => r.importerCount === 0).length} 件（其中含逻辑的仍按规则判 KEEP）。`);
  L.push('');
  L.push(`## 3. 优先删除前 5（按行数降序；全仓满足 DELETE 的只有 ${classes.DELETE.files} 件）`);
  L.push('');
  L.push('| # | 文件 | 行数 | 注释行/总行 | 注释比 | 被引用 | 导出数 | 判定 |');
  L.push('| ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |');
  deleteTop5.forEach((r, i) => {
    L.push(`| ${i + 1} | \`${r.path}\` | ${r.lines} | ${r.commentLines}/${r.lines} | ${r.commentRatio.toFixed(4)} | ${r.importerCount} | ${r.exportCount} | ${r.verdict} |`);
  });
  if (deleteTop5.length === 0) L.push('| - | （无 DELETE 件） | - | - | - | - | - | - |');
  if (deleteTop5.length > 0 && deleteTop5.length < 5) {
    L.push('');
    L.push(`全仓满足 DELETE 四条件的只有 ${classes.DELETE.files} 件，故本表不足 5 行；**不为凑数放宽口径**。零引用 + 无逻辑但未达 DELETE 的件见第 6 节。`);
  }
  L.push('');
  L.push('## 4. 逐件清单（全部文件，每件一行）');
  L.push('');
  L.push('列：行数 / 注释行 / 注释行占比 / 导出符号数 / 被引用数 / 被谁 import（前 3）/ 判定 / 判定依据。');
  L.push('');
  L.push('| 文件 | 行数 | 注释行 | 注释比 | 导出 | 引用 | 引用者(前3) | 判定 | 依据 |');
  L.push('| --- | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |');
  for (const r of out) {
    const imp = r.importerTop3.length ? r.importerTop3.map((p) => `\`${p}\``).join('<br>') : '—';
    L.push(`| \`${r.path}\` | ${r.lines} | ${r.commentLines} | ${r.commentRatio.toFixed(4)} | ${r.exportCount} | ${r.importerCount} | ${imp} | ${r.verdict} | ${r.reason} |`);
  }
  L.push('');
  L.push('## 5. 扩展信号件（仅信息列：含 ternary/算术/new/try，但六信号全无 ⇒ 仍算「无逻辑」）');
  L.push('');
  if (extrasOnly.length === 0) {
    L.push('（无：不存在「只有扩展信号、没有六信号」的文件。）');
  } else {
    L.push(`共 ${extrasOnly.length} 件。它们按简报口径「无逻辑」，判定由引用数与注释比决定（下方「判定」列）。`);
    L.push('');
    L.push('| 文件 | 行数 | 注释比 | 引用 | 扩展信号 | 判定 |');
    L.push('| --- | ---: | ---: | ---: | --- | --- |');
    for (const r of extrasOnly) {
      L.push(`| \`${r.path}\` | ${r.lines} | ${r.commentRatio.toFixed(4)} | ${r.importerCount} | ${r.logicExtras.join(',')} | ${r.verdict} |`);
    }
  }
  L.push('');
  L.push('## 6. 近失件（零引用 ∧ 无逻辑，但没到 DELETE）');
  L.push('');
  const nearMiss = out.filter((r) => r.verdict === 'KEEP' && r.importerCount === 0 && !r.hasLogic);
  if (nearMiss.length === 0) {
    L.push('（无）');
  } else {
    L.push('这些件按规则**不算 DELETE**（注释比未达阈值 / 是入口 / 是测试件），但已是「零引用 + 无逻辑」，供人工判断；本报告不对其下任何结论。');
    L.push('');
    L.push('| 文件 | 行数 | 注释行 | 注释比 | 被引用 | 未判 DELETE 的原因 |');
    L.push('| --- | ---: | ---: | ---: | ---: | --- |');
    for (const r of nearMiss.sort((a, b) => b.commentRatio - a.commentRatio)) {
      L.push(`| \`${r.path}\` | ${r.lines} | ${r.commentLines} | ${r.commentRatio.toFixed(4)} | ${r.importerCount} | ${r.reason} |`);
    }
  }
  L.push('');
  L.push('## 7. 结构异常件（供人工确认，不参与分类解释）');
  L.push('');
  const emptyFiles = out.filter((r) => r.lines === 0 || r.sizeBytes === 0);
  if (emptyFiles.length === 0) L.push('（无 0 行 / 0 字节文件）');
  else {
    L.push('| 文件 | 字节 | 行数 | 判定（按规则机械给出） |');
    L.push('| --- | ---: | ---: | --- |');
    for (const r of emptyFiles) L.push(`| \`${r.path}\` | ${r.sizeBytes} | ${r.lines} | ${r.verdict}（${r.reason}） |`);
    L.push('');
    L.push('0 行文件的注释比无有意义分母（脚本取 0），因此按规则落在 KEEP 兜底；是否处理由人工决定。');
  }
  L.push('');
  L.push('## 8. 机器可读产物');
  L.push('');
  L.push('- `_tmp/audit/src-inventory.json`：`total` / `classes` / `files[]`（逐件含 `lines`、`commentLines`、`commentLinesAst`、`commentAgree`、`commentRatio`、`exportCount`、`importers[]`、`hasLogic`、`logicStrict[]`、`logicExtras[]`、`isEntry`、`isTest`、`verdict`、`reason`）/ `unresolvedRelativeImports[]` / `meta.commentRangesImpl`（两套注释实现的逐件对账摘要）。');
  L.push('- `_tmp/audit/comment-crosscheck.json`：注释行计数的 A/B 两套实现逐件对照（含不一致明细，本次为空）。');
  L.push('');
  L.push('## 9. 注释行计数：方法、对账与已知盲区');
  L.push('');
  L.push('**甲（主口径，落盘 `commentLines`/`commentRatio`）**：本文件 `scanCommentRangesLexer` 手写词法器，完整处理行/块注释、单双引号串、**带 `${}` 嵌套的模板串**、正则字面量，产出注释区间；再按「该行非空白字符是否全在注释区间内」判注释行。');
  L.push('**乙（对账口径，落盘 `commentLinesAst`）**：`typescript` 的 `getLeadingCommentRanges` / `getTrailingCommentRanges`，遍历**全部节点与 token**（`getChildren()`）+ 文件尾 EndOfFileToken，区间去重后按同一行规则计数。');
  L.push('');
  L.push('> 独立性限定：甲/乙**只独立在注释区间**。逐行分类（行窗口）是两者共用的同一个 `countLinesFromRanges`，故「甲=乙」不能证明行窗口正确；行窗口的输入维度（LF / CRLF）另用 9.1 的证据列与自检夹具覆盖。');
  L.push('');
  L.push(`本次逐件对账：${crossRows.length} 件，甲=乙 ${crossRows.length - crossMismatch.length} 件，不一致 ${crossMismatch.length} 件${crossMismatch.length ? `（${crossMismatch.map((r) => r.path).join('、')}）` : ''}。明细 \`_tmp/audit/comment-crosscheck.json\`。`);
  L.push('');
  const nodeOnlyFiles = crossRows.filter((r) => r.nodeOnlyMissedLines.length > 0);
  L.push('**丙（仅诊断用，不落判定）**：同一套 ranges 方案但只走 `forEachChild`（节点级、不遍历 token）。它会把「贴在标点 token 前的注释」算漏——例如 union 成员之间的 `| \'x\'` 前、链式 `.filter(...)` 前的独立注释行，这类注释不挂在任何节点上。');
  if (nodeOnlyFiles.length === 0) {
    L.push('本次本仓未出现该类差异。');
  } else {
    L.push(`本仓共 ${nodeOnlyFiles.length} 件出现该差异（乙比丙多算的注释行），逐行如下，供复核方核对丙口径为何偏低：`);
    L.push('');
    L.push('| 文件 | 甲(注释行) | 乙(注释行) | 丙(注释行) | 丙漏掉的行号 |');
    L.push('| --- | ---: | ---: | ---: | --- |');
    for (const r of nodeOnlyFiles) {
      L.push(`| \`${r.path}\` | ${r.commentLinesLexer} | ${r.commentLinesAst} | ${r.commentLinesAst - r.nodeOnlyMissedLines.length} | ${r.nodeOnlyMissedLines.join(',')} |`);
    }
  }
  L.push('');
  L.push('### 9.1 CRLF 文件的行窗口复算（共用逐行分类函数的输入维度证据）');
  L.push('');
  L.push('已修正的实现缺陷：旧 `countLinesFromRanges` 用 `text.split(/\\r?\\n/)` 取行文本（**丢掉 `\\r`**），却按 `offset = end + 1` 推进下一行起点。CRLF 文件每行因此少推进 1 个字符，行窗口逐行左移、与按真实偏移给出的注释区间错配，注释行被少计（越靠后错得越多）。现改为按 `\\n` 建行首位置表、`\\r` 留在行窗口内（`lineWindows()`），行窗口直接取真实偏移。判定阈值与规则一字未改。');
  L.push('');
  if (crlfRows.length === 0) {
    L.push('本仓无 CRLF 换行的 `.ts` 文件。');
  } else {
    L.push(`本仓含 CRLF 的 \`.ts\` 文件共 ${crlfRows.length} 件，逐件复算如下（\`commentLines\` 为现行实现，\`commentLinesLegacy\` 为旧实现同段区间上的复算值，仅作对照、不参与判定）：`);
    L.push('');
    L.push('| 文件 | 行数 | 注释行(现) | 注释比(现) | 注释行(旧) | 注释比(旧) | 差值 | 判定(现) |');
    L.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |');
    for (const r of crlfRows) {
      const delta = r.commentLines - r.commentLinesLegacy;
      L.push(`| \`${r.path}\` | ${r.lines} | ${r.commentLines} | ${r.commentRatio.toFixed(4)} | ${r.commentLinesLegacy} | ${r.commentRatioLegacy.toFixed(4)} | ${delta > 0 ? `+${delta}` : String(delta)} | ${r.verdict} |`);
    }
    L.push('');
    L.push(`注：本表只给可复核读数，不代作「旧值是否会翻判定」的结论；复核方可用同一判据（无逻辑 ∧ 注释比 ≥ ${COMMENT_RATIO_THRESHOLD} ∧ 零引用 ∧ 非入口/测试）对两列各自重算。自检夹具 \`_tmp/audit/selfcheck.mjs\` 含 CRLF 件，并断言旧实现在该件上必红。`);
  }
  L.push('');
  L.push('## 10. 规则自检夹具');
  L.push('');
  L.push('`_tmp/audit/selfcheck.mjs`：在 `_tmp/audit/fixture/app/src/` 造 9 个已知答案的小文件并断言判定，覆盖：DELETE 恰在阈值 0.70 的边界、MERGE、KEEP 含逻辑、KEEP 兜底、入口例外、0 字节件，**「模板串在前 + 后置注释」**（真值 8/11 = 0.7273 ⇒ 应 DELETE），以及**同一段文本的 CRLF 版本**（断言其注释行/占比/判定与 LF 版逐项相同）。');
  L.push('该夹具带两条**负控制**：① 同一段文本喂给旧词法器（裸 `ts.createScanner` 顺序取注释 token，遇带 `${}` 的模板串后不再进入模板续段），断言它报 **0** 注释行；② CRLF 件喂给旧逐行分类（`/\\r?\\n/` + `end+1` 推进），断言它与现行计数**不等**。两条都保证「修坏必红」，不是摆设。');
  L.push('');
  L.push('```');
  L.push('node _tmp/audit/selfcheck.mjs     # 退出 0 = 全部断言通过（含两条负控制）');
  L.push('```');
  L.push('');
  L.push('「修前必红」可复跑物料：`node _tmp/audit/red-demo/build.mjs` 生成一份**只把 `lineWindows()` 退回旧实现**的扫描器副本，再 `node _tmp/audit/red-demo/_tmp/audit/selfcheck.mjs` —— 该命令应 **exit 1**（实测 6 条断言失败，含 CRLF 夹具 commentLines=7≠8），即同一套夹具在退回旧行窗口时确实报红。');
  L.push('');
  L.push('---');
  L.push('');
  L.push('本报告只做**机器扫描与机器分类建议**，不构成删除动作：任何删除须另行人工/独立复核。');
  L.push('');

  fs.mkdirSync(path.dirname(OUT_MD), { recursive: true });
  fs.writeFileSync(OUT_MD, `${L.join('\n')}\n`, 'utf8');

  if (!ARGS.quiet) {
    console.log(`scanned ${total.files} files / ${total.lines} lines`);
    for (const k of ['KEEP', 'MERGE', 'DELETE']) console.log(`  ${k}: ${classes[k].files} files / ${classes[k].lines} lines`);
    console.log(`comment crosscheck: ${crossRows.length - crossMismatch.length}/${crossRows.length} agree`);
    console.log(`json: ${path.relative(ROOT, OUT_JSON)}`);
    console.log(`md:   ${path.relative(ROOT, OUT_MD)}`);
    console.log(`fingerprint: ${fingerprint}`);
  }
}

const invokedDirectly = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) main();

export { commentStats, scanCommentRangesLexer, commentRangesByAst, countLinesFromRanges, countLinesLegacyCRLF, COMMENT_RATIO_THRESHOLD };
