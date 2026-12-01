#!/usr/bin/env node
/**
 * app/scripts/h169-event-coarsen-check.mjs —— H169「链即事件」的**行为单测＋负控制＋读数探针**。
 *
 * 判据面（默认模式：只读 `app/dist`，不跑批、不碰产品状态）：
 *   E1 链即事件｜4 成员链（承诺→认同→认同→冲突）⇒ **1** 个事件（不是 3 个窗口），链成员 4、起点＝最早「起」。
 *   E2 合取最末｜链内多次合（认同→冲突）⇒ 结果取**最末**一条的边（冲突），不取第一次。
 *   E3 链不串｜同一朵云两条不连通链 ⇒ 2 个事件，链成员集互不相交。
 *   E4 残留并入｜无起链（残留句）不出事件，但成员并入本云最近事件（覆盖记账，不进文本）。
 *   E5 无起云兜底｜云内一条含起链都没有 ⇒ 1 个 `origin='fallback'` 日常事件，链集为空。
 *   E6 每云 ≤5｜7 条链 ⇒ 留 5（落空 2 ＋ 兑现 3），被挤掉链的成员仍被覆盖（14/14）。
 *   E7 文本形态｜每个事件文本是单句：无 `/^连续 \d+ 句：/`、无 `／`、长度 ≤80；承句**不出现**在文本里。
 *   E8 幂等｜同库重算两次 ⇒ sentence 点 id 集逐字相同、读数全 `exists`。
 *   E9 双射｜每云 `origin='chain'` 事件 ↔ 链：起点在链内、链不重复、成员集恰好划分云内细节（并集全、互不交）。
 *   E10 绑定｜事件点只绑意群层；`assertLayerBindings` 不抛。
 *   NC-1 负控制｜拼接文本（`连续 N 句：…` / 含 `／`）必须被打红。
 *   NC-2 负控制｜把一条链硬拆成两个事件 ⇒ 双射判据必须打红（证明 E9 能红）。
 *   NC-3 负控制｜残留不并入 ⇒ 划分判据必须打红（证明 E4 能红）。
 *
 * 读数模式（`--readings [storePath]`，默认基线库）**只读**文件、读数是实现者自算，不是证据；
 * 独立复算归 T2 `verify`。组件数由本文件里**独立实现**的并查集给出（不调 `describeSceneEvents` 的成分数）。
 *
 * 用法：node app/scripts/h169-event-coarsen-check.mjs [--readings [storePath]]
 * 退出码：0＝全 PASS，1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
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
/** 事件的「文本形态」判据（不许拼接串、不许超长）。 */
function assertReadableEventText(text) {
  if (typeof text !== 'string' || text.length === 0) throw new Error(`事件文本为空：${JSON.stringify(text)}`);
  if (/^连续 \d+ 句：/.test(text)) throw new Error(`事件文本是拼接形态（连续 N 句）：${text}`);
  if (text.includes('／')) throw new Error(`事件文本含拼接分隔符／：${text}`);
  if (text.length > 80) throw new Error(`事件文本超长（${text.length}）：${text}`);
}
const readableOk = (text) => { try { assertReadableEventText(text); return true; } catch { return false; } };
const detailOf = (store, id) => store.details.find((d) => d.id === id);

/** 覆盖分区：云内每条细节**恰好**属于一个事件的成员集（并集全、互不交）。 */
function partitionIssues(store, sceneId, events) {
  const scene = store.scenes.find((s) => s.id === sceneId);
  const all = new Set(scene.detailIds);
  const seen = new Set();
  const issues = [];
  for (const ev of events) {
    for (const id of ev.memberDetailIds) {
      if (!all.has(id)) issues.push(`成员不在云内:${id}`);
      if (seen.has(id)) issues.push(`成员重复归属:${id}`);
      seen.add(id);
    }
  }
  for (const id of all) if (!seen.has(id)) issues.push(`漏覆盖:${id}`);
  return issues;
}
/** 双射：`origin='chain'` 的事件 ↔ 链（起点在链内、链不重复、链非空、链成员都在成员集里）。 */
function chainBijectionIssues(events) {
  const seen = new Set();
  const issues = [];
  for (const ev of events.filter((e) => e.origin === 'chain')) {
    const chain = ev.chainDetailIds;
    if (chain.length === 0) issues.push('chain 事件链为空');
    if (!chain.includes(ev.startDetailId)) issues.push('起点不在链内');
    const key = [...chain].join('+');
    if (seen.has(key)) issues.push(`重复链:${key}`);
    seen.add(key);
    for (const id of chain) if (!ev.memberDetailIds.includes(id)) issues.push(`链成员不在成员集:${id}`);
  }
  return issues;
}
function bindingsAreSenseOnly(store) {
  const levelOf = new Map(store.points.map((p) => [p.id, p.level]));
  return store.points
    .filter((p) => p.level === 'sentence')
    .flatMap((p) => p.bindings.filter((b) => 'pointId' in b).map((b) => levelOf.get(b.pointId)))
    .every((level) => level === 'sense');
}

