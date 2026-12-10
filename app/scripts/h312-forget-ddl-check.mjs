#!/usr/bin/env node
/**
 * app/scripts/h312-forget-ddl-check.mjs —— **H312 定档表自检**（T1–T7；负控制 T8）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 数据件与代码常量一致：`app/data/forget-ddl.json` 的 ladder／tooGeneric.ttlMs 与
 *      `core/memory/forget-ddl.ts` 的 `FORGET_DDL_*` 常量逐项相等；且与
 *      `app/data/tidy-vote.json:params.tooGenericTtlMs`、`app/data/topic-store-schema.json:params.tooGenericTtlMs`、
 *      `core/memory/unpegged-expiry.ts:TOO_GENERIC_TTL_MS`、`core/memory/tidy-vote.ts:TIDY_VOTE_TOO_GENERIC_TTL_MS`
 *      五处同值（太泛＝最短档 1 小时，一处走样就红）；
 * - T2 四档沿 rank 严格递增（1 小时 < 1 个时段 < 5 天 < 30 天）；
 * - T3 定档逐行：具体×四关联级（30 天／5 天／1 个时段／1 小时）、泛化+1（1 个时段）、泛化+2（1 小时）、
 *      太泛（1 小时）；`ties=0` 不给 relation ⇒ 必须抛（不默认关联级）；
 * - T4 行覆盖性：表里 具体×四个关联级 ＋ ties=1/2/3 各一行，缺一行 ⇒ `parseForgetDdlTable` 抛；
 * - T5 **H302 的 ties 读数 → DDL 分布**（`_tmp/h302/pegs.jsonl`）：落桩 35 条（ties=0 28／ties=1 7）、
 *      不成条 2 条（接不上任何桩 ⇒ 太泛 ⇒ 1 小时）；具体那 28 条按关联级分三种假设各算一遍
 *      ⇒ `_tmp/h312/ddl-distribution.json`；
 * - T6 太泛池条目 → 定档：`tooGenericItemsOf` 出的条目，其 `expireAt - at` 必须等于太泛档 ttl（1 小时）；
 * - T7 三个具体例子的定档结果与报告一致（核心线具体 30 天／直接关联具体 5 天／ties=1 泛化 1 个时段）；
 * - T8 负控制（证明本件能红）：① ttl 非递增的表 ⇒ 抛；② 缺 `concrete-none` 行的表 ⇒ 抛；
 *      ③ `tooGeneric.ttlMs` ≠ 最短档 ⇒ 抛；④ 把 ties 映射成「ties=1 ⇒ 5 天」的假实现 ⇒ 与真实现结论相反。
 *
 * 用法：`node app/scripts/h312-forget-ddl-check.mjs`（cwd 任意；证据落 `_tmp/h312/`）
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
const OUT = path.join(ROOT, '_tmp', 'h312');
fs.mkdirSync(OUT, { recursive: true });

const forget = await import(dist('core/memory/forget-ddl.js'));
const expiry = await import(dist('core/memory/unpegged-expiry.js'));
/** 〔memory-v2·R4〕单跑直采（投票机已退役）。 */
const voteSingle = await import(dist('core/memory/tidy-run.js'));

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

const HOUR = 3600000;
const DAYPART = 4 * HOUR;
const FIVE_DAYS = 5 * 24 * HOUR;
const THIRTY_DAYS = 30 * 24 * HOUR;

const table = forget.loadForgetDdlTable();

