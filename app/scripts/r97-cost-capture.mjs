#!/usr/bin/env node
/**
 * app/scripts/r97-cost-capture.mjs —— 〔R97〕成本读数采集（改前／改后**跑同一个脚本**，不吃改后的新 API）
 *
 * 它只做一件事：走产品出话路 `reply.composeReplyFromReadings`，把**每一次送模型**的 `LlmRequest`
 * 原样记下来（`system` 全文、`messages` 全文、各自字数），落 `_tmp/r97/cost-<label>.json`。
 * 因为只吃公开路径（`composeReplyFromReadings` ＋ 注入的 `Llm`），**改前改后都能跑**：
 * ```
 * <node> app/scripts/r97-cost-capture.mjs --label before    # 改前（两次独立重拼）
 * <node> app/scripts/r97-cost-capture.mjs --label after     # 改后（单轮一条消息流）
 * ```
 * ⇒ 两行读数（调用数／输入字数）由 `_tmp/r97/cost.md` 直接读这两个 json，不手抄。
 *
 * 两组（与 R95 的组名对齐）：
 * - **B 组**：库里只给两帧，模型请求检索（`need=true`）⇒ 命中回执 ＋ 台词；
 * - **C 组**：不给检索（`decision:'forced-off'`）⇒ 零帧、只一次调用。
 *
 * 模型口＝**确定性桩**（不联网、不读 `~/.dsh`）：第一段回结构化请求，第二段回固定台词。
 * 判「哪一次是第一段」的桩规则（两个版本都成立）：
 * `system` 里有问句段 **且** `messages` 只有一条 ⇒ 第一段；其余 ⇒ 说话段。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'r97');
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const at = process.argv.indexOf('--label');
const LABEL = at === -1 ? 'after' : (process.argv[at + 1] ?? 'after');
const chars = (text) => [...String(text)].length;

const reply = await import(dist('core/reply.js'));
const expr = await import(dist('core/expression-derivation.js'));

const ASK_MARK = '=== 这一轮先决定：要不要查记忆？查什么？ ===';

/* ───────────── 夹具（仪器值，不是产品值；与 r95-real-model.mjs 的 B／C 组同形） ───────────── */
const LIBRARY_B = [
  { id: 'mem-b1', text: '她说过，第一次见面要等下雪。', at: 1762041600, lastAt: 1762041600 },
  { id: 'mem-b2', text: '三月十八那天，她在站台上站到很晚，雪落了一身；那天约的就是第一次见面。', at: 1773792000, lastAt: 1773792000 },
];
const { readMemoryEntriesForRetrieval } = await import(dist('adapters/memory-store.js'));
const MEMORIES = readMemoryEntriesForRetrieval(LIBRARY_B);

const SECTIONS = {
  persona: '身份：蓝鲸娘。',
  emotion: '喜悦=0.5',
  affection: '亲密=0.5｜承诺=0.5｜信任=0.5｜思念=0.5｜焦虑=0.5｜回避=0.5',
  derived: '净值=0.1｜矛盾度=0.2｜唤醒=0.3',
  expression: '第一维 句长=中',
  world: '山里的清晨，门外的雾还没散。',
  sentence: '你还记得我们第一次见面吗',
};
const PROMPT_ENV = { model: 'r97-fixture-model', clock: { nowMilliseconds: () => 1700000000000 }, writer: () => {} };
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

/** 桩模型：第一段给结构化请求，说话段给固定台词；每一次请求原样记账。 */
function stub(decisionAnswer, speakAnswer) {
  const seen = [];
  const llm = {
    async complete(request) {
      const isFirst = String(request.system).includes(ASK_MARK) && (request.messages ?? []).length === 1;
      seen.push({ system: String(request.system), messages: (request.messages ?? []).map((row) => ({ role: row.role, content: row.content })) });
      return isFirst ? decisionAnswer : speakAnswer;
    },
  };
  return { llm, seen };
}

const TURN_NO = { B: 1, C: 2 };
async function runGroup(id, retrievalLoop, decisionAnswer, speakAnswer) {
  const model = stub(decisionAnswer, speakAnswer);
  const out = await reply.composeReplyFromReadings(readingsFixture(), model.llm, TURN, {
    prompts: PROMPT_ENV, expression: EXPRESSION, selfView: SELF_VIEW, retrievalLoop,
  });
  const calls = model.seen.map((request) => ({
    systemChars: chars(request.system),
    messagesChars: request.messages.reduce((sum, row) => sum + chars(row.content), 0),
    messages: request.messages.length,
    inputChars: chars(request.system) + request.messages.reduce((sum, row) => sum + chars(row.content), 0),
    systemHead: [...request.system].slice(0, 40).join(''),
    messagesRoles: request.messages.map((row) => row.role),
  }));
  return {
    id,
    text: out.text,
    calls,
    callCount: calls.length,
    inputCharsTotal: calls.reduce((sum, row) => sum + row.inputChars, 0),
    result: model.seen,
    reading: out.retrieval ?? null,
  };
}

const REQUEST_B = JSON.stringify({ need: true, queries: ['她说过，第一次见面要等下雪。', '三月十八那天，她在站台上站到很晚，雪落了一身；那天约的就是第一次见面。'], why: '她在确认第一次见面这件事' });
const B = await runGroup('B', { turn: TURN_NO.B, memories: MEMORIES, memoryOptions: { now: 1701600000 } }, REQUEST_B, '那我等下次下雪。');
const C = await runGroup('C', { turn: TURN_NO.C, decision: 'forced-off', memories: MEMORIES, memoryOptions: { now: 1701600000 } }, '（不用）', '今天雾很大。');
/**
 * D 组＝**她直接答**（第一段没给 `{…}`）：改前那条路会把她这一句**丢掉**，再拿固定部分重问一次（2 次调用）；
 * 〔R97〕她这一句就是台词（1 次调用）。
 * ⚠️ `cost-before.json` 里没有 D 行（采集脚本改前那一跑只有 B／C），改前的 D 用**同一夹具、同一句话**的
 * 两个实测数拼出：`B.calls[0]`（第一段整份输入）＋ `C.calls[0]`（固定部分那一次）；`_tmp/r97/cost.md` 里写明。
 */
const D = await runGroup('D', { turn: 3, memories: MEMORIES, memoryOptions: { now: 1701600000 } }, '今天雾很大。', '今天雾很大。');

const payload = {
  label: LABEL,
  at: new Date().toISOString(),
  groups: [B, C, D].map((group) => ({
    id: group.id, callCount: group.callCount, inputCharsTotal: group.inputCharsTotal,
    calls: group.calls, text: group.text,
    reading: group.reading === null ? null : {
      modelCalls: group.reading.modelCalls, phases: group.reading.phases,
      hitIds: group.reading.hitIds, miss: group.reading.miss, outcome: group.reading.outcome,
      promptHasRetrievalSection: group.reading.promptHasRetrievalSection,
      prompts: group.reading.prompts,
    },
  })),
};
fs.writeFileSync(path.join(OUT, `cost-${LABEL}.json`), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
for (const group of payload.groups) {
  console.log(`[${LABEL}] ${group.id}：调用 ${String(group.callCount)} 次｜输入合计 ${String(group.inputCharsTotal)} 字｜各次 ${group.calls.map((row) => `${row.inputChars}(system ${row.systemChars}+msg ${row.messagesChars}/${row.messages}条)`).join(' → ')}｜台词=${JSON.stringify(group.text)}`);
}
console.log(`R97 COST CAPTURE ${LABEL.toUpperCase()} ok → _tmp/r97/cost-${LABEL}.json`);
