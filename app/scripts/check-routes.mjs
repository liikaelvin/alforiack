#!/usr/bin/env node
/**
 * app/scripts/check-routes.mjs —— **G2 路由装配断言**（任一条红 ⇒ exit 1）
 *
 * ## 它挡什么
 * 「路由表拼错／少挂：声明的路有一条打不通，或打下去 500」。`task-159` 撞过的就是这样一类：
 * 各启动器挂的路由集不一致 ⇒ 同一条客户端路径在别的"服务组合"上 404／500，而机检只读声明、不发真实请求。
 *
 * ## 判据（每条都带**绝对路径**；任一红即 exit 1）
 * - **R1 装配口径**：路由表只取**唯一权威组合** `buildAllRoutes`（`app/src/adapters/ui-api-all.ts`）——
 *   本脚本**不自拼盘子**，也不另立一份路由清单。
 * - **R2 探测计划覆盖**：表里每条路由**必须**在探测计划里恰好出现一次（`METHOD /path`）。
 *   计划外多一条／少一条 ⇒ 红（**新增路由必须补计划**，fail-closed，不许静默跳过）。
 * - **R3 必备四条在表**：`GET /boot`、`GET /boot/state`、`GET /boot/skip`、`GET /init/state`。
 *   依据：`app/reports/t7-boot-ui.md`／`ui-api-all.ts` 里 `B` 单的落点（启动界面三条 ＋ 初始化状态一条）。
 * - **R4 零 500**：逐条真发 HTTP（起真服务、port 0）。**200 允许**；**4xx 允许，但响应体必须是
 *   `{ code, reason }`（两个都非空字符串）**；**5xx＝红**（含 handler 抛错的 500）；
 *   其它非 200／非 4xx（如 3xx）也＝红。原始文档路由（`raw:true`，如 `/mobile`）按状态码判，不要求 JSON 信封。
 * - **R5 读数**：末行 `ROUTES PASS n/m`（n＝通过条数，m＝路由表条数）；失败时逐条打印**状态码＋断言名＋响应原文**。
 *
 * ## 探测顺序（写死的理由）
 * 5 条 POST 写入口有先后依赖（`/init/compile` 要 `/init/archive` 先写档案；`/init/confirm` 要编译指纹；
 * `/turn` 要档案；`/init/restart` 确认后拒绝才算"照口径不抛"）⇒ 计划按
 * `archive → compile → confirm → 全部 GET → restart → turn` 排序。GET 组内部无依赖，按路由表顺序。
 * 不给某条 POST 一个"够用的 body" ⇒ 它按设计就抛 ⇒ 500，这与路由装配无关，是本脚本**必须**替它备好的前置。
 *
 * ## 写盘纪律（与 G1 `smoke-chain.mjs` 同一条）
 * - **不写真实 `app/runtime/*`**：先复制 `app/data` ＋ `app/runtime` 到副本（缺省 `_tmp/g2/run/`；`--run-dir <path>` 可改），
 *   再 `process.chdir(副本根)`；产品件里的相对路径全落在副本里。真实 `app/dist` 仍按绝对路径 import（只读）。
 * - 本脚本只在副本根与 `app/reports/`（`--report` 时）下写文件。
 *
 * ## 数的来源（不新造）
 * - `HOST_TURN_BUDGET_SECONDS = 600`：照抄 `app/src/cli/ui-shell.ts` 的 `HOST_TURN_BUDGET_SECONDS`
 *   （宿主给的绝对截止时刻＝真实此刻＋它）。本脚本不另立预算。
 * - `INDEPENDENT_SET_COUNT = 32`：照抄 `app/src/cli/ui-shell.ts` 的 `independentSetCount`。
 * - `irreversibleNotice` 三段：照抄 `app/src/cli/ui-shell.ts` 的同名常量。
 * - 模型端点／模型名：`cli/product-model.ts` 的产品模型口（**真模型** `127.0.0.1:8089`，**不注入桩**）。
 * - 档案正文：取自既有数据件 `app/data/archive.sample.json` 的 `blocks`（**本脚本不造档案**）。
 *
 * ## 负控制（`--neg-control`；证明判据**能红**，不是恒绿）
 * - **NC1 少挂一条**：把 `GET /boot/state` 从路由表里删掉 ⇒ R3 必备四条必须报红。
 * - **NC2 注入必抛的 handler**：起一个小服务只挂一条「故意抛错」的路由 ⇒ R4 必须读出 **500** 并判红。
 * 两条都红 ⇒ 打印 `ROUTES NEG CONTROL PASS` 且 exit 0；任一条**没红** ⇒ 本脚本自身失效，exit 1。
 * 负控制**不碰真实运行态**：NC1 只删内存里的表（不发请求）；NC2 用 port 0 的临时服务，跑完即关。
 *
 * 用法：
 *   node app/scripts/check-routes.mjs                # 逐条探测，只打印
 *   node app/scripts/check-routes.mjs --report       # 另外写 app/reports/g2-routes.md（带指纹）
 *   node app/scripts/check-routes.mjs --neg-control  # 只跑负控制（NC1／NC2）
 *   node app/scripts/check-routes.mjs --run-dir <dir>
 * 退出码：0＝全绿（且负控制模式下两条都真红）；1＝任一条红。
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;
const argOf = (name) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? null : process.argv[at + 1];
};
const hasFlag = (name) => process.argv.includes(`--${name}`);

const RUN_DIR = argOf('run-dir') ?? '_tmp/g2/run';
const RUN = join(ROOT, RUN_DIR);
const SESSION_TOKEN = 'sess-check-routes';
const PAIRING_CODE = 'pair-check-routes';
const REPORT_PATH = join(ROOT, 'app', 'reports', 'g2-routes.md');
const SELF_PATH = fileURLToPath(import.meta.url);

/** 照抄 `app/src/cli/ui-shell.ts` 的 `HOST_TURN_BUDGET_SECONDS`（宿主给的绝对截止时刻＝真实此刻＋它）。 */
const HOST_TURN_BUDGET_SECONDS = 600;
/** 照抄 `app/src/cli/ui-shell.ts` 的 `independentSetCount`。 */
const INDEPENDENT_SET_COUNT = 32;
/** 照抄 `app/src/cli/ui-shell.ts` 的 `irreversibleNotice` 三段（同一份，只转述）。 */
const IRREVERSIBLE_NOTICE = {
  text: '确认后不可改：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口',
  frozenFile: 'team/spec-ui.md',
  frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
};
const SENTENCE = '今天有点累，想你了';
/** **必备四条**（R3）：依据 `ui-api-all.ts` 的 `B` 单落点（启动界面三条）＋初始化状态一条。 */
const REQUIRED_ROUTES = ['GET /boot', 'GET /boot/state', 'GET /boot/skip', 'GET /init/state'];

