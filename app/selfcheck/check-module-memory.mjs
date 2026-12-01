#!/usr/bin/env node
/**
 * app/selfcheck/check-module-memory.mjs —— clean1 归并件：memory 线一次性件（断言原件在 ./archive/，文本未改、仅路径基下移一层）
 * 口径同 check-all：串行·同进程 import·拦截 process.exit；含写操作/子进程者跳过（跳过名单原样报出）。
 * 本件只做归并骨架，不新增判据；断言以 ./archive/ 原件为唯一事实源。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

const CASES = [
  'check-miss-mem.mjs', 'check-miss-mem10.mjs', 'check-miss-mem11.mjs',
  'check-miss-mem12.mjs', 'check-miss-mem13.mjs', 'check-miss-mem14.mjs',
  'check-miss-mem15.mjs', 'check-miss-mem16.mjs', 'check-miss-mem17.mjs',
  'check-miss-mem18.mjs', 'check-miss-mem2.mjs', 'check-miss-mem3.mjs',
  'check-miss-mem4.mjs', 'check-miss-mem5.mjs', 'check-miss-mem7.mjs',
  'check-miss-mem8.mjs', 'check-miss-mem9.mjs', 'check-batch-memory.mjs',
  'check-miss-emo-aff.mjs', 'check-miss-emo2.mjs', 'check-miss-emo3.mjs',
  'check-miss-emo4.mjs', 'check-miss-expr.mjs', 'check-miss-expr2.mjs',
  'check-miss-expr3.mjs', 'check-miss-sense.mjs', 'check-partial-1.mjs',
  'check-partial-2.mjs', 'check-partial-5.mjs', 'check-partial-4.mjs',
  'check-partial-10.mjs', 'check-partial-11.mjs',
];

const dir = fileURLToPath(new URL('./archive/', import.meta.url));
const cat = (parts) => parts.join('');
const WRITE = new RegExp([cat(['write', 'FileSync']), cat(['write', 'RecordFile']), cat(['mkdir', 'Sync']), cat(['rm', 'Sync']), cat(['unlink', 'Sync']), cat(['append', 'FileSync']), cat(['copy', 'FileSync'])].join('|'), 'u');
const SPAWN = new RegExp([cat(['child', '_process']), cat(['spawn', 'Sync']), cat(['spawn', '\\('])].join('|'), 'u');

const realExit = process.exit;
const realOut = process.stdout.write.bind(process.stdout);
const realErr = process.stderr.write.bind(process.stderr);
let failed = 0;
const failures = [];
const skipped = [];
for (const name of CASES) {
  const path = join(dir, name);
  const text = readFileSync(path, 'utf8');
  if (WRITE.test(text) || SPAWN.test(text)) { skipped.push(name); continue; }
  process.exitCode = 0;
  process.exit = (code) => { const signal = new Error('exit'); signal.signal = true; signal.code = typeof code === 'number' ? code : 0; throw signal; };
  process.stdout.write = () => true;
  process.stderr.write = () => true;
  let code = 0;
  try {
    await import(pathToFileURL(path).href);
    code = typeof process.exitCode === 'number' ? process.exitCode : 0;
  } catch (thrown) {
    code = thrown?.signal === true ? thrown.code : 90;
  } finally {
    process.exit = realExit;
    process.stdout.write = realOut;
    process.stderr.write = realErr;
    process.exitCode = 0;
  }
  if (code !== 0) { failed += 1; failures.push({ file: name, code }); }
}
realOut(`[check-module-memory] ${JSON.stringify({ total: CASES.length, failed, skipped, failures })}\n`);
process.exitCode = failed === 0 ? 0 : 1;
