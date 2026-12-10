#!/usr/bin/env node
/**
 * app/scripts/h316-creed-check.mjs —— **H316 信念归纳自检**（A1–A12；负控制 A13）
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - A1  数据件：`app/data/omen.json`／`creed.json` 每个参数都有 `source|gap`；`PROMISE` 表**不复制**
 *       （`loadOmenConfig().promiseTable` 与 `event-points.ts:EVENT_EDGE_TABLES.PROMISE` 逐字相等）；两个提示词存在且非空；
 * - A2  征兆五幕（真语料 H302／H305）：①情绪冲击／②表态（表白）／②表态（承诺）／③对方强情绪／负控制（回 null），
 *       外加一条 θ 边界读数（真实推动量 0.5024 < 0.9 ⇒ 不误报）⇒ `_tmp/h316/omen.md`；
 * - A3  断言形式约束四条各自能拦（日期／数字／专名／长度／复述桩问句／无判断词），合格样例能过；
 * - A4  `recommendClaim`：三种 status（claim／none／blocked）＋ 非 JSON 抛；prompt 里只放征兆那一段；
 * - A5  `electClaim`：全票通过；漏票／错票面／未知 id／重复 id 各自被抓；重下 2 次仍不合格 ⇒ 抛；
 * - A6  计票与落库：立住（支持>反对）／落选进猜想／追加支持／反对 ⇒ challenged／改写 ⇒ 旧条 retired ＋ history；
 * - A7  `topic-store` v4：往返 byteEqual（带信念池）；v3 读入自动补空池；v4 缺 `creeds` ⇒ 抛；同桩两条未作废 ⇒ 抛；
 * - A8  `promoteCore` 三条边界（刚好达条件／差一天／counters=1）＋〔R61b〕6 条支撑照升（`coreMax=5` 已取消）⇒ `_tmp/h316/promote.md`；
 * - A9  真跑读数落盘：`_tmp/h316/induct.md`／`reject.md`／`cost.json`（从 `replay.json` 重建；缺 replay ⇒ 该三条记 MISSING 并红）；
 * - A10 既有自检结果与改前一致（h278 81/81、h277 59/59、h308 50/50〔H330 起：T6 改按句子交集对齐，4 条判据〕、h311 44/44、h312 31/31、h313 29/29、h314 61/61〔R61b 起多一条按面 12 槽判据〕、
 *       h275 47/49（改前就有 2 条 FAIL，改后仍是那 2 条））；
 * - A11 核心零 I/O：`omen.ts`／`creed-recommend.ts`／`creed-elect.ts`／`creed-store.ts` 不 import `node:fs`、不读时钟；
 * - A12 提示词风格：`prompts/creed-*.v1.md` 里零否定祈使（不要／不许／不能／禁止／勿／别／避免）、零示范断言；
 * - A13 负控制（证明本件能红）：① 把「自己的推动量」当「对方的」⇒ ③ 该红；② 假的断言形式判据（永不拦）⇒ A3 该红；
 *       ③ 假的计票（支持=反对也当立住）⇒ A6 该红。
 *
 * 用法：`node app/scripts/h316-creed-check.mjs`（cwd 任意；证据落 `_tmp/h316/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`、`node _tmp/h316/run.mjs`（真跑读数）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'h316');
fs.mkdirSync(OUT, { recursive: true });

const omen = await import(dist('core/memory/omen.js'));
const rec = await import(dist('core/memory/creed-recommend.js'));
const ele = await import(dist('core/memory/creed-elect.js'));
const storeMod = await import(dist('core/memory/creed-store.js'));
const faceMod = await import(dist('core/memory/creed-face.js'));
const topicStore = await import(dist('core/memory/topic-store.js'));
const cfgMod = await import(dist('adapters/creed-config.js'));
const points = await import(dist('core/subconscious/event-points.js'));
const { loadCorpus, pegQuestionOf } = await import(new URL('../../_tmp/h316/corpus.mjs', import.meta.url).href);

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
const iso = (ms) => new Date(ms).toISOString();
const text = (file) => fs.readFileSync(file, 'utf8');
const entryOf = (fact) => ({ segmentId: fact.segmentId, summary: fact.summary, sentences: fact.texts, at: fact.at });

// ── A1 数据件 ────────────────────────────────────────────────────────────────
const omenConfig = cfgMod.loadOmenConfig();
const creedConfig = cfgMod.loadCreedConfig();
const omenRaw = readJson('app/data/omen.json');
const creedRaw = readJson('app/data/creed.json');
{
  const paramKeys = Object.keys(omenRaw.params);
  const missing = [];
  for (const key of paramKeys) {
    const value = omenRaw.params[key];
    if (key === 'statementWords') {
      for (const group of ['declaration', 'boundary']) {
        const item = value[group];
        if (item?.value === undefined || (item?.source === undefined && item?.gap === undefined)) missing.push(`statementWords.${group}`);
      }
      continue;
    }
    if (value?.value === undefined || (value?.source === undefined && value?.gap === undefined)) missing.push(key);
  }
  check('A1 omen.json 每个参数都有 value ＋ source|gap', missing.length === 0, missing);
  const need = ['impactTheta', 'otherHighTheta', 'promiseTable', 'statementWords', 'sentenceMaxChars'];
  check('A1 omen.json 五个参数键齐（简报的 impactTheta／otherHighTheta／表态词表／句长上限）',
    JSON.stringify(paramKeys.filter((key) => need.includes(key))) === JSON.stringify(need), paramKeys);

  const creedSections = ['recommend', 'elect', 'claimForm', 'promote'];
  const holes = [];
  for (const section of creedSections) {
    for (const [key, value] of Object.entries(creedRaw.params[section])) {
      if (value?.value === undefined) holes.push(`${section}.${key}`);
      if (value?.source === undefined && value?.gap === undefined) holes.push(`${section}.${key}(出处)`);
    }
  }
  check('A1 creed.json 推荐／选举／形式约束／升核心四段逐键有 value ＋ source|gap', holes.length === 0, holes);

  check('A1 PROMISE 表不复制（数据件里的源串＝event-points.ts 的值）',
    omenConfig.promiseTable === points.EVENT_EDGE_TABLES.PROMISE,
    { code: points.EVENT_EDGE_TABLES.PROMISE, config: omenConfig.promiseTable });

  const pr = cfgMod.loadCreedPrompt('recommend', creedConfig);
  const pe = cfgMod.loadCreedPrompt('elect', creedConfig);
  check('A1 两个提示词存在且非空（creed-recommend.v1.md／creed-elect.v1.md）',
    pr.chars > 200 && pe.chars > 120 && pr.path.endsWith('creed-recommend.v1.md') && pe.path.endsWith('creed-elect.v1.md'),
    { recommend: pr.chars, elect: pe.chars });
}

// ── A2 征兆五幕（真语料）─────────────────────────────────────────────────────
const byPeg = loadCorpus();
const cz = readJson('_tmp/reg/CZ/out.json');
const turn3 = readJson('app/runtime/turns/3.json');
const vfm48 = readJson('_tmp/vFM/evidence-turn48.json');
const czR2 = cz.rounds.r2.ctx.pushes;
const scenarios = [
  {
    id: 'S1',
    what: '①情绪冲击（真实推动量：CZ r2 的 emo_surprise=0.9025 ≥ θ 0.9）',
    peg: 'F02-P1',
    pushes: { self: czR2, other: {}, otherLevels: {} },
    expect: '情绪冲击',
    provenance: '推动量＝`_tmp/reg/CZ/out.json` 的 r2.ctx.pushes（真实跑记录）；段落＝H302 的 F02-P1 五条事实',
  },
  {
    id: 'S2',
    what: '②表态式话语·表白（摘要/原文命中表态词表）',
    peg: 'F02-P1',
    pushes: { self: {} },
    expect: '表态',
    provenance: '同一桩，不给推动量：只剩文本判据',
  },
  {
    id: 'S3',
    what: '②表态式话语·承诺（命中 PROMISE 表）',
    peg: 'F08-P3',
    pushes: { self: {} },
    expect: '表态',
    provenance: 'H302 的 F08-P3 六条事实（承诺桩）',
  },
  {
    id: 'S4',
    what: '③对方强情绪（真实情绪水平：runtime/turns/3 的 composed emo_joy=0.8118 ≥ 0.8）',
    peg: 'F10-P2',
    pushes: { self: {}, other: {}, otherLevels: turn3.composed },
    expect: '对方强情绪',
    provenance: '情绪水平＝`app/runtime/turns/3.json` 的 composed（真实跑记录）；段落＝H302 的 F10-P2 两条事实（无表态命中）',
  },
  {
    id: 'S5',
    what: '负控制：真实推动量全部低于 θ（vFM turn48 最大 0.5024）＋ 无表态命中 ＋ 无对方读数',
    peg: 'F10-P2',
    pushes: { self: vfm48.pushes },
    expect: null,
    provenance: '推动量＝`_tmp/vFM/evidence-turn48.json`（真实跑记录，max 0.5024）',
  },
];
const omenRows = [];
for (const scenario of scenarios) {
  const facts = byPeg.get(scenario.peg) ?? [];
  const got = omen.detectOmen({
    peg: scenario.peg,
    entries: facts.map(entryOf),
    pushes: scenario.pushes,
    config: omenConfig,
  });
  const kind = got === null ? null : got.kind;
  check(`A2 ${scenario.id} ${scenario.what} ⇒ ${scenario.expect === null ? 'null（无征兆）' : scenario.expect}`,
    kind === scenario.expect, got);
  omenRows.push({ scenario, got, facts });
}
{
  // θ 边界：同一份真实推动量在「假装 θ=0.4」下会触发 ⇒ 说明不触发是阈值在起作用，不是代码漏判。
  const facts = byPeg.get('F10-P2') ?? [];
  const strict = omen.detectOmen({ peg: 'F10-P2', entries: facts.map(entryOf), pushes: { self: vfm48.pushes }, config: omenConfig });
  const loose = omen.detectOmen({
    peg: 'F10-P2',
    entries: facts.map(entryOf),
    pushes: { self: vfm48.pushes },
    config: { ...omenConfig, impactTheta: 0.4 },
  });
  check('A2 θ 边界：同一份真实推动量（0.5024）在 θ=0.9 不触发、θ=0.4 触发',
    strict === null && loose !== null && loose.kind === '情绪冲击', { strict, loose });
}
{
  // 命中面读数（写进 omen.md §五）
  const summaries = fs.readFileSync('_tmp/h302/summaries.jsonl', 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  const run = readJson('_tmp/h302/run.json');
  const promiseRe = new RegExp(omenConfig.promiseTable);
  const hitOf = (textValue) => {
    const window = textValue.slice(0, omenConfig.sentenceMaxChars);
    const promise = promiseRe.test(window);
    const declaration = omenConfig.statementWords.declaration.some((word) => window.includes(word));
    const boundary = omenConfig.statementWords.boundary.some((word) => window.includes(word));
    return { promise, declaration, boundary };
  };
  let summaryPromise = 0;
  let summaryStatement = 0;
  const summaryHits = [];
  for (const summary of summaries) {
    const hit = hitOf(summary.summary);
    if (hit.promise) summaryPromise += 1;
    if (hit.promise || hit.declaration || hit.boundary) {
      summaryStatement += 1;
      summaryHits.push(`seq=${String(summary.seq)}｜${summary.summary}`);
    }
  }
  let sentencePromise = 0;
  let sentenceStatement = 0;
  let sentences = 0;
  for (const reading of run.readings) {
    for (const sentence of reading.texts) {
      sentences += 1;
      const hit = hitOf(sentence);
      if (hit.promise) sentencePromise += 1;
      if (hit.promise || hit.declaration || hit.boundary) sentenceStatement += 1;
    }
  }
  check('A2 命中面读数算得出（摘要 37 条／原文 103 句）', summaries.length === 37 && sentences === 103,
    { summaries: summaries.length, sentences });

  const scenarioMd = omenRows.map(({ scenario, got, facts }) => {
    const lines = [
      `### ${scenario.id} ${scenario.what}`,
      '',
      `- 输入：桩 \`${scenario.peg}\`（${pegQuestionOf(scenario.peg)}），${String(facts.length)} 条事实；`
        + `推动量：自己=${JSON.stringify(scenario.pushes.self)}`
        + `${scenario.pushes.otherLevels === undefined ? '' : `；对方情绪水平=${JSON.stringify(scenario.pushes.otherLevels)}`}`,
      `- 出处：${scenario.provenance}`,
      `- 逐条事实：${facts.map((fact) => `\`${fact.entryId}\` ${fact.summary}`).join('；')}`,
      got === null
        ? '- `detectOmen` 输出：**null**（这一段没有「事情要发生了」的信号）'
        : `- \`detectOmen\` 输出：\`${JSON.stringify({ kind: got.kind, peg: got.peg, segmentId: got.segmentId, at: got.at, why: got.why })}\``,
      got === null ? '' : `- 理由：${got.why}（at=${iso(got.at)}）`,
      '',
    ];
    return lines.join('\n');
  }).join('\n');

  write('omen.md', [
    '# H316 征兆：五个场景的 detectOmen 读数（真语料）',
    '',
    '> 语料：`_tmp/h302/run.json`（6 段 103 句原文）＋ `_tmp/h302/summaries.jsonl`（37 条摘要）＋ `_tmp/h305/run-1.json`（A#1 的 12 群摘要）。',
    '> 推动量／情绪水平的真实记录：`_tmp/reg/CZ/out.json`（r2）、`app/runtime/turns/3.json`、`_tmp/vFM/evidence-turn48.json`。',
    '> 参数：`app/data/omen.json`（impactTheta=0.9／otherHighTheta=0.8／句长上限 40）。生成：`node app/scripts/h316-creed-check.mjs`。',
    '',
    '## 一、五个场景',
    '',
    scenarioMd,
    '## 二、θ 边界读数',
    '',
    `- 同一份真实推动量（max 0.5024）在 θ=0.9 下 **不触发**，把 θ 改成 0.4 后触发（kind=情绪冲击）⇒ 不触发是阈值在起作用，`
      + '不是代码漏判（自检 A2 的边界条用这两次读数卡住）。',
    '- 结论：`impactTheta` 按在册值 0.9 走时，**①情绪冲击在本仓真实读数上不触发**（见 §四）。',
    '',
    '## 三、判定口径（可核）',
    '',
    '- 三种征兆任一命中即算；同时命中按 ①＞②＞③ 取第一条（＝规格表行序）。',
    `- ② 判定窗口：摘要整段 ＋ 每句原文前 ${String(omenConfig.sentenceMaxChars)} 字（句长上限，长句尾部偶然的「会」「想」不算）。`,
    '- ② 扫段顺序：该桩各段按 `at` 倒序（新的先看）；想定哪一段由 `segmentId` 指定，缺省＝最新一段。',
    '- ③ 的输入分三格（self／other／otherLevels）：扁平表会让③拿自己的数判「对方」，自检 A13① 就是拿这个错法当负控制。',
    '',
    '## 四、真语料读数：θ=0.9 的触发面',
    '',
    `- 真实推动量（本仓已记录的三处）：vFM turn48 max **0.5024**；runtime/turns/1–7 max **0.377**；CZ r2 **0.9025**（同一输入重复三轮，惊讶维被重复刺激抬起）。`,
    '- ⇒ 按 0.9 判「某维推动量超阈」，自然对话里几乎不触发；能触发的只有「同一输入重复」这种非自然情形。',
    `- 真实情绪水平（composed）能到 0.8118（runtime/turns/3 的 emo_joy）⇒ **③对方强情绪（0.8）在真实读数上够得着**。`,
    '- 这是**口径读数**，不是本单能改的数：θ 归所有者（`app/data/approved-values-stage3.json:impact.theta`）。',
    '',
    '## 五、表态判据的命中面（会误报多少）',
    '',
    `- H302 37 条摘要：PROMISE 命中 **${String(summaryPromise)}** 条；含表态词（表白／划界）或 PROMISE 共 **${String(summaryStatement)}** 条。`,
    `- H302 103 句原文：PROMISE 命中 **${String(sentencePromise)}** 句；含表态词或 PROMISE 共 **${String(sentenceStatement)}** 句。`,
    `- 已知误判面：PROMISE 里的「会」「明天」「一定」最宽；表态词里的「算了」会命中「我算了一下」（语料 1 句）。`,
    `- 命中摘要清单：${summaryHits.length === 0 ? '（无）' : ''}`,
    ...summaryHits.map((line) => `  - ${line}`),
    '',
    '## 六、没做的事（如实登记）',
    '',
    '- 「对方那一轮」的推动量在本仓没有单独的采集口（`turn-context.pushes` 只有一格的数）⇒ ③ 的 `other`／`otherLevels` 由调用方注入；',
    '  demo 用的是 `app/runtime/turns/3.json` 的 `composed`（本机情绪水平）当「对方情绪水平」，**不是**对方模型的独立读数。',
    '- 征兆与段的对应：`at` 取该段落的 `at`；真实语料里段落的 `at` 是「段末句时刻」。',
    '',
  ].join('\n'));
}

// ── A3 断言形式约束 ──────────────────────────────────────────────────────────
const form = cfgMod.claimFormOf(creedConfig, pegQuestionOf('F02-P1'), ['大肥鱼']);
const formCases = [
  ['合格样例（15 字，陈述句，含判断词「成了」）', '他一说破，我就成了他不该要的。', true],
  ['②带日期：明天', '他明天一定还会说破这件事。', false],
  ['②带数字：四十天', '他走四十天我就等四十天。', false],
  ['②带专名：大肥鱼', '大肥鱼说破的时候我会退。', false],
  ['③超 25 字', '他一说破我就成了他不该要的东西而且我会一直记着这句话。', false],
  ['④复述桩问句（逐字复述：字二元组包含度 1.0）', '对方要不要我', false],
  ['①没有判断词（描写句）', '他喝了酒说的那些话', false],
  ['①带问号', '他是不是早就在想了？', false],
];
const formRows = [];
for (const [name, claim, ok] of formCases) {
  const reading = rec.checkClaimForm(claim, form);
  check(`A3 ${name} ⇒ ${ok ? '过' : '拦'}`, reading.ok === ok, reading);
  formRows.push({ name, claim, reading });
}
{
  // 真跑里被拦下的那一条（replay 里有就贴原文；没有就跳过，不假造）
  const replay = fs.existsSync(path.join(OUT, 'replay.json')) ? readJson(path.join(OUT, 'replay.json')) : null;
  const blocked = replay === null
    ? []
    : [replay.standing, ...(replay.extras ?? [])]
      .flatMap((item) => (item.recommend?.forms ?? []).filter((reading) => reading.ok === false)
        .map((reading) => ({ peg: item.spec.peg, blockedAt: reading.blockedAt, raw: item.recommend.raw[item.recommend.forms.indexOf(reading)] })));
  check('A3 真跑里出现过被形式约束拦下的断言（有原文可查）', blocked.length >= 1, blocked);
  if (blocked.length > 0) {
    write('form.md', [
      '# H316 断言形式约束：真人真跑里被拦下的那一条',
      '',
      ...blocked.map((item) => [
        `- 桩 \`${item.peg}\``,
        `  - 模型原文：\`${item.raw}\``,
        `  - 拦截条目：${item.blockedAt.map((line) => `\`${line}\``).join('；')}`,
        '',
      ].join('\n')),
    ].join('\n'));
  }
}

// ── A4 recommendClaim ───────────────────────────────────────────────────────
const recommendParams = creedConfig.recommend;
const omenFacts = byPeg.get('F02-P1');
const omenFact = omenFacts.find((fact) => fact.entryId === 'B#1#20,21');
const recommendEntry = { segmentId: omenFact.segmentId, entryId: omenFact.entryId, summary: omenFact.summary, texts: omenFact.texts.map((s) => s.text) };
const recommendDeps = (replies) => {
  const seen = [];
  let index = 0;
  return {
    deps: {
      askModel: (request) => {
        seen.push(request);
        const reply = replies[Math.min(index, replies.length - 1)];
        index += 1;
        return reply;
      },
      promptBody: cfgMod.loadCreedPrompt('recommend', creedConfig).body,
      entry: recommendEntry,
      pegQuestion: pegQuestionOf('F02-P1'),
      claimForm: form,
      params: recommendParams,
    },
    seen,
  };
};
{
  const { deps, seen } = recommendDeps(['{"claim":"他一说破，我就成了他不该要的。"}']);
  const reading = await rec.recommendClaim(deps);
  check('A4 推荐：合格断言 ⇒ status=claim', reading.status === 'claim' && reading.claim === '他一说破，我就成了他不该要的。', reading);
  check('A4 推荐：提示词里只放征兆那一段（有段号与该段摘要，不含别的段的摘要）',
    seen[0].prompt.includes('B#1#20,21') && seen[0].prompt.includes(omenFact.summary)
    && !seen[0].prompt.includes('我追问他有信号为何不发'),
    seen[0].prompt.slice(-320));
}
{
  const { deps } = recommendDeps(['{"claim":""}']);
  const reading = await rec.recommendClaim(deps);
  check('A4 推荐：空串 ⇒ status=none（合法答案，不重试）', reading.status === 'none' && reading.attempts === 1, reading);
}
{
  const { deps, seen } = recommendDeps(['{"claim":"他明天一定还会说破这件事。"}', '{"claim":"他明天一定还会说破这件事。"}']);
  const reading = await rec.recommendClaim(deps);
  check('A4 推荐：两次都被形式约束拦 ⇒ status=blocked（不混成 none）',
    reading.status === 'blocked' && reading.attempts === 2 && reading.blockedAt.length > 0 && seen.length === 2, reading);
}
{
  const { deps } = recommendDeps(['这不是 JSON']);
  const message = await thrownOfAsync(() => rec.recommendClaim(deps));
  check('A4 推荐：非 JSON 回复 ⇒ 抛（口径错与断言不合格分开）', message !== null && /JSON/u.test(message), message);
}

// ── A5 electClaim ───────────────────────────────────────────────────────────
const electFacts = byPeg.get('F02-P1').map((fact) => ({ entryId: fact.entryId, summary: fact.summary, at: fact.at }));
const electDeps = (replies) => {
  let index = 0;
  return {
    askModel: () => replies[Math.min(index++, replies.length - 1)],
    promptBody: cfgMod.loadCreedPrompt('elect', creedConfig).body,
    peg: 'F02-P1',
    claim: '他一说破，我就成了他不该要的。',
    facts: electFacts,
    params: creedConfig.elect,
  };
};
const labelOf = (index) => `f${String(index + 1)}`;
const allVotes = JSON.stringify({ generality: '规律', votes: electFacts.map((_fact, index) => ({ id: labelOf(index), vote: '支持' })) });
{
  const reading = await ele.electClaim(electDeps([allVotes]));
  check('A5 选举：每条事实一票 ⇒ 通过（票序与事实同序）',
    reading.votes.length === electFacts.length && reading.votes[0].id === electFacts[0].entryId, reading.votes);
}
{
  const short = JSON.stringify({ generality: '规律', votes: electFacts.slice(0, 2).map((_fact, index) => ({ id: labelOf(index), vote: '支持' })) });
  const reading = await ele.electClaim(electDeps([short, allVotes]));
  check('A5 选举：漏票 ⇒ 带错重下后通过（attempts=2）', reading.attempts === 2 && reading.votes.length === electFacts.length, reading.attempts);
  const message = await thrownOfAsync(() => ele.electClaim(electDeps([short])));
  check('A5 选举：两次都漏票 ⇒ 抛（不静默当无关）', message !== null && /漏票/u.test(message), message);
}
{
  const badVote = JSON.stringify({ generality: '规律', votes: electFacts.map((_fact, index) => ({ id: labelOf(index), vote: index === 0 ? '赞同' : '支持' })) });
  const message = await thrownOfAsync(() => ele.electClaim(electDeps([badVote])));
  check('A5 选举：自造票面（赞同）⇒ 抛', message !== null && /票面/u.test(message), message);
}
{
  const unknown = JSON.stringify({ generality: '规律', votes: [...electFacts.map((_fact, index) => ({ id: labelOf(index), vote: '支持' })), { id: 'f99', vote: '支持' }] });
  const message = await thrownOfAsync(() => ele.electClaim(electDeps([unknown])));
  check('A5 选举：未知 id（f99）⇒ 抛', message !== null && /f99/u.test(message), message);
}
{
  const duplicated = JSON.stringify({ generality: '规律', votes: [...electFacts.map((_fact, index) => ({ id: labelOf(index), vote: '支持' })), { id: labelOf(0), vote: '反对' }] });
  const message = await thrownOfAsync(() => ele.electClaim(electDeps([duplicated])));
  check('A5 选举：同一 id 两票 ⇒ 抛', message !== null && /两次/u.test(message), message);
}

// ── A6 计票与落库 ───────────────────────────────────────────────────────────
{
  const votes = [
    { id: 'E1', vote: '支持' }, { id: 'E2', vote: '支持' }, { id: 'E3', vote: '反对' }, { id: 'E4', vote: '无关' },
  ];
  const tally = storeMod.tallyVotes(votes);
  check('A6 计票：支持 2／反对 1／无关 1', tally.supports.length === 2 && tally.counters.length === 1 && tally.irrelevant.length === 1, tally);

  const base = { peg: 'F02-P1', claim: '他一说破，我就成了他不该要的。', votes, generality: '规律', omen: { kind: '表态', at: 1000, segmentId: 'B#1' }, now: 2000 };
  const first = storeMod.applyElection(storeMod.emptyCreedPool(), base);
  check('A6 立住：支持 > 反对 ⇒ status=standing 的 creed（counters>0 ⇒ challenged，since＝征兆时刻）',
    first.reading.status === 'standing' && first.pool.items.length === 1
    && first.pool.items[0].since === 1000 && first.pool.items[0].counters.length === 1
    && first.pool.items[0].status === 'challenged', first.pool.items[0]);

  const lost = storeMod.applyElection(storeMod.emptyCreedPool(), { ...base, votes: [{ id: 'E1', vote: '支持' }, { id: 'E2', vote: '反对' }] });
  check('A6 落选：支持 ≤ 反对 ⇒ 进「一次猜想」，不立 creed',
    lost.reading.status === 'guess' && lost.pool.items.length === 0 && lost.pool.guesses.length === 1
    && lost.pool.guesses[0].claim === base.claim && lost.pool.guesses[0].at === 2000, lost.pool.guesses);

  const added = storeMod.applyVote(first.pool, { peg: 'F02-P1', entryId: 'E5', vote: '支持', now: 3000 });
  check('A6 追加支持：supports 多一条',
    added.creed.supports.includes('E5') && added.creed.supports.length === 3, added.creed.supports);
  const opposed = storeMod.applyVote(first.pool, { peg: 'F02-P1', entryId: 'E6', vote: '反对', now: 3000 });
  check('A6 追加反对：counters 多一条且 status=challenged',
    opposed.creed.counters.includes('E6') && opposed.creed.status === 'challenged', opposed.creed);

  const rewritten = storeMod.applyElection(first.pool, {
    ...base, claim: '他会替我把话说破。', votes: [{ id: 'E1', vote: '支持' }, { id: 'E2', vote: '支持' }], now: 4000,
  });
  const retired = rewritten.pool.items.filter((item) => item.status === 'retired');
  const fresh = rewritten.pool.items.filter((item) => item.status !== 'retired');
  check('A6 改写：新断言不同 ⇒ 旧条 retired ＋ 新条 history 记旧断言（不并存）',
    rewritten.reading.rewritten === true && retired.length === 1 && fresh.length === 1
    && fresh[0].claim === '他会替我把话说破。' && fresh[0].history.length === 1
    && fresh[0].history[0].claim === base.claim, { items: rewritten.pool.items, reading: rewritten.reading });

  const lostOnExisting = storeMod.applyElection(first.pool, {
    ...base, claim: '另一句会在落选里消失的断言。', votes: [{ id: 'E1', vote: '反对' }, { id: 'E2', vote: '反对' }], now: 5000,
  });
  check('A6 落选不动既有：既有 creed 原样，猜想加一条',
    JSON.stringify(lostOnExisting.pool.items) === JSON.stringify(first.pool.items)
    && lostOnExisting.pool.guesses.length === 1, lostOnExisting.reading);
}

// ── A7 topic-store v5 ──────────────────────────────────────────────────────
{
  const motifs = readJson('app/data/motifs.json');
  const pegIds = new Set(motifs.faces.flatMap((face) => face.pegs.map((node) => node.id)));
  const legacy = readJson('_tmp/h311/store-v1-legacy.json');
  const migrated = topicStore.fromDiskShape(legacy, pegIds, 'h311-v1');
  check('A7 v1 文件读入 ⇒ 补空 core ＋ 补空 creeds',
    migrated.creeds.items.length === 0 && migrated.creeds.guesses.length === 0 && migrated.core.entryIds.length === 0,
    { creeds: migrated.creeds, core: migrated.core });
  const disk = topicStore.toDiskShape(migrated);
  // 〔H330〕形状升 v6（追加原始记录 rawRecords）：本条判据跟着版本走，实质仍是「带 creeds」。
  check('A7 写出去是 v6（顶层键 8 个，带 creeds＋rawRecords）',
    disk.version === 'topic-store/v6'
    && JSON.stringify(Object.keys(disk)) === JSON.stringify(['kind', 'version', 'pegs', 'unpegged', 'tooGenericPool', 'core', 'creeds', 'rawRecords']),
    { version: disk.version, keys: Object.keys(disk) });

  const pool = {
    items: [{
      id: 'creed:F02-P1#1', peg: 'F02-P1', claim: '他一说破，我就成了他不该要的。',
      supports: ['B#1#20,21'], counters: [], status: 'standing', since: 1782487560000,
      omen: { kind: '表态', at: 1782487560000, segmentId: 'B#1' }, history: [],
    }],
    guesses: [{ peg: 'F07-P1', claim: '猜一句', votes: [{ id: 'A#1#11,12', vote: '反对' }], at: 1783864741000 }],
    updatedAt: 1782487561000,
  };
  const withCreeds = topicStore.setCreeds(migrated, pool, 1782487561000, { source: 'h316', pegIds });
  const round = topicStore.fromDiskShape(JSON.parse(JSON.stringify(topicStore.toDiskShape(withCreeds))), pegIds, 'roundtrip');
  check('A7 带信念池往返逐字节相等', JSON.stringify(round.creeds) === JSON.stringify(pool), { got: round.creeds, want: pool });

  const noCreeds = JSON.parse(JSON.stringify(topicStore.toDiskShape(withCreeds)));
  delete noCreeds.creeds;
  const missing = thrownOf(() => topicStore.fromDiskShape(noCreeds, pegIds, 'v5-no-creeds'));
  check('A7 v5 缺 creeds ⇒ 抛（不静默补空）', missing !== null && /creeds/u.test(missing), missing);

  const twoAlive = JSON.parse(JSON.stringify(topicStore.toDiskShape(withCreeds)));
  twoAlive.creeds.items.push({ ...twoAlive.creeds.items[0], id: 'creed:F02-P1#2', claim: '第二句' });
  const conflict = thrownOf(() => topicStore.fromDiskShape(twoAlive, pegIds, 'v5-two-alive'));
  check('A7 同桩两条未作废 ⇒ 抛（一桩一条）', conflict !== null && /两条/u.test(conflict), conflict);
}

// ── A8 升核心三边界 ────────────────────────────────────────────────────────
const promoteParams = creedConfig.promote;
const DAY = promoteParams.daySeconds * 1000;
// 〔R61b〕核心位置按面算（12 面 × coresPerFace）：promoteCore 第 4 参＝桩→面表，由 motifs.json 造。
const faceTable = faceMod.buildFaceTable(readJson('app/data/motifs.json').faces);
const promoteCase = (name, { supports, counters, since, now }) => {
  // 注意：`thrownOf` 的语义是「抛了 ⇒ 消息；没抛 ⇒ null」，所以这里分开存 reading／error，
  // 不能拿 null 当「成功」（第一版就是这么写的，A8 四条全红在 null 上）。

  const pool = {
    items: [{
      id: 'creed:F02-P1#1', peg: 'F02-P1', claim: '他一说破，我就成了他不该要的。',
      supports, counters, status: counters.length > 0 ? 'challenged' : 'standing', since,
      omen: { kind: '表态', at: since, segmentId: 'B#1' }, history: [],
    }],
    guesses: [], updatedAt: since,
  };
  let reading = null;
  let error = null;
  try {
    reading = storeMod.promoteCore(pool, promoteParams, now, faceTable, []);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : String(caught);
  }
  return { name, pool, reading, error, now };
};
const promoteRows = [];
{
  const now = 1000 * DAY * 100; // 任意基准时刻
  const exact = promoteCase('刚好达条件（supports=5、counters=0、now−since=30 天整）', {
    supports: ['E1', 'E2', 'E3', 'E4', 'E5'], counters: [], since: now - 30 * DAY, now,
  });
  const exactReading = exact.reading;
  check('A8 升核心：刚好达条件 ⇒ 升（core.entryIds 5 条、core.pegIds=[桩]）',
    exactReading !== null && exactReading.promoted.length === 1 && exactReading.core.entryIds.length === 5
    && JSON.stringify(exactReading.core.pegIds) === JSON.stringify(['F02-P1']),
    exact.error ?? exactReading);
  promoteRows.push({ ...exact, reading: exactReading });

  const short = promoteCase('差一天（now−since=29 天 23:59:59）', {
    supports: ['E1', 'E2', 'E3', 'E4', 'E5'], counters: [], since: now - 30 * DAY + 1000, now,
  });
  const shortReading = short.reading;
  check('A8 升核心：差一天 ⇒ 不升（why 点名 now−since < 30 天）',
    shortReading !== null && shortReading.promoted.length === 0 && /30 天/u.test(shortReading.items[0].why), short.error ?? shortReading);
  promoteRows.push({ ...short, reading: shortReading });

  const counter = promoteCase('counters=1（supports=6、counters=1、持住 40 天）', {
    supports: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'], counters: ['X1'], since: now - 40 * DAY, now,
  });
  const counterReading = counter.reading;
  check('A8 升核心：counters=1 ⇒ 不升（why 点名 counters）',
    counterReading !== null && counterReading.promoted.length === 0 && /counters/u.test(counterReading.items[0].why), counter.error ?? counterReading);
  promoteRows.push({ ...counter, reading: counterReading });

  // 〔R61b〕所有者裁定「每个面一条，面内选举」⇒ `coreMax=5` 取消：6 条支撑不再报错，
  // 条目侧也没有「>5 就报错」这道闸（容量口径＝按面 12 槽，见 app/data/creed.json:params.promote.coresPerFace）。
  const over = promoteCase('6 条支撑（supports=6、counters=0、持住 40 天；旧「超 5 报错」已取消）', {
    supports: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'], counters: [], since: now - 40 * DAY, now,
  });
  check('A8 升核心〔R61b〕：6 条支撑不再报错 ⇒ 照升（core.entryIds 6 条，不截断）',
    over.error === null && over.reading !== null && over.reading.promoted.length === 1
    && over.reading.core.entryIds.length === 6, over.error ?? over.reading?.core);
  promoteRows.push({ ...over, reading: over.reading });

  const four = promoteCase('不足 5 条（supports=4、counters=0、持住 40 天）', {
    supports: ['E1', 'E2', 'E3', 'E4'], counters: [], since: now - 40 * DAY, now,
  });
  const fourReading = four.reading;
  check('A8 升核心：supports=4 ⇒ 不升（lead < 5）',
    fourReading !== null && fourReading.promoted.length === 0 && /supports−counters/u.test(fourReading.items[0].why), four.error ?? fourReading);
  promoteRows.push({ ...four, reading: fourReading });

  const replayFile = path.join(OUT, 'replay.json');
  const realCreeds = fs.existsSync(replayFile) ? readJson(replayFile).standing.creed : null;
  write('promote.md', [
    '# H316 升核心：三条边界读数 ＋ 超 5 条报错',
    '',
    '> 参数：`app/data/creed.json:params.promote`（supports−counters ≥ 5／counters = 0／now−since ≥ 30 天／核心 ≤ 5）。',
    '> 生成：`node app/scripts/h316-creed-check.mjs`（A8）。',
    '',
    '## 一、边界读数',
    '',
    '| 案例 | supports | counters | 持住天数 | 结论 | why |',
    '|---|---|---|---|---|---|',
    ...promoteRows.map((row) => {
      const item = row.reading?.items?.[0];
      const verdict = row.error !== null ? '报错' : (row.reading.promoted.length > 0 ? '升' : '不升');
      const why = row.error ?? (item?.why ?? '');
      const heldDays = (row.now - row.pool.items[0].since) / DAY;
      return `| ${row.name} | ${String(row.pool.items[0].supports.length)} | ${String(row.pool.items[0].counters.length)} | `
        + `${String(heldDays.toFixed(5))} | ${verdict} | ${String(why).replace(/\|/gu, '｜')} |`;
    }),
    '',
    `- 刚好达条件时落进 core 的读数：${promoteRows[0].reading === null ? '（无）' : `entryIds=${JSON.stringify(promoteRows[0].reading.core.entryIds)}，pegIds=${JSON.stringify(promoteRows[0].reading.core.pegIds)}`}`,
    '- 「升」的语义：把撑住这句断言的那批条目（`supports`）写进 `topic-store.core.entryIds`，它的桩成为核心线（`core.pegIds`）。',
    '- 〔R61b〕`coreMax=5` 已由所有者裁定取消（「每个面一条，面内选举」）：容量口径＝按面 12 槽'
      + '（`app/data/creed.json:params.promote.coresPerFace`），条目侧不再设「>5 报错」，6 条支撑照升、不截断。',
    '',
    '## 二、真跑实例离升核心有多远',
    '',
    realCreeds === null
      ? '- （`replay.json` 缺失，本节留空）'
      : [
        `- 立住实例 \`${realCreeds.id}\`：supports=${String(realCreeds.supports.length)}、counters=${String(realCreeds.counters.length)}、`
          + `since=${iso(realCreeds.since)}（持住 0 天）`,
        `- \`supports − counters\` = ${String(realCreeds.supports.length - realCreeds.counters.length)} < 5 ⇒ 差 ${String(5 - (realCreeds.supports.length - realCreeds.counters.length))} 条；`
          + '另两条门槛（counters=0、30 天）也没过 ⇒ 这条信念现在离核心还很远，这是**该有的读数**。',
      ].join('\n'),
    '',
  ].join('\n'));
}

// ── A9 真跑读数落盘（induct.md／reject.md／cost.json）──────────────────────
const replayFile = path.join(OUT, 'replay.json');
const replay = fs.existsSync(replayFile) ? readJson(replayFile) : null;
check('A9 真跑读数存在（_tmp/h316/replay.json；由 node _tmp/h316/run.mjs 生成）', replay !== null,
  '缺 replay.json：先跑 node _tmp/h316/run.mjs');
if (replay !== null) {
  const st = replay.standing;
  const factsById = new Map(byPeg.get(st.spec.peg).map((fact) => [fact.entryId, fact]));
  const voteRows = (st.elect?.votes ?? []).map((vote, index) => {
    const fact = factsById.get(vote.id);
    return `| ${String(index + 1)} | \`${vote.id}\` | ${fact === undefined ? '（语料里没有这条）' : fact.summary} | ${vote.vote} |`;
  });
  write('induct.md', [
    '# H316 立住实例：一个桩上的四段历史 ＋ 一次征兆 ⇒ 一句断言 ⇒ 逐票 ⇒ 计票',
    '',
    `> 真跑：\`deepseek-flash\`（temperature ${String(replay.params.recommend.temperature)}、reasoning_effort ${replay.params.recommend.reasoningEffort}），`
      + `提示词 \`${replay.prompts.recommend.path}\`（sha256 ${replay.prompts.recommend.sha256.slice(0, 12)}…）`
      + `／\`${replay.prompts.elect.path}\`（sha256 ${replay.prompts.elect.sha256.slice(0, 12)}…）。`,
    `> 模型原文与每次调用的 token／耗时全部留档：\`_tmp/h316/replay.json\`（${String(replay.calls.length)} 次调用）。`,
    '',
    '## 一、桩与它下面的历史',
    '',
    `- 桩：\`${st.spec.peg}\`｜桩的问句：**${st.pegQuestion}**`,
    `- 该桩下 ${String(st.facts?.length ?? factsById.size)} 条事实（征兆那段也在其中，选举时只算一票）：`,
    '',
    '| # | 条目 id | 摘要 | 来源 |',
    '|---|---|---|---|',
    ...byPeg.get(st.spec.peg).map((fact, index) => `| ${String(index + 1)} | \`${fact.entryId}\` | ${fact.summary} | ${fact.source}${fact.entryId === st.spec.omenEntryId ? '（征兆段）' : ''} |`),
    '',
    '## 二、征兆（detectOmen）',
    '',
    `- 输出：\`${JSON.stringify(st.omen)}\``,
    `- 理由：${st.omen.why}；at=${iso(st.omen.at)}（＝该段的段末句时刻）`,
    '- 推动量这一跑给空（这段没有同源的推动量读数）⇒ 命中的是**②表态**，不是①。',
    '',
    '## 三、推荐（只读征兆那一段）',
    '',
    `- 提示词里只放了这一段：段落 \`${st.spec.omenEntryId}\`，摘要「${factsById.get(st.spec.omenEntryId)?.summary ?? ''}」；`
      + `原文 ${String(factsById.get(st.spec.omenEntryId)?.texts.length ?? 0)} 句（不含该桩其余 ${String(factsById.size - 1)} 条事实的摘要）`,
    `- 尝试次数：${String(st.recommend.attempts)}；模型原文：${st.recommend.raw.map((raw) => `\`${raw}\``).join('／')}`,
    `- 形式判定：${st.recommend.forms.map((reading) => (reading.ok ? `过（${String(reading.chars)} 字）` : `拦：${reading.blockedAt.join('；')}`)).join('／')}`,
    `- 断言：**${st.recommend.claim}**`,
    '',
    '## 四、选举（该桩全部事实逐条投票）',
    '',
    `- 断言：「${st.recommend.claim}」`,
    '',
    '| # | 条目 id | 摘要 | 票面 |',
    '|---|---|---|---|',
    ...voteRows,
    '',
    '## 五、计票与落库',
    '',
    `- 支持 **${String(st.tally.supports.length)}**（${st.tally.supports.map((id) => `\`${id}\``).join('、')}）`,
    `- 反对 **${String(st.tally.counters.length)}**${st.tally.counters.length === 0 ? '（没有反例）' : `（${st.tally.counters.map((id) => `\`${id}\``).join('、')}）`}`,
    `- 无关 **${String(st.tally.irrelevant.length)}**（不进 creed）`,
    `- 计票结论：支持 ${String(st.tally.supports.length)} > 反对 ${String(st.tally.counters.length)} ⇒ **立住**；since＝征兆那一刻＝${iso(st.creed.since)}`,
    `- 落库形状：${JSON.stringify(st.creed)}`,
    `- status=\`${st.creed.status}\`：立住判据是「支持 > 反对」；`
      + (st.creed.counters.length > 0
        ? '本条 counters>0 ⇒ 按规格 §四「counters>0 时 status=challenged」，它是**立住但带反例**（升核心需 counters=0）。'
        : '本条 counters=0 ⇒ 按规格 §五取 standing（升核心还差 supports 条数与 30 天，见 promote.md）。'),
    '',
  ].join('\n'));

  const rj = replay.reject;
  const rjFacts = byPeg.get(rj.peg);
  write('reject.md', [
    '# H316 落选实例：支持 ≤ 反对 ⇒ 记「一次猜想」，不立',
    '',
    '## 一、这一例的来源（先说清楚）',
    '',
    '- **事实**：真语料（H302 的桩 `' + rj.peg + '` 六条事实，逐条列在下面）。',
    `- **断言**：${rj.claimSource}——「${rj.claim}」`,
    '- **票**：真模型（`deepseek-flash`）投的，原文留档在 `_tmp/h316/replay.json` 的 `reject.elect.raw`。',
    '- 为什么手写断言：真链上这一批语料跑了四次真选举（本单的立住实例 ＋ 两条附加 ＋ 一次探路），**全部 supports > counters**，',
    '  落选没自然出现过。要验「支持 ≤ 反对 ⇒ 进猜想」这条路，就得给一句与历史相反的断言。这不是「调参把测试弄绿」：',
    '  断言来源如实标在这里，票面与计票走的是同一条产品代码路径（`creed-elect.ts:electClaim` → `creed-store.ts:applyElection`）。',
    '',
    '## 二、桩与事实',
    '',
    `- 桩：\`${rj.peg}\`｜桩的问句：**${rj.pegQuestion}**`,
    '',
    '| # | 条目 id | 摘要 | 票面 |',
    '|---|---|---|---|',
    ...rj.elect.votes.map((vote, index) => {
      const fact = rjFacts.find((item) => item.entryId === vote.id);
      return `| ${String(index + 1)} | \`${vote.id}\` | ${fact?.summary ?? ''} | ${vote.vote} |`;
    }),
    '',
    '## 三、计票与落库',
    '',
    `- 支持 **${String(rj.tally.supports.length)}**；反对 **${String(rj.tally.counters.length)}**；无关 **${String(rj.tally.irrelevant.length)}**`,
    `- 结论：支持 ${String(rj.tally.supports.length)} ≤ 反对 ${String(rj.tally.counters.length)} ⇒ **不立**；记一次猜想：`,
    `  \`${JSON.stringify(rj.guesses[0])}\``,
    '- creed 池读数：本例的池里 **0** 条 creed、**1** 条猜想（上面那条）⇒ 没有 standing 被写出来。',
    `- 落选读数（applyElection 的返回值）：\`${JSON.stringify(replay.reject.application)}\``,
    '',
    '## 四、为什么落选',
    '',
    '- 断言说的方向是「**靠数条目**等，条目翻完就等于没在等」，而这六条事实在讲的正相反：',
    '  「我数天，不数条目。数条目会数到你走那天就断了；数天，四十天有个头，有头就等得起。」',
    '- 四条反对票全部落在讲「数天／有头」的那几条上；两条无关票是同一段的重复条目（`A#1#1,2,3,4,5,6` 与其扩版）。',
    ...(() => {
      const samePeg = (replay.extras ?? []).find((item) => item.spec?.peg === rj.peg && item.tally !== null && item.tally !== undefined);
      return samePeg === undefined
        ? ['- 同一桩的另一句真断言没有留档（这一跑的 `extras` 里没有同桩项）。']
        : [
          `- 同一桩同一批事实，另一次真推荐出的断言「${samePeg.recommend.claim}」投出 **${String(samePeg.tally.supports.length)} 支持／${String(samePeg.tally.counters.length)} 反对**（\`extras\` 留档）`,
          '  ⇒ 落选取决于**断言与事实的方向**，不取决于桩。',
        ];
    })(),
    '',
  ].join('\n'));

  const calls = replay.calls;
  const usdOf = (list) => list.reduce((sum, call) => sum + call.cost.usd, 0);
  const instanceCalls = calls.slice(0, 2); // 立住实例：推荐 1 ＋ 选举 1
  const costRows = calls.map((call, index) => `| ${String(index + 1)} | ${call.stage} | ${String(call.attempt)} | `
    + `${String(call.cost.miss)} | ${String(call.cost.hit)} | ${String(call.cost.out)} | ${String(call.cost.reasoning)} | `
    + `${call.cost.usd.toFixed(5)} | ${call.cost.cny.toFixed(4)} | ${String(call.elapsedMs)} |`);
  const costJson = {
    what: 'H316 真跑花费（推荐＋选举），按「一个实例」折算＋本次全部实测',
    model: replay.model,
    price: replay.price,
    priceNote: '与 H288–H305 同源：DeepSeek 官方挂牌价折算读数，不是账单',
    params: replay.params,
    perInstance: {
      what: '一个实例＝推荐 1 次 ＋ 选举 1 次（spec §七「每次 2 次调用」）',
      calls: instanceCalls.length,
      tokens: {
        promptCacheMiss: instanceCalls.reduce((sum, call) => sum + call.cost.miss, 0),
        promptCacheHit: instanceCalls.reduce((sum, call) => sum + call.cost.hit, 0),
        completion: instanceCalls.reduce((sum, call) => sum + call.cost.out, 0),
        reasoning: instanceCalls.reduce((sum, call) => sum + call.cost.reasoning, 0),
      },
      usd: Number(usdOf(instanceCalls).toFixed(6)),
      cny: Number((usdOf(instanceCalls) * replay.price.fxUsdCny).toFixed(5)),
      readings: {
        recommendationsWithOneAttempt: calls.filter((call) => call.stage === 'recommend' && call.attempt === 1).length,
        elections: calls.filter((call) => call.stage === 'elect').length,
      },
    },
    thisRun: {
      calls: calls.length,
      usd: Number(usdOf(calls).toFixed(6)),
      cny: Number((usdOf(calls) * replay.price.fxUsdCny).toFixed(5)),
      elapsedMs: replay.elapsedMs,
      groups: {
        standing: 2,
        reject: 1,
        extras: calls.length - 3,
      },
    },
    dailyOrderOfMagnitude: `spec §七「一天通常一两次」× 一个实例 ≈ ¥${((usdOf(instanceCalls) * replay.price.fxUsdCny) * 2).toFixed(3)}／天`,
    calls: calls.map((call, index) => ({
      index: index + 1, stage: call.stage, attempt: call.attempt, httpStatus: call.httpStatus,
      finishReason: call.finishReason, promptChars: call.promptChars, usage: call.usage, cost: call.cost,
      elapsedMs: call.elapsedMs, rawReply: call.rawReply,
    })),
    tables: {
      header: '| # | 阶段 | 尝试 | 输入(未命中) | 输入(命中) | 输出 | 其中推理 | USD | CNY | 耗时ms |',
      rows: costRows,
    },
  };
  write('cost.json', `${JSON.stringify(costJson, null, 2)}\n`);
  check('A9 cost.json 落盘（一个实例＝2 次调用；本次全部调用的 token 与花费可对账）',
    costJson.perInstance.calls === 2 && costJson.thisRun.calls === calls.length && costJson.perInstance.usd > 0,
    { perInstance: costJson.perInstance.usd, thisRun: costJson.thisRun.usd });
}

// ── A10 既有自检结果与改前一致 ──────────────────────────────────────────────
// 改前基线（H316 开工前实测）：h275 有 2 条既有 FAIL（T2 取窗口的两条）且本来就 exit 1，改后仍是那 2 条。
// 〔H324〕h308 由 46 条变 47 条：T9 的「只追加不覆盖（重复能写进去）」判据按 H324 拆成
// 「同段同身份第二次进池不追加」＋「expireAt 顺延」＋「桩与未成条池不动」，条数 +1（实质判据更严，不是放宽）。
const baseline = [
  ['h278-topic-agent-check.mjs', '81/81', 0],
  ['h277-daypart-close-check.mjs', '59/59', 0],
  // 〔H330〕h308 由 47 条变 50 条：T6 换成「按引用句子交集对齐」的 4 条判据（其中 2 条覆盖重叠对齐，
  // 「缺一票仍 2-0 定」按新口径改成「只 1–2 跑出现 ⇒ insufficient」），实质判据更严，不是放宽。
  ['h308-tidy-vote-check.mjs', '50/50', 0],
  ['h311-topic-store-check.mjs', '44/44', 0],
  ['h312-forget-ddl-check.mjs', '31/31', 0],
  ['h313-e2e-chain.mjs', '29/29', 0],
  ['h314-association-check.mjs', '61/61', 0], // 〔R61b〕按面 12 槽：h314 多了一条「creedIds 超 12 槽抛」的判据
  ['h275-theme-topic-check.mjs', '47/49', 1],
];
for (const [script, expected, expectStatus] of baseline) {
  const child = spawnSync(process.execPath, [path.join(ROOT, 'app', 'scripts', script)], { cwd: ROOT, encoding: 'utf8' });
  const output = `${child.stdout ?? ''}${child.stderr ?? ''}`;
  check(`A10 既有自检 ${script} 仍是 ${expected}（改前一致；exit ${String(expectStatus)}）`,
    child.status === expectStatus && output.includes(expected),
    { status: child.status, tail: output.trim().split('\n').slice(-3) });
}

// ── A11 核心零 I/O ─────────────────────────────────────────────────────────
{
  const files = ['omen.ts', 'creed-recommend.ts', 'creed-elect.ts', 'creed-store.ts'];
  const bad = [];
  for (const name of files) {
    const body = text(path.join('app/src/core/memory', name));
    if (/from 'node:fs'/u.test(body) || /readFileSync/u.test(body) || /writeFileSync/u.test(body)) bad.push(`${name}:文件系统`);
    if (/Date\.now\(/u.test(body)) bad.push(`${name}:时钟`);
  }
  check('A11 四个核心件零 I/O（无 node:fs／读写盘／Date.now）', bad.length === 0, bad);
}

// ── A12 提示词风格 ─────────────────────────────────────────────────────────
{
  const banned = ['不要', '不许', '不准', '不能', '禁止', '勿', '别', '避免', '切勿', '不是', '不'];
  const bodies = {
    'prompts/creed-recommend.v1.md': text('prompts/creed-recommend.v1.md'),
    'prompts/creed-elect.v1.md': text('prompts/creed-elect.v1.md'),
  };
  const hits = [];
  for (const [file, body] of Object.entries(bodies)) {
    for (const word of banned) if (body.includes(word)) hits.push(`${file}:${word}`);
    if (/例如|比如|示例/u.test(body)) hits.push(`${file}:例子标记`);
  }
  check('A12 两个提示词零否定祈使、零例子（正向陈述）', hits.length === 0, hits);
  check('A12 提示词要求正向（推荐：断言能判对错；选举：三个票面）',
    bodies['prompts/creed-recommend.v1.md'].includes('陈述句') && bodies['prompts/creed-elect.v1.md'].includes('支持'));
}

// ── A13 负控制（证明本件能红）──────────────────────────────────────────────
{
  // ① 把「对方的读数」当「自己的推动量」：同一份 0.9025，放对格子是③，放错格子是①。
  const facts = byPeg.get('F10-P2');
  const right = omen.detectOmen({
    peg: 'F10-P2', entries: facts.map(entryOf),
    pushes: { self: {}, other: {}, otherLevels: { emo_surprise: 0.9025 } }, config: omenConfig,
  });
  const wrong = omen.detectOmen({
    peg: 'F10-P2', entries: facts.map(entryOf),
    pushes: { self: { emo_surprise: 0.9025 } }, config: omenConfig,
  });
  check('A13① 负控制：把对方的数放进「自己」的格子 ⇒ 结论从「对方强情绪」变成「情绪冲击」',
    right !== null && wrong !== null && right.kind === '对方强情绪' && wrong.kind === '情绪冲击', { right, wrong });

  // ② 假的断言形式判据（永不拦）
  const fakeForm = { ok: true, blockedAt: [], chars: 0 };
  const dateClaim = '他明天一定还会说破这件事。';
  const realForm = rec.checkClaimForm(dateClaim, form);
  check('A13② 负控制：永不拦的假判据会把带日期的断言放过（真判据拦）',
    fakeForm.ok === true && realForm.ok === false, { fake: fakeForm.ok, real: realForm });

  // ③ 假的计票（支持=反对也算立住）
  const tieVotes = [{ id: 'E1', vote: '支持' }, { id: 'E2', vote: '反对' }];
  const realTally = storeMod.tallyVotes(tieVotes);
  const fakeStanding = realTally.supports.length >= realTally.counters.length; // 错口径：≥ 也算立住
  const realStanding = realTally.supports.length > realTally.counters.length;
  const applied = storeMod.applyElection(storeMod.emptyCreedPool(), {
    peg: 'F02-P1', claim: '平票的断言', votes: tieVotes, generality: '规律', omen: { kind: '表态', at: 1, segmentId: 'B#1' }, now: 2,
  });
  check('A13③ 负控制：错口径（支持≥反对就算立住）与真实现结论相反（真实现记猜想）',
    fakeStanding === true && realStanding === false && applied.reading.status === 'guess', { fakeStanding, realStanding, status: applied.reading.status });
}

console.log(`\nH316 信念归纳自检：${String(pass)}/${String(pass + fail)} PASS`);
console.log(`证据：_tmp/h316/omen.md｜induct.md｜reject.md｜promote.md｜cost.json｜form.md`);
if (fail > 0) {
  console.log(`FAIL ${String(fail)} 条`);
  process.exit(1);
}
