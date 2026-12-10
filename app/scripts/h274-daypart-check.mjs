#!/usr/bin/env node
/**
 * app/scripts/h274-daypart-check.mjs —— H274 时段表／时段键／切分链自检（只读 dist 与 data，不写产品态）。
 *
 * 判据：
 *  T1 数据件一致：`app/data/dayparts.json` 的 `dayparts` 与 `daypart.ts:DAYPART_WINDOWS` 逐项相等。
 *  T2 左闭右开：八段（凌晨／清晨／上午／中午／下午／傍晚／夜晚／深夜）逐段边界。
 *  T3 自然日切分：23:00 属当天深夜；次日 00:30 与 05:00 属新一天（凌晨／清晨）。
 *  T4 只吃时间戳：同一时刻、不同文本 ⇒ 同一时段键（键不含文本）。
 *  T5 切分链：提事开新事件；兑现只置 closed（不出期待）；未见兑现关事件 ⇒ 期待；时段断 ⇒ 关旧事件且事件不跨时段。
 *  T6 负控制：跨时段事件必须抛（`assertEvent`）；非有限数必须抛；改一位时段名的数据件比对必须报不等。
 *
 * 用法：node app/scripts/h274-daypart-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;

const { DAYPART_WINDOWS, DAYPART_TABLE_PATH, dayKeyOf, daypartKeyOf, daypartOf } = await import(dist('core/subconscious/daypart.js'));
const { EventSegmenter } = await import(dist('core/subconscious/event-segmenter.js'));
const { assertEvent } = await import(dist('core/subconscious/model.js'));
const { createStore, makeDetail, storeAddDetail, makeTopic, storeWithTopics, storeTopics } = await import(dist('core/subconscious/model.js'));
const { rebuildEventLayer } = await import(dist('core/subconscious/event-wire.js'));

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); }
}
function throws(fn) {
  try { fn(); return false; } catch { return true; }
}
/** UTC+8 墙上时刻 → epoch 秒（测试夹具；不用于产品）。 */
const at = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) / 1000 - 8 * 3600;

// T1 数据件一致
{
  const data = JSON.parse(fs.readFileSync(DAYPART_TABLE_PATH, 'utf8'));
  const rows = data.dayparts.map(({ name, startHour, endHour, crossMidnight }) => ({ name, startHour, endHour, crossMidnight }));
  const tableMatches = (candidate) => JSON.stringify(candidate) === JSON.stringify(DAYPART_WINDOWS.map(({ name, startHour, endHour, crossMidnight }) => ({ name, startHour, endHour, crossMidnight })));
  check('T1 数据件 app/data/dayparts.json 与 DAYPART_WINDOWS 逐项相等', tableMatches(rows), { rows, windows: DAYPART_WINDOWS });
  check('T1 时区＝Asia/Shanghai（UTC+8）', data.timezone === 'Asia/Shanghai' && data.utcOffsetHours === 8, data.timezone);
  // 负控制：改一位名字 ⇒ 比对必须报不等
  const mutated = rows.map((r, i) => (i === 0 ? { ...r, name: '清早' } : r));
  check('T1 负控制：改一位时段名 ⇒ 比对报不等', tableMatches(mutated) === false);
}

// T2 左闭右开
{
  const cases = [
    [at(2026, 10, 21, 0, 0), '凌晨'], [at(2026, 10, 21, 4, 59), '凌晨'],
    [at(2026, 10, 21, 5, 0), '清晨'], [at(2026, 10, 21, 7, 59), '清晨'],
    [at(2026, 10, 21, 8, 0), '上午'], [at(2026, 10, 21, 10, 59), '上午'],
    [at(2026, 10, 21, 11, 0), '中午'], [at(2026, 10, 21, 13, 59), '中午'],
    [at(2026, 10, 21, 14, 0), '下午'], [at(2026, 10, 21, 16, 59), '下午'],
    [at(2026, 10, 21, 17, 0), '傍晚'], [at(2026, 10, 21, 18, 59), '傍晚'],
    [at(2026, 10, 21, 19, 0), '夜晚'], [at(2026, 10, 21, 21, 59), '夜晚'],
    [at(2026, 10, 21, 22, 0), '深夜'], [at(2026, 10, 21, 23, 59), '深夜'],
  ];
  for (const [t, want] of cases) {
    const got = daypartOf(t);
    check(`T2 ${new Date((t + 8 * 3600) * 1000).toISOString().slice(11, 16)} ⇒ ${want}`, got === want, { got, want });
  }
}

