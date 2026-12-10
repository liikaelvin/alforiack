#!/usr/bin/env node
/**
 * app/scripts/h173-topic-sleep-check.mjs —— H173「睡眠整理话题」的**行为单测＋负控制＋读数探针**。
 *
 * 判据面（默认模式：只读 `app/dist`，不跑批、不碰产品状态；不写任何临时件）：
 *   S0 形状｜`Topic.weak` 可选：带／不带都能过 `assertTopic`；`weak` 非布尔、多未知键必须打红；
 *          旧四键裸 Store 仍被 `assertStore` 接受（不因 H173 改坏旧库读取）。
 *   S1 合并①｜名字相同（两条不同 id）⇒ 合成一条：事件指针去重、`hits` 相加、`firstAt` 取早（给数）。
 *   S1b 合并②｜名字不同但**别名互通** ⇒ 同样合并（证明判据是「名字相同**或**别名互通」）。
 *   S1c 负控制｜名字与别名都不相交 ⇒ **不合并**（证明 S1/S1b 不是「见谁都合」）。
 *   S1d 负控制｜保留条的选取＝`firstAt` 最小者（不是「先出现的」也不是随便一条）。
 *   S2 闭合｜同一话题下有「有结果的事件」（`result !== '日常'`）⇒ `closed`；不含 ⇒ `open`（给前后状态）。
 *   S2b 负控制｜只有「日常」事件 ⇒ 仍 `open`（证明门不是「有任何事件就闭合」）。
 *   S3 概念｜事件数 ≥3 且结果类型一致 ⇒ 1 条候选，带 `basedOnEventIds` 与 `counts`（给 `statement` 原文）。
 *   S3b 负控制｜3 条但结果类型混排 ⇒ 不出候选（`skippedConcepts.reason = mixed-results`）。
 *   S3c 负控制｜3 条但全是「日常」⇒ 不出候选（`no-result`）。
 *   S3d 负控制｜3 条里有 1 条结果未知 ⇒ 不出候选（`unresolved-event`，不猜）。
 *   S4 弱话题｜只指向 1 个事件且 `hits === 1` ⇒ `weak: true` 且**仍在表里**（不删）；
 *          2 个事件或 `hits === 2` ⇒ 不标 `weak`（负控制各一条）。
 *   S5 接线｜长睡眠 `settleSleep` 真跑：`reading.topics.topicsBefore/topicsAfter` 与
 *          `state.store.topics` 一致；五步仍是 5 步（没往 `SLEEP_SETTLE_STEPS` 里塞第六步）；
 *          未达长睡眠 ⇒ 空读数、话题一条不动。
 *
 * 用法：node app/scripts/h173-topic-sleep-check.mjs
 * 退出码：0＝全 PASS，1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
// 数据件里有以进程 cwd 解析的既有件 ⇒ 先把 cwd 固定到工作区根（同 h172 的处理）。
process.chdir(ROOT);

const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const {
  assertStore, assertTopic, createStore, makeTopic, storeTopics, storeWithTopics,
} = await import(dist('core/subconscious/model.js'));
const { consolidateTopics, noopTopicSleepReading } = await import(dist('core/subconscious/topic-sleep.js'));
const { settleSleep, SLEEP_SETTLE_STEPS } = await import(dist('core/subconscious/sleep-settle.js'));
const { loadSleepParams } = await import(dist('core/subconscious/sleep-params.js'));
const { emptyState, makeSubconsciousState, subconsciousStateText } = await import(dist('core/subconscious/state-file.js'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
function throws(fn) {
  try { fn(); return false; } catch { return true; }
}

const topic = (id, name, aliases, eventPointIds, firstAt, hits) =>
  makeTopic({ id, name, aliases, eventPointIds, firstAt, lastAt: firstAt, hits, state: 'open' });

const storeOf = (topics) => storeWithTopics(createStore(), topics);
const NONE = new Map();

// ── S0 形状（`weak` 可选键） ─────────────────────────────────────────────────
const strong = topic('tp:会议室', '会议室', ['天气'], ['evt:1'], 100, 1);
const marked = makeTopic({ ...strong, weak: true });
check('S0 无 weak 的老话题仍被 assertTopic 接受', !throws(() => assertTopic(strong)) && !('weak' in strong));
check('S0 带 weak 的话题被接受且冻结', !throws(() => assertTopic(marked)) && marked.weak === true && Object.isFrozen(marked));
check('S0 makeTopic 保留 weak', makeTopic({ ...strong, weak: true }).weak === true);
check('S0 weak 非布尔被打红', throws(() => makeTopic({ ...strong, weak: 'yes' })));
check('S0 话题多一个未知键被打红', throws(() => makeTopic({ ...strong, extra: 1 })));
const bare = Object.freeze({ details: [], senseGroups: [], points: [], scenes: [] });
check('S0 旧四键裸 Store 仍被 assertStore 接受', !throws(() => assertStore(bare)) && storeTopics(bare).length === 0);

// ── S1 合并（名字相同 ⇒ 一条；指针去重／hits 相加／firstAt 取早） ──────────────
const a = topic('tp:a', '会议室', ['天气'], ['evt:e1', 'evt:e2'], 200, 2);
const b = topic('tp:b', '会议室', ['进度'], ['evt:e2', 'evt:e3'], 100, 2);
const s1 = consolidateTopics(storeOf([a, b]), { resultByEventPointId: NONE });
check('S1 名字相同 ⇒ 两条合成 1 条', s1.reading.topicsBefore === 2 && s1.reading.topicsAfter === 1 && s1.topics.length === 1, {
  before: s1.reading.topicsBefore, after: s1.reading.topicsAfter,
});
check('S1 事件指针合并去重（e2 只出现一次）',
  JSON.stringify(s1.topics[0].eventPointIds) === JSON.stringify(['evt:e2', 'evt:e3', 'evt:e1']),
  s1.topics[0].eventPointIds);
check('S1 hits 相加＝4、firstAt 取早＝100',
  s1.topics[0].hits === 4 && s1.topics[0].firstAt === 100,
  { hits: s1.topics[0].hits, firstAt: s1.topics[0].firstAt });
check('S1 别名＝并集去保留名后码位序', JSON.stringify(s1.topics[0].aliases) === JSON.stringify(['天气', '进度']), s1.topics[0].aliases);
check('S1 读数留名（keptId＝firstAt 早的那条）',
  s1.reading.merges.length === 1 && s1.reading.merges[0].keptId === 'tp:b'
  && JSON.stringify(s1.reading.merges[0].mergedIds) === JSON.stringify(['tp:a']),
  s1.reading.merges);

// S1b 别名互通（名字不同）
const c = topic('tp:天气', '天气', [], ['evt:e4'], 300, 1);
const d = topic('tp:温度', '温度', ['天气'], ['evt:e5'], 400, 1);
const s1b = consolidateTopics(storeOf([c, d]), { resultByEventPointId: NONE });
check('S1b 名字不同但别名互通 ⇒ 合并成 1 条',
  s1b.reading.topicsBefore === 2 && s1b.reading.topicsAfter === 1
  && JSON.stringify(s1b.topics[0].eventPointIds) === JSON.stringify(['evt:e4', 'evt:e5']),
  { after: s1b.reading.topicsAfter, ids: s1b.topics[0].eventPointIds });

// S1c 负控制：不生关系就不合并
const e1 = topic('tp:会议室', '会议室', ['天气'], ['evt:e1'], 100, 1);
const e2 = topic('tp:账单', '账单', ['金额'], ['evt:e2'], 100, 1);
const s1c = consolidateTopics(storeOf([e1, e2]), { resultByEventPointId: NONE });
check('S1c 负控制：名字与别名都不相交 ⇒ 不合并（仍 2 条）', s1c.reading.topicsAfter === 2 && s1c.reading.merges.length === 0, s1c.reading.topicsAfter);

// S1d 负控制：保留条＝firstAt 最小者（把顺序颠倒再跑一次，结论不变）
const s1d = consolidateTopics(storeOf([b, a]), { resultByEventPointId: NONE });
check('S1d 负控制：换个输入顺序，保留条仍是 firstAt 最小那条', s1d.reading.merges[0]?.keptId === 'tp:b', s1d.reading.merges[0]?.keptId);

// ── S2 闭合（有结果的事件 ⇒ closed） ────────────────────────────────────────
const daily = { 'evt:e1': '日常', 'evt:e2': '日常' };
const closedStore = storeOf([topic('tp:会议室', '会议室', [], ['evt:e1', 'evt:e2', 'evt:e3'], 100, 3)]);
const openBefore = consolidateTopics(closedStore, { resultByEventPointId: new Map(Object.entries(daily)) });
check('S2 只有日常事件 ⇒ state=open（负控制）',
  openBefore.topics[0].state === 'open' && openBefore.reading.closures.length === 0, openBefore.topics[0].state);
const afterResult = new Map(Object.entries({ ...daily, 'evt:e3': '落空' }));
const closedAfter = consolidateTopics(closedStore, { resultByEventPointId: afterResult });
check('S2 加入「落空」事件 ⇒ state=closed',
  closedAfter.topics[0].state === 'closed'
  && closedAfter.reading.closures.length === 1
  && JSON.stringify(closedAfter.reading.closures[0].decidingEventPointIds) === JSON.stringify(['evt:e3']),
  { state: closedAfter.topics[0].state, closures: closedAfter.reading.closures });

// ── S3 概念候选（≥3 且结果类型一致） ───────────────────────────────────────
const threeStore = storeOf([topic('tp:承诺', '承诺', [], ['evt:e1', 'evt:e2', 'evt:e3'], 100, 3)]);
const allDone = new Map(Object.entries({ 'evt:e1': '兑现', 'evt:e2': '兑现', 'evt:e3': '兑现' }));
const s3 = consolidateTopics(threeStore, { resultByEventPointId: allDone });
check('S3 3 条全兑现 ⇒ 1 条概念候选', s3.reading.concepts.length === 1, s3.reading.concepts);
check('S3 候选带 basedOnEventIds（＝该话题的 3 个事件）',
  JSON.stringify(s3.reading.concepts[0]?.basedOnEventIds) === JSON.stringify(['evt:e1', 'evt:e2', 'evt:e3']),
  s3.reading.concepts[0]?.basedOnEventIds);
check('S3 counts 逐类留数', s3.reading.concepts[0]?.counts['兑现'] === 3 && s3.reading.concepts[0]?.counts['落空'] === 0, s3.reading.concepts[0]?.counts);
console.log(`     S3 statement 原文：${s3.reading.concepts[0]?.statement}`);

// S3b 混排 ⇒ 不出候选
const mixed = new Map(Object.entries({ 'evt:e1': '兑现', 'evt:e2': '兑现', 'evt:e3': '落空' }));
const s3b = consolidateTopics(threeStore, { resultByEventPointId: mixed });
check('S3b 负控制：结果类型混排 ⇒ 无候选（mixed-results）',
  s3b.reading.concepts.length === 0 && s3b.reading.skippedConcepts[0]?.reason === 'mixed-results',
  s3b.reading.skippedConcepts);

// S3c 全日常 ⇒ 不出候选
const s3c = consolidateTopics(threeStore, { resultByEventPointId: new Map(Object.entries({ 'evt:e1': '日常', 'evt:e2': '日常', 'evt:e3': '日常' })) });
check('S3c 负控制：全日常 ⇒ 无候选（no-result）',
  s3c.reading.concepts.length === 0 && s3c.reading.skippedConcepts[0]?.reason === 'no-result',
  s3c.reading.skippedConcepts);

// S3d 1 条结果未知 ⇒ 不出候选（不猜）
const partial = new Map(Object.entries({ 'evt:e1': '兑现', 'evt:e2': '兑现' }));
const s3d = consolidateTopics(threeStore, { resultByEventPointId: partial });
check('S3d 负控制：有事件结果未知 ⇒ 无候选（unresolved-event）',
  s3d.reading.concepts.length === 0 && s3d.reading.skippedConcepts[0]?.reason === 'unresolved-event',
  s3d.reading.skippedConcepts);

// 负控制：只有 2 条（不足 ≥3）⇒ 不出候选
const twoStore = storeOf([topic('tp:承诺', '承诺', [], ['evt:e1', 'evt:e2'], 100, 2)]);
const s3e = consolidateTopics(twoStore, { resultByEventPointId: new Map(Object.entries({ 'evt:e1': '兑现', 'evt:e2': '兑现' })) });
check('S3e 负控制：2 条（<3）⇒ 无候选', s3e.reading.concepts.length === 0 && s3e.reading.skippedConcepts.length === 0, s3e.reading.concepts);

// ── S4 弱话题（只指向 1 个事件且 hits=1；不删） ──────────────────────────────
const weakStore = storeOf([
  topic('tp:弱', '弱', [], ['evt:e1'], 100, 1),
  topic('tp:两事件', '两事件', [], ['evt:e1', 'evt:e2'], 100, 1),
  topic('tp:两hits', '两hits', [], ['evt:e3'], 100, 2),
]);
const s4 = consolidateTopics(weakStore, { resultByEventPointId: NONE });
check('S4 1 事件 ＋ hits=1 ⇒ weak:true 且仍在表里',
  s4.reading.weak.length === 1 && s4.reading.weak[0] === 'tp:弱'
  && s4.topics.find((t) => t.id === 'tp:弱')?.weak === true
  && s4.reading.topicsAfter === 3,
  { weak: s4.reading.weak, after: s4.reading.topicsAfter });
check('S4 负控制：2 个事件 ⇒ 不标 weak', s4.topics.find((t) => t.id === 'tp:两事件')?.weak === undefined);
check('S4 负控制：hits=2 ⇒ 不标 weak', s4.topics.find((t) => t.id === 'tp:两hits')?.weak === undefined);
check('S4 无弱话题时 weak 为空数组', consolidateTopics(storeOf([topic('tp:x', 'x', [], ['evt:e1', 'evt:e2'], 1, 1)]), { resultByEventPointId: NONE }).reading.weak.length === 0);

// ── S5 接线（长睡眠真跑；未达长睡眠空读数） ─────────────────────────────────
const params = loadSleepParams(path.join(ROOT, 'app/data/sleep-params.json'));
const wiredStore = storeOf([
  topic('tp:a', '会议室', ['天气'], ['evt:e1', 'evt:e2'], 200, 2),
  topic('tp:b', '会议室', ['进度'], ['evt:e2', 'evt:e3'], 100, 2),
  topic('tp:c', '账单', [], ['evt:e9'], 100, 1),
]);
const wired = settleSleep({
  state: makeSubconsciousState({ ...emptyState(), store: wiredStore }),
  now: 1767614400,
  asleepSeconds: params.rhythm.longSleepSeconds,
  inject: { rhythm: params.rhythm, thirdLayer: params.thirdLayer },
});
check('S5 长睡眠：五步仍是 5 步（未加第六步）', wired.reading.steps.length === 5 && SLEEP_SETTLE_STEPS.length === 5, wired.reading.steps.length);
check('S5 长睡眠：topicsBefore=3 → topicsAfter=2（如实报）',
  wired.reading.topics.topicsBefore === 3 && wired.reading.topics.topicsAfter === 2,
  { before: wired.reading.topics.topicsBefore, after: wired.reading.topics.topicsAfter });
check('S5 长睡眠：落盘状态里的话题表＝读数 after',
  storeTopics(wired.state.store).length === wired.reading.topics.topicsAfter
  && storeTopics(wired.state.store).some((t) => t.weak === true),
  storeTopics(wired.state.store).map((t) => `${t.id}(weak=${String(t.weak === true)})`));
const short = settleSleep({
  state: makeSubconsciousState({ ...emptyState(), store: wiredStore }),
  now: 1767614400,
  asleepSeconds: 0,
  inject: { rhythm: params.rhythm, thirdLayer: params.thirdLayer },
});
check('S5 未达长睡眠：空读数、话题一条不动',
  short.reading.isLongSleep === false
  && short.reading.topics.topicsBefore === 3 && short.reading.topics.topicsAfter === 3
  && short.reading.topics.merges.length === 0
  && storeTopics(short.state.store).length === 3,
  short.reading.topics);
check('S5 noopTopicSleepReading 与未达长睡眠读数同形',
  JSON.stringify(noopTopicSleepReading(wiredStore)) === JSON.stringify(short.reading.topics));

// S5b 落盘形状：带 weak 的状态写盘再读回不抛（`weak` 是可落盘的可选键）
const text = subconsciousStateText(wired.state);
const reread = makeSubconsciousState(JSON.parse(text));
check('S5b 带 weak 的状态写盘再读回不抛，weak 保真',
  !throws(() => makeSubconsciousState(JSON.parse(text)))
  && storeTopics(reread.store).find((t) => t.id === 'tp:c')?.weak === true,
  { hasWeakKey: text.includes('"weak": true'), after: storeTopics(reread.store).length });

// ── 汇总 ───────────────────────────────────────────────────────────────────
const failed = results.filter((r) => !r.ok);
console.log(`\nH173 TOPIC-SLEEP CHECK ${failed.length === 0 ? `PASS ${results.length}/${results.length}` : `FAIL ${failed.length}/${results.length}`}`);
if (failed.length > 0) {
  for (const r of failed) console.log(`  FAILED: ${r.name}`);
  process.exit(1);
}
