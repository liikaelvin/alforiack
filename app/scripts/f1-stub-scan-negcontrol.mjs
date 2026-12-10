#!/usr/bin/env node
/**
 * app/scripts/f1-stub-scan-negcontrol.mjs —— **F1 判据的负控制**：故意把桩塞进一个产品入口，扫描必须转红
 *
 * 为什么要有它：`app/scripts/f1-stub-scan.mjs` 的 ② 判「产品入口命中＝0」。若扫描器本身瞎了（正则坏、图算错、
 * 零入度集合取空），这条会**恒绿**。本脚本造两棵**假树**（都在 `_tmp/f1s/mut/**`，不碰真 `app/src`）：
 * - `clean/`：产品入口不引桩 ⇒ 扫描 **exit 0**（PD：不是恒红）；
 * - `mut/`：产品入口故意 `import` 桩定义件并调用它 ⇒ 扫描必须 **exit 1** 且 `productHitCount ≥ 1`。
 * 两条都成立才算负控制有效（脚本 exit 0）；否则 exit 1。
 *
 * 用法：`node app/scripts/f1-stub-scan-negcontrol.mjs`
 * 退出码：0 负控制有效 · 1 负控制无效或扫描行为不符。
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = normalize(join(HERE, '..', '..'));
const SCAN = join(HERE, 'f1-stub-scan.mjs');
const NODE = process.execPath;
const MUT = join(ROOT, '_tmp', 'f1s', 'mut');

/** 假桩定义件（形状与真件同：导出 `createStubModel`）。 */
const STUB_DEF_SRC = `/** 假桩定义件（负控制用） */
export function createStubModel() {
  return { async complete() { return '[STUB·非模型回答] fake'; } };
}
`;

/** 假「干净」产品入口（不引桩）。 */
const CLEAN_ENTRY = `import { util } from '../core/util.js';
process.stdout.write(String(util()));
`;

/** 假「被污染」产品入口（**故意引桩并调用** —— 扫描必须抓住它）。 */
const LEAKY_ENTRY = `import { createStubModel } from '../adapters/stub-model.js';
const stub = createStubModel();
process.stdout.write(String(stub));
`;

function build(treeName, entrySource) {
  const treeRoot = join(MUT, treeName);
  rmSync(treeRoot, { recursive: true, force: true });
  const put = (rel, text) => {
    const path = join(treeRoot, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text, 'utf8');
  };
  put(join('app', 'src', 'adapters', 'stub-model.ts'), STUB_DEF_SRC);
  put(join('app', 'src', 'core', 'util.ts'), `export function util() { return 'ok'; }\n`);
  put(join('app', 'src', 'cli', 'entry.ts'), entrySource);
  // 扫描器的判据③要求「脚本层有负控制命中」⇒ 把真的负控制脚本原样带进假树（逐字读，不另写一份）。
  put(join('app', 'scripts', 'f1-stub-negcontrol.mjs'), readFileSync(join(ROOT, 'app', 'scripts', 'f1-stub-negcontrol.mjs'), 'utf8'));
  return treeRoot;
}

function runScan(treeRoot) {
  try {
    const stdout = execFileSync(NODE, [SCAN, '--root', treeRoot, '--json'], { encoding: 'utf8', cwd: ROOT });
    return { status: 0, stdout };
  } catch (error) {
    return {
      status: typeof error.status === 'number' ? error.status : -1,
      stdout: `${error.stdout ?? ''}`,
    };
  }
}

const cleanTree = build('clean', CLEAN_ENTRY);
const mutTree = build('mut', LEAKY_ENTRY);
const cleanRun = runScan(cleanTree);
const mutRun = runScan(mutTree);

let cleanSummary = null;
let mutSummary = null;
try { cleanSummary = JSON.parse(cleanRun.stdout); } catch { /* 下面按失败处理 */ }
try { mutSummary = JSON.parse(mutRun.stdout); } catch { /* 下面按失败处理 */ }

const checks = [
  {
    id: 'NC-1',
    name: '干净假树（产品入口不引桩）⇒ 扫描 exit 0（不是恒红）',
    ok: cleanRun.status === 0 && cleanSummary?.productHitCount === 0,
    detail: `exit=${String(cleanRun.status)} productHitCount=${String(cleanSummary?.productHitCount)}`,
  },
  {
    id: 'NC-2',
    name: '被污染假树（产品入口引桩）⇒ 扫描 exit 1 且命中 ≥1（不是恒绿）',
    ok: mutRun.status === 1 && (mutSummary?.productHitCount ?? 0) >= 1,
    detail: `exit=${String(mutRun.status)} productHitCount=${String(mutSummary?.productHitCount)} hits=${JSON.stringify(mutSummary?.productHits ?? null)}`,
  },
  {
    id: 'NC-3',
    name: '污染点被点名到具体文件（cli/entry.ts）',
    ok: (mutSummary?.productHits ?? []).some((hit) => /cli[\\/]entry\.ts$/u.test(hit.file)),
    detail: JSON.stringify((mutSummary?.productHits ?? []).map((hit) => hit.file)),
  },
];

for (const check of checks) {
  process.stdout.write(`[f1-stub-scan-negcontrol] ${check.ok ? 'PASS' : 'FAIL'} ${check.id} ${check.name} —— ${check.detail}\n`);
}
process.exit(checks.every((check) => check.ok) ? 0 : 1);