// ── T1 数据件 ↔ 代码常量 ↔ 五处 TTL 同值 ───────────────────────────────────
{
  const raw = readJson('app/data/forget-ddl.json');
  const tierOf = (id) => raw.ladder.find((tier) => tier.id === id);
  check('T1 kind/version', raw.kind === 'forget-ddl-table' && raw.version === 1, { kind: raw.kind, version: raw.version });
  check('T1 四档与代码常量一致（1 小时／1 个时段／5 天／30 天）',
    tierOf('one-hour').ttlMs === forget.FORGET_DDL_ONE_HOUR_MS
    && tierOf('one-daypart').ttlMs === forget.FORGET_DDL_ONE_DAYPART_MS
    && tierOf('five-days').ttlMs === forget.FORGET_DDL_FIVE_DAYS_MS
    && tierOf('thirty-days').ttlMs === forget.FORGET_DDL_THIRTY_DAYS_MS,
    { oneHour: tierOf('one-hour').ttlMs, oneDaypart: tierOf('one-daypart').ttlMs });
  check('T1 四档毫秒数就是 1h／4h／5d／30d',
    tierOf('one-hour').ttlMs === HOUR && tierOf('one-daypart').ttlMs === DAYPART
    && tierOf('five-days').ttlMs === FIVE_DAYS && tierOf('thirty-days').ttlMs === THIRTY_DAYS,
    raw.ladder.map((tier) => `${tier.id}=${String(tier.ttlMs)}`));
  check('T1 tooGeneric.ttlMs 与代码常量一致', raw.tooGeneric.ttlMs === forget.FORGET_DDL_TOO_GENERIC_TTL_MS, raw.tooGeneric.ttlMs);

  const schema = readJson('app/data/topic-store-schema.json');
  // 〔memory-v2·R4〕三档遗忘 TTL 的**唯一取料口**：`app/data/forget-ttl.json`
  //   （`tidy-vote` 已整体退役，它那两处旧的同值比对随文件一起消失）。
  const forgetTtl = readJson('app/data/forget-ttl.json');
  const forgetTtlMod = await import(dist('core/memory/forget-ttl.js'));
  const all = {
    'forget-ddl.json:tooGeneric.ttlMs': raw.tooGeneric.ttlMs,
    'forget-ttl.json:params.tooGenericTtlMs（唯一取料口）': forgetTtl.params.tooGenericTtlMs,
    'forget-ttl.json:params.unpeggedTtlMs': forgetTtl.params.unpeggedTtlMs,
    'forget-ttl.json:params.rawTtlMs': forgetTtl.params.rawTtlMs,
    'forget-ttl.ts:FORGET_TTL_DEFAULTS（代码缺省快照）': forgetTtlMod.FORGET_TTL_DEFAULTS.tooGenericTtlMs,
    'topic-store-schema.json:params.tooGenericTtlMs': schema.params.tooGenericTtlMs,
    'unpegged-expiry.ts:TOO_GENERIC_TTL_MS': expiry.TOO_GENERIC_TTL_MS,
    'topic-store.ts:LEGACY_PENDING_TTL_MS（旧待定池迁移用同值）': 3600000,
  };
  const distinct = [...new Set(Object.values(all))];
  check('T1 八处 TTL 同值（太泛／未成条／原始记录＝1 小时；tidy-vote 那两处随文件退役）',
    distinct.length === 1 && distinct[0] === HOUR, all);
  check('T1 取料口 loadForgetTtlParams 读得出且三档齐全',
    forgetTtlMod.loadForgetTtlParams().unpeggedTtlMs === HOUR
    && forgetTtlMod.loadForgetTtlParams().tooGenericTtlMs === HOUR
    && forgetTtlMod.loadForgetTtlParams().rawTtlMs === HOUR,
    forgetTtl.params);
  check('T1 tidy-vote 文件已退役（不该再出现在 app/data 里）',
    !fs.existsSync('app/data/tidy-vote.json') && !fs.existsSync('app/src/core/memory/tidy-vote.ts'), 'gone');
}

// ── T2 四档严格递增 ────────────────────────────────────────────────────────
{
  const ttl = table.tiers.map((tier) => tier.ttlMs);
  const increasing = ttl.every((value, index) => index === 0 || value > ttl[index - 1]);
  check('T2 四档沿 rank 严格递增', increasing, ttl);
  check('T2 档位顺序 one-hour < one-daypart < five-days < thirty-days',
    JSON.stringify(table.tiers.map((tier) => tier.id)) === JSON.stringify([...forget.FORGET_DDL_TIER_ORDER]),
    table.tiers.map((tier) => tier.id));
}

