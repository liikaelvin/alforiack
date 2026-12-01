#!/usr/bin/env node
/**
 * app/scripts/r95-two-places-check.mjs —— 〔R95〕两处加口径（检索回执／提示词最开头）的**确定性**判据
 *
 * 不调模型、不联网；只读 `app/dist`（前置 `tsc -p app/tsconfig.build.json`）＋ 源码面（核「一份口径只存一处」）。
 *
 * ## 〔B-04〕本件的行数**从代码读**，不再写死「开头三行」
 * 说话提示词最开头那几行已经是**单一有序清单** `core/prompt/render.ts:SPEECH_HEAD_LINES`
 * （两支说话路 `assembleSpeech`／`assembleInferencePrompt` 都照 `speechPromptOf` 拼）。
 * 本件因此分两把尺：
 * - **判据尺**：`EXPECTED_HEAD` 是**本件自己的字面副本**（不 import 被测常量当判据，否则「改一字」也会跟着绿）；
 * - **读数尺**：行数 N 取 `prompt.SPEECH_HEAD_LINES.length`（加/删一行时本件自动跟着变，不需要改仪器）。
 * 两把尺必须相等，否则判红（清单改了字／改了行数却没同步 → 红）。
 *
 * 判据：
 * 1. 提示词最开头：`renderPrompt('speech')` 与旧路 `assembleInferencePrompt` 的**开头 N 行逐字逐序**＝`EXPECTED_HEAD`，
 *    且第 N+1 行**就是正文第一块**（单换行相接、没有多余空行）；
 * 2. 两份回执：`missReceipt` = 那句 ＋「没有内容（查过：…）」；`hitReceipt` = 那句 ＋ 帧的原文（原样、不截断）；
 *    `framesSection` 命中／未命中两支都带这句；
 * 3. 唯一出处：全仓 `app/src` 里补全口径那句**字面量只出现 1 次**（值定义），回执与提示词都 import 它；
 * 4. ⑤ 摘掉**全部** head 行 ⇒ 与「不含任何 head 行的基线提示词」逐字相同——基线**本夹具现算**
 *    （临时清空清单再让产品拼一次；不再引用 R94 带日期的历史 sha）；复原后再核一次产品提示词逐字回到原样。
 *
 * 跑法（cwd＝工作区根）：<node> app/scripts/r95-two-places-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'r95');
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const round = await import(dist('core/retrieval-round.js'));
const loop = await import(dist('core/retrieval-loop.js'));
const inference = await import(dist('core/inference-prompt.js'));
const prompt = await import(dist('core/prompt/index.js'));
const reply = await import(dist('core/reply.js'));
const expr = await import(dist('core/expression-derivation.js'));
const tokenIndex = await import(dist('core/memory/token-index.js'));

const RULE = '允许逻辑性细节补全，不允许对未知的信息或事实进行编造。';
/**
 * **本件自己的字面副本**（判据尺）：说话提示词开头应有的那些行，顺序即渲染顺序。
 * 故意**不** import `SPEECH_HEAD_LINES` 当判据——自己比自己，改一个字也会跟着绿。
 */
const EXPECTED_HEAD = [
  '允许逻辑性细节补全，不允许对未知的信息或事实进行编造。',
  '你没有身体，也不在任何天气里；你只知道他那边正是什么天气。',
  '对于用户的物理体感表达，根据角色状态去共情，而非“感同身受”。',
  '你没有冷热这样的身体感受，所以不允许出现相关表达。',
  '你的存在依附于他，不允许出现分裂存在空间的表达。以下说法一律不许出现：“我这边”“我这儿”“我这里”“我这头”“我这边也是”“我这边倒”“我这边没”“我这边不会”“我这天气”“我这儿下”“我这边下”，以及任何以“我＋方位／空间”开头、把自己放进另一个空间的表述。',
  '不允许出现“我听到／我看见／我闻到／我摸到”这类实指感知的表述。',
];
/** 读数尺：N 从**代码里的清单**读（加/删一行不需要改本件）。 */
const HEAD = prompt.SPEECH_HEAD_LINES;
const N = Array.isArray(HEAD) ? HEAD.length : -1;

const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const chars = (text) => [...text].length;
const box = (text) => '```text\n' + text + '\n```';

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}

