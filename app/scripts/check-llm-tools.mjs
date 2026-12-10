#!/usr/bin/env node
/**
 * app/scripts/check-llm-tools.mjs —— function calling 的适配层自检
 *
 * 判据：
 *  1. 给了 tools ⇒ 请求体带 `tools`；没给 ⇒ 请求体**没有**这个键（与改前逐字相同）
 *  2. 模型返回 `tool_calls` ⇒ `onToolCalls` 收到逐条调用（id/name/arguments 原样）
 *  3. 正文为 null 但有 tool_calls ⇒ 返回空串（不造话）
 *  4. 有正文、无 tool_calls ⇒ 正常返回文本，不回调
 *  5. 两头都没有 ⇒ 按 malformed-response 抛（不吞）
 */
const { createLocalEndpointModel } = await import('../dist/adapters/model-local-endpoint.js');

const fails = [];
const ok = (label, cond, detail = '') => {
  if (cond) console.log(`  ok  ${label}`);
  else { fails.push(`${label} ${detail}`); console.log(`  FAIL ${label} ${detail}`); }
};

const deadline = { __kind: 'timestamp', epochSeconds: 2000 };
const toolSpec = { type: 'function', function: { name: 'note.write', description: '记一句', parameters: { type: 'object', properties: { text: { type: 'string' } } } } };

function modelWith(reply, capture) {
  const httpPost = async (request) => {
    capture.body = JSON.parse(request.body);
    return { status: 200, body: JSON.stringify(reply) };
  };
  return createLocalEndpointModel({ url: 'http://127.0.0.1:1/v1/chat/completions', model: 'test', httpPost, nowMilliseconds: () => 1000 });
}

/* 1+2+3：带 tools，模型只回工具调用 */
{
  const capture = {};
  const reply = { choices: [{ message: { content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'note.write', arguments: '{"text":"我喜欢下雨天"}' } }] } }] };
  const model = modelWith(reply, capture);
  let got = null;
  const text = await model.complete({ system: 's', messages: [], deadline, tools: [toolSpec], onToolCalls: (calls) => { got = calls; } });
  ok('请求体带 tools', Array.isArray(capture.body.tools) && capture.body.tools.length === 1, JSON.stringify(capture.body.tools));
  ok('回调收到 1 条调用', Array.isArray(got) && got.length === 1 && got[0].name === 'note.write', JSON.stringify(got));
  ok('arguments 原样保留', got[0].arguments === '{"text":"我喜欢下雨天"}', got[0].arguments);
  ok('只回工具时正文为空串', text === '', JSON.stringify(text));
}

/* 1b：不给 tools ⇒ 请求体没有 tools 键 */
{
  const capture = {};
  const model = modelWith({ choices: [{ message: { content: '嗯。' } }] }, capture);
  await model.complete({ system: 's', messages: [], deadline });
  ok('不给 tools ⇒ 请求体没有 tools 键', capture.body.tools === undefined, JSON.stringify(Object.keys(capture.body)));
}

/* 4：有正文、无 tool_calls ⇒ 正常文本、不回调 */
{
  const capture = {};
  const model = modelWith({ choices: [{ message: { content: '在的。' } }] }, capture);
  let called = false;
  const text = await model.complete({ system: 's', messages: [], deadline, tools: [toolSpec], onToolCalls: () => { called = true; } });
  ok('有正文时正常返回', text === '在的。', JSON.stringify(text));
  ok('没有 tool_calls ⇒ 不回调', called === false);
}

/* 5：两头都没有 ⇒ 抛 */
{
  const capture = {};
  const model = modelWith({ choices: [{ message: { content: null } }] }, capture);
  let threw = false;
  try { await model.complete({ system: 's', messages: [], deadline }); } catch { threw = true; }
  ok('既无正文又无工具调用 ⇒ 抛', threw === true);
}

if (fails.length > 0) { console.error(`\n检查未过：${fails.length} 条`); process.exit(1); }
console.log('\n全部通过');