/**
 * 探测计划（顺序＝执行顺序；每条键必须与路由表里的 `METHOD /path` 逐字相同）。
 * `body` 不给 ⇒ 发 `{}`；GET 一律不带 body。
 * 每条 body 的来源写在注释里——**没有一处是自拟数值**。
 */
const PLAN = [
  // 初始化三步：body 取自既有数据件／真实钟（G1 `smoke-chain.mjs` 同一条，禁手写档案）。
  { key: 'POST /init/archive', body: 'archive-sample' },
  { key: 'POST /init/compile', body: 'empty' },
  { key: 'POST /init/render', body: 'render-empty' },
  { key: 'POST /init/render/confirm', body: 'confirm-empty' },
  { key: 'GET /init/render/state' },
  /* /init/render* 必须在 /init/confirm 之前：建档完成后权限门会关掉用户直写 */
  { key: 'POST /init/confirm', body: 'confirm-now' },
  // 只读路由（内部无先后依赖，按路由表顺序）
  { key: 'GET /present/self' },
  { key: 'GET /plugins' },
  { key: 'GET /state/self' },
  { key: 'GET /init/type' },
  { key: 'GET /init/conversion' },
  { key: 'GET /init/compose' },
  { key: 'GET /init/state' },
  { key: 'GET /init/irreversible-notice' },
  { key: 'GET /init/radar' },
  { key: 'GET /init/world' },
  { key: 'GET /init/preview' },
  { key: 'GET /proactive' },
  { key: 'GET /heartbeat' },
  { key: 'GET /self/diary' },
  { key: 'GET /self/memory' },
  { key: 'GET /self/relation' },
  { key: 'GET /pair/qr' },
  { key: 'GET /mobile' },
  { key: 'GET /boot' },
  { key: 'GET /boot/state' },
  { key: 'GET /boot/skip' },
  // 生命周期信号口（三条 GET；`/app/open` 受 hibernate 影响，放在写盘已就绪之后）
  { key: 'GET /app/open' },
  { key: 'GET /app/close' },
  { key: 'GET /tick' },
  // 〔R37〕建档案页后端（五条）：两条只读 ＋ 两条 POST ＋ 一条确认。探活只用空／最小 body（不触发模型）。
  { key: 'GET /init/profile' },
  { key: 'POST /init/profile', body: 'profile' },
  // 〔DECISIONS #81〕认知层两条产品路由（读口 ＋ 她写便签）。写工作窗口那条随工作块一并删除。
  { key: 'GET /cognition/read' },
  { key: 'POST /cognition/note', body: 'note-write' },
  // 〔B-24〕「你不在的时候」痕迹（只读；空态是正常回执）。
  { key: 'GET /absence/traces' },
  // 〔UI-逻辑〕聊天记录回放（只读；空态是正常回执）。
  { key: 'GET /chat/log' },
  // 〔量速·可见〕这一轮做到哪一步（只读、进程内）。
  { key: 'GET /turn/state' },
  // 〔量速·可见〕阶段流（只读 SSE；空闲打开时自己收尾）。
  { key: 'GET /turn/events' },
  // 确认之后：restart 按口径「拒绝」＝不抛；最后才跑一轮真对话（真模型，最慢，放末尾）
  { key: 'POST /init/restart', body: 'empty' },
  // 〔③ 会话标题〕body 取自与 /turn 同一条既有话术常量（不自拟文本）。
  { key: 'POST /history/title', body: 'title' },
  // 〔⑥ 历史导出／导入〕导出不写盘；导入拿导出结果原样回灌（同一份 archive，不自拟数据）。
  { key: 'GET /history/export' },
  { key: 'POST /history/import', body: 'history-import' },
  // 〔memory-v2·R10〕插队一句：探测时没有在跑的一轮 ⇒ 409（这是**正确的拒绝**，不是故障）。
  { key: 'POST /turn/steer', body: 'steer' },
  { key: 'POST /turn', body: 'turn' },
];

