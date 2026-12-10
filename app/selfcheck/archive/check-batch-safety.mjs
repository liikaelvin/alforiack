#!/usr/bin/env node
/**
 * app/selfcheck/check-batch-safety.mjs —— 「成批推进：safety 模块」三条结构实现的判据件（含负控制）
 * 依据：`世界系统.md` L906／L907／L778／L780／L784／L785；`修订档案.md` L118／L122；`team/spec-stage8.md` L98（行号本机实测）
 * 覆盖：① `core/protection/safety-layer-speaks.ts` ② `…/two-filters.ts` ③ `…/two-letters.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-batch-safety.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/protection/safety-layer-speaks.ts';
const M2 = 'app/src/core/protection/two-filters.ts';
const M3 = 'app/src/core/protection/two-letters.ts';
const UIAPI = 'app/src/adapters/ui-api.ts';
const A1 = '世界系统.md';
const A2 = '修订档案.md';
const A3 = 'team/spec-stage8.md';
const W18 = 'app/src/core/world/miss-world18.ts';
const KEYS = [M1, M2, M3, UIAPI, W18];
const load = () => { const F = {}; for (const k of [...KEYS, A1, A2, A3]) F[k] = readFileSync(k.startsWith('app/') ? join(APP, k.slice(4)) : join(WS, k), 'utf8'); return F; };
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 110);
/** **逐字行核**：`行号`（1-based）那行是否**含**原样句（行号对不上即报）。 */
const lineHas = (t, n, needle) => { const L = String(t).split(/\r?\n/u); return L.length >= n && L[n - 1].includes(needle); };
/** `WRITE_ACTIONS` 条数（**不新增写入口**）。 */
const writeActionCount = (F) => [...(F[UIAPI] ?? '').matchAll(/WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/gu)]
  .flatMap((m) => m[1].split(',').filter((s) => s.trim() !== '')).length;
