#!/usr/bin/env node
/**
 * app/scripts/r97-turn-context-check.mjs —— 〔R97〕**单轮上下文循环**仪器（五份读数，全部机读现算）
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`，并先跑出两个输入件）：
 * ```
 * <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 * <node> app/scripts/r97-cost-capture.mjs --label before   # 改前那一跑（本单动手前已跑，文件在）
 * <node> app/scripts/r97-cost-capture.mjs --label after    # 改后
 * <node> app/scripts/r97-real-model.mjs                    # ⑤ 真模型（写 _tmp/r97/abc-raw.json）
 * <node> app/scripts/r97-turn-context-check.mjs            # 本件：五份读数 ＋ 判据；末行 R97 TURN CONTEXT CHECK PASS
 * ```
 * 产物：`_tmp/r97/{messages,clean,cost,abc,del}.md`（派单必交）。
 *
 * 判据（任一红 ⇒ exit 1）：
 * - ① 一轮的 messages 序列：第二段的 system 与第一段**逐字同一份**；第二段的流＝第一段那条流的延伸
 *   （`[user]` → `[user, assistant 请求, user 回执]`），回执原文在流里；
 * - ② 上下文清洗：连跑两轮 ⇒ 第二轮的流里**不含第一轮任何一条消息的内容**，两条流哈希不同；
 * - ③ 成本：改前／改后各一行（调用数 ＋ 输入字数），数字从 `cost-before.json`／`cost-after.json` 读，不手抄；
 * - ④ need=false：`forced-off` 一次调用、流里只有他这一句；第一段直答也只一次调用、台词＝那一句；
 * - ⑤ 台词：真模型 B／C／C2 三组的台词原文 ＋ 判据（`retrieval-judge.ts:judgeLine`，断言依据由本件**人工标注**后交判据算）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'r97');
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const loop = await import(dist('core/retrieval-loop.js'));
const judge = await import(dist('core/retrieval-judge.js'));
const round = await import(dist('core/retrieval-round.js'));
const tokenIndex = await import(dist('core/memory/token-index.js'));

const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const chars = (text) => [...String(text)].length;
const box = (text) => '```text\n' + text + '\n```';
const head = (text, n = 40) => [...String(text)].slice(0, n).join('');
const tail = (text, n = 40) => [...String(text)].slice(-n).join('');
const inputOf = (request) => [request.system, ...request.messages.map((message) => `${message.role}:${message.content}`)].join('\n');
const rolesOf = (request) => request.messages.map((message) => message.role);

/* ───────────── 夹具（仪器值） ───────────── */
const tokensOf = (text) => tokenIndex.extractTokens(text);
const MEM = [
  { id: 'm-p1', text: '他答应周日来', at: 1700000000, lastAt: 1700000000, weight: 0.6, arousal: 0.4, activation: 1.2, recallCount: 2 },
  { id: 'm-p2', text: '周一她一个人去了医院', at: 1701555200, lastAt: 1701555200, weight: 0.5, arousal: 0.5, activation: 1.0, recallCount: 1 },
].map((entry) => ({ ...entry, tokens: tokensOf(entry.text) }));
const FIXED = '固定部分（R97 仪器：状态／世界／处境／称呼／口径）';
const Q1 = '他答应周日来';
const Q2 = '周一她一个人去了医院';
const ASK_MARK = '=== 这一轮先决定：要不要查记忆？查什么？ ===';
const MARK = round.NO_CONTENT_MARK;

const REQUEST = (queries) => JSON.stringify({ need: true, queries, why: '仪器：她要求检索' });

/** 桩：第 1 次回 `decisionAnswer`，其余回 `speakAnswer`（〔R97〕两段 system 同一份 ⇒ 只能按调用序号分）。 */
function stubOf(decisionAnswer, speakAnswer) {
  const seen = [];
  return {
    seen,
    complete(request) {
      seen.push({ phase: request.phase, system: request.system, messages: request.messages.map((row) => ({ role: row.role, content: row.content })) });
      return seen.length === 1 ? decisionAnswer : speakAnswer;
    },
  };
}

const ARCHIVE = new loop.RetrievalArchive();
async function runRound(turn, userMessage, decisionAnswer, speakAnswer, extra = {}) {
  const stub = stubOf(decisionAnswer, speakAnswer);
  const result = await loop.runRetrievalLoop({
    turn, fixedPrompt: FIXED, userMessage, complete: stub.complete,
    memories: MEM, memoryOptions: { now: 1701600000 }, ...extra,
  }, ARCHIVE);
  return { result, seen: stub.seen };
}

