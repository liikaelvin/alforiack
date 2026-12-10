#!/usr/bin/env node
/**
 * app/scripts/h112-api-config.mjs —— H112 用户自填 API（OpenAI 兼容通用接口）收口＋探活
 *
 * ## 它是什么
 * 「用户自填 API」的位置＝路由表 `app/data/model-routes.json`（用户可改的表字段）＋环境变量；
 * 本脚本把这套读法**显式收口**并**实测**（读口＝产品代码 `resolveUserApiConfig`，本脚本不另写解析）：
 * - endpoint：环境变量 `DSH_LLM_ENDPOINT`（表字段 `endpointEnv` 登记的名，**优先**）→ 表 `endpoint`；
 * - modelName：环境变量 `DSH_LLM_MODEL`（表字段 `modelEnv`，**优先**）→ 表 `model`；
 * - apiKey：只从环境变量 `DSH_LLM_API_KEY`（表字段 `apiKeyEnv`）取；**绝不入表、不落盘、不回显**。
 *
 * ## 密钥纪律（三重禁止：不 echo、不写文件、不进日志/报告）
 * 进程环境没有该变量时，从 Windows 用户级环境变量（HKCU\Environment）读——等价于
 * 「父进程取 User 级、只注入子进程」（PLAN D-8）；`--no-key` 时两处都不读。
 * 全部输出里**只有变量名**，没有密钥值。
 *
 * ## 探活（--probe）
 * 用解析出的配置对 endpoint 发**一次**真实 POST /chat/completions（body＝model＋一句 ping＋
 * stream:false＋max_tokens=1：探活只要状态码与响应 `model` 字段，不要生成内容；API 允许的
 * 最小值，仪器参数，非产品数值）。记 状态码／耗时 ms／响应 model 字段。失败重试 0 次
 * （PLAN R9）；不回退 stub、不回退本地。探活目标＝表内唯一云端 OpenAI 兼容路 `cloud-deepseek`。
 *
 * ## 变异开关（模拟「用户没填某项」；均应**非 0** 退出并点名）
 * - `--no-key`：密钥变量一律视为未设 ⇒ `model-key-missing`（exit 3；HTTP 调用 0 次）；
 * - `--no-model`：合成表（云端腿 model 置 null，composed 镜像同步）＋模型变量屏蔽 ⇒
 *   `model-name-missing`（exit 2）；
 * - `--no-endpoint`：合成表删掉云端腿 `endpoint` ⇒ `model-route-config-invalid` 点名 endpoint（exit 2）。
 *
 * ## 负控制（--neg-control）：四条变异各自以**子进程**真跑，必须**真红**（非 0 退出＋点名）
 * - NC-1 `--no-key`（期望 exit 3，stderr 含 model-key-missing＋DSH_LLM_API_KEY＋「HTTP 调用 0 次」）；
 * - NC-2 `--no-model`（期望 exit 2，stderr 含 model-name-missing＋DSH_LLM_MODEL）；
 * - NC-3 `--no-endpoint`（期望 exit 2，stderr 含 model-route-config-invalid＋endpoint）；
 * - NC-4 环境变量 `DSH_LLM_ENDPOINT` 覆盖到 `http://127.0.0.1:9/v1/chat/completions`
 *   （本机必拒连端口；负控制 fixture，非产品数值）⇒ 探活必须 exit 1 且报文点名该端点。
 * 四条全红 ⇒ 末行 `NEG CONTROL PASS`（exit 0）；任一条没红 ⇒ 本仪器失效（exit 1）。
 * 子进程时限 600s＝照抄 `app/src/cli/ui-shell.ts` 的 `HOST_TURN_BUDGET_SECONDS`（仓内唯一宿主时限先例）。
 *
 * ## 泄漏扫描（--leak-check）
 * 用当前生效的 key **精确值**（不是模式）扫 `app/**`（排除 node_modules/dist/.git）＋仓根一层文件；
 * 只报命中文件与计数，绝不输出 key 本身。顺带报 `sk-[A-Za-z0-9]{16,}` 模式命中的文件并逐一
 * 与当前 key 比对（防模式假红/假绿）。期望：精确值 0 命中。
 *
 * ## 退出码（与 app/scripts/model-route-smoke.mjs 同约定）
 * 0＝探活成功／负控制全红／泄漏扫描 0 命中｜1＝探活失败（http-非2xx／transport／malformed）或负控制假红｜
 * 2＝用法/配置错（model-name-missing、model-route-config-invalid、dist 缺件、leak-check 读不到 key）｜
 * 3＝缺密钥（HTTP 调用 0 次）
 *
 * ## 用法（$n＝绝对 node 路径）
 * $n app/scripts/h112-api-config.mjs --probe
 * DSH_LLM_MODEL=deepseek-flash $n app/scripts/h112-api-config.mjs --probe   # 模型名走 env 覆盖（R1 两值都试）
 * $n app/scripts/h112-api-config.mjs --probe --no-key
 * $n app/scripts/h112-api-config.mjs --probe --no-model
 * $n app/scripts/h112-api-config.mjs --probe --no-endpoint
 * $n app/scripts/h112-api-config.mjs --neg-control
 * $n app/scripts/h112-api-config.mjs --leak-check
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF_PATH = fileURLToPath(import.meta.url);
const ROOT = fileURLToPath(new URL('../../', import.meta.url).href);
/** 探活目标：表内唯一云端 OpenAI 兼容路。 */
const PROBE_ROUTE = 'cloud-deepseek';
/** 探活请求的 max_tokens：API 允许的最小值（只验通路，不要内容；仪器参数，非产品数值）。 */
const PROBE_MAX_TOKENS = 1;
/** 负控制 NC-4 的坏端点：本机必拒连端口（fixture，非产品数值）。 */
const DEAD_ENDPOINT = 'http://127.0.0.1:9/v1/chat/completions';
/** 子进程时限：照抄 `app/src/cli/ui-shell.ts` 的 `HOST_TURN_BUDGET_SECONDS`（仓内唯一宿主时限先例）。 */
const SUBPROCESS_TIMEOUT_MS = 600_000;
/** 泄漏扫描的模式（与 PLAN A5 同式；另有精确值扫描兜底）。 */
const KEY_PATTERN = /sk-[A-Za-z0-9]{16,}/gu;

