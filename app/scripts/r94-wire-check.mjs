#!/usr/bin/env node
/**
 * app/scripts/r94-wire-check.mjs —— 〔R94〕**接线仪器**：检索循环挂进出话路（`core/reply.ts:composeReplyFromReadings`）
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/r94-wire-check.mjs        # 写 `_tmp/r94/wire.md`；末行 R94 WIRE CHECK PASS checks=N
 *
 * 判据（派单 ①②③④ 的**接线**那半边）：
 * ① `need=false` 那条路（含 `forced-off`）的提示词 sha 与**改前**逐字相同（两侧都给），台词逐位相同；
 * ② 模型调用计数进读数（`forced-off` ⇒ 1；两段 ⇒ 2）；
 * ③ 检索上限 3（第 4 次不执行、记 violation）；
 * ④ 任一阶段失败（模型抛／坏 JSON／输出不合规）⇒ **降级为 need=false 那条路**，不抛、不 500。
 *
 * 模型口＝**确定性桩**（本件不联网、不读 `~/.dsh`）：台词＝提示词指纹（纯字母），所以「提示词差一个字节 ⇒
 * 台词必变」（R93 的 NC-1 已证这条桩有分辨力）。检索走既有实现（`retrieval-tools.ts:searchMemory`）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'r94');
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const reply = await import(dist('core/reply.js'));
const expr = await import(dist('core/expression-derivation.js'));
const tokenIndex = await import(dist('core/memory/token-index.js'));

const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const box = (text) => '```text\n' + text + '\n```';
const ASK_MARK = '=== 这一轮先决定：要不要查记忆？查什么？ ===';
const JUDGE_MARK = '=== 说往事之前，先分清「推理」和「编造」 ===';

/* ───────────── 夹具（仪器值，不是产品值） ───────────── */
const tokensOf = (text) => tokenIndex.extractTokens(text);
/** 两帧（相隔 18 天）＋ 一条与问题无关的旁证。 */
const MEMORIES = [
  { id: 'm-p1', text: '他答应周日来', at: 1700000000, lastAt: 1700000000, weight: 0.6, arousal: 0.4, activation: 1.2, recallCount: 2 },
  { id: 'm-p2', text: '周一她一个人去了医院', at: 1701555200, lastAt: 1701555200, weight: 0.5, arousal: 0.5, activation: 1.0, recallCount: 1 },
  { id: 'm-y', text: '院子里的石榴树今年结果了', at: 1699900000, lastAt: 1699900000, weight: 0.4, arousal: 0.2, activation: 0.8, recallCount: 0 },
].map((entry) => ({ ...entry, tokens: tokensOf(entry.text) }));
const Q_HIT = '他答应周日来';
const Q_HOSPITAL = '周一她一个人去了医院';
const Q_MISS = '量子物理与星际航道';

/* ───────────── 固定部分（产品同一条出话路渲出来的那一份） ───────────── */
const SECTIONS = {
  persona: '身份：蓝鲸娘。', emotion: '喜悦=0.5', affection: '亲密=0.5｜承诺=0.5｜信任=0.5｜思念=0.5｜焦虑=0.5｜回避=0.5',
  derived: '净值=0.1｜矛盾度=0.2｜唤醒=0.3', expression: '第一维 句长=中', world: '山里的清晨，门外的雾还没散。', sentence: '你还记得我们第一次见面吗',
};
/** 〔R97〕统一调用层落的记录（`writer` 收到的每一条；⑦ 直答那条路要核「调用记录也落了」）。 */
const RECORDS = [];
const PROMPT_ENV = { model: 'r94-fixture-model', clock: { nowMilliseconds: () => 1700000000000 }, writer: (record) => { RECORDS.push(record); } };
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
const DIGIT_TO_LETTER = { 0: 'k', 1: 'l', 2: 'm', 3: 'n', 4: 'o', 5: 'p', 6: 'q', 7: 'r', 8: 's', 9: 't' };
const derivedLine = (prompt) => `桩答指纹${[...sha(prompt).slice(0, 16)].map((ch) => DIGIT_TO_LETTER[ch] ?? ch).join('')}篇幅${'·'.repeat(prompt.length % 12)}`;

