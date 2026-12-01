#!/usr/bin/env node
/**
 * check-miss-world5.mjs —— **未见211·世界（第五组）机检**
 *
 * 被测对象＝`app/src/core/world/{interaction-updates,living-space,outdoors}.ts`
 * （**直读源件**：node 类型擦除；本单**不建 dist** —— 按本批约束由重建单统一重建）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD5_SRC` 指向沙盒副本（`_tmp/miss-world5/sandbox-N/`）即可复跑同一组判据
 * （驱动器 `_tmp/miss-world5/run-nc.mjs` 负责注入）。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD5_SRC);
const srcRoot = sandboxed ? path.resolve(process.env.MISS_WORLD5_SRC) : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILES = ['interaction-updates.ts', 'living-space.ts', 'outdoors.ts'];
const NEW_NAMES = [
  'INTERACTION_KINDS', 'InteractionKind', 'INTERACTION_KIND_COUNT', 'INTERACTION_WORLD_UPDATES',
  'NO_ENV_CHANGE_KIND', 'FILTER_OWNER_RULE', 'InteractionUpdateError',
  'assertInteractionKind', 'assertWorldUpdate',
  'LIVING_ZONES', 'LivingZone', 'ALL_SPACE_RULE', 'WHOLE_SPACE_RULE', 'EXAMPLE_DISCLAIMER',
  'LivingSpaceError', 'assertLivingZone', 'assertNoPositionTracking',
  'OUTDOOR_KINDS', 'OutdoorKind', 'OUTDOOR_KIND_COUNT', 'PURE_ENVIRONMENT_RULE',
  'OUTDOOR_EXAMPLE_DISCLAIMER', 'OutdoorsError', 'assertOutdoorKind', 'assertPureEnvironment',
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
const codeLines = (name) => srcText(name).split('\n').filter((l) => !/^\s*(\*|\/\*|\/\/)/.test(l));
const pin = (file, n, needle) => {
  const line = readFileSync(path.join(wsRoot, file), 'utf8').split('\n')[n - 1] ?? '';
  assert(line.includes(needle), `${file}:${String(n)} 不含「${needle}」，该行实读「${line.slice(0, 70)}」`);
  return '';
};

const inter = await import(pathToFileURL(path.join(srcRoot, 'interaction-updates.ts')).href);
const space = await import(pathToFileURL(path.join(srcRoot, 'living-space.ts')).href);
const outdoor = await import(pathToFileURL(path.join(srcRoot, 'outdoors.ts')).href);

const KINDS = ['生活用品添加', '生活用品减少', '投喂', '摸摸'];
const UPDATES = ['生活空间中生成对应物品', '移除对应物品', '生成食物', '不改变环境,只产生触碰事件'];
const ZONES = ['屋内', '过渡空间'];
const KINDS_OUT = ['远景', '水面', '天空', '开阔地面'];

// ── A 世界系统 §3.2 交互更新四类 ＋ 世界侧动作 ───────────────────────────
check('A1 四类逐字同序 ＋ 计数 4 ＋ 世界侧四行同序', () => {
  assert(JSON.stringify([...inter.INTERACTION_KINDS]) === JSON.stringify(KINDS), `读得 ${JSON.stringify([...inter.INTERACTION_KINDS])}`);
  assert(inter.INTERACTION_KIND_COUNT === 4, `计数＝${String(inter.INTERACTION_KIND_COUNT)}`);
  assert(JSON.stringify([...inter.INTERACTION_WORLD_UPDATES]) === JSON.stringify(UPDATES), '世界侧四行不符');
  return '4 类 ／ 4 动作';
});
check('A2 合法四类 ⇒ 不抛', () => { for (const k of KINDS) inter.assertInteractionKind(k); return ''; });
check('A3 未知名 ⇒ 真抛（L341–344 恰四类）', () => mustThrow(
  () => inter.assertInteractionKind('触碰'), '未知交互类型'));
check('A4 逐类动作配对 ⇒ 不抛（含摸摸＝不改变环境）', () => {
  for (const [i, k] of KINDS.entries()) inter.assertWorldUpdate(k, UPDATES[i]);
  assert(inter.NO_ENV_CHANGE_KIND === '摸摸', `NO_ENV_CHANGE_KIND＝${inter.NO_ENV_CHANGE_KIND}`);
  return '4/4';
});
check('A5 摸摸记成「生成食物」⇒ 真抛（L344「不改变环境」）', () => mustThrow(
  () => inter.assertWorldUpdate('摸摸', '生成食物'), '世界侧更新应为'));
check('A6 归属：过滤／拒绝／该谁出面全部见 §九（L346）', () => {
  assert(inter.FILTER_OWNER_RULE.includes('全部见 §九'), `文案＝${inter.FILTER_OWNER_RULE}`);
  return '';
});
check('A7 资产原样句在位（世界系统.md:337/341/342/343/344/346）', () => {
  pin('世界系统.md', 337, '## 3.2 交互更新:次元壁触发');
  pin('世界系统.md', 341, '| 生活用品添加 | 生活空间中生成对应物品 |');
  pin('世界系统.md', 342, '| 生活用品减少 | 移除对应物品 |');
  pin('世界系统.md', 343, '| 投喂 | 生成食物 |');
  pin('世界系统.md', 344, '| 摸摸 | **不改变环境**,只产生触碰事件 |');
  pin('世界系统.md', 346, '**过滤、拒绝、以及"该谁出面",全部见 §九。**');
  return '6/6';
});

// ── B 世界系统 §4.1 生活空间＝一个整体、位置不追踪 ───────────────────────
check('B1 两区域逐字同序', () => {
  assert(JSON.stringify([...space.LIVING_ZONES]) === JSON.stringify(ZONES), `读得 ${JSON.stringify([...space.LIVING_ZONES])}`);
  return '2 区';
});
check('B2 合法两区 ⇒ 不抛', () => { for (const z of ZONES) space.assertLivingZone(z); return ''; });
check('B3 实例名（卧室／阳台）⇒ 真抛（L359）', () => {
  mustThrow(() => space.assertLivingZone('卧室'), '未知生活空间区域');
  return mustThrow(() => space.assertLivingZone('阳台'), '未知生活空间区域');
});
check('B4 位置字段 ⇒ 真抛（L352「不细分位置」／L370「位置不追踪」）', () => {
  mustThrow(() => space.assertNoPositionTracking({ 位置: '阳台' }), '位置不追踪');
  return mustThrow(() => space.assertNoPositionTracking({ position: [0, 0] }), '位置不追踪');
});
check('B5 无位置字段 ⇒ 不抛', () => {
  space.assertNoPositionTracking({ 屋内: ['桌'], 过渡空间: ['吊椅'] });
  space.assertNoPositionTracking({});
  return '2/2';
});
check('B6 资产原样句在位（世界系统.md:352/356/357/359/368/370）', () => {
  pin('世界系统.md', 352, '## 4.1 生活空间:一个整体(**不细分位置**)');
  pin('世界系统.md', 356, '| **屋内** | 室内分区');
  pin('世界系统.md', 357, '| **过渡空间** | 连接屋内与外景的**过渡空间**,带固定家具');
  pin('世界系统.md', 359, '> 【示例】以下属于某个具体角色的实例,不是理论的一部分。');
  pin('世界系统.md', 368, '**一处住所加一个过渡空间就是全部生活空间。她不能离开住所走到外面去。**');
  pin('世界系统.md', 370, '**住所是一个整体空间。物品可以增减,位置不追踪。**');
  return '6/6';
});
check('B7 两条规则逐字（L368／L370）', () => {
  assert(space.ALL_SPACE_RULE.includes('一处住所加一个过渡空间就是全部生活空间'), 'ALL_SPACE_RULE 不符');
  assert(space.WHOLE_SPACE_RULE.includes('位置不追踪'), 'WHOLE_SPACE_RULE 不符');
  return '';
});

// ── C 世界系统 §4.2 外景四类 ＋ 纯环境 ──────────────────────────────────
check('C1 四类逐字同序 ＋ 计数 4', () => {
  assert(JSON.stringify([...outdoor.OUTDOOR_KINDS]) === JSON.stringify(KINDS_OUT), `读得 ${JSON.stringify([...outdoor.OUTDOOR_KINDS])}`);
  assert(outdoor.OUTDOOR_KIND_COUNT === 4, `计数＝${String(outdoor.OUTDOOR_KIND_COUNT)}`);
  return '4 类';
});
check('C2 合法四类 ⇒ 不抛', () => { for (const k of KINDS_OUT) outdoor.assertOutdoorKind(k); return ''; });
check('C3 实例名（山／海／沙滩）⇒ 真抛（L381）', () => {
  for (const k of ['山', '海', '沙滩']) mustThrow(() => outdoor.assertOutdoorKind(k), '未知外景景观');
  return '3/3';
});
check('C4 情绪呼应字段 ⇒ 真抛（L390「呼应发生在感知层」）', () => {
  mustThrow(() => outdoor.assertPureEnvironment({ 情绪: 'x' }), '外景是纯环境');
  return mustThrow(() => outdoor.assertPureEnvironment({ mood: 1 }), '外景是纯环境');
});
check('C5 纯环境字段（四类名）⇒ 不抛', () => {
  outdoor.assertPureEnvironment({ 远景: '山', 水面: '海', 天空: '云', 开阔地面: '沙滩' });
  outdoor.assertPureEnvironment({});
  return '2/2';
});
check('C6 资产原样句在位（世界系统.md:372/376/377/378/379/381/390）', () => {
  pin('世界系统.md', 372, '## 4.2 外景:可见但不可达');
  pin('世界系统.md', 376, '| 远景 | 远处地形');
  pin('世界系统.md', 377, '| 水面 | 潮汐、波浪、反光');
  pin('世界系统.md', 378, '| 天空 | 昼夜、月亮、星星、云层 |');
  pin('世界系统.md', 379, '| 开阔地面 | 住所下方延伸至水边的开阔地面 |');
  pin('世界系统.md', 381, '> 【示例】以下属于某个具体角色的实例,不是理论的一部分。');
  pin('世界系统.md', 390, '**外景是纯环境。** 它不呼应她的情绪——**呼应发生在感知层,而不是在世界里。**');
  return '7/7';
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
check('D3 三件代码行不含任何取值类数值（取值类不落）', () => {
  const banned = ['29.5', '6 小时', '35', '25', '5%', '0.05'];
  for (const file of NEW_FILES) {
    for (const line of codeLines(file)) {
      for (const token of banned) {
        const isLineRef = /世界系统\.md:\d+/.test(line) || /:\d{2,3}[`／／]/.test(line);
        if (isLineRef) continue;
        assert(!line.includes(token), `${file} 代码行出现取值类记号「${token}」`);
      }
    }
  }
  return '3 件 × 6 记号（行号引用行豁免）';
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id}${r.note ? ` — ${r.note}` : ''}`);
console.log(`[check-miss-world5] total=${String(results.length)} failed=${String(failed.length)}`);
process.exit(failed.length === 0 ? 0 : 1);