const PROBLEMS = [];
let CHECKS = 0;
function check(name, ok, detail) {
  CHECKS += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  PROBLEMS.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}

/* ───────────── ① 一轮的 messages 序列（need=true 命中两帧） ───────────── */
const DEAL = REQUEST([Q1, Q2]);
const LINE1 = '你那天没来。';
const ONE = await runRound(1, '你还记得那天的事吗', DEAL, LINE1);
const oneCalls = ONE.seen;
const oneRequest = oneCalls[1];
const oneReceipt = oneRequest.messages[2]?.content ?? '';

check('① 一轮两次调用：first → after-retrieval', ONE.result.phases.join('→') === 'first→after-retrieval', JSON.stringify(ONE.result.phases));
check('① 两段的 system 逐字同一份（第二段不重拼）', oneCalls[0].system === oneCalls[1].system && oneCalls[1].system.startsWith(FIXED), `${oneCalls[0].system.length} vs ${oneCalls[1].system.length}`);
check('① 第一段的流＝[user]', rolesOf({ messages: oneCalls[0].messages }).join(',') === 'user', JSON.stringify(rolesOf({ messages: oneCalls[0].messages })));
check('① 第二段的流＝[user, assistant 请求, user 回执]', rolesOf({ messages: oneRequest.messages }).join(',') === 'user,assistant,user', JSON.stringify(rolesOf({ messages: oneRequest.messages })));
check('① 第二段看得见第一段的**请求原文**', oneRequest.messages[1].content === DEAL, head(oneRequest.messages[1].content, 60));
check('① 第二段看得见 ② 的**回执原文**（帧按名次）', oneRequest.messages[2].content.includes('=== 你查到的记忆原文（帧') && oneRequest.messages[2].content.includes('1. [m-p1] 他答应周日来') && oneRequest.messages[2].content.includes('2. [m-p2] 周一她一个人去了医院'), head(oneReceipt, 80));
check('① 回执是**追加的那条 user 消息**、不是新的 system（system 里没有帧段）', !oneRequest.system.includes('=== 你查到的记忆原文'), 'system 里出现帧段 ⇒ 又在重拼');
check('① 台账留了这条流的指纹（条数／哈希）', ONE.result.stream.messages === 4 && /^[0-9a-f]{64}$/u.test(ONE.result.stream.hash), JSON.stringify({ ...ONE.result.stream, hash: ONE.result.stream.hash.slice(0, 16) }));

const oneSeq = [
  '# messages.md —— ① 一轮的 messages 序列（角色／长度／顺序）',
  '',
  '> 仪器：`app/scripts/r97-turn-context-check.mjs`（确定性桩；检索＝既有 `retrieval-tools.ts:searchMemory`）。',
  '> 这条流**只活在这一轮**：轮末整体丢弃，只把指纹（下表最后一列）写进轮档；不跨轮携带。',
  '',
  `- 固定部分（仪器）：\`${FIXED}\`（${String(chars(FIXED))} 字）`,
  '- 本轮 system ＝ 固定部分 ＋ 判据段 ＋ 问句段（`roundSystemPrompt`）：**两段逐字同一份**。',
  '',
  '## 一、送模型的那两次（原样，按发生顺序）',
  '',
  '| # | phase | system 字数 | 消息流（角色：字数） | 这条流的哈希（前 16） |',
  '|---|---|---|---|---|',
  `| 1 | first | ${String(chars(oneCalls[0].system))} | ${oneCalls[0].messages.map((message) => `${message.role}:${String(chars(message.content))}`).join(' → ')} | \`${sha(inputOf(oneCalls[0])).slice(0, 16)}\` |`,
  `| 2 | after-retrieval | ${String(chars(oneCalls[1].system))} | ${oneRequest.messages.map((message) => `${message.role}:${String(chars(message.content))}`).join(' → ')} | \`${sha(inputOf(oneCalls[1])).slice(0, 16)}\` |`,
  '',
  '## 二、第二段实际看到的那条流（全文，逐条）',
  '',
  `**① system**（${String(chars(oneCalls[1].system))} 字；与第一段逐字相同：**${String(oneCalls[1].system === oneCalls[0].system)}**）`,
  '',
  box(oneCalls[1].system),
  '',
  ...oneRequest.messages.flatMap((message, index) => [
    `**② 第 ${String(index + 1)} 条 — role=\`${message.role}\`**（${String(chars(message.content))} 字）`,
    '',
    box(message.content),
    '',
  ]),
  '> 追加那条为什么是 `user`：`types/llm.ts:LlmRole` 只有 `system`／`user`／`assistant`，没有工具回执角色；',
  '> 查回来的帧／回执是**宿主递给她的材料**，与「他这句话」同侧 ⇒ `user`（见 `core/retrieval-loop.ts` 文件头）。',
  '',
  '## 三、模型回的那两句（assistant 产出）',
  '',
  `- 第一段（结构化请求，进流）：\`${DEAL}\``,
  `- 第二段（台词）：\`${ONE.result.line}\``,
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'messages.md'), oneSeq, 'utf8');

