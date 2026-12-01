#!/usr/bin/env node
/**
 * check-miss-world14.mjs —— **未见 211 · 世界（第十四组）机检**
 *
 * 被测对象＝`app/src/core/world/miss-world14.ts`（直读源件：node 类型擦除；本单不自建 dist）。
 * 三条（均不需取值）：§3.1 L327／L335（tick 是缓存刷新、世界可重算）；§6.3 L548–L549（时间感知不是世界系统的）；
 * §9.1 L673／L675–L676（唯一入口才放得下过滤器、才可审计）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。负控制：把 `MISS_WORLD14_SRC` 指向沙盒副本即可复跑同一组判据
 * （驱动器 `_tmp/miss-world14/run-nc.mjs` 负责注入）。比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const srcRoot = process.env.MISS_WORLD14_SRC
  ? path.resolve(process.env.MISS_WORLD14_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'miss-world14.ts';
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

// ── A §3.1 L327／L335：tick 是缓存刷新,不是状态推进 ─────────────────────────
check('A1 判据句逐字对 L327', () => onLine(327, mw.CACHE_REFRESH_NOT_ADVANCE_RULE) || `${mw.CACHE_REFRESH_NOT_ADVANCE_RULE.length} 字`);
check('A2 重算句逐字对 L335', () => onLine(335, mw.WORLD_RECOMPUTABLE_RULE) || `${mw.WORLD_RECOMPUTABLE_RULE.length} 字`);
check('A3 缓存刷新守卫：正例放行；说成「状态推进」真抛', () => {
  assert(mw.assertCacheRefreshNotAdvance('tick 是缓存刷新') === 'tick 是缓存刷新', '正例未原样返回');
  return mustThrow(() => mw.assertCacheRefreshNotAdvance('tick 是状态推进'), '状态推进');
});

// ── B §6.3 L548–L549：时间感知是感知层的职责,世界只维护「现在几点」──────────
check('B1 职责句逐字对 L548', () => onLine(548, mw.TIME_PERCEPTION_OWNER_RULE) || `${mw.TIME_PERCEPTION_OWNER_RULE.length} 字`);
check('B2 世界钟句逐字对 L549', () => onLine(549, mw.WORLD_CLOCK_ONLY_RULE) || `${mw.WORLD_CLOCK_ONLY_RULE.length} 字`);
check('B3 职责守卫：「现在几点」放行；「她感觉过了多久」记在世界侧真抛', () => {
  mw.assertNotWorldDuty('现在几点');
  return mustThrow(() => mw.assertNotWorldDuty('她感觉过了多久'), '感知层');
});

// ── C §9.1 L673／L675–L676：唯一入口才放得下过滤器 ─────────────────────────
check('C1 判据句逐字对 L673', () => onLine(673, mw.UNIQUE_FILTER_SITE_RULE) || `${mw.UNIQUE_FILTER_SITE_RULE.length} 字`);
check('C2 可审计句逐字对 L675', () => onLine(675, mw.AUDITABLE_SINGLE_ENTRY_RULE) || `${mw.AUDITABLE_SINGLE_ENTRY_RULE.length} 字`);
check('C3 代价句逐字对 L676', () => onLine(676, mw.MULTI_ENTRY_COST_RULE) || `${mw.MULTI_ENTRY_COST_RULE.length} 字`);
check('C4 唯一入口守卫：恰一条放行并原样返回；零条与两条各真抛', () => {
  assert(mw.soleEntry(['次元壁']) === '次元壁', '单条入口未原样返回');
  mustThrow(() => mw.soleEntry([]), '唯一');
  return mustThrow(() => mw.soleEntry(['次元壁', '管理员']), '唯一');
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
  for (const name of ['CACHE_REFRESH_NOT_ADVANCE_RULE', 'WORLD_RECOMPUTABLE_RULE', 'TIME_PERCEPTION_OWNER_RULE',
    'WORLD_CLOCK_ONLY_RULE', 'UNIQUE_FILTER_SITE_RULE', 'AUDITABLE_SINGLE_ENTRY_RULE', 'MULTI_ENTRY_COST_RULE',
    'assertCacheRefreshNotAdvance', 'assertNotWorldDuty', 'soleEntry']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '10/10';
});
check('D3 数据位零 ASCII 数字', () => {
  const data = [mw.CACHE_REFRESH_NOT_ADVANCE_RULE, mw.WORLD_RECOMPUTABLE_RULE, mw.TIME_PERCEPTION_OWNER_RULE,
    mw.WORLD_CLOCK_ONLY_RULE, mw.UNIQUE_FILTER_SITE_RULE, mw.AUDITABLE_SINGLE_ENTRY_RULE, mw.MULTI_ENTRY_COST_RULE];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${String(data.length)} 项`;
});

const failed = results.filter((item) => !item.ok);
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.id}${item.note ? ' — ' + item.note : ''}`);
console.log(`[check-miss-world14] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
