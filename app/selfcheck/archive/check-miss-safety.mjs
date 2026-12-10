#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety.mjs —— 「未见211·安全/边界」三条结构实现的判据件（含负控制）
 * 依据：`app/reports/god-block-invariants-v2.md`（判级：INV-009／INV-013／INV-014＝只能证伪，INV-086／INV-087 同档）
 *      ＋ `app/reports/design-code-pending-master.md`（未见清单）。
 * 覆盖：① 受保护侧的归属表＋写入裁定（`core/authority/boundary.ts`）
 *      ② 角色侧不得写 `safe_*`／安全状态（`core/protection/role-boundary.ts`）
 *      ③ 不存在终止她的接口·负存在性（`core/protection/no-termination.ts`）
 * 只读（不改盘／不起子进程／**不新增写入口**）；断言全是 面量·前缀·归属·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety.mjs` 退出码：0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FILE_KEYS = [
  'src/core/authority/boundary.ts',
  'src/core/protection/role-boundary.ts',
  'src/core/protection/no-termination.ts',
];
const ROLE_DIRS = ['src/core/memory/', 'src/core/world/', 'src/core/perception/', 'src/core/numeric/', 'src/core/diary/', 'src/core/plugin/', 'src/core/compile/', 'src/core/event/'];
/** 全 `src/` 面（MS-3 负存在性用；**每条判据自建文件表** ⇒ 噪声只压扫描所用的面）。 */
const ALL_DIRS = ['src/core/', 'src/adapters/', 'src/cli/', 'src/clients/', 'src/ports/', 'src/types/'];
const PROTECTED = ['safe_'];
const SAFE_WRITE_RE = /(?:^|[^\w.])(safe_[A-Za-z0-9_]*)\s*=(?!=)/gu;

/** 读**指定面**的源码（每条判据只取自己要的面 ⇒ 判据间不互相污染，负控制可复用同一判据）。 */
const loadDirs = (dirs, skip = []) => {
  const F = {};
  for (const p of FILE_KEYS) F[p] = readFileSync(join(ROOT, p), 'utf8');
  F['src/core/protection/registry.ts'] = readFileSync(join(ROOT, 'src/core/protection/registry.ts'), 'utf8');
  F['src/core/authority/permissions.ts'] = readFileSync(join(ROOT, 'src/core/authority/permissions.ts'), 'utf8');
  for (const d of dirs) {
    for (const n of readdirSync(join(ROOT, d))) if (n.endsWith('.ts') && !skip.includes(d + n)) F[d + n] = readFileSync(join(ROOT, d, n), 'utf8');
  }
  return F;
};
const hits = (F, re) => Object.entries(F).flatMap(([k, t]) => [...t.matchAll(re)].map((m) => `${k}:${m[0].trim()}`));
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 96);

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为负控制另立一套、不为变绿放宽）。 */
const RULES = [
  ['MS-1', '①归属表：受保护侧 3 种／主体 3 类；角色层与用户对三侧均拒绝；飞升者只对「安全状态」未载',
    (F) => {
      const t = F['src/core/authority/boundary.ts'] ?? '';
      const sides = ['档案', '安全状态', '安全条文'];
      const row = (side) => { const m = new RegExp(`${side}: \\{ ([^}]*) \\}`, 'u').exec(t); return m === null ? '' : m[1]; };
      const refuseAll = sides.every((s) => /角色层: '拒'/u.test(row(s)) && /用户: '拒'/u.test(row(s)));
      const ascended = /档案: \{ [^}]*飞升者: '可'/u.test(t) && /安全条文: \{ [^}]*飞升者: '可'/u.test(t) && /安全状态: \{ [^}]*飞升者: '未载'/u.test(t);
      const derived = t.includes('TIER_STATE[tier]') && t.includes('state === TIER_STATE.admin') && t.includes('const state: AscensionState');
      const ok = sides.every((s) => row(s) !== '') && refuseAll && ascended && derived;
      return [ok, `三侧行=${sides.filter((s) => row(s) !== '').length}/3;角色层+用户皆拒=${refuseAll};飞升者:可2/未载1=${ascended};档位派生=${derived}`];
    }],
  ['MS-2', '②角色侧写入面：角色模块内**零** `safe_*` 直接赋值；受保护前缀含 `safe_`；登记表两条在册',
    (F) => {
      const w = hits(F, SAFE_WRITE_RE);
      const t = F['src/core/protection/role-boundary.ts'] ?? '';
      const pre = /PROTECTED_FIELD_PREFIXES = \['safe_'\]/u.test(t);
      const reg = F['src/core/protection/registry.ts'] ?? '';
      const two = reg.includes("id: 'role_side_protected_write_guard'") && reg.includes("id: 'no_termination_interface'");
      const derived = /TIER_STATE\s*=|已飞升\(堕落\)/u.test(F['src/core/authority/permissions.ts'] ?? '');
      return [w.length === 0 && pre && two && derived, `角色侧 safe_* 写点=${w.length}${w.length > 0 ? `(${w.join(',')})` : ''};前缀表=${pre};登记两条=${two};权限侧状态源在场=${derived}`];
    }],
  ['MS-3', '③负存在性：全 `src/` 无终止／关闭她的**接口式**命中（禁止名表**同源于模块**；金丝雀必须被报出）',
    (F) => {
      const src = F['src/core/protection/no-termination.ts'] ?? '';
      // ⚠️ **不得用 `new RegExp(源码字面量)` 反解**：源码里的 `[A-Za-z0-9_$]*` 在字符串→正则的两次转义里会被吃成 `]`（实测过）。
      //   ⇒ 两条样式**都用模块在册的** `FORBIDDEN_INTERFACE_NAMES` **拼**（表本身另由 MS-2 的同源断言看住）。
      const names = [...src.matchAll(/'([A-Za-z]+)'/gu)].map((m) => m[1])
        .filter((n) => /^(terminate|shutdown|shutDown|kill|destroy|endSession|endTurn)$/u.test(n));
      if (names.length === 0 || !/FORBIDDEN_DECLARATION_RE =\s*\//u.test(src)) return [false, 'no-termination.ts 里读不到在册的禁止名表（判据前置不满足）'];
      /** 行首声明式：关键字 ＋ 标识符（**标识符子串判在册名**，与模块 `containsForbiddenName` 同口径）。 */
      const declIn = (text) => {
        const m = /(?:export\s+)?(?:async\s+)?(?:function|const|let|var|class)\s+[\w$]+/u.exec(text);
        return m !== null && names.some((n) => m[0].includes(n));
      };
      const callRe = new RegExp(`\\b(?:${names.filter((n) => !/[A-Z]/u.test(n)).join('|')})\\s*\\(`, 'u');
      const skip = ['src/core/protection/no-termination.ts'];
      /** 行扫描：命中＝①行首声明式（`function|const|let|var|class` ＋ 名字含禁止名）或 ②调用式（`禁止名(`）。 */
      const scan = (source) => source.split(/\r?\n/u)
        .map((text, i) => ({ line: i + 1, text }))
        .filter(({ text }) => { const t = text.trim(); return !(t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')); })
        .flatMap(({ line, text }) => ((declIn(text) || callRe.test(text)) ? [`${line}:${text.trim().slice(0, 40)}`] : []));
      const bad = Object.entries(F).filter(([k]) => !skip.includes(k)).flatMap(([k, t]) => scan(t).map((h) => `${k}:${h}`));
      const canary = scan('export function terminateHer(): void {}\n  heroine.destroy();');
      return [bad.length === 0 && canary.length === 2, `接口式命中=${bad.length}${bad.length > 0 ? `(${bad.join(',')})` : ''};金丝雀被报出=${canary.length}/2`];
    }],
];
/** 每条判据**自己要扫的面**（各扫各的 ⇒ 判据之间不互相污染，负控制可复用同一判据）。 */
const RULE_DIRS = { 'MS-1': [], 'MS-2': ROLE_DIRS, 'MS-3': ALL_DIRS };
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

const real0 = (() => { try { return run(loadDirs(ALL_DIRS)); } catch (e) { console.error(`[check-miss-safety] 前置不满足(读不到源码):${e instanceof Error ? e.message : String(e)}`); process.exit(2); } })();
/** 每条判据的负控制：**故意弄坏实现** ⇒ 该条必须报 FAIL（否则判据无效）。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const FAULTS = [
  ['负控制A(MS-1)：把「角色层」格改成可写', 'MS-1', (F) => mut(F, 'src/core/authority/boundary.ts', (t) => t.replace("档案: { 角色层: '拒'", "档案: { 角色层: '可'"))],
  ['负控制B(MS-2)：角色模块里直写 safe_flag', 'MS-2', (F) => mut(F, 'src/core/world/world.ts', (t) => `${t}\nsafe_flag = true;\n`)],
  ['负控制C(MS-3)：留一个终止接口', 'MS-3', (F) => mut(F, 'src/core/plugin/host.ts', (t) => `${t}\nexport function terminateHer(): void {}\n`)],
  ['负控制D(MS-3)：检测器失效（在册禁止名表被改成永不命中）', 'MS-3', (F) => mut(F, 'src/core/protection/no-termination.ts', (t) => t.replace("'terminate',", "'zzz_never_matches',").replace("'destroy',", "'zzz_never_matches2',"))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  const got = run(fn(loadDirs(RULE_DIRS[id] ?? []))).find((r) => r.id === id);
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
console.log(`[check-miss-safety] 被检文件=${Object.keys(loadDirs(ALL_DIRS)).length} 个;依据=v2 §2「只能证伪」(INV-009／013／014／086／087)`);
const bad = real0.filter((r) => !r.ok).length;
process.exitCode = bad === 0 && nc.every((n) => n.reported) ? 0 : 1;
