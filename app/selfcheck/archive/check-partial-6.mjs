#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-6.mjs —— C 类「部分实现」第 6 条（`世界系统.md` §八 更新顺序五步）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/world/update-order.js`（源 `app/src/core/world/update-order.ts`）。
 * 判据（对 `verify-partial-6.md` 的 3 处缺陷逐条）：**P2b** 引文须**逐字连续**取自其 source 行（修 D1）／
 * **P2c** 读／写面每项名字须在其自带行号行内逐字出现、Step 3 读面不代填（修 D2）／
 * **P5b** 空白名单＝什么都没注意到（`[]`），未给才抛（修 D3）；另保留 P1/P3/P4/P5/P6/P7 旧判据。
 * 负控制 NC1..NC9 ＋ NC-D1／NC-D2／NC-D3（坏样本必须真红且点到该条），NC10＝反空跑。
 */

const DIST = new URL('../../dist/', import.meta.url);
const SRC = new URL('../../src/', import.meta.url);
const ROOT = new URL('../../', import.meta.url);

const { readFileSync } = await import('node:fs');

let mod;
try {
  mod = await import(new URL('core/world/update-order.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-6] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}
const { STEP2_READS, STEP3_OUTPUTS, STEP3_WRITEBACK, UPDATE_ORDER, UPDATE_STEP_COUNT, WORLD_LAYER, assertUpdateOrder, freshEvents, noticedEvents, updateOrderViolations } = mod;

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (fn) => {
  try { fn(); return null; } catch (error) { return String(error?.message ?? error); }
};
const clone = (rows) => rows.map((r) => ({ ...r, reads: r.reads.map((a) => ({ ...a })), writes: r.writes.map((a) => ({ ...a })), source: [...r.source] }));
const OWNERS = ['感知层', '感知层', '感知层', '人格系统', '模型'];

const assetLines = readFileSync(new URL('../世界系统.md', ROOT), 'utf8').split(/\r?\n/);
const lineText = (ln) => (typeof ln === 'string' && /^L\d+$/.test(ln) ? assetLines[Number(ln.slice(1)) - 1] ?? null : null);
/** D1 判据：每步 quote 必须是其 source 列出的某一行资产的**连续子串**（跨行拼接 ⇒ 该行不含 ⇒ 命中）。 */
const quoteMisses = (rows) => rows.flatMap((s) => {
  const hit = s.source.some((ln) => { const t = lineText(ln); return t !== null && t.includes(s.quote); });
  return hit && s.quote.length > 0 ? [] : [`Step ${s.step} quote 非逐字连续@${s.source.join('／')}`];
});
/** D2 判据：每项 Anchor 的行号必须在本步 source 内，且该行文本**逐字含**其名字（出处为凭）。 */
const anchorMisses = (rows) => rows.flatMap((s) => [...s.reads, ...s.writes].flatMap((a) => {
  const t = lineText(a.source);
  const ok = a.name.length > 0 && s.source.includes(a.source) && t !== null && t.includes(a.name);
  return ok ? [] : [`Step ${s.step}「${a.name}」@${a.source}`];
}));

// ── P1 五步名册 ───────────────────────────────────────────────
check('P1 恰 5 步', UPDATE_ORDER.length === 5 && UPDATE_STEP_COUNT === 5, `len=${UPDATE_ORDER.length} count=${UPDATE_STEP_COUNT}`);
check('P1 次序 1..5 逐位', UPDATE_ORDER.every((s, i) => s.step === i + 1), UPDATE_ORDER.map((s) => s.step).join(','));
check('P1 归属逐位＝感知×3／人格系统／模型', UPDATE_ORDER.every((s, i) => s.owner === OWNERS[i]), UPDATE_ORDER.map((s) => s.owner).join(','));

// ── P2 可锚回：行号／引文逐字连续／读写面出处 ─────────────────
check('P2a 每步有资产行号且落在 L631–L654', UPDATE_ORDER.every((s) => s.source.length > 0 && s.source.every((ln) => /^L\d+$/.test(ln) && Number(ln.slice(1)) >= 631 && Number(ln.slice(1)) <= 654)), UPDATE_ORDER.map((s) => s.source.join('／')).join(','));
check('P2b 引文逐字连续取自 source 行（D1）', quoteMisses(UPDATE_ORDER).length === 0, quoteMisses(UPDATE_ORDER).join('；') || 'ok');
check('P2c 读写面名字在其自带行号行内逐字出现（D2）', anchorMisses(UPDATE_ORDER).length === 0, anchorMisses(UPDATE_ORDER).join('；') || 'ok');
check('P2c Step 3 读面不代填（L651–L652 未载）', UPDATE_ORDER[2].reads.length === 0, `reads=${JSON.stringify(UPDATE_ORDER[2].reads)}`);

// ── P3 Step 2／Step 3 ────────────────────────────────────────
const s2 = UPDATE_ORDER.find((s) => s.step === 2);
const s3 = UPDATE_ORDER.find((s) => s.step === 3);
check('P3 Step 2 读面恰两项＝感情四维@L649／cache_attention@L650', s2.reads.length === 2 && STEP2_READS.every((r) => s2.reads.some((x) => x.name === r.name && x.source === r.source)), s2.reads.map((a) => `${a.name}@${a.source}`).join(','));
check('P3 Step 3 引文含四产出', STEP3_OUTPUTS.every((o) => s3.quote.includes(o)), s3.quote);
check('P3 Step 3 写回项＝cache_world_cursor@L652', s3.writes.length === 1 && s3.writes[0].name === STEP3_WRITEBACK.name && s3.writes[0].source === STEP3_WRITEBACK.source, JSON.stringify(s3.writes));
check('P3 Step 4/5 writes 未代填', UPDATE_ORDER.filter((s) => s.step >= 4).every((s) => s.writes.length === 0), 'writes=[]');

// ── P4 真表过校验 ─────────────────────────────────────────────
check('P4 真表违例 0 条', updateOrderViolations(UPDATE_ORDER).length === 0, JSON.stringify(updateOrderViolations(UPDATE_ORDER)));
check('P4 assert 对真表不抛', throws(() => assertUpdateOrder()) === null, 'no-throw');

// ── P5 Step 1 两段过滤（真行为） ──────────────────────────────
const EVENTS = [{ seq: 1, kind: 'a' }, { seq: 5, kind: 'b' }, { seq: 9, kind: 'c' }];
const fresh = freshEvents(EVENTS, 4);
check('P5 新的＝序号 > 游标', fresh.length === 2 && fresh[0].seq === 5 && fresh[1].seq === 9, fresh.map((e) => e.seq).join(','));
const noticed = noticedEvents(EVENTS, ['a', 'c']);
check('P5 注意到的＝按白名单过滤', noticed.length === 2 && noticed[0].kind === 'a' && noticed[1].kind === 'c', noticed.map((e) => e.kind).join(','));
check('P5 世界层＝纯函数零 token', WORLD_LAYER.pure === true && WORLD_LAYER.zeroToken === true, `${String(WORLD_LAYER.pure)}/${String(WORLD_LAYER.zeroToken)}`);

// ── P5b 空白名单合法（D3） ───────────────────────────────────
const empty = throws(() => { if (noticedEvents(EVENTS, []).length !== 0) throw new Error('空集非空'); });
check('P5b 空白名单 ⇒ [] 且不抛（＝什么都没注意到）', empty === null, `msg=${String(empty)}`);
const omitted = throws(() => noticedEvents(EVENTS));
check('P5b 未给白名单 ⇒ 真抛且点「不代填」', omitted !== null && omitted.includes('不代填'), `msg=${String(omitted)}`);

// ── P6 主表＋资产锚可检索 ─────────────────────────────────────
const master = readFileSync(new URL('reports/design-code-pending-master.md', ROOT), 'utf8').split(/\r?\n/);
check('P6 主表行含本单条目原文', master.some((l) => l.includes('L631~L653') && l.includes('§8 更新顺序五步')), 'master-hit');
check('P6 资产 L631／L645／L654 逐字命中', (assetLines[630] ?? '').includes('# 八、更新顺序') && (assetLines[644] ?? '').includes('Step 1  感知层读世界状态') && (assetLines[653] ?? '').includes('Step 5  模型推演（读断面）'), `${assetLines[630] ?? ''}|${assetLines[644] ?? ''}|${assetLines[653] ?? ''}`);

// ── P7 写入口仍恰 5 条（本单不改它，只核读数） ────────────────
const uiApi = readFileSync(new URL('adapters/ui-api.ts', SRC), 'utf8');
const writeActions = /^export const WRITE_ACTIONS.*?=\s*\[([^\n]*)\]/m.exec(uiApi);
const writeCount = writeActions === null ? -1 : (writeActions[1].match(/'POST /g) ?? []).length;
check('P7 写入口仍恰 5 条', writeCount === 5, `写入口=${String(writeCount)}`);

// ── 负控制（必须真抛错／真红，且点中该条） ────────────────────
const nc1 = throws(() => { const rows = clone(UPDATE_ORDER); [rows[2], rows[3]] = [rows[3], rows[2]]; assertUpdateOrder(rows); });
check('NC1 换位（Step 3／4 对调）必须抛', nc1 !== null && nc1.includes('必须是 Step 3'), `msg=${nc1}`);
const nc2 = throws(() => { const rows = clone(UPDATE_ORDER); rows[1].reads.push({ name: '情绪十维', source: 'L648' }); assertUpdateOrder(rows); });
check('NC2 Step 2 多读一项必须抛且点「只有两项」', nc2 !== null && nc2.includes('只有两项'), `msg=${nc2}`);
const nc3 = throws(() => { const rows = clone(UPDATE_ORDER); rows[2].quote = '感知层产出：环境描述 + 调制信号 + 注意到的变化'; assertUpdateOrder(rows); });
check('NC3 Step 3 少「时间感知」必须抛且点 L651', nc3 !== null && nc3.includes('L651') && nc3.includes('时间感知'), `msg=${nc3}`);
const nc4 = throws(() => { const rows = clone(UPDATE_ORDER); rows[2].writes = []; assertUpdateOrder(rows); });
check('NC4 Step 3 不写回必须抛且点「并写回」', nc4 !== null && nc4.includes('并写回'), `msg=${nc4}`);
const nc5 = throws(() => assertUpdateOrder(UPDATE_ORDER, { pure: true, zeroToken: false }));
check('NC5 世界层带 token 必须抛且点「零 token」', nc5 !== null && nc5.includes('零 token'), `msg=${nc5}`);
const nc6 = throws(() => assertUpdateOrder(clone(UPDATE_ORDER).slice(0, 4)));
check('NC6 四步必须抛且点「恰 5 步」', nc6 !== null && nc6.includes('恰 5 步'), `msg=${nc6}`);
const nc7 = throws(() => { const rows = clone(UPDATE_ORDER); rows[3].source = []; assertUpdateOrder(rows); });
check('NC7 缺资产行号必须抛且点「trace 断开」', nc7 !== null && nc7.includes('trace 断开'), `msg=${nc7}`);
const nc8 = throws(() => { const rows = clone(UPDATE_ORDER); rows[0].reads.push({ name: '断面', source: 'L630' }); assertUpdateOrder(rows); });
check('NC8 读写面行号不在本步 ⇒ 抛且点「不许代填」', nc8 !== null && nc8.includes('不许代填'), `msg=${nc8}`);
const ncD1rows = clone(UPDATE_ORDER);
ncD1rows[2].quote = '感知层产出：环境描述 + 调制信号 + 时间感知 + 注意到的变化；并写回 cache_world_cursor';
const ncD1 = quoteMisses(ncD1rows);
check('NC-D1 引文跨行硬拼「；」必须红且点 Step 3', ncD1.length === 1 && ncD1[0].includes('Step 3'), `misses=${ncD1.join('；')}`);
const ncD2rows = clone(UPDATE_ORDER);
ncD2rows[2].reads = [{ name: '世界状态', source: 'L651' }, { name: '角色状态', source: 'L652' }];
const ncD2 = anchorMisses(ncD2rows);
check('NC-D2 Step 3 代填读面必须红且点「世界状态」', ncD2.length === 2 && ncD2[0].includes('世界状态'), `misses=${ncD2.join('；')}`);
check('NC-D3 空白名单是真值 0（不是被吞的错）', Array.isArray(noticedEvents(EVENTS, [])) && noticedEvents(EVENTS, []).length === 0, 'len=0');

// ── NC10 反空跑：合法样本两类 misses 必须都为 0（防「一律红」假阳性） ──
const cleanQ = quoteMisses(clone(UPDATE_ORDER));
const cleanA = anchorMisses(clone(UPDATE_ORDER));
check('NC10 合法样本 quote/anchor misses 必须各 0（反空跑）', cleanQ.length === 0 && cleanA.length === 0 && updateOrderViolations(clone(UPDATE_ORDER)).length === 0, `q=${cleanQ.length} a=${cleanA.length}`);

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} —— ${r.detail}`);
console.log(`[check-partial-6] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
