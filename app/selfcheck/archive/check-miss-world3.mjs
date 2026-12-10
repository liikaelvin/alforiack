#!/usr/bin/env node
/**
 * check-miss-world3.mjs —— **未见211·世界（第三组）机检**
 *
 * 被测对象＝`app/src/core/world/{preset-sides,event-pool,periodic}.ts`（**直读源件**：node24 类型擦除；
 * 本单**不建 dist** —— 按本批约束由 `rebuild-gate2` 统一重建）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD3_SRC` 指向沙盒副本（`_tmp/miss-world3/sandbox/`）即可复跑同一组判据。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD3_SRC);
const srcRoot = sandboxed ? path.resolve(process.env.MISS_WORLD3_SRC) : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILES = ['preset-sides.ts', 'event-pool.ts', 'periodic.ts'];
const NEW_NAMES = [
  'SIDE_RULE', 'NATURE_SIDE_FIELDS', 'CIV_SIDE_FIELDS', 'assertPresetSides', 'PresetSides',
  'EVENT_POOL_RULE', 'SKY_NOT_FROM_SIDES', 'SKY_ITEM', 'mergeEventPool', 'assertNoSkyInSides',
  'DERIVED_NOT_EVENT', 'THRESHOLD_RULE', 'PERIODIC_LANDING', 'assertDerivedNotEvent', 'crossedThreshold',
  'PeriodicTrace',
];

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
    return message;
  }
  throw new Error(`预期真抛，但没有抛（缺「${needle}」）`);
};
const srcText = (name) => readFileSync(path.join(srcRoot, name), 'utf8');
const codeLines = (name) => srcText(name).split('\n').filter((l) => !/^\s*(\*|\/\*|\/\/)/.test(l));
const assetLine = (file, n) => (readFileSync(path.join(wsRoot, file), 'utf8').split('\n')[n - 1] ?? '');
const pin = (file, n, needle) => {
  const line = assetLine(file, n);
  assert(line.includes(needle), `${file}:${String(n)} 不含「${needle}」，该行实读「${line.slice(0, 70)}」`);
  return '';
};

const sides = await import(pathToFileURL(path.join(srcRoot, 'preset-sides.ts')).href);
const pool = await import(pathToFileURL(path.join(srcRoot, 'event-pool.ts')).href);
const periodic = await import(pathToFileURL(path.join(srcRoot, 'periodic.ts')).href);

const NATURE6 = ['climate', 'distant', 'water', 'ground', 'season_hint', 'events_nature'];
const CIV4 = ['rooms', 'threshold', 'threshold_fixtures', 'events_civ'];

// ── A 世界预设库 §五 分侧 ───────────────────────────────────────────────
check('A1 两侧字段清单逐字同序', () => {
  assert(JSON.stringify([...sides.NATURE_SIDE_FIELDS]) === JSON.stringify(NATURE6), '自然侧 6 字段不符');
  assert(JSON.stringify([...sides.CIV_SIDE_FIELDS]) === JSON.stringify(CIV4), '人文侧 4 字段不符');
  return `自然${String(NATURE6.length)}／人文${String(CIV4.length)}`;
});
check('A2 合法两侧 ⇒ 不抛', () => {
  sides.assertPresetSides({ nature: NATURE6, civ: CIV4 });
  return '';
});
check('A3 自然侧写对方字段 ⇒ 真抛（L119）', () => mustThrow(
  () => sides.assertPresetSides({ nature: [...NATURE6, 'rooms'], civ: CIV4 }), '不许给对方那一侧写值'));
check('A4 人文侧写对方字段 ⇒ 真抛（L119）', () => mustThrow(
  () => sides.assertPresetSides({ nature: NATURE6, civ: [...CIV4, 'climate'] }), '不许给对方那一侧写值'));
check('A5 缺一个字段 ⇒ 真抛', () => mustThrow(
  () => sides.assertPresetSides({ nature: NATURE6.filter((f) => f !== 'ground'), civ: CIV4 }), '缺字段'));
check('A6 多一个非本侧字段 ⇒ 真抛', () => mustThrow(
  () => sides.assertPresetSides({ nature: [...NATURE6, 'zzz'], civ: CIV4 }), '多出字段'));
check('A7 资产原样句在位（世界预设库.md:105/109/110/118/119）', () => {
  pin('世界预设库.md', 105, '两组管的字段不重叠');
  pin('世界预设库.md', 109, '`events_nature`');
  pin('世界预设库.md', 110, '`threshold_fixtures`');
  pin('世界预设库.md', 118, '两组标签都不许给对方那一侧写值');
  pin('世界预设库.md', 119, '人文标签里不许出现"天气"');
  return '5/5';
});

// ── B 世界预设库 §五 步骤四／五 ────────────────────────────────────────
check('B1 事件池＝两清单并集（保序）', () => {
  const merged = [...pool.mergeEventPool(['落雨', '霜'], ['有人来过'])];
  assert(JSON.stringify(merged) === JSON.stringify(['落雨', '霜', '有人来过']), `读得 ${JSON.stringify(merged)}`);
  return merged.join('+');
});
check('B2 两侧同名 ⇒ 只留一个（∪）', () => {
  const merged = [...pool.mergeEventPool(['落雨', '霜'], ['霜'])];
  assert(JSON.stringify(merged) === JSON.stringify(['落雨', '霜']), `读得 ${JSON.stringify(merged)}`);
  return '';
});
check('B3 空条目 ⇒ 真抛', () => mustThrow(() => pool.mergeEventPool(['落雨', ''], []), '非空字符串'));
check('B4 侧里出现「天空」⇒ 真抛（L113）', () => mustThrow(
  () => pool.assertNoSkyInSides(['落雨'], ['天空']), '不来自任何一组'));
check('B5 两侧都不含「天空」⇒ 不抛', () => { pool.assertNoSkyInSides(['落雨'], ['有人来过']); return ''; });
check('B6 资产原样句在位（世界预设库.md:112/113）', () => {
  pin('世界预设库.md', 112, '事件池 = `events_nature` ∪ `events_civ`');
  pin('世界预设库.md', 113, '不来自任何一组');
  return '2/2';
});

// ── C 世界系统 §7.1 周期量 ─────────────────────────────────────────────
check('C1 分居线上两侧 ⇒ true', () => {
  assert(periodic.crossedThreshold(0.4, 0.9, 0.7) === true, '升向跨线没判 true');
  assert(periodic.crossedThreshold(0.9, 0.4, 0.7) === true, '降向跨线没判 true');
  return '升/降 true';
});
check('C2 同侧 ⇒ false', () => {
  assert(periodic.crossedThreshold(0.2, 0.4, 0.7) === false, '同侧误判 true');
  return '';
});
check('C3 恰落在线上 ⇒ 真抛（L576 未载「等于」属哪侧）', () => mustThrow(
  () => periodic.crossedThreshold(0.4, 0.7, 0.7), '恰落在线上'));
check('C4 性质不是「推导」⇒ 真抛（L565）', () => mustThrow(
  () => periodic.assertDerivedNotEvent([{ name: '潮位', trigger: '按各自周期', kind: '事件' }]), '不是事件'));
check('C5 合法周期行 ⇒ 不抛', () => {
  periodic.assertDerivedNotEvent([{ name: '潮位', trigger: '按各自周期', kind: periodic.DERIVED_NOT_EVENT }]);
  return '';
});
check('C6 空表 ⇒ 真抛', () => mustThrow(() => periodic.assertDerivedNotEvent([]), '不得为空'));
check('C7 资产原样句在位（世界系统.md:565/576/584）＋示例免责句:567', () => {
  pin('世界系统.md', 565, '(纯函数,不产生事件)');
  pin('世界系统.md', 576, '跨过某个阈值');
  pin('世界系统.md', 584, '跨阈值时的「注意到的变化」');
  pin('世界系统.md', 567, '不是理论的一部分');
  return '4/4';
});
check('C8 示例行的具体周期未落进三件（代码行）', () => {
  const banned = ['29.5', '每约 6 小时', '日出', '涨潮'];
  for (const file of NEW_FILES) {
    for (const [i, line] of codeLines(file).entries()) {
      for (const token of banned) assert(!line.includes(token), `${file} 代码行出现示例值「${token}」`);
      void i;
    }
  }
  return '4 个示例记号 × 3 件代码行 0 命中';
});

// ── D 件内卫生／不重复 ────────────────────────────────────────────────
check('D1 三件零 import（自足）', () => {
  for (const file of NEW_FILES) {
    const text = srcText(file);
    assert(!/^\s*import\s/m.test(text), `${file} 出现 import`);
    assert(!text.includes("from '"), `${file} 出现 from '…'`);
  }
  return '3/3';
});
check('D2 新增导出名在 app/src 内只有一处定义', () => {
  if (sandboxed) return '沙盒模式（跳过全局重名扫描）';
  const hits = new Map();
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith('.ts')) {
        const text = readFileSync(full, 'utf8');
        for (const name of NEW_NAMES) {
          const re = new RegExp(`^export (?:const|function|interface|type) ${name}\\b`, 'm');
          if (re.test(text)) hits.set(name, [...(hits.get(name) ?? []), path.relative(appRoot, full)]);
        }
      }
    }
  };
  walk(path.join(appRoot, 'src'));
  for (const name of NEW_NAMES) {
    const where = hits.get(name) ?? [];
    assert(where.length === 1 && NEW_FILES.some((f) => where[0].endsWith(f)), `${name} 定义处＝${JSON.stringify(where)}`);
  }
  return `${String(NEW_NAMES.length)} 名 × 各 1 处`;
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id}${r.note ? ` — ${r.note}` : ''}`);
console.log(`[check-miss-world3] total=${String(results.length)} failed=${String(failed.length)}`);
process.exit(failed.length === 0 ? 0 : 1);
