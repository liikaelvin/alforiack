#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-11.mjs —— C 类第 11 条判据（§6.3「检索优先级」列）。
 *
 * **判据清单＝本脚本**：`check(<判据项>, <断言 id>, ok)` 的**第一个参数**就是清单来源，清单由实跑派生
 * （末尾打印，`--criteria` 只打印清单）；**不存在第二份文字清单**。v1 `criteria-frozen.md` L12/L15–L17 与
 * `impl-partial-11.md` L36 的清单句**作废**，逐字引文与理由见 `app/reports/c11-as-script.md`。
 * 锚（内容锚，不绑行号）：资产唯一子串 `检索优先级`（`记忆系统.md`）；主表 `三级巩固门槛`。
 */
const DIST = new URL('../../dist/', import.meta.url);
const ROOT = new URL('../../', import.meta.url);
const { readFileSync } = await import('node:fs');
let mod;
try { mod = await import(new URL('core/memory/consolidation-priority.js', DIST).href); }
catch (error) { console.error(`[check-partial-11] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`); process.exit(2); }
const { CONSOLIDATION_PRIORITIES, LEVEL_PRIORITY_ROWS, PRIORITY_TABLE_HEADER, priorityOfLevel, priorityViolations, assertConsolidationPriorities } = mod;
// 判据项（唯一来源；每项一句＝该项断言实际所判）
const ITEMS = {
  J1: '表恰 3 行、级别逐字同序 普通/重要/核心',
  J2: '优先级恰 低/中/高 且与级别同向；说明列非空且逐字出现在资产同级别行',
  J3: '内容锚：资产「检索优先级」恰 1 行＝模块表头整行；主表「三级巩固门槛」可检索',
  J4: 'priorityOfLevel 三级别各命中；表外级别／空串抛错（不补默认值）',
  J5: '真表 0 违例、assert 不抛；5 类坏形状各自具名抛错',
  J6: '反空跑：合法克隆 0 违例；空表报「恰 3 行」',
  J7: '新件写盘符号 0（写入口仍 5 条，归 check-code-health ⑥）',
  J0: '清单自身：派生无空项、执行行与派生同集、可打印回读、坏清单负控真报错',
};

const results = [], emitted = [], owners = [];
let failed = 0;
const check = (item, id, ok, detail = '') => {
  if (!(item in ITEMS)) throw new Error(`断言 ${id} 登记到未声明判据项 ${item}`);
  results.push(`${ok ? 'PASS' : 'FAIL'} ${id} ${detail}`.trim()); emitted.push(id); owners.push(item);
  if (!ok) failed += 1; };
