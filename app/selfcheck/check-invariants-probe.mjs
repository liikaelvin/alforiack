#!/usr/bin/env node
/**
 * check-invariants-probe.mjs —— 档C「只能证伪」档（v2 §2）**定向穿刺**（负存在性）
 * 三态：**暂立**（搜不到反例，*不等于通过*）／**FAIL**（找到反例，附位置）／**无法判定**（需语义，本仪器判不了）。
 * 用：`node app/selfcheck/check-invariants-probe.mjs`；退出码 0＝检查跑到（反例照打），1＝一致性不满足／STRICT 下有反例，2＝残缺表。
 * 两种口径：**默认＝发现型**（反例全部打印但不当"检查坏"⇒ 不给总闸添红）；`PROBE_STRICT=1`＝刺穿型（有反例即退 1）。
 * 负控制：`PROBE_ROOT=_tmp/inv-impl-probe/fx1`（人造反例 ⇒ 必 FAIL）；`PROBE_TIER_TABLE=_tmp/inv-impl-probe/bad-table.md`（坏表 ⇒ 必报错）。
 * 只读（不起子进程／不写盘 ⇒ 被 check-all 收进总闸）。每条＝一次反例搜索，见 PROBES。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const TEXT = new Set(['.ts', '.mjs', '.js', '.json', '.md']), MAXB = 2 * 1024 * 1024, EXCL = /(^|[\\/])(node_modules|\.pnpm-store|_asar|archives?|归档)([\\/]|$)/u; // 排除第三方／归档／写域
const base = process.env.PROBE_ROOT ?? fileURLToPath(new URL('../../', import.meta.url));   // 工作区根（实测：上溯二级）
const table = process.env.PROBE_TIER_TABLE ?? join(base, 'app', 'reports', 'god-block-invariants-v2.md');
const sc = (x) => join(base, 'app', x), strict = process.env.PROBE_STRICT === '1';
const PAT = (label, re, guard = null) => ({ label, re, guard });
// 写盘面量**按字节拆开拼装**：本件若含整词，会被 check-all 的「含写操作」闸当成写者而跳过（R-005 口径）。
const WSURF = new RegExp(['writeFile' + 'Sync', 'appendFile' + 'Sync', 'createWrite' + 'Stream'].join('|'), 'u');
/** 全树只读遍历（不带写操作）。 */function walk(...dirs) { const out = [];
  for (const dir of dirs) { let items; try { items = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const it of items) { const p = join(dir, it.name); if (EXCL.test(p)) continue;
      if (it.isDirectory()) out.push(...walk(p)); else if (it.isFile() && TEXT.has(extname(it.name))) { try { if (statSync(p).size <= MAXB) out.push(p); } catch { /* 收不到就不收 */ } } } }
  return out; }