const seconds = () => Math.floor(Date.now() / 1000);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
const countFiles = (dir) => readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => sum + (entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1), 0);
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 一条路由的判定（R4）。`raw:true` 的路由发文档，只按状态码判。 */
function verdictOf(route, result) {
  const status = result.status;
  if (status === 500) {
    return { ok: false, why: '500（handler 抛错）', detail: JSON.stringify(result.body).slice(0, 800) };
  }
  if (status >= 500) {
    return { ok: false, why: `${String(status)}（5xx）`, detail: JSON.stringify(result.body).slice(0, 800) };
  }
  if (status >= 400) {
    const body = result.body;
    const codeOk = isRecord(body) && typeof body['code'] === 'string' && body['code'] !== '';
    const reasonOk = isRecord(body) && typeof body['reason'] === 'string' && body['reason'] !== '';
    if (!codeOk || !reasonOk) {
      return { ok: false, why: `${String(status)}（4xx 但缺 code＋reason）`, detail: JSON.stringify(result.body).slice(0, 800) };
    }
    return { ok: true, why: `${String(status)}（4xx 带 code＋reason：${String(body['code'])}）` };
  }
  if (status !== 200) return { ok: false, why: `${String(status)}（非 200／非 4xx）`, detail: JSON.stringify(result.body).slice(0, 400) };
  return { ok: true, why: '200' };
}

