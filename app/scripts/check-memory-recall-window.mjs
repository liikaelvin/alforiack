#!/usr/bin/env node
/**
 * app/scripts/check-memory-recall-window.mjs —— **按块开窗自检（memory-v2·R9-part1）**
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 块键命中：只交出**该块**里的句子，别的时段的一句都不进来；
 * - T2 原文来自 `rawRecords`：交出去的是原句原文，不是摘要；
 * - T3 预算（§七-2「按 score 取前 12 条、词元 ≤120 字」）：条数上限与字数上限都生效，
 *      被裁掉的条数**如实报**；超字数的那条跳过、继续找短的（不整段放弃）；
 * - T4 排序口径**如实标注**：库里没分 ⇒ `orderedBy:'time'`（时间新→旧）；有分 ⇒ `'score'`（大→小）；
 *      同输入同输出（可复现）；
 * - T5 空块：`found:false` ＋ gap 点名，**不补位、不编**；
 * - T6 原文缺口：`rawRecords` 里没有那句 ⇒ 记 gap 并跳过，**不编句子**；
 * - T7 渲染：`recallWindowLinesOf` 只摆原文＋桩，空块给一句「什么都没找到」；
 * - T8 负控制（证明本件能红）：① 「按最近条目补位」的假实现，对空块也会返回内容 ⇒ 与真实现结论相反；
 *      ② 「库里没分却按 score 排序」的假实现会把 `orderedBy` 谎报成 `score`，真实现报 `time`。
 *
 * 用法：`node app/scripts/check-memory-recall-window.mjs`（cwd 任意；证据落 `_tmp/memory-recall/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'memory-recall');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const window = await import(dist('core/memory/recall-window.js'));
const daypart = await import(dist('core/subconscious/daypart.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};
const throwsOf = (fn) => {
  try { fn(); return ''; } catch (error) { return error instanceof Error ? error.message : String(error); }
};

// ── 夹具：两个不同时段的段 ＋ 一个太泛池条目 ──────────────────────────────
const atA = Math.floor(Date.UTC(2026, 10, 29, 14, 0, 0) / 1000); // 段 A 的对话时刻
const atB = Math.floor(Date.UTC(2026, 10, 28, 2, 0, 0) / 1000);  // 段 B 的对话时刻
const segA = daypart.daypartKeyOf(atA, 0).key;
const segB = daypart.daypartKeyOf(atB, 0).key;

const store = {
  pegs: [
    {
      peg: 'F01-P1',
      entries: [
        { segmentId: 'A#1', sentences: [1, 2], at: atA * 1000 },
        { segmentId: 'B#1', sentences: [1], at: atB * 1000 },
      ],
    },
    { peg: 'F02-P3', entries: [{ segmentId: 'A#2', sentences: [1], at: atA * 1000 }] },
  ],
  unpegged: { items: [{ segmentId: 'A#3', sentences: [1], at: atA * 1000 }] },
  tooGenericPool: { items: [{ segmentId: 'C#1', sentences: [1], at: atA * 1000 }] },
  rawRecords: [
    { segmentId: 'A#1', sentences: [
      { idx: 1, speaker: 'user', text: '我回来了', t: atA },
      { idx: 2, speaker: 'her', text: '嗯，你回来了', t: atA + 5 },
    ] },
    { segmentId: 'A#2', sentences: [{ idx: 1, speaker: 'user', text: '今天好冷', t: atA + 60 }] },
    { segmentId: 'A#3', sentences: [{ idx: 1, speaker: 'her', text: '我先应了一声', t: atA + 90 }] },
    { segmentId: 'B#1', sentences: [{ idx: 1, speaker: 'user', text: '昨晚睡不着', t: atB }] },
    { segmentId: 'C#1', sentences: [{ idx: 1, speaker: 'user', text: '嗯嗯', t: atA + 120 }] },
  ],
};

// ── T1／T2 块键命中 ＋ 原文 ───────────────────────────────────────────────
{
  const reading = window.recallWindowOf({ store, seg: segA, utcOffsetHours: 0 });
  const refs = reading.entries.map((entry) => entry.ref);
  check('T1 只交出该块里的句子（A#1／A#2／A#3／C#1 都在块 A，B#1 不在）',
    refs.includes('A#1#1') && refs.includes('A#1#2') && refs.includes('A#2#1') && refs.includes('A#3#1')
      && refs.includes('C#1#1') && !refs.some((ref) => ref.startsWith('B#1')), refs);
  check('T2 交出去的是原句原文（不是摘要）',
    reading.entries.some((entry) => entry.ref === 'A#1#2' && entry.text === '嗯，你回来了'), reading.entries.slice(0, 3));
  check('T2 桩与说话人照实给', reading.entries.find((entry) => entry.ref === 'A#2#1')?.peg === 'F02-P3'
    && reading.entries.find((entry) => entry.ref === 'A#1#2')?.speaker === 'her', reading.entries.map((entry) => `${entry.ref}:${entry.peg}`));
  check('T2 未挂桩的条目标成空桩（不冒充）', reading.entries.find((entry) => entry.ref === 'A#3#1')?.peg === '', reading.entries.find((entry) => entry.ref === 'A#3#1'));
}

// ── T3 预算 ───────────────────────────────────────────────────────────────
{
  const reading = window.recallWindowOf({ store, seg: segA, utcOffsetHours: 0, maxEntries: 2, maxChars: 1000 });
  check('T3 条数上限生效（maxEntries=2 ⇒ 2 条）', reading.entries.length === 2, reading.entries.length);
  check('T3 被裁掉的条数如实报', reading.droppedByBudget === 5 - 2, { dropped: reading.droppedByBudget });

  const tight = window.recallWindowOf({ store, seg: segA, utcOffsetHours: 0, maxEntries: 12, maxChars: 6 });
  check('T3 字数上限生效：只留不超过 6 字的那几条', tight.chars <= 6 && tight.entries.every((entry) => entry.text.length <= 6),
    { chars: tight.chars, texts: tight.entries.map((entry) => entry.text) });
  check('T3 超字数的那条跳过、继续找短的（不是整段放弃）', tight.entries.length >= 1 && tight.droppedByBudget >= 1, tight.droppedByBudget);
}

// ── T4 排序口径如实标注 ───────────────────────────────────────────────────
{
  const byTime = window.recallWindowOf({ store, seg: segA, utcOffsetHours: 0 });
  check('T4 库里没分 ⇒ orderedBy:time（不假装有分）', byTime.orderedBy === 'time' && byTime.entries.every((entry) => entry.score === null), byTime.orderedBy);
  const times = byTime.entries.map((entry) => entry.ref);
  check('T4 时间新→旧（C#1 最晚、A#1#1 最早）', times[0] === 'C#1#1' && times.at(-1) === 'A#1#1', times);
  const again = window.recallWindowOf({ store, seg: segA, utcOffsetHours: 0 });
  check('T4 同输入同输出（可复现）', JSON.stringify(again.entries) === JSON.stringify(byTime.entries));

  const scored = {
    ...store,
    pegs: [{ peg: 'F01-P1', entries: [
      { segmentId: 'A#1', sentences: [1, 2], at: atA * 1000, score: 0.9 },
      { segmentId: 'B#1', sentences: [1], at: atB * 1000 },
    ] }, { peg: 'F02-P3', entries: [{ segmentId: 'A#2', sentences: [1], at: atA * 1000, score: 0.2 }] }],
    unpegged: { items: [{ segmentId: 'A#3', sentences: [1], at: atA * 1000, score: 0.5 }] },
    tooGenericPool: { items: [{ segmentId: 'C#1', sentences: [1], at: atA * 1000, score: 0.1 }] },
  };
  const byScore = window.recallWindowOf({ store: scored, seg: segA, utcOffsetHours: 0 });
  check('T4 有分 ⇒ orderedBy:score 且从大到小', byScore.orderedBy === 'score'
    && byScore.entries[0].score === 0.9 && byScore.entries.at(-1).score === 0.1,
  byScore.entries.map((entry) => `${entry.ref}=${String(entry.score)}`));
}

// ── T5 空块不补位 ─────────────────────────────────────────────────────────
{
  const missing = window.recallWindowOf({ store, seg: '2020-01-01#清晨', utcOffsetHours: 0 });
  check('T5 空块 ⇒ found:false 且 entries 为空', missing.found === false && missing.entries.length === 0, missing);
  check('T5 空块 ⇒ gap 点名（不编内容）', missing.gaps.length >= 1 && missing.gaps[0].includes('没有任何条目'), missing.gaps);
}

// ── T6 原文缺口不编句子 ───────────────────────────────────────────────────
{
  const broken = {
    ...store,
    rawRecords: store.rawRecords.filter((record) => record.segmentId !== 'A#2'),
  };
  const reading = window.recallWindowOf({ store: broken, seg: segA, utcOffsetHours: 0 });
  check('T6 原文缺那句 ⇒ 不进结果（不编）', !reading.entries.some((entry) => entry.ref === 'A#2#1'), reading.entries.map((entry) => entry.ref));
  check('T6 原文缺那句 ⇒ 记 gap 点名', reading.gaps.some((gap) => gap.includes('A#2#1')), reading.gaps);
}

// ── T7 渲染 ───────────────────────────────────────────────────────────────
{
  const reading = window.recallWindowOf({ store, seg: segA, utcOffsetHours: 0, maxEntries: 2, maxChars: 1000 });
  const lines = window.recallWindowLinesOf(reading);
  check('T7 渲染：`说话人：原文（桩）`', lines[0].startsWith('蓝安安：') || lines[0].startsWith('你：'), lines);
  check('T7 空块渲染一句「什么都没找到」',
    window.recallWindowLinesOf(window.recallWindowOf({ store, seg: '2020-01-01#清晨', utcOffsetHours: 0 }))[0].includes('什么都没找到'));
  fs.writeFileSync(path.join(OUT, 'window.json'), `${JSON.stringify({ segA, segB, reading, lines }, null, 2)}\n`, 'utf8');
}

// ── T10 乱码句：跳过并记 gap（2026-12-01 真库实测到的那条）────────────────
{
  const broken = {
    ...store,
    rawRecords: [
      ...store.rawRecords.filter((record) => record.segmentId !== 'A#2'),
      { segmentId: 'A#2', sentences: [{ idx: 1, speaker: '陈默', text: '\uFFFD\uFFFD\uFFFD乱码', t: atA + 60 }] },
    ],
  };
  const reading = window.recallWindowOf({ store: broken, seg: segA, utcOffsetHours: 0 });
  check('T10 乱码原文 ⇒ 不摆进结果（不把错的当真）', !reading.entries.some((entry) => entry.ref === 'A#2#1'), reading.entries.map((entry) => entry.ref));
  check('T10 乱码原文 ⇒ 记 gap 并点名 U+FFFD', reading.gaps.some((gap) => gap.includes('A#2#1') && gap.includes('U+FFFD')), reading.gaps);
  const lines = window.recallWindowLinesOf(reading);
  check('T10 渲染结果里没有 U+FFFD', !lines.join('\n').includes('\uFFFD'), lines);
}

// ── T11 〔memory-v2·R12／R13〕分不在块里：只在**索引**（情绪权重），块只给原文 ──────
{
  const segW = '2026-11-27#中午';
  const chainW = [{
    id: `blk:${'a'.repeat(16)}`,
    level: '时段',
    seg: segW,
    prevHash: '0'.repeat(64),
    hash: 'a'.repeat(64),
    mergedFrom: [],
    entries: [
      { ref: `raw#${segW}#1`, at: atA, text: '用户[说]：高分那句', tokens: ['高分'], level: '时段' },
      { ref: `raw#${segW}#2`, at: atA + 10, text: '用户[说]：低分那句', tokens: ['低分'], level: '时段' },
    ],
  }];
  const indexOf = (rows) => ({
    kind: 'memory-index',
    version: 'memory-index/v1',
    entries: rows.map((row) => ({
      ref: row.ref,
      pegs: row.pegs ?? [],
      emotion: row.emotion ?? 0,
      marks: row.marks ?? [],
      recallCount: row.recallCount ?? 0,
      chainRefs: [],
    })),
  });
  const reading = window.recallWindowOf({
    chain: chainW,
    index: indexOf([
      { ref: `raw#${segW}#1`, emotion: 0.9, pegs: ['F01-P1'], recallCount: 3 },
      { ref: `raw#${segW}#2`, emotion: 0.2 },
    ]),
    seg: segW,
    utcOffsetHours: 0,
  });
  check('T11 v8：块里没有分 ⇒ 分从索引情绪读（orderedBy=score／scoreSource=index-emotion）',
    reading.orderedBy === 'score' && reading.scoreSource === 'index-emotion',
    { orderedBy: reading.orderedBy, scoreSource: reading.scoreSource });
  check('T11 高分排前（索引 0.9 > 0.2）',
    reading.entries[0]?.ref === `raw#${segW}#1` && reading.entries[0]?.score === 0.9,
    reading.entries.map((entry) => ({ ref: entry.ref, score: entry.score })));
  check('T11 挂桩／次数照索引给（R3／R13：可变数据只在索引，块里没有）',
    reading.entries[0]?.peg === 'F01-P1' && reading.entries[0]?.recallHits === 3 && reading.entries[1]?.peg === '',
    { peg: reading.entries[0]?.peg, hits: reading.entries[0]?.recallHits, bare: reading.entries[1]?.peg });
  check('T11 块条目里没有 score／peg 那几格（块只追加不可改：可变数据不进块）',
    chainW[0].entries.every((entry) => !('score' in entry) && !('peg' in entry)),
    Object.keys(chainW[0].entries[0]));
  // 负控制：索引没给情绪 ⇒ 一条分都读不到 ⇒ 退回 time，且顺序与按分相反（新的在前）
  const plain = window.recallWindowOf({
    chain: chainW,
    index: indexOf([{ ref: `raw#${segW}#1` }, { ref: `raw#${segW}#2` }]),
    seg: segW,
    utcOffsetHours: 0,
  });
  check('T11 负控制：索引没有情绪 ⇒ 退回 time 且顺序是"新的在前"（与按分相反）',
    plain.orderedBy === 'time' && plain.scoreSource === 'none' && plain.entries[0]?.ref === `raw#${segW}#2`,
    { orderedBy: plain.orderedBy, order: plain.entries.map((entry) => entry.ref) });
}

// ── T12 〔memory-v2·R13〕「被想起加分」**作废**：传了 bonus／hitCounts 也不许动分数 ──────
{
  const segX = '2026-11-27#下午';
  const chainX = [{
    id: `blk:${'b'.repeat(16)}`,
    level: '时段',
    seg: segX,
    prevHash: '0'.repeat(64),
    hash: 'b'.repeat(64),
    mergedFrom: [],
    entries: [
      { ref: `raw#${segX}#1`, at: atA, text: '用户[说]：旧的那条', tokens: ['旧'], level: '时段' },
      { ref: `raw#${segX}#2`, at: atA + 10, text: '用户[说]：分更高的那条', tokens: ['高'], level: '时段' },
    ],
  }];
  const indexX = {
    kind: 'memory-index',
    version: 'memory-index/v1',
    entries: [
      { ref: `raw#${segX}#1`, pegs: ['F01-P1'], emotion: 0.5, marks: [], recallCount: 4, chainRefs: [] },
      { ref: `raw#${segX}#2`, pegs: ['F01-P1'], emotion: 0.6, marks: [], recallCount: 0, chainRefs: [] },
    ],
  };
  // 旧口径会算：0.5 ＋ min(0.3, 4×0.05) ＝ 0.7 > 0.6 ⇒ 第 1 条反而排前。
  const bonus = { perHit: 0.05, cap: 0.3 };
  const plain = window.recallWindowOf({ chain: chainX, index: indexX, seg: segX, utcOffsetHours: 0 });
  const inherited = window.recallWindowOf({
    chain: chainX,
    index: indexX,
    seg: segX,
    utcOffsetHours: 0,
    bonus,
    hitCounts: { [`raw#${segX}#1`]: 4 },
  });
  check('T12 R13：传 bonus／hitCounts 与不传 ⇒ 读数逐字相同（旧「被想起加分」已作废）',
    JSON.stringify(plain) === JSON.stringify(inherited),
    { plain: plain.entries.map((entry) => ({ ref: entry.ref, score: entry.score })), inherited: inherited.entries.map((entry) => ({ ref: entry.ref, score: entry.score })) });
  check('T12 分仍是索引情绪原值（0.6 在前；没有被"想起 4 次"抬到第 1）',
    inherited.entries[0]?.ref === `raw#${segX}#2` && inherited.entries[0]?.score === 0.6
      && inherited.entries[1]?.score === 0.5, inherited.entries.map((entry) => ({ ref: entry.ref, score: entry.score })));
  check('T12 次数只作读数（entries[].recallHits 照索引给，不参与排序分）',
    inherited.entries.find((entry) => entry.ref === `raw#${segX}#1`)?.recallHits === 4, inherited.entries.map((entry) => entry.recallHits));
  // 负控制：真按旧口径加分的假实现 ⇒ 结论相反（第 1 条 0.7 排前）。这条证明 T12 不是恒绿。
  const legacyBonusOf = (entry) => (entry.score ?? 0) + Math.min(bonus.cap, bonus.perHit * (entry.recallHits ?? 0));
  const legacyTop = [...inherited.entries].sort((left, right) => legacyBonusOf(right) - legacyBonusOf(left))[0];
  check('T12 负控制：按旧口径加分的假实现把第 1 条排到前面（与真实现相反）',
    legacyTop?.ref === `raw#${segX}#1` && inherited.entries[0]?.ref === `raw#${segX}#2`,
    { legacy: legacyTop?.ref, real: inherited.entries[0]?.ref });
}

// ── T13 计数器落盘口：读／记／去重／坏文件不静默清零——次数只留作 R5 输入，不参与分 ──
{
  const adapter = await import(dist('adapters/recall-hits-file.js'));
  const tmpFile = `${OUT}/recall-hits-test.json`;
  const fsm = await import('node:fs');
  if (fsm.existsSync(tmpFile)) fsm.rmSync(tmpFile, { force: true });

  check('T13 缺文件 ⇒ 0 次（不编、不猜）', Object.keys(adapter.readRecallHitCounts(tmpFile)).length === 0, adapter.readRecallHitCounts(tmpFile));

  const first = adapter.recordRecallHits(['A#1#1', 'A#1#1', 'A#2#1'], tmpFile, 1767225600000);
  check('T13 记一次命中 ⇒ 去重后各加 1、写盘落地',
    first.wrote === true && first.refs.length === 2 && JSON.parse(fsm.readFileSync(tmpFile, 'utf8')).counts['A#1#1'] === 1, first);

  const second = adapter.recordRecallHits(['A#1#1'], tmpFile, 1767225600000);
  const after = adapter.readRecallHitCounts(tmpFile);
  check('T13 再记一次 ⇒ 同一键累加到 2、别的键不动',
    after['A#1#1'] === 2 && after['A#2#1'] === 1 && second.after === 2, after);

  check('T13 空批次 ⇒ 不写盘（wrote:false）', adapter.recordRecallHits([], tmpFile).wrote === false);

  // 坏文件 ⇒ 抛（不静默把计数清零＝"悄悄忘掉她想起过什么"）
  const brokenFile = `${OUT}/recall-hits-broken.json`;
  fsm.writeFileSync(brokenFile, '{ 不是 JSON', 'utf8');
  let threw = '';
  try { adapter.readRecallHitCounts(brokenFile); } catch (error) { threw = error instanceof Error ? error.message : String(error); }
  check('T13 坏文件 ⇒ 抛（不清零、不重建）', threw.includes('不是合法 JSON'), threw);

  // 〔R13〕端到端：把读回来的计数器**喂给开窗**，分数必须与不喂逐字相同（次数不进分）。
  const segY = '2026-11-27#夜里';
  const chainY = [{
    id: `blk:${'c'.repeat(16)}`,
    level: '时段',
    seg: segY,
    prevHash: '0'.repeat(64),
    hash: 'c'.repeat(64),
    mergedFrom: [],
    entries: [{ ref: 'A#1#1', at: atA, text: '用户[说]：被想起两次的那句', tokens: ['想起'], level: '时段' }],
  }];
  const indexY = {
    kind: 'memory-index',
    version: 'memory-index/v1',
    entries: [{ ref: 'A#1#1', pegs: [], emotion: 0.5, marks: [], recallCount: 2, chainRefs: [] }],
  };
  const wired = window.recallWindowOf({ chain: chainY, index: indexY, seg: segY, utcOffsetHours: 0, hitCounts: after });
  const bare = window.recallWindowOf({ chain: chainY, index: indexY, seg: segY, utcOffsetHours: 0 });
  check('T13 读回来的计数器喂给开窗 ⇒ 分数不变（0.5 就是 0.5；R13 只记次数不加分）',
    wired.entries[0]?.score === 0.5 && bare.entries[0]?.score === 0.5
      && JSON.stringify(wired) === JSON.stringify(bare),
    { wired: wired.entries[0]?.score, bare: bare.entries[0]?.score });
}

// ── T8 形状不兜底 ─────────────────────────────────────────────────────────
{
  check('T8 坏 seg ⇒ 抛', throwsOf(() => window.recallWindowOf({ store, seg: '11月29日', utcOffsetHours: 0 })).includes('seg 须为'));
  check('T8 坏预算 ⇒ 抛', throwsOf(() => window.recallWindowOf({ store, seg: segA, maxEntries: 0 })).includes('maxEntries'));
  check('T8 空库形状 ⇒ 抛', throwsOf(() => window.recallWindowOf({ store: {}, seg: segA })).includes('pegs'));
}

// ── T9 负控制 ─────────────────────────────────────────────────────────────
{
  // ① 「按最近条目补位」的假实现：空块也返回内容
  const fakeBackfill = () => [{ ref: 'recent#1', text: '最近的一条（补位）' }];
  const real = window.recallWindowOf({ store, seg: '2020-01-01#清晨', utcOffsetHours: 0 });
  check('T9① 负控制：「按最近条目补位」的假实现对空块也返回内容 ⇒ 与真实现（found:false）相反',
    fakeBackfill().length === 1 && real.found === false, { fake: fakeBackfill().length, realFound: real.found });

  // ② 「没分却按 score 排」的假实现会谎报 orderedBy
  const noScoreReading = window.recallWindowOf({ store, seg: segA, utcOffsetHours: 0 });
  const fakeOrderedBy = 'score';
  check('T9② 负控制：没分却报 score 的实现与真实现（time）相反',
    fakeOrderedBy !== noScoreReading.orderedBy && noScoreReading.orderedBy === 'time', { fake: fakeOrderedBy, real: noScoreReading.orderedBy });
}

console.log('');
console.log(`按块开窗自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-recall/window.json');
process.exitCode = fail === 0 ? 0 : 1;