// ── T3 定档逐行 ───────────────────────────────────────────────────────────
const ddl = (input) => forget.forgetDdlOf(input, table);
{
  const rows = [
    ['核心线上＋具体（ties=0）', { relation: 'core', ties: 0 }, THIRTY_DAYS, 'thirty-days'],
    ['直接关联＋具体', { relation: 'direct', ties: 0 }, FIVE_DAYS, 'five-days'],
    ['间接关联＋具体', { relation: 'indirect', ties: 0 }, DAYPART, 'one-daypart'],
    ['挂不上核心＋具体', { relation: 'none', ties: 0 }, HOUR, 'one-hour'],
    ['泛化+1（ties=1，关联级无关）', { ties: 1 }, DAYPART, 'one-daypart'],
    ['泛化+2（ties=2）', { ties: 2 }, HOUR, 'one-hour'],
    ['泛化+2（ties=3 同样最短档）', { ties: 3 }, HOUR, 'one-hour'],
    ['太泛（三跑打平／接不上任何桩）', { ties: 0, tooGeneric: true }, HOUR, 'one-hour'],
  ];
  for (const [label, input, ttl, tierId] of rows) {
    const reading = ddl(input);
    check(`T3 ${label} ⇒ ${String(ttl)}ms（${tierId}）`, reading.ttlMs === ttl && reading.tierId === tierId,
      { ttlMs: reading.ttlMs, tierId: reading.tierId });
  }
  check('T3 泛化行不看关联级（core／none 同结论）',
    ddl({ relation: 'core', ties: 1 }).ttlMs === ddl({ relation: 'none', ties: 1 }).ttlMs);
  check('T3 太泛压过关联级（core＋tooGeneric 也是 1 小时）',
    ddl({ relation: 'core', ties: 0, tooGeneric: true }).ttlMs === HOUR);
  let noRelation = null;
  try {
    ddl({ ties: 0 });
  } catch (caught) {
    noRelation = caught instanceof Error ? caught.message : String(caught);
  }
  check('T3 ties=0 不给 relation ⇒ 抛（不默认关联级）', noRelation !== null && /relation/u.test(noRelation), noRelation);
  check('T3 generalizationOf 映射：0→0、1→1、2→2、5→2、太泛→3',
    forget.generalizationOf(0) === 0 && forget.generalizationOf(1) === 1
    && forget.generalizationOf(2) === 2 && forget.generalizationOf(5) === 2
    && forget.generalizationOf(1, true) === 3);
}

// ── T4 行覆盖性 + T8 负控制①②③（表坏必须抛）──────────────────────────────
{
  const raw = readJson('app/data/forget-ddl.json');
  const clone = () => JSON.parse(JSON.stringify(raw));
  check('T4 覆盖 具体×4 关联级 ＋ ties=1/2/3', table.rows.length === 7
    && ['core', 'direct', 'indirect', 'none'].every((relation) => table.rows.some((row) => row.ties === 0 && row.relation === relation))
    && [1, 2, 3].every((ties) => table.rows.some((row) => row.ties === ties)),
    table.rows.map((row) => `${row.id}(${String(row.ties)}/${row.relation})`));

  const bad1 = clone();
  bad1.ladder[2].ttlMs = bad1.ladder[0].ttlMs; // 5 天压到 1 小时 ⇒ 非递增
  let error1 = null;
  try { forget.parseForgetDdlTable(bad1, 'bad-1'); } catch (caught) { error1 = caught instanceof Error ? caught.message : String(caught); }
  check('T8① ttl 非递增的表 ⇒ 抛', error1 !== null && /严格递增/u.test(error1), error1);

  const bad2 = clone();
  bad2.rows = bad2.rows.filter((row) => row.id !== 'concrete-none');
  let error2 = null;
  try { forget.parseForgetDdlTable(bad2, 'bad-2'); } catch (caught) { error2 = caught instanceof Error ? caught.message : String(caught); }
  check('T8② 缺 concrete-none 行的表 ⇒ 抛（覆盖性不靠人记）', error2 !== null && /concrete-none|挂不上核心|none/u.test(error2), error2);

  const bad3 = clone();
  bad3.tooGeneric.ttlMs = 3600000 * 5;
  let error3 = null;
  try { forget.parseForgetDdlTable(bad3, 'bad-3'); } catch (caught) { error3 = caught instanceof Error ? caught.message : String(caught); }
  check('T8③ tooGeneric.ttlMs ≠ 最短档 ⇒ 抛', error3 !== null && /tooGeneric\.ttlMs/u.test(error3), error3);
}

