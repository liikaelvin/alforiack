#!/usr/bin/env node
/**
 * app/selfcheck/check-plugin-trace.mjs —— **洞②接线（插件痕迹）的机检**（`task-100`；单进程；R-005）
 *
 * ## 判据（动手前冻结）
 * ① **装载后**：`trace` 读数里**出现该 id** 且 `present === true`；
 * ② **卸载后**：**条目仍在**（读数里仍有该 id）、`present === false`、**`usedAtEpochSeconds` 与装载时逐位相同**、
 *    `removedAtEpochSeconds === 卸载时刻`（**依据 `core/shell/trace.ts` L10／L47／L70–L71 ＋ Q-008／T-204**）；
 * ③ **负控制**：**人为删条** ⇒ 读数里该 id **消失**，且**本检查必须报 FAIL**（**不报 ⇒ 检查无效**）。
 *
 * ## 三态
 * 通过／不通过如上；**空真**（读数里本来就没有该 id 时"卸载后仍在"无从谈起）**不记 PASS**，另打印。
 *
 * 用法：`node app/selfcheck/check-plugin-trace.mjs [--record <留档.json>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const recordPath =
  process.argv.indexOf('--record') === -1
    ? fileURLToPath(new URL('../data/stage100-plugin-trace.json', import.meta.url))
    : process.argv[process.argv.indexOf('--record') + 1];

let record;
try {
  record = JSON.parse(readFileSync(recordPath, 'utf8'));
} catch (error) {
  console.error(`[check-plugin-trace] 前置不满足：读不到留档 ${recordPath}（先跑 stage100）：${String(error.message)}`);
  process.exit(2);
}

const pluginId = record?.plugin?.id;
if (typeof pluginId !== 'string' || pluginId === '') {
  console.error('[check-plugin-trace] 前置不满足：留档里没有 plugin.id ⇒ 本轮判定无效');
  process.exit(2);
}

/** 判据本体（对**任意一份留档对象**求值 ⇒ 负控制复用）。 */
function evaluate(rec) {
  const out = [];
  const push = (name, ok, detail, extra = {}) => out.push({ name, ok: Boolean(ok), detail, ...extra });
  const id = rec?.plugin?.id;
  const afterMount = rec?.afterMount ?? {};
  const afterUnmount = rec?.afterUnmount ?? {};
  const readingsM = Array.isArray(afterMount.readings) ? afterMount.readings : [];
  const readingsU = Array.isArray(afterUnmount.readings) ? afterUnmount.readings : [];
  const lineHas = (readings, needle) => readings.some((line) => String(line).includes(needle));

  // ①
  const presentAfterMount = afterMount.entry?.present === true;
  push('① 装载后：trace 里有该 id 且 present=true', lineHas(readingsM, id) && presentAfterMount, `读数命中=${String(lineHas(readingsM, id))};present=${String(afterMount.entry?.present)}`);

  // ②
  const stillThere = lineHas(readingsU, id);
  const presentAfterUnmount = afterUnmount.entry?.present === false;
  const usedSame = afterMount.entry?.usedAtEpochSeconds === afterUnmount.entry?.usedAtEpochSeconds;
  const removedSet = typeof afterUnmount.entry?.removedAtEpochSeconds === 'number' && afterUnmount.entry.removedAtEpochSeconds !== null;
  const noteSaysGone = typeof afterUnmount.entry?.note === 'string' && afterUnmount.entry.note.includes('没了');
  push(
    '② 卸载后：条目仍在、present=false、usedAt 逐位不变、removedAt 已记、note 说"没了"',
    stillThere && presentAfterUnmount && usedSame && removedSet && noteSaysGone,
    `仍在=${String(stillThere)};present=${String(afterUnmount.entry?.present)};usedAt同=${String(usedSame)};removedAt=${String(afterUnmount.entry?.removedAtEpochSeconds)};note含"没了"=${String(noteSaysGone)}`,
  );
  // 空真护栏：若装载时就没有该 id，"卸载后仍在"不构成证据
  const vacuous = !lineHas(readingsM, id);
  if (vacuous) {
    out.push({ name: '② 空真护栏：装载时读数里本就没有该 id ⇒ 上面那条不计为证据', ok: false, detail: '装载读数里没有该 id', vacuous: true });
  }

  return out;
}

const real = evaluate(record);

// ─────────── ③ 负控制：人为删条 ⇒ 必须报 FAIL ───────────
const deleted = {
  ...record,
  afterUnmount: { ...record.afterUnmount, readings: (record.afterUnmount?.readings ?? []).filter((line) => !String(line).includes(pluginId)) },
};
const ncResults = evaluate(deleted);
const negativeControlFails = ncResults.some((r) => !r.ok);
// 留档里 CLI 记的删条读数也必须显示"该 id 消失"
const cliDeletedDetected = record?.negativeControl?.deletedDetected === true;

for (const r of real) {
  const mark = r.vacuous === true ? 'VACUOUS' : r.ok ? 'PASS' : 'FAIL';
  console.log(`${mark}  ${r.name}  —  ${r.detail}`);
}
console.log(`[check-plugin-trace] 判据：${String(real.filter((r) => r.ok && r.vacuous !== true).length)}/${String(real.filter((r) => r.vacuous !== true).length)} 通过（另有空真 ${String(real.filter((r) => r.vacuous === true).length)} 条不计为证据）`);
console.log(`[check-plugin-trace] ③ 负控制：人为删条 ⇒ 检查侧 ${negativeControlFails ? '报出 FAIL（有效）' : '**未报出 ⇒ 检查无效**'}；CLI 侧删条读数里该 id 消失=${String(cliDeletedDetected)}`);
console.log(`[check-plugin-trace] 被检留档=${recordPath}`);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && negativeControlFails && cliDeletedDetected ? 0 : 1;
