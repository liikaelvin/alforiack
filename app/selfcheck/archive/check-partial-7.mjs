#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-7.mjs —— C 类「部分实现」第 7 条（`世界系统.md` §6.3 时间感知三层）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/world/time-perception-layers.js`。
 * 资产：`世界系统.md` L540（§6.3）／L544–L546（三行表）／L552（时基写清:心跳节律在步上）；
 * 主表：`app/reports/design-code-pending-master.md`（行号仅作注释：当前约 L76；区间会漂移，
 * 故 P3 只认内容锚＝唯一子串 `§6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）｜src/`）。
 *
 * 判据（＝`_tmp/partial-7/criteria-frozen.md` J1–J9 的可执行形态）：
 * **P1** 恰 3 层＋层名逐字同序／**P2** 每行 `quote` 与资产 L544／L545／L546 **整行全等**、
 * `source` 互异有序／**P3** 主表行可检索／**P4** 触发时机→层（真行为）／**P5** 步锚唯一＝心跳节律、
 * L552 引文整行全等／**P6** 写入口仍恰 5 条／**P7** 真表过校验。
 * 负控制 NC1..NC8（坏样本必须**真抛错**且点中该条；文本各异）；NC9＝反空跑（合法样本违例 0）。
 * **本单补（`p7-residual` R1）**：P9＝真值件 `core/world/time-perception-truth.js` 与资产 L544–L546／L552 **整行全等**；
 * NC10＝**整表同步漂移**（名册三层引文一起改、资产未动）必须红（改前的自参照写法此处为 0 违例，故此条即该缺陷的负控制）；
 * NC11＝表列（触发时机）漂移必须红。
 */

const DIST = new URL('../../dist/', import.meta.url);
const ROOT = new URL('../../', import.meta.url);
const SRC = new URL('../../src/', import.meta.url);

const { readFileSync } = await import('node:fs');

