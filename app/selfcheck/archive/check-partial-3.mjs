#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-3.mjs —— C 类「部分实现」第 3 条（`变量关系表` L67 六基础值＝I）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/base-value-roster.js`（源 `app/src/core/base-value-roster.ts`），
 * 交叉件＝`app/dist/core/id-authority.js`（六维 id 同源）与 `app/dist/core/table-invariants.js`（检查四）。
 *
 * ## 判据（逐条对齐 `app/reports/impl-partial-3.md`）
 * - **B1** 名册恰六条；id 集合＝`AUTHORITATIVE_IDS` 的感情六维（不是情绪维、不是自造 id）。
 * - **B2** 四列逐格：类＝I／产生＝初始化／依赖＝无／被读＝回归项；行行带 L6x 行号 ⇒ 可锚回主表。
 * - **B3** 真表过校验：`baseValueViolations` 返 `[]`、`assert` 不抛、`initializedWriteViolations` 返 `[]`。
 * ## 负控制（NC1..NC5 坏样本必须真抛错／真报违例；NC6＝负控制的负控制）
 */
import { fileURLToPath } from 'node:url';

const DIST = new URL('../../dist/', import.meta.url);
const SRC = fileURLToPath(new URL('../../src/', import.meta.url));

let mod;
let idsMod;
let tableMod;
try {
  mod = await import(new URL('core/base-value-roster.js', DIST).href);
  idsMod = await import(new URL('core/id-authority.js', DIST).href);
  tableMod = await import(new URL('core/table-invariants.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-3] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const {
  INITIALIZED_BASE_VALUES,
  BASE_VALUE_COUNT,
  BASE_VALUE_CLASS,
  BASE_VALUE_READER,
  baseValueViolations,
  assertInitializedBaseValues,
  initializedWriteViolations,
} = mod;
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
const rows = Array.isArray(INITIALIZED_BASE_VALUES) ? [...INITIALIZED_BASE_VALUES] : [];
const row = (patch) => ({ ...rows[0], ...patch });

// ─────────── B1 · 名册与同源 id ───────────
const AFF_IDS = (idsMod?.AUTHORITATIVE_IDS ?? []).filter((spec) => spec.id.startsWith('aff_')).map((spec) => spec.id);
const rosterIds = rows.map((spec) => spec.id);
check('B1 名册恰六条（L67 首列「六基础值」）', rows.length === 6 && BASE_VALUE_COUNT === 6, `条数=${String(rows.length)}；常数=${String(BASE_VALUE_COUNT)}`);
check('B1 id 集合＝权威感情六维', AFF_IDS.length === 6 && [...rosterIds].sort().join() === [...AFF_IDS].sort().join(), `名册=${JSON.stringify(rosterIds)}；权威=${JSON.stringify(AFF_IDS)}`);
check('B1 无情绪维混入、无重复', rosterIds.every((id) => id.startsWith('aff_')) && new Set(rosterIds).size === rosterIds.length, JSON.stringify(rosterIds));

// ─────────── B2 · 四列逐格 ───────────
check('B2 类＝I（L67 第 2 列）', BASE_VALUE_CLASS === 'I' && rows.every((spec) => spec.cls === 'I'), JSON.stringify(rows.map((spec) => spec.cls)));
check('B2 产生＝初始化（第 3 列）', rows.every((spec) => spec.producedBy === '初始化'), JSON.stringify(rows.map((spec) => spec.producedBy)));
check('B2 依赖＝无（第 4 列）', rows.every((spec) => Array.isArray(spec.dependsOn) && spec.dependsOn.length === 0), JSON.stringify(rows.map((spec) => spec.dependsOn)));
check('B2 被读＝回归项（第 5 列）', BASE_VALUE_READER === '回归项' && rows.every((spec) => spec.readBy.length === 1 && spec.readBy[0] === '回归项'), JSON.stringify(rows.map((spec) => spec.readBy)));
check('B2 行行带资产行号（可锚回主表）', rows.every((spec) => typeof spec.source === 'string' && spec.source.includes('L6')), JSON.stringify(rows.map((spec) => spec.source)));

// ─────────── B3 · 真表过校验 ───────────
const trueTable = baseValueViolations(rows);
check('B3 真表 baseValueViolations 返空', Array.isArray(trueTable) && trueTable.length === 0, JSON.stringify(trueTable));
check('B3 真表 assert 不抛', throws(() => assertInitializedBaseValues(rows)) === null);
check('B3 真表过既有检查四（无运行时写入）', initializedWriteViolations(rows).length === 0, String(initializedWriteViolations(rows).length));
void SRC;

// ─────────── 负控制：坏样本必须真抛错，且报错落到自己的判据上 ───────────
const nc1 = throws(() => assertInitializedBaseValues([row({ cls: 'D' }), ...rows.slice(1)]));
check('NC1 类写成 D 必须报错且点「类≠I」', nc1 !== null && nc1.includes('类≠I') && nc1.includes('L67'), String(nc1));
const nc2 = rows.map((spec) => (spec.id === 'aff_trust' ? { ...spec, producedBy: '运行时' } : spec));
const nc2msg = throws(() => assertInitializedBaseValues(nc2));
const nc2table = initializedWriteViolations(nc2);
check('NC2 运行时写 I 类必须报错且点「产生≠初始化」', nc2msg !== null && nc2msg.includes('产生≠初始化'), String(nc2msg));
check('NC2 同一坏样本被既有检查四抓住', nc2table.length === 1 && nc2table[0].check === '四' && nc2table[0].why.includes('I 类量被运行时写入'), JSON.stringify(nc2table.map((spec) => spec.why)));
const nc3 = throws(() => assertInitializedBaseValues(rows.slice(0, 5)));
check('NC3 少一条必须报错且点「恰 6 条」', nc3 !== null && nc3.includes('恰 6 条'), String(nc3));
const nc4 = throws(() => assertInitializedBaseValues([row({ dependsOn: ['emo_joy'] }), ...rows.slice(1)]));
check('NC4 依赖非空必须报错且点「依赖≠无」', nc4 !== null && nc4.includes('依赖≠无'), String(nc4));
const nc5 = throws(() => assertInitializedBaseValues([row({ source: '' }), ...rows.slice(1)]));
check('NC5 无资产行号必须报错且点「trace 断开」', nc5 !== null && nc5.includes('trace 断开'), String(nc5));
check('NC6 合法六行不得误报（负控制的负控制）', baseValueViolations(rows).length === 0 && throws(() => assertInitializedBaseValues(rows)) === null);

for (const entry of results) console.log(`${entry.ok ? 'PASS' : 'FAIL'} ${entry.name}${entry.detail === undefined ? '' : ` ⇒ ${entry.detail}`}`);
const failed = results.filter((entry) => !entry.ok);
console.log(`\n[check-partial-3] ${results.length - failed.length}/${results.length} 通过${failed.length === 0 ? '' : `；FAIL=${failed.map((entry) => entry.name).join('｜')}`}`);
process.exit(failed.length === 0 ? 0 : 1);
