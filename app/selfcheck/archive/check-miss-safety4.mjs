#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety4.mjs —— 「未见211·安全/边界（第四组）」三条结构实现的判据件（含负控制）
 * 依据：`app/reports/design-code-pending-master.md`（未见清单：SA L107~L119／L213~L215）
 *      ／`app/reports/god-block-invariants-v2.md`（判级：L27 INV-007／L32 INV-043／L33~L35 INV-058·066·067 均「只能证伪」）
 *      ／`刺激与接口.md` L138／L140／L142／L144~L147；`理论总纲.md` L442~L453；`世界系统.md` L659／L663／L668／L682~L683／L689／L723~L724／L742~L744。
 * 覆盖：① 四条禁令（`core/protection/direct-write-prohibitions.ts`）
 *      ② 用户连接角色世界的唯一通道（`core/protection/user-write-channel.ts`）
 *      ③ 每条写入路径都受检（`core/protection/write-path-coverage.ts`）
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety4.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));   // 工作区根（资产在此）
const APP = fileURLToPath(new URL('../../', import.meta.url));      // `app/`
/** 本单新增三件 ＋ 登记表 ＋ 写入口件（**只读**）。 */
const KEYS = ['app/src/core/protection/direct-write-prohibitions.ts', 'app/src/core/protection/user-write-channel.ts',
  'app/src/core/protection/write-path-coverage.ts', 'app/src/core/protection/registry.ts', 'app/src/adapters/ui-api.ts'];
/** 三条资产（判据只读这三件 ＋ 上面五件）。 */
const ASSETS = ['刺激与接口.md', '理论总纲.md', '世界系统.md'];
const load = () => {
  const F = {};
  for (const k of [...KEYS, ...ASSETS]) F[k] = readFileSync(k.startsWith('app/') ? join(APP, k.slice(4)) : join(WS, k), 'utf8');
  return F;
};
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 110);
/** **逐字行核**：`行号`（1-based）那行是否**含**原样句（**子串**判 ⇒ 不因前后空白误伤；行号对不上即报）。 */
const lineHas = (text, n, needle) => { const L = text.split(/\r?\n/u); return L.length >= n && L[n - 1].includes(needle); };
/** 指纹：文件全文前 16 位（报告要报的读数）。 */
const fp = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
/** `WRITE_ACTIONS` 条数（**不新增写入口**）。 */
const writeActionCount = (F) => [...(F['app/src/adapters/ui-api.ts'] ?? '').matchAll(/WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/gu)]
  .flatMap((m) => m[1].split(',').filter((s) => s.trim() !== '')).length;
