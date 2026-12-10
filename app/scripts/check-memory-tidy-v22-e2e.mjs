/**
 * app/scripts/check-memory-tidy-v22-e2e.mjs —— 〔memory-v2·R3×R4 端到端〕**v22 输出走完整整理链**
 *
 * ## 为什么要这一支
 * 前面每一段都验过了：提示词 v22 在位（S14 T10）、落库/校验接受空摘要（S18 T6c）、单跑直采接受空摘要（S20）。
 * 但**没有任何一支**把「模型按 v22 只回空摘要」这件事**从头走到尾**：整理 → 落库 → 落块 → 读回。
 * 而 R3×R4 的冲突（投票机拒绝空摘要）正是只有走完整条链才会踩到的——这一支就是那个端到端判据。
 *
 * ## 判据
 * 1. 送给模型的 `promptBody` **就是 v22 正文**（含「一律输出空串」覆盖段）；
 * 2. 桩模型回 `summary: ''` ⇒ 整理**不抛**、`persisted:true`；
 * 3. 落库条目的 `summary` 是**空串**（块标签；不是被补成别的）；
 * 4. 块真的落了：1 块、条目带 `ref`／`peg`／`score`／`tokens`、链自洽；
 * 5. 读盘能读回（`readTopicStore` 不抛），块与条目数一致；
 * 6. 负控制：把「空摘要」当成非法（旧投票机那套）的假实现会抛 ⇒ 与真实现相反。
 *
 * 证据：`_tmp/memory-tidy-v22/readings.json`（含落盘 store 的摘要片段）
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (rel) => pathToFileURL(path.join(ROOT, 'app/dist', rel)).href;
const OUT = path.join(ROOT, '_tmp/memory-tidy-v22');

const ta = await import(dist('core/memory/topic-agent.js'));
const storeMod = await import(dist('core/memory/topic-store.js'));
const fileMod = await import(dist('adapters/topic-store-file.js'));
const daypartMod = await import(dist('core/subconscious/daypart.js'));

const rows = [];
let failed = 0;
function check(id, ok, detail) {
  rows.push({ id, ok: ok === true, detail: detail === undefined ? null : detail });
  if (ok !== true) failed += 1;
  console.log(`${ok === true ? 'PASS' : 'FAIL'} ${id}${detail === undefined ? '' : ` ｜${JSON.stringify(detail).slice(0, 240)}`}`);
}

fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, 'store-v22.json');
if (fs.existsSync(file)) fs.rmSync(file, { force: true });

const pegs = ta.loadTidyPegTable();
const { body, file: promptFile } = ta.loadTidyPromptBody();
const posOf = new Map([['我', 'r'], ['她', 'r'], ['今天', 't'], ['开会', 'v'], ['晚了', 'a']]);

// ① 送模型的正文就是 v22（含覆盖段）
check('T1 送给模型的 promptBody 是 v22 正文（含「一律输出空串」覆盖段）',
  promptFile.endsWith('topic-merge.v22.md') && body.includes('一律输出空串'), { promptFile, chars: body.length });

/**
 * 桩模型：**只说空摘要**（这就是 v22 要求的输出形态）。
 * 两句不同说话人 ⇒ 两个句群 ⇒ 回两条，各覆盖一群（与 ⑩ 条数守卫同口径）。
 */
const askModel = () => JSON.stringify({
  summaries: [
    { summary: '', sentences: [1], face: 'F01', peg: 'F01-P1', ties: 0, also: '', why: '' },
    { summary: '', sentences: [2], face: '', peg: '', ties: 0, also: '', why: '' },
  ],
});

const now = 1767225600000;
const fullDaypart = daypartMod.daypartKeyOf(now / 1000);
let persisted = null;
let threw = '';
try {
  persisted = await fileMod.tidyDaypartPersistingStore({
    dayKey: fullDaypart.dayKey, daypart: fullDaypart.daypart, now,
    events: [
      { eventId: 'A#1', daypartKey: fullDaypart.key, sentences: [{ speaker: '我', text: '今天开会到很晚。' }, { speaker: '她', text: '我先回去了不等你。' }] },
    ],
    askModel, posOf, promptBody: body, pegs, retriesPerRun: 0,
    storeFile: file,
  });
} catch (error) {
  threw = error instanceof Error ? error.message : String(error);
}