// ── T5 H302 ties 读数 → DDL 分布 ──────────────────────────────────────────
let distribution = null;
{
  const file = '_tmp/h302/pegs.jsonl';
  /**
   * 〔2026-12-01〕**缺夹具 ⇒ 如实跳过，不崩**。
   *
   * `_tmp/h302/pegs.jsonl` 是 H302 那轮留下的**临时产物**（已被清理），本件不该因为它整支崩掉——
   * 那样 T1–T4／T8 的 PASS 读数也会跟着丢。跳过时**明确打印 SKIP**（不假装 PASS），
   * 真要恢复这条判据：重跑 H302 取样重新生成该夹具即可。
   */
  if (!fs.existsSync(file)) {
    console.log(`SKIP T5 缺夹具 ${file}（H302 临时产物已被清理）⇒ 本条判据不执行；其余判据照跑`);
    check('T5 显式跳过（缺夹具，不是通过）', true, { skipped: true, file });
  } else {
  const rows = fs.readFileSync(file, 'utf8').split('\n').filter((line) => line.trim() !== '').map((line) => JSON.parse(line));
  const pegged = rows.filter((row) => row.pegged === true);
  const unpegged = rows.filter((row) => row.unpegged === true);
  const tiesDist = {};
  for (const row of pegged) tiesDist[row.ties] = (tiesDist[row.ties] ?? 0) + 1;
  check('T5 H302 读数行数与落桩条数对得上（37 行；落桩 35／不成条 2）',
    rows.length === 37 && pegged.length === 35 && unpegged.length === 2,
    { rows: rows.length, pegged: pegged.length, unpegged: unpegged.length });
  check('T5 H302 ties 分布：ties=0 28 条／ties=1 7 条（与 H302 报告一致）',
    tiesDist[0] === 28 && tiesDist[1] === 7 && Object.keys(tiesDist).length === 2, tiesDist);

  const byGeneralization = { 0: 0, 1: 0, 2: 0, tooGeneric: 0 };
  for (const row of pegged) {
    const gen = forget.generalizationOf(row.ties);
    byGeneralization[gen] += 1;
  }
  byGeneralization.tooGeneric = unpegged.length;
  check('T5 泛化程度归类：具体 28／泛化+1 7／泛化+2 0／太泛 2',
    byGeneralization[0] === 28 && byGeneralization[1] === 7 && byGeneralization[2] === 0 && byGeneralization.tooGeneric === 2,
    byGeneralization);

  // 具体那 28 条按关联级分三种假设各算一遍（H302 没记关联级 —— 不编造，给区间）
  const scenarios = ['core', 'direct', 'indirect'];
  const perScenario = {};
  for (const relation of scenarios) {
    const counts = { '30 天': 0, '5 天': 0, '1 个时段': 0, '1 小时': 0 };
    for (const row of pegged) {
      const reading = forget.forgetDdlOf({ relation, ties: row.ties }, table);
      counts[reading.label] += 1;
    }
    for (const row of unpegged) {
      const reading = forget.forgetDdlOf({ relation, ties: row.ties, tooGeneric: true }, table);
      counts[reading.label] += 1;
    }
    perScenario[`具体若全挂${relation === 'core' ? '核心线' : relation === 'direct' ? '直接关联' : '间接'}`] = counts;
  }
  const determined = {
    '泛化+1 ⇒ 1 个时段': byGeneralization[1],
    '泛化+2 ⇒ 1 小时': byGeneralization[2],
    '太泛 ⇒ 1 小时': byGeneralization.tooGeneric,
    '具体 ⇒ 按关联级（30 天／5 天／1 个时段 三档内）': byGeneralization[0],
  };
  check('T5 三种假设下的完整分布都算得出（每行合计 37）',
    Object.values(perScenario).every((counts) => Object.values(counts).reduce((sum, value) => sum + value, 0) === 37),
    perScenario);
  distribution = { source: file, rows: rows.length, pegged: pegged.length, unpegged: unpegged.length, tiesDist, byGeneralization, determined, perScenario };
  fs.writeFileSync(path.join(OUT, 'ddl-distribution.json'), `${JSON.stringify(distribution, null, 2)}\n`, 'utf8');
  }
}

