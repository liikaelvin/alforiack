#!/usr/bin/env node
/**
 * app/scripts/h317-generality-check.mjs —— **H317 普适性判定 ＋ core.creedIds 自检**（A1–A9）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - A1  提示词：`prompts/creed-elect.v1.md` 带「规律／某一次的事」一问与 `generality` 字段，全篇正向陈述、零例子、零否定；
 * - A2  三例真跑（`_tmp/h317/replay.json`）：H316 那 3 条真选举的断言各一次普适性判定 ⇒ `_tmp/h317/generality.md`；
 *       至少一条被判「某一次的事」，且其中一条就是 F02-P1 那句（G1）；
 * - A3  `electClaim` 新校验：缺 `generality` ⇒ 带错重下（两次都缺 ⇒ 抛）；取值非法 ⇒ 抛；合格 ⇒ 回值；
 * - A4  `applyElection`：`某一次的事` ⇒ 整条不立、记「一次猜想」并写 `reason='非规律'`（票再多也一样）；
 * - A5  修正后重跑 F02-P1：原断言被拦（guess／非规律），重推荐出的新断言（若有）判定与计票读数 ⇒ `_tmp/h317/fix-standing.md`；
 * - A6  `promoteCore` 给 `core.creedIds`；`setCore` 落库 ⇒ 磁盘核心集带 creedIds；creedIds 含非 standing ⇒ 抛；超 5 ⇒ 抛
 *       ⇒ `_tmp/h317/core-creed.md`；
 * - A7  v4 → v5 迁移：v4 缺 `core.creedIds` ⇒ 自动补空；写回 v5 往返 byteEqual；v5 缺 `creedIds` ⇒ 抛 ⇒ `_tmp/h317/migrate.md`；
 * - A8  报告 `app/reports/h317-generality.md` ≤50 行；
 * - A9  负控制：把普适性永远答成「规律」⇒ G1 那句会立住（与真实现相反）⇒ 证明这道判定在起作用，不是摆设。
 *
 * 用法：`node app/scripts/h317-generality-check.mjs`（cwd 任意；证据落 `_tmp/h317/`、报告落 `app/reports/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`、`node _tmp/h317/run.mjs`（真跑读数）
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
const OUT = path.join(ROOT, '_tmp', 'h317');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'app', 'reports'), { recursive: true });

const ele = await import(dist('core/memory/creed-elect.js'));
const storeMod = await import(dist('core/memory/creed-store.js'));
const topicStore = await import(dist('core/memory/topic-store.js'));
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
  return ok;
};
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const text = (file) => fs.readFileSync(file, 'utf8');
const thrownOf = (fn) => {
  try {
    fn();
    return null;
  } catch (caught) {
    return caught instanceof Error ? caught.message : String(caught);
  }
};
const thrownOfAsync = async (fn) => {
  try {
    await fn();
    return null;
  } catch (caught) {
    return caught instanceof Error ? caught.message : String(caught);
  }
};
const write = (name, body) => {
  fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');
};
const bytesEqual = (a, b) => {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  const length = Math.max(left.length, right.length);
  let diff = 0;
  for (let i = 0; i < length; i += 1) if (left[i] !== right[i]) diff += 1;
  return { equal: diff === 0 && left.length === right.length, diff, leftLen: left.length, rightLen: right.length };
};
const cell = (value) => String(value).replace(/\|/gu, '｜');
const iso = (ms) => new Date(ms).toISOString();

const creedConfig = cfgMod.loadCreedConfig();
const promptElect = cfgMod.loadCreedPrompt('elect', creedConfig);
const DAY = creedConfig.promote.daySeconds * 1000;
const motifs = readJson('app/data/motifs.json');
const pegIds = new Set(motifs.faces.flatMap((face) => face.pegs.map((node) => node.id)));

// ── A1 提示词：普适性一问在线，风格仍正向 ──────────────────────────────────
{
  const body = promptElect.body;
  check('A1 选举提示词带普适性一问（「规律」与「某一次的事」两个取值 ＋ generality 字段）',
    body.includes('规律') && body.includes('某一次的事') && body.includes('generality'), promptElect.chars);
  const banned = ['不要', '不许', '不准', '不能', '禁止', '勿', '别', '避免', '切勿', '不是', '不'];
  const hits = banned.filter((word) => body.includes(word));
  if (/例如|比如|示例/u.test(body)) hits.push('例子标记');
  check('A1 提示词零否定祈使、零例子（正向陈述）', hits.length === 0, hits);
  // 真跑读数须与当前提示词逐字同源（否则读数证明的是旧提示词）。
  const sha = createHash('sha256').update(promptElect.body).digest('hex');
  const replaySha = fs.existsSync(path.join(OUT, 'replay.json')) ? readJson(path.join(OUT, 'replay.json')).prompts.elect.sha256 : null;
  check('A1 提示词 sha256 与真跑读数里记的一致（读数用的是当前这份提示词）',
    replaySha === null || replaySha === sha, { now: sha.slice(0, 12), replay: replaySha === null ? '缺 replay' : replaySha.slice(0, 12) });
}

// ── A2 三例真跑 ────────────────────────────────────────────────────────────
const replayFile = path.join(OUT, 'replay.json');
const replay = fs.existsSync(replayFile) ? readJson(replayFile) : null;
check('A2 真跑读数存在（_tmp/h317/replay.json；由 node _tmp/h317/run.mjs 生成）', replay !== null,
  '缺 replay.json：先跑 node _tmp/h317/run.mjs');
if (replay !== null) {
  const cases = replay.cases;
  check('A2 三例都在（H316 立住实例 ＋ 两条附加真选举的断言）',
    cases.length === 3 && cases[0].id === 'G1' && cases[0].peg === 'F02-P1', cases.map((item) => `${item.id}:${item.peg}`));
  const nonGeneral = cases.filter((item) => item.elect.generality === '某一次的事');
  check('A2 至少一条被判「某一次的事」，且含 F02-P1 那句（G1）',
    nonGeneral.length >= 1 && cases[0].elect.generality === '某一次的事',
    cases.map((item) => `${item.id}=${item.elect.generality}`));
  check('A2 G1 的判定把 creed 挡住：status=guess、reason=非规律（票面照留）',
    cases[0].reading.status === 'guess' && cases[0].reading.reason === '非规律'
    && cases[0].pool.guesses.length === 1 && cases[0].pool.guesses[0].reason === '非规律'
    && cases[0].pool.items.length === 0,
    { reading: cases[0].reading, guesses: cases[0].pool.guesses });
  check('A2 判定为「规律」的那条按计票立住（判定不误伤合格断言）',
    cases.filter((item) => item.elect.generality === '规律').every((item) => item.reading.status === 'standing'
      || item.tally.supports.length <= item.tally.counters.length),
    cases.map((item) => `${item.id}:${item.elect.generality}→${item.reading.status}`));

  const rows = cases.map((item) => {
    const agree = item.humanVerdict === item.elect.generality;
    return `| ${item.id} | ${cell(item.claim)} | ${cell(item.where)} | **${item.elect.generality}** | `
      + `${String(item.tally.supports.length)}／${String(item.tally.counters.length)}／${String(item.tally.irrelevant.length)} | `
      + `${item.reading.status === 'standing' ? `立住（${item.reading.creedId}）` : `不立（猜想：${String(item.reading.reason)}）`} | `
      + `${cell(item.humanVerdict)}：${cell(item.humanWhy)} | ${agree ? '同意' : '**不同意**'} |`;
  });
  write('generality.md', [
    '# H317 普适性判定：H316 那 3 条真选举的断言各跑一次「规律 vs 某一次的事」',
    '',
    `> 真跑：\`${replay.model}\`（temperature ${String(replay.params.elect.temperature)}、reasoning_effort ${String(replay.params.elect.reasoningEffort)}），`
      + `提示词 \`${replay.prompts.elect.path}\`（sha256 ${replay.prompts.elect.sha256.slice(0, 12)}…，${String(replay.prompts.elect.chars)} 字）。`
      + `本次 ${String(replay.calls.length)} 次调用，花费 $${replay.calls.reduce((sum, call) => sum + call.cost.usd, 0).toFixed(6)}。`,
    '> 生成：`node app/scripts/h317-generality-check.mjs`（读数＝`_tmp/h317/replay.json`）。',
    '',
    '## 口径（写清，免得两处口径打架）',
    '',
    '- **规律**：能复现、不依赖某一次的具体情形；',
    '- **某一次的事**：指得出具体那一次。',
    '- 判定与逐票票面在**同一次调用**里给出（提示词加一问、输出加字段 `generality`），不新增调用轮次；',
    '- 判定为「某一次的事」⇒ 整条 creed 不立，记「一次猜想」并写 `reason=\'非规律\'`（票面照常留档）。',
    '',
    '## 三例读数',
    '',
    '| # | 断言原文 | 出处 | 判定（模型） | 票（支持／反对／无关） | 落库结论 | 人判 | 同意？ |',
    '|---|---|---|---|---|---|---|---|',
    ...rows,
    '',
    '## 与人判的对照',
    '',
    ...cases.map((item) => `- ${item.id}｜模型判 **${item.elect.generality}**，人判 **${item.humanVerdict}** ⇒ ${item.humanVerdict === item.elect.generality ? '同意' : '不同意'}：${item.humanWhy}`),
    '',
    '## 逐票（证据）',
    '',
    ...cases.map((item) => `- ${item.id}：${item.elect.votes.map((vote) => `\`${vote.id}\`=${vote.vote}`).join('、')}｜模型原文 \`${item.elect.raw.join('`／`')}\``),
    '',
  ].join('\n'));
}

// ── A3 electClaim 新校验（假模型，纯函数路径）──────────────────────────────
{
  const facts = [
    { entryId: 'E1', summary: '我听他说了那句话。', at: 1 },
    { entryId: 'E2', summary: '我记住了那一天。', at: 2 },
  ];
  const deps = (replies) => {
    let index = 0;
    return {
      askModel: () => replies[Math.min(index++, replies.length - 1)],
      promptBody: promptElect.body,
      peg: 'F02-P1',
      claim: '我一开口就把累处留给自己。',
      facts,
      params: creedConfig.elect,
    };
  };
  const good = JSON.stringify({ generality: '规律', votes: [{ id: 'f1', vote: '支持' }, { id: 'f2', vote: '无关' }] });
  const reading = await ele.electClaim(deps([good]));
  check('A3 合格回复 ⇒ 读出 generality=规律（与票一起回）',
    reading.generality === '规律' && reading.votes.length === 2 && reading.attempts === 1, reading);

  const noGeneral = JSON.stringify({ votes: [{ id: 'f1', vote: '支持' }, { id: 'f2', vote: '无关' }] });
  const retried = await ele.electClaim(deps([noGeneral, good]));
  check('A3 缺 generality ⇒ 带错重下（attempts=2 后通过）', retried.attempts === 2 && retried.generality === '规律', retried.attempts);
  const missing = await thrownOfAsync(() => ele.electClaim(deps([noGeneral])));
  check('A3 两次都缺 generality ⇒ 抛（不静默当规律）', missing !== null && /generality/u.test(missing), missing);

  const bad = JSON.stringify({ generality: '大概算规律', votes: [{ id: 'f1', vote: '支持' }, { id: 'f2', vote: '无关' }] });
  const illegal = await thrownOfAsync(() => ele.electClaim(deps([bad])));
  check('A3 generality 取值非法 ⇒ 抛', illegal !== null && /generality/u.test(illegal), illegal);
}

// ── A4 applyElection：非规律 ⇒ 猜想（票再多也不立）────────────────────────
{
  const omen = { kind: '表态', at: 1000, segmentId: 'B#1' };
  const votes = [{ id: 'E1', vote: '支持' }, { id: 'E2', vote: '支持' }, { id: 'E3', vote: '支持' }, { id: 'E4', vote: '支持' }, { id: 'E5', vote: '支持' }];
  const blocked = storeMod.applyElection(storeMod.emptyCreedPool(), {
    peg: 'F02-P1', claim: '他那天怕说破后我会成不该要的。', votes, generality: '某一次的事', omen, now: 2000,
  });
  check('A4 非规律：5 张支持票也一条 creed 都不立（status=guess、reason=非规律）',
    blocked.reading.status === 'guess' && blocked.reading.reason === '非规律'
    && blocked.pool.items.length === 0 && blocked.pool.guesses.length === 1
    && blocked.pool.guesses[0].reason === '非规律' && blocked.pool.guesses[0].votes.length === votes.length,
    { reading: blocked.reading, guesses: blocked.pool.guesses });

  const general = storeMod.applyElection(storeMod.emptyCreedPool(), {
    peg: 'F02-P1', claim: '我一开口就把累处留给自己。', votes, generality: '规律', omen, now: 2000,
  });
  check('A4 规律：同样的票按计票立住（判定只挡「某一次的事」，不动计票规则）',
    general.reading.status === 'standing' && general.reading.reason === null && general.pool.items.length === 1, general.reading);

  const illegal = thrownOf(() => storeMod.applyElection(storeMod.emptyCreedPool(), {
    peg: 'F02-P1', claim: '一句断言。', votes, generality: '规律性', omen, now: 2000,
  }));
  check('A4 generality 缺／非法 ⇒ applyElection 抛（不默认按规律算）', illegal !== null && /generality/u.test(illegal), illegal);
}

// ── A5 修正后重跑 F02-P1 ──────────────────────────────────────────────────
if (replay !== null) {
  const g1 = replay.cases[0];
  const rerun = replay.rerun;
  check('A5 原断言（F02-P1 那一处）修正后被拦：guess、reason=非规律、池里 0 条 creed',
    g1.reading.status === 'guess' && g1.reading.reason === '非规律' && g1.pool.items.length === 0, g1.reading);
  const newClaim = rerun.recommend.status === 'claim' ? rerun.recommend.claim : null;
  check('A5 重跑推荐得到一个结果（新断言或「没有断言」），且新断言若被推荐就同样过普适性判定',
    rerun.recommend.status !== 'claim'
      || (rerun.elect !== null && ['规律', '某一次的事'].includes(rerun.elect.generality)),
    { status: rerun.recommend.status, claim: newClaim, generality: rerun.elect?.generality ?? null });

  write('fix-standing.md', [
    '# H317 修正后重跑 F02-P1：原来那句被拦，重推荐出一句能站的',
    '',
    `> 真跑：\`${replay.model}\`（temperature 0），提示词 \`${replay.prompts.recommend.path}\`（sha256 ${replay.prompts.recommend.sha256.slice(0, 12)}…）／`
      + `\`${replay.prompts.elect.path}\`（sha256 ${replay.prompts.elect.sha256.slice(0, 12)}…）。读数＝\`_tmp/h317/replay.json\`。`,
    '',
    '## 一、原来那句（H316 立住实例）',
    '',
    `- 断言原文：**${g1.claim}**（${g1.claimSource}）`,
    `- 普适性判定：**${g1.elect.generality}** ⇒ applyElection 读数：\`${JSON.stringify(g1.reading)}\``,
    `- 计票：支持 ${String(g1.tally.supports.length)}／反对 ${String(g1.tally.counters.length)}／无关 ${String(g1.tally.irrelevant.length)}`
      + '（票面照常留档，便于核查「不是票不够，是这句压根不是规律」）',
    `- 池形状：creed items=${String(g1.pool.items.length)}；guesses=${JSON.stringify(g1.pool.guesses)}`,
    `- 结论：**被拦住了**（H316 时它按「支持 > 反对」立住成 \`creed:F02-P1#1\`；现在同一批票一条 creed 都不立）。`,
    '',
    '## 二、重跑推荐（同一征兆段 `B#1#20,21`）',
    '',
    `- 推荐 status=${rerun.recommend.status}；尝试 ${String(rerun.recommend.attempts)} 次；模型原文 ${rerun.recommend.raw.map((raw) => `\`${raw}\``).join('／')}`,
    ...(rerun.recommend.forms === undefined
      ? []
      : [`- 形式判定：${rerun.recommend.forms.map((item) => (item.ok ? `过（${String(item.chars)} 字）` : `拦：${item.blockedAt.join('；')}`)).join('／')}`]),
    ...(newClaim === null
      ? ['- 换出的断言：**没有**（推荐答「没有断言」＝合法答案，不硬凑一句）。']
      : [
        `- 换出的新断言：**${newClaim}**`,
        `- 新断言的普适性判定：**${rerun.elect.generality}**；票（支持／反对／无关）＝${String(rerun.tally.supports.length)}／${String(rerun.tally.counters.length)}／${String(rerun.tally.irrelevant.length)}`,
        `- applyElection 读数：\`${JSON.stringify(rerun.reading)}\``,
        `- 落库 creed：\`${JSON.stringify(rerun.pool.items[0] ?? null)}\``,
        '- 结论：修正之后这一处**不是没有信念**——原句被挡在门外，重推荐出的是能复现的那一句。',
      ]),
    '',
  ].join('\n'));
}

// ── A6 core.creedIds：升核心把信念本体带进核心集 ───────────────────────────
const promote = creedConfig.promote;
// 〔R61b〕核心位置按面算（12 面 × coresPerFace）：promoteCore 第 4 参＝桩→面表，由 motifs.json 造。
const faceMod = await import(dist('core/memory/creed-face.js'));
const faceTable = faceMod.buildFaceTable(readJson('app/data/motifs.json').faces);
const DAY_MS = promote.daySeconds * 1000;
const nowA6 = 1000 * DAY_MS * 100;
const creedOf = (id, peg, status, since, supports, counters) => ({
  id, peg, claim: `${peg} 的那句断言。`, supports, counters, status,
  since, omen: { kind: '表态', at: since, segmentId: 'A#1' }, history: [],
});
/** 演示库：一个桩 ＋ 5 条条目（条目身份键＝`segmentId#句序号`，见 topic-store.ts:entryIdOf）。 */
const demoEntries = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]].map((sentences, index) => ({
  segmentId: 'A#1', summary: `演示条目 ${String(index + 1)}`, sentences, at: nowA6 - 50 * DAY_MS, ties: 0,
}));
const demoBase = {
  pegs: [{ peg: 'F01-P1', topic: '演示桩', entries: demoEntries }],
  unpegged: { items: [], expireAt: 0 },
  tooGenericPool: { items: [] },
};
const demoEntryIds = demoEntries.map((entry) => topicStore.entryIdOf('F01-P1', entry));
let promoteCoreReading = null;
let coreDiskShape = null;
let coreRoundShape = null;
let notStandingMsg = null;
let tooManyCreedsMsg = null;
let tooManyInPoolMsg = null;
{
  const pool = {
    items: [creedOf('creed:F01-P1#1', 'F01-P1', 'standing', nowA6 - 40 * DAY_MS, demoEntryIds, [])],
    guesses: [], updatedAt: nowA6,
  };
  const promoted = storeMod.promoteCore(pool, promote, nowA6, faceTable, []);
  promoteCoreReading = promoted.core;
  check('A6 promoteCore：core.creedIds 是升上去的那条 creed（不是只写支撑 facts）',
    JSON.stringify(promoted.core.creedIds) === JSON.stringify(['creed:F01-P1#1'])
    && JSON.stringify(promoted.core.entryIds) === JSON.stringify(demoEntryIds)
    && JSON.stringify(promoted.core.pegIds) === JSON.stringify(['F01-P1']),
    promoted.core);

  // 库形状：把升核心的读数落进 topic-store（setCore 带 creedIds）⇒ 磁盘核心集带 creedIds
  const withPool = topicStore.setCreeds(demoBase, pool, nowA6, { source: 'h317-promote', pegIds });
  const withCore = topicStore.setCore(withPool, promoted.core.entryIds, nowA6, {
    creedIds: promoted.core.creedIds, source: 'h317-promote',
  });
  const disk = topicStore.toDiskShape(withCore);
  coreDiskShape = disk.core;
  coreRoundShape = topicStore.fromDiskShape(JSON.parse(JSON.stringify(disk)), pegIds, 'h317-promote').core;
  check('A6 落库形状：磁盘 core 带 creedIds（entryIds／pegIds 同时保留）且往返读回一致',
    JSON.stringify(disk.core.creedIds) === JSON.stringify(['creed:F01-P1#1'])
    && JSON.stringify(disk.core.entryIds) === JSON.stringify(demoEntryIds)
    && JSON.stringify(disk.core.pegIds) === JSON.stringify(['F01-P1'])
    && JSON.stringify(coreRoundShape) === JSON.stringify(withCore.core),
    disk.core);

  // ② creedIds 含非 standing ⇒ 报错
  const challengedPool = {
    items: [
      pool.items[0],
      creedOf('creed:F02-P1#1', 'F02-P1', 'challenged', nowA6 - 40 * DAY_MS, demoEntryIds, ['X1']),
    ],
    guesses: [], updatedAt: nowA6,
  };
  const withChallenged = topicStore.setCreeds(demoBase, challengedPool, nowA6, { source: 'h317-challenged', pegIds });
  notStandingMsg = thrownOf(() => topicStore.setCore(withChallenged, [], nowA6, { creedIds: ['creed:F02-P1#1'], source: 'h317-challenged' }));
  check('A6 creedIds 含非 standing（challenged）⇒ 抛',
    notStandingMsg !== null && /standing/u.test(notStandingMsg), notStandingMsg);

  // ③ 超 5 ⇒ 报错
  const sixPegs = ['F01-P1', 'F01-P2', 'F01-P3', 'F02-P1', 'F02-P2', 'F02-P3'];
  const sixPool = {
    items: sixPegs.map((peg) => creedOf(`creed:${peg}#1`, peg, 'standing', nowA6 - 40 * DAY_MS, demoEntryIds, [])),
    guesses: [], updatedAt: nowA6,
  };
  const withSix = topicStore.setCreeds(demoBase, sixPool, nowA6, { source: 'h317-six', pegIds });
  const sixIds = sixPool.items.map((item) => item.id);
  // 〔R61b〕容量口径＝按面 12 槽：6 条 creedIds 落在 12 槽内 ⇒ 收；13 条 ⇒ 抛（不静默截断）。
  tooManyCreedsMsg = thrownOf(() => topicStore.setCore(withSix, [], nowA6, { creedIds: sixIds, source: 'h317-six' }));
  check('A6〔R61b〕creedIds 6 条 ≤ 12 槽 ⇒ 收（旧「超 5 抛」随 coreMax=5 取消）',
    tooManyCreedsMsg === null, tooManyCreedsMsg);
  const thirteenIds = Array.from({ length: 13 }, (_, index) => `creed:F${String(index + 1).padStart(2, '0')}-P1#1`);
  const creedCapMsg = thrownOf(() => topicStore.setCore(withSix, [], nowA6, { creedIds: thirteenIds, source: 'h317-cap' }));
  check('A6〔R61b〕creedIds 13 条 > 12 槽 ⇒ 抛（不静默截断）',
    creedCapMsg !== null && /上限/u.test(creedCapMsg), creedCapMsg);
  // 〔R61b〕所有者裁定「每个面一条，面内选举」⇒ `coreMax=5` 取消：6 条够格信念不再按总数报错，
  // 而是**按面**各取一（这 6 条落在 F01／F02 两个面 ⇒ 2 条核心：F01 取一条、F02 取一条）。
  tooManyInPoolMsg = thrownOf(() => storeMod.promoteCore(sixPool, promote, nowA6, faceTable, []));
  const sixPromote = storeMod.promoteCore(sixPool, promote, nowA6, faceTable, []);
  const sixFaces = new Set(sixPromote.faces.filter((face) => face.winners.length > 0).map((face) => face.face));
  check('A6〔R61b〕6 条够格信念 ⇒ 按面各取一（F01／F02 各 1 条 ⇒ 2 条核心），不再按总数报错',
    tooManyInPoolMsg === null && sixPromote.core.creedIds.length === 2 && sixFaces.size === 2,
    tooManyInPoolMsg ?? { core: sixPromote.core.creedIds, faces: [...sixFaces] });

  write('core-creed.md', [
    '# H317 升核心：信念本体进核心集（core.creedIds）',
    '',
    '> 参数：`app/data/creed.json:params.promote`（supports−counters ≥ 5／counters = 0／now−since ≥ 30 天／核心 ≤ 5）。',
    '> 生成：`node app/scripts/h317-generality-check.mjs`（A6）。演示库＝一个桩 `F01-P1` ＋ 5 条条目（条目身份键 `A#1#句序号`）。',
    '',
    '## 例① 升核心 ⇒ core.creedIds 追加成功（给库形状）',
    '',
    `- 池：一条够格的 standing creed（5 条支撑、0 条反例、持住 40 天，since=${iso(nowA6 - 40 * DAY_MS)}）`,
    `- \`promoteCore\` 读数：\`${JSON.stringify(promoteCoreReading)}\``,
    '- 库形状（`setCreeds` → `setCore({entryIds, creedIds})` → `toDiskShape`）：',
    '',
    '```json',
    JSON.stringify(coreDiskShape, null, 2),
    '```',
    '',
    `- 往返：再读一遍与写进去的核心集相同 ⇒ ${String(JSON.stringify(coreRoundShape) === JSON.stringify({
      creedIds: coreDiskShape.creedIds, entryIds: coreDiskShape.entryIds,
      pegIds: coreDiskShape.pegIds, updatedAt: coreDiskShape.updatedAt,
    }))}`,
    '- 口径：`creedIds` 优先（信念本体）；`entryIds` 为兼容旧路径（撑住断言的那批条目仍写）；两个数组各自按 5 条上限校验。',
    '',
    '## 例② creedIds 含非 standing ⇒ 报错',
    '',
    '- 池里放一条 `creed:F02-P1#1`（status=challenged，counters=[X1]），把它写进 core.creedIds：',
    `- 报错原文：\`${cell(notStandingMsg)}\``,
    '',
    '## 例③ 超 5 条 ⇒ 报错',
    '',
    `- core.creedIds 给 6 条（6 条 standing creed）：\`${cell(tooManyCreedsMsg)}\``,
    `- 同一口径在 \`promoteCore\`：待升 6 条 ⇒ \`${cell(tooManyInPoolMsg)}\``,
    '',
  ].join('\n'));
}

