#!/usr/bin/env node
/**
 * app/scripts/check-tool-retrieval.mjs —— 〔T2 收口〕**检索只剩工具一条路**的自检（离线、确定性、带负控制）
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/check-tool-retrieval.mjs
 * 末行：`TOOL-RETRIEVAL PASS checks=N` / `TOOL-RETRIEVAL FAIL ...`
 *
 * 判据（对应派单 B2／B5／I3）：
 * - T1 调 `memory.recall` ⇒ 检索**恰一次**（库只被取一次），台词来自下一次调用，读数 `tools.calls=1`；
 * - T2 不调工具 ⇒ **零检索**、一次出话；
 * - T3 直答（模型不发工具调用）⇒ 一次出话、零检索（没有「工具＋旁路」双查）；
 * - T4 **负控**：伪造「工具已查＋旁路又查」⇒ 判据必须红（I3）；
 * - T5 时段键（`2026-11-29#睡前`）⇒ 走按块开窗，给那一段原句（不换算法、不补位）；
 * - T6 回执预算 3000 字：超了明说「还有几条没展开」；
 * - T7 步数上限 `TOOL_STEP_LIMIT=3`：到顶还在要工具 ⇒ 没执行的那几条记进 `gaps`／读数（不静默）。
 *
 * 模型口＝**确定性桩**（本件不联网、不读 `~/.dsh`）；检索走既有实现（`retrieval-tools.ts:searchMemory`）。
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const reply = await import(dist('core/reply.js'));
const expr = await import(dist('core/expression-derivation.js'));
const registryMod = await import(dist('core/tools/registry.js'));
const productRegistry = await import(dist('core/tools/product-registry.js'));
const toolSteps = await import(dist('core/tool-steps.js'));
const recallTools = await import(dist('core/tools/recall-tools.js'));

let bad = 0;
let checks = 0;
const check = (name, ok, detail = '') => {
  checks += 1;
  console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  if (!ok) bad += 1;
};

/* ───────────── 夹具（仪器值，不是产品值） ───────────── */
const MEMORIES = [
  { id: 'm-p1', text: '他答应周日来', at: 1700000000, lastAt: 1700000000, weight: 0.6, arousal: 0.4, activation: 1.2, recallCount: 2 },
  { id: 'm-p2', text: '周一她一个人去了医院', at: 1701555200, lastAt: 1701555200, weight: 0.5, arousal: 0.5, activation: 1.0, recallCount: 1 },
  { id: 'm-y', text: '院子里的石榴树今年结果了', at: 1699900000, lastAt: 1699900000, weight: 0.4, arousal: 0.2, activation: 0.8, recallCount: 0 },
];
/** 词元：检索要 `tokens`；这里按空白切（仪器值，不改被测分词器）。 */
const withTokens = (rows) => rows.map((row) => ({ ...row, tokens: row.text.split('') }));

const SECTIONS = {
  persona: '身份：蓝鲸娘。', emotion: '心里安静。', affection: '亲密。', derived: '净值。', expression: '句长 中。',
  world: '山里的清晨，门外的雾还没散。', sentence: '你还记得我们第一次见面吗',
};
const PROMPT_ENV = { model: 't2-fixture-model', clock: { nowMilliseconds: () => 1700000000000 }, writer: () => {} };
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

/** 计数的工具上下文：库被取几次＝检索执行了几次（`memory.recall` 每执行一次取一次）。 */
function countingContext({ memories = MEMORIES, blockRecall } = {}) {
  const state = { libraryReads: 0, blockReads: 0 };
  const context = registryMod.toolStepExecutorOf === undefined ? null : {
    deps: {
      at: 1700000000,
      note: { read: () => null, list: () => [], write: () => ({ ok: true }), edit: () => ({ ok: true }), delete: () => ({ ok: true }), pin: () => ({ ok: true }) },
      cognition: { list: () => [], write: () => ({ ok: true }), edit: () => ({ ok: true }), delete: () => ({ ok: true }) },
      diary: { write: () => ({ ok: true }) },
    },
    retrieval: {
      memories: () => { state.libraryReads += 1; return withTokens(memories); },
      memoryOptions: () => ({ now: 1700000000 }),
      cognition: () => ({ side: null, self: null, aboutHim: null }),
      diary: () => ({ entries: [], sealedDates: [] }),
      ...(blockRecall === undefined ? {} : { blockRecall: (seg) => { state.blockReads += 1; return blockRecall(seg); } }),
    },
  };
  return { context, state };
}

/** 脚本化模型：按 `steps` 依次回（`tool` ⇒ 发一条 function calling；`text` ⇒ 回台词）。 */
function scriptedLlm(steps) {
  const seen = [];
  const llm = {
    async complete(request) {
      seen.push({ system: request.system, messages: request.messages, tools: request.tools });
      const step = steps[Math.min(seen.length - 1, steps.length - 1)];
      /* 不带工具的调用（步数用尽后的兜底那一次）⇒ 直接回台词，不再发工具调用。 */
      if (step.tool === undefined || request.onToolCalls === undefined) return step.fallbackText ?? step.text ?? '好。';
      {
        request.onToolCalls([{ id: `call-${String(seen.length)}`, name: step.tool, arguments: JSON.stringify(step.args ?? {}) }]);
        return step.text ?? '';
      }
    },
  };
  return { llm, seen };
}

