/**
 * app/scripts/check-memory-store-upgrade.mjs —— 〔memory-v2·R2〕**真库旧版(v6) → v7 升级**验证
 *
 * ## 为什么要这一支
 * 2026-12-01 踩过一次真数据丢失：把话题库形状升到 v7 时，`RAW_RECORDS_VERSIONS` 白名单**漏了 v7**
 * ⇒ **v7 库一读回来，原始记录被补成空数组**（所有原句静默消失）。那是 h311 的往返断言逮住的。
 * 那一支用的是**造出来的库**；这一支换成**真库**（`product/app/runtime/topic-store.json`，v6），
 * 断言「旧版读进来一条不丢 → 整理后升 v7 → 原句仍在 → 块与链都落对了」。
 *
 * ## 只读纪律
 * 真库**只读**：先 `readFileSync` 读进来，复制到 `_tmp/memory-upgrade/`，所有写操作只发生在副本上，
 * 且断言**真库文件在跑前跑后 sha256 与字节数逐字相同**。
 *
 * ## 判据
 * 1. 真库是 v6（旧版）且带 `rawRecords`；
 * 2. `readTopicStore` 读得进、`rawRecords` 条数与句数**与文件里逐字一致**（这就是那个数据丢失 bug 的判据）；
 * 3. 副本跑一次整理（桩模型返回空摘要＝v22 口径）⇒ 写盘成功、版本变 v7、`blocks` 至少 1 块、链自洽；
 * 4. 整理**之后**再读一次：`rawRecords` 条数不减少、原有 `pegs` 条目一条不丢；
 * 5. 副本写盘后 `blocks[].entries[]` 的 `ref/peg/score/tokens` 齐全；
 * 6. **真库文件未被改动**（sha256 ＋ 字节数）。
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

const storeMod = await import(dist('core/memory/topic-store.js'));
const ta = await import(dist('core/memory/topic-agent.js'));
const fileMod = await import(dist('adapters/topic-store-file.js'));
const daypartMod = await import(dist('core/subconscious/daypart.js'));

const REAL = path.join(ROOT, 'product/app/runtime/topic-store.json');
const rows = [];
let failed = 0;
function check(id, ok, detail) {
  rows.push({ id, ok: ok === true, detail: detail === undefined ? null : detail });
  if (ok !== true) failed += 1;
  console.log(`${ok === true ? 'PASS' : 'FAIL'} ${id}${detail === undefined ? '' : ` ｜${JSON.stringify(detail).slice(0, 240)}`}`);
}

fs.mkdirSync(OUT, { recursive: true });
const realBefore = fs.readFileSync(REAL);
const shaBefore = createHash('sha256').update(realBefore).digest('hex');
const real = JSON.parse(realBefore.toString('utf8'));

// ① 真库是 v6 ＋ 带 rawRecords
check('T1 真库是 v6（旧版）且带 rawRecords', real.version === 'topic-store/v6' && Array.isArray(real.rawRecords),
  { version: real.version, rawRecords: Array.isArray(real.rawRecords) ? real.rawRecords.length : null });

const fileSentences = (real.rawRecords ?? []).reduce((sum, record) => sum + (record.sentences ?? []).length, 0);
const fileEntries = (real.pegs ?? []).reduce((sum, node) => sum + (node.entries ?? []).length, 0);

// ② 读进来一条不丢（**这就是那个数据丢失 bug 的判据**）
const copyFile = path.join(OUT, 'store-upgrade.json');
fs.writeFileSync(copyFile, `${JSON.stringify(real, null, 2)}\n`, 'utf8');
const loaded = fileMod.readTopicStore(copyFile);
const loadedSentences = (loaded.store.rawRecords ?? []).reduce((sum, record) => sum + record.sentences.length, 0);
const loadedEntries = (loaded.store.pegs ?? []).reduce((sum, node) => sum + node.entries.length, 0);
check('T2 旧版读进来 rawRecords 一条不丢（v6 白名单没漏）',
  (loaded.store.rawRecords ?? []).length === (real.rawRecords ?? []).length && loadedSentences === fileSentences,
  { fileRecords: (real.rawRecords ?? []).length, readRecords: (loaded.store.rawRecords ?? []).length, fileSentences, loadedSentences });
check('T2 旧版读进来 pegs 条目一条不丢', loadedEntries === fileEntries, { fileEntries, loadedEntries });
check('T2 旧版没有 blocks ⇒ 读成空数组（读旧兼容）', Array.isArray(loaded.store.blocks) && loaded.store.blocks.length === 0,
  { blocks: Array.isArray(loaded.store.blocks) ? loaded.store.blocks.length : '(缺)' });

// ③ 副本跑一次整理（桩模型回空摘要＝v22 口径），升 v7 并落块
const nowMs = 1767225600000;
const fullDaypart = daypartMod.daypartKeyOf(nowMs / 1000);
const pegs = ta.loadTidyPegTable();
const { body } = ta.loadTidyPromptBody();
const posOf = new Map([['我', 'r'], ['她', 'r'], ['今天', 't'], ['开会', 'v'], ['晚了', 'a']]);
const askModel = () => JSON.stringify({
  summaries: [
    { summary: '', sentences: [1], face: 'F01', peg: 'F01-P1', ties: 0, also: '', why: '' },
    { summary: '', sentences: [2], face: '', peg: '', ties: 0, also: '', why: '' },
  ],
});
let persisted = null;
let threw = '';
try {
  persisted = await fileMod.tidyDaypartPersistingStore({
    dayKey: fullDaypart.dayKey, daypart: fullDaypart.daypart, now: nowMs,
    events: [{ eventId: 'UPG#1', daypartKey: fullDaypart.key, sentences: [{ speaker: '我', text: '今天开会到很晚。' }, { speaker: '她', text: '我先回去了不等你。' }] }],
    askModel, posOf, promptBody: body, pegs, retriesPerRun: 0,
    storeFile: copyFile,
  });
} catch (error) {
  threw = error instanceof Error ? error.message : String(error);
}
check('T3 副本整理不抛且写盘成功（旧版库能直接升 v7）', threw === '' && persisted !== null && persisted.write.verified === true, { threw, write: persisted?.write });

const after = JSON.parse(fs.readFileSync(copyFile, 'utf8'));
check('T3 版本升到 v7、blocks 至少 1 块', after.version === 'topic-store/v7' && Array.isArray(after.blocks) && after.blocks.length >= 1,
  { version: after.version, blocks: Array.isArray(after.blocks) ? after.blocks.length : null });

// ④ 整理之后再读：原句与老条目一条不丢
const reRead = fileMod.readTopicStore(copyFile);
const reReadSentences = (reRead.store.rawRecords ?? []).reduce((sum, record) => sum + record.sentences.length, 0);
const reReadEntries = (reRead.store.pegs ?? []).reduce((sum, node) => sum + node.entries.length, 0);
check('T4 整理后 rawRecords 句数不减少（原句没有被吞）', reReadSentences >= fileSentences, { before: fileSentences, after: reReadSentences });
check('T4 整理后老条目一条不丢', reReadEntries >= fileEntries, { before: fileEntries, after: reReadEntries });

// ⑤ 块里条目字段齐
const block = after.blocks?.[0];
check('T5 块里条目带齐 ref／peg／score／tokens',
  block !== undefined && block.entries.length > 0
  && block.entries.every((entry) => typeof entry.ref === 'string' && entry.ref !== ''
    && typeof entry.peg === 'string'
    && typeof entry.score === 'number' && entry.score > 0 && entry.score <= 1
    && Array.isArray(entry.tokens)),
  block?.entries?.slice(0, 2));
check('T5 链自洽（创世 prevHash ＋ 64 位 hash）',
  block !== undefined && block.prevHash === '0'.repeat(64) && String(block.hash).length === 64,
  { prevHash: block?.prevHash, hash: block?.hash });

// ⑥ 真库没被动过
const realAfter = fs.readFileSync(REAL);
const shaAfter = createHash('sha256').update(realAfter).digest('hex');
check('T6 真库逐字未改（sha256 ＋ 字节数相同）',
  shaAfter === shaBefore && realAfter.length === realBefore.length, { shaBefore: shaBefore.slice(0, 16), shaAfter: shaAfter.slice(0, 16), bytes: realAfter.length });

fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({
  what: 'memory-v2 R2 真库 v6 → v7 升级验证（真库只读，副本写）',
  at: new Date().toISOString(),
  realFile: path.relative(ROOT, REAL),
  realSha256: shaBefore,
  real: { version: real.version, records: (real.rawRecords ?? []).length, sentences: fileSentences, entries: fileEntries },
  loaded: { records: (loaded.store.rawRecords ?? []).length, sentences: loadedSentences, entries: loadedEntries, blocks: loaded.store.blocks.length },
  upgraded: { version: after.version, blocks: after.blocks?.length ?? 0, sentences: reReadSentences, entries: reReadEntries },
  block: block === undefined ? null : { seg: block.seg, entries: block.entries, hash: block.hash },
  rows,
}, null, 2)}\n`, 'utf8');

const passed = rows.filter((row) => row.ok).length;
console.log(`\n真库升级自检：${String(passed)}/${String(rows.length)} PASS`);
console.log(`证据：${path.relative(ROOT, path.join(OUT, 'readings.json'))}`);
process.exit(failed === 0 ? 0 : 1);
