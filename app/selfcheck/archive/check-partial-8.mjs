#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-8.mjs —— C 类「部分实现」第 8 条（`功能模块.md` §8.3 挂载点四值）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/plugin/mount-points.js`。
 * 资产：`功能模块.md` L263（§8.3 标题）／L265（「核心已有的时基是三个」）／L269–L272（表四行）／L274（不变式）；
 * 主表：`app/reports/design-code-pending-master.md` 行内锚 `L263~L274︱N｜§8.3 挂载点四值“跟着核心三个时基”`。
 * 判据（＝`_tmp/partial-8/criteria-frozen.md` J1–J9 的可执行形态）：P1–P8；负控制 NC1..NC8；NC9＝反空跑。
 */

const DIST = new URL('../../dist/', import.meta.url);
const ROOT = new URL('../../', import.meta.url);
const SRC = new URL('../../src/', import.meta.url);
const { readFileSync } = await import('node:fs');

let mod;
try {
  mod = await import(new URL('core/plugin/mount-points.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-8] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}
const { CORE_TIME_BASE_COUNT, MOUNT_POINTS, NO_STATE_ON_STEP_QUOTE, assertMountPoints, assertNoStatefulStepAnchor, mountPointByPoint, mountPointViolations } = mod;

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
const clone = (rows) => rows.map((r) => ({ ...r }));

const asset = readFileSync(new URL('../功能模块.md', ROOT), 'utf8').split(/\r?\n/);
const assetLine = (n) => (asset[n - 1] ?? '').trim();
const NAMES = ['on_step', 'on_turn', 'on_tick', 'on_event'];
const WHEN = ['**每一次模型调用之前**', '一个用户回合', '每小时', '某个具体事件发生时'];

// ── P1 四值名册 ───────────────────────────────────────────────
check('P1 恰 4 挂载点', MOUNT_POINTS.length === 4, `len=${MOUNT_POINTS.length}`);
check('P1 名称逐字同序', MOUNT_POINTS.map((r) => r.point).join('/') === NAMES.join('/'), MOUNT_POINTS.map((r) => r.point).join('/'));
check('P1 资产 L263 节标题逐字命中', assetLine(263) === '## 8.3 挂载点(它在哪些时机被叫)', assetLine(263));

// ── P2 引文整行全等 ＋ 资产行号 ───────────────────────────────
MOUNT_POINTS.forEach((row, i) => {
  const line = assetLine(269 + i);
  check(`P2 引文整行全等 L${String(269 + i)}`, row.quote === line && line.length > 0, `row=${row.quote}|asset=${line}`);
});
check('P2 资产行号互异有序', MOUNT_POINTS.map((r) => r.source).join(',') === 'L269,L270,L271,L272', MOUNT_POINTS.map((r) => r.source).join(','));

// ── P3 三个时基（逐字）＋ 主表行可检索 ────────────────────────
check('P3 L265 逐字含「核心已有的时基是三个」', assetLine(265).includes('**核心已有的时基是三个**'), assetLine(265).slice(0, 40));
check('P3 时基个数＝3', CORE_TIME_BASE_COUNT === 3, `count=${String(CORE_TIME_BASE_COUNT)}`);
const master = readFileSync(new URL('reports/design-code-pending-master.md', ROOT), 'utf8');
check('P3 主表行可检索', master.includes('L263~L274︱N｜§8.3 挂载点四值“跟着核心三个时基”'), 'master-hit');

// ── P4 时机列逐字 ＋ on_step「不推荐」 ───────────────────────
MOUNT_POINTS.forEach((row, i) => {
  check(`P4 时机逐字 ${NAMES[i]}`, row.when === WHEN[i] && assetLine(269 + i).includes(row.when), `${row.when}`);
});
check('P4 on_step 的 fit 含「不推荐」', MOUNT_POINTS[0].fit.includes('不推荐'), MOUNT_POINTS[0].fit);

// ── P5 行为：挂载点→行；表外抛／重复抛（NC6／NC7） ────────────
check('P5 四值各命中', NAMES.every((n) => mountPointByPoint(n).point === n), 'by-point');

// ── P6 L274 不变式 ───────────────────────────────────────────
check('P6 L274 引文整行全等', NO_STATE_ON_STEP_QUOTE === assetLine(274) && assetLine(274).length > 0, `${NO_STATE_ON_STEP_QUOTE}`);
check('P6 空表不抛', throws(() => assertNoStatefulStepAnchor([])) === null, 'empty-ok');
check('P6 on_step 无状态更新不抛', throws(() => assertNoStatefulStepAnchor([{ point: 'on_step', stateful: false }, { point: 'on_turn', stateful: true }])) === null, 'nonstateful-ok');

// ── P7 真表过校验 ────────────────────────────────────────────
check('P7 真表违例 0 条', mountPointViolations(MOUNT_POINTS).length === 0, JSON.stringify(mountPointViolations(MOUNT_POINTS)));
check('P7 assert 对真表不抛', throws(() => assertMountPoints()) === null, 'no-throw');

// ── P8 写入口仍恰 5 条（本单不改它，只核读数） ────────────────
const uiApi = readFileSync(new URL('adapters/ui-api.ts', SRC), 'utf8');
const writeActions = /^export const WRITE_ACTIONS.*?=\s*\[([^\n]*)\]/m.exec(uiApi);
const writeCount = writeActions === null ? -1 : (writeActions[1].match(/'POST /g) ?? []).length;
check('P8 写入口仍恰 5 条', writeCount === 5, `写入口=${String(writeCount)}`);

// ── P9（清单外追加）桶面可达：插件桶导出 7 个值符号（第 8 个是类型） ──
const barrel = await import(new URL('core/plugin/index.js', DIST).href);
const exported = ['CORE_TIME_BASE_COUNT', 'MOUNT_POINTS', 'NO_STATE_ON_STEP_QUOTE', 'assertMountPoints', 'assertNoStatefulStepAnchor', 'mountPointByPoint', 'mountPointViolations'].filter((k) => barrel[k] !== undefined);
check('P9 插件桶导出 7 值（8 符号含 1 类型）', exported.length === 7, exported.join(','));

// ── 负控制（必须真抛错，且点中该条） ─────────────────────────
const nc1 = throws(() => assertMountPoints(clone(MOUNT_POINTS).slice(0, 3)));
check('NC1 砍成三项必须抛且点「恰 4 项」', nc1 !== null && nc1.includes('恰 4 项'), `msg=${nc1}`);
const nc2 = throws(() => { const rows = clone(MOUNT_POINTS); [rows[1], rows[2]] = [rows[2], rows[1]]; assertMountPoints(rows); });
check('NC2 次序对调必须抛且点「名称或次序」', nc2 !== null && nc2.includes('名称或次序'), `msg=${nc2}`);
const nc3 = throws(() => { const rows = clone(MOUNT_POINTS); rows[0].quote = `${assetLine(269)}；${assetLine(270)}`; assertMountPoints(rows); });
check('NC3 引文拼接（非整行）必须抛且点「引文跨行」', nc3 !== null && nc3.includes('引文跨行'), `msg=${nc3}`);
const nc4 = throws(() => { const rows = clone(MOUNT_POINTS); rows[2].source = 'L999'; assertMountPoints(rows); });
check('NC4 缺资产行号必须抛且点「trace 断开」', nc4 !== null && nc4.includes('trace 断开'), `msg=${nc4}`);
const nc5 = throws(() => { const rows = clone(MOUNT_POINTS); rows[0].fit = '—— 步上的东西不许是带状态的更新'; assertMountPoints(rows); });
check('NC5 on_step 去掉「不推荐」必须抛且点「必须含「不推荐」」', nc5 !== null && nc5.includes('必须含「不推荐」'), `msg=${nc5}`);
const nc6 = throws(() => mountPointByPoint('on_round'));
check('NC6 表外挂载点必须抛且点「没有挂载点」', nc6 !== null && nc6.includes('没有挂载点'), `msg=${nc6}`);
const nc7 = throws(() => mountPointByPoint('on_turn', [...clone(MOUNT_POINTS), clone(MOUNT_POINTS)[1]]));
check('NC7 重复登记必须抛且点「重复登记」', nc7 !== null && nc7.includes('重复登记'), `msg=${nc7}`);
const nc8 = throws(() => assertNoStatefulStepAnchor([{ point: 'on_step', stateful: true }]));
check('NC8 带状态更新挂 on_step 必须抛且点「不得锚定在 on_step」', nc8 !== null && nc8.includes('不得锚定在 on_step'), `msg=${nc8}`);

// ── NC9 负控制的负控制：合法样本必须零违例（防「一律报错」假阳性） ──
check('NC9 合法样本违例必须为 0（反空跑）', mountPointViolations(clone(MOUNT_POINTS)).length === 0, 'violations=0');

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} —— ${r.detail}`);
const messages = [nc1, nc2, nc3, nc4, nc5, nc6, nc7, nc8];
console.log(`[check-partial-8] 负控制报错文本种类=${String(new Set(messages).size)}/8`);
console.log(`[check-partial-8] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
