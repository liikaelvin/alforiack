#!/usr/bin/env node
/**
 * app/scripts/check-request-protocol.mjs —— **外部请求协议**自检（R1–R7；离线、确定性、带负控）
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/check-request-protocol.mjs
 * 末行：`REQUEST-PROTOCOL PASS checks=N` / `... FAIL ...`
 *
 * 判据：
 * - R1 请求/响应形状：合法请求 ⇒ `{ok,data,receipt,versions?}`；非法 ⇒ `{ok:false,error:{code,message}}`；
 * - R2 请求里没有文件路径：盘符/绝对路径/路径穿越/`path` 键 ⇒ `path-in-payload`；未知 target/op ⇒ 点名；
 * - R3 白名单：memory 只读、state/world 只读、认知层写/删放行并**翻成 `edit_cognition`**；
 * - R4 调度器等依赖版本：版本到齐才执行（串行）；等不到 ⇒ `dependency-timeout` 并点名；退避不忙轮询；
 * - R5 审计＋幂等：同 `idempotencyKey` 只执行一次；审计行带 actor/id/ok/code/waited/idempotent；
 * - R6 本机限定：请求面只有 `POST /request` 一条，监听地址只许本机/私网；
 * - R7 DSH 边界：门铃只送文本（不碰文件），协议件/调度件零 fs —— 机检原文。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;
const proto = await import(dist('core/request-protocol.js'));
const dispatchMod = await import(dist('core/request-dispatch.js'));
const routes = await import(dist('adapters/request-route.js'));
const service = await import(dist('adapters/local-service.js'));

let bad = 0;
let checks = 0;
const check = (name, ok, detail = '') => {
  checks += 1;
  console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  if (!ok) bad += 1;
};

/** 确定性时钟：sleep 只推时间（不用真定时器 ⇒ 测得快、不抖）。 */
function fakeTime() {
  const state = { t: 1000 };
  return {
    now: () => state.t,
    sleep: async (ms) => { state.t += ms / 1000; },
    advance: (seconds) => { state.t += seconds; },
  };
}

/** 可编程版本源：`set(key, version)`。 */
function fakeVersions() {
  const map = new Map();
  return {
    set: (key, version) => map.set(key, version),
    source: { versionOf: (key) => (map.has(key) ? map.get(key) : null) },
  };
}

/** 造一个调度器（默认执行器：把请求原样回交＋记执行次数）。 */
function dispatcherOf({ versions, execute } = {}) {
  const time = fakeTime();
  const v = versions ?? fakeVersions();
  const calls = [];
  const audit = [];
  const d = dispatchMod.createRequestDispatcher({
    now: time.now,
    sleep: time.sleep,
    versions: () => v.source,
    audit: (entry) => audit.push(entry),
    defaultDeadlineSeconds: 10,
    backoff: { firstMs: 5, maxMs: 100 },
    executor: {
      execute: execute ?? ((request) => {
        calls.push(request);
        return { data: { echo: request.id }, receipt: `done ${request.id}` };
      }),
    },
  });
  return { d, time, versions: v, calls, audit };
}

/* ───────────────────────── R1 形状 ───────────────────────── */
console.log('\nR1 请求/响应形状');
{
  const { d } = dispatcherOf();
  const ok = await d.dispatch({ id: 'r1-a', actor: 'ui', op: 'read', target: 'state' });
  check('合法请求 ⇒ ok:true 且带 receipt', ok.ok === true && typeof ok.receipt === 'string' && ok.receipt !== '', JSON.stringify(ok).slice(0, 160));
  check('成功响应形状 = {ok,data,receipt}', 'data' in ok && 'receipt' in ok && ok.error === undefined);
  const badShape = await d.dispatch({ actor: 'ui', op: 'read', target: 'state' });
  check('缺 id ⇒ ok:false + error.code=bad-request', badShape.ok === false && badShape.error.code === 'bad-request', JSON.stringify(badShape.error));
  check('失败响应形状 = {ok:false,error:{code,message}}', 'data' in badShape && typeof badShape.error.message === 'string');
  const badActor = await d.dispatch({ id: 'r1-b', actor: 'stranger', op: 'read', target: 'state' });
  check('未知 actor ⇒ 拒', badActor.ok === false && badActor.error.code === 'bad-request');
}

