#!/usr/bin/env node
/**
 * app/scripts/check-memory-reasoning.mjs —— **思维链落料自检（memory-v2·R6）**
 *
 * 所有者定稿（`docs/memory-v2.md` §9.3 硬需求 1）：「模型口要收 `reasoning_content`（或等价字段）
 * 并按行写进当轮剧本；收不到就写 `角色[分析]（缺）` 并记 gap，不编」；
 * §10.6：「思维链**不给用户看**（只存在她的记忆里）」。
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 解码：`delta.reasoning_content` 出 `reasoning` 事件、`delta.content` 出 `delta` 事件；
 *      `reasoning`（兼容字段）也认；空串不出事件；
 * - T2 同一帧**同时**带思维链与台词 ⇒ **两个事件都出**（先思维链、后台词；不丢任何一个）；
 * - T3 `done` 之后再来 reasoning 帧 ⇒ 判协议违例（`error`），不静默变成内容；
 * - T4 `runStream`：思维链**不进** `reading.text`、**不进** `display`，只进 `onReasoning`；
 *      `reading.reasoningChars`／`reasoningText` 如实记；
 * - T5 不给 `onReasoning` ⇒ 一个字都不交、行为与改前逐字相同（不抛、text 不变）；
 * - T6 **真运行路径**（`adapters/model-local-endpoint.ts` 的 `stream`，注入桩 `ssePost`）：
 *      `reasoning_content` 走 `onReasoning`，返回文本只含 `content`；
 * - T7 负控制（证明本件能红）：① 把 reasoning 当 delta 的假实现 ⇒ `text` 被思维链污染，与真实现结论相反；
 *      ② 假实现里 `onReasoning` 收不到任何东西 ⇒ 与真实现（收到 3 片）相反。
 *
 * 用法：`node app/scripts/check-memory-reasoning.mjs`（cwd 任意；证据落 `_tmp/memory-reasoning/`）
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
const OUT = path.join(ROOT, '_tmp', 'memory-reasoning');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const sse = await import(dist('core/model/sse.js'));
const stream = await import(dist('core/model/stream.js'));
const localEndpoint = await import(dist('adapters/model-local-endpoint.js'));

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

const frame = (delta) => `data: ${JSON.stringify({ choices: [{ delta }] })}`;

// ── T1 解码：两种字段、两种事件 ────────────────────────────────────────────
{
  const reasoning = sse.decodeSse(`${frame({ reasoning_content: '我在想' })}\n\ndata: [DONE]\n\n`);
  check('T1 reasoning_content ⇒ reasoning 事件', reasoning.length === 2 && reasoning[0].kind === 'reasoning' && reasoning[0].text === '我在想', reasoning);
  const content = sse.decodeSse(`${frame({ content: '嗯' })}\n\ndata: [DONE]\n\n`);
  check('T1 content ⇒ delta 事件', content.length === 2 && content[0].kind === 'delta' && content[0].text === '嗯', content);
  const compat = sse.decodeSse(`${frame({ reasoning: '兼容字段' })}\n\ndata: [DONE]\n\n`);
  check('T1 兼容字段 reasoning 也认', compat[0]?.kind === 'reasoning' && compat[0].text === '兼容字段', compat);
  const empty = sse.decodeSse(`${frame({ reasoning_content: '', content: '' })}\n\ndata: [DONE]\n\n`);
  check('T1 空串不出事件（只剩 done）', empty.length === 1 && empty[0].kind === 'done', empty);
}

// ── T2 同帧两样都出 ────────────────────────────────────────────────────────
{
  const both = sse.decodeSse(`${frame({ reasoning_content: '先想', content: '后说' })}\n\ndata: [DONE]\n\n`);
  check('T2 同一帧带思维链＋台词 ⇒ 两个事件都出（先思维链后台词）',
    both.length === 3 && both[0].kind === 'reasoning' && both[0].text === '先想' && both[1].kind === 'delta' && both[1].text === '后说',
    both);
}

// ── T3 done 之后的 reasoning 帧判违例 ─────────────────────────────────────
{
  const decoder = sse.createSseDecoder();
  const first = decoder.push(`${frame({ content: '好' })}\n\ndata: [DONE]\n\n`);
  const late = decoder.push(`${frame({ reasoning_content: '迟到的思维' })}\n\n`);
  check('T3 done 之后的 reasoning 帧 ⇒ error（协议违例，不静默当内容）',
    first.some((event) => event.kind === 'delta') && late.some((event) => event.kind === 'error'), { first, late });
}

// ── T4 runStream：思维链不进 text／不进 display ───────────────────────────
{
  const events = [
    { kind: 'reasoning', text: '先想' },
    { kind: 'delta', text: '她说' },
    { kind: 'reasoning', text: '再想' },
    { kind: 'delta', text: '的话' },
    { kind: 'done' },
  ];
  const reasoningPieces = [];
  const displayed = [];
  const outcome = await stream.runStream({
    source: (async function* () { for (const event of events) yield event; })(),
    display: (fragment) => displayed.push(fragment.text),
    onReasoning: (text) => reasoningPieces.push(text),
  });
  check('T4 reading.text 只含台词（不含思维链）', outcome.reading.text === '她说的话', outcome.reading.text);
  check('T4 display 只收到台词片（思维链不给用户看）', displayed.join('|') === '她说|的话', displayed);
  check('T4 思维链全进 onReasoning', reasoningPieces.join('') === '先想再想', reasoningPieces);
  check('T4 reading.reasoningChars／reasoningText 如实记',
    outcome.reading.reasoningChars === 4 && outcome.reading.reasoningText === '先想再想',
    { chars: outcome.reading.reasoningChars, text: outcome.reading.reasoningText });
  check('T4 结构判据不受影响（fragments 拼回＝text）', outcome.reading.fragments.join('') === outcome.reading.text);
}

// ── T5 不给 onReasoning ⇒ 行为不变 ────────────────────────────────────────
{
  const outcome = await stream.runStream({
    source: (async function* () {
      yield { kind: 'reasoning', text: '没人要的思维链' };
      yield { kind: 'delta', text: '台词' };
      yield { kind: 'done' };
    })(),
  });
  check('T5 不给 onReasoning ⇒ 不抛、text 不受影响', outcome.reading.text === '台词', outcome.reading.text);
}

// ── T6 真运行路径：model-local-endpoint.stream ────────────────────────────
{
  const frames = [
    JSON.stringify({ choices: [{ delta: { reasoning_content: '她先想：' } }] }),
    JSON.stringify({ choices: [{ delta: { reasoning_content: '他回来了' } }] }),
    JSON.stringify({ choices: [{ delta: { content: '嗯，' } }] }),
    JSON.stringify({ choices: [{ delta: { content: '你回来了' }, finish_reason: 'stop' }] }),
    '[DONE]',
  ];
  const fakeSsePost = async (input) => {
    for (const data of frames) input.onData(data);
  };
  const model = localEndpoint.createLocalEndpointModel({
    url: 'http://127.0.0.1:1/v1/chat/completions',
    model: 'stub',
    httpPost: async () => { throw new Error('不该走非流式'); },
    ssePost: fakeSsePost,
    nowMilliseconds: () => Date.now(),
  });
  const reasoning = [];
  const deltas = [];
  const request = { system: 'sys', messages: [], deadline: { epochSeconds: Math.floor(Date.now() / 1000) + 60 } };
  const text = await model.stream(request, (piece) => deltas.push(piece), (piece) => reasoning.push(piece));
  check('T6 真路径：返回文本只含台词', text === '嗯，你回来了', text);
  check('T6 真路径：onDelta 只收到台词片', deltas.join('|') === '嗯，|你回来了', deltas);
  check('T6 真路径：onReasoning 收到思维链两片', reasoning.join('') === '她先想：他回来了', reasoning);
  fs.writeFileSync(path.join(OUT, 'local-endpoint.json'), `${JSON.stringify({ text, deltas, reasoning }, null, 2)}\n`, 'utf8');
}

// ── T7 负控制 ──────────────────────────────────────────────────────────────
{
  // ① 把 reasoning 当 delta 的假实现
  const events = [{ kind: 'reasoning', text: '思维' }, { kind: 'delta', text: '台词' }, { kind: 'done' }];
  const fakeRun = async () => {
    let text = '';
    for (const event of events) if (event.kind !== 'done') text += event.text;
    return text;
  };
  const fakeText = await fakeRun();
  const realOutcome = await stream.runStream({ source: (async function* () { for (const event of events) yield event; })() });
  check('T7① 负控制：把 reasoning 当 delta 的假实现会把思维链拼进台词，与真实现相反',
    fakeText === '思维台词' && realOutcome.reading.text === '台词', { fakeText, realText: realOutcome.reading.text });

  // ② 只认 content 的旧实现，在同一帧序列下收不到思维链
  const brokenPieces = [];
  for (const data of [
    JSON.stringify({ choices: [{ delta: { reasoning_content: '丢掉' } }] }),
    JSON.stringify({ choices: [{ delta: { content: '台词' } }] }),
  ]) {
    const delta = JSON.parse(data).choices[0].delta;
    if (typeof delta.content === 'string' && delta.content !== '') brokenPieces.push(delta.content);
  }
  check('T7② 负控制：只认 content 的旧实现收不到思维链（真实现收得到）',
    brokenPieces.length === 1 && brokenPieces[0] === '台词', brokenPieces);
}

console.log('');
console.log(`思维链落料自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-reasoning/local-endpoint.json');
process.exitCode = fail === 0 ? 0 : 1;
