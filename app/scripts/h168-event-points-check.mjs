#!/usr/bin/env node
/**
 * app/scripts/h168-event-points-check.mjs —— H168「整句层＝事件点」的**行为单测＋负控制**。
 *
 * ## H169 复核（粒度改成「链即事件」后本件是否还成立）
 * 本文件**不标 RETIRED**：H169 只把「每云按每个起切一个事件」换成「一条连通链一个事件」，判据面没变。
 * 逐条复核结果（H169 实现后实测 29/29 PASS，见 `app/reports/h169-event-coarse.md` §4）：
 *   C1/C2/C4/C5/C6/C7/C8 → 链口径下逐条仍成立（自造成立链，链＝窗口）。
 *   C3 → **语义已变但断言仍成立**：现在是「7 条互不相连的链 ⇒ 留 5」，不再是「7 个起窗口 ⇒ 留 5」；
 *        保留序与覆盖断言同值。若要区分两种口径，看 `app/scripts/h169-event-coarsen-check.mjs` 的 E6/NC-2。
 *   NC-1/NC-2/NC-3 → 判据与负控制未变，仍成立。
 * H169 新增的「链粒度」断言（双射／残留并入／合取最末）在 `h169-event-coarsen-check.mjs`（E1–E10、NC-2/NC-3）。
 *
 * 判据面（本件不跑批、不读基线库、不碰产品状态；只读 `app/dist`）：
 *   C1 起承合｜问 ＋ 认同 ⇒ 1 个事件，文本＝模板成句（逐字比对），**不含**拼接形态。
 *   C2 承诺＋落空｜`答应` ＋ `忘` ⇒ 结果＝落空，尾句取自闭集。
 *   C3 每云上限｜7 个带结果的起事件 ⇒ 只留 `EVENT_MAX_PER_SCENE`＝5 个，且保留序 落空 > 冲突 > 兑现；
 *        被挤掉的成员仍属于某个事件（覆盖不丢）。
 *   C4 无起兜底｜没有问／承诺的云 ⇒ 仍出 1 个日常事件，云内细节全在成员集里（不许 0 事件）。
 *   C5 幂等｜同一库重算两次 ⇒ 事件点 id 集逐字相同、点数不变、读数记 `exists`。
 *   C6 绑定合规｜事件点只绑意群层点；末了 `assertLayerBindings` 不抛。
 *   C7 无支撑｜成员的细节没有意群点 ⇒ 该事件不建（`skipped-no-support`），不抛、不硬建。
 *   C8 旧整句点退役｜库里既有 `lay:*` 整句点 ⇒ 一次性退役（读数点名），新库里不再有它。
 *   NC-1 负控制｜拼接文本形态（`/^连续 \d+ 句：/` 或含 `／`）必须被判据**打红**；
 *              断言本件的每个事件文本都过判据（能判红 ⇒ 不是恒绿）。
 *   NC-2 负控制｜事件点直绑 `{detailId}`（跨级）⇒ `assertLayerBindings` **必抛**。
 *   NC-3 负控制｜「只允许有起信号的云成事件」的读法必须让无起云得到 **0** 个事件（证明 C4 能真的红）。
 *
 * 用法：node app/scripts/h168-event-points-check.mjs；退出码 0＝全 PASS，1＝有 FAIL。
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`（本件只读 dist）。
 */
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const {
  createStore, storeAddDetail, storeAddSenseGroup, storeAddPoint, storeAddScene,
  makeDetail, makeScene, makeSenseGroup, makeMemoryPoint,
} = await import(dist('core/subconscious/model.js'));
const { assertLayerBindings } = await import(dist('core/subconscious/layers.js'));
const {
  describeSceneEvents, growSceneEvents, eventPointIdOf, EVENT_MAX_PER_SCENE, EVENT_RESULT_TAILS,
} = await import(dist('core/subconscious/event-points.js'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
/** 事件的「文本形态」判据（与 T2 的机检代理同口径：不许是拼接串、不许超长）。 */
function assertReadableEventText(text) {
  if (typeof text !== 'string' || text.length === 0) throw new Error(`事件文本为空：${JSON.stringify(text)}`);
  if (/^连续 \d+ 句：/.test(text)) throw new Error(`事件文本是拼接形态（连续 N 句）：${text}`);
  if (text.includes('／')) throw new Error(`事件文本含拼接分隔符／：${text}`);
  if (text.length > 80) throw new Error(`事件文本超长（${text.length}）：${text}`);
}

let T = 1767614400;
const tick = () => (T += 60);
const pointOf = (store, id) => store.points.find((p) => p.id === id);
const sentencePoints = (store) => store.points.filter((p) => p.level === 'sentence');

/**
 * 造一朵云：每条 turn 一条细节（＋意群 ＋ 意群层点），最后把全部细节吸进同一朵云。
 * `withSense=false` 时**不造意群点**（用于 C7「无支撑」）。
 */
function seedScene(store, sceneId, turns) {
  let next = store;
  const ids = [];
  const firstAt = turns[0].t ?? tick();
  for (const turn of turns) {
    const at = turn.t ?? tick();
    next = storeAddDetail(next, makeDetail({ id: turn.id, text: turn.text, t: at, speaker: turn.speaker, senseGroupIds: [`${turn.id}#0`] }));
    next = storeAddSenseGroup(next, makeSenseGroup({ sentenceId: turn.id, start: 0, end: turn.text.length, text: turn.text, t: at, f: 0, scopes: ['地点=房间'] }));
    if (turn.withSense !== false) {
      next = storeAddPoint(next, makeMemoryPoint({
        id: `sense:${turn.id}`, text: turn.text, level: 'sense', touchpoints: [turn.text],
        bindings: [{ detailId: turn.id }], hitCount: 1, seenCount: 1, lastLitAt: at,
      }));
    }
    ids.push(turn.id);
  }
  next = storeAddScene(next, makeScene({ id: sceneId, opensAt: firstAt, marks: ['地点=房间'], detailIds: ids }));
  return next;
}
/** 从事件读数里取第一个匹配场景的事件描述。 */
const eventsOf = (store, sceneId) => describeSceneEvents(store, sceneId);
const membersOfEvent = (event) => event.memberDetailIds;
const nowOf = (store) => Math.max(...store.details.map((d) => d.t));

// ── C1 问 ＋ 认同 ─────────────────────────────────────────────────────────────
const s1 = seedScene(createStore(), 'cloud-1', [
  { id: 'u1', text: '清单发了吗？', speaker: 'user', t: 100 },
  { id: 'h1', text: '嗯，发了', speaker: 'her', t: 160 },
]);
const r1 = growSceneEvents(s1, { now: 999 });
const e1 = eventsOf(r1.store, 'cloud-1');
check('C1 问 ⇒ 1 个事件', e1.length === 1, { count: e1.length });
check('C1 结果＝认同（AGREE 命中第二条）', e1[0]?.result === '认同', e1[0]?.result);
check('C1 文本＝模板成句（逐字）', e1[0]?.text === `用户问「清单发了吗」${EVENT_RESULT_TAILS['认同']}`, e1[0]?.text);
check('C1 文本无「连续 N 句：」/不含「／」', (() => { try { assertReadableEventText(e1[0]?.text); return true; } catch { return false; } })());

// ── C2 承诺 ＋ 落空 ───────────────────────────────────────────────────────────
const s2 = seedScene(createStore(), 'cloud-2', [
  { id: 'h2', text: '我答应明天发清单', speaker: 'her', t: 200 },
  { id: 'u2', text: '忘了', speaker: 'user', t: 260 },
]);
const r2 = growSceneEvents(s2, { now: 999 });
const e2 = eventsOf(r2.store, 'cloud-2');
check('C2 承诺＋落空 ⇒ 结果＝落空', e2[0]?.result === '落空', e2[0]?.result);
check('C2 文本＝「她答应明天发清单，后来没做到」', e2[0]?.text === '她答应明天发清单' + EVENT_RESULT_TAILS['落空'], e2[0]?.text);

// ── C3 每云上限 + 保留序 ──────────────────────────────────────────────────────
const turns3 = [];
for (let i = 0; i < 7; i += 1) {
  turns3.push({ id: `p${i}`, text: `我答应第${i}件事`, speaker: 'her', t: 300 + i * 100 });
  turns3.push({ id: `b${i}`, text: i === 6 ? '忘了' : i === 5 ? '忘了' : '发了', speaker: 'user', t: 340 + i * 100 });
}
const s3 = seedScene(createStore(), 'cloud-3', turns3);
const r3 = growSceneEvents(s3, { now: 999 });
const e3 = eventsOf(r3.store, 'cloud-3');
check(`C3 每云 ≤ ${EVENT_MAX_PER_SCENE} 个事件`, e3.length <= EVENT_MAX_PER_SCENE, { count: e3.length });
check('C3 超出被截（7 组 ⇒ 5）', e3.length === EVENT_MAX_PER_SCENE, { count: e3.length });
check('C3 保留序里 落空 全在（2 个）', e3.filter((e) => e.result === '落空').length === 2, e3.map((e) => e.result));
check('C3 兑现进了保留集（3 个）', e3.filter((e) => e.result === '兑现').length === 3, e3.map((e) => e.result));
const covered3 = new Set(e3.flatMap((e) => e.memberDetailIds));
check('C3 被挤掉的成员仍被覆盖（14/14）', s3.details.every((d) => covered3.has(d.id)), { covered: covered3.size, total: s3.details.length });
const bound3 = new Set(r3.store.points.filter((p) => p.level === 'sentence').flatMap((p) => p.bindings.filter((b) => 'pointId' in b).map((b) => b.pointId)));
check('C3 事件点只绑意群层点', [...bound3].every((id) => pointOf(r3.store, id)?.level === 'sense'));

// ── C4 无起兜底 ──────────────────────────────────────────────────────────────
const s4 = seedScene(createStore(), 'cloud-4', [
  { id: 'd1', text: '窗上结了霜', speaker: 'her', t: 400 },
  { id: 'd2', text: '手冻得通红', speaker: 'user', t: 460 },
  { id: 'd3', text: '风从缝里进来', speaker: 'her', t: 520 },
]);
const r4 = growSceneEvents(s4, { now: 999 });
const e4 = eventsOf(r4.store, 'cloud-4');
check('C4 无起 ⇒ 仍有 1 个日常兜底事件', e4.length === 1 && e4[0].result === '日常', { count: e4.length, result: e4[0]?.result });
check('C4 云内 3 条细节全在成员集', e4[0]?.memberDetailIds.length === 3, e4[0]?.memberDetailIds);
check('C4 兜底文本＝「她说「窗上结了霜」」', e4[0]?.text === '她说「窗上结了霜」', e4[0]?.text);

// ── C5 幂等 ──────────────────────────────────────────────────────────────────
const ids1 = sentencePoints(r4.store).map((p) => p.id).sort();
const r4b = growSceneEvents(r4.store, { now: 1234 });
const ids2 = sentencePoints(r4b.store).map((p) => p.id).sort();
check('C5 重算两次 ⇒ 事件点 id 集逐字相同', JSON.stringify(ids1) === JSON.stringify(ids2));
check('C5 重算读数记 exists', r4b.decisions.every((d) => d.outcome === 'exists'), r4b.decisions.map((d) => d.outcome));
check('C5 点数不变', sentencePoints(r4.store).length === sentencePoints(r4b.store).length);

// ── C6 绑定合规 ──────────────────────────────────────────────────────────────
let c6Threw = null;
try { assertLayerBindings(r3.store); } catch (error) { c6Threw = String(error); }
check('C6 事件点库过 assertLayerBindings', c6Threw === null, c6Threw);
check('C6 id 由「场景 id ＋ 成员细节 id 码位序」派生', pointOf(r3.store, eventPointIdOf('cloud-3', eventsOf(r3.store, 'cloud-3')[0].memberDetailIds)) !== undefined);

// ── C7 无支撑 ────────────────────────────────────────────────────────────────
const s7 = seedScene(createStore(), 'cloud-7', [
  { id: 'n1', text: '清单发了吗？', speaker: 'user', t: 700, withSense: false },
  { id: 'n2', text: '嗯，发了', speaker: 'her', t: 760, withSense: false },
]);
let c7Threw = null;
let r7 = null;
try { r7 = growSceneEvents(s7, { now: 999 }); } catch (error) { c7Threw = String(error); }
check('C7 无支撑不抛', c7Threw === null, c7Threw);
check('C7 记 skipped-no-support', r7 !== null && r7.decisions.some((d) => d.outcome === 'skipped-no-support'), r7?.decisions.map((d) => d.outcome));

// ── C8 旧整句点退役 ──────────────────────────────────────────────────────────
const legacy = makeMemoryPoint({
  id: 'lay:sentence:sense:u1+sense:h1', text: '清单发了吗？嗯，发了', level: 'sentence',
  touchpoints: ['清单'], bindings: [{ pointId: 'sense:u1' }, { pointId: 'sense:h1' }],
  hitCount: 1, seenCount: 1, lastLitAt: 100,
});
const s8 = storeAddPoint(s1, legacy);
const r8 = growSceneEvents(s8, { now: 999 });
check('C8 旧整句点被点名退役', r8.retiredLegacyPointIds.includes('lay:sentence:sense:u1+sense:h1'), r8.retiredLegacyPointIds);
check('C8 新库里不再有它', pointOf(r8.store, 'lay:sentence:sense:u1+sense:h1') === undefined);
check('C8 事件点仍在', sentencePoints(r8.store).length === 1, sentencePoints(r8.store).length);

// ── NC-1 负控制：拼接形态必须打红 ────────────────────────────────────────────
let nc1Red = false;
try { assertReadableEventText('连续 3 句：一／说／那'); } catch { nc1Red = true; }
check('NC-1 拼接形态被打红', nc1Red);
let nc1bRed = false;
try { assertReadableEventText('她说了话／然后走了'); } catch { nc1bRed = true; }
check('NC-1 含「／」被打红', nc1bRed);

// ── NC-2 负控制：事件点直绑 detailId ⇒ 必抛 ──────────────────────────────────
const bad = makeMemoryPoint({
  id: 'evt:cloud-1:u1+h1', text: '跨级', level: 'sentence', touchpoints: [],
  bindings: [{ detailId: 'u1' }], hitCount: 1, seenCount: 1, lastLitAt: 1,
});
const badStore = storeAddPoint(s1, bad);
let nc2Threw = false;
try { assertLayerBindings(badStore); } catch { nc2Threw = true; }
check('NC-2 跨级绑定必抛', nc2Threw);

// ── NC-3 负控制：只允许有起信号的云成事件 ⇒ 无起云 0 事件 ────────────────────
const strictEvents = eventsOf(s4, 'cloud-4').filter((event) => event.text.includes('问「') || event.result !== '日常');
check('NC-3 「只认起信号」的读法让无起云 0 事件（C4 能真的红）', strictEvents.length === 0, { strict: strictEvents.length });

const failed = results.filter((entry) => !entry.ok);
console.log(`\nH168 EVENT-POINTS CHECK ${failed.length === 0 ? 'PASS' : 'FAIL'} ${results.length - failed.length}/${results.length}`);
process.exit(failed.length === 0 ? 0 : 1);