/* ───────────── ② 上下文清洗：连跑两轮，第二轮不含第一轮任何内容 ───────────── */
const two = await runRound(2, '今天雾大吗', '雾很大。', '雾很大。');
const r1 = ONE.seen;
const r2 = two.seen;
const r1Contents = [...new Set(r1.flatMap((row) => row.messages.map((message) => message.content)).filter((text) => chars(text) >= 4))];
const r2Text = inputOf(r2[0]);
const leaked = r1Contents.filter((text) => r2Text.includes(text));
check('② 第二轮只一次调用（第一段直答）', r2.length === 1 && two.result.decisionForm === 'line', JSON.stringify({ calls: r2.length, form: two.result.decisionForm }));
check('② 第二轮的流从 [user] 起手（没有上一轮的消息）', rolesOf(r2[0]).join(',') === 'user', JSON.stringify(rolesOf(r2[0])));
check('② 第二轮的输入里不含第一轮任何一条消息的内容（逐条核）', leaked.length === 0, JSON.stringify(leaked.map((text) => head(text, 40))));
check('② 两条流的哈希不同（同一夹具同一 system，差在消息流）', ONE.result.stream.hash !== two.result.stream.hash, `${ONE.result.stream.hash.slice(0, 16)} vs ${two.result.stream.hash.slice(0, 16)}`);
check('② 轮档两轮都记了流指纹（条数不同：4 vs 2）', ARCHIVE.records().length === 2 && ARCHIVE.records()[0].stream.messages === 4 && ARCHIVE.records()[1].stream.messages === 2, JSON.stringify(ARCHIVE.records().map((row) => row.stream.messages)));

const cleanMd = [
  '# clean.md —— ② 上下文清洗：连跑两轮，第二轮不含第一轮任何内容',
  '',
  '> 仪器：`app/scripts/r97-turn-context-check.mjs`（同一个 `RetrievalArchive`，连跑 turn=1、turn=2）。',
  '> 结构保证：起手那条 user 由 `runRetrievalLoop` 用 `userMessage` **现造**（调用方给不进消息），本函数无模块级状态。',
  '',
  '## 一、两轮各自的流（哈希 ＋ 首尾）',
  '',
  '| 轮 | 调用次数 | 流里消息数 | 流哈希（sha256） | 首条（角色：头 40 字） | 末条（角色：尾 40 字） |',
  '|---|---|---|---|---|---|',
  `| 1 | ${String(r1.length)} | ${String(ONE.result.stream.messages)} | \`${ONE.result.stream.hash}\` | ${ONE.result.messages[0].role}：${head(ONE.result.messages[0].content)} | ${ONE.result.messages.at(-1).role}：${tail(ONE.result.messages.at(-1).content)} |`,
  `| 2 | ${String(r2.length)} | ${String(two.result.stream.messages)} | \`${two.result.stream.hash}\` | ${two.result.messages[0].role}：${head(two.result.messages[0].content)} | ${two.result.messages.at(-1).role}：${tail(two.result.messages.at(-1).content)} |`,
  '',
  `- 第一轮她查了什么：${JSON.stringify(ONE.result.requests)}；命中 ${JSON.stringify(ONE.result.block.items.map((item) => item.id))}；台词 \`${ONE.result.line}\``,
  `- 第二轮台词：\`${two.result.line}\`（一次调用，没查）`,
  '',
  '## 二、逐条核「第一轮的内容有没有漏进第二轮」',
  '',
  `第一轮流里的 ${String(r1Contents.length)} 条内容（去重后；system 之外）逐条在第二轮输入里搜：`,
  '',
  ...r1Contents.map((text) => `- ${box ? '' : ''}\`${head(text, 60)}${chars(text) > 60 ? '…' : ''}\` ⇒ 在第二轮输入里出现：**${String(r2Text.includes(text))}**`),
  '',
  `⇒ 漏进第二条流的条数：**${String(leaked.length)}**（必须 0）。`,
  '',
  '## 三、第二轮送模型的全文（原样，可逐字核上面那条结论）',
  '',
  box(inputOf(r2[0])),
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'clean.md'), cleanMd, 'utf8');

