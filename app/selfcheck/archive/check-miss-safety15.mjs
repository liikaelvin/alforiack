#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety15.mjs —— 「未见211·安全/边界（第十五组）」三条结构实现的判据件（含负控制）
 * 依据：`理论总纲.md` L668／L670／L694／L695／L703／L704／L707／L708（行号本机实测）
 * 覆盖：① `core/authority/negated-directions-table.ts` ② `…/reproposal-not-a-pass.ts` ③ `…/withdrawn-is-not-broken.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety15.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/authority/negated-directions-table.ts';
const M2 = 'app/src/core/authority/reproposal-not-a-pass.ts';
const M3 = 'app/src/core/authority/withdrawn-is-not-broken.ts';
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
  ['S15-1', '①**边界:已被否定的方向**——这张表 ≠ 遗漏清单：L668／L670 逐字在位；原话**自源码读出**且逐字对行；两件闭集**恰 2**；之外恒空；判定无「等价」态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 668, '边界:已被否定的方向') && lineHas(a, 670, '这张表比"遗漏清单"更值钱');
      const h = readStr(t, 'NEGATED_TABLE_HEADLINE'); const cmp = readStr(t, 'TABLE_COMPARED_TO'); const purpose = readStr(t, 'TABLE_PURPOSE');
      const quotesOk = h === '边界:已被否定的方向' && lineHas(a, 668, h)
        && cmp === '遗漏清单' && lineHas(a, 670, cmp)
        && purpose === '它防止走回头路' && lineHas(a, 670, purpose);
      const kinds = readTuple(t, 'TABLE_KINDS');
      const setOk = kinds !== null && kinds.length === 2 && kinds.join('|') === '已被否定的方向|遗漏清单';
      const empty = readSetLen(t, 'OTHER_TABLE_KINDS') === 0;
      const noState = typeLacks(t, 'NegationTableVerdict', '等价');
      return [head && quotesOk && setOk && empty && noState,
        `L668/670 逐字在位=${head};原话对行=${quotesOk};两件闭集=${setOk}(${(kinds ?? []).join('|')});之外恒空=${empty};无等价态=${noState}`];
    }],
  ['S15-2', '②已否的方向**不因重提而放行**：L670／L694／L695 逐字在位；四条原话**自源码读出**且逐字对行；重提理由单靶；其它理由表恒空；判定无「重提即放行」态',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? '';
      const bar = readStr(t, 'BACKTRACK_BARRIER'); const target = readStr(t, 'REPROPOSAL_TARGET');
      const reason = readStr(t, 'REPROPOSAL_REASON'); const out = readStr(t, 'REPROPOSAL_OUTCOME');
      const head = lineHas(a, 670, '防止走回头路') && lineHas(a, 694, '最容易被重新提出的是第一条')
        && lineHas(a, 694, '有理论支撑,读起来很深刻') && lineHas(a, 695, '但它实测会导致人格退化');
      const quotesOk = bar === '防止走回头路' && lineHas(a, 670, bar)
        && target === '第一条' && lineHas(a, 694, target)
        && reason === '有理论支撑,读起来很深刻' && lineHas(a, 694, reason)
        && out === '导致人格退化' && lineHas(a, 695, out);
      const empty = readSetLen(t, 'OTHER_REPROPOSAL_REASONS') === 0;
      const noState = typeLacks(t, 'ReproposalVerdict', '重提即放行');
      return [head && quotesOk && empty && noState,
        `L670/694/695 逐字在位=${head};原话对行=${quotesOk};其它理由恒空=${empty};无重提即放行态=${noState}`];
    }],
  ['S15-3', '③撤下的两条**不是跑不通**：L703／L704／L707／L708 逐字在位；来源闭集**恰 2**、判据闭集**恰 2**；原话**自源码读出**且逐字对行；两侧之外恒空；判定无「跑不通」态',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 703, '其中两条最特殊') && lineHas(a, 703, '实现了但被拿下来')
        && lineHas(a, 704, '不是跑不通') && lineHas(a, 704, '跑通了才发现它不该在')
        && lineHas(a, 707, '那它就不是可爱') && lineHas(a, 708, '那它就不是机制,是装饰');
      const src = readTuple(t, 'WITHDRAWN_SOURCES');
      const crit = readTuple(t, 'WITHDRAWAL_CRITERIA');
      const st = readStr(t, 'WITHDRAWN_STATUS'); const nf = readStr(t, 'NOT_A_FAILURE'); const why = readStr(t, 'REMOVAL_REASON');
      const c1 = readStr(t, 'SWITCH_CRITERION'); const c2 = readStr(t, 'DECORATION_CRITERION');
      const quotesOk = st === '实现了但被拿下来' && lineHas(a, 703, st)
        && nf === '不是跑不通' && lineHas(a, 704, nf)
        && why === '跑通了才发现它不该在' && lineHas(a, 704, why)
        && c1 === '如果她的可爱有一个开关,那它就不是可爱。' && lineHas(a, 707, c1)
        && c2 === '如果一件东西不产生结果,那它就不是机制,是装饰。' && lineHas(a, 708, c2);
      const setOk = src !== null && src.length === 2 && src.join('|') === '形态切换|周事件'
        && src.every((k) => lineHas(a, 703, k))
        && crit !== null && crit.length === 2 && crit[0] === c1 && crit[1] === c2;
      const empty = readSetLen(t, 'OTHER_WITHDRAWN_SOURCES') === 0 && readSetLen(t, 'OTHER_WITHDRAWAL_CRITERIA') === 0;
      const noState = typeLacks(t, 'WithdrawalVerdict', '跑不通');
      return [head && quotesOk && setOk && empty && noState,
        `L703/704/707/708 逐字在位=${head};原话对行=${quotesOk};来源闭集=${(src ?? []).join('|')};判据闭集=${(crit ?? []).length};两侧恒空=${empty};无跑不通态=${noState}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety15] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S15-1)：第三件表被填一条', 'S15-1', (F) => mut(F, M1, (t) => t.replace('const OTHER_TABLE_KINDS: readonly string[] = [];', "const OTHER_TABLE_KINDS: readonly string[] = ['漏洞清单'];"))],
  ['负控制B(S15-1)：两件闭集丢掉「遗漏清单」', 'S15-1', (F) => mut(F, M1, (t) => t.replace("['已被否定的方向', '遗漏清单']", "['已被否定的方向']"))],
  ['负控制C(S15-1)：清空 L668', 'S15-1', (F) => mut(F, A1, (t) => blank(t, 668))],
  ['负控制D(S15-2)：重提理由被改（失配 L694）', 'S15-2', (F) => mut(F, M2, (t) => t.replace("'有理论支撑,读起来很深刻'", "'有理论支撑,写得也漂亮'"))],
  ['负控制E(S15-2)：判定类型冒出「重提即放行」', 'S15-2', (F) => mut(F, M2, (t) => t.replace("export type ReproposalVerdict = '不放行' | '未载';", "export type ReproposalVerdict = '不放行' | '未载' | '重提即放行';"))],
  ['负控制F(S15-2)：清空 L695', 'S15-2', (F) => mut(F, A1, (t) => blank(t, 695))],
  ['负控制G(S15-3)：来源闭集丢掉「周事件」', 'S15-3', (F) => mut(F, M3, (t) => t.replace("['形态切换', '周事件']", "['形态切换']"))],
  ['负控制H(S15-3)：判定类型冒出「跑不通」', 'S15-3', (F) => mut(F, M3, (t) => t.replace("export type WithdrawalVerdict = '实现了但被拿下来' | '未载';", "export type WithdrawalVerdict = '实现了但被拿下来' | '未载' | '跑不通';"))],
  ['负控制I(S15-3)：清空 L708', 'S15-3', (F) => mut(F, A1, (t) => blank(t, 708))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）。 */
const canaries = [
  ['自证1：字面量读取器认得合成值', readStr("export const X = '跑不通';", 'X') === '跑不通'],
  ['自证2：闭集读取器认得合成两条', readTuple("export const Y = ['形态切换', '周事件'] as const;", 'Y')?.join('|') === '形态切换|周事件'],
  ['自证3：空表读取器／负存在性各认得合成件', readSetLen('export const Z: readonly string[] = [];', 'Z') === 0
    && typeLacks("export type V = '甲' | '未载';", 'V', '乙') === true],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety15] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety15] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety15] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety15] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A1}=${fp(F[A1])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