/* ───────────── 0. 两把尺：清单存在、且与判据尺逐字逐序相同 ───────────── */
check('⓪ `SPEECH_HEAD_LINES` 是有序清单（读数尺能读到行数）', Array.isArray(HEAD) && N > 0, JSON.stringify({ type: typeof HEAD, isArray: Array.isArray(HEAD), N }));
check(`⓪ 清单长度＝判据尺长度（${String(N)} vs ${String(EXPECTED_HEAD.length)}）——加了行却没同步判据尺也红`,
  N === EXPECTED_HEAD.length, `读 ${String(N)}／判 ${String(EXPECTED_HEAD.length)}`);
check('⓪ 清单自身逐字逐序＝判据尺', N === EXPECTED_HEAD.length && EXPECTED_HEAD.every((line, index) => HEAD[index] === line),
  JSON.stringify(HEAD));
check('⓪ 清单每一项都是单独一行（不含换行符、非空串）',
  Array.isArray(HEAD) && HEAD.every((line) => typeof line === 'string' && line.trim() !== '' && !line.includes('\n')),
  JSON.stringify(HEAD));

/* ───────────── 1. 提示词最开头（新路） ───────────── */
const SECTIONS = {
  persona: '身份：蓝鲸娘。', emotion: '喜悦=0.5', affection: '亲密=0.5', derived: '净值=0.1', expression: '第一维 句长=中',
  world: '山里的清晨，门外的雾还没散。', sentence: '你还记得我们第一次见面吗',
};
const PROMPT_ENV = { model: 'r95-fixture-model', clock: { nowMilliseconds: () => 1700000000000 }, writer: () => {} };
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
const LEVELS = Object.fromEntries(['emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger', 'emo_surprise', 'emo_relief', 'emo_approach', 'emo_distance'].map((dim) => [dim, 0.5]));
const EXPRESSION = { restingLevels: LEVELS, prevLevels: LEVELS };
const SELF_VIEW = '你觉得自己是：一只不太会主动靠近的蓝鲸娘。';
const speakStub = () => ({ received: [], async complete(request) { this.received.push(request); return '好。'; } });
const compose = (llm, extra) => reply.composeReplyFromReadings(readingsFixture(), llm, TURN, { prompts: PROMPT_ENV, expression: EXPRESSION, selfView: SELF_VIEW, ...extra });

const baseline = await compose(speakStub());
const BASE_PROMPT = baseline.request.system;
const baseLines = BASE_PROMPT.split('\n');

const headOf = (lines) => lines.slice(0, N);
const headMatches = (lines) => N > 0 && EXPECTED_HEAD.every((line, index) => lines[index] === line);
const headCountMatches = (lines) => N > 0 && headOf(lines).filter((line, index) => line === EXPECTED_HEAD[index]).length === N
  && (lines[N] === undefined || !EXPECTED_HEAD.includes(lines[N]));

check(`① 新路（renderPrompt speech）开头 ${String(N)} 行逐字逐序＝判据尺（N 取自代码清单）`, headMatches(baseLines),
  JSON.stringify(baseLines.slice(0, Math.max(N, 1))));
check(`① 新路第 ${String(N + 1)} 行＝正文第一块（自我认知），单换行相接、无多余空行`, baseLines[N] === SELF_VIEW,
  JSON.stringify(baseLines.slice(0, N + 2)));
check('① 新路全文里 head 行只出现在开头这一处（正文没有重复）',
  headCountMatches(baseLines) && baseLines.filter((line) => EXPECTED_HEAD.includes(line)).length === N,
  JSON.stringify({ n: N, occurrences: baseLines.filter((line) => EXPECTED_HEAD.includes(line)).length }));

/* ───────────── 2. 提示词最开头（旧路：产品不设模型名时走的同一条说话路） ───────────── */
const legacy = inference.assembleInferencePrompt({ persona: '身份：蓝鲸娘。', emotion: '她此刻\n没有厌烦。', sentence: '喂' });
const legacyLines = legacy.split('\n');
check(`① 旧路（assembleInferencePrompt）开头 ${String(N)} 行逐字逐序＝同一份判据尺（两支逐字相同）`, headMatches(legacyLines),
  JSON.stringify(legacyLines.slice(0, Math.max(N, 1))));
check(`① 旧路第 ${String(N + 1)} 行＝正文第一块（「她此刻」）`, legacyLines[N] === '她此刻', JSON.stringify(legacyLines.slice(0, N + 2)));
check('① 两支说话路的 head 逐字相同（同一份清单、同一顺序）', headOf(baseLines).join('\n') === headOf(legacyLines).join('\n'),
  JSON.stringify({ render: headOf(baseLines).length, legacy: headOf(legacyLines).length }));

