#!/usr/bin/env node
/**
 * app/scripts/h172-topic-check.mjs —— H172「话题层（实时侧）」的**行为单测＋负控制＋读数探针**。
 *
 * 判据面（默认模式：只读 `app/dist`，不跑批、不碰产品状态；临时件只落 `_tmp/h172/`）：
 *   T0 形状｜`createStore().topics` 是冻结空数组；四键裸 Store 仍被 `assertStore` 接受（旧库）；
 *          多一个未知键必须打红；`makeTopic` 坏 `state`／重复别名必须打红；`storeWithTopics` 重复 id 打红。
 *   T1 同名 3 次｜5 个事件夹具里 f1/f2/f3 取到同一名词「会议室」⇒ **只建 1 条话题**、指向 3 个事件、`hits=3`。
 *   T2 重叠 ≥2｜f4 名字「代码」与已有话题名不同，但与话题 `name/aliases` 重叠 2 个 ⇒ 指向同一条（给重叠词）。
 *   T3 负控制｜f5 名字与触点都不同 ⇒ 新建第 2 条（证明 T1 不是恒指向）。
 *   T4 负控制｜f6 只与已有话题重叠 **1** 个 ⇒ 必须新建（证明 T2 的门是 ≥2，不是 ≥1）。
 *   T5 跳过｜f7 触点里一个名词都取不到 ⇒ 不建话题（不硬造）。
 *   T6 幂等｜同一事件再登记 ⇒ `skipped-already-indexed`，`hits` 不变、指向不重复。
 *   T7 查询｜`topicsOfEvent`／`eventsOfTopic` 按主键取列表；未知 id ⇒ 空数组；
 *          查询路径**不读** `store.points/scenes/details/senseGroups`（Proxy 真报错）；
 *          200 / 20 000 条话题上各跑 5 000 次，比值 < 2（证明不随 N 长）。
 *   T8 实时侧接线｜`wireTurnEnd({ topicPosOf })` 走真实回合末写入口 ⇒ 落盘 store 里有 1 条话题、指向 1 个事件；
 *          第二轮（同句＝全重复）不重复加 `hits`；**不给** `topicPosOf` 的同一路径 ⇒ 话题数 0（跳过）。
 *   T9 旧库｜真实 `state.json` 的**拷贝**（无 `topics` 键）⇒ `readSubconsciousState` 不抛、`storeTopics` 为 0 条；
 *          `subconsciousStateText` 回写不抛且形如 `{"store":{"topics":[]}}`。
 *
 * 用法：node app/scripts/h172-topic-check.mjs
 * 退出码：0＝全 PASS，1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
// 数据件里有以进程 cwd 解析的既有件（`growth.ts` 的 PRESET_AXIS_FILE）⇒ 先把 cwd 固定到工作区根。
process.chdir(ROOT);

const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const {
  assertStore, assertTopic, createStore, makeMemoryPoint, makeTopic,
  storeAddPoint, storeTopics, storeWithTopics,
} = await import(dist('core/subconscious/model.js'));
const { indexTopics, nounFormsOf, topicsOfEvent, eventsOfTopic } = await import(dist('core/subconscious/topic-index.js'));
const {
  installSubconsciousIo, readSubconsciousState, subconsciousStateText,
} = await import(dist('core/subconscious/state-file.js'));
const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));
const { loadGrowthParams } = await import(dist('core/memory/growth.js'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
function throws(fn) {
  try { fn(); return false; } catch { return true; }
}

// ── 词性表（复用既有数据件；先证明夹具用的词形确实是 n*）────────────────────────
const dictionary = loadTokenDictionary(path.join(ROOT, 'app/data/token-dictionary.json'));
const posOf = posByForm(dictionary);
for (const form of ['会议室', '天气', '代码', '电脑', '项目', '数据']) {
  check(`词性表：${form} 是 n*`, typeof posOf.get(form) === 'string' && posOf.get(form).startsWith('n'), posOf.get(form));
}
check('nounFormsOf 取到 [会议室,天气]', JSON.stringify(nounFormsOf(['会议室里天气不错'], posOf)) === JSON.stringify(['会议室', '天气']), nounFormsOf(['会议室里天气不错'], posOf));
check('nounFormsOf 取不到名词 ⇒ 空', nounFormsOf(['嗯好'], posOf).length === 0, nounFormsOf(['嗯好'], posOf));

// ── T0 Store／Topic 形状 ─────────────────────────────────────────────────────
const empty = createStore();
check('T0 createStore().topics 为空且冻结', Array.isArray(empty.topics) && empty.topics.length === 0 && Object.isFrozen(empty.topics));
const bare = Object.freeze({ details: [], senseGroups: [], points: [], scenes: [] });
check('T0 四键裸 Store（旧库）仍被 assertStore 接受', !throws(() => assertStore(bare)) && storeTopics(bare).length === 0);
check('T0 多一个未知键被 assertStore 打红', throws(() => assertStore({ ...bare, extra: 1 })));
check('T0 makeTopic 坏 state 打红', throws(() => makeTopic({ id: 'tp:x', name: 'x', aliases: [], eventPointIds: [], firstAt: 0, lastAt: 0, hits: 1, state: 'bad' })));
check('T0 makeTopic 重复别名打红', throws(() => makeTopic({ id: 'tp:x', name: 'x', aliases: ['a', 'a'], eventPointIds: [], firstAt: 0, lastAt: 0, hits: 1, state: 'open' })));
const okTopic = makeTopic({ id: 'tp:会议室', name: '会议室', aliases: ['天气'], eventPointIds: ['evt:a'], firstAt: 1, lastAt: 2, hits: 1, state: 'open' });
check('T0 makeTopic 后冻结', Object.isFrozen(okTopic) && Object.isFrozen(okTopic.eventPointIds));
check('T0 storeWithTopics 重复 id 打红', throws(() => storeWithTopics(empty, [okTopic, okTopic])));
check('T0 assertTopic 接受合法话题', !throws(() => assertTopic(okTopic)));

// ── T1–T6 五个事件夹具 ＋ 负控制 ─────────────────────────────────────────────
const FIXTURES = [
  { id: 'evt:f1', touchpoints: ['会议室里天气不错'] },
  { id: 'evt:f2', touchpoints: ['会议室安排在下午'] },
  { id: 'evt:f3', touchpoints: ['又去会议室'] },
  { id: 'evt:f4', touchpoints: ['写代码前先看会议室', '天气不错'] },
  { id: 'evt:f5', touchpoints: ['电脑里存着项目数据'] },
];
const NOW0 = 1767614400;
let fixtureStore = createStore();
for (const [index, fixture] of FIXTURES.entries()) {
  fixtureStore = storeAddPoint(fixtureStore, makeMemoryPoint({
    id: fixture.id,
    text: fixture.touchpoints.join(' '),
    level: 'sentence',
    touchpoints: fixture.touchpoints,
    bindings: [{ pointId: `sense:${fixture.id}` }],
    hitCount: 1,
    seenCount: 1,
    lastLitAt: NOW0 + index,
  }));
}
const points = new Map(fixtureStore.points.map((point) => [point.id, point]));

// T1：f1/f2/f3 同名 3 次
const round1 = indexTopics(fixtureStore, { now: NOW0, posOf, eventPoints: [points.get('evt:f1'), points.get('evt:f2'), points.get('evt:f3')] });
check('T1 同名 3 次 ⇒ 只建 1 条话题', round1.topics.length === 1, round1.topics.length);
check('T1 指向 3 个事件', round1.topics[0]?.eventPointIds.length === 3, round1.topics[0]?.eventPointIds);
check('T1 hits=3', round1.topics[0]?.hits === 3, round1.topics[0]?.hits);
check('T1 话题名＝会议室、别名＝天气', round1.topics[0]?.name === '会议室' && JSON.stringify(round1.topics[0]?.aliases) === JSON.stringify(['天气']));
check('T1 三条决策：1 created ＋ 2 pointed-existing',
  JSON.stringify(round1.decisions.map((d) => d.outcome)) === JSON.stringify(['created', 'pointed-existing', 'pointed-existing']),
  round1.decisions.map((d) => d.outcome));
check('T1 topicsOfEvent(f2) 取到同一条', topicsOfEvent(round1.store, 'evt:f2').length === 1 && topicsOfEvent(round1.store, 'evt:f2')[0]?.id === 'tp:会议室');
check('T1 eventsOfTopic(tp:会议室) 按登记序＝f1,f2,f3',
  JSON.stringify(eventsOfTopic(round1.store, 'tp:会议室')) === JSON.stringify(['evt:f1', 'evt:f2', 'evt:f3']),
  eventsOfTopic(round1.store, 'tp:会议室'));

// T2：f4 名字不同、重叠 2 ⇒ 指向同一话题
const round2 = indexTopics(round1.store, { now: NOW0 + 10, posOf, eventPoints: [points.get('evt:f4')] });
check('T2 重叠 2 ⇒ 不新建（话题仍 1 条）', round2.topics.length === 1, round2.topics.length);
check('T2 决策＝pointed-by-overlap', round2.decisions[0]?.outcome === 'pointed-by-overlap', round2.decisions[0]?.outcome);
check('T2 事件名＝代码（与话题名不同）', round2.decisions[0]?.name === '代码', round2.decisions[0]?.name);
check('T2 重叠词＝会议室,天气', JSON.stringify(round2.decisions[0]?.evidence) === JSON.stringify(['会议室', '天气']), round2.decisions[0]?.evidence);
check('T2 指向累计 4 个事件、hits=4', round2.topics[0]?.eventPointIds.length === 4 && round2.topics[0]?.hits === 4,
  { events: round2.topics[0]?.eventPointIds.length, hits: round2.topics[0]?.hits });

// T3：f5 名字与触点都不同 ⇒ 新建
const round3 = indexTopics(round2.store, { now: NOW0 + 20, posOf, eventPoints: [points.get('evt:f5')] });
check('T3 负控制：名字与触点都不同 ⇒ 新建第 2 条', round3.topics.length === 2 && round3.decisions[0]?.outcome === 'created', round3.topics.length);

// T4：f6 只重叠 1 个 ⇒ 必须新建（门是 ≥2）
const evtF6 = makeMemoryPoint({ id: 'evt:f6', text: '代码和电脑', level: 'sentence', touchpoints: ['代码和电脑'], bindings: [{ pointId: 'sense:evt:f6' }], hitCount: 1, seenCount: 1, lastLitAt: NOW0 + 30 });
const round4 = indexTopics(round3.store, { now: NOW0 + 30, posOf, eventPoints: [evtF6] });
check('T4 负控制：只重叠 1 个 ⇒ 仍新建（不是 ≥1 就指向）', round4.topics.length === 3 && round4.decisions[0]?.outcome === 'created',
  { topics: round4.topics.length, outcome: round4.decisions[0]?.outcome });

// T5：f7 一个名词都取不到 ⇒ 跳过
const evtF7 = makeMemoryPoint({ id: 'evt:f7', text: '嗯好', level: 'sentence', touchpoints: ['嗯好'], bindings: [{ pointId: 'sense:evt:f7' }], hitCount: 1, seenCount: 1, lastLitAt: NOW0 + 40 });
const round5 = indexTopics(round4.store, { now: NOW0 + 40, posOf, eventPoints: [evtF7] });
check('T5 取不到名词 ⇒ skipped-no-noun、话题数不变', round5.decisions[0]?.outcome === 'skipped-no-noun' && round5.topics.length === 3,
  { outcome: round5.decisions[0]?.outcome, topics: round5.topics.length });

// T6：幂等
const beforeHits = round5.topics[0]?.hits;
const round6 = indexTopics(round5.store, { now: NOW0 + 50, posOf, eventPoints: [points.get('evt:f1')] });
check('T6 同一事件再登记 ⇒ skipped-already-indexed', round6.decisions[0]?.outcome === 'skipped-already-indexed', round6.decisions[0]?.outcome);
check('T6 hits 不变、指向不重复', round6.topics[0]?.hits === beforeHits && round6.topics[0]?.eventPointIds.length === 4,
  { hits: round6.topics[0]?.hits, events: round6.topics[0]?.eventPointIds.length });

// ── T7 查询：主键取列表、不扫全库、耗时与 N 无关 ─────────────────────────────
check('T7 topicsOfEvent 未知 id ⇒ 空数组', topicsOfEvent(round6.store, 'evt:none').length === 0);
check('T7 eventsOfTopic 未知话题 ⇒ 空数组', eventsOfTopic(round6.store, 'tp:none').length === 0);
const guard = new Proxy({ topics: round6.topics }, {
  get(target, key) {
    if (key === 'topics') return target.topics;
    throw new Error(`查询路径读了 store.${String(key)}（禁止全库扫）`);
  },
});
check('T7 查询只读 topics（Proxy 对 points/scenes/... 抛）',
  !throws(() => topicsOfEvent(guard, 'evt:f1')) && !throws(() => eventsOfTopic(guard, 'tp:会议室')) && topicsOfEvent(guard, 'evt:f1').length === 1);

function benchStore(count) {
  const topics = Array.from({ length: count }, (_, index) => makeTopic({
    id: `tp:t${index}`,
    name: `名词${index}`,
    aliases: [],
    eventPointIds: [index === 0 ? 'evt:one' : `evt:t${index}`],
    firstAt: index,
    lastAt: index,
    hits: 1,
    state: 'open',
  }));
  return storeWithTopics(createStore(), topics);
}
function bench(store, id) {
  topicsOfEvent(store, id); // 预热（索引建一次）
  let best = Infinity;
  for (let round = 0; round < 3; round += 1) {
    const started = performance.now();
    for (let index = 0; index < 5000; index += 1) topicsOfEvent(store, id);
    const elapsed = performance.now() - started;
    if (elapsed < best) best = elapsed;
  }
  return best;
}
const store200 = benchStore(200);
const store20000 = benchStore(20000);
const ms200 = bench(store200, 'evt:one');
const ms20000 = bench(store20000, 'evt:one');
const ratio = ms20000 / ms200;
check('T7 20 000 条 vs 200 条：5 000 次查询耗时比值 < 2', ratio < 2, { ms200: Number(ms200.toFixed(3)), ms20000: Number(ms20000.toFixed(3)), ratio: Number(ratio.toFixed(3)) });
console.log(`READ QUERY topics=200 calls=5000 ms=${ms200.toFixed(3)} perCall_us=${((ms200 / 5000) * 1000).toFixed(3)}`);
console.log(`READ QUERY topics=20000 calls=5000 ms=${ms20000.toFixed(3)} perCall_us=${((ms20000 / 5000) * 1000).toFixed(3)} ratio=${ratio.toFixed(3)}`);
check('T7 20 000 条库上取列表仍是 1 条', topicsOfEvent(store20000, 'evt:one').length === 1);

// ── T8 实时侧接线：真实回合末写入口 wireTurnEnd ──────────────────────────────
const { wireTurnEnd } = await import(dist('core/subconscious/turn-write.js'));
const TMP = path.join(ROOT, '_tmp/h172');
fs.mkdirSync(TMP, { recursive: true });
const turnStateFile = path.join(TMP, 'turn-state.json');
let lastWritten = null;
installSubconsciousIo({
  writeMemoryState(file, text) {
    fs.writeFileSync(file, text);
    lastWritten = { file, text };
    return { kind: 'memory', path: file, chars: text.length, seq: null };
  },
  appendWireLog(file, text) {
    return { kind: 'wire-log', path: file, chars: text.length, seq: null };
  },
  appendShadowLog(file, text) {
    return { kind: 'shadow-log', path: file, chars: text.length, seq: null };
  },
});
const growthParams = loadGrowthParams(path.join(ROOT, 'app/data/growth-params.json'));
const turnSentences = [
  { text: '我答应明天和朋友见面', speaker: '她' },
  { text: '好', speaker: '用户' },
];
fs.rmSync(turnStateFile, { force: true });
wireTurnEnd({
  stateFile: turnStateFile, now: NOW0, sentences: turnSentences, interrupted: false,
  activatedThisRound: [], growthParams, topicPosOf: posOf,
});
const written1 = JSON.parse(lastWritten.text);
check('T8 实时路径：落盘 store 有 1 条话题', Array.isArray(written1.store.topics) && written1.store.topics.length === 1,
  written1.store.topics?.length);
const writtenTopic = written1.store.topics?.[0];
const eventIds = written1.store.points.filter((point) => point.level === 'sentence' && point.id.startsWith('evt:')).map((point) => point.id);
check('T8 话题指向本轮新长出的事件点', writtenTopic?.eventPointIds.length === 1 && eventIds.includes(writtenTopic?.eventPointIds[0]),
  { topic: writtenTopic?.id, name: writtenTopic?.name, points: writtenTopic?.eventPointIds, eventIds });
check('T8 话题名为词性表里的名词（朋友）', writtenTopic?.name === '朋友', writtenTopic?.name);
const hitsAfterFirst = writtenTopic?.hits;
wireTurnEnd({
  stateFile: turnStateFile, now: NOW0, sentences: turnSentences, interrupted: false,
  activatedThisRound: [], growthParams, topicPosOf: posOf,
});
const written2 = JSON.parse(lastWritten.text);
check('T8 第二轮（全重复）不重复加 hits', written2.store.topics?.length === 1 && written2.store.topics[0]?.hits === hitsAfterFirst,
  { topics: written2.store.topics?.length, hits: written2.store.topics?.[0]?.hits });
const skipStateFile = path.join(TMP, 'turn-state-no-topic.json');
fs.rmSync(skipStateFile, { force: true });
wireTurnEnd({
  stateFile: skipStateFile, now: NOW0 + 120, sentences: turnSentences, interrupted: false,
  activatedThisRound: [], growthParams,
});
const written3 = JSON.parse(lastWritten.text);
check('T8 不给 topicPosOf ⇒ 跳过登记（话题数 0）', Array.isArray(written3.store.topics) && written3.store.topics.length === 0,
  written3.store.topics?.length);

// ── T9 旧库（无 topics）读取不抛 ────────────────────────────────────────────
const oldSource = path.join(ROOT, 'app/runtime/subconscious/state.json');
check('T9 旧库样本存在（只读）', fs.existsSync(oldSource), oldSource);
const oldCopy = path.join(TMP, 'state-old-copy.json');
fs.copyFileSync(oldSource, oldCopy);
const rawOld = JSON.parse(fs.readFileSync(oldCopy, 'utf8'));
check('T9 拷贝确实没有 store.topics 键', !Object.prototype.hasOwnProperty.call(rawOld.store ?? {}, 'topics'));
let oldState = null;
check('T9 readSubconsciousState（无 topics）不抛', !throws(() => { oldState = readSubconsciousState(oldCopy); }));
check('T9 旧库归一化 ⇒ storeTopics 为 0 条', oldState !== null && storeTopics(oldState.store).length === 0);
check('T9 storeTopics 已归一为冻结空数组', oldState !== null && Array.isArray(oldState.store.topics) && Object.isFrozen(oldState.store.topics));
let oldText = null;
check('T9 subconsciousStateText 回写不抛', !throws(() => { oldText = subconsciousStateText(oldState); }));
const reParsed = JSON.parse(oldText);
check('T9 回写形如 store.topics=[]', Array.isArray(reParsed.store.topics) && reParsed.store.topics.length === 0);

// ── 汇总 ───────────────────────────────────────────────────────────────────
const failed = results.filter((entry) => !entry.ok);
console.log(`\nH172 TOPIC CHECK ${failed.length === 0 ? 'PASS' : 'FAIL'} ${results.length - failed.length}/${results.length}`);
process.exit(failed.length === 0 ? 0 : 1);
