#!/usr/bin/env node
/**
 * app/scripts/build-code-map.mjs —— 整个软件的可视化代码流程图生成器
 *
 * 产出（提交）：
 *   docs/code-map/index.html   离线可开（无 CDN、无外部请求）
 *   docs/code-map/graph.json   节点/边/层/文件/函数/CFG/运行读数
 *   docs/code-map/cfg/*.json   关键函数 CFG
 *   docs/code-map/README.md    读法/盲区
 *
 * 覆盖：app/src、app/scripts、product/desktop、product/ui、app/data、prompts；
 *       第三方与构建产物只画边界，不逐个展开。
 *
 * 不是“全函数 CFG 一张图”：总图是层/文件/入口/运行链；CFG 对关键函数下钻。
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, 'docs', 'code-map');
const CFG_DIR = path.join(OUT, 'cfg');
const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;

const toPosix = (value) => value.split(path.sep).join('/');
const relOf = (file) => toPosix(path.relative(ROOT, file));
const sha = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const readText = (file) => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
const safeId = (value) => value.replace(/[^A-Za-z0-9._-]+/gu, '_').slice(0, 120);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(CFG_DIR, { recursive: true });

const nodes = [];
const edges = [];
const edgeKeys = new Set();
const files = [];
const functions = [];
const callSites = [];
const layers = new Map();
const nodeIds = new Set();

function addNode(node) {
  if (nodeIds.has(node.id)) return node;
  nodeIds.add(node.id);
  nodes.push(node);
  return node;
}
function addEdge(from, to, kind, label) {
  if (!nodeIds.has(from) || !nodeIds.has(to) || from === to) return;
  const key = `${from}|${to}|${kind}|${label ?? ''}`;
  if (edgeKeys.has(key)) return;
  edgeKeys.add(key);
  edges.push({ from, to, kind, ...(label === undefined ? {} : { label }) });
}
function layerOf(srcRel) {
  if (srcRel.startsWith('app/src/core/')) return 'core';
  if (srcRel.startsWith('app/src/adapters/')) return 'adapters';
  if (srcRel.startsWith('app/src/cli/')) return 'cli';
  if (srcRel.startsWith('app/src/ports/') || srcRel.startsWith('app/src/types/')) return 'types';
  if (srcRel.startsWith('app/src/')) return 'src-other';
  if (srcRel.startsWith('app/scripts/')) return 'scripts';
  if (srcRel.startsWith('product/desktop/')) return 'desktop';
  if (srcRel.startsWith('product/ui/')) return 'ui';
  if (srcRel.startsWith('app/data/')) return 'data';
  if (srcRel.startsWith('prompts/')) return 'prompts';
  return 'other';
}
const LAYER_LABELS = {
  core: 'core（纯业务/链）',
  adapters: 'adapters（接线/IO）',
  cli: 'cli（服务入口）',
  types: 'ports/types（契约）',
  'src-other': 'app/src 其它',
  scripts: 'scripts（门禁/工具）',
  desktop: 'desktop（启动器）',
  ui: 'ui（页面）',
  data: 'data（数据件）',
  prompts: 'prompts（提示词）',
  routes: 'HTTP 路由',
  signals: '信号/链',
  charters: '章程',
  external: '外部边界',
  build: '构建产物',
  archive: 'live 档案',
};
function ensureLayer(name) {
  if (!layers.has(name)) layers.set(name, { name, label: LAYER_LABELS[name] ?? name, count: 0 });
  const layer = layers.get(name);
  return layer;
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const ROOTS = [
  { root: 'app/src', parse: true },
  { root: 'app/scripts', parse: true },
  { root: 'product/desktop', parse: true },
  { root: 'product/ui', parse: true },
  { root: 'app/data', parse: false },
  { root: 'prompts', parse: false },
];

const fileInfo = new Map();
const functionsByName = new Map();

function parseFile(srcRel, full) {
  const text = readText(full);
  const ext = path.extname(full);
  const kind = ext === '.ts' || ext === '.mts' ? 'ts' : ext === '.mjs' || ext === '.js' ? 'js' : ext === '.html' ? 'html' : 'asset';
  const sourceFile = kind === 'ts' || kind === 'js'
    ? ts.createSourceFile(full, text, ts.ScriptTarget.Latest, true, kind === 'ts' ? ts.ScriptKind.TS : ts.ScriptKind.JS)
    : null;
  const file = {
    id: `file:${srcRel}`,
    label: path.basename(srcRel),
    layer: layerOf(srcRel),
    path: srcRel,
    kind,
    lines: text.split('\n').length,
    chars: text.length,
    hash: sha(text),
    imports: [],
    exports: [],
    functions: [],
  };
  fileInfo.set(srcRel, file);
  const layer = ensureLayer(file.layer);
  layer.count += 1;
  addNode({ id: file.id, label: file.label, kind: 'file', layer: file.layer, path: srcRel, lines: file.lines, hash: file.hash });
  files.push(file);
  if (sourceFile === null) {
    // HTML/资源：只做文件级引用（相对路径/链接）。
    for (const match of text.matchAll(/(?:src|href)="([^"]+)"/gu)) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(srcRel), match[1]));
      const targetRel = TO_REL(target);
      const targetFile = fileInfo.get(targetRel);
      if (targetFile !== undefined) addEdge(file.id, targetFile.id, 'reference', match[1]);
    }
    return file;
  }

  const addFn = (name, node, exported, container) => {
    if (typeof name !== 'string' || name.trim() === '') return;
    const id = `fn:${srcRel}#${container === undefined ? name : `${container}.${name}`}`;
    const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
    const fn = { id, name, label: container === undefined ? name : `${container}.${name}`, file: srcRel, line, exported, async: node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) === true, container: container ?? null };
    if (!functions.some((item) => item.id === id)) {
      functions.push(fn);
      file.functions.push(id);
      addNode({ id, label: fn.label, kind: 'function', layer: file.layer, path: srcRel, line, exported });
    }
    const list = functionsByName.get(name) ?? [];
    list.push(fn);
    functionsByName.set(name, list);
    return fn;
  };

  const visitTop = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      // 两遍解析：这里只记 spec，等所有文件节点建完再连边（否则指向后解析文件的边会被丢掉）。
      file.imports.push(node.moduleSpecifier.text);
      return;
    }
    if (ts.isExportDeclaration(node) || ts.isExportAssignment(node)) return;
    if (ts.isFunctionDeclaration(node) && node.name !== undefined) {
      const exported = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true;
      if (exported) file.exports.push(node.name.text);
      addFn(node.name.text, node, exported);
      return;
    }
    if (ts.isClassDeclaration(node)) {
      const className = node.name?.text ?? '(anonymous)';
      const exported = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true;
      if (exported) file.exports.push(className);
      for (const member of node.members) {
        if (ts.isMethodDeclaration(member) && member.name !== undefined && ts.isIdentifier(member.name)) {
          addFn(member.name.text, member, exported, className);
        }
      }
      return;
    }
    if (ts.isVariableStatement(node)) {
      const exported = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true;
      for (const declaration of node.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name) && declaration.initializer !== undefined) {
          if (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer)) {
            if (exported) file.exports.push(declaration.name.text);
            addFn(declaration.name.text, declaration.initializer, exported);
          }
        }
      }
    }
  };
  sourceFile.statements.forEach(visitTop);

  // 调用边：只认全局唯一函数名；多义不画假边。
  const visitCalls = (node, owner) => {
    if (ts.isCallExpression(node)) {
      let name = null;
      if (ts.isIdentifier(node.expression)) name = node.expression.text;
      else if (ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.name)) name = node.expression.name.text;
      if (name !== null) callSites.push({ owner, name });
    }
    ts.forEachChild(node, (child) => visitCalls(child, owner));
  };
  for (const fn of functions.filter((item) => item.file === srcRel)) {
    let node = null;
    const find = (n) => {
      if (node !== null) return;
      if ((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n))) {
        const line = sourceFile.getLineAndCharacterOfPosition(n.getStart(sourceFile)).line + 1;
        if (line === fn.line) node = n;
      }
      ts.forEachChild(n, find);
    };
    find(sourceFile);
    if (node !== null && node.body !== undefined) visitCalls(node.body, fn);
  }

  // 数据引用（字符串常量）：读/写不区分，交给文件详情看路径。
  for (const match of text.matchAll(/["'`]([^"'`\n]*(?:app\/runtime\/|app\/data\/|prompts\/)[^"'`\n]*)["'`]/gu)) {
    const raw = toPosix(match[1]);
    for (const prefix of ['app/runtime/', 'app/data/', 'prompts/']) {
      const index = raw.indexOf(prefix);
      if (index === -1) continue;
      const candidate = raw.slice(index).replace(/[#?].*$/u, '');
      if (fs.existsSync(path.join(ROOT, candidate)) && nodeIds.has(`data:${candidate}`)) {
        addEdge(file.id, `data:${candidate}`, 'data', candidate);
      }
      break;
    }
  }
  return file;
}

function TO_REL(target) {
  return toPosix(target);
}

// 数据/提示词先建节点，文件里的引用才能连上。
for (const root of ['app/data', 'prompts']) {
  for (const full of walk(path.join(ROOT, root))) {
    const srcRel = relOf(full);
    if (fs.statSync(full).isDirectory()) continue;
    const label = path.basename(srcRel);
    addNode({ id: `data:${srcRel}`, label, kind: 'data', layer: layerOf(srcRel), path: srcRel, lines: readText(full).split('\n').length });
    ensureLayer(layerOf(srcRel)).count += 1;
  }
}

const SOURCE_FILES = [];
for (const root of ROOTS) {
  if (!root.parse) continue;
  for (const full of walk(path.join(ROOT, root.root))) {
    const ext = path.extname(full).toLowerCase();
    if (!['.ts', '.mts', '.mjs', '.js', '.html'].includes(ext)) continue;
    SOURCE_FILES.push(full);
  }
}
for (const full of SOURCE_FILES) parseFile(relOf(full), full);

// 两遍解析第二遍：所有文件节点/函数表都已就绪，再连 import 与 call（避免指向后解析文件的边被丢）。
for (const file of fileInfo.values()) {
  const full = path.join(ROOT, file.path);
  for (const spec of file.imports) {
    if (spec.startsWith('.')) {
      const resolved = path.resolve(path.dirname(full), spec);
      const candidates = [resolved.replace(/\.js$/u, '.ts'), `${resolved}.ts`, `${resolved}.mjs`, `${resolved}.js`, path.join(resolved, 'index.ts')];
      const hit = candidates.find((candidate) => fs.existsSync(candidate));
      if (hit !== undefined) addEdge(file.id, `file:${relOf(hit)}`, 'import', spec);
    } else {
      const pkg = spec.startsWith('node:') ? spec : spec.split('/')[0];
      addNode({ id: `external:${pkg}`, label: pkg, kind: 'external', layer: 'external' });
      addEdge(file.id, `external:${pkg}`, 'import', spec);
    }
  }
}
for (const site of callSites) {
  const candidates = (functionsByName.get(site.name) ?? []).filter((fn) => fn.id !== site.owner.id);
  if (candidates.length === 1) addEdge(site.owner.id, candidates[0].id, 'call', site.name);
}

// 路由（静态：method/path 成对出现的字面量 ＋ 门禁探测表里的全部 'METHOD /path'）。
const routeNodes = [];
for (const file of ['app/src/adapters/ui-api.ts', 'app/src/adapters/ui-api-all.ts']) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) continue;
  const text = readText(full);
  const addRoute = (method, routePath) => {
    const id = `route:${method} ${routePath}`;
    if (nodeIds.has(id)) return;
    addNode({ id, label: `${method} ${routePath}`, kind: 'route', layer: 'routes', path: file });
    ensureLayer('routes').count += 1;
    addEdge(id, `file:${file}`, 'route', 'handler');
    routeNodes.push(id);
  };
  for (const match of text.matchAll(/method:\s*'(GET|POST|PUT|DELETE|PATCH)'[\s\S]{0,240}?path:\s*'([^']+)'/gu)) {
    addRoute(match[1], match[2]);
  }
  // 另一类装配写法：字符串里直接写 'GET /path'（ui-api-all 的 helper 路由）。
  for (const match of text.matchAll(/'(GET|POST|PUT|DELETE|PATCH) (\/[^']+)'/gu)) {
    addRoute(match[1], match[2]);
  }
}

// 门禁的探测计划里是完整的 'METHOD /path' 表（44 条）；用它补齐 helper 装配的路由。
const routePlanFile = path.join(ROOT, 'app/scripts/check-routes.mjs');
if (fs.existsSync(routePlanFile)) {
  const text = readText(routePlanFile);
  for (const match of text.matchAll(/'(GET|POST|PUT|DELETE|PATCH) (\/[^']+)'/gu)) {
    const id = `route:${match[1]} ${match[2]}`;
    if (nodeIds.has(id)) continue;
    addNode({ id, label: `${match[1]} ${match[2]}`, kind: 'route', layer: 'routes', path: 'app/scripts/check-routes.mjs' });
    ensureLayer('routes').count += 1;
    addEdge(id, 'file:app/src/adapters/ui-api.ts', 'route', 'handler');
    routeNodes.push(id);
  }
}

// 信号/章程节点。
const eventsFile = path.join(ROOT, 'app/src/core/events.ts');
if (fs.existsSync(eventsFile)) {
  const text = readText(eventsFile);
  const block = text.slice(text.indexOf('SIGNAL_IDS'), text.indexOf('] as const'));
  for (const match of block.matchAll(/'([a-z0-9.]+)'/gu)) {
    const id = `signal:${match[1]}`;
    addNode({ id, label: match[1], kind: 'signal', layer: 'signals', path: 'app/src/core/events.ts' });
    ensureLayer('signals').count += 1;
    addEdge('file:app/src/core/events.ts', id, 'declares');
  }
}
for (const full of walk(path.join(ROOT, 'app/src/core/charter'))) {
  if (!full.endsWith('.ts')) continue;
  const text = readText(full);
  for (const match of text.matchAll(/_CHARTER_ID\s*=\s*'([^']+)'/gu)) {
    const id = `charter:${match[1]}`;
    addNode({ id, label: match[1], kind: 'charter', layer: 'charters', path: relOf(full) });
    ensureLayer('charters').count += 1;
    addEdge(`file:${relOf(full)}`, id, 'declares');
  }
}

// 边界节点。
for (const [id, label] of [
  ['build:app-dist', 'app/dist（tsc 生成）'],
  ['build:product-dist', 'product/app/dist（成品）'],
  ['external:cloud-model', '云端模型'],
  ['external:dsh', 'DSH 宿主'],
  ['external:fs', '文件系统'],
  ['archive:live', 'live 档案 app/runtime'],
]) {
  addNode({ id, label, kind: 'boundary', layer: id.startsWith('build:') ? 'build' : id.startsWith('archive:') ? 'archive' : 'external' });
  ensureLayer(id.startsWith('build:') ? 'build' : id.startsWith('archive:') ? 'archive' : 'external').count += 1;
}
addEdge('build:app-dist', 'build:product-dist', 'build', 'build-product');
addEdge('file:product/desktop/launch.mjs', 'build:product-dist', 'spawns', 'serve.js');
addEdge('build:product-dist', 'archive:live', 'reads/writes', 'app/runtime');
addEdge('file:app/src/adapters/ui-api.ts', 'external:cloud-model', 'calls', 'model');
addEdge('file:app/src/adapters/ui-api.ts', 'external:dsh', 'host', 'DSH');

// 运行读数：从产品/沙盒日志里抓真实走过的文件。
const runtimeHits = new Map();
const LOG_CANDIDATES = [
  path.join(ROOT, '_tmp', 'rm-cut-serve.log'),
  path.join(ROOT, '_tmp', 'rm-b7-serve.log'),
  path.join(ROOT, '_tmp', 'product-clean-serve2.log'),
];
const logFile = LOG_CANDIDATES.find((candidate) => fs.existsSync(candidate)) ?? null;
if (logFile !== null) {
  const patterns = [
    [/\[charter-runtime\]/u, 'app/src/adapters/charter-runtime.ts'],
    [/\[memory-v2\]/u, 'app/src/adapters/ui-api.ts'],
    [/\[turn\.post\]/u, 'app/src/adapters/ui-api-wired-background.ts'],
    [/\[main\]/u, 'app/src/core/main.ts'],
    [/\[creed\.post\]/u, 'app/src/adapters/ui-api.ts'],
    [/memory-expectation/u, 'app/src/core/charter/memory-expectation.ts'],
    [/memory-belief/u, 'app/src/core/charter/memory-belief.ts'],
    [/memory-maintain/u, 'app/src/core/charter/memory-maintain.ts'],
    [/memory-tidy/u, 'app/src/core/charter/memory-tidy.ts'],
    [/memory-write/u, 'app/src/core/charter/memory-write.ts'],
  ];
  for (const line of readText(logFile).split('\n')) {
    for (const [pattern, file] of patterns) {
      if (pattern.test(line)) runtimeHits.set(file, (runtimeHits.get(file) ?? 0) + 1);
    }
  }
}
const runtime = [...runtimeHits.entries()]
  .map(([file, hits]) => ({ file: `file:${file}`, hits }))
  .filter((item) => nodeIds.has(item.file))
  .sort((a, b) => b.hits - a.hits);

// CFG：关键函数（statement-level 基本块；不追求全函数）。
function cfgFor(fn, preferredFile) {
  const full = path.join(ROOT, fn.file);
  if (!fs.existsSync(full)) return null;
  const text = readText(full);
  const sourceFile = ts.createSourceFile(full, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let target = null;
  const find = (node) => {
    if (target !== null) return;
    if ((ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node))) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
      if (line === fn.line) target = node;
    }
    ts.forEachChild(node, find);
  };
  find(sourceFile);
  if (target === null || target.body === undefined) return null;
  const cfgNodes = [];
  const cfgEdges = [];
  let seq = 0;
  const lineOf = (node) => sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
  const add = (label, line, kind) => {
    const node = { id: `n${seq += 1}`, label: String(label).slice(0, 90), line, kind };
    cfgNodes.push(node);
    return node;
  };
  const link = (from, to, label) => {
    if (from === null || to === null) return;
    cfgEdges.push({ from: from.id, to: to.id, ...(label === undefined ? {} : { label }) });
  };
  const emitSeq = (statements, from, edgeLabel) => {
    let current = from;
    let first = true;
    for (const statement of statements) {
      if (current === null) break;
      const next = emitStmt(statement, current, first ? edgeLabel : undefined);
      if (next !== null) { current = next; first = false; }
      else { current = null; }
      if (cfgNodes.length > 240) break;
    }
    return current;
  };
  const emitStmt = (statement, from, edgeLabel) => {
    const line = lineOf(statement);
    if (ts.isBlock(statement)) return emitSeq(statement.statements, from, edgeLabel);
    if (ts.isIfStatement(statement)) {
      const cond = add('if (…)', line, 'branch');
      link(from, cond, edgeLabel);
      const merge = add('merge', line, 'merge');
      const thenExit = emitStmt(statement.thenStatement, cond, 'true');
      if (thenExit !== null) link(thenExit, merge);
      if (statement.elseStatement !== undefined) {
        const elseExit = emitStmt(statement.elseStatement, cond, 'false');
        if (elseExit !== null) link(elseExit, merge);
      } else {
        link(cond, merge, 'false');
      }
      return merge;
    }
    if (ts.isForStatement(statement) || ts.isForOfStatement(statement) || ts.isForInStatement(statement) || ts.isWhileStatement(statement) || ts.isDoStatement(statement)) {
      const loop = add('loop', line, 'loop');
      link(from, loop, edgeLabel);
      const body = statement.statement;
      const exit = emitStmt(body, loop, 'body');
      if (exit !== null) link(exit, loop, 'back');
      const after = add('after loop', line, 'merge');
      link(loop, after, 'exit');
      return after;
    }
    if (ts.isTryStatement(statement)) {
      const tryNode = add('try', line, 'try');
      link(from, tryNode, edgeLabel);
      const tryExit = emitStmt(statement.tryBlock, tryNode);
      const after = add('after try', line, 'merge');
      if (tryExit !== null) link(tryExit, after);
      if (statement.catchClause !== undefined) {
        const catchNode = add('catch', lineOf(statement.catchClause), 'catch');
        link(tryNode, catchNode, 'throw');
        const catchExit = emitStmt(statement.catchClause.block, catchNode);
        if (catchExit !== null) link(catchExit, after);
      }
      return after;
    }
    if (ts.isReturnStatement(statement) || ts.isThrowStatement(statement)) {
      const terminal = add(ts.isReturnStatement(statement) ? 'return' : 'throw', line, 'terminal');
      link(from, terminal, edgeLabel);
      return null;
    }
    if (ts.isSwitchStatement(statement)) {
      const node = add('switch', line, 'branch');
      link(from, node, edgeLabel);
      const after = add('after switch', line, 'merge');
      link(node, after, 'exit');
      return after;
    }
    const node = add(ts.SyntaxKind[statement.kind] ?? 'stmt', line, 'stmt');
    link(from, node, edgeLabel);
    return node;
  };
  const entry = add('entry', lineOf(target), 'entry');
  const exit = emitSeq(target.body.statements ?? [], entry);
  const end = add('exit', lineOf(target), 'exit');
  if (exit !== null) link(exit, end);
  return { function: fn.id, name: fn.name, file: fn.file, line: fn.line, nodes: cfgNodes, edges: cfgEdges };
}

const CFG_TARGETS = [
  ['runTurnRound', 'app/src/adapters/ui-api.ts'],
  ['postTurnWork', 'app/src/adapters/ui-api.ts'],
  ['start', 'app/src/adapters/charter-runtime.ts'],
  ['pump', 'app/src/adapters/charter-runtime.ts'],
  ['judgeContinuationSegment', 'app/src/adapters/expectation-continuation-wire.ts'],
  ['runBeliefRound', 'app/src/adapters/belief-wire.ts'],
  ['mergePreviousPeriods', 'app/src/adapters/merge-wire.ts'],
  ['packIntoChain', 'app/src/core/memory/pack.ts'],
];
const cfgs = [];
function findNamedFunction(file, name) {
  const full = path.join(ROOT, file);
  if (!fs.existsSync(full)) return null;
  const text = readText(full);
  const sourceFile = ts.createSourceFile(full, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let found = null;
  const visit = (node) => {
    if (found !== null) return;
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) {
      found = { id: `fn:${file}#${name}`, name, file, line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1 };
      return;
    }
    if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name) {
      found = { id: `fn:${file}#${name}`, name, file, line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1 };
      return;
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name && node.initializer !== undefined) {
      found = { id: `fn:${file}#${name}`, name, file, line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1 };
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}
for (const [name, preferred] of CFG_TARGETS) {
  const candidates = (functionsByName.get(name) ?? []).filter((fn) => fn.file === preferred);
  const fn = candidates[0] ?? (functionsByName.get(name) ?? [])[0] ?? findNamedFunction(preferred, name);
  if (fn === undefined || fn === null) continue;
  const cfg = cfgFor(fn, preferred);
  if (cfg === null) continue;
  cfgs.push(cfg);
  fs.writeFileSync(path.join(CFG_DIR, `${safeId(fn.id)}.json`), `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
}

// 层汇总。
const layerList = [...layers.values()]
  .map((layer) => ({ ...layer, files: files.filter((file) => file.layer === layer.name).map((file) => file.id) }))
  .sort((a, b) => b.count - a.count);

const graph = {
  generatedAt: new Date().toISOString(),
  root: ROOT,
  counts: {
    files: files.length,
    functions: functions.length,
    nodes: nodes.length,
    edges: edges.length,
    data: files.filter((file) => file.kind === 'data').length + [...layers.values()].filter((l) => l.name === 'data')[0]?.count ?? 0,
    cfgs: cfgs.length,
  },
  layers: layerList,
  files: files.map((file) => ({
    id: file.id, label: file.label, layer: file.layer, path: file.path, kind: file.kind, lines: file.lines,
    functions: file.functions, imports: file.imports, exports: file.exports,
  })),
  functions,
  edges,
  routes: routeNodes,
  runtime,
  runtimeLog: logFile === null ? null : relOf(logFile),
  cfgs,
};

const payload = JSON.stringify(graph).replace(/</gu, '\\u003c');
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>心云 · 整个软件代码流程图</title>
<style>
:root{--bg:#0b1020;--panel:#121a30;--line:#2a3557;--text:#dbe5ff;--muted:#8290b5;--accent:#6ea8ff;--hot:#ffb454;--ok:#52d68a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:13px/1.5 "Segoe UI",system-ui,sans-serif;height:100vh;display:flex;flex-direction:column}
header{padding:10px 14px;border-bottom:1px solid var(--line);display:flex;gap:12px;align-items:center;flex-wrap:wrap}
h1{font-size:15px;margin:0;font-weight:600}input{background:#0e1730;border:1px solid var(--line);color:var(--text);padding:6px 9px;border-radius:7px;min-width:240px}
button{background:#182442;border:1px solid var(--line);color:var(--text);padding:5px 9px;border-radius:7px;cursor:pointer}button:hover{border-color:var(--accent)}
#wrap{flex:1;display:flex;min-height:0}#side{width:250px;border-right:1px solid var(--line);overflow:auto;padding:8px}
#middle{flex:1;display:flex;flex-direction:column;min-width:0}#canvas{flex:1;width:100%;background:radial-gradient(circle at 30% 20%,#14203d,#0b1020 60%);display:block}
#detail{width:330px;border-left:1px solid var(--line);overflow:auto;padding:10px}
.layer{display:block;width:100%;text-align:left;margin:3px 0;padding:6px 8px;background:#111b33;border:1px solid #1f2b4c;border-radius:7px;color:var(--text);cursor:pointer}
.layer:hover{border-color:var(--accent)}.layer .n{color:var(--muted);float:right}.tag{display:inline-block;padding:1px 6px;border:1px solid var(--line);border-radius:999px;color:var(--muted);margin:2px 2px 0 0;font-size:11px}
#result{font-size:12px;color:var(--muted);margin:6px 0}.hit{padding:4px 6px;border-bottom:1px solid #1a2440;cursor:pointer}.hit:hover{color:var(--accent)}
#breadcrumb{font-size:12px;color:var(--muted);padding:6px 14px;border-bottom:1px solid var(--line)}
svg text{fill:var(--text);font-size:11px}svg .edge{stroke:#314a7a;stroke-width:1;fill:none}svg .edge.hot{stroke:var(--hot);stroke-width:2}svg .node rect{fill:#15213c;stroke:#2b3a61;rx:6}svg .node.hot rect{stroke:var(--hot);stroke-width:2}svg .node.file rect{fill:#111b33}svg .node.layer rect{fill:#172749;stroke:#3d5c98}
pre{white-space:pre-wrap;font-size:11px;color:#b8c6ea;background:#0e1730;padding:8px;border-radius:7px;border:1px solid var(--line);max-height:260px;overflow:auto}
a{color:var(--accent)}.muted{color:var(--muted)}.stat{display:inline-block;margin-right:12px;color:var(--muted)}.stat b{color:var(--text)}
#cfgList button{display:block;width:100%;text-align:left;margin:2px 0}
</style></head><body>
<header><h1>心云 · 整个软件代码流程图</h1><input id="search" placeholder="搜文件 / 函数 / 路由 / 信号 / 数据件…"/><button id="home">层总图</button><button id="toggleEdges">边：开</button><span id="stats" class="muted"></span></header>
<div id="breadcrumb">层总图 · 点层看文件，点文件看函数/import，点函数看 CFG；橙色＝真实一轮走过</div>
<div id="wrap"><aside id="side"><div class="muted">层（点击）</div><div id="layers"></div><div id="result"></div><div id="hits"></div><div class="muted" style="margin-top:12px">关键函数 CFG</div><div id="cfgList"></div></aside><main id="middle"><svg id="canvas" xmlns="http://www.w3.org/2000/svg"></svg></main><aside id="detail"><div class="muted">点一个节点看详情</div></aside></div>
<script>const DATA=${payload};
const $=(s)=>document.querySelector(s);const NS='http://www.w3.org/2000/svg';
const svg=$('#canvas'),detail=$('#detail'),side=$('#side');
const fnById=new Map(DATA.functions.map(f=>[f.id,f]));const fileById=new Map(DATA.files.map(f=>[f.id,f]));
const hot=new Set(DATA.runtime.map(r=>r.file));const edgesOn={v:true};
const stats=(s)=>{$('#stats').textContent=s;};
stats(\`文件 \${DATA.counts.files} · 函数 \${DATA.counts.functions} · 节点 \${DATA.counts.nodes} · 边 \${DATA.counts.edges} · CFG \${DATA.counts.cfgs}\`);
const esc=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function clear(){while(svg.firstChild)svg.removeChild(svg.firstChild);}
function edgeLine(x1,y1,x2,y2,hotEdge){const p=document.createElementNS(NS,'path');p.setAttribute('d',\`M\${x1},\${y1} C\${(x1+x2)/2},\${y1} \${(x1+x2)/2},\${y2} \${x2},\${y2}\`);p.setAttribute('class','edge'+(hotEdge?' hot':''));svg.appendChild(p);}
function nodeBox(x,y,w,h,label,cls,onclick,sub){const g=document.createElementNS(NS,'g');g.setAttribute('class','node '+cls);const r=document.createElementNS(NS,'rect');r.setAttribute('x',x);r.setAttribute('y',y);r.setAttribute('width',w);r.setAttribute('height',h);r.setAttribute('rx',7);g.appendChild(r);const t=document.createElementNS(NS,'text');t.setAttribute('x',x+8);t.setAttribute('y',y+16);t.textContent=label.slice(0,32);g.appendChild(t);if(sub){const u=document.createElementNS(NS,'text');u.setAttribute('x',x+8);u.setAttribute('y',y+32);u.setAttribute('fill','#8290b5');u.textContent=sub.slice(0,40);g.appendChild(u);}if(onclick)g.addEventListener('click',onclick);svg.appendChild(g);return g;}
function setView(w,h){svg.setAttribute('viewBox',\`0 0 \${w} \${h}\`);svg.style.width='100%';svg.style.height='100%';}
function layerEdges(){const agg=new Map();for(const f of DATA.files){const from=fileById.get(f.id);for(const to of f.imports?[]:[]){}}for(const e of DATA.edges){if(e.kind!=='import')continue;const a=DATA.files.find(x=>x.id===e.from),b=DATA.files.find(x=>x.id===e.to);if(!a||!b||a.layer===b.layer)continue;const k=a.layer+'|'+b.layer;agg.set(k,(agg.get(k)||0)+1);}return agg;}
function showLayers(){clear();$('#breadcrumb').textContent='层总图 · 点层看文件';const cols=4,w=1180;const layerNodes=DATA.layers.filter(l=>l.count>0);const cardW=260,cardH=74,gap=22;const rows=Math.ceil(layerNodes.length/cols);setView(cols*cardW+(cols-1)*gap+40,rows*cardH+(rows-1)*gap+40);
const pos=new Map();layerNodes.forEach((l,i)=>{const x=20+(i%cols)*(cardW+gap),y=20+Math.floor(i/cols)*(cardH+gap);pos.set(l.name,{x,y,w:cardW,h:cardH,cx:x+cardW/2,cy:y+cardH/2});nodeBox(x,y,cardW,cardH,l.label,'layer',()=>showLayer(l.name),l.count+' 件');});
const agg=layerEdges();for(const [k,n] of agg){const [a,b]=k.split('|');const p=pos.get(a),q=pos.get(b);if(p&&q)edgeLine(p.cx,p.cy,q.cx,q.cy,false);}detail.innerHTML='<b>层总图</b><p class="muted">按目录/职责分组；边是跨层 import 聚合。橙色是真实一轮涉及的文件（见右/侧）。</p><pre>'+esc(JSON.stringify(DATA.counts,null,2))+'</pre>';
}
function showLayer(name){clear();const layer=DATA.layers.find(l=>l.name===name);if(!layer)return;$('#breadcrumb').textContent='层：'+layer.label+' · 点文件看详情';const fs=DATA.files.filter(f=>f.layer===name);const show=fs.slice(0,160);const cols=6,cardW=180,cardH=54,gap=12;setView(cols*cardW+(cols-1)*gap+40,Math.ceil(show.length/cols)*(cardH+gap)+40);const pos=new Map();show.forEach((f,i)=>{const x=20+(i%cols)*(cardW+gap),y=20+Math.floor(i/cols)*(cardH+gap),cx=x+cardW/2,cy=y+cardH/2;pos.set(f.id,{cx,cy});nodeBox(x,y,cardW,cardH,f.label,'file'+(hot.has(f.id)?' hot':''),()=>showFile(f.id),f.lines+' 行');});for(const e of DATA.edges){if(e.kind==='import'&&pos.has(e.from)&&pos.has(e.to)){const a=pos.get(e.from),b=pos.get(e.to);edgeLine(a.cx,a.cy,b.cx,b.cy,false);}}
detail.innerHTML='<b>'+esc(layer.label)+'</b><p class="muted">'+fs.length+' 件'+(fs.length>show.length?'（只画前 160 件，用搜索找其余）':'')+'</p>';
}
function showFile(id){const f=fileById.get(id);if(!f)return;$('#breadcrumb').textContent='文件：'+f.path;const fns=(f.functions||[]).map(x=>fnById.get(x)).filter(Boolean);const imports=DATA.files.filter(x=>f.imports?.includes(x.path)).slice(0,30);detail.innerHTML='<b>'+esc(f.path)+'</b><div class="muted">'+f.layer+' · '+f.lines+' 行 · '+fns.length+' 个函数</div><p><span class="tag">exports '+esc((f.exports||[]).join(', ').slice(0,120))+'</span></p><h3 style="font-size:12px">函数（点看 CFG）</h3>'+fns.slice(0,80).map(x=>'<button style="display:block;width:100%;text-align:left;margin:2px 0" onclick="window.__showCfg(\\''+esc(x.id)+'\\')">'+esc(x.label)+' :'+x.line+'</button>').join('')+'<h3 style="font-size:12px">import</h3><div>'+esc((f.imports||[]).join('\\n')).slice(0,1600)+'</div>';window.__showCfg=(fid)=>{const fn=fnById.get(fid);const cfg=DATA.cfgs.find(c=>c.function===fid);if(cfg)showCfg(cfg);else detail.innerHTML='<b>'+esc(fn?.label||fid)+'</b><p class="muted">没有预生成 CFG（关键函数表见侧栏）。</p>';};
}
function showCfg(cfg){clear();$('#breadcrumb').textContent='CFG：'+cfg.file+' · '+cfg.name;$('#detail').innerHTML='<b>'+esc(cfg.name)+'</b><div class="muted">'+esc(cfg.file)+':'+cfg.line+' · '+cfg.nodes.length+' 节点/'+cfg.edges.length+' 边</div><p class="muted">statement-level 控制流；橙色边＝entry/then/loop/catch 等分支标签。运行路径高亮看总图。</p>';const cols=3,nodeW=260,nodeH=34,gapX=60,gapY=28;const pos=new Map();cfg.nodes.forEach((n,i)=>{const x=20+(i%cols)*(nodeW+gapX),y=20+Math.floor(i/cols)*(nodeH+gapY);pos.set(n.id,{x,y,cx:x+nodeW/2,cy:y+nodeH/2});nodeBox(x,y,nodeW,nodeH,'['+n.id+'] '+n.label,'stmt',null,'行 '+n.line);});setView(cols*nodeW+(cols-1)*gapX+40,Math.ceil(cfg.nodes.length/cols)*(nodeH+gapY)+40);for(const e of cfg.edges){const a=pos.get(e.from),b=pos.get(e.to);if(a&&b)edgeLine(a.cx,a.cy,b.cx,b.cy,e.label!==undefined);}
}
function search(q){const t=q.trim().toLowerCase();const hits=[];if(t===''){$('#hits').innerHTML='';$('#result').textContent='';return;}for(const f of DATA.files){if((f.path+' '+f.label).toLowerCase().includes(t))hits.push({type:'file',id:f.id,label:f.path});}for(const fn of DATA.functions){if((fn.label+' '+fn.file).toLowerCase().includes(t))hits.push({type:'fn',id:fn.id,label:fn.label+' — '+fn.file+':'+fn.line});}for(const r of DATA.routes||[]){if(r.toLowerCase().includes(t))hits.push({type:'route',id:r,label:r});}$('#result').textContent=hits.length+' 条';$('#hits').innerHTML=hits.slice(0,40).map(h=>'<div class="hit" data-type="'+h.type+'" data-id="'+esc(h.id)+'">'+esc(h.label)+'</div>').join('');for(const el of document.querySelectorAll('.hit'))el.onclick=()=>{const type=el.dataset.type,id=el.dataset.id;if(type==='file')showFile(id);else{const fn=fnById.get(id);if(fn)showFile('file:'+fn.file);}};
}
$('#search').addEventListener('input',(e)=>search(e.target.value));$('#home').onclick=showLayers;
$('#layers').innerHTML=DATA.layers.map(l=>'<button class="layer" data-layer="'+esc(l.name)+'">'+esc(l.label)+' <span class="n">'+l.count+'</span></button>').join('');for(const b of document.querySelectorAll('.layer'))b.onclick=()=>showLayer(b.dataset.layer);
$('#cfgList').innerHTML=DATA.cfgs.map((c,i)=>'<button data-cfg="'+i+'">'+esc(c.name)+' <span class="muted">'+esc(c.file.split('/').pop())+'</span></button>').join('');for(const b of document.querySelectorAll('#cfgList button'))b.onclick=()=>showCfg(DATA.cfgs[Number(b.dataset.cfg)]);
showLayers();
</script></body></html>`;
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');
fs.writeFileSync(path.join(OUT, 'graph.json'), `${JSON.stringify(graph, null, 2)}\n`, 'utf8');

const readme = `# 整个软件代码图（生成物）

由 \`node app/scripts/build-code-map.mjs\` 生成；不要手改本目录。

## 打开

双击 \`index.html\`（离线，无 CDN/网络请求）。

## 图怎么读

- **层总图**：core / adapters / cli / scripts / desktop / ui / data / prompts；跨层边是 import 聚合。
- **点层**：看该层文件（最多 160 个，其余用搜索）；点文件看函数、import、exports。
- **点函数**：看预生成的 statement-level CFG（关键函数：runTurnRound、postTurnWork、charter-runtime.start、judgeContinuationSegment、runBeliefRound、mergePreviousPeriods、packIntoChain）。
- **橙色**：真实一轮日志里走过的文件（当前使用 ${graph.runtimeLog ?? '（无日志）'}）。
- **搜索**：文件、函数、路由。

## 覆盖

app/src、app/scripts、product/desktop、product/ui、app/data、prompts；构建产物与第三方只画边界。

## 盲区（如实）

- 动态装配/字符串调用/插件加载：静态图只画能唯一解析的调用；未解析的不画假边。
- CFG 是 statement-level 基本块，不是编译器级优化 CFG；只对关键函数预生成。
- 运行高亮只按日志模式映射到文件，不到具体分支。
`;
fs.writeFileSync(path.join(OUT, 'README.md'), readme, 'utf8');

console.log(JSON.stringify({
  out: OUT,
  counts: graph.counts,
  layers: graph.layers.length,
  runtimeFiles: runtime.length,
  cfgs: cfgs.map((cfg) => `${cfg.name}@${cfg.file}:${cfg.line} (${cfg.nodes.length}/${cfg.edges.length})`),
}, null, 2));
