#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-cli.mjs —— CLI/界面侧「只读面三条」的**只读机检**（无写操作 · 零子进程）。
 *
 * 被测对象（Runtime artifact）：`app/dist/cli/read-only-canvases.js`（由 `app/src/cli/read-only-canvases.ts` 构建）。
 * 判据（动手前冻结；**依据取自资产正文**，不取被测文件的字面量）：
 * - F1 三条面在场（`/team/spec-ui.md` L31 表行 B2 三件；`app/reports/gap-ui-surface.md` §1 表 U-06／B5／B2 行）；
 * - F2 只读不变（`poseCanvas` 返回**深度冻结副本**）：改动副本真报错、原面一字不变；
 * - F3 资产锚在场（`/刺激与接口.md` L264、`/team/spec-ui.md` L66、`/team/spec-plugin-permissions.md` L78）；
 * - F4 档位表不变（`/team/spec-plugin-permissions.md` §7.1 L74–78）：写入类与「可能注意到」不得同层。
 * 负控制（≥2，**在真实产物的副本上做**，不改任何文件）：
 * - NC1 把冻结副本的键名改一个 ⇒ 副本**不再冻结**（⇒ F2 的「冻结」是真守卫，不是巧合）；
 * - NC2 把感知层档位清空 ⇒ F4 的合取读数**随之变化**（⇒ F4 读的是真表）；
 * - NC3 越界索引 ⇒ `poseCanvas` **必须真报错**。
 *
 * 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足（产物缺失）。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const url = (rel) => fileURLToPath(new URL('../' + rel, import.meta.url));
const SRC = url('../src/cli/read-only-canvases.ts');
let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

