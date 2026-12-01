#!/usr/bin/env node
/** app/scripts/e2-chain-run.mjs —— E2 建档链 S1–S8 的**跑一次并落可复现记录**（写盘只此一处）
 * 走链与记录组装在 `e2-chain-record.mjs`（纯计算）；本件只管：读盘根、`--check` 比对、写 `_tmp/e2-run/e2-chain-run.json`。
 * 无时间戳、无随机 ⇒ 同输入必得同字节；`--check` 不通过（改前改后不一致）即退出码 1。
 * 用法：`node 本件`（写盘）／`node 本件 --check`（只比对，不写）。 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = '_tmp/e2-run/e2-chain-run.json';
const { run } = await import(new URL('./e2-chain-record.mjs', import.meta.url).href);
const abs = (path) => join(ROOT, path);
const render = (record) => `${JSON.stringify(record, null, 2)}\n`;
export { run };

if (process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const text = render(run());
  if (process.argv.includes('--check')) {
    const same = readFileSync(abs(OUT), 'utf8') === text;
    console.log(`[e2-chain-run] --check ${same ? 'IDENTICAL' : 'DIFFERS'}（${text.length} B）`);
    process.exit(same ? 0 : 1);
  }
  mkdirSync(dirname(abs(OUT)), { recursive: true });
  writeFileSync(abs(OUT), text);
  const record = JSON.parse(text);
  console.log(`[e2-chain-run] 写盘 ${OUT} ${text.length} B；S1–S8 步 ${record.steps.length}；S4 有值 ${record.s4Defaults.withValue}／挂起 ${record.s4Defaults.hungIndices.length}；指纹 ${record.compile.fingerprint}`);
}
