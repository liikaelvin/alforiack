#!/usr/bin/env node
/**
 * e2e-layers.mjs —— 用假模型跑一轮 `/turn`，验证分层 system 真的送进模型。
 *
 * 用法（在仓库根）：
 *   node docs/prompt-debug/tools/e2e-layers.mjs --dist _tmp/wt-layers/app/dist --flag 1
 *   node docs/prompt-debug/tools/e2e-layers.mjs --dist _tmp/wt-layers/app/dist --flag 0
 *
 * - 不启真实模型、不读真实 app/runtime：运行目录复制到 `_tmp/prompt-debug/run/`；
 * - `--runtime` 可换样本（缺省 `_tmp/rm-cut/app/runtime`，其次仓库 `app/runtime`）；
 * - 退出码：0＝全部断言过；1＝有断言失败；2＝用法/环境错。
 *
 * 断言（flag=1）：
 *   A1 模型被调用 ≥2 次，其中「说话」那次 system 以【稳定层】开头；
 *   A2 同一轮两次说话 system **逐字相同**（不重拼 TurnBase）；
 *   A3 上下文首条 user 含状态层/动作记忆/涌现层（稳定层仍在 system）；
 *   A4 响应 `readings.promptLayers.applied === true`，且 systemChars／systemSha256 与实际送出那份**一致**；
 *   A5 `stableHash` 非空；A6 usage 回填 input/output/cacheReadInputTokens。
 * 断言（flag=0）：
 *   B1 没有任何请求的 system 含【稳定层】；
 *   B2 响应没有 `readings.promptLayers`；
 *   B3 旧路 system 仍非空（没有把提示词弄丢）。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const argOf = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] !== undefined ? process.argv[index + 1] : fallback;
};
const DIST = resolve(argOf('dist', join(ROOT, '_tmp/wt-layers/app/dist')));
const FLAG = argOf('flag', '1');
const NOW = Number(argOf('now', '1796313600'));
const RUNTIME = resolve(argOf('runtime', existsSync(join(ROOT, '_tmp/rm-cut/app/runtime/topic-store.json')) ? join(ROOT, '_tmp/rm-cut/app/runtime') : join(ROOT, 'app/runtime')));
const dist = (file) => pathToFileURL(join(DIST, file)).href;

if (!existsSync(join(DIST, 'adapters/ui-api.js'))) {
  console.error(`[FAIL] 找不到编译产物：${join(DIST, 'adapters/ui-api.js')}`);
  process.exit(2);
}

const RUN = join(ROOT, '_tmp/prompt-debug/run');
rmSync(RUN, { recursive: true, force: true });
mkdirSync(RUN, { recursive: true });
cpSync(join(ROOT, 'app/data'), join(RUN, 'app/data'), { recursive: true });
cpSync(RUNTIME, join(RUN, 'app/runtime'), { recursive: true });
rmSync(join(RUN, 'app/runtime/dead-archive.json'), { force: true });
process.chdir(RUN);

process.env['PRODUCT_LAYERS_V1'] = FLAG;
process.env['DSH_API_MODEL_NAME'] = process.env['DSH_API_MODEL_NAME'] ?? 'test-model';

const { buildWriteRoutes } = await import(dist('adapters/ui-api.js'));
const { createPluginHost } = await import(dist('core/plugin/index.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail === '' ? '' : `｜${detail}`}`); }
};

const requests = [];
let decisionAnswered = false;
let lastUsage = null;
const llm = {
  takeUsage: () => lastUsage,
  async complete(request) {
    requests.push(request);
    lastUsage = { inputTokens: 100, outputTokens: 10, cacheReadInputTokens: 40 };
    const system = String(request.system ?? '');
    if (!decisionAnswered && system.includes('这一轮先决定')) { decisionAnswered = true; return '{"need":false,"queries":[],"why":"不用查"}'; }
    return '我在。';
  },
  async stream(request, onDelta) {
    const text = await this.complete(request);
    if (typeof onDelta === 'function') onDelta(text);
    return text;
  },
};
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) };
const session = { archive: { blocks: JSON.parse(readFileSync('app/data/archive.sample.json', 'utf8')).blocks }, compileFingerprint: null, confirmedAtEpochSeconds: null };
const config = {
  host: createPluginHost({ nowEpochSeconds: () => NOW }),
  statePath: 'app/data/prompt-demo-state-a.json',
  irreversibleNotice: { text: '不可逆' },
  extraction: JSON.parse(readFileSync('app/data/extraction.sample-recorded.json', 'utf8')),
  registry: JSON.parse(readFileSync('app/data/parameters.json', 'utf8')).parameters,
  independentSetCount: 32,
  session,
  llm,
  clock,
  cacheRoot: 'app/runtime/cache',
  serviceId: 'dsh-local-service',
  hosts: [],
  handshakePath: '/handshake',
  protocolVersion: 'v0.1',
  retrievalLoop: {},
};
const turn = buildWriteRoutes(config).find((route) => route.method === 'POST' && route.path === '/turn');
if (turn === undefined) { console.error('[FAIL] 没有 /turn 路由'); process.exit(2); }
const raw = await turn.handler({ body: { sentence: '今天有点累，想你了。', deadlineEpochSeconds: NOW + 120 }, headers: {} });
const res = raw?.body ?? raw;
const reading = res?.readings?.promptLayers ?? null;
const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const layered = requests.filter((request) => String(request.system ?? '').includes('【稳定层】'));
const firstSystem = String(requests[0]?.system ?? '');

console.log(`===== flag=${FLAG}｜llmCalls=${String(requests.length)}｜layeredCalls=${String(layered.length)}｜runtime=${RUNTIME} =====`);

if (FLAG === '1') {
  check('A1 至少有两次调用使用分层 system', layered.length >= 2, `layered=${String(layered.length)}`);
  check('A2 同一轮 system 逐字相同', layered.length >= 2 && layered.every((request) => request.system === layered[0].system));
  const system = String(layered[0]?.system ?? '');
  const contextText = (Array.isArray(layered[0]?.messages) ? layered[0].messages : [])
    .filter((message) => message.role === 'user')
    .map((message) => String(message.content ?? ''))
    .join('\n');
  check('A3 system 含稳定层', system.includes('【稳定层】'));
  check('A3 上下文含状态层', contextText.includes('【状态层】'));
  check('A3 上下文含动作记忆', contextText.includes('【动作记忆】'));
  check('A3 system 末尾含检索判据段（真实协议）', system.includes('这一轮先决定'));
  check('A4 读数 applied', reading?.applied === true);
  check('A4 读数 systemChars 与实际一致', reading !== null && system.length === reading.systemChars, `读取=${String(reading?.systemChars)} 实际=${String(system.length)}`);
  check('A4 读数 systemSha256 与实际一致', reading !== null && sha(system) === reading.systemSha256);
  check('A5 stableHash 非空', typeof reading?.stableHash === 'string' && reading.stableHash.length > 0);
  check('A6 usage 回填 input/output/cache', reading?.inputTokens === 100 && reading?.outputTokens === 10 && reading?.cacheReadInputTokens === 40, JSON.stringify(reading));
} else {
  check('B1 没有任何 system 含【稳定层】', !requests.some((request) => String(request.system ?? '').includes('【稳定层】')));
  check('B2 响应没有 promptLayers', reading === null);
  check('B3 旧路 system 非空', firstSystem.length > 0);
}

console.log(`\n${fail === 0 ? 'E2E PASS' : 'E2E FAIL'}（pass=${String(pass)} fail=${String(fail)}）`);
process.exit(fail === 0 ? 0 : 1);
