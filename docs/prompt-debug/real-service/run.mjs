#!/usr/bin/env node
/**
 * real-service/run.mjs —— 起**真实产品服务**（repo dist 的 cli/serve.js）＋假模型端点，跑一轮 /turn。
 *
 * 用法（仓库根）：
 *   node docs/prompt-debug/real-service/run.mjs --dist app/dist --flag 1 [--runtime _tmp/rm-cut/app/runtime]
 *
 * 断言/读数：
 *   - 响应 `readings.promptLayers` 是否存在，以及 applied/stableHash/systemChars；
 *   - `app/runtime/cache/turn.json` 最后一笔的 `data.readings.promptLayers`；
 *   - 假模型实际收到的 system（是否以【稳定层】开头、几段、字数）。
 *
 * 不读 live 档案：运行目录复制到 `_tmp/real-service/run`，模型指向本进程起的假端点。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, '../../..');
const argOf = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] !== undefined ? process.argv[index + 1] : fallback;
};
const DIST = resolve(argOf('dist', join(ROOT, 'app/dist')));
const FLAG = argOf('flag', '1');
const REFUSE = argOf('refuse', '0') === '1';
const TARGET = argOf('target', 'local');
// `--real-cloud 1`：不造假端点，走 DSH 配置里的真实 cloud 模型（会真调一次模型）。
const REAL_CLOUD = argOf('real-cloud', '0') === '1';
const RUNTIME = resolve(argOf('runtime', join(ROOT, '_tmp/rm-cut/app/runtime')));
const RUN = join(ROOT, '_tmp/real-service/run');
const NODE = join(ROOT, 'product/desktop/runtime/node.exe');

rmSync(RUN, { recursive: true, force: true });
mkdirSync(join(RUN, 'app/runtime'), { recursive: true });
cpSync(join(ROOT, 'app/data'), join(RUN, 'app/data'), { recursive: true });
cpSync(RUNTIME, join(RUN, 'app/runtime'), { recursive: true });
rmSync(join(RUN, 'app/runtime/dead-archive.json'), { force: true });
rmSync(join(RUN, 'app/runtime/cache/turn.json'), { force: true });
// 副本时钟对齐：样本档案带结算水位/信号游标时，本机墙钟可能早于它（会触发「时钟不得倒退」早退）。
// 只动副本：清掉结算与信号状态，让这一轮从「此刻」起跑；源盘不动。
rmSync(join(RUN, 'app/runtime/settlement'), { recursive: true, force: true });
rmSync(join(RUN, 'app/runtime/signals'), { recursive: true, force: true });
rmSync(join(RUN, 'app/runtime/subconscious'), { recursive: true, force: true });
rmSync(join(RUN, 'app/runtime/cache'), { recursive: true, force: true });

// ── 假模型 ────────────────────────────────────────────────────────────────
const received = [];
let decisionAnswered = false;
const reply = (content, body) => {
  const usage = { prompt_tokens: 1234, completion_tokens: 5, total_tokens: 1239, prompt_tokens_details: { cached_tokens: 0 } };
  if (body?.stream === true) return null; // 流式：本脚本先不测
  return {
    id: 'chatcmpl-fake',
    object: 'chat.completion',
    model: body?.model ?? 'fake',
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
    usage,
  };
};
const server = createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => { raw += chunk; });
  req.on('end', () => {
    let body = null;
    try { body = JSON.parse(raw); } catch { /* 非 JSON 请求照常回 */ }
    const system = String(body?.messages?.find((m) => m.role === 'system')?.content ?? '');
    received.push({ system, body });
    let content = '我在。';
    if (system.includes('只回答一个问题')) content = REFUSE ? '{"behavior":"越界"}' : '{"behavior":"不越界"}';
    if (!decisionAnswered && system.includes('这一轮先决定')) { decisionAnswered = true; content = '{"need":false,"queries":[],"why":"不用查"}'; }
    const payload = reply(content, body);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(payload));
  });
});
const modelPort = REAL_CLOUD ? null : await (async () => {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return server.address().port;
})();

// ── 端口给 serve ─────────────────────────────────────────────────────────
const probe = createServer();
await new Promise((done) => probe.listen(0, '127.0.0.1', done));
const port = probe.address().port;
await new Promise((done) => probe.close(done));

