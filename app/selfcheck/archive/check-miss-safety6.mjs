#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety6.mjs —— 「未见211·安全/边界（第六组）」三条结构实现的判据件（含负控制）
 * 依据：`app/reports/design-code-pending-master.md`（未见 211：`VA` 片 `safe_*` 一组／`DY` 片 L625~L638·L690~L698）
 *      ／`变量关系表.md` §2.9「安全」（L269／L275~L277／L279~L281）／`日记系统.md` §10.2（L625~L638）、§4.2 L281、§10.3 L688~L698。
 * 覆盖：① 安全一组「有意无消费者」（`core/protection/safety-vars-no-consumer.ts`）
 *      ② 加密与钥匙隔离（`core/protection/key-isolation.ts`）
 *      ③ 销毁日记＝只有她能执行（`core/protection/diary-destroy-authority.ts`）
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety6.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));
const APP = fileURLToPath(new URL('../../', import.meta.url));
const M1 = 'app/src/core/protection/safety-vars-no-consumer.ts';
const M2 = 'app/src/core/protection/key-isolation.ts';
const M3 = 'app/src/core/protection/diary-destroy-authority.ts';
const REG = 'app/src/core/protection/registry.ts';
const UIAPI = 'app/src/adapters/ui-api.ts';
const A1 = '变量关系表.md';
const A2 = '日记系统.md';
/** 装载：**全部 `app/src/**\/*.ts`**（读侧负存在性的扫描面）＋ 登记表 ＋ 三资产。 */
const load = () => {
  const F = {};
  (function walk(d) { for (const e of readdirSync(d)) { const p = join(d, e); const st = statSync(p); if (st.isDirectory()) walk(p); else if (p.endsWith('.ts')) F[join('app/src', p.slice(join(APP, 'src').length + 1)).replace(/\\/gu, '/')] = readFileSync(p, 'utf8'); } })(join(APP, 'src'));
  for (const k of [A1, A2]) F[k] = readFileSync(join(WS, k), 'utf8');
  return F;
};
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 400);
const L = (t) => String(t ?? '').split(/\r?\n/u);
/** 逐字行核：`行号`（1-based）那行是否**含**原样句（子串判 ⇒ 不因前后空白误伤）。 */
const lineHas = (text, n, needle) => { const a = L(text); return a.length >= n && a[n - 1].includes(needle); };
const fp = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
const quoted = (s) => [...String(s ?? '').matchAll(/'([^']*)'/gu)].map((m) => m[1]);
/** 自源码取值（**不写死在判据里**）。 */
const decl = (t, name) => quoted(new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const`, 'u').exec(t)?.[1]);
const str1 = (t, name) => new RegExp(`export const ${name} = '([^']*)'`, 'u').exec(t)?.[1];
const num1 = (t, name) => new RegExp(`export const ${name} = (true|false)`, 'u').exec(t)?.[1];
const readKeyRows = (t) => [...t.matchAll(/\{ item: '([^']+)', design: '([^']+)', sourceLine: (\d+) \}/gu)].map((m) => ({ item: m[1], design: m[2], sourceLine: Number(m[3]) }));
const readPairRows = (t) => [...t.matchAll(/\{ operation: '([^']+)', who: '([^']+)', consequence: '([^']+)', sourceLine: (\d+) \}/gu)].map((m) => ({ operation: m[1], who: m[2], consequence: m[3], sourceLine: Number(m[4]) }));
/** 去注释（块注释 + 行注释）后逐行保留；**块注释替换为等长空白 ⇒ 行号不漂**。 */
const stripComments = (src) => String(src).replace(/\/\*[\s\S]*?\*\//gu, (m) => m.replace(/[^\n]/gu, '')).split(/\r?\n/u).map((l) => l.replace(/\/\/.*$/u, ''));
/** 读侧扫描器（**与 `safety-vars-no-consumer.ts` 的 `findSafetyVarReaders` 同一手法**；此处独立实现以证检测器可命中）。 */
function findReaders(sources, names, skip = '', prefix = 'app/src/') {
  const IDENT = /[A-Za-z0-9_$]/u; const hits = [];
  for (const [file, src] of Object.entries(sources)) { if (file === skip || !file.startsWith(prefix)) continue;
    for (const [i, line] of stripComments(src).entries()) for (const n of names) {
      for (let at = line.indexOf(n); at >= 0; at = line.indexOf(n, at + 1)) {
        if (!IDENT.test(at > 0 ? line[at - 1] : '') && !IDENT.test(line[at + n.length] ?? '')) hits.push(`${file}:${i + 1}:${n}`);
      }
    }
  }
  return hits;
}
/** `WRITE_ACTIONS` 条数（**不新增写入口**）。 */
const writeActionCount = (F) => [...(F[UIAPI] ?? '').matchAll(/WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/gu)].flatMap((m) => m[1].split(',').filter((s) => s.trim() !== '')).length;
/**
 * **已记录的「非读」落点**（每条带理由；**只用来剔除读数里的同形/顺带命中，不用来放宽断言**）。
 * 口径：断言仍是「**未记录的命中＝0**」——任何**新**文件里的命中都会判 FAIL。
 * ⚠️ 限界（**我方推演，非所有者口径**）：① `frozen` 与档案冻结读数/字符串 `frozen-cannot-restart` **同形**；
 * ② 连字符串（`frozen-cannot-restart`）也会被当成一次命中（连接符不是标识符字符）。
 */
const NON_READ_HITS = [
  ['app/src/core/init/baseline-snapshot.ts', 'safe_breaker', '作「落基线」调用者表字面量（`初始化清单.md` L269），非读该安全变量的值'],
  ['app/src/types/shell.ts', 'frozen', '`ArchiveFreezeReading.frozen`（档案冻结读数，同名不同物）'],
  ['app/src/cli/stage95.ts', 'frozen', '同一档案冻结读数的输出字段'],
  ['app/src/cli/stage9-repeat.ts', 'frozen', '该 CLI 的「冻结」登记字段'],
  ['app/src/adapters/ui-api.ts', 'frozen', '字符串 `frozen-cannot-restart`'],
  ['app/src/cli/ui-shell.ts', 'frozen', '字符串 `frozen-cannot-restart`'],
];

const RULES = [
  ['S6-1', '①安全一组「有意无消费者」：闭集**自源码读出**且 4/4 逐字对 L269；`safe_rules` 例外（L275）；L276／L277／L279／L281 逐字在位；**无「有消费者」态**；读侧扫描面上**未记录的命中＝0**（同形/顺带命中逐条带理由登记）；登记在册',
    (F) => {
      const t = F[M1] ?? ''; const a = F[A1] ?? '';
      const names = decl(t, 'SAFETY_STATE_VARS');
      const unamb = decl(t, 'UNAMBIGUOUS_SAFETY_VARS');
      const setOk = names.length === 4 && names.join('|') === 'safe_breaker|fail_count|frozen|death_record';
      const unambOk = unamb.length === 3 && unamb.join('|') === 'safe_breaker|fail_count|death_record' && unamb.every((n) => names.includes(n));
      const rowOk = lineHas(a, 269, '| `safe_breaker` / `fail_count` / `frozen` / `death_record` | **S** | 系统信号 | **无模块读**——见下 |');
      const q276 = lineHas(a, 276, '> | `safe_breaker` | **无**——它是**下游的门**("退到基线"由安全层自己执行),没有任何模块**读它** |');
      const q277 = lineHas(a, 277, '> | `fail_count` / `frozen` / `death_record` | **无**——它们是**记录**,不是输入 |');
      const q279 = lineHas(a, 279, '> **这是设计事实,不是遗漏:**');
      const q281 = lineHas(a, 281, '> **安全"不读任何角色状态"**,而反过来**角色也不读安全状态**。');
      const exc = str1(t, 'SAFE_RULES_EVALUATED_VAR') === 'safe_rules' && lineHas(a, 275, '> | `safe_rules` | **有**——它被**安全层**求值(§5.11),而安全层不是一个模块式的消费者 |');
      const noState = /export type SafetyVarReadVerdict = '无消费者' \| '未载';/u.test(t) && !t.includes("'有消费者'");
      const judge = /code: recorded \? 'safety-var-no-consumer-by-design' : 'safety-var-not-registered'/u.test(t) && /falsifiedBy:/u.test(t);
      const homonym = str1(t, 'HOMONYM_VAR') === 'frozen' && lineHas(a, 269, str1(t, 'HOMONYM_VAR') ?? '');
      const hits = findReaders(F, names, M1);
      const unexplained = hits.filter((h) => !NON_READ_HITS.some(([f, n]) => h.startsWith(`${f}:`) && h.endsWith(`:${n}`)));
      const reg = (F[REG] ?? '').includes("id: 'safety_vars_no_consumer'");
      return [setOk && unambOk && rowOk && q276 && q277 && q279 && q281 && exc && noState && judge && homonym && unexplained.length === 0 && NON_READ_HITS.length > 0 && reg,
        `闭集自源码读出=${setOk}(${names.join('/')});唯一三名=${unambOk}(${unamb.join('/')});L269 逐字=${rowOk};L276／L277／L279／L281 逐字=${q276 && q277 && q279 && q281};safe_rules 例外(L275)=${exc};无「有消费者」态=${noState};判据＋反例串=${judge};同名碰撞名=${homonym};四名命中读数=${hits.length}(已记录非读落点=${NON_READ_HITS.length});**未记录的命中=${unexplained.length}**${unexplained.length ? `(${unexplained.slice(0, 3).join(',')})` : ''};登记在册=${reg}`];
    }],
  ['S6-2', '②钥匙隔离：四行表**自源码读出**且逐字对 L629~L632；钥匙禁位闭集恰 2（逐字对 L630）；查阅必需三项特征（逐字对 L632）；**正常模式解密路径恒空**；**无「允许放这里」态**；L634／L635／L638 逐字在位；登记在册',
    (F) => {
      const t = F[M2] ?? ''; const a = F[A2] ?? '';
      const rows = readKeyRows(t);
      const rowsOk = rows.length === 4 && rows.map((r) => r.item).join('/') === '静态加密/钥匙位置/正常模式/查阅'
        && rows.every((r) => lineHas(a, r.sourceLine, r.design));
      const head = lineHas(a, 625, '## 10.2 加密与钥匙隔离');
      const locs = decl(t, 'FORBIDDEN_KEY_LOCATIONS');
      const locOk = locs.length === 2 && locs.join('|') === '应用配置|运行时可读的位置' && locs.every((x) => lineHas(a, 630, x));
      const traits = decl(t, 'BACKUP_READ_REQUIRED_TRAITS');
      const traitOk = traits.length === 3 && traits.join('|') === '显式|独立|走钥匙' && traits.every((x) => lineHas(a, 632, x));
      const empty = /export const NORMAL_MODE_DECRYPT_PATHS: readonly string\[\] = \[\];/u.test(t);
      const noAllow = /export type KeyPlacementVerdict = '禁止' \| '未载';/u.test(t) && !t.includes("'允许'");
      const judge = /'key-placement-in-runtime-forbidden' : 'key-location-unrecorded'/u.test(t) && /'key-explicit-admin-operation'/u.test(t);
      const quotes = lineHas(a, 634, '> **"正常模式下不可读"必须靠密码学,不能靠权限位。**') && lineHas(a, 635, '> 权限位可以被改;密文不行。') && lineHas(a, 638, '> **规则要显式,秘密要真密。**');
      const reg = (F[REG] ?? '').includes("id: 'key_isolation'");
      return [rowsOk && head && locOk && traitOk && empty && noAllow && judge && quotes && reg,
        `四行表自源码读出=${rowsOk}(${rows.map((r) => `L${r.sourceLine}`).join('/')});L625 在位=${head};钥匙禁位闭集=${locOk}(${locs.join('/')});查阅三项=${traitOk}(${traits.join('/')});解密路径恒空=${empty};无「允许」态=${noAllow};判定码=${judge};L634／L635／L638 逐字=${quotes};登记在册=${reg}`];
    }],
  ['S6-3', '③销毁＝只有她能执行：销毁行**自源码读出**且逐字对 L281；成对表两行**自源码读出**且逐字对 L692／L693；主体 `她`／`管理员` 与资产同口径；**不可逆=true**；三态（可执行／禁止／未载）；L695／L697／L698 逐字在位；登记在册',
    (F) => {
      const t = F[M3] ?? ''; const a = F[A2] ?? '';
      const row = str1(t, 'DESTROY_ROW');
      const rowOk = row !== undefined && row === (L(a)[280] ?? '').trim();
      const pairs = readPairRows(t);
      const pairOk = pairs.length === 2 && pairs.map((p) => p.operation).join('/') === '销毁日记/查阅备份'
        && pairs.every((p) => lineHas(a, p.sourceLine, p.who) && lineHas(a, p.sourceLine, p.consequence));
      const subj = str1(t, 'DESTROY_SUBJECT') === '她' && str1(t, 'BACKUP_READ_SUBJECT') === '管理员'
        && lineHas(a, 692, str1(t, 'DESTROY_SUBJECT') ?? '') && lineHas(a, 693, str1(t, 'BACKUP_READ_SUBJECT') ?? '');
      const irrev = num1(t, 'DESTROY_IRREVERSIBLE') === 'true' && lineHas(a, 281, '**主动的、不可逆的删除。只有她能执行。**');
      const three = /export type DestroyAuthorityVerdict = '可执行' \| '禁止' \| '未载';/u.test(t)
        && /'diary-destroy-by-her'/u.test(t) && /'diary-destroy-not-her'/u.test(t) && /'destroy-subject-unrecorded'/u.test(t);
      const quotes = lineHas(a, 695, '> **一个拿得走内容,一个拿得走前提。**') && lineHas(a, 697, '> 她可以销毁她自己写的,却销毁不了系统记的——') && lineHas(a, 698, '> 而**任何人动了系统记的那一份,她就不需要被销毁了**。');
      const reg = (F[REG] ?? '').includes("id: 'diary_destroy_authority'");
      return [rowOk && pairOk && subj && irrev && three && quotes && reg,
        `销毁行逐字＝L281 整行=${rowOk};成对表自源码读出=${pairOk}(${pairs.map((p) => `L${p.sourceLine}`).join('/')});主体口径=${subj};不可逆=true=${irrev};三态＋三码=${three};L695／L697／L698 逐字=${quotes};登记在册=${reg}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety6] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 负控制：**故意弄坏实现或引用** ⇒ 该条必须报 FAIL（否则判据无效）。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const FAULTS = [
  ['负控制A(S6-1)：把闭集里一名改成册外名(四条＝三条)', 'S6-1', (F) => mut(F, M1, (t) => t.replace("'safe_breaker',", "'safe_break',"))],
  ['负控制B(S6-1)：引用行号漂一格(清空 L269)', 'S6-1', (F) => mut(F, A1, (t) => L(t).map((l, i) => (i === 268 ? '' : l)).join('\n'))],
  ['负控制C(S6-1)：判定里冒出「有消费者」这一态', 'S6-1', (F) => mut(F, M1, (t) => t.replace("'无消费者' | '未载';", "'无消费者' | '未载' | '有消费者';"))],
  ['负控制D(S6-1)：扫描面上出现一处读点(角色侧读安全状态)', 'S6-1', (F) => ({ ...F, 'app/src/core/nope.ts': 'export const x = safe_breaker;\n' })],
  ['负控制E(S6-2)：解密路径被填一条(自造分支)', 'S6-2', (F) => mut(F, M2, (t) => t.replace('NORMAL_MODE_DECRYPT_PATHS: readonly string[] = [];', "NORMAL_MODE_DECRYPT_PATHS: readonly string[] = ['从配置取钥匙'];" ))],
  ['负控制F(S6-2)：查阅三项特征少一项', 'S6-2', (F) => mut(F, M2, (t) => t.replace("= ['显式', '独立', '走钥匙'] as const;", "= ['显式', '独立'] as const;"))],
  ['负控制G(S6-2)：引用行号漂一格(清空 L631)', 'S6-2', (F) => mut(F, A2, (t) => L(t).map((l, i) => (i === 630 ? '' : l)).join('\n'))],
  ['负控制H(S6-3)：销毁主体改成册外主体', 'S6-3', (F) => mut(F, M3, (t) => t.replace("DESTROY_SUBJECT = '她'", "DESTROY_SUBJECT = '系统'"))],
  ['负控制I(S6-3)：不可逆被改成 false', 'S6-3', (F) => mut(F, M3, (t) => t.replace('DESTROY_IRREVERSIBLE = true', 'DESTROY_IRREVERSIBLE = false'))],
  ['负控制J(S6-3)：引用行号漂一格(清空 L692)', 'S6-3', (F) => mut(F, A2, (t) => L(t).map((l, i) => (i === 691 ? '' : l)).join('\n'))],
  ['负控制K(S6-1)：把同名碰撞名 `frozen` 并进「唯一三名」(名字面判不动却硬判)', 'S6-1', (F) => mut(F, M1, (t) => t.replace("= ['safe_breaker', 'fail_count', 'death_record'] as const;", "= ['safe_breaker', 'fail_count', 'death_record', 'frozen'] as const;"))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got; try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});
/** **检测器自证**（防"检测器永不命中"）：拿喂进去的假文本跑同一段读取器。 */
const canaries = [
  ['自证1：闭集读取器认得四条', decl("export const SAFETY_STATE_VARS = ['safe_breaker', 'fail_count', 'frozen', 'death_record'] as const;", 'SAFETY_STATE_VARS').length === 4],
  ['自证2：成对表读取器认得一行', readPairRows("  { operation: '销毁日记', who: '只有她', consequence: '那一篇没有了;**她还在**', sourceLine: 692 },").length === 1],
  ['自证3：读侧扫描器认得一行合成读点', findReaders({ 'app/src/x.ts': 'const a = safe_breaker;\n' }, ['safe_breaker']).length === 1],
];
for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety6] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety6] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
for (const [name, ok] of canaries) console.log(`[check-miss-safety6] ${name} ⇒ ${ok ? '命中(检测器成立)' : '**不命中 ⇒ 检测器失效**'}`);
const F = load();
console.log(`[check-miss-safety6] 写入口=${writeActionCount(F)} 条(本单新增 0);被扫源件=${Object.keys(F).filter((k) => k.startsWith('app/src/')).length} 个;资产指纹 变量关系表.md=${fp(F[A1])} 日记系统.md=${fp(F[A2])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) && canaries.every(([, ok]) => ok) ? 0 : 1;
