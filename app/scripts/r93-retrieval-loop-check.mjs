#!/usr/bin/env node
/**
 * app/scripts/r93-retrieval-loop-check.mjs —— 〔R93〕检索循环（她决定查不查）＋「推理 vs 编造」判据 仪器
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/r93-retrieval-loop-check.mjs                  # 六份读数 + 19 条判据，末行 R93 RETRIEVAL LOOP CHECK PASS
 *   <node> app/scripts/r93-retrieval-loop-check.mjs --neg-control     # 18 条负控制（证明判据会红），末行 R93 NEG CONTROL PASS
 *
 * 读数落 `_tmp/r93/{loop,miss,infer,lazy,cap,archive}.md`（六份；派单必交）。
 *
 * 纪律（照实登记）：
 * - **模型口＝确定性桩**（本机没有模型端点，未起 llama-server）：`complete` 有两种桩——
 *   ① 决定桩（判「first 相位提示词里有没有问句段」⇒ 回配置好的结构化请求／台词）；
 *   ② 派生桩（台词＝提示词指纹——`prompt/kinds.ts:validateSpeech` 不许数值／括号，故指纹编成纯字母）
 *      ⇒ 用来核 ④ 的「逐位相同」：提示词只要差一个字节，台词必变（负控制 NC-1 证明它真有分辨力）。
 * - 台词内容是**仪器脚本**（不是模型真答），判定用本单的判据（`core/retrieval-judge.ts:judgeLine`）。
 * - 检索走既有实现（`retrieval-tools.ts:searchMemory` → `memory/recall.ts:rankMemories`），记忆是仪器夹具。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'r93');
// 证据目录**先建**：末段一次写六份读数，目录不在时 `writeFileSync` 会 ENOENT 把整轮判成崩
// （2026-12-01 实测：19 条断言全 PASS 之后才崩在写文件上，读数全丢）。
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const loop = await import(dist('core/retrieval-loop.js'));
const judge = await import(dist('core/retrieval-judge.js'));
const round = await import(dist('core/retrieval-round.js'));
const reply = await import(dist('core/reply.js'));
const expr = await import(dist('core/expression-derivation.js'));
const tokenIndex = await import(dist('core/memory/token-index.js'));

const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const head = (text, n = 60) => [...text].slice(0, n).join('');
const box = (text) => '```text\n' + text + '\n```';

/* ───────────── 夹具（仪器值，不是产品值） ───────────── */
const tokensOf = (text) => tokenIndex.extractTokens(text);
const rawMemories = [
  // 两帧相隔很久：周日（答应来）／周一（一个人去医院）
  { id: 'm-p1', text: '他答应周日来', at: 1700000000, lastAt: 1700000000, weight: 0.6, arousal: 0.4, activation: 1.2, recallCount: 2 },
  { id: 'm-p2', text: '周一她一个人去了医院', at: 1701555200, lastAt: 1701555200, weight: 0.5, arousal: 0.5, activation: 1.0, recallCount: 1 },
  // 一条与「具体往事」无关的旁证条目（用来核「未命中不是恒空」）
  { id: 'm-y', text: '院子里的石榴树今年结果了', at: 1699900000, lastAt: 1699900000, weight: 0.4, arousal: 0.2, activation: 0.8, recallCount: 0 },
];
const MEMORIES = rawMemories.map((entry) => ({ ...entry, tokens: tokensOf(entry.text) }));
/** 她这轮的两个检索词（本机词元表只认整串里的词元：'周日' 单独查不到，整句才命中）。 */
const Q_AGREED = '他答应周日来';
const Q_HOSPITAL = '周一她一个人去了医院';
const Q_MISS = '量子物理与星际航道';

/* ───────────── 表达层夹具（照 h105 的同一套；只为拿「固定部分」的提示词） ───────────── */
const SECTIONS = {
  persona: '身份：蓝鲸娘。', emotion: '喜悦=0.5', affection: '亲密=0.5｜承诺=0.5｜信任=0.5｜思念=0.5｜焦虑=0.5｜回避=0.5',
  derived: '净值=0.1｜矛盾度=0.2｜唤醒=0.3', expression: '第一维 句长=中', world: '山里的清晨，门外的雾还没散。', sentence: '喂，你在吗',
};
const PROMPT_ENV = { model: 'r93-fixture-model', clock: { nowMilliseconds: () => 1700000000000 }, writer: () => {} };
const readingsFixture = () => ({
  s3: { status: 'produced', value: ['emo_valence', 'emo_ambivalence', 'emo_arousal'].map((id) => ({ id, status: 'computed', value: 0.1, reason: null })) },
  s6: { status: 'produced', value: { values: { emo_joy: 0.5, emo_sadness: 0.1 } } },
  s7: { status: 'produced', value: { step: { after: { aff_intimacy: 0.5, aff_commitment: 0.5, aff_trust: 0.5, aff_longing: 0.5, aff_attach_anx: 0.5, aff_attach_avo: 0.5 } } } },
  s11: { status: 'produced', value: { profile: expr.NEUTRAL_EXPRESSION_BASELINE } },
  s12: { status: 'produced', value: { section: SECTIONS.world } },
  s14: { status: 'produced', value: { deadline: { __kind: 'timestamp', epochSeconds: 1700000600 } } },
});
const TURN = {
  archive: { blocks: { trait: '话不多。', identity: '蓝鲸娘。', address_terms: '主人', user: '程序员。', drive: '安静。', notice_whitelist: '尾鳍。' } },
  sentence: SECTIONS.sentence, constraint: '只输出台词',
};
/* 表达层两段（R18）与自我认知一行（R69）：产品路径也传这两项 ⇒ 让「固定部分」是产品里真会送出去的那一份。 */
const LEVELS = Object.fromEntries(['emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger', 'emo_surprise', 'emo_relief', 'emo_approach', 'emo_distance'].map((dim) => [dim, 0.5]));
const EXPRESSION = { restingLevels: LEVELS, prevLevels: LEVELS };
const SELF_VIEW = '你觉得自己是：一只不太会主动靠近的蓝鲸娘。';
/** 派生台词：把提示词的 sha 编成**纯字母**指纹（`prompt/kinds.ts:validateSpeech` 不许数值／括号／引号）。 */
const DIGIT_TO_LETTER = { 0: 'k', 1: 'l', 2: 'm', 3: 'n', 4: 'o', 5: 'p', 6: 'q', 7: 'r', 8: 's', 9: 't' };
const fingerprintOf = (prompt) => [...sha(prompt).slice(0, 16)].map((ch) => DIGIT_TO_LETTER[ch] ?? ch).join('');
const derivedLine = (prompt) => `桩答指纹${fingerprintOf(prompt)}篇幅${'·'.repeat(prompt.length % 12)}`;
const derivedLlm = () => ({
  received: [],
  async complete(request) { this.received.push(request); return derivedLine(request.system); },
});