const hasFlag = (name) => process.argv.includes(`--${name}`);
const firstLine = (text) => String(text).split('\n')[0].slice(0, 240);
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;

async function loadModules() {
  if (!existsSync(join(ROOT, 'app/dist/adapters/model/index.js'))) {
    console.error('[h112] app/dist 缺件：先构建（node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json）');
    process.exit(2);
  }
  const adapters = await import(dist('adapters/model/index.js'));
  const coreModel = await import(dist('core/model/index.js'));
  const prompt = await import(dist('core/prompt/index.js'));
  return { adapters, coreModel, prompt };
}

/** 表里登记的变量名（密钥／模型／端点覆盖），供屏蔽与用户级兜底圈定范围。 */
function envNamesOf(table) {
  const keys = new Set();
  const models = new Set();
  const endpoints = new Set();
  for (const route of Object.values(table.routes)) {
    if (route.apiKeyEnv !== null) keys.add(route.apiKeyEnv);
    if (route.modelEnv !== null) models.add(route.modelEnv);
    if (route.endpointEnv !== null) endpoints.add(route.endpointEnv);
  }
  return { keys, models, endpoints };
}

/** Windows 用户级环境变量（HKCU\Environment）按名取值；失败 ⇒ undefined。值只进内存，绝不回显/落盘。 */
function readUserEnvWin(name) {
  if (process.platform !== 'win32') return undefined;
  const reg = typeof process.env.SystemRoot === 'string' && process.env.SystemRoot !== '' ? join(process.env.SystemRoot, 'System32', 'reg.exe') : 'reg.exe';
  let out;
  try {
    out = spawnSync(reg, ['query', 'HKCU\\Environment', '/v', String(name)], { encoding: 'utf8' });
  } catch {
    return undefined;
  }
  if (out.error !== undefined || out.status !== 0) return undefined;
  for (const line of String(out.stdout).split(/\r?\n/)) {
    if (!line.includes(String(name))) continue;
    const match = /REG_(?:SZ|EXPAND_SZ)\s+(.+)$/u.exec(line);
    if (match !== null) return match[1].trim();
  }
  return undefined;
}

/**
 * 仪器读口：进程环境优先；**密钥变量**缺时兜 Windows 用户级（等价父进程注入，PLAN D-8）。
 * noKey＝密钥变量一律视为未设（进程＋用户级都不读）；noModel＝模型变量一律视为未设。
 * state.keySource 只记「来自哪」（变量名＋进程/用户级），不记值。
 */