/* ───────────── 模型桩（说话＝提示词指纹；第一段＝配置好的结构化请求／台词） ───────────── */
function makeStub(behavior) {
  const seen = [];
  const llm = {
    async complete(request) {
      seen.push({ system: request.system, messages: request.messages });
      return await behavior(request.system, seen.length);
    },
  };
  return { llm, seen };
}
const askOf = (system) => system.includes(ASK_MARK);
const decide = (need, queries, why) => JSON.stringify({ need, queries, why });
/**
 * 默认桩：**第 1 次**给 `decisionAnswer`，其余按 system 派生台词。
 * 〔R97〕第二段的 system 与第一段逐字同一份（都有问句段）⇒ 只能按**调用序号**分「哪一次是第一段」，
 * 不能按提示词内容分（那样老桩会把请求再答一遍，测的就不是台词那一段了）。
 */
const normalBehavior = (decisionAnswer) => (system, nth) => (nth === 1 ? decisionAnswer : derivedLine(system));

const compose = (llm, loop) => reply.composeReplyFromReadings(readingsFixture(), llm, TURN, {
  prompts: PROMPT_ENV, expression: EXPRESSION, selfView: SELF_VIEW,
  ...(loop === undefined ? {} : { retrievalLoop: loop }),
});

/* ───────────── 改前基线（不给 retrievalLoop） ───────────── */
const baseline = await compose(makeStub((system) => derivedLine(system)).llm);
const BASE_PROMPT = baseline.request.system;
const BASE_LINE = baseline.text;
const BASE_SHA = sha(BASE_PROMPT);

/* ───────────── 各场景 ───────────── */
const rows = [];
const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}

/* ① forced-off：只调一次模型，system／台词逐字＝改前 */
const offStub = makeStub((system) => derivedLine(system));
const offRun = await compose(offStub.llm, { turn: 1, decision: 'forced-off', memories: MEMORIES, memoryOptions: { now: 1701600000 } });
check('① forced-off：模型调用＝1', offRun.retrieval.modelCalls === 1, String(offRun.retrieval.modelCalls));
check('① forced-off：system sha 与改前相同', offRun.retrieval.prompts[0].systemSha256 === BASE_SHA, `${offRun.retrieval.prompts[0].systemSha256} ≠ ${BASE_SHA}`);
check('① forced-off：system 逐字相同', offStub.seen[0].system === BASE_PROMPT, `${offStub.seen[0].system.length} ≠ ${BASE_PROMPT.length}`);
check('① forced-off：台词与改前逐位相同', offRun.text === BASE_LINE, `${offRun.text} ≠ ${BASE_LINE}`);
check('① forced-off：读数里没有检索段', offRun.retrieval.promptHasRetrievalSection === false, String(offRun.retrieval.promptHasRetrievalSection));
check('① forced-off：那一轮流里只有他这一句话（没有检索条目）',
  offStub.seen[0].messages.length === 1 && offStub.seen[0].messages[0].role === 'user' && offRun.retrieval.prompts[0].messages === 1,
  JSON.stringify(offStub.seen[0].messages.map((row) => row.role)));

/* ② 模型判 need=false（显式 `{need:false}`）：两段；〔R97〕第二段＝**同一条流的延伸**（同 system ＋ 看得见请求） */
const lazyStub = makeStub(normalBehavior(decide(false, [], '这件事她不想翻记忆')));
const lazyRun = await compose(lazyStub.llm, { turn: 2, memories: MEMORIES, memoryOptions: { now: 1701600000 } });
check('② need=false：两段（模型调用＝2）', lazyRun.retrieval.modelCalls === 2 && lazyRun.retrieval.phases.join('→') === 'first→after-retrieval', JSON.stringify(lazyRun.retrieval.phases));
check('② need=false：第二段 system 与第一段**逐字同一份**', lazyRun.retrieval.prompts[1].systemSha256 === lazyRun.retrieval.prompts[0].systemSha256 && lazyStub.seen[1].system === lazyStub.seen[0].system, `${lazyRun.retrieval.prompts[1].systemSha256} ≠ ${lazyRun.retrieval.prompts[0].systemSha256}`);
check('② need=false：第二段的流里看得见她刚才的请求（1 条 user → assistant 请求）',
  lazyStub.seen[1].messages.length === 2 && lazyStub.seen[1].messages[1].role === 'assistant' && lazyStub.seen[1].messages[1].content.includes('"need"'),
  JSON.stringify(lazyStub.seen[1].messages.map((row) => row.role)));
check('② need=false：没有检索段（流里没有回执）', lazyRun.retrieval.promptHasRetrievalSection === false
  && !lazyStub.seen[1].messages.some((row) => row.content.includes('没有相关内容')), JSON.stringify(lazyStub.seen[1].messages.map((row) => row.role)));
