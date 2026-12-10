#!/usr/bin/env node
/**
 * app/scripts/r70-forget-ddl-check.mjs —— 〔R70〕**条目级遗忘 DDL 接进整理链**自检
 *
 * 被测：
 * - `core/memory/entry-ddl.ts:landedEntryDdlOf`（算一条：`expiresAt = 落桩时刻 + ttl`）
 * - `core/memory/entry-ddl.ts:assignEntryDdl`（整库补算，只补缺席、不动已有的）
 * - `core/memory/entry-ddl.ts:sweepExpiredEntries`（到期真删 ＋ 逐条读数）
 * - `adapters/topic-store-file.ts:tidyDaypartPersistingStore`（落桩完成时算 DDL，随同一次落盘）
 * - `adapters/topic-store-file.ts:closeDaypartAndPersist`（链尾扫一次；删了才写第三次盘）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - A 四档：同桩核心面 30 天／同面 5 天／异面 1 个时段／无桩 1 小时（ttl 与档位 id 逐条比对定档表）；
 * - B 拨钟 8 条读数：每档「到期前 1ms ⇒ 还在」「到期时刻 ⇒ 已删」（`<=` 边界即到期）；
 * - C 幂等：同一时刻连跑两次扫描 ⇒ 第二次删除 0 条、不写库；
 * - D 负控制（本件能红）：`ddlTable` 置空／不给 ⇒ 抛且消息点名 `ddlTable`；`pegTable` 置空 ⇒ 抛且点名 `pegTable`；
 * - E 信念引用被删条目 ⇒ 不崩：删除读数带 `coreReferenced`／`creedIds`，核心集条目读数被摘掉，
 *   删完的库仍能 `toDiskShape`＋`fromDiskShape` 往返（否则下一次落盘就抛）；
 * - F 接线：整理链落盘的文件里条目真带 `ddl`；重跑不顺延（不续命）；链尾扫除只在真删时写盘。
 *
 * 读数落 `_tmp/r70/{ddl,sweep,neg,place}.md`（本脚本写出，读数即当次实跑）。
 * 用法：`node app/scripts/r70-forget-ddl-check.mjs`（cwd 任意）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r70');
fs.mkdirSync(OUT, { recursive: true });

const ta = await import(dist('core/memory/topic-agent.js'));
const storeMod = await import(dist('core/memory/topic-store.js'));
const ddlMod = await import(dist('core/memory/forget-ddl.js'));
const entryMod = await import(dist('core/memory/entry-ddl.js'));
const fileMod = await import(dist('adapters/topic-store-file.js'));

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

const table = ta.loadTidyPegTable();
const ddlTable = ddlMod.loadForgetDdlTable();
const NOW = 1790000000000; // 2026-09-21T…Z，纯算术用的固定时刻（本脚本不读时钟）
const CORE_PEG = 'F08-P3';   // 核心线（本轮唯一核心条目所在桩）
const SAME_FACE = 'F08-P2';  // 同面（F08）、不同桩
const OTHER_FACE = 'F01-P1'; // 异面

const topicOf = (peg) => table.byId.get(peg).topic;
const entryOf = (segmentId, sentences, ties) => ({
  segmentId, summary: `摘要${segmentId}`, sentences, at: NOW, ties,
});
const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');

// ── 建库：四档各一条（三条在桩上 ＋ 一条无桩＝未成条池） ────────────────────
const coreEntry = entryOf('S-30d', [1], 0);
const sameFaceEntry = entryOf('S-5d', [2], 0);
const otherFaceEntry = entryOf('S-1daypart', [3], 0);
const unpeggedItem = { segmentId: 'S-1h', summary: '摘要S-1h', sentences: [4], at: NOW };

const baseStore = {
  pegs: [
    { peg: CORE_PEG, topic: topicOf(CORE_PEG), entries: [coreEntry] },
    { peg: SAME_FACE, topic: topicOf(SAME_FACE), entries: [sameFaceEntry] },
    { peg: OTHER_FACE, topic: topicOf(OTHER_FACE), entries: [otherFaceEntry] },
  ],
  unpegged: { items: [unpeggedItem], expireAt: NOW + 3600000 },
  tooGenericPool: { items: [] },
  rawRecords: [],
};
// 核心集：只有 `F08-P3` 上那条（`setCore` 派生 pegIds ⇒ 核心线＝{F08-P3}）
const coreEntryId = storeMod.entryIdOf(CORE_PEG, coreEntry);
const storeWithCore = storeMod.setCore(baseStore, [coreEntryId], NOW, { creedIds: [] });

// ── A 四档：算 ────────────────────────────────────────────────────────────
const assigned = entryMod.assignEntryDdl({
  store: storeWithCore, now: NOW, pegTable: table, ddlTable,
});
const tiers = [
  { key: 'core-30d', entryId: coreEntryId, peg: CORE_PEG, expect: 'thirty-days', ttl: 2592000000, label: '30 天', basis: '同桩' },
  { key: 'same-face-5d', entryId: storeMod.entryIdOf(SAME_FACE, sameFaceEntry), peg: SAME_FACE, expect: 'five-days', ttl: 432000000, label: '5 天', basis: '同面' },
  { key: 'other-face-daypart', entryId: storeMod.entryIdOf(OTHER_FACE, otherFaceEntry), peg: OTHER_FACE, expect: 'one-daypart', ttl: 14400000, label: '1 个时段', basis: '异面' },
  { key: 'no-peg-1h', entryId: ta.tidyEntryIdentityOf({ segmentId: 'S-1h', sentences: [4] }), peg: '', expect: 'one-hour', ttl: 3600000, label: '1 小时', basis: '无桩' },
];
const rowById = new Map(assigned.readings.map((row) => [row.entryId, row]));
check('A1 四档各算出一条（补算 4 条 = 桩上 3 条 ＋ 未成条池 1 条）',
  assigned.assigned === 4 && assigned.entries === 4 && assigned.changed === true,
  { assigned: assigned.assigned, entries: assigned.entries });
for (const tier of tiers) {
  const row = rowById.get(tier.entryId);
  check(`A2 ${tier.key} ⇒ ${tier.expect}（${tier.label}，ttl=${tier.ttl}；依据=${tier.basis}）`,
    row !== undefined && row.tierId === tier.expect && row.ttlMs === tier.ttl
      && row.expiresAt === NOW + tier.ttl && row.why.includes(tier.label) && row.why.includes(tier.basis),
    row ?? '没有这条读数');
}
const ladderById = new Map(ddlTable.tiers.map((tier) => [tier.id, tier]));
check('A3 四档 ttl 与定档表 ladder 逐项同值（没有另造算式）',
  tiers.every((tier) => ladderById.get(tier.expect).ttlMs === tier.ttl));

// ── B 拨钟：每档「到期前 1ms ⇒ 还在」「到期时刻 ⇒ 已删」（8 条读数） ───────
const present = (store, entryId) => {
  for (const node of store.pegs) for (const entry of node.entries) {
    if (storeMod.entryIdOf(node.peg, entry) === entryId) return true;
  }
  for (const item of store.unpegged.items) {
    if (ta.tidyEntryIdentityOf({ segmentId: item.segmentId, sentences: item.sentences }) === entryId) return true;
  }
  return false;
};
const ddlRows = [];
const beforeAfter = [];
for (const tier of tiers) {
  const row = rowById.get(tier.entryId);
  const beforeClock = row.expiresAt - 1;
  const beforeReading = entryMod.sweepExpiredEntries({ store: assigned.store, now: beforeClock });
  const stillThere = present(beforeReading.store, tier.entryId);
  const selfDeleted = beforeReading.deleted.some((one) => one.entryId === tier.entryId);
  beforeAfter.push({ tier, clock: beforeClock, present: stillThere, deleted: beforeReading.deletedCount, tag: '到期前' });
  // 本条必须还在；`deletedCount` 可能 >0：同库里更短档的条目到这个时刻早已到期（那是别的档，不是本条）。
  check(`B1 ${tier.key} 到期前 1ms 扫描 ⇒ 本条还在（没被误删）`,
    stillThere === true && selfDeleted === false,
    { present: stillThere, selfDeleted, deletedCount: beforeReading.deletedCount });

  const afterReading = entryMod.sweepExpiredEntries({ store: assigned.store, now: row.expiresAt });
  const gone = !present(afterReading.store, tier.entryId);
  const deletedRow = afterReading.deleted.find((one) => one.entryId === tier.entryId);
  beforeAfter.push({ tier, clock: row.expiresAt, present: !gone, deleted: afterReading.deletedCount, tag: '到期后' });
  check(`B2 ${tier.key} 到期时刻扫描 ⇒ 已删（读数带 ttl／档名／理由）`,
    gone === true && deletedRow !== undefined
      && deletedRow.ttlMs === tier.ttl && deletedRow.tierId === tier.expect
      && typeof deletedRow.why === 'string' && deletedRow.why.length > 0,
    deletedRow ?? '没有删除读数');
  ddlRows.push({ tier, row, deletedRow, beforeClock, afterClock: row.expiresAt });
}

// ── C 幂等：同一时刻连跑两次 ─────────────────────────────────────────────
const expiredClock = NOW + ladderById.get('one-hour').ttlMs; // 只有 1 小时那条到期
const first = entryMod.sweepExpiredEntries({ store: assigned.store, now: expiredClock });
const second = entryMod.sweepExpiredEntries({ store: first.store, now: expiredClock });
check('C1 同一时刻连跑两次：第一次删 1 条（1 小时档）、第二次删 0 条',
  first.deletedCount === 1 && second.deletedCount === 0 && second.changed === false && second.store === first.store,
  { first: first.deletedCount, second: second.deletedCount, changed: second.changed });
check('C2 第二次扫描没有改动库（`changed:false` ⇒ 调用方不写盘）', second.changed === false);

// ── D 负控制：缺表即抛、点名 ─────────────────────────────────────────────
const catchOf = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};
const negRows = [];
const noDdl = catchOf(() => entryMod.landedEntryDdlOf({
  peg: CORE_PEG, ties: 0, landedAt: NOW, core: storeMod.coreOf(storeWithCore), pegTable: table, ddlTable: null,
}));
negRows.push(['`ddlTable: null`（定档表置空）', noDdl]);
check('D1 ddlTable 置空 ⇒ 抛，且消息点名 ddlTable／不许默认 1 小时',
  noDdl !== null && noDdl.includes('ddlTable') && noDdl.includes('不默认最短档 1 小时'), noDdl);
const noDdlAssign = catchOf(() => entryMod.assignEntryDdl({ store: storeWithCore, now: NOW, pegTable: table }));
negRows.push(['`assignEntryDdl` 不给 ddlTable', noDdlAssign]);
check('D2 assignEntryDdl 不给 ddlTable ⇒ 抛且点名 ddlTable',
  noDdlAssign !== null && noDdlAssign.includes('ddlTable'), noDdlAssign);
const noPeg = catchOf(() => entryMod.landedEntryDdlOf({
  peg: CORE_PEG, ties: 0, landedAt: NOW, core: storeMod.coreOf(storeWithCore), pegTable: null, ddlTable,
}));
negRows.push(['`pegTable: null`（桩表置空）', noPeg]);
check('D3 pegTable 置空 ⇒ 抛且点名 pegTable（不猜面）',
  noPeg !== null && noPeg.includes('pegTable'), noPeg);
const okCase = catchOf(() => entryMod.landedEntryDdlOf({
  peg: CORE_PEG, ties: 0, landedAt: NOW, core: storeMod.coreOf(storeWithCore), pegTable: table, ddlTable,
}));
negRows.push(['两张表都给齐（负控的负控）', okCase === null ? '不抛' : okCase]);
check('D4 负控的负控：两张表给齐 ⇒ 不抛（证明上面三条不是恒抛）', okCase === null, okCase);

// ── E 信念引用被删条目 ⇒ 不崩 ────────────────────────────────────────────
const creed = {
  id: 'C1',
  peg: CORE_PEG,
  claim: '我在给出去的时候才觉得自己有用',
  supports: [coreEntryId],
  counters: [],
  status: 'standing',
  since: NOW - 1000,
  omen: { kind: '表态', at: NOW - 1000, segmentId: 'S-30d' },
  history: [{ claim: '我在给出去的时候才觉得自己有用', changedAt: NOW - 1000, why: '第一次立住' }],
};
const withCreeds = storeMod.setCreeds(storeWithCore, { items: [creed], guesses: [], updatedAt: NOW }, NOW, {
  pegIds: new Set(table.pegs.map((peg) => peg.id)),
});
const withCore = storeMod.setCore(withCreeds, [coreEntryId], NOW, { creedIds: ['C1'], source: 'r70-check' });
const assignedCore = entryMod.assignEntryDdl({ store: withCore, now: NOW, pegTable: table, ddlTable });
const coreRow = assignedCore.readings.find((row) => row.entryId === coreEntryId);
let e2 = null;
let coreAfter = null;
try {
  const swept = entryMod.sweepExpiredEntries({ store: assignedCore.store, now: coreRow.expiresAt });
  coreAfter = swept;
  const disk = storeMod.toDiskShape(swept.store);
  const back = storeMod.fromDiskShape(disk, new Set(table.pegs.map((peg) => peg.id)), '_tmp/r70/roundtrip');
  e2 = { deleted: swept.deleted, disk, back };
} catch (error) {
  e2 = { error: error instanceof Error ? error.message : String(error) };
}
const coreDeletion = e2 !== null && e2.deleted !== undefined
  ? e2.deleted.find((row) => row.entryId === coreEntryId)
  : undefined;
check('E1 被信念引用的条目照样删（遗忘是判据，不因被引用而豁免）',
  coreDeletion !== undefined, e2?.error ?? '没删掉');
check('E2 删除读数带 coreReferenced=true 与被引用的 creed id（给读数，不拦）',
  coreDeletion !== undefined && coreDeletion.coreReferenced === true
    && JSON.stringify(coreDeletion.creedIds) === JSON.stringify(['C1']),
  coreDeletion ?? null);
check('E3 核心集的条目读数摘掉了那条（coreChanged=true），信念本体一字不动',
  coreAfter !== null && coreAfter.coreChanged === true
    && JSON.stringify(coreAfter.corePrunedEntryIds) === JSON.stringify([coreEntryId])
    && JSON.stringify(storeMod.coreOf(coreAfter.store).creedIds) === JSON.stringify(['C1']),
  coreAfter === null ? null : { pruned: coreAfter.corePrunedEntryIds, coreIds: storeMod.coreOf(coreAfter.store).creedIds });
check('E4 删完的库仍能 toDiskShape → fromDiskShape 往返（否则下一次落盘就抛）',
  e2 !== null && e2.error === undefined && e2.back !== undefined, e2?.error ?? '往返失败');

// ── F 接线：整理链真算、真落盘、真扫 ─────────────────────────────────────
const wireFile = path.join(OUT, 'wire-store.json');
for (const leftover of [wireFile, `${wireFile}.tmp`]) if (fs.existsSync(leftover)) fs.rmSync(leftover, { force: true });
const { body } = ta.loadTidyPromptBody();
const posOf = new Map([['我', 'r'], ['她', 'r'], ['今天', 't'], ['开会', 'v'], ['晚了', 'a']]);
const sentencePair = [{ speaker: '我', text: '今天开会到很晚。' }, { speaker: '她', text: '我先回去了。' }];
const askModel = () => JSON.stringify({
  summaries: [{ summary: '我把会开到很晚才回去', sentences: [1, 2], face: 'F01', peg: 'F01-P1', ties: 0, also: '', why: '' }],
});
const wireNow = 1767225600000;
const wireRequest = {
  dayKey: '2026-01-02', daypart: 'evening', now: wireNow,
  events: [{ eventId: 'A#1', daypartKey: '2026-01-02#evening', sentences: sentencePair }],
  askModel, posOf, promptBody: body, pegs: table, runs: 3, retriesPerRun: 0,
  storeFile: wireFile,
};
const firstWire = await fileMod.tidyDaypartPersistingStore(wireRequest);
const diskAfterFirst = JSON.parse(fs.readFileSync(wireFile, 'utf8'));
const writtenEntry = diskAfterFirst.pegs[0].entries[0];
check('F1 整理链落盘的文件里条目真带 ddl（五格齐全，expiresAt＝落桩时刻＋ttl）',
  writtenEntry.ddl !== undefined && writtenEntry.ddl.expiresAt === wireNow + writtenEntry.ddl.ttlMs
    && typeof writtenEntry.ddl.tierId === 'string' && typeof writtenEntry.ddl.tierLabel === 'string'
    && typeof writtenEntry.ddl.why === 'string' && writtenEntry.ddl.why.length > 0,
  writtenEntry.ddl ?? '磁盘上没有 ddl');
check('F2 空核心集 ⇒ 带桩条目判「异面」⇒ 1 个时段（4 小时；不是 30 天）',
  writtenEntry.ddl !== undefined && writtenEntry.ddl.tierId === 'one-daypart'
    && writtenEntry.ddl.ttlMs === 14400000,
  writtenEntry.ddl ?? null);
check('F3 算 DDL 没多写一次盘：落盘读数仍是 verified=true、回读逐字相同',
  firstWire.write.verified === true && firstWire.readBackEquals === true,
  { verified: firstWire.write.verified, readBackEquals: firstWire.readBackEquals });

const secondWire = await fileMod.tidyDaypartPersistingStore({ ...wireRequest, now: wireNow + 1000 });
const secondEntry = JSON.parse(fs.readFileSync(wireFile, 'utf8')).pegs[0].entries[0];
check('F4 同时段重跑：DDL 一条都不补（assigned=0、kept=1），expiresAt 不顺延（不续命）',
  secondWire.ddl.assigned === 0 && secondWire.ddl.kept === 1
    && secondEntry.ddl.expiresAt === writtenEntry.ddl.expiresAt,
  { assigned: secondWire.ddl.assigned, kept: secondWire.ddl.kept, before: writtenEntry.ddl.expiresAt, after: secondEntry.ddl.expiresAt });

const chainArgs = {
  ...wireRequest,
  now: wireNow + 2000,
  // 上一段在 5 小时前 ⇒ 「跨时段」为真（判定 ① 过），轮数与空闲下限都放宽到 1 ⇒ 整条链真跑。
  lastTurnAt: wireNow + 2000 - 5 * 3600 * 1000,
  daypartTurns: 5,
  minTurns: 1,
  idleMs: 1,
};
const chainNoExpiry = await fileMod.closeDaypartAndPersist(chainArgs);
check('F5 链尾扫除（还没到期）⇒ 删除 0 条、不写盘（sweep.write=null）',
  chainNoExpiry.sweep !== null && chainNoExpiry.sweep.reading.deletedCount === 0
    && chainNoExpiry.sweep.write === null,
  chainNoExpiry.sweep === null ? null : { deleted: chainNoExpiry.sweep.reading.deletedCount, write: chainNoExpiry.sweep.write });

const chainExpired = await fileMod.closeDaypartAndPersist({
  ...chainArgs,
  now: wireNow + 14400000, // ＝ expiresAt（4 小时后）：边界即到期
  lastTurnAt: wireNow + 14400000 - 5 * 3600 * 1000,
});
const diskAfterSweep = JSON.parse(fs.readFileSync(wireFile, 'utf8'));
const entriesLeft = diskAfterSweep.pegs.reduce((sum, node) => sum + node.entries.length, 0);
check('F6 链尾扫除（到点）⇒ 真删 1 条 ＋ 写盘 ＋ 回读逐字相同；磁盘上那条没了',
  chainExpired.sweep !== null && chainExpired.sweep.reading.deletedCount === 1
    && chainExpired.sweep.write !== null && chainExpired.sweep.readBackEquals === true
    && entriesLeft === 0,
  chainExpired.sweep === null ? null : {
    deleted: chainExpired.sweep.reading.deletedCount,
    write: chainExpired.sweep.write === null ? null : chainExpired.sweep.write.verified,
    readBackEquals: chainExpired.sweep.readBackEquals,
    entriesLeft,
  });

// ── 读数落盘 4 份 ────────────────────────────────────────────────────────
fs.writeFileSync(path.join(OUT, 'ddl.md'), [
  '# R70 一、算 DDL：四档 ＋ 拨钟 8 条读数',
  '',
  `生成：\`node app/scripts/r70-forget-ddl-check.mjs\`（读数即当次实跑）；落桩时刻 NOW＝${NOW}（${iso(NOW)}）`,
  '定档表 `app/data/forget-ddl.json:ladder`；算式与档位一个字没改（判据转交 `association-rank.ts:forgetDdlOfEntry`）。',
  '',
  '## 1 四档各一条（补算读数）',
  '',
  '| 档 | 桩 | 依据 | ttlMs | expiresAt | 档位 id | 为什么这档（`why` 原文） |',
  '|---|---|---|---|---|---|---|',
  ...ddlRows.map(({ tier, row }) => `| ${tier.label} | ${tier.peg === '' ? '（无桩：未成条池）' : tier.peg} | ${tier.basis} | ${String(row.ttlMs)} | ${String(row.expiresAt)}（${iso(row.expiresAt)}） | \`${row.tierId}\` | ${row.why} |`),
  '',
  '## 2 拨钟 8 条读数（每条 到期前 1ms／到期时刻）',
  '',
  '| # | 档 | 桩 | 拨到 | 库里有这条 | 本次删除条数 |',
  '|---|---|---|---|---|---|',
  ...beforeAfter.map((one, index) => `| ${String(index + 1)} | ${one.tier.label} | ${one.tier.peg === '' ? '（无桩）' : one.tier.peg} | ${one.tag}：${String(one.clock)}（${iso(one.clock)}） | ${one.present ? '还在' : '已删'} | ${String(one.deleted)} |`),
  '',
  `结论：四档 ttl 与定档表逐项同值；每档「到期前 1ms 还在、到期时刻已删」（\`<= now\` 边界即到期）。`,
  '',
].join('\n'), 'utf8');

fs.writeFileSync(path.join(OUT, 'sweep.md'), [
  '# R70 二、扫除：删除读数 ＋ 幂等',
  '',
  `生成：\`node app/scripts/r70-forget-ddl-check.mjs\`（读数即当次实跑）`,
  '',
  '## 1 每条删除的读数原文（entryId／桩／ttl／档名／理由）',
  '',
  '| entryId | 桩 | 桶 | ttlMs | 档名 | 理由（`why` 原文） | 被核心集引用 | 被哪些信念引用 |',
  '|---|---|---|---|---|---|---|---|',
  ...ddlRows.map(({ deletedRow }) => `| \`${deletedRow.entryId}\` | ${deletedRow.peg === '' ? '（无桩）' : deletedRow.peg} | ${deletedRow.bucket} | ${String(deletedRow.ttlMs)} | ${deletedRow.tierLabel}（\`${deletedRow.tierId}\`） | ${deletedRow.why} | ${String(deletedRow.coreReferenced)} | ${deletedRow.creedIds.length === 0 ? '—' : deletedRow.creedIds.join('／')} |`),
  '',
  '## 2 幂等（同一时刻连跑两次扫描）',
  '',
  `- 第一次（now=${String(expiredClock)}，${iso(expiredClock)}）：删 ${String(first.deletedCount)} 条`,
  `- 第二次（同一 now，接着第一次的库）：删 ${String(second.deletedCount)} 条，\`changed=${String(second.changed)}\` ⇒ 调用方不写盘`,
  '- 边界：`expiresAt <= now` 即到期（到期时刻那一趟就删，见 `ddl.md` 的「到期后」一行）。',
  '',
  '- 删除走既有写口：`adapters/topic-store-file.ts:writeTopicStore`（链尾 `sweepChainEnd`），不直接改文件。',
  '',
].join('\n'), 'utf8');

fs.writeFileSync(path.join(OUT, 'neg.md'), [
  '# R70 三、负控制 ＋ 信念引用被删条目',
  '',
  `生成：\`node app/scripts/r70-forget-ddl-check.mjs\`（读数即当次实跑）`,
  '',
  '## 1 负控制：缺表即抛、点名（④）',
  '',
  '| 情形 | 抛出来的原文 |',
  '|---|---|',
  ...negRows.map(([name, message]) => `| ${name} | ${message === null ? '**没抛**（FAIL）' : `\`${message}\``} |`),
  '',
  '纪律：`ddlTable` 置空**不退回最短档 1 小时**——缺表是接线错，不是「这条记忆太泛」。',
  '',
  '## 2 信念引用被删条目（⑤）',
  '',
  `- 被删条目：\`${coreEntryId}\`（桩 ${CORE_PEG}，30 天档），是信念 \`C1\`（status=standing）的支撑条目，也在核心集 \`core.entryIds\` 里`,
  `- 删除读数：coreReferenced=${String(coreDeletion?.coreReferenced)}，creedIds=${JSON.stringify(coreDeletion?.creedIds ?? null)}`,
  `- 核心集：\`corePrunedEntryIds=${JSON.stringify(coreAfter?.corePrunedEntryIds ?? null)}\`、\`coreChanged=${String(coreAfter?.coreChanged)}\`；\`core.creedIds\` 仍是 ${JSON.stringify(coreAfter === null ? null : storeMod.coreOf(coreAfter.store).creedIds)}`,
  `- 删完的库 \`toDiskShape → fromDiskShape\` 往返：${e2 !== null && e2.error === undefined ? '成功（不崩）' : `**抛**：${e2?.error}`}${e2 !== null && e2.error === undefined ? '' : ''}`,
  '',
  '**策略（写明）**：信念本体（`creeds`）**一字不动**——它记着「这条信念靠哪些条目立住」（`supports`），',
  '删条目不删信念；只有核心集里**派生的条目读数**（`core.entryIds`／`pegIds`）摘掉那几条，',
  '因为 `topic-store.ts:toDiskShape` 拒绝「核心集引用库外条目」（不摘下一次落盘就抛）。',
  '下一轮 `promoteCore`（`maintainCore`）按 `creed.supports` 重新派生核心条目；',
  '在此期间该信念仍 standing（`demoteCore` 按 30 天没用降级，与遗忘各走各的判据）。',
  '',
].join('\n'), 'utf8');

// place.md：接线点行号（当场从源文件数，不手抄）
const lineOf = (relative, marker) => {
  const text = fs.readFileSync(path.join(ROOT, relative), 'utf8').split('\n');
  const index = text.findIndex((line) => line.includes(marker));
  return index < 0 ? null : index + 1;
};
const placements = [
  ['算 DDL（纯函数入口）', 'app/src/core/memory/entry-ddl.ts', 'export function landedEntryDdlOf'],
  ['算 DDL（整库补算）', 'app/src/core/memory/entry-ddl.ts', 'export function assignEntryDdl'],
  ['扫除（纯函数）', 'app/src/core/memory/entry-ddl.ts', 'export function sweepExpiredEntries'],
  ['接线①：落桩完成时算 DDL（写盘前）', 'app/src/adapters/topic-store-file.ts', 'const ddl = assignEntryDdl({'],
  ['接线②：整理链末尾扫除（判 `changed` 才写盘）', 'app/src/adapters/topic-store-file.ts', 'const sweep = sweepChainEnd({'],
  ['扫除的写口（只在这里写第三次盘）', 'app/src/adapters/topic-store-file.ts', 'const reading = sweepExpiredEntries({ store: input.store, now: input.now });'],
  ['条目形状：ddl 字段', 'app/src/core/memory/topic-agent.ts', 'export interface TidyEntryDdl'],
  ['磁盘形状：ddl 读写', 'app/src/core/memory/topic-store.ts', 'function readDdlOf'],
];
fs.writeFileSync(path.join(OUT, 'place.md'), [
  '# R70 四、接线点（行号当场从源文件数）',
  '',
  `生成：\`node app/scripts/r70-forget-ddl-check.mjs\`（当次实跑的行号，不是手抄）`,
  '',
  '| 接线点 | 文件 | 行号 |',
  '|---|---|---|',
  ...placements.map(([name, file, marker]) => {
    const line = lineOf(file, marker);
    return `| ${name} | \`${file}\` | ${line === null ? '**找不到**（标记漂了）' : line} |`;
  }),
  '',
  '顺序（`closeDaypartAndPersist` 一条链）：判定 → 读盘 → 整理 → **算 DDL** → 落盘（同一次写）',
  '→ 核心维护（有升降才再写）→ **链尾扫除**（删了东西才写第三次盘）。',
  '',
  '| 阶段 | 写盘次数 |',
  '|---|---|',
  '| 日常（无到期条目、核心无升降） | 1 次（整理 ＋ DDL 同一次落盘） |',
  '| 核心有升降 | 2 次（＋ `maintainCore`） |',
  '| 链尾真删了到期条目 | 3 次（＋ 扫除后落盘） |',
  '',
].join('\n'), 'utf8');

const missing = placements.filter(([, file, marker]) => lineOf(file, marker) === null);
check('G1 place.md 的四个接线点行号都数到了（没有找不到的标记）', missing.length === 0, missing);

console.log(`\nR70 ${fail === 0 ? 'PASS' : 'FAIL'}：${pass} PASS / ${fail} FAIL；读数：_tmp/r70/{ddl,sweep,neg,place}.md`);
process.exit(fail === 0 ? 0 : 1);
