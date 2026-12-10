#!/usr/bin/env node
/* check-miss-params3.mjs —— 参数/变量三张表形状机检（第三组；只读 · 单进程 · 零 spawn · 不落盘）
 * 依据原样句：`人格原型库.md` L472「本表只填方向,不填数。」／L482–L490 符号表九行（L490「待定」＝未取值）
 * ＋`变量定义.md` L1123–L1139 §4.6 驱动汇总 15 行×六列／L1141「空白格表示该输入对此维度没有直接影响」
 * ＋`变量定义.md` L818「表达六维是可调的;输出纪律是不可调的。」／L822–L826 输出纪律五条。
 * 判据本体＝`app/src/core/compile/param-variable-tables.ts`（本件**直接 import 同一份源码**的导出，不复制数值/文案）。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到源码件）。 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const SRC_PATH = 'app/src/core/compile/param-variable-tables.ts';
let src;
try { src = readFileSync(ROOT + SRC_PATH, 'utf8'); } catch (e) { console.error(`[check-miss-params3] 前置不满足:${String(e?.message ?? e)}`); process.exit(2); }
const mod = await import(new URL('../../../app/src/core/compile/param-variable-tables.ts', import.meta.url).href);
const SYMBOLS = mod.DIRECTION_SYMBOLS;
const ROWS = mod.DRIVER_ROWS;
const COLS = mod.DRIVER_COLUMNS;
const CELLS = mod.DRIVER_CELLS;
const RULES = mod.OUTPUT_DISCIPLINE;
const A = (r) => mod.symbolTableViolations(r);
const B = (c) => mod.driverTableViolations(c, ROWS, COLS);
const C = (t, ok) => mod.outputDisciplineViolations(t, ok, RULES);
// 原文计数：符号 9 行（L482–L490）／驱动表 15 行×6 列（L1123–L1139，31 方向格＋59 破折号格）／纪律 5 条（L822–L826）
const EXPECT = { symbols: 9, rows: 15, cols: 6, cells: 31, rules: 5 };

// ── 判据本体（负控制复用同一判据 ⇒ 证其**真报错**）──
const ASSERT = [
  ['A 符号表九行 · 出处齐 · 未取值项无数值', A(SYMBOLS).length === 0 && SYMBOLS.length === EXPECT.symbols, `行数=${String(SYMBOLS.length)}/期望${String(EXPECT.symbols)}；未取值项=${String(SYMBOLS.filter((r) => r.provisional).length)}`],
  ['B §4.6 名册/词汇/一格一条/无整行空白', B(CELLS).length === 0 && CELLS.length === EXPECT.cells && ROWS.length === EXPECT.rows && COLS.length === EXPECT.cols, `格=${String(CELLS.length)} 行=${String(ROWS.length)} 列=${String(COLS.length)}`],
  ['C 输出纪律五条 · 引文不重复 · 无禁句时零违例', C('这是一句普通回答,看不到任何违反。', () => true).length === 0 && new Set(RULES.map((r) => r.quote)).size === RULES.length && RULES.length === EXPECT.rules, `条=${String(RULES.length)}（forbid ${String(RULES.filter((r) => r.kind === 'forbid').length)}）`],
];
const NC = [
  ['NC1 符号表少一行', () => A(SYMBOLS.slice(0, 8)).length > 0],
  ['NC2 未取值项写了数字', () => A(SYMBOLS.map((r) => (r.provisional ? { ...r, meaning: '待定 0.5' } : r))).length > 0],
  ['NC3 方向符号不在词汇内', () => B([...CELLS, { source: ROWS[0], dimension: COLS[0], effect: '升' }]).length > 0],
  ['NC4 同一格登记两条', () => B([...CELLS, CELLS[0]]).length > 0],
  ['NC5 allow-list 外维度名', () => B([...CELLS, { source: ROWS[0], dimension: '安全感', effect: '↑' }]).length > 0],
  ['NC6 整行空白', () => B(CELLS.filter((c) => c.source !== ROWS[0])).length > 0],
  ['NC7 输出出现资产原样禁句', () => C('（示例）不出现"作为一个 AI 助手…""很高兴为您服务"。', () => true).length > 0],
  ['NC8 require 未满足', () => C('普通回答。', (r) => r.rule !== '留白接口必选').length > 0],
];
let fails = 0;
for (const [name, ok, detail] of ASSERT) { if (!ok) fails += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); }
for (const [name, fn] of NC) {
  let threw = false;
  try { mod.assertParamVariableTables(fn() ? [{ where: 'nc', why: 'nc', source: 'nc' }] : []); } catch { threw = true; }
  const ok = fn() && threw;
  if (!ok) fails += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  判据命中=${String(fn())}；assert 抛错=${String(threw)}`);
}
console.log(`[check-miss-params3] 断言 ${String(ASSERT.length)} 条${fails === 0 ? '全过' : `失败 ${String(fails)}`}；负控制 ${String(NC.length)} 条；自指纹 ${createHash('sha256').update(src).digest('hex').slice(0, 12)}`);
process.exit(fails === 0 ? 0 : 1);
