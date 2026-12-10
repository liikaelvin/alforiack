#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety3.mjs —— 「未见211·安全/边界（第三组）」三条结构实现的判据件（含负控制）
 * 依据：`app/reports/design-code-pending-master.md`（未见清单：WS L762~L774／DY L248·L640~L698·L625~L638）
 *      ／`app/reports/god-block-invariants-v2.md`（判级：INV-076 只能证伪）
 *      ／`世界系统.md` L707／L712／L713；`日记系统.md` L605／L613~L620／L631／L634~L635／L640／L643~L644／L684。
 * 覆盖：① 删她＝**没有这个操作**（`core/protection/no-route-removal.ts`）
 *      ② 隐藏备份正常模式不可读＋与她的状态绝缘（`core/protection/hidden-backup.ts`）
 *      ③ 飞升后查阅的前置闸＋`safe_death_record` 可读字段闭集（`core/protection/death-archive-read-gate.ts`）
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 逐字行·闭集·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety3.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));   // 工作区根（`世界系统.md`／`team/` 在此）
const APP = fileURLToPath(new URL('../../', import.meta.url));      // `app/`
/** 本单新增三件 ＋ 登记表 ＋ 写入口件（**只读**）。 */
const KEYS = ['app/src/core/protection/no-route-removal.ts', 'app/src/core/protection/hidden-backup.ts',
  'app/src/core/protection/death-archive-read-gate.ts', 'app/src/core/protection/registry.ts', 'app/src/adapters/ui-api.ts'];
