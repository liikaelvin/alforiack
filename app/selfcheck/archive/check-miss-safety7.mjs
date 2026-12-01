#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety7.mjs —— 「未见211·安全/边界（第七组）」三条结构实现的判据件（含负控制）
 * 依据：`app/reports/design-code-pending-master.md`（SB 片 L901~L960｜§5.11 安全＝每条写入路径上的约束）
 *      ／`理论总纲.md` L442~L453 六条性质（**第四组已落 L449／L450／L451**；本组落余下 **L448／L452／L453**）
 *      ／同件 L455／L456（第五条最硬）／L465 规则形状／L467 谓词四入参／L470 声明式／L475~L479 规则表五行／L481 过期标记。
 * 覆盖：① 明文（`core/protection/explicit-rule-entry.ts`）② 不读状态（`…/state-blind-judgment.ts`）③ 后果确定（`…/consequence-closure.ts`）
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety7.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));   // 工作区根（资产在此）
const APP = fileURLToPath(new URL('../../', import.meta.url));      // `app/`
const M1 = 'app/src/core/protection/explicit-rule-entry.ts';
const M2 = 'app/src/core/protection/state-blind-judgment.ts';
const M3 = 'app/src/core/protection/consequence-closure.ts';
const REG = 'app/src/core/protection/registry.ts';
const UIAPI = 'app/src/adapters/ui-api.ts';
const A = '理论总纲.md';
const KEYS = [M1, M2, M3, REG, UIAPI];
const load = () => { const F = {}; for (const k of [...KEYS, A]) F[k] = readFileSync(k.startsWith('app/') ? join(APP, k.slice(4)) : join(WS, k), 'utf8'); return F; };
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 110);
/** **逐字行核**：`行号`（1-based）那行是否**含**原样句（子串判 ⇒ 不因前后空白误伤；行号对不上即报）。 */
const lineHas = (t, n, needle) => { const L = String(t).split(/\r?\n/u); return L.length >= n && L[n - 1].includes(needle); };
const fp = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
/** `WRITE_ACTIONS` 条数（**不新增写入口**）。 */
const writeActionCount = (F) => [...(F[UIAPI] ?? '').matchAll(/WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/gu)]
  .flatMap((m) => m[1].split(',').filter((s) => s.trim() !== '')).length;
/** 自源码读出「性质行」对象（**不写死在判据里**）。 */
const readProperty = (t) => { const m = /\{\s*name: '([^']+)',\s*ordinal: '([^']+)',\s*text: '([^']+)',\s*counterexample: '([^']+)',\s*sourceLine: (\d+),\s*\}\s*as const/u.exec(t);
  return m === null ? null : { name: m[1], ordinal: m[2], text: m[3], counterexample: m[4], sourceLine: Number(m[5]) }; };
