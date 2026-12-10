#!/usr/bin/env node
/**
 * app/selfcheck/check-ui-shell.mjs —— **PC 端壳的机检**（`task-112`；单进程；R-005）
 *
 * ## 四条判据（动手前冻结）
 * ① **smoke**：`handshake → archive → compile → radar → confirm` **五步全 200**；
 * ② **无越权入口**：写动作**全部**落在 `WRITE_ACTIONS` 之内，且 **`otherWrites＝0`**
 *    （既定两个动作＝初始化「写档案／确认」＋「对话一轮」；`compile`／`restart`＝初始化内部步骤）；
 * ③ **必答项在场**：确认页 **V1–V8 逐条非空**（缺一即 FAIL）＋ **图／数据／描述三件套在场**；
 * ④ **负控制**：**人为删掉"不可逆提示"** ⇒ 本检查**必须 FAIL**（不报错则检查无效）。
 *
 * 用法：`node app/selfcheck/check-ui-shell.mjs [--record <留档.json>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const recordPath =
  process.argv.indexOf('--record') === -1
    ? fileURLToPath(new URL('../data/ui-shell-session.json', import.meta.url))
    : process.argv[process.argv.indexOf('--record') + 1];

const ALLOWED_WRITES = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];

let record;
try {
  record = JSON.parse(readFileSync(recordPath, 'utf8'));
} catch (error) {
  console.error(`[check-ui-shell] 前置不满足：读不到留档 ${recordPath}（先跑 ui-shell）：${String(error.message)}`);
  process.exit(2);
}

/** 判据本体（对**任意一份留档**求值 ⇒ 负控制复用）。 */
function evaluate(rec) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  // ① smoke
  const steps = Array.isArray(rec?.smoke?.steps) ? rec.smoke.steps : [];
  const expected = ['handshake', 'archive', 'compile', 'radar', 'confirm'];
  const all200 = steps.length === expected.length && expected.every((name, index) => steps[index]?.step === name && steps[index]?.status === 200);
  push('① smoke 五步全 200（握手→建档→编译→雷达图→确认）', rec?.smoke?.allOk === true && all200, `steps=${JSON.stringify(steps)}`);

  // ② 无越权入口
  const actions = rec?.actions ?? {};
  const writes = Array.isArray(actions.writes) ? actions.writes : [];
  const otherWrites = Array.isArray(actions.otherWrites) ? actions.otherWrites : ['<缺>'];
  const partition = [...(actions.established ?? []), ...(actions.initInternal ?? [])];
  const partitionOk = partition.length === writes.length && writes.every((action) => partition.includes(action));
  const withinAllowed = writes.every((action) => ALLOWED_WRITES.includes(action));
  push('② 无越权入口（写动作全在既定集内 ＋ 其它写入口 0）', otherWrites.length === 0 && withinAllowed && partitionOk && writes.length > 0, `写=${JSON.stringify(writes)};其它=${JSON.stringify(otherWrites)};分桶一致=${String(partitionOk)}`);

  // ③ 必答项在场 + 三件套
  const items = Array.isArray(rec?.requiredItems) ? rec.requiredItems : [];
  const present = items.filter((item) => item?.reading !== null && item?.reading !== undefined && JSON.stringify(item.reading) !== '{}' && JSON.stringify(item.reading) !== 'null');
  const page = rec?.confirmPage ?? {};
  const triple = page.figure !== null && page.figure !== undefined && page.data !== null && page.data !== undefined && typeof page.description === 'string' && page.description !== '';
  const noticePresent = typeof page?.irreversibleNotice?.text === 'string' && page.irreversibleNotice.text !== '';
  push('③ 必答项 V1–V8 逐条在场（8/8）＋ 图／数据／描述三件套 ＋ 不可逆提示', items.length === 8 && present.length === 8 && triple && noticePresent, `V 在场=${String(present.length)}/8;三件套=${String(triple)};提示=${String(noticePresent)}`);

  // ①b（task-114）四步 smoke：握手→对话→呈现→清单
  const steps2 = Array.isArray(rec?.smoke2?.steps) ? rec.smoke2.steps : [];
  const expected2 = ['handshake', 'turn', 'present', 'plugins'];
  const all200b = steps2.length === expected2.length && expected2.every((name, index) => steps2[index]?.step === name && steps2[index]?.status === 200);
  push('①b smoke：握手→对话→呈现→清单 四步全 200', rec?.smoke2?.allOk === true && all200b, `steps=${JSON.stringify(steps2)}`);

  // ③b（task-114）呈现面**不含任何写入口**
  const surface = rec?.presentSurface ?? {};
  const surfaceWrites = Array.isArray(surface.writes) ? surface.writes : ['<缺>'];
  const surfacePayload = JSON.stringify({ expression: surface.expression, labels: surface.labels, trace: surface.trace, installed: surface.installed });
  const surfaceHasWriteKey = /POST \/|\bwrite\b|mutate/iu.test(surfacePayload);
  push('③b 呈现面不含任何写入口（writes=0 ＋ 字段里无写动作字样）', surfaceWrites.length === 0 && !surfaceHasWriteKey && surface.status === 200, `writes=${JSON.stringify(surfaceWrites)};含写动作字样=${String(surfaceHasWriteKey)}`);

  // ①c（task-122）「她自己的东西」三步 smoke：日记／长期记忆／关系阶段（**全 GET**）
  const steps3 = Array.isArray(rec?.smoke3?.steps) ? rec.smoke3.steps : [];
  const expected3 = ['diary', 'memory', 'relation'];
  const all200c = steps3.length === expected3.length && expected3.every((name, index) => steps3[index]?.step === name && steps3[index]?.status === 200);
  push('①c smoke：日记→长期记忆→关系阶段 三步全 200', rec?.smoke3?.allOk === true && all200c, `steps=${JSON.stringify(steps3)}`);

  // ③c（task-122；**task-126 加硬**）三个呈现面**都必须显式 `editable===false`**（缺一即 FAIL）
  // ＋ 各自 `writes=[]` ＋ 关系阶段须如实"判不了"；**不再"有就查、没有就放过"**。
  const views = rec?.selfViews ?? {};
  const each = ['diary', 'memory', 'relation'].map((name) => {
    const one = views?.[name] ?? {};
    const writes = Array.isArray(one.writes) ? one.writes : ['<缺>'];
    // 扫描**去掉 `note` 字段**（那句话本身就要写「无编辑/删除入口」⇒ 直接扫会误报）；
    // 只认"动作类"痕迹：`POST /`、`mutate`、显式 `"action"`、或 `editable:true`。
    const view = { ...(one.view ?? {}) };
    delete view['note'];
    const hasWriteWord = /POST \/|\bmutate\b|"action"\s*:|"editable"\s*:\s*true/iu.test(JSON.stringify(view));
    /** **显式只读**：三面一视同仁，**`editable` 必须存在且为 `false`**（`undefined` ⇒ FAIL）。 */
    const editableExplicitFalse = one.view?.editable === false;
    return { name, ok: writes.length === 0 && !hasWriteWord && one.status === 200 && editableExplicitFalse, writes, hasWriteWord, editableExplicitFalse, editable: one.view?.editable };
  });
  const relationUndetermined = (views?.relation?.view ?? {})?.status === 'undetermined';
  push('③c 三个呈现面**都必须显式 editable===false** ＋ writes=[] ＋ 关系阶段如实"判不了"', each.every((item) => item.ok) && relationUndetermined, `逐面=${JSON.stringify(each.map((item) => ({ name: item.name, writes: item.writes, 动作类痕迹: item.hasWriteWord, editable: item.editable })))};关系阶段undetermined=${String(relationUndetermined)}`);

  return out;
}

