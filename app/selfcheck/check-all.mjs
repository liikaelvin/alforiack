#!/usr/bin/env node
/**
 * app/selfcheck/check-all.mjs —— **统一总闸**（`task-120`；单进程；R-005）
 *
 * ## 它做什么
 * 收集 `app/selfcheck/*.mjs`，**串行**跑**只读**的那些，汇总「通过／失败／跳过」并输出**一行机器可读汇总**。
 *
 * ## 清单口径（clean1 之后）
 * - 只收集 `app/selfcheck/*.mjs`（**不含子目录**）；`app/selfcheck/archive/` 里的一次性件原件
 *   （`check-partial-*`／`check-miss-*`／`check-batch-*`，100 件）由 `check-module-{memory,world,init,safety,diary}.mjs`
 *   归并件串行跑，本件只看到 5 个模块件。
 * ## 清单口径（clean2 之后，追加不改上条）
 * - `app/selfcheck/` 顶层 `*.mjs` 共 **45** 件（clean2 归档 45 件：10 个阶段件 ＋ 其余逐判归档者，
 *   含 clean1 之前的 `check-ts-refs.mjs` 等；原件正文一字未改，整件移入 `app/selfcheck/archive/`，
 *   该目录**不被递归收集**，故不入本闸）。归档台账＝`app/reports/clean-checks2.md`。
 * - 归档件若需回退：`git mv app/selfcheck/archive/<件> app/selfcheck/<件>`（归档件路径基比原位深一层，
 *   回退原位即恢复原有相对路径解析；留在 archive/ 内的件不参与本闸）。
 *
 * ## 只读口径（**跳过谁、为什么**）
 * - **跳过自身**（避免递归）；
 * - **跳过含 `child_process`／`spawn` 者**（多进程；R-005）；
 * - **跳过含写操作者**（`writeFileSync`／`writeRecordFile`／`mkdirSync`／`rmSync`／`unlinkSync`／`appendFileSync`／`copyFileSync`）
 *   ⇒ **总闸不改盘**（写者若需要，另行单跑）。
 *
 * ## 怎么"串行跑"而不起子进程
 * **同进程内动态 `import()`**：临时接管 `process.exit`（抛信号）与 `stdout/stderr`（丢弃），
 * 逐个跑完再恢复。**被跑脚本的 `process.exitCode` 与抛出都算数**；异常＝失败（记为 90/异常）。
 *
 * 用法：`node app/selfcheck/check-all.mjs [--filter <子串>]`
 * 退出码：0 全通过 · 1 有失败 · 2 前置不满足。
 */

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(import.meta.url);
const dir = fileURLToPath(new URL('.', import.meta.url));
const filterIndex = process.argv.indexOf('--filter');
const filter = filterIndex === -1 ? null : process.argv[filterIndex + 1];

class ExitSignal extends Error {
  constructor(code) {
    super(`exit(${String(code)})`);
    this.code = code;
  }
}

const candidates = readdirSync(dir)
  .filter((name) => name.endsWith('.mjs'))
  .sort();

let passed = 0;
let failed = 0;
const skipped = [];
const failures = [];

const originalExit = process.exit;
const originalOut = process.stdout.write.bind(process.stdout);
const originalErr = process.stderr.write.bind(process.stderr);

for (const name of candidates) {
  const path = join(dir, name);
  if (path === here) {
    skipped.push({ file: name, reason: '自身（避免递归）' });
    continue;
  }
  if (filter !== null && !name.includes(filter)) {
    skipped.push({ file: name, reason: `--filter=${filter} 不匹配` });
    continue;
  }
  const text = readFileSync(path, 'utf8');
  if (/child_process|spawnSync|spawn\(/u.test(text)) {
    skipped.push({ file: name, reason: '含 child_process／spawn（R-005 多进程）' });
    continue;
  }
  if (/writeFileSync|writeRecordFile|mkdirSync|rmSync|unlinkSync|appendFileSync|copyFileSync/u.test(text)) {
    skipped.push({ file: name, reason: '含写操作（总闸不改盘）' });
    continue;
  }

  process.exitCode = 0;
  process.exit = (code) => {
    throw new ExitSignal(typeof code === 'number' ? code : 0);
  };
  // 丢弃被跑脚本的输出（**总闸只留汇总**；避免会话被大输出撑爆）
  process.stdout.write = () => true;
  process.stderr.write = () => true;

  let code = 0;
  let error = '';
  try {
    await import(pathToFileURL(path).href);
    code = typeof process.exitCode === 'number' ? process.exitCode : 0;
  } catch (thrown) {
    if (thrown instanceof ExitSignal) code = thrown.code;
    else {
      code = 90;
      error = thrown instanceof Error ? thrown.message : String(thrown);
    }
  } finally {
    process.exit = originalExit;
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
    process.exitCode = 0;
  }

  if (code === 0) passed += 1;
  else {
    failed += 1;
    failures.push({ file: name, code, error: error.slice(0, 120) });
  }
}

const total = candidates.length;
const summary = {
  total,
  passed,
  failed,
  skipped: skipped.length,
  exit: failed === 0 ? 0 : 1,
  failures,
  skipList: skipped,
};
originalOut(`[check-all] ${JSON.stringify(summary)}\n`);
process.exitCode = failed === 0 ? 0 : 1;

void readFileSync;
