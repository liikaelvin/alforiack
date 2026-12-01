#!/usr/bin/env node
/**
 * app/scripts/h170-gate-check.mjs —— 〔H170·所有者裁定①〕**单细节不建点**门槛的单测（自写；只读 `app/dist/**`）
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h170-gate-check.mjs      # 末行 H170 GATE CHECK PASS，exit 0
 *
 * 覆盖的断言（对应派单判据与 `PLAN-run-mw9bvmdi-dm3g.md` §1 T2 的验证项）：
 *   G1 只罩 1 条细节的候选事件**不建**（事件点不存在，且不再是任何事件的起点）
 *   G2 它的成员被**并有**进本云幸存的多成员事件（覆盖并集不变：每云成员并集＝云内细节集）
 *   G3 整朵云没有 ≥2 成员事件可承接 ⇒ **保留 1 个**（不是撤到 0，覆盖不降）
 *   G4 幂等：同库重算两次，`sentence` 点 id 集逐字相同、第二次全 `exists`
 *   G5 负控制：①「门槛去掉就该多一个事件」（用独立并查集数出的门槛前事件数 > 门槛后）；
 *      ②「成员不并有就会漏覆盖」（把并有进来的成员摘掉 ⇒ 分区判据必须红）；
 *      ③「没有过切」（2 条细节的链仍建成事件，没被门槛误伤）
 */
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;
const model = await import(dist('core/subconscious/model.js'));
const evp = await import(dist('core/subconscious/event-points.js'));
const layers = await import(dist('core/subconscious/layers.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}${detail === undefined ? '' : ` :: ${detail}`}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}

let T = 1767614400;
/** 造一朵云：每条 turn 一条细节（＋意群 ＋ 意群层点），全部细节吸进同一朵云（同 h169 的造法）。 */
function seedScene(store, sceneId, turns) {
  let next = store;
  const ids = [];
  for (const turn of turns) {
    const at = turn.t ?? (T += 60);
    next = model.storeAddDetail(next, model.makeDetail({
      id: turn.id, text: turn.text, t: at, speaker: turn.speaker, senseGroupIds: [`${turn.id}#0`],
    }));
    next = model.storeAddSenseGroup(next, model.makeSenseGroup({
      sentenceId: turn.id, start: 0, end: turn.text.length, text: turn.text, t: at, f: 0, scopes: ['地点=房间'],
    }));
    next = model.storeAddPoint(next, model.makeMemoryPoint({
      id: `sense:${turn.id}`, text: turn.text, level: 'sense', touchpoints: [turn.text],
      bindings: [{ detailId: turn.id }], hitCount: 1, seenCount: 1, lastLitAt: at,
    }));
    ids.push(turn.id);
  }
  return model.storeAddScene(next, model.makeScene({ id: sceneId, opensAt: turns[0].t, marks: ['地点=房间'], detailIds: ids }));
}
const sentencePointIds = (store) => store.points.filter((point) => point.level === 'sentence').map((point) => point.id).sort();
/** 覆盖分区：云内每条细节**恰好**属于一个事件的成员集（并集全、互不交）。 */
function partitionIssues(store, sceneId, events) {
  const scene = store.scenes.find((item) => item.id === sceneId);
  const all = new Set(scene.detailIds);
  const seen = new Set();
  const issues = [];
  for (const event of events) {
    for (const id of event.memberDetailIds) {
      if (!all.has(id)) issues.push(`成员不在云内:${id}`);
      if (seen.has(id)) issues.push(`成员重复归属:${id}`);
      seen.add(id);
    }
  }
  for (const id of all) if (!seen.has(id)) issues.push(`漏覆盖:${id}`);
  return issues;
}
/** 独立并查集（不复用产品读数）：一条链＝云内连通分量。 */
function componentsOf(store, sceneId) {
  const scene = store.scenes.find((item) => item.id === sceneId);
  const byId = new Map(store.details.map((item) => [item.id, item]));
  const items = scene.detailIds.map((id) => byId.get(id)).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const TBL = {
    Q: /([？?]|吗|么|怎么|为什么|哪儿|谁|多少|什么)/,
    NEG: /^(不|没|不是|别|也不是|没有|不会|不行)/,
    AGREE: /^(对|是|嗯|行|好|就是|是的|对啊|没错)/,
    SAME: /(也是|一样|确实|同样)/,
    PROMISE: /(答应|说好|保证|会|明天|回头|等下|等我|一定|约好)/,
    BROKEN: /^(没|忘)|(迟到|晚|拖|改口|算了|取消|又不)/,
    DONE: /(给了|到了|发了|做了|好了|办完|搞定|送来|解决|成了|结束|完事)/,
  };
  const hasEdge = (prev, cur) => {
    if (prev.speaker === cur.speaker) return false;
    let hit = false;
    if (TBL.Q.test(prev.text)) hit = true;
    if (TBL.PROMISE.test(prev.text) && (TBL.BROKEN.test(cur.text) || TBL.DONE.test(cur.text))) hit = true;
    if (TBL.AGREE.test(cur.text) || TBL.SAME.test(cur.text) || TBL.NEG.test(cur.text)) hit = true;
    return hit;
  };
  const parent = items.map((_, index) => index);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (let i = 0; i < items.length; i += 1) {
    let j = i + 1;
    while (j < items.length && items[j].speaker === items[i].speaker) j += 1;
    if (j >= items.length || !hasEdge(items[i], items[j])) continue;
    const a = find(i); const b = find(j);
    if (a !== b) parent[a] = b;
  }
  const groups = new Map();
  items.forEach((item, index) => { const root = find(index); groups.set(root, [...(groups.get(root) ?? []), item]); });
  const isStart = (item) => TBL.Q.test(item.text) || TBL.PROMISE.test(item.text);
  return [...groups.values()].map((group) => ({ ids: group.map((item) => item.id), hasStart: group.some(isStart) }));
}

/* ───────── G1／G2：单成员候选不建、成员并有 ───────── */
// 布局（按 (t,id) 序）：
//   r0 残留（无起链、无边）；m1＋m2 是 2 成员链（承诺→落空）；s3 是**只罩 1 条细节**的候选链（承诺，无回应）。
// 残留 r0 的 t 小于两个候选事件的起点 t ⇒ 按既有「最近」规则并进**第一个**事件（多成员那条），
// 于是 s3 的事件成员集恰好是 1 条 ⇒ 正好命中「单细节不建点」的门槛。
const store1 = seedScene(model.createStore(), 'cloud-gate', [
  { id: 'r0', text: '窗上结了霜', speaker: 'user', t: 100 },
  { id: 'm1', text: '我答应明天发', speaker: 'her', t: 160 },
  { id: 'm2', text: '忘了', speaker: 'user', t: 220 },
  { id: 's3', text: '我明天去公园', speaker: 'her', t: 280 },
]);
const grown1 = evp.growSceneEvents(store1, { now: 999 });
const events1 = evp.describeSceneEvents(grown1.store, 'cloud-gate');
const gatedAwayPointId = evp.eventPointIdOf('cloud-gate', ['s3']);
console.log(`[G1] 事件数＝${events1.length}（成员集 ${events1.map((event) => `[${event.memberDetailIds.join(',')}]`).join(' ')}）`);
check('G1 只罩 1 条细节的候选（s3）不建点：其点 id 不在库里，也没有任何事件以它作起点',
  !grown1.store.points.some((point) => point.id === gatedAwayPointId)
  && !events1.some((event) => event.startDetailId === 's3'),
  `gatedAway=${gatedAwayPointId} 库里有=${String(grown1.store.points.some((point) => point.id === gatedAwayPointId))}`);
check('G1 留下来的事件成员集都 ≥2 条细节（门槛后没有「只罩 1 条」的事件）',
  events1.every((event) => event.memberDetailIds.length >= 2),
  events1.map((event) => event.memberDetailIds.length).join('/'));
const survivor = events1[0];
check('G2 s3 的成员被**并有**进幸存事件（不再有它自己的事件点）',
  survivor !== undefined && ['m1', 'm2', 'r0', 's3'].every((id) => survivor.memberDetailIds.includes(id)),
  JSON.stringify(survivor?.memberDetailIds));
check('G2 覆盖并集不变：云内每条细节恰好属于一个事件（r0／m1／m2／s3 全在）',
  partitionIssues(grown1.store, 'cloud-gate', events1).length === 0,
  partitionIssues(grown1.store, 'cloud-gate', events1).join(' | '));

/* ───────── G3：整朵云没有 ≥2 成员事件可承接 ⇒ 保留 1 个 ───────── */
const store2 = seedScene(model.createStore(), 'cloud-lonely', [
  { id: 'u1', text: '我答应明天发', speaker: 'her', t: 900 },
]);
const grown2 = evp.growSceneEvents(store2, { now: 999 });
const events2 = evp.describeSceneEvents(grown2.store, 'cloud-lonely');
console.log(`[G3] 单细节云：事件数＝${events2.length}（成员 ${JSON.stringify(events2[0]?.memberDetailIds)}）`);
check('G3 无 ≥2 成员事件可承接 ⇒ 保留 1 个（不撤到 0，覆盖不降）',
  events2.length === 1 && grown2.store.points.filter((point) => point.level === 'sentence').length === 1,
  `events=${events2.length} points=${grown2.store.points.filter((point) => point.level === 'sentence').length}`);
check('G3 该细节仍被事件点覆盖', partitionIssues(grown2.store, 'cloud-lonely', events2).length === 0,
  partitionIssues(grown2.store, 'cloud-lonely', events2).join(' | '));

/* ───────── G4：幂等 ───────── */
const ids1 = sentencePointIds(grown1.store);
const grown1b = evp.growSceneEvents(grown1.store, { now: 4321 });
check('G4 重算两次 ⇒ 事件点 id 集逐字相同、第二次全 exists',
  JSON.stringify(ids1) === JSON.stringify(sentencePointIds(grown1b.store))
  && grown1b.decisions.every((decision) => decision.outcome === 'exists'),
  `${ids1.length} vs ${sentencePointIds(grown1b.store).length}；${grown1b.decisions.map((decision) => decision.outcome).join('/')}`);

/* ───────── G5 负控制 ───────── */
// ① 门槛去掉就该多一个事件：独立并查集数出「门槛前」候选（每条含起链 1 个事件，无起云 1 个兜底）。
const comps = componentsOf(grown1.store, 'cloud-gate');
const starts = comps.filter((comp) => comp.hasStart).length;
const ungated = starts === 0 ? 1 : Math.min(starts, evp.EVENT_MAX_PER_SCENE);
check('NC-① 门槛去掉 ⇒ 门槛前事件数（独立并查集）严格更多（2 > 1）',
  ungated === 2 && events1.length === 1, `门槛前候选 ${ungated} → 门槛后 ${events1.length}`);

// ② 成员不并有 ⇒ 分区判据必须红（证明「并有」是承重的，不是摆设）
const broken = events1.map((event) => ({ ...event, memberDetailIds: event.memberDetailIds.filter((id) => id !== 's3') }));
check('NC-② 把并有进来的 s3 摘掉 ⇒ 漏覆盖被打红',
  partitionIssues(grown1.store, 'cloud-gate', broken).length > 0,
  partitionIssues(grown1.store, 'cloud-gate', broken).join(' | '));

// ③ 没有过切：2 条细节的链仍建成事件（t1＋t2 那条链在事件里、成员 ≥2）
check('NC-③ 2 成员链未被门槛误伤（m1／m2 仍在一个事件里，链成员 ≥2）',
  events1.some((event) => event.chainDetailIds.includes('m1') && event.chainDetailIds.includes('m2')),
  JSON.stringify(events1.map((event) => event.chainDetailIds)));

// ④ 库形状：层绑定仍合规（不新增机制的必要条件）
let bindError = null;
try { layers.assertLayerBindings(grown1.store); } catch (error) { bindError = String(error); }
check('G5 门槛后整库仍过 assertLayerBindings', bindError === null, String(bindError));

if (problems.length > 0) {
  for (const problem of problems) console.error(`H170 GATE FAIL ${problem}`);
  process.exit(1);
}
console.log(`H170 GATE CHECK PASS checks=${checks}（单成员候选不建／成员并有／单细节云保留 1 个／幂等／三条负控制）`);
process.exit(0);