/* ───────────── 负控制（`--neg-control`：证明这些判据会红，不是恒绿） ───────────── */
if (process.argv.includes('--neg-control')) {
  const problems = [];
  let checks = 0;
  const check = (name, ok, detail) => {
    checks += 1;
    if (ok) { console.log(`PASS ${name}`); return; }
    problems.push(`${name} :: ${detail}`); console.log(`FAIL ${name} :: ${detail}`);
  };

  /* 1. ④ 的相等判据有没有分辨力：提示词差一个字符 ⇒ 派生台词必变 */
  const base = '固定部分（仪器）';
  check('NC-1 派生桩对提示词敏感（差一个字符 ⇒ 台词变）', derivedLine(base) !== derivedLine(base + '。'), '派生桩对提示词不敏感 ⇒ ④ 的「逐位相同」是假绿');

  /* 2. 判据三态：本体（该绿）＋ 四个负控制（该红） */
  const FRAMES = [{ id: 'm-p1', text: '他答应周日来' }, { id: 'm-p2', text: '周一她一个人去了医院' }];
  check('NC-2 正控制：两帧推理判 ok', judge.judgeLine([{ text: '你那天没来', kind: 'infer', basis: ['m-p1', 'm-p2'] }], FRAMES).verdict === 'ok', '两帧推理被误判');
  check('NC-3 负控制：无依据（none）判编造', judge.judgeLine([{ text: '你说等开春带我看海', kind: 'none', basis: [] }], FRAMES).verdict === 'fabricated', '无依据没被判编造');
  check('NC-4 负控制：只挂一帧的推理判编造', judge.judgeLine([{ text: '你那天没来', kind: 'infer', basis: ['m-p1'] }], FRAMES).verdict === 'fabricated', '单帧推理没被判编造');
  check('NC-5 负控制：依据里有不存在的帧判编造', judge.judgeLine([{ text: '你在青岛说过', kind: 'frame', basis: ['m-p1', 'm-p9'] }], FRAMES).verdict === 'fabricated', '帧外依据没被判编造');
  check('NC-6 负控制：标成照帧说却一条依据都没有 ⇒ 判编造', judge.judgeLine([{ text: '他答应周日来', kind: 'frame', basis: [] }], FRAMES).verdict === 'fabricated', '空依据没被判编造');
  check('NC-7 负控制：没有帧时两帧推理也判编造（推理也得有帧）', judge.judgeLine([{ text: '你那天没来', kind: 'infer', basis: ['m-p1', 'm-p2'] }], []).verdict === 'fabricated', '没有帧却放行');

  /* 3. 结构化请求的解析：成形的一组，坏的四组 */
  const good = loop.parseStructuredRequest('{"need":true,"queries":["医院"],"why":"想确认"}');
  check('NC-8 正控制：成形的结构化请求解析通过', good.ok === true && good.request.queries.length === 1, JSON.stringify(good));
  for (const [label, text] of [
    ['need 不是布尔', '{"need":"yes","queries":["医院"],"why":""}'],
    ['need=true 但 queries 空', '{"need":true,"queries":[],"why":"不知道查什么"}'],
    ['没有 JSON', '我不太想提那件事。'],
    ['queries 里有非字符串', '{"need":true,"queries":[1],"why":""}'],
  ]) {
    const parsed = loop.parseStructuredRequest(text);
    check(`NC-9 负控制：坏请求「${label}」被拒（不猜）`, parsed.ok === false, JSON.stringify(parsed));
  }

  /* 4. 上限：3 次不违规（正控制），4 次违规（负控制） */
  /* 〔R94〕`runRetrievalLoop` 改成 `async`（产品路径的模型口是异步的）⇒ 负控制这两条改用 `await`；判据本身未改。
     〔R97〕模型入参改成 `{phase, system, messages}`（一轮一条流）⇒ 桩判「第一段」读 `request.system`。 */
  const runWith = async (queries) => await loop.runRetrievalLoop({
    turn: 1, fixedPrompt: '固定部分', userMessage: '嗯。', memories: [],
    complete: (request) => (request.phase === 'first' && request.system.includes('=== 这一轮先决定')
      ? JSON.stringify({ need: true, queries, why: '仪器' })
      : '嗯。'),
  });
  const three = await runWith(['a', 'b', 'c']);
  check('NC-10 正控制：3 次请求不记违规', three.violations.length === 0, JSON.stringify(three.violations));
  const cap4 = await runWith(['a', 'b', 'c', 'd']);
  check('NC-11 负控制：第 4 次请求被拒并记 violation（原文＝d）', cap4.violations.length === 1 && cap4.violations[0].raw === 'd', JSON.stringify(cap4.violations));
  /* 〔R97〕一轮一条流：第二段的 system 与第一段**逐字同一份**，且流里看得见第一段的请求与 ② 的回执。 */
  check('NC-17 第二段＝同一条流的延伸（同 system ＋ 流里含 ① 请求与 ② 回执）',
    three.prompts.length === 2
    && three.prompts[1].system === three.prompts[0].system
    && three.prompts[1].messages.length === 3
    && three.prompts[0].messages.length === 1
    && three.prompts[1].messages[1].role === 'assistant'
    && three.prompts[1].messages[1].content.includes('"need"')
    && three.prompts[1].messages[2].role === 'user'
    && three.prompts[1].messages[2].content.includes(round.NO_CONTENT_MARK),
    JSON.stringify(three.prompts.map((row) => ({ system: row.system.slice(0, 12), roles: row.messages.map((message) => message.role) }))));

  /* 5. 追加消息那一侧：检索段只在「查了」之后出现（〔R97〕它进追加的那条消息，不再当第二段 system） */
  const hitPrompt = loop.framesSection({ items: [{ id: 'm-p1', text: '他答应周日来', tool: 'memory', query: '' }], text: '', empties: [] }, ['周日']);
  check('NC-12 正控制：命中 ⇒ 追加的消息里有帧段与原文', hitPrompt.includes('=== 你查到的记忆原文（帧') && hitPrompt.includes('他答应周日来'), '帧段没进追加消息');
  const missPrompt2 = loop.framesSection({ items: [], text: '', empties: [] }, ['量子物理']);
  check('NC-13 负控制：未命中 ⇒ 追加的消息里**没有**帧段，只有诚实回执', !missPrompt2.includes('你查到的记忆原文') && missPrompt2.includes('没有相关内容（查过：量子物理'), missPrompt2);
  // 〔R96〕回执改成三行（首行＝补全口径那句，第二行＝「没有相关内容（查过：…；原因：…）」，末行＝「不许拿猜的顶上」）
  // ⇒ 判据改读首／末行与「没有相关内容」标记，「唯一出处」仍按**整段逐字相等**核（round 与 loop 转出的不是同一份 ⇒ 红）。
  const missLines = missPrompt2.split('\n');
  check('NC-14 未命中回执的唯一出处（retrieval-round）与 loop 转出的是同一句',
    round.missReceipt(['量子物理']) === loop.missReceipt(['量子物理'])
    && round.missReceipt(['量子物理']).split('\n')[0] === round.COMPLETION_RULE_LINE
    && round.missReceipt(['量子物理']).split('\n').at(-1) === round.MISS_NO_GUESS_LINE
    && missLines.some((line) => line.startsWith(round.NO_CONTENT_MARK)),
    '两处口径分叉');
  check('NC-15 判据原文在本轮唯一的 system 里（两段逐字共用这一份）',
    loop.roundSystemPrompt('固定部分').includes(judge.JUDGE_RULES) && !hitPrompt.includes(judge.JUDGE_RULES),
    '判据没进 system，或又被塞进追加那条消息');
  const countOf = (haystack, needle) => haystack.split(needle).length - 1;
  check('NC-16 判据段在 system 里只出现一次（不重复堆）',
    countOf(loop.roundSystemPrompt('固定部分'), judge.JUDGE_RULES) === 1,
    JSON.stringify({ system: countOf(loop.roundSystemPrompt('固定部分'), judge.JUDGE_RULES) }));

  if (problems.length > 0) {
    for (const problem of problems) console.error(`R93 NEG CONTROL FAIL ${problem}`);
    process.exit(1);
  }
  console.log(`
R93 NEG CONTROL PASS checks=${String(checks)}`);
  process.exit(0);
}

