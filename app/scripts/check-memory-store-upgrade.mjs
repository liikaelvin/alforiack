/**
 * app/scripts/check-memory-store-upgrade.mjs —— 〔memory-v2 覆盖版〕**旧库作废 ＋ v8 往返一条不丢**（gate S22）
 *
 * ## 为什么要这一支（改的是什么）
 * 改前：本步验「真库 v6 → **v7** 升级」。`docs/plan-memory-v2-override.md` §二 裁定
 * **旧数据不读、不迁移、不转换，保留在盘上不删**；§六「S22 旧 v6→v7 升级**退役或改 v8**（旧数据作废）」。
 * ⇒ 本步改为两段判据（**不再读 `product/**` 任何一个字节**，也不需要真档案）：
 *
 * 1. **旧库作废必须是「明确点名地拒绝」，不是「静默清空／悄悄迁移」**：
 *    造一份 v6 形状的库（`_tmp` 夹具）⇒ `readTopicStore` 抛、消息点名版本与 `topic-store/v8`；
 *    **文件字节前后逐字相同**（没被清空、没被覆盖、没被迁移）。
 * 2. **v8 库往返一条不丢**（2026-12-01 那个真数据丢失 bug 的同类判据：
 *    `rawRecords` 白名单漏版本 ⇒ 原句被补成空数组）：写一份 v8 库 ⇒ 读 ⇒ 再写 ⇒ 再读，
 *    `rawRecords` 条数／句数、`pegs` 条目数、`unpegged` 条目数**逐项不减少**，块与链读回自洽。
 *
 * ## 判据（任一 FAIL ⇒ exit 1）
 * - T1 夹具确实是 v6 形状（`version='topic-store/v6'`、带 `rawRecords`）；
 * - T2 v6 ⇒ `readTopicStore` 抛，且消息点名 `topic-store/v8` 与文件里那个版本；
 * - T3 抛完之后**文件还在、字节逐字未改**（不静默清空／不静默迁移）；
 * - T4 v8 库读得进，`rawRecords` 条数／句数与写进去的逐字一致；
 * - T5 v8 库写盘后再读：句数／pegs 条目／unpegged 条目**一条不丢**；
 * - T6 打包落块的 v8 块读回自洽（`id/level/prevHash/hash`），链校验通过；
 * - T7 负控制：把「任何版本都当 v8 读」的假实现会对那份 v6 文件判绿 ⇒ 与真实现（抛）结论相反。
 *
 * ## 只读纪律
 * 只写 `_tmp/memory-upgrade/`；**不读 `product/**`、不读 `app/runtime/**`、不写真实运行态**。
 *
 * 证据：`_tmp/memory-upgrade/readings.json`
 */

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (rel) => pathToFileURL(path.join(ROOT, 'app/dist', rel)).href;
const OUT = path.join(ROOT, '_tmp/memory-upgrade');

const fileMod = await import(dist('adapters/topic-store-file.js'));
const chainMod = await import(dist('core/memory/blockchain.js'));
const daypartMod = await import(dist('core/subconscious/daypart.js'));

const rows = [];
let failed = 0;
function check(id, ok, detail) {
  rows.push({ id, ok: ok === true, detail: detail === undefined ? null : detail });
  if (ok !== true) failed += 1;
  console.log(`${ok === true ? 'PASS' : 'FAIL'} ${id}${detail === undefined ? '' : ` ｜${JSON.stringify(detail).slice(0, 240)}`}`);
}
const shaOf = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// ── ① 旧库（v6 形状）夹具：**旧数据作废** —— 造在 `_tmp`，不读真库 ──────────────
const legacyFile = path.join(OUT, 'store-v6.json');
const legacyStore = {
  kind: 'topic-store',
  version: 'topic-store/v6',
  pegs: [{ peg: 'F01-P1', topic: '窗边', entries: [{ segmentId: 'A#1', summary: '旧摘要', sentences: [1], at: 1767225600000, ties: 0 }] }],
  unpegged: { items: [{ segmentId: 'A#2', summary: '旧摘要', sentences: [1], at: 1767225600000 }], expireAt: 0 },
  tooGenericPool: { items: [] },
  rawRecords: [
    { segmentId: 'A#1', sentences: [{ idx: 1, speaker: 'user', text: '旧库里的一句原话', t: 1767225600, at: 1767225600000, referencedBy: [] }] },
  ],
};
fs.writeFileSync(legacyFile, `${JSON.stringify(legacyStore, null, 2)}\n`, 'utf8');
const legacyShaBefore = shaOf(legacyFile);
const legacyBytesBefore = fs.statSync(legacyFile).size;
check('T1 夹具是旧版（v6）且带 rawRecords', legacyStore.version === 'topic-store/v6' && Array.isArray(legacyStore.rawRecords),
  { version: legacyStore.version, rawRecords: legacyStore.rawRecords.length });

