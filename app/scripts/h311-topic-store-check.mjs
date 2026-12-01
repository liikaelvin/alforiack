#!/usr/bin/env node
/**
 * app/scripts/h311-topic-store-check.mjs —— **H311 话题库持久化自检**（T1–T7；负控制 T8）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 数据件与代码常量一致：`app/data/topic-store-file.json` 的 `file`／`storeVersion` 与
 *      `core/memory/topic-store.ts:TOPIC_STORE_VERSION`＋`adapters/topic-store-file.ts:TOPIC_STORE_FILE` 逐字相同；
 * - T2 **往返逐字节相等**：构造含 **5 条 entries ＋ 2 条未成条 ＋ 1 条太泛** 的库 ⇒ `toDiskShape`
 *      ⇒ 写文件 ⇒ 重新读 ⇒ `fromDiskShape` ⇒ 与原对象逐字节相等（diff 读数 0）⇒ `_tmp/h311/roundtrip.json`；
 * - T3 **重启恢复**：产品写点 `tidyDaypartPersistingStore` 整理一段（假模型）⇒ 落盘 ⇒ **另起一个进程**
 *     读盘打印桩与 entries ⇒ 与落盘前的库逐字节相等 ⇒ `_tmp/h311/restart.md`；
 * - T4 缺文件 ⇒ 空库（不是错误）；
 * - T5 **坏文件三态**：① 版本不符 ② 字段缺 ③ 桩 id 不在 motifs.json ⇒ 各自必须抛、消息点名、**且文件字节不动**（不清空）
 *      ⇒ `_tmp/h311/corrupt.md`；
 * - T6 一次整理一次写：`tidyDaypartPersistingStore` 只写一次（`.tmp` 不残留、文件 mtime 只变一次）；
 * - T7 核心零 I/O：`core/memory/topic-store.ts` 不出现 `node:fs`／`writeFile`／`readFile`；
 * - T8 负控制（证明本件能红）：① 只用 `JSON.parse` 绕过 `fromDiskShape` ⇒ 三份坏文件**都不报错**
 *      （证明红是被校验挡下的，不是"反正红"）；② 桩 id 造假的库往返必须抛。
 * - T9〔H312〕读旧写新：v1 文件（带 pendingPool）⇒ 读出来迁进 tooGenericPool（摘要／句序号不编造、
 *      expireAt＝at + 1 小时、票面 face/peg/ties 保留），写出去是 v2（不带 pendingPool）。
 *
 * 用法：`node app/scripts/h311-topic-store-check.mjs`（cwd 任意；证据落 `_tmp/h311/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'h311');
fs.mkdirSync(OUT, { recursive: true });

const ta = await import(dist('core/memory/topic-agent.js'));
const storeMod = await import(dist('core/memory/topic-store.js'));
const daypartMod = await import(dist('core/subconscious/daypart.js'));
const fileMod = await import(dist('adapters/topic-store-file.js'));
const tidyMod = await import(dist('core/memory/daypart-close-tidy.js'));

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

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const bytesEqual = (a, b) => {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  const length = Math.max(left.length, right.length);
  let diff = 0;
  for (let i = 0; i < length; i += 1) if (left[i] !== right[i]) diff += 1;
  return { equal: diff === 0 && left.length === right.length, diff, leftLen: left.length, rightLen: right.length };
};
const table = ta.loadTidyPegTable();
const pegIds = new Set(table.pegs.map((peg) => peg.id));

// ── T1 数据件与代码常量一致 ─────────────────────────────────────────────────
{
  const raw = JSON.parse(fs.readFileSync('app/data/topic-store-file.json', 'utf8'));
  check('T1 kind/version', raw.kind === 'topic-store-file' && raw.version === 1, { kind: raw.kind, version: raw.version });
  check('T1 storeVersion 与代码一致', raw.storeVersion === storeMod.TOPIC_STORE_VERSION,
    { config: raw.storeVersion, code: storeMod.TOPIC_STORE_VERSION });
  check('T1 file 与 adapters 兜底常量一致', raw.file === fileMod.TOPIC_STORE_FILE, { config: raw.file, code: fileMod.TOPIC_STORE_FILE });
  const cfg = fileMod.loadTopicStoreFileConfig();
  check('T1 loadTopicStoreFileConfig 读得出', cfg.file === raw.file && cfg.storeVersion === storeMod.TOPIC_STORE_VERSION, cfg);
  // 〔H330〕形状升 v6：追加原始记录 rawRecords（本例判据跟着版本走，见报告 h330-raw-records.md「自检改动」）。
  // 〔memory-v2 覆盖版〕形状到 **v8**：块带 `level/mergedFrom`，块里条目只有 `ref/at/text/tokens/level`。
  check('T1 磁盘 kind 常量', storeMod.TOPIC_STORE_KIND === 'topic-store' && storeMod.TOPIC_STORE_VERSION === 'topic-store/v8',
    { kind: storeMod.TOPIC_STORE_KIND, version: storeMod.TOPIC_STORE_VERSION });
  // 〔memory-v2 覆盖版·§二 数据政策〕**旧数据作废、不读不迁移**（`docs/plan-memory-v2-override.md` §二）：
  //   旧版本白名单**必须为空** —— 白名单里再挂着 v6／v5… 就等于偷偷迁移旧库。
  check('T1 旧版本白名单为空（旧数据不读、不迁移；旧库由读口明确点名拒绝）',
    JSON.stringify([...storeMod.TOPIC_STORE_LEGACY_VERSIONS]) === JSON.stringify([]),
    storeMod.TOPIC_STORE_LEGACY_VERSIONS);
}

// ── T2 往返逐字节相等（5 entries ＋ 2 未成条 ＋ 1 太泛）────────────────────
const summaryOf = (summary, sentences, face, peg, ties) => ({ summary, sentences, face, peg, ties, also: '', why: '' });
const segResult = (segmentId, at, summaries) => ({
  segmentId, daypartKey: '2026-01-02#evening', at, status: 'tidied', tidyPending: false,
  summaries, items: [], checks: [], parseMode: 'raw', repairs: [], attempts: [], errors: [],
  lastError: null, rawReply: null, pegged: 0, unpegged: 0, blocked: 0,
});
let built = ta.emptyTidyStore();
built = ta.applyTidySegment(built, segResult('A#1', 1767225600000, [
  summaryOf('我把会开到很晚才回去', [1, 2], 'F01', 'F01-P1', 0),
  summaryOf('她等了我一整晚', [3, 4], 'F01', 'F01-P1', 1),
  summaryOf('我给出的只是迟到', [5], 'F02', 'F02-P3', 0),
  summaryOf('我先应了一声', [6], '', '', 0),
]), table);
built = ta.applyTidySegment(built, segResult('A#2', 1767229200000, [
  summaryOf('我第二天补了一句道歉', [1, 2], 'F01', 'F01-P2', 0),
  summaryOf('我把这事写下来', [3], 'F03', 'F03-P1', 0),
  summaryOf('她没接话', [4], '', '', 0),
]), table);
// 〔H312〕一条太泛项（三跑打平；形状＝tooGenericPool，expireAt＝at + 1 小时）
built = ta.appendTooGeneric(built, [{
  segmentId: 'A#1', groupKey: '19,20', summary: '跑1的摘要', sentences: [19, 20],
  at: 1767225600000, expireAt: 1767225600000 + 3600000,
  runs: [{ face: 'F07', peg: 'F07-P1', ties: 0 }, { face: 'F11', peg: 'F11-P2', ties: 1 }],
}]);

// 〔H330〕库形状 v6 起带原始记录：内存库显式入库一段（2 句，其中第 1 句被一条摘要引用）——
// 不设它 ⇔ 内存库的 rawRecords 为空数组，往返仍然相等；这里显式给一段，是为了让往返**真的覆盖** rawRecords。
built = ta.ingestRawRecords(built, {
  segmentId: 'A#1',
  sentences: [{ speaker: '我', text: '今天开会到很晚。', t: 1767225600 }, { speaker: '她', text: '我先回去了。' }],
  at: 1767225600000,
}).store;
built = ta.markRawReferenced(built, {
  segmentId: 'A#1',
  references: [{ summaryId: 'A#1#1,2', sentences: [1, 2] }],
}).store;
// 〔H314〕库形状 v3 起带核心集：内存库显式设一次空核心集（空核心＝没有核心，不编造条目）
built = storeMod.setCore(built, [], 1767225600000);
// 〔H316〕库形状 v4 起带信念池：内存库显式设一次空池（没有信念＝空池，不编造一条 creed）；
// 不设它 ⇔ 内存库缺 `creeds`，toDiskShape 会补空池 ⇒ 往返就不逐字节相等了（这是 H316 起的形状事实）。
built = storeMod.setCreeds(built, { items: [], guesses: [], updatedAt: 1767225600000 }, 1767225600000);

const entryCount = built.pegs.reduce((sum, node) => sum + node.entries.length, 0);
check('T2 构造库条数（5 entries／2 未成条／1 太泛）',
  entryCount === 5 && built.unpegged.items.length === 2 && built.tooGenericPool.items.length === 1,
  { entries: entryCount, unpegged: built.unpegged.items.length, tooGeneric: built.tooGenericPool.items.length });

const roundtripFile = path.join(OUT, 'store-roundtrip.json');
const disk = storeMod.toDiskShape(built);
fs.writeFileSync(roundtripFile, `${JSON.stringify(disk, null, 2)}\n`, 'utf8');
const reread = JSON.parse(fs.readFileSync(roundtripFile, 'utf8'));
const restored = storeMod.fromDiskShape(reread, pegIds, roundtripFile);
// 〔H330〕比的是**磁盘形状**：内存库的键序随写入顺序变（原始记录是 H330 新增字段，接在 core／creeds 之前），
// 直接 JSON.stringify 两个内存对象会把「内容相同、键序不同」判成不相等。走同一支 toDiskShape 再逐字节比。
const before = JSON.stringify(storeMod.toDiskShape(built));
const after = JSON.stringify(storeMod.toDiskShape(restored));
const diffOfRoundtrip = bytesEqual(before, after);
check('T2 往返逐字节相等（磁盘形状比对；diff 读数 0）', diffOfRoundtrip.diff === 0 && diffOfRoundtrip.equal, diffOfRoundtrip);
check('T2 往返条数不变', restored.pegs.length === built.pegs.length
  && restored.unpegged.items.length === 2 && restored.tooGenericPool.items.length === 1);

fs.writeFileSync(path.join(OUT, 'roundtrip.json'), `${JSON.stringify({
  what: 'H311 T2：构造库 ⇒ toDiskShape ⇒ 写文件 ⇒ 重新读 ⇒ fromDiskShape ⇒ 与原对象逐字节比对',
  constructed: { entries: entryCount, pegs: built.pegs.length, unpegged: built.unpegged.items.length, tooGeneric: built.tooGenericPool.items.length },
  file: path.relative(ROOT, roundtripFile).split(path.sep).join('/'),
  fileChars: fs.readFileSync(roundtripFile, 'utf8').length,
  beforeChars: diffOfRoundtrip.leftLen,
  afterChars: diffOfRoundtrip.rightLen,
  diffBytes: diffOfRoundtrip.diff,
  byteEqual: diffOfRoundtrip.equal,
  beforeEqualsAfterJsonStringify: before === after,
  diskShape: disk,
  restored,
}, null, 2)}\n`, 'utf8');

// ── T3 重启恢复：产品写点整理一段 ⇒ 落盘 ⇒ 新进程读盘 ──────────────────────
{
  const restartFile = path.join(OUT, 'store-restart.json');
  for (const leftover of [restartFile, `${restartFile}.tmp`]) {
    if (fs.existsSync(leftover)) fs.rmSync(leftover, { force: true });
  }
  const pegs = table;
  const { body } = ta.loadTidyPromptBody();
  const posOf = new Map([['我', 'r'], ['她', 'r'], ['今天', 't'], ['开会', 'v'], ['晚了', 'a']]);
  const sentences = [
    { speaker: '我', text: '今天开会到很晚。' },
    { speaker: '她', text: '我先回去了。' },
  ];
  const askModel = () => JSON.stringify({
    summaries: [{ summary: '我把会开到很晚才回去', sentences: [1, 2], face: 'F01', peg: 'F01-P1', ties: 0, also: '', why: '' }],
  });
  const at = 1767225600000;
  const persisted = await fileMod.tidyDaypartPersistingStore({
    dayKey: '2026-01-02', daypart: 'evening', now: at,
    events: [{ eventId: 'A#1', daypartKey: '2026-01-02#evening', sentences }],
    askModel, posOf, promptBody: body, pegs, retriesPerRun: 0,
    storeFile: restartFile,
  });
  check('T3 整理一段后落盘（写入 1 次、写后回读逐字相同）', persisted.persisted && persisted.write.verified === true, persisted.write);
  check('T3 落库读数（1 桩 / 1 entry）', persisted.write.pegs === 1 && persisted.write.entries === 1, persisted.write);
  check('T3 落盘后回读＝写进去的库', persisted.readBackEquals === true);

  const child = spawnSync(process.execPath, [
    path.join(HERE, 'h311-topic-store-readback.mjs'), '--file', path.relative(ROOT, restartFile),
  ], { cwd: ROOT, encoding: 'utf8' });
  check('T3 新进程读盘退出码 0', child.status === 0, { status: child.status, stderr: (child.stderr || '').trim().slice(0, 400) });
  const childReading = child.status === 0 ? JSON.parse((child.stdout || '').trim().split('\n').pop()) : null;
  check('T3 新进程与父进程不是同一个 pid', childReading !== null && childReading.pid !== process.pid,
    { parent: process.pid, child: childReading === null ? null : childReading.pid });
  // 〔H314〕比磁盘形状：`core` 是读盘时补上的派生字段（整理链返回的库不带它），
  // 拿内存对象直接比会把「形状相同」误判成不同。
  const restartDiff = childReading === null
    ? { equal: false, diff: -1, leftLen: 0, rightLen: 0 }
    : bytesEqual(JSON.stringify(storeMod.toDiskShape(persisted.store)), JSON.stringify(storeMod.toDiskShape(childReading.store)));
  check('T3 新进程读回的库与落盘前的库（磁盘形状）逐字节相等', restartDiff.diff === 0 && restartDiff.equal === true, restartDiff);
  check('T3 新进程打印出桩与 entries', childReading !== null && childReading.pegs.length === 1
    && childReading.pegs[0].peg === 'F01-P1' && childReading.pegs[0].entries.length === 1,
    childReading === null ? null : childReading.pegs);

  fs.writeFileSync(path.join(OUT, 'restart.md'), [
    '# H311 重启模拟：整理一段 ⇒ 落盘 ⇒ 新进程读盘',
    '',
    `生成：\`node app/scripts/h311-topic-store-check.mjs\`（本文件由自检写出，读数即当次实跑）`,
    '',
    '## 1. 整理（产品写点 `adapters/topic-store-file.ts:tidyDaypartPersistingStore`）',
    '',
    '- 段：`A#1`（2026-01-02#evening，2 句）；假模型固定回复一条 `F01-P1` 摘要；**单跑直采**（runs=1，投票机已退役）',
    `- 落点：\`${path.relative(ROOT, restartFile).split(path.sep).join('/')}\`（数据件 \`app/data/topic-store-file.json\` 的缺省落点是 \`app/runtime/topic-store.json\`；自检指到 \`_tmp/**\`）`,
    '',
    '## 2. 落盘读数',
    '',
    '```json',
    JSON.stringify(persisted.write, null, 2),
    '```',
    '',
    `- 一次整理一次写：\`writeJsonAtomic\`（\`.tmp\` → \`rename\` → 回读逐字校验），写后回读 \`verified=${String(persisted.write.verified)}\``,
    `- 落盘后另起一次读盘：\`readBackEquals=${String(persisted.readBackEquals)}\``,
    '',
    '## 3. 新进程读盘（`node app/scripts/h311-topic-store-readback.mjs --file …`）',
    '',
    `- 父进程 pid：${process.pid}；子进程 pid：${childReading === null ? '—' : String(childReading.pid)}（不是同一个进程）`,
    `- 子进程 \`exists=${childReading === null ? '—' : String(childReading.exists)}\`，\`chars=${childReading === null ? '—' : String(childReading.chars)}\``,
    '',
    '桩与 entries（子进程 stdout 原样）：',
    '',
    '```json',
    childReading === null ? '（子进程失败）' : JSON.stringify(childReading.pegs, null, 2),
    '```',
    '',
    '未成条池 / 待定池（子进程 stdout 原样）：',
    '',
    '```json',
    childReading === null ? '（子进程失败）' : JSON.stringify({ unpegged: childReading.unpegged, pending: childReading.pending }, null, 2),
    '```',
    '',
    '## 4. 比对',
    '',
    '| 读数 | 值 |',
    '|---|---|',
    `| 落盘前库 JSON 字节数 | ${restartDiff.leftLen} |`,
    `| 新进程读回库 JSON 字节数 | ${restartDiff.rightLen} |`,
    `| 差异字节数 | **${restartDiff.diff}** |`,
    `| 逐字节相等 | **${String(restartDiff.equal)}** |`,
    '',
    restartDiff.equal ? '结论：重启（新进程）后读盘还原的库与落盘前的库逐字节一致 ⇒ 话题库恢复成立。' : '结论：**不一致**（见上表）。',
    '',
  ].join('\n'), 'utf8');
}

// ── T4 缺文件 ⇒ 空库 ───────────────────────────────────────────────────────
{
  const missing = path.join(OUT, 'store-missing.json');
  if (fs.existsSync(missing)) fs.rmSync(missing, { force: true });
  const read = fileMod.readTopicStore(missing);
  check('T4 缺文件 ⇒ 空库（exists:false、三处皆空）', read.exists === false && read.store.pegs.length === 0
    && read.store.unpegged.items.length === 0 && read.store.tooGenericPool.items.length === 0, { exists: read.exists });
  check('T4 缺文件不写盘（读后仍不存在）', fs.existsSync(missing) === false);
}

// ── T5 坏文件三态（负控制：必须抛、且文件不动）─────────────────────────────
const corruptRows = [];
{
  const good = JSON.parse(fs.readFileSync(roundtripFile, 'utf8'));
  const cases = [
    {
      id: '①版本不符',
      what: '把 version 改成 topic-store/v9（既不等于当前 v6，也不在旧版本白名单里）',
      make: () => ({ ...good, version: 'topic-store/v9' }),
      expect: /版本不符/u,
    },
    {
      id: '②字段缺',
      what: '删掉 unpegged.expireAt',
      make: () => {
        const copy = JSON.parse(JSON.stringify(good));
        delete copy.unpegged.expireAt;
        return copy;
      },
      expect: /unpegged\.expireAt/u,
    },
    {
      id: '③桩 id 不存在于 motifs.json',
      what: '把第一条 entry 的桩改成 F99-P9（并把结点 peg 也改掉）',
      make: () => {
        const copy = JSON.parse(JSON.stringify(good));
        copy.pegs[0].peg = 'F99-P9';
        return copy;
      },
      expect: /不在 app\/data\/motifs\.json/u,
    },
  ];
  for (const item of cases) {
    const file = path.join(OUT, `corrupt-${corruptRows.length + 1}.json`);
    fs.writeFileSync(file, `${JSON.stringify(item.make(), null, 2)}\n`, 'utf8');
    const shaBefore = sha256(file);
    const bytesBefore = fs.statSync(file).size;
    let error = null;
    try {
      fileMod.readTopicStore(file);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }
    const shaAfter = sha256(file);
    const bytesAfter = fs.statSync(file).size;
    const threw = error !== null;
    check(`T5 ${item.id} ⇒ 抛`, threw, { file: path.relative(ROOT, file), error });
    check(`T5 ${item.id} ⇒ 消息点名`, threw && item.expect.test(error), error);
    check(`T5 ${item.id} ⇒ 文件字节不动（未清空）`, shaBefore === shaAfter && bytesBefore === bytesAfter,
      { shaBefore: shaBefore.slice(0, 12), shaAfter: shaAfter.slice(0, 12), bytesBefore, bytesAfter });
    check(`T5 ${item.id} ⇒ 文件仍在`, fs.existsSync(file));
    // 负控制：绕过 fromDiskShape 只 JSON.parse ⇒ 不报错（证明红是校验挡下的）
    let parseOnlyOk = true;
    try { JSON.parse(fs.readFileSync(file, 'utf8')); } catch { parseOnlyOk = false; }
    check(`T8 负控制 ${item.id}：只 JSON.parse 不报错（红来自校验）`, parseOnlyOk);
    corruptRows.push({
      id: item.id, what: item.what, file: path.relative(ROOT, file).split(path.sep).join('/'),
      threw, message: error, expectMatched: threw && item.expect.test(error),
      shaBefore, shaAfter, bytesBefore, bytesAfter,
      fileUnchanged: shaBefore === shaAfter && bytesBefore === bytesAfter,
      parseOnlyWouldPass: parseOnlyOk,
    });
  }
  check('T5 三态全部抛且文件全部不动', corruptRows.every((row) => row.threw && row.fileUnchanged && row.expectMatched));

  // T8 负控制②：桩 id 造假的库往返必须抛（不是"反正绿"）
  let bogusError = null;
  try {
    storeMod.fromDiskShape({ ...good, pegs: [{ peg: 'F99-P9', topic: 'x', entries: [] }] }, pegIds, 'bogus');
  } catch (caught) {
    bogusError = caught instanceof Error ? caught.message : String(caught);
  }
  check('T8 负控制②：桩 id 造假 ⇒ fromDiskShape 抛', bogusError !== null && /F99-P9/u.test(bogusError), bogusError);

  fs.writeFileSync(path.join(OUT, 'corrupt.md'), [
    '# H311 坏文件三态（负控制）：必须报错且不清空库',
    '',
    '生成：`node app/scripts/h311-topic-store-check.mjs`（读数即当次实跑）；被测函数 `adapters/topic-store-file.ts:readTopicStore`（内部 `core/memory/topic-store.ts:fromDiskShape`）。',
    '',
    '| 态 | 文件改动 | 期望 | 是否抛 | 消息点名 | sha256 前 | sha256 后 | 文件字节数 前→后 | 文件被改动 | 绕过校验只 `JSON.parse` 会报错吗 |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...corruptRows.map((row) => `| ${row.id} | ${row.what} | 抛错并给恢复建议 | **${String(row.threw)}** | **${String(row.expectMatched)}** | \`${row.shaBefore.slice(0, 12)}…\` | \`${row.shaAfter.slice(0, 12)}…\` | ${row.bytesBefore} → ${row.bytesAfter} | **${String(!row.fileUnchanged)}** | ${row.parseOnlyWouldPass ? '不报错（⇒ 红来自校验）' : '报错'} |`),
    '',
    '## 原始报错（逐条）',
    '',
    ...corruptRows.flatMap((row) => ['```text', `[${row.id}] ${row.file}`, row.message ?? '（没抛）', '```', '']),
    '## 结论',
    '',
    `- 三态全部抛出：**${String(corruptRows.every((row) => row.threw))}**`,
    `- 三态消息全部点名（版本／字段／桩 id）：**${String(corruptRows.every((row) => row.expectMatched))}**`,
    `- 三份文件写盘前后 sha256 与字节数逐字相同（**没有清空、没有被覆盖**）：**${String(corruptRows.every((row) => row.fileUnchanged))}**`,
    `- 负控制（绕过校验只 \`JSON.parse\` ⇒ 三态都不报错）：**${String(corruptRows.every((row) => row.parseOnlyWouldPass))}** ⇒ 红确实来自 \`fromDiskShape\` 的校验，不是"反正红"。`,
    `- 负控制②（桩 id 造假 ⇒ \`fromDiskShape\` 抛）：**${String(bogusError !== null)}**`,
    '',
  ].join('\n'), 'utf8');
}

// ── T6 一次整理一次写（.tmp 不残留、只写一处文件）─────────────────────────
{
  const file = path.join(OUT, 'store-once.json');
  if (fs.existsSync(file)) fs.rmSync(file, { force: true });
  const pegs = table;
  const { body } = ta.loadTidyPromptBody();
  const posOf = new Map([['我', 'r'], ['她', 'r'], ['今天', 't'], ['开会', 'v'], ['晚了', 'a']]);
  // 〔H322〕条数守卫（⑩）接上后，摘要条数必须等于机械句群数：这两句说话人不同（① 断开），
  // 且都 ≥ `shortGroupChars`（8 字，④ 不合并）⇒ 句群 2 个 ⇒ 每条回复给两条、各覆盖一群。
  const askModel = () => JSON.stringify({
    summaries: [
      { summary: '我把会开到很晚才回去', sentences: [1], face: 'F01', peg: 'F01-P1', ties: 0, also: '', why: '' },
      { summary: '她先回去了不等我', sentences: [2], face: '', peg: '', ties: 0, also: '', why: '' },
    ],
  });
  // 〔memory-v2·R2〕**块的时段键必须与条目实际所属时段一致**——否则块落不下来（这轮修过一次：
  // 按「新旧库差集」取条目时永远为空）。这里用 `now` 反算 dayKey／daypart，保证两端同口径。
  const fullDaypart = daypartMod.daypartKeyOf(1767225600000 / 1000);
  const persisted = await fileMod.tidyDaypartPersistingStore({
    dayKey: fullDaypart.dayKey, daypart: fullDaypart.daypart, now: 1767225600000,
    events: [
      { eventId: 'A#1', daypartKey: fullDaypart.key, sentences: [{ speaker: '我', text: '今天开会到很晚。' }, { speaker: '她', text: '我先回去了不等你。' }] },
      { eventId: 'A#2', daypartKey: fullDaypart.key, sentences: [{ speaker: '我', text: '今天开会到很晚。' }, { speaker: '她', text: '我先回去了不等你。' }] },
    ],
    askModel, posOf, promptBody: body, pegs, retriesPerRun: 0,
    storeFile: file,
  });
  // 〔memory-v2 覆盖版·R1〕**块真的落下来了**：整理链里那一次打包（`pack-wire.ts:packDaypartSegment`）
  //   读的是**该段输入行**。这里用注入的记录目录（`_tmp/.../records`，真实 `app/runtime/records` 一个字不写）
  //   走同一个打包口 ⇒ 落 v8 块 ⇒ 再读盘验块与链。
  {
    {
      const recordMod = await import(dist('core/memory/record.js'));
      const packWire = await import(dist('adapters/pack-wire.js'));
      const recordsDir = path.join(OUT, 'records');
      fs.mkdirSync(recordsDir, { recursive: true });
      const lines = [
        recordMod.recordLineOf({ at: Math.floor(1767225600000 / 1000), kind: 'user', text: '今天开会到很晚。' }),
        recordMod.recordLineOf({ at: Math.floor(1767225600000 / 1000) + 5, kind: 'her', text: '我先回去了不等你。' }),
      ];
      fs.writeFileSync(path.join(recordsDir, `${fullDaypart.dayKey}.md`), `${lines.join('\n')}\n`, 'utf8');
      packWire.packDaypartSegment({
        dayKey: fullDaypart.dayKey,
        daypart: fullDaypart.daypart,
        recordsDir,
        storeFile: file,
        indexFile: path.join(OUT, 'memory-index.json'),
      });
    }
    const disk = JSON.parse(fs.readFileSync(file, 'utf8'));
    const blocks = Array.isArray(disk.blocks) ? disk.blocks : [];
    const block = blocks[0];
    // 〔memory-v2 覆盖版·R1〕块的 **v8 形状**：`id/level/seg/entries/prevHash/hash/mergedFrom`，
    //   条目只有 `ref/at/text/tokens/level`（挂桩／分／情绪在 `memory-index.json`，块里没有）。
    check('T6b 块链落盘：恰 1 块、seg＝该时段键、level=时段',
      blocks.length === 1 && block.seg === fullDaypart.key && block.level === '时段'
      && Array.isArray(block.mergedFrom) && block.mergedFrom.length === 0,
      { blocks: blocks.length, seg: block?.seg, level: block?.level, want: fullDaypart.key });
    check('T6b 块里条目带齐 ref／at／text／tokens／level（可变数据不进块）', block !== undefined && block.entries.length > 0
      && block.entries.every((entry) => typeof entry.ref === 'string' && entry.ref !== ''
        && entry.ref.startsWith(`raw#${fullDaypart.key}#`)
        && typeof entry.at === 'number' && Number.isFinite(entry.at)
        && typeof entry.text === 'string' && entry.text.trim() !== ''
        && Array.isArray(entry.tokens) && entry.level === '时段'
        && entry.peg === undefined && entry.score === undefined),
    block?.entries?.slice(0, 2));
    check('T6b 链字段齐全（prevHash＝创世、hash 64 位十六进制、id 由 hash 派生）',
      block !== undefined && block.prevHash === '0'.repeat(64)
        && typeof block.hash === 'string' && /^[0-9a-f]{64}$/.test(block.hash)
        && block.id === `blk:${block.hash.slice(0, 16)}`,
      { prevHash: block?.prevHash, hash: block?.hash, id: block?.id });
    const chainMod = await import(dist('core/memory/blockchain.js'));
    const chainReading = chainMod.verifyChain(blocks);
    check('T6b 读盘验链通过（prevHash 接链／hash 自洽／mergedFrom 合法）',
      blocks.length === 1 && chainReading.ok === true, { ok: chainReading.ok, red: chainReading.red });
  }
  // 〔memory-v2·R3〕**`summary` 允许空串**（§八-2 降级为块标签；整理改口径后不再产摘要）：
  //   把落盘文件的 summary 全改成空串，再读一次 —— 旧形状会抛（requireText），新口径要能读回、且往返不变。
  {
    const withEmpty = JSON.parse(fs.readFileSync(file, 'utf8'));
    let touched = 0;
    for (const node of withEmpty.pegs ?? []) for (const entry of node.entries ?? []) { entry.summary = ''; touched += 1; }
    for (const item of withEmpty.unpegged?.items ?? []) { item.summary = ''; touched += 1; }
    const emptyFile = path.join(OUT, 'store-empty-summary.json');
    fs.writeFileSync(emptyFile, `${JSON.stringify(withEmpty, null, 2)}\n`, 'utf8');
    let restored = null;
    let threw = '';
    try { restored = storeMod.fromDiskShape(withEmpty, pegIds, emptyFile); } catch (error) { threw = error instanceof Error ? error.message : String(error); }
    check('T6c summary 为空串 ⇒ 读得回来（不再抛 requireText）', threw === '' && restored !== null && touched > 0, { threw, touched });
    check('T6c 空串 summary 往返不变（toDiskShape 仍写空串）',
      restored !== null && JSON.stringify(storeMod.toDiskShape(restored)).includes('"summary":""'), touched);
  }
  check('T6 两段只写一个文件、.tmp 不残留',
    fs.existsSync(file) && !fs.existsSync(`${file}.tmp`), { file: path.relative(ROOT, file), tmp: fs.existsSync(`${file}.tmp`) });
  check('T6 两段落进同一个库（2 entries ＋ 2 未成条）',
    persisted.write.entries === 2 && persisted.write.unpegged === 2, persisted.write);
  // 〔memory-v2·R2〕顶层键多一个 blocks（记忆块链 ⇒ 形状升 v7）；键序按 `toDiskShape` 的写法：blocks 在 rawRecords 之前。
  check('T6 落盘 JSON 顶层键恰 9 个（kind/version/pegs/unpegged/tooGenericPool/core/creeds/blocks/rawRecords）',
    JSON.stringify(Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')))) === JSON.stringify(['kind', 'version', 'pegs', 'unpegged', 'tooGenericPool', 'core', 'creeds', 'blocks', 'rawRecords']),
    Object.keys(JSON.parse(fs.readFileSync(file, 'utf8'))));
  check('T6 落盘不带旧字段 pendingPool（读旧写新）',
    JSON.parse(fs.readFileSync(file, 'utf8')).pendingPool === undefined);
}

// ── T9〔memory-v2 覆盖版·§二 数据政策〕**旧数据作废**：v1 文件不读、不迁移、不清空 ────
{
  const legacy = JSON.parse(fs.readFileSync(roundtripFile, 'utf8'));
  const at = 1767225600000;
  const v1 = {
    kind: legacy.kind,
    version: 'topic-store/v1',
    pegs: legacy.pegs,
    unpegged: legacy.unpegged,
    pendingPool: {
      items: [{
        segmentId: 'A#1', groupKey: '19,20', at, reason: 'face-tie',
        votes: { face: { F07: 1, F11: 1 }, peg: {} },
        runs: [{ runId: 'run-1', face: 'F07', peg: 'F07-P1', ties: 0 }, { runId: 'run-2', face: 'F11', peg: 'F11-P2', ties: 1 }],
      }],
    },
  };
  const file = path.join(OUT, 'store-v1-legacy.json');
  fs.writeFileSync(file, `${JSON.stringify(v1, null, 2)}
`, 'utf8');
  const shaBefore = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  let threw = '';
  let read = null;
  try {
    read = fileMod.readTopicStore(file);
  } catch (error) {
    threw = error instanceof Error ? error.message : String(error);
  }
  check('T9 旧版（v1）文件 ⇒ 读口抛（旧数据不读、不迁移）', threw !== '' && read === null, threw.slice(0, 160));
  check('T9 消息点名本代码只认 topic-store/v8 ＋ 文件里那个版本',
    threw.includes('topic-store/v8') && threw.includes('topic-store/v1'), threw.slice(0, 200));
  check('T9 拒绝之后文件字节逐字未改（没被静默迁移／清空）',
    fs.existsSync(file) && crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') === shaBefore,
    { exists: fs.existsSync(file) });
  // 负控制：把「有 pendingPool 就迁移」的旧实现当判据 ⇒ 它对这份 v1 文件会"成功"，与真实现（抛）相反
  const fakeMigrating = (raw) => ({ store: { tooGenericPool: { items: (raw.pendingPool?.items ?? []) } }, migrated: true });
  check('T9 负控制：旧「读旧写新／迁移 pendingPool」的假实现对 v1 判绿 ⇒ 与真实现（抛）结论相反',
    fakeMigrating(v1).migrated === true && threw !== '', { fakeMigrated: true, realThrew: threw !== '' });
}

// ── T7 核心零 I/O ─────────────────────────────────────────────────────────
{
  const core = fs.readFileSync('app/src/core/memory/topic-store.ts', 'utf8');
  // 只看**真的调用／真的 import**（注释里说「不 import node:fs」不算命中）
  const forbidden = [
    /from\s+'node:fs'/u, /require\(\s*'node:fs'\s*\)/u, /import\(\s*'node:fs'\s*\)/u,
    /writeFileSync\(/u, /readFileSync\(/u, /writeJsonAtomic\(/u, /readJsonFile\(/u,
    /process\.cwd\(/u, /Date\.now\(/u,
  ];
  const hits = forbidden.filter((pattern) => pattern.test(core)).map(String);
  check('T7 core/memory/topic-store.ts 零 I/O（无 node:fs import／读盘／写盘／时钟调用）', hits.length === 0, hits);
}

console.log('');
console.log(`H311 话题库持久化自检：${pass}/${pass + fail} PASS`);
console.log(`证据：_tmp/h311/roundtrip.json｜_tmp/h311/restart.md｜_tmp/h311/corrupt.md`);
process.exitCode = fail === 0 ? 0 : 1;