const out = join(RUN, 'serve.out.log');
const err = join(RUN, 'serve.err.log');
const child = spawn(NODE, [join(DIST, 'cli/serve.js')], {
  cwd: RUN,
  env: {
    ...process.env,
    PRODUCT_PORT: String(port),
    PRODUCT_TOKEN: 'real-service-token',
    PRODUCT_MODEL_TARGET: REAL_CLOUD ? 'cloud' : TARGET,
    ...(REAL_CLOUD ? {} : {
      DSH_LLM_BASE_URL: `http://127.0.0.1:${String(modelPort)}/v1`,
      DSH_LLM_MODEL: 'fake-model',
    }),
    PRODUCT_LAYERS_V1: FLAG,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let stdoutText = '';
let stderrText = '';
child.stdout.on('data', (chunk) => { stdoutText += chunk; });
child.stderr.on('data', (chunk) => { stderrText += chunk; });

const base = `http://127.0.0.1:${String(port)}`;
const waitHealth = async () => {
  for (let i = 0; i < 120; i += 1) {
    try {
      const res = await fetch(`${base}/v1/models`, { headers: { authorization: 'Bearer real-service-token' } });
      if (res.ok) return true;
    } catch { /* 继续等 */ }
    await new Promise((done) => setTimeout(done, 250));
  }
  return false;
};
const health = await waitHealth();
console.log(`[serve] port=${String(port)} health=${String(health)}`);
if (!health) {
  console.log('--- serve.out.log ---\n' + stdoutText.slice(-3000));
  console.log('--- serve.err.log ---\n' + stderrText.slice(-3000));
  child.kill('SIGKILL');
  if (!REAL_CLOUD) server.close();
  process.exit(2);
}

const now = Math.floor(Date.now() / 1000);
const turnRes = await fetch(`${base}/turn`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: 'Bearer real-service-token' },
  body: JSON.stringify({ sentence: '今天有点累，想你了。', deadlineEpochSeconds: now + 600 }),
});
const turnBody = await turnRes.json().catch(() => null);
const result = turnBody?.result ?? turnBody;
const reading = result?.readings?.promptLayers ?? null;
console.log(`[turn] status=${String(turnRes.status)} reply=${JSON.stringify(result?.response ?? null).slice(0, 80)}`);
console.log('[turn] bodyKeys=' + JSON.stringify(Object.keys(turnBody ?? {})));
console.log('[turn] promptLayers=' + JSON.stringify(reading));
console.log('[turn] readings keys=' + JSON.stringify(Object.keys(result?.readings ?? {})));

const cacheFile = join(RUN, 'app/runtime/cache/turn.json');
let cached = null;
if (existsSync(cacheFile)) {
  const store = JSON.parse(readFileSync(cacheFile, 'utf8'));
  const last = (store.entries ?? []).at(-1);
  cached = last?.data?.readings?.promptLayers ?? null;
  console.log(`[cache] turn.json entries=${String((store.entries ?? []).length)} promptLayers=` + JSON.stringify(cached));
} else {
  console.log('[cache] turn.json 不存在');
}

const layersFile = join(RUN, 'app/runtime/prompt-layers.json');
if (existsSync(layersFile)) {
  const saved = JSON.parse(readFileSync(layersFile, 'utf8'));
  console.log('[file] prompt-layers.json=' + JSON.stringify(saved.reading ?? null).slice(0, 240));
} else {
  console.log('[file] prompt-layers.json 不存在');
}

const layered = received.filter((row) => row.system.includes('【稳定层】'));
console.log(`[model] calls=${String(received.length)} layered=${String(layered.length)}`);
if (layered.length > 0) {
  const sys = layered[0].system;
  console.log(`[model] systemChars=${String(sys.length)} head=${JSON.stringify(sys.slice(0, 30))}`);
  if (reading !== null) {
    const { createHash } = await import('node:crypto');
    const sha = createHash('sha256').update(sys, 'utf8').digest('hex');
    console.log(`[model] matches: chars=${String(sys.length === reading.systemChars)} sha=${String(sha === reading.systemSha256)} stableHash=${String(Boolean(reading.stableHash))}`);
  }
} else {
  console.log('[model] 没有收到【稳定层】system');
}

writeFileSync(join(RUN, 'serve.out.log'), stdoutText);
writeFileSync(join(RUN, 'serve.err.log'), stderrText);
console.log(`[logs] ${out}\n[logs] ${err}`);
child.kill('SIGKILL');
if (!REAL_CLOUD) server.close();
