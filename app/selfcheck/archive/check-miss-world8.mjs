#!/usr/bin/env node
/**
 * check-miss-world8.mjs —— **未见 211 · 世界（第八组）机检**
 *
 * 被测对象＝`app/src/core/world/{civ-rooms,orthogonal-sides,library-status}.ts`
 * （**直读源件**：node 类型擦除；本单**不自建 dist** —— 按全批约束由重建单统一重建）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD8_SRC` 指向沙盒副本（`_tmp/miss-world8/sandbox-N/`）即可复跑
 * 同一组判据（驱动器 `_tmp/miss-world8/run-nc.mjs` 负责注入）。
 * 机检比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD8_SRC);
const srcRoot = sandboxed ? path.resolve(process.env.MISS_WORLD8_SRC) : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILES = ['civ-rooms.ts', 'orthogonal-sides.ts', 'library-status.ts'];
const NEW_NAMES = [
  'CIV_ROOM_FIELDS', 'CIV_ROOM_LANDINGS', 'CIV_ROOM_SHAPES', 'assertCivRoomEntry', 'assertCivRoomField',
  'assertCivRoomsSet', 'PRODUCT_COUNT_RULE', 'PRODUCT_FREEDOM_RULE', 'SIDES', 'SIDE_BOUNDARY_RULE',
  'SIDE_ROWS', 'THRESHOLD_FINAL_RULE', 'THRESHOLD_OWNER_RULE', 'THRESHOLD_SHARED_RULE', 'assertSideName',
  'assertThresholdNeedsBoth', 'IDENTITY_FREE', 'LIBRARY_IS', 'LIBRARY_IS_NOT', 'LIBRARY_STATUS_KEYS',
  'assertIdentityFree', 'assertLibraryStatus',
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
const norm = (s) => String(s).replace(/[\s*`|]/g, '');
const srcText = (name) => readFileSync(path.join(srcRoot, name), 'utf8');
const assetLine = (file, n) => readFileSync(path.join(wsRoot, file), 'utf8').split('\n')[n - 1] ?? '';
const pin = (file, n, needle) => {
  assert(assetLine(file, n).includes(needle),
    `${file}:${String(n)} 不含「${needle}」，该行实读「${assetLine(file, n).slice(0, 70)}」`);
  return '';
};
const onLine = (file, n, quoted) => {
  assert(norm(assetLine(file, n)).includes(norm(quoted)),
    `${file}:${String(n)} 不含「${quoted}」(剥记号后)，该行实读「${assetLine(file, n).slice(0, 80)}」`);
  return '';
};

const civ = await import(pathToFileURL(path.join(srcRoot, 'civ-rooms.ts')).href);
const orth = await import(pathToFileURL(path.join(srcRoot, 'orthogonal-sides.ts')).href);
const lib = await import(pathToFileURL(path.join(srcRoot, 'library-status.ts')).href);

const FIELDS = ['rooms', 'threshold', 'threshold_fixtures'];
const KEYS = ['它是什么', '它不是什么', '角色无关', '加权', '上游', '下游'];
const OK_STATUS = {
  它是什么: lib.LIBRARY_IS, 它不是什么: lib.LIBRARY_IS_NOT, 角色无关: lib.IDENTITY_FREE,
  加权: '事件带权重', 上游: '世界预设库', 下游: '世界系统',
};

// ── A `世界预设库.md` §六 人文侧三字段（rooms／threshold／threshold_fixtures）──────
check('A1 三字段逐字同序', () => {
  assert(JSON.stringify([...civ.CIV_ROOM_FIELDS]) === JSON.stringify(FIELDS), `读得 ${JSON.stringify([...civ.CIV_ROOM_FIELDS])}`);
  return '3 字段';
});
/** 取 `世界预设库.md` §六 表行的第 n 列（`| 一 | field | 形态 | 落点 |` ⇒ i＝3／4）。 */
const cell = (n, i) => {
  const parts = assetLine('世界预设库.md', n).split('|');
  assert(parts.length === 6, `L${String(n)} 不是四列表行：${assetLine('世界预设库.md', n)}`);
  return parts[i];
};
check('A2 三条形态**整格相等**对 L84–L86 第三列（剥记号后）', () => {
  for (const [i, field] of FIELDS.entries()) {
    const n = 84 + i;
    assert(cell(n, 2).includes(`\`${field}\``), `L${String(n)} 第二列不含字段名 ${field}：${cell(n, 2)}`);
    assert(norm(cell(n, 3)) === norm(civ.CIV_ROOM_SHAPES[field]), `L${String(n)} 形态格＝「${cell(n, 3)}」`);
  }
  return '3/3';
});
check('A3 三条落点**整格相等**对 L84–L86 第四列（剥记号后）', () => {
  for (const [i, field] of FIELDS.entries()) {
    assert(norm(cell(84 + i, 4)) === norm(civ.CIV_ROOM_LANDINGS[field]), `L${String(84 + i)} 落点格＝「${cell(84 + i, 4)}」`);
  }
  return '3/3';
});
check('A4 资产原样句按行在位（世界预设库.md:84/85/86）', () => {
  pin('世界预设库.md', 84, '| 二 | `rooms` | **屋内分区清单**,每条 = 名字 + 一句描述 | §4.1 屋内 |');
  pin('世界预设库.md', 85, '| 三 | `threshold` | **过渡空间** = 名字 + 一句描述 | §4.1 过渡空间 |');
  pin('世界预设库.md', 86, '| 四 | `threshold_fixtures` | **该空间里的固定家具清单** | §4.1 |');
  return '3/3';
});
check('A5 rooms／threshold 条目＝名字＋描述两格：合法不抛、单格／空格／三格真抛', () => {
  civ.assertCivRoomEntry('rooms', ['客厅', '对着海的一间']);
  civ.assertCivRoomEntry('threshold', ['阳台', '能看见外面']);
  mustThrow(() => civ.assertCivRoomEntry('rooms', ['客厅']), '名字 + 一句描述');
  mustThrow(() => civ.assertCivRoomEntry('threshold', ['阳台', '  ']), '两格非空');
  return mustThrow(() => civ.assertCivRoomEntry('rooms', ['a', 'b', 'c']), '两格非空');
});
check('A6 threshold_fixtures 条目：非空不抛、空串真抛', () => {
  civ.assertCivRoomEntry('threshold_fixtures', '一张木桌');
  return mustThrow(() => civ.assertCivRoomEntry('threshold_fixtures', ''), '固定家具清单');
});
check('A7 三字段块：齐三不抛、缺一真抛、多一（events_civ）真抛', () => {
  civ.assertCivRoomsSet({ rooms: [], threshold: [], threshold_fixtures: [] });
  mustThrow(() => civ.assertCivRoomsSet({ rooms: [], threshold: [] }), '缺人文侧字段');
  return mustThrow(() => civ.assertCivRoomsSet({ rooms: [], threshold: [], threshold_fixtures: [], events_civ: [] }), '未知人文侧字段');
});
check('A8 未知字段名（contents）真抛', () => mustThrow(() => civ.assertCivRoomField('contents'), '未知人文侧字段'));