function makeReadEnv({ keyNames, modelNames, noKey = false, noModel = false }) {
  const state = { keySource: null };
  const read = (name) => {
    if (noKey && keyNames.has(name)) return undefined;
    if (noModel && modelNames.has(name)) return undefined;
    const proc = process.env[name];
    if (proc !== undefined && proc !== '') {
      if (keyNames.has(name)) state.keySource = `进程环境变量 ${String(name)}`;
      return proc;
    }
    if (keyNames.has(name)) {
      const userLevel = readUserEnvWin(name);
      if (userLevel !== undefined && userLevel !== '') {
        state.keySource = `Windows 用户级环境变量（HKCU\\Environment）${String(name)}`;
        return userLevel;
      }
    }
    return undefined;
  };
  return { read, state };
}

/** 读表原始 JSON（探活／负控制共用；合成表在这上面改）。 */
function readRoutesRaw() {
  return JSON.parse(readFileSync(join(ROOT, 'app/data/model-routes.json'), 'utf8').replace(/^\uFEFF/u, ''));
}

/** 合成表：云端腿（及其 composed 镜像）的 model 置 null——模拟「用户没填模型名」。 */
function tableMissingModel(parseModelRoutes, loadModelLimits) {
  const raw = readRoutesRaw();
  raw.routes[PROBE_ROUTE].model = null;
  for (const route of Object.values(raw.routes)) {
    if (route?.compose?.chat === PROBE_ROUTE) route.model = null;
  }
  return parseModelRoutes(raw, loadModelLimits(), join(ROOT, 'app/data/model-routes.json'));
}

/** 合成表：删掉云端腿的 endpoint——模拟「用户没填端点」（读表即点名抛）。 */
function tableMissingEndpoint(parseModelRoutes, loadModelLimits) {
  const raw = readRoutesRaw();
  delete raw.routes[PROBE_ROUTE].endpoint;
  return parseModelRoutes(raw, loadModelLimits(), join(ROOT, 'app/data/model-routes.json'));
}

/** 失败码 → 退出码（与 model-route-smoke.mjs 同约定）。 */
function exitOf(code) {
  if (code === 'model-key-missing') return 3;
  if (code === 'model-name-missing' || code === 'model-route-config-invalid' || code === 'model-route-unknown') return 2;
  return 1;
}

/**
 * 一次探活：解析（产品读口）→ 读 key（值只进内存）→ 发一次真实 POST。
 * 失败 throw（带 `.code`）；成功返回读数（不含任何密钥材料）。
 */
async function probeOnce({ adapters, readEnv, table, httpState }) {
  const http = adapters.createModelHttp();
  const countingGet = async (url, headers) => {
    httpState.calls += 1;
    return http.get(url, headers);
  };
  const cfg = await adapters.resolveUserApiConfig({ root: ROOT, routeId: PROBE_ROUTE, table, readEnv: readEnv.read, get: countingGet });
  const key = cfg.apiKeyEnv === null ? undefined : readEnv.read(cfg.apiKeyEnv);
  if (key === undefined || key === '') {
    throw Object.assign(new Error(`model-key-missing：${String(cfg.apiKeyEnv)} 在读口里消失了（不该发生）`), { code: 'model-key-missing' });
  }
  const body = JSON.stringify({ model: cfg.modelName, messages: [{ role: 'user', content: 'ping' }], stream: false, max_tokens: PROBE_MAX_TOKENS });
  const startedAt = Date.now();
  let response;
  httpState.calls += 1;
  httpState.probe += 1;
  try {
    response = await http.post({ url: cfg.endpoint, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body });
  } catch (error) {
    throw Object.assign(new Error(`transport-error：${firstLine(error instanceof Error ? error.message : String(error))}（endpoint=${cfg.endpoint}）`), { code: 'transport-error' });
  }
  const ms = Date.now() - startedAt;
  if (response.status < 200 || response.status >= 300) {
    throw Object.assign(new Error(`http-${String(response.status)}：${firstLine(response.body)}（endpoint=${cfg.endpoint}）`), { code: `http-${String(response.status)}` });
  }
  let parsed;
  try {
    parsed = JSON.parse(response.body);
  } catch {
    throw Object.assign(new Error(`malformed-response：endpoint 返回的不是 JSON（endpoint=${cfg.endpoint}）`), { code: 'malformed-response' });
  }
  const responseModel = typeof parsed?.model === 'string' ? parsed.model : null;
  const usage = parsed?.usage ?? null;
  const content = parsed?.choices?.[0]?.message?.content;
  return {
    cfg,
    status: response.status,
    ms,
    responseModel,
    usageIn: typeof usage?.prompt_tokens === 'number' ? usage.prompt_tokens : null,
    usageOut: typeof usage?.completion_tokens === 'number' ? usage.completion_tokens : null,
    contentChars: typeof content === 'string' ? [...content].length : null,
    keySource: readEnv.state.keySource,
  };
}

