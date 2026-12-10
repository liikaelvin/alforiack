#!/usr/bin/env node
/**
 * check-miss-world11.mjs —— **未见 211 · 世界（第十一组）机检**
 *
 * 被测对象＝`app/src/core/world/modulation-paths.ts`（**直读源件**：node 类型擦除；本单不自建 dist）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD11_SRC` 指向沙盒副本（`_tmp/miss-world11/sandbox-N/src/core/world/`）即可复跑
 * 同一组判据（驱动器 `_tmp/miss-world11/run-nc.mjs` 负责注入）。
 * 机检比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD11_SRC);
const srcRoot = sandboxed
  ? path.resolve(process.env.MISS_WORLD11_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'modulation-paths.ts';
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

const mp = await import(pathToFileURL(path.join(srcRoot, NEW_FILE)).href);

// ── A `世界系统.md` §2.5 L230／L232–L233：调制只调倾向，不调值 ──────────────────
check('A1 原则句逐字对 L230（剥记号后包含）', () => onLine(230, mp.TENDENCY_RULE) || `${mp.TENDENCY_RULE.length} 字`);
check('A2 两句细节逐字对 L232／L233，且同序', () => {
  assert(mp.TENDENCY_DETAILS.length === 2, `读得 ${String(mp.TENDENCY_DETAILS.length)} 句`);
  onLine(232, mp.TENDENCY_DETAILS[0]);
  onLine(233, mp.TENDENCY_DETAILS[1]);
  return '2 句';
});
check('A3 落点守卫：「倾向」放行；「值」真抛「值不在这里」', () => {
  mp.assertTendencyNotValue('倾向');
  return mustThrow(() => mp.assertTendencyNotValue('值'), '值不在这里');
});
check('A4 不产生情绪：调制信号放行；产出「情绪」真抛', () => {
  mp.assertNoEmotionProduced(['调制信号', '环境描述']);
  return mustThrow(() => mp.assertNoEmotionProduced(['调制信号', '情绪']), '就是情绪本身');
});

// ── B `世界系统.md` §2.7 L280／L285–L287／L297：事件走另一条通路 ────────────────
check('B1 通路图第二行逐字对 L280', () => onLine(280, mp.EVENT_PATH_LINE) || `${mp.EVENT_PATH_LINE.length} 字`);
check('B2 三行通路表逐字对 L285／L286／L287，且同序', () => {
  assert(JSON.stringify(mp.WORLD_PATHS.map((row) => row.source))
    === JSON.stringify(['天气 / 时段', '事件', '潮汐 / 月相']),
  `读得 ${JSON.stringify(mp.WORLD_PATHS.map((row) => row.source))}`);
  const lines = [285, 286, 287];
  mp.WORLD_PATHS.forEach((row, index) => {
    const line = norm(assetLine(lines[index]));
    for (const part of [row.source, row.channel, row.landing]) {
      assert(line.includes(norm(part)), `L${String(lines[index])} 不含「${part}」`);
    }
  });
  return '3 行';
});
check('B3 事件行：通路＝percept_notice，落点含「评价的输入」＋「记忆候选」', () => {
  const row = mp.pathOf('事件');
  assert(norm(row.channel) === 'percept_notice', `通路＝${row.channel}`);
  for (const part of ['评价的输入', '记忆候选']) assert(norm(row.landing).includes(part), `落点缺「${part}」`);
  return row.channel;
});
check('B4 潮汐／月相行＝只进内容、不调制；表外来源「步」真抛「不能省」', () => {
  const row = mp.pathOf('潮汐 / 月相');
  assert(norm(row.landing).includes('不调制'), `落点＝${row.landing}`);
  return mustThrow(() => mp.pathOf('步'), '不能省');
});
check('B5 没被注意到不进记忆，逐字对 L297', () => onLine(297, mp.ATTENTION_MEMORY_RULE) || `${mp.ATTENTION_MEMORY_RULE.length} 字`);

// ── C `世界系统.md` §2.8 L302 ＋ §7.1.1 L601–L602：两样都要 ─────────────────────
check('C1 中性句逐字对 L302', () => onLine(302, mp.NEUTRAL_RULE) || `${mp.NEUTRAL_RULE.length} 字`);
check('C2 两样都要两句逐字对 L601／L602，且同序', () => {
  assert(mp.BOTH_NEEDED.length === 2, `读得 ${String(mp.BOTH_NEEDED.length)} 句`);
  onLine(601, mp.BOTH_NEEDED[0]);
  onLine(602, mp.BOTH_NEEDED[1]);
  return '2 句';
});
check('C3 守卫：两侧都在放行；缺调制／缺内容各真抛「只有一侧」', () => {
  mp.assertBothNeeded(true, true);
  mustThrow(() => mp.assertBothNeeded(false, true), '只有一侧');
  return mustThrow(() => mp.assertBothNeeded(true, false), '只有一侧');
});

// ── D 形态：零 import／零写路径／桶导出／数据位零数字 ───────────────────────────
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
  const indexPath = path.join(appRoot, 'src', 'core', 'world', 'index.ts');
  const indexText = readFileSync(indexPath, 'utf8');
  assert(indexText.includes(`from './${NEW_FILE.replace(/\.ts$/, '.js')}'`), 'index.ts 未导出 modulation-paths.js');
  for (const name of ['assertBothNeeded', 'assertTendencyNotValue', 'pathOf', 'WORLD_PATHS']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '1/1';
});
check('D3 数据位零 ASCII 数字（三句规则＋通路表＋两样都要）', () => {
  const data = [mp.TENDENCY_RULE, ...mp.TENDENCY_DETAILS, mp.EVENT_PATH_LINE, mp.ATTENTION_MEMORY_RULE,
    mp.NEUTRAL_RULE, ...mp.BOTH_NEEDED, ...mp.WORLD_PATHS.flatMap((row) => [row.source, row.channel])];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${data.length} 项`;
});

const failed = results.filter((item) => !item.ok);
for (const item of results) {
  console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.id}${item.note ? ' — ' + item.note : ''}`);
}
console.log(`[check-miss-world11] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