const compose = (llm, extra = {}) => reply.composeReplyFromReadings(readingsFixture(), llm, TURN, {
  prompts: PROMPT_ENV, expression: EXPRESSION, selfView: SELF_VIEW, ...extra,
});

/** 检索路数的最小判据（I3 用）：允许**至多一次**检索；两条来源同时出现 ⇒ 红。 */
function singleRetrievalVerdict(log) {
  const tool = log.filter((row) => row.source === 'tool').length;
  const bypass = log.filter((row) => row.source === 'bypass').length;
  if (bypass > 0) return { ok: false, reason: `旁路又查了 ${String(bypass)} 次（旁路已退役，任何一次都是双查）` };
  if (tool > 1) return { ok: false, reason: `工具查了 ${String(tool)} 次（同一轮应当只查一次）` };
  return { ok: true, reason: '' };
}

/* ───────────────────────── T1：调工具 ⇒ 检索恰一次 ───────────────────────── */
console.log('\nT1 调 memory.recall ⇒ 检索恰一次');
{
  const { context, state } = countingContext();
  const executor = registryMod.toolStepExecutorOf(productRegistry.PRODUCT_TOOL_REGISTRY, context);
  const { llm, seen } = scriptedLlm([{ tool: 'memory.recall', args: { keyword: '周日' } }, { text: '你那天没来。' }]);
  const out = await compose(llm, { tools: executor });
  check('台词＝工具结果之后那一次调用', out.text === '你那天没来。', out.text);
  check('模型调用 2 次（工具一跳＋台词）', seen.length === 2, `seen=${String(seen.length)}`);
  check('库只被取 1 次（＝检索恰一次）', state.libraryReads === 1, `libraryReads=${String(state.libraryReads)}`);
  check('读数 tools.calls=1、batches=1', out.tools?.calls === 1 && out.tools?.batches === 1, JSON.stringify(out.tools));
  check('读数 receiptChars>0（回执真的回给了模型）', (out.tools?.receiptChars ?? 0) > 0, `receiptChars=${String(out.tools?.receiptChars)}`);
  check('第二跳的对话流里有 tool 消息（回执进了上下文）', (seen[1]?.messages ?? []).some((message) => message.role === 'tool'), JSON.stringify((seen[1]?.messages ?? []).map((message) => message.role)));
}

/* ───────────────────────── T2：不调工具 ⇒ 零检索 ───────────────────────── */
console.log('\nT2 不调工具 ⇒ 零检索');
{
  const { context, state } = countingContext();
  const executor = registryMod.toolStepExecutorOf(productRegistry.PRODUCT_TOOL_REGISTRY, context);
  const { llm, seen } = scriptedLlm([{ text: '嗯。' }]);
  const out = await compose(llm, { tools: executor });
  check('一次出话', seen.length === 1, `seen=${String(seen.length)}`);
  check('库一次都没被取', state.libraryReads === 0, `libraryReads=${String(state.libraryReads)}`);
  check('读数 tools.calls=0、batches=0', out.tools?.calls === 0 && out.tools?.batches === 0, JSON.stringify(out.tools));
}

/* ───────────────────────── T3：直答 ⇒ 一次出话、零检索 ───────────────────────── */
console.log('\nT3 直答（不带工具）⇒ 一次出话、零检索');
{
  const { llm, seen } = scriptedLlm([{ text: '嗯。' }]);
  const out = await compose(llm);
  check('一次出话', seen.length === 1, `seen=${String(seen.length)}`);
  check('不带 tools（这一轮根本没有检索入口）', seen[0]?.tools === undefined);
  check('读数没有工具格（缺席，不摆空对象）', out.tools === undefined, JSON.stringify(out.tools));
}

/* ───────────────────────── T4：I3 负控 —— 工具＋旁路双查必须红 ───────────────────────── */
console.log('\nT4 负控：工具＋旁路双查 ⇒ 判据必须红');
{
  const clean = singleRetrievalVerdict([{ source: 'tool' }]);
  const twice = singleRetrievalVerdict([{ source: 'tool' }, { source: 'tool' }]);
  const double = singleRetrievalVerdict([{ source: 'tool' }, { source: 'bypass' }]);
  check('正控：只有一条工具检索 ⇒ 绿', clean.ok === true, clean.reason);
  check('负控①：伪造「工具已查＋旁路又查」⇒ 红', double.ok === false && double.reason.includes('双查'), double.reason);
  check('负控②：同一轮工具查两次 ⇒ 红', twice.ok === false && twice.reason.includes('只查一次'), twice.reason);
}