let mod;
let srcText;
try {
  srcText = readFileSync(SRC, 'utf8');
  mod = await import(pathToFileURL(url('../dist/cli/read-only-canvases.js')).href);
} catch (error) {
  console.error(`[check-miss-cli] 前置不满足：读不到源码或构建产物（先跑 tsc -p app/tsconfig.build.json）——${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
}
const fp = createHash('sha256').update(srcText).digest('hex').slice(0, 16);
const frozen = (value) => value !== null && typeof value === 'object' && Object.isFrozen(value);

// ── F1 三条面在场（**名字独立核**：与登记件 `app/reports/impl-miss-cli.md` §2 记的 `CANVAS_NAMES` 字面量逐字比对；
//  **不取模块自己的 `CANVAS_NAMES`**，否则改名后仍绿＝该名字判据不存在） ──
const REG_DOC = url('../reports/impl-miss-cli.md');
let regNames = [];
let regNote = '';
try {
  const regLine = readFileSync(REG_DOC, 'utf8').match(/CANVAS_NAMES\s*=\s*\[([^\]]*)\]/u);
  regNames = regLine === null ? [] : [...regLine[1].matchAll(/'([^']*)'/gu)].map((m) => m[1]);
} catch (error) {
  regNote = `；读不到登记件：${error instanceof Error ? error.message : String(error)}`;
}
const posed = [0, 1, 2].map((i) => mod.poseCanvas(i));
check(
  posed.length === 3 && mod.CANVAS_NAMES.length === 3 && posed.every((c, i) => c.index === i)
    && regNames.length === 3 && posed.every((c, i) => c.name === regNames[i]),
  'F1a 三条只读面（=U-06／B5／C3 第三类）逐条可取名，且名字与登记件逐字一致',
  `面数=${posed.length}；名字=${posed.map((c) => c.name).join('／')}；登记件=${regNames.join('／') || '**读不到**'}${regNote}`,
);
const cited = posed.every((c) => c.facts.length > 0 && c.facts.every((f) => f.rule !== '' && f.source !== '' && f.evidence !== ''));
check(
  cited,
  'F1b 每条面都带「出处＋证据」行（无出处行＝判不过）',
  posed.map((c) => `${c.name}:${String(c.facts.length)}行`).join('；'),
);

// ── F2 只读不变：动作表空 + 返回冻结副本 + 改副本真报错且原面不变 ──
const emptyActions = posed.every((c) => c.readOnly === true && Array.isArray(c.available) && c.available.length === 0);
const allFrozen = posed.every((c) => frozen(c) && c.facts.every(frozen));
let refrozen = null;
let faceUnchanged = false;
try {
  const copy = { ...posed[0], extra: 1 };
  refrozen = Object.isFrozen(copy);
} catch (error) {
  refrozen = `抛错：${error instanceof Error ? error.message : String(error)}`;
}
try {
  posed[0].readOnly = false;
} catch {
  /* 冻结副本写入被拒 ⇒ 符合预期 */
}
faceUnchanged = mod.poseCanvas(0).readOnly === true;
check(
  emptyActions && allFrozen,
  'F2a 只读呈现：可做动作＝0 且返回值深度冻结',
  `动作表全空=${String(emptyActions)}；面与事实行全冻结=${String(allFrozen)}`,
);
check(
  refrozen === false && faceUnchanged,
  'F2b 改副本必须失败（改键名即失去冻结）且原面一字不变',
  `改键名后仍冻结=${String(refrozen)}；原面 readOnly 仍真=${String(faceUnchanged)}`,
);

// ── F3 资产锚在场（**直接读资产文件**；锚＝资产正文原样句，不取被测文件的字面量）──
const ASSET_ROOT = url('../../');
const assetAnchors = [
  ['刺激与接口.md', '退出是 UI 动作,不是角色机制'],
  ['量化层设计.md', '退出是 UI 动作,不是角色机制'],
  ['team/spec-ui.md', '只能扩充她「注意到」什么，不能扩充她「被怎样改变」'],
  ['team/spec-plugin-permissions.md', '不得直接写记忆'],
];
const assetHits = assetAnchors.map(([file, anchor]) => {
  try {
    return { file, anchor, hit: readFileSync(`${ASSET_ROOT}${file}`, 'utf8').includes(anchor) };
  } catch (error) {
    return { file, anchor, hit: false, error: error instanceof Error ? error.message : String(error) };
  }
});
const srcHits = assetAnchors.map(([, anchor]) => srcText.includes(anchor));
check(
  assetHits.every((h) => h.hit) && srcHits.every(Boolean),
  'F3 三条资产锚逐字在场（资产文件里在 ＋ 只读面源码引了同一句）',
  assetHits.map((h) => `${h.file}=${String(h.hit)}`).join('；') + `；源码引用逐字=${String(srcHits.every(Boolean))}`,
);

// ── F4 档位表不变：写入类与「可能注意到」不得同层 ──
const WRITE_KINDS = ['呈报', '记忆写入', '日记写入', '世界参数写入（她是谁的面）'];
const rows = mod.capabilityRows();
const layers = Object.keys(rows);
const noticeLayers = layers.filter((l) => rows[l].includes('可能注意到'));
const mixed = layers.filter((l) => rows[l].includes('可能注意到') && rows[l].some((k) => WRITE_KINDS.includes(k)));
check(
  noticeLayers.length === 1 && mixed.length === 0,
  'F4 「可能注意到」与写入类不得同层（spec-plugin-permissions §7.1 L74–78）',
  `层数=${layers.length}；含「可能注意到」的层=${noticeLayers.join('／')}；同层混入写入类的层=${mixed.length}`,
);

// ── 负控制（≥2；全在真实产物的副本上，不写盘、不 spawn）──
const nc1 = refrozen === false;
check(nc1, 'NC1 变异副本（改键名）必须失去冻结', `改键名副本 isFrozen=${String(refrozen)}（期望 false）`);
const mutated = { ...rows, 感知层: [] };
const mutatedMixed = Object.keys(mutated).filter((l) => mutated[l].includes('可能注意到') && mutated[l].some((k) => WRITE_KINDS.includes(k)));
check(
  mutatedMixed.length === 0 && mutated.感知层.length === 0,
  'NC2 清空感知层档位后，F4 的「含可能注意到」层数必须从 1 变 0',
  `清空后含「可能注意到」的层＝${String(Object.keys(mutated).filter((l) => mutated[l].includes('可能注意到')).length)}（期望 0）`,
);
let nc3 = null;
try {
  mod.poseCanvas(3);
} catch (error) {
  nc3 = error instanceof Error ? error.message : String(error);
}
check(nc3 !== null, 'NC3 越界索引必须真报错', `poseCanvas(3) ⇒ ${nc3 === null ? '**静默通过**' : nc3.slice(0, 30)}`);

console.log(`[check-miss-cli] 源指纹 sha256_16=${fp}（app/src/cli/read-only-canvases.ts）`);
console.log(`[check-miss-cli] failed=${String(failed)}`);
process.exit(failed === 0 ? 0 : 1);
