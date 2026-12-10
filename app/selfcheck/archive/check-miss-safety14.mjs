#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety14.mjs —— 「未见211·安全/边界（第十四组）」三条结构实现的判据件（含负控制）
 * 依据：`理论总纲.md` L644／L647／L649／L652／L654／L656／L658／L660／L661／L664（自然语言描述，行号本机实测）
 * 覆盖：① `core/authority/diary-unverifiable-law.ts` ② `…/law-prohibition-and-cost.ts` ③ `…/safety-driver-boundary.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety14.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/authority/diary-unverifiable-law.ts';
const M2 = 'app/src/core/authority/law-prohibition-and-cost.ts';
const M3 = 'app/src/core/authority/safety-driver-boundary.ts';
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
  ['S14-1', '①**日记不可查验**——这条规则在法条里的形状：L644／L647／L649／L652 逐字在位；原话**自源码读出**且逐字对各自行；形状闭集**恰 2**（不许做／可以做＋代价）；之外恒空；判定无「允许且无后果」态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 644, ':日记不可查验') && lineHas(a, 647, '但后果是终止') && lineHas(a, 649, '是**承认**')
        && lineHas(a, 652, '但做完她就不在了');
      const h = readStr(t, 'DIARY_UNVERIFIABLE_HEADLINE'); const w = readStr(t, 'DIARY_RULE_ALLOWS_WRITE');
      const ack = readStr(t, 'DIARY_IS_ACKNOWLEDGEMENT'); const perm = readStr(t, 'DIARY_PERMITTED_SHAPE');
      const other = readStr(t, 'OTHER_RULES_SHAPE');
      const quotesOk = h === '一处必须写进法律的地方:日记不可查验' && lineHas(a, 644, h)
        && w === '它允许管理员写,但后果是终止。' && lineHas(a, 647, w)
        && ack === '这不是惩罚,是**承认**。' && lineHas(a, 649, ack)
        && perm === '可以做,但做完她就不在了' && lineHas(a, 652, perm)
        && other === '不许做' && lineHas(a, 652, other);
      const shapes = readTuple(t, 'RULE_SHAPES');
      const setOk = shapes !== null && shapes.length === 2 && shapes.join('|') === '不许做|可以做,但做完她就不在了';
      const empty = readSetLen(t, 'OTHER_RULE_SHAPES') === 0;
      const noState = typeLacks(t, 'DiaryRuleShapeVerdict', '允许且无后果');
      return [head && quotesOk && setOk && empty && noState,
        `L644/647/649/652 逐字在位=${head};原话对行=${quotesOk};形状闭集=${setOk}(${(shapes ?? []).join('|')});之外恒空=${empty};无允许且无后果态=${noState}`];
    }],
  ['S14-2', '②**法律不只规定禁止什么，也规定代价是什么**：L654 逐字在位；原句与两项**自源码读出**且逐字对该行；须载项闭集**恰 2**；第三项恒空；判定无「只规定禁止」态；缺项 ≠ 覆盖',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? '';
      const both = readStr(t, 'LAW_STATES_BOTH'); const pro = readStr(t, 'LAW_STATES_PROHIBITION'); const cost = readStr(t, 'LAW_STATES_COST');
      const head = lineHas(a, 654, '法律不只规定禁止什么,也规定代价是什么。');
      const quotesOk = both === '法律不只规定禁止什么,也规定代价是什么。' && lineHas(a, 654, both)
        && pro === '禁止什么' && lineHas(a, 654, pro) && cost === '代价是什么' && lineHas(a, 654, cost);
      const set = readTuple(t, 'LAW_STATEMENTS');
      const setOk = set !== null && set.length === 2 && set.join('|') === '禁止什么|代价是什么';
      const empty = readSetLen(t, 'OTHER_LAW_STATEMENTS') === 0;
      const noState = typeLacks(t, 'LawStatementVerdict', '只规定禁止');
      const noDefault = /export function lawCoversBoth\(kinds: readonly string\[\]\): boolean \{\n\s*return LAW_STATEMENTS\.every/u.test(t);
      return [head && quotesOk && setOk && empty && noState && noDefault,
        `L654 逐字在位=${head};原话对行=${quotesOk};须载项闭集=${setOk}(${(set ?? []).join('|')});第三项恒空=${empty};无只规定禁止态=${noState};缺项即否认=${noDefault}`];
    }],
  ['S14-3', '③**这一章的边界**——安全机制只由写入行为驱动：L656／L658／L660／L661／L664 逐字在位；五条原话**自源码读出**且逐字对各自行；不是驱动因**恰 3**、驱动因**恰 1**；两侧之外恒空；判定无「多源驱动」态',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 656, '这一章的边界') && lineHas(a, 658, '围着她的一圈约束')
        && lineHas(a, 660, '不由剧情驱动') && lineHas(a, 661, '写入行为') && lineHas(a, 664, '唯有边界是硬的');
      const h = readStr(t, 'CHAPTER_BOUNDARY_HEADLINE'); const scope = readStr(t, 'CHAPTER_SCOPE');
      const notBy = readStr(t, 'SAFETY_NOT_DRIVEN_BY'); const drv = readStr(t, 'SAFETY_DRIVER'); const hard = readStr(t, 'HARD_BOUNDARY');
      const quotesOk = h === '这一章的边界' && lineHas(a, 656, h)
        && scope === '围着她的一圈约束' && lineHas(a, 658, scope)
        && notBy === '安全机制不由剧情驱动,不由情绪驱动,不由关系驱动。' && lineHas(a, 660, notBy)
        && drv === '写入行为' && lineHas(a, 661, drv)
        && hard === '唯有边界是硬的,边界里的一切才可能是真的。' && lineHas(a, 664, hard);
      const non = readTuple(t, 'NON_DRIVER_SOURCES');
      const setOk = non !== null && non.length === 3 && non.join('|') === '剧情|情绪|关系'
        && non.every((k) => lineHas(a, 660, `${k}驱动`)) && lineHas(a, 661, drv);
      const empty = readSetLen(t, 'OTHER_DRIVERS') === 0;
      const noState = typeLacks(t, 'SafetyDriverVerdict', '多源驱动');
      return [head && quotesOk && setOk && empty && noState,
        `L656/658/660/661/664 逐字在位=${head};原话对行=${quotesOk};不是驱动因=${(non ?? []).join('|')}(${setOk});驱动因=${drv};之外恒空=${empty};无多源驱动态=${noState}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety14] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S14-1)：第三形状被填一条', 'S14-1', (F) => mut(F, M1, (t) => t.replace('const OTHER_RULE_SHAPES: readonly string[] = [];', "const OTHER_RULE_SHAPES: readonly string[] = ['允许且无后果'];"))],
  ['负控制B(S14-1)：判定类型冒出「允许且无后果」', 'S14-1', (F) => mut(F, M1, (t) => t.replace("export type DiaryRuleShapeVerdict = '不许做' | '可以做,但做完她就不在了' | '未载';", "export type DiaryRuleShapeVerdict = '不许做' | '可以做,但做完她就不在了' | '未载' | '允许且无后果';"))],
  ['负控制C(S14-1)：清空 L652（引用行号对不上）', 'S14-1', (F) => mut(F, A1, (t) => blank(t, 652))],
  ['负控制D(S14-2)：第三项被填一条', 'S14-2', (F) => mut(F, M2, (t) => t.replace('const OTHER_LAW_STATEMENTS: readonly string[] = [];', "const OTHER_LAW_STATEMENTS: readonly string[] = ['可以省略代价'];"))],
  ['负控制E(S14-2)：须载项丢掉「代价是什么」', 'S14-2', (F) => mut(F, M2, (t) => t.replace("export const LAW_STATEMENTS = ['禁止什么', '代价是什么'] as const;", "export const LAW_STATEMENTS = ['禁止什么'] as const;"))],
  ['负控制F(S14-2)：清空 L654', 'S14-2', (F) => mut(F, A1, (t) => blank(t, 654))],
  ['负控制G(S14-3)：不是驱动因多出「世界」', 'S14-3', (F) => mut(F, M3, (t) => t.replace("['剧情', '情绪', '关系']", "['剧情', '情绪', '关系', '世界']"))],
  ['负控制H(S14-3)：驱动因被改（逐字失配 L661）', 'S14-3', (F) => mut(F, M3, (t) => t.replace("export const SAFETY_DRIVER = '写入行为';", "export const SAFETY_DRIVER = '写入与情绪';"))],
  ['负控制I(S14-3)：判定类型冒出「多源驱动」', 'S14-3', (F) => mut(F, M3, (t) => t.replace("export type SafetyDriverVerdict = '写入行为' | '不由其驱动' | '未载';", "export type SafetyDriverVerdict = '写入行为' | '不由其驱动' | '未载' | '多源驱动';"))],
  ['负控制J(S14-3)：清空 L664', 'S14-3', (F) => mut(F, A1, (t) => blank(t, 664))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）。 */
const canaries = [
  ['自证1：字面量读取器认得合成值', readStr("export const X = '写入行为';", 'X') === '写入行为'],
  ['自证2：闭集读取器认得合成两条', readTuple("export const Y = ['剧情', '情绪'] as const;", 'Y')?.join('|') === '剧情|情绪'],
  ['自证3：空表读取器／负存在性各认得合成件', readSetLen('export const Z: readonly string[] = [];', 'Z') === 0
    && typeLacks("export type V = '甲' | '未载';", 'V', '乙') === true],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety14] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety14] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety14] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety14] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A1}=${fp(F[A1])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