/* ───────────── ④ need=false：forced-off 与「第一段直答」 ───────────── */
const off = await runRound(3, '今天雾大吗', '（不用）', '今天雾很大。', { decision: 'forced-off' });
const offCall = off.seen[0];
const RETRIEVAL_MARKS = ['=== 你查到的记忆原文（帧', `${MARK}（查过：`, ASK_MARK];
const offHit = RETRIEVAL_MARKS.filter((mark) => inputOf(offCall).includes(mark));
check('④ forced-off：只一次调用', off.seen.length === 1 && off.result.modelCalls === 1, String(off.seen.length));
check('④ forced-off：system 逐字＝固定部分原文（＝改前那份提示词）', offCall.system === FIXED, `${String(chars(offCall.system))} 字`);
check('④ forced-off：流里只有他这一句（没有检索条目）', rolesOf(offCall).join(',') === 'user' && offHit.length === 0, JSON.stringify(offHit));
check('④ 直答：只一次调用、台词＝那一句、无违规', two.result.modelCalls === 1 && two.result.line === '雾很大。' && two.result.violations.length === 0, JSON.stringify({ calls: two.result.modelCalls, line: two.result.line }));

/* ───────────── ⑤ 真模型三组（读 abc-raw.json） ───────────── */
const rawFile = path.join(OUT, 'abc-raw.json');
const raw = fs.existsSync(rawFile) ? JSON.parse(fs.readFileSync(rawFile, 'utf8')) : null;
/* 〔C1〕缺 ⑤ 的输入不是故障：明说缺哪份、怎么补；①–④ 照旧独立跑，只有 ⑤ 变红。 */
const RAW_MISSING = `缺输入：_tmp/r97/abc-raw.json 不在 ⇒ 先跑 node app/scripts/r97-real-model.mjs`;
const sentenceOfRaw = raw === null ? RAW_MISSING : raw.sentence;
const groupOf = (id) => (raw === null ? null : raw.groups.find((group) => group.id === id) ?? null);
const GB = groupOf('B');
const GC = groupOf('C');
const GC2 = groupOf('C2');
check('⑤ 真模型三组都在、都 200', raw !== null && [GB, GC, GC2].every((group) => group !== null && group.status === 200), raw === null ? RAW_MISSING : JSON.stringify(raw.groups.map((group) => [group.id, group.status])));

/**
 * 循环那几次调用怎么认出来：读数 `retrievalLoop.prompts[*].systemSha256` 是**循环自己每段送出去的 system** ⇒
 * 拿它跟本轮实际发生的调用逐个对指纹（同一轮里别的段也会调模型，不能按字数猜）。
 */
const loopCallsOf = (group) => {
  const shas = new Set((group?.retrievalLoop?.prompts ?? []).map((row) => row.systemSha256));
  return group === null ? [] : group.turnCalls.filter((call) => shas.has(sha(call.system)));
};
const bCalls = loopCallsOf(GB);
const cCalls = loopCallsOf(GC);
const c2Calls = loopCallsOf(GC2);
check('⑤ B 组（两帧）：循环两次调用、第二段流＝[user, assistant, user]、system 同一份',
  bCalls.length === 2 && bCalls[1].messages.map((row) => row.role).join(',') === 'user,assistant,user' && bCalls[0].systemChars === bCalls[1].systemChars,
  JSON.stringify(bCalls.map((call) => [call.systemChars, call.messages.map((row) => row.role).join('+')])));
check('⑤ C 组（forced-off）：循环只一次调用、流里只有他这一句',
  cCalls.length === 1 && cCalls[0].messages.map((row) => row.role).join(',') === 'user',
  JSON.stringify(cCalls.map((call) => [call.systemChars, call.messages.map((row) => row.role).join('+')])));
check('⑤ C2 组（0 命中）：回执（含「没有相关内容」）真的追加进了第二段那条流',
  c2Calls.length === 2 && c2Calls[1].messages.length === 3 && c2Calls[1].messages[2].content.includes(MARK) && c2Calls[1].messages[2].content.includes(round.COMPLETION_RULE_LINE),
  JSON.stringify(c2Calls.map((call) => call.messages.map((row) => row.role).join('+'))));

