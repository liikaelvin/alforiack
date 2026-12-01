#!/usr/bin/env node
/**
 * app/scripts/h314-association-check.mjs —— **H314 关联级 ＋ 核心集自检**（A1–A7；负控制 A8）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - A1 数据件 `app/data/forget-ddl.json:association` 与代码快照 `association-rank.ts:ASSOCIATION_ROWS`
 *      逐项相等（rule／四行 rank-basis-ttlTier-label）；`tunable:true`、四行 ttlTier 都在 ladder 里；
 * - A2 `associationOf` 四态：同桩 0／同面 1／异面 2／无桩 ∞；空核心集 ⇒ 带桩一律 2、不成条仍 ∞；
 *      桩不在桩表／核心线桩不在桩表 ⇒ 抛（不猜面）；
 * - A3 `forgetDdlOfEntry` 四档：0 ⇒ 30 天／1 ⇒ 5 天／2 ⇒ 1 个时段／∞ ⇒ 1 小时；
 *      泛化压过关联级：ties=1 ⇒ 1 个时段、ties≥2 ⇒ 1 小时；∞ 记 generalization=3（太泛）；
 * - A4 **H302 的 37 条读数**（`_tmp/h302/pegs.jsonl`；28 条 ties=0、7 条 ties=1、2 条不成条）
 *      ＋ 假设 1 条核心记忆（H302 里 seq=1 那条，桩 F08-P3）⇒ 逐条 rank／DDL ⇒ `_tmp/h314/rank.md`；
 *      四档各 ≥1 条、合计 37；
 * - A5 `setCore` 四条校验 ⇒ `_tmp/h314/core.md`：正常 3 条（派生 pegIds）／空集／〔R61b〕entryIds 不设条数上限＋creedIds 超 12 槽抛／含不存在 entry 抛
 *      ＋ 重复 id 抛、非字符串抛；
 * - A6 **v1 → v3 迁移**：读 `_tmp/h311/store-v1-legacy.json` ⇒ 自动补空 core ⇒ 写回 v3 ⇒ 往返 byteEqual
 *      ⇒ `_tmp/h314/migrate.md`；另跑 v2 → v3 与两条负控制（v3 缺 core 抛／pegIds 与派生值不一致抛）；
 * - A7 `topic-store.ts` 仍零 I/O（无 node:fs／读盘／写盘／时钟调用）。
 * - A8 负控制（证明本件能红）：① 假映射（同面 ↔ 异面对调）⇒ 与真实现结论相反；
 *      ② 数据件被改一行（30 天 ⇒ 5 天）⇒ A1 的比对必须发现；③ ∞ 走 tooGeneric 与走 'none' ttl 同值（口径有据）。
 *
 * 用法：`node app/scripts/h314-association-check.mjs`（cwd 任意；证据落 `_tmp/h314/`）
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
const OUT = path.join(ROOT, '_tmp', 'h314');
fs.mkdirSync(OUT, { recursive: true });

const assoc = await import(dist('core/memory/association-rank.js'));
const store = await import(dist('core/memory/topic-store.js'));
const forget = await import(dist('core/memory/forget-ddl.js'));
const agent = await import(dist('core/memory/topic-agent.js'));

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
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const thrownOf = (fn) => {
  try {
    fn();
    return null;
  } catch (caught) {
    return caught instanceof Error ? caught.message : String(caught);
  }
};

const HOUR = 3600000;
const table = agent.loadTidyPegTable();
const ddlTable = forget.loadForgetDdlTable();
const pegIds = new Set(table.pegs.map((peg) => peg.id));

// ── A1 数据件 ↔ 代码快照 ────────────────────────────────────────────────────
let associationData = null;
{
  const raw = readJson('app/data/forget-ddl.json');
  associationData = raw.association;
  check('A1 数据件有 association 节（rule/basis/tunable/四行）',
    raw.association !== undefined && typeof raw.association === 'object',
    raw.association === undefined ? '缺 association' : Object.keys(raw.association));
  const data = raw.association;
  check('A1 rule＝face-distance 且 tunable:true', data.rule === assoc.ASSOCIATION_RULE && data.tunable === true,
    { rule: data.rule, tunable: data.tunable, code: assoc.ASSOCIATION_RULE });
  check('A1 依据一句在数据件里（面＝处境类别）', typeof data.basis === 'string' && data.basis.includes('处境类别'),
    data.basis);
  const rows = Array.isArray(data.rows) ? data.rows : [];
  check('A1 四行映射（rank/basis/ttlTier）与代码快照逐项相等',
    rows.length === assoc.ASSOCIATION_ROWS.length && assoc.ASSOCIATION_ROWS.every((codeRow, index) => {
      const dataRow = rows[index];
      return dataRow !== undefined && dataRow.rank === codeRow.rank && dataRow.basis === codeRow.basis
        && dataRow.ttlTier === codeRow.ttlTier && dataRow.label === codeRow.label;
    }),
    { data: rows.map((row) => `${String(row.rank)}/${row.basis}/${row.ttlTier}`), code: assoc.ASSOCIATION_ROWS.map((row) => `${String(row.rank)}/${row.basis}/${row.ttlTier}`) });
  const ladderIds = raw.ladder.map((tier) => tier.id);
  check('A1 四行的 ttlTier 都引用 ladder 里已有的档位', rows.every((row) => ladderIds.includes(row.ttlTier)), ladderIds);
  check('A1 四行 ttlTier 就是 30 天／5 天／1 个时段／1 小时',
    JSON.stringify(rows.map((row) => row.ttlTier)) === JSON.stringify(['thirty-days', 'five-days', 'one-daypart', 'one-hour']),
    rows.map((row) => row.ttlTier));
  check('A1 每行都写了依据（basisText 非空）', rows.every((row) => typeof row.basisText === 'string' && row.basisText.length > 0));
  check('A1 coreSet 上限与代码同值（〔R61b〕＝按面 12 槽）且写明「超了报错，不静默截断」',
    data.coreSet?.maxEntries === store.TOPIC_STORE_CORE_MAX && String(data.coreSet?.maxEntriesRule ?? '').includes('不静默截断'),
    data.coreSet);
}

// ── A2 associationOf 四态 + 抛 ──────────────────────────────────────────────
const coreOfPeg = (peg) => ({ pegIds: Object.freeze([peg]) });
{
  const core = coreOfPeg('F08-P3');
  const same = assoc.associationOf({ peg: 'F08-P3', core }, table);
  check('A2 同桩 ⇒ rank 0／basis 同桩／face F08', same.rank === 0 && same.basis === '同桩' && same.faceId === 'F08', same);
  const sameFace = assoc.associationOf({ peg: 'F08-P2', core }, table);
  check('A2 同面异桩 ⇒ rank 1／basis 同面', sameFace.rank === 1 && sameFace.basis === '同面' && sameFace.faceId === 'F08', sameFace);
  const otherFace = assoc.associationOf({ peg: 'F01-P1', core }, table);
  check('A2 异面 ⇒ rank 2／basis 异面', otherFace.rank === 2 && otherFace.basis === '异面' && otherFace.faceId === 'F01', otherFace);
  for (const empty of ['', undefined, null]) {
    const none = assoc.associationOf({ peg: empty, core }, table);
    check(`A2 无桩（peg=${JSON.stringify(empty)}）⇒ rank infinity／basis 无桩／faceId null`,
      none.rank === 'infinity' && none.basis === '无桩' && none.faceId === null, none);
  }
  const noCore = assoc.associationOf({ peg: 'F08-P3', core: { pegIds: [] } }, table);
  check('A2 空核心集 ⇒ 带桩条目判 2（异面，空集上恒真）；不成条仍 ∞',
    noCore.rank === 2 && noCore.basis === '异面'
    && assoc.associationOf({ peg: '', core: { pegIds: [] } }, table).rank === 'infinity', noCore);

  const unknownPeg = thrownOf(() => assoc.associationOf({ peg: 'F99-P9', core }, table));
  check('A2 桩不在桩表 ⇒ 抛（不猜面）', unknownPeg !== null && /不在桩表/u.test(unknownPeg), unknownPeg);
  const unknownCore = thrownOf(() => assoc.associationOf({ peg: 'F01-P1', core: coreOfPeg('F99-P9') }, table));
  check('A2 核心线桩不在桩表 ⇒ 抛', unknownCore !== null && /F99-P9/u.test(unknownCore), unknownCore);
  const badCore = thrownOf(() => assoc.associationOf({ peg: 'F01-P1', core: {} }, table));
  check('A2 core 缺 pegIds ⇒ 抛', badCore !== null && /pegIds/u.test(badCore), badCore);
}

// ── A3 forgetDdlOfEntry 四档 + 泛化压过关联级 ───────────────────────────────
const entryDdl = (peg, ties, corePeg = 'F08-P3') => assoc.forgetDdlOfEntry({ peg, ties, core: coreOfPeg(corePeg) }, table, ddlTable);
{
  const rows = [
    ['同桩 0 ＋ 具体 ⇒ 30 天', 'F08-P3', 0, 30 * 24 * HOUR, 'thirty-days', 0],
    ['同面 1 ＋ 具体 ⇒ 5 天', 'F08-P2', 0, 5 * 24 * HOUR, 'five-days', 0],
    ['异面 2 ＋ 具体 ⇒ 1 个时段', 'F01-P1', 0, 4 * HOUR, 'one-daypart', 0],
    ['无桩 ∞ ＋ 具体 ⇒ 1 小时', '', 0, HOUR, 'one-hour', 3],
    ['同桩 0 ＋ 泛化+1 ⇒ 1 个时段（压过关联级）', 'F08-P3', 1, 4 * HOUR, 'one-daypart', 1],
    ['同桩 0 ＋ 泛化+2 ⇒ 1 小时', 'F08-P3', 2, HOUR, 'one-hour', 2],
    ['异面 2 ＋ 泛化+1 ⇒ 1 个时段', 'F01-P1', 1, 4 * HOUR, 'one-daypart', 1],
  ];
  for (const [label, peg, ties, ttl, tierId, generalization] of rows) {
    const reading = entryDdl(peg, ties);
    check(`A3 ${label}`, reading.ddl.ttlMs === ttl && reading.ddl.tierId === tierId && reading.generalization === generalization,
      { ttlMs: reading.ddl.ttlMs, tierId: reading.ddl.tierId, generalization: reading.generalization, rank: reading.rank });
  }
  const rankInf = entryDdl('', 0);
  check('A3 ∞ 的 rank／basis 随读数一起返回（rank=infinity／basis=无桩）',
    rankInf.rank === 'infinity' && rankInf.basis === '无桩', rankInf);
  check('A3 四档 ttl 与 ladder 同值（30 天／5 天／1 个时段／1 小时）',
    JSON.stringify([entryDdl('F08-P3', 0).ddl.ttlMs, entryDdl('F08-P2', 0).ddl.ttlMs, entryDdl('F01-P1', 0).ddl.ttlMs, entryDdl('', 0).ddl.ttlMs])
    === JSON.stringify([30 * 24 * HOUR, 5 * 24 * HOUR, 4 * HOUR, HOUR]));
}

// ── A4 H302 的 37 条 ⇒ rank 与 DDL 分布（_tmp/h314/rank.md）────────────────
let h302Store = null;
let h302Rows = [];
let coreEntries = [];
let rankCounts = null;
{
  const rows = fs.readFileSync('_tmp/h302/pegs.jsonl', 'utf8')
    .split('\n').filter((line) => line.trim() !== '').map((line) => JSON.parse(line));
  h302Rows = rows;
  check('A4 H302 读数 37 行（落桩 35／不成条 2；ties=0 28／ties=1 7）',
    rows.length === 37 && rows.filter((row) => row.pegged === true).length === 35
    && rows.filter((row) => row.unpegged === true).length === 2
    && rows.filter((row) => row.pegged === true && row.ties === 0).length === 28
    && rows.filter((row) => row.pegged === true && row.ties === 1).length === 7,
    { rows: rows.length });

  // 只用 H302 的读数建库（桩表给 topic；不新抽取、不编造条目）
  const byPeg = new Map();
  const unpegged = [];
  let expireAt = 0;
  for (const row of rows) {
    if (row.pegged === true) {
      const list = byPeg.get(row.peg) ?? [];
      list.push(Object.freeze({
        segmentId: row.eventId, summary: row.summary, sentences: Object.freeze([...row.sentences]),
        at: row.at, ties: row.ties,
      }));
      byPeg.set(row.peg, list);
    } else {
      unpegged.push(Object.freeze({
        segmentId: row.eventId, summary: row.summary, sentences: Object.freeze([...row.sentences]), at: row.at,
      }));
      expireAt = Math.max(expireAt, row.at + HOUR);
    }
  }
  const pegs = [...byPeg.entries()].map(([peg, entries]) => Object.freeze({
    peg,
    topic: table.byId.get(peg)?.topic ?? '',
    entries: Object.freeze(entries),
  }));
  h302Store = Object.freeze({
    pegs: Object.freeze(pegs),
    unpegged: Object.freeze({ items: Object.freeze(unpegged), expireAt }),
    tooGenericPool: Object.freeze({ items: Object.freeze([]) }),
  });
  const entryCount = pegs.reduce((sum, node) => sum + node.entries.length, 0);
  check('A4 库由 H302 读数构成（35 条进桩、2 条进未成条池，无编造）',
    entryCount === 35 && unpegged.length === 2, { entryCount, unpegged: unpegged.length });

  // 假设 1 条核心记忆：H302 seq=1（B#1 里「我记着他十一点前回的约定」那条，桩 F08-P3）
  const coreRow = rows.find((row) => row.seq === 1);
  const coreEntryId = store.entryIdOf(coreRow.peg, { segmentId: coreRow.eventId, sentences: coreRow.sentences });
  h302Store = store.setCore(h302Store, [coreEntryId], 1782487560000);
  coreEntries = [{ seq: coreRow.seq, peg: coreRow.peg, face: coreRow.face, entryId: coreEntryId, summary: coreRow.summary }];
  check('A4 核心集设成 1 条（H302 seq=1 ⇒ F08-P3），pegIds 由 entryIds 派生',
    h302Store.core.entryIds.length === 1 && h302Store.core.pegIds.length === 1
    && h302Store.core.pegIds[0] === 'F08-P3' && h302Store.core.entryIds[0] === coreEntryId,
    h302Store.core);

  const readings = [];
  for (const row of rows) {
    const reading = assoc.forgetDdlOfEntry({ peg: row.pegged === true ? row.peg : '', ties: row.ties, core: h302Store.core }, table, ddlTable);
    readings.push({ row, reading });
  }
  const tierCount = { '30 天': 0, '5 天': 0, '1 个时段': 0, '1 小时': 0 };
  for (const { reading } of readings) tierCount[reading.ddl.label] += 1;
  rankCounts = tierCount;
  check('A4 逐条都算得出 DDL（37 条，无异常）', readings.length === 37 && readings.every(({ reading }) => reading.ddl.ttlMs > 0));
  check('A4 四档都非空（30 天／5 天／1 个时段／1 小时）',
    Object.values(tierCount).every((count) => count > 0), tierCount);
  check('A4 合计 37 条', Object.values(tierCount).reduce((sum, value) => sum + value, 0) === 37, tierCount);
  check('A4 分布：30 天 5／5 天 1／1 个时段 29／1 小时 2',
    tierCount['30 天'] === 5 && tierCount['5 天'] === 1 && tierCount['1 个时段'] === 29 && tierCount['1 小时'] === 2, tierCount);
  const rankDist = {};
  for (const { reading } of readings) rankDist[String(reading.rank)] = (rankDist[String(reading.rank)] ?? 0) + 1;
  check('A4 rank 分布：0→5（核心线）／1→2（同面）／2→28（异面）／∞→2（不成条）',
    rankDist['0'] === 5 && rankDist['1'] === 2 && rankDist['2'] === 28 && rankDist.infinity === 2, rankDist);

  // rank.md：每条：peg／与核心的关系／rank／ties／最终 DDL
  const lines = [
    '# H314 关联级读数：H302 的 37 条 × 假设 1 条核心记忆',
    '',
    '生成：`node app/scripts/h314-association-check.mjs`（本文件由自检写出，读数即当次实跑）',
    '',
    '## 0. 输入',
    '',
    '- 条目：`_tmp/h302/pegs.jsonl` 的 37 条整理读数（28 条 ties=0、7 条 ties=1、2 条不成条）——只用存量读数，不新抽取。',
    '- 桩表：`app/data/motifs.json`（12 面 × 36 桩）。',
    `- 假设的核心记忆：**1 条**，H302 seq=${String(coreEntries[0].seq)}（桩 \`${coreEntries[0].peg}\`／面 ${coreEntries[0].face}），`
      + `entryId=\`${coreEntries[0].entryId}\`，摘要「${coreEntries[0].summary}」。`,
    `- 核心线集合（派生）：${h302Store.core.pegIds.map((peg) => `\`${peg}\``).join('、')}（核心线 ＝ 含核心记忆条目的桩）。`,
    `- 条目身份键＝\`entryIdOf(peg, entry)\`＝\`segmentId#句序号\`（库里的 entry 没有 id 字段）。`,
    '',
    '## 1. 逐条读数（37 条）',
    '',
    '| # | 段 | 桩 | 与核心的关系 | rank | ties | 泛化 | 最终 DDL | 摘要 |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  for (const { row, reading } of readings) {
    const relation = row.pegged === true
      ? `${reading.basis}（face ${row.face}；核心线 face ${coreEntries[0].face}）`
      : '无桩（不成条）';
    lines.push(`| ${String(row.seq)} | \`${row.eventId}\` | ${row.pegged === true ? `\`${row.peg}\`` : '—'} | ${relation} | ${String(reading.rank)} | ${String(row.ties)} | ${String(reading.generalization)} | **${reading.ddl.label}**（${String(reading.ddl.ttlMs)}ms／${reading.ddl.tierId}） | ${row.summary} |`);
  }
  lines.push(
    '',
    '## 2. 汇总（四档各落几条；合计 37）',
    '',
    '| 档 | 条数 | 落进这一档的规则 |',
    '|---|---|---|',
    `| 30 天 | **${String(tierCount['30 天'])}** | rank 0（该条目的桩就是核心线）＋ ties=0 |`,
    `| 5 天 | **${String(tierCount['5 天'])}** | rank 1（同面异桩）＋ ties=0 |`,
    `| 1 个时段 | **${String(tierCount['1 个时段'])}** | rank 2（异面）＋ ties=0，或 ties=1（泛化压过关联级） |`,
    `| 1 小时 | **${String(tierCount['1 小时'])}** | rank ∞（不成条／无桩 ⇒ 太泛）＋ 最短档 |`,
    `| 合计 | **${String(Object.values(tierCount).reduce((sum, value) => sum + value, 0))}** | 37 条一条不漏 |`,
    '',
    '## 3. 读法（三条）',
    '',
    `- 核心线（\`F08-P3\`）上 5 条全是 ties=0 ⇒ 30 天 **${String(tierCount['30 天'])}** 条（含核心那条本身：核心也要续命，30 天没被用到一样退）。`,
    `- 同面异桩 2 条（\`F08-P2\`）：1 条 ties=0 ⇒ 5 天、1 条 ties=1 ⇒ 1 个时段（泛化压过关联级，见 forget-ddl.json 的 generic-1 行）。`,
    '- 不住在任何面上的 2 条（不成条）⇒ rank ∞ ⇒ 太泛 ⇒ 1 小时，与 H312 的「接不上就是太泛」同一条尺子。',
    '',
    '## 4. 结论（一句话）',
    '',
    `「距核心几跳」现在可算：37 条一条不漏，四档各落 ${Object.values(tierCount).map((count) => String(count)).join('／')} 条（30 天／5 天／1 个时段／1 小时），没有落空的档。`,
    '',
  );
  fs.writeFileSync(path.join(OUT, 'rank.md'), lines.join('\n'), 'utf8');
  fs.writeFileSync(path.join(OUT, 'rank.json'), `${JSON.stringify({
    what: 'H314：H302 的 37 条 × 假设 1 条核心记忆 ⇒ 每条 rank／ties／DDL',
    source: '_tmp/h302/pegs.jsonl',
    core: h302Store.core,
    rows: readings.map(({ row, reading }) => ({
      seq: row.seq, segmentId: row.eventId, peg: row.pegged === true ? row.peg : null,
      rank: reading.rank, basis: reading.basis, ties: row.ties, generalization: reading.generalization,
      tierId: reading.ddl.tierId, label: reading.ddl.label, ttlMs: reading.ddl.ttlMs,
    })),
    tierCount,
  }, null, 2)}\n`, 'utf8');
}

// ── A5 setCore 四条校验（_tmp/h314/core.md）────────────────────────────────
const coreLines = [];
{
  const entryIdsOf = (node) => node.entries.map((entry) => store.entryIdOf(node.peg, entry));
  const nodeF01 = h302Store.pegs.find((node) => node.peg === 'F01-P4');
  const nodeF07 = h302Store.pegs.find((node) => node.peg === 'F01-P3');
  const nodeF10 = h302Store.pegs.find((node) => node.peg === 'F02-P1');
  const threeIds = [entryIdsOf(nodeF01)[0], entryIdsOf(nodeF07)[0], entryIdsOf(nodeF10)[0]];
  const now = 1782487560000;
  const three = store.setCore(h302Store, threeIds, now);
  check('A5 正常 3 条：entryIds 原样、pegIds 派生 3 个、updatedAt＝入参 now',
    three.core.entryIds.length === 3 && three.core.pegIds.length === 3
    && JSON.stringify(three.core.pegIds) === JSON.stringify(['F01-P4', 'F01-P3', 'F02-P1'])
    && three.core.updatedAt === now,
    three.core);
  check('A5 正常 3 条：条目仍在原桩上（入参库没被改：h302Store.core 仍是 1 条）',
    h302Store.core.entryIds.length === 1 && h302Store.core.pegIds[0] === 'F08-P3', h302Store.core);
  const samePegTwo = store.setCore(h302Store, [entryIdsOf(nodeF01)[0], entryIdsOf(nodeF01)[2]], now);
  check('A5 pegIds 派生去重：同一桩两条 ⇒ pegIds 只有 1 个',
    samePegTwo.core.entryIds.length === 2 && samePegTwo.core.pegIds.length === 1, samePegTwo.core);

  const empty = store.setCore(h302Store, [], now);
  check('A5 空集：entryIds／pegIds 皆空、updatedAt 仍写 now',
    empty.core.entryIds.length === 0 && empty.core.pegIds.length === 0 && empty.core.updatedAt === now, empty.core);

  // 〔R61b〕容量口径改「按面 12 槽」：entryIds 是核心信念支撑条目的派生读数，不再设「>5 报错」。
  // 旧断言（超 5 条抛）随 `coreMax=5` 一起被所有者裁定取消；这里改成「6 条照收、且 creedIds 超 12 槽才抛」。
  const sixIds = h302Store.pegs.flatMap((node) => entryIdsOf(node).slice(0, 1)).slice(0, 6);
  const sixOk = store.setCore(h302Store, sixIds, now);
  const tooMany = thrownOf(() => store.setCore(h302Store, sixIds, now));
  check('A5〔R61b〕entryIds 6 条不再报错（不设条数上限，容量口径＝按面 12 槽）',
    tooMany === null && sixOk.core.entryIds.length === 6, tooMany ?? sixOk.core.entryIds);
  const thirteenCreedIds = Array.from({ length: 13 }, (_, index) => `creed:F01-P${String(index + 1)}#1`);
  const creedCapMsg = thrownOf(() => store.setCore(h302Store, [], now, { creedIds: thirteenCreedIds, source: 'h314-cap' }));
  check('A5〔R61b〕creedIds 13 条 > 12 槽 ⇒ 抛（不静默截断）',
    creedCapMsg !== null && /超上限/u.test(creedCapMsg), creedCapMsg);

  const missing = thrownOf(() => store.setCore(h302Store, ['Z#9#1,2'], now));
  check('A5 含不存在的 entry ⇒ 抛并点名那个 id', missing !== null && /Z#9#1,2/u.test(missing) && /不在库的桩 entries/u.test(missing), missing);

  const duplicated = thrownOf(() => store.setCore(h302Store, [threeIds[0], threeIds[0]], now));
  check('A5 entryId 重复 ⇒ 抛', duplicated !== null && /重复/u.test(duplicated), duplicated);

  const badType = thrownOf(() => store.setCore(h302Store, [threeIds[0], 7], now));
  check('A5 entryIds 里有非字符串 ⇒ 抛', badType !== null && /非空串/u.test(badType), badType);

  const badNow = thrownOf(() => store.setCore(h302Store, [threeIds[0]], Number.NaN));
  check('A5 now 非有限数 ⇒ 抛（本件不读时钟）', badNow !== null && /now/u.test(badNow), badNow);

  fs.writeFileSync(path.join(OUT, 'core.md'), [
    '# H314 setCore 四条校验实测',
    '',
    '生成：`node app/scripts/h314-association-check.mjs`（读数即当次实跑）；被测＝`core/memory/topic-store.ts:setCore`（纯函数）。',
    '',
    `库：H302 的 35 条进桩（\`_tmp/h302/pegs.jsonl\`），桩表 \`app/data/motifs.json\`；条目身份键＝\`entryIdOf\`＝\`segmentId#句序号\`。`,
    '',
    '## 1. 正常 3 条',
    '',
    `- 入参 entryIds：${threeIds.map((id) => `\`${id}\``).join('、')}；now=\`${String(now)}\``,
    '```json',
    JSON.stringify(three.core, null, 2),
    '```',
    `- 派生的 pegIds：${JSON.stringify(three.core.pegIds)}（由 entryIds 派生，调用方不给）`,
    `- 入参库没被改：原库 core 仍是 ${JSON.stringify(h302Store.core.pegIds)}（1 条）`,
    '',
    '## 2. 空集',
    '',
    '```json',
    JSON.stringify(empty.core, null, 2),
    '```',
    '- 空集＝没有核心条目（不是缺字段）；带桩条目按规则判 rank 2（见 rank.md 的 emptyCore 说明）。',
    '',
    '## 3.〔R61b〕容量口径：entryIds 不设条数上限／creedIds 按面 12 槽',
    '',
    `- 入参 6 条（` + sixIds.map((id) => `\`${id}\``).join('、') + `）：\`setCore\` 照收 ⇒ entryIds ${String(sixOk.core.entryIds.length)} 条`,
    `- 旧「超 5 条报错」已随 \`coreMax=5\` 取消（所有者裁定「每个面一条，面内选举」）；现在超槽只在 creedIds > 12 时报：`,
    '```text',
    creedCapMsg ?? '（没抛——不合格）',
    '```',
    '',
    '## 4. 含不存在的 entry ⇒ 报错',
    '',
    '- 入参：`["Z#9#1,2"]`（库里没有这个身份键）',
    '```text',
    missing ?? '（没抛——不合格）',
    '```',
    '',
    '## 5. 另两条（同一把尺子）',
    '',
    `- 重复 id（${two(threeIds[0])} 两次）：`,
    '```text',
    duplicated ?? '（没抛——不合格）',
    '```',
    `- 非字符串（\`${String(threeIds[0])}\` ＋ \`7\`）：`,
    '```text',
    badType ?? '（没抛——不合格）',
    '```',
    `- now=NaN：`,
    '```text',
    badNow ?? '（没抛——不合格）',
    '```',
    '',
    '## 6. 同一桩两条 ⇒ pegIds 去重',
    '',
    '```json',
    JSON.stringify(samePegTwo.core, null, 2),
    '```',
    '',
  ].join('\n'), 'utf8');
}

function two(id) {
  return `\`${String(id)}\``;
}

// ── A6 迁移：v1 → v3（自动补空 core，往返 byteEqual）；v2 → v3；两条负控制 ──
{
  const bytesEqual = (left, right) => {
    const a = Buffer.from(left, 'utf8');
    const b = Buffer.from(right, 'utf8');
    const length = Math.max(a.length, b.length);
    let diff = 0;
    for (let i = 0; i < length; i += 1) if (a[i] !== b[i]) diff += 1;
    return { equal: diff === 0 && a.length === b.length, diff, leftLen: a.length, rightLen: b.length };
  };

  const legacyFile = '_tmp/h311/store-v1-legacy.json';
  const legacyRaw = readJson(legacyFile);
  check('A6 迁移样本是 H311 的 v1 库文件（version=topic-store/v1、带 pendingPool）',
    legacyRaw.version === 'topic-store/v1' && legacyRaw.pendingPool !== undefined, legacyRaw.version);

  const migrated = store.fromDiskShape(legacyRaw, pegIds, legacyFile);
  const v1Entries = legacyRaw.pegs.reduce((sum, node) => sum + node.entries.length, 0);
  const migratedEntries = migrated.pegs.reduce((sum, node) => sum + node.entries.length, 0);
  check('A6 v1 读入不抛；桩／entries 数不变（4 桩／5 entries）',
    migrated.pegs.length === legacyRaw.pegs.length && migratedEntries === v1Entries
    && migratedEntries === 5, { pegs: migrated.pegs.length, entries: migratedEntries });
  check('A6 v1 读入自动补空 core（entryIds／pegIds 空、updatedAt=0）',
    migrated.core.entryIds.length === 0 && migrated.core.pegIds.length === 0 && migrated.core.updatedAt === 0,
    migrated.core);
  check('A6 v1 的 pendingPool 仍按 H312 迁进 tooGenericPool（1 条，不丢）',
    migrated.tooGenericPool.items.length === 1 && migrated.unpegged.items.length === 2,
    { tooGeneric: migrated.tooGenericPool.items.length, unpegged: migrated.unpegged.items.length });

  const disk1 = store.toDiskShape(migrated);
  const firstWrite = `${JSON.stringify(disk1, null, 2)}\n`;
  const migratedFile = path.join(OUT, 'store-v1-to-v3.json');
  fs.writeFileSync(migratedFile, firstWrite, 'utf8');
  // 〔H330〕形状升 v6（追加原始记录 rawRecords）：本条判据跟着版本走，实质仍是「带 core＋creeds」。
  check('A6 写回 v6（version=topic-store/v6、顶层键 8 个、带 core＋creeds＋rawRecords）',
    disk1.version === 'topic-store/v6' && JSON.stringify(Object.keys(disk1)) === JSON.stringify(['kind', 'version', 'pegs', 'unpegged', 'tooGenericPool', 'core', 'creeds', 'rawRecords'])
    && disk1.core !== undefined, { version: disk1.version, keys: Object.keys(disk1) });

  const reread = store.fromDiskShape(JSON.parse(fs.readFileSync(migratedFile, 'utf8')), pegIds, migratedFile);
  const secondWrite = `${JSON.stringify(store.toDiskShape(reread), null, 2)}\n`;
  const diff = bytesEqual(firstWrite, secondWrite);
  check('A6 往返字节相等（v1 读入 ⇒ 写 v3 ⇒ 再读 ⇒ 再写：diff=0）', diff.equal && diff.diff === 0, diff);

  // v2 → v3（v2 是当前生产形状：带 tooGenericPool、无 core）
  const v2Raw = JSON.parse(JSON.stringify(disk1));
  v2Raw.version = 'topic-store/v2';
  delete v2Raw.core;
  const fromV2 = store.fromDiskShape(v2Raw, pegIds, 'v2-sample');
  check('A6 v2 读入同样自动补空 core，且写回与 v3 样本逐字节相同',
    fromV2.core.entryIds.length === 0
    && bytesEqual(`${JSON.stringify(store.toDiskShape(fromV2), null, 2)}\n`, firstWrite).equal, fromV2.core);

  // 非空核心集也过一遍读写（v1 文件里没有 core，这里给迁移后的库设 1 条核心再往返）
  const withCore = store.setCore(migrated, [store.entryIdOf(migrated.pegs[0].peg, migrated.pegs[0].entries[0])], 1790000000000);
  const coreWrite = `${JSON.stringify(store.toDiskShape(withCore), null, 2)}\n`;
  const coreBack = store.fromDiskShape(JSON.parse(coreWrite), pegIds, 'h314-core-roundtrip');
  const coreDiff = bytesEqual(coreWrite, `${JSON.stringify(store.toDiskShape(coreBack), null, 2)}\n`);
  check('A6 非空核心集也往返 byteEqual（设 1 条核心 ⇒ 写 v3 ⇒ 再读：diff=0、pegIds 派生一致）',
    coreDiff.equal && coreDiff.diff === 0 && JSON.stringify(coreBack.core) === JSON.stringify(withCore.core)
    && coreBack.core.pegIds[0] === withCore.pegs[0].peg, { diff: coreDiff, core: coreBack.core });

  // 负控制①：v3 缺 core ⇒ 抛
  const missingCore = thrownOf(() => { const copy = JSON.parse(JSON.stringify(disk1)); delete copy.core; store.fromDiskShape(copy, pegIds, 'v3-no-core'); });
  check('A6 负控制①：v3 缺 core ⇒ 抛（不静默补空）', missingCore !== null && /core/u.test(missingCore), missingCore);
  // 负控制②：v3 的 pegIds 与 entryIds 派生值不一致 ⇒ 抛
  const tamperedCore = (() => {
    const base = JSON.parse(JSON.stringify(disk1));
    base.core = {
      creedIds: [], entryIds: [store.entryIdOf(migrated.pegs[0].peg, migrated.pegs[0].entries[0])],
      pegIds: [migrated.pegs[1].peg], updatedAt: 1,
    };
    return base;
  })();
  const tampered = thrownOf(() => store.fromDiskShape(tamperedCore, pegIds, 'v3-tampered'));
  check('A6 负控制②：core.pegIds 与 entryIds 派生值不一致 ⇒ 抛（不存两份真相）',
    tampered !== null && /派生值不一致/u.test(tampered), tampered);

  fs.writeFileSync(path.join(OUT, 'migrate.md'), [
    '# H314 迁移：topic-store v1（H311 库文件）⇒ 自动补空 core ⇒ 写回 v3 ⇒ 往返 byteEqual',
    '',
    '生成：`node app/scripts/h314-association-check.mjs`（读数即当次实跑）；被测＝`core/memory/topic-store.ts:fromDiskShape／toDiskShape`（纯函数，I/O 在适配层）。',
    '',
    `- 输入：\`${legacyFile}\`（H311 留下的 v1 库文件，带 \`pendingPool\`）`,
    `- 输出：\`_tmp/h314/store-v1-to-v3.json\`（v3 形状）`,
    '',
    '## 1. 读入（v1 ⇒ 库）',
    '',
    '| 读数 | 值 |',
    '|---|---|',
    `| 版本 | \`${String(legacyRaw.version)}\` → 当前写入版本 \`${String(store.TOPIC_STORE_VERSION)}\` |`,
    `| 桩数 | ${String(legacyRaw.pegs.length)} → **${String(migrated.pegs.length)}** |`,
    `| entries 数 | ${String(v1Entries)} → **${String(migratedEntries)}** |`,
    `| 未成条池 | ${String(legacyRaw.unpegged.items.length)} → **${String(migrated.unpegged.items.length)}** |`,
    `| 待定池 → 太泛池（H312 口径） | ${String(legacyRaw.pendingPool.items.length)} → **${String(migrated.tooGenericPool.items.length)}** |`,
    `| 核心集（v1 文件没有） | — → **${JSON.stringify(migrated.core)}**（自动补空集） |`,
    '',
    '## 2. 写回 v3',
    '',
    '```json',
    JSON.stringify(disk1.core, null, 2),
    '```',
    '',
    `- 顶层键：${Object.keys(disk1).map((key) => `\`${key}\``).join('、')}（6 个，追加 \`core\`）`,
    `- 写盘字节数：${String(Buffer.from(firstWrite, 'utf8').length)}`,
    '',
    '## 3. 往返比对',
    '',
    '| 读数 | 值 |',
    '|---|---|',
    `| 第一次写出的字节数 | ${String(diff.leftLen)} |`,
    `| 再读再写的字节数 | ${String(diff.rightLen)} |`,
    `| 差异字节数 | **${String(diff.diff)}** |`,
    `| 逐字节相等 | **${String(diff.equal)}** |`,
    '',
    '## 4. 另一条旧形状（v2）与负控制',
    '',
    `- v2（当前生产形状：带 \`tooGenericPool\`、无 \`core\`）读入 ⇒ 同样自动补空 core，写回与 v3 样本逐字节相同：**${String(bytesEqual(`${JSON.stringify(store.toDiskShape(fromV2), null, 2)}\n`, firstWrite).equal)}**`,
    '',
    '## 4.1 非空核心集也往返（迁移后设 1 条核心）',
    '',
    '```json',
    JSON.stringify(withCore.core, null, 2),
    '```',
    `- 写 v3 ⇒ 再读：diff=${String(coreDiff.diff)}，byteEqual=${String(coreDiff.equal)}，读回的核心集与写进去的相同＝${String(JSON.stringify(coreBack.core) === JSON.stringify(withCore.core))}`,
    '',
    '- 负控制①（v3 缺 `core` ⇒ 抛）：',
    '```text',
    missingCore ?? '（没抛——不合格）',
    '```',
    '- 负控制②（`pegIds` 与 `entryIds` 派生值不一致 ⇒ 抛）：',
    '```text',
    tampered ?? '（没抛——不合格）',
    '```',
    '',
    '## 5. 结论',
    '',
    `- v1／v2 旧库读入后核心集是**空集**（如实表达「旧文件里没有核心」），桩／entries／未成条池／太泛池**一条不丢**（entries ${String(v1Entries)} → ${String(migratedEntries)}）。`,
    `- 写出去一律 v3；v1 读入 ⇒ 写 v3 ⇒ 再读 ⇒ 再写：**diff=${String(diff.diff)}（byteEqual=${String(diff.equal)}）**。`,
    '- 迁移不是「兼容到永远」：v3 文件缺 `core` 直接抛（不静默补空，免得把「丢了核心」当正常）。',
    '',
  ].join('\n'), 'utf8');
}

// ── A7 topic-store.ts 仍零 I/O ─────────────────────────────────────────────
{
  const text = fs.readFileSync('app/src/core/memory/topic-store.ts', 'utf8');
  const forbidden = [
    /from\s+'node:fs'/u, /require\(\s*'node:fs'\s*\)/u, /import\(\s*'node:fs'\s*\)/u,
    /writeFileSync\(/u, /readFileSync\(/u, /writeJsonAtomic\(/u, /readJsonFile\(/u,
    /process\.cwd\(/u, /Date\.now\(/u,
  ];
  const hits = forbidden.filter((pattern) => pattern.test(text)).map(String);
  check('A7 core/memory/topic-store.ts 仍零 I/O（无 node:fs／读盘／写盘／时钟调用）', hits.length === 0, hits);
  const assocText = fs.readFileSync('app/src/core/memory/association-rank.ts', 'utf8');
  const assocHits = forbidden.filter((pattern) => pattern.test(assocText)).map(String);
  check('A7 core/memory/association-rank.ts 零 I/O（纯函数）', assocHits.length === 0, assocHits);
}

// ── A8 负控制（证明本件能红）──────────────────────────────────────────────
{
  // ① 假映射：同面 ↔ 异面对调（rank 1 ⇄ 2）⇒ 与真实现结论相反
  const fakeRelation = { 0: 'core', 1: 'indirect', 2: 'direct' };
  const fake = (peg) => {
    const reading = assoc.associationOf({ peg, core: coreOfPeg('F08-P3') }, table);
    const relation = fakeRelation[reading.rank];
    const ddl = relation === undefined ? forget.forgetDdlOf({ ties: 0, tooGeneric: true }, ddlTable) : forget.forgetDdlOf({ ties: 0, relation }, ddlTable);
    return { rank: reading.rank, table: fakeRelation[reading.rank], ttlMs: ddl.ttlMs };
  };
  const realSameFace = assoc.forgetDdlOfEntry({ peg: 'F08-P2', ties: 0, core: coreOfPeg('F08-P3') }, table, ddlTable);
  const realOtherFace = assoc.forgetDdlOfEntry({ peg: 'F01-P1', ties: 0, core: coreOfPeg('F08-P3') }, table, ddlTable);
  check('A8① 负控制：假映射（1 与 2 对调）⇒ 5 天变 1 个时段、1 个时段变 5 天（与真实现相反）',
    fake('F08-P2').ttlMs === realOtherFace.ddl.ttlMs && fake('F01-P1').ttlMs === realSameFace.ddl.ttlMs
    && realSameFace.ddl.ttlMs === 5 * 24 * HOUR && realOtherFace.ddl.ttlMs === 4 * HOUR,
    { fakeSameFace: fake('F08-P2'), fakeOtherFace: fake('F01-P1'), realSameFace: realSameFace.ddl.ttlMs, realOtherFace: realOtherFace.ddl.ttlMs });

  // ② 数据件被改一行（30 天 ⇒ 5 天）⇒ A1 的比对必须发现
  const drifted = JSON.parse(JSON.stringify(readJson('app/data/forget-ddl.json').association));
  drifted.rows[0].ttlTier = 'five-days';
  const driftDetected = !assoc.ASSOCIATION_ROWS.every((codeRow, index) => drifted.rows[index].ttlTier === codeRow.ttlTier);
  check('A8② 负控制：数据件把「同桩 ⇒ 30 天」改成「5 天」⇒ A1 比对能发现', driftDetected);

  // ③ ∞ 的口径：tooGeneric:true 与 relation:'none' 同为 1 小时（口径有据，不是随手选）
  const infra = forget.forgetDdlOf({ ties: 0, tooGeneric: true }, ddlTable);
  const none = forget.forgetDdlOf({ ties: 0, relation: 'none' }, ddlTable);
  check('A8③ ∞ 走 tooGeneric（generalization=3）与走 none（0）ttl 同为 1 小时——档位一致，记账口径取「太泛」',
    infra.ttlMs === HOUR && none.ttlMs === HOUR && infra.generalization === 3 && none.generalization === 0,
    { infra: [infra.generalization, infra.ttlMs], none: [none.generalization, none.ttlMs] });

  // ④ 空核心集与「异面」同读数 ⇒ 说明空核心不是兜底而是规则字面结论
  const emptyCore2 = assoc.associationOf({ peg: 'F08-P3', core: { pegIds: [] } }, table);
  check('A8④ 空核心集：带桩条目与「异面」同读数（rank 2），不成条仍 ∞',
    emptyCore2.rank === 2 && assoc.associationOf({ peg: '', core: { pegIds: [] } }, table).rank === 'infinity', emptyCore2);
}

console.log('');
console.log(`H314 关联级＋核心集自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/h314/rank.md｜_tmp/h314/core.md｜_tmp/h314/migrate.md｜_tmp/h314/rank.json');
process.exitCode = fail === 0 ? 0 : 1;