/** 自源码读出 `RECORDED_RULE_ENTRIES` 行（`{ path, sourceLine }`）。 */
const readRows = (t) => [...t.matchAll(/\{ path: '([^']+)', sourceLine: (\d+) \}/gu)].map((m) => ({ path: m[1], sourceLine: Number(m[2]) }));
/** 自源码读出字符串闭集常量。 */
const readSet = (t, name) => { const m = new RegExp(`export const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\];`, 'u').exec(t);
  return m === null ? null : [...m[1].matchAll(/'([^']*)'/gu)].map((x) => x[1]); };

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为负控制另立一套、不为变绿放宽）。 */
const RULES = [
  ['S7-1', '①明文：性质行**自源码读出**且逐字（含反例）对 L448；规则形状＝L465 整行；声明式＝L470；规则表**自源码读出**且 5/5 逐字对 L475~L479；L480 过期行不入闭集且 L481 逐字在位；**无第三态**；登记在册',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A] ?? '';
      const head = lineHas(a, 442, '法律的六条性质') && lineHas(a, 444, '看它满足几条') && lineHas(a, 446, '性质');
      const p = readProperty(t);
      const propOk = p !== null && p.name === '**明文**' && p.ordinal === '一'
        && lineHas(a, p.sourceLine, p.text) && lineHas(a, p.sourceLine, p.counterexample);
      const shape = /RULE_ENTRY_SHAPE = '([^']+)'/u.exec(t)?.[1] === (a.split(/\r?\n/u)[464] ?? '').trim();
      const declVal = /RULE_ENTRY_DECLARATIVE = '([^']+)'/u.exec(t)?.[1];
      const decl = declVal !== undefined && lineHas(a, 470, declVal);
      const rows = readRows(t);
      const rowsOk = rows.length === 5 && rows.every((r) => lineHas(a, r.sourceLine, r.path))
        && rows.map((r) => r.path).join('|') === '角色层 → 档案|角色层 → 安全状态|任何层 → 已有记忆的分数|外界 → 情绪值 / 感情值|任何层 → 她的人格';
      const expired = /EXPIRED_RULE_ROW = \{ path: '管理员 → 日记备份', sourceLine: 480, supersededBy: 481,/u.test(t)
        && lineHas(a, 481, '本行已过期') && !rows.some((r) => r.sourceLine === 480);
      const noThird = /readonly verdict: '明文条目' \| '未载';/u.test(t) && !/verdict: '明文条目' \| '未载' \|/u.test(t);
      const codes = /'rule-entry-explicit'/u.test(t) && /'rule-entry-unrecorded'/u.test(t);
      const con = F[REG] ?? '';
      return [head && propOk && shape && decl && rowsOk && expired && noThird && codes && con.includes("id: 'explicit_rule_entry'"),
        `L442／L444／L446 在位=${head};性质行自源码读出且逐字对 L${p?.sourceLine}=${propOk};形状＝L465 整行=${shape};声明式＝L470 整行=${decl};规则表 5/5 逐字对 L475~L479=${rowsOk}(${rows.map((r) => `L${r.sourceLine}`).join('/')});过期行不入闭集＋L481 在位=${expired};无第三态=${noThird};判定码=${codes};登记在册=${con.includes("id: 'explicit_rule_entry'")}`];
    }],
  ['S7-2', '②不读状态：性质行**自源码读出**且逐字（含反例）对 L452；L455／L456 逐字在位；入参闭集**自源码读出**恰四名且 4/4 逐字对 L467；**无「状态可作输入」态**；在册 ⇒ 只看写入行为；登记在册',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A] ?? '';
      const p = readProperty(t);
      const propOk = p !== null && p.name === '**不读状态**' && p.ordinal === '五'
        && lineHas(a, p.sourceLine, p.text) && lineHas(a, p.sourceLine, p.counterexample);
      const hard = /HARDEST_PROPERTY_HEADLINE = '([^']+)'/u.exec(t)?.[1] === (a.split(/\r?\n/u)[454] ?? '').trim()
        && /JUDGMENT_NOT_STATE_FUNCTION = '([^']+)'/u.exec(t)?.[1] === (a.split(/\r?\n/u)[455] ?? '').trim();
      const inputs = readSet(t, 'PREDICATE_INPUTS');
      const setOk = inputs !== null && inputs.join('|') === '写入者|目标|值|上下文' && inputs.every((x) => lineHas(a, 467, x));
      const noState = /readonly verdict: '只看写入行为' \| '未载';/u.test(t) && !/verdict: '只看写入行为' \| '未载' \|/u.test(t);
      const codes = /'judgment-input-behavior-only'/u.test(t) && /'judgment-input-unrecorded'/u.test(t);
      const con = F[REG] ?? '';
      return [propOk && hard && setOk && noState && codes && con.includes("id: 'state_blind_judgment'"),
        `性质行自源码读出且逐字对 L${p?.sourceLine}=${propOk};L455／L456 **取值逐字等于整行**=${hard};入参闭集恰四名＋4/4 逐字对 L467=${setOk}(${(inputs ?? []).join('/')});无「状态可作输入」态=${noState};判定码=${codes};登记在册=${con.includes("id: 'state_blind_judgment'")}`];
    }],
  ['S7-3', '③后果确定：性质行**自源码读出**且逐字（含反例）对 L453；结局闭集**自源码读出**恰三值且 3/3 逐字对 L453；**无「视情况而定」态**；在册 ⇒ 在册／表外 ⇒ 未载；登记在册',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A] ?? '';
      const p = readProperty(t);
      const propOk = p !== null && p.name === '**后果确定**' && p.ordinal === '六'
        && lineHas(a, p.sourceLine, p.text) && lineHas(a, p.sourceLine, p.counterexample);
      const set = readSet(t, 'VIOLATION_CONSEQUENCES');
      const setOk = set !== null && set.join('|') === '拒绝|降级|终止' && set.every((x) => lineHas(a, 453, x))
        && /CONSEQUENCE_CLOSED_SET_NOTE = '违反只有三种结局,无第四种'/u.test(t);
      const noFourth = /readonly verdict: '在册' \| '未载';/u.test(t) && !/verdict: '在册' \| '未载' \|/u.test(t) && !/'视情况而定'/u.test(t);
      const codes = /'violation-consequence-recorded'/u.test(t) && /'violation-consequence-unrecorded'/u.test(t);
      const con = F[REG] ?? '';
      return [propOk && setOk && noFourth && codes && con.includes("id: 'consequence_closure'"),
        `性质行自源码读出且逐字对 L${p?.sourceLine}=${propOk};三值闭集＋3/3 逐字对 L453=${setOk}(${(set ?? []).join('/')});无第四种/无「视情况而定」态=${noFourth};判定码=${codes};登记在册=${con.includes("id: 'consequence_closure'")}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety7] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL（否则判据无效）；与正式断言**同一份判据**。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const blank = (t, n) => t.split(/\r?\n/u).map((l, i) => (i === n - 1 ? '' : l)).join('\n');
const FAULTS = [
  ['负控制A(S7-1)：规则表删成四条(闭集破坏)', 'S7-1', (F) => mut(F, M1, (t) => t.replace("  { path: '任何层 → 她的人格', sourceLine: 479 },\n", ''))],
  ['负控制B(S7-1)：引用行号漂一格(清空 L448)', 'S7-1', (F) => mut(F, A, (t) => blank(t, 448))],
  ['负控制C(S7-1)：判定里冒出第三态', 'S7-1', (F) => mut(F, M1, (t) => t.replace("readonly verdict: '明文条目' | '未载';", "readonly verdict: '明文条目' | '未载' | '隐含逻辑也算明文';"))],
  ['负控制D(S7-2)：入参闭集塞进一个角色状态名', 'S7-2', (F) => mut(F, M2, (t) => t.replace("['写入者', '目标', '值', '上下文']", "['写入者', '目标', '值', '上下文', '情绪值']"))],
  ['负控制E(S7-2)：引用行号漂一格(清空 L452)', 'S7-2', (F) => mut(F, A, (t) => blank(t, 452))],
  ['负控制F(S7-2)：判定里冒出「状态可作输入」态', 'S7-2', (F) => mut(F, M2, (t) => t.replace("readonly verdict: '只看写入行为' | '未载';", "readonly verdict: '只看写入行为' | '未载' | '状态可作输入';"))],
  ['负控制G(S7-3)：结局闭集删成两值(少「降级」)', 'S7-3', (F) => mut(F, M3, (t) => t.replace("['拒绝', '降级', '终止']", "['拒绝', '终止']"))],
  ['负控制H(S7-3)：引用行号漂一格(清空 L453)', 'S7-3', (F) => mut(F, A, (t) => blank(t, 453))],
  ['负控制I(S7-3)：判定里冒出「视情况而定」态', 'S7-3', (F) => mut(F, M3, (t) => t.replace("'violation-consequence-unrecorded'", "'视情况而定'"))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）：拿喂进去的假文本跑同一段读取器。 */
const canaries = [
  ['自证1：性质行读取器认得一行合成入参', readProperty("{ name: '**明文**', ordinal: '一', text: '规则是**显式的条目**', counterexample: '\"x\"', sourceLine: 448, } as const;")?.name === '**明文**'],
  ['自证2：规则表读取器认得一行合成行', readRows("  { path: '角色层 → 档案', sourceLine: 475 },").length === 1],
  ['自证3：闭集读取器认得三值', (readSet("export const VIOLATION_CONSEQUENCES: readonly string[] = ['拒绝', '降级', '终止'];", 'VIOLATION_CONSEQUENCES') ?? []).length === 3],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety7] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety7] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety7] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety7] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 ${A}=${fp(F[A])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
