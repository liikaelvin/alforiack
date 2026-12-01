#!/usr/bin/env node
/**
 * app/selfcheck/check-module-world.mjs —— clean1 归并件：world 线一次性件（断言原件在 ./archive/，文本未改、仅路径基下移一层）
 * 口径同 check-all：串行·同进程 import·拦截 process.exit；含写操作/子进程者跳过（跳过名单原样报出）。
 * 本件只做归并骨架，不新增判据；断言以 ./archive/ 原件为唯一事实源。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

const CASES = [
  'check-miss-world.mjs', 'check-miss-world10.mjs', 'check-miss-world11.mjs',
  'check-miss-world12.mjs', 'check-miss-world13.mjs', 'check-miss-world14.mjs',
  'check-miss-world15.mjs', 'check-miss-world16.mjs', 'check-miss-world17.mjs',
  'check-miss-world18.mjs', 'check-miss-world19.mjs', 'check-miss-world2.mjs',
  'check-miss-world3.mjs', 'check-miss-world4.mjs', 'check-miss-world5.mjs',
  'check-miss-world7.mjs', 'check-miss-world8.mjs', 'check-miss-world9.mjs',
  'check-batch-world.mjs', 'check-partial-6.mjs', 'check-partial-7.mjs',
  'check-partial-12.mjs',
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
realOut(`[check-module-world] ${JSON.stringify({ total: CASES.length, failed, skipped, failures })}\n`);
process.exitCode = failed === 0 ? 0 : 1;