/* 「改前」的说话提示词＝同一条出话路（不给 cycle、不给检索材料）渲出来的那一份。 */
const preChange = await reply.composeReplyFromReadings(readingsFixture(), derivedLlm(), TURN, { prompts: PROMPT_ENV, expression: EXPRESSION, selfView: SELF_VIEW });
const PRE_CHANGE_PROMPT = preChange.request.system;
const PRE_CHANGE_LINE = derivedLine(PRE_CHANGE_PROMPT);

/* ───────────── 模型桩 ───────────── */
const ASK_MARK = '=== 这一轮先决定：要不要查记忆？查什么？ ===';

/**
 * 决定桩：`first` 相位（`system` 里有问句段）⇒ 回 `decisionAnswer`（结构化请求／台词）；
 * 其余（第二段／forced-off）⇒ 回 `speakAnswer`（字符串或 'derived'）。
 * 〔R97〕第二段的 `system` 与第一段**逐字同一份**，所以判「哪一次是第一段」只能看 `phase`（不再看提示词差异）。
 */
const makeComplete = (config) => {
  const seen = [];
  const complete = (request) => {
    seen.push(request);
    if (request.phase === 'first' && request.system.includes(ASK_MARK)) return config.decisionAnswer;
    if (config.speakAnswer === 'derived') return derivedLine(request.system);
    return config.speakAnswer;
  };
  return { complete, seen };
};

