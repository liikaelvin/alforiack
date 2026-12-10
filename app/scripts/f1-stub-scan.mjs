#!/usr/bin/env node
/**
 * app/scripts/f1-stub-scan.mjs —— **F1 判据**：机器穷举零入度入口 ＋ 产品入口 `createStubModel` 命中＝0
 *
 * ## 规则出处
 * `team/dsh/RULES.md` 追加条：**凡「产品路径」类判据，必须机器穷举入口（零入度文件），不许人工列举。**
 * ⇒ 本脚本**不接任何手写入口清单**：入口集合由 `app/src/**&#47;*.ts` 的 import 图算出来。
 *
 * ## 判据（三条，缺一即红）
 * ① **入口清单＝零入度文件**：`app/src` 里没有任何仓内文件 import 它的 `.ts` 文件（脚本产出，按路径排序）。
 * ② **产品入口命中＝0**：产品入口（＝①**去掉桩定义件本身** `adapters/stub-model.ts`）里
 *    文本命中 `createStubModel` ＝ 0 **且** 到桩定义件的最短 import 链＝无。
 * ③ **负控制 ≥1（证明扫描不瞎）**：`app/scripts/**&#47;*.mjs` ＋ `app/selfcheck/**&#47;*.mjs` 里 `createStubModel` 命中 ≥1，
 *    且 `app/scripts/f1-stub-negcontrol.mjs` 必须在命中名单里；另加一条**盲测**：拿桩定义件本身喂同一个扫描函数，
 *    必须报命中（扫描器不是恒绿）。
 *
 * ## 口径说明（照实写，不藏）
 * - **桩定义件**（`adapters/stub-model.ts`）在去掉全部产品入口的引用后，自己也变成**零入度文件**（无人 import）。
 *   它**不是程序入口**（无 shebang、无顶层执行、从没被当程序启动），而是**负控制脚本要加载的那份桩实现**；
 *   ⇒ 本脚本把它从「产品入口」集合里**按常量路径排除**并单独列出（`stubDefinition` 字段），
 *   同时给出「若把它也算作入口」的另一读数（`ifStubDefinitionCountedAsEntry`），不隐瞒。
 * - 桩定义件在**全仓**层面仍有人用：`app/scripts/l4-turn.mjs`、`app/selfcheck/check-service-composition.mjs`、
 *   `app/scripts/f1-stub-negcontrol.mjs` 按 `dist/adapters/stub-model.js` 加载它（`stubDefinitionInDegreeFromScripts`）。
 *
 * 用法：
 *   node app/scripts/f1-stub-scan.mjs [--out <清单落点.json>] [--list] [--json] [--root <仓根>]
 * （`--root` 只给**负控制**用：指到一份故意被污染的假树，判据必须转红；见 `app/scripts/f1-stub-scan-negcontrol.mjs`。）
 * 退出码：0 全绿 · 1 有红（并把红逐条打出来）。
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, normalize, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const flagValue = (name) => {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
};

/** 仓根：省缺＝本脚本的 `../../`；`--root <dir>` 可指到别处（**负控制**用它跑一份故意被污染的树）。 */
const ROOT = flagValue('root') === undefined
  ? normalize(join(dirname(fileURLToPath(import.meta.url)), '..', '..'))
  : resolve(flagValue('root'));
const SRC = join(ROOT, 'app', 'src');
/** 桩定义件（**常量路径**：它就是桩本身，不是入口；见文件头「口径说明」）。 */
const STUB_DEF = 'adapters/stub-model.ts';
/** 负控制脚本（**唯一**允许出现桩的地方）。 */
const NEG_CONTROL = 'app/scripts/f1-stub-negcontrol.mjs';

/** 收某目录下的某后缀文件（递归）；目录不存在 ⇒ 空（`--root` 指的假树可以没有 selfcheck）。 */
function walk(dir, suffix, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, suffix, out);
    else if (path.endsWith(suffix)) out.push(normalize(path));
  }
  return out;
}

