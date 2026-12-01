#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety8.mjs —— 「未见211·安全/边界（第八组）」三条结构实现的判据件（含负控制）
 * 依据：`墓碑.md` L18／L24／L27（墓碑进不了任何运行时的读取路径）
 *      ／`墓碑.md` L20／L129／L138／L140／L143（墓碑不是重编译的输入）
 *      ／`刺激与接口.md` L30／L192／L266／L273／L274（管理员动作＝唯一权限入口，只有「接管」一个）
 * 覆盖：① `core/authority/tomb-read-path.ts` ② `…/tomb-input-barrier.ts` ③ `…/admin-action-closure.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety8.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));   // 工作区根（资产在此）
const APP = fileURLToPath(new URL('../../', import.meta.url));      // `app/`
const M1 = 'app/src/core/authority/tomb-read-path.ts';
const M2 = 'app/src/core/authority/tomb-input-barrier.ts';
const M3 = 'app/src/core/authority/admin-action-closure.ts';
const UIAPI = 'app/src/adapters/ui-api.ts';
const A1 = '墓碑.md';
const A2 = '刺激与接口.md';
const KEYS = [M1, M2, M3, UIAPI];
const load = () => { const F = {}; for (const k of [...KEYS, A1, A2]) F[k] = readFileSync(k.startsWith('app/') ? join(APP, k.slice(4)) : join(WS, k), 'utf8'); return F; };
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 110);
/** **逐字行核**：`行号`（1-based）那行是否**含**原样句（子串判；行号对不上即报）。 */
const lineHas = (t, n, needle) => { const L = String(t).split(/\r?\n/u); return L.length >= n && L[n - 1].includes(needle); };
const fp = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
/** `WRITE_ACTIONS` 条数（**不新增写入口**）。 */
const writeActionCount = (F) => [...(F[UIAPI] ?? '').matchAll(/WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/gu)]
  .flatMap((m) => m[1].split(',').filter((s) => s.trim() !== '')).length;
/** 自源码读出 `{ item/answer/sourceLine }` 行（**不写死在判据里**）。 */
const readRow = (t, name) => { const m = new RegExp(`export const ${name} = \\{\\s*\\w+: '([^']+)',\\s*\\w+: '([^']+)',\\s*sourceLine: (\\d+),\\s*\\} as const;`, 'u').exec(t);
  return m === null ? null : { key: m[1], value: m[2], sourceLine: Number(m[3]) }; };
/** 自源码读出「带 reader 的闭集」。 */
const readReaders = (t) => [...t.matchAll(/\{ reader: '([^']+)', sourceLine: (\d+) \}/gu)].map((m) => ({ reader: m[1], sourceLine: Number(m[2]) }));
/** 自源码读出「带 name 的已删名单」。 */
const readNamed = (t) => [...t.matchAll(/\{ name: '([^']+)', sourceLine: (\d+) \}/gu)].map((m) => ({ name: m[1], sourceLine: Number(m[2]) }));
/** 自源码读出 `export const X: readonly string[] = [ … ];` 闭集。 */
const readSet = (t, name) => { const m = new RegExp(`export const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\];`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };
/** 自源码读出 `export const X = [ … ] as const;` 闭集。 */
const readTuple = (t, name) => { const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const;`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为负控制另立一套、不为变绿放宽）。 */
const RULES = [
  ['S8-1', '①读者侧：L18／L24／L27 逐字在位；表行**自源码读出**且两段逐字对 L18；读者闭集恰一档；**模块读者恒空**；判定无「模块可读」态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 18, '只有扫墓的人(用户)') && lineHas(a, 18, '没有任何模块读它')
        && lineHas(a, 24, '墓碑进不了任何运行时的读取路径') && lineHas(a, 27, '唯一读它的是人') && lineHas(a, 27, '系统自己一眼都不看');
      const row = readRow(t, 'TOMB_READER_ROW');
      const rowOk = row !== null && row.sourceLine === 18 && lineHas(a, row.sourceLine, '没有任何模块读它')
        && row.value.includes('只有扫墓的人(用户)') && row.value.includes('没有任何模块读它');
      const readers = readReaders(t);
      const setOk = readers.length === 1 && readers[0].reader === '扫墓的人(用户)' && lineHas(a, readers[0].sourceLine, readers[0].reader);
      const mods = readSet(t, 'TOMB_MODULE_READERS');
      const modsOk = mods !== null && mods.length === 0;
      const noModuleState = /export type TombReaderVerdict = '在册\(人读\)' \| '未载';/u.test(t)
        && !/TombReaderVerdict =[^;]*模块可读/u.test(t);
      return [head && rowOk && setOk && modsOk && noModuleState,
        `L18／L24／L27 逐字在位=${head};表行自源码读出且两段对 L${row?.sourceLine}=${rowOk};读者闭集恰一档=${setOk}(${readers.map((r) => r.reader).join('/')});模块读者恒空=${modsOk}(${(mods ?? []).length});无「模块可读」态=${noModuleState}`];
    }],
  ['S8-2', '②输入侧：L20／L129／L138／L140／L143 逐字在位；两行**自源码读出**且逐字对行；消费者**恒空**；判定单态无「可作输入」',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 20, '能不能被重新加载') && lineHas(a, 20, '重编译的输入')
        && lineHas(a, 129, '重编译的输入') && lineHas(a, 138, '不能') && lineHas(a, 138, '本轮由「只存不看」推出')
        && lineHas(a, 140, '没有"复活"这条路') && lineHas(a, 143, '连输入都当不了');
      const r1 = readRow(t, 'TOMB_RELOAD_ROW');
      const r2 = readRow(t, 'TOMB_COMPILE_INPUT_ROW');
      const rowsOk = r1 !== null && r1.sourceLine === 20 && lineHas(a, 20, r1.value)
        && r2 !== null && r2.sourceLine === 138 && lineHas(a, 138, r2.value);
      const cons = readSet(t, 'TOMB_COMPILE_INPUT_CONSUMERS');
      const consOk = cons !== null && cons.length === 0;
      const oneState = /export type TombCompileInputVerdict = '不是重编译的输入';/u.test(t)
        && !/TombCompileInputVerdict =[^;]*可作输入/u.test(t);
      return [head && rowsOk && consOk && oneState,
        `L20／L129／L138／L140／L143 逐字在位=${head};两行自源码读出且对 L20／L138=${rowsOk};消费者恒空=${consOk}(${(cons ?? []).length});单态无「可作输入」=${oneState}`];
    }],
  ['S8-3', '③入口侧：L30／L192／L266／L273／L274 逐字在位；动作闭集**自源码读出**恰「接管」；已删名单三且行号 192；判定无「其余动作可执行」态',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A2] ?? '';
      const head = lineHas(a, 30, '唯一的') && lineHas(a, 30, '权限入口')
        && lineHas(a, 192, '只有"接管"一个动作') && lineHas(a, 192, '全部删除')
        && lineHas(a, 266, '管理员只能扫墓,没有指令面') && lineHas(a, 273, '管理员动作不进入角色对话')
        && lineHas(a, 274, '它不来自角色,也不被她经历');
      const acts = readTuple(t, 'ADMIN_ACTIONS');
      const actsOk = acts !== null && acts.join('|') === '接管' && lineHas(a, 192, acts[0]);
      const gone = readNamed(t, 'REMOVED_ADMIN_ACTIONS');
      const goneOk = gone.length === 3 && gone.every((g) => g.sourceLine === 192 && lineHas(a, 192, g.name))
        && gone.map((g) => g.name).join('|') === '档案|强制记忆|重锚';
      const noExtra = /export type AdminActionVerdict = '在册' \| '已删' \| '未载';/u.test(t)
        && !/AdminActionVerdict =[^;]*可执行/u.test(t) && lineHas(a, 266, '没有指令面');
      return [head && actsOk && goneOk && noExtra,
        `L30／L192／L266／L273／L274 逐字在位=${head};动作闭集恰接管=${actsOk}(${(acts ?? []).join('/')});已删三且 L192=${goneOk}(${gone.map((g) => g.name).join('/')});无「其余动作可执行」=${noExtra}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety8] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL（否则判据无效）；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S8-1)：模块读者恒空被填一条(负存在性破坏)', 'S8-1', (F) => mut(F, M1, (t) => t.replace('export const TOMB_MODULE_READERS: readonly string[] = [];', "export const TOMB_MODULE_READERS: readonly string[] = ['runtime'];"))],
  ['负控制B(S8-1)：引用行号漂一格(清空 L18)', 'S8-1', (F) => mut(F, A1, (t) => blank(t, 18))],
  ['负控制C(S8-1)：判定类型里冒出「模块可读」态', 'S8-1', (F) => mut(F, M1, (t) => t.replace("export type TombReaderVerdict = '在册(人读)' | '未载';", "export type TombReaderVerdict = '在册(人读)' | '未载' | '模块可读';"))],
  ['负控制D(S8-2)：引用行号漂一格(清空 L138)', 'S8-2', (F) => mut(F, A1, (t) => blank(t, 138))],
  ['负控制E(S8-2)：消费者清单被填一条', 'S8-2', (F) => mut(F, M2, (t) => t.replace('export const TOMB_COMPILE_INPUT_CONSUMERS: readonly string[] = [];', "export const TOMB_COMPILE_INPUT_CONSUMERS: readonly string[] = ['重编译'];"))],
  ['负控制F(S8-2)：判定类型里冒出「可作输入」态', 'S8-2', (F) => mut(F, M2, (t) => t.replace("export type TombCompileInputVerdict = '不是重编译的输入';", "export type TombCompileInputVerdict = '不是重编译的输入' | '可作输入';"))],
  ['负控制G(S8-3)：动作闭集被清成空', 'S8-3', (F) => mut(F, M3, (t) => t.replace("export const ADMIN_ACTIONS = ['接管'] as const;", 'export const ADMIN_ACTIONS = [] as const;'))],
  ['负控制H(S8-3)：引用行号漂一格(清空 L192)', 'S8-3', (F) => mut(F, A2, (t) => blank(t, 192))],
  ['负控制I(S8-3)：判定类型里冒出「其余动作可执行」态', 'S8-3', (F) => mut(F, M3, (t) => t.replace("export type AdminActionVerdict = '在册' | '已删' | '未载';", "export type AdminActionVerdict = '在册' | '已删' | '未载' | '其余动作可执行';"))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）：拿喂进去的假文本跑同一段读取器。 */
const canaries = [
  ['自证1：表行读取器认得一行合成入参', readRow("export const TOMB_READER_ROW = { item: '谁读它', answer: 'x', sourceLine: 18, } as const;", 'TOMB_READER_ROW')?.sourceLine === 18],
  ['自证2：已删名单读取器认得一行合成行', readNamed("{ name: '重锚', sourceLine: 192 },").length === 1],
  ['自证3：元组闭集读取器认得「接管」', (readTuple("export const ADMIN_ACTIONS = ['接管'] as const;", 'ADMIN_ACTIONS') ?? []).join('|') === '接管'],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety8] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety8] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety8] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety8] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A1}=${fp(F[A1])} ${A2}=${fp(F[A2])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