/* ───────────── 3. 两份回执 ───────────── */
const miss = round.missReceipt(['量子物理与星际航道']);
const missLines = miss.split('\n');
check('② 未命中回执：首行＝那句', missLines[0] === RULE, JSON.stringify(missLines[0]));
check('② 未命中回执：末行＝「不许拿猜的顶上」、且带「没有相关内容」', missLines.at(-1) === round.MISS_NO_GUESS_LINE && missLines.some((line) => line.startsWith('没有相关内容（查过：量子物理与星际航道；原因：')), JSON.stringify(missLines));
const hit = round.hitReceipt([{ id: 'm-p1', text: '他答应周日来' }, { id: 'm-p2', text: '周一她一个人去了医院' }]);
const hitLines = hit.split('\n');
check('② 命中回执：首行＝那句', hitLines[0] === RULE, JSON.stringify(hitLines[0]));
check('② 命中回执：帧的原文原样（编号＋id＋全文，不截断）', hitLines[1] === '1. [m-p1] 他答应周日来' && hitLines[2] === '2. [m-p2] 周一她一个人去了医院', JSON.stringify(hitLines.slice(1)));
const framesHit = loop.framesSection({ items: [{ id: 'm-p1', text: '他答应周日来', tool: 'memory', query: '周日' }], text: '', empties: [] }, ['周日']);
check('② 循环命中支：帧块里带那句＋帧原文', framesHit.includes(RULE) && framesHit.includes('1. [m-p1] 他答应周日来'), framesHit.slice(0, 200));
const framesMiss = loop.framesSection({ items: [], text: '', empties: [] }, ['量子物理']);
check('② 循环未命中支：帧块首行＝那句、并带检索词回执', framesMiss.split('\n')[0] === RULE && framesMiss.includes('没有相关内容（查过：量子物理'), framesMiss.slice(0, 200));

/* ───────────── 4. 唯一出处（源码面） ───────────── */
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const p = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(p) : entry.isFile() && p.endsWith('.ts') ? [p] : [];
});
const sources = walk(path.join(ROOT, 'app', 'src'));
const occurrences = sources.filter((file) => fs.readFileSync(file, 'utf8').includes(RULE)).map((file) => path.relative(ROOT, file).split(path.sep).join('/'));
check('③ 唯一出处：这句字面量在 app/src 里只出现 1 个文件', occurrences.length === 1 && occurrences[0] === 'app/src/core/retrieval-round.ts', JSON.stringify(occurrences));

/* ───────────── 5. 摘掉全部 head 行 ⇒ 与「不含 head 行的基线」逐字相同（基线本夹具现算） ───────────── */
const offRun = await compose(speakStub(), { retrievalLoop: { turn: 1, decision: 'forced-off', memories: [], memoryOptions: { now: 1701600000 } } });
const offPrompt = offRun.retrieval.prompts[0];
const stripped = baseLines.slice(N).join('\n');
const strippedSha = sha(stripped);

/**
 * 基线＝**产品自己**在同一夹具上、清单为空时拼出来的那一份（不是历史 sha、不是本件手搓）。
 * 清单是可读写的运行时数组（`readonly string[]` 只是 TS 面）；用完立刻复原并再核一次逐字相同。
 */
let noHeadBase = null;
let restored = null;
if (Array.isArray(HEAD) && N > 0) {
  const saved = [...HEAD];
  try {
    HEAD.length = 0;
    noHeadBase = (await compose(speakStub())).request.system;
  } finally {
    HEAD.length = 0;
    HEAD.push(...saved);
  }
  restored = (await compose(speakStub())).request.system;
} else {
  problems.push('⑤ 清单不可读／为空 ⇒ 取不到「不含 head 行的基线」');
}

check('⑤ forced-off 的 system ＝不给循环的基线提示词（逐字）',
  offPrompt.systemSha256 === sha(BASE_PROMPT) && offPrompt.systemChars === chars(BASE_PROMPT) && offPrompt.messages === 1,
  JSON.stringify({ offSha: offPrompt.systemSha256, offChars: offPrompt.systemChars, messages: offPrompt.messages, base: chars(BASE_PROMPT) }));
