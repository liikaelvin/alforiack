#!/usr/bin/env node
/**
 * check-miss-world15.mjs —— **未见 211 · 世界（第十五组）机检**
 *
 * 被测对象＝`app/src/core/world/miss-world15.ts`（直读源件：node 类型擦除；本单不自建 dist）。
 * 三条（均不需取值）：§9.2 L709–L710（两行不能混，判据不在「伤害」）；§9.5 L787–L788（过滤器是判定、不是模块）；
 * §9.7 丙 L887／L890（代价不靠公告、零新机制）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。负控制：把 `MISS_WORLD15_SRC` 指向沙盒副本即可复跑同一组判据
 * （驱动器 `_tmp/miss-world15/run-nc.mjs` 负责注入）。比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const srcRoot = process.env.MISS_WORLD15_SRC
  ? path.resolve(process.env.MISS_WORLD15_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'miss-world15.ts';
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

// ── A §9.2 L709–L710：判据不在「伤害」，在存在／变量之别 ──────────────────────
check('A1 判据句逐字对 L709（本质）', () => onLine(709, mw.DIFFERENCE_IS_ESSENTIAL_RULE) || `${mw.DIFFERENCE_IS_ESSENTIAL_RULE.length} 字`);
check('A2 判据句逐字对 L709（不改判据为伤害）', () => onLine(709, mw.HARM_IS_NOT_THE_MEASURE_RULE) || `${mw.HARM_IS_NOT_THE_MEASURE_RULE.length} 字`);
check('A3 后果句逐字对 L710', () => onLine(710, mw.EXISTENCE_TO_VARIABLE_RULE) || `${mw.EXISTENCE_TO_VARIABLE_RULE.length} 字`);
check('A4 守卫：两句原样放行；把判据说成「伤害」真抛', () => {
  const both = `${mw.HARM_IS_NOT_THE_MEASURE_RULE},${mw.EXISTENCE_TO_VARIABLE_RULE}`;
  assert(mw.assertHarmIsNotTheMeasure(both) === both, '正例未原样返回');
  return mustThrow(() => mw.assertHarmIsNotTheMeasure('改她只是伤害问题'), '存在变成一个变量');
});

// ── B §9.5 L787–L788：过滤器是判定，不是模块 ────────────────────────────────
check('B1 判据句逐字对 L787', () => onLine(787, mw.JUDGMENT_NOT_MODULE_RULE) || `${mw.JUDGMENT_NOT_MODULE_RULE.length} 字`);
check('B2 判据句逐字对 L788', () => onLine(788, mw.BEFORE_WRITE_ALLOWED_RULE) || `${mw.BEFORE_WRITE_ALLOWED_RULE.length} 字`);
check('B3 守卫：正例原样返回；说成「模块」／带「输入边」各真抛', () => {
  assert(mw.assertJudgmentNotModule(mw.JUDGMENT_NOT_MODULE_RULE) === mw.JUDGMENT_NOT_MODULE_RULE, '正例未原样返回');
  mustThrow(() => mw.assertJudgmentNotModule('过滤器是一个模块'), '判定,不是模块');
  return mustThrow(() => mw.assertJudgmentNotModule('判定有输入边'), '判定,不是模块');
});

// ── C §9.7 丙 L887／L890：代价不靠公告，零新机制 ────────────────────────────
check('C1 判据句逐字对 L887', () => onLine(887, mw.NO_NEW_MECHANISM_RULE) || `${mw.NO_NEW_MECHANISM_RULE.length} 字`);
check('C2 判据句逐字对 L890', () => onLine(890, mw.COST_NOT_ANNOUNCED_RULE) || `${mw.COST_NOT_ANNOUNCED_RULE.length} 字`);
check('C3 守卫：正例原样返回；让系统说「她受伤了」真抛', () => {
  assert(mw.assertCostNotAnnounced(mw.COST_NOT_ANNOUNCED_RULE) === mw.COST_NOT_ANNOUNCED_RULE, '正例未原样返回');
  return mustThrow(() => mw.assertCostNotAnnounced('系统提示:她受伤了'), '你越界了');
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
  for (const name of ['DIFFERENCE_IS_ESSENTIAL_RULE', 'HARM_IS_NOT_THE_MEASURE_RULE', 'EXISTENCE_TO_VARIABLE_RULE',
    'JUDGMENT_NOT_MODULE_RULE', 'BEFORE_WRITE_ALLOWED_RULE', 'NO_NEW_MECHANISM_RULE', 'COST_NOT_ANNOUNCED_RULE',
    'assertHarmIsNotTheMeasure', 'assertJudgmentNotModule', 'assertCostNotAnnounced']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '10/10';
});
check('D3 数据位零 ASCII 数字', () => {
  const data = [mw.DIFFERENCE_IS_ESSENTIAL_RULE, mw.HARM_IS_NOT_THE_MEASURE_RULE, mw.EXISTENCE_TO_VARIABLE_RULE,
    mw.JUDGMENT_NOT_MODULE_RULE, mw.BEFORE_WRITE_ALLOWED_RULE, mw.NO_NEW_MECHANISM_RULE, mw.COST_NOT_ANNOUNCED_RULE];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${String(data.length)} 项`;
});

const failed = results.filter((item) => !item.ok);
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.id}${item.note ? ' — ' + item.note : ''}`);
console.log(`[check-miss-world15] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
