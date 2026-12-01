#!/usr/bin/env node
/**
 * app/scripts/r61b-face-elect-check.mjs —— 〔R61b〕**核心信念＝面内选举** 自检（①–⑥）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - ① 某面 2 条够格（支持 5 vs 7，都 counters=0、都 ≥30 天）⇒ 选出支持 7 的那条为核 ⇒ `_tmp/r61b/elect.md`
 * - ② 同分（都 6、counters 都 0）⇒ since 早的那条胜 ⇒ `_tmp/r61b/elect.md`
 * - ③ counters=1 ⇒ 不够格、不参与选举 ⇒ `_tmp/r61b/elect.md`
 * - ④ 换核 ⇒ 旧核 `superseded` 可查、沿革记录原文、`why` 里带条目 id ⇒ `_tmp/r61b/replace.md`
 * - ⑤ 12 面各只有 1 条够格 ⇒ 12 条核心并存，无一报错（含落库往返）⇒ `_tmp/r61b/twelve.md`
 * - ⑥ 反证：peg 无法映射到面 ⇒ 抛错点名（原文）⇒ `_tmp/r61b/neg.md`
 * - 另交 `_tmp/r61b/faces.md`（peg→face 来源与 12 面）
 *
 * 用法：`node app/scripts/r61b-face-elect-check.mjs`（cwd 任意；证据落 `_tmp/r61b/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r61b');
fs.mkdirSync(OUT, { recursive: true });

const storeMod = await import(dist('core/memory/creed-store.js'));
const faceMod = await import(dist('core/memory/creed-face.js'));
const topicStore = await import(dist('core/memory/topic-store.js'));
const topicAgent = await import(dist('core/memory/topic-agent.js'));
const cfgMod = await import(dist('adapters/creed-config.js'));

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
};
const thrownOf = (fn) => {
  try {
    fn();
    return null;
  } catch (caught) {
    return caught instanceof Error ? caught.message : String(caught);
  }
};
const write = (name, lines) => fs.writeFileSync(
  path.join(OUT, name),
  `${typeof lines === 'string' ? lines : Array.isArray(lines) ? lines.join('\n') : String(lines)}\n`,
  'utf8',
);

const iso = (ms) => new Date(ms).toISOString();
const DAY = 86400 * 1000;
const NOW = Date.UTC(2027, 5, 1, 0, 0, 0);
const params = cfgMod.loadCreedConfig().promote;

// ── 桩→面表（唯一来源 app/data/motifs.json）────────────────────────────────
const pegTable = topicAgent.loadTidyPegTable();
const faceTable = faceMod.buildFaceTable(pegTable.faces);
const motifsRaw = fs.readFileSync(path.join(ROOT, 'app', 'data', 'motifs.json'));
const motifsSha = createHash('sha256').update(motifsRaw).digest('hex');
check('面表：app/data/motifs.json 的 faces 造出 12 个面、36 个桩',
  faceTable.faces.length === 12 && faceTable.faceOfPeg.size === 36,
  { faces: faceTable.faces.length, pegs: faceTable.faceOfPeg.size });
check('面表：motifs.json 版本与 sha256 留档', pegTable.version === 'motifs/v3', { version: pegTable.version, sha256: motifsSha });

const pegFaces = faceTable.faces;
write('faces.md', [
  '# R61b 桩→面（12 面 × 36 桩）',
  '',
  `- 来源：\`app/data/motifs.json\`（version＝\`${pegTable.version}\`，sha256＝\`${motifsSha}\`）的 \`faces[].pegs[]\`；`,
  '  解析口＝`app/src/core/memory/topic-agent.ts:parseTidyPegTable`，映射口＝`app/src/core/memory/creed-face.ts:buildFaceTable`／`faceOfPeg`。',
  `- 面数＝${faceTable.faces.length}，桩数＝${faceTable.faceOfPeg.size}；映射不到 ⇒ \`faceOfPeg\` 抛错点名（见 \`neg.md\`）。`,
  '',
  '| 面 | 名字 | 两端 | 桩 |',
  '| --- | --- | --- | --- |',
  ...pegFaces.map((face) => `| ${face.id} | ${face.name} | ${pegTable.faceById.get(face.id).poles.join('／')} | ${face.pegIds.join('、')} |`),
  '',
]);

// ── 造信念的工具 ───────────────────────────────────────────────────────────
let seq = 0;
const creedOf = (id, peg, claim, supports, counters, since, status = counters.length > 0 ? 'challenged' : 'standing') => ({
  id, peg, claim, supports, counters, status, since,
  omen: { kind: '表态', at: since, segmentId: 'A#1' }, history: [],
});
const entryIds = (prefix, n) => Array.from({ length: n }, (_, i) => `${prefix}#1#${String(i + 1)}`);
const poolOf = (items) => ({ items, guesses: [], updatedAt: NOW });

// ── ① 某面 2 条够格：支持 5 vs 7 ⇒ 支持 7 的胜 ────────────────────────────
const c5 = creedOf('creed:F01-P1#1', 'F01-P1', '我给得出去的东西总是不够。', entryIds('E5', 5), [], NOW - 40 * DAY);
const c7 = creedOf('creed:F01-P2#1', 'F01-P2', '我做出来的东西总有人要。', entryIds('E7', 7), [], NOW - 40 * DAY);
{
  const reading = storeMod.promoteCore(poolOf([c5, c7]), params, NOW, faceTable, []);
  const face = reading.faces.find((item) => item.face === 'F01');
  check('① 面 F01 两条够格（lead 5 vs 7）⇒ 选 lead=7 的为核',
    JSON.stringify(reading.core.creedIds) === JSON.stringify(['creed:F01-P2#1'])
    && face.winners.length === 1 && face.eligible.length === 2,
    { core: reading.core.creedIds, face: face.why });
  write('elect.md', [
    '# R61b 面内选举读数（① 2 条够格比较 ② 同分取 since 早 ③ counters=1 不够格）',
    '',
    `- 参数：\`app/data/creed.json:params.promote\`（supportsLead=${params.supportsLead}、countersMax=${params.countersMax}、`
      + `holdDays=${params.holdDays}、coresPerFace=${params.coresPerFace}、daySeconds=${params.daySeconds}）；now＝${iso(NOW)}。`,
    `- 比较依据：${faceMod.FACE_ELECT_CRITERIA}。`,
    '',
    '## ① 某面 2 条够格（支持 5 vs 7，都 counters=0、都 ≥30 天）',
    '',
    `- 候选：\`creed:F01-P1#1\` supports=${c5.supports.length}／counters=0／since=${iso(c5.since)}（${String(params.holdDays + 10)} 天前）；`
      + `\`creed:F01-P2#1\` supports=${c7.supports.length}／counters=0／since=${iso(c7.since)}`,
    `- 面 F01（予与取）读数：\`${face.why}\``,
    `- 核：\`${JSON.stringify(reading.core.creedIds)}\`（supports−counters＝7 > 5 ⇒ 高者胜）`,
    `- 逐条：${face.items.map((item) => `\`${item.creedId}\` lead=${item.lead}／counters=${item.counters}／eligible=${item.eligible}`).join('；')}`,
    '',
  ]);
}

// ── ② 同分：都 6、counters 都 0 ⇒ since 早的胜 ─────────────────────────────
{
  const early = creedOf('creed:F02-P1#1', 'F02-P1', '我靠过去总要看对方要不要。', entryIds('S6a', 6), [], NOW - 40 * DAY);
  const late = creedOf('creed:F02-P2#1', 'F02-P2', '我靠近的分寸自己定不了。', entryIds('S6b', 6), [], NOW - 32 * DAY);
  const reading = storeMod.promoteCore(poolOf([early, late]), params, NOW, faceTable, []);
  const face = reading.faces.find((item) => item.face === 'F02');
  check('② 同分（都 lead=6、counters=0）⇒ since 早的那条胜',
    JSON.stringify(reading.core.creedIds) === JSON.stringify(['creed:F02-P1#1']) && face.eligible.length === 2,
    { core: reading.core.creedIds, face: face.why });
  fs.appendFileSync(path.join(OUT, 'elect.md'), [
    '## ② 同分（都 6、counters 都 0）⇒ since 早者胜',
    '',
    `- 候选：\`creed:F02-P1#1\` supports=6／counters=0／since=\`${iso(early.since)}\`；`
      + `\`creed:F02-P2#1\` supports=6／counters=0／since=\`${iso(late.since)}\``,
    `- 面 F02（亲密）读数：\`${face.why}\``,
    `- 核：\`${JSON.stringify(reading.core.creedIds)}\`（同 lead、同 counters ⇒ since 早者胜：${iso(early.since)} < ${iso(late.since)}）`,
    '',
  ].join('\n'));
}

// ── ③ counters=1 ⇒ 不够格、不参与选举 ─────────────────────────────────────
{
  const challenged = creedOf('creed:F03-P1#1', 'F03-P1', '我在这里的位置一直有人替我留。', entryIds('C8', 8), ['X1'], NOW - 40 * DAY);
  const clean = creedOf('creed:F03-P2#1', 'F03-P2', '我的人从来不会走。', entryIds('C5', 5), [], NOW - 40 * DAY);
  const reading = storeMod.promoteCore(poolOf([challenged, clean]), params, NOW, faceTable, []);
  const face = reading.faces.find((item) => item.face === 'F03');
  const challengedItem = face.items.find((item) => item.creedId === 'creed:F03-P1#1');
  check('③ counters=1 ⇒ 不够格（lead=7 也不参与）⇒ 核是另一条',
    JSON.stringify(reading.core.creedIds) === JSON.stringify(['creed:F03-P2#1'])
    && challengedItem.eligible === false && /counters/u.test(challengedItem.why)
    && face.eligible.length === 1,
    { core: reading.core.creedIds, challenged: challengedItem });
  fs.appendFileSync(path.join(OUT, 'elect.md'), [
    '## ③ counters=1 ⇒ 不够格、不参与选举',
    '',
    `- 候选：\`creed:F03-P1#1\` supports=8／counters=1／since=\`${iso(challenged.since)}\`（lead=7，本条 counters=1）；`
      + `\`creed:F03-P2#1\` supports=5／counters=0（lead=5）`,
    `- 不够格那条的读数：\`${challengedItem.why}\`；eligible=\`${String(challengedItem.eligible)}\``,
    `- 面 F03（归属）读数：\`${face.why}\``,
    `- 核：\`${JSON.stringify(reading.core.creedIds)}\`（counters=1 ⇒ 够格门槛「counters = 0」不过，lead 再高也不比）`,
    `- 该面够格名单：\`${JSON.stringify(face.eligible)}\``,
    '',
  ].join('\n'));
}

// ── ④ 换核：旧核 superseded ＋ 沿革记录（why 带条目 id）──────────────────
{
  const oldCore = creedOf('creed:F01-P1#1', 'F01-P1', '我给得出去的东西总是不够。', entryIds('E5', 5), [], NOW - 40 * DAY);
  const better = creedOf('creed:F01-P2#1', 'F01-P2', '我做出来的东西总有人要。', entryIds('E7', 7), [], NOW - 40 * DAY);
  const poolBefore = poolOf([oldCore, better]);
  const reading = storeMod.promoteCore(poolBefore, params, NOW, faceTable, ['creed:F01-P1#1']);
  const oldAfter = reading.pool.items.find((item) => item.id === 'creed:F01-P1#1');
  const succession = reading.successions[0] ?? null;
  const newSupports = better.supports.filter((id) => !oldCore.supports.includes(id));
  check('④ 换核：旧核 status=superseded 且 supersededAt／supersededBy 落在旧核上（不删）',
    oldAfter !== undefined && oldAfter.status === 'superseded'
    && oldAfter.supersededAt === NOW && oldAfter.supersededBy === 'creed:F01-P2#1'
    && reading.pool.items.length === 2,
    oldAfter);
  check('④ 换核：沿革记录九字段齐全，why 带「把它顶掉的那些支持条目 id」',
    succession !== null
    && succession.face === 'F01' && succession.oldId === 'creed:F01-P1#1' && succession.newId === 'creed:F01-P2#1'
    && succession.oldSupports === 5 && succession.oldCounters === 0
    && newSupports.every((id) => succession.why.includes(id)),
    { succession, newSupports });
  check('④ 换核：核心集换成新核、旧核已不在核心集',
    JSON.stringify(reading.core.creedIds) === JSON.stringify(['creed:F01-P2#1']),
    reading.core.creedIds);
  const disk = topicStore.toDiskShape(topicStore.setCreeds(
    topicStore.setCore({ pegs: [], unpegged: { items: [], expireAt: 0 }, tooGenericPool: { items: [] } }, [], NOW), reading.pool, NOW,
    { source: 'r61b-replace' },
  ));
  check('④ 换核：沿革记录能落盘（磁盘 creeds.successions 一条）且旧核 superseded 原样写出',
    disk.creeds.successions !== undefined && disk.creeds.successions.length === 1
    && disk.creeds.items.find((item) => item.id === 'creed:F01-P1#1').status === 'superseded',
    disk.creeds.successions);
  write('replace.md', [
    '# R61b 换核：旧核 superseded ＋ 沿革记录',
    '',
    `- 换核前核心集：\`["creed:F01-P1#1"]\`（supports=${oldCore.supports.length}、counters=0、since=${iso(oldCore.since)}）`,
    `- 同面新候选：\`creed:F01-P2#1\`（supports=${better.supports.length}、counters=0、since=${iso(better.since)}）`,
    `- 换核后核心集：\`${JSON.stringify(reading.core.creedIds)}\``,
    '',
    '## 旧核状态（不删，可查）',
    '',
    '```json',
    JSON.stringify(oldAfter, null, 2),
    '```',
    '',
    '## 沿革记录原文',
    '',
    '```json',
    JSON.stringify(succession, null, 2),
    '```',
    '',
    `- 新核独有的支持条目 id（why 里必须点名）：\`${JSON.stringify(newSupports)}\``,
    `- why 逐项核对：${newSupports.map((id) => `\`${id}\` ⇒ ${succession.why.includes(id) ? '在 why 里' : '缺'}`).join('；')}`,
    `- 落盘：\`creeds.successions\` ${String(disk.creeds.successions.length)} 条；旧核 \`status\`＝\`${disk.creeds.items.find((item) => item.id === 'creed:F01-P1#1').status}\``,
    '',
  ].join('\n'));
}

// ── ⑤ 12 面各只有 1 条够格 ⇒ 12 条核心并存 ───────────────────────────────
{
  const items = pegFaces.map((face, index) => {
    const peg = face.pegIds[0];
    return creedOf(`creed:${peg}#1`, peg, `面 ${face.id} 的那条断言（${face.name}）。`,
      entryIds(`T${String(index + 1)}`, 5 + (index % 3)), [], NOW - (35 + index) * DAY);
  });
  const reading = storeMod.promoteCore(poolOf(items), params, NOW, faceTable, []);
  check('⑤ 12 面各 1 条够格 ⇒ 12 条核心并存、无一报错',
    reading.core.creedIds.length === 12 && reading.emptyFaces.length === 0 && reading.faces.length === 12,
    { core: reading.core.creedIds.length, empty: reading.emptyFaces });

  // 落库往返：12 个桩 × 5 条条目，核心集带 12 条 creedIds
  const pegs = pegFaces.map((face, index) => {
    const peg = face.pegIds[0];
    const entries = [1, 2, 3, 4, 5].map((n) => ({
      segmentId: `A#${String(index + 1)}`, summary: `面 ${face.id} 的第 ${String(n)} 条`, sentences: [n * 2 - 1, n * 2], at: NOW - 60 * DAY, ties: 0,
    }));
    return { peg, topic: `演示桩 ${peg}`, entries };
  });
  const pool12 = poolOf(pegs.map((node, index) => creedOf(
    `creed:${node.peg}#1`, node.peg, `面 ${pegFaces[index].id} 的那条断言（${pegFaces[index].name}）。`,
    node.entries.map((entry) => topicStore.entryIdOf(node.peg, entry)), [], NOW - (35 + index) * DAY,
  )));
  const base = { pegs, unpegged: { items: [], expireAt: 0 }, tooGenericPool: { items: [] } };
  const promote12 = storeMod.promoteCore(pool12, params, NOW, faceTable, []);
  const pegIdSet = new Set(pegs.map((node) => node.peg));
  const withCreeds = topicStore.setCreeds(base, pool12, NOW, { source: 'r61b-twelve', pegIds: pegIdSet });
  const withCore = topicStore.setCore(withCreeds, promote12.core.entryIds, NOW, {
    creedIds: promote12.core.creedIds, source: 'r61b-twelve',
  });
  const disk = topicStore.toDiskShape(withCore);
  const round = topicStore.fromDiskShape(JSON.parse(JSON.stringify(disk)), pegIdSet, 'r61b-twelve');
  const storeError = thrownOf(() => topicStore.setCore(withCreeds, promote12.core.entryIds, NOW, {
    creedIds: promote12.core.creedIds, source: 'r61b-twelve',
  }));
  check('⑤ 12 条核心落库（setCore 带 12 条 creedIds）不报错，磁盘往返逐字相同',
    storeError === null
    && disk.core.creedIds.length === 12
    && JSON.stringify(round.core) === JSON.stringify(withCore.core),
    { storeError, coreIds: disk.core.creedIds.length, entries: disk.core.entryIds.length });
  write('twelve.md', [
    '# R61b 12 面各 1 条够格 ⇒ 12 条核心并存',
    '',
    `- 面数：${String(reading.faces.length)}；核数：${String(reading.core.creedIds.length)}；空着的面：\`${JSON.stringify(reading.emptyFaces)}\``,
    `- 落库往返：磁盘 \`core.creedIds\` ${String(disk.core.creedIds.length)} 条、\`core.entryIds\` ${String(disk.core.entryIds.length)} 条、`
      + `\`core.pegIds\` ${String(disk.core.pegIds.length)} 条；\`fromDiskShape\` 回读与写进去的逐字相同：\`${String(JSON.stringify(round.core) === JSON.stringify(withCore.core))}\``,
    '',
    '| # | 面 | 面名 | 桩 | creed id | claim | supports | lead | since |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...reading.faces.map((face, index) => {
      const item = face.items[0];
      return `| ${String(index + 1)} | ${face.face} | ${face.faceName} | ${item.peg} | ${item.creedId} | ${items[index].claim} | ${String(item.supports)} | ${String(item.lead)} | ${iso(item.since)} |`;
    }),
    '',
  ].join('\n'));
}

// ── ⑥ 反证：peg 无法映射到面 ⇒ 抛错点名 ─────────────────────────────────
{
  const unmapped = 'X99-P1';
  const faceError = thrownOf(() => faceMod.faceOfPeg(unmapped, faceTable));
  const promoteError = thrownOf(() => storeMod.promoteCore(
    poolOf([creedOf('creed:X99-P1#1', unmapped, '映射不到面的那条断言总该抛。', entryIds('Z5', 5), [], NOW - 40 * DAY)]),
    params, NOW, faceTable, [],
  ));
  check('⑥ 反证：faceOfPeg 抛错并点名那个桩',
    faceError !== null && faceError.includes(unmapped) && /映射不到面/u.test(faceError), faceError);
  check('⑥ 反证：选举路径上同样抛错点名（不是静默归 default）',
    promoteError !== null && promoteError.includes(unmapped), promoteError);
  check('⑥ 反证：motifs.json 里没有这个桩（反证前提成立）',
    !faceTable.faceOfPeg.has(unmapped), unmapped);
  write('neg.md', [
    '# R61b 反证：peg 无法映射到面 ⇒ 抛错点名',
    '',
    `- 反证用的桩：\`${unmapped}\`（\`app/data/motifs.json\` 的 36 个桩里没有它）`,
    '- 负控制 A（映射口 `creed-face.ts:faceOfPeg`）：',
    '',
    '```text',
    faceError,
    '```',
    '',
    '- 负控制 B（选举路径 `promoteCore` → `electCoresByFace` → `candidateOf`）：',
    '',
    '```text',
    promoteError,
    '```',
    '',
    '- 结论：映射不到就抛并点名，**没有**归 default／猜一个面；正常桩（F01-P1）能映射：',
    `  \`faceOfPeg('F01-P1')\` ⇒ \`${faceMod.faceOfPeg('F01-P1', faceTable)}\``,
    '',
  ].join('\n'));
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