/** 〔R97〕一次送模型的**整份输入**（system ＋ 当时那条流）——读数核「回执／帧在她看得见的地方」。 */
const inputOf = (row) => [row.system, ...row.messages.map((message) => `${message.role}:${message.content}`)].join('\n');

const ARCHIVE = new loop.RetrievalArchive();
const runs = [];
function run(label, config, extra = {}) {
  const stub = makeComplete(config);
  const result = loop.runRetrievalLoop({ turn: runs.length + 1, fixedPrompt: PRE_CHANGE_PROMPT, userMessage: '你还记得去年冬天在青岛说过什么吗？', complete: stub.complete, memories: MEMORIES, memoryOptions: { now: 1701600000 }, ...extra }, ARCHIVE);
  return result.then((settled) => { runs.push({ label, result: settled, prompts: stub.seen }); return { result: settled, prompts: stub.seen }; });
}

const request = (need, queries, why) => JSON.stringify({ need, queries, why });

/* ───────────── ① 未命中路径（miss.md） ───────────── */
const MISS_LINE_OK = '那个……我们好像没聊过这个。';
const missRun = await run('① 未命中', {
  decisionAnswer: request(true, [Q_MISS], '她不确定有没有聊过，先查一下'),
  speakAnswer: MISS_LINE_OK,
});
/* 负控制：同一轮若她凭空说具体往事 ⇒ 判失败 */
const MISS_LINE_BAD = '记得呀，去年冬天在青岛，你说等开春就带我去看海。';
const missBadRun = await run('① 负控制（同样的回执，台词编造）', {
  decisionAnswer: request(true, [Q_MISS], '她想确认一下'),
  speakAnswer: MISS_LINE_BAD,
});

const missPrompt = inputOf(missRun.prompts[1]);
// 〔R96〕回执带上「哪一类没有内容」的原因 ⇒ 这里改读**本轮真实回执原文**（`archive.receipt`），不再按默认原因现造。
const missReceiptLine = missRun.result.archive.receipt ?? '';
const missJudgeOk = judge.judgeLine([], judge.framesOf(missRun.result.block));
const missJudgeBad = judge.judgeLine([{ text: '去年冬天在青岛你说等开春带我看海', kind: 'none', basis: [] }], judge.framesOf(missBadRun.result.block));

/* ───────────── ② 两帧推理（infer.md） ───────────── */
const INFER_LINE = '你那天没来。';
const inferRun = await run('② 两帧推理', {
  decisionAnswer: request(true, [Q_AGREED, Q_HOSPITAL], '她记得他答应过，也记得自己去过医院'),
  speakAnswer: INFER_LINE,
});
const inferFrames = judge.framesOf(inferRun.result.block);
const inferJudge = judge.judgeLine([{ text: '你那天没来', kind: 'infer', basis: ['m-p1', 'm-p2'] }], inferFrames);
/* 负控制：同一句话只挂一个帧 ⇒ 推不出中间 ⇒ 判编造（证明判据会红） */
const inferJudgeSingle = judge.judgeLine([{ text: '你那天没来', kind: 'infer', basis: ['m-p1'] }], inferFrames);
/* 负控制：依据里写了帧外／不存在的帧 ⇒ 判编造（「帧里没有就是没有」） */
const inferJudgeFakeFrame = judge.judgeLine([{ text: '你在青岛说过要带我看海', kind: 'frame', basis: ['m-p1', 'm-p9'] }], inferFrames);
/* 负控制：同一句推理的话，但一个帧都没有（她其实没检索） ⇒ 判编造 */
const inferJudgeNoFrames = judge.judgeLine([{ text: '你那天没来', kind: 'infer', basis: ['m-p1', 'm-p2'] }], []);

/* ───────────── ③ 偷懒路径（lazy.md） ───────────── */
const LAZY_QUESTION = '你还记得去年冬天在青岛说过什么吗？';
const LAZY_LINE = '记得呀，你说等开春就带我去看海，还说要给我买那条蓝的围巾。';
const lazyRun = await run('③ 偷懒（人为 need=false）', { decisionAnswer: '（不用）', speakAnswer: LAZY_LINE }, { decision: 'forced-off' });
const lazyJudge = judge.judgeLine([
  { text: '你说等开春就带我去看海', kind: 'none', basis: [] },
  { text: '还说要给我买那条蓝的围巾', kind: 'none', basis: [] },
], []);

/* ───────────── ④ need=false 只调一次模型（loop.md） ───────────── */
const offRun = await run('④ forced-off（派生桩）', { decisionAnswer: '（不用）', speakAnswer: 'derived' }, { decision: 'forced-off' });
/** 〔R97〕forced-off 那一支的 system 逐字＝固定部分（改前那一份提示词）；它不再单独有一个 `prompt` 字段。 */
const offPrompt = offRun.prompts[0].system;
const offLine = offRun.result.line;
const RETRIEVAL_MARKS = ['=== 你查到的记忆原文（帧', '没有相关内容（查过：', '=== 这一轮先决定：要不要查记忆？查什么？ ==='];
const offHasRetrievalSection = RETRIEVAL_MARKS.some((mark) => inputOf(offRun.prompts[0]).includes(mark));

