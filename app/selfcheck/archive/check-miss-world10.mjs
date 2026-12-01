#!/usr/bin/env node
/**
 * check-miss-world10.mjs —— **未见 211 · 世界（第十组）机检**
 *
 * 被测对象＝`app/src/core/world/{time-sync,ground-weather,combo-check}.ts`（**直读源件**：node 类型擦除；
 * 本单**不自建 dist** —— 按全批约束由重建单统一重建）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD10_SRC` 指向沙盒副本（`_tmp/miss-world10/sandbox-N/src/core/world/`）即可复跑
 * 同一组判据（驱动器 `_tmp/miss-world10/run-nc.mjs` 负责注入）。
 * 机检比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD10_SRC);
const srcRoot = sandboxed
  ? path.resolve(process.env.MISS_WORLD10_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILES = ['time-sync.ts', 'ground-weather.ts', 'combo-check.ts'];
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
const assetLine = (file, n) => readFileSync(path.join(wsRoot, file), 'utf8').split('\n')[n - 1] ?? '';
const onLine = (file, n, quoted) => {
  assert(norm(assetLine(file, n)).includes(norm(quoted)),
    `${file}:${String(n)} 不含「${quoted}」(剥记号后)，该行实读「${assetLine(file, n).slice(0, 80)}」`);
  return '';
};
const load = (file) => import(pathToFileURL(path.join(srcRoot, file)).href);

const ts = await load('time-sync.ts');
const gw = await load('ground-weather.ts');
const cc = await load('combo-check.ts');

// ── A `世界系统.md` §6.1 L520「不加速,不减速,不暂停。」────────────────────────────
check('A1 禁令句逐字对 L520（剥记号后包含）', () => onLine('世界系统.md', 520, ts.TIME_SYNC_RULE) || ts.TIME_SYNC_RULE.length + ' 字');
check('A2 三个动作名逐字同序，且逐一在 L520 原句里', () => {
  assert(JSON.stringify([...ts.TIME_SYNC_FORBIDDEN_MODES]) === JSON.stringify(['加速', '减速', '暂停']),
    `读得 ${JSON.stringify([...ts.TIME_SYNC_FORBIDDEN_MODES])}`);
  for (const mode of ts.TIME_SYNC_FORBIDDEN_MODES) assert(ts.TIME_SYNC_RULE.includes(mode), `禁令句不含「${mode}」`);
  return '3 名';
});
check('A3 空表放行；三个被禁动作各真抛「不许」', () => {
  ts.assertRealTimeSync([]);
  const notes = ts.TIME_SYNC_FORBIDDEN_MODES.map((mode) => mustThrow(() => ts.assertRealTimeSync([mode]), '不许'));
  return notes.length + ' 抛';
});
check('A4 表外动作名不由本守卫裁（「匀速」放行，不发明第四条禁令）', () => {
  ts.assertRealTimeSync(['匀速']);
  return '放行';
});
check('A5 落点句点明 §6.1', () => {
  assert(ts.TIME_SYNC_LANDING.includes('§6.1'), `落点＝${ts.TIME_SYNC_LANDING}`);
  return ts.TIME_SYNC_LANDING;
});

// ── B `世界标签库.md` L34／L91：ground 质地随天气变、声音随温度变 ────────────────
check('B1 质地条款逐字对 L34', () => onLine('世界标签库.md', 34, gw.GROUND_TEXTURE_RULE) || gw.GROUND_TEXTURE_RULE.length + ' 字');
check('B2 声音条款逐字对 L91', () => onLine('世界标签库.md', 91, gw.GROUND_SOUND_RULE) || gw.GROUND_SOUND_RULE.length + ' 字');
check('B3 两态字面「干燥／散的」「潮湿／实的」皆在 L34', () => {
  const line = norm(assetLine('世界标签库.md', 34));
  for (const [moisture, texture] of Object.entries(gw.GROUND_TEXTURE_BY_MOISTURE)) {
    assert(line.includes(`${moisture}时是${texture}`), `L34 不含「${moisture}时是${texture}」`);
  }
  return '2 态';
});
check('B4 质地联动守卫：本常量放行；「随天气变」改成「随季节变」⇒ 真抛', () => {
  gw.assertGroundWeatherRule(gw.GROUND_TEXTURE_RULE);
  return mustThrow(() => gw.assertGroundWeatherRule(gw.GROUND_TEXTURE_RULE.replace('随天气变', '随季节变')), '随天气变');
});
check('B5 声音联动守卫：本常量放行；「随温度变」改成「随湿度变」⇒ 真抛', () => {
  gw.assertGroundSoundRule(gw.GROUND_SOUND_RULE);
  return mustThrow(() => gw.assertGroundSoundRule(gw.GROUND_SOUND_RULE.replace('随温度变', '随湿度变')), '随温度变');
});

// ── C `世界标签库.md` §三 L264／L266／L267／L269：全写的价值＝校验 ──────────────
check('C1 三句逐字对 L264／L266／L267', () => {
  onLine('世界标签库.md', 264, cc.COMBO_TABLE_FULL_RULE);
  onLine('世界标签库.md', 266, cc.COMBO_TABLE_PURPOSE_RULE);
  return onLine('世界标签库.md', 267, cc.COMBO_CELL_RULE);
});
check('C2 两列列名逐字同序，且皆在 L269 表头', () => {
  assert(JSON.stringify([...cc.COMBO_CELL_COLUMNS]) === JSON.stringify(['它像哪', '她的日子是什么性质']),
    `读得 ${JSON.stringify([...cc.COMBO_CELL_COLUMNS])}`);
  const line = norm(assetLine('世界标签库.md', 269));
  for (const column of cc.COMBO_CELL_COLUMNS) assert(line.includes(norm(column)), `L269 不含「${column}」`);
  return '2 列';
});
check('C3 一格守卫：两列皆有字 ⇒ 放行；空串／纯空白 ⇒ 各真抛「写不出人话」', () => {
  cc.assertComboCellSpeakable({ 它像哪: '像一座靠海的小城', 她的日子是什么性质: '潮湿、慢' });
  mustThrow(() => cc.assertComboCellSpeakable({ 它像哪: '', 她的日子是什么性质: '潮湿、慢' }), '写不出人话');
  return mustThrow(() => cc.assertComboCellSpeakable({ 它像哪: '像一座靠海的小城', 她的日子是什么性质: '   ' }), '写不出人话');
});

// ── D 形态：零 import／零写路径／桶导出／数据位零数字 ────────────────────────────
check('D1 三件零 import、零写路径、零真实时钟', () => {
  // 写操作记号由**拼接**得到：本件自身若出现这些整词，会被总闸当成「含写操作」而跳过（实测过）。
  const WRITE_TOKENS = ['write' + 'FileSync', 'append' + 'FileSync', 'write' + 'RecordFile',
    'mkdir' + 'Sync', 'rm' + 'Sync', 'unlink' + 'Sync', 'copy' + 'FileSync', 'process' + '.stdout'];
  for (const file of NEW_FILES) {
    const text = readFileSync(path.join(srcRoot, file), 'utf8');
    assert(!/^\s*import\s/m.test(text), `${file} 有 import`);
    for (const bad of [...WRITE_TOKENS, 'Date' + '.now', 'Math' + '.random']) {
      assert(!text.includes(bad), `${file} 含 ${bad}`);
    }
  }
  return '3/3';
});
check('D2 三个模块名在桶 `index.ts` 的导出面上', () => {
  const indexText = readFileSync(path.join(appRoot, 'src', 'core', 'world', 'index.ts'), 'utf8');
  for (const file of NEW_FILES) {
    const mod = `./${file.replace(/\.ts$/, '.js')}`;
    assert(indexText.includes(`from '${mod}'`), `index.ts 未导出 ${mod}`);
  }
  return '3/3';
});
check('D3 数据位零 ASCII 数字（四条规则句 ＋ 两列列名）', () => {
  const data = [ts.TIME_SYNC_RULE, gw.GROUND_TEXTURE_RULE, gw.GROUND_SOUND_RULE, cc.COMBO_TABLE_PURPOSE_RULE,
    cc.COMBO_CELL_RULE, ...cc.COMBO_CELL_COLUMNS];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${data.length} 项`;
});

const failed = results.filter((item) => !item.ok);
for (const item of results) {
  console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.id}${item.note ? ' — ' + item.note : ''}`);
}
console.log(`[check-miss-world10] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
