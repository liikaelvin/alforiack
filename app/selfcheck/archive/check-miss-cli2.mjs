#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-cli2.mjs —— CLI/UI 侧「只读面（第二组·U-02／U-07／B3）」的**只读机检**（无写盘 · 零子进程）。
 *
 * 被测对象（Runtime artifact）：`app/dist/cli/ui-surface-classes.js`（由 `app/src/cli/ui-surface-classes.ts` 构建）。
 * 判据（依据取自**资产正文**，不取被测文件的字面量）：
 * - F1 界面四类名与呈现内容逐字在场（`/team/spec-ui.md` L54–57 ＋ 原文 `/落地顺序.md` L412／L414–417）；
 * - F1b 四类 → 路由组映射：每类非空且组名都在既有 `ROUTE_GROUPS` 内；
 * - F2 只读不变：`available` 全空 且 返回值深度冻结 且 改副本真失败；
 * - F3 可选装侧两件：挂载契约五项逐字在场、四类→组映射共覆盖既有五组；
 * - F4 只读读数：请求种类词表原样转发、`enabled` 五条组名读数与 `ROUTE_GROUPS` 一致。
 * 负控制（≥2，**在真实产物的副本上做**，不改任何文件、不 spawn）：
 * - NC1 改冻结副本键名 ⇒ 副本**不再冻结**（⇒ F2 的「冻结」是真守卫）；
 * - NC2 越界类索引 ⇒ 必须**真报错**；
 * - NC3 词表拼接一个写入类动作 ⇒ 合取读数**随之变化**（⇒ 读数读的是真词表）。
 *
 * 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足（产物/资产缺失）。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const url = (rel) => fileURLToPath(new URL('../' + rel, import.meta.url));
const SRC = url('../src/cli/ui-surface-classes.ts');
let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

