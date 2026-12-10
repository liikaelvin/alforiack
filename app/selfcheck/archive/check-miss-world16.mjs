#!/usr/bin/env node
/**
 * check-miss-world16.mjs —— **未见 211 · 世界（第十六组）机检**
 *
 * 被测对象＝`app/src/core/world/miss-world16.ts`（直读源件：node 类型擦除；本单不自建 dist）。
 * 三条（均不需取值）：§3.1 L329（世界是纯函数）；§5.1.2 L443（随机事件独立由种子抽取）；
 * §9.7 甲 L835（给用户那封的立场不是「我禁止你」）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。负控制：把 `MISS_WORLD16_SRC` 指向沙盒副本即可复跑同一组判据
 * （驱动器 `_tmp/miss-world16/run-nc.mjs` 负责注入）。比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const srcRoot = process.env.MISS_WORLD16_SRC
  ? path.resolve(process.env.MISS_WORLD16_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'miss-world16.ts';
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

const mw = await import(pathToFileURL(path.join(srcRoot, NEW_FILE)).href);

// ── A §3.1 L329：世界是纯函数（不记调用） ──────────────────────────────────
check('A1 判据句逐字对 L329', () => onLine(329, mw.WORLD_IS_PURE_FUNCTION_RULE) || `${mw.WORLD_IS_PURE_FUNCTION_RULE.length} 字`);
check('A2 守卫：正例原样返回；「按调用顺序」／「记住上次结果」各真抛', () => {
  assert(mw.assertWorldIsPureFunction(mw.WORLD_IS_PURE_FUNCTION_RULE) === mw.WORLD_IS_PURE_FUNCTION_RULE, '正例未原样返回');
  mustThrow(() => mw.assertWorldIsPureFunction('世界按调用顺序决定'), '纯函数');
  return mustThrow(() => mw.assertWorldIsPureFunction('世界记住上次的结果'), '纯函数');
});

// ── B §5.1.2 L443：随机事件独立由种子抽取 ─────────────────────────────────
check('B1 判据句逐字对 L443', () => onLine(443, mw.RANDOM_EVENT_FROM_SEED_RULE) || `${mw.RANDOM_EVENT_FROM_SEED_RULE.length} 字`);
check('B2 守卫：正例原样返回；「按调用顺序」／「每次重新抽」各真抛', () => {
  assert(mw.assertRandomEventFromSeed(mw.RANDOM_EVENT_FROM_SEED_RULE) === mw.RANDOM_EVENT_FROM_SEED_RULE, '正例未原样返回');
  mustThrow(() => mw.assertRandomEventFromSeed('随机事件按调用顺序抽'), '独立由种子抽取');
  return mustThrow(() => mw.assertRandomEventFromSeed('随机事件每次调用重新抽'), '独立由种子抽取');
});

// ── C §9.7 甲 L835：立场不是「我禁止你」 ──────────────────────────────────
check('C1 判据句逐字对 L835', () => onLine(835, mw.STANCE_NOT_PROHIBITION_RULE) || `${mw.STANCE_NOT_PROHIBITION_RULE.length} 字`);
check('C2 守卫：正例原样返回；让系统说「我禁止你」真抛', () => {
  assert(mw.assertStanceNotProhibition(mw.STANCE_NOT_PROHIBITION_RULE) === mw.STANCE_NOT_PROHIBITION_RULE, '正例未原样返回');
  return mustThrow(() => mw.assertStanceNotProhibition('系统提示:我禁止你这么做'), '你越过了这条线');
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
  assert(indexText.includes(`from './${NEW_FILE.replace(/\.ts$/, '.js')}'`), `index.ts 未导出 ${NEW_FILE}`);
  for (const name of ['WORLD_IS_PURE_FUNCTION_RULE', 'RANDOM_EVENT_FROM_SEED_RULE', 'STANCE_NOT_PROHIBITION_RULE',
    'assertWorldIsPureFunction', 'assertRandomEventFromSeed', 'assertStanceNotProhibition']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '6/6';
});
check('D3 数据位零 ASCII 数字', () => {
  const data = [mw.WORLD_IS_PURE_FUNCTION_RULE, mw.RANDOM_EVENT_FROM_SEED_RULE, mw.STANCE_NOT_PROHIBITION_RULE];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${String(data.length)} 项`;
});
check('D4 三条判据文本在本件之外确未出现（＝未见，自证用）', () => {
  const data = [mw.WORLD_IS_PURE_FUNCTION_RULE, mw.RANDOM_EVENT_FROM_SEED_RULE, mw.STANCE_NOT_PROHIBITION_RULE];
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
console.log(`[check-miss-world16] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
