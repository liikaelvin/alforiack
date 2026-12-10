#!/usr/bin/env node
/**
 * app/scripts/h170-covered-floor-check.mjs —— 〔H170〕覆盖二分下界的判据①②③④⑤（自写仪器；只读 `app/dist/**`）
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h170-covered-floor-check.mjs      # 末行 H170 COVERED-FLOOR CHECK PASS，exit 0
 *
 * 判据（对照 `app/reports/h170-covered-floor.md`）：
 *   ① 被 1 个点罩住的细节 ⇒ L=0.50；无点罩住的 ⇒ L=0.20（两条读数都打印，且各有一条**独立算式**复算）
 *   ② 同 `elapsedSeconds` 下，未被覆盖的 `▓` 占比**明显更高**（1h／1d 两组对照）
 *   ③ 事件点总数：基线库 292 → 新数（门槛后），并给「撤／留」计数
 *   ④ 覆盖记账仍成立：被覆盖细节「至少一个点」比例**不降**（前后两组），且每云成员并集＝云内细节集
 *   ⑤ 点被撤除后该细节 L 回到 0.20（夹具 ＋ 读数）
 *
 * 纪律：不自证——①⑤ 的读数除走产品 `retentionOf` 外，另按参数件原值**手算一遍**幂律下界；
 * ③ 的「门槛前事件数」也用**独立并查集**重算（不调 `describeSceneEvents` 的事后读数）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const rc = await import(dist('core/numeric/retention-curve.js'));
const rp = await import(dist('core/numeric/retention-params.js'));
const pl = await import(dist('core/subconscious/detail-forgetting-payload.js'));
const dme = await import(dist('core/subconscious/detail-m-erosion.js'));
const model = await import(dist('core/subconscious/model.js'));
const act = await import(dist('core/subconscious/activation-stack.js'));
const layers = await import(dist('core/subconscious/layers.js'));
const evp = await import(dist('core/subconscious/event-points.js'));
const prune = await import(dist('core/subconscious/prune.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}${detail === undefined ? '' : ` :: ${detail}`}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
function thrown(fn) {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
}
const pct = (x) => `${(x * 100).toFixed(2)}%`;

/** 参数件原值（**独立读取**，不经 `retentionOf`）：①⑤ 的手算就靠它）。 */
const RAW = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', 'retention-params.json'), 'utf8'));
const rawValue = (key) => RAW[key].value;
const params = rp.loadRetentionParams(path.join(ROOT, 'app', 'data', 'retention-params.json'));

/* ───────── 夹具：一条细节 ＋ 两个意群 ＋ （可选）一个绑它的意群点 ───────── */
// 五个意群（按逗号切）⇒ `▓` 占比有足够粒度：整组丢的预算差异才看得出来（2 个意群时两档会撞在同一个整数上）。
const PARTS = ['我答应明天发清单，', '你别催我，', '说好下午，', '他也会来，', '就这样吧。'];
const TEXT = PARTS.join('');
const SENTENCE_ID = 'd-fix';
let CURSOR = 0;
const groups = Object.freeze(PARTS.map((part) => {
  const group = model.makeSenseGroup({
    sentenceId: SENTENCE_ID, start: CURSOR, end: CURSOR + part.length, text: part, t: 0, f: 0, scopes: ['地点=房间'],
  });
  CURSOR += part.length;
  return group;
}));
const detail = model.makeDetail({
  id: SENTENCE_ID,
  text: TEXT,
  t: 0,
  speaker: 'her',
  senseGroupIds: groups.map((group) => `${group.sentenceId}@${String(group.start)}`),
  emotionTags: ['无情绪标签'], // model.ts：无情绪时的标记串（不是情绪维名）
  forgetting: { weight: 0, shock: false, consolidationLevel: '普通' },
});
const payload = pl.makeDetailForgettingPayload({
  detailId: SENTENCE_ID, text: TEXT, weight: 0, emotionTags: ['无情绪标签'], emotionStrength: 0, shock: false,
  consolidationLevel: '普通',
});
const orderOf = groups.map((group) => `${group.sentenceId}@${String(group.start)}`);