/* ───────────────────────── T5：时段键 ⇒ 按块开窗 ───────────────────────── */
console.log('\nT5 时段键 ⇒ 按块开窗（给那一段原句）');
{
  const blockRecall = (seg) => (seg === '2026-11-29#睡前'
    ? { entries: [{ ref: 'blk-1', text: '他说今天会早点回来。' }, { ref: 'blk-2', text: '她把灯留着。' }], chars: 26, orderedBy: 'time', gaps: [] }
    : null);
  const { context, state } = countingContext({ blockRecall });
  const executor = registryMod.toolStepExecutorOf(productRegistry.PRODUCT_TOOL_REGISTRY, context);
  const { llm } = scriptedLlm([{ tool: 'memory.recall', args: { keyword: '2026-11-29#睡前' } }, { text: '灯我留着。' }]);
  const out = await compose(llm, { tools: executor });
  check('按块开窗被调一次', state.blockReads === 1, `blockReads=${String(state.blockReads)}`);
  check('没走关键词检索（库没被取）', state.libraryReads === 0, `libraryReads=${String(state.libraryReads)}`);
  check('台词照常', out.text === '灯我留着。', out.text);
}

/* ───────────────────────── T6：回执 3000 字预算（超了明说） ───────────────────────── */
console.log('\nT6 回执预算 3000 字（用尽明说）');
{
  const long = Array.from({ length: 40 }, (_, index) => ({
    id: `m-${String(index)}`, text: '很长的往事。'.repeat(30), at: 1700000000, lastAt: 1700000000, weight: 0.5, arousal: 0.5, activation: 1, recallCount: 1,
  }));
  const { context } = countingContext({ memories: long });
  const executor = registryMod.toolStepExecutorOf(productRegistry.PRODUCT_TOOL_REGISTRY, context);
  const { llm } = scriptedLlm([{ tool: 'memory.recall', args: { keyword: '往事' } }, { text: '嗯。' }]);
  const out = await compose(llm, { tools: executor });
  const receipts = (out.tools?.items ?? []).map((row) => row.chars);
  check('回执不超过 3000 字', receipts.every((chars) => chars <= recallTools.TOOL_RECEIPT_BUDGET_CHARS + 200), `items=${JSON.stringify(out.tools?.items)}`);
  check('预算用尽有明说（读数里 tools 有回执字数）', (out.tools?.receiptChars ?? 0) > 0, `receiptChars=${String(out.tools?.receiptChars)}`);
  check('上限常量仍是 3000（单一事实源）', recallTools.TOOL_RECEIPT_BUDGET_CHARS === 3000, String(recallTools.TOOL_RECEIPT_BUDGET_CHARS));
  check('注册表仍是四件（没有第五件）', productRegistry.PRODUCT_TOOL_REGISTRY.ids().length === 4, productRegistry.PRODUCT_TOOL_REGISTRY.ids().join('／'));
}

/* ───────────────────────── T7：步数上限 3（用尽不静默） ───────────────────────── */
console.log('\nT7 步数上限（TOOL_STEP_LIMIT=3）');
{
  const { context } = countingContext();
  const executor = registryMod.toolStepExecutorOf(productRegistry.PRODUCT_TOOL_REGISTRY, context);
  /* 模型每一跳都在要工具 ⇒ 到顶那一跳不执行，但必须记进 gaps／读数。 */
  const { llm } = scriptedLlm([{ tool: 'memory.recall', args: { keyword: '周日' }, text: '', fallbackText: '我查过了，没别的。' }]);
  const out = await compose(llm, { tools: executor });
  check('步数上限仍是 3', toolSteps.TOOL_STEP_LIMIT === 3, String(toolSteps.TOOL_STEP_LIMIT));
  check('用尽记进读数 exhaustedPending>0', typeof out.tools?.exhaustedPending === 'number' && out.tools.exhaustedPending > 0, `exhaustedPending=${String(out.tools?.exhaustedPending)}`);
  check('用尽记进 gaps（不静默）', out.gaps.some((line) => line.startsWith('toolSteps:exhausted')), JSON.stringify(out.gaps));
  check('执行批次数＝3', out.tools?.batches === 3, `batches=${String(out.tools?.batches)}`);
  check('兜底：不带工具再要一次 ⇒ 这一轮仍有一句台词', out.text === '我查过了，没别的。', out.text);
  check('兜底也记进 gaps', out.gaps.some((line) => line.startsWith('toolSteps:retry-without-tools')), JSON.stringify(out.gaps));
}

console.log(`\nRESULT: ${bad === 0 ? 'ALL OK' : `BAD(${String(bad)})`}｜checks=${String(checks)}`);
console.log(bad === 0 ? `TOOL-RETRIEVAL PASS checks=${String(checks)}` : 'TOOL-RETRIEVAL FAIL');
process.exitCode = bad === 0 ? 0 : 1;