// ── ② 旧库必须**明确点名地拒绝**（读旧、不迁移） ─────────────────────────────
let legacyThrew = '';
try {
  fileMod.readTopicStore(legacyFile);
} catch (error) {
  legacyThrew = error instanceof Error ? error.message : String(error);
}
check('T2 旧版（v6）⇒ 读口抛（旧数据作废：不读、不迁移）', legacyThrew !== '', legacyThrew.slice(0, 200));
check('T2 消息点名本代码只认 topic-store/v8 ＋ 文件里那个版本',
  legacyThrew.includes('topic-store/v8') && legacyThrew.includes('topic-store/v6'), legacyThrew.slice(0, 200));

// ── ③ 拒绝之后文件必须原样（不清空、不覆盖、不留半个迁移） ────────────────────
check('T3 读失败后文件字节逐字未改（没被静默清空／迁移）',
  fs.existsSync(legacyFile) && shaOf(legacyFile) === legacyShaBefore && fs.statSync(legacyFile).size === legacyBytesBefore,
  { exists: fs.existsSync(legacyFile), shaBefore: legacyShaBefore.slice(0, 16), shaAfter: shaOf(legacyFile).slice(0, 16) });

// ── ④ v8 库往返：原句／条目一条不丢（那个数据丢失 bug 的同类判据） ──────────────
//    v8 库**由整理链自己造**（不在夹具里手搓字段：v8 的 `creeds/core` 等段是必填，手搓就是编形状）。
const v8File = path.join(OUT, 'store-v8.json');
if (fs.existsSync(v8File)) fs.rmSync(v8File, { force: true });
const nowMs = 1767225600000;
const fullDaypart = daypartMod.daypartKeyOf(nowMs / 1000);
{
  const ta = await import(dist('core/memory/topic-agent.js'));
  const pegsTable = ta.loadTidyPegTable();
  const { body } = ta.loadTidyPromptBody();
  const posOf = new Map([['我', 'r'], ['她', 'r'], ['今天', 't'], ['开会', 'v'], ['晚了', 'a']]);
  const askModel = () => JSON.stringify({
    summaries: [
      { summary: '', sentences: [1], face: 'F01', peg: 'F01-P1', ties: 0, also: '', why: '' },
      { summary: '', sentences: [2], face: '', peg: '', ties: 0, also: '', why: '' },
    ],
  });
  await fileMod.tidyDaypartPersistingStore({
    dayKey: fullDaypart.dayKey,
    daypart: fullDaypart.daypart,
    now: nowMs,
    events: [{
      eventId: 'RT#1',
      daypartKey: fullDaypart.key,
      sentences: [{ speaker: '我', text: '今天开会到很晚。' }, { speaker: '她', text: '我先回去了不等你。' }],
    }],
    askModel,
    posOf,
    promptBody: body,
    pegs: pegsTable,
    retriesPerRun: 0,
    storeFile: v8File,
  });
}
const v8Raw = fs.existsSync(v8File) ? JSON.parse(fs.readFileSync(v8File, 'utf8')) : null;
const seedSentences = (v8Raw?.rawRecords ?? []).reduce((sum, record) => sum + (record.sentences ?? []).length, 0);
check('T4 整理链造出的是 v8 库（version=topic-store/v8）且带 rawRecords 原句',
  v8Raw !== null && v8Raw.version === 'topic-store/v8' && seedSentences >= 2,
  { version: v8Raw?.version ?? null, sentences: seedSentences });

let readBack = null;
let readThrew = '';
try {
  readBack = fileMod.readTopicStore(v8File);
} catch (error) {
  readThrew = error instanceof Error ? error.message : String(error);
}
const readSentences = readBack === null ? -1 : (readBack.store.rawRecords ?? []).reduce((sum, record) => sum + record.sentences.length, 0);
check('T4 v8 库读得进', readBack !== null && readThrew === '', readThrew.slice(0, 200));
check('T4 v8 读回：rawRecords 条数／句数与盘上的逐字一致',
  readBack !== null && (readBack.store.rawRecords ?? []).length === (v8Raw?.rawRecords ?? []).length && readSentences === seedSentences,
  { fileRecords: (v8Raw?.rawRecords ?? []).length, readRecords: readBack === null ? null : (readBack.store.rawRecords ?? []).length, seedSentences, readSentences });