const srcFiles = walk(SRC, '.ts');const srcSet = new Set(srcFiles);
const rel = (path) => relative(SRC, path).split('\\').join('/');

const IMPORT_RE = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/gu;

/** 相对 import 说明符 → src 内的 `.ts` 文件（`.js` 后缀按 TS 的 NodeNext 约定换回 `.ts`）。 */
function resolveSpec(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const base = normalize(join(dirname(fromFile), spec));
  const candidate = base.endsWith('.js') ? `${base.slice(0, -3)}.ts` : `${base}.ts`;
  return srcSet.has(candidate) ? candidate : null;
}

const deps = new Map();
const indegree = new Map(srcFiles.map((file) => [file, 0]));
for (const file of srcFiles) {
  const text = readFileSync(file, 'utf8');
  const out = new Set();
  for (const match of text.matchAll(IMPORT_RE)) {
    const target = resolveSpec(file, match[1] ?? match[2]);
    if (target !== null) out.add(target);
  }
  deps.set(file, out);
  for (const target of out) indegree.set(target, (indegree.get(target) ?? 0) + 1);
}

/** 从某文件出发到桩定义件的最短链（无 ⇒ null）。 */
function stubChain(rootFile) {
  const stub = normalize(join(SRC, STUB_DEF));
  const prev = new Map([[rootFile, null]]);
  const queue = [rootFile];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const next of deps.get(current) ?? []) {
      if (!prev.has(next)) {
        prev.set(next, current);
        queue.push(next);
      }
    }
  }
  if (!prev.has(stub)) return null;
  const chain = [];
  for (let current = stub; current !== null; current = prev.get(current)) chain.unshift(rel(current));
  return chain;
}

/** 一个文件的读数：文本命中次数 ＋ 到桩定义件的最短链。 */
function scanEntry(file) {
  const text = readFileSync(file, 'utf8');
  const textHits = [...text.matchAll(/createStubModel/gu)].length;
  return { file, textHits, chain: stubChain(file) };
}

const roots = srcFiles.filter((file) => (indegree.get(file) ?? 0) === 0).map(rel).sort();
const entryFiles = roots.map((entry) => normalize(join(SRC, entry)));
const productEntries = roots.filter((entry) => entry !== STUB_DEF);
const stubDefinition = roots.includes(STUB_DEF) ? STUB_DEF : null;

const productReadings = productEntries.map((entry) => scanEntry(normalize(join(SRC, entry))));
const productHits = productReadings
  .filter((item) => item.textHits > 0 || item.chain !== null)
  .map((item) => ({ file: rel(join(SRC, item.file)), textHits: item.textHits, chain: item.chain }));

/** ② 的读数：产品入口里 `createStubModel` 命中（文本＋可达）总数。 */
const productHitCount = productHits.length;

/** 盲测（负控制之二）：把桩定义件本身喂同一个扫描函数，必须报命中。 */
const blindTest = stubDefinition === null
  ? { applicable: false, note: '桩定义件不是零入度文件（有产品入口仍 import 它）⇒ 盲测跳过' }
  : (() => {
      const reading = scanEntry(normalize(join(SRC, STUB_DEF)));
      return {
        applicable: true,
        textHits: reading.textHits,
        chain: reading.chain,
        triggers: reading.textHits >= 1 && reading.chain !== null,
      };
    })();

/** ③ 的读数：负控制/自检脚本里的命中（脚本产出，不手写）。 */
const scriptFiles = [...walk(join(ROOT, 'app', 'scripts'), '.mjs'), ...walk(join(ROOT, 'app', 'selfcheck'), '.mjs')];
const scriptHits = scriptFiles
  .map((file) => ({ file: relative(ROOT, file).split('\\').join('/'), hits: [...readFileSync(file, 'utf8').matchAll(/createStubModel/gu)].length }))
  .filter((item) => item.hits > 0);