/* ───────────────────────── R2 无路径 ───────────────────────── */
console.log('\nR2 请求里没有文件路径');
{
  const { d } = dispatcherOf();
  const cases = [
    { name: '盘符', payload: { text: 'D:\\secret.txt' } },
    { name: '绝对路径', payload: { note: '/etc/passwd' } },
    { name: '路径穿越', payload: { text: '../../app/runtime/memory.json' } },
    { name: 'path 键', payload: { path: 'memory.json' } },
    { name: '嵌套', payload: { data: { file: 'x' } } },
  ];
  for (const row of cases) {
    const res = await d.dispatch({ id: `r2-${row.name}`, actor: 'plugin', op: 'read', target: 'state', payload: row.payload });
    check(`负控：${row.name} ⇒ path-in-payload`, res.ok === false && res.error.code === 'path-in-payload', JSON.stringify(res.error));
  }
  const unknownTarget = await d.dispatch({ id: 'r2-t', actor: 'ui', op: 'read', target: 'runtime' });
  check('未知 target ⇒ unknown-target 并点名', unknownTarget.ok === false && unknownTarget.error.code === 'unknown-target' && unknownTarget.error.message.includes('runtime'));
  const unknownOp = await d.dispatch({ id: 'r2-o', actor: 'ui', op: 'move', target: 'memory' });
  check('未知 op ⇒ unknown-op', unknownOp.ok === false && unknownOp.error.code === 'unknown-op');
  const fileTarget = await d.dispatch({ id: 'r2-f', actor: 'ui', op: 'read', target: 'app/runtime/memory.json' });
  check('拿路径当 target ⇒ unknown-target（不是去找文件）', fileTarget.ok === false && fileTarget.error.code === 'unknown-target');
  const ordinary = await d.dispatch({ id: 'r2-n', actor: 'ui', op: 'read', target: 'state', payload: { text: '今天 3/5，还行' } });
  check('普通正文里的斜杠不算路径（不误杀）', ordinary.ok !== false || ordinary.error.code !== 'path-in-payload', JSON.stringify(ordinary.error ?? null));
}

/* ───────────────────────── R3 白名单 ───────────────────────── */
console.log('\nR3 target/op 白名单');
{
  const { d } = dispatcherOf({ execute: (request, call) => ({ data: { call }, receipt: 'ok' }) });
  const memoryWrite = await d.dispatch({ id: 'r3-m', actor: 'model', op: 'write', target: 'memory', payload: { text: 'x' } });
  check('memory 只读：write ⇒ forbidden', memoryWrite.ok === false && memoryWrite.error.code === 'forbidden', JSON.stringify(memoryWrite.error));
  const stateWrite = await d.dispatch({ id: 'r3-s', actor: 'ui', op: 'write', target: 'state' });
  check('state 只读：write ⇒ forbidden', stateWrite.ok === false && stateWrite.error.code === 'forbidden');
  const worldWrite = await d.dispatch({ id: 'r3-w', actor: 'ui', op: 'write', target: 'world' });
  check('world 只读：write ⇒ forbidden', worldWrite.ok === false && worldWrite.error.code === 'forbidden');

  const cognitionWrite = await d.dispatch({ id: 'r3-c', actor: 'dsh', op: 'write', target: 'cognition', payload: { type: 'note', text: '记一下' } });
  check('认知层写 ⇒ 放行并翻成 edit_cognition', cognitionWrite.ok === true && cognitionWrite.data.call.tool === 'edit_cognition' && cognitionWrite.data.call.args.type === 'note', JSON.stringify(cognitionWrite.data));
  const diaryWrite = await d.dispatch({ id: 'r3-d', actor: 'dsh', op: 'write', target: 'diary', payload: { text: 'x' } });
  check('diary 目标只收读（写日记走认知层 type=diary）', diaryWrite.ok === false && diaryWrite.error.code === 'forbidden');

  const memoryRead = await d.dispatch({ id: 'r3-r', actor: 'model', op: 'read', target: 'memory', payload: { keyword: '周日' } });
  check('memory 读 ⇒ 翻成 memory.recall', memoryRead.ok === true && memoryRead.data.call.tool === 'memory.recall');
  const readOnlyNamespace = await d.dispatch({ id: 'r3-x', actor: 'ui', op: 'read', target: 'archive' });
  check('只读命名空间可读（没有工具 ⇒ call:null，执行器接）', readOnlyNamespace.ok === true && readOnlyNamespace.data.call === null, JSON.stringify(readOnlyNamespace.data));
}