// 写回一次（同一条链：读 → 写 → 再读）
if (readBack !== null) fileMod.writeTopicStore(v8File, readBack.store);
const reRead = fileMod.readTopicStore(v8File);
const reReadSentences = (reRead.store.rawRecords ?? []).reduce((sum, record) => sum + record.sentences.length, 0);
const reReadEntries = (reRead.store.pegs ?? []).reduce((sum, node) => sum + node.entries.length, 0);
const reReadUnpegged = (reRead.store.unpegged.items ?? []).length;
check('T5 写回再读：原句一句不丢', reReadSentences === seedSentences, { seed: seedSentences, after: reReadSentences });
const fileEntries = (v8Raw?.pegs ?? []).reduce((sum, node) => sum + (node.entries ?? []).length, 0);
const fileUnpegged = (v8Raw?.unpegged?.items ?? []).length;
check('T5 写回再读：pegs 条目／unpegged 条目一条不丢',
  reReadEntries === fileEntries && reReadUnpegged === fileUnpegged && fileEntries >= 1,
  { entries: reReadEntries, fileEntries, unpegged: reReadUnpegged, fileUnpegged });

// ── ⑤ 打包落块 ⇒ 块读回自洽 ＋ 链校验通过（v8 的形状） ─────────────────────────
{
  const packWire = await import(dist('adapters/pack-wire.js'));
  const recordMod = await import(dist('core/memory/record.js'));
  const nowSeconds = 1767225600;
  const full = daypartMod.daypartKeyOf(nowSeconds);
  const recordsDir = path.join(OUT, 'records');
  fs.mkdirSync(recordsDir, { recursive: true });
  const line = recordMod.recordLineOf({ at: nowSeconds, kind: 'user', text: '打包这一句进块' });
  fs.writeFileSync(path.join(recordsDir, `${full.dayKey}.md`), `${line}\n`, 'utf8');
  const packed = packWire.packDaypartSegment({
    dayKey: full.dayKey,
    daypart: full.daypart,
    recordsDir,
    storeFile: v8File,
    indexFile: path.join(OUT, 'memory-index.json'),
  });
  const afterPack = fs.existsSync(v8File) ? JSON.parse(fs.readFileSync(v8File, 'utf8')) : {};
  const block = (afterPack.blocks ?? [])[0];
  check('T6 打包落了 1 块且形状是 v8',
    packed.block !== null && block !== undefined && block.id === packed.block?.id && block.level === block.entries?.[0]?.level
      && Array.isArray(block.mergedFrom),
    { id: block?.id ?? null, level: block?.level ?? null });
  const verified = block === undefined ? { ok: false, red: ['没有块'] } : chainMod.verifyChain(afterPack.blocks ?? []);
  check('T6 读回验链通过（prevHash 接链／hash 自洽／id 派生）', verified.ok === true, verified.red);
  check('T6 打包之后原句仍一句不丢（v8 往返 ＋ 落块不互相踩）',
    (afterPack.rawRecords ?? []).reduce((sum, record) => sum + record.sentences.length, 0) === seedSentences,
    { seed: seedSentences, after: (afterPack.rawRecords ?? []).reduce((sum, record) => sum + record.sentences.length, 0) });
}

// ── ⑥ 负控制：把「任何版本都当 v8 读」的假实现会对 v6 判绿 ──────────────────────
{
  const fakeRead = (file) => {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { store: { version: 'topic-store/v8', rawRecords: raw.rawRecords ?? [], pegs: raw.pegs ?? [] }, exists: true };
  };
  const fake = fakeRead(legacyFile);
  check('T7 负控制：「不管版本都当 v8 读」的假实现对 v6 判绿 ⇒ 与真实现（抛）结论相反',
    fake.store.version === 'topic-store/v8' && legacyThrew !== '', { fakeVersion: fake.store.version, realThrew: legacyThrew !== '' });
}

fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({
  what: 'memory-v2 覆盖版：旧库（v6）作废＝明确点名拒绝＋文件原样；v8 往返一条不丢',
  at: new Date().toISOString(),
  legacy: { file: path.relative(ROOT, legacyFile), version: legacyStore.version, threw: legacyThrew.slice(0, 300), sha256: legacyShaBefore },
  v8: {
    file: path.relative(ROOT, v8File),
    seed: { records: (v8Raw?.rawRecords ?? []).length, sentences: seedSentences },
    afterWriteRead: { sentences: reReadSentences, entries: reReadEntries, unpegged: reReadUnpegged },
  },
  rows,
}, null, 2)}\n`, 'utf8');

const passed = rows.filter((row) => row.ok).length;
console.log(`\n旧库作废／v8 往返自检：${String(passed)}/${String(rows.length)} PASS`);
console.log(`证据：${path.relative(ROOT, path.join(OUT, 'readings.json'))}`);
process.exit(failed === 0 ? 0 : 1);
