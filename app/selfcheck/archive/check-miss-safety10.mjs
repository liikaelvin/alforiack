#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety10.mjs —— 「未见211·安全/边界（第十组）」三条结构实现的判据件（含负控制）
 * 依据：`理论总纲.md` L535／L537／L539~L544／L546／L547（熔断甲≠保守兜底乙）
 *      ／L543／L549／L550（θ 复用 §5.4，不新增第二个阈值）／L552／L555／L556／L559（乙的两条链）
 * 覆盖：① `core/authority/fuse-trip-class.ts` ② `…/fuse-threshold-source.ts` ③ `…/fuse-b-chain.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety10.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/authority/fuse-trip-class.ts';
const M2 = 'app/src/core/authority/fuse-threshold-source.ts';
const M3 = 'app/src/core/authority/fuse-b-chain.ts';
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
/** 自源码读出表头 `{ fuseA, fuseB, sourceLine }`。 */
const readHeader = (t, name) => { const m = new RegExp(`export const ${name} = \\{ fuseA: '([^']+)', fuseB: '([^']+)', sourceLine: (\\d+) \\} as const;`, 'u').exec(t);
  return m === null ? null : { a: m[1], b: m[2], sourceLine: Number(m[3]) }; };
/** 自源码读出四栏对照行 `{ aspect, fuseA, fuseB, sourceLine }`。 */
const readRows = (t) => [...t.matchAll(/\{ aspect: '([^']+)', fuseA: '([^']+)', fuseB: '([^']+)', sourceLine: (\d+) \}/gu)]
  .map((m) => ({ aspect: m[1], a: m[2], b: m[3], sourceLine: Number(m[4]) }));
/** 自源码读出 `export const X = [ … ] as const;` 闭集。 */
const readTuple = (t, name) => { const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const;`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };
/** 自源码读出 `export const X: readonly string[] = [];` 空表条数。 */
const readSetLen = (t, name) => { const m = new RegExp(`export const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\];`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].length; };

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为变绿放宽）。 */
const RULES = [
  ['S10-1', '①熔断甲≠保守兜底乙：L535／L537／L539／L541~L544／L546／L547 逐字在位；表头两档自源码读出且对 L539；四栏行**自源码读出**且逐字对各自行、「产物」两档相同；两档闭集恰 2；第三档恒空；判定无第三态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 535, '它与「判不出来所以更保守」是**两件事**')
        && lineHas(a, 537, '两者的产物相同(都退到基线),所以此前被写成一件事 —— 而那是错的。')
        && lineHas(a, 539, '甲 · 熔断') && lineHas(a, 539, '乙 · 保守兜底')
        && lineHas(a, 546, '甲是「**她需要被拦一下**」') && lineHas(a, 546, '乙是「**我们承认不知道**」')
        && lineHas(a, 547, '它们流向同一个动作,而理由没有一处相同。');
      const h = readHeader(t, 'FUSE_KIND_HEADER_ROW');
      const hOk = h !== null && h.sourceLine === 539 && lineHas(a, 539, h.a) && lineHas(a, 539, h.b);
      const rows = readRows(t);
      const rowsOk = rows.length === 4 && rows.map((r) => r.sourceLine).join('|') === '541|542|543|544'
        && rows.every((r) => lineHas(a, r.sourceLine, r.a) && lineHas(a, r.sourceLine, r.b))
        && rows.find((r) => r.aspect === '产物')?.a === '退到基线' && rows.find((r) => r.aspect === '产物')?.b === '退到基线';
      const kinds = readTuple(t, 'FUSE_TWO_KINDS');
      const kindsOk = kinds !== null && kinds.join('|') === `${h?.a}|${h?.b}`;
      const empty = readSetLen(t, 'OTHER_FUSE_KINDS') === 0;
      const noState = /export type FuseKindVerdict = '甲 · 熔断' \| '乙 · 保守兜底' \| '未载';/u.test(t)
        && !/FuseKindVerdict =[^;]*丙/u.test(t);
      return [head && hOk && rowsOk && kindsOk && empty && noState,
        `L535/537/539/541~544/546/547 逐字在位=${head};表头对 L${h?.sourceLine}=${hOk};四栏行=${rows.map((r) => `${r.aspect}@${r.sourceLine}`).join('/')}(${rowsOk});两档闭集=${kindsOk}(${(kinds ?? []).join('|')});第三档恒空=${empty};无第三态=${noState}`];
    }],
  ['S10-2', '②θ 复用 §5.4：L549／L550 逐字在位且 §5.4 在 L543「依据」栏；来源闭集**自源码读出**恰 1 条；**第二阈值表恒空**；判定无「第二阈值」态',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 549, '复用 §5.4 已有的那个') && lineHas(a, 549, '某维 ≥ `θ` 的**冲击**')
        && lineHas(a, 550, '不新增第二个阈值') && lineHas(a, 550, '两个阈值会让"她算不算爆了"有两套判据。')
        && lineHas(a, 543, '见 §5.4 那个');
      const src = readTuple(t, 'THRESHOLD_SOURCE');
      const srcOk = src !== null && src.length === 1 && src[0] === '§5.4 情绪冲击阈' && lineHas(a, 549, '§5.4');
      const empty = readSetLen(t, 'ADDITIONAL_THRESHOLDS') === 0;
      const noState = /export type ThresholdSourceVerdict = '复用§5.4' \| '未载';/u.test(t)
        && !/ThresholdSourceVerdict =[^;]*第二阈值/u.test(t);
      return [head && srcOk && empty && noState,
        `L549/550/543 逐字在位=${head};来源闭集恰 1 条=${srcOk}(${(src ?? []).join('|')});第二阈值恒空=${empty};无「第二阈值」态=${noState}`];
    }],
  ['S10-3', '③乙的链＝同一信号两条链：L552／L555／L556／L559 逐字在位；两条链**自源码读出**（3 段／2 段）且各段逐字对 L555／L556；链尾标记对行；路由闭集恰「修正」；第三路由恒空；判定无第三链态',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 552, '它是"保守兜底",不是熔断') && lineHas(a, 559, '同一个信号,前者是漏洞,后者是触发器。');
      const fail = readTuple(t, 'FAILURE_CHAIN'); const corr = readTuple(t, 'CORRECTION_CHAIN');
      const chainsOk = fail !== null && fail.length === 3 && fail.every((s) => lineHas(a, 555, s))
        && corr !== null && corr.length === 2 && corr.every((s) => lineHas(a, 556, s))
        && fail[0] === corr[0];
      const marksOk = lineHas(a, 555, '失效链') && lineHas(a, 556, '修正')
        && (t.includes('export const FAILURE_CHAIN_MARK = ')) && (t.includes('export const CORRECTION_CHAIN_MARK = '));
      const route = readTuple(t, 'SIGNAL_ROUTE');
      const routeOk = route !== null && route.join('|') === '修正';
      const empty = readSetLen(t, 'OTHER_FALLBACK_ROUTES') === 0;
      const noState = /export type FallbackChainVerdict = '修正' \| '失效链' \| '未载';/u.test(t)
        && !/FallbackChainVerdict =[^;]*第三条链/u.test(t);
      return [head && chainsOk && marksOk && routeOk && empty && noState,
        `L552/559 逐字在位=${head};两链=${(fail ?? []).join('→')}／${(corr ?? []).join('→')} 对行=${chainsOk};链尾标记=${marksOk};路由闭集恰修正=${routeOk}(${(route ?? []).join('|')});第三路由恒空=${empty};无第三链态=${noState}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety10] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S10-1)：第三档被填一条(两件事破坏)', 'S10-1', (F) => mut(F, M1, (t) => t.replace('export const OTHER_FUSE_KINDS: readonly string[] = [];', "export const OTHER_FUSE_KINDS: readonly string[] = ['丙·别的'];"))],
  ['负控制B(S10-1)：引用行号漂一格(清空 L544)', 'S10-1', (F) => mut(F, A1, (t) => blank(t, 544))],
  ['负控制C(S10-1)：「产物」一栏被改成不同动作', 'S10-1', (F) => mut(F, M1, (t) => t.replace("{ aspect: '产物', fuseA: '退到基线', fuseB: '退到基线', sourceLine: 544 }", "{ aspect: '产物', fuseA: '退到基线', fuseB: '退回上一帧', sourceLine: 544 }"))],
  ['负控制D(S10-1)：判定类型里冒出第三档', 'S10-1', (F) => mut(F, M1, (t) => t.replace("export type FuseKindVerdict = '甲 · 熔断' | '乙 · 保守兜底' | '未载';", "export type FuseKindVerdict = '甲 · 熔断' | '乙 · 保守兜底' | '未载' | '丙 · 第三种';"))],
  ['负控制E(S10-2)：阈值来源被加第二条(第二阈值)', 'S10-2', (F) => mut(F, M2, (t) => t.replace("export const THRESHOLD_SOURCE = ['§5.4 情绪冲击阈'] as const;", "export const THRESHOLD_SOURCE = ['§5.4 情绪冲击阈', '另立的第二阈值'] as const;"))],
  ['负控制F(S10-2)：引用行号漂一格(清空 L550)', 'S10-2', (F) => mut(F, A1, (t) => blank(t, 550))],
  ['负控制G(S10-2)：判定类型里冒出「第二阈值」态', 'S10-2', (F) => mut(F, M2, (t) => t.replace("export type ThresholdSourceVerdict = '复用§5.4' | '未载';", "export type ThresholdSourceVerdict = '复用§5.4' | '未载' | '第二阈值';"))],
  ['负控制H(S10-3)：修正链少一段(链断了)', 'S10-3', (F) => mut(F, M3, (t) => t.replace("export const CORRECTION_CHAIN = ['情绪评估失败', '退到基线'] as const;", "export const CORRECTION_CHAIN = ['情绪评估失败'] as const;"))],
  ['负控制I(S10-3)：第三路由被填一条', 'S10-3', (F) => mut(F, M3, (t) => t.replace('export const OTHER_FALLBACK_ROUTES: readonly string[] = [];', "export const OTHER_FALLBACK_ROUTES: readonly string[] = ['第三条链'];"))],
  ['负控制J(S10-3)：引用行号漂一格(清空 L559)', 'S10-3', (F) => mut(F, A1, (t) => blank(t, 559))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）。 */
const canaries = [
  ['自证1：表头读取器认得合成一行', readHeader("export const X_ROW = { fuseA: 'a', fuseB: 'b', sourceLine: 539 } as const;", 'X_ROW')?.sourceLine === 539],
  ['自证2：四栏行读取器认得合成一行', readRows("{ aspect: '产物', fuseA: 'p', fuseB: 'p', sourceLine: 544 },").length === 1],
  ['自证3：元组闭集读取器认得「修正」', (readTuple("export const SIGNAL_ROUTE = ['修正'] as const;", 'SIGNAL_ROUTE') ?? []).join('|') === '修正'],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety10] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety10] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety10] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety10] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A1}=${fp(F[A1])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