/** 覆盖夹具库：一个意群点绑这条细节（⇒ 被覆盖）。 */
function fixtureStore(withPoint) {
  let store = model.createStore();
  store = model.storeAddDetail(store, detail);
  for (const group of groups) store = model.storeAddSenseGroup(store, group);
  if (withPoint) {
    store = model.storeAddPoint(store, model.makeMemoryPoint({
      id: 'sense:d-fix', text: TEXT, level: 'sense', touchpoints: [TEXT],
      bindings: [{ detailId: SENTENCE_ID }], hitCount: 1, seenCount: 1, lastLitAt: 0,
    }));
  }
  return store;
}
const coveredIdsWith = act.coveredDetailIdsOf(fixtureStore(true));
const coveredIdsWithout = act.coveredDetailIdsOf(fixtureStore(false));

/** **独立算式**（不经 `retentionOf`）：`r = L + (1−L)·(1+t/t_eff)^(−b)`，`L` 取参数件原值。 */
function independentRetention(covered, elapsedSeconds) {
  const L = covered ? rawValue('coveredFloor') : rawValue('uncoveredFloor');
  const tEff = rawValue('t0Seconds') * (1 + rawValue('weightCoeff') * 0) * 1; // weight=0、shock=false
  return L + (1 - L) * Math.pow(1 + elapsedSeconds / tEff, -rawValue('powerB'));
}

/* ───────── ① 覆盖 ⇒ 0.50；未覆盖 ⇒ 0.20（两条读数都打印） ───────── */
const L_HOUR = 3600;
const covReading = rc.retentionOf({ params, payload, elapsedSeconds: L_HOUR, covered: coveredIdsWith.has(SENTENCE_ID) });
const uncReading = rc.retentionOf({ params, payload, elapsedSeconds: L_HOUR, covered: coveredIdsWithout.has(SENTENCE_ID) });
console.log(`[①] 被覆盖（点 sense:d-fix 绑着）⇒ covered=${String(covReading.covered)} L=${covReading.floor} `
  + `r(1h)=${pct(covReading.retention)} m=${covReading.m.toFixed(6)}；手算 r=${independentRetention(true, L_HOUR).toFixed(6)}`);
console.log(`[①] 未被覆盖（同一个库里撤掉该点）⇒ covered=${String(uncReading.covered)} L=${uncReading.floor} `
  + `r(1h)=${pct(uncReading.retention)} m=${uncReading.m.toFixed(6)}；手算 r=${independentRetention(false, L_HOUR).toFixed(6)}`);
check('① 被 1 个点罩住的细节 ⇒ L＝所有者裁定的 0.50，且与参数件原值一致',
  covReading.floor === 0.5 && rawValue('coveredFloor') === 0.5 && covReading.covered === true,
  `floor=${String(covReading.floor)} 参数件=${String(rawValue('coveredFloor'))}`);
check('① 无点罩住的细节 ⇒ L＝0.20，且与参数件原值一致',
  uncReading.floor === 0.2 && rawValue('uncoveredFloor') === 0.2 && uncReading.covered === false,
  `floor=${String(uncReading.floor)} 参数件=${String(rawValue('uncoveredFloor'))}`);
check('① 产品读数与**独立算式**逐位一致（不走 retentionOf 复算，避免自证）',
  Math.abs(covReading.retention - independentRetention(true, L_HOUR)) < 1e-12
  && Math.abs(uncReading.retention - independentRetention(false, L_HOUR)) < 1e-12,
  `covered Δ=${(covReading.retention - independentRetention(true, L_HOUR)).toExponential(2)}；`
  + `uncovered Δ=${(uncReading.retention - independentRetention(false, L_HOUR)).toExponential(2)}`);