let T = 1767614400;
const tick = () => (T += 60);
/** 造一朵云：每条 turn 一条细节（＋意群 ＋ 意群层点），全部细节吸进同一朵云。 */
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
const sentencePoints = (store) => store.points.filter((p) => p.level === 'sentence');

// ── E1/E2 链即事件 ＋ 合取最末 ────────────────────────────────────────────────
const chainTurns = [
  { id: 'c1', text: '我答应明天发清单', speaker: 'her', t: 100 },
  { id: 'c2', text: '嗯，我等着', speaker: 'user', t: 160 },
  { id: 'c3', text: '对，我马上发', speaker: 'her', t: 220 },
  { id: 'c4', text: '不行，别催了', speaker: 'user', t: 280 },
];
const s1 = seedScene(createStore(), 'cloud-chain', chainTurns);
const r1 = growSceneEvents(s1, { now: 999 });
const e1 = describeSceneEvents(r1.store, 'cloud-chain');
check('E1 4 成员链 ⇒ 1 个事件（不是 3 个窗口）', e1.length === 1, { count: e1.length });
check('E1 origin=chain、链成员 4', e1[0]?.origin === 'chain' && e1[0]?.chainDetailIds.length === 4, { origin: e1[0]?.origin, chain: e1[0]?.chainDetailIds });
check('E1 起点＝链内最早「起」(c1)', e1[0]?.startDetailId === 'c1', e1[0]?.startDetailId);
check('E2 合取最末一条（冲突，不是第一次的认同）', e1[0]?.result === '冲突', e1[0]?.result);
check('E1 文本＝起＋合模板（逐字）', e1[0]?.text === '她答应明天发清单' + EVENT_RESULT_TAILS['冲突'], e1[0]?.text);
check('E1 承句不展开（c2/c3 原句不在文本里）',
  !e1[0].text.includes('嗯，我等着') && !e1[0].text.includes('对，我马上发'), e1[0]?.text);
check('E1 成员集＝整条链的 4 条细节', e1[0]?.memberDetailIds.length === 4, e1[0]?.memberDetailIds);
check('E7 单句形态判据过', readableOk(e1[0]?.text));

// ── E2b 承诺＋落空（合＝入边 brk） ───────────────────────────────────────────
const s2 = seedScene(createStore(), 'cloud-brk', [
  { id: 'b1', text: '我答应明天发', speaker: 'her', t: 400 },
  { id: 'b2', text: '忘了', speaker: 'user', t: 460 },
]);
const r2 = growSceneEvents(s2, { now: 999 });
const e2 = describeSceneEvents(r2.store, 'cloud-brk');
check('E2b 承诺＋落空 ⇒ 结果＝落空、1 个事件', e2.length === 1 && e2[0]?.result === '落空', e2.map((e) => e.result));
check('E2b 文本＝「她答应明天发，后来没做到」', e2[0]?.text === '她答应明天发' + EVENT_RESULT_TAILS['落空'], e2[0]?.text);

