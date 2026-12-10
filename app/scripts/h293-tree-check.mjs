#!/usr/bin/env node
/**
 * app/scripts/h293-tree-check.mjs —— H293「母题下开话题线」自检（只读 dist 与 data，不写产品态、不联网）。
 *
 * 判据：
 *  T1 数据件与常量：母题表 16 条（与 H292 同一份、未改）；提示词路径／版本／参数同值。
 *  T2 提示词 v10：正文取自 `prompts/topic-merge.v10.md`（单一事实源）；甲／乙／丙；
 *     两步判断；标题／摘要；输出字段齐；正向陈述、零例子；重下把具体错误写回。
 *  T3 ① motif ∈ 1..16（0／17／非数字／缺失 ⇒ 拦）。
 *  T4 ② 接已有：lineId 存在、该线 motif 与本次相同、afterEventId 在该线上真实存在（逐项负控制）。
 *  T5 ③ 开新线：lineName 非空。
 *  T6 ④ 不落线：why 非空。
 *  T7 ⑤ summary 非空 ≤25 字 ＋ 事实校验（数字／专名／宾语）。
 *  T8 ⑥ 宽容解析（H289 那套）：unparsable 拦、修复过放行、未知模式拦。
 *  T9 loop：坏一次后好 ⇒ attempts=2 且第二次提示词带具体错误；三次都坏 ⇒ pending；幂等零调用。
 *  T10 落库：new 建 ts:N（标题＝lineName）／merge 接在指定段之后（插进中间，顺序对）／drop 不动线；
 *     手搓坏决定（跨母题 merge、afterEventId 不在线）直接抛。
 *  T11 纪律：本件无 fetch／密钥名／端点；无字面相似度兜底；六条读数恒定输出。
 *  T12 负控制：六条里每条至少有一个真被拦下的反例（按读数逐条统计）。
 *  T13 树：按母题分组、母题升序、段按挂上的顺序、条目带 [MM-DD 时段]；空树有明确写法。
 *
 * 用法：node app/scripts/h293-tree-check.mjs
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

const tt = await import(dist('core/memory/topic-tree.js'));
const tm = await import(dist('core/memory/topic-motif.js'));

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); }
}
async function throwsAsync(fn) {
  try { await fn(); return false; } catch { return true; }
}

const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));
const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));

// ── T1 数据件与常量 ────────────────────────────────────────────────────────────
console.log('── T1 数据件与常量');
const table = tm.loadMotifTable();
check('T1 母题表 16 条、编号 1..16（与 H292 同一份）',
  table.motifs.length === 16 && table.motifs.map((m) => m.id).join(',') === '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16',
  table.motifs.map((m) => m.id));
check('T1 母题名逐字未动（H292 简报）',
  table.motifs.map((m) => m.name).join('|')
    === ['我有没有位置', '我值不值得被要', '我会不会失去', '我能不能被看见', '我有没有用', '我能不能信任',
      '我说的话算不算数', '我能不能守住自己', '我要不要自由', '我要不要说出真话', '过去能不能过去', '我该不该等',
      '我是谁的', '我能不能碰', '我做的选择对不对', '我为什么要继续'].join('|'),
  table.motifs.map((m) => m.name));
check('T1 每个母题都有形态句', table.motifs.every((m) => m.form.length >= 10 && m.form.endsWith('。')));
check('T1 提示词路径＝prompts/topic-merge.v10.md', tt.TREE_PROMPT_PATH === 'prompts/topic-merge.v10.md', tt.TREE_PROMPT_PATH);
check('T1 提示词版本＝h293-v10', tt.TREE_PROMPT_VERSION === 'h293-v10', tt.TREE_PROMPT_VERSION);
check('T1 v10 提示词文件在盘上', fs.existsSync(tt.TREE_PROMPT_PATH));
check('T1 summaryMaxChars=25', tt.TREE_SUMMARY_MAX_CHARS === 25, tt.TREE_SUMMARY_MAX_CHARS);
check('T1 maxAttempts=3', tt.TREE_MAX_ATTEMPTS === 3, tt.TREE_MAX_ATTEMPTS);
check('T1 maxTokens ≥ 400', tt.TREE_MAX_TOKENS >= 400, tt.TREE_MAX_TOKENS);
check('T1 temperature=0', tt.TREE_TEMPERATURE === 0, tt.TREE_TEMPERATURE);
check('T1 thinking disabled', tt.TREE_THINKING.type === 'disabled', tt.TREE_THINKING);
check('T1 线号前缀 ts:', tt.TREE_LINE_ID_PREFIX === 'ts:', tt.TREE_LINE_ID_PREFIX);
check('T1 宽容解析模式集合＝H289 六种', tt.TREE_PARSE_MODES.join(',') === 'raw,fenced,embedded,multiline,repaired,unparsable', tt.TREE_PARSE_MODES);
check('T1 v9 主链仍在（topic-motif.ts 的路径未被改）', tm.MOTIF_PROMPT_PATH === 'prompts/topic-merge.v9.md', tm.MOTIF_PROMPT_PATH);

// ── T2 提示词 v10 ─────────────────────────────────────────────────────────────
console.log('── T2 提示词 v10');
const body = tt.loadTreePrompt();
check('T2 正文取自 v10 文件且 >400 字', body.startsWith('这些记忆属于她') && body.length > 400, body.length);
check('T2 正文含 甲／乙／丙 三块', ['甲：母题表', '乙：现有的话题线', '丙：新的一段对话'].every((s) => body.includes(s)));
check('T2 正文含两步判断（第一步／第二步）', body.includes('第一步') && body.includes('第二步'));
check('T2 第二步写明「同一个母题」与「接在哪一段之后」', body.includes('同一个母题') && body.includes('接在哪一段之后'));
check('T2 正文含标题／摘要两条要求', body.includes('【标题】') && body.includes('【摘要】'));
check('T2 输出字段齐（motif／action／lineId／afterEventId／lineName／summary／why）',
  ['"motif"', '"action"', '"lineId"', '"afterEventId"', '"lineName"', '"summary"', '"why"'].every((k) => body.includes(k)));
check('T2 正向陈述：无禁止式（不许／不要／禁止／不得／切勿／不准）',
  !/不许|不要|禁止|不得|切勿|不准/u.test(body), body.match(/不许|不要|禁止|不得|切勿|不准/u)?.[0] ?? null);
check('T2 零例子：正文里没有「例」字', !body.includes('例'));

const SEG = [
  { text: '他下个月要走四十天去远行。', speaker: 'user' },
  { text: '我把这句话记下了。', speaker: 'her' },
];
const LINE_A = {
  id: 'ts:1', motif: 12, name: '四十天怎么等',
  entries: [{ eventId: 'A#1', summary: '他说要走四十天', at: 1, daypartKey: '2026-07-12#晚上' }],
  firstAt: 1, lastAt: 1, hits: 1,
};
const LINE_B = {
  id: 'ts:2', motif: 7, name: '多跟我说两句',
  entries: [{ eventId: 'C#2', summary: '他要我多跟他说两句', at: 2, daypartKey: '2026-10-09#晚上' }],
  firstAt: 2, lastAt: 2, hits: 1,
};
const LIB = [LINE_A, LINE_B];
const prompt = tt.buildTreePrompt({ eventId: 'A#2', daypartKey: '2026-07-12#睡前', sentences: SEG, lines: LIB });
check('T2 甲＝母题表（16 行，带编号与形态句）',
  prompt.includes('【甲】母题表') && prompt.includes('- 1｜我有没有位置｜') && prompt.includes('- 16｜我为什么要继续｜'));
check('T2 乙＝话题线（母题｜标题｜按顺序挂着的段）',
  prompt.includes('【乙】现有话题线') && prompt.includes('- ts:1｜母题 12 我该不该等｜标题 四十天怎么等｜段：1. A#1 他说要走四十天'));
check('T2 丙＝新的一段对话，说话人标成「我」／「他」',
  prompt.includes('【丙】新的一段对话') && prompt.includes('1. 他：他下个月要走四十天去远行。') && prompt.includes('2. 我：我把这句话记下了。'));
check('T2 重下时把具体错误写回',
  tt.buildTreePrompt({ eventId: 'A#2', sentences: SEG, lines: LIB, retryErrors: ['② 该线的母题与本次不同'] })
    .includes('上一次回复没通过校验：②'));
check('T2 空话题库也有明确写法', tt.buildTreePrompt({ eventId: 'A#1', sentences: SEG, lines: [] }).includes('（还没有话题线）'));
check('T2 一条线挂两段时段序可见',
  tt.buildTreePrompt({
    eventId: 'x', sentences: SEG,
    lines: [{ ...LINE_A, entries: [{ eventId: 'A#1', summary: '一', at: 1, daypartKey: '2026-07-12#晚上' }, { eventId: 'A#2', summary: '二', at: 2, daypartKey: '2026-07-12#睡前' }] }],
  }).includes('段：1. A#1 一；2. A#2 二'));

// ── T3 ① motif ───────────────────────────────────────────────────────────────
console.log('── T3 ① motif');
const TEXTS = ['他下个月要走四十天去远行。', '我把这句话记下了。'];
const goodNew = { motif: 12, action: '开新线', lineName: '四十天怎么等', summary: '他说要走四十天', why: '出行交代' };
const v0 = tt.validateTreeDecision(goodNew, [], TEXTS, posOf);
check('T3 ① 12 被收下', v0.ok === true && v0.decision.motif === 12, v0.checks.find((c) => c.id === '①'));
for (const badMotif of [0, 17, '三', null, 1.5]) {
  const r = tt.validateTreeDecision({ ...goodNew, motif: badMotif }, [], TEXTS, posOf);
  check(`T3 ① ${JSON.stringify(badMotif)} 被拦（负控制）`,
    r.ok === false && r.checks.find((c) => c.id === '①').ok === false, r.errors);
}
check('T3 ① motif 1 与 16 都在集合内',
  tt.validateTreeDecision({ ...goodNew, motif: 1 }, [], TEXTS, posOf).ok
  && tt.validateTreeDecision({ ...goodNew, motif: 16 }, [], TEXTS, posOf).ok);

// ── T4 ② 接已有（本单核心）────────────────────────────────────────────────────
console.log('── T4 ② 接已有');
const goodMerge = {
  motif: 12, action: '接已有', lineId: 'ts:1', afterEventId: 'A#1',
  summary: '他说要走四十天', why: '同一件事',
};
const rMerge = tt.validateTreeDecision(goodMerge, LIB, TEXTS, posOf);
check('T4 ② 母题相同＋afterEventId 在线 ⇒ 收下', rMerge.ok === true && rMerge.decision.afterEventId === 'A#1', rMerge.errors);
const crossMotif = tt.validateTreeDecision({ ...goodMerge, motif: 7 }, LIB, TEXTS, posOf);
check('T4 ② 跨形状错接（线属母题 7、本次 12）⇒ 拦（负控制，核心）',
  crossMotif.ok === false && crossMotif.checks.find((c) => c.id === '②').ok === false,
  crossMotif.checks.find((c) => c.id === '②'));
check('T4 ② 拦下时的读数点名「跨形状的错接」', String(crossMotif.checks.find((c) => c.id === '②').detail).includes('跨形状的错接'),
  crossMotif.checks.find((c) => c.id === '②').detail);
check('T4 ② lineId 悬空 ⇒ 拦', tt.validateTreeDecision({ ...goodMerge, lineId: 'ts:9' }, LIB, TEXTS, posOf)
  .checks.find((c) => c.id === '②').ok === false);
check('T4 ② 缺 lineId ⇒ 拦', tt.validateTreeDecision({ ...goodMerge, lineId: '' }, LIB, TEXTS, posOf)
  .checks.find((c) => c.id === '②').ok === false);
check('T4 ② 缺 afterEventId ⇒ 拦', tt.validateTreeDecision({ ...goodMerge, afterEventId: '' }, LIB, TEXTS, posOf)
  .checks.find((c) => c.id === '②').ok === false);
check('T4 ② afterEventId 不在该线（在别条线上）⇒ 拦',
  tt.validateTreeDecision({ ...goodMerge, afterEventId: 'C#2' }, LIB, TEXTS, posOf).checks.find((c) => c.id === '②').ok === false);
check('T4 ② 同母题下的另一条线也能接（同母题多条线合法）',
  tt.validateTreeDecision(
    { ...goodMerge, lineId: 'ts:3', afterEventId: 'A#3' },
    [...LIB, { id: 'ts:3', motif: 12, name: '数天不数条目', entries: [{ eventId: 'A#3', summary: '四十天照数', at: 3, daypartKey: '2026-07-12#晚上' }], firstAt: 3, lastAt: 3, hits: 1 }],
    TEXTS, posOf,
  ).ok === true);
check('T4 ② 裁决里 lineId／afterEventId 都留了下来',
  rMerge.decision.lineId === 'ts:1' && rMerge.decision.afterEventId === 'A#1' && rMerge.decision.lineName === null,
  rMerge.decision);

// ── T5 ③ 开新线 ──────────────────────────────────────────────────────────────
console.log('── T5 ③ 开新线');
check('T5 ③ 有 lineName ⇒ 收下', tt.validateTreeDecision(goodNew, LIB, TEXTS, posOf).ok === true);
check('T5 ③ 空 lineName ⇒ 拦（负控制）', tt.validateTreeDecision({ ...goodNew, lineName: '' }, LIB, TEXTS, posOf)
  .checks.find((c) => c.id === '③').ok === false);
check('T5 ③ 全空格 lineName ⇒ 拦', tt.validateTreeDecision({ ...goodNew, lineName: '   ' }, LIB, TEXTS, posOf).ok === false);
check('T5 ③ 缺 lineName 字段 ⇒ 拦', tt.validateTreeDecision({ ...goodNew, lineName: undefined }, LIB, TEXTS, posOf).ok === false);
check('T5 ③ 开新线时 afterEventId 不参与判定（给空也收下）',
  tt.validateTreeDecision({ ...goodNew, afterEventId: '' }, LIB, TEXTS, posOf).ok === true);
check('T5 ③ 裁决里 lineName 留下、afterEventId 归 null',
  tt.validateTreeDecision(goodNew, LIB, TEXTS, posOf).decision.lineName === '四十天怎么等'
  && tt.validateTreeDecision({ ...goodNew, afterEventId: 'A#1' }, LIB, TEXTS, posOf).decision.afterEventId === null);

// ── T6 ④ 不落线 ──────────────────────────────────────────────────────────────
console.log('── T6 ④ 不落线');
const dropGood = { motif: 12, action: '不落线', why: '只是应答' };
check('T6 ④ why 非空 ⇒ 收下', tt.validateTreeDecision(dropGood, LIB, TEXTS, posOf).ok === true);
check('T6 ④ 空 why ⇒ 拦（负控制）', tt.validateTreeDecision({ ...dropGood, why: '' }, LIB, TEXTS, posOf)
  .checks.find((c) => c.id === '④').ok === false);
check('T6 ④ 缺 why 字段 ⇒ 拦', tt.validateTreeDecision({ motif: 12, action: '不落线' }, LIB, TEXTS, posOf).ok === false);
check('T6 ④ 不落线不需要 lineId／lineName',
  tt.validateTreeDecision(dropGood, LIB, TEXTS, posOf).decision.summary === ''
  && tt.validateTreeDecision(dropGood, LIB, TEXTS, posOf).decision.lineId === null);

// ── T7 ⑤ summary ＋ 事实 ─────────────────────────────────────────────────────
console.log('── T7 ⑤ summary／事实');
check('T7 ⑤ 空 summary 被拦（负控制）', tt.validateTreeDecision({ ...goodNew, summary: '' }, [], TEXTS, posOf).ok === false);
check('T7 ⑤ 26 字被拦（负控制）', tt.validateTreeDecision({ ...goodNew, summary: '一'.repeat(26) }, [], ['一'.repeat(26)], posOf).ok === false);
check('T7 ⑤ 25 字被收下', tt.validateTreeDecision({ ...goodNew, summary: '一'.repeat(25) }, [], TEXTS, posOf).ok === true);
check('T7 ⑤ 事实编造（数字／专名／宾语不在原文）被拦（负控制）',
  tt.validateTreeDecision({ ...goodNew, summary: '他买了摩托车去西藏' }, [], TEXTS, posOf).ok === false);
check('T7 ⑤ 事实读数只在 summary 可用时给', tt.validateTreeDecision(
  { ...goodNew, summary: '他买了摩托车去西藏' }, [], TEXTS, posOf,
).checks.find((c) => c.id === '⑤').ok === false);
check('T7 ⑤ 不落线不判 summary', tt.validateTreeDecision(dropGood, LIB, TEXTS, posOf)
  .checks.find((c) => c.id === '⑤').detail.includes('不适用'));

// ── T8 ⑥ 宽容解析读数 ────────────────────────────────────────────────────────
console.log('── T8 ⑥ 宽容解析');
check('T8 ⑥ 默认（未给 receiver）按 raw 放行', tt.validateTreeDecision(goodNew, LIB, TEXTS, posOf)
  .checks.find((c) => c.id === '⑥').ok === true);
check('T8 ⑥ multiline 放行', tt.validateTreeDecision(goodNew, LIB, TEXTS, posOf, { parseMode: 'multiline' })
  .checks.find((c) => c.id === '⑥').ok === true);
check('T8 ⑥ repaired 放行且读数带修复名',
  tt.validateTreeDecision(goodNew, LIB, TEXTS, posOf, { parseMode: 'repaired', repairs: ['trailing-comma'] })
    .checks.find((c) => c.id === '⑥').detail.includes('trailing-comma'));
check('T8 ⑥ unparsable ⇒ 拦（负控制）',
  tt.validateTreeDecision(goodNew, LIB, TEXTS, posOf, { parseMode: 'unparsable' }).checks.find((c) => c.id === '⑥').ok === false);
check('T8 ⑥ 未知模式 ⇒ 拦（不猜）',
  tt.validateTreeDecision(goodNew, LIB, TEXTS, posOf, { parseMode: 'whatever' }).checks.find((c) => c.id === '⑥').ok === false);
check('T8 ⑥ unparsable 时整条不通过', tt.validateTreeDecision(goodNew, LIB, TEXTS, posOf, { parseMode: 'unparsable' }).ok === false);

// ── T9 loop ─────────────────────────────────────────────────────────────────
console.log('── T9 loop');
const SEGMENTS = [
  { eventId: 'ev:1', daypartKey: '2026-07-12#晚上', at: 1, sentences: [{ text: '他下个月要走四十天去远行。', speaker: 'user' }, { text: '我把这句话记下了。', speaker: 'her' }] },
];
const goodReply = JSON.stringify(goodNew);
const seenPrompts = [];
const retryRun = await tt.mergeTreeLines({
  segments: SEGMENTS, now: 10, posOf,
  askModel: (req) => { seenPrompts.push(req.prompt); return seenPrompts.length === 1 ? '{}' : goodReply; },
});
check('T9 坏一次后好 ⇒ attempts=2', retryRun.counts.attempts === 2 && retryRun.readings[0].attempts.length === 2, retryRun.counts);
check('T9 第二次提示词带具体错误', seenPrompts[1].includes('上一次回复没通过校验'));
check('T9 落库成 ts:1、标题＝lineName、母题 12',
  retryRun.lines.length === 1 && retryRun.lines[0].id === 'ts:1'
  && retryRun.lines[0].name === '四十天怎么等' && retryRun.lines[0].motif === 12,
  retryRun.lines);
const badRun = await tt.mergeTreeLines({
  segments: SEGMENTS, now: 10, posOf,
  askModel: () => JSON.stringify({ ...goodNew, lineName: '' }),
});
check('T9 三次都坏 ⇒ pending 带 ③ 的错误', badRun.counts.pending === 1 && badRun.pending[0].lastError.includes('③'), badRun.pending);
const idemRun = await tt.mergeTreeLines({ lines: retryRun.lines, segments: SEGMENTS, now: 10, posOf, askModel: () => goodReply });
check('T9 幂等：同 eventId 二次 ⇒ alreadyMerged（零调用）', idemRun.counts.alreadyMerged === 1 && idemRun.counts.attempts === 0, idemRun.counts);
const mergeRun = await tt.mergeTreeLines({
  lines: retryRun.lines, now: 20, posOf,
  segments: [{ eventId: 'ev:2', daypartKey: '2026-07-12#睡前', at: 20, sentences: [{ text: '他说要走四十天去远行。', speaker: 'user' }] }],
  askModel: () => JSON.stringify({ ...goodMerge, afterEventId: 'ev:1', summary: '他说要走四十天' }),
});
check('T9 同母题下第二段接到第一条线（不新开）',
  mergeRun.lines.length === 1 && mergeRun.lines[0].entries.length === 2 && mergeRun.counts.merged === 1,
  { lines: mergeRun.lines.length, counts: mergeRun.counts });
check('T9 接在 afterEventId 之后：顺序 = ev:1, ev:2',
  mergeRun.lines[0].entries.map((e) => e.eventId).join(',') === 'ev:1,ev:2',
  mergeRun.lines[0].entries.map((e) => e.eventId));

// ── T10 落库 ────────────────────────────────────────────────────────────────
console.log('── T10 落库');
const dNew = tt.validateTreeDecision(goodNew, [], TEXTS, posOf).decision;
const dMerge = tt.validateTreeDecision(goodMerge, LIB, TEXTS, posOf).decision;
const appliedMerge = tt.applyTreeDecision(LIB, { eventId: 'A#2', daypartKey: '2026-07-12#睡前' }, dMerge, 5);
check('T10 merge 追加 entry、历史不动',
  appliedMerge.lines[0].entries.length === 2
  && appliedMerge.lines[0].entries[0].eventId === 'A#1'
  && appliedMerge.reading.entries === 2);
check('T10 merge 的读数是 ts:1 与 afterEventId',
  appliedMerge.reading.lineId === 'ts:1' && appliedMerge.reading.afterEventId === 'A#1');
check('T10 drop 不动线', tt.applyTreeDecision(LIB, { eventId: 'A#2' }, tt.validateTreeDecision(dropGood, LIB, TEXTS, posOf).decision, 5).lines.length === 2);
check('T10 手搓「跨母题 merge」直接抛', await throwsAsync(async () => tt.applyTreeDecision(LIB, { eventId: 'A#2' }, { ...dMerge, motif: 7 }, 5)));
check('T10 手搓「afterEventId 不在线」直接抛', await throwsAsync(async () => tt.applyTreeDecision(LIB, { eventId: 'A#2' }, { ...dMerge, afterEventId: 'C#2' }, 5)));
check('T10 手搓「new 缺 lineName」直接抛', await throwsAsync(async () => tt.applyTreeDecision([], { eventId: 'A#2' }, { ...dNew, lineName: null }, 5)));
check('T10 nextTreeLineSeq 不复用空号', tt.nextTreeLineSeq([LINE_A, { ...LINE_B, id: 'ts:7' }]) === 8, tt.nextTreeLineSeq([LINE_A, { ...LINE_B, id: 'ts:7' }]));
const twoLines = tt.applyTreeDecision(LIB, { eventId: 'A#2', daypartKey: '2026-07-12#睡前' }, dNew, 9);
check('T10 new 在该母题下另开一条线（同母题多条线）',
  twoLines.lines.length === 3 && twoLines.lines[2].id === 'ts:3' && twoLines.lines[2].motif === 12 && twoLines.lines[2].name === '四十天怎么等',
  twoLines.lines.map((l) => `${l.id}/${l.motif}`));
// 插进中间：先造一条挂了 3 段的线，把新段接在第 1 段之后
const longLine = {
  id: 'ts:1', motif: 12, name: '四十天怎么等',
  entries: [
    { eventId: 'E1', summary: '一', at: 1, daypartKey: '2026-07-12#早上' },
    { eventId: 'E2', summary: '二', at: 2, daypartKey: '2026-07-12#晚上' },
    { eventId: 'E3', summary: '三', at: 3, daypartKey: '2026-07-12#睡前' },
  ],
  firstAt: 1, lastAt: 3, hits: 3,
};
const inserted = tt.applyTreeDecision([longLine], { eventId: 'E9', daypartKey: '2026-07-12#下午' },
  { action: 'merge', motif: 12, lineId: 'ts:1', afterEventId: 'E1', lineName: null, summary: '他说要走四十天', why: null }, 2.5);
check('T10 接在某段之后＝插在它后面（顺序 E1,E9,E2,E3）',
  inserted.lines[0].entries.map((e) => e.eventId).join(',') === 'E1,E9,E2,E3',
  inserted.lines[0].entries.map((e) => e.eventId));

// ── T11 纪律 ────────────────────────────────────────────────────────────────
console.log('── T11 纪律');
const src = fs.readFileSync('app/src/core/memory/topic-tree.ts', 'utf8');
check('T11 无 fetch／http 端点／密钥名', !/\bfetch\s*\(|https?:\/\/|API_KEY|Authorization/iu.test(src));
check('T11 无字面相似度兜底（theta／jaccard／similarity）', !/theta|jaccard|similarity/iu.test(src));
check('T11 六条读数恒定输出（①,②,③,④,⑤,⑥）',
  tt.validateTreeDecision(goodMerge, LIB, TEXTS, posOf).checks.map((c) => c.id).join(',') === '①,②,③,④,⑤,⑥');
check('T11 不读时钟／随机（纯函数）', !/Date\.now|new Date|Math\.random/u.test(src));
check('T11 落库不改历史（入参冻结后仍可读）', LIB[0].entries.length === 1 && LIB.length === 2);

// ── T12 负控制逐条统计 ───────────────────────────────────────────────────────
console.log('── T12 负控制逐条统计');
const negativeCases = [
  ['①', { ...goodMerge, motif: 17 }],
  ['②', { ...goodMerge, motif: 7 }],
  ['③', { ...goodNew, lineName: '' }],
  ['④', { motif: 12, action: '不落线', why: '' }],
  ['⑤', { ...goodMerge, summary: '' }],
  ['⑥', { ...goodMerge, parseModeUnused: true }],
];
const rejectedAt = {};
for (const [gate, candidate] of negativeCases) {
  const receiver = gate === '⑥' ? { parseMode: 'unparsable' } : undefined;
  const result = tt.validateTreeDecision(candidate, LIB, TEXTS, posOf, receiver);
  rejectedAt[gate] = result.checks.some((c) => c.id === gate && c.ok === false);
}
check('T12 六条各有一个真被拦下的负控制', Object.values(rejectedAt).every((v) => v === true), rejectedAt);

// ── T13 树渲染 ──────────────────────────────────────────────────────────────
console.log('── T13 树');
const treeLines = [
  { ...LINE_A, entries: [
    { eventId: 'A#1', summary: '他说要走四十天，我数天不数条目', at: 1, daypartKey: '2026-07-12#晚上' },
    { eventId: 'A#2', summary: '他要我按真实想不想说话来', at: 2, daypartKey: '2026-07-12#睡前' },
  ], hits: 2, lastAt: 2 },
  LINE_B,
];
const tree = tt.renderTree(treeLines);
check('T13 母题分组行「母题 12 我该不该等」在前', tree.split('\n')[0] === '母题 12 我该不该等', tree.split('\n')[0]);
check('T13 母题升序（12 在 7 之后）', tree.indexOf('母题 12') < tree.indexOf('母题 7'), tree.split('\n').filter((l) => l.startsWith('母题')));
check('T13 线标题带线号与「」', tree.includes('  ├ 线 ts:1「四十天怎么等」') || tree.includes('  └ 线 ts:1「四十天怎么等」'), tree);
check('T13 段按挂上的顺序、带 [07-12 晚上] 与段号',
  tree.includes('1. [07-12 晚上] A#1 他说要走四十天，我数天不数条目')
  && tree.includes('2. [07-12 睡前] A#2 他要我按真实想不想说话来'), tree);
check('T13 空树有明确写法', tt.renderTree([]) === '（空的树：还没有任何话题线）', tt.renderTree([]));
check('T13 单线单段的枝线用 └', tt.renderTree([LINE_A]).includes('  └ 线 ts:1「四十天怎么等」'), tt.renderTree([LINE_A]));
const dist2 = tt.treeDistribution(treeLines);
check('T13 母题分布：母题 12 一条线两段、母题 7 一条线一段',
  dist2.length === 2 && dist2[0].motif === 12 && dist2[0].lines === 1 && dist2[0].segments === 2
  && dist2[1].motif === 7 && dist2[1].segments === 1, dist2);
check('T13 时段标签解析', tt.entryTimeLabel('2026-07-12#晚上') === '[07-12 晚上]' && tt.entryTimeLabel('bad') === '[—]');

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
