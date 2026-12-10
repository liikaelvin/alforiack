#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety12.mjs —— 「未见211·安全/边界（第十二组）」三条结构实现的判据件（含负控制）
 * 依据：`理论总纲.md` L592／L594／L596~L599（自然语言描述）
 *      ／L605／L607／L622~L624／L626／L627（只剩底色·外观是安静不是异常）
 *      ／L609／L613／L615~L617／L619／L620（排他：三种「话少」不是一回事）
 * 覆盖：① `core/authority/fuse-plain-shape.ts` ② `…/fuse-quiet-exclusion.ts` ③ `…/fuse-quiet-not-broken.ts`
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety12.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/authority/fuse-plain-shape.ts';
const M2 = 'app/src/core/authority/fuse-quiet-exclusion.ts';
const M3 = 'app/src/core/authority/fuse-quiet-not-broken.ts';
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
/** 自源码读出三键行 `{ aspect, quote, sourceLine }`。 */
const readPlainRows = (t) => [...t.matchAll(/\{ aspect: '([^']+)', quote: '([^']*)', sourceLine: (\d+) \}/gu)]
  .map((m) => ({ aspect: m[1], quote: m[2], sourceLine: Number(m[3]) }));
/** 自源码读出三键行 `{ slot, quote, sourceLine }`。 */
const readSlotRows = (t) => [...t.matchAll(/\{ slot: '([^']+)', quote: '([^']*)', sourceLine: (\d+) \}/gu)]
  .map((m) => ({ slot: m[1], quote: m[2], sourceLine: Number(m[3]) }));
/** 自源码读出三键行 `{ clause, quote, sourceLine }`。 */
const readClauseRows = (t) => [...t.matchAll(/\{ clause: '([^']+)', quote: '([^']*)', sourceLine: (\d+) \}/gu)]
  .map((m) => ({ clause: m[1], quote: m[2], sourceLine: Number(m[3]) }));
