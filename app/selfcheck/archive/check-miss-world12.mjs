#!/usr/bin/env node
/**
 * check-miss-world12.mjs —— **未见 211 · 世界（第十二组）机检**
 *
 * 被测对象＝`app/src/core/world/world-boundary.ts`（**直读源件**：node 类型擦除；本单不自建 dist）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD12_SRC` 指向沙盒副本（`_tmp/miss-world12/sandbox-N/src/core/world/`）即可复跑
 * 同一组判据（驱动器 `_tmp/miss-world12/run-nc.mjs` 负责注入）。
 * 机检比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD12_SRC);
const srcRoot = sandboxed
  ? path.resolve(process.env.MISS_WORLD12_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'world-boundary.ts';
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

const wb = await import(pathToFileURL(path.join(srcRoot, NEW_FILE)).href);

// ── A `世界系统.md` §1.1 L11／L12／L18–L22：世界与角色完全分开，世界只提供大环境 ──────────
check('A1 定位句逐字对 L11', () => onLine(11, wb.SEPARATION_RULE) || `${wb.SEPARATION_RULE.length} 字`);
check('A2 「只做一件事」句逐字对 L12', () => onLine(12, wb.ONLY_JOB_RULE) || `${wb.ONLY_JOB_RULE.length} 字`);
check('A3 左列五行逐字对 L18–L22，且同序', () => {
  assert(wb.NO_READ_LIST.length === 5, `读得 ${String(wb.NO_READ_LIST.length)} 行`);
  [18, 19, 20, 21, 22].forEach((n, index) => onLine(n, wb.NO_READ_LIST[index]));
  return '5 行';
});
check('A4 读侧守卫：「天气」放行；「情绪」「记忆」各真抛「世界不读」', () => {
  wb.assertNoCharacterStateRead('天气');
  mustThrow(() => wb.assertNoCharacterStateRead('情绪'), '世界不读');
  return mustThrow(() => wb.assertNoCharacterStateRead('记忆'), '世界不读');
});

// ── B §1.2 L27–L29／L40：两个方向都不直连，耦合只在感知层 ─────────────────────────────
check('B1 出／入两句逐字对 L27／L28，且同序', () => {
  assert(wb.DIRECTION_RULES.length === 2, `读得 ${String(wb.DIRECTION_RULES.length)} 句`);
  onLine(27, wb.DIRECTION_RULES[0]);
  onLine(28, wb.DIRECTION_RULES[1]);
  return '2 句';
});
check('B2 「可查的一条断言」对 L29、「耦合只在感知层」对 L40', () => {
  onLine(29, wb.CHECKABLE_ASSERTION);
  return onLine(40, wb.COUPLING_RULE) || `${wb.COUPLING_RULE.length} 字`;
});
check('B3 边守卫：经感知层放行；双向直连各真抛「没有直连边」', () => {
  wb.assertNoDirectEdge('世界系统', '角色', '感知层');
  wb.assertNoDirectEdge('世界系统', '情绪系统', '感知层');
  mustThrow(() => wb.assertNoDirectEdge('世界系统', '角色', '直连'), '没有直连边');
  return mustThrow(() => wb.assertNoDirectEdge('角色', '世界系统', '直接'), '没有直连边');
});

// ── C §1.2 L45–L52：世界自身的写入来自墙外，只两条，且不经她 ──────────────────────────
check('C1 恰两条（L45），名字＝次元壁交互／管理员动作，且同序', () => {
  assert(wb.WRITE_PATHS.length === 2, `读得 ${String(wb.WRITE_PATHS.length)} 条`);
  assert(JSON.stringify(wb.WRITE_PATHS.map((row) => row.name)) === JSON.stringify(['次元壁交互', '管理员动作']),
    `读得 ${JSON.stringify(wb.WRITE_PATHS.map((row) => row.name))}`);
  return '2 条';
});
check('C2 两行三列逐字对 L49／L50，且同序', () => {
  const lines = [49, 50];
  wb.WRITE_PATHS.forEach((row, index) => {
    const line = norm(assetLine(lines[index]));
    for (const part of [row.name, row.writes, row.source]) {
      assert(line.includes(norm(part)), `L${String(lines[index])} 不含「${part}」`);
    }
  });
  return '2 行';
});
check('C3 表外来源「步」真抛「只有两条」；「不经她」句逐字对 L52', () => {
  mustThrow(() => wb.writePathOf('步'), '只有两条');
  return onLine(52, wb.WRITE_BYPASS_RULE) || `${wb.WRITE_BYPASS_RULE.length} 字`;
});
check('C4 「不经她」守卫：合规陈述放行；「经她」真抛', () => {
  wb.assertWriteBypassesHer('次元壁交互由用户发起，不经她');
  return mustThrow(() => wb.assertWriteBypassesHer('这条写入经她'), '不得经过角色');
});

// ── D 形态：零 import／零写路径／桶导出／数据位零数字 ─────────────────────────────────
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
  assert(indexText.includes(`from './${NEW_FILE.replace(/\.ts$/, '.js')}'`), 'index.ts 未导出 world-boundary.js');
  for (const name of ['assertNoDirectEdge', 'assertNoCharacterStateRead', 'WRITE_PATHS', 'SEPARATION_RULE']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '1/1';
});
check('D3 数据位零 ASCII 数字（两规则句＋五行＋三句＋两行写入表）', () => {
  const data = [wb.SEPARATION_RULE, wb.ONLY_JOB_RULE, ...wb.NO_READ_LIST, ...wb.DIRECTION_RULES,
    wb.CHECKABLE_ASSERTION, wb.COUPLING_RULE, wb.WRITE_BYPASS_RULE,
    ...wb.WRITE_PATHS.flatMap((row) => [row.name, row.writes])];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${data.length} 项`;
});

const failed = results.filter((item) => !item.ok);
for (const item of results) {
  console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.id}${item.note ? ' — ' + item.note : ''}`);
}
console.log(`[check-miss-world12] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