/** 探活主流程（含三个变异开关）。 */
async function runProbe(mods) {
  const { adapters, coreModel, prompt } = mods;
  const noKey = hasFlag('no-key');
  const noModel = hasFlag('no-model');
  const noEndpoint = hasFlag('no-endpoint');
  if (Number(noKey) + Number(noModel) + Number(noEndpoint) > 1) {
    console.error('[h112] 用法错：变异开关一次只能给一个（--no-key／--no-model／--no-endpoint）');
    return 2;
  }
  const httpState = { calls: 0, probe: 0 };
  try {
    const table = adapters.loadRouteTable({ root: ROOT });
    const names = envNamesOf(table);
    const readEnv = makeReadEnv({ keyNames: names.keys, modelNames: names.models, noKey, noModel });
    const synthetic = noModel
      ? tableMissingModel(coreModel.parseModelRoutes, prompt.loadModelLimits)
      : noEndpoint
        ? tableMissingEndpoint(coreModel.parseModelRoutes, prompt.loadModelLimits)
        : undefined;
    const reading = await probeOnce({ adapters, readEnv, table: synthetic ?? table, httpState });
    const where = (source) => (source === 'env' ? '环境变量覆盖' : source === 'table' ? '表字段' : '端点 /v1/models 首项');
    console.log(`[h112] 路由 ${reading.cfg.routeId}（purpose=${reading.cfg.purpose}）`);
    console.log(`[h112] endpoint=${reading.cfg.endpoint}（来源：${where(reading.cfg.endpointSource)}；endpointEnv=${reading.cfg.endpointEnv ?? 'null'}）`);
    console.log(`[h112] request_model=${reading.cfg.modelName}（来源：${where(reading.cfg.modelSource)}；modelEnv=${reading.cfg.modelEnv ?? 'null'}）`);
    console.log(`[h112] HTTP ${String(reading.status)} ms=${String(reading.ms)} model=${reading.responseModel ?? '（响应未含 model 字段）'} chars=${String(reading.contentChars)} usage_in=${reading.usageIn ?? '？'} usage_out=${reading.usageOut ?? '？'}`);
    console.log(`[h112] HTTP 调用 ${String(httpState.calls)} 次（解析期 ${String(httpState.calls - httpState.probe)}＋探活 ${String(httpState.probe)}）；key 来源：${reading.keySource ?? '（未读）'}（值不显示）`);
    console.log('PROBE PASS');
    return 0;
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : 'unexpected-error';
    console.error(`[h112] ${code}：${firstLine(error instanceof Error ? error.message : String(error))}`);
    console.error(`[h112] HTTP 调用 ${String(httpState.calls)} 次${httpState.probe > 0 ? '（探活已发出但失败）' : '（探活未发出）'}；不回退 stub、不回退本地`);
    const code2 = exitOf(code);
    console.error(`PROBE FAIL（exit ${String(code2)}）`);
    return code2;
  }
}

