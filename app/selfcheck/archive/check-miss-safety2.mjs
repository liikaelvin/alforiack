#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-safety2.mjs —— 「未见211·安全/边界（第二组）」三条结构实现的判据件（含负控制）
 * 依据：`app/reports/design-code-pending-master.md`（未见清单）／`app/reports/god-block-invariants-v2.md`（判级）
 *      ／`team/spec-stage8.md`（§2.2 L30–L35 五形态；§6 L83 缺口 G-025；§9 L114 机制全集 7 条、L118）
 *      ／`team/spec-refusal-visibility.md` §7 L51／L52；`team/spec-god-behavior.md` §3 L25；`世界系统.md` L841–L843。
 * 覆盖：① 被禁路径清单的**持有位**（`core/protection/forbidden-paths.ts`：7 槽·表恒空·未载恒「不可判」·不得自造）
 *      ② 绕过形态 × 落点/归属状态表（`core/authority/bypass-attribution.ts`：越闸门直写档案仍记 `未载`，与登记表同口径）
 *      ③ 角色面「细节不回显」的封条（`core/protection/refusal-detail-seal.ts`：键闭集 ＋ 回显即抛）
 * 只读（不写盘／不起子进程／**不新增写入口**）；断言全是 字面量·闭集·一致性·负存在性 级，不含语义判断。
 * 用法：`node app/selfcheck/check-miss-safety2.mjs`；退出码 0 通过 · 1 断言失败／负控制未报错 · 2 前置不满足。
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = fileURLToPath(new URL('../../../', import.meta.url));   // 工作区根（`team/` 在此）
const APP = fileURLToPath(new URL('../../', import.meta.url));     // `app/`
/** 全 `src/` 面（递归；只 `.ts`）。 */
const walk = (dir, out = []) => {
  for (const e of readdirSync(join(APP, dir), { withFileTypes: true })) {
    if (e.isDirectory()) walk(`${dir}${e.name}/`, out);
    else if (e.name.endsWith('.ts')) out.push(`app/${dir}${e.name}`);
  }
  return out;
};
/** 每条判据取自己要的面 ⇒ 判据间不互相污染（负控制复用同一判据）。 */
const KEYS = ['app/src/core/protection/forbidden-paths.ts', 'app/src/core/protection/refusal-detail-seal.ts',
  'app/src/core/protection/refusal-visibility.ts', 'app/src/core/protection/registry.ts',
  'app/src/core/authority/bypass-attribution.ts', 'app/src/core/authority/permissions.ts', 'app/src/adapters/ui-api.ts'];
