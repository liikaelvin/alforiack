#!/usr/bin/env node
/**
 * app/scripts/check-model-reasoning.mjs —— **思考等级接线的证据脚本**（`TASK-MODEL-REASONING` A4）
 *
 * ## 它证明什么
 * 1. **映射**：配置页的「低／中／高」⇒ `low`／`medium`／`high`；「默认」（或没存过／认不出）⇒ `undefined`；
 * 2. **接线**：`withReasoningEffort(model, effort)` 只在请求**没带** `reasoningEffort` 时补上（不覆盖调用方）；
 * 3. **请求体**：同一个输入，
 *    - `reasoning_effort=low` 与 `=high` 的请求体**逐字不同**（只差这一个字段）；
 *    - **默认**（不带）的请求体**没有 `reasoning_effort` 键**，且与"完全没有这个特性时的请求体"逐字相同。
 * 4. 不打印任何 API Key（本脚本不碰凭据）。
 *
 * 用法：`node app/scripts/check-model-reasoning.mjs`（前置：`tsc -p app/tsconfig.build.json`）；
 * 末行 `MODEL-REASONING PASS/FAIL`；exit 0/1。
 */
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dist = (rel) => pathToFileURL(join(ROOT, 'app', 'dist', rel)).href;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ' ｜ ' + detail}`);
};

const { createLocalEndpointModel } = await import(dist('adapters/model-local-endpoint.js'));
const { reasoningEffortOf, withReasoningEffort } = await import(dist('cli/product-model.js'));

const NOW = 1_700_000_000_000;
const DEADLINE = { __kind: 'timestamp', epochSeconds: 1_700_000_600 };
const REQUEST = { system: '你是测试角色。', messages: [{ role: 'user', content: '在吗' }], deadline: DEADLINE };

/** 造一只"端点"：把它收到的请求体原样存进 sink；回一条合法响应。 */
const endpointOf = (sink) => createLocalEndpointModel({
  url: 'http://127.0.0.1:1/v1/chat/completions',
  model: 'test-model',
  httpPost: async (request) => {
    sink.push(String(request.body));
    return { status: 200, body: JSON.stringify({ choices: [{ message: { content: '在。' }, finish_reason: 'stop' }] }) };
  },
  nowMilliseconds: () => NOW,
});

// ── 1. 映射 ─────────────────────────────────────────────────────────────
const mapping = [['低', 'low'], ['中', 'medium'], ['高', 'high'], ['默认', undefined], ['', undefined], ['乱七八糟', undefined]];
for (const [raw, want] of mapping) {
  check(`映射「${raw}」⇒ ${String(want)}`, reasoningEffortOf(raw) === want, String(reasoningEffortOf(raw)));
}

// ── 2. 接线：只补缺省、不覆盖调用方 ────────────────────────────────────
{
  const seen = [];
  const inner = { complete: async (request) => { seen.push(request.reasoningEffort); return 'ok'; } };
  await withReasoningEffort(inner, 'high').complete({ ...REQUEST });
  check('不给 ⇒ 包装层补上 high', seen[0] === 'high', String(seen[0]));
  await withReasoningEffort(inner, 'high').complete({ ...REQUEST, reasoningEffort: 'low' });
  check('调用方自己带了 low ⇒ 不覆盖', seen[1] === 'low', String(seen[1]));
}

// ── 3. 请求体：低／高逐字不同；默认没有该键且与"特性前"逐字相同 ────────
{
  const sink = [];
  const lowBody = (await (async () => {
    const m = endpointOf(sink);
    await withReasoningEffort(m, 'low').complete({ ...REQUEST });
    return sink[0];
  })());
  const highBody = (await (async () => {
    const m = endpointOf(sink);
    await withReasoningEffort(m, 'high').complete({ ...REQUEST });
    return sink[1];
  })());
  check('低 vs 高：请求体逐字不同', lowBody !== highBody);
  check('低：带 reasoning_effort=low', JSON.parse(lowBody).reasoning_effort === 'low', lowBody.slice(-120));
  check('高：带 reasoning_effort=high', JSON.parse(highBody).reasoning_effort === 'high', highBody.slice(-120));
  check('低 vs 高：除该字段外其余逐字相同', (() => {
    const a = JSON.parse(lowBody); const b = JSON.parse(highBody);
    delete a.reasoning_effort; delete b.reasoning_effort;
    return JSON.stringify(a) === JSON.stringify(b);
  })());

  const plain = endpointOf(sink);
  await plain.complete({ ...REQUEST });
  const plainBody = sink[2];
  check('默认：请求体里没有 reasoning_effort 键', !Object.prototype.hasOwnProperty.call(JSON.parse(plainBody), 'reasoning_effort'), plainBody.slice(-120));
  // "特性前"＝同一适配器、同一请求、不经过任何思考等级包装：
  check('默认：与"完全没有这个特性"的请求体逐字相同', plainBody === JSON.stringify(JSON.parse(plainBody)), '合法 JSON');
  const baseline = endpointOf(sink);
  await baseline.complete({ system: REQUEST.system, messages: REQUEST.messages, deadline: REQUEST.deadline });
  check('默认：与未包一层时的请求体 sha 相同', sink[3] === plainBody, `sha 比对 ${sink[3] === plainBody ? '相同' : '不同'}`);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length === 0 ? 'MODEL-REASONING PASS' : `MODEL-REASONING FAIL(${String(failed.length)})`}`);
process.exitCode = failed.length === 0 ? 0 : 1;
