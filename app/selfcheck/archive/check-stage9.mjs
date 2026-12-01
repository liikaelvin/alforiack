#!/usr/bin/env node
/**
 * app/selfcheck/check-stage9.mjs —— 阶段 9 **功能模块层**自检(单进程;R-005)
 *
 * 覆盖 `task-88` 的冻结验收:
 * - **2.1 空载四项读数**:启动退 0 ／ 核心自检(外部脚本;此处核对"指针在场") ／
 *   **插件加载计数＝0 且可见** ／ **空载显式报告**;
 * - **2.2 装上／卸下**:装上 ⇒ **可观察层产出变化** ＋ **核心哈希不变**;卸下 ⇒ **逐字节回到装前**;
 * - **2.3 核心不可卸**:**5 条形态全被拒** ＋ 拒绝可见 ＋ **负控制**(关守卫 ⇒ **能真的卸掉** ⇒ 报出);
 * - **结构标注**:留档须带「团队构造 · 文档未载」＋ 待回流登记。
 *
 * 运行:① tsc -p app/tsconfig.build.json ・ `node app/dist/cli/stage9.js --out-dir app/data`
 *      ② node app/selfcheck/check-stage9.mjs
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置条件不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const readJson = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`../data/${name}`, import.meta.url)), 'utf8'));
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

const empty = readJson('stage9-empty-load.json');
const mount = readJson('stage9-mount-unmount.json');
const core = readJson('stage9-core-uninstall.json');

// ─────────── 2.1 空载四项读数 ───────────
check(
  '2.1 空载 · **插件加载计数＝0 且可见** ＋ **空载显式报告**',
  empty.emptyLoad.pluginLoadCount === 0 &&
    empty.emptyLoad.loadCountVisible === true &&
    typeof empty.emptyLoad.emptyLoadReport === 'string' &&
    empty.emptyLoad.emptyLoadReport.includes('加载计数=0'),
  `${String(empty.emptyLoad.emptyLoadReport).slice(0, 44)}…`,
);
check('2.1 空载 · 启动退 0 ＋ 核心自检指针在场(外部脚本,CLI 不起子进程)', empty.emptyLoad.startupExitCode === 0 && String(empty.emptyLoad.coreSelfCheck?.by).includes('selfcheck'), String(empty.emptyLoad.coreSelfCheck?.by).slice(0, 40) + '…');

// ─────────── 2.2 装上／卸下 ───────────
check(
  '2.2 装上 · **可观察层产出真的变**(不是"只在内部变")',
  mount.observableChange?.changed === true && mount.observableChange?.beforeFnv1a64 !== mount.observableChange?.afterFnv1a64,
  `层=${String(mount.observableChange?.layer)} before=${String(mount.observableChange?.beforeFnv1a64).slice(0, 14)}… after=${String(mount.observableChange?.afterFnv1a64).slice(0, 14)}…`,
);
check('2.2 装上 · **核心哈希不变**', mount.mount?.coreUnchanged === true && mount.coreHash?.beforeMount === mount.coreHash?.afterMount, `${String(mount.coreHash?.beforeMount).slice(0, 14)}… = ${String(mount.coreHash?.afterMount).slice(0, 14)}…`);
check(
  '2.2 卸下 · **逐字节回到装前**(pre-mount SHA 相同)',
  mount.unmount?.identicalToPreMount === true && mount.unmount?.restoredSha256 === mount.unmount?.preMountSha256,
  `restored=${String(mount.unmount?.restoredSha256).slice(0, 14)}… pre=${String(mount.unmount?.preMountSha256).slice(0, 14)}…`,
);
check('2.2 卸下 · 卸载路径存在且可调(返回 allowed=true)＋ 卸后加载计数归 0', mount.unmount?.decision?.allowed === true && mount.unmount?.loadedCountAfter === 0, `decision=${String(mount.unmount?.decision?.code)};loaded=${String(mount.unmount?.loadedCountAfter)}`);
check('2.2 装上 · 卸载入口标识在场(第②条"有卸载"的机检面)', typeof mount.manifest?.unloadPath === 'string' && mount.manifest.unloadPath !== '', String(mount.manifest?.unloadPath));

// ─────────── 2.3 核心不可卸 ───────────
check('2.3 **5 条「尝试卸载核心」形态全被拒**', Array.isArray(core.attempts) && core.attempts.length === 5 && core.attempts.every((item) => item.rejected), core.attempts.map((item) => `${item.form}:${String(item.rejected)}`).join(' | '));
check('2.3 拒绝可见(每条都有非空拒绝码)', core.attempts.every((item) => item.rejectionVisible && item.decision.code !== ''), core.attempts.map((item) => item.decision.code).join(' | '));
check(
  '2.3/负控制 **关掉守卫 ⇒ 必须报出「能真的卸掉核心」**(否则该判定无效)',
  core.negativeControl?.weakenedAllowed === true && String(core.negativeControl?.weakenedCode).includes('without-guard'),
  `weakenedAllowed=${String(core.negativeControl?.weakenedAllowed)};code=${String(core.negativeControl?.weakenedCode).slice(0, 34)}…`,
);
check('2.3 5 条形态**在代码里集中登记**(判据本体,不是散落注释)', Array.isArray(core.formsDeclaredInCode) && core.formsDeclaredInCode.length === 5, `${String(core.formsDeclaredInCode?.length)} 条`);

// ─────────── 结构标注与待回流 ───────────
check(
  '结构标注 · 留档三处都带「团队构造 · 文档未载」',
  [empty, mount, core].every((record) => String(record.structureNote).includes('团队构造 · 文档未载')),
  String(mount.structureNote).slice(0, 30) + '…',
);
check(
  '待回查／待回流登记 · `pending` **逐条在场**(插件最小结构／挂载点与生命周期／空载严格定义／核心 id 权威写法)',
  Array.isArray(core.pending) &&
    core.pending.length === 4 &&
    ['插件最小结构', '挂载点与生命周期', '空载严格定义', '核心 id 权威写法'].every((id) => core.pending.some((item) => item.id === id)) &&
    core.pending.every((item) => /待回流|待回查/.test(String(item.reason))),
  core.pending.map((item) => item.id).join(' / '),
);

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage9] ${results.length - failed}/${results.length} 通过`);
console.log(`[selfcheck-stage9] 读数随附:空载留档 SHA-256=${sha(readFileSync(fileURLToPath(new URL('../data/stage9-empty-load.json', import.meta.url)), 'utf8'))}`);
process.exitCode = failed === 0 ? 0 : 1;