/* ───────────────────────── R4 依赖版本等待 ───────────────────────── */
console.log('\nR4 调度器等依赖版本对齐');
{
  const versions = fakeVersions();
  const order = [];
  const { d, time } = dispatcherOf({
    versions,
    execute: (request) => { order.push(request.id); return { data: null, receipt: 'ok' }; },
  });
  // 第一次读版本时还没有；等两拍后到齐。
  let polls = 0;
  const original = versions.source.versionOf;
  const flaky = { versionOf: (key) => { polls += 1; if (polls > 2) versions.set(key, 7); return original(key); } };
  const replay = dispatchMod.createRequestDispatcher({
    now: time.now, sleep: time.sleep, versions: () => flaky, backoff: { firstMs: 5, maxMs: 100 },
    executor: { execute: (request) => { order.push(request.id); return { data: null, receipt: 'ok' }; } },
  });
  const waited = await replay.dispatch({ id: 'r4-a', actor: 'ui', op: 'read', target: 'state', requires: [{ key: 'cache:s7', minVersion: 7 }], deadline: 1100 });
  check('版本到齐后才执行（等到了才放行）', waited.ok === true && order.includes('r4-a'), JSON.stringify(waited.error ?? null));
  check('等待不是忙轮询（只读了几次版本）', polls < 10, `polls=${String(polls)}`);

  const never = await d.dispatch({ id: 'r4-b', actor: 'ui', op: 'read', target: 'state', requires: [{ key: 'file:missing.json' }], deadline: 1001 });
  check('等不到 ⇒ dependency-timeout', never.ok === false && never.error.code === 'dependency-timeout', JSON.stringify(never.error));
  check('超时点名缺哪个键＋现在多少', String(never.error.message).includes('file:missing.json'), String(never.error.message));
}

/* ───────────────────────── R5 审计＋幂等 ───────────────────────── */
console.log('\nR5 审计与幂等');
{
  let executed = 0;
  const { d, audit } = dispatcherOf({ execute: () => { executed += 1; return { data: null, receipt: 'ok' }; } });
  const first = await d.dispatch({ id: 'r5-a', actor: 'plugin', op: 'read', target: 'state', idempotencyKey: 'same-key' });
  const second = await d.dispatch({ id: 'r5-b', actor: 'plugin', op: 'read', target: 'state', idempotencyKey: 'same-key' });
  check('同 idempotencyKey ⇒ 只执行一次', executed === 1, `executed=${String(executed)}`);
  check('第二次直接返回首次结果（回执里说明是幂等）', second.ok === first.ok && String(second.receipt).includes('幂等'), String(second.receipt));
  const entry = audit.find((row) => row.id === 'r5-b');
  check('审计行：actor/id/ok/idempotent 都在', entry !== undefined && entry.actor === 'plugin' && entry.idempotent === true, JSON.stringify(entry ?? null));
  const auditFirst = audit.find((row) => row.id === 'r5-a');
  check('审计行带 waitedMs / durationMs', auditFirst !== undefined && typeof auditFirst.waitedMs === 'number' && typeof auditFirst.durationMs === 'number');
}