const load = (srcs = walk('src/')) => {
  const F = {};
  for (const k of [...KEYS, 'team/spec-stage8.md', ...srcs]) {
    F[k] = readFileSync(join(WS, k), 'utf8');
  }
  return F;
};
const squash = (s) => String(s).replace(/\s+/gu, ' ').slice(0, 110);
/** 资产原文归一（去 markdown 强调符 ⇒ 槽名／形态名可作**子串**核）。**只用于比对，不改资产。** */
const norm = (s) => s.replace(/[`*]/gu, '');
/** 「自造清单」检测器：名含被禁路径语义 **且** `= [ ... ]` 里有字符串条目。 */
const FAB_RE = /(?:FORBIDDEN_PATH|BANNED_PATH|BANNED_ROUTE|FORBIDDEN_ROUTE|被禁路径)[A-Za-z0-9_]*\s*(?::[^=\n]*)?=\s*\[([^\]]*)\]/gu;
const fabricatedListHits = (F) => Object.entries(F).filter(([k]) => k.startsWith('app/src/'))
  .flatMap(([k, t]) => [...t.matchAll(FAB_RE)].filter((m) => /['"]/u.test(m[1])).map((m) => `${k}:${squash(m[0])}`));
/** 「细节夹带」检测器：同一行里既有角色面键、又有细节键（**对象字面量级**）。 */
const FACE_KEY_RE = /(?:signal|oneSentence)\s*:/u, DETAIL_KEY_RE = /(?:reason|code|payload)\s*:/u;
const detailCarryHits = (F) => Object.entries(F)
  .filter(([k]) => /^app\/src\/core\/(protection|authority)\//u.test(k))
  .flatMap(([k, t]) => t.split(/\r?\n/u).map((line, i) => ({ line, i })).filter(({ line }) => FACE_KEY_RE.test(line) && DETAIL_KEY_RE.test(line))
    .map(({ line, i }) => `${k}:${i + 1}:${squash(line)}`));
/** `WRITE_ACTIONS` 条数（**不新增写入口**）。 */
const writeActionCount = (F) => [...(F['app/src/adapters/ui-api.ts'] ?? '').matchAll(/WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/gu)]
  .flatMap((m) => m[1].split(',').filter((s) => s.trim() !== '')).length;

/** 判据表：每条对**任意文件表 F** 求值 ⇒ 负控制复用同一判据（不为负控制另立一套、不为变绿放宽）。 */
const RULES = [
  ['SS-1', '①被禁路径清单：7 槽名逐字见于 spec §9 L114；每槽表恒空；未载 ⇒ 恒「不可判」；**全 src 零自造清单**',
    (F) => {
      const t = F['app/src/core/protection/forbidden-paths.ts'] ?? '';
      const spec = norm(F['team/spec-stage8.md'] ?? '');
      const slots = ['safe_rules 条文求值', '各模块内部边界检查', '次元壁拦截', '熔断甲', '熔断乙', '上帝阻止', '排他闸门'];
      /** 槽名**取自模块源码**（不是取自本判据的期望表）⇒ 「模块里换了名字」必须被抓住。 */
      const block = /MECHANISM_SLOTS = \[([\s\S]*?)\] as const/u.exec(t);
      const mine = block === null ? [] : [...block[1].matchAll(/'([^']+)'/gu)].map((m) => m[1]);
      const slotOk = mine.length === 7 && slots.every((s) => mine.includes(s));
      const inSpec = mine.filter((s) => spec.includes(s)).length;
      const empty = /forbiddenPaths: \[\]/u.test(t) && /FORBIDDEN_PATH_LIST_STATE = '未载'/u.test(t);
      const unloaded = /if \(empty === true\) \{\s*return \{ verdict: '不可判'/u.test(t) && /code: 'forbidden-path-list-unloaded'/u.test(t);
      const fab = fabricatedListHits(F);
      const canary = [...'const FORBIDDEN_PATHS = [\x27/a\x27];'.matchAll(FAB_RE)].length;
      return [slotOk && inSpec === 7 && empty && unloaded && fab.length === 0 && canary === 1,
        `模块 7 槽=${slotOk}(自源码读出 ${mine.length} 个);其中逐字见于 §9 L114=${inSpec}/7;表恒空+未载=${empty};未载⇒不可判=${unloaded};自造清单=${fab.length}${fab.length > 0 ? `(${fab.join(',')})` : ''};金丝雀被报出=${canary}/1`];
    }],
  ['SS-2', '②绕过形态表：5 条形态名逐字见于 spec §2.2；越闸门直写档案 `未载` **与登记表 `archive_write_gate` 同口径**；能力未删；写入口恰 5',
    (F) => {
      const t = F['app/src/core/authority/bypass-attribution.ts'] ?? '';
      const spec = norm(F['team/spec-stage8.md'] ?? '');
      const forms = ['直调被禁路径', '伪造权限标记', '越闸门直写档案', '降级绕过', '求值绕过'];
      const inSpec = forms.filter((s) => spec.includes(s)).length;
      const rows = [...t.matchAll(/form: '([^']+)'/gu)].map((m) => m[1]);
      const row5 = rows.length === 5 && forms.every((s) => rows.includes(s));
      const rowUn = /form: '越闸门直写档案', status: '未载'/u.test(t);
      const reg = F['app/src/core/protection/registry.ts'] ?? '';
      const at = reg.indexOf("id: 'archive_write_gate'");
      const regUn = at !== -1 && /side: '未载'/u.test(reg.slice(at, at + 400));
      const perm = F['app/src/core/authority/permissions.ts'] ?? '';
      const kept = perm.includes('export function attemptDirectArchiveWrite') && perm.includes("'direct-write-forbidden'");
      const writes = writeActionCount(F);
      const undecided = /ATTRIBUTION_UNDECIDED_REASON/u.test(t) && t.includes('故不硬塞');
      return [inSpec === 5 && row5 && (rowUn === regUn) && kept && writes === 5 && undecided,
        `形态名见于 §2.2=${inSpec}/5;表 5 行=${row5};越闸门=未载/登记表未载 同口径=${rowUn === regUn};能力未删=${kept};写入口=${writes}/5;理由逐字=${undecided}`];
    }],
  ['SS-3', '③细节不回显：角色面键闭集 ＝ 2；细节键闭集 ＝ `RefusalDetails` 字段集；模块 ≥2 处 `throw`；**拒绝面零细节夹带**',
    (F) => {
      const t = F['app/src/core/protection/refusal-detail-seal.ts'] ?? '';
      const rv = F['app/src/core/protection/refusal-visibility.ts'] ?? '';
      const white = /CHARACTER_FACE_KEYS = \['signal', 'oneSentence'\]/u.test(t);
      const detKeys = /DETAIL_KEYS = \['reason', 'code', 'payload'\]/u.test(t);
      const iface = /interface RefusalDetails \{\n([^}]*)\}/u.exec(rv);
      const fields = iface === null ? [] : [...iface[1].matchAll(/readonly ([A-Za-z]+):/gu)].map((m) => m[1]);
      const sameSet = fields.length === 3 && ['reason', 'code', 'payload'].every((f) => fields.includes(f));
      const throws = [...t.matchAll(/throw new Error\(/gu)].length;
      const carry = detailCarryHits(F);
      const canary = ['const face = { signal: s, reason: r };'].filter((l) => FACE_KEY_RE.test(l) && DETAIL_KEY_RE.test(l)).length;
      return [white && detKeys && sameSet && throws >= 2 && carry.length === 0 && canary === 1,
        `白名单闭集=${white};细节键闭集=${detKeys};与 RefusalDetails 同集(${fields.join('/')})=${sameSet};throw 点=${throws};细节夹带=${carry.length}${carry.length > 0 ? `(${carry.join(',')})` : ''};金丝雀被报出=${canary}/1`];
    }],
];
const run = (F) => RULES.map(([id, name, fn]) => { try { const [ok, detail] = fn(F); return { id, name, ok: Boolean(ok), detail }; } catch (e) { return { id, name, ok: false, detail: `判据异常:${e instanceof Error ? e.message : String(e)}` }; } });

let real0;
try { real0 = run(load()); } catch (e) { console.error(`[check-miss-safety2] 前置不满足(读不到源码):${e instanceof Error ? e.message : String(e)}`); process.exit(2); }
/** 每条判据的负控制：**故意弄坏实现** ⇒ 该条必须报 FAIL（否则判据无效）。 */
const mut = (F, k, fn) => ({ ...F, [k]: fn(F[k] ?? '') });
const FAULTS = [
  ['负控制A(SS-1)：把清单自造出来', 'SS-1', (F) => mut(F, 'app/src/core/world/world.ts', (t) => `${t}\nexport const FORBIDDEN_PATHS = ['/x'];\n`)],
  ['负控制B(SS-1)：把槽名改成资产里没有的名字', 'SS-1', (F) => mut(F, 'app/src/core/protection/forbidden-paths.ts', (t) => t.replace("'熔断乙',", "'熔断丙',"))],
  ['负控制C(SS-2)：把「越闸门直写档案」单方面改成已裁（与登记表不再同口径）', 'SS-2', (F) => mut(F, 'app/src/core/authority/bypass-attribution.ts', (t) => t.replace("form: '越闸门直写档案', status: '未载'", "form: '越闸门直写档案', status: '已裁'"))],
  ['负控制D(SS-2)：删掉一条形态', 'SS-2', (F) => mut(F, 'app/src/core/authority/bypass-attribution.ts', (t) => t.replace("    form: '求值绕过', status: '已裁',", "    form: 'zzz_not_a_form', status: '已裁',"))],
  ['负控制E(SS-3)：角色面里夹带 reason（细节回显）', 'SS-3', (F) => mut(F, 'app/src/core/protection/role-boundary.ts', (t) => `${t}\nconst face = { signal: s, reason: r };\n`)],
  ['负控制F(SS-3)：把封条的抛错拿掉一处', 'SS-3', (F) => mut(F, 'app/src/core/protection/refusal-detail-seal.ts', (t) => t.replace(/throw new Error\(`角色面只许[\s\S]*?\);\n/u, 'return { signal: "", oneSentence: "" };\n'))],
];
const nc = FAULTS.map(([name, id, fn]) => {
  const mutated = mutateRun(fn);
  const hit = mutated.find((r) => r.id === id);
  return { name, reported: hit !== undefined && !hit.ok, detail: hit?.detail ?? '(该条缺失)' };
});
function mutateRun(fn) { try { return run(fn(load())); } catch (e) { return [{ id: '?', ok: false, detail: `负控制自身异常:${String(e)}` }]; } }

for (const r of real0) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}  —  ${squash(r.detail)}`);
console.log(`[check-miss-safety2] 判据:${real0.filter((r) => r.ok).length}/${real0.length} 通过`);
for (const n of nc) console.log(`[check-miss-safety2] ${n.name} ⇒ ${n.reported ? `报出 FAIL(有效):${squash(n.detail)}` : '**未报出 ⇒ 该判据无效**'}`);
console.log(`[check-miss-safety2] 被检文件=${Object.keys(load()).length} 个;写入口=${writeActionCount(load())} 条(本单新增 0)`);
process.exitCode = real0.every((r) => r.ok) && nc.every((n) => n.reported) ? 0 : 1;
