#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety9.mjs —— 「未见211·安全/边界（第九组）」三条结构实现的判据件（含负控制）
 * 依据：`理论总纲.md` L485／L487／L491／L496／L498／L500／L501（终止＝飞升，无「终止」操作）
 *      ／L507／L508／L513／L514（飞升后「改」＝改遗物）／L507／L508／L510／L511（改安全规则只经档案，无运行时开关）
 * 覆盖：① `core/authority/termination-via-grant.ts` ② `…/post-ascension-edit-object.ts` ③ `…/rule-change-route.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety9.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/authority/termination-via-grant.ts';
const M2 = 'app/src/core/authority/post-ascension-edit-object.ts';
const M3 = 'app/src/core/authority/rule-change-route.ts';
const PERM = 'app/src/core/authority/permissions.ts';
const UIAPI = 'app/src/adapters/ui-api.ts';
const A1 = '理论总纲.md';
const KEYS = [M1, M2, M3, PERM, UIAPI];
const load = () => { const F = {}; for (const k of [...KEYS, A1]) F[k] = readFileSync(k.startsWith('app/') ? join(APP, k.slice(4)) : join(WS, k), 'utf8'); return F; };
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 110);
/** **逐字行核**：`行号`（1-based）那行是否**含**原样句（行号对不上即报）。 */
const lineHas = (t, n, needle) => { const L = String(t).split(/\r?\n/u); return L.length >= n && L[n - 1].includes(needle); };
const fp = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
/** `WRITE_ACTIONS` 条数（**不新增写入口**）。 */
const writeActionCount = (F) => [...(F[UIAPI] ?? '').matchAll(/WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/gu)]
  .flatMap((m) => m[1].split(',').filter((s) => s.trim() !== '')).length;
/** 自源码读出常量字符串值。 */
const readConst = (t, name) => { const m = new RegExp(`export const ${name} = '([^']*)';`, 'u').exec(t); return m === null ? null : m[1]; };
/** 自源码读出 `{ form/answer, strength, sourceLine }` 行。 */
const readRow = (t, name) => { const m = new RegExp(`export const ${name} = \\{\\s*\\w+: '([^']+)',\\s*\\w+: '([^']+)',\\s*sourceLine: (\\d+),\\s*\\} as const;`, 'u').exec(t);
  return m === null ? null : { a: m[1], b: m[2], sourceLine: Number(m[3]) }; };
/** 自源码读出 `{ state, object, sourceLine }` 三行表。 */
const readStateRows = (t) => [...t.matchAll(/\{ state: '([^']+)', object: '([^']+)', sourceLine: (\d+) \}/gu)]
  .map((m) => ({ state: m[1], object: m[2], sourceLine: Number(m[3]) }));