// ── B `世界预设库.md` §一／§二 正交切分＋唯一合看处（threshold）──────────────────
check('B1 三条结构句逐字对 L21／L22／L34', () => {
  onLine('世界预设库.md', 21, orth.PRODUCT_FREEDOM_RULE);
  onLine('世界预设库.md', 22, orth.PRODUCT_COUNT_RULE);
  return onLine('世界预设库.md', 34, orth.SIDE_BOUNDARY_RULE);
});
check('B2 四行两侧逐字对 L38–L41（每行两列各一）', () => {
  assert(orth.SIDE_ROWS.length === 4, `行数＝${String(orth.SIDE_ROWS.length)}`);
  for (const [i, row] of orth.SIDE_ROWS.entries()) {
    const n = 38 + i;
    onLine('世界预设库.md', n, row.nature);
    onLine('世界预设库.md', n, row.civic);
  }
  return '4 行 × 两侧';
});
check('B3 合看三句逐字对 L43／L45／L47', () => {
  onLine('世界预设库.md', 43, orth.THRESHOLD_SHARED_RULE);
  onLine('世界预设库.md', 45, orth.THRESHOLD_OWNER_RULE);
  return onLine('世界预设库.md', 47, orth.THRESHOLD_FINAL_RULE);
});
check('B4 threshold 须两组共同决定：两侧齐不抛、任一侧缺真抛', () => {
  orth.assertThresholdNeedsBoth('名字与家具', '它面对着什么');
  mustThrow(() => orth.assertThresholdNeedsBoth('', '它面对着什么'), '不由任何一组单独决定');
  return mustThrow(() => orth.assertThresholdNeedsBoth('名字与家具', '   '), '两侧都不得为空');
});
check('B5 组名守卫：自然／人文不抛、门外真抛', () => {
  orth.assertSideName('自然'); orth.assertSideName('人文');
  return mustThrow(() => orth.assertSideName('门外'), '未知组名');
});