/* ───────────────────────── 串行（单队列） ───────────────────────── */
console.log('\n并发：单队列串行');
{
  let active = 0;
  let maxActive = 0;
  const { d } = dispatcherOf({
    execute: async () => {
      active += 1; maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active -= 1;
      return { data: null, receipt: 'ok' };
    },
  });
  await Promise.all(['s1', 's2', 's3', 's4'].map((id) => d.dispatch({ id, actor: 'ui', op: 'read', target: 'state' })));
  check('最多同时一件在跑', maxActive === 1, `maxActive=${String(maxActive)}`);
}

/* ───────────────────────── R6 本机限定 ───────────────────────── */
console.log('\nR6 本机限定');
{
  const built = routes.buildRequestRoutes({ clock: { now: () => ({ __kind: 'timestamp', epochSeconds: 1000 }) } });
  check('请求面只有一条路由 POST /request', built.length === 1 && built[0].method === 'POST' && built[0].path === '/request', built.map((row) => `${row.method} ${row.path}`).join(','));
  check('监听只许本机/私网：127.0.0.1 可以', service.isAllowedListenHost('127.0.0.1') === true);
  check('监听负控：0.0.0.0 不行', service.isAllowedListenHost('0.0.0.0') === false);
  check('监听负控：公网 IP 不行', service.isAllowedListenHost('8.8.8.8') === false);
}

/* ───────────────────────── R6b 服务层不被一次请求打崩 ───────────────────────── */
console.log('\nR6b 服务层健壮性');
{
  /* 负控：改前 `readBody` 的 reject 落在 try 之外 ⇒ 这里会让整个进程 exit 1（脚本自己就红了）。 */
  const svc = await service.startLocalService({
    host: '127.0.0.1', port: 0, sessionToken: 'tok-r6b', pairingCode: 'pair-r6b',
    routes: [{ method: 'POST', path: '/x', handler: () => ({ ok: true }) }],
  });
  const port = svc.address()?.port ?? 0;
  let status = 0;
  let code = '';
  try {
    const response = await fetch(`http://127.0.0.1:${String(port)}/x`, {
      method: 'POST',
      headers: { authorization: 'Bearer tok-r6b', 'content-type': 'application/json' },
      body: JSON.stringify({ blob: 'x'.repeat(1_100_000) }),
    });
    status = response.status;
    const parsed = JSON.parse(await response.text());
    code = String(parsed?.code ?? '');
  } catch (error) {
    code = `客户端没拿到响应：${error instanceof Error ? error.message : String(error)}`;
  }
  await svc.close();
  check('超大 body ⇒ 413 body-too-large（而不是把服务进程带走）', status === 413 && code === 'body-too-large', `status=${String(status)} code=${code}`);
}