/* ───────── ② 同 elapsedSeconds 下，未被覆盖的 `▓` 占比明显更高 ───────── */
function garbleOf(covered, elapsedSeconds) {
  const view = dme.detailMViewOf({
    detail, senseGroups: groups, params, elapsedSeconds, order: orderOf, emotionStrength: 0, covered,
  });
  const chars = [...view.text];
  const garbled = chars.filter((ch) => ch === '▓').length;
  return { view, share: garbled / chars.length, garbled, total: chars.length };
}
const rows = [3600, 86400].map((t) => ({
  t,
  covered: garbleOf(true, t),
  uncovered: garbleOf(false, t),
}));
for (const row of rows) {
  console.log(`[②] t=${row.t}s（${row.t === 3600 ? '1h' : '1d'}）▓占比：被覆盖 ${pct(row.covered.share)}`
    + `（▓ ${row.covered.garbled}/${row.covered.total}，m=${row.covered.view.mReading.m.toFixed(4)}，L=${row.covered.view.mReading.floor}）`
    + ` vs 未被覆盖 ${pct(row.uncovered.share)}`
    + `（▓ ${row.uncovered.garbled}/${row.uncovered.total}，m=${row.uncovered.view.mReading.m.toFixed(4)}，L=${row.uncovered.view.mReading.floor}）`);
}
check('② 1h／1d 两档：未被覆盖的 ▓ 占比都严格更高（且两档的 m 也更高）',
  rows.every((row) => row.uncovered.share > row.covered.share && row.uncovered.view.mReading.m > row.covered.view.mReading.m),
  rows.map((row) => `t=${row.t}: ${pct(row.covered.share)} < ${pct(row.uncovered.share)}`).join('；'));
check('② 门槛差异来自 L 而非别处（两档 floor 分别为 0.5／0.2，t_eff 与龄期同）',
  rows.every((row) => row.covered.view.mReading.floor === 0.5 && row.uncovered.view.mReading.floor === 0.2),
  rows.map((row) => `${row.covered.view.mReading.floor}/${row.uncovered.view.mReading.floor}`).join(' '));

/* ───────── ⑤ 点被撤除 ⇒ 该细节 L 回到 0.20（夹具 ＋ 读数） ───────── */
const withPoint = fixtureStore(true);
const beforeRetire = act.coveredDetailIdsOf(withPoint).has(SENTENCE_ID);
const sunk = layers.sinkPoints(withPoint, ['sense:d-fix']).store;
const retiredIds = act.coveredDetailIdsOf(sunk);
const afterRetire = retiredIds.has(SENTENCE_ID);
const afterReading = rc.retentionOf({ params, payload, elapsedSeconds: L_HOUR, covered: afterRetire });
console.log(`[⑤] 撤点前 covered=${String(beforeRetire)}（点 ${withPoint.points.length} 个）⇒ 撤点后 covered=${String(afterRetire)}`
  + `（点 ${sunk.points.length} 个），L=${afterReading.floor}，r(1h)=${pct(afterReading.retention)}；`
  + `手算 r=${independentRetention(false, L_HOUR).toFixed(6)}`);
check('⑤ 撤除该点后：封面名册里没有这条细节、L 回到 0.20、读数与 uncovered 一致',
  beforeRetire === true && afterRetire === false && afterReading.floor === 0.2
  && afterReading.retention === uncReading.retention,
  `before=${String(beforeRetire)} after=${String(afterRetire)} L=${String(afterReading.floor)}`);