/** R3：必备四条是否都在表里。 */
function missingRequired(routeKeys) {
  return REQUIRED_ROUTES.filter((key) => !routeKeys.includes(key));
}

/** R2：计划与路由表互为覆盖（双向差集）。 */
function planDiff(routeKeys) {
  const planKeys = PLAN.map((item) => item.key);
  const notPlanned = routeKeys.filter((key) => !planKeys.includes(key));
  const notInTable = planKeys.filter((key) => !routeKeys.includes(key));
  const duplicated = planKeys.filter((key, index) => planKeys.indexOf(key) !== index);
  return { notPlanned, notInTable, duplicated };
}

/** 起一次服务（真装配＋真钟＋真模型口）。 */
async function startService(routes) {
  const { startLocalService } = await import(dist('adapters/local-service.js'));
  return startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: PAIRING_CODE, routes });
}

/** 造一次与产品入口同形的配置（`buildAllRoutes` 的入参）。**装配只用一份**。 */
async function buildConfig() {
  const { createPluginHost } = await import(dist('core/plugin/index.js'));
  const { createProductModel } = await import(dist('cli/product-model.js'));
  const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
  const now = seconds();
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const selfConfig = buildSelfConfig(readJson('app/data/stage5-run-a.json'), now);
  return {
    host: createPluginHost({ nowEpochSeconds: () => seconds() }),
    // 状态文件（`UiApiConfig.statePath`）：PC 壳用 `app/selfcheck/fixtures/state-a.json`；本门禁只复制
    //   `app/data`＋`app/runtime`（与 G1 同一份写盘纪律），故取**同一形状**的既有数据件（`expression` 六键同形）。
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: IRREVERSIBLE_NOTICE,
    extraction: readJson('app/data/extraction.sample-recorded.json'),
    registry: readJson('app/data/parameters.json').parameters,
    independentSetCount: INDEPENDENT_SET_COUNT,
    session,
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock: { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) },
    ...selfConfig,
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
  };
}