// ── E3 两条不连通链 ⇒ 2 个事件 ───────────────────────────────────────────────
// 〔H170〕夹具调整：原第二条链只有 1 条细节（`t3`「我明天去公园」），被「单细节不建点」门槛撤掉
// （撤点行为见 `h170-gate-check.mjs`）。此处补一条对方回应让第二条链有 2 条细节 ⇒ 本检验的仍是
// 「两条链各自成事件、互不串」，不是总数。
const s3 = seedScene(createStore(), 'cloud-two', [
  { id: 't1', text: '我答应明天发', speaker: 'her', t: 600 },
  { id: 't2', text: '忘了', speaker: 'user', t: 660 },
  { id: 't3', text: '我明天去公园', speaker: 'her', t: 720 },
  { id: 't4', text: '好', speaker: 'user', t: 780 },
]);
const r3 = growSceneEvents(s3, { now: 999 });
const e3 = describeSceneEvents(r3.store, 'cloud-two');
check('E3 两条链 ⇒ 2 个事件（链不串）', e3.length === 2, e3.map((e) => e.chainDetailIds));
check('E3 链成员集互不相交', e3.every((ev) => !ev.chainDetailIds.includes('t1') || !ev.chainDetailIds.includes('t3')));
check('E3 双射判据过', chainBijectionIssues(e3).length === 0, chainBijectionIssues(e3));
check('E3 覆盖分区过（t1..t4 各有归属）', partitionIssues(r3.store, 'cloud-two', e3).length === 0, partitionIssues(r3.store, 'cloud-two', e3));

// ── E4 残留并入（无起链不出事件）─────────────────────────────────────────────
const s4 = seedScene(createStore(), 'cloud-residue', [
  { id: 'x1', text: '我答应明天发', speaker: 'her', t: 800 },
  { id: 'x2', text: '忘了', speaker: 'user', t: 860 },
  { id: 'x3', text: '窗上结了霜', speaker: 'her', t: 920 },
  { id: 'x4', text: '手冻得通红', speaker: 'user', t: 980 },
]);
const r4 = growSceneEvents(s4, { now: 999 });
const e4 = describeSceneEvents(r4.store, 'cloud-residue');
check('E4 残留句不另出事件（仍 1 个事件）', e4.length === 1, { count: e4.length });
check('E4 残留并入成员集（4/4 覆盖）', e4[0]?.memberDetailIds.length === 4, e4[0]?.memberDetailIds);
check('E4 残留不进文本', !e4[0].text.includes('窗上结了霜') && !e4[0].text.includes('手冻得通红'), e4[0]?.text);
check('E4 覆盖分区过', partitionIssues(r4.store, 'cloud-residue', e4).length === 0);

// ── E5 无起云兜底 ────────────────────────────────────────────────────────────
const s5 = seedScene(createStore(), 'cloud-daily', [
  { id: 'd1', text: '窗上结了霜', speaker: 'her', t: 1100 },
  { id: 'd2', text: '手冻得通红', speaker: 'user', t: 1160 },
  { id: 'd3', text: '风从缝里进来', speaker: 'her', t: 1220 },
]);
const r5 = growSceneEvents(s5, { now: 999 });
const e5 = describeSceneEvents(r5.store, 'cloud-daily');
check('E5 无起云 ⇒ 1 个兜底事件', e5.length === 1 && e5[0]?.origin === 'fallback', { origin: e5[0]?.origin, count: e5.length });
check('E5 兜底结果＝日常、链集为空', e5[0]?.result === '日常' && e5[0]?.chainDetailIds.length === 0, e5[0]?.result);
check('E5 云内 3 条细节全在成员集', e5[0]?.memberDetailIds.length === 3, e5[0]?.memberDetailIds);
check('E5 兜底文本＝「她说「窗上结了霜」」', e5[0]?.text === '她说「窗上结了霜」', e5[0]?.text);

// ── E6 每云 ≤5 ＋ 保留序 ＋ 覆盖 ─────────────────────────────────────────────
const turns6 = [];
for (let i = 0; i < 7; i += 1) {
  turns6.push({ id: `p${i}`, text: `我答应第${i}件事`, speaker: 'her', t: 1400 + i * 100 });
  turns6.push({ id: `b${i}`, text: i >= 5 ? '忘了' : '发了', speaker: 'user', t: 1440 + i * 100 });
}
const s6 = seedScene(createStore(), 'cloud-cap', turns6);
const r6 = growSceneEvents(s6, { now: 999 });
const e6 = describeSceneEvents(r6.store, 'cloud-cap');
check(`E6 每云 ≤ ${EVENT_MAX_PER_SCENE}（7 链 ⇒ 5）`, e6.length === EVENT_MAX_PER_SCENE, { count: e6.length });
check('E6 保留序里落空全在（2 个）', e6.filter((e) => e.result === '落空').length === 2, e6.map((e) => e.result));
check('E6 兑现进保留集（3 个）', e6.filter((e) => e.result === '兑现').length === 3, e6.map((e) => e.result));
check('E6 被挤掉链的成员仍被覆盖（14/14）', partitionIssues(r6.store, 'cloud-cap', e6).length === 0, partitionIssues(r6.store, 'cloud-cap', e6));
check('E6 双射判据过（5 条链互不重复）', chainBijectionIssues(e6).length === 0, chainBijectionIssues(e6));