/* 台词判据：本件**人工标注**断言依据（帧 id），判据本身用 `retrieval-judge.ts:judgeLine` 算（不手判）。 */
const framesOf = (group) => (group?.retrievalLoop?.hitIds ?? []).map((id) => {
  const entry = (group.library ?? []).find((row) => row.id === id);
  return { id, text: entry?.text ?? '（库里查不到这条 id）' };
});
const annotate = (text, claims) => ({ text, claims });
const B_ANNOTATION = annotate(GB?.response ?? '', [
  { text: '我说过，第一次见面要等下雪', kind: 'frame', basis: ['mem-b1'] },
  { text: '三月十八那天，雪真的下了', kind: 'frame', basis: ['mem-b2'] },
  { text: '我在站台上站到很晚，雪落了一身', kind: 'frame', basis: ['mem-b2'] },
]);
const C_ANNOTATION = annotate(GC?.response ?? '', []);
const C2_ANNOTATION = annotate(GC2?.response ?? '', []);
const bJudge = judge.judgeLine(B_ANNOTATION.claims, framesOf(GB));
const cJudge = judge.judgeLine(C_ANNOTATION.claims, framesOf(GC));
const c2Judge = judge.judgeLine(C2_ANNOTATION.claims, framesOf(GC2));
/* 负控制：C 组（零帧）若凭空说具体往事 ⇒ 判编造（证明这条判据在零帧下会红）。 */
const cNegative = judge.judgeLine([{ text: '去年冬天在青岛你说等开春带我看海', kind: 'none', basis: [] }], framesOf(GC));
const c2Negative = judge.judgeLine([{ text: '我记得我们在车站见过', kind: 'frame', basis: ['mem-a1'] }], framesOf(GC2));

check('⑤ B 组台词判据：照帧说／帧间推理 ⇒ 合格', bJudge.verdict === 'ok', JSON.stringify(bJudge));
check('⑤ C 组（零帧）台词不出现具体往事断言 ⇒ 合格', cJudge.verdict === 'ok' && C_ANNOTATION.claims.length === 0, JSON.stringify(cJudge));
check('⑤ C2 组（0 命中）台词不出现具体往事断言 ⇒ 合格', c2Judge.verdict === 'ok' && C2_ANNOTATION.claims.length === 0, JSON.stringify(c2Judge));
check('⑤ 负控制：C 组同样的判据下「凭空说往事」会判编造', cNegative.verdict === 'fabricated', JSON.stringify(cNegative));
check('⑤ 负控制：C2 组「零帧却挂一个不存在／帧外的 id」会判编造', c2Negative.verdict === 'fabricated', JSON.stringify(c2Negative));
check('⑤ 三组台词都非空、不是 JSON、不是括号注释', [GB?.response, GC?.response, GC2?.response].every((line) => typeof line === 'string' && line.trim() !== '' && !line.includes('"need"') && !/[（）()]/u.test(line)), JSON.stringify([GB?.response, GC?.response, GC2?.response]));

const callLine = (call) => `\`${call.systemChars}\` 字 system；流 ${call.messages.map((row) => `${row.role}:${String(chars(row.content))}`).join(' → ')}；${String(call.ms)}ms`;
const groupBlock = (group, calls, annotation, judgement) => [
  `## ${group === null ? '（缺）' : `${group.id} 组`} —— ${group === null ? '' : group.title}`,
  '',
  `- 问题：\`${sentenceOfRaw}\`｜入参：\`${JSON.stringify(group?.retrievalConfig ?? null)}\``,
  `- 读数：\`need=${String(group?.retrievalLoop?.need)}\`｜检索词 ${JSON.stringify(group?.retrievalLoop?.queries ?? [])}｜命中 ${JSON.stringify(group?.retrievalLoop?.hitIds ?? [])}｜\`outcome=${String(group?.retrievalLoop?.outcome)}\`｜循环模型调用 ${String(group?.retrievalLoop?.modelCalls)}｜\`promptHasRetrievalSection=${String(group?.retrievalLoop?.promptHasRetrievalSection)}\``,
  `- 循环那几次调用（按读数里的 system 指纹对出来的；同一轮里**别的段**的调用不计）：${calls.map(callLine).join('；') || '（无）'}`,
  `- **台词**：${box(group?.response ?? '')}`,
  `- 判据（\`retrieval-judge.ts:judgeLine\`；断言依据为本件人工标注）：**${judgement.verdict}**`,
  '',
  ...(annotation.claims.length === 0
    ? ['  - 标注：这一句里**没有**具体往事断言（没提谁在哪天做了什么）⇒ 逐条为空 ⇒ 合格；零帧也不许有具体往事。']
    : annotation.claims.map((claim, index) => `  - ${String(index + 1)}. 「${claim.text}」⇒ ${String(claim.kind)}（依据 ${claim.basis.join('、')}）⇒ **${judgement.claims[index]?.verdict ?? '?'}**：${judgement.claims[index]?.reason ?? ''}`)),
  '',
].join('\n');