/* ───────────────────────── R7 DSH 边界 ───────────────────────── */
console.log('\nR7 DSH 边界（只传文本，不直接写产品 runtime）');
{
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const doorbell = read('app/src/adapters/handoff-doorbell.ts');
  check('门铃只发 HTTP（不 import fs、不写文件）', !/from 'node:fs'|require\('node:fs'\)|\bwriteFileSync\b/u.test(doorbell), 'grep handoff-doorbell');
  const protocol = read('app/src/core/request-protocol.ts');
  const dispatchSrc = read('app/src/core/request-dispatch.ts');
  check('协议件零 fs', !/from 'node:fs'/u.test(protocol));
  check('调度件零 fs／零钟（now/sleep 注入）', !/from 'node:fs'|Date\.now\s*\(|setTimeout\s*\(/u.test(dispatchSrc), 'grep request-dispatch');
  const bridge = fs.existsSync(path.join(ROOT, 'app/src/adapters/handoff-wire.ts')) ? read('app/src/adapters/handoff-wire.ts') : '';
  check('交接装配不写产品 runtime（只读档案索引 + 发 HTTP）', !/writeFileSync/u.test(bridge), 'grep handoff-wire');
}

/* ───────────────────────── P4 提示词渲染的等待（真实接入） ───────────────────────── */
console.log('\nP4 提示词渲染等哪些版本（P1 三份）');
{
  check('等待集合声明了三份：记忆库／断面／信念库', routes.PROMPT_RENDER_WAIT_KEYS.length === 3, JSON.stringify(routes.PROMPT_RENDER_WAIT_KEYS));
  check('信念库在 ⇒ 三份都等', routes.promptRenderWaitKeysOf({ hasBeliefs: true }).length === 3, JSON.stringify(routes.promptRenderWaitKeysOf({ hasBeliefs: true })));
  check('信念库不在（懒建）⇒ 只等记忆＋断面', JSON.stringify(routes.promptRenderWaitKeysOf({ hasBeliefs: false })) === JSON.stringify(['file:memory.json', 'file:snapshot.json']), JSON.stringify(routes.promptRenderWaitKeysOf({ hasBeliefs: false })));
  let memoryOnlyRed = false;
  try { routes.assertPromptWaitKeys(['file:memory.json']); } catch { memoryOnlyRed = true; }
  check('负控：改回「只等 memory」⇒ 守卫必红', memoryOnlyRed);
}

console.log('\nP4 渲染点逐键等待／对齐放行／超时可见失败');
{
  /* 逐个版本先给旧版/缺版 ⇒ 等；到齐 ⇒ 放行。用可控时钟（sleep 推时间，不真等）。 */
  const time = fakeTime();
  const versions = fakeVersions();
  versions.set('file:memory.json', 1);
  versions.set('file:snapshot.json', 1);
  versions.set('file:beliefs.json', 1);
  let polls = 0;
  const lagging = { versionOf: (key) => {
    polls += 1;
    // 每个键前两次读到「还没这一版」⇒ 必须先等再放行
    return polls <= 6 ? null : versions.source.versionOf(key);
  } };
  const d = dispatchMod.createRequestDispatcher({
    now: time.now, sleep: time.sleep, versions: () => lagging, defaultDeadlineSeconds: 10,
    executor: { execute: () => ({ data: null, receipt: 'ok' }) },
  });
  const okRun = await routes.waitForPromptRender(d, 1005, { hasBeliefs: true });
  check('三个键都旧/缺 ⇒ 先等，到齐后放行', okRun.ok === true && okRun.keys.length === 3, JSON.stringify(okRun));
  check('等待不是忙轮询（读版本次数有限）', polls < 30, `polls=${String(polls)}`);
  check('放行时预算按传入 deadline（不是写死的 2 秒）', time.now() <= 1005, `now=${String(time.now())}`);

  const time2 = fakeTime();
  const stuck = fakeVersions();
  stuck.set('file:memory.json', 1);
  stuck.set('file:snapshot.json', 1);
  // 信念库永远不到 ⇒ 用本轮 deadline（1002）必然超时
  const d2 = dispatchMod.createRequestDispatcher({
    now: time2.now, sleep: time2.sleep, versions: () => stuck.source, defaultDeadlineSeconds: 10,
    executor: { execute: () => ({ data: null, receipt: 'ok' }) },
  });
  const timeout = await routes.waitForPromptRender(d2, 1002, { hasBeliefs: true });
  check('到 deadline 仍未对齐 ⇒ ok:false（调用方可见失败）', timeout.ok === false, JSON.stringify(timeout));
  check('超时点名缺哪个键', timeout.unmet.some((line) => line.includes('file:beliefs.json')), JSON.stringify(timeout.unmet));
}

console.log(`\nRESULT: ${bad === 0 ? 'ALL OK' : `BAD(${String(bad)})`}｜checks=${String(checks)}`);
console.log(bad === 0 ? `REQUEST-PROTOCOL PASS checks=${String(checks)}` : 'REQUEST-PROTOCOL FAIL');
process.exitCode = bad === 0 ? 0 : 1;
