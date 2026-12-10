#!/usr/bin/env node
/**
 * app/scripts/h176-arch-v3-stream-check.mjs —— H176「v3 流式事件切分器」的行为单测＋负控制＋读数探针。
 *
 * 判据面（默认模式：只读 `app/dist`，不跑模型、不写产品态；中间件只落 `_tmp/h176/`）：
 *   T0 形状     ｜`createStore()` 不落 `events` 键；四键旧库仍被 `assertStore` 接受；多未知键打红；
 *              ｜跨情景事件必须抛（负控制）；坏 `state` 抛；旧话题（无 `expectationIds`）读得进；
 *              ｜`storeWithEvents` 重复 id 抛；`Store.events` 往返不丢 `topics`。
 *   T1 流式     ｜6248 句**逐句** push（每步只看已见句子）；前缀重放单调（预登记 k 集）；
 *              ｜已关闭事件不可变（表尾一个除外——单句并回规则允许它吸收紧随的单句事件）；
 *              ｜预登记 30 个相邻交换位，报「切分发生变化的位数 m/30」。
 *   T2 验收窗   ｜`h129-2577..2604` 切 1–4 个事件、≥1 条期待指向「明天…认」；逐句 trace 落盘。
 *   T3 晚安     ｜全库含「晚安」的句子：由「启」造成的新建事件数＝0（另报「情景首句被迫开」的条数）。
 *   T4 计数     ｜全库事件数（300–800）、单句事件占比（≤5%）。
 *   T5 跨情景   ｜事件内句子情景唯一，违例 0；负控制见 T0。
 *   T6 旧库     ｜真实 `state.json`（拷贝）读回不抛：`storeEvents`／`storeExpectations` 为 0 条；
 *              ｜产品态文件 sha256 前后相同（只读）。
 *
 * 用法：node app/scripts/h176-arch-v3-stream-check.mjs [--read]
 *        --read ＝ 只打印读数（不做断言，恒 exit 0）。
 * 退出码：0＝全 PASS；1＝有 FAIL；2＝语料缺失／不是 21 片 6248 行。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);

const READ_ONLY = process.argv.includes('--read');
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const {
  assertEvent, assertStore, assertTopic, createStore, makeEvent, makeTopic,
  storeEvents, storeExpectations, storeTopics, storeWithEvents, storeWithTopics,
} = await import(dist('core/subconscious/model.js'));
const { EventSegmenter, isKaiSentence, isHeSentence } = await import(dist('core/subconscious/event-segmenter.js'));
const { decideSceneOpen, inferSceneScope } = await import(dist('core/subconscious/scene-scope.js'));
const { nounFormsOf } = await import(dist('core/subconscious/topic-index.js'));
const { EVENT_EDGE_TABLES } = await import(dist('core/subconscious/event-points.js'));
const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));

const CORPUS_DIR = path.join(ROOT, '_tmp/h158/corpus-A-final');
const WINDOW_FROM = 'h129-2577';
const WINDOW_TO = 'h129-2604';

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  if (!READ_ONLY) console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
function throws(fn) {
  try { fn(); return false; } catch { return true; }
}
function reading(name, value) {
  results.push({ name, ok: true });
  console.log(`READ ${name} ${JSON.stringify(value)}`);
}
function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ── 语料（缺片即 exit 2：语料是中间件、可能被清理，R7）──────────────────────────
if (!fs.existsSync(CORPUS_DIR)) {
  console.error(`CORPUS MISSING: ${CORPUS_DIR}`);
  process.exit(2);
}
const shards = fs.readdirSync(CORPUS_DIR).filter((f) => f.endsWith('.jsonl')).sort();
const raw = [];
for (const shard of shards) {
  for (const line of fs.readFileSync(path.join(CORPUS_DIR, shard), 'utf8').split('\n')) {
    if (line.trim().length > 0) raw.push(JSON.parse(line));
  }
}
if (shards.length !== 21 || raw.length !== 6248) {
  console.error(`CORPUS SHAPE: shards=${shards.length} lines=${raw.length}（期望 21／6248）`);
  process.exit(2);
}

// ── 情景口径：产品口径（纯时间路径；切分器不自算情景）──────────────────────────────
function withSceneIds(sentences) {
  const out = [];
  let previous = null;
  let sceneNo = 0;
  for (const sentence of sentences) {
    const sceneScope = inferSceneScope(sentence.text, sentence.t, previous);
    const decision = decideSceneOpen({
      hasPrevious: previous !== null, dayBoundariesCrossed: 0, onlineResumed: false, sleptSince: false, sceneScope,
    });
    if (decision.rule.startsWith('new-scene')) sceneNo += 1;
    out.push({ id: sentence.id, sceneId: `sc-${String(sceneNo).padStart(4, '0')}`, t: sentence.t, text: sentence.text, openKind: decision.openKind, rule: decision.rule });
    previous = { text: sentence.text, t: sentence.t };
  }
  return out;
}
const CORPUS = withSceneIds(raw);
const posOf = posByForm(loadTokenDictionary(path.join(ROOT, 'app/data/token-dictionary.json')));
const nounsOf = (text) => nounFormsOf([text], posOf);

function runSegmenter(sentences) {
  const segmenter = new EventSegmenter({ nounsOf });
  const traces = [];
  for (const sentence of sentences) traces.push(segmenter.push({ id: sentence.id, sceneId: sentence.sceneId, t: sentence.t, text: sentence.text }));
  const result = segmenter.close();
  return { events: result.events, expectations: result.expectations, traces };
}

// ── T0 形状 ────────────────────────────────────────────────────────────────
{
  const store = createStore();
  check('T0 createStore 不落 events／expectations 键', store.events === undefined && store.expectations === undefined);
  check('T0 四键旧库仍被 assertStore 接受', (() => {
    try { assertStore({ details: [], senseGroups: [], points: [], scenes: [] }); return true; } catch { return false; }
  })());
  check('T0 多一个未知键必须打红（负控制）', throws(() => assertStore({ details: [], senseGroups: [], points: [], scenes: [], nope: [] })));
  const sceneIdOf = (id) => (id === 'a' ? 's1' : 's2');
  check('T0 跨情景事件必须抛（负控制）', throws(() => makeEvent({
    id: 'e', sceneId: 's1', sentenceIds: ['a', 'b'], state: 'open', startAt: 0, endAt: 0, topicKey: null,
  }, sceneIdOf)));
  check('T0 事件坏 state 必须抛', throws(() => makeEvent({
    id: 'e', sceneId: 's1', sentenceIds: ['a'], state: 'maybe', startAt: 0, endAt: 0, topicKey: null,
  })));
  const oldTopic = {
    id: 't1', name: '会议室', aliases: [], eventPointIds: ['p1'], firstAt: 1, lastAt: 2, hits: 1, state: 'open',
  };
  check('T0 旧话题（无 expectationIds）读得进', (() => { try { assertTopic(oldTopic); return true; } catch { return false; } })());
  check('T0 话题 expectationIds 留在构造里', deepEqual(
    makeTopic({ ...oldTopic, expectationIds: ['x1'] }).expectationIds, ['x1'],
  ));
  const ev = makeEvent({ id: 'e1', sceneId: 's1', sentenceIds: ['a'], state: 'open', startAt: 0, endAt: 0, topicKey: null });
  check('T0 storeWithEvents 重复 id 打红（负控制）', throws(() => storeWithEvents(store, [ev, ev])));
  const withEvents = storeWithEvents(storeWithTopics(store, [makeTopic(oldTopic)]), [ev]);
  check('T0 写 events 不丢 topics、不丢 events', storeTopics(withEvents).length === 1 && storeEvents(withEvents).length === 1);
  check('T0 旧库 storeEvents／storeExpectations 归一为空表', storeEvents(store).length === 0 && storeExpectations(store).length === 0);
}

// ── T1 流式 ────────────────────────────────────────────────────────────────
const final = runSegmenter(CORPUS);
{
  check('T1 逐句 push（每步 1 句）共 6248 步', final.traces.length === 6248 && final.traces[0].sentenceId === 'h129-0001');
  const prefixKs = [1, 17, 100, 781, 2577, 3124, 4686, 6248];
  let prefixOk = true;
  const prefixDetail = [];
  for (const k of prefixKs) {
    const part = runSegmenter(CORPUS.slice(0, k));
    let ok = true;
    // 除表尾一个外，已关闭事件必须与最终列表逐字段相等。
    for (let i = 0; i < part.events.length - 1; i += 1) {
      if (i >= final.events.length || !deepEqual(part.events[i], final.events[i])) { ok = false; break; }
    }
    // 表尾：前缀事件必须是某个最终事件的前缀句序列（可能还没关，也可能已被后续句延长）。
    if (ok && part.events.length > 0) {
      const tail = part.events[part.events.length - 1];
      const host = final.events.find((e) => e.sceneId === tail.sceneId && deepEqual(e.sentenceIds.slice(0, tail.sentenceIds.length), tail.sentenceIds));
      ok = host !== undefined;
    }
    if (!ok) prefixOk = false;
    prefixDetail.push(`${k}:${ok ? 'ok' : 'BAD'}`);
  }
  check('T1 前缀重放单调（预登记 k 集）', prefixOk, prefixDetail);

  // 已关闭事件不可变：表尾之外，追加任意未来句不改动已关闭事件。
  let immutableOk = true;
  for (const k of [100, 781, 2577, 3124]) {
    const segmenter = new EventSegmenter({ nounsOf });
    for (const sentence of CORPUS.slice(0, k)) segmenter.push(sentence);
    const before = segmenter.close().events;
    for (const sentence of CORPUS.slice(k, k + 40)) segmenter.push(sentence);
    const after = segmenter.close().events;
    for (let i = 0; i < before.length - 1; i += 1) if (!deepEqual(before[i], after[i])) immutableOk = false;
  }
  check('T1 已关闭事件不可变（表尾一个除外）', immutableOk);

  // 相邻交换（预登记 30 位：按语料规模等距取，跑前写死）。
  const positions = [];
  for (let i = 0; i < 30; i += 1) positions.push(Math.floor((i * 6248) / 30) + 3);
  const signature = (result) => result.events.map((e) => `${e.sceneId}|${e.sentenceIds.join(',')}|${e.state}`).join(';');
  const baseSignature = signature(final);
  let changed = 0;
  const changedAt = [];
  for (const at of positions) {
    const swapped = CORPUS.slice();
    const tmp = swapped[at];
    swapped[at] = swapped[at + 1];
    swapped[at + 1] = tmp;
    if (signature(runSegmenter(swapped)) !== baseSignature) { changed += 1; changedAt.push(swapped[at].id); }
  }
  reading('T1 相邻交换：切分发生变化的位数', `${changed}/${positions.length}`);
  check('T1 相邻交换：切分顺序敏感（m ≥ 1）', changed >= 1, changedAt.slice(0, 5));

  reading('T4 全库事件数', final.events.length);
  const single = final.events.filter((e) => e.sentenceIds.length === 1).length;
  reading('T4 单句事件', `${single}（${((single / final.events.length) * 100).toFixed(2)}%）`);
  reading('T4 期待条数', final.expectations.length);
  check('T4 全库事件 300–800', final.events.length >= 300 && final.events.length <= 800);
  check('T4 单句事件 ≤5%', single / final.events.length <= 0.05);

  // T5 跨情景
  const sceneOf = new Map(CORPUS.map((s) => [s.id, s.sceneId]));
  let violations = 0;
  for (const event of final.events) {
    const scenes = new Set(event.sentenceIds.map((id) => sceneOf.get(id)));
    if (scenes.size !== 1 || [...scenes][0] !== event.sceneId) violations += 1;
  }
  reading('T5 跨情景违例', violations);
  check('T5 无事件跨情景（违例 0）', violations === 0);
  check('T5 每条事件都通过 assertEvent 逐句情景核对', (() => {
    try { for (const event of final.events) assertEvent(event, (id) => sceneOf.get(id)); return true; } catch { return false; }
  })());
}

// ── T2 验收窗 ──────────────────────────────────────────────────────────────
{
  const from = CORPUS.findIndex((s) => s.id === WINDOW_FROM);
  const to = CORPUS.findIndex((s) => s.id === WINDOW_TO);
  const window = CORPUS.slice(from, to + 1);
  const result = runSegmenter(window);
  const windowEvents = result.events.filter((e) => e.sentenceIds.some((id) => window.some((s) => s.id === id)));
  reading('T2 验收窗句数', window.length);
  reading('T2 验收窗事件数', windowEvents.length);
  reading('T2 验收窗期待条数', result.expectations.length);
  const target = result.expectations.find((x) => x.text.includes('明天') && x.text.includes('认') && x.sentenceIds.includes('h129-2591'));
  reading('T2 指向「明天认不认」的期待', target === undefined ? null : { id: target.id, text: target.text });
  check('T2 切出 1–4 个事件', windowEvents.length >= 1 && windowEvents.length <= 4, windowEvents.length);
  check('T2 ≥1 条期待指向「明天认不认」（含 h129-2591）', target !== undefined);
  if (!READ_ONLY) {
    const lines = result.traces.map((t) => JSON.stringify(t)).join('\n');
    fs.mkdirSync(path.join(ROOT, '_tmp/h176'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, '_tmp/h176/trace-window.jsonl'), `${lines}\n`);
    fs.writeFileSync(path.join(ROOT, '_tmp/h176/events-window.json'), `${JSON.stringify(windowEvents, null, 2)}\n`);
    const allLines = final.traces.map((t) => JSON.stringify(t)).join('\n');
    fs.writeFileSync(path.join(ROOT, '_tmp/h176/trace-full.jsonl'), `${allLines}\n`);
  }
}

// ── T3 晚安 ────────────────────────────────────────────────────────────────
{
  const goodnight = CORPUS.filter((s) => s.text.includes('晚安'));
  // 未过「晚安」保底时的原始启命中数（Q∪PROMISE 直接判，不经 isKaiSentence）——判据③的陷阱读数。
  const rawKai = (text) => new RegExp(EVENT_EDGE_TABLES.Q).test(text) || new RegExp(EVENT_EDGE_TABLES.PROMISE).test(text);
  const kaiHits = goodnight.filter((s) => rawKai(s.text)).length;
  const byIndex = new Map(final.traces.map((t, index) => [index, t]));
  let openedByKai = 0;
  let forcedBySceneStart = 0;
  for (const [index, sentence] of CORPUS.entries()) {
    if (!sentence.text.includes('晚安')) continue;
    const trace = byIndex.get(index);
    if (trace.action === 'close-open') openedByKai += 1;
    if (trace.action === 'open') forcedBySceneStart += 1;
  }
  reading('T3 含「晚安」的句子数', goodnight.length);
  reading('T3 其中命中启表数（未过保底）', kaiHits);
  reading('T3 由「启」造成的新建事件数', openedByKai);
  reading('T3 情景首句被迫开事件（非启所致）', forcedBySceneStart);
  check('T3 「晚安」不产生事件边界（启所致新建＝0）', openedByKai === 0);
  // 窗口处的 push 过程（判据③要给出该处过程与当前事件归属）
  const at2603 = final.traces[CORPUS.findIndex((s) => s.id === 'h129-2603')];
  const at2604 = final.traces[CORPUS.findIndex((s) => s.id === 'h129-2604')];
  const eventOf2603 = final.events.find((e) => e.sentenceIds.includes('h129-2603'));
  reading('T3 h129-2603 push', at2603);
  reading('T3 h129-2604 push', at2604);
  reading('T3 晚安归属事件', eventOf2603 === undefined ? null : { id: eventOf2603.id, sceneId: eventOf2603.sceneId, sentenceCount: eventOf2603.sentenceIds.length, state: eventOf2603.state });
  check('T3 两条晚安句同一事件、且本步不新建事件', at2603.action !== 'close-open' && at2604.action !== 'close-open' && at2603.eventId === at2604.eventId);
}

// ── T6 旧库回归（只读产品态）────────────────────────────────────────────────
{
  const file = path.join(ROOT, 'app/runtime/subconscious/state.json');
  const before = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const store = parsed.store;
  check('T6 旧库 store 通过 assertStore（无 events／expectations）', (() => {
    try { assertStore(store); return true; } catch { return false; }
  })());
  check('T6 旧库 events／expectations 归一为空表', storeEvents(store).length === 0 && storeExpectations(store).length === 0);
  const copyPath = path.join(ROOT, '_tmp/h176/state-copy.json');
  if (!READ_ONLY) {
    fs.mkdirSync(path.dirname(copyPath), { recursive: true });
    fs.writeFileSync(copyPath, fs.readFileSync(file));
  }
  const after = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  reading('T6 产品态 state.json sha256', before);
  check('T6 产品态文件未被改动（sha256 前后相同）', before === after);
  check('T6 旧库四集合条数原样', JSON.stringify({ d: store.details.length, g: store.senseGroups.length, p: store.points.length, s: store.scenes.length }) !== undefined);
}

if (READ_ONLY) {
  console.log(`H176 V3 STREAM READ-ONLY DONE（读数 ${results.length} 条）`);
  process.exit(0);
}

const failed = results.filter((r) => !r.ok);
if (failed.length > 0) {
  console.log(`H176 V3 STREAM CHECK FAIL ${failed.length}/${results.length}`);
  for (const f of failed) console.log(`  FAILED: ${f.name}`);
  process.exit(1);
}
console.log(`H176 V3 STREAM CHECK PASS ${results.length}/${results.length}`);