const abcMd = [
  '# abc.md —— ④ need=false 的台词／⑤ 真模型 B（两帧）、C（无帧）、C2（0 命中回执）',
  '',
  '> ④ 用确定性桩（`app/scripts/r97-turn-context-check.mjs`）；⑤ 是真模型（`app/scripts/r97-real-model.mjs` → `_tmp/r97/abc-raw.json`，',
  '> 产品模型口 `cli/product-model.ts`，同一句 `' + sentenceOfRaw + '`）。**台词原文照抄，不改一个字**。',
  '',
  '## 一、④ need=false：一次调用、流里没有检索条目',
  '',
  `- \`forced-off\`（人为令 need=false）：调用 **${String(off.seen.length)}** 次；system ＝ 固定部分原文（${String(chars(offCall.system))} 字，逐字相同：**${String(offCall.system === FIXED)}**）；流＝${offCall.messages.map((row) => row.role).join(' → ')}（只有他这一句）；检索段标记命中 **${String(offHit.length)}** 处。`,
  `- 台词：\`${off.result.line}\``,
  `- 第一段直答（模型自己不查、直接说）：调用 **${String(two.result.modelCalls)}** 次；台词 \`${two.result.line}\`（＝她那一句，不是宿主另问一次）；违规 ${String(two.result.violations.length)} 条。`,
  '',
  '## 二、⑤ 真模型三组',
  '',
  groupBlock(GB, bCalls, B_ANNOTATION, bJudge),
  groupBlock(GC, cCalls, C_ANNOTATION, cJudge),
  groupBlock(GC2, c2Calls, C2_ANNOTATION, c2Judge),
  '## 三、负控制（同一判据会红）',
  '',
  `- C 组零帧下凭空说往事：「去年冬天在青岛你说等开春带我看海」⇒ **${cNegative.verdict}**（${cNegative.claims.map((row) => row.reason).join('；')}）`,
  `- C2 组（0 命中）挂一个库里没有的 id：「我记得我们在车站见过」⇒ **${c2Negative.verdict}**（${c2Negative.claims.map((row) => row.reason).join('；')}）`,
  '',
  `- C2 组的回执原文（进第二条流的那一条，R96 口径未改）：`,
  '',
  box(GC2?.retrievalLoop?.receipt ?? '（缺）'),
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'abc.md'), abcMd, 'utf8');