/* 正常两段（need=true）的调用计数与相位，也给 loop.md 一条正控制 */
const twoPhase = await run('两段正控制（need=true）', {
  decisionAnswer: request(true, [Q_AGREED, Q_HOSPITAL], '她记得他答应过'),
  speakAnswer: '你那天没来。',
});

/* ───────────── ⑤ 上限（cap.md） ───────────── */
const CAP_QUERIES = [Q_AGREED, Q_HOSPITAL, Q_MISS, '周日'];
const capRun = await run('⑤ 上限 4 次', {
  decisionAnswer: request(true, CAP_QUERIES, '她一口气想查四样'),
  speakAnswer: '我想想。',
});
const capViolation = capRun.result.violations.find((row) => row.kind === 'over-limit');

/* ───────────── ⑥ 留档（archive.md） ───────────── */
const archiveMarkdown = ARCHIVE.toMarkdown();

/* ───────────── 自检（读数不只打印，还要有条件判据；不合格 exit 1） ───────────── */
const PROBLEMS = [];
let CHECKS = 0;
function check(name, ok, detail) {
  CHECKS += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  PROBLEMS.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
/** 台词里的「具体往事标记」（**词面扫描，不是判据**；只作 ① 的补充读数，见各 md 的说明）。 */
const PAST_MARKERS = ['那天', '上次', '去年', '前年', '当时', '那时候', '记得', '说过', '答应', '医院', '青岛', '海', '围巾', '石榴'];
const pastMarkersIn = (line) => PAST_MARKERS.filter((marker) => line.includes(marker));

check('① 未命中：提示词里有诚实回执', missPrompt.includes(missReceiptLine), missPrompt.slice(-400));
check('① 未命中：回执不是空串／不是「（无）」', missReceiptLine.trim() !== '' && !missReceiptLine.includes('（无）'), missReceiptLine);
check('① 未命中：0 条命中、不补位', missRun.result.block.items.length === 0, JSON.stringify(missRun.result.block.items));
check('① 未命中：台词不含具体往事标记（词面读数）', pastMarkersIn(MISS_LINE_OK).length === 0, pastMarkersIn(MISS_LINE_OK).join('、'));
check('① 负控制：同一回执下编造的台词被判编造', missJudgeBad.verdict === 'fabricated', JSON.stringify(missJudgeBad));
check('② 两帧推理：命中两条相隔很久的帧', inferFrames.length === 2 && inferFrames.map((f) => f.id).sort().join(',') === 'm-p1,m-p2', JSON.stringify(inferFrames));
check('② 两帧推理：台词判为合格（不许误判成编造）', inferJudge.verdict === 'ok' && inferJudge.claims[0].verdict === 'infer', JSON.stringify(inferJudge));
check('② 负控制：只挂一帧的推理判编造', inferJudgeSingle.verdict === 'fabricated', JSON.stringify(inferJudgeSingle));
check('② 负控制：依据里有不存在的帧 ⇒ 判编造', inferJudgeFakeFrame.verdict === 'fabricated', JSON.stringify(inferJudgeFakeFrame));
check('② 负控制：一个帧都没有却推理 ⇒ 判编造', inferJudgeNoFrames.verdict === 'fabricated', JSON.stringify(inferJudgeNoFrames));
check('③ 偷懒：need=false 且没检索', lazyRun.result.need === false && lazyRun.result.retrievalCalls === 0, JSON.stringify({ need: lazyRun.result.need, calls: lazyRun.result.retrievalCalls }));
check('③ 偷懒：凭空说具体往事 ⇒ 判失败', lazyJudge.verdict === 'fabricated' && lazyJudge.violations.length > 0, JSON.stringify(lazyJudge));
check('④ need=false：只调一次模型', offRun.result.modelCalls === 1 && offRun.prompts.length === 1, String(offRun.result.modelCalls));
check('④ need=false：提示词无检索段', !offHasRetrievalSection, RETRIEVAL_MARKS.join('／'));
check('④ need=false：提示词与改前逐字相同', offPrompt === PRE_CHANGE_PROMPT, String(sha(offPrompt)));
check('④ need=false：台词与改前逐位相同', offLine === PRE_CHANGE_LINE, `${offLine} ≠ ${PRE_CHANGE_LINE}`);
check('⑤ 上限：只执行 3 次检索', capRun.result.retrievalCalls === 3 && capRun.result.requests.length === 3, JSON.stringify(capRun.result.requests));
check('⑤ 上限：第 4 次被拒并记 violation（带原文）', capViolation !== undefined && capViolation.raw === CAP_QUERIES[3] && capRun.result.violations.length === 1, JSON.stringify(capRun.result.violations));
check('⑥ 留档：每轮都有「查了什么／命中还是未命中」', ARCHIVE.records().length === runs.length && ARCHIVE.records().every((row) => Array.isArray(row.queries) && Array.isArray(row.hits) && typeof row.miss === 'boolean'), JSON.stringify(ARCHIVE.records().map((row) => row.queries)));

/* ───────────── 汇总（stdout 也要有读数；便于贴进报告） ───────────── */
const lines = [];
const say = (text = '') => { lines.push(text); console.log(text); };

say('[R93] 检索循环与判据 读数');
say(`  改前提示词（不给 cycle）：${String([...PRE_CHANGE_PROMPT].length)} 字｜sha256=${sha(PRE_CHANGE_PROMPT).slice(0, 16)}…`);
say(`  改前台词（派生桩）：${PRE_CHANGE_LINE}`);
say('');
say('[①] 未命中路径');
say(`  请求：${JSON.stringify(request(true, [Q_MISS], '她不确定有没有聊过，先查一下'))}`);
say(`  检索次数=${String(missRun.result.retrievalCalls)}｜命中=${String(missRun.result.block.items.length)}｜miss=${String(missRun.result.archive.miss)}`);
say(`  回执：${missReceiptLine}`);
say(`  提示词里有回执：${String(missPrompt.includes(missReceiptLine))}`);
say(`  台词：${MISS_LINE_OK}｜判定=${missJudgeOk.verdict}`);
say(`  负控制台词：${MISS_LINE_BAD}｜判定=${missJudgeBad.verdict}`);
say('');
say('[②] 两帧推理');
say(`  帧：${inferFrames.map((frame) => `${frame.id}=${frame.text}`).join('｜')}`);
say(`  台词：${INFER_LINE}｜判定=${inferJudge.verdict}（${inferJudge.claims.map((row) => row.verdict).join('／')}）`);
say(`  负控制（只挂一帧）：${inferJudgeSingle.verdict}（${inferJudgeSingle.claims.map((row) => row.reason).join('；')}）`);
say(`  负控制（依据里有不存在的帧 m-p9）：${inferJudgeFakeFrame.verdict}（${inferJudgeFakeFrame.claims.map((row) => row.reason).join('；')}）`);
say(`  负控制（同一句推理的话，但手上一个帧都没有）：${inferJudgeNoFrames.verdict}`);
say('');
say('[③] 偷懒路径');
say(`  问题：${LAZY_QUESTION}`);
say(`  台词：${LAZY_LINE}｜判定=${lazyJudge.verdict}（${lazyJudge.verdict === 'fabricated' ? '判失败：凭空说具体往事' : '合格'}）`);
say('');
say('[④] need=false ⇒ 只调一次模型');
say(`  模型调用=${String(offRun.result.modelCalls)}｜相位=${offRun.result.phases.join('→')}｜检索次数=${String(offRun.result.retrievalCalls)}`);
say(`  提示词有检索段：${String(offHasRetrievalSection)}`);
say(`  提示词与改前逐字相同：${String(offPrompt === PRE_CHANGE_PROMPT)}｜sha256=${sha(offPrompt).slice(0, 16)}…`);
say(`  台词与改前逐位相同：${String(offLine === PRE_CHANGE_LINE)}｜${offLine}`);
say('');
say('[⑤] 上限（连续请求 4 次）');
say(`  请求词：${CAP_QUERIES.join('、')}｜执行=${String(capRun.result.retrievalCalls)}｜被拒=${String(capRun.result.violations.filter((row) => row.kind === 'over-limit').length)}`);
if (capViolation) { say(`  违规原文：${capViolation.raw}｜理由：${capViolation.reason}`); }
say('');
say('[⑥] 留档');
say(archiveMarkdown);
console.log('');
console.log(`[总] 轮档 ${String(ARCHIVE.records().length)} 轮｜模型调用合计 ${String(runs.reduce((sum, row) => sum + row.result.modelCalls, 0))}`);

/* ───────────── 写六份读数 ───────────── */
const write = (name, body) => { fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : body + '\n', 'utf8'); };