/** 三条资产（判据只读这三件 ＋ 上面五件）。 */
const ASSETS = ['世界系统.md', '日记系统.md', 'app/reports/design-code-diary.md'];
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

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为负控制另立一套、不为变绿放宽）。 */
const RULES = [
  ['S3-1', '①「删她」＝没有这个操作：L707 表行逐字在本件；在册恒 `不适用`（**不是「拒绝」**）；表外 `未载`；与 no-termination 禁止名冲突即抛',
    (F) => {
      const t = F['app/src/core/protection/no-route-removal.ts'] ?? '';
      const asset = F['世界系统.md'] ?? '';
      const cite = lineHas(asset, 707, '没有这个操作') && lineHas(asset, 712, '最彻底的拒绝是') && lineHas(asset, 713, '连被过滤的机会都没有');
      const rowOk = t.includes("'| **删掉她** | **不适用** | **没有这个操作**——飞升成管理员那一刻她已经停了 |'");
      const opOk = /NO_ROUTE_OPERATION = '删掉她'/u.test(t);
      const noReject = !/(?:verdict|readonly verdict): [^;\n]*'拒绝'/u.test(t);   // 本件**不产**「拒绝」这一态（分档判据）
      const cross = /import \{ containsForbiddenName \} from '\.\/no-termination\.js'/u.test(t) && /throw new Error\(/u.test(t);
      const con = F['app/src/core/protection/registry.ts'] ?? '';
      const regOk = con.includes("id: 'no_route_removal'") && con.includes('不适用` ≠ `拒绝');
      return [cite && rowOk && opOk && noReject && cross && regOk,
        `L707／L712／L713 逐字在位=${cite};L707 表行逐字在本件=${rowOk};操作名逐字=${opOk};本件无「拒绝」态=${noReject};跨件冲突即抛=${cross};登记在册+分档口径=${regOk}`];
    }],
  ['S3-2', '②隐藏备份：四项属性逐字（绝不／只追加,不可改／否——加密／否）＋审计三项全 false；**读的闭集恒空**；带在册「读」标记一律禁止',
    (F) => {
      const t = F['app/src/core/protection/hidden-backup.ts'] ?? '';
      const asset = F['日记系统.md'] ?? '';
      const cite = ['绝不', '只追加,不可改', '否——加密', '不进注入、不进检索、不影响任何状态'].every((s) => asset.includes(s))
        && lineHas(asset, 613, '绝不') && lineHas(asset, 615, '否——加密') && lineHas(asset, 634, '密码学');
      const props = /HIDDEN_BACKUP_PROPERTIES = \{\s*herVisible: '否',\s*inDeduction: '绝不',\s*mutable: '只追加,不可改',\s*normalModeReadable: '否——加密',/u.test(t);
      const reads = /HIDDEN_BACKUP_READ_OPS = \[\] as const/u.test(t);
      const audit = /HIDDEN_BACKUP_AUDIT = \{ injected: false, retrievable: false, affectsState: false, herVisible: false \}/u.test(t);
      const src = /HIDDEN_BACKUP_AUDIT_SOURCE[\s\S]{0,200}L619[\s\S]{0,200}L620/u.test(t);
      const marker = /HIDDEN_BACKUP_READ_MARKERS = \['读'\] as const/u.test(t);
      const readFn = /if \(isBackupReadOperation\(op\)\) \{\s*return \{ verdict: '禁止'/u.test(t);
      const ops = [...t.matchAll(/\{ id: '([^']+)', state:/gu)].map((m) => m[1]);
      const opOk = ops.length === 2 && ops.includes('append') && ops.includes('sealed-export');
      const con = F['app/src/core/protection/registry.ts'] ?? '';
      return [cite && props && reads && audit && src && marker && readFn && opOk && con.includes("id: 'hidden_backup_unreadable'"),
        `原样句在资产=${cite};四属性逐字=${props};读闭集恒空=${reads};审计三 false=${audit};审计出处 L619／L620=${src};读标记闭集=${marker};带标记即禁止=${readFn};在册非读操作=${ops.join('/')}(${opOk});登记在册=${con.includes("id: 'hidden_backup_unreadable'")}`];
    }],
  ['S3-3', '③飞升后查阅：L640／L643／L684 逐字在位；未飞升档**同源于** registry；`safe_death_record` 可读字段闭集**恰两个**；闭集外字段**报出**',
    (F) => {
      const t = F['app/src/core/protection/death-archive-read-gate.ts'] ?? '';
      const diary = F['日记系统.md'] ?? '';
      const rep = F['app/reports/design-code-diary.md'] ?? '';
      const cite = lineHas(diary, 640, '她已经停了之后') && lineHas(diary, 643, '她已经停止运行') && lineHas(diary, 684, 'safe_death_record');
      const repOk = rep.includes('`app/src/**`') && rep.includes('0 命中');
      const fields = /DEATH_RECORD_FIELDS = \['ascendedAt', 'stateAtAscension'\] as const/u.test(t);
      const two = [...t.matchAll(/'([a-zA-Z]+)'/gu)].map((m) => m[1]).filter((n) => n === 'ascendedAt' || n === 'stateAtAscension').length === 2;
      const gate = /if \(state === NOT_ASCENDED_STATE\) \{\s*return \{ verdict: '禁止'/u.test(t);
      const fromReg = /NOT_ASCENDED_STATE: AscensionState = SIDE_ASCENSION_STATE\['安全层'\]/u.test(t);
      const foreign = /foreignRecordFields\(requested\)[\s\S]{0,220}verdict: '未载'/u.test(t);
      const con = F['app/src/core/protection/registry.ts'] ?? '';
      return [cite && repOk && fields && two && gate && fromReg && foreign && con.includes("id: 'death_archive_read_gate'"),
        `L640／L643／L684 逐字在位=${cite};未见记录(L31/L53)=${repOk};字段闭集=${fields}(两个=${two});未停即禁=${gate};档位同源 registry=${fromReg};闭集外报出=${foreign};登记在册=${con.includes("id: 'death_archive_read_gate'")}`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety3] 前置不满足(读不到源码/资产):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 每条判据的负控制：**故意弄坏实现或资产引用** ⇒ 该条必须报 FAIL（否则判据无效）。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const FAULTS = [
  ['负控制A(S3-1)：把「不适用」改成「拒绝」(分档判据失效)', 'S3-1', (F) => mut(F, 'app/src/core/protection/no-route-removal.ts', (t) => t.replace("readonly verdict: '不适用' | '不在册' | '未载';", "readonly verdict: '拒绝' | '不在册' | '未载';"))],
  ['负控制B(S3-1)：引用行号漂一格（原句不在 L707）', 'S3-1', (F) => mut(F, '世界系统.md', (t) => t.split(/\r?\n/u).map((l, i) => (i === 706 ? '' : l)).join('\n'))],
  ['负控制C(S3-2)：把「读」的闭集填上一条（自造读取路径）', 'S3-2', (F) => mut(F, 'app/src/core/protection/hidden-backup.ts', (t) => t.replace('HIDDEN_BACKUP_READ_OPS = [] as const', "HIDDEN_BACKUP_READ_OPS = ['readBody'] as const"))],
  ['负控制D(S3-2)：把「正常模式可读吗」改成「是」（口径被改）', 'S3-2', (F) => mut(F, 'app/src/core/protection/hidden-backup.ts', (t) => t.replace("normalModeReadable: '否——加密',", "normalModeReadable: '是',"))],
  ['负控制E(S3-3)：拿掉前置闸（未飞升也可读）', 'S3-3', (F) => mut(F, 'app/src/core/protection/death-archive-read-gate.ts', (t) => t.replace(/if \(state === NOT_ASCENDED_STATE\) \{\s*return \{ verdict: '禁止'[\s\S]*?\};\s*\}/u, ''))],
  ['负控制F(S3-3)：把字段闭集改成一个（与 L684 两项不符）', 'S3-3', (F) => mut(F, 'app/src/core/protection/death-archive-read-gate.ts', (t) => t.replace("= ['ascendedAt', 'stateAtAscension'] as const", "= ['ascendedAt'] as const"))],
  ['负控制G(S3-1)：判定的返回值也改成「拒绝」（态与值同时改）', 'S3-1', (F) => mut(F, 'app/src/core/protection/no-route-removal.ts', (t) => t.replace(/return \{ verdict: '不适用'/u, "return { verdict: '拒绝'"))],
  ['负控制H(S3-3)：闭集外字段静默放行（字段检查块被删）', 'S3-3', (F) => mut(F, 'app/src/core/protection/death-archive-read-gate.ts', (t) => t.replace(/\s*const foreign = foreignRecordFields\(requested\);\s*if \(foreign\.length > 0\) \{[\s\S]*?\n  \}/u, ''))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  let got;
  try { got = run(fn(load())).find((r) => r.id === id); } catch (e) { got = { ok: false, detail: `负控制自身异常:${String(e)}` }; }
  return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' };
});

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety3] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety3] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
const F = load();
console.log(`[check-miss-safety3] 写入口=${writeActionCount(F)} 条(本单新增 0);被检件=${KEYS.length} 个;资产指纹 世界系统.md=${fp(F['世界系统.md'])} 日记系统.md=${fp(F['日记系统.md'])}`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) ? 0 : 1;