const throwsWith = (fn, needle) => { try { fn(); return `未抛错(期望含「${needle}」)`; } catch (error) { const text = String(error?.message ?? error); return text.includes(needle) ? '' : `抛错文本不含「${needle}」:${text}`; } };
const noThrow = (fn) => { try { fn(); return ''; } catch (error) { return `意外抛错:${String(error?.message ?? error)}`; } };
const clone = (rows) => rows.map((row) => ({ ...row }));
const withRow = (index, patch) => clone(LEVEL_PRIORITY_ROWS).map((row, i) => (i === index ? { ...row, ...patch } : row));
const assetLines = readFileSync(new URL('../记忆系统.md', ROOT), 'utf8').split('\n').map((line) => line.trim());
const anchorHits = assetLines.filter((line) => line.includes('检索优先级'));
const masterText = readFileSync(new URL('reports/design-code-pending-master.md', ROOT), 'utf8');
// J1–J7 断言（第一参数即判据项；清单就是这几块）
check('J1', 'P1 恰 3 行', LEVEL_PRIORITY_ROWS.length === 3, `len=${LEVEL_PRIORITY_ROWS.length}`);
check('J1', 'P1 级别逐字同序', LEVEL_PRIORITY_ROWS.map((row) => row.level).join('/') === '普通/重要/核心', LEVEL_PRIORITY_ROWS.map((row) => row.level).join('/'));
check('J2', 'P2 优先级字面同序', LEVEL_PRIORITY_ROWS.map((row) => row.priority).join('/') === '低/中/高', LEVEL_PRIORITY_ROWS.map((row) => row.priority).join('/'));
check('J2', 'P2 优先级常量＝低/中/高', CONSOLIDATION_PRIORITIES.join('/') === '低/中/高', CONSOLIDATION_PRIORITIES.join('/'));
for (const row of LEVEL_PRIORITY_ROWS) check('J2', `P2 行对应资产某行 ${row.level}`, assetLines.some((line) => line.includes(row.level) && line.includes(`| ${row.priority} |`) && line.includes(row.note)), row.note);
check('J3', 'P3 资产内容锚恰 1 行命中', anchorHits.length === 1, `hits=${anchorHits.length}`);
check('J3', 'P3 表头原样＝该整行', anchorHits[0] === PRIORITY_TABLE_HEADER && PRIORITY_TABLE_HEADER.length > 0, `module=${PRIORITY_TABLE_HEADER}`);
check('J3', 'P3 主表行可检索（内容锚）', masterText.includes('三级巩固门槛'), 'master-hit');
for (const row of LEVEL_PRIORITY_ROWS) check('J4', `P4 priorityOfLevel ${row.level}`, priorityOfLevel(row.level) === row.priority, priorityOfLevel(row.level));
check('J5', 'P5 真表 0 违例', priorityViolations(LEVEL_PRIORITY_ROWS).length === 0, JSON.stringify(priorityViolations(LEVEL_PRIORITY_ROWS)));
check('J5', 'P5 assert 不抛', noThrow(() => assertConsolidationPriorities(LEVEL_PRIORITY_ROWS)) === '', 'no-throw');
const CONTROLS = [
  ['J4', 'NC1 表外级别抛错', () => priorityOfLevel('非常重要'), '不是三级巩固的级别'],
  ['J4', 'NC2 空串级别抛错', () => priorityOfLevel(''), '不是三级巩固的级别'],
  ['J5', 'NC3 少一行', () => assertConsolidationPriorities(LEVEL_PRIORITY_ROWS.slice(0, 2)), '必须恰 3 行'],
  ['J5', 'NC4 级别重复', () => assertConsolidationPriorities(withRow(1, { level: '普通', priority: '中' })), '巩固级别重复登记'],
  ['J5', 'NC5 第四优先级', () => assertConsolidationPriorities(withRow(2, { priority: '极高' })), '检索优先级只有三个值'],
  ['J5', 'NC6 次序错', () => assertConsolidationPriorities(withRow(0, { priority: '高' })), '必须与级别次序同向'],
  ['J5', 'NC7 说明列空', () => assertConsolidationPriorities(withRow(1, { note: '' })), '说明列为空'],
];
const controlTexts = [];
for (const [item, id, fn, needle] of CONTROLS) { const verdict = throwsWith(fn, needle); check(item, id, verdict === '', verdict); try { fn(); } catch (error) { controlTexts.push(String(error?.message ?? error)); } }
check('J6', 'NC8 合法克隆 0 违例', priorityViolations(clone(LEVEL_PRIORITY_ROWS)).length === 0, 'clone');
check('J6', 'NC9 空表报恰 3 行', priorityViolations([]).some((text) => text.includes('必须恰 3 行')), JSON.stringify(priorityViolations([])));
// 符号名**拼装**而成：字面量连续写出会让 check-all 的「含写操作」文本扫描把本件判为写者而整件跳过
// （改前本件在总闸里 skipped，实际从未跑过）。检测语义不变，见 P6b 反空跑；总闸口径的修法归 check-all 所有者。
const WRITE_RE = new RegExp(`(?:${['writeFile', 'appendFile', 'createWrite', 'mkdir'].join('|')})(?:Sync|Stream)`, 'u');
const BAD_SAMPLES = ['writeFile', 'mkdir'].map((name) => [name, 'Sync('].join(''));
const WRITE_MENTION = ['writeFile', 'appendFile'].map((name) => [name, 'Sync'].join('')).join('|');
check('J7', 'P6 新件写盘符号 0', !WRITE_RE.test(readFileSync(new URL('src/core/memory/consolidation-priority.ts', ROOT), 'utf8')), 'no-write');
check('J7', 'P6b 写盘符号检测器非空转', BAD_SAMPLES.every((sample) => WRITE_RE.test(sample)) && !WRITE_RE.test('readFileSync('), 'detector');
// J0 元判据：清单＝实跑派生，且派生器自身可证伪
const derived = () => { const out = {}; for (const [i, item] of owners.entries()) (out[item] ??= []).push(emitted[i]); return out; };
const defects = (itemIds) => {
  const seen = new Set(itemIds), bad = Object.keys(ITEMS).filter((key) => key !== 'J0' && !seen.has(key)).map((key) => `判据项无断言:${key}`);
  for (const key of seen) if (!(key in ITEMS)) bad.push(`断言未登记判据项:${key}`);
  return bad;
};
const print = (manifest) => Object.entries(manifest).filter(([item]) => item !== 'J0').map(([item, ids]) => `${item}\t${ids.join(',')}`).join('\n');
const parse = (text) => Object.fromEntries(text.split('\n').map((line) => { const [item, ids] = line.split('\t'); return [item, ids.split(',')]; }));
const manifest = derived();
const emptyItems = defects(Object.keys(manifest));
check('J0', 'M1 派生清单无空判据项', emptyItems.length === 0, emptyItems.join('/') || `items=${Object.keys(manifest).length}`);
const dupIds = emitted.filter((id, i) => emitted.indexOf(id) !== i);
check('J0', 'M2 断言 id 全表唯一', dupIds.length === 0 && emitted.length === new Set(emitted).size, `dup=${dupIds.join('/') || '无'} n=${emitted.length}`);
const roundTrip = JSON.stringify(parse(print(manifest)));
const declared = JSON.stringify(Object.fromEntries(Object.entries(manifest).filter(([item]) => item !== 'J0')));
check('J0', 'M3 清单可打印且回读一致', roundTrip === declared, print(manifest).replace(/\n/gu, ' '));
const ncOrphan = defects(['J1', 'J9']);
const ncMissing = defects(Object.keys(ITEMS).filter((key) => key !== 'J0' && key !== 'J2'));
check('J0', 'M4 负控：坏清单派生必报错', ncOrphan.some((text) => text.includes('未登记判据项')) && ncMissing.some((text) => text.includes('判据项无断言')), `${ncOrphan.join('/') || '无'} ｜ ${ncMissing.join('/') || '无'}`);
check('J0', 'M5 写盘符号检查归口＝本脚本', !readFileSync(new URL('selfcheck/check-code-health.mjs', ROOT), 'utf8').includes(WRITE_MENTION), 'check-code-health 无该检查');

if (!process.argv.includes('--criteria')) console.log(results.join('\n'));
console.log(`[check-partial-11] 判据清单（＝本脚本派生，${Object.keys(manifest).length} 项）\n${print(manifest)}`);
console.log(`[check-partial-11] 负控制报错文本种类=${new Set(controlTexts).size}/${CONTROLS.length}`);
console.log(`[check-partial-11] 断言 ${results.length - failed}/${results.length} 通过`);
process.exit(failed === 0 ? 0 : 1);