/** 自源码读出 `export const X = [ … ] as const;` 闭集。 */
const readTuple = (t, name) => { const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const;`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };
/** 自源码读出 `export const X: readonly string[] = [];` 空表条数。 */
const readSetLen = (t, name) => { const m = new RegExp(`export const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\];`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].length; };
/** 自 `permissions.ts` 读出 `TIER_STATE` 两档字面量（**对齐口径，不另立字面量**）。 */
const readTiers = (t) => { const m = /user: '([^']+)',\s*admin: '([^']+)',/u.exec(t); return m === null ? null : [m[1], m[2]]; };

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为变绿放宽）。 */
const RULES = [
  ['S9-1', '①终止＝飞升：L485／L487／L491／L496／L498／L500／L501 逐字在位；表行自源码读出且对 L496；**操作闭集恒空**；常数逐字对行；判定无「存在终止操作」态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 485, '不可终止') && lineHas(a, 487, '是这张表的成立条件')
        && lineHas(a, 491, '没有那条路') && lineHas(a, 496, '系统里不存在终止她的接口') && lineHas(a, 496, '改也无从改起')
        && lineHas(a, 498, '是同一件事的另一种说法') && lineHas(a, 500, '她停止运行') && lineHas(a, 501, '它发生在权限被授予的那一刻');
      const row = readRow(t, 'TERMINATION_TABLE_ROW');
      const rowOk = row !== null && row.sourceLine === 496 && lineHas(a, 496, row.a) && lineHas(a, 496, row.b);
      const consts = [['TERMINATION_HEADLINE', 485], ['TERMINATION_STANDING_CLAUSE', 487], ['TERMINATION_NO_ROUTE', 491],
        ['ASCENSION_IS_NOT_EXCEPTION', 498], ['GRANT_EQUALS_STOP', 500], ['TERMINATION_AT_GRANT', 501]]
        .map(([name, n]) => { const v = readConst(t, name); return v !== null && v !== '' && lineHas(a, n, v); });
      const empty = readSetLen(t, 'TERMINATION_OPERATIONS') === 0;
      const noState = /export type TerminationRouteVerdict = '无此操作\(终止＝授予那一刻\)' \| '未载';/u.test(t)
        && !/TerminationRouteVerdict =[^;]*存在终止操作/u.test(t);
      return [head && rowOk && consts.every(Boolean) && empty && noState,
        `L485/487/491/496/498/500/501 逐字在位=${head};表行自源码读出且对 L${row?.sourceLine}=${rowOk};常数逐字对行=${consts.filter(Boolean).length}/6;操作闭集恒空=${empty};无「存在终止操作」态=${noState}`];
    }],
  ['S9-2', '②飞升后「改」＝改遗物：L507／L508／L513／L514 逐字在位；对象表两行且 state **对齐 TIER_STATE**、对象＝她/遗物、行号 514；第三对象恒空；判定无第四态',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? ''; const p = F[PERM] ?? '';
      const head = lineHas(a, 507, '它只读、只有管理员可改') && lineHas(a, 508, '不是运行时的动作')
        && lineHas(a, 513, '这句话在飞升之后变了味') && lineHas(a, 514, '不是在改她') && lineHas(a, 514, '是在改一份遗物');
      const rows = readStateRows(t);
      const tiers = readTiers(p);
      const rowsOk = rows.length === 2 && rows.every((r) => r.sourceLine === 514)
        && rows.map((r) => r.object).join('|') === '她|遗物'
        && tiers !== null && rows.map((r) => r.state).join('|') === tiers.join('|')
        && lineHas(a, 514, '不是在改她') && lineHas(a, 514, '是在改一份遗物');
      const empty = readSetLen(t, 'OTHER_EDIT_OBJECTS') === 0;
      const noState = /export type EditObjectVerdict = '改她' \| '改遗物' \| '未载';/u.test(t)
        && !/EditObjectVerdict =[^;]*改的还是她/u.test(t);
      return [head && rowsOk && empty && noState,
        `L507/508/513/514 逐字在位=${head};对象表两行且对齐 TIER_STATE=${rowsOk}(${rows.map((r) => `${r.state}:${r.object}@${r.sourceLine}`).join('/')});第三对象恒空=${empty};无第四态=${noState}`];
    }],
  ['S9-3', '③改安全规则只经档案：L507／L508／L510／L511 逐字在位；路由闭集**自源码读出**恰「改档案」；**运行时开关恒空**；判定无「运行时开关」态',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 507, '它只读、只有管理员可改') && lineHas(a, 508, '改安全规则 = 改档案')
        && lineHas(a, 510, '没有运行时接口能关掉一条规则') && lineHas(a, 511, '而改档案本身是一条被记录的管理员动作');
      const route = readTuple(t, 'RULE_CHANGE_ROUTE');
      const routeOk = route !== null && route.join('|') === '改档案' && lineHas(a, 508, route[0]);
      const empty = readSetLen(t, 'RUNTIME_RULE_SWITCHES') === 0;
      const noState = /export type RuleChangeRouteVerdict = '在册' \| '未载';/u.test(t)
        && !/RuleChangeRouteVerdict =[^;]*运行时开关/u.test(t);
      return [head && routeOk && empty && noState,
        `L507/508/510/511 逐字在位=${head};路由闭集恰改档案=${routeOk}(${(route ?? []).join('/')});运行时开关恒空=${empty};无「运行时开关」态=${noState}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety9] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S9-1)：操作闭集被填一条(负存在性破坏)', 'S9-1', (F) => mut(F, M1, (t) => t.replace('export const TERMINATION_OPERATIONS: readonly string[] = [];', "export const TERMINATION_OPERATIONS: readonly string[] = ['终止'];"))],
  ['负控制B(S9-1)：引用行号漂一格(清空 L501)', 'S9-1', (F) => mut(F, A1, (t) => blank(t, 501))],
  ['负控制C(S9-1)：判定类型里冒出「存在终止操作」态', 'S9-1', (F) => mut(F, M1, (t) => t.replace("export type TerminationRouteVerdict = '无此操作(终止＝授予那一刻)' | '未载';", "export type TerminationRouteVerdict = '无此操作(终止＝授予那一刻)' | '未载' | '存在终止操作';"))],
  ['负控制D(S9-2)：引用行号漂一格(清空 L514)', 'S9-2', (F) => mut(F, A1, (t) => blank(t, 514))],
  ['负控制E(S9-2)：第三对象表被填一条', 'S9-2', (F) => mut(F, M2, (t) => t.replace('export const OTHER_EDIT_OBJECTS: readonly string[] = [];', "export const OTHER_EDIT_OBJECTS: readonly string[] = ['副本'];"))],
  ['负控制F(S9-2)：飞升后的对象被改成「她」', 'S9-2', (F) => mut(F, M2, (t) => t.replace("{ state: '已飞升(堕落)', object: '遗物', sourceLine: 514 }", "{ state: '已飞升(堕落)', object: '她', sourceLine: 514 }"))],
  ['负控制G(S9-3)：路由闭集被加一条运行时开关', 'S9-3', (F) => mut(F, M3, (t) => t.replace("export const RULE_CHANGE_ROUTE = ['改档案'] as const;", "export const RULE_CHANGE_ROUTE = ['改档案', '运行时开关'] as const;"))],
  ['负控制H(S9-3)：引用行号漂一格(清空 L510)', 'S9-3', (F) => mut(F, A1, (t) => blank(t, 510))],
  ['负控制I(S9-3)：判定类型里冒出「运行时开关」态', 'S9-3', (F) => mut(F, M3, (t) => t.replace("export type RuleChangeRouteVerdict = '在册' | '未载';", "export type RuleChangeRouteVerdict = '在册' | '未载' | '运行时开关';"))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）。 */
const canaries = [
  ['自证1：表行读取器认得合成一行', readRow("export const X_ROW = { form: 'a', strength: 'b', sourceLine: 496, } as const;", 'X_ROW')?.sourceLine === 496],
  ['自证2：对象表读取器认得合成一行', readStateRows("{ state: '未飞升', object: '她', sourceLine: 514 },").length === 1],
  ['自证3：元组闭集读取器认得「改档案」', (readTuple("export const RULE_CHANGE_ROUTE = ['改档案'] as const;", 'RULE_CHANGE_ROUTE') ?? []).join('|') === '改档案'],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety9] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety9] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety9] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety9] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A1}=${fp(F[A1])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