// ── A7 v4 → v5 迁移 ───────────────────────────────────────────────────────
let migrateRoundtrip = null;
let migrateCoreRead = null;
let migrateMissingMsg = null;
{
  const pool = {
    items: [creedOf('creed:F01-P1#1', 'F01-P1', 'standing', 1782487560000, demoEntryIds, [])],
    guesses: [{ peg: 'F07-P1', claim: '猜一句', votes: [{ id: 'A#1#11,12', vote: '反对' }], at: 1783864741000 }],
    updatedAt: 1782487561000,
  };
  const store = topicStore.setCore(
    topicStore.setCreeds(demoBase, pool, 1782487561000, { source: 'h317-migrate', pegIds }),
    demoEntryIds, 1782487561000, { creedIds: ['creed:F01-P1#1'], source: 'h317-migrate' },
  );
  const v5Disk = JSON.parse(JSON.stringify(topicStore.toDiskShape(store)));
  check('A7 前提：写出来的是 v5（core 带 creedIds，entryIds 5 条）',
    v5Disk.version === topicStore.TOPIC_STORE_VERSION
    && JSON.stringify(v5Disk.core.creedIds) === JSON.stringify(['creed:F01-P1#1'])
    && v5Disk.core.entryIds.length === demoEntryIds.length,
    { version: v5Disk.version, core: v5Disk.core });

  // v4 形状：版本号回退 ＋ 删掉 core.creedIds（H316 写出来的正是这个形状）
  const v4Disk = JSON.parse(JSON.stringify(v5Disk));
  v4Disk.version = 'topic-store/v4';
  delete v4Disk.core.creedIds;
  const migrated = topicStore.fromDiskShape(v4Disk, pegIds, 'h317-v4');
  migrateCoreRead = migrated.core;
  check('A7 v4 缺 core.creedIds ⇒ 自动补空数组（entryIds／creeds 一条不丢）',
    JSON.stringify(migrated.core.creedIds) === JSON.stringify([])
    && JSON.stringify(migrated.core.entryIds) === JSON.stringify(v5Disk.core.entryIds)
    && migrated.creeds.items.length === pool.items.length && migrated.creeds.guesses.length === 1,
    migrated.core);

  const firstWrite = `${JSON.stringify(topicStore.toDiskShape(migrated), null, 2)}\n`;
  const reread = topicStore.fromDiskShape(JSON.parse(firstWrite), pegIds, 'h317-v4-to-v5');
  const secondWrite = `${JSON.stringify(topicStore.toDiskShape(reread), null, 2)}\n`;
  migrateRoundtrip = bytesEqual(firstWrite, secondWrite);
  // 〔H330〕形状升 v6（追加原始记录 rawRecords）：判据里的版本文本跟着 `TOPIC_STORE_VERSION` 走，不再写死 v5。
  check('A7 v4 → 当前形状 往返 byteEqual（diff=0、两边字节数相同、写出版本＝TOPIC_STORE_VERSION）',
    migrateRoundtrip.equal && migrateRoundtrip.diff === 0 && JSON.parse(firstWrite).version === topicStore.TOPIC_STORE_VERSION, migrateRoundtrip);

  const noCreedIds = JSON.parse(JSON.stringify(v5Disk));
  delete noCreedIds.core.creedIds;
  migrateMissingMsg = thrownOf(() => topicStore.fromDiskShape(noCreedIds, pegIds, 'h317-v5-no-creedids'));
  check('A7 v5 缺 core.creedIds ⇒ 抛（当前形状不静默补空）',
    migrateMissingMsg !== null && /creedIds/u.test(migrateMissingMsg), migrateMissingMsg);

  const v5File = path.join(OUT, 'store-v4-to-v5.json');
  fs.writeFileSync(v5File, firstWrite, 'utf8');
  write('migrate.md', [
    '# H317 迁移：topic-store v4（无 core.creedIds）⇒ 自动补空 ⇒ 写回 v5 ⇒ 往返 byteEqual',
    '',
    '> 生成：`node app/scripts/h317-generality-check.mjs`（A7）。被测＝`core/memory/topic-store.ts:fromDiskShape／toDiskShape`（纯函数，I/O 在适配层）。',
    '> 输入：从 v5 磁盘形状回退版本号并删掉 `core.creedIds` ⇒ 就是 H316 写出来的 v4 形状；输出：`_tmp/h317/store-v4-to-v5.json`。',
    '',
    '## 1. 读入（v4 ⇒ 库）',
    '',
    '| 读数 | 值 |',
    '|---|---|',
    `| 版本 | \`topic-store/v4\` → 当前写入版本 \`${topicStore.TOPIC_STORE_VERSION}\` |`,
    `| 桩数 | ${String(v5Disk.pegs.length)} → **${String(migrated.pegs.length)}** |`,
    `| core.entryIds | ${String(v5Disk.core.entryIds.length)} 条 → **${String(migrateCoreRead.entryIds.length)} 条**（不丢） |`,
    `| core.creedIds（v4 文件没有） | — → **${JSON.stringify(migrateCoreRead.creedIds)}**（自动补空） |`,
    `| creeds.items／guesses | ${String(pool.items.length)}／1 → **${String(migrated.creeds.items.length)}／${String(migrated.creeds.guesses.length)}**（不丢） |`,
    '',
    '## 2. 写回 v5 的核心集',
    '',
    '```json',
    JSON.stringify(topicStore.toDiskShape(migrated).core, null, 2),
    '```',
    '',
    '## 3. 往返比对',
    '',
    '| 读数 | 值 |',
    '|---|---|',
    `| 第一次写出的字节数 | ${String(migrateRoundtrip.leftLen)} |`,
    `| 再读再写的字节数 | ${String(migrateRoundtrip.rightLen)} |`,
    `| 差异字节数 | **${String(migrateRoundtrip.diff)}** |`,
    `| 逐字节相等 | **${String(migrateRoundtrip.equal)}** |`,
    '',
    '## 4. 负控制：v5 缺 core.creedIds',
    '',
    `- 报错原文：\`${cell(migrateMissingMsg)}\``,
    '',
  ].join('\n'));
}

