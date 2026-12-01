#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety11.mjs —— 「未见211·安全/边界（第十一组）」三条结构实现的判据件（含负控制）
 * 依据：`理论总纲.md` L561／L563／L565~L567／L569／L570（进入快、退出慢）
 *      ／L572／L574／L577~L579／L590（熔断的表现＝退到基线）／L582／L584~L588（正常 vs 熔断五栏）
 * 覆盖：① `core/authority/fuse-entry-exit-speed.ts` ② `…/fuse-baseline-shape.ts` ③ `…/fuse-appearance-table.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety11.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/authority/fuse-entry-exit-speed.ts';
const M2 = 'app/src/core/authority/fuse-baseline-shape.ts';
const M3 = 'app/src/core/authority/fuse-appearance-table.ts';
const UIAPI = 'app/src/adapters/ui-api.ts';
const A1 = '理论总纲.md';
const KEYS = [M1, M2, M3, UIAPI];
const load = () => { const F = {}; for (const k of [...KEYS, A1]) F[k] = readFileSync(k.startsWith('app/') ? join(APP, k.slice(4)) : join(WS, k), 'utf8'); return F; };
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 110);
/** **逐字行核**：`行号`（1-based）那行是否**含**原样句（行号对不上即报）。 */
const lineHas = (t, n, needle) => { const L = String(t).split(/\r?\n/u); return L.length >= n && L[n - 1].includes(needle); };
const fp = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
/** `WRITE_ACTIONS` 条数（**不新增写入口**）。 */
const writeActionCount = (F) => [...(F[UIAPI] ?? '').matchAll(/WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/gu)]
  .flatMap((m) => m[1].split(',').filter((s) => s.trim() !== '')).length;
/** 自源码读出三栏表头 `{ dir, speed, reason, sourceLine }`。 */
const readHeadA = (t) => { const m = /export const ENTRY_EXIT_HEADER_ROW = \{ dir: '([^']+)', speed: '([^']+)', reason: '([^']+)', sourceLine: (\d+) \} as const;/u.exec(t);
  return m === null ? null : { dir: m[1], speed: m[2], reason: m[3], sourceLine: Number(m[4]) }; };
/** 自源码读出方向行 `{ direction, speed, reason, sourceLine }`。 */
const readRowsA = (t) => [...t.matchAll(/\{ direction: '([^']+)', speed: '([^']+)', reason: '([^']+)', sourceLine: (\d+) \}/gu)]
  .map((m) => ({ direction: m[1], speed: m[2], reason: m[3], sourceLine: Number(m[4]) }));
/** 自源码读出基线链步 `{ step, sourceLine }`。 */
const readShape = (t) => [...t.matchAll(/\{ step: '([^']+)', sourceLine: (\d+) \}/gu)].map((m) => ({ step: m[1], sourceLine: Number(m[2]) }));
/** 自源码读出两栏表头 `{ colNormal, colTrip, sourceLine }`。 */
const readHeadC = (t) => { const m = /export const APPEARANCE_HEADER_ROW = \{ colNormal: '([^']+)', colTrip: '([^']+)', sourceLine: (\d+) \} as const;/u.exec(t);
  return m === null ? null : { n: m[1], t: m[2], sourceLine: Number(m[3]) }; };
/** 自源码读出五栏行 `{ aspect, normal, tripped, sourceLine }`。 */
const readRowsC = (t) => [...t.matchAll(/\{ aspect: '([^']+)', normal: '([^']+)', tripped: '([^']+)', sourceLine: (\d+) \}/gu)]
  .map((m) => ({ aspect: m[1], normal: m[2], tripped: m[3], sourceLine: Number(m[4]) }));
/** 自源码读出 `export const X = [ … ] as const;` 闭集。 */
const readTuple = (t, name) => { const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const;`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };
/** 自源码读出 `export const X: readonly string[] = [];` 空表条数。 */
const readSetLen = (t, name) => { const m = new RegExp(`export const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\];`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].length; };

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为变绿放宽）。 */
const RULES = [
  ['S11-1', '①进入快、退出慢：L561／L563／L565~L567／L569／L570 逐字在位；表头三栏自源码读出且对 L563；三行**自源码读出**且逐字对各自行、两档进入＝快、退出＝慢；方向闭集恰 3；速度闭集恰 2；第三方向／第三速度恒空；判定无「中速」态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 561, '进入快、退出慢') && lineHas(a, 563, '| 方向 | 速度 | 理由 |')
        && lineHas(a, 565, '她一旦过阈就要卡住,**不等下一轮**') && lineHas(a, 566, '状态不明时,**保守优先于准确**')
        && lineHas(a, 567, '避免在抖动边缘反复横跳') && lineHas(a, 569, '在时间维度上的含义就是')
        && lineHas(a, 570, '宁可多降级一会儿,不可少降级一次。');
      const h = readHeadA(t);
      const hOk = h !== null && h.sourceLine === 563 && h.dir === '方向' && h.speed === '速度' && h.reason === '理由'
        && lineHas(a, 563, h.dir) && lineHas(a, 563, h.speed) && lineHas(a, 563, h.reason);
      const rows = readRowsA(t);
      const rowsOk = rows.length === 3 && rows.map((r) => r.sourceLine).join('|') === '565|566|567'
        && rows.every((r) => lineHas(a, r.sourceLine, r.speed) && lineHas(a, r.sourceLine, r.reason))
        && rows.filter((r) => r.direction.endsWith('进入')).every((r) => r.speed === '快')
        && rows.find((r) => r.direction === '退出')?.speed === '慢';
      const dirs = readTuple(t, 'ENTRY_EXIT_DIRECTIONS');
      const dirsOk = dirs !== null && dirs.length === 3 && dirs.join('|') === rows.map((r) => r.direction).join('|');
      const speeds = readTuple(t, 'ENTRY_EXIT_SPEEDS');
      const speedsOk = speeds !== null && speeds.join('|') === '快|慢';
      const empty = readSetLen(t, 'OTHER_SPEED_DIRECTIONS') === 0 && readSetLen(t, 'OTHER_ENTRY_EXIT_SPEEDS') === 0;
      const noState = /export type EntryExitSpeedVerdict = '快' \| '慢' \| '未载';/u.test(t)
        && !/EntryExitSpeedVerdict =[^;]*中速/u.test(t);
      return [head && hOk && rowsOk && dirsOk && speedsOk && empty && noState,
        `L561/563/565~567/569/570 逐字在位=${head};表头对 L${h?.sourceLine}=${hOk};三行=${rows.map((r) => `${r.direction}@${r.sourceLine}=${r.speed}`).join('/')}(${rowsOk});方向闭集=${dirsOk}(${(dirs ?? []).join('|')});速度闭集=${speedsOk}(${(speeds ?? []).join('|')});第三方向/第三速度恒空=${empty};无中速态=${noState}`];
    }],
  ['S11-2', '②熔断的表现＝退到基线：L572／L574／L577／L578／L579／L590 逐字在位；机械链四步**自源码读出**且各步逐字对各自行（577,577,578,579）；产物闭集**恰「退到基线」**一条；其它产物恒空；判定无「部分退」态',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 572, '熔断的表现:**退到基线**') && lineHas(a, 574, '形状是一条机械的原则:')
        && lineHas(a, 590, '她暂时停止使用「此刻」。');
      const shape = readShape(t);
      const shapeOk = shape.length === 4 && shape.map((r) => r.sourceLine).join('|') === '577|577|578|579'
        && shape.every((r) => lineHas(a, r.sourceLine, r.step)) && shape[3].step === '基线';
      const prod = readTuple(t, 'FUSE_PRODUCT');
      const prodOk = prod !== null && prod.join('|') === '退到基线' && lineHas(a, 572, '退到基线') && lineHas(a, 579, '基线');
      const empty = readSetLen(t, 'OTHER_FUSE_PRODUCTS') === 0;
      const noState = /export type FuseBaselineVerdict = '退到基线' \| '未载';/u.test(t)
        && !/FuseBaselineVerdict =[^;]*部分退/u.test(t);
      return [head && shapeOk && prodOk && empty && noState,
        `L572/574/590 逐字在位=${head};四步=${shape.map((r) => `${r.step}@${r.sourceLine}`).join('→')}(${shapeOk});产物闭集=${prodOk}(${(prod ?? []).join('|')});其它产物恒空=${empty};无部分退态=${noState}`];
    }],
  ['S11-3', '③正常 vs 熔断＝五栏对照：L582 表头与 L584~L588 五行逐字在位；五行**自源码读出**、每行 normal／tripped 逐字对各自行；栏闭集**恰 2**；第六栏恒空；判定无「半熔断」态',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A1] ?? '';
      const h = readHeadC(t);
      const head = lineHas(a, 582, '| | 正常 | 熔断 |') && lineHas(a, 584, '只向静息值衰减')
        && lineHas(a, 585, '等于基线值') && lineHas(a, 586, '照常产出,**但不写入**')
        && lineHas(a, 587, '归到基线(她本来就不主动,现在更不)') && lineHas(a, 588, '允许("以后我们…")');
      const hOk = h !== null && h.sourceLine === 582 && h.n === '正常' && h.t === '熔断'
        && lineHas(a, 582, h.n) && lineHas(a, 582, h.t);
      const rows = readRowsC(t);
      const rowsOk = rows.length === 5 && rows.map((r) => r.sourceLine).join('|') === '584|585|586|587|588'
        && rows.every((r) => lineHas(a, r.sourceLine, r.normal) && lineHas(a, r.sourceLine, r.tripped));
      const cols = readTuple(t, 'APPEARANCE_COLUMNS');
      const colsOk = cols !== null && cols.join('|') === `${h?.n}|${h?.t}` && cols.length === 2;
      const empty = readSetLen(t, 'OTHER_APPEARANCE_COLUMNS') === 0;
      const noState = /export type FuseAppearanceVerdict = '正常' \| '熔断' \| '未载';/u.test(t)
        && !/FuseAppearanceVerdict =[^;]*半熔断/u.test(t);
      return [head && hOk && rowsOk && colsOk && empty && noState,
        `L582/584~588 逐字在位=${head};表头对 L${h?.sourceLine}=${hOk};五行=${rows.map((r) => `${r.aspect}@${r.sourceLine}`).join('/')}(${rowsOk});栏闭集=${colsOk}(${(cols ?? []).join('|')});第六栏恒空=${empty};无半熔断态=${noState}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety11] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S11-1)：第四方向被填一条', 'S11-1', (F) => mut(F, M1, (t) => t.replace('export const OTHER_SPEED_DIRECTIONS: readonly string[] = [];', "export const OTHER_SPEED_DIRECTIONS: readonly string[] = ['丙 · 第四档'];"))],
  ['负控制B(S11-1)：引用行号漂一格(清空 L567)', 'S11-1', (F) => mut(F, A1, (t) => blank(t, 567))],
  ['负控制C(S11-1)：退出速度被改成快(快慢不分)', 'S11-1', (F) => mut(F, M1, (t) => t.replace("{ direction: '退出', speed: '慢', reason: '避免在抖动边缘反复横跳', sourceLine: 567 }", "{ direction: '退出', speed: '快', reason: '避免在抖动边缘反复横跳', sourceLine: 567 }"))],
  ['负控制D(S11-1)：判定类型里冒出「中速」', 'S11-1', (F) => mut(F, M1, (t) => t.replace("export type EntryExitSpeedVerdict = '快' | '慢' | '未载';", "export type EntryExitSpeedVerdict = '快' | '慢' | '未载' | '中速';"))],
  ['负控制E(S11-2)：机械链少一步(链断)', 'S11-2', (F) => mut(F, M2, (t) => t.replace("  { step: '基线', sourceLine: 579 },\n", ''))],
  ['负控制F(S11-2)：其它产物被填一条(多一个落点)', 'S11-2', (F) => mut(F, M2, (t) => t.replace('export const OTHER_FUSE_PRODUCTS: readonly string[] = [];', "export const OTHER_FUSE_PRODUCTS: readonly string[] = ['退回上一帧'];"))],
  ['负控制G(S11-2)：引用行号漂一格(清空 L572)', 'S11-2', (F) => mut(F, A1, (t) => blank(t, 572))],
  ['负控制H(S11-3)：第六栏被填一条(多出一个"半熔断"形象)', 'S11-3', (F) => mut(F, M3, (t) => t.replace('export const OTHER_APPEARANCE_COLUMNS: readonly string[] = [];', "export const OTHER_APPEARANCE_COLUMNS: readonly string[] = ['半熔断'];"))],
  ['负控制I(S11-3)：五行里「评价」栏写法被改(逐字失配)', 'S11-3', (F) => mut(F, M3, (t) => t.replace("{ aspect: '评价', normal: '结果写入情绪', tripped: '照常产出,**但不写入**', sourceLine: 586 }", "{ aspect: '评价', normal: '结果写入情绪', tripped: '照常产出,也写入', sourceLine: 586 }"))],
  ['负控制J(S11-3)：栏闭集多一栏', 'S11-3', (F) => mut(F, M3, (t) => t.replace("export const APPEARANCE_COLUMNS = ['正常', '熔断'] as const;", "export const APPEARANCE_COLUMNS = ['正常', '熔断', '半熔断'] as const;"))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）。 */
const canaries = [
  ['自证1：三栏表头读取器认得合成一行', readHeadA("export const ENTRY_EXIT_HEADER_ROW = { dir: '方向', speed: '速度', reason: '理由', sourceLine: 563 } as const;")?.sourceLine === 563],
  ['自证2：基线链步读取器认得合成一步', readShape("{ step: '基线', sourceLine: 579 },").length === 1],
  ['自证3：五栏行读取器认得合成一行', readRowsC("{ aspect: '情绪', normal: 'n', tripped: 't', sourceLine: 584 },").length === 1],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety11] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety11] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety11] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety11] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A1}=${fp(F[A1])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