/** 负控制：四条变异各自以子进程真跑，检查退出码与点名；四条全红 ⇒ NEG CONTROL PASS。 */
function runNegControl() {
  const cases = [
    {
      id: 'NC-1 缺 key（--no-key）',
      args: ['--probe', '--no-key'],
      wantExit: 3,
      wantStderr: [/model-key-missing/u, /DSH_LLM_API_KEY/u, /HTTP 调用 0 次/u],
    },
    {
      id: 'NC-2 缺 modelName（--no-model）',
      args: ['--probe', '--no-model'],
      wantExit: 2,
      wantStderr: [/model-name-missing/u, /DSH_LLM_MODEL/u],
    },
    {
      id: 'NC-3 表缺 endpoint（--no-endpoint）',
      args: ['--probe', '--no-endpoint'],
      wantExit: 2,
      wantStderr: [/model-route-config-invalid/u, /endpoint/u],
    },
    {
      id: 'NC-4 坏 endpoint（DSH_LLM_ENDPOINT→127.0.0.1:9）',
      args: ['--probe'],
      env: { DSH_LLM_ENDPOINT: DEAD_ENDPOINT },
      wantExit: 1,
      wantStderr: [/transport-error|http-\d{3}|malformed-response/u, /127\.0\.0\.1:9/u],
    },
  ];
  const results = [];
  for (const item of cases) {
    const out = spawnSync(process.execPath, [SELF_PATH, ...item.args], {
      encoding: 'utf8',
      timeout: SUBPROCESS_TIMEOUT_MS,
      env: item.env === undefined ? process.env : { ...process.env, ...item.env },
    });
    const stderr = String(out.stderr ?? '');
    const exit = out.status;
    const missed = item.wantStderr.filter((re) => !re.test(stderr)).map((re) => String(re));
    const passed = exit === item.wantExit && missed.length === 0;
    results.push({
      id: item.id,
      passed,
      reading: `exit=${String(exit)}（期望 ${String(item.wantExit)}）${out.error !== undefined ? `；spawn error=${String(out.error)}` : ''}${missed.length === 0 ? '' : `；stderr 缺 ${missed.join('、')}`}｜${firstLine(stderr) || '（stderr 空）'}`,
    });
  }
  for (const result of results) console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.id} ⟵ ${result.reading}`);
  const failed = results.filter((result) => !result.passed);
  console.log(failed.length === 0 ? 'NEG CONTROL PASS' : `NEG CONTROL FAIL（${String(failed.length)} 条没红）`);
  return failed.length === 0 ? 0 : 1;
}

/** 泄漏扫描：当前 key 的精确值＋sk- 模式，双口径；只报文件与计数，不报值。 */
async function runLeakCheck(mods) {
  const { adapters } = mods;
  const table = adapters.loadRouteTable({ root: ROOT });
  const keyName = table.routes[PROBE_ROUTE].apiKeyEnv;
  const names = envNamesOf(table);
  const readEnv = makeReadEnv({ keyNames: names.keys, modelNames: names.models });
  const key = keyName === null ? undefined : readEnv.read(keyName);
  if (key === undefined || key === '') {
    console.error(`[h112] leak-check 读不到 ${String(keyName)}（进程与用户级都缺）⇒ 无法做精确值扫描`);
    return 2;
  }
  const files = [];
  const walk = (dir, depth) => {
    if (depth > 8) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
        walk(full, depth + 1);
      } else if (entry.isFile()) {
        files.push(full);
      }
    }
  };
  walk(join(ROOT, 'app'), 0);
  try {
    for (const entry of readdirSync(ROOT, { withFileTypes: true })) if (entry.isFile()) files.push(join(ROOT, entry.name));
  } catch {}
  const exact = [];
  const patternFiles = new Map();
  let scanned = 0;
  for (const file of files) {
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    scanned += 1;
    if (text.includes(key)) exact.push(file);
    KEY_PATTERN.lastIndex = 0;
    const hits = text.match(KEY_PATTERN);
    if (hits !== null) patternFiles.set(file, [...new Set(hits)]);
  }
  const patternSame = [...patternFiles.entries()].filter(([, hits]) => hits.some((hit) => hit === key)).map(([file]) => file);
  const rel = (file) => file.replaceAll('\\', '/');
  console.log(`[h112] 扫描范围：app/**（排除 node_modules/dist/.git）＋仓根一层文件；共读 ${String(scanned)} 个文件`);
  const exactNote = exact.length === 0 ? '（0 命中）' : `：${exact.map(rel).join('、')}`;
  console.log(`[h112] 精确值扫描：${String(exact.length)} 个文件含当前 ${String(keyName)} 的值${exactNote}`);
  const patternList = [...patternFiles.keys()].map(rel).join('、');
  const compareNote = patternSame.length === 0 ? '均不同' : `${patternSame.map(rel).join('、')} 相同！！`;
  const patternNote = patternFiles.size === 0 ? '' : `（${patternList}；逐个与当前 key 比对：${compareNote}）`;
  console.log(`[h112] 模式扫描（sk- 样串模式）：${String(patternFiles.size)} 个文件命中${patternNote}`);
  const pass = exact.length === 0 && patternSame.length === 0;
  console.log(pass ? 'LEAK CHECK PASS' : 'LEAK CHECK FAIL');
  return pass ? 0 : 1;
}

async function main() {
  process.chdir(ROOT); // loadModelLimits 等默认相对路径按仓根解析（与 model-route-smoke.mjs 同款）
  if (hasFlag('neg-control')) return runNegControl();
  const mods = await loadModules();
  if (hasFlag('leak-check')) return runLeakCheck(mods);
  if (hasFlag('probe')) return runProbe(mods);
  console.error('用法：--probe [--no-key|--no-model|--no-endpoint]｜--neg-control｜--leak-check（详见文件头注释）');
  return 2;
}

process.exitCode = await main();
