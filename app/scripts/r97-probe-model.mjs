#!/usr/bin/env node
/**
 * app/scripts/r97-probe-model.mjs —— 〔R97〕探针：本机这一路真模型通不通（不通就如实报不通，不伪造台词）
 *
 * 跑法（cwd＝工作区根）：<node> app/scripts/r97-probe-model.mjs
 * 只做一件事：`createProductModel` 发一次最短的 `complete`，打印「通／不通＋原文」。
 * **不打印任何密钥**（本件不读 key，key 在适配器内部）。
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(join(ROOT, 'app', 'dist', file)).href;
const { createProductModel } = await import(dist('cli/product-model.js'));
const model = createProductModel({ nowMilliseconds: () => Date.now() });
const startedAt = Date.now();
try {
  const text = await model.complete({
    system: '只回一句话，不要解释。',
    messages: [{ role: 'user', content: '说「我在」。' }],
    deadline: { __kind: 'timestamp', epochSeconds: Math.floor(Date.now() / 1000) + 120 },
  });
  console.log(`R97 MODEL PROBE ok ms=${String(Date.now() - startedAt)} text=${JSON.stringify([...text].slice(0, 60).join(''))}`);
} catch (error) {
  console.log(`R97 MODEL PROBE fail ms=${String(Date.now() - startedAt)} error=${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
}