async function makeCaller(base) {
  const { createHostHttpGet, createHostHttpPost } = await import(dist('adapters/http-post.js'));
  const httpGet = createHostHttpGet();
  const httpPost = createHostHttpPost();
  return async (method, path, body) => {
    const response = method === 'GET'
      ? await httpGet(`${base}${path}`, { authorization: `Bearer ${SESSION_TOKEN}` })
      : await httpPost({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
    let parsed = null;
    try {
      parsed = JSON.parse(response.body);
    } catch {
      parsed = response.body;
    }
    return { status: response.status, body: parsed };
  };
}

/** 〔⑥〕上一次 `GET /history/export` 的返回原文（导入探针原样回灌它；没导出过 ⇒ `null`）。 */
let exportedArchive = null;

/** 把计划项翻成真实 body（数值来源见文件头「数的来源」）。 */
function bodyOf(kind) {
  if (kind === 'archive-sample') {
    const w = readJson('app/data/world-library.json').entries[0];
    const seed = readJson('app/data/world-anchor.minimal.json').anchor.seed;
    return { blocks: readJson('app/data/archive.sample.json').blocks, world: { nature: w.nature, civ: w.civ, seed } }; // PROBE
  }
  if (kind === 'confirm-now') return { atEpochSeconds: seconds() };
  if (kind === 'profile') return {};
  if (kind === 'render-empty') return { text: '' };
  if (kind === 'confirm-empty') return { items: [] };
  if (kind === 'note-write') return { action: 'write', text: '探活便签' };
  if (kind === 'title') return { firstUser: SENTENCE, firstReply: '那就先说最要紧的那一件。' };
  if (kind === 'history-import') return { archive: exportedArchive ?? {} };
  if (kind === 'turn') return { sentence: SENTENCE, deadlineEpochSeconds: seconds() + HOST_TURN_BUDGET_SECONDS };
  // 〔memory-v2·R10〕插队一句：这里没有在跑的一轮 ⇒ 正确行为就是 409（带 code＋reason）。
  if (kind === 'steer') return { text: '探活：插一句' };
  return {};
}

/** 逐条探测（R4）。返回逐条读数，供打印与报告复用。 */
async function probeAll(routeByKey, call, only = null) {
  const rows = [];
  for (const item of PLAN) {
    if (only !== null && item.key !== only) continue;
    const route = routeByKey.get(item.key);
    if (route === undefined) continue; // 缺项由 R2/R3 判红，这里不重复判
    const [method, path] = item.key.split(' ');
    const startedAt = Date.now();
    let result;
    try {
      result = await call(method, path, method === 'GET' ? undefined : bodyOf(item.body));
    } catch (error) {
      rows.push({ key: item.key, status: 'transport', ms: Date.now() - startedAt, ok: false, why: `请求本身失败：${error instanceof Error ? error.message : String(error)}` });
      continue;
    }
    // 〔⑥〕导出→导入：导入拿**同一次导出的 archive** 原样回灌（不自拟数据）。
    //   导出路由不是 `raw` ⇒ 响应是 `{code:'ok', result:<archive>}`，要取里面的那份。
    if (item.key === 'GET /history/export' && result.status === 200) {
      const box = result.body;
      exportedArchive = isRecord(box) && isRecord(box['result']) ? box['result'] : box;
    }
    const verdict = verdictOf(route, result);
    rows.push({ key: item.key, status: result.status, ms: Date.now() - startedAt, ok: verdict.ok, why: verdict.why, ...(verdict.detail === undefined ? {} : { detail: verdict.detail }) });
  }
  return rows;
}

/** 负控制：NC1（少挂一条 ⇒ R3 必红）＋NC2（注入必抛 handler ⇒ R4 必读出 500）。 */
async function negativeControl() {
  const readings = [];
  // NC1：删掉 GET /boot/state
  const keys = PLAN.map((item) => item.key).filter((key) => key !== 'GET /boot/state');
  const missing = missingRequired(keys);
  const nc1Ok = missing.includes('GET /boot/state');
  readings.push({ name: 'NC1 少挂一条（删 GET /boot/state）', red: nc1Ok, reading: nc1Ok ? `必备四条报红：缺 ${missing.join('／')}` : '**没红**（R3 失了钩子）' });
  console.log(`[NC1] 删 GET /boot/state ⇒ 必备缺失=[${missing.join('／')}] ⇒ ${nc1Ok ? '红（符合预期）' : '**没红（判据失效）**'}`);

  // NC2：起一个小服务，只挂一条故意抛错的路由 ⇒ 必得 500
  const throwing = [{ method: 'GET', path: '/__neg-control-throw', handler: () => { throw new Error('负控制：这条路由故意抛错（证明 500 会被判红）'); } }];
  const service = await startService(throwing);
  let nc2Ok = false;
  let nc2Reading = '';
  try {
    const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
    const call = await makeCaller(base);
    const result = await call('GET', '/__neg-control-throw');
    const verdict = verdictOf({ method: 'GET', path: '/__neg-control-throw' }, result);
    nc2Ok = result.status === 500 && verdict.ok === false;
    nc2Reading = `GET /__neg-control-throw -> ${String(result.status)}，判据=${verdict.ok ? '绿' : '红'}（${verdict.why}）`;
  } finally {
    await service.close();
  }
  readings.push({ name: 'NC2 注入必抛 handler', red: nc2Ok, reading: nc2Reading });
  console.log(`[NC2] ${nc2Reading} ⇒ ${nc2Ok ? '红（符合预期）' : '**没红（判据失效）**'}`);
  return readings;
}

async function main() {
  if (hasFlag('neg-control')) {
    const readings = await negativeControl();
    const allRed = readings.every((item) => item.red);
    console.log(allRed ? 'ROUTES NEG CONTROL PASS（两条负控制都真红）' : 'ROUTES NEG CONTROL FAIL（有负控制没红 ⇒ 判据恒绿，不可信）');
    if (!allRed) process.exit(1);
    return;
  }

  // ── 副本（不碰真实 app/runtime） ──
  for (const dir of ['app/data', 'app/runtime']) {
    if (!existsSync(join(ROOT, dir))) throw new Error(`副本前置缺失：${join(ROOT, dir)}`);
  }
  rmSync(RUN, { recursive: true, force: true });
  mkdirSync(join(RUN, 'app'), { recursive: true });
  cpSync(join(ROOT, 'app/data'), join(RUN, 'app/data'), { recursive: true });
  cpSync(join(ROOT, 'app/runtime'), join(RUN, 'app/runtime'), { recursive: true });
  rmSync(join(RUN, 'app/runtime/dead-archive.json'), { force: true }); // PROBE
  /* 副本从「还没建档」开始：断面在的话，权限门会拦住建档路由（那是产品正确行为，
     但路由自检要覆盖 /init/* 全链）⇒ 副本里删掉断面 */
  rmSync(join(RUN, 'app/runtime/snapshot.json'), { force: true });
  const copied = countFiles(join(RUN, 'app/data')) + countFiles(join(RUN, 'app/runtime'));
  process.chdir(RUN);
  if (process.cwd() !== RUN) throw new Error(`chdir 到副本失败：cwd=${process.cwd()}，期望 ${RUN}`);
  console.log(`[1] copy app/data + app/runtime -> ${RUN_DIR}（${String(copied)} 个文件；真实 app/runtime 未写）`);

  // ── 起服务（唯一权威组合 buildAllRoutes） ──
  const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
  const config = await buildConfig();
  const routes = buildAllRoutes(config);
  const routeByKey = new Map(routes.map((route) => [`${route.method} ${route.path}`, route]));
  const routeKeys = [...routeByKey.keys()];
  const service = await startService(routes);
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  console.log(`[2] 服务已起：${base}（port 0；装配=buildAllRoutes；时钟=真实墙钟；模型=真模型 8089）；路由表 ${String(routes.length)} 条`);

  const rows = [];
  const failures = [];
  try {
    const call = await makeCaller(base);
    // ── R2 计划覆盖（先判：缺项／多项会直接让后面的读数不可信） ──
    const diff = planDiff(routeKeys);
    if (diff.duplicated.length > 0) failures.push(`R2 计划里重复出现：${diff.duplicated.join('／')}`);
    if (diff.notInTable.length > 0) failures.push(`R2 计划里有、路由表里没有（少挂）：${diff.notInTable.join('／')}`);
    if (diff.notPlanned.length > 0) failures.push(`R2 路由表里有、计划里没有（未探测）：${diff.notPlanned.join('／')}`);
    // ── R3 必备四条 ──
    const missing = missingRequired(routeKeys);
    if (missing.length > 0) failures.push(`R3 必备四条不在表：${missing.join('／')}`);

    // ── R4 逐条探测 ──
    rows.push(...await probeAll(routeByKey, call));
    for (const row of rows) if (!row.ok) failures.push(`R4 ${row.key} -> ${String(row.status)}：${row.why}${row.detail === undefined ? '' : `｜${row.detail}`}`);
  } finally {
    await service.close();
  }

  for (const row of rows) {
    console.log(`  ${row.ok ? 'ok ' : 'RED'} ${String(row.status).padEnd(3)} ${row.key} ${String(row.ms)}ms ${row.why}`);
  }
  console.log(`[3] 必备四条：${REQUIRED_ROUTES.join('｜')} ⇒ ${missingRequired(routeKeys).length === 0 ? '在表' : '缺项'}`);
  console.log(`[4] 路由表 ${String(routeKeys.length)} 条；已探测 ${String(rows.length)} 条；通过 ${String(rows.filter((row) => row.ok).length)} 条`);

  const passed = rows.filter((row) => row.ok).length;
  const verdictLine = failures.length === 0
    ? `ROUTES PASS ${String(passed)}/${String(routes.length)}`
    : `ROUTES FAIL ${String(passed)}/${String(routes.length)}`;

  if (failures.length > 0) {
    process.stderr.write(`[check-routes] 失败明细（${String(failures.length)} 条）：\n${failures.map((line) => `  - ${line}`).join('\n')}\n`);
  }

  // ── 报告（`--report`；带指纹） ──
  if (hasFlag('report')) {
    const neg = await negativeControl();
    const stamp = new Date().toISOString();
    const lines = [
      '# G2 路由装配断言（`app/scripts/check-routes.mjs`）',
      '',
      `- 跑的时刻（UTC）：\`${stamp}\``,
      `- node：\`${process.version}\`｜工作区根：\`${ROOT}\``,
      `- 装配口径：\`${join(ROOT, 'app/src/adapters/ui-api-all.ts')}\` 的 \`buildAllRoutes\`（唯一权威组合）`,
      `- 判据脚本：\`${SELF_PATH}\`｜sha256 \`${sha256(SELF_PATH)}\`｜${String(readFileSync(SELF_PATH, 'utf8').split('\n').length)} 行｜${String(readFileSync(SELF_PATH).length)} B`,
      `- 副本：\`${RUN}\`（复制 \`app/data\`＋\`app/runtime\`，${String(copied)} 个文件；**真实 \`app/runtime\` 未写**）`,
      `- 服务：\`${base}\`（port 0；真装配＋真实墙钟＋真模型 \`127.0.0.1:8089\`，无桩）`,
      '',
      `## 结论：\`${verdictLine}\``,
      '',
      '| 判据 | 读数 |',
      '|---|---|',
      `| R1 装配口径 | \`buildAllRoutes\`（路由表 ${String(routes.length)} 条） |`,
      `| R2 计划覆盖 | 计划外 ${String(planDiff(routeKeys).notPlanned.length)} 条；表里缺 ${String(planDiff(routeKeys).notInTable.length)} 条 |`,
      `| R3 必备四条 | ${missingRequired(routeKeys).length === 0 ? '四条全在表' : `缺 ${missingRequired(routeKeys).join('／')}`} |`,
      `| R4 零 500 | 通过 ${String(passed)}/${String(routes.length)} |`,
      '',
      '## 逐条读数',
      '',
      '| # | 路由 | 状态码 | 判定 | 耗时 ms |',
      '|---|---|---|---|---|',
      ...rows.map((row, index) => `| ${String(index + 1)} | \`${row.key}\` | ${String(row.status)} | ${row.ok ? '绿' : `**红**（${row.why}）`} | ${String(row.ms)} |`),
      '',
      '## 失败明细（原文）',
      '',
      failures.length === 0 ? '无。' : failures.map((line) => `- ${line}`).join('\n'),
      '',
      '## 负控制（同一份判据，证明能红）',
      '',
      ...neg.map((item) => `- **${item.name}** ⇒ ${item.red ? '红（符合预期）' : '**没红（判据失效，本脚本不可信）**'}｜${item.reading}`),
      '',
      `- 汇总：\`${neg.every((item) => item.red) ? 'ROUTES NEG CONTROL PASS' : 'ROUTES NEG CONTROL FAIL'}\``,
      '',
    ];
    mkdirSync(join(ROOT, 'app', 'reports'), { recursive: true });
    writeFileSync(REPORT_PATH, lines.join('\n'), 'utf8');
    console.log(`[5] 报告：${REPORT_PATH}（sha256 ${sha256(REPORT_PATH)}，${String(readFileSync(REPORT_PATH).length)} B）`);
    if (!neg.every((item) => item.red)) {
      process.stderr.write('[check-routes] 负控制没红 ⇒ 判据失效，按红处理\n');
      process.exit(1);
    }
  }

  console.log(verdictLine);
  if (failures.length > 0) process.exit(1);
}

main().catch((error) => {
  const text = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error);
  process.stderr.write(`[check-routes] FAIL｜抛错原文：\n${text}\n`);
  process.exit(1);
});