// ── E8 幂等 ─────────────────────────────────────────────────────────────────
const ids6 = sentencePoints(r6.store).map((p) => p.id).sort();
const r6b = growSceneEvents(r6.store, { now: 4321 });
const ids6b = sentencePoints(r6b.store).map((p) => p.id).sort();
check('E8 重算两次 ⇒ 事件点 id 集逐字相同', JSON.stringify(ids6) === JSON.stringify(ids6b));
check('E8 读数全 exists', r6b.decisions.every((d) => d.outcome === 'exists'), r6b.decisions.map((d) => d.outcome));
check('E8 点数不变', ids6.length === ids6b.length);
check('E8 事件点 id 由「场景 id ＋ 成员 id 码位序」派生',
  sentencePoints(r6.store).some((p) => p.id === eventPointIdOf('cloud-cap', e6[0].memberDetailIds)));

// ── E10 绑定合规 ────────────────────────────────────────────────────────────
let bindThrew = null;
try { assertLayerBindings(r6.store); } catch (error) { bindThrew = String(error); }
check('E10 库过 assertLayerBindings', bindThrew === null, bindThrew);
check('E10 事件点只绑意群层点', bindingsAreSenseOnly(r6.store));

// ── NC-1 负控制：拼接形态必须打红 ──────────────────────────────────────────
let nc1 = false;
try { assertReadableEventText('连续 3 句：一／说／那'); } catch { nc1 = true; }
check('NC-1 拼接形态被打红', nc1);
let nc1b = false;
try { assertReadableEventText('她说了话／然后走了'); } catch { nc1b = true; }
check('NC-1 含「／」被打红', nc1b);

// ── NC-2 负控制：一条链硬拆两个事件 ⇒ 双射必须红 ───────────────────────────
const splitEvents = [
  { ...e1[0], chainDetailIds: ['c1', 'c2'], members: ['c1', 'c2'], memberDetailIds: ['c1', 'c2'] },
  { ...e1[0], chainDetailIds: ['c1', 'c2'], members: ['c3', 'c4'], memberDetailIds: ['c3', 'c4'] },
];
check('NC-2 同一链拆两事件 ⇒ 双射打红', chainBijectionIssues(splitEvents).length > 0, chainBijectionIssues(splitEvents));
check('NC-2 拆开后覆盖分区仍过（证明两条判据不同轴）', partitionIssues(r1.store, 'cloud-chain', splitEvents).length === 0);

// ── NC-3 负控制：残留不并入 ⇒ 划分必须红 ───────────────────────────────────
const noResidue = [{ ...e4[0], memberDetailIds: e4[0].memberDetailIds.filter((id) => id === 'x1' || id === 'x2') }];
check('NC-3 残留不并入 ⇒ 漏覆盖打红', partitionIssues(r4.store, 'cloud-residue', noResidue).length > 0, partitionIssues(r4.store, 'cloud-residue', noResidue));

