#!/usr/bin/env node
/**
 * probe-log-block.mjs —— 只读复现「产品说话路径实际拿到的对话日志块」。
 *
 * 用法：
 *   ./product/desktop/runtime/node.exe docs/prompt-audit/tools/probe-log-block.mjs <runtimeDir> [nowSeconds]
 *
 * 它调用的是产品自己的 `adapters/ui-api.ts:buildPromptLogBlock`（编译产物 app/dist），
 * 不是 preview 脚本那套预览读取。⇒ 能直接看出「话题库 v8 的 blocks 有没有进提示词」。
 */
import { buildPromptLogBlock } from '../../../app/dist/adapters/ui-api.js';
import { statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: probe-log-block.mjs <runtimeDir> [nowSeconds]');
  process.exit(2);
}
const now = Number(process.argv[3] ?? '1796309874');
const chat = join(dir, 'chat-log.json');
const topic = join(dir, 'topic-store.json');
for (const file of [chat, topic]) {
  try {
    console.log(`[exists] ${file} ${String(statSync(file).size)} bytes`);
  } catch {
    console.log(`[missing] ${file}`);
  }
}
const block = buildPromptLogBlock({ nowSeconds: now, chatFile: chat, topicStoreFile: topic });
console.log('===== buildPromptLogBlock =====');
console.log(block === null ? 'null（整块不出现）' : block);