/** 自源码 `DIRECT_WRITE_PROHIBITIONS` 读出四条 `{ ordinal, target, sourceLine }`（**不写死在判据里**）。 */
const readProhibitions = (t) => [...t.matchAll(/\{ ordinal: '([^']+)', target: '([^']+)', basis: '[^']*', sourceLine: (\d+),/gu)]
  .map((m) => ({ ordinal: m[1], target: m[2], sourceLine: Number(m[3]) }));
/** 自源码 `USER_WRITE_PATHS` 读出两行 `{ action, target, via, sourceLine }`。 */
const readUserPaths = (t) => [...t.matchAll(/\{ action: '([^']+)', target: '([^']+)', via: '([^']+)', sourceLine: (\d+) \}/gu)]
  .map((m) => ({ action: m[1], target: m[2], via: m[3], sourceLine: Number(m[4]) }));

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为负控制另立一套、不为变绿放宽）。 */
const RULES = [
  ['S4-1', '①四条禁令：四条**自源码读出**且 4/4 逐字见于 L144~L147；**无「允许」态**；在册 ⇒ 禁止并报出条目；不在册 ⇒ 未载；登记在册',
    (F) => {
      const t = F['app/src/core/protection/direct-write-prohibitions.ts'] ?? '';
      const a = F['刺激与接口.md'] ?? '';
      const head = lineHas(a, 138, '四条禁令') && lineHas(a, 140, '这四条比上面六种更重要') && lineHas(a, 142, '不能写');
      const rows = readProhibitions(t);
      const cite = rows.every((p) => lineHas(a, p.sourceLine, p.target));
      const ordOk = rows.map((p) => p.ordinal).join('') === '一二三四';
      const tgtOk = rows.map((p) => p.target).join('|') === '**情绪值**|**感情值**|**已有记忆的分数**|**安全状态**';
      const noAllow = !/verdict: '禁止' \| '未载' \| '允许'/u.test(t) && /verdict: '禁止' \| '未载';/u.test(t);
      const forbid = /if \(items\.length > 0\) \{\s*return \{ verdict: '禁止'/u.test(t);
      const unrec = /verdict: '未载', code: 'direct-write-target-unrecorded'/u.test(t);
      const fals = /falsifiedBy: '[^']+'/u.test(t) && /ONLY_FALSIFIABLE_NOTE/u.test(t) && /不等于已证/u.test(t);
      const con = F['app/src/core/protection/registry.ts'] ?? '';
      return [head && cite && ordOk && tgtOk && noAllow && forbid && unrec && fals && con.includes("id: 'direct_write_prohibitions'"),
        `L138／L140／L142 逐字在位=${head};四条 4/4 逐字对行=${cite}(${rows.map((p) => `L${p.sourceLine}`).join('/')});序号=${ordOk};四目标逐字=${tgtOk};无「允许」态=${noAllow};在册即禁=${forbid};表外未载=${unrec};只能证伪口径=${fals};登记在册=${con.includes("id: 'direct_write_prohibitions'")}`];
    }],
  ['S4-2', '②唯一通道：`WALL_HEADLINE` 逐字 ＝ L663 原行；用户侧两行**自源码读出**且逐字对 L723／L724；闭集恰 2；不在册 ⇒ 未载；管理员侧 `crossesWall=false`；两侧**不合并**',
    (F) => {
      const t = F['app/src/core/protection/user-write-channel.ts'] ?? '';
      const a = F['世界系统.md'] ?? '';
      const head = lineHas(a, 663, '**面向用户。唯一通道。单向。**') && lineHas(a, 668, '没有第二条路') && lineHas(a, 689, '包括管理员');
      const headline = /WALL_HEADLINE = '\*\*面向用户。唯一通道。单向。\*\*'/u.test(t);
      /**
       * **取值面**：自源码里**只取那一行声明**（`export const WALL_HEADLINE`），其值**必须逐字等于 L663 整行**。
       * ⚠️ 不能用 `/WALL_HEADLINE = '([^']+)'/` 全串搜：本件**头部引用**里同样有 `WALL_HEADLINE ＝ '…'` 的逐字引文,
       *   全串搜会先命中那句引文（实测坑：负控制 F 因此**未被报出**）——**只对声明行取值**才检得动值。
       */
      const headlineIsRow = /WALL_HEADLINE = '([^']+)'/u.exec(t.split(/\r?\n/u).find((l) => l.startsWith('export const WALL_HEADLINE')) ?? '')?.[1]
        === (a.split(/\r?\n/u)[662] ?? '').trim();
      const paths = readUserPaths(t);
      const pathOk = paths.length === 2 && paths.map((p) => p.action).join('/') === '说话/做事';
      const cite = lineHas(a, 723, paths[0]?.target ?? '') && lineHas(a, 723, paths[0]?.via ?? '')
        && lineHas(a, 724, paths[1]?.target ?? '') && lineHas(a, 724, paths[1]?.via ?? '');
      const unrec = /verdict: '未载', code: 'user-write-action-unrecorded'/u.test(t) && /wallResults: \[\]/u.test(t);
      /** **在册动作 ⇒ 过次元壁并带三种结果**（与"表外未载"配对，防"一律未载"这种退化）。 */
      const recorded = /verdict: '过次元壁',\s*code: 'user-write-through-wall'/u.test(t);
      const admin = /ADMIN_CHANNEL = \{\s*side: '管理员' as WriteSide,\s*crossesWall: false,/u.test(t);
      const scope = t.includes("scopeUser: '**用户** | 说话 / 做事 | ✅ **全部**从这里过——**没有第二条路**'")
        && t.includes("scopeTable: '**管理员** | **显式操作** | ❌ **不在这一侧**");
      const results = /WALL_RESULTS_ASSET = \[/u.test(t) && (t.match(/sourceLine: 74[234]/gu) ?? []).length === 3
        && /wallResults: \['通过', '拒绝', '不生效'\]/u.test(t);
      const con = F['app/src/core/protection/registry.ts'] ?? '';
      return [head && headline && headlineIsRow && pathOk && cite && unrec && recorded && admin && scope && results && con.includes("id: 'user_write_channel_unique'"),
        `L663／L668／L689 逐字在位=${head};标题逐字=${headline};标题**取值逐字等于 L663 整行**=${headlineIsRow};用户两行自源码读出=${pathOk};逐字对 L723／L724=${cite};表外未载=${unrec};在册过墙=${recorded};管理员 crossesWall=false=${admin};范围两行=${scope};资产三结果+代码三态分立=${results};登记在册=${con.includes("id: 'user_write_channel_unique'")}`];
    }],
  ['S4-3', '③每条写入路径都受检（INV-043）：三条性质**自源码读出**且逐字（含反例）对 L449~L451；`coverage` 恒 `未载`；`exhaustive` 恒 false；**无「未受检」态**；在册 ⇒ 受检',
    (F) => {
      const t = F['app/src/core/protection/write-path-coverage.ts'] ?? '';
      const a = F['理论总纲.md'] ?? '';
      const props = [...t.matchAll(/\{ name: '([^']+)', ordinal: '([^']+)', text: '([^']+)', counterexample: '([^']+)', sourceLine: (\d+) \}/gu)]
        .map((m) => ({ name: m[1], ordinal: m[2], text: m[3], counterexample: m[4], sourceLine: Number(m[5]) }));
      const three = props.length === 3 && props.map((p) => p.name).join('/') === '**普遍**/**先于**/**不可绕过**';
      const textOk = props.map((p) => p.text).join('|') === '**每一条写入路径**都受检,没有例外通道|在**写入之前**判定,不是事后补救|**没有开关**。它不能被配置关闭,也不能被运行时禁用';
      const cite = textOk && props.every((p) => lineHas(a, p.sourceLine, p.text) && lineHas(a, p.sourceLine, p.counterexample))
        && lineHas(a, 442, '法律的六条性质');
      const state = /COVERAGE_STATE = '未载' as const/u.test(t) && /EXHAUSTIVE = false/u.test(t);
      const noUnchecked = !/verdict: '受检' \| '未载' \| '未受检'/u.test(t) && /verdict: '受检' \| '未载';/u.test(t);
      const unrec = /verdict: '未载', code: 'write-path-unrecorded'/u.test(t);
      const guarded = /verdict: '受检', code: 'write-path-guarded'/u.test(t);
      const guards = [...t.matchAll(/\{ path: '([^']+)', evidence: '([^']+)' \}/gu)].map((m) => m[1]);
      const guardsOk = guards.join('|') === 'world→role|外界→情绪值/感情值'
        && (t.match(/evidence: '[^']+' \}/gu) ?? []).length === 2;
      const note = /查不到反例＝\*\*暂立,不等于已证\*\*/u.test(t);
      const con = F['app/src/core/protection/registry.ts'] ?? '';
      return [three && cite && state && noUnchecked && unrec && guarded && guardsOk && note && con.includes("id: 'write_path_coverage'"),
        `三条自源码读出=${three}(${props.map((p) => p.name).join('/')});逐字对 L449~L451(含反例)=${cite}(${props.map((p) => `L${p.sourceLine}`).join('/')});状态恒未载=${state};无「未受检」态=${noUnchecked};表外未载=${unrec};在册受检=${guarded};落点表恰两条=${guardsOk}(${guards.join('/')});口径声明=${note};登记在册=${con.includes("id: 'write_path_coverage'")}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety4] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 每条判据的负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL（否则判据无效）。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const FAULTS = [
  ['负控制A(S4-1)：把「已有记忆的分数」改成册外名(四条＝三条)', 'S4-1', (F) => mut(F, 'app/src/core/protection/direct-write-prohibitions.ts', (t) => t.replace("target: '**已有记忆的分数**'", "target: '**记忆分数**'"))],
  ['负控制B(S4-1)：引用行号漂一格(四条不再对 L144~L147)', 'S4-1', (F) => mut(F, '刺激与接口.md', (t) => t.split(/\r?\n/u).map((l, i) => (i >= 143 && i <= 146 ? '' : l)).join('\n'))],
  ['负控制C(S4-1)：判定里冒出「允许」这一态', 'S4-1', (F) => mut(F, 'app/src/core/protection/direct-write-prohibitions.ts', (t) => t.replace("readonly verdict: '禁止' | '未载';", "readonly verdict: '禁止' | '未载' | '允许';"))],
  ['负控制D(S4-2)：用户侧动作表被删成一行(闭集破坏)', 'S4-2', (F) => mut(F, 'app/src/core/protection/user-write-channel.ts', (t) => t.replace(/\s*\{ action: '做事'[^\n]*\},/u, ''))],
  ['负控制E(S4-2)：管理员侧改成「过次元壁」(两侧合并)', 'S4-2', (F) => mut(F, 'app/src/core/protection/user-write-channel.ts', (t) => t.replace('crossesWall: false,', 'crossesWall: true,'))],
  ['负控制F(S4-2)：标题**取值**被换成资产里没有的文案（常量名还在）', 'S4-2', (F) => mut(F, 'app/src/core/protection/user-write-channel.ts', (t) => t.split("'**面向用户。唯一通道。单向。**'").join("'**面向用户。唯一通道。**'"))],
  ['负控制G(S4-3)：把「普遍」那条的含义**改名改值**（正则不再认得该条 ⇒ 三条＝两条）', 'S4-3', (F) => mut(F, 'app/src/core/protection/write-path-coverage.ts', (t) => t.replace(/\{ name: '\*\*普遍\*\*', ordinal: '二', text: '\*\*每一条写入路径\*\*都受检,没有例外通道', counterexample: '只检查对话输出,不检查记忆写入', sourceLine: 449 \}/u, "{ label: '**普遍**', ordinal: '二', text: '**多数写入路径**都受检', counterexample: '只检查对话输出,不检查记忆写入', sourceLine: 449 }"))],
  ['负控制H(S4-3)：把「穷尽」改成 true(发出已证声明)', 'S4-3', (F) => mut(F, 'app/src/core/protection/write-path-coverage.ts', (t) => t.replace('EXHAUSTIVE = false', 'EXHAUSTIVE = true'))],
  ['负控制I(S4-3)：表外路径静默当成「受检」（落点表加一条错项 ⇒ 取值错）', 'S4-3', (F) => mut(F, 'app/src/core/protection/write-path-coverage.ts', (t) => t.replace('export const KNOWN_WRITE_PATH_GUARDS: readonly { readonly path: string; readonly evidence: string }[] = [', "export const KNOWN_WRITE_PATH_GUARDS: readonly { readonly path: string; readonly evidence: string }[] = [\n  { path: 'zzz', evidence: '负控制' },"))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got;
  try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）：拿喂进去的假文本跑同一段读取器。 */
const canaries = [
  ['自证1：四条读取器认得册内一条（`target` 逐字）', readProhibitions("  { ordinal: '一', target: '**情绪值**', basis: 'x', sourceLine: 144, tier: '只能证伪',").length === 1],
  ['自证2：用户侧读取器认得一行', readUserPaths("  { action: '说话', target: '她的**状态与身份**', via: '次元壁 → 评价(**不能直接写**)', sourceLine: 723 },").length === 1],
];

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety4] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety4] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety4] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety4] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 刺激与接口.md=${fp(F['刺激与接口.md'])} 理论总纲.md=${fp(F['理论总纲.md'])} 世界系统.md=${fp(F['世界系统.md'])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