check('② need=false：台词＝派生桩按第二段那份输入算出的（system 真送到位）', lazyRun.text === derivedLine(lazyStub.seen[1].system), `${lazyRun.text} ≠ ${derivedLine(lazyStub.seen[1].system)}`);
check('② need=false：没检索（检索调用＝0）', lazyRun.retrieval.retrievalCalls === 0, String(lazyRun.retrieval.retrievalCalls));

/* ③ need=true 命中两帧：回执**追回到同一条流**（〔R97〕它不再进 system） */
const hitStub = makeStub(normalBehavior(decide(true, [Q_HIT, Q_HOSPITAL], '她记得他答应过，也记得自己去过医院')));
const hitRun = await compose(hitStub.llm, { turn: 3, memories: MEMORIES, memoryOptions: { now: 1701600000 } });
check('③ 命中：检索调用＝2、命中 2 条', hitRun.retrieval.retrievalCalls === 2 && hitRun.retrieval.hitIds.length === 2, JSON.stringify({ calls: hitRun.retrieval.retrievalCalls, hits: hitRun.retrieval.hitIds }));
const hitStream = hitStub.seen[1].messages.map((row) => row.content).join('\n');
check('③ 命中：第二段的流里有帧段（原文）', hitStream.includes('=== 你查到的记忆原文（帧') && hitStream.includes('他答应周日来'), '帧段没进流');
check('③ 命中：system 里**没有**帧段（检索段只走流）', !hitStub.seen[1].system.includes('=== 你查到的记忆原文（帧'), '帧段又进 system 了（重拼旧路？）');
check('③ 命中：读数记 `promptHasRetrievalSection=true` 与命中 id', hitRun.retrieval.promptHasRetrievalSection === true && hitRun.retrieval.hitIds.join(',').includes('m-p1'), JSON.stringify(hitRun.retrieval));

/* ④ 未命中：诚实回执进同一条流，仍带检索段、不许编 */
const missStub = makeStub(normalBehavior(decide(true, [Q_MISS], '她不确定有没有聊过')));
const missRun = await compose(missStub.llm, { turn: 4, memories: MEMORIES, memoryOptions: { now: 1701600000 } });
check('④ 未命中：`miss=true` ＋ 回执原文非空', missRun.retrieval.miss === true && typeof missRun.retrieval.receipt === 'string' && missRun.retrieval.receipt.includes('没有相关内容'), JSON.stringify(missRun.retrieval.receipt));
const missStream = missStub.seen[1].messages.map((row) => row.content).join('\n');
check('④ 未命中：回执进了第二段的流、**没有**帧段', missStream.includes('没有相关内容') && !missStream.includes('=== 你查到的记忆原文'), '回执／帧段不对');
check('④ 未命中：命中 id 为空', missRun.retrieval.hitIds.length === 0, JSON.stringify(missRun.retrieval.hitIds));

/* ⑤ 上限 3：第 4 个不执行、记 violation（带原文） */
const capStub = makeStub(normalBehavior(decide(true, [Q_HIT, '周一她一个人去了医院', Q_MISS, '周日'], '一口气查四样')));
const capRun = await compose(capStub.llm, { turn: 5, memories: MEMORIES, memoryOptions: { now: 1701600000 } });
check('⑤ 上限：只执行 3 次检索', capRun.retrieval.retrievalCalls === 3, String(capRun.retrieval.retrievalCalls));
check('⑤ 上限：第 4 次记 violation 且带原文', capRun.retrieval.violations.length === 1 && capRun.retrieval.violations[0].kind === 'over-limit' && capRun.retrieval.violations[0].raw === '周日', JSON.stringify(capRun.retrieval.violations));

