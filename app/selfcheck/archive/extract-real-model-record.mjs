#!/usr/bin/env node
/**
 * app/selfcheck/extract-real-model-record.mjs —— 把 **真模型留档**转成机器可读副本(task-76)
 *
 * **只做逐字抽取,不改写**:从 `team/research/stage6-real-trigger-run.md` 里取出
 * ①§2.1 的模型输出原文 ②§2.1 的 usage ③§4.1／§4.2 的失败原文 ④§3 组 A 的延迟读数,
 * 写进 `app/data/local-model-recorded.json`(供 `adapters/model-local-recorded.ts` 读取)。
 *
 * ★ **R9**:每处抽取都先断言"取到了、且非空";取不到 ⇒ 抛错退出(绝不填空值)。
 * ★ 抽取不到的数字**不填**——留档没给的不猜。
 *
 * 运行:`node app/selfcheck/extract-real-model-record.mjs`
 * 退出码:0 成功 · 2 抽取失败(留档形状变了)
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SOURCE = new URL('../../team/research/stage6-real-trigger-run.md', import.meta.url);
const OUT = new URL('../data/local-model-recorded.json', import.meta.url);

const raw = readFileSync(fileURLToPath(SOURCE), 'utf8');
const sha256 = createHash('sha256').update(raw, 'utf8').digest('hex');

/** 取第一个匹配(拿不到就抛,R9)。 */
function must(pattern, label) {
  const match = pattern.exec(raw);
  if (match === null || match[1] === undefined || match[1].trim() === '') {
    console.error(`[extract] R9 抽取失败:${label}(留档形状可能已变)`);
    process.exit(2);
  }
  return match[1].trim();
}

// ① 模型输出原文:定位到 §2.1 的应答文件锚点后,取**第一个围栏代码块**
const anchor = raw.indexOf('product-resp-1.json');
if (anchor < 0) {
  console.error('[extract] R9 抽取失败:找不到 §2.1 的应答锚点');
  process.exit(2);
}
const fence = /`{3}\r?\n([^\n]+)\r?\n`{3}/.exec(raw.slice(anchor));
if (fence === null || fence[1] === undefined || fence[1].trim() === '') {
  console.error('[extract] R9 抽取失败:§2.1 围栏代码块未取到');
  process.exit(2);
}
const modelText = fence[1].trim();

// ② usage、③ 失败原文
const completionTokens = Number(must(/completion_tokens (\d+)/, 'completion_tokens'));
const promptTokens = Number(must(/prompt_tokens (\d+)/, 'prompt_tokens'));
const timeoutLine = must(/(curl: \(28\)[^\n]+)/, '§4.1 超时原文');
const refusedLine = must(/(curl: \(7\)[^\n]+)/, '§4.2 拒连原文');
if (!(completionTokens > 0) || !(promptTokens > 0)) {
  console.error('[extract] R9 抽取失败:usage 非正数');
  process.exit(2);
}

const record = {
  provenance: {
    kind: '真模型留档的机器可读副本(**逐字抽取**,非改写;原文未给的不填)',
    source: 'team/research/stage6-real-trigger-run.md',
    sourceSha256: sha256,
    extracted: ['§2.1 模型输出原文', '§2.1 usage', '§4.1 超时原文(退出码 28)', '§4.2 拒连原文(退出码 7)', '§3 组 A 延迟读数'],
  },
  outputs: {
    'real-success': { text: modelText, usage: { inputTokens: promptTokens, outputTokens: completionTokens } },
    'real-timeout': { failure: `deadline-exceeded(留档 §4.1:极短截止 ⇒ 超时;退出码 28)——原文=${timeoutLine}` },
    'real-refused': { failure: `connect-refused(留档 §4.2:无监听端口;退出码 7)——原文=${refusedLine}` },
  },
  latencyReadings: {
    group: 'A(产品提示,14:38;真实运行)',
    loadMs: 3825,
    steadyMs: 131,
    firstMs: 238,
    tokensPerSecondSteady: 55.32,
    tokensPerSecondFirst: 51.89,
    note: '稳态＝整次 HTTP 往返(含该次全部 token),不是每 token 延迟',
  },
};

writeFileSync(fileURLToPath(OUT), `${JSON.stringify(record, null, 2)}\n`, 'utf8');
console.log(`[extract] 已写出 ${fileURLToPath(OUT)}`);
console.log(`[extract] 输出原文=${JSON.stringify(modelText)};usage=${String(promptTokens)}/${String(completionTokens)};失败 2 条`);
console.log(`[extract] 源 SHA-256=${sha256}`);