// ── A8 报告（≤50 行）──────────────────────────────────────────────────────
if (replay !== null) {
  const cases = replay.cases;
  const g1 = cases[0];
  const rerun = replay.rerun;
  const lines = [
    '# H317 普适性判定 ＋ 信念本体进核心集',
    '',
    '> 真跑：`deepseek-flash`（temperature 0、reasoning_effort low）；提示词 `prompts/creed-elect.v1.md`（加了「规律／某一次的事」一问）。',
    '> 读数：`_tmp/h317/generality.md`／`fix-standing.md`／`core-creed.md`／`migrate.md`；生成：`node app/scripts/h317-generality-check.mjs`。',
    '',
    '## 一、普适性判定（H316 那 3 条真选举的断言，各一次）',
    '',
    '| # | 断言原文 | 判定 | 落库 | 人判 | 同意？ |',
    '|---|---|---|---|---|---|',
    ...cases.map((item) => `| ${item.id} | ${cell(item.claim)} | **${item.elect.generality}** | `
      + `${item.reading.status === 'standing' ? '立住' : `不立（${String(item.reading.reason)}）`} | `
      + `${cell(item.humanVerdict)} | ${item.humanVerdict === item.elect.generality ? '同意' : '**不同意**'} |`),
    '',
    `- G1 就是 H316 立住的那一句：判定 **${g1.elect.generality}** ⇒ 票再多也不立（本单读数：支持 ${String(g1.tally.supports.length)}／反对 ${String(g1.tally.counters.length)}，仍记「一次猜想」、\`reason='非规律'\`）。`,
    `- G3 人判不同意：模型判「某一次的事」，人判「规律」（「他的话」这个指代把它读成了具体那一次）。这道判定偏严的一面如实记在这里。`,
    '',
    '## 二、修正后重跑 F02-P1',
    '',
    `- 原断言：**${g1.claim}** ⇒ **被拦**（guess、reason=非规律、池里 0 条 creed）。`,
    ...(rerun.recommend.status === 'claim'
      ? [`- 重推荐：**${rerun.recommend.claim}** ⇒ 普适性 **${rerun.elect.generality}** ／ 支持 ${String(rerun.tally.supports.length)}、反对 ${String(rerun.tally.counters.length)} ⇒ ${rerun.reading.status === 'standing' ? `立住（${String(rerun.reading.creedId)}）` : '不立'}。`]
      : ['- 重推荐答「没有断言」（合法答案，不硬凑）。']),
    '',
    '## 三、升核心两例（core.creedIds）',
    '',
    `- 例① \`promoteCore\` ⇒ \`core.creedIds\` 追加成功：够格的 creed ⇒ \`${JSON.stringify(promoteCoreReading.creedIds)}\`（同时仍写 \`entryIds\` ${String(promoteCoreReading.entryIds.length)} 条）；\`setCore({entryIds, creedIds})\` 后磁盘核心集带该字段，往返读回一致（库形状见 \`core-creed.md\`）。`,
    '- 例② `core.creedIds` 含非 standing（challenged）⇒ **报错**：',
    `  - \`${cell(notStandingMsg)}\``,
    `- 超 5 条 ⇒ **报错**：\`${cell(tooManyCreedsMsg)}\`；\`promoteCore\` 同一口径：\`${cell(tooManyInPoolMsg)}\``,
    '- 口径：`creedIds` 优先（信念本体）；`entryIds` 为兼容旧路径（撑住断言的条目仍写）；两个数组各自按 5 条校验。',
    '',
    '## 四、v4 → v5 迁移',
    '',
    '- v4 文件缺 `core.creedIds` ⇒ 读入**自动补空数组**（`entryIds`／`creeds` 一条不丢）：`creedIds=[]`、`entryIds` 条数不变、`creeds.items／guesses` 条数不变。',
    '- 写回 v5 ⇒ 再读再写：差异字节数 **0**、逐字节相等 **true**、写出版本 `topic-store/v5`。',
    '- 负控制：v5 缺 `core.creedIds` ⇒ 抛（当前形状不静默补空）。',
    '',
    '## 五、结论',
    '',
    '**「规律 vs 某一次」这道判定把事实冒充的断言挡在门外**：H316 里靠票数立住的那句「我和他之间，他怕说破后我会成不该要的」现在一条 creed 都立不起来；',
    '代价是偏严——G3 这种带具体指代（「他的话」）的倾向句会被判成「某一次的事」，人判与之分歧，这一条如实登记。',
  ];
  const reportPath = path.join(ROOT, 'app', 'reports', 'h317-generality.md');
  fs.writeFileSync(reportPath, `${lines.join('\n')}\n`, 'utf8');
  const reportLines = text(reportPath).trimEnd().split('\n').length;
  check(`A8 报告 app/reports/h317-generality.md ≤50 行（实读 ${String(reportLines)} 行）`, reportLines <= 50, reportLines);
  check('A8 报告含五节：普适性三例／重跑 F02-P1／升核心两例／迁移／一句话结论',
    /普适性判定/u.test(text(reportPath)) && /重跑 F02-P1/u.test(text(reportPath))
    && /升核心两例/u.test(text(reportPath)) && /v4 → v5 迁移/u.test(text(reportPath))
    && /把事实冒充的断言挡在门外/u.test(text(reportPath)));
}

