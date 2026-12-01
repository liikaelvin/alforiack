#!/usr/bin/env node
/**
 * app/scripts/h324-idempotent-check.mjs —— **H324「同段重复整理幂等」自检**（T1–T9；T9 负控制）
 *
 * 〔H325·追加即定稿〕判据改口径：同身份**一律 skip**（`skippedExisting`），旧条目一字不动；
 * 原来依赖 `replaced`／`refreshed`／`duplicateCollapsed` 的断言全部改成依赖 `skippedExisting` 与
 * `drift{summaryDrift,pegDrift,tiesDrift}`（漂移只计数、不落库）。文件名沿用 H324（同一件事的下一版）。
 *
 * 被测：`core/memory/topic-agent.ts` 的 `tidyEntryIdentityOf`／`applyTidySegmentDetailed`／
 * `appendTooGenericDetailed`／`tidyStoreIdentities`，以及 `core/memory/topic-store.ts:entryIdOf`（同一个身份键）。
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 身份键定义：`segmentId#句序号`（同段不同句集不撞、不同段同句集不撞；空句集退回句群键）；
 * - T2 `entryIdOf` 与 `tidyEntryIdentityOf` 同键（两处不是一个公式就红）；
 * - T3 同身份＋同摘要重跑 ⇒ `skippedIdentical`，库逐字节不变（entries 总数不变）；
 * - T4 同身份＋摘要漂移 ⇒ `skippedExisting`＋`drift.summaryDrift`，**旧摘要一字不改**、库逐字节不变；
 * - T5 不同身份 ⇒ 各自 `appended`（不同群分开）；
 * - T6 同身份换桩 ⇒ `skippedExisting`＋`drift.pegDrift`，**旧桩上那条不动**（不搬家）；
 * - T7 未成条池：同身份两次进池 ⇒ 1 条，`at`／池级 `expireAt` **不顺延**；
 * - T8 太泛池：同身份两次进池 ⇒ 1 条、`expireAt` **不顺延**；摘要漂移 ⇒ 只计数、旧摘要不改；
 * - T9 负控制（证明本件能红）：① 用「第几条」当键的实现（去掉身份判断）必须让 T3 的断言变红；
 *   ② 历史库里真有两条同身份 ⇒ 本趟**不折叠**（旧条目一字不动，只记 `skippedExisting`），
 *   核心集守卫仍按「同身份两条」抛（证明本单没有偷偷改写历史）。
 *
 * 用法：`node app/scripts/h324-idempotent-check.mjs`（cwd 任意；证据落 `_tmp/h324/selfcheck/`）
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
const OUT = path.join(ROOT, '_tmp', 'h324', 'selfcheck');
fs.mkdirSync(OUT, { recursive: true });

const ta = await import(dist('core/memory/topic-agent.js'));
const storeMod = await import(dist('core/memory/topic-store.js'));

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
const AT = 1783865940000;
const TTL = 3600000;
const summaryOf = (summary, sentences, face, peg, ties = 0) => ({ summary, sentences, face, peg, ties, also: '', why: '' });
const segResult = (segmentId, at, summaries) => ({
  segmentId, daypartKey: '2026-07-12#晚上', at, status: 'tidied', tidyPending: false,
  summaries,
  items: [], checks: [], parseMode: 'raw', repairs: [], attempts: [], errors: [],
  lastError: null, rawReply: null, pegged: 0, unpegged: 0, blocked: 0,
});
const entryCountOf = (store) => store.pegs.reduce((sum, node) => sum + node.entries.length, 0);
const identityOf = (store, segmentId, sentences) => ta.tidyEntryIdentityOf({ segmentId, sentences });
const fingerprints = (store) => store.pegs.flatMap((node) => node.entries.map((entry) => ({
  peg: node.peg, identity: ta.tidyEntryIdentityOf({ segmentId: entry.segmentId, sentences: entry.sentences }), summary: entry.summary,
})));

// ── T1 身份键定义 ────────────────────────────────────────────────────────────
{
  const a = ta.tidyEntryIdentityOf({ segmentId: 'A#1', sentences: [1, 2, 3] });
  check('T1 身份键＝segmentId#句序号', a === 'A#1#1,2,3', a);
  check('T1 同段不同句集不撞', a !== ta.tidyEntryIdentityOf({ segmentId: 'A#1', sentences: [4, 5] }));
  check('T1 不同段同句集不撞', a !== ta.tidyEntryIdentityOf({ segmentId: 'A#2', sentences: [1, 2, 3] }));
  check('T1 空句集退回句群键（旧待定池迁移来的太泛项）',
    ta.tidyEntryIdentityOf({ segmentId: 'A#1', sentences: [], groupKey: '19,20' }) === 'A#1#群19,20');
  check('T1 空句集无句群键 ⇒ segmentId#（如实表达只知道段）',
    ta.tidyEntryIdentityOf({ segmentId: 'A#1', sentences: [] }) === 'A#1#');
  check('T1 句序号不合法即抛（不猜）', (() => {
    try { ta.tidyEntryIdentityOf({ segmentId: 'A#1', sentences: [0] }); return false; } catch { return true; }
  })());
}

// ── T2 entryIdOf 与落库去重同一个键 ──────────────────────────────────────────
{
  const id = storeMod.entryIdOf('F07-P1', { segmentId: 'A#1', sentences: [1, 2, 3] });
  check('T2 entryIdOf 与 tidyEntryIdentityOf 同键', id === 'A#1#1,2,3', id);
}

// ── 构造：一次真实形状的落库（A#1 三群） ─────────────────────────────────────
const FIRST = [
  summaryOf('我得知他下月要走四十天，并提起上次十五天。', [1, 2, 3, 4, 5, 6, 7], 'F07', 'F07-P1', 0),
  summaryOf('我决定数天不数条目，让四十天有头可等。', [18], 'F07', 'F07-P1', 1),
  summaryOf('我把话头绕回那四十天。', [19, 20], 'F08', 'F08-P3', 0),
];
let store = ta.emptyTidyStore();
let applied = ta.applyTidySegmentDetailed(store, segResult('A#1', AT, FIRST), table);
store = applied.store;
check('构造：首跑追加 3 条（身份都不存在 ⇒ 全部 append）', applied.reading.appended === 3 && applied.reading.skippedIdentical === 0
  && applied.reading.skippedExisting === 0 && entryCountOf(store) === 3,
{ reading: applied.reading.appended, entries: entryCountOf(store) });

// ── T3 同身份＋同摘要 ⇒ skip（库逐字节不变） ─────────────────────────────────
{
  const before = JSON.stringify(store);
  const again = ta.applyTidySegmentDetailed(store, segResult('A#1', AT + 3600000, FIRST), table);
  check('T3 同段＋同身份＋同摘要 ⇒ skippedIdentical=3、appended=0', again.reading.skippedIdentical === 3
    && again.reading.skippedExisting === 3 && again.reading.appended === 0, again.reading);
  check('T3 库逐字节不变（条目总数 3、at 都没被改写）', JSON.stringify(again.store) === before && entryCountOf(again.store) === 3,
    { equal: JSON.stringify(again.store) === before, entries: entryCountOf(again.store) });
}

// ── T4 摘要漂移 ⇒ 仍 skip（旧条目一字不动，只记 summaryDrift） ────────────────
{
  const drifted = [FIRST[0], FIRST[1], summaryOf('我把话又绕回那四十天（漂移）。', [19, 20], 'F08', 'F08-P3', 0)];
  const before = JSON.stringify(store);
  const next = ta.applyTidySegmentDetailed(store, segResult('A#1', AT + 7200000, drifted), table);
  const identities = fingerprints(next.store).map((item) => item.identity);
  check('T4 同段＋同身份＋摘要漂移 ⇒ skippedExisting=3、drift.summaryDrift=1、appended=0', next.reading.skippedExisting === 3
    && next.reading.skippedIdentical === 2 && next.reading.appended === 0 && next.reading.drift.summaryDrift === 1, next.reading);
  check('T4 旧条目一字不动（摘要仍是旧的、库逐字节不变）', JSON.stringify(next.store) === before
    && fingerprints(next.store).find((item) => item.identity === 'A#1#19,20').summary === '我把话头绕回那四十天。',
  fingerprints(next.store));
  check('T4 身份不重复（写入盘不会再撞「同一条目身份对上两条条目」）',
    new Set(identities).size === identities.length && identities.length === 3, identities);
}

// ── T5 同段不同身份 ⇒ 各自追加 ───────────────────────────────────────────────
{
  const extra = summaryOf('我又提起上次那十五天。', [21, 22, 23], 'F08', 'F08-P3', 1);
  const next = ta.applyTidySegmentDetailed(store, segResult('A#1', AT + 10800000, [extra]), table);
  check('T5 同段＋不同身份 ⇒ appended=1（不同群分开）', next.reading.appended === 1 && entryCountOf(next.store) === 4, next.reading);
  store = next.store;
}

// ── T6 桩漂移：同身份换桩 ⇒ 仍 skip（不搬家），只记 pegDrift ─────────────────
{
  const moved = [summaryOf('我得知他下月要走四十天，并提起上次十五天。', [1, 2, 3, 4, 5, 6, 7], 'F01', 'F01-P1', 0)];
  const next = ta.applyTidySegmentDetailed(store, segResult('A#1', AT + 14400000, moved), table);
  const hits = fingerprints(next.store).filter((item) => item.identity === 'A#1#1,2,3,4,5,6,7');
  check('T6 同身份换桩 ⇒ skippedExisting=1、drift.pegDrift=1、reason=pegDrift', next.reading.skippedExisting === 1
    && next.reading.drift.pegDrift === 1 && next.reading.events.some((event) => event.reason === 'pegDrift'), next.reading.events);
  check('T6 旧桩上那条原封不动（还在 F07-P1）、总数仍 4', hits.length === 1 && hits[0].peg === 'F07-P1' && entryCountOf(next.store) === 4, hits);
  store = next.store;
}

// ── T7 未成条池：同身份再进池 ⇒ skip（at／expireAt 不顺延） ──────────────────
{
  const poolOnly = summaryOf('我先应了一声。', [24], '', '', 0);
  const first = ta.applyTidySegmentDetailed(store, segResult('A#1', AT, [poolOnly]), table);
  const second = ta.applyTidySegmentDetailed(first.store, segResult('A#1', AT + 1800000, [poolOnly]), table);
  const items = second.store.unpegged.items;
  check('T7 同段同身份两次进未成条池 ⇒ 只剩 1 条', items.length === 1 && first.reading.appended === 1, { items: items.length });
  check('T7 第二次记 skippedExisting（不是静默丢）', second.reading.skippedExisting === 1 && second.reading.appended === 0, second.reading);
  check('T7 该条的 at 与池级 expireAt **不**被顺延（旧条目定稿，与 H324 的 refresh 相反）',
    items[0].at === AT && second.store.unpegged.expireAt === AT + TTL,
    { at: items[0].at, expireAt: second.store.unpegged.expireAt });
  check('T7 桩条目一条都没多（4 条）', entryCountOf(second.store) === 4, entryCountOf(second.store));
  store = second.store;
}

// ── T8 太泛池：同身份再进池 ⇒ skip（expireAt 不顺延）；摘要漂移 ⇒ 只计数 ─────
{
  const generic = (summary, at) => ({
    segmentId: 'A#1', groupKey: '27,28', summary, sentences: [27, 28],
    at, expireAt: at + TTL,
    runs: [{ face: 'F07', peg: 'F07-P1', ties: 0 }, { face: 'F11', peg: 'F11-P2', ties: 1 }],
  });
  const first = ta.appendTooGenericDetailed(store, [generic('面打平那句', AT)]);
  const again = ta.appendTooGenericDetailed(first.store, [generic('面打平那句', AT + 1800000)]);
  const items = again.store.tooGenericPool.items;
  check('T8 同段同身份两次进太泛池 ⇒ 只剩 1 条且 expireAt 不顺延',
    items.length === 1 && items[0].expireAt === AT + TTL && again.reading.skippedExisting === 1
    && again.reading.appended === 0,
    { items: items.length, expireAt: items[0].expireAt, reading: again.reading.skippedExisting });
  const drift = ta.appendTooGenericDetailed(again.store, [generic('面打平那句（漂移）', AT + 3600000)]);
  check('T8 摘要漂移 ⇒ 仍只 1 条、旧摘要不改、只记 drift.summaryDrift=1', drift.store.tooGenericPool.items.length === 1
    && drift.reading.skippedExisting === 1 && drift.reading.drift.summaryDrift === 1
    && drift.store.tooGenericPool.items[0].summary === '面打平那句', drift.reading);
  store = drift.store;
}

// ── T9 负控制：① 去掉身份判断（只按「第几条」追加）必须让 T3 的断言变红 ────────
{
  // 模拟旧实现：把同段同身份再追加一遍（不做任何身份判断），库必须变成 6 条 ⇒ T3 的「总数不变」会红。
  const legacy = FIRST.reduce((acc, item) => {
    const pegs = acc.pegs.map((node) => ({ peg: node.peg, topic: node.topic, entries: [...node.entries] }));
    const entry = { segmentId: 'A#1', summary: item.summary, sentences: [...item.sentences], at: AT, ties: item.ties };
    const existing = pegs.find((node) => node.peg === item.peg);
    if (existing === undefined) pegs.push({ peg: item.peg, topic: 'x', entries: [entry] });
    else existing.entries.push(entry);
    return { pegs, unpegged: acc.unpegged, tooGenericPool: acc.tooGenericPool };
  }, { pegs: [], unpegged: { items: [], expireAt: 0 }, tooGenericPool: { items: [] } });
  const twice = FIRST.reduce((acc, item) => {
    const pegs = acc.pegs.map((node) => ({ peg: node.peg, topic: node.topic, entries: [...node.entries] }));
    const entry = { segmentId: 'A#1', summary: item.summary, sentences: [...item.sentences], at: AT, ties: item.ties };
    const existing = pegs.find((node) => node.peg === item.peg);
    if (existing === undefined) pegs.push({ peg: item.peg, topic: 'x', entries: [entry] });
    else existing.entries.push(entry);
    return { pegs, unpegged: acc.unpegged, tooGenericPool: acc.tooGenericPool };
  }, legacy);
  check('T9① 负控制：只追加不去重 ⇒ 6 条（T3 的「总数不变」判据确实能红）', entryCountOf(twice) === 6, entryCountOf(twice));
  // ② 历史库里真有两条同身份 ⇒ 本趟**不折叠**（旧条目一字不动，只记 skippedExisting）。
  const dupIdentity = ta.tidyEntryIdentityOf({ segmentId: 'A#1', sentences: [99] });
  const withDup = Object.freeze({
    pegs: Object.freeze([Object.freeze({
      peg: 'F01-P1', topic: 'x', entries: Object.freeze([
        Object.freeze({ segmentId: 'A#1', summary: '旧一', sentences: Object.freeze([99]), at: AT, ties: 0 }),
        Object.freeze({ segmentId: 'A#1', summary: '旧二', sentences: Object.freeze([99]), at: AT, ties: 0 }),
      ]),
    })]),
    unpegged: Object.freeze({ items: Object.freeze([]), expireAt: 0 }),
    tooGenericPool: Object.freeze({ items: Object.freeze([]) }),
  });
  const before = JSON.stringify(withDup);
  const collapsed = ta.applyTidySegmentDetailed(withDup, segResult('A#1', AT, [summaryOf('新的一条', [99], 'F01', 'F01-P1', 0)]), table);
  check('T9② 历史库两条同身份 ⇒ 一字不动（entries 仍 2）、只记 skippedExisting',
    collapsed.store.pegs[0].entries.length === 2 && JSON.stringify(collapsed.store) === before
    && collapsed.reading.skippedExisting === 1 && collapsed.reading.appended === 0,
    { entries: collapsed.store.pegs[0].entries.length, reading: collapsed.reading });
  // ③ 本单不改写历史 ⇒ 核心集守卫仍按「同一身份两条」抛（这正是「不偷偷折叠」的证据）。
  check('T9③ 同身份两条仍在 ⇒ entryPegIndex 守卫照旧抛（本单没改写历史数据）', (() => {
    try {
      storeMod.setCore(collapsed.store, [dupIdentity], AT);
      return false;
    } catch (error) {
      return String(error).includes('同一条目身份对上两条条目');
    }
  })());
}

const total = pass + fail;
console.log('');
console.log(`H324 幂等自检：${String(pass)}/${String(total)} PASS`);
const evidence = {
  what: 'H324 同段重复整理幂等：身份键／三态／两池去重／负控制',
  identityKey: 'segmentId#句序号（tidyEntryIdentityOf；与 entryIdOf 同键）',
  readings: {
    entries: entryCountOf(store),
    pegs: store.pegs.length,
    unpegged: store.unpegged.items.length,
    tooGeneric: store.tooGenericPool.items.length,
  },
  pass,
  fail,
  at: new Date().toISOString(),
};
fs.writeFileSync(path.join(OUT, 'selfcheck.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
fs.writeFileSync(path.join(OUT, 'store.json'), `${JSON.stringify(storeMod.toDiskShape(store), null, 2)}\n`, 'utf8');
console.log(`证据：_tmp/h324/selfcheck/selfcheck.json｜store.json`);
if (fail > 0) process.exit(1);