/* ⑥ 降级：第一段就抛（模型超时）⇒ 按 need=false 那条路重出，不抛 */
const timeoutStub = makeStub((system, nth) => { if (nth === 1) throw new Error('模拟模型超时（仪器）'); return derivedLine(system); });
let timeoutRun; let timeoutThrew = null;
try {
  timeoutRun = await compose(timeoutStub.llm, { turn: 6, memories: MEMORIES, memoryOptions: { now: 1701600000 } });
} catch (error) { timeoutThrew = error; }
check('⑥ 降级：不抛（不 500）', timeoutThrew === null, timeoutThrew === null ? '' : String(timeoutThrew));
check('⑥ 降级：读数带 degraded 原文', timeoutRun !== undefined && typeof timeoutRun.retrieval.degraded === 'string' && timeoutRun.retrieval.degraded.includes('模拟模型超时'), JSON.stringify(timeoutRun?.retrieval.degraded));
check('⑥ 降级：最后送出去的 system sha 与改前相同', timeoutRun !== undefined && timeoutRun.retrieval.prompts.at(-1).systemSha256 === BASE_SHA, JSON.stringify(timeoutRun?.retrieval.prompts));
check('⑥ 降级：台词＝降级那一次的产出（逐位＝改前派生桩）', timeoutRun !== undefined && timeoutRun.text === BASE_LINE, JSON.stringify(timeoutRun?.text));
check('⑥ 降级：模型调用记 2（失败那次 ＋ 降级那次）', timeoutRun !== undefined && timeoutRun.retrieval.modelCalls === 2, String(timeoutRun?.retrieval.modelCalls));

/* ⑦ 第一段**直接给了台词**（全文没有 `{…}`）⇒ 〔R97〕那一句就是台词：只一次调用、无违规、过 validateSpeech */
const directStub = makeStub(normalBehavior('我不太想说那件事。'));
const recordsBefore = RECORDS.length;
const directRun = await compose(directStub.llm, { turn: 7, memories: MEMORIES, memoryOptions: { now: 1701600000 } });
const directRecords = RECORDS.slice(recordsBefore);
check('⑦ 直答：只一次调用（不再「丢掉她这一句、拿改前提示词重问一次」）',
  directRun.retrieval.modelCalls === 1 && directRun.retrieval.phases.join('→') === 'first', JSON.stringify(directRun.retrieval.phases));
check('⑦ 直答：台词＝她那一句', directRun.text === '我不太想说那件事。', directRun.text);
check('⑦ 直答：没有违规（直答不是坏请求）', directRun.retrieval.violations.length === 0, JSON.stringify(directRun.retrieval.violations));
check('⑦ 直答：流里只有他这一句话、没有检索条目', directStub.seen[0].messages.length === 1 && directRun.retrieval.promptHasRetrievalSection === false, JSON.stringify(directStub.seen[0].messages.map((row) => row.role)));
check('⑦ 直答：落了一条 speech 调用记录', directRecords.length === 1 && directRecords[0].raw === '我不太想说那件事。' && directRecords[0].ok === true, JSON.stringify(directRecords));

/* ⑦b 请求写在 `{…}` 里但不成形（need=true ＋ queries 空）⇒ 记 violation（原文不吞）＋ 回执 ＋ 第二段仍在同一流 */
const badJsonStub = makeStub(normalBehavior(decide(true, [], '想查但没给词')));
const badJsonRun = await compose(badJsonStub.llm, { turn: 8, memories: MEMORIES, memoryOptions: { now: 1701600000 } });
check('⑦b 坏请求：记 no-request violation（带原文）', badJsonRun.retrieval.violations.length === 1 && badJsonRun.retrieval.violations[0].kind === 'no-request' && badJsonRun.retrieval.violations[0].raw.includes('"queries":[]'), JSON.stringify(badJsonRun.retrieval.violations));
check('⑦b 坏请求：回执（query-empty）进同一条流、第二段 system 仍与第一段同一份',
  badJsonStub.seen[1].messages.some((row) => row.content.includes('没有相关内容')) && badJsonStub.seen[1].system === badJsonStub.seen[0].system,
  JSON.stringify(badJsonStub.seen[1].messages.map((row) => row.role)));
check('⑦b 坏请求：不抛、台词照出', badJsonRun.text === derivedLine(badJsonStub.seen[1].system), badJsonRun.text);

/* ⑧ 第二段输出不合规（括号注释）：`validateSpeech` 抛 ⇒ 降级不 500 */
const badSpeechStub = makeStub((system, nth) => (nth === 1 ? decide(true, [Q_HIT], '想确认') : nth === 2 ? '（轻轻叹了口气）我在。' : derivedLine(system)));
let badSpeechRun; let badSpeechThrew = null;
try {
  badSpeechRun = await compose(badSpeechStub.llm, { turn: 9, memories: MEMORIES, memoryOptions: { now: 1701600000 } });
} catch (error) { badSpeechThrew = error; }
check('⑧ 不合规台词：不抛（validateSpeech 失败 ⇒ 降级）', badSpeechThrew === null, badSpeechThrew === null ? '' : String(badSpeechThrew));
check('⑧ 不合规台词：degraded 带原文', badSpeechRun !== undefined && typeof badSpeechRun.retrieval.degraded === 'string', JSON.stringify(badSpeechRun?.retrieval.degraded));
check('⑧ 不合规台词：模型调用记 3（两段尝试 ＋ 降级一支）', badSpeechRun !== undefined && badSpeechRun.retrieval.modelCalls === 3, String(badSpeechRun?.retrieval.modelCalls));
check('⑧ 不合规台词：最后那支 system sha 与改前相同', badSpeechRun !== undefined && badSpeechRun.retrieval.prompts.at(-1).systemSha256 === BASE_SHA, JSON.stringify(badSpeechRun?.retrieval.prompts.map((row) => row.systemSha256)));

