#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-1.mjs —— C 类「部分实现」第 1 条（用途三选）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/numeric/eight-steps.js`（源 `app/src/core/numeric/eight-steps.ts`）。
 *
 * ## 判据（逐条对齐 `app/reports/impl-partial-1.md`）
 * - **U1** 合法用途恰两行（内部计算／验证）；`显示`／`注入` 各自具名不合法（L60／L62）。
 * - **U2** 第 6 步派生量**每一条都有用途登记**；有用途的必须合法，无用途的必须显式标 `未取值`。
 * ## 负控制（NC1..NC3；坏样本**必须真抛错**，不抛 ⇒ 本文件判 FAIL）
 */

import { fileURLToPath } from 'node:url';

const DIST = new URL('../../dist/', import.meta.url);
const SRC = fileURLToPath(new URL('../../src/', import.meta.url));

let mod;
try {
  mod = await import(new URL('core/numeric/eight-steps.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-1] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const { USAGE_KINDS, RETIRED_USAGES, DERIVED_USAGE, EIGHT_STEPS, usageViolation, assertUsageGrading } = mod;
const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return String(error?.message ?? error);
  }
};

// ─────────── U1 · 三选口径 ───────────
const kinds = (USAGE_KINDS ?? []).map((row) => row.kind);
check('U1 合法用途＝内部计算／验证（恰两条）', kinds.length === 2 && kinds[0] === '内部计算' && kinds[1] === '验证', JSON.stringify(kinds));
const retired = (RETIRED_USAGES ?? []).map((row) => row.kind);
check('U1 已删/不在其中＝显示／注入', retired.length === 2 && retired.includes('显示') && retired.includes('注入'), JSON.stringify(retired));
check('U1 合法用途无空引文', (USAGE_KINDS ?? []).every((row) => typeof row.quote === 'string' && row.quote.length > 0 && typeof row.source === 'string'));

// ─────────── U2 · 第 6 步派生量逐条登记 ───────────
const step6 = EIGHT_STEPS.find((step) => step.id === 6);
const graded = new Map((DERIVED_USAGE ?? []).map((spec) => [spec.id, spec]));
const missing = (step6?.outputs ?? []).filter((id) => !graded.has(id));
check('U2 第 6 步每个产出都有用途登记', step6 !== undefined && missing.length === 0, `第 6 步产出=${JSON.stringify(step6?.outputs ?? [])}；缺登记=${JSON.stringify(missing)}`);
check('U2 登记的用途全合法或显式未取值', (DERIVED_USAGE ?? []).every((spec) => (spec.usage === null ? spec.note.startsWith('未取值') : usageViolation(spec.id, spec.usage) === null)), JSON.stringify((DERIVED_USAGE ?? []).map((spec) => `${spec.id}:${String(spec.usage)}`)));
check('U2 阶段判定的用途＝验证（L58 点名）', graded.get('stage')?.usage === '验证', String(graded.get('stage')?.usage));
const selfOk = throws(() => assertUsageGrading(DERIVED_USAGE));
check('U2 真表过校验（不抛）', selfOk === null, String(selfOk));

// ─────────── 负控制：坏样本必须真抛错，且报错落到自己的判据上 ───────────
const nc1 = throws(() => assertUsageGrading([{ id: 'x', usage: '显示', note: 'n', source: 's' }]));
check('NC1 用途「显示」必须报错且点明已删', nc1 !== null && nc1.includes('本轮删除'), String(nc1));
const nc2 = throws(() => assertUsageGrading([{ id: 'y', usage: '注入', note: 'n', source: 's' }]));
check('NC2 用途「注入」必须报错且点明不在其中', nc2 !== null && nc2.includes('注入不在其中'), String(nc2));
const nc3 = throws(() => assertUsageGrading([{ id: 'z', usage: null, note: '留空', source: 's' }]));
check('NC3 无用途又未标未取值必须报错', nc3 !== null && nc3.includes('未取值'), String(nc3));
const nc4 = usageViolation('w', '内部计算');
check('NC4 合法用途不得误报（负控制的负控制）', nc4 === null, String(nc4));

for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'} ${row.name}${row.detail === undefined ? '' : ` ⇒ ${row.detail}`}`);
const failed = results.filter((row) => !row.ok);
console.log(`\n[check-partial-1] ${results.length - failed.length}/${results.length} 通过${failed.length === 0 ? '' : `；FAIL=${failed.map((row) => row.name).join('｜')}`}`);
process.exit(failed.length === 0 ? 0 : 1);