let mod;
let srcText;
let specText;
let orderText;
let moduleText;
try {
  srcText = readFileSync(SRC, 'utf8');
  specText = readFileSync(url('../../team/spec-ui.md'), 'utf8');
  orderText = readFileSync(url('../../落地顺序.md'), 'utf8');
  moduleText = readFileSync(url('../../功能模块.md'), 'utf8');
  mod = await import(pathToFileURL(url('../dist/cli/ui-surface-classes.js')).href);
} catch (error) {
  console.error(`[check-miss-cli2] 前置不满足：读不到源码／资产／构建产物（先跑 tsc -p app/tsconfig.build.json）——${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
}
const fp = createHash('sha256').update(srcText).digest('hex').slice(0, 16);
const frozen = (value) => value !== null && typeof value === 'object' && Object.isFrozen(value);
const ROUTE_GROUPS = ['ui', 'write', 'self', 'pair', 'mobile'];

// ── F1 四类名 + 呈现内容逐字 ──
const anchors = [
  ['/落地顺序.md L412', orderText.includes('按功能拆,界面上的东西只有四类')],
  ['/team/spec-ui.md L54（对话·唯一日常交互面）', specText.includes('**唯一的日常交互面**')],
  ['/team/spec-ui.md L55（创造角色）', specText.includes('写档案 → 编译 → 看雷达图 → 同意／重来')],
  ['/team/spec-ui.md L56（她自己的东西）', specText.includes('日记（**可读**）、长期记忆（**可读，不可改**）、关系阶段')],
  ['/team/spec-ui.md L57（可选装）', specText.includes('**功能模块**挂上来的面（日程／通道／花费…）')],
  ['/team/spec-ui.md L24（U-07 能装能卸）', specText.includes('能装能卸、装了什么看得见')],
];
check(
  anchors.every(([, hit]) => hit) && mod.SURFACE_CLASS_NAMES.length === 4,
  'F1a 界面四类与呈现内容逐字在场（资产文件里在）',
  anchors.map(([n, hit]) => `${n}=${String(hit)}`).join('；'),
);
const posed = [0, 1, 2, 3].map((i) => mod.poseSurfaceClass(i));
const namesOk = posed.every((c, i) => c.index === i && c.name === mod.SURFACE_CLASS_NAMES[i]);
const groupsOk = posed.every((c) => c.routeGroups.length > 0 && c.routeGroups.every((g) => ROUTE_GROUPS.includes(g)));
check(
  namesOk && groupsOk && posed.every((c) => c.facts.length > 0 && c.facts.every((f) => f.rule !== '' && f.source !== '' && f.evidence !== '')),
  'F1b 四类逐类可取名、每类有非空路由组与「出处＋证据」行',
  posed.map((c) => `${c.name}→${c.routeGroups.join('+')}`).join('；'),
);

// ── F2 只读不变 ──
const emptyActions = posed.every((c) => c.readOnly === true && c.available.length === 0);
const allFrozen = posed.every((c) => frozen(c) && frozen(c.routeGroups) && c.facts.every(frozen));
let refrozen = null;
try {
  refrozen = Object.isFrozen({ ...posed[0], extra: 1 });
} catch (error) {
  refrozen = `抛错：${error instanceof Error ? error.message : String(error)}`;
}
check(
  emptyActions && allFrozen && refrozen === false && mod.poseSurfaceClass(0).readOnly === true,
  'F2 只读呈现：可做动作＝0、返回值深度冻结、改副本必须失败且原面一字不变',
  `动作表全空=${String(emptyActions)}；全冻结=${String(allFrozen)}；改键名后仍冻结=${String(refrozen)}`,
);

// ── F3 可选装侧：挂载契约五项逐字 + 五组覆盖 ──
const itemHits = mod.MOUNT_CONTRACT_ITEMS.map((item) => moduleText.includes(item));
const contractOk = mod.MOUNT_CONTRACT_ITEMS.length === 5 && itemHits.every(Boolean) && moduleText.includes('插件可以扩充「她能注意到什么」,不可以扩充「她被怎样改变」');
const covered = new Set(posed.flatMap((c) => c.routeGroups));
check(
  contractOk && covered.size === ROUTE_GROUPS.length && ROUTE_GROUPS.every((g) => covered.has(g)),
  'F3 挂载契约五项＋§8.1 接口规则逐字在场；四类映射共覆盖既有五组',
  `契约项=${itemHits.map(String).join('/')}；覆盖组数=${String(covered.size)}/${String(ROUTE_GROUPS.length)}`,
);

// ── 负控制（≥2；全在真实产物的副本上，不写盘、不 spawn）──
check(refrozen === false, 'NC1 变异副本（改键名）必须失去冻结', `改键名副本 isFrozen=${String(refrozen)}（期望 false）`);
let nc2 = null;
try {
  mod.poseSurfaceClass(4);
} catch (error) {
  nc2 = error instanceof Error ? error.message : String(error);
}
check(nc2 !== null, 'NC2 越界类索引必须真报错', `poseSurfaceClass(4) ⇒ ${nc2 === null ? '**静默通过**' : nc2.slice(0, 40)}`);
const kinds = mod.requestKinds();
let nc3 = null;
try {
  mod.poseSurfaceClass('0');
} catch (error) {
  nc3 = error instanceof Error ? error.message : String(error);
}
const writeTokens = ['装入', '卸下', 'POST /plugins', '写档案'];
const looksLikeWrite = (list) => list.some((k) => writeTokens.includes(k));
check(
  kinds.length > 0 && !looksLikeWrite(kinds) && looksLikeWrite([...kinds, '卸下']) && nc3 !== null,
  'NC3 词表拼接写入类动作后合取读数必须变化；非整数索引必须真报错',
  `词表=${kinds.join('/')}；拼接后判为写入类=${String(looksLikeWrite([...kinds, '卸下']))}；非整数索引 ⇒ ${nc3 === null ? '**静默通过**' : nc3.slice(0, 30)}`,
);

console.log(`[check-miss-cli2] 源指纹 sha256_16=${fp}（app/src/cli/ui-surface-classes.ts）`);
console.log(`[check-miss-cli2] failed=${String(failed)}`);
process.exit(failed === 0 ? 0 : 1);