/* ⑨ 判据段的位置：改前提示词里没有它；〔R97〕它在本轮唯一那份 system 里（两段同一份） */
check('⑨ 判据段不在改前提示词里', !BASE_PROMPT.includes(JUDGE_MARK), '改前提示词里就有判据段 ⇒ 本单的「与改前逐字相同」无从谈起');
check('⑨ 判据段在本轮 system 里（两段逐字同一份）',
  hitStub.seen[0].system.includes(JUDGE_MARK) && hitStub.seen[0].system === hitStub.seen[1].system,
  JSON.stringify({ first: hitStub.seen[0].system.includes(JUDGE_MARK), same: hitStub.seen[0].system === hitStub.seen[1].system }));

/* ───────────── 读数（`_tmp/r94/wire.md`） ───────────── */
// 降级那两行的 `need`／`miss` 是「循环没跑完 ⇒ 没有判定值」，读数里不许显示成「她判了 false」。
const needCell = (r) => (r.degraded === null || r.degraded === undefined ? String(r.need) : '（降级：无判定）');
const table = (r) => `| ${r.label} | ${r.phases.join('→')} | ${String(r.modelCalls)} | ${String(r.retrievalCalls)} | ${needCell(r)} | ${r.hitIds.join('、') || '—'} | ${String(r.miss)} | ${r.prompts.map((row) => `${row.phase}:${row.sha256.slice(0, 12)}…（${String(row.chars)} 字）`).join('；')} |`;
const wireRows = [
  { label: '改前基线（不给 retrievalLoop）', phases: ['（一次）'], modelCalls: 1, retrievalCalls: 0, need: '（不判）', hitIds: [], miss: '—', prompts: [{ phase: 'speech', chars: [...BASE_PROMPT].length, sha256: BASE_SHA, systemSha256: BASE_SHA }] },
  { label: '① forced-off', ...offRun.retrieval },
  { label: '② need=false（模型判）', ...lazyRun.retrieval },
  { label: '③ need=true 命中 2 帧', ...hitRun.retrieval },
  { label: '④ need=true 未命中', ...missRun.retrieval },
  { label: '⑤ 上限 4 次', ...capRun.retrieval },
  { label: '⑥ 降级（第一段抛）', ...timeoutRun.retrieval },
  { label: '⑦ 第一段直答（不查）', ...directRun.retrieval },
  { label: '⑦b 坏请求（{…} 不成形）', ...badJsonRun.retrieval },
  { label: '⑧ 台词不合规 ⇒ 降级', ...badSpeechRun.retrieval },
];
const md = [
  '# wire.md —— 〔R94／R97〕接线：检索循环挂进出话路（`core/reply.ts:composeReplyFromReadings`）',
  '',
  '- 仪器：`app/scripts/r94-wire-check.mjs`（模型口＝确定性桩；检索＝`core/retrieval-tools.ts:searchMemory`；不联网、不读 `~/.dsh`）',
  `- 改前基线（不给 \`retrievalLoop\`）：**${String([...BASE_PROMPT].length)} 字**，sha256 \`${BASE_SHA}\`；台词（派生桩）\`${BASE_LINE}\``,
  '- 「台词」用派生桩＝提示词指纹 ⇒ 提示词只要差一个字节，台词必变（R93 的 NC-1 已证这套桩有分辨力）。',
  '- 标「（降级：无判定）」的两行＝循环没跑完（某段抛了），`need`／`miss` **没有判定值**，不许读成「她判了 false」。',
  '- 〔R97〕每段的 `sha256／chars` 覆盖**整份输入**（system ＋ 当时那条流）；`systemSha256` 才是那一份 system。',
  '',
  '## 一、逐场景（相位／调用数／system 指纹）',
  '',
  '| 场景 | 相位 | 模型调用 | 检索次数 | need | 命中 id | miss | 每段输入指纹／字数 |',
  '|---|---|---|---|---|---|---|---|',
  ...wireRows.map(table),
  '',
  `- 改前 system：\`${BASE_SHA}\`（${String([...BASE_PROMPT].length)} 字）`,
  `- ① forced-off 的 system：\`${offRun.retrieval.prompts[0].systemSha256}\`（${String(offRun.retrieval.prompts[0].systemChars)} 字）⇒ **与改前逐字相同：${String(offRun.retrieval.prompts[0].systemSha256 === BASE_SHA)}**`,
  `- ② need=false 第二段的 system：\`${lazyRun.retrieval.prompts[1].systemSha256}\`（${String(lazyRun.retrieval.prompts[1].systemChars)} 字）⇒ **与它自己第一段同一份：${String(lazyRun.retrieval.prompts[1].systemSha256 === lazyRun.retrieval.prompts[0].systemSha256)}**`,
  '',
  '## 二、模型调用计数（纪律②）',
  '',
  `- \`forced-off\` ⇒ **${String(offRun.retrieval.modelCalls)}** 次（只一次）；两段（need=true／显式 need=false）⇒ **${String(hitRun.retrieval.modelCalls)}** 次；`,
  `- ⑦ 第一段直答 ⇒ **${String(directRun.retrieval.modelCalls)}** 次（改前是 2 次：丢掉她那一句、拿改前提示词重问一次）；`,
  `- 降级（⑥／⑧）⇒ 失败那一次也计：⑥ **${String(timeoutRun.retrieval.modelCalls)}** 次、⑧ **${String(badSpeechRun.retrieval.modelCalls)}** 次（都不是 0、都不是 1 次假绿）。`,
  '',
  '## 三、检索上限与留档（纪律③）',
  '',
  `- 4 个检索词 ⇒ 执行 **${String(capRun.retrieval.retrievalCalls)}** 次；第 4 个原文 \`${JSON.stringify(capRun.retrieval.violations[0] ?? null)}\`；`,
  `- 未命中时回执原文：\`${String(missRun.retrieval.receipt)}\`（进**追加的那条消息**，无帧段）。`,
  '',
  '## 四、失败降级（纪律④：不许 500）',
  '',
  `- ⑥ 第一段抛（模拟超时）：\`degraded=${JSON.stringify(timeoutRun.retrieval.degraded)}\`，最后送出去的是改前那一份 system（sha \`${String(timeoutRun.retrieval.prompts.at(-1)?.systemSha256)}\`）。`,
  `- ⑦b 第一段的 {…} 不成形：violation \`${JSON.stringify(badJsonRun.retrieval.violations[0] ?? null)}\`，回执进同一条流，第二段 system 仍与第一段同一份。`,
  `- ⑧ 第二段台词不合规（括号注释）：\`validateSpeech\` 抛 ⇒ 降级；\`degraded=${JSON.stringify(badSpeechRun.retrieval.degraded)}\`。`,
  '',
  '## 五、判据段的位置',
  '',
  `- 改前提示词里有判据段：**${String(BASE_PROMPT.includes(JUDGE_MARK))}**（false＝没搬过去）；`,
  `- 本轮 system 里有判据段：**${String(hitStub.seen[0].system.includes(JUDGE_MARK))}**；两段同一份：**${String(hitStub.seen[0].system === hitStub.seen[1].system)}**。`,
  '',
  `## 六、判据汇总`,
  '',
  `- checks=${String(checks)}，fail=${String(problems.length)}`,
  ...(problems.length === 0 ? [] : ['', ...problems.map((row) => `- **FAIL** ${row}`)]),
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'wire.md'), md, 'utf8');

console.log('');
console.log(`[R94] 接线读数 ⇒ _tmp/r94/wire.md`);
console.log(`  改前 system sha=${BASE_SHA}｜forced-off=${offRun.retrieval.prompts[0].systemSha256}｜need=false 第二段 system=${lazyRun.retrieval.prompts[1].systemSha256}`);
console.log(`  模型调用：forced-off=${String(offRun.retrieval.modelCalls)} 两段=${String(hitRun.retrieval.modelCalls)} 降级⑥=${String(timeoutRun.retrieval.modelCalls)} 降级⑧=${String(badSpeechRun.retrieval.modelCalls)}`);
if (problems.length > 0) {
  for (const problem of problems) console.error(`R94 WIRE CHECK FAIL ${problem}`);
  process.exit(1);
}
console.log(`R94 WIRE CHECK PASS checks=${String(checks)}`);