/* ───────── 负控制：覆盖事实缺／坏必须真抛（不兜底） ───────── */
const noCovered = thrown(() => rc.retentionOf({ params, payload, elapsedSeconds: 60 }));
const badCovered = thrown(() => rc.retentionOf({ params, payload, elapsedSeconds: 60, covered: 'yes' }));
const badFloors = thrown(() => rc.requireRetentionParams({ ...params, coveredFloor: 0.2, uncoveredFloor: 0.2 }));
const noRuling = thrown(() => {
  const copy = { ...RAW };
  delete copy.coveredFloor;
  const scratch = path.join(ROOT, '_tmp', 'h170-params-missing-coveredFloor.json');
  fs.mkdirSync(path.dirname(scratch), { recursive: true });
  fs.writeFileSync(scratch, JSON.stringify(copy));
  return rp.loadRetentionParams(scratch);
});
check('NC-1 不给覆盖事实 ⇒ 抛且点名 mem.retention_floor_covered_binary',
  noCovered !== null && noCovered.includes('mem.retention_floor_covered_binary'), String(noCovered));
check('NC-2 覆盖事实非布尔 ⇒ 抛', badCovered !== null && badCovered.includes('覆盖事实'), String(badCovered));
check('NC-3 coveredFloor 不大于 uncoveredFloor ⇒ 抛', badFloors !== null && badFloors.includes('uncoveredFloor < coveredFloor'), String(badFloors));
check('NC-4 参数件缺 coveredFloor ⇒ 抛并点名键', noRuling !== null && noRuling.includes('coveredFloor'), String(noRuling));

/* ───────── ③④ 基线库：事件数（门槛前 → 门槛后）＋ 覆盖记账 ───────── */
const STORE = path.join(ROOT, '_tmp', 'h161', 'after600-final', 'store.json');
const sha = (await import('node:crypto')).createHash('sha256').update(fs.readFileSync(STORE)).digest('hex');
const base = JSON.parse(fs.readFileSync(STORE, 'utf8')).store;
console.log(`[③④] 基线库 ${path.relative(ROOT, STORE)}（sha256=${sha.slice(0, 16)}…）details=${base.details.length} scenes=${base.scenes.length}`);

/** **独立并查集**重算「门槛前」的事件数（不调 `describeSceneEvents`，避免拿它自己的读数自证）。 */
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
const codeSort = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byId = new Map(base.details.map((item) => [item.id, item]));
const isStart = (item) => TABLES.Q.test(item.text) || TABLES.PROMISE.test(item.text);
function ungatedCounts() {
  let events = 0;
  let singleMember = 0;
  let clouds = 0;
  for (const scene of base.scenes) {
    const items = scene.detailIds.map((id) => byId.get(id)).filter(Boolean).sort((a, b) => a.t - b.t || codeSort(a.id, b.id));
    if (items.length === 0) continue;
    clouds += 1;
    const parent = items.map((_, index) => index);
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    for (let i = 0; i < items.length; i += 1) {
      let j = i + 1;
      while (j < items.length && items[j].speaker === items[i].speaker) j += 1;
      if (j >= items.length) continue;
      if (kindsOf(items[i], items[j]).length === 0) continue;
      const a = find(i); const b = find(j);
      if (a !== b) parent[a] = b;
    }
    const groupsOfDsu = new Map();
    items.forEach((item, index) => { const root = find(index); groupsOfDsu.set(root, [...(groupsOfDsu.get(root) ?? []), item]); });
    const chainComps = [...groupsOfDsu.values()].filter((group) => group.some(isStart));
    const kept = Math.min(chainComps.length, evp.EVENT_MAX_PER_SCENE);
    const cloudEvents = chainComps.length === 0 ? 1 : kept;
    events += cloudEvents;
    // 逐条链的成员数（残留／被挤掉链的并入要到事件层才知道 ⇒ 这里只给「单成员候选链」的计数）
    singleMember += chainComps.filter((group) => group.length < 2).length;
  }
  return { events, singleMember, clouds };
}
const ungated = ungatedCounts();
const now = Math.max(...base.details.map((item) => item.t)) + 1;
const grown = evp.growSceneEvents(base, { now });
const gatedCounts = (() => {
  let events = 0;
  const singleMemberEvents = [];
  let clouds = 0;
  const violations = [];
  for (const scene of grown.store.scenes) {
    const list = evp.describeSceneEvents(grown.store, scene.id);
    if (list.length === 0) continue;
    clouds += 1;
    events += list.length;
    for (const event of list) if (event.memberDetailIds.length < 2) singleMemberEvents.push({ sceneId: scene.id, memberDetailIds: event.memberDetailIds });
    const all = new Set(scene.detailIds);
    const seen = new Set();
    for (const event of list) for (const id of event.memberDetailIds) {
      if (!all.has(id)) violations.push(`成员不在云内:${scene.id}:${id}`);
      if (seen.has(id)) violations.push(`成员重复归属:${scene.id}:${id}`);
      seen.add(id);
    }
    for (const id of all) if (!seen.has(id)) violations.push(`漏覆盖:${scene.id}:${id}`);
  }
  return { events, singleMember: singleMemberEvents.length, singleMemberEvents, clouds, violations };
})();
const coveredBy = (store) => {
  const set = new Set();
  for (const point of store.points.filter((item) => item.level === 'sentence')) {
    for (const id of prune.boundDetailIds(store, point.id)) set.add(id);
  }
  return set;
};
const coveredBefore = coveredBy(base);
const coveredAfter = coveredBy(grown.store);
console.log(`[③] 事件数：门槛前（独立并查集重算）＝${ungated.events}（云 ${ungated.clouds}／单成员候选链 ${ungated.singleMember}）`
  + ` → 门槛后（产品 describeSceneEvents）＝${gatedCounts.events}（云 ${gatedCounts.clouds}／撤 ${ungated.events - gatedCounts.events}）`);