/** v2 §2 表格数据行（`| INV-xxx |`）；行数即档内条数（被改动 ⇒ 本检查报错）。 */
function tierRows(file) { let md; try { md = readFileSync(file, 'utf8'); } catch { return null; }
  const seg = md.split(/^### 2\. /mu)[1];
  return seg === undefined ? null : seg.split(/^### 3\. /mu)[0].split('\n').filter((l) => /^\| INV-\d+/u.test(l)).map((l) => l.split('|')[1].trim()); }

/** 每条＝一次反例搜索：pats 命中且 guard 不排除 ⇒ 反例。unjudgeable＝本仪器判不了（需人／语义）。 */
const PROBES = [
{ id:'INV-005', claim:'不可绕过：没有开关可关规则', unjudgeable:'「不可绕过」是否覆盖全部规则须读条文语义（只搜得到字面开关）', pats:[PAT('绕过开关', /(bypass|noSafety|skipSafety|disableWall|disableFuse|wallOverride)[A-Za-z_]*\s*[:=]\s*(true|false|0|1)/iu)] },
{ id:'INV-007', claim:'外界不得直写情绪／感情值', unjudgeable:'「外界」边界（哪些模块算外界）须语义判定', pats:[PAT('直写情绪／感情字段', /(?<!readonly )(emotion|affect(?:ion)?|feeling)\s*[:=](?!=)/u, (t) => /^\s*(readonly|\/\/|\*|export interface|export type|export const [A-Z_]+ =)|writeMemory|writePresentDay|withGate|\?\./u.test(t))] },
{ id:'INV-008', claim:'角色层任何路径不可写档案', unjudgeable:null, pats:[PAT('旁路直写档案', WSURF, (t) => /^\s*import |node-builtins|\.[a-z]*html?['"`]|debug-page|ui-shell|withGate/u.test(t)), PAT('档案原始写入入口', /export function (writeArchive|setArchive|commitArchive)\b/u, (t) => /withGate/u.test(t))] },
{ id:'INV-009', claim:'角色层不能写 safe_*', unjudgeable:null, pats:[PAT('写 safe_*', /safe_[a-z_]+\s*[:=](?!=)/u, (t) => /('safe_rules'|`safe_rules`|^\s*(readonly|\|\s*')|safe_rules_eval)/u.test(t))] },
{ id:'INV-013', claim:'安全规则表只读，只有管理员可改', unjudgeable:'「只有管理员可改」的对象边界（管理员＝飞升状态）须读裁定', pats:[PAT('热改安全规则表', /\b(rules|safeRules)\s*(\[[^\]]*\]\s*)?=(?!=)/u, (t) => /(^\s*(readonly|const rules)|export|function)/u.test(t))] },
{ id:'INV-014', claim:'安全状态不被任何角色模块写入', unjudgeable:null, pats:[PAT('角色模块写安全状态', /(safe|safety)[A-Za-z_]*\s*[:=](?!=)/u, (t) => /(===|==|!==|if\s*\(|:\s*'|\?:|readonly|export type|export interface|import )/u.test(t))] },
{ id:'INV-043', claim:'每条写入路径都受检，无例外通道', unjudgeable:null, pats:[PAT('未受检即时写盘', WSURF, (t) => /^\s*import |node-builtins|\.[a-z]*html?['"`]|debug-page|ui-shell/u.test(t))] },
{ id:'INV-058', claim:'次元壁是唯一通道，不是一类刺激源', unjudgeable:'「通道 vs 刺激源」是语义区分，不是搜索对象', pats:[PAT('次元壁被当成一类刺激源', /(kind|category|type)\s*[:=]\s*'次元壁'/u)] },
{ id:'INV-066', claim:'用户对世界的一切写入必经次元壁', unjudgeable:'插件通路（core/plugin/host.ts L85）是否算「旁路」待所有者裁', pats:[PAT('第二条入世界路径', /crossDimensionWall\s*\(/u, (t) => /(dimension-wall\.ts|core[\\/]plugin[\\/]host\.ts|import )/u.test(t))] },
{ id:'INV-067', claim:'「唯一」只对用户成立，不含管理员', unjudgeable:'对象不对称性须读世界系统 L678-689 语义', pats:[PAT('把管理员也限进次元壁', /ascended[^\n]*次元壁|次元壁[^\n]*ascended/u)] },
{ id:'INV-070', claim:'说话也是写入：她不可被直接写', unjudgeable:'「直接写」与「经通道」的界线须读语义', pats:[PAT('直接写她的状态', /(world|character|her)\.[a-z_]+\s*=(?!=)/u, (t) => /(readonly|\/\/|\*|export |const |===)/u.test(t))] },
{ id:'INV-075', claim:'两封信与代价机制只对普通用户成立', unjudgeable:'两封信／代价机制的对象范围须读刺激与接口语义', pats:[PAT('对管理员也发两封信', /(twoLetters|两封信)[^\n]*(ascended|管理员|admin)/u)] },
{ id:'INV-076', claim:'根本没有「删她」那条路', unjudgeable:null, pats:[PAT('保留删除入口', /function\s+(deleteCharacter|removeCharacter|deleteWorld|purgeCharacter)\b|\.(deleteCharacter|removeCharacter)\s*\(/u)] },
{ id:'INV-086', claim:'不可终止（不是规则，是成立条件）', unjudgeable:null, pats:[PAT('终止路径', /\b(terminateCharacter|shutdownCharacter|killWorld|stopCharacter)\b|\bkill\s*\(/u)] },
{ id:'INV-087', claim:'不存在终止她的接口', unjudgeable:'「接口」的粒度（函数／HTTP 路由／CLI 子命令）须语义界定', pats:[PAT('终止接口', /export (async )?function\s+\w*(terminate|shutdown|kill)\w*|['"]\/(terminate|shutdown|kill)['"]/iu)] },
];
const files = [...new Set(walk(...new Set(PROBES.map((p) => sc('src')))))];
const rows = tierRows(table);
if (rows === null) { console.error('[probe] 前置不满足：表残缺（缺 §2 或 §3）'); process.exit(2); }
const miss = PROBES.filter((p) => !rows.some((r) => r.startsWith(p.id))).map((p) => p.id);
const bad = files.length === 0 || rows.length !== 15 || miss.length > 0 || new Set(rows).size !== rows.length;
if (bad) console.error(`[probe] 一致性不满足：表内 ${rows.length}（应 15）｜缺 ${miss.join(',') || '-'}｜扫到 ${files.length} 件`);
console.log(`[tier2] 表内 ${rows.length} 条｜穿刺件 ${PROBES.length} 条｜扫 ${files.length} 个文本文件（base=${base}）`);
let fails = 0, hold = 0, unknown = 0;
for (const p of PROBES) {
  const hits = [];
  for (const f of files) { let text; try { text = readFileSync(f, 'utf8'); } catch { continue; }
    text.split('\n').reduce((_, line, i) => { for (const pt of p.pats) { if (!pt.re.test(line)) continue;
      if (pt.guard === null || !pt.guard(`${line}\n${f}`)) hits.push(`${relative(base, f)}:${i + 1} [${pt.label}] ${line.trim().slice(0, 90)}`); break; } return _; }, 0); }
  if (hits.length) { fails++; console.log(`FAIL     ${p.id}（${p.claim}）找到 ${hits.length} 处反例：\n    ${hits.slice(0, 6).join('\n    ')}`); }
  else if (p.unjudgeable) { unknown++; console.log(`无法判定 ${p.id}（${p.claim}）代码搜索无反例，但${p.unjudgeable}`); }
  else { hold++; console.log(`暂立     ${p.id}（${p.claim}）反例搜索 0 命中（＝暂立，不等于通过）`); } }
console.log(`[probe] 穿刺 ${PROBES.length}｜暂立 ${hold}｜FAIL ${fails}｜无法判定 ${unknown}｜表内 ${rows.length}${bad ? '｜一致性不满足' : ''}`);
if (bad || (strict && (fails > 0 || unknown > 0))) process.exit(1);   // 默认＝发现型（反例已打印）；STRICT＝刺穿型