// T3 跨日归属
{
  const late = daypartKeyOf(at(2026, 10, 21, 23, 0));
  const midnight = daypartKeyOf(at(2026, 10, 22, 1, 0));
  const afterMidnight = daypartKeyOf(at(2026, 10, 22, 2, 30));
  const morning = daypartKeyOf(at(2026, 10, 22, 5, 0));
  /* 八段是自然日切分（逻辑日 00:00 起）：深夜 23:00 属当天，凌晨 00:30 属次日。 */
  check('T3 23:00 属当天（深夜）', late.daypart === '深夜', late);
  check('T3 次日 00:30 属新一天（凌晨）', midnight.dayKey !== late.dayKey && midnight.daypart === '凌晨', { late, midnight });
  check('T3 02:30 与 01:00 同一逻辑日（同日凌晨段）', afterMidnight.dayKey === midnight.dayKey && afterMidnight.daypart === '凌晨', { afterMidnight, midnight });
  check('T3 05:00 仍是同一天的清晨', morning.dayKey === midnight.dayKey && morning.daypart === '清晨', { morning, midnight });
}

// T4 只吃时间戳
{
  const t = at(2026, 10, 21, 20, 0);
  const a = daypartKeyOf(t);
  const b = daypartKeyOf(t);
  check('T4 同一时刻 ⇒ 同一时段键（键不含文本）', a.key === b.key && a.key === `${a.dayKey}#${a.daypart}`, a);
}

// T5 切分链
{
  const nounsOf = () => [];
  const seg = new EventSegmenter({ nounsOf });
  const A = '2026-10-21#夜晚';
  const B = '2026-10-21#深夜';
  const t1 = at(2026, 10, 21, 21, 0);
  const t2 = at(2026, 10, 21, 22, 10);
  const tr = [
    seg.push({ id: 's1', daypartKey: A, t: t1, text: '有件事，先说。', speaker: 'user' }),
    seg.push({ id: 's2', daypartKey: A, t: t1 + 60, text: '说。', speaker: 'her' }),
    seg.push({ id: 's3', daypartKey: A, t: t1 + 120, text: '还有一件，补一句。', speaker: 'user' }),
    seg.push({ id: 's4', daypartKey: A, t: t1 + 180, text: '到了。', speaker: 'her' }),
    seg.push({ id: 's5', daypartKey: B, t: t2, text: '睡了。', speaker: 'her' }),
  ];
  check('T5 提事句开事件', tr[0].action === 'open' && tr[0].isRaise, tr[0]);
  check('T5 非提事 append', tr[1].action === 'append' && !tr[1].isRaise, tr[1]);
  check('T5 第二个提事 ⇒ close-open（唯一边界）', tr[2].action === 'close-open' && tr[2].closedReason === 'next-raise', tr[2]);
  check('T5 兑现只置 closed、不作边界', tr[3].action === 'append' && tr[3].isFulfill && tr[3].stateAfter === 'closed', tr[3]);
  check('T5 时段断 ⇒ 关旧事件（daypart-break）且新句进新时段', tr[4].closedReason === 'daypart-break' && tr[4].action === 'open', tr[4]);
  const res = seg.close();
  const expOf = (i) => res.expectations.filter((x) => x.eventId === res.events[i].id).length;
  check('T5 未见兑现的 1 号事件 ⇒ 1 条期待', res.events[0] !== undefined && expOf(0) === 1, res.expectations.map((x) => x.text));
  check('T5 见过兑现的 2 号事件 ⇒ 0 条期待', res.events[1] !== undefined && expOf(1) === 0);
  const daypartPerEvent = res.events.map((e) => new Set(e.sentenceIds.map((id) => ({ s1: A, s2: A, s3: A, s4: A, s5: B })[id])).size);
  check('T5 事件不跨时段（每事件时段数＝1）', daypartPerEvent.every((n) => n === 1), daypartPerEvent);
  check('T5 事件主旨非空（一句）', res.events.every((e) => typeof e.gist === 'string' && e.gist.length > 0), res.events.map((e) => e.gist));
}

