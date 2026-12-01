#!/usr/bin/env node
/**
 * check-miss-world7.mjs —— **未见 211 · 世界（第七组）机检**
 *
 * 被测对象＝`app/src/core/world/{daypart-modulation,nature-visuals,season-hints}.ts`
 * （**直读源件**：node 类型擦除；本单**不自建 dist** —— 按全批约束由重建单统一重建）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD7_SRC` 指向沙盒副本（`_tmp/miss-world7/sandbox-N/`）即可复跑同一组判据
 * （驱动器 `_tmp/miss-world7/run-nc.mjs` 负责注入）。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD7_SRC);
const srcRoot = sandboxed ? path.resolve(process.env.MISS_WORLD7_SRC) : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILES = ['daypart-modulation.ts', 'nature-visuals.ts', 'season-hints.ts'];
const NEW_NAMES = [
  'DAYPART_MODULATION_COLUMNS', 'DAYPART_MODULATION_LANDING', 'DAYPART_MODULATION_ROW_COUNT',
  'DAYPART_MODULATION_ROWS', 'MODULATION_MARKS', 'assertDaypartModulation',
  'DaypartModulationRow', 'ModulationMark',
  'NATURE_VISUAL_FIELDS', 'NATURE_VISUAL_LANDINGS', 'NATURE_VISUAL_SHAPE', 'WATER_ABSENT_RULE',
  'WATER_MAY_BE_ABSENT', 'assertNatureVisuals', 'waterPresence', 'NatureVisualField',
  'SEASON_HINTS', 'SEASON_HINT_LANDING', 'SEASON_HINT_ROLE', 'SEASON_HINT_SET_SIZE',
  'assertSeasonHint', 'SeasonHint',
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
    return message.slice(0, 40);
  }
  throw new Error(`预期真抛，但没有抛（缺「${needle}」）`);
};
const srcText = (name) => readFileSync(path.join(srcRoot, name), 'utf8');
const assetLine = (file, n) => readFileSync(path.join(wsRoot, file), 'utf8').split('\n')[n - 1] ?? '';
const pin = (file, n, needle) => {
  const line = assetLine(file, n);
  assert(line.includes(needle), `${file}:${String(n)} 不含「${needle}」，该行实读「${line.slice(0, 70)}」`);
  return '';
};

const day = await import(pathToFileURL(path.join(srcRoot, 'daypart-modulation.ts')).href);
const nature = await import(pathToFileURL(path.join(srcRoot, 'nature-visuals.ts')).href);
const season = await import(pathToFileURL(path.join(srcRoot, 'season-hints.ts')).href);

const COLUMNS = ['唤醒基线', '句长', '自我暴露'];
const MARKS = ['↓↓', '↓', '↑', '——'];
const SLOTS = ['凌晨', '深夜', '清晨', '上午 / 中午', '下午', '傍晚', '夜晚'];
const SEGMENT_NAMES = ['凌晨', '清晨', '上午', '中午', '下午', '傍晚', '夜晚', '深夜'];
const FIELDS = ['distant', 'water', 'ground'];
const HINTS = ['四季温和', '四季分明', '昼短夜长', '四季都有'];

// ── A 世界系统 §2.4 乙 昼夜八段调制表（只记号、无幅度）────────────────────
check('A1 三列逐字同序 ＋ 记号词表逐字同序', () => {
  assert(JSON.stringify([...day.DAYPART_MODULATION_COLUMNS]) === JSON.stringify(COLUMNS), `读得 ${JSON.stringify([...day.DAYPART_MODULATION_COLUMNS])}`);
  assert(JSON.stringify([...day.MODULATION_MARKS]) === JSON.stringify(MARKS), `读得 ${JSON.stringify([...day.MODULATION_MARKS])}`);
  return '';
});
check('A2 七行时段列逐字同序 ＋ 行数常量 7', () => {
  assert(JSON.stringify(day.DAYPART_MODULATION_ROWS.map((r) => r.slot)) === JSON.stringify(SLOTS), `读得 ${JSON.stringify(day.DAYPART_MODULATION_ROWS.map((r) => r.slot))}`);
  assert(day.DAYPART_MODULATION_ROW_COUNT === 7, `行数常量＝${String(day.DAYPART_MODULATION_ROW_COUNT)}`);
  return '7 行';
});
check('A3 七行逐行对资产 L193–L199 钉住（时段＋跨度＋三个记号）', () => {
  for (const [i, row] of day.DAYPART_MODULATION_ROWS.entries()) {
    const n = 193 + i;
    const line = assetLine('世界系统.md', n);
    assert(line.includes(row.slot), `L${String(n)} 不含时段「${row.slot}」：${line}`);
    assert(row.span.length === 0 || line.includes(row.span), `L${String(n)} 不含跨度「${row.span}」：${line}`);
    for (const mark of [row.wakeBaseline, row.sentenceLength, row.selfDisclosure]) {
      assert(line.includes(mark), `L${String(n)} 不含记号「${mark}」：${line}`);
    }
  }
  return '7/7 行';
});
check('A4 展开后＝§6.2 八段名（读 L526–L533 第一列；集合相等）', () => {
  const fromAsset = [];
  for (let n = 526; n <= 533; n += 1) fromAsset.push(assetLine('世界系统.md', n).split('|')[1].trim());
  assert(JSON.stringify(fromAsset) === JSON.stringify(SEGMENT_NAMES), `资产八段名读得 ${JSON.stringify(fromAsset)}`);
  const fromRows = day.DAYPART_MODULATION_ROWS.flatMap((r) => r.slot.split('/').map((s) => s.trim()));
  const sorted = (list) => [...list].sort();
  assert(JSON.stringify(sorted(fromRows)) === JSON.stringify(sorted(fromAsset)), `表体展开＝${JSON.stringify(fromRows)}`);
  return `${String(fromRows.length)} 段`;
});
check('A5 合法表 ⇒ 不抛', () => { day.assertDaypartModulation(day.DAYPART_MODULATION_ROWS); return ''; });
check('A6 未知记号（↑↑）⇒ 真抛', () => {
  const rows = day.DAYPART_MODULATION_ROWS.map((r) => ({ ...r }));
  rows[0].wakeBaseline = '↑↑';
  return mustThrow(() => day.assertDaypartModulation(rows), '不在 L193–L199 出现过的记号内');
});
check('A7 记号位填数字（↓2）⇒ 真抛（资产只给记号、未给幅度）', () => {
  const rows = day.DAYPART_MODULATION_ROWS.map((r) => ({ ...r }));
  rows[1].sentenceLength = '↓2';
  return mustThrow(() => day.assertDaypartModulation(rows), '未给幅度');
});
check('A8 少一行（6 行）⇒ 真抛', () => mustThrow(
  () => day.assertDaypartModulation(day.DAYPART_MODULATION_ROWS.slice(0, 6)), '应为 7 行'));
check('A9 资产原样句在位（世界系统.md:187/189/191/193/199/535）', () => {
  pin('世界系统.md', 187, '### 乙 · 时段(昼夜八段)');
  pin('世界系统.md', 189, '**落点是「明暗节律」——它调的是清醒程度和话的长短。**');
  pin('世界系统.md', 191, '| 时段 | 唤醒基线 | 句长 | 自我暴露 |');
  pin('世界系统.md', 193, '| **凌晨**(00–05) | **↓↓** | **↓** | **↑** |');
  pin('世界系统.md', 199, '| **夜晚**(19–22) | **↓** | —— | —— |');
  pin('世界系统.md', 535, '### 落点:**见 2.4 乙**');
  return '6/6';
});
check('A10 落点句逐字（L189）', () => {
  assert(day.DAYPART_MODULATION_LANDING.includes('明暗节律'), `文案＝${day.DAYPART_MODULATION_LANDING}`);
  return '';
});

// ── B 世界预设库 §六 自然侧三可视字段 ＋ 世界标签库「水面可为无」──────────
check('B1 三字段逐字同序', () => {
  assert(JSON.stringify([...nature.NATURE_VISUAL_FIELDS]) === JSON.stringify(FIELDS), `读得 ${JSON.stringify([...nature.NATURE_VISUAL_FIELDS])}`);
  return '3 字段';
});
check('B2 形态＋三条落点逐字（WP L59–L61 第三／四列）', () => {
  assert(nature.NATURE_VISUAL_SHAPE === '一条描述', `形态＝${nature.NATURE_VISUAL_SHAPE}`);
  const land = nature.NATURE_VISUAL_LANDINGS;
  assert(land.distant === '§4.2 远景' && land.water === '§4.2 水面' && land.ground === '§4.2 开阔地面', `读得 ${JSON.stringify(land)}`);
  return '1＋3';
});
check('B3 资产原样句在位（世界预设库.md:59/60/61/62 ＋ 世界标签库.md:32/60/61）', () => {
  pin('世界预设库.md', 59, '| 三 | `distant` | 一条描述 —— **远处地形** | §4.2 远景 |');
  pin('世界预设库.md', 60, '| 四 | `water` | 一条描述 —— **水面**;可为"无" | §4.2 水面 |');
  pin('世界预设库.md', 61, '| 五 | `ground` | 一条描述 —— **开阔地面** | §4.2 开阔地面 |');
  pin('世界标签库.md', 32, '**`water`** —— 水面:**有**,而且很大。');
  pin('世界标签库.md', 60, '**`water`** —— 水面:**无。**');
  pin('世界标签库.md', 61, '潮汐那一条将从感知层抓取面上消失。');
  return '6/6';
});
check('B4 水面「有」／「无」判读（三类正文各一）', () => {
  assert(nature.waterPresence('**无。**') === '无', '「无。」应读成 无');
  assert(nature.waterPresence('**有**,而且很大。') === '有', '「有…」应读成 有');
  assert(nature.waterPresence('**有,且长时间是固体的**。') === '有', '「有,且…」应读成 有');
  return '3/3';
});
check('B5 空描述 ⇒ 真抛', () => mustThrow(() => nature.waterPresence(''), '不得为空'));
check('B6 合法三字段块（含 water:「无。」）⇒ 不抛', () => {
  nature.assertNatureVisuals({ distant: '地平线很低', water: '**无。**', ground: '大片连着的同一质地' });
  nature.assertNatureVisuals({ distant: 'x', water: 'y', ground: 'z' });
  return '2/2';
});
check('B7 多字段（sky）／缺字段（ground）／空描述 ⇒ 各真抛', () => {
  mustThrow(() => nature.assertNatureVisuals({ distant: 'a', water: 'b', ground: 'c', sky: 'd' }), '多出');
  mustThrow(() => nature.assertNatureVisuals({ distant: 'a', water: 'b' }), '缺');
  return mustThrow(() => nature.assertNatureVisuals({ distant: 'a', water: '', ground: 'c' }), '不得为空');
});
check('B8 「可为无」＋「无带来的后果」两句逐字在位', () => {
  assert(nature.WATER_MAY_BE_ABSENT === '可为"无"', `文案＝${nature.WATER_MAY_BE_ABSENT}`);
  assert(nature.WATER_ABSENT_RULE.includes('从感知层抓取面上消失'), `文案＝${nature.WATER_ABSENT_RULE}`);
  return '';
});

// ── C 世界标签库 §一 season_hint 四值 ────────────────────────────────────
check('C1 四值逐字同序 ＋ 计数 4', () => {
  assert(JSON.stringify([...season.SEASON_HINTS]) === JSON.stringify(HINTS), `读得 ${JSON.stringify([...season.SEASON_HINTS])}`);
  assert(season.SEASON_HINT_SET_SIZE === 4, `计数＝${String(season.SEASON_HINT_SET_SIZE)}`);
  return '4 值';
});
check('C2 资产原样句在位（世界标签库.md:22/52/81/109 ＋ 世界预设库.md:62）', () => {
  pin('世界标签库.md', 22, '| `season_hint` | **四季温和**,温差小 |');
  pin('世界标签库.md', 52, '| `season_hint` | **四季分明**,温差大 |');
  pin('世界标签库.md', 81, '| `season_hint` | **昼短夜长**;冬季极长 |');
  pin('世界标签库.md', 109, '| `season_hint` | **四季都有**,但温差随时段变 |');
  pin('世界预设库.md', 62, '| 六 | `season_hint` | **起始季节倾向** | 定 `h₀` 落在年内哪一段 |');
  return '5/5';
});
check('C3 合法四值 ⇒ 不抛', () => { for (const h of HINTS) season.assertSeasonHint(h); return ''; });
check('C4 未知名（四季如春）⇒ 真抛', () => mustThrow(() => season.assertSeasonHint('四季如春'), '未知季节倾向'));
check('C5 作用＋落点两句逐字（WP L62）', () => {
  assert(season.SEASON_HINT_ROLE.includes('起始季节倾向'), `文案＝${season.SEASON_HINT_ROLE}`);
  assert(season.SEASON_HINT_LANDING.includes('落在年内哪一段'), `文案＝${season.SEASON_HINT_LANDING}`);
  return '';
});

// ── D 件内卫生／不重复／零数值 ──────────────────────────────────────────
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
          const re = new RegExp(`^export (?:const|function|class|interface|type) ${name}\\b`, 'm');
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
check('D3 数据位零数字（记号／字段名／落点／倾向名；跨度是资产时刻文本，逐字豁免）', () => {
  for (const mark of day.MODULATION_MARKS) assert(!/\d/.test(mark), `记号含数字：${mark}`);
  for (const row of day.DAYPART_MODULATION_ROWS) {
    for (const mark of [row.wakeBaseline, row.sentenceLength, row.selfDisclosure]) assert(!/\d/.test(mark), `记号含数字：${mark}`);
  }
  for (const field of nature.NATURE_VISUAL_FIELDS) assert(!/\d/.test(field), `字段名含数字：${field}`);
  for (const hint of season.SEASON_HINTS) assert(!/\d/.test(hint), `倾向名含数字：${hint}`);
  for (const landing of Object.values(nature.NATURE_VISUAL_LANDINGS)) {
    assert(!/\d/.test(landing.replace(/§4\.2/g, '')), `落点串含数字：${landing}`);
  }
  return '4 组数据位';
});
check('D4 桶导出在位（core/world/index.ts 追加，未删原导出）', () => {
  const barrel = readFileSync(path.join(appRoot, 'src', 'core', 'world', 'index.ts'), 'utf8');
  for (const name of ['assertDaypartModulation', 'assertNatureVisuals', 'assertSeasonHint', 'waterPresence']) {
    assert(barrel.includes(name), `桶里缺 ${name}`);
  }
  assert(barrel.includes('OUTDOOR_KINDS') && barrel.includes('LIVING_ZONES') && barrel.includes('INTERACTION_KINDS'), '桶里原有导出被删');
  return '4 名在桶';
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id}${r.note ? ` — ${r.note}` : ''}`);
console.log(`[check-miss-world7] total=${String(results.length)} failed=${String(failed.length)}`);
process.exit(failed.length === 0 ? 0 : 1);