// ── C `世界标签库.md` §四 本文状态＋角色无关 ───────────────────────────────────
check('C1 六键逐字同序', () => {
  assert(JSON.stringify([...lib.LIBRARY_STATUS_KEYS]) === JSON.stringify(KEYS), `读得 ${JSON.stringify([...lib.LIBRARY_STATUS_KEYS])}`);
  return '6 键';
});
check('C2 三条状态句逐字对 L297／L298／L299', () => {
  onLine('世界标签库.md', 297, lib.LIBRARY_IS);
  onLine('世界标签库.md', 298, lib.LIBRARY_IS_NOT);
  return onLine('世界标签库.md', 299, lib.IDENTITY_FREE);
});
check('C3 状态表：合法不抛；缺键／多键／空值／角色无关改字各真抛', () => {
  lib.assertLibraryStatus(OK_STATUS);
  const drop = { ...OK_STATUS }; delete drop.加权;
  mustThrow(() => lib.assertLibraryStatus(drop), '缺状态键');
  mustThrow(() => lib.assertLibraryStatus({ ...OK_STATUS, 备注: 'x' }), '未知状态键');
  mustThrow(() => lib.assertLibraryStatus({ ...OK_STATUS, 上游: ' ' }), '不得为空');
  return mustThrow(() => lib.assertLibraryStatus({ ...OK_STATUS, 角色无关: '有关' }), '角色无关须逐字为');
});
check('C4 角色无关守卫：干净条目不抛；含标记真抛；标记清单空真抛', () => {
  lib.assertIdentityFree(['灯塔', '海边的公寓'], ['依恋', '人格']);
  mustThrow(() => lib.assertIdentityFree(['她的依恋类型'], ['依恋']), '含身份标记');
  return mustThrow(() => lib.assertIdentityFree(['灯塔'], []), '身份标记清单不得为空');
});

// ── D 件内卫生／不重复／零数值 ────────────────────────────────────────────────
check('D1 三件零 import（自足）', () => {
  for (const file of NEW_FILES) {
    const text = srcText(file);
    assert(!/^\s*import\s/m.test(text), `${file} 出现 import`);
    assert(!/\bwriteFileSync\b|\bcreateWriteStream\b|\bprocess\.stdout\b/.test(text), `${file} 出现写路径`);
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
          if (new RegExp(`^export (?:const|function|class|interface|type) ${name}\\b`, 'm').test(text)) {
            hits.set(name, [...(hits.get(name) ?? []), path.relative(appRoot, full)]);
          }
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
check('D3 数据位零数字（字段名／组名／状态键／形态与结构句，§4.1 落点逐字豁免）', () => {
  const noDigit = (label, text) => assert(!/\d/.test(String(text).replace(/§4\.1/g, '')), `${label} 含数字：${text}`);
  for (const field of FIELDS) noDigit('字段名', field);
  for (const key of KEYS) noDigit('状态键', key);
  for (const side of orth.SIDES) noDigit('组名', side);
  for (const field of FIELDS) noDigit(`形态(${field})`, civ.CIV_ROOM_SHAPES[field]);
  for (const rule of [orth.PRODUCT_FREEDOM_RULE, orth.PRODUCT_COUNT_RULE, orth.SIDE_BOUNDARY_RULE,
    orth.THRESHOLD_SHARED_RULE, orth.THRESHOLD_OWNER_RULE, orth.THRESHOLD_FINAL_RULE,
    lib.LIBRARY_IS, lib.LIBRARY_IS_NOT, lib.IDENTITY_FREE]) noDigit('结构句', rule);
  return '4 组数据位';
});
check('D4 桶导出在位（core/world/index.ts 追加，未删原导出）', () => {
  const barrel = readFileSync(path.join(appRoot, 'src', 'core', 'world', 'index.ts'), 'utf8');
  for (const name of ['assertCivRoomsSet', 'assertThresholdNeedsBoth', 'assertIdentityFree']) {
    assert(barrel.includes(name), `桶里缺 ${name}`);
  }
  assert(barrel.includes('OUTDOOR_KINDS') && barrel.includes('LIVING_ZONES') && barrel.includes('INTERACTION_KINDS'), '桶里原有导出被删');
  return '3 名在桶';
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id}${r.note ? ` — ${r.note}` : ''}`);
console.log(`[check-miss-world8] total=${String(results.length)} failed=${String(failed.length)}`);
process.exit(failed.length === 0 ? 0 : 1);