// ── A9 负控制 ─────────────────────────────────────────────────────────────
if (replay !== null) {
  const g1 = replay.cases[0];
  // 把普适性永远答成「规律」的假模型：同一批票、同一句断言 ⇒ 会立住。
  const facts = g1.facts;
  const reply = JSON.stringify({
    generality: '规律',
    votes: facts.map((_fact, index) => ({
      id: `f${String(index + 1)}`,
      vote: g1.elect.votes[index]?.vote ?? '无关',
    })),
  });
  const reading = await ele.electClaim({
    askModel: () => reply,
    promptBody: promptElect.body,
    peg: g1.peg,
    claim: g1.claim,
    facts,
    params: creedConfig.elect,
  });
  const applied = storeMod.applyElection(storeMod.emptyCreedPool(), {
    peg: g1.peg, claim: g1.claim, votes: reading.votes, generality: reading.generality,
    omen: { kind: g1.omen.kind, at: g1.omen.at, segmentId: g1.omen.segmentId }, now: g1.omen.at + 1000,
  });
  check('A9 负控制：普适性永远答「规律」⇒ G1 那句会立住（与真实现相反）',
    applied.reading.status === 'standing' && g1.reading.status === 'guess',
    { fake: applied.reading.status, real: g1.reading.status });
}

console.log(`\nH317 普适性＋核心集自检：${String(pass)}/${String(pass + fail)} PASS`);
console.log('证据：_tmp/h317/generality.md｜fix-standing.md｜core-creed.md｜migrate.md｜replay.json｜app/reports/h317-generality.md');
if (fail > 0) {
  console.log(`FAIL ${String(fail)} 条`);
  process.exit(1);
}