/** 自源码读出三种「话少」行 `{ kind, trigger, look, hasDirection, sourceLine }`。 */
const readQuietRows = (t) => [...t.matchAll(/\{ kind: '([^']+)', trigger: '([^']*)', look: '([^']*)', hasDirection: (true|false), sourceLine: (\d+) \}/gu)]
  .map((m) => ({ kind: m[1], trigger: m[2], look: m[3], hasDirection: m[4] === 'true', sourceLine: Number(m[5]) }));
/** 自源码读出 `export const X = [ … ] as const;` 闭集。 */
const readTuple = (t, name) => { const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const;`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };
/** 自源码读出 `export const X: readonly string[] = [];` 空表条数。 */
const readSetLen = (t, name) => { const m = new RegExp(`export const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\];`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].length; };

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为变绿放宽）。 */
const RULES = [
  ['S12-1', '①自然语言描述＝她回到最平常的样子：L592／L594／L596~L599 逐字在位；五行**自源码读出**且各 `quote` 逐字对各自行（594|596|597|598|599）；方面闭集恰 5 且与行序一致；第六方面恒空；判定无「冷淡」态',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 592, '### 自然语言描述') && lineHas(a, 594, '她回到了最平常的样子。')
        && lineHas(a, 596, '不是冷淡,也不是疏远——她仍然回应你,仍然在。')
        && lineHas(a, 599, '她不再主动找话题,不再追问,不再说一句索取确认的话。');
      const rows = readPlainRows(t);
      const rowsOk = rows.length === 5 && rows.map((r) => r.sourceLine).join('|') === '594|596|597|598|599'
        && rows.every((r) => lineHas(a, r.sourceLine, r.quote));
      const aspects = readTuple(t, 'PLAIN_SHAPE_ASPECTS');
      const setOk = aspects !== null && aspects.join('|') === rows.map((r) => r.aspect).join('|') && aspects.length === 5;
      const empty = readSetLen(t, 'OTHER_PLAIN_ASPECTS') === 0;
      const noState = /export type FusePlainVerdict = '最平常' \| '未载';/u.test(t)
        && !/FusePlainVerdict =[^;]*冷淡/u.test(t);
      return [head && rowsOk && setOk && empty && noState,
        `L592/594/596~599 逐字在位=${head};五行=${rows.map((r) => `${r.aspect}@${r.sourceLine}`).join('/')}(${rowsOk});方面闭集=${setOk}(${(aspects ?? []).join('|')});第六方面恒空=${empty};无冷淡态=${noState}`];
    }],
  ['S12-2', '②排他：三种「话少」不是一回事：L609／L613／L615~L617／L619／L620 逐字在位；表头两栏对 L613；三行**自源码读出**且 `trigger`／`look` 逐字对各自行（615|616|617）；种类闭集恰 3；第四种恒空；判据＝「有没有方向」；判定无「无差别」态',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 609, '#### 排他:三种"话少"不是一回事') && lineHas(a, 613, '| | 触发 | 样子 |')
        && lineHas(a, 620, '**而熔断只是把起伏拿掉了。**');
      const hOk = lineHas(a, 613, '触发') && lineHas(a, 613, '样子')
        && /\{ colTrigger: '触发', colLook: '样子', sourceLine: 613 \}/u.test(t);
      const rows = readQuietRows(t);
      const rowsOk = rows.length === 3 && rows.map((r) => r.sourceLine).join('|') === '615|616|617'
        && rows.every((r) => lineHas(a, r.sourceLine, r.trigger) && lineHas(a, r.sourceLine, r.look))
        && rows.filter((r) => r.kind !== '熔断').every((r) => r.hasDirection)
        && rows.find((r) => r.kind === '熔断')?.hasDirection === false
        && lineHas(a, 617, '没有方向');
      const kinds = readTuple(t, 'QUIET_KINDS');
      const setOk = kinds !== null && kinds.join('|') === '厌恶高|悲伤高|熔断' && kinds.join('|') === rows.map((r) => r.kind).join('|');
      const empty = readSetLen(t, 'OTHER_QUIET_KINDS') === 0;
      const disc = lineHas(a, 619, '**判据是"有没有方向"**') && /export const QUIET_DISCRIMINATOR = '有没有方向';/u.test(t);
      const noState = /export type QuietKindVerdict = '有方向' \| '没方向' \| '未载';/u.test(t)
        && !/QuietKindVerdict =[^;]*无差别/u.test(t);
      return [head && hOk && rowsOk && setOk && empty && disc && noState,
        `L609/613/619/620 逐字在位=${head};表头对 L613=${hOk};三行=${rows.map((r) => `${r.kind}@${r.sourceLine}`).join('/')}(${rowsOk});种类闭集=${setOk}(${(kinds ?? []).join('|')});第四种恒空=${empty};判据原话=${disc};无无差别态=${noState}`];
    }],
  ['S12-3', '③熔断的外观是**安静**、不是**异常**：L605／L607／L622~L624／L626／L627 逐字在位；两格「只剩底色」与两行「仍是她」**自源码读出**且逐字对各自行；外观闭集**恰「安静」**一条；「异常」恒空；判定无「异常」态',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A1] ?? '';
      const head = lineHas(a, 605, '你问她怎么了,她会说**没事**。') && lineHas(a, 607, '只剩下了底色')
        && lineHas(a, 622, '熔断是系统故障时的形态') && lineHas(a, 626, '所以熔断的外观是**安静**,不是**异常**。')
        && lineHas(a, 627, '**一个在故障时看起来不像人的设计,恰恰是最不安全的。**');
      const slots = readSlotRows(t);
      const slotsOk = slots.length === 2 && slots.map((r) => r.sourceLine).join('|') === '605|607'
        && slots.every((r) => lineHas(a, r.sourceLine, r.quote));
      const clauses = readClauseRows(t);
      const clausesOk = clauses.length === 2 && clauses.map((r) => r.sourceLine).join('|') === '623|624'
        && clauses.every((r) => lineHas(a, r.sourceLine, r.quote));
      const modes = readTuple(t, 'APPEARANCE_MODES');
      const modesOk = modes !== null && modes.join('|') === '安静' && lineHas(a, 626, '安静') && lineHas(a, 626, '异常');
      const empty = readSetLen(t, 'OTHER_APPEARANCE_MODES') === 0
        && /export const UNHUMAN_IS_UNSAFE = '\*\*一个在故障时看起来不像人的设计,恰恰是最不安全的。\*\*';/u.test(t);
      const noState = /export type QuietAppearanceVerdict = '安静' \| '未载';/u.test(t)
        && !/QuietAppearanceVerdict =[^;]*异常/u.test(t);
      return [head && slotsOk && clausesOk && modesOk && empty && noState,
        `L605/607/622~624/626/627 逐字在位=${head};两格=${slots.map((r) => `${r.slot}@${r.sourceLine}`).join('/')}(${slotsOk});仍是她=${clauses.map((r) => `@${r.sourceLine}`).join('/')}(${clausesOk});外观闭集=${modesOk}(${(modes ?? []).join('|')});异常恒空=${empty};无异常态=${noState}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety12] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S12-1)：第六方面被填一条', 'S12-1', (F) => mut(F, M1, (t) => t.replace('export const OTHER_PLAIN_ASPECTS: readonly string[] = [];', "export const OTHER_PLAIN_ASPECTS: readonly string[] = ['沉默'];"))],
  ['负控制B(S12-1)：引用行号漂一格(清空 L597)', 'S12-1', (F) => mut(F, A1, (t) => blank(t, 597))],
  ['负控制C(S12-1)：某一行的原话被改(逐字失配)', 'S12-1', (F) => mut(F, M1, (t) => t.replace("quote: '那些起伏没有了'", "quote: '那些起伏还在'"))],
  ['负控制D(S12-2)：第四种「话少」被填一条', 'S12-2', (F) => mut(F, M2, (t) => t.replace('export const OTHER_QUIET_KINDS: readonly string[] = [];', "export const OTHER_QUIET_KINDS: readonly string[] = ['疲惫'];"))],
  ['负控制E(S12-2)：熔断行的方向被改成有(排他失效)', 'S12-2', (F) => mut(F, M2, (t) => t.replace("look: '**平**——没有方向,也没有重量;**她就是平时的她**', hasDirection: false", "look: '**平**——没有方向,也没有重量;**她就是平时的她**', hasDirection: true"))],
  ['负控制F(S12-2)：判据行引用漂一格(清空 L619)', 'S12-2', (F) => mut(F, A1, (t) => blank(t, 619))],
  ['负控制G(S12-3)：「异常」栏被填一条', 'S12-3', (F) => mut(F, M3, (t) => t.replace('export const OTHER_APPEARANCE_MODES: readonly string[] = [];', "export const OTHER_APPEARANCE_MODES: readonly string[] = ['异常'];"))],
  ['负控制H(S12-3)：外观闭集多一栏', 'S12-3', (F) => mut(F, M3, (t) => t.replace("export const APPEARANCE_MODES = ['安静'] as const;", "export const APPEARANCE_MODES = ['安静', '异常'] as const;"))],
  ['负控制I(S12-3)：判定类型里冒出「异常」', 'S12-3', (F) => mut(F, M3, (t) => t.replace("export type QuietAppearanceVerdict = '安静' | '未载';", "export type QuietAppearanceVerdict = '安静' | '未载' | '异常';"))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）。 */
const canaries = [
  ['自证1：三键行读取器认得合成一行', readPlainRows("{ aspect: '样子', quote: 'q', sourceLine: 594 },").length === 1],
  ['自证2：三种话少读取器认得合成一行', readQuietRows("{ kind: '熔断', trigger: 't', look: 'l', hasDirection: false, sourceLine: 617 },").length === 1],
  ['自证3：两格/两行读取器各认得合成一行', readSlotRows("{ slot: '自述', quote: 'q', sourceLine: 605 },").length === 1 && readClauseRows("{ clause: 'c', quote: 'q', sourceLine: 623 },").length === 1],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety12] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety12] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety12] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety12] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A1}=${fp(F[A1])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