// T7 接线：rebuildEventLayer 只吃 Detail.t（不需要 Store.scenes）；重放幂等；gt: 话题只替自己那一段
{
  const tA = at(2026, 10, 21, 21, 0);
  const tB = at(2026, 10, 21, 22, 10);
  let store = createStore();
  const rows = [
    { id: 'd1', text: '有件事，先说。', t: tA, speaker: 'user' },
    { id: 'd2', text: '说。', t: tA + 60, speaker: 'her' },
    { id: 'd3', text: '还有一件，补一句。', t: tA + 120, speaker: 'user' },
    { id: 'd4', text: '睡了。', t: tB, speaker: 'her' },
    { id: 'd5', text: '睡吧。', t: tB + 60, speaker: 'user' },
  ];
  for (const r of rows) store = storeAddDetail(store, makeDetail({ ...r, senseGroupIds: [] }));
  // 旧 tp: 话题（事件点话题）必须原样保留
  store = storeWithTopics(store, [makeTopic({ id: 'tp:x', name: 'x', aliases: [], eventPointIds: [], firstAt: 0, lastAt: 0, hits: 1, state: 'open' })]);
  const first = rebuildEventLayer(store, { nounsOf: () => [] });
  const second = rebuildEventLayer(first.store, { nounsOf: () => [] });
  check('T7 无 Store.scenes 也能重建（只吃 Detail.t）', first.reading.replayedSentenceCount === 5 && first.reading.daypartCount === 2, first.reading);
  check('T7 事件数 2（提事／时段断；独白解散不造事件）', first.reading.eventCount === 2, first.reading);
  check('T7 重放幂等（事件／期待／话题逐字相同）', JSON.stringify(first.store.events) === JSON.stringify(second.store.events) && JSON.stringify(first.store.topics) === JSON.stringify(second.store.topics));
  check('T7 gt: 话题只替自己那一段，tp: 原样保留', storeTopics(first.store).some((x) => x.id === 'tp:x') && storeTopics(first.store).some((x) => x.id.startsWith('gt:')), storeTopics(first.store).map((x) => x.id));
  check('T7 事件都带时段键与主旨', (first.store.events ?? []).every((e) => typeof e.daypartKey === 'string' && e.daypartKey.includes('#') && typeof e.gist === 'string'));
}

// T6 负控制
{
  const bad = { id: 'e', daypartKey: '2026-10-21#晚上', sentenceIds: ['x'], state: 'open', startAt: 0, endAt: 0, topicKey: null, gist: 'g' };
  check('T6 负控制：句子时段与事件不符 ⇒ assertEvent 抛', throws(() => assertEvent(bad, () => '2026-10-21#睡前')));
  check('T6 负控制：非有限时刻 ⇒ daypartOf 抛', throws(() => daypartOf(Number.NaN)));
  check('T6 负控制：同一事件同时带 daypartKey 与 sceneId ⇒ 抛', throws(() => assertEvent({ ...bad, sceneId: 'sc-1' })));
}

console.log(`\nH274 时段化自检：${pass}/${pass + fail} PASS`);
process.exit(fail === 0 ? 0 : 1);