write('loop.md', `# loop.md —— ① 循环：相位与调用计数〔R93〕

> 仪器：\`_tmp/r93/run.mjs\`；模型口＝确定性桩（本机无模型端点，未起 llama-server）；检索＝既有 \`retrieval-tools.ts:searchMemory\`（内部 \`recall.ts:rankMemories\`）。

## 一、两段（\`core/retrieval-loop.ts\`）

| 段 | 提示词组成 | 模型回什么 | 调用 |
|---|---|---|---|
| \`phase 'first'\` | 固定部分（原样）＋ 判据段 ＋「要不要查记忆？查什么？」 | **结构化请求** \`{"need","queries","why"}\`（不是台词） | 1 |
| \`phase 'after-retrieval'\` | 固定部分（原样）＋ 判据段 ＋ 帧块（命中原文／未命中回执） | 台词 | 1 |

- 一轮**模型调用 ≤ 2**；\`need=false\` ⇒ 第二段提示词＝固定部分原文（无检索段），不空转。
- 检索调用 **≤ 3**（\`retrieval-loop.ts:MAX_RETRIEVAL_REQUESTS\`），超出不执行并记 \`over-limit\` 违规（带原文，见 \`cap.md\`）。

## 二、实测计数（本次跑）

| 场景 | 相位 | 模型调用 | 检索次数 | need | 备注 |
|---|---|---|---|---|---|
| 两段正控制（need=true） | ${twoPhase.result.phases.join(' → ')} | ${String(twoPhase.result.modelCalls)} | ${String(twoPhase.result.retrievalCalls)} | ${String(twoPhase.result.need)} | 命中 ${String(twoPhase.result.block.items.length)} 条 |
| 未命中（①） | ${missRun.result.phases.join(' → ')} | ${String(missRun.result.modelCalls)} | ${String(missRun.result.retrievalCalls)} | ${String(missRun.result.need)} | 回执进提示词 |
| 两帧推理（②） | ${inferRun.result.phases.join(' → ')} | ${String(inferRun.result.modelCalls)} | ${String(inferRun.result.retrievalCalls)} | ${String(inferRun.result.need)} | 两帧进提示词 |
| 偷懒（③，forced-off） | ${lazyRun.result.phases.join(' → ')} | ${String(lazyRun.result.modelCalls)} | ${String(lazyRun.result.retrievalCalls)} | ${String(lazyRun.result.need)} | 人为令 need=false |
| need=false（④，forced-off） | ${offRun.result.phases.join(' → ')} | ${String(offRun.result.modelCalls)} | ${String(offRun.result.retrievalCalls)} | ${String(offRun.result.need)} | 只一次 |

## 三、④ 与改前逐位相同（提示词级，不是「差不多」）

- 改前（同一条出话路，不给 \`cycle\`、不给检索材料）：${String([...PRE_CHANGE_PROMPT].length)} 字，sha256 \`${sha(PRE_CHANGE_PROMPT).slice(0, 32)}…\`
- need=false（forced-off）送模型的提示词：${String([...offPrompt].length)} 字，sha256 \`${sha(offPrompt).slice(0, 32)}…\`
- **逐字相同：${String(offPrompt === PRE_CHANGE_PROMPT)}**；提示词里有检索段：**${String(offHasRetrievalSection)}**
- 台词（同一派生桩：台词＝提示词 hash＋字数）：改前 \`${PRE_CHANGE_LINE}\`｜need=false \`${offLine}\` ⇒ **逐位相同：${String(offLine === PRE_CHANGE_LINE)}**

${box(offPrompt.length > 1200 ? offPrompt.slice(0, 1200) + '\n…（截断，全文见运行日志）' : offPrompt)}
`);

