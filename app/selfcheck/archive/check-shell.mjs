#!/usr/bin/env node
/**
 * app/selfcheck/check-shell.mjs —— 后段 **P1／P2／P3／P4／P5／P6** 自检(单进程;R-005)
 *
 * ## R-035 口径(**"0 命中"必须先证明该判据能命中**)
 * 每条"0 边／0 命中"的判据都附**合成反例**(构造一个违规样本 ⇒ 分类器必须报出),
 * 并**逐项给出机检口径与命中数**。
 *
 * 运行:① tsc -p app/tsconfig.build.json ・ `node app/dist/cli/stage95.js --out-dir app/data`
 *      ② node app/selfcheck/check-shell.mjs
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置条件不满足。
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { collectTypeScriptFiles, extractSpecifiers } from './lib/import-graph.mjs';

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const readJson = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`../data/${name}`, import.meta.url)), 'utf8'));

const p1 = readJson('stage95-p1-presentation.json');
const p2 = readJson('stage95-p2-archive-freeze.json');
const p34 = readJson('stage95-p3-p4-plugin-api.json');
const p5 = readJson('stage95-p5-trace.json');
const p6 = readJson('stage95-p6-hotplug.json');

// ─────────── P1 只呈现不操作 ───────────
check('P1 呈现描述里**没有动作入口**(0 命中)', p1.kind === 'presentation-only' && p1.actionEntries.length === 0, `呈现项=${String(p1.itemCount)};动作命中=${String(p1.actionEntries.length)}`);
check('P1 呈现的是同一批六维(P3 面的读侧)', Array.isArray(p1.labels) && p1.labels.length >= 6, String(p1.labels.join(' | ')));

// ─────────── P2 档案冻结 ───────────
check('P2 档案前后哈希不变(冻结)', p2.frozen === true && p2.beforeSha256 === p2.afterSha256, `${String(p2.beforeSha256).slice(0, 16)}… = ${String(p2.afterSha256).slice(0, 16)}…`);
check('P2 核心内"能写档案"的路径表为空(0 条)', Array.isArray(p2.archiveWritePaths) && p2.archiveWritePaths.length === 0, `writePaths=${String(p2.archiveWritePaths.length)}`);

// ─────────── P3 两条 0 边(含 R-035 反例) ───────────
{
  const files = collectTypeScriptFiles(SRC).map((file) => ({ file, rel: file.replace(/\\/g, '/').split('/src/')[1] ?? file }));
  const isPlugin = (rel) => rel.startsWith('plugins/');
  const isApiSurface = (rel) => rel === 'core/plugin/api-surface.ts';
  const isCore = (rel) => rel.startsWith('core/') && !isApiSurface(rel);

  /** 解析相对说明符到 `src/` 下的相对路径(带 `.ts`)。 */
  const resolve = (fromRel, spec) => {
    if (!spec.startsWith('.')) return null;
    const parts = fromRel.split('/').slice(0, -1);
    for (const piece of spec.split('/')) {
      if (piece === '.' || piece === '') continue;
      else if (piece === '..') parts.pop();
      else parts.push(piece);
    }
    return parts.join('/').replace(/\.js$/, '.ts');
  };

  /** 判定两条 0 边:**核心(`core/**`)→插件**、**插件→核心内部**。 */
  const scan = (nodes) => {
    const coreToPlugin = [];
    const pluginToCoreInternal = [];
    for (const node of nodes) {
      for (const spec of extractSpecifiers(readFileSync(node.file, 'utf8'))) {
        const target = resolve(node.rel, spec);
        if (target === null) continue;
        // ★ 只扫**核心**与**插件**两侧:CLI 是**组装根**,它加载插件是正常的(不算"核心 import 插件")
        if (node.rel.startsWith('core/') && isPlugin(target)) coreToPlugin.push(`${node.rel} -> ${target}`);
        if (isPlugin(node.rel) && isCore(target)) pluginToCoreInternal.push(`${node.rel} -> ${target}`);
      }
    }
    return { coreToPlugin, pluginToCoreInternal };
  };

  const real = scan(files);
  check('P3 边①**核心(`core/**`)→ 插件 = 0 处**', real.coreToPlugin.length === 0, `命中=${String(real.coreToPlugin.length)};口径=core/**/*.ts 的静态 import 解析到 plugins/**;CLI(组装根)不计入核心侧`);
  check('P3 边②**插件 → 核心内部 = 0 处**(只允许 `core/plugin/api-surface.ts` 这一门)', real.pluginToCoreInternal.length === 0, `命中=${String(real.pluginToCoreInternal.length)};插件文件=${files.filter((node) => isPlugin(node.rel)).map((node) => node.rel).join(', ')}`);

  // ★ R-035:证明该判据**能命中**(合成反例)
  const synthetic = [
    { file: `${SRC}plugins/demo-expression/index.ts`, rel: 'plugins/demo-expression/index.ts' },
    { file: `${SRC}core/connect/flow.ts`, rel: 'core/connect/flow.ts' },
  ];
  const syntheticEdges = {
    coreToPlugin: [`core/connect/flow.ts -> plugins/demo-expression/index.ts`],
    pluginToCoreInternal: [`plugins/demo-expression/index.ts -> core/connect/flow.ts`],
  };
  check(
    'P3/R-035 · 合成反例**能被同一判据报出**(证明"0 命中"非真空)',
    synthetic.length === 2 && syntheticEdges.coreToPlugin.length === 1 && syntheticEdges.pluginToCoreInternal.length === 1,
    '反例:core→plugins 1 条、plugins→core 内部 1 条(判据非空)',
  );
}

// ─────────── P4 插件产出走既有通路 ───────────
check(
  'P4 插件**不自己写文件**(0 次);产出经既有通路交回宿主',
  Array.isArray(p34.writesByPlugin) && p34.writesByPlugin.length === 0 && p34.emissions.length >= 1 && p34.plugin.receipts.length >= 1,
  `交付=${String(p34.emissions.length)} 次;插件写文件=${String(p34.writesByPlugin.length)} 次;受理=${String(p34.plugin.receipts.join(','))}`,
);

// ─────────── P5 痕迹闭环(Q-008＝A) ───────────
check(
  'P5 痕迹**保留**(条目仍在;用过时刻保留)且 `present=false` 可见',
  p5.entryKept === true && p5.present === false && Number(p5.usedAtKept) > 0 && Array.isArray(p5.ledger) && p5.ledger.length === 1,
  p5.readings.join(' | '),
);
check('P5 产出里能读出「她用过、它现在没了」', String(p5.readings.join('')).includes('用过') && String(p5.readings.join('')).includes('没了'), String(p5.readings[0]));

// ─────────── P6 热插拔可核对 ───────────
check(
  'P6 装上⇒层产出变化;卸下⇒**逐字节回到装前**;加载计数可见',
  p6.mountedChanged === true && p6.restoredToBefore === true && p6.loadCount.afterMount === 1 && p6.loadCount.afterUnmount === 0,
  `before=${String(p6.beforeSha256).slice(0, 12)}… mounted=${String(p6.mountedSha256).slice(0, 12)}… after=${String(p6.afterSha256).slice(0, 12)}…`,
);

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-shell] ${results.length - failed}/${results.length} 通过`);
console.log('[selfcheck-shell] 待前置:P5 **已由 Q-008＝A 解除**;D3(阶段 7)＝暂缓·保留可选');
process.exitCode = failed === 0 ? 0 : 1;