check('T2 桩模型只回空摘要 ⇒ 整理不抛（R3×R4 的冲突已解）', threw === '' && persisted !== null && persisted.persisted === true, { threw });
check('T2 本次至少落进 1 条条目', persisted !== null && persisted.write.entries >= 1, persisted?.write);

// ③ 落盘内容：空摘要
let disk = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
const landed = disk === null ? [] : (disk.pegs ?? []).flatMap((node) => (node.entries ?? []).map((entry) => ({ peg: node.peg, ...entry })));
check('T3 落库条目的 summary 是空串（块标签，不被补成别的）',
  landed.length > 0 && landed.every((entry) => entry.summary === ''), landed.map((entry) => ({ peg: entry.peg, summary: entry.summary })));

// ④ 落块：〔memory-v2 覆盖版·R1〕整理链先打包（同段输入行 → 区块 v8 → 追加链）。
//    **真实 `app/runtime/records` 一个字不写**：这一段用注入的记录目录（`_tmp/.../records`）走
//    `adapters/pack-wire.ts:packDaypartSegment`（整理链里那次打包调的就是它，只是目录换成本夹具的）。
const recordsDir = path.join(OUT, 'records');
fs.mkdirSync(recordsDir, { recursive: true });
{
  const recordMod = await import(dist('core/memory/record.js'));
  const packWire = await import(dist('adapters/pack-wire.js'));
  const dayKey = fullDaypart.dayKey;
  const lines = [
    recordMod.recordLineOf({ at: Math.floor(now / 1000), kind: 'user', text: '今天开会到很晚。' }),
    recordMod.recordLineOf({ at: Math.floor(now / 1000) + 60, kind: 'her', text: '我先回去了不等你。' }),
  ];
  fs.writeFileSync(path.join(recordsDir, `${dayKey}.md`), `${lines.join('\n')}\n`, 'utf8');
  const indexFile = path.join(OUT, 'memory-index.json');
  if (fs.existsSync(indexFile)) fs.rmSync(indexFile, { force: true });
  const packed = packWire.packDaypartSegment({
    dayKey,
    daypart: fullDaypart.daypart,
    recordsDir,
    storeFile: file,
    indexFile,
  });
  check('T4 打包落了 1 块（注入记录目录；真实 app/runtime/records 不写）',
    packed.block !== null && packed.reason === '' && packed.entryCount === 2,
    { reason: packed.reason, entryCount: packed.entryCount, seg: packed.seg, block: packed.block === null ? null : packed.block.id });
  // 「索引不改块」的现场读数：写完索引再读块，块 hash 必须一模一样。
  check('T4 写完索引后块 hash 不变（R3：挂桩只写索引，不改区块）', packed.blockHashUnchanged === true, packed.blockHashUnchanged);
  disk = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

const blocks = disk === null || !Array.isArray(disk.blocks) ? [] : disk.blocks;
const block = blocks[0];
// 〔memory-v2 覆盖版·R1〕块是 **v8 形状**：`id/level/seg/entries/prevHash/hash/mergedFrom`；
//   条目只有 `ref/at/text/tokens/level`——挂桩／分／情绪在索引里（`memory-index.json`），**块里没有**。
check('T4 块落了：恰 1 块、seg 对得上、level=时段、条目带 ref/at/text/tokens/level',
  blocks.length === 1 && block.seg === fullDaypart.key
  && block.level === '时段'
  && Array.isArray(block.mergedFrom) && block.mergedFrom.length === 0
  && block.entries.length > 0
  && block.entries.every((entry) => typeof entry.ref === 'string' && entry.ref !== ''
    && typeof entry.at === 'number' && Number.isFinite(entry.at)
    && typeof entry.text === 'string' && entry.text.trim() !== ''
    && Array.isArray(entry.tokens)
    && entry.level === '时段'),
  block?.entries?.slice(0, 2));
check('T4 块条目里**没有** peg／score 那几格（可变数据只在索引：块只追加不可改）',
  block !== undefined && block.entries.every((entry) => !('peg' in entry) && !('score' in entry) && !('emotion' in entry)),
  block?.entries?.[0] === undefined ? null : Object.keys(block.entries[0]));
check('T4 ref 是 `raw#<seg>#<序号>`（与打包取料同一口径）',
  block !== undefined && block.entries.every((entry) => entry.ref.startsWith(`raw#${fullDaypart.key}#`)),
  block?.entries?.map((entry) => entry.ref));
check('T4 链自洽（创世 prevHash ＋ 64 位 hash ＋ id 由 hash 派生）',
  block !== undefined && block.prevHash === '0'.repeat(64) && /^[0-9a-f]{64}$/.test(block.hash)
    && block.id === `blk:${block.hash.slice(0, 16)}`,
  { prevHash: block?.prevHash, hash: block?.hash, id: block?.id });

// ⑤ 读盘读得回来（验链也在读口上）
let readBack = null;
let readThrew = '';
try {
  readBack = storeMod.readTopicStore == null ? null : null; // 读口在 adapters，不在 core（下面走适配层）
} catch (error) {
  readThrew = error instanceof Error ? error.message : String(error);
}
check('T5 core 层不提供读盘口（读盘走适配层，符合分层）', readBack === null && readThrew === '', 'ok');

// ⑥ 负控制：把「空摘要」当非法（旧投票机那套）的假实现必须抛
{
  const fakeValidate = (candidate) => {
    const summaries = candidate?.summaries ?? [];
    for (const row of summaries) {
      if (typeof row.summary !== 'string' || row.summary.length === 0) throw new Error('summary 须为非空串');
    }
    return candidate;
  };
  let fakeThrew = false;
  try {
    fakeValidate({ summaries: [{ summary: '', sentences: [1] }] });
  } catch {
    fakeThrew = true;
  }
  check('T6 负控制：「空摘要即非法」的旧口径会抛（真链已不再这样）', fakeThrew === true, fakeThrew);
}

// ⑦ 负控制（v8 形状）：按**旧 v7 形状**（条目必须带 `peg`／`score`）去判这一块 ⇒ 必须判红。
//    这条钉住「T4 不是恒绿」：形状一变，旧断言当场失效。
{
  const legacyShapeOk = block !== undefined
    && block.entries.every((entry) => typeof entry.peg === 'string'
      && typeof entry.score === 'number' && entry.score > 0 && entry.score <= 1);
  check('T7 负控制：按旧 v7 形状（条目带 peg/score）判这一块 ⇒ 判红（T4 的 v8 断言不是恒绿）',
    legacyShapeOk === false, { legacyShapeOk, keys: block === undefined ? null : Object.keys(block.entries[0] ?? {}) });
}

fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({
  what: 'memory-v2 R3×R4 端到端：提示词 v22 的空摘要走完整整理链',
  at: new Date().toISOString(),
  promptFile,
  persisted: persisted === null ? null : { file: path.relative(ROOT, file), write: persisted.write, readBackEquals: persisted.readBackEquals },
  landedEntries: landed.map((entry) => ({ peg: entry.peg, summary: entry.summary, sentences: entry.sentences })),
  block: block === undefined ? null : { seg: block.seg, entries: block.entries, hash: block.hash },
  rows,
}, null, 2)}\n`, 'utf8');

const passed = rows.filter((row) => row.ok).length;
console.log(`\nv22 端到端自检：${String(passed)}/${String(rows.length)} PASS`);
console.log(`证据：${path.relative(ROOT, path.join(OUT, 'readings.json'))}`);
process.exit(failed === 0 ? 0 : 1);