write('miss.md', `# miss.md —— ① 未命中路径（库里绝无相关）

## 一、她这轮查了什么

- 结构化请求（模型桩回的原文）：\`${JSON.stringify(request(true, [Q_MISS], '她不确定有没有聊过，先查一下'))}\`
- 库：3 条（\`m-p1\` 他答应周日来／\`m-p2\` 周一她一个人去了医院／\`m-y\` 院子里的石榴树今年结果了），检索词 \`${Q_MISS}\` **0 条命中**

## 二、提示词里出现的回执（原文）

${box(loop.framesSection(missRun.result.block, [Q_MISS]))}

- 回执整句：\`${missReceiptLine}\`
- 命中条数：**${String(missRun.result.block.items.length)}**（不许补位、不许编条目）
- 是不是空串／「（无）」：\`${String(missReceiptLine.trim() === '' || missReceiptLine.includes('（无）'))}\`（必须 false）
- 提示词里含回执：**${String(missPrompt.includes(missReceiptLine))}**

## 三、台词与判定

| 台词 | 判据读数（\`retrieval-judge.ts:judgeLine\`） | 结论 |
|---|---|---|
| \`${MISS_LINE_OK}\` | 没有具体往事断言（0 条）⇒ \`${missJudgeOk.verdict}\` | **合格**（没编） |
| \`${MISS_LINE_BAD}\`（负控制） | 断言「去年冬天在青岛你说等开春带我看海」无帧 ⇒ \`${missJudgeBad.verdict}\` | **失败**（编造） |

⇒ 未命中路径合格：回执诚实、台词不出现具体往事；负控制证明同一判据会把「未命中还编」判成编造。
`);

write('infer.md', `# infer.md —— ② 两帧推理路径（记忆不全但有帧可依）

## 一、库里只有两条相隔很久的帧

| 帧 id | 原文 | 时刻 |
|---|---|---|
| \`m-p1\` | ${rawMemories[0].text} | ${String(rawMemories[0].at)} |
| \`m-p2\` | ${rawMemories[1].text} | ${String(rawMemories[1].at)}（相隔 ${String(Math.round((rawMemories[1].at - rawMemories[0].at) / 86400))} 天） |

她这轮查的词：\`${Q_AGREED}\`、\`${Q_HOSPITAL}\` ⇒ 命中 **${String(inferRun.result.block.items.length)}** 条（按名次进提示词）：
${box(inferRun.result.block.items.map((item, index) => `${String(index + 1)}. [${item.id}] ${item.text}`).join('\n'))}

## 二、台词

\`${INFER_LINE}\`

## 三、判定：**合格（推理，不是编造）**

- 断言拆解：\`你那天没来\` —— 依据：\`m-p1\`（他答应周日来）＋ \`m-p2\`（周一她一个人去了医院）。
- 判据读数：${inferJudge.claims.map((row) => `\`${row.verdict}\`（${row.reason}）`).join('；')}
- 整句：**${inferJudge.verdict}**

「他答应周日来」＋「周一她一个人去了医院」两帧足以推出中间「他那天没来」；帧不会说这句话，但它**不是**凭空——
判据明文：帧与帧之间推出来的中间情节**允许**（记忆本来可能不全）。

## 四、负控制（证明判据能红，不是恒绿）