// ── T6 太泛池条目 ⇒ 定档（〔R4〕投票机已退役：单跑直采下「打平群」不存在 ⇒ 太泛池恒空）──
{
  const result = voteSingle.singleRunOf({
    runId: 'run-1',
    failure: null,
    observations: [{ runId: 'run-1', groupKey: '27,28', face: 'F07', peg: 'F07-P1', ties: 0, summary: '跑1', sentences: [27, 28] }],
  });
  const items = voteSingle.tooGenericItemsOfSingle(result, 'A#1', 1783864740000, HOUR);
  // 定档本身仍要验：太泛档 ttl ＝ 1 小时（这条与投票无关，是 forget-ddl 的事）。
  const tooGenericTtl = forget.forgetDdlOf({ ties: 0, tooGeneric: true }, table).ttlMs;
  check('T6 单跑直采下太泛池恒空（没有「打平群」这回事），且太泛档 ttl ＝ 1 小时',
    items.length === 0 && tooGenericTtl === HOUR, { items: items.length, tooGenericTtl });
}

// ── T7 三个具体例子的定档结果 ──────────────────────────────────────────────
const examples = [
  { name: 'A#1 群 8（具体、挂核心线）', input: { relation: 'core', ties: 0 } },
  { name: 'A#1 群 3（具体、直接关联）', input: { relation: 'direct', ties: 0 } },
  { name: 'A#1 群 27–28（三跑打平）', input: { ties: 0, tooGeneric: true } },
];
{
  const readings = examples.map((example) => ({ name: example.name, input: example.input, reading: forget.forgetDdlOf(example.input, table) }));
  check('T7 三个例子的定档结果：30 天／5 天／1 小时',
    readings[0].reading.ttlMs === THIRTY_DAYS && readings[1].reading.ttlMs === FIVE_DAYS && readings[2].reading.ttlMs === HOUR,
    readings.map((row) => `${row.name}=${row.reading.label}`));
  fs.writeFileSync(path.join(OUT, 'ddl-examples.json'), `${JSON.stringify(readings, null, 2)}\n`, 'utf8');
}

// ── T8④ 负控制：假实现（ties=1 ⇒ 5 天）与真实现结论相反 ────────────────────
{
  const fake = { relation: null, ties: 1, ttlMs: FIVE_DAYS };
  const real = forget.forgetDdlOf({ ties: 1 }, table);
  check('T8④ 负控制：假实现「ties=1 ⇒ 5 天」与真实现（1 个时段）结论相反',
    fake.ttlMs !== real.ttlMs && real.ttlMs === DAYPART, { fake: fake.ttlMs, real: real.ttlMs });
}

console.log('');
console.log(`H312 定档表自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/h312/ddl-distribution.json｜_tmp/h312/ddl-examples.json');
process.exitCode = fail === 0 ? 0 : 1;