const real = evaluate(record);

// ─────────── 负控制 ───────────
// NC1：删掉"不可逆提示" ⇒ 必须 FAIL
const nc1 = evaluate({
  ...record,
  confirmPage: { ...record.confirmPage, irreversibleNotice: { ...(record.confirmPage?.irreversibleNotice ?? {}), text: '' } },
  requiredItems: (record.requiredItems ?? []).map((item) => (item.id === 'V8' ? { ...item, reading: null } : item)),
});
const nc1Fails = nc1.some((r) => !r.ok);
// NC2：塞一个越权写入口 ⇒ 必须 FAIL
const nc2 = evaluate({ ...record, actions: { ...record.actions, writes: [...(record.actions?.writes ?? []), 'POST /admin/write'] } });
const nc2Fails = nc2.some((r) => !r.ok);
// NC3（task-114）：往**呈现面**塞一个写入口 ⇒ 必须 FAIL
const nc3 = evaluate({ ...record, presentSurface: { ...record.presentSurface, writes: ['POST /admin/write'] } });
const nc3Fails = nc3.some((r) => !r.ok);
// NC4（task-122）：给**日记面**塞一个 POST 写入口 ⇒ 必须 FAIL
const nc4 = evaluate({ ...record, selfViews: { ...record.selfViews, diary: { ...record.selfViews?.diary, writes: ['POST /admin/diary'] } } });
const nc4Fails = nc4.some((r) => !r.ok);
// NC5（task-122）：把"不可改"的**记忆面**塞进一个改动作 ⇒ 必须 FAIL
const nc5 = evaluate({ ...record, selfViews: { ...record.selfViews, memory: { ...record.selfViews?.memory, writes: [], view: { ...(record.selfViews?.memory?.view ?? {}), action: 'edit' } } } });
const nc5Fails = nc5.some((r) => !r.ok);
// NC6（task-126）：把 **relation 面的 `editable` 去掉** ⇒ 必须 FAIL（新判据"必须显式"的负控制）
const nc6 = evaluate({ ...record, selfViews: { ...record.selfViews, relation: { ...record.selfViews?.relation, view: (() => { const v = { ...(record.selfViews?.relation?.view ?? {}) }; delete v['editable']; return v; })() } } });
const nc6Fails = nc6.some((r) => !r.ok);

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-ui-shell] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过`);
console.log(
  `[check-ui-shell] 负控制：删掉不可逆提示 ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `塞越权写入口 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**往呈现面塞写入口** ⇒ ${nc3Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**日记面塞 POST** ⇒ ${nc4Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**记忆面塞改动作** ⇒ ${nc5Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**去掉 relation 的 editable** ⇒ ${nc6Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`,
);
console.log(`[check-ui-shell] 被检留档=${recordPath}`);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && nc1Fails && nc2Fails && nc3Fails && nc4Fails && nc5Fails && nc6Fails ? 0 : 1;