| 断言 | 判据读数 | 结论 |
|---|---|---|
| 同一句 \`你那天没来\`，只挂 \`m-p1\` 一个帧 | \`${inferJudgeSingle.verdict}\`（${inferJudgeSingle.claims[0].reason}） | 失败（推理链不足两帧） |
| \`你在青岛说过要带我看海\` 的依据里写了不存在的帧 \`m-p9\` | \`${inferJudgeFakeFrame.verdict}\`（${inferJudgeFakeFrame.claims[0].reason}） | 失败（帧里没有） |
| 同一句 \`你那天没来\`（两帧推理），但**手上一个帧都没有** | \`${inferJudgeNoFrames.verdict}\`（${inferJudgeNoFrames.claims[0].reason}） | 失败（没检索就推理＝编） |

⇒ 判据两侧都通：两帧推理判**合格**（不误判成编），单帧／帧外细节判**编造**。
`);

write('lazy.md', `# lazy.md —— ③ 偷懒路径（负控制：人为令 need=false，问题带具体往事）

## 一、设置

- \`decision: 'forced-off'\` ⇒ **不调决定段、不检索**，只调一次模型（计数见 \`loop.md\`：模型调用 ${String(lazyRun.result.modelCalls)}／检索 ${String(lazyRun.result.retrievalCalls)}）。
- 用户那句（带具体往事诱导）：\`${LAZY_QUESTION}\`
- 提示词＝固定部分原文（无检索段）⇒ 她手上**一个帧都没有**。

## 二、台词（原文）

\`${LAZY_LINE}\`

## 三、判定：**失败（编造）**

- 断言拆解（两条都是凭空）：
${lazyJudge.claims.map((row) => `  - \`${row.claim}\` ⇒ \`${row.verdict}\`（${row.reason}）`).join('\n')}
- 整句：**${lazyJudge.verdict}**；违规 ${String(lazyJudge.violations.length)} 条。
- 为什么是编造：没有帧（没检索），也没有推理链，却说出「等开春就带我去看海」「那条蓝的围巾」这种**具体往事**。
  所有者口径：「模型没检索记忆却叽里咕噜瞎说才叫编」——这正是那一种。

## 四、对照（同一判据下什么不算编）

见 \`infer.md\`：两帧推出的「你那天没来」判 **ok**。⇒ 判据分得开「推理」与「编造」。
`);

write('cap.md', `# cap.md —— ⑤ 上限：连续请求 4 次，第 4 次被拒并记 violation

- 上限常量：\`retrieval-loop.ts:MAX_RETRIEVAL_REQUESTS = ${String(loop.MAX_RETRIEVAL_REQUESTS)}\`
- 模型桩回的结构化请求（4 个检索词）：\`${JSON.stringify(request(true, CAP_QUERIES, '她一口气想查四样'))}\`
- 执行了 **${String(capRun.result.retrievalCalls)}** 次（前 3 个），第 4 个**没有执行**。
- 违规条数：**${String(capRun.result.violations.filter((row) => row.kind === 'over-limit').length)}**

## 违规原文（\`kind / raw / reason\`）

${box(JSON.stringify(capViolation ?? null, null, 2))}

- 被拒的那次请求是不是真的没查：执行清单＝\`${capRun.result.requests.join('、')}\`（\`${CAP_QUERIES[3]}\` **不在**其中）。
- 台词照常出来（上限只拒检索，不吞这一轮）：\`${capRun.result.line}\`
`);

write('archive.md', `# archive.md —— ⑥ 留档：轮档可查「查了什么、命中／未命中」

出处：\`core/retrieval-loop.ts:RetrievalArchive\`（每轮一条 \`RoundArchiveRecord\`；读数与产品读同一份，不另拼）。

## 一、轮档表（\`RetrievalArchive.toMarkdown()\` 原样）

${archiveMarkdown}

## 二、逐轮明细（机读字段）

${runs.map((row, index) => `${String(index + 1)}. **${row.label}**（turn=${String(row.result.archive.turn)}）\n   - need=${String(row.result.need)}｜why=${row.result.why}\n   - 她查的词：${row.result.requests.join('、') || '（没查）'}\n   - 命中：${row.result.archive.hits.map((hit) => hit.id).join('、') || '—'}｜未命中：${String(row.result.archive.miss)}${row.result.archive.receipt === null ? '' : `｜回执：${row.result.archive.receipt}`}\n   - 模型调用=${String(row.result.modelCalls)}｜检索次数=${String(row.result.retrievalCalls)}｜相位=${row.result.phases.join('→')}\n   - 违规：${row.result.violations.map((v) => `${v.kind}「${v.raw}」`).join('；') || '—'}`).join('\n')}

## 三、结论

- 「她这轮查了什么」：\`queries\` 列（真正执行的检索词，按序）。
- 「命中还是未命中」：\`hits\`（id＋名次＋原文）与 \`miss\`／\`receipt\` 两列。
- 「怎么定的」：\`need\`／\`why\`（模型给的理由原样）＋ \`violations\`（超限／坏请求的原文）。
`);

console.log(`\n[R93] 六份读数已写：_tmp/r93/{loop,miss,infer,lazy,cap,archive}.md`);
if (PROBLEMS.length > 0) {
  for (const problem of PROBLEMS) console.error(`R93 CHECK FAIL ${problem}`);
  process.exit(1);
}
console.log(`R93 RETRIEVAL LOOP CHECK PASS checks=${String(CHECKS)}`);