let mod;
try {
  mod = await import(new URL('core/world/time-perception-layers.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-7] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}
const { STEP_ANCHORED_LAYER, STEP_ANCHOR_QUOTE, TIME_PERCEPTION_LAYERS, TIME_PERCEPTION_LAYER_COUNT, assertTimePerceptionLayers, layerByTrigger, timePerceptionViolations } = mod;
const truth = await import(new URL('core/world/time-perception-truth.js', DIST).href);
const { TIME_PERCEPTION_ASSET_ROWS, TIME_PERCEPTION_ASSET_SECTION, TIME_PERCEPTION_ASSET_STEP_LAYER, TIME_PERCEPTION_ASSET_STEP_QUOTE } = truth;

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

const asset = readFileSync(new URL('../世界系统.md', ROOT), 'utf8').split(/\r?\n/);
const assetLine = (n) => (asset[n - 1] ?? '').trim();
const NAMES = ['休眠感知', '心跳节律', '生命周期锚定'];
const SOURCES = ['L544', 'L545', 'L546'];

// ── P1 三层名册 ───────────────────────────────────────────────
check('P1 恰 3 层', TIME_PERCEPTION_LAYERS.length === 3 && TIME_PERCEPTION_LAYER_COUNT === 3, `len=${TIME_PERCEPTION_LAYERS.length} count=${TIME_PERCEPTION_LAYER_COUNT}`);
check('P1 层名逐字同序', TIME_PERCEPTION_LAYERS.map((r) => r.layer).join('／') === NAMES.join('／'), TIME_PERCEPTION_LAYERS.map((r) => r.layer).join('／'));
check('P1 资产 L540 逐字命中', assetLine(540) === '## 6.3 时间感知三层', assetLine(540));

// ── P2 引文整行全等 ＋ 资产行号 ───────────────────────────────
TIME_PERCEPTION_LAYERS.forEach((row, i) => {
  const line = assetLine(544 + i);
  check(`P2 引文整行全等 L${String(544 + i)}`, row.quote === line && line.length > 0, `row=${row.quote}|asset=${line}`);
});
check('P2 资产行号互异有序', TIME_PERCEPTION_LAYERS.map((r) => r.source).join(',') === SOURCES.join(','), TIME_PERCEPTION_LAYERS.map((r) => r.source).join(','));

// ── P3 主表行可检索（内容锚：唯一子串；主表行号仅作注释，不参与判据） ──
const master = readFileSync(new URL('reports/design-code-pending-master.md', ROOT), 'utf8');
const P3_ANCHOR = '§6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）｜src/';
const p3Hits = master.split(P3_ANCHOR).length - 1;
const p3Line = master.split(/\r?\n/).find((l) => l.includes(P3_ANCHOR)) ?? '';
const p3Row = p3Hits === 1 && p3Line.includes('︱N｜§6.3 时间感知三层');
check('P3 主表行可检索', p3Row, `master-hit anchor-hits=${String(p3Hits)}`);

// ── P4 触发时机 → 层（真行为） ────────────────────────────────
check('P4 会话开始时→休眠感知', layerByTrigger('会话开始时').layer === '休眠感知', layerByTrigger('会话开始时').layer);
check('P4 每次模型调用前(步)→心跳节律', layerByTrigger('每次模型调用前(步)').layer === '心跳节律', layerByTrigger('每次模型调用前(步)').layer);
check('P4 会话切换时→生命周期锚定', layerByTrigger('会话切换时').layer === '生命周期锚定', layerByTrigger('会话切换时').layer);

// ── P5 步锚唯一 ──────────────────────────────────────────────
const stepRows = TIME_PERCEPTION_LAYERS.filter((r) => r.quote.includes('步'));
check('P5 步锚恰一层＝心跳节律', stepRows.length === 1 && stepRows[0].layer === STEP_ANCHORED_LAYER && STEP_ANCHORED_LAYER === '心跳节律', stepRows.map((r) => r.layer).join(','));
check('P5 L552 引文整行全等', STEP_ANCHOR_QUOTE === assetLine(552) && assetLine(552).length > 0, `${STEP_ANCHOR_QUOTE}|${assetLine(552)}`);
check('P5 另两层引文不含「步」', TIME_PERCEPTION_LAYERS.filter((r) => r.layer !== STEP_ANCHORED_LAYER).every((r) => !r.quote.includes('步')), 'no-step');

// ── P6 写入口仍恰 5 条（本单不改它，只核读数） ────────────────
const uiApi = readFileSync(new URL('adapters/ui-api.ts', SRC), 'utf8');
const writeActions = /^export const WRITE_ACTIONS.*?=\s*\[([^\n]*)\]/m.exec(uiApi);
const writeCount = writeActions === null ? -1 : (writeActions[1].match(/'POST /g) ?? []).length;
check('P6 写入口仍恰 5 条', writeCount === 5, `写入口=${String(writeCount)}`);

// ── P7 真表过校验 ────────────────────────────────────────────
check('P7 真表违例 0 条', timePerceptionViolations(TIME_PERCEPTION_LAYERS).length === 0, JSON.stringify(timePerceptionViolations(TIME_PERCEPTION_LAYERS)));
check('P7 assert 对真表不抛', throws(() => assertTimePerceptionLayers()) === null, 'no-throw');

// ── P8（清单外追加）桶面可达：世界桶导出 8 个符号 ──────────────
const barrel = await import(new URL('core/world/index.js', DIST).href);
const exported = ['STEP_ANCHORED_LAYER', 'STEP_ANCHOR_QUOTE', 'TIME_PERCEPTION_LAYERS', 'TIME_PERCEPTION_LAYER_COUNT', 'assertTimePerceptionLayers', 'layerByTrigger', 'timePerceptionViolations'].filter((k) => barrel[k] !== undefined);
check('P8 世界桶导出 7 值（8 符号含 1 类型）', exported.length === 7, exported.join(','));

// ── P9 真值件与资产整行全等（期望值不在被测名册里；本处直接读资产原文比） ──
check('P9 真值件恰 3 行', TIME_PERCEPTION_ASSET_ROWS.length === 3, `len=${TIME_PERCEPTION_ASSET_ROWS.length}`);
check('P9 真值件 L540 逐字命中', TIME_PERCEPTION_ASSET_SECTION === assetLine(540), TIME_PERCEPTION_ASSET_SECTION);
TIME_PERCEPTION_ASSET_ROWS.forEach((row, i) => {
  check(`P9 真值整行全等 L${String(544 + i)}`, row.quote === assetLine(544 + i) && row.source === `L${String(544 + i)}`, `${row.source}|${row.quote}`);
});
check('P9 真值步锚整行全等 L552', TIME_PERCEPTION_ASSET_STEP_QUOTE === assetLine(552) && TIME_PERCEPTION_ASSET_STEP_LAYER === '心跳节律', TIME_PERCEPTION_ASSET_STEP_LAYER);

// ── 负控制（必须真抛错，且点中该条） ─────────────────────────
const nc1 = throws(() => assertTimePerceptionLayers(clone(TIME_PERCEPTION_LAYERS).slice(0, 2)));
check('NC1 砍成两层必须抛且点「恰 3 层」', nc1 !== null && nc1.includes('恰 3 层'), `msg=${nc1}`);
const nc2 = throws(() => { const rows = clone(TIME_PERCEPTION_LAYERS); [rows[0], rows[1]] = [rows[1], rows[0]]; assertTimePerceptionLayers(rows); });
check('NC2 层序对调必须抛且点「层名或次序」', nc2 !== null && nc2.includes('层名或次序'), `msg=${nc2}`);
const nc3 = throws(() => { const rows = clone(TIME_PERCEPTION_LAYERS); rows[1].quote = `${assetLine(544)}；${assetLine(545)}`; assertTimePerceptionLayers(rows); });
check('NC3 引文拼接（非整行）必须抛且点「引文跨行」', nc3 !== null && nc3.includes('引文跨行'), `msg=${nc3}`);
const nc4 = throws(() => { const rows = clone(TIME_PERCEPTION_LAYERS); rows[2].source = 'L999'; assertTimePerceptionLayers(rows); });
check('NC4 缺资产行号必须抛且点「trace 断开」', nc4 !== null && nc4.includes('trace 断开'), `msg=${nc4}`);
const nc5 = throws(() => { const rows = clone(TIME_PERCEPTION_LAYERS); rows[0].quote = '| **休眠感知** | 会话开始时(步) | 上次休眠时间 + 休眠时长 |'; assertTimePerceptionLayers(rows); });
check('NC5 两层挂「步」必须抛且点「应恰 1 层」', nc5 !== null && nc5.includes('应恰 1 层'), `msg=${nc5}`);
const nc6 = throws(() => layerByTrigger('每轮结束'));
check('NC6 表外触发必须抛且点「没有触发时机」', nc6 !== null && nc6.includes('没有触发时机'), `msg=${nc6}`);
const nc7 = throws(() => { const rows = clone(TIME_PERCEPTION_LAYERS); rows[1].trigger = '会话开始时'; layerByTrigger('会话开始时', rows); });
check('NC7 重复触发必须抛且点「重复登记」', nc7 !== null && nc7.includes('重复登记'), `msg=${nc7}`);
const nc8 = throws(() => { const rows = clone(TIME_PERCEPTION_LAYERS); rows[0].quote = '| **休眠感知** | 会话开始时(步) | 上次休眠时间 + 休眠时长 |'; rows[1].quote = '| **心跳节律** | 每次模型调用前 | 当前时间 |'; assertTimePerceptionLayers(rows); });
check('NC8 步锚错层必须抛且点「应是」', nc8 !== null && nc8.includes('应是'), `msg=${nc8}`);

// ── NC9 负控制的负控制：合法样本必须零违例（防「一律报错」假阳性） ──
check('NC9 合法样本违例必须为 0（反空跑）', timePerceptionViolations(clone(TIME_PERCEPTION_LAYERS)).length === 0, 'violations=0');

// ── NC10 整表同步漂移必须红（改前自参照写法此处 0 违例 ⇒ 本缺陷的负控制） ──
const nc10rows = clone(TIME_PERCEPTION_LAYERS).map((row) => ({ ...row, quote: `| **${row.layer}** | ${row.trigger} | ${row.injects} + 漂移 |` }));
const nc10 = timePerceptionViolations(nc10rows);
check('NC10 整表同步漂移必须报违例且点「整行不全等」', nc10.length > 0 && nc10.some((m) => m.includes('整行不全等')), `违章=${String(nc10.length)}`);
// ── NC11 表列（触发时机）漂移必须红 ──
const nc11rows = clone(TIME_PERCEPTION_LAYERS);
nc11rows[0].trigger = '会话开始前';
const nc11 = timePerceptionViolations(nc11rows);
check('NC11 触发时机漂移必须报违例且点「表列不符」', nc11.length > 0 && nc11.some((m) => m.includes('表列不符')), `msg=${nc11.join('；')}`);

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} —— ${r.detail}`);
const messages = [nc1, nc2, nc3, nc4, nc5, nc6, nc7, nc8, nc10.join('；'), nc11.join('；')];
console.log(`[check-partial-7] 负控制报错文本种类=${String(new Set(messages).size)}/10`);
console.log(`[check-partial-7] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
