#!/usr/bin/env node
/**
 * app/data/_restore-state-a.mjs —— **夹具复原（临时）**：把 `app/selfcheck/fixtures/state-a.json` 里
 * `ui-shell` 落下的那个 `world` 块摘掉，把夹具还原成"出厂夹具"（其余字节逐字不动）。
 *
 * 为什么：`ui-shell` 的 `statePath` 指向这份夹具 ⇒ 跑一次壳就会往里写 `world`。
 * 夹具是**只读资产**：跑完必须还原（本次改动**不改夹具内容**）。
 *
 * 用法：`<node> app/data/_restore-state-a.mjs [--check]`
 *   `--check`：只报"有没有 world 块"，不写盘。
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PATH = fileURLToPath(new URL('../selfcheck/fixtures/state-a.json', import.meta.url));
const ANCHOR = '\n  "world": ';
const text = readFileSync(PATH, 'utf8');
const rawIndex = text.lastIndexOf(ANCHOR);
if (rawIndex < 0) {
  console.log('[restore-state-a] 夹具里没有 world 块（无需还原）');
  process.exit(0);
}
// ⚠️ 别把上一个键的**分隔逗号**留下（那会写出非法 JSON）⇒ 连它一起摘。
const index = rawIndex > 0 && text[rawIndex - 1] === ',' ? rawIndex - 1 : rawIndex;
if (process.argv.includes('--check')) {
  console.log('[restore-state-a] 夹具里有 world 块（需要还原）');
  process.exit(1);
}
// 值跨度：从锚点之后扫到配对的 `}`（只认括号／字符串／转义）。
const open = index + ANCHOR.length;
let depth = 0;
let inString = false;
let escaped = false;
let end = -1;
for (let i = open; i < text.length; i += 1) {
  const char = text[i];
  if (inString) {
    if (escaped) escaped = false;
    else if (char === '\\') escaped = true;
    else if (char === '"') inString = false;
    continue;
  }
  if (char === '"') inString = true;
  else if (char === '{' || char === '[') depth += 1;
  else if (char === '}' || char === ']') {
    depth -= 1;
    if (depth === 0) {
      end = i + 1;
      break;
    }
  }
}
if (end < 0) {
  console.error('[restore-state-a] world 块没扫到结束位置 ⇒ 不写盘（避免写坏夹具）');
  process.exit(2);
}
const next = text.slice(0, index) + text.slice(end);
writeFileSync(PATH, next, 'utf8');
console.log(`[restore-state-a] 已还原：${String(text.length)} → ${String(next.length)} 字节`);