/** 桩定义件在**全仓脚本**层面的入度（把 `dist/x.js` 映射回 `src/x.ts`）。 */
const stubDefinitionInDegreeFromScripts = scriptHits
  .filter((item) => /stub-model/u.test(readFileSync(join(ROOT, item.file), 'utf8')))
  .map((item) => item.file);

/** 若把桩定义件也算作入口的另一读数（不隐瞒）。 */
const ifStubDefinitionCountedAsEntry = stubDefinition === null ? 0 : 1;

const checks = [
  {
    id: '①',
    name: '入口清单由 import 图算得（零入度，不手写）',
    ok: roots.length > 0 && roots.every((entry) => typeof entry === 'string'),
    detail: `app/src 文件 ${String(srcFiles.length)} 个 ⇒ 零入度入口 ${String(roots.length)} 个（清单见 entries）`,
  },
  {
    id: '②',
    name: '产品入口 `createStubModel` 命中＝0',
    ok: productHitCount === 0,
    detail: `产品入口 ${String(productEntries.length)} 个；命中 ${String(productHitCount)} 个${productHitCount === 0 ? '' : `：${JSON.stringify(productHits)}`}`,
  },
  {
    id: '②b',
    name: '桩定义件不是产品入口（单独列出，不计入产品入口）',
    ok: stubDefinition !== null,
    detail: stubDefinition === null
      ? '桩定义件不是零入度文件（有产品入口仍 import 它）⇒ 说明桩仍进产品路径'
      : `${STUB_DEF}（零入度但不是程序入口；被负控制/自检脚本按 dist 路径加载：${stubDefinitionInDegreeFromScripts.join('、') || '（无）'}）`,
  },
  {
    id: '③',
    name: '负控制 ≥1（扫描不瞎）',
    ok: scriptHits.length >= 1 && scriptHits.some((item) => item.file === NEG_CONTROL),
    detail: `脚本里命中 ${String(scriptHits.length)} 处：${scriptHits.map((item) => `${item.file}(${String(item.hits)})`).join('、')}；负控制脚本在列=${String(scriptHits.some((item) => item.file === NEG_CONTROL))}`,
  },
  {
    id: '③b',
    name: '盲测：同一扫描函数对桩定义件必须报命中',
    ok: blindTest.applicable ? blindTest.triggers === true : true,
    detail: JSON.stringify(blindTest),
  },
];

const failed = checks.filter((check) => !check.ok);
const summary = {
  script: 'app/scripts/f1-stub-scan.mjs',
  scannedRoots: ['app/src/**/*.ts（import 图）', 'app/scripts/**/*.mjs', 'app/selfcheck/**/*.mjs（负控制扫描）'],
  srcFiles: srcFiles.length,
  entryCount: roots.length,
  productEntryCount: productEntries.length,
  productHitCount,
  productHits,
  stubDefinition,
  ifStubDefinitionCountedAsEntry,
  stubDefinitionInDegreeFromScripts,
  negativeControlHits: scriptHits,
  blindTest,
  entries: roots,
  checks,
  verdict: failed.length === 0 ? 'PASS' : 'FAIL',
};

if (argv.includes('--json')) process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
else {
  process.stdout.write(`[f1-stub-scan] 入口=${String(summary.entryCount)}（产品入口 ${String(summary.productEntryCount)}＋桩定义件 ${String(ifStubDefinitionCountedAsEntry)}）；产品入口命中=${String(productHitCount)}；负控制命中=${String(scriptHits.length)}；盲测=${String(blindTest.applicable ? blindTest.triggers : 'n/a')}\n`);
  for (const check of checks) process.stdout.write(`[f1-stub-scan] ${check.ok ? 'PASS' : 'FAIL'} ${check.id} ${check.name} —— ${check.detail}\n`);
  if (argv.includes('--list')) for (const entry of roots) process.stdout.write(`${entry}\n`);
}
const outPath = flagValue('out');
if (outPath !== undefined) {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  process.stdout.write(`[f1-stub-scan] 清单与读数已写：${outPath}\n`);
}
process.exit(failed.length === 0 ? 0 : 1);