/** 自源码读出 `export const X = '…';` 的值。 */
const readStr = (t, name) => { const m = new RegExp(`export const ${name} = '((?:[^'\\\\]|\\\\.)*)';`, 'u').exec(t); return m === null ? null : m[1]; };
/** 自源码读出 `export const X = [ … ] as const;`（字符串元素闭集）。 */
const readTuple = (t, name) => { const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const;`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };
/** 自源码读出 `export const X: readonly string[] = [];` 的条数。 */
const readSetLen = (t, name) => { const m = new RegExp(`export const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\];`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].length; };
/** 判定类型里是否**没有**某个态（负存在性）。 */
const typeLacks = (t, typeName, state) => { const m = new RegExp(`export type ${typeName} =[^;]*;`, 'u').exec(t); return m !== null && !m[0].includes(state); };
/** 某函数体的返回值里是否**恒**为给定字符串（缺省值不裁的情形）。 */
const returnsConst = (t, fnName, value) => new RegExp(`function ${fnName}\\(\\)[^{]*\\{\\s*return '${value}';\\s*\\}`, 'u').test(t);

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为变绿放宽）。 */
const RULES = [
  ['BS-1', '①**安全层开口**——平时只拦不出声，只在必须让人面对时开口：L906／L907／spec-L98 逐字在位；原话**自源码读出**且逐字对行；开口场合闭集**恰 2** 且两条均在 L907；之外恒空；判定无「一直开口」态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? ''; const s = F[A3] ?? ''; const w = F[W18] ?? '';
      const quietRef = (F[M1] ?? '').includes('export const QUIET_RULE = SAFETY_LAYER_SILENT_UNLESS_FACED_RULE;')
        && readStr(w, 'SAFETY_LAYER_SILENT_UNLESS_FACED_RULE') === '平时只拦,不出声。'
        && (F[M1] ?? '').includes("from '../world/miss-world18.js'");
      const when = readStr(t, 'SPEAKS_WHEN'); const notChar = readStr(t, 'NOT_A_CHARACTER');
      const occ = readTuple(t, 'OPENING_OCCASIONS'); const o1 = readStr(t, 'OCCASION_ASCENSION'); const o2 = readStr(t, 'OCCASION_VIOLATION');
      const head = lineHas(a, 906, '平时只拦,不出声') && lineHas(a, 906, '必须让人面对')
        && lineHas(a, 907, '飞升确认仪式') && lineHas(a, 907, '触犯提示') && lineHas(s, 98, '它不是角色');
      const quotesOk = quietRef
        && when === '必须让人面对' && lineHas(a, 906, when)
        && notChar === '它不是角色' && lineHas(s, 98, notChar)
        && o1 === '飞升确认仪式' && lineHas(a, 907, o1) && o2 === '触犯提示' && lineHas(a, 907, o2);
      const setOk = occ !== null && occ.length === 2 && occ.join('|') === '飞升确认仪式|触犯提示' && occ.every((k) => lineHas(a, 907, k));
      const empty = readSetLen(t, 'OTHER_OPENING_OCCASIONS') === 0;
      const noState = typeLacks(t, 'SafetySpeaksVerdict', '一直开口');
      return [head && quotesOk && setOk && empty && noState,
        `L906/907 逐字在位=${head};原话对行=${quotesOk};开口场合闭集=${setOk}(${(occ ?? []).join('|')});之外恒空=${empty};无一直开口态=${noState}`];
    }],
  ['BS-2', '②**两条约束**——安全层／上帝阻止，理由不是同一条：L118／L778／L780／L784／L785 逐字在位；过滤器闭集**恰 2**；两条理由各自逐字且**不同**；条文／形状两列逐字且**不互换**；之外恒空；判定无「理由相同」态',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? ''; const r = F[A2] ?? '';
      const f1 = readStr(t, 'FILTER_SAFETY'); const f2 = readStr(t, 'FILTER_GOD');
      const why1 = readStr(t, 'REASON_SAFETY'); const why2 = readStr(t, 'REASON_GOD');
      const rule = readStr(t, 'REASON_RULE'); const notLayer = readStr(t, 'NOT_A_LAYER'); const two = readStr(t, 'TWO_CONSTRAINTS');
      const fil = readTuple(t, 'TWO_FILTERS');
      const head = lineHas(r, 118, '理由不是同一条') && lineHas(a, 778, '不是一层') && lineHas(a, 780, '两种约束')
        && lineHas(a, 784, 'safe_rules') && lineHas(a, 784, '每一条写入路径上的约束')
        && lineHas(a, 785, '世界法则') && lineHas(a, 785, '在次元壁这一处求值');
      const quotesOk = f1 === '安全层' && lineHas(r, 118, f1) && lineHas(a, 784, f1)
        && f2 === '上帝阻止' && lineHas(r, 118, f2) && lineHas(a, 785, f2)
        && why1 === '保护人与她' && lineHas(r, 118, why1)
        && why2 === '保护世界的成立' && lineHas(r, 118, why2)
        && rule === '理由不是同一条' && lineHas(r, 118, rule)
        && notLayer === '不是一层' && lineHas(a, 778, notLayer)
        && two === '两种约束' && lineHas(a, 780, two);
      const setOk = fil !== null && fil.length === 2 && fil.join('|') === '安全层|上帝阻止';
      const empty = readSetLen(t, 'OTHER_FILTERS') === 0;
      const colsOk = t.includes("ruleWhere: 'safe_rules'") && t.includes("shape: '每一条写入路径上的约束'")
        && t.includes("ruleWhere: '世界法则'") && t.includes("shape: '在次元壁这一处求值'");
      const distinct = why1 !== why2;
      const noState = typeLacks(t, 'FilterReasonVerdict', '理由相同');
      return [head && quotesOk && setOk && empty && colsOk && distinct && noState,
        `L118/778/780/784/785 逐字在位=${head};原话对行=${quotesOk};过滤器闭集=${setOk};条文形状两列=${colsOk};理由不同=${distinct};之外恒空=${empty};无理由相同态=${noState}`];
    }],
  ['BS-3', '③**两封信不对称**——`修订档案.md` L122 逐字在位；两封文案闭集**恰 2**；收件人闭集**恰 2** 且**各投一封不同人**；之外恒空；判定无「同一封信」态；**内容面冲突未裁** ⇒ `userLetterWording()` 恒 `未载`',
    (F) => {
      const t = F[M3] ?? ''; const r = F[A2] ?? '';
      const rule = readStr(t, 'ASYMMETRY_RULE'); const u = readStr(t, 'LETTER_TO_USER'); const h = readStr(t, 'LETTER_TO_HER');
      const letters = readTuple(t, 'LETTERS'); const who = readTuple(t, 'RECIPIENTS');
      const head = lineHas(r, 122, '两封信不对称') && lineHas(r, 122, '你触犯了安全保护')
        && lineHas(r, 122, '她只收到') && lineHas(r, 122, '消息被世界拒绝了');
      const quotesOk = rule === '两封信不对称' && lineHas(r, 122, rule)
        && u === '你触犯了安全保护' && lineHas(r, 122, u)
        && h === '消息被世界拒绝了' && lineHas(r, 122, h);
      const setOk = letters !== null && letters.length === 2 && letters.join('|') === '你触犯了安全保护|消息被世界拒绝了'
        && who !== null && who.length === 2 && who.join('|') === '用户|她'
        && (t.includes("if (letter === LETTER_TO_USER) return '用户';") && t.includes("if (letter === LETTER_TO_HER) return '她';"));
      const empty = readSetLen(t, 'OTHER_LETTERS') === 0;
      const noState = typeLacks(t, 'LetterVerdict', '同一封信');
      const gap = returnsConst(t, 'userLetterWording', '未载');
      return [head && quotesOk && setOk && empty && noState && gap,
        `L122 逐字在位=${head};原话对行=${quotesOk};两封闭集/收件人闭集=${setOk};之外恒空=${empty};无同一封信态=${noState};内容面缺口显式=${gap}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-batch-safety] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(BS-1)：开口场合漏掉「触犯提示」', 'BS-1', (F) => mut(F, M1, (t) => t.replace("['飞升确认仪式', '触犯提示']", "['飞升确认仪式']"))],
  ['负控制B(BS-1)：场合之外表被填一条', 'BS-1', (F) => mut(F, M1, (t) => t.replace('const OTHER_OPENING_OCCASIONS: readonly string[] = [];', "const OTHER_OPENING_OCCASIONS: readonly string[] = ['每周例会'];"))],
  ['负控制C(BS-1)：判定类型冒出「一直开口」', 'BS-1', (F) => mut(F, M1, (t) => t.replace("export type SafetySpeaksVerdict = '开口' | '未载';", "export type SafetySpeaksVerdict = '开口' | '未载' | '一直开口';"))],
  ['负控制D(BS-1)：清空 L906', 'BS-1', (F) => mut(F, A1, (t) => blank(t, 906))],
  ['负控制E(BS-2)：理由被改成同一条', 'BS-2', (F) => mut(F, M2, (t) => t.replace("export const REASON_GOD = '保护世界的成立';", "export const REASON_GOD = '保护人与她';"))],
  ['负控制F(BS-2)：过滤器闭集漏掉「上帝阻止」', 'BS-2', (F) => mut(F, M2, (t) => t.replace("['安全层', '上帝阻止']", "['安全层']"))],
  ['负控制G(BS-2)：判定类型冒出「理由相同」', 'BS-2', (F) => mut(F, M2, (t) => t.replace("export type FilterReasonVerdict = '理由不同' | '未载';", "export type FilterReasonVerdict = '理由不同' | '未载' | '理由相同';"))],
  ['负控制H(BS-2)：清空 L785', 'BS-2', (F) => mut(F, A1, (t) => blank(t, 785))],
  ['负控制I(BS-3)：她那封被换字（失配 L122）', 'BS-3', (F) => mut(F, M3, (t) => t.replace("export const LETTER_TO_HER = '消息被世界拒绝了';", "export const LETTER_TO_HER = '消息被拒绝了';"))],
  ['负控制J(BS-3)：收件人闭集漏掉「她」', 'BS-3', (F) => mut(F, M3, (t) => t.replace("export const RECIPIENTS = ['用户', '她'] as const;", "export const RECIPIENTS = ['用户'] as const;"))],
  ['负控制K(BS-3)：判定类型冒出「同一封信」', 'BS-3', (F) => mut(F, M3, (t) => t.replace("export type LetterVerdict = LetterRecipient | '未载';", "export type LetterVerdict = LetterRecipient | '未载' | '同一封信';"))],
  ['负控制L(BS-3)：内容面缺口被填成单一答案', 'BS-3', (F) => mut(F, M3, (t) => t.replace("export function userLetterWording(): '未载' {\n  return '未载';", "export function userLetterWording(): '未载' {\n  return LETTER_TO_USER;"))],
  ['负控制M(BS-3)：清空 L122', 'BS-3', (F) => mut(F, A2, (t) => blank(t, 122))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）。 */
const canaries = [
  ['自证1：字面量读取器认得合成值', readStr("export const X = '触犯提示';", 'X') === '触犯提示'],
  ['自证2：闭集读取器认得合成两条', readTuple("export const Y = ['安全层', '上帝阻止'] as const;", 'Y')?.join('|') === '安全层|上帝阻止'],
  ['自证3：空表／负存在性／恒值函数读取器各认得合成件', readSetLen('export const Z: readonly string[] = [];', 'Z') === 0
    && typeLacks("export type V = '甲' | '未载';", 'V', '乙') === true
    && returnsConst("export function f(): '未载' {\n  return '未载';\n}", 'f', '未载') === true],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-batch-safety] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-batch-safety] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-batch-safety] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-batch-safety] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 世界系统=${fp(F[A1])} 修订档案=${fp(F[A2])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;

function fp(t) { let h = 2166136261; const s = String(t); for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