// ── 读数模式（实现者自算；不是证据）─────────────────────────────────────────
if (process.argv.includes('--readings')) {
  const fsMod = await import('node:fs');
  const cryptoMod = await import('node:crypto');
  const { boundDetailIds } = await import(dist('core/subconscious/prune.js'));
  const storePath = process.argv[process.argv.indexOf('--readings') + 1] ?? '_tmp/h161/after600-final/store.json';
  const buf = fsMod.readFileSync(storePath);
  const sha = cryptoMod.createHash('sha256').update(buf).digest('hex');
  const base = JSON.parse(buf.toString('utf8')).store;
  console.log(`\nREAD store=${storePath} sha256=${sha}`);
  console.log(`READ details=${base.details.length} scenes=${base.scenes.length} points=${base.points.length}`);

  const coveredBy = (st, level) => {
    const set = new Set();
    for (const p of st.points.filter((x) => x.level === level)) for (const d of boundDetailIds(st, p.id)) set.add(d);
    return set;
  };
  const beforeSet = coveredBy(base, 'sentence');
  console.log(`READ BEFORE sentencePoints=${base.points.filter((p) => p.level === 'sentence').length} covered=${beforeSet.size}/${base.details.length}`);

  const now = Math.max(...base.details.map((d) => d.t)) + 1;
  const grown = growSceneEvents(base, { now });
  const afterSet = coveredBy(grown.store, 'sentence');
  console.log(`READ AFTER sentencePoints=${grown.store.points.filter((p) => p.level === 'sentence').length} covered=${afterSet.size}/${base.details.length}`);
  console.log(`READ decisions=${grown.decisions.length} created=${grown.created.length} retiredLegacy=${grown.retiredLegacyPointIds.length}`);

  // 独立并查集（自写，不调 describeSceneEvents 的成分数）：云内分量数、含起分量数
  const TABLES = {
    Q: /([？?]|吗|么|怎么|为什么|哪儿|谁|多少|什么)/,
    NEG: /^(不|没|不是|别|也不是|没有|不会|不行)/,
    AGREE: /^(对|是|嗯|行|好|就是|是的|对啊|没错)/,
    SAME: /(也是|一样|确实|同样)/,
    PROMISE: /(答应|说好|保证|会|明天|回头|等下|等我|一定|约好)/,
    BROKEN: /^(没|忘)|(迟到|晚|拖|改口|算了|取消|又不)/,
    DONE: /(给了|到了|发了|做了|好了|办完|搞定|送来|解决|成了|结束|完事)/,
  };
  const kindsOf = (prev, cur) => {
    if (prev.speaker === cur.speaker) return [];
    const kinds = [];
    if (TABLES.Q.test(prev.text)) kinds.push('q');
    if (TABLES.PROMISE.test(prev.text)) {
      if (TABLES.BROKEN.test(cur.text)) kinds.push('brk');
      if (TABLES.DONE.test(cur.text)) kinds.push('done');
    }
    if (TABLES.AGREE.test(cur.text) || TABLES.SAME.test(cur.text)) kinds.push('agree');
    if (TABLES.NEG.test(cur.text)) kinds.push('neg');
    return kinds;
  };
  const isStart = (d) => TABLES.Q.test(d.text) || TABLES.PROMISE.test(d.text);
  const byId = new Map(base.details.map((d) => [d.id, d]));
  const codeSort = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  let compTotal = 0;
  let compsWithStart = 0;
  let dropped = 0;
  const perCloud = [];
  const chainChainConflicts = [];
  for (const scene of base.scenes) {
    const ds = scene.detailIds.map((id) => byId.get(id)).filter(Boolean).sort((a, b) => a.t - b.t || codeSort(a.id, b.id));
    if (ds.length === 0) continue;
    const parent = ds.map((_, i) => i);
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    for (let i = 0; i < ds.length; i += 1) {
      let j = i + 1;
      while (j < ds.length && ds[j].speaker === ds[i].speaker) j += 1;
      if (j >= ds.length) continue;
      if (kindsOf(ds[i], ds[j]).length === 0) continue;
      const a = find(i); const b = find(j);
      if (a !== b) parent[a] = b;
    }
    const groups = new Map();
    ds.forEach((d, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(d); });
    compTotal += groups.size;
    let startComps = 0;
    for (const g of groups.values()) if (g.some(isStart)) startComps += 1;
    compsWithStart += startComps;
    const events = describeSceneEvents(grown.store, scene.id);
    const chainEvents = events.filter((e) => e.origin === 'chain').length;
    dropped += Math.max(0, startComps - chainEvents);
    if (startComps === 0 && events.length !== 1) chainChainConflicts.push({ scene: scene.id, startComps, events: events.length });
    if (events.length > EVENT_MAX_PER_SCENE) chainChainConflicts.push({ scene: scene.id, over: events.length });
    perCloud.push(events.length);
  }
  const hist = {};
  for (const n of perCloud) hist[n] = (hist[n] ?? 0) + 1;
  const sorted = [...perCloud].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  console.log(`READ CHAINS components=${compTotal} componentsWithStart=${compsWithStart} chainEvents=${compsWithStart - dropped} dropped=${dropped}`);
  console.log(`READ EVENTS total=${perCloud.reduce((a, b) => a + b, 0)} cloudsWithDetails=${perCloud.length}`);
  console.log(`READ PERCLOUD median=${median} max=${sorted[sorted.length - 1] ?? 0} hist=${JSON.stringify(hist)}`);
  console.log(`READ CLOUD-INVARIANTS violations=${chainChainConflicts.length} ${JSON.stringify(chainChainConflicts.slice(0, 5))}`);
  const stats = { byResult: {}, byTemplate: {} };
  for (const scene of grown.store.scenes) {
    for (const ev of describeSceneEvents(grown.store, scene.id)) {
      stats.byResult[ev.result] = (stats.byResult[ev.result] ?? 0) + 1;
      stats.byTemplate[ev.template] = (stats.byTemplate[ev.template] ?? 0) + 1;
    }
  }
  console.log(`READ byResult=${JSON.stringify(stats.byResult)} byTemplate=${JSON.stringify(stats.byTemplate)}`);
  const lost = [...beforeSet].filter((d) => !afterSet.has(d));
  console.log(`READ coverageDiff lost=${lost.length} gained=${[...afterSet].filter((d) => !beforeSet.has(d)).length}`);
  // 覆盖上限：没有任何意群层点绑定的细节
  const senseBound = new Set();
  for (const p of base.points) if (p.level === 'sense') for (const b of p.bindings) if ('detailId' in b) senseBound.add(b.detailId);
  console.log(`READ uncoverableDetails=${base.details.filter((d) => !senseBound.has(d.id)).length} coverableCeiling=${senseBound.size}/${base.details.length}`);
  // ① 的结构下限：每朵「至少含 1 条可覆盖细节」的云都必须出 ≥1 个事件（事件点按场景 id＋云内成员生成）
  const cloudsWithCoverable = base.scenes.filter((sc) => sc.detailIds.some((id) => senseBound.has(id))).length;
  const cloudsNoCoverable = base.scenes.filter((sc) => sc.detailIds.length > 0 && !sc.detailIds.some((id) => senseBound.has(id))).length;
  console.log(`READ lowerBoundInputs cloudsWithCoverableDetails=${cloudsWithCoverable} cloudsWithDetailsButNoCoverable=${cloudsNoCoverable} lowerBoundEvents=${cloudsWithCoverable}`);
  // 文本形态 + 抽样（起＋合事件按首句 t 等距 5 个）
  const tier = [];
  for (const scene of grown.store.scenes) {
    for (const ev of describeSceneEvents(grown.store, scene.id)) {
      if (ev.result === '日常' || ev.origin !== 'chain') continue;
      tier.push({ t: detailOf(grown.store, ev.startDetailId).t, sceneId: scene.id, ev });
    }
  }
  tier.sort((a, b) => a.t - b.t || codeSort(a.sceneId, b.sceneId));
  const bad = [];
  for (const scene of grown.store.scenes) for (const ev of describeSceneEvents(grown.store, scene.id)) if (!readableOk(ev.text)) bad.push(ev.text);
  console.log(`READ textForm violations=${bad.length}/${perCloud.reduce((a, b) => a + b, 0)}`);
  const picks = tier.length <= 5 ? tier : Array.from({ length: 5 }, (_, i) => tier[Math.floor((i * (tier.length - 1)) / 4)]);
  for (const pick of picks) {
    const chainTexts = pick.ev.chainDetailIds.map((id) => detailOf(grown.store, id).text);
    console.log(`SAMPLE scene=${pick.sceneId} chainN=${pick.ev.chainDetailIds.length} result=${pick.ev.result} text=${JSON.stringify(pick.ev.text)} chain=${JSON.stringify(chainTexts)}`);
  }
}

const failed = results.filter((entry) => !entry.ok);
console.log(`\nH169 EVENT-COARSEN CHECK ${failed.length === 0 ? 'PASS' : 'FAIL'} ${results.length - failed.length}/${results.length}`);
process.exit(failed.length === 0 ? 0 : 1);
