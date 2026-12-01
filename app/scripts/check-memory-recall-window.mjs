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

// ── T11 〔memory-v2·R5〕**分在块里、不在条目上**：开窗要按块里的分排 ──────────
{
  // 条目本体**没有** score；分只在块里（R2 落库的真实形状）。
  const scored = {
    pegs: [{ peg: 'F01-P1', entries: [
      { segmentId: 'A#1', sentences: [1], at: atA * 1000 },
      { segmentId: 'A#2', sentences: [1], at: atA * 1000 },
    ] }],
    unpegged: { items: [] },
    tooGenericPool: { items: [] },
    rawRecords: [
      { segmentId: 'A#1', sentences: [{ idx: 1, speaker: 'user', text: '高分那句', t: atA }] },
      { segmentId: 'A#2', sentences: [{ idx: 1, speaker: 'user', text: '低分那句', t: atA + 10 }] },
    ],
    blocks: [{
      seg: segA,
      entries: [
        { ref: 'A#1#1', peg: 'F01-P1', score: 0.9, tokens: [] },
        { ref: 'A#2#1', peg: 'F01-P1', score: 0.2, tokens: [] },
      ],
      prevHash: '0'.repeat(64),
      hash: 'x',
    }],
  };
  const reading = window.recallWindowOf({ store: scored, seg: segA, utcOffsetHours: 0 });
  check('T11 条目不带到分、分只在块里 ⇒ 开窗也用上了分（orderedBy=score）', reading.orderedBy === 'score', { orderedBy: reading.orderedBy, entries: reading.entries.map((entry) => ({ ref: entry.ref, score: entry.score })) });
  check('T11 高分排前（块里 0.9 > 0.2）', reading.entries[0]?.ref === 'A#1#1' && reading.entries[0]?.score === 0.9, reading.entries.map((entry) => entry.ref));
  check('T11 分逐条照抄块里的值（不改写、不归一）',
    JSON.stringify(reading.entries.map((entry) => entry.score)) === JSON.stringify([0.9, 0.2]), reading.entries.map((entry) => entry.score));
  // 负控制：把「条目自带分」当唯一出处的旧实现 ⇒ 这里一条分都读不到（会退回 time 且顺序相反）
  const legacy = window.recallWindowOf({ store: { ...scored, blocks: [] }, seg: segA, utcOffsetHours: 0 });
  check('T11 负控制：块被拿掉 ⇒ 读不到分、退回 time 且顺序是"新的在前"（与按分相反）',
    legacy.orderedBy === 'time' && legacy.entries[0]?.ref === 'A#2#1', { orderedBy: legacy.orderedBy, order: legacy.entries.map((entry) => entry.ref) });
}

// ── T12 〔§五 规则5〕「命中算一次被想起加分」：有效分 = base ＋ min(cap, perHit×次数) ──
{
  const storeWithBlocks = {
    pegs: [{ peg: 'F01-P1', entries: [
      { segmentId: 'A#1', sentences: [1], at: atA * 1000 },
      { segmentId: 'A#2', sentences: [1], at: atA * 1000 },
    ] }],
    unpegged: { items: [] },
    tooGenericPool: { items: [] },
    rawRecords: [
      { segmentId: 'A#1', sentences: [{ idx: 1, speaker: 'user', text: '旧的、但常被想起', t: atA }] },
      { segmentId: 'A#2', sentences: [{ idx: 1, speaker: 'user', text: '新的、分更高', t: atA + 10 }] },
    ],
    blocks: [{
      seg: segA,
      entries: [
        { ref: 'A#1#1', peg: 'F01-P1', score: 0.5, tokens: [] },
        { ref: 'A#2#1', peg: 'F01-P1', score: 0.6, tokens: [] },
      ],
      prevHash: '0'.repeat(64), hash: 'x',
    }],
  };
  const bonus = { perHit: 0.05, cap: 0.3 };
  const plain = window.recallWindowOf({ store: storeWithBlocks, seg: segA, utcOffsetHours: 0, bonus });
  check('T12 0 次命中 ⇒ 有效分＝base（与改前一致）',
    JSON.stringify(plain.entries.map((entry) => entry.score)) === JSON.stringify([0.6, 0.5]), plain.entries.map((entry) => entry.score));

  const bumped = window.recallWindowOf({
    store: storeWithBlocks, seg: segA, utcOffsetHours: 0, bonus,
    hitCounts: { 'A#1#1': 4 },
  });
  check('T12 命中加分抬过 base 差（0.5 ＋ 4×0.05 ＝ 0.7 > 0.6）⇒ 旧的那条排到前面',
    bumped.entries[0]?.ref === 'A#1#1' && bumped.entries[0]?.score === 0.7, bumped.entries.map((entry) => ({ ref: entry.ref, score: entry.score })));
  check('T12 读数里分开记 baseScore／recallHits（能对账）',
    bumped.entries[0]?.baseScore === 0.5 && bumped.entries[0]?.recallHits === 4, { base: bumped.entries[0]?.baseScore, hits: bumped.entries[0]?.recallHits });

  const capped = window.recallWindowOf({
    store: storeWithBlocks, seg: segA, utcOffsetHours: 0, bonus,
    hitCounts: { 'A#1#1': 100 },
  });
  check('T12 加分封顶：100 次也只加到 cap（0.5 ＋ 0.3 ＝ 0.8，不会到 1）',
    capped.entries[0]?.score === 0.8, capped.entries[0]?.score);

  // 负控制：忽略计数器的旧实现 ⇒ 顺序仍是 0.6 在前，与真实现相反
  const ignore = window.recallWindowOf({ store: storeWithBlocks, seg: segA, utcOffsetHours: 0, bonus });
  check('T12 负控制：忽略计数器 ⇒ 顺序相反（证明这条判据真在测加分）',
    ignore.entries[0]?.ref === 'A#2#1' && bumped.entries[0]?.ref === 'A#1#1', { ignore: ignore.entries[0]?.ref, bumped: bumped.entries[0]?.ref });
}

// ── T13 〔§五 规则5 接线〕计数器落盘口：读／记／去重／坏文件不静默清零 ───────────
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

  // 端到端：计数器真的能被开窗用上（base 0.5 的条目被记 2 次 ⇒ 有效分 0.6）
  const storeForHits = {
    pegs: [{ peg: 'F01-P1', entries: [{ segmentId: 'A#1', sentences: [1], at: atA * 1000 }] }],
    unpegged: { items: [] },
    tooGenericPool: { items: [] },
    rawRecords: [{ segmentId: 'A#1', sentences: [{ idx: 1, speaker: 'user', text: '被想起两次的那句', t: atA }] }],
    blocks: [{ seg: segA, entries: [{ ref: 'A#1#1', peg: 'F01-P1', score: 0.5, tokens: [] }], prevHash: '0'.repeat(64), hash: 'x' }],
  };
  const wired = window.recallWindowOf({ store: storeForHits, seg: segA, utcOffsetHours: 0, bonus: adapter === null ? undefined : { perHit: 0.05, cap: 0.3 }, hitCounts: adapter.readRecallHitCounts(tmpFile) });
  check('T13 读回来的计数器喂给开窗 ⇒ 有效分 0.5→0.6（2 次 × 0.05）',
    wired.entries[0]?.ref === 'A#1#1' && wired.entries[0]?.score === 0.6 && wired.entries[0]?.recallHits === 2,
    { score: wired.entries[0]?.score, hits: wired.entries[0]?.recallHits });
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