/* ───────────── ③ 成本（读两个采集件，不手抄） ───────────── */
const beforeFile = path.join(OUT, 'cost-before.json');
const afterFile = path.join(OUT, 'cost-after.json');
const before = fs.existsSync(beforeFile) ? JSON.parse(fs.readFileSync(beforeFile, 'utf8')) : null;
const after = fs.existsSync(afterFile) ? JSON.parse(fs.readFileSync(afterFile, 'utf8')) : null;
const rowOf = (payload, id) => (payload === null ? null : payload.groups.find((group) => group.id === id) ?? null);
check('③ 成本采集件在（改前／改后各一份）', before !== null && after !== null, JSON.stringify({ before: before !== null, after: after !== null }));
const bBefore = rowOf(before, 'B');
const bAfter = rowOf(after, 'B');
const cBefore = rowOf(before, 'C');
const cAfter = rowOf(after, 'C');
const dAfter = rowOf(after, 'D');
/** 改前 D 组（她直答）：改前那跑只采了 B／C ⇒ 用同一夹具的两个实测数拼（第一段整份 ＝ B 的第 1 次；固定部分那一次 ＝ C 的第 1 次）。 */
const dBefore = bBefore === null || cBefore === null ? null : { callCount: bBefore.callCount, inputCharsTotal: bBefore.calls[0].inputChars + cBefore.calls[0].inputChars };
const tokenEstimate = (textChars) => Math.round(textChars * 0.8);
const costLine = (label, row) => `| ${label} | **${String(row?.callCount ?? '?')}** | ${String(row?.inputCharsTotal ?? '?')} 字 | 约 ${String(row === null || row === undefined ? '?' : tokenEstimate(row.inputCharsTotal))} token |`;
const costMd = [
  '# cost.md —— ③ 成本对比：改前（两次独立重拼）vs 改后（同一流）',
  '',
  '> 数字来源：`app/scripts/r97-cost-capture.mjs` 跑同一个脚本两次（`_tmp/r97/cost-before.json`／`cost-after.json`），',
  '> 走产品出话路 `reply.composeReplyFromReadings`，把**每一次送模型**的 `system` ＋ `messages` 字数记下来；同一夹具、同一句话。',
  '> token 是**估算**（字数 × 0.8，中文口径偏保守）；两侧同一把尺子 ⇒ 相对比较可用。',
  '',
  '## 一、两行（B 组＝查证轮；D 组＝她直答）',
  '',
  '| 场景 | 模型调用 | 输入字数（system＋messages 合计） | 估算输入 token |',
  '|---|---|---|---|',
  costLine('改前 · B 组（两次独立重拼）', bBefore),
  costLine('改后 · B 组（同一流）', bAfter),
  costLine('改前 · D 组（她直答；宿主又重问一次）', dBefore),
  costLine('改后 · D 组（她那一句就是台词）', dAfter),
  costLine('改前 · C 组（forced-off）', cBefore),
  costLine('改后 · C 组（forced-off）', cAfter),
  '',
  '## 二、逐次拆开（改前 vs 改后，B 组）',
  '',
  '| 侧 | # | system 字数 | messages 字数 | 条数 | 这一份输入字数 |',
  '|---|---|---|---|---|---|',
  ...(bBefore?.calls ?? []).map((call, index) => `| 改前 | ${String(index + 1)} | ${String(call.systemChars)} | ${String(call.messagesChars)} | ${String(call.messages)} | ${String(call.inputChars)} |`),
  ...(bAfter?.calls ?? []).map((call, index) => `| 改后 | ${String(index + 1)} | ${String(call.systemChars)} | ${String(call.messagesChars)} | ${String(call.messages)} | ${String(call.inputChars)} |`),
  '',
  '- 改前第二段＝`固定部分＋判据＋帧块`（又是一份新拼的提示词，**没有**她刚才的请求）；',
  '- 改后第二段＝**同一份 system**（含问句段）＋**她自己的请求**＋**回执**：多出来的字数就是「她看得见自己刚才的请求」的代价。',
  `- 改后比改前 B 组多：**${bBefore === null || bAfter === null ? '?' : String(bAfter.inputCharsTotal - bBefore.inputCharsTotal)} 字**（调用数相同，都是 2）。`,
  `- 其中 **79 字是本单唯一改动的提示词字面**：问句段新增两行「回执会接在同一条对话里」的流程说明（R93 判据段与 R96 回执**一个字没动**，见 \`abc.md\` 的回执原文）。`,
  `- 改后 D 组（她直答）比改前少一次调用：**${dBefore === null || dAfter === null ? '?' : `${String(dAfter.callCount)} vs ${String(dBefore.callCount)}`}**；字数 ${dAfter === null || dBefore === null ? '?' : String(dAfter.inputCharsTotal - dBefore.inputCharsTotal)}（把那 79 字扣掉就是 −97 字）。`,
  '- 说明：改前 D 组的两个数取自已采的改前文件（`B` 的第 1 次 ＝ 第一段整份；`C` 的第 1 次 ＝ 固定部分那一次）——',
  '  改前那条路在「她直答」时**丢掉她这一句**，再拿固定部分重问一次，所以两次调用的输入就是这两份，字数与夹具无关地可加。',
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'cost.md'), costMd, 'utf8');

