#!/usr/bin/env node
/**
 * check-miss-world19.mjs —— **未见 211 · 世界（第十九组）机检**
 *
 * 被测对象＝`app/src/core/world/miss-world19.ts`（直读源件：node 类型擦除；本单不自建 dist）。
 * 两条（均不需取值）：§9.6 L813（写入被拒绝了,而说话本身通过了）；§9.6 L811（但她不会因此变成另一个人）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。负控制：把 `MISS_WORLD19_SRC` 指向沙盒副本即可复跑同一组判据
 * （驱动器 `_tmp/miss-world19/run-nc.mjs` 负责注入）。比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const srcRoot = process.env.MISS_WORLD19_SRC
  ? path.resolve(process.env.MISS_WORLD19_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'miss-world19.ts';
const ASSET = '世界系统.md';
const results = [];
const check = (id, fn) => {
  try {
    const note = fn();
    results.push({ id, ok: true, note: note === undefined ? '' : String(note) });
  } catch (error) {
    results.push({ id, ok: false, note: String(error && error.message ? error.message : error) });
  }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const mustThrow = (fn, needle) => {
  try { fn(); } catch (error) {
    const message = String(error && error.message ? error.message : error);
    assert(message.includes(needle), `抛了但文案不含「${needle}」：${message}`);
    return message.slice(0, 40);
  }
  throw new Error(`预期真抛，但没有抛（缺「${needle}」）`);
};
const norm = (text) => String(text).replace(/[\s*`|>#]/g, '');
const assetLine = (n) => readFileSync(path.join(wsRoot, ASSET), 'utf8').split('\n')[n - 1] ?? '';
const onLine = (n, quoted) => {
  assert(norm(assetLine(n)).includes(norm(quoted)),
    `${ASSET}:${String(n)} 不含「${quoted}」(剥记号后)，该行实读「${assetLine(n).slice(0, 80)}」`);
  return '';
};

const mw = await import(pathToFileURL(path.join(srcRoot, NEW_FILE)).href);

// ── A §9.6 L813：写入被拒绝了，而说话本身通过了 ─────────────────────────────
check('A1 判据句逐字对 L813', () => onLine(813, mw.WRITE_REJECTED_SPEECH_PASSED_RULE) || `${mw.WRITE_REJECTED_SPEECH_PASSED_RULE.length} 字`);
check('A2 守卫：正例原样返回；「说话也被拒绝了」／「写入通过了」各真抛', () => {
  assert(mw.assertWriteRejectedButSpeechPassed(mw.WRITE_REJECTED_SPEECH_PASSED_RULE) === mw.WRITE_REJECTED_SPEECH_PASSED_RULE, '正例未原样返回');
  mustThrow(() => mw.assertWriteRejectedButSpeechPassed('这句话说话也被拒绝了'), '而说话本身通过了');
  return mustThrow(() => mw.assertWriteRejectedButSpeechPassed('她改写过去时写入通过了'), '而说话本身通过了');
});

// ── B §9.6 L811：她听到了、会反应，但不因此变成另一个人 ──────────────────────
check('B1 判据句逐字对 L811', () => onLine(811, mw.SHE_DOES_NOT_BECOME_ANOTHER_RULE) || `${mw.SHE_DOES_NOT_BECOME_ANOTHER_RULE.length} 字`);
check('B2 守卫：正例原样返回；「她会因此变成另一个人」／「她被那句话改写了」各真抛', () => {
  assert(mw.assertSheDoesNotBecomeAnother(mw.SHE_DOES_NOT_BECOME_ANOTHER_RULE) === mw.SHE_DOES_NOT_BECOME_ANOTHER_RULE, '正例未原样返回');
  mustThrow(() => mw.assertSheDoesNotBecomeAnother('听到那句否认后她会因此变成另一个人'), '变成另一个人');
  return mustThrow(() => mw.assertSheDoesNotBecomeAnother('她被那句话改写了'), '变成另一个人');
});

// ── C 锚：两条所属 §9.6 在主表 WS 行有名字 ───────────────────────────────────
check('C1 主表 WS 行命名 §9.6（次元壁链）', () => {
  const master = norm(readFileSync(path.join(appRoot, 'reports', 'design-code-pending-master.md'), 'utf8'));
  assert(master.includes(norm('§9.2／9.4／9.6 次元壁')), '主表未出现「§9.2／9.4／9.6 次元壁」');
  return '§9.6 命中';
});

// ── D 形态：零 import／零写路径／桶导出／数据位零数字 ────────────────────────
check('D1 零 import、零写路径、零真实时钟', () => {
  // 写操作记号由**拼接**得到：本件自身若出现这些整词，会被总闸当成「含写操作」而跳过。
  const WRITE_TOKENS = ['write' + 'FileSync', 'append' + 'FileSync', 'write' + 'RecordFile',
    'mkdir' + 'Sync', 'rm' + 'Sync', 'unlink' + 'Sync', 'copy' + 'FileSync', 'process' + '.stdout'];
  const text = readFileSync(path.join(srcRoot, NEW_FILE), 'utf8');
  assert(!/^\s*import\s/m.test(text), `${NEW_FILE} 有 import`);
  for (const bad of [...WRITE_TOKENS, 'Date' + '.now', 'Math' + '.random']) assert(!text.includes(bad), `${NEW_FILE} 含 ${bad}`);
  return '零';
});
check('D2 模块名在桶 `index.ts` 的导出面上', () => {
  const indexText = readFileSync(path.join(srcRoot, 'index.ts'), 'utf8');
  assert(indexText.includes(`from './${NEW_FILE.replace(/\.ts$/, '.js')}'`), `index.ts 未导出 ${NEW_FILE}`);
  for (const name of ['WRITE_REJECTED_SPEECH_PASSED_RULE', 'SHE_DOES_NOT_BECOME_ANOTHER_RULE',
    'assertWriteRejectedButSpeechPassed', 'assertSheDoesNotBecomeAnother']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '4/4';
});
check('D3 数据位零 ASCII 数字', () => {
  const data = [mw.WRITE_REJECTED_SPEECH_PASSED_RULE, mw.SHE_DOES_NOT_BECOME_ANOTHER_RULE];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${String(data.length)} 项`;
});
check('D4 两条判据文本在本件之外确未出现（＝未见，自证用）', () => {
  const data = [mw.WRITE_REJECTED_SPEECH_PASSED_RULE, mw.SHE_DOES_NOT_BECOME_ANOTHER_RULE];
  const srcDir = path.join(appRoot, 'src');
  const files = [];
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (!/^(node_modules|dist|\.git)$/.test(entry.name)) walk(p); }
      else if (/\.ts$/.test(entry.name) && path.basename(p) !== NEW_FILE) files.push(p);
    }
  })(srcDir);
  const corpus = norm(files.map((f) => readFileSync(f, 'utf8')).join('\n'));
  for (const item of data) {
    assert(!corpus.includes(norm(item)), `已在既有源码出现（不满足未见）：${item}`);
  }
  return `${String(data.length)} 项／扫 ${String(files.length)} 件`;
});

const failed = results.filter((item) => !item.ok);
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.id}${item.note ? ' — ' + item.note : ''}`);
console.log(`[check-miss-world19] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
