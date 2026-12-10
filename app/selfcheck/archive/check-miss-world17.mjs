#!/usr/bin/env node
/**
 * check-miss-world17.mjs —— **未见 211 · 世界（第十七组）机检**
 *
 * 被测对象＝`app/src/core/world/miss-world17.ts`（直读源件：node 类型擦除；本单不自建 dist）。
 * 三条（均不需取值）：§2.3.1 L154（情绪不读,记忆不读,日记不读）；§7.1 L591（潮汐不改数值）；
 * §9.7 L911（那道过滤器不是角色）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。负控制：把 `MISS_WORLD17_SRC` 指向沙盒副本即可复跑同一组判据
 * （驱动器 `_tmp/miss-world17/run-nc.mjs` 负责注入）。比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const srcRoot = process.env.MISS_WORLD17_SRC
  ? path.resolve(process.env.MISS_WORLD17_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'miss-world17.ts';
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

// ── A §2.3.1 L154：感知层只读世界侧（情绪／记忆／日记都不读） ────────────────
check('A1 判据句逐字对 L154', () => onLine(154, mw.PERCEPTION_READS_WORLD_ONLY_RULE) || `${mw.PERCEPTION_READS_WORLD_ONLY_RULE.length} 字`);
check('A2 守卫：正例原样返回；「读情绪」／「读日记」各真抛', () => {
  assert(mw.assertPerceptionReadsWorldOnly(mw.PERCEPTION_READS_WORLD_ONLY_RULE) === mw.PERCEPTION_READS_WORLD_ONLY_RULE, '正例未原样返回');
  mustThrow(() => mw.assertPerceptionReadsWorldOnly('感知层读情绪'), '日记不读');
  return mustThrow(() => mw.assertPerceptionReadsWorldOnly('感知层会读日记'), '日记不读');
});

// ── B §7.1 L591：潮汐／月相不改数值（世界不是对情绪的遥控器） ───────────────
check('B1 判据句逐字对 L591', () => onLine(591, mw.WORLD_NOT_EMOTION_REMOTE_RULE) || `${mw.WORLD_NOT_EMOTION_REMOTE_RULE.length} 字`);
check('B2 守卫：正例原样返回；「潮汐改数值」／「用潮汐调情绪」各真抛', () => {
  assert(mw.assertWorldNotEmotionRemote(mw.WORLD_NOT_EMOTION_REMOTE_RULE) === mw.WORLD_NOT_EMOTION_REMOTE_RULE, '正例未原样返回');
  mustThrow(() => mw.assertWorldNotEmotionRemote('涨潮时潮汐改数值'), '遥控器');
  return mustThrow(() => mw.assertWorldNotEmotionRemote('用潮汐调情绪'), '遥控器');
});

// ── C §9.7 L911：那道过滤器不是角色 ─────────────────────────────────────────
check('C1 判据句逐字对 L911', () => onLine(911, mw.FILTER_IS_NOT_A_CHARACTER_RULE) || `${mw.FILTER_IS_NOT_A_CHARACTER_RULE.length} 字`);
check('C2 守卫：正例原样返回；「它是一个角色」／「给它起名」各真抛', () => {
  assert(mw.assertFilterIsNotACharacter(mw.FILTER_IS_NOT_A_CHARACTER_RULE) === mw.FILTER_IS_NOT_A_CHARACTER_RULE, '正例未原样返回');
  mustThrow(() => mw.assertFilterIsNotACharacter('它是一个角色'), '没有名字');
  return mustThrow(() => mw.assertFilterIsNotACharacter('给它起名'), '没有名字');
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
  for (const name of ['PERCEPTION_READS_WORLD_ONLY_RULE', 'WORLD_NOT_EMOTION_REMOTE_RULE', 'FILTER_IS_NOT_A_CHARACTER_RULE',
    'assertPerceptionReadsWorldOnly', 'assertWorldNotEmotionRemote', 'assertFilterIsNotACharacter']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '6/6';
});
check('D3 数据位零 ASCII 数字', () => {
  const data = [mw.PERCEPTION_READS_WORLD_ONLY_RULE, mw.WORLD_NOT_EMOTION_REMOTE_RULE, mw.FILTER_IS_NOT_A_CHARACTER_RULE];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${String(data.length)} 项`;
});
check('D4 三条判据文本在本件之外确未出现（＝未见，自证用）', () => {
  const data = [mw.PERCEPTION_READS_WORLD_ONLY_RULE, mw.WORLD_NOT_EMOTION_REMOTE_RULE, mw.FILTER_IS_NOT_A_CHARACTER_RULE];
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
console.log(`[check-miss-world17] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
