#!/usr/bin/env node
/**
 * app/verify/check-runtime.mjs
 * 独立运行时验收（verifier 自写）—— 单进程、不 spawn、不用测试运行器（R-005）。
 *
 * 判定对象（编译产物层，`app/dist/`）：
 *  A3-runtime  `app/dist/ports/*.js` 运行期自有导出 = 0（纯接口 ⇒ 编译后没有可求值语句）
 *  A1-runtime  加载 `app/dist/core/index.js` 时新载入的模块**全部**落在 `dist/core` 与
 *              `dist/types` 内，且没有一个来自 `node_modules` 或旧宿主 `harness/`
 *
 * 退出码：0 = 全部 PASS；1 = 有 FAIL。
 */

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);

const fails = [];
function report(id, ok, detail) {
  if (!ok) fails.push(id);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`);
}

// ---- A3-runtime：端口产物必须没有运行期导出 ----

const PORT_OUT = ['ports/index.js', 'ports/clock.js', 'ports/store.js', 'ports/llm.js', 'ports/scheduler.js'];
let portRuntimeExports = 0;
const detail = [];
for (const rel of PORT_OUT) {
  const abs = join(APP, 'dist', rel);
  const mod = require(abs);
  const own = Object.keys(mod).filter((k) => k !== '__esModule');
  portRuntimeExports += own.length;
  detail.push(`${rel}: ${own.length === 0 ? '0' : own.join(',')}`);
}
console.log('[A3-runtime] 各端口产物自有运行期导出 → ' + detail.join(' | '));
report('A3-runtime', portRuntimeExports === 0,
  `app/dist/ports 下 ${PORT_OUT.length} 个产物的运行期导出合计 ${portRuntimeExports} 个`);

// ---- A1-runtime：核心入口的加载图 ----

const before = new Set(Object.keys(require.cache));
const core = require(join(APP, 'dist', 'core', 'index.js'));
const loaded = Object.keys(require.cache).filter((k) => !before.has(k));

const outside = loaded.filter((k) => {
  const r = relative(join(APP, 'dist'), k);
  return !(r.startsWith('core') || r.startsWith('types'));
});
const forbidden = loaded.filter((k) => /node_modules/i.test(k) || /[\\/]harness[\\/]/i.test(k));

console.log('[A1-runtime] 加载 core 入口新载入模块数 = ' + loaded.length);
for (const k of loaded) console.log('[A1-runtime]   + ' + relative(APP, k));
console.log('[A1-runtime] core 入口运行期导出 = ' + Object.keys(core).join(','));
report('A1-runtime', outside.length === 0 && forbidden.length === 0,
  `新载入模块 ${loaded.length} 个，其中落在 core/types 之外的 ${outside.length} 个，来自 node_modules / harness 的 ${forbidden.length} 个`);

// ---- 核心产物的可运行性（供后续判定引用）----

const { DeltaT } = require(join(APP, 'dist', 'core', 'time.js'));
report('C1-runtime', typeof DeltaT === 'function' && typeof DeltaT.between === 'function',
  `dist/core/time.js 的 DeltaT = ${typeof DeltaT}，DeltaT.between = ${typeof DeltaT.between}`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(',')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