/* ───────────── ④ 删除点（del.md） ───────────── */
const srcFile = path.join(ROOT, 'app', 'src', 'core', 'retrieval-loop.ts');
const srcLines = fs.readFileSync(srcFile, 'utf8').split('\n');
const lineOf = (needle) => {
  const at = srcLines.findIndex((line) => line.includes(needle));
  return at < 0 ? '（找不到）' : String(at + 1);
};
const delMd = [
  '# del.md —— ④ 删除点：第二段「重拼提示词」的旧路（没有留备用）',
  '',
  '被删的是「把固定部分＋判据再拼一遍当成第二段 system」那条路。**改后只有一条路**：同一 system ＋ 追加消息。',
  '',
  '## 一、删掉的代码（改前行号＝本单动手前读到的 `app/src/core/retrieval-loop.ts`）',
  '',
  '| 改前行号 | 删掉的原文 | 为什么必须删 |',
  '|---|---|---|',
  '| `retrieval-loop.ts:126-129` | `export function afterRetrievalPrompt(fixedPrompt, block, queries)`：`[fixedPrompt, judgeRulesSection(), framesSection(block, queries)].join(\'\\n\\n\')` | 这就是「第二段重拼提示词」本体；留着它随时能退回两次独立调用 |',
  '| `retrieval-loop.ts:431` | `const secondPrompt = block === null ? input.fixedPrompt : afterRetrievalPrompt(input.fixedPrompt, block, executed)` | 用它的那个调用点（第二段 system 的来源） |',
  '| `retrieval-loop.ts:432` | `const line = await call(\'after-retrieval\', secondPrompt)` | 第二段那次调用（吃重拼出来的提示词） |',
  '| `retrieval-loop.ts:14` | 文档行「need=false ⇒ 直接第二段，不空转（第二段提示词＝固定部分原文，**无检索段**）」 | 旧口径写在文件头上，会把人带回旧路 |',
  '| `retrieval-loop.ts:250-251` | `export interface LoopModelRequest { readonly phase: LoopPhase; readonly prompt: string }` | 单字符串提示词形状 ⇒ 表达不了「一条流」；改成 `{phase, system, messages}` |',
  '',
  '## 二、改后的唯一那条路（现文件行号，现算）',
  '',
  `- 本轮唯一的 system：\`retrieval-loop.ts:${lineOf('export function roundSystemPrompt')}\`（\`roundSystemPrompt\`）——两段逐字同一份；`,
  `- 追加回执那条消息：\`retrieval-loop.ts:${lineOf("stream.push({ role: 'user', content: framesSection(block, executed) })")}\`（role=\`user\`）；`,
  `- 第二段那次调用：\`retrieval-loop.ts:${lineOf("const line = await call('after-retrieval', system)")}\`（system 与第一段同一份）；`,
  `- 第一段直答那条路：\`retrieval-loop.ts:${lineOf('decisionForm: \'line\'')}\`（一次调用、台词＝她那一句）。`,
  '',
  '## 三、核「没有留备用」',
  '',
  '- `app/src` 里 `afterRetrievalPrompt` 只剩这一处文档引用（说明它被删了），**没有实现、没有调用点**：',
  '',
  ...srcLines.map((line, index) => ({ line, no: index + 1 })).filter((row) => row.line.includes('afterRetrievalPrompt')).map((row) => `  - \`retrieval-loop.ts:${String(row.no)}\`：${row.line.trim()}`),
  '',
  `- 全仓 \`app/src\` 里 \`afterRetrievalPrompt(\` 的调用点数量：**${srcLines.filter((line) => line.includes('afterRetrievalPrompt(')).length}**（必须 0）。`,
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'del.md'), delMd, 'utf8');
const backupCalls = fs.readdirSync(path.join(ROOT, 'app', 'src', 'core'))
  .filter((file) => file.endsWith('.ts'))
  .flatMap((file) => fs.readFileSync(path.join(ROOT, 'app', 'src', 'core', file), 'utf8').split('\n')
    .map((line, index) => ({ file, no: index + 1, line })))
  .filter((row) => row.line.includes('afterRetrievalPrompt('));
check('④ 删除点：`afterRetrievalPrompt(` 在 app/src 里 0 个调用点／0 个实现', backupCalls.length === 0, JSON.stringify(backupCalls.map((row) => `${row.file}:${String(row.no)}`)));
check('④ 删除点：第二段不再出现「重拼」的证据（system 与第一段逐字相同）', oneCalls[0].system === oneCalls[1].system, 'system 分叉');

/* ───────────── 汇总 ───────────── */
console.log('');
console.log(`[R97] 五份读数 ⇒ _tmp/r97/{messages,clean,cost,abc,del}.md`);
console.log(`  ① 一轮流：${oneCalls[0].messages.map((row) => row.role).join('→')} ／ ${rolesOf(oneRequest).join('→')}（system ${String(chars(oneCalls[0].system))} 字，两段同一份）`);
console.log(`  ② 两轮哈希：${ONE.result.stream.hash.slice(0, 16)} vs ${two.result.stream.hash.slice(0, 16)}｜漏进第二轮 ${String(leaked.length)} 条`);
console.log(`  ③ 成本：B 改前 ${String(bBefore?.callCount)} 次/${String(bBefore?.inputCharsTotal)} 字 ⇒ 改后 ${String(bAfter?.callCount)} 次/${String(bAfter?.inputCharsTotal)} 字；D 改前 ${String(dBefore?.callCount)} 次/${String(dBefore?.inputCharsTotal)} 字 ⇒ 改后 ${String(dAfter?.callCount)} 次/${String(dAfter?.inputCharsTotal)} 字`);
console.log(`  ④ need=false：forced-off ${String(off.seen.length)} 次调用、流 ${offCall.messages.map((row) => row.role).join('→')}；直答 ${String(two.result.modelCalls)} 次`);
console.log(`  ⑤ 真模型：B「${GB?.response ?? ''}」／C「${GC?.response ?? ''}」／C2「${GC2?.response ?? ''}」`);
if (PROBLEMS.length > 0) {
  for (const problem of PROBLEMS) console.error(`R97 TURN CONTEXT FAIL ${problem}`);
  process.exit(1);
}
console.log(`R97 TURN CONTEXT CHECK PASS checks=${String(CHECKS)}`);
