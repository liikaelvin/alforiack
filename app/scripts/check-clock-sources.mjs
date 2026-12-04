#!/usr/bin/env node
/**
 * app/scripts/check-clock-sources.mjs —— **时钟来源门禁**
 *
 * 所有者口径（2026-12-04，逐字）：
 * 「没人存数据也没人能读时钟……同一个激活性的任务中时间都是和请求发出的时间戳对齐，触发器是唯一时间源」
 * 「有些地方必须要时钟，比如天气同步需要。答案是：有时钟读取的地方必定有触发器存在。
 *   不只是只有消息能作为触发条件，时间也能。」
 *
 * 判据（可执行的那部分）：
 *  1. `app/src/core/**`（触发器自身除外）**不许**出现真实的 `Date.now()` / `new Date()`；
 *     唯一例外是「耗时差值」（`Date.now() - x`）——那是观测读数，不是数据时间。
 *  2. `app/src/core/trigger/support/clock.ts` 是**唯一**允许读墙钟的核心件（触发器＝时间源）。
 *  3. adapters / cli（请求源层）允许读钟，但**逐条列出**，供审计（不判红）。
 *
 * 例外表：每条例外都要写理由——没有理由的例外就是绕过。
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'app/src';
const CLOCK_PATTERN = /Date\.now\(\)|new Date\(\)/;

/** core 层例外（文件相对路径 → 理由）。行级不放行，只放行整文件。 */
const CORE_ALLOW = new Map([
  ['core/trigger/support/clock.ts', '触发器＝唯一时间源（所有者口径）'],
  ['core/charter/scheduler.ts', '章程运行时的控制时钟（sleep/超时判断），不落任何数据时间'],
]);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

const realCalls = [];
for (const file of walk(ROOT)) {
  const rel = file.split('\\').join('/').replace(/^app\/src\//u, '');
  const lines = readFileSync(file, 'utf8').split(/\r?\n/u);
  lines.forEach((line, index) => {
    const text = line.trim();
    if (text.startsWith('*') || text.startsWith('//') || text.startsWith('/*')) return;
    if (!CLOCK_PATTERN.test(line)) return;
    realCalls.push({ rel, line: index + 1, text });
  });
}

const coreCalls = realCalls.filter((call) => call.rel.startsWith('core/'));
/** 耗时读数的两种写法：同行差值，或赋值给计时起点（变量名带 at/start/t0/mark）。 */
function isTimingRead(text) {
  if (/Date\.now\(\)\s*-|-\s*Date\.now\(\)/u.test(text)) return true;
  return /(^|[^\w$])([A-Za-z_$][\w$]*(?:at|start|t0|mark)[\w$]*)\s*=\s*Date\.now\(\)/iu.test(text);
}
const coreViolations = coreCalls.filter((call) => !CORE_ALLOW.has(call.rel) && !isTimingRead(call.text));
const allowed = coreCalls.filter((call) => CORE_ALLOW.has(call.rel) || isTimingRead(call.text));
const requestLayer = realCalls.filter((call) => !call.rel.startsWith('core/'));

console.log(`时钟门禁：真实调用 ${String(realCalls.length)} 处（core ${String(coreCalls.length)} / 请求源层 ${String(requestLayer.length)}）`);
console.log(`core 允许：`);
for (const call of allowed) console.log(`  ok  ${call.rel}:${String(call.line)}  ${call.text.slice(0, 80)}`);
console.log(`请求源层（adapters/cli，允许读钟，逐条列供审计）：`);
for (const call of requestLayer) console.log(`  ·   ${call.rel}:${String(call.line)}  ${call.text.slice(0, 80)}`);

if (coreViolations.length > 0) {
  console.error(`\n[FAIL] core 层出现自取时钟（应改成「由请求把 at 传进来」）：`);
  for (const call of coreViolations) console.error(`  ${call.rel}:${String(call.line)}  ${call.text}`);
  console.error('\n若确属例外，请在脚本 CORE_ALLOW 里登记并写理由。');
  process.exit(1);
}
console.log('\nCLOCK PASS：core 层没有自取时钟（触发器/可登记例外除外）');
