#!/usr/bin/env node
/**
 * app/scripts/f1-stub-negcontrol.mjs —— **F1 负控制脚本：桩只允许出现在这里**
 *
 * 它做两件事：
 * 1. **给扫描器当靶子**：`app/scripts/f1-stub-scan.mjs` 的判据③要求「脚本层 `createStubModel` 命中 ≥1」
 *    （证明扫描不是恒绿）；本文件就是那 ≥1。
 * 2. **实跑证明桩不是模型**：桩的应答带 `[STUB·非模型回答]` 标记，且它把自己收到的请求记在 `received` 里
 *    （`adapters/model-route.ts:assertProductLlm` 正是按这个形状把桩拦在产品路径外）。
 *
 * 口径：**这不是产品路径**；正常路径必须真模型（懒代理 `http://127.0.0.1:8089`，见 `app/src/cli/product-model.ts`）。
 *
 * 用法：`node app/scripts/f1-stub-negcontrol.mjs`
 * 退出码：0 负控制成立（桩的形状与标记都对）· 1 负控制不成立。
 */

import { createStubModel } from '../dist/adapters/stub-model.js';

const stub = createStubModel();
const answer = await stub.complete({
  system: '（负控制：这一份不是产品路径）',
  messages: [{ role: 'user', content: '今天过得怎么样？' }],
  deadline: { __kind: 'timestamp', epochSeconds: 2_000_000_000 },
});

const checks = [
  { id: 'NC-1', name: '应答带桩标记 [STUB·非模型回答]', ok: answer.startsWith('[STUB·非模型回答]') },
  { id: 'NC-2', name: '桩把自己收到的请求记在 received（产品路径按此形状拦桩）', ok: Array.isArray(stub.received) && stub.received.length === 1 },
  { id: 'NC-3', name: '应答不含任何真模型才能给出的判断（只是请求形状回显）', ok: answer.includes('消息 1 条') },
];

for (const check of checks) {
  process.stdout.write(`[f1-stub-negcontrol] ${check.ok ? 'PASS' : 'FAIL'} ${check.id} ${check.name}\n`);
}
process.stdout.write(`[f1-stub-negcontrol] 桩原文=${answer}\n`);
process.exit(checks.every((check) => check.ok) ? 0 : 1);
