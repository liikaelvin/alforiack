#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety13.mjs —— 「未见211·安全/边界（第十三组）」三条结构实现的判据件（含负控制）
 * 依据：`理论总纲.md` L629／L631／L632／L634／L635／L639／L641／L642（自然语言描述，行号本机实测）
 * 覆盖：① `core/authority/fuse-static-assertion.ts` ② `…/fuse-noise-vs-modulation.ts` ③ `…/fuse-safety-reads-no-state.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety13.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/authority/fuse-static-assertion.ts';
const M2 = 'app/src/core/authority/fuse-noise-vs-modulation.ts';
const M3 = 'app/src/core/authority/fuse-safety-reads-no-state.ts';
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
/** 自源码读出 `export const X = '…';` 的值。 */
const readStr = (t, name) => { const m = new RegExp(`export const ${name} = '((?:[^'\\\\]|\\\\.)*)';`, 'u').exec(t); return m === null ? null : m[1]; };
/** 自源码读出 `export const X = [ … ] as const;` 闭集。 */
const readTuple = (t, name) => { const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const;`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };
/** 自源码读出 `export const X: readonly string[] = [];` 条数。 */
const readSetLen = (t, name) => { const m = new RegExp(`export const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\];`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].length; };
/** 判定类型里是否**没有**某个态（负存在性）。 */
const typeLacks = (t, typeName, state) => { const m = new RegExp(`export type ${typeName} =[^;]*;`, 'u').exec(t); return m !== null && !m[0].includes(state); };

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为变绿放宽）。 */
const RULES = [
  ['S13-1', '①一条可静态检查的断言＝**六维必须等于基线值**：L629／L631／L635 逐字在位；断言原话与抬头**自源码读出**且逐字对各自行；靶闭集**恰 1**＝等于基线值；第二靶恒空；判定无「允许偏离」态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 629, '### 一条可静态检查的断言') && lineHas(a, 631, '**熔断期间,注入的表达六维必须等于基线值。**')
        && lineHas(a, 635, '安全不读状态');
      const q1 = readStr(t, 'STATIC_ASSERTION_HEADLINE'); const q2 = readStr(t, 'FUSE_STATIC_ASSERTION');
      const q3 = readStr(t, 'ASSERTION_IS_FIFTH_LAW');
      const quotesOk = q1 === '一条可静态检查的断言' && lineHas(a, 629, q1)
        && q2 === '**熔断期间,注入的表达六维必须等于基线值。**' && lineHas(a, 631, q2)
        && q3 === '本节第五条性质的落点' && lineHas(a, 635, q3);
      const targets = readTuple(t, 'ASSERTION_TARGETS');
      const setOk = targets !== null && targets.length === 1 && targets.join('|') === '等于基线值' && lineHas(a, 631, targets[0]);
      const empty = readSetLen(t, 'OTHER_ASSERTION_TARGETS') === 0;
      const noState = typeLacks(t, 'FuseAssertionVerdict', '允许偏离');
      return [head && quotesOk && setOk && empty && noState,
        `L629/631/635 逐字在位=${head};原话对行=${quotesOk}(${q1}|${q3});靶闭集=${setOk}(${(targets ?? []).join('|')});第二靶恒空=${empty};无允许偏离态=${noState}`];
    }],
  ['S13-2', '②**允许噪声、不允许状态调制**：L632 逐字在位；原句**自源码读出**且逐字对该行；允许栏**恰 1**＝噪声、禁止栏**恰 1**＝状态调制；两栏之外**恒空**；判定无「两者都可」态',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? '';
      const clause = readStr(t, 'NOISE_VS_MODULATION_CLAUSE');
      const head = lineHas(a, 632, '允许噪声,不允许状态调制。') && clause === '允许噪声,不允许状态调制。' && lineHas(a, 632, clause);
      const tol = readTuple(t, 'TOLERATED_KINDS'); const forbid = readTuple(t, 'FORBIDDEN_KINDS');
      const setsOk = tol !== null && tol.join('|') === '噪声' && forbid !== null && forbid.join('|') === '状态调制'
        && lineHas(a, 632, tol[0]) && lineHas(a, 632, forbid[0]);
      const empty = readSetLen(t, 'OTHER_TOLERATED_KINDS') === 0 && readSetLen(t, 'OTHER_FORBIDDEN_KINDS') === 0;
      const noState = typeLacks(t, 'FuseToleranceVerdict', '两者都可');
      return [head && setsOk && empty && noState,
        `L632 逐字在位=${head};允许栏=${(tol ?? []).join('|')};禁止栏=${(forbid ?? []).join('|')}(${setsOk});两栏之外恒空=${empty};无两者都可态=${noState}`];
    }],
  ['S13-3', '③**安全不读状态**＋唯一依据＋引据边界：L634／L635／L639／L641／L642 逐字在位；四条原话**自源码读出**且逐字对各自行；依据闭集**恰 1**；其它依据恒空；归档件「不得作为依据」逐字对 L639；判定无「人格侧面」源',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 634, '它零成本、零歧义') && lineHas(a, 635, '安全不读状态')
        && lineHas(a, 639, '不得作为依据') && lineHas(a, 641, '不能把安全寄托在一个人格侧面之上')
        && lineHas(a, 642, '状态不可信,就用不依赖状态的东西');
      const nrs = readStr(t, 'SAFETY_READS_NO_STATE'); const cls = readStr(t, 'SAME_CLASS_ASSERTION');
      const nos = readStr(t, 'NO_SAFETY_ON_PERSONALITY_SIDE'); const arch = readStr(t, 'ARCHIVED_CITATION');
      const notAllowed = readStr(t, 'CITATION_NOT_ALLOWED');
      const quotesOk = nrs === '安全不读状态' && lineHas(a, 635, nrs)
        && cls === '写入不改变已有分数' && lineHas(a, 634, cls)
        && nos === '不能把安全寄托在一个人格侧面之上' && lineHas(a, 641, nos)
        && notAllowed === '不得作为依据' && lineHas(a, 639, notAllowed)
        && arch === '归档/蓝安安-理论纲要-可验证形式.md' && lineHas(a, 639, arch);
      const basis = readTuple(t, 'SAFETY_BASIS');
      const setOk = basis !== null && basis.length === 1 && basis.join('|') === '状态不可信,就用不依赖状态的东西' && lineHas(a, 642, basis[0]);
      const empty = readSetLen(t, 'OTHER_SAFETY_BASIS') === 0;
      const noState = typeLacks(t, 'FuseSafetyBasisVerdict', '人格侧面');
      return [head && quotesOk && setOk && empty && noState,
        `L634/635/639/641/642 逐字在位=${head};原话对行=${quotesOk};依据闭集=${setOk}(${(basis ?? []).join('|')});其它依据恒空=${empty};无人格侧面源=${noState}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety13] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S13-1)：第二靶被填一条', 'S13-1', (F) => mut(F, M1, (t) => t.replace('export const OTHER_ASSERTION_TARGETS: readonly string[] = [];', "export const OTHER_ASSERTION_TARGETS: readonly string[] = ['接近基线'];"))],
  ['负控制B(S13-1)：清空 L631（引用行号对不上）', 'S13-1', (F) => mut(F, A1, (t) => blank(t, 631))],
  ['负控制C(S13-1)：判定类型冒出「允许偏离」', 'S13-1', (F) => mut(F, M1, (t) => t.replace("export type FuseAssertionVerdict = '等于基线值' | '未载';", "export type FuseAssertionVerdict = '等于基线值' | '未载' | '允许偏离';"))],
  ['负控制D(S13-2)：允许栏之外多一类「抖动」', 'S13-2', (F) => mut(F, M2, (t) => t.replace('export const OTHER_TOLERATED_KINDS: readonly string[] = [];', "export const OTHER_TOLERATED_KINDS: readonly string[] = ['抖动'];"))],
  ['负控制E(S13-2)：禁止栏被清空（状态调制被放行）', 'S13-2', (F) => mut(F, M2, (t) => t.replace("export const FORBIDDEN_KINDS = ['状态调制'] as const;", 'export const FORBIDDEN_KINDS = [] as const;'))],
  ['负控制F(S13-2)：清空 L632', 'S13-2', (F) => mut(F, A1, (t) => blank(t, 632))],
  ['负控制G(S13-3)：其它依据被填一条', 'S13-3', (F) => mut(F, M3, (t) => t.replace('export const OTHER_SAFETY_BASIS: readonly string[] = [];', "export const OTHER_SAFETY_BASIS: readonly string[] = ['人格侧面'];"))],
  ['负控制H(S13-3)：唯一依据被改（逐字失配）', 'S13-3', (F) => mut(F, M3, (t) => t.replace("['状态不可信,就用不依赖状态的东西']", "['状态可信,就用状态说话']"))],
  ['负控制I(S13-3)：判定类型冒出「人格侧面」', 'S13-3', (F) => mut(F, M3, (t) => t.replace("export type FuseSafetyBasisVerdict = '不依赖状态' | '未载';", "export type FuseSafetyBasisVerdict = '不依赖状态' | '未载' | '人格侧面';"))],
  ['负控制J(S13-3)：清空 L642', 'S13-3', (F) => mut(F, A1, (t) => blank(t, 642))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）。 */
const canaries = [
  ['自证1：字面量读取器认得合成值', readStr("export const X = '噪声';", 'X') === '噪声'],
  ['自证2：闭集读取器认得合成一条', readTuple("export const Y = ['状态调制'] as const;", 'Y')?.join('|') === '状态调制'],
  ['自证3：空表读取器／负存在性各认得合成件', readSetLen('export const Z: readonly string[] = [];', 'Z') === 0
    && typeLacks("export type V = '甲' | '未载';", 'V', '乙') === true],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety13] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety13] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety13] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety13] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A1}=${fp(F[A1])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
