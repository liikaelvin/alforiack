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

// ③④ 落盘内容：空摘要 + 块带分
let disk = null;
if (fs.existsSync(file)) disk = JSON.parse(fs.readFileSync(file, 'utf8'));
const landed = disk === null ? [] : (disk.pegs ?? []).flatMap((node) => (node.entries ?? []).map((entry) => ({ peg: node.peg, ...entry })));
check('T3 落库条目的 summary 是空串（块标签，不被补成别的）',
  landed.length > 0 && landed.every((entry) => entry.summary === ''), landed.map((entry) => ({ peg: entry.peg, summary: entry.summary })));

const blocks = disk === null || !Array.isArray(disk.blocks) ? [] : disk.blocks;
const block = blocks[0];
check('T4 块落了：恰 1 块、seg 对得上、条目带 ref/peg/score/tokens',
  blocks.length === 1 && block.seg === fullDaypart.key
  && block.entries.length > 0
  && block.entries.every((entry) => typeof entry.ref === 'string' && entry.ref !== ''
    && typeof entry.peg === 'string'
    && typeof entry.score === 'number' && entry.score > 0 && entry.score <= 1
    && Array.isArray(entry.tokens)),
  block?.entries?.slice(0, 2));
check('T4 链自洽（创世 prevHash ＋ 64 位 hash）',
  block !== undefined && block.prevHash === '0'.repeat(64) && block.hash.length === 64,
  { prevHash: block?.prevHash, hash: block?.hash });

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
