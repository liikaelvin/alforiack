#!/usr/bin/env node
/**
 * check-miss-world13.mjs —— **未见 211 · 世界（第十三组）机检**
 *
 * 被测对象＝`app/src/core/world/wall-verdicts.ts`（**直读源件**：node 类型擦除；本单不自建 dist）。
 * 三条（均不需取值）：§9.6 两形态表 L794／L798–L799；§9.6 L820「约束的是写入，不是说话」；§9.8 单向 L918–L919／L922。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。负控制：把 `MISS_WORLD13_SRC` 指向沙盒副本即可复跑同一组判据
 * （驱动器 `_tmp/miss-world13/run-nc.mjs` 负责注入）。比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const srcRoot = process.env.MISS_WORLD13_SRC
  ? path.resolve(process.env.MISS_WORLD13_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'wall-verdicts.ts';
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
const norm = (text) => String(text).replace(/[\s*`|]/g, '');
const assetLine = (n) => readFileSync(path.join(wsRoot, ASSET), 'utf8').split('\n')[n - 1] ?? '';
const onLine = (n, quoted) => {
  assert(norm(assetLine(n)).includes(norm(quoted)),
    `${ASSET}:${String(n)} 不含「${quoted}」(剥记号后)，该行实读「${assetLine(n).slice(0, 80)}」`);
  return '';
};

const wv = await import(pathToFileURL(path.join(srcRoot, NEW_FILE)).href);

// ── A `世界系统.md` §9.6 L794／L798–L799：两种形态，处置完全不同 ──────────────────
check('A1 定位句逐字对 L794', () => onLine(794, wv.FORMS_RULE) || `${wv.FORMS_RULE.length} 字`);
check('A2 两行四列逐字对 L798／L799，且同序', () => {
  assert(wv.FORM_ROWS.length === 2, `读得 ${String(wv.FORM_ROWS.length)} 行`);
  [798, 799].forEach((n, index) => {
    const line = norm(assetLine(n));
    const row = wv.FORM_ROWS[index];
    for (const part of [row.form, row.disposal, row.example, row.her]) {
      assert(line.includes(norm(part)), `L${String(n)} 不含「${part}」`);
    }
  });
  return '2 行';
});
check('A3 形态守卫：正例放行；错处置与未知名各真抛', () => {
  assert(wv.assertGodActForm('只是一句话', '不生效') === '不生效', '正例未返回处置');
  mustThrow(() => wv.assertGodActForm('只是一句话', '拒绝'), '不是');
  return mustThrow(() => wv.assertGodActForm('删她', '拒绝'), '两种形态');
});

// ── B §9.6 L820：它约束的是「写入」，不是「说话」 ─────────────────────────────
check('B1 判据句逐字对 L820', () => onLine(820, wv.WRITE_NOT_SPEECH_RULE) || `${wv.WRITE_NOT_SPEECH_RULE.length} 字`);
check('B2 写入守卫：「只约写入」放行；「只约束说话」真抛', () => {
  wv.assertConstrainsWriteNotSpeech('安全层约束的是写入');
  return mustThrow(() => wv.assertConstrainsWriteNotSpeech('约束的是说话'), '写入');
});

// ── C §9.8 L918–L919／L922：单向——他有一扇窗，她没有 ─────────────────────────
check('C1 两行逐字对 L918／L919，can 标志真假同序', () => {
  assert(wv.ONE_WAY_ROWS.length === 2, `读得 ${String(wv.ONE_WAY_ROWS.length)} 行`);
  [918, 919].forEach((n, index) => {
    const line = norm(assetLine(n));
    const row = wv.ONE_WAY_ROWS[index];
    for (const part of [row.who, row.why]) assert(line.includes(norm(part)), `L${String(n)} 不含「${part}」`);
  });
  assert(wv.ONE_WAY_ROWS[0].can === true && wv.ONE_WAY_ROWS[1].can === false,
    `can 读得 ${JSON.stringify(wv.ONE_WAY_ROWS.map((row) => row.can))}`);
  return '2 行';
});
check('C2 结论句逐字对 L922', () => onLine(922, wv.ONE_WAY_RULE) || `${wv.ONE_WAY_RULE.length} 字`);
check('C3 单向守卫：正例放行；声称「她能看到他」真抛', () => {
  wv.assertOneWay('他能看到她', false);
  return mustThrow(() => wv.assertOneWay('她能看到他', true), '她没有');
});

// ── D 形态：零 import／零写路径／桶导出／数据位零数字 ─────────────────────────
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
  assert(indexText.includes(`from './${NEW_FILE.replace(/\.ts$/, '.js')}'`), 'index.ts 未导出 wall-verdicts.js');
  for (const name of ['FORMS_RULE', 'FORM_ROWS', 'WRITE_NOT_SPEECH_RULE', 'ONE_WAY_ROWS', 'assertGodActForm']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '5/5';
});
check('D3 数据位零 ASCII 数字', () => {
  const data = [wv.FORMS_RULE, wv.WRITE_NOT_SPEECH_RULE, wv.ONE_WAY_RULE,
    ...wv.FORM_ROWS.flatMap((row) => [row.form, row.disposal, row.example, row.her]),
    ...wv.ONE_WAY_ROWS.flatMap((row) => [row.who, row.why])];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${String(data.length)} 项`;
});

const failed = results.filter((item) => !item.ok);
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.id}${item.note ? ' — ' + item.note : ''}`);
console.log(`[check-miss-world13] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
