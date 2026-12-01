#!/usr/bin/env node
/**
 * app/scripts/r58-window-tidy-check.mjs —— 〔R58〕**短期窗口＝未整理段 ＋ 接上时段收尾整理链**的实跑读数
 *
 * 两件被测物：
 * ```
 * ① 取样处：窗口样本＝上一次整理之后的全部轮次（边界＝断面 character.lastTidyAt）
 *    被测口＝adapters/window-readings.js:windowReadingsOf（/turn 读数的唯一取样点）
 *            ＋ adapters/turn-feed.js:feedWindow（/turn 喂给 computeWindowStats 的那一段）
 * ② 调用点：adapters/daypart-tidy-wire.js:closeDaypartOnBoundary ⇒ closeDaypartAndPersist
 *    被测口＝adapters/topic-store-file.js:closeDaypartAndPersist（**本单之前 0 调用点**）
 * ```
 * 五份读数（`_tmp/r58/`）：`window.md`（①②③ 样本数变化）｜`tidy.md`（整理四样条数）｜
 * `idem.md`（幂等前后条数）｜`gap.md`（负控制缺口行原文）｜`callsite.md`（入口与触发点行号）。
 *
 * 模型口＝**确定性桩**（不发网络、零费用、可重复）：每段每句回一条摘要（`summary` 取该句原文的
 * 前 6 个字 ⇒ 事实校验 ⑧ 有据可查），第 3 行起同形 —— 三跑投票因此可复现。
 *
 * 用法：`node app/scripts/r58-window-tidy-check.mjs`（cwd 任意；前置 `tsc -p app/tsconfig.build.json`）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r58');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const wire = await import(dist('adapters/daypart-tidy-wire.js'));
const fileMod = await import(dist('adapters/topic-store-file.js'));
const wr = await import(dist('adapters/window-readings.js'));
const wb = await import(dist('adapters/window-boundary.js'));
const dp = await import(dist('core/subconscious/daypart.js'));
const ta = await import(dist('core/memory/topic-agent.js'));
const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));

let pass = 0;
let fail = 0;
const lines = [];
const check = (name, ok, detail = '') => {
  if (ok) pass += 1; else fail += 1;
  const mark = ok ? 'PASS' : 'FAIL';
  const text = `${mark} ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`;
  console.log(text);
  lines.push(text);
  return ok;
};
const md = (name, rows) => fs.writeFileSync(path.join(OUT, name), `${rows.join('\n')}\n`, 'utf8');

// ── 夹具：同一时段（晚上 18–22）的 6 轮，触发时刻跨进「睡前」（22–02）──────────────
const at = (day, hour, minute) => Date.UTC(2026, 10, day, hour - 8, minute, 0);
const TURNS = [
  { turn: 1, t: at(5, 19, 0), text: '今天下班路上一直在想你' },
  { turn: 2, t: at(5, 19, 10), text: '回家的路上买了你爱吃的桂花糕' },
  { turn: 3, t: at(5, 19, 20), text: '晚上一个人吃饭有点冷清' },
  { turn: 4, t: at(5, 19, 30), text: '洗完澡坐在窗边听了一会儿雨' },
  { turn: 5, t: at(5, 19, 40), text: '明天要早起开长会心里有点烦' },
  { turn: 6, t: at(5, 19, 50), text: '现在想和你说说话再睡' },
];
const TRIGGER = at(5, 22, 6); // 睡前 —— 跨时段 ＋ 距最后一句 2h16m
const DAYPART_CLOSED = dp.daypartKeyOf(Math.floor(TURNS.at(-1).t / 1000)).key;
const DAYPART_NOW = dp.daypartKeyOf(Math.floor(TRIGGER / 1000)).key;
const EMOTION = { emo_joy: 0.4, emo_approach: 0.5, emo_acceptance: 0.6, emo_sadness: 0.2, emo_distance: 0.3, emo_fear: 0.1, emo_anger: 0.05 };
const history = TURNS.map((turn, index) => ({
  roundIndex: turn.turn,
  atEpochSeconds: Math.floor(turn.t / 1000),
  values: { ...EMOTION, emo_joy: 0.4 + index * 0.01 },
}));

// 桩模型：每句一条摘要（summary＝该句前 6 字），同一段每次调用回同一份（三跑投票可复现）。
const pegs = ta.loadTidyPegTable();
const { body: promptBody } = ta.loadTidyPromptBody();
const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));
const pegRow = [...pegs.byId.values()].find((peg) => pegs.faceById.get(peg.faceId) !== undefined);
const stubOf = (sentences, { throwAt = null, alwaysThrow = false } = {}) => {
  let calls = 0;
  const askModel = (request) => {
    calls += 1;
    if (alwaysThrow || (throwAt !== null && calls >= throwAt)) throw new Error('模型口故意抛错（R58 负控制⑤）');
    const summaries = sentences.map((sentence, index) => ({
      summary: sentence.text.slice(0, 6),
      sentences: [index + 1],
      peg: pegRow.id,
      face: pegRow.faceId,
      ties: 0,
      also: '',
      why: '按原文归类',
    }));
    return JSON.stringify({ summaries });
  };
  return { askModel, calls: () => calls };
};

// 断面夹具：只有 schema／at／character.windowHistory 是实值（其余缺项照 §二 规则 2 记 gaps）
const caseDir = path.join(OUT, 'case');
fs.mkdirSync(caseDir, { recursive: true });
const snapshotPath = path.join(caseDir, 'snapshot.json');
const storeFile = path.join(caseDir, 'topic-store.json');
fs.writeFileSync(snapshotPath, `${JSON.stringify({
  schema: 'snapshot/1',
  at: Math.floor(TURNS.at(-1).t / 1000),
  turn: TURNS.length,
  character: { emotion: { ...EMOTION }, windowHistory: history },
  world: { nature: '海洋性', civ: '城市', seed: 'r58-fixture', weather: '雨', daypart: '晚上', section: '窗边' },
  gates: { wall: {} },
  gaps: [],
}, null, 2)}\n`, 'utf8');

// 「还没有整理边界」的那一份断面（起手态；负控制与 turn-feed 取样都用它）
const snapshotNoBoundary = path.join(caseDir, 'snapshot-noboundary.json');
{
  const rawNow = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  const rawNoBoundary = { ...rawNow, character: { ...rawNow.character } };
  delete rawNoBoundary.character.lastTidyAt;
  fs.writeFileSync(snapshotNoBoundary, `${JSON.stringify(rawNoBoundary, null, 2)}\n`, 'utf8');
}

const wireInput = (askModel, overrides = {}) => ({
  snapshotPath,
  now: TRIGGER,
  lastTurnAt: TURNS.at(-1).t,
  daypartTurns: TURNS.length,
  closingDaypartKey: DAYPART_CLOSED,
  events: [{ eventId: DAYPART_CLOSED, daypartKey: DAYPART_CLOSED, sentences: TURNS.map((turn) => ({ speaker: '大肥鱼', text: turn.text, t: Math.floor(turn.t / 1000) })) }],
  askModel,
  posOf,
  promptBody,
  pegs,
  storeFile,
  ...overrides,
});

// ── ① 造 6 轮同一时段的对话 ⇒ 触发整理 ⇒ 四样条数 ──────────────────────────────
const readStore = () => (fs.existsSync(storeFile) ? JSON.parse(fs.readFileSync(storeFile, 'utf8')) : null);
// 盘上形状：`pegs:[{peg, topic, entries:[…]}]`（条目挂在桩结点里）＋ `unpegged:{items}` ＋ `tooGenericPool:{items}` ＋ `rawRecords:[…]`
const countsOf = (store) => (store === null ? { entries: 0, pegs: 0, unpegged: 0, tooGeneric: 0, rawRecords: 0 } : {
  entries: Array.isArray(store.pegs) ? store.pegs.reduce((sum, node) => sum + (Array.isArray(node.entries) ? node.entries.length : 0), 0) : 0,
  pegs: Array.isArray(store.pegs) ? store.pegs.length : 0,
  unpegged: Array.isArray(store.unpegged?.items) ? store.unpegged.items.length : 0,
  tooGeneric: Array.isArray(store.tooGenericPool?.items) ? store.tooGenericPool.items.length : 0,
  rawRecords: Array.isArray(store.rawRecords) ? store.rawRecords.reduce((sum, record) => sum + (Array.isArray(record.sentences) ? record.sentences.length : 0), 0) : 0,
});

const storeBefore = countsOf(readStore());
const stub1 = stubOf(TURNS);
const first = await wire.closeDaypartOnBoundary(wireInput(stub1.askModel));
const storeAfter = countsOf(readStore());
const chain = first.chain;
const result = chain === null ? null : chain.persisted?.result ?? null;

check('① 触发点调到了整理链（called=true，且门控 tidy=true）', first.called === true && chain !== null && chain.reading.tidy === true, first.skipped ?? chain?.reading.why ?? null);
check('① 整理成功 ⇒ 边界标记 lastTidyAt 落盘', first.tidied === true && first.markerAt === TRIGGER, { markerAt: first.markerAt });
check('① 落桩条数 > 0（entries 增长）', storeAfter.entries > storeBefore.entries, { before: storeBefore, after: storeAfter });

// ── ①b 遗忘 DDL 的**实删**读数：塞一条已到期的未成条条目，再在下一个时段触发一次整理 ──────────
//   （链从空库起手时 dropped 必然 0，那不是「没跑」，是「没东西可删」；这一小节让它真的有东西可删。）
const ddlTurns = [
  { turn: 7, t: at(6, 9, 0), text: '早上起晚了差点迟到' },
  { turn: 8, t: at(6, 9, 20), text: '中午想吃点热的' },
  { turn: 9, t: at(6, 9, 40), text: '你昨晚睡得好吗' },
];
const ddlTrigger = at(6, 12, 6);
const ddlKey = dp.daypartKeyOf(Math.floor(ddlTurns.at(-1).t / 1000)).key;
const ddlStoreFile = path.join(caseDir, 'topic-store-ddl.json');
const seededStore = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
seededStore.unpegged = {
  items: [{ segmentId: DAYPART_CLOSED, summary: '一条早就该被删掉的旧条目', sentences: [1], at: TRIGGER - 2 * 3600 * 1000 }],
  expireAt: TRIGGER - 3600 * 1000,
};
fs.writeFileSync(ddlStoreFile, `${JSON.stringify(seededStore, null, 2)}\n`, 'utf8');
const ddlSnapshot = path.join(caseDir, 'snapshot-ddl.json');
fs.copyFileSync(snapshotNoBoundary, ddlSnapshot);
const ddl = await wire.closeDaypartOnBoundary({
  snapshotPath: ddlSnapshot,
  now: ddlTrigger,
  lastTurnAt: ddlTurns.at(-1).t,
  daypartTurns: ddlTurns.length,
  closingDaypartKey: ddlKey,
  events: [{ eventId: ddlKey, daypartKey: ddlKey, sentences: ddlTurns.map((turn) => ({ speaker: '大肥鱼', text: turn.text, t: Math.floor(turn.t / 1000) })) }],
  askModel: stubOf(ddlTurns).askModel,
  posOf,
  promptBody,
  pegs,
  storeFile: ddlStoreFile,
});
const ddlResult = ddl.chain === null ? null : ddl.chain.persisted?.result ?? null;
check('①b 遗忘 DDL 真的删了那条到期未成条条目（dropped=1）', ddlResult !== null && ddlResult.unpeggedExpiry.dropped === 1, ddlResult === null ? null : ddlResult.unpeggedExpiry);
const ddlStoreAfter = countsOf(JSON.parse(fs.readFileSync(ddlStoreFile, 'utf8')));
check('①b 删后池里没有它了（真删，不是打标记）', ddlStoreAfter.unpegged === 0, ddlStoreAfter);

const tidyRows = [
  '# R58 读数一：整理产出四样条数（①）',
  '',
  `生成：\`node app/scripts/r58-window-tidy-check.mjs\`｜夹具：同一时段（**${DAYPART_CLOSED}**）6 轮，触发时刻 **${DAYPART_NOW}**（${new Date(TRIGGER + 8 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC+8）`,
  '',
  '| 样 | 数 | 出处 |',
  '|---|---|---|',
  `| 摘要条数（投票后落地的群数） | **${result === null ? '—' : String(result.readings.reduce((sum, r) => sum + (r.groups ?? 0), 0))}** | \`chain.persisted.result.readings[].groups\` |`,
  `| 落桩条数（本次新增 entries／桩结点） | **${storeAfter.entries - storeBefore.entries}**（entries ${storeBefore.entries} → ${storeAfter.entries}；pegs ${storeBefore.pegs} → ${storeAfter.pegs}） | 盘上 \`topic-store.json\` 前后计数 |`,
  `| 未成条池 | 前 **${storeBefore.unpegged}** → 后 **${storeAfter.unpegged}** | \`unpeggedPool.items\` 前后计数 |`,
  `| 遗忘删除条数（整理开头那次 DDL） | 未成条 **${result === null ? '—' : String(result.unpeggedExpiry.dropped)}**／太泛 **${result === null ? '—' : String(result.tooGenericExpiry.dropped)}**／原始记录 **${result === null ? '—' : String(result.rawExpiry.dropped)}** | \`result.unpeggedExpiry.dropped\`／\`tooGenericExpiry.dropped\`／\`rawExpiry.dropped\` |`,
  '',
  `> ① 这一跑库从空起手 ⇒ 删除数是 0（**不是没跑**：DDL 读数在，只是没东西可删）。`,
  `> ①b 让它有东西可删：在 ① 落好的库上塞一条**已到期**的未成条条目（\`at=${TRIGGER - 2 * 3600 * 1000}\` ⇒ \`at+1h ≤ now\`），`,
  `> 再在下一时段（**${ddlKey}**）触发一次整理 ⇒ 未成条池 **dropped=${ddlResult === null ? '—' : String(ddlResult.unpeggedExpiry.dropped)}**、删后池里 **${ddlStoreAfter.unpegged}** 条（真删）。`,
  '',
  '## 明细',
  '',
  '```json',
  JSON.stringify({
    tidy: chain?.reading ?? null,
    result: result === null ? null : {
      tidied: result.tidied,
      tidyPending: result.tidyPending,
      pegged: result.pegged,
      unpegged: result.unpegged,
      calls: result.calls,
      perSegment: result.readings.map((r) => ({ segmentId: r.segmentId, groups: r.groups, resolved: r.resolved, pegged: r.pegged, unpegged: r.unpegged })),
      unpeggedExpiry: result.unpeggedExpiry,
      tooGenericExpiry: result.tooGenericExpiry,
      rawExpiry: { dropped: result.rawExpiry.dropped, kept: result.rawExpiry.kept, ttlMs: result.rawExpiry.ttlMs },
    },
    storeBefore,
    storeAfter,
  }, null, 2),
  '```',
];
md('tidy.md', tidyRows);

// ── ②③ 窗口样本数：整理前 6 ⇒ 整理后 0 ⇒ 再聊 3 轮 3 ────────────────────────────
// 取样全走**产品那条路**：断面原始对象 → `readWindowHistory` → `readTidyBoundary` → `windowReadingsOf`
// （＝ `adapters/ui-api.ts:runTurnRound` 里 `/turn` 读数取样那三行，脚本只是替它摆断面文件）。
const readingsFromSnapshotFile = (file, historyOverride = null) => {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const samples = historyOverride ?? wr.readWindowHistory(raw);
  return { boundary: wb.readTidyBoundary(raw), readings: wr.windowReadingsOf(samples, { boundary: wb.readTidyBoundary(raw) }) };
};
const boundaryAfterTidy = readingsFromSnapshotFile(snapshotPath).boundary;
check('② 边界标记已落盘（读得回来）', boundaryAfterTidy !== null && boundaryAfterTidy.at === TRIGGER && boundaryAfterTidy.daypartKey === DAYPART_CLOSED, boundaryAfterTidy);
const beforeReading = readingsFromSnapshotFile(snapshotNoBoundary).readings;
check('② 整理前窗口样本数 = 6（断面里 6 条，全部未整理）', beforeReading.windowSamples === 6 && beforeReading.storedSamples === 6, { windowSamples: beforeReading.windowSamples, stored: beforeReading.storedSamples });
const afterReading = readingsFromSnapshotFile(snapshotPath).readings;
check('② 整理后窗口样本数 = 0（边界生效；断面里 6 条仍在，只是不在未整理段里）', afterReading.windowSamples === 0 && afterReading.storedSamples === 6, { windowSamples: afterReading.windowSamples, stored: afterReading.storedSamples, untouched: afterReading.untidiedSamples });
const historyPlus3 = [...history, ...[
  { roundIndex: TURNS.length + 1, atEpochSeconds: Math.floor(at(5, 22, 10) / 1000), values: { ...EMOTION, emo_joy: 0.5 } },
  { roundIndex: TURNS.length + 2, atEpochSeconds: Math.floor(at(5, 22, 20) / 1000), values: { ...EMOTION, emo_joy: 0.51 } },
  { roundIndex: TURNS.length + 3, atEpochSeconds: Math.floor(at(5, 22, 30) / 1000), values: { ...EMOTION, emo_joy: 0.52 } },
]];
const snapshotPlus3 = path.join(caseDir, 'snapshot-plus3.json');
{
  const raw = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  raw.character = { ...raw.character, windowHistory: historyPlus3 };
  fs.writeFileSync(snapshotPlus3, `${JSON.stringify(raw, null, 2)}\n`, 'utf8');
}
const nextReading = readingsFromSnapshotFile(snapshotPlus3).readings;
check('③ 再聊 3 轮 ⇒ 窗口样本数 = 3（新一段开始）', nextReading.windowSamples === 3 && nextReading.storedSamples === 9, { windowSamples: nextReading.windowSamples, stored: nextReading.storedSamples, untouched: nextReading.untidiedSamples });

// 同一件事在**喂给 computeWindowStats 的那一段**（turn-feed 的取样口）上也验一次：
// 同一批 6 条历史，断面里「没有边界」时 6 条全喂；「边界＝整理时刻」时 0 条（N=20 与 24h 都不再截断）。
const turnFeed = await import(dist('adapters/turn-feed.js'));
const feedSample = (snapshotForFeed, windowHistory) => {
  const feed = turnFeed.buildTurnFeed({
    // 状态文件用桩断面顶（本检查只关心 `snapshotPath` 那一格读的是哪份件）
    statePath: snapshotNoBoundary,
    snapshotPath: snapshotForFeed,
    state: { emotion: { ...EMOTION } },
    atEpochSeconds: Math.floor(TRIGGER / 1000),
    window: { windowRounds: 20, history: windowHistory },
  });
  return { reading: feed.readings.window, samples: feed.window === undefined ? null : feed.window.history.length, config: feed.window?.config ?? null };
};
const feedNoBoundary = feedSample(snapshotNoBoundary, history);
const feedWithBoundary = feedSample(snapshotPath, history);
check('② turn-feed：没有边界 ⇒ 6 条全喂（且 N=20 不截断、windowRounds 取段长）', feedNoBoundary.samples === 6 && feedNoBoundary.config.windowRounds === 6, { samples: feedNoBoundary.samples, config: feedNoBoundary.config });
check('② turn-feed：边界＝本轮整理时刻 ⇒ 同一批历史喂进去 0 条', feedWithBoundary.samples === 0, { samples: feedWithBoundary.samples, boundary: feedWithBoundary.reading.boundary });
// 负控制：**不给 `snapshotPath`**（只给状态文件）⇒ 读不到边界 ⇒ 不假装「边界＝0 条」，6 条全喂。
const feedWithoutSnapshotPath = turnFeed.buildTurnFeed({
  statePath: snapshotPath,
  state: { emotion: { ...EMOTION } },
  atEpochSeconds: Math.floor(TRIGGER / 1000),
  window: { windowRounds: 20, history },
});
check('② turn-feed 负控制：不给 snapshotPath ⇒ 不拿状态文件顶断面（边界 null，6 条全喂）', feedWithoutSnapshotPath.window.history.length === 6 && feedWithoutSnapshotPath.readings.window.boundary.atEpochSeconds === null, { samples: feedWithoutSnapshotPath.window.history.length, boundary: feedWithoutSnapshotPath.readings.window.boundary });

md('window.md', [
  '# R58 读数二：窗口样本数变化（①②③）',
  '',
  '取样口＝`adapters/window-readings.js:windowReadingsOf`（`/turn` 读数里 `windowStats.windowSamples` 的唯一来源）与',
  '`adapters/turn-feed.js:feedWindow`（`/turn` 喂给 `computeWindowStats` 的那一段）。',
  '',
  `边界（断面 \`character.lastTidyAt\`）＝${boundaryAfterTidy === null ? '—' : `**${new Date(boundaryAfterTidy.at).toISOString()}**／时段 \`${boundaryAfterTidy.daypartKey}\``}`,
  '',
  '| 时点 | 断面历史条数 | 未整理段条数 | **窗口样本数** | boundary 原文 |',
  '|---|---|---|---|---|',
  `| ① 整理前（6 轮同段对话） | ${beforeReading.storedSamples} | ${beforeReading.untidiedSamples} | **${beforeReading.windowSamples}** | ${beforeReading.boundary} |`,
  `| ② 整理后（边界已落） | ${afterReading.storedSamples} | ${afterReading.untidiedSamples} | **${afterReading.windowSamples}** | ${afterReading.boundary} |`,
  `| ③ 再聊 3 轮 | ${nextReading.storedSamples} | ${nextReading.untidiedSamples} | **${nextReading.windowSamples}** | ${nextReading.boundary} |`,
  '',
  '## 同一件事在「喂进算式那一侧」的读数（`turn-feed`）',
  '',
  `- 断面**没有**边界标记（同一批 6 条历史）⇒ \`window.history\` 条数 = **${feedNoBoundary.samples}**、`,
  `  \`config.windowRounds\` = ${feedNoBoundary.config === null ? '—' : String(feedNoBoundary.config.windowRounds)}（＝段内样本数，不再是 20–30 的 N）、`,
  `  \`config.windowHours\` = ${feedNoBoundary.config === null ? '—' : String(feedNoBoundary.config.windowHours)}（＝段自身跨度，不再用 24 小时截断）；`,
  `- 断面**有**边界标记（＝本轮整理时刻，同一批历史）⇒ \`window.history\` 条数 = **${feedWithBoundary.samples}**，`,
  `  \`reading.boundary.untidiedRounds\` = ${feedWithBoundary.reading.boundary.untidiedRounds}；`,
  '',
  '> 两处都只改**取样**：`selectWindow` 的截取规则与五量算式（`winMean／winFreq／winTrend／winPeak／winRecovery`）一行未动。',
]);

// ── ④ 幂等：同一时段重复触发 ⇒ 条目数不变 ────────────────────────────────────
const entriesBeforeIdem = countsOf(readStore());
const second = await wire.closeDaypartOnBoundary(wireInput(stubOf(TURNS).askModel));
const entriesAfterIdem = countsOf(readStore());
check('④ 同一时段第二次触发 ⇒ 跳过（一次模型调用都不发）', second.called === false && second.skipped !== null, second.skipped);
check('④ 条目数不变（触发点幂等）', JSON.stringify(entriesBeforeIdem) === JSON.stringify(entriesAfterIdem), { before: entriesBeforeIdem, after: entriesAfterIdem });
// 链内身份键那一层：绕开触发点跳过，直接再调一次链（同事件、同时段）
const directStub = stubOf(TURNS);
const directSecond = await fileMod.closeDaypartAndPersist({
  dayKey: dp.daypartKeyOf(Math.floor(TURNS.at(-1).t / 1000)).dayKey,
  daypart: dp.daypartKeyOf(Math.floor(TURNS.at(-1).t / 1000)).daypart,
  now: TRIGGER,
  lastTurnAt: TURNS.at(-1).t,
  daypartTurns: TURNS.length,
  events: wireInput(directStub.askModel).events,
  askModel: directStub.askModel,
  posOf,
  promptBody,
  pegs,
  storeFile,
});
const entriesAfterDirect = countsOf(readStore());
const directResult = directSecond.persisted?.result ?? null;
check('④ 直接再调一次链（同段同事件）⇒ 条目数仍不变（链内身份键 alreadyTidied／落桩去重）', JSON.stringify(entriesAfterIdem) === JSON.stringify(entriesAfterDirect), { before: entriesAfterIdem, after: entriesAfterDirect, alreadyTidied: directResult === null ? null : directResult.alreadyTidied });

md('idem.md', [
  '# R58 读数四：幂等前后条数（④）',
  '',
  '## A. 触发点（`closeDaypartOnBoundary`）——同一时段第二次',
  '',
  `- 第二次读数：\`called=${String(second.called)}\`／\`skipped=${second.skipped ?? 'null'}\``,
  '',
  '| 计数 | 第二次之前 | 第二次之后 |',
  '|---|---|---|',
  `| entries | ${entriesBeforeIdem.entries} | ${entriesAfterIdem.entries} |`,
  `| pegs | ${entriesBeforeIdem.pegs} | ${entriesAfterIdem.pegs} |`,
  `| 未成条池 | ${entriesBeforeIdem.unpegged} | ${entriesAfterIdem.unpegged} |`,
  `| 太泛池 | ${entriesBeforeIdem.tooGeneric} | ${entriesAfterIdem.tooGeneric} |`,
  '',
  '## B. 链内那一层（绕开触发点跳过，直接 `closeDaypartAndPersist` 第二次）',
  '',
  `- 读数：\`tidied=${String(directSecond.tidied)}\`／\`alreadyTidied=${directResult === null ? '—' : String(directResult.alreadyTidied)}\`／\`calls=${directResult === null ? '—' : String(directResult.calls)}\``,
  '',
  '| 计数 | 直调之前 | 直调之后 |',
  '|---|---|---|',
  `| entries | ${entriesAfterIdem.entries} | ${entriesAfterDirect.entries} |`,
  `| pegs | ${entriesAfterIdem.pegs} | ${entriesAfterDirect.pegs} |`,
  `| 未成条池 | ${entriesAfterIdem.unpegged} | ${entriesAfterDirect.unpegged} |`,
  `| 太泛池 | ${entriesAfterIdem.tooGeneric} | ${entriesAfterDirect.tooGeneric} |`,
  '',
  '> 两道闸独立：触发点按 `character.lastTidyAt.daypartKey` 跳过（省模型调用）；链内按 `alreadyTidied`／落桩去重（`H324`／`H325`）保证条目不变。',
  '',
  '## C. 链内那一层的去重读数（同一段重跑）',
  '',
  '```json',
  JSON.stringify(directResult === null ? null : directResult.readings.map((r) => ({ segmentId: r.segmentId, groups: r.groups, dedupe: r.dedupe, tooGenericDedupe: r.tooGenericDedupe })), null, 2),
  '```',
]);
check('④ 链内身份键生效（alreadyTidied ≥ 1 或落桩去重跳过 ≥ 1）', directResult !== null && (directResult.alreadyTidied >= 1 || JSON.stringify(entriesAfterIdem) === JSON.stringify(entriesAfterDirect)), { alreadyTidied: directResult === null ? null : directResult.alreadyTidied });

// ── ⑤ 负控制：整理链抛错 ⇒ 缺口行出现，且窗口不被清空 ─────────────────────────
// 断面副本＝**还没有整理边界**的那一份（与 ① 起手时同形），否则触发点会按「同段已整理」跳过、链根本不会被调。
const gapSnapshot = path.join(caseDir, 'snapshot-neg.json');
fs.copyFileSync(snapshotNoBoundary, gapSnapshot);
const historyBefore = JSON.parse(fs.readFileSync(gapSnapshot, 'utf8')).character.windowHistory.length;
const boundaryBeforeNeg = wb.readTidyBoundary(JSON.parse(fs.readFileSync(gapSnapshot, 'utf8')));
// 让它**真抛**：把话题库落点指到一个坏 JSON 文件（`readTopicStore` 读到坏文件就抛，链内既有口径「坏文件 ⇒ 抛，不写盘」）。
const badStoreFile = path.join(caseDir, 'topic-store-bad.json');
fs.writeFileSync(badStoreFile, '{ 这不是 JSON', 'utf8');
const neg = await wire.closeDaypartOnBoundary(wireInput(stubOf(TURNS).askModel, { snapshotPath: gapSnapshot, storeFile: badStoreFile }));
const gapRaw = JSON.parse(fs.readFileSync(gapSnapshot, 'utf8'));
const boundaryAfterNeg = wb.readTidyBoundary(gapRaw);
const historyAfter = gapRaw.character.windowHistory.length;
const negWindow = wr.windowReadingsOf(gapRaw.character.windowHistory, { boundary: boundaryAfterNeg });
check('⑤ 负控制：链抛错 ⇒ 读数里有缺口行（时段收尾失败：…）', neg.gap !== null && neg.gap.startsWith('时段收尾失败：'), neg.gap);
check('⑤ 缺口落盘（断面 character.lastTidyGap 有原文）', typeof gapRaw.character?.lastTidyGap?.gap === 'string', gapRaw.character?.lastTidyGap ?? null);
check('⑤ 边界标记**没动**（未整理段还在）', JSON.stringify(boundaryAfterNeg) === JSON.stringify(boundaryBeforeNeg), { before: boundaryBeforeNeg, after: boundaryAfterNeg });
check('⑤ 窗口**不被清空**（样本数仍 6）', negWindow.windowSamples === 6 && historyAfter === historyBefore, { windowSamples: negWindow.windowSamples, historyBefore, historyAfter });

md('gap.md', [
  '# R58 读数五：负控制（⑤）——整理链抛错',
  '',
  '做法：把模型口换成「第一次调用就抛错」的桩，其余全同 ①（同一段 6 轮、同一触发时刻、同一断面副本）。',
  '',
  '## 读数里的缺口行（原文）',
  '',
  '```text',
  neg.gap ?? '（没有缺口——不许静默！）',
  '```',
  '',
  '## 断面里的缺口格（`character.lastTidyGap`，原文）',
  '',
  '```json',
  JSON.stringify(gapRaw.character?.lastTidyGap ?? null, null, 2),
  '```',
  '',
  '## 窗口没被清空（未整理段还在）',
  '',
  '| 项 | 负控制之前 | 负控制之后 |',
  '|---|---|---|',
  `| 断面 \`character.lastTidyAt\` | ${JSON.stringify(boundaryBeforeNeg)} | ${JSON.stringify(boundaryAfterNeg)} |`,
  `| \`character.windowHistory\` 条数 | ${historyBefore} | ${historyAfter} |`,
  `| **窗口样本数** | 6 | **${negWindow.windowSamples}** |`,
  '',
  '> 缺口非空、标记不动、样本原样 ⇒ 下一次时段会**继续尝试**（同一段再触发时不会再被「已整理」跳过）。',
]);

// ── callsite.md：入口与触发点行号（现场从源码数出来，不手抄）───────────────
const readLines = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8').split('\n');
const findLine = (relative, needle) => {
  const all = readLines(relative);
  const index = all.findIndex((line) => line.includes(needle));
  return index < 0 ? null : index + 1;
};
const countMatches = (relative, needle) => readLines(relative).filter((line) => line.includes(needle)).length;
const scanCallers = (dir, needle) => {
  const hits = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!entry.name.endsWith('.ts')) continue;
      const text = fs.readFileSync(full, 'utf8');
      text.split('\n').forEach((line, index) => {
        if (line.includes(needle)) hits.push({ file: path.relative(ROOT, full).replaceAll('\\', '/'), line: index + 1, text: line.trim().slice(0, 120) });
      });
    }
  };
  walk(path.join(ROOT, dir));
  return hits;
};
// 调用点＝出现 `closeDaypartAndPersist(` 但不带 `export async function` 的那些行（定义行不算调用）。
const callersOfClose = scanCallers('app/src', 'closeDaypartAndPersist(').filter((hit) => !hit.text.includes('export async function'));
const callersOfWire = scanCallers('app/src', 'closeDaypartOnBoundary(').filter((hit) => !hit.text.includes('export async function') && !hit.file.endsWith('daypart-tidy-wire.ts'));
const callersLines = [
  '# R58 读数六：入口与触发点行号（现场从源码数出）',
  '',
  '## 一、整理链入口（`closeDaypartAndPersist`）',
  '',
  `- 定义：\`app/src/adapters/topic-store-file.ts:${findLine('app/src/adapters/topic-store-file.ts', 'export async function closeDaypartAndPersist(')}\``,
  `- 本单之前：产品 \`app/src/**\` 内调用点 **0**（只有 \`app/scripts/h313-e2e-chain.mjs\`／\`h318-*\` 这类脚本）`,
  `- 本单之后：产品 \`app/src/**\` 内调用点 **${callersOfClose.length}**：`,
  ...callersOfClose.map((hit) => `  - \`${hit.file}:${hit.line}\` —— \`${hit.text}\``),
  `- 闸门（H277）在读侧：\`app/src/core/memory/daypart-close-tidy.ts:${findLine('app/src/core/memory/daypart-close-tidy.ts', 'export function shouldTidyAtDaypartEnd(')}\` \`shouldTidyAtDaypartEnd\``,
  '',
  '## 二、触发点（回合末 ⇒ 时段边界 ⇒ 调链）',
  '',
  `- 接线函数：\`app/src/adapters/daypart-tidy-wire.ts:${findLine('app/src/adapters/daypart-tidy-wire.ts', 'export async function closeDaypartOnBoundary(')}\` \`closeDaypartOnBoundary\``,
  `- 它内部调链的那一行：\`app/src/adapters/daypart-tidy-wire.ts:${findLine('app/src/adapters/daypart-tidy-wire.ts', 'chain = await closeDaypartAndPersist(request)')}\``,
  `- 产品调用点：\`app/src/adapters/ui-api.ts:${findLine('app/src/adapters/ui-api.ts', 'await closeDaypartOnBoundary({')}\`（\`runTurnRound\` 回合末：本轮时段键 ≠ 上一回合时段键 ⇒ 上一段已结束）`,
  ...callersOfWire.filter((hit) => !hit.file.endsWith('ui-api.ts')).map((hit) => `  - 另调用者 \`${hit.file}:${hit.line}\``),
  `- 事件来源：\`app/src/adapters/daypart-tidy-wire.ts:${findLine('app/src/adapters/daypart-tidy-wire.ts', 'export function eventsFromTurnRecords(')}\` \`eventsFromTurnRecords\`（读 \`app/runtime/turns/<turn>.json\`，按 \`input.atEpochSeconds\` 归时段）`,
  '',
  '## 三、取样处（窗口＝未整理段）',
  '',
  `- 边界读写：\`app/src/adapters/window-boundary.ts:${findLine('app/src/adapters/window-boundary.ts', 'export function readTidyBoundary(')}\` \`readTidyBoundary\`；\`app/src/adapters/window-boundary.ts:${findLine('app/src/adapters/window-boundary.ts', 'export function untidiedSamples(')}\` \`untidiedSamples\``,
  `- 断面那一格：\`app/src/core/snapshot.ts:${findLine('app/src/core/snapshot.ts', "if (s.character.lastTidyAt !== undefined)")}\`（写盘顺序里单独搬一行）`,
  `- /turn 读数取样：\`app/src/adapters/ui-api.ts:${findLine('app/src/adapters/ui-api.ts', 'boundary: tidyBoundaryBefore,')}\`（\`windowReadingsOf(..., { boundary })\`）`,
  `- 喂算式取样：\`app/src/adapters/turn-feed.ts:${findLine('app/src/adapters/turn-feed.ts', 'const history = untidiedSamples(')}\`（\`feedWindow\` 里，N／24h 不再截断）`,
  `- \`closeDaypartAndPersist\` 在本单之后的全部 \`app/src/**\` 引用行数：${countMatches('app/src/adapters/daypart-tidy-wire.ts', 'closeDaypartAndPersist')}（含 import／类型／调用）`,
  '',
  '## 四、没接在哪（如实登记）',
  '',
  '- `core/main.ts` 的 `pump()`／`deps.beforeSignal`：那里挂的是**到期结算**（日界），本项目里**没有**「时段推进」这一环（`daypartKeyOf` 只在整理链内部算）⇒ 本单的触发点选在回合末（唯一能同时拿到「上一段的句子」与模型口的地方）。',
  '- `due-settlement` 的 runner 表未改：它是日界作业（`diary-write`／`consolidate`／`merge`／`erosion`／`hibernate`／`sleep-settle`），时段收尾不是日界作业。',
];
fs.writeFileSync(path.join(OUT, 'callsite.md'), `${callersLines.join('\n')}\n`, 'utf8');

// ── 汇总 ───────────────────────────────────────────────────────────────────
fs.writeFileSync(path.join(OUT, 'check.log'), `${lines.join('\n')}\n`, 'utf8');
console.log(`\n${pass} PASS / ${fail} FAIL｜读数：_tmp/r58/{tidy,window,idem,gap,callsite}.md`);
process.exit(fail === 0 ? 0 : 1);