console.log(`[④] 被事件点覆盖的细节：基线库现有句点 ${pct(coveredBefore.size / base.details.length)}（${coveredBefore.size}/${base.details.length}）`
  + ` → 长出的库 ${pct(coveredAfter.size / base.details.length)}（${coveredAfter.size}/${base.details.length}）；`
  + `覆盖分区 violations=${gatedCounts.violations.length}；单细节事件残留=${gatedCounts.singleMember}`);
check('③ 事件点总数下降（门槛后 < 门槛前），且下降量不超过单成员候选链数',
  gatedCounts.events < ungated.events && ungated.events - gatedCounts.events <= ungated.singleMember,
  `${ungated.events} → ${gatedCounts.events}（−${ungated.events - gatedCounts.events}；候选链 ${ungated.singleMember}）`);
const lonelyClouds = gatedCounts.singleMemberEvents.filter((event) => {
  const scene = grown.store.scenes.find((item) => item.id === event.sceneId);
  return scene.detailIds.length !== 1;
});
check('③ 残留的单成员事件只出现在「整朵云只有 1 条细节」的云里（否则必须并进多成员事件）',
  lonelyClouds.length === 0,
  `残留 ${gatedCounts.singleMember} 个；不满足前提的 ${lonelyClouds.length} 个：`
  + JSON.stringify(lonelyClouds.slice(0, 3).map((event) => `${event.sceneId}/${event.memberDetailIds.length}`)));
check('④ 覆盖记账仍成立：每云成员并集＝云内细节集（无漏覆盖／无重复归属）',
  gatedCounts.violations.length === 0, gatedCounts.violations.slice(0, 3).join(' | '));
check('④ 被覆盖细节「至少一个点」比例不降（门槛前后同一基线库）',
  coveredAfter.size >= coveredBefore.size,
  `${coveredBefore.size} → ${coveredAfter.size}（分母 ${base.details.length}）`);

if (problems.length > 0) {
  for (const problem of problems) console.error(`H170 COVERED-FLOOR FAIL ${problem}`);
  process.exit(1);
}
console.log(`H170 COVERED-FLOOR CHECK PASS checks=${checks}（①0.50/0.20 ②▓ 占比 ③${ungated.events}→${gatedCounts.events} ④${coveredBefore.size}→${coveredAfter.size}/${base.details.length} ⑤回落 0.20）`);
process.exit(0);
