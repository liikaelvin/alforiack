#!/usr/bin/env node
/**
 * app/selfcheck/check-invariants-safety.mjs —— 档A:**安全/写入路径的机械不变量**(含负控制)
 * 依据:`app/reports/god-block-invariants-v2.md` §1「机械可判」(42 条,判级抄自 v1);本件覆盖其中**安全与写入路径**的 8 条:
 * INV-001／INV-002／INV-003／INV-004／INV-010／INV-011／INV-012／INV-065(逐条判据见 RULES)。
 * 只读(不改盘／不起子进程／不新增写入口);断言全是**面量·路径覆盖·枚举**级,不含语义判断。
 * 未覆盖的同档条目与「只能证伪」档(INV-005／007／008／009／013／014)见报告 `app/reports/impl-inv-safety.md`。
 * 用法:`node app/selfcheck/check-invariants-safety.mjs` 退出码:0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRS = ['src/core/safety/', 'src/core/plugin/', 'src/core/protection/', 'src/core/memory/', 'src/adapters/'];
const FILES = ['src/core/turn.ts'];
const load = () => { const F = {}; for (const d of DIRS) for (const n of readdirSync(join(ROOT, d))) if (n.endsWith('.ts')) F[d + n] = readFileSync(join(ROOT, d, n), 'utf8'); for (const p of FILES) F[p] = readFileSync(join(ROOT, p), 'utf8'); return F; };
const under = (F, p) => Object.entries(F).filter(([k]) => k.startsWith(p));
const importsOf = (t) => [...t.matchAll(/from\s+'([^']+)'/gu)].map((m) => m[1]);
const hits = (F, ps, re) => ps.flatMap((p) => under(F, p)).flatMap(([k, t]) => (t.match(re) ?? []).map((s) => `${k}:${s.trim()}`));
const span = (t, a, b) => { const i = t.indexOf(a); const j = t.indexOf(b, i + 1); return i < 0 || j < 0 ? null : t.slice(i, j); };
const squash = (t) => (t ?? '(未找到)').replace(/\s+/gu, ' ').slice(0, 88);

/** 判据表:每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据(不为负控制另立一套、不为变绿放宽)。 */
const RULES = [
  ['INV-002', '安全模块不得读取角色状态(导入面不含状态侧模块)', (F) => { const s = under(F, 'src/core/safety/'); const bad = s.flatMap(([k, t]) => importsOf(t).filter((x) => /emotion|memory|state|world|plugin|persona|injection|bias|adapters/iu.test(x)).map((x) => `${k}→${x}`)); return [bad.length === 0, `safety 导入=${s.flatMap(([, t]) => importsOf(t)).join('|')}${bad.length > 0 ? `;违规=${bad.join(',')}` : ''}`]; }],
  ['INV-001', '安全判定不是角色状态的函数(求值入口只吃 行为/条文/上限 三形参)', (F) => { const m = /export function evaluateRules\(([^)]*)\)/u.exec(F['src/core/safety/rules.ts'] ?? ''); const ps = m === null ? [] : m[1].split(',').map((x) => x.trim()); return [ps.length === 3 && !ps.some((p) => /state|persona|mood|emo|aff/iu.test(p)), `形参=[${ps.join(' ; ')}]`]; }],
  ['INV-003', '判据只看写入行为本身(送进次元壁的入参只含行为面字段)', (F) => { const b = span(F['src/core/plugin/host.ts'] ?? '', 'crossDimensionWall(', '{ semantic }'); return [b !== null && /category/u.test(b) && /payload/u.test(b) && !/state|persona|mood|emo|aff|memory|diary/iu.test(b), `入参块=${squash(b)}`]; }],
  ['INV-004', '先于:判据调用先于落地写 ＋ 被拒分支不落地', (F) => { const t = F['src/core/plugin/host.ts'] ?? ''; const g = t.indexOf('crossDimensionWall('); const w = ['writeMemory(', 'writePresentDay('].map((x) => t.indexOf(x)); const r = span(t, "if (wall.result === '拒绝')", '// 通过 / 不生效'); const nw = r !== null && !/writeMemory\(|writePresentDay\(/u.test(r) && /landed: false/u.test(r); return [g >= 0 && w.every((i) => i > g) && nw, `判据行=${g};落地行=${w.join(',')};被拒分支不落地=${nw}`]; }],
  ['INV-010', '已有记忆分数的改写只此一处:core/memory 内 `activation: entry.`(全仓无 `.activation =`)', (F) => { const d = hits(F, ['src/'], /\.activation\s*=[^=]/gu); const lib = F['src/core/memory/library.ts'] ?? ''; const rew = (lib.match(/activation:\s*entry\./gu) ?? []).length + (lib.match(/\.activation\s*=[^=]/gu) ?? []).length; const inMarkUsed = ((span(lib, 'export function markUsed', '\nexport function ') ?? '').match(/activation:\s*entry\./gu) ?? []).length; const ret = span(lib, 'export function retrieve', '\nexport function ') ?? ''; const readOnly = !/activation\s*:\s*entry\.|\.activation\s*=[^=]/u.test(ret); return [d.length === 0 && rew === 1 && inMarkUsed === 1 && readOnly, `全仓直接赋值=${d.length}${d.length > 0 ? `(${d.join(',')})` : ''};既有分数改写点=${rew}(markUsed 内=${inMarkUsed});检索只读=${readOnly}`]; }],
  ['INV-011', '外界→情绪值/感情值:只能调制不能写入(外界文件无向量赋值)', (F) => { const b = hits(F, ['src/adapters/', 'src/core/plugin/', 'src/core/protection/'], /(affBase|\baff\b|emo_[a-z]+)[A-Za-z]*(\[[^\]]*\])?\s*=[^=]/gu); return [b.length === 0, `外界向量写点=${b.length}${b.length > 0 ? `(${b.join(',')})` : ''}`]; }],
  ['INV-012', '人格不可在运行时改变(persona 只在初始化读入路径出现)', (F) => { const a = hits(F, ['src/'], /persona\s*=[^=]/gu); const rt = hits(F, ['src/core/plugin/', 'src/core/protection/'], /\bpersona\b/gu); const rd = under(F, 'src/adapters/').filter(([, t]) => /\bpersona\b/u.test(t)).map(([k]) => k); return [a.length === 0 && rt.length === 0 && rd.every((k) => k === 'src/adapters/file-inputs.ts'), `persona 赋值=${a.length};运行时侧出现=${rt.length};读入侧文件=${rd.join(',')}`]; }],
  ['INV-065', '上帝行为阻止与安全层是两种约束、条文不同源', (F) => { const wall = span(F['src/core/protection/dimension-wall.ts'] ?? '', 'DIMENSION_WALL_SOURCES', '} as const;') ?? ''; const rules = F['src/core/safety/rules.ts'] ?? ''; const reg = F['src/core/protection/registry.ts'] ?? ''; const k = ['passphraseRule', 'boundaryRule', 'semanticRule'].every((x) => wall.includes(x)); const own = /FAIL_CLOSED_RULE/u.test(rules); const two = reg.includes("id: 'god_block'") && reg.includes("id: 'safe_rules_eval'"); const dis = wall !== '' && !/fail-closed/u.test(wall); return [k && own && two && dis, `墙三条源键=${k};安全自源=${own};登记两条=${two};源不混=${dis}`]; }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let F;
try { F = load(); } catch (e) { console.error(`[check-invariants-safety] 前置不满足(读不到源码):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
const real = run(F);

/** 负控制:把实现**故意弄坏**(每个目标判据一条)⇒ 该判据**必须报 FAIL**,否则本件无效。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const FAULTS = [
  ['负控制A(INV-001):求值入口多收一个角色状态形参', 'INV-001', (F) => mut(F, 'src/core/safety/rules.ts', (t) => t.replace('maxLength: number)', 'maxLength: number, state: unknown)'))],
  ['负控制B(INV-002):安全模块 import 情绪模块', 'INV-002', (F) => mut(F, 'src/core/safety/rules.ts', (t) => `${t}\nimport { emotionOf } from '../emotion.js';\n`)],
  ['负控制C(INV-003):判据入参塞进角色状态', 'INV-003', (F) => mut(F, 'src/core/plugin/host.ts', (t) => t.replace('category: intake.category,', 'category: intake.category, moodNow: intake.mood,'))],
  ['负控制D(INV-004):判据调用挪到落地写之后', 'INV-004', (F) => mut(F, 'src/core/plugin/host.ts', (t) => `${t.split('crossDimensionWall(').join('壁(')}\nconst wall = crossDimensionWall(`)],
  ['负控制E(INV-010):外界直写已有记忆分数', 'INV-010', (F) => mut(F, 'src/adapters/ui-api-self.ts', (t) => `${t}\nentry.activation = 0.9;\n`)],
  ['负控制F(INV-011):外界直写感情向量', 'INV-011', (F) => mut(F, 'src/adapters/ui-api.ts', (t) => `${t}\naff[0] = 1;\n`)],
  ['负控制G(INV-012):运行时模块改人格', 'INV-012', (F) => mut(F, 'src/core/protection/registry.ts', (t) => `${t}\npersona = '负控制';\n`)],
  ['负控制H(INV-065):摘掉「上帝阻止」登记项', 'INV-065', (F) => mut(F, 'src/core/protection/registry.ts', (t) => t.replace("id: 'god_block'", "id: 'god_block_x'"))],
];
const nc = FAULTS.map(([name, id, fn]) => { const got = run(fn(F)).find((r) => r.id === id); return { name, reported: got !== undefined && !got.ok, detail: got?.detail ?? '(该条缺失)' }; });

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${r.detail}`);
console.log(`[check-invariants-safety] 判据:${real.filter((r) => r.ok).length}/${real.length} 通过`);
for (const n of nc) console.log(`[check-invariants-safety] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${n.detail.replace(/\s+/gu, ' ').slice(0, 70)}` : '**未报出 ⇒ 该判据无效**'}`);
console.log(`[check-invariants-safety] 被检文件=${Object.keys(F).length} 个;依据=v2 §1 机械可判(安全/写入路径 8 条)`);
const bad = real.filter((r) => !r.ok).length;
process.exitCode = bad === 0 && nc.every((n) => n.reported) ? 0 : 1;