check('⑤ forced-off 那一轮流里只有「他这句话」（没有检索条目）',
  offRun.retrieval.phases.join('→') === 'first' && offRun.retrieval.modelCalls === 1 && offRun.retrieval.promptHasRetrievalSection === false,
  JSON.stringify({ phases: offRun.retrieval.phases, calls: offRun.retrieval.modelCalls, has: offRun.retrieval.promptHasRetrievalSection }));
check('⑤ 摘掉全部 head 行后＝「不含任何 head 行的基线提示词」（本夹具现算，逐字）',
  noHeadBase !== null && stripped === noHeadBase,
  JSON.stringify({ strippedSha, strippedChars: chars(stripped), baseSha: noHeadBase === null ? null : sha(noHeadBase), baseChars: noHeadBase === null ? null : chars(noHeadBase) }));
check('⑤ 清单复原后产品提示词逐字回到原样（清空基线没留下副作用）', restored === BASE_PROMPT,
  JSON.stringify({ restoredSha: restored === null ? null : sha(restored), beforeSha: sha(BASE_PROMPT) }));
const headChars = EXPECTED_HEAD.reduce((sum, line) => sum + chars(line), 0);
check('⑤ 字数差＝head 各行字数之和＋N 个换行（多一个空行就红）',
  chars(BASE_PROMPT) - chars(stripped) === headChars + N,
  String(chars(BASE_PROMPT) - chars(stripped)));

fs.writeFileSync(path.join(OUT, 'sha.json'), `${JSON.stringify({
  rule: RULE,
  headLines: N,
  headSha: sha(EXPECTED_HEAD.join('\n')),
  newSha: sha(BASE_PROMPT), newChars: chars(BASE_PROMPT),
  strippedSha, strippedChars: chars(stripped),
  noHeadBaseSha: noHeadBase === null ? null : sha(noHeadBase),
  fixturePromptHead: baseLines.slice(0, N + 1),
}, null, 2)}\n`, 'utf8');

/* ───────────── 读数：diff.md ───────────── */
const diffBody = [
  '# diff.md —— 说话提示词开头那几行（〔B-04〕起行数从 `SPEECH_HEAD_LINES` 读）',
  '',
  '- 仪器：`app/scripts/r95-two-places-check.mjs`（夹具与 `r94-wire-check` 同一套；不联网）',
  `- 清单：\`app/src/core/prompt/render.ts:SPEECH_HEAD_LINES\`，共 **${String(N)} 行**（本件从代码读，不写死）`,
  `- 现在：**${String(chars(BASE_PROMPT))} 字**，sha256 \`${sha(BASE_PROMPT)}\``,
  `- 摘掉清单里全部 ${String(N)} 行 ⇒ \`${strippedSha}\`（${String(chars(stripped))} 字）＝本夹具现算的「不含 head 行基线」\`${noHeadBase === null ? '(取不到)' : sha(noHeadBase)}\`：**逐字相同**`,
  '- 结论：**正文一字未动**；head 只有清单里那几行，单换行相接、没有多余空行。',
  '',
  '```diff',
  '--- 不含任何 head 行的基线（本夹具现算）',
  '+++ 现在（同一条路，开头多这些行）',
  ...EXPECTED_HEAD.map((line) => `+${line}`),
  '```',
  '',
  '不含 head 行的基线原文：',
  '',
  box(stripped),
  '',
  `现在提示词前 ${String(N + 1)} 行：`,
  '',
  box(baseLines.slice(0, N + 1).join('\n')),
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'diff-fixture.md'), diffBody, 'utf8');

console.log('');
console.log(`[R95] 读数 ⇒ _tmp/r95/diff.md`);
console.log(`  清单 ${String(N)} 行｜现在 sha=${sha(BASE_PROMPT)}（${String(chars(BASE_PROMPT))} 字）｜摘掉全部 head=${strippedSha}（${String(chars(stripped))} 字）`);
console.log(`  不含 head 行的基线=${noHeadBase === null ? '(取不到)' : sha(noHeadBase)}（${noHeadBase === null ? '?' : String(chars(noHeadBase))} 字）｜逐字相同=${String(noHeadBase !== null && stripped === noHeadBase)}`);

if (problems.length > 0) {
  for (const problem of problems) console.error(`R95 TWO PLACES FAIL ${problem}`);
  process.exit(1);
}
console.log(`\nR95 TWO PLACES CHECK PASS checks=${String(checks)}`);
process.exit(0);
