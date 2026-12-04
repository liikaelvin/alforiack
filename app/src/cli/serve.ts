#!/usr/bin/env node
/**
 * cli/serve.ts —— **产品的 HTTP 服务入口**（run R24：把既有链对外提供成 OpenAI 兼容端点）
 *
 * ## 它是什么
 * 起一个**产品服务进程**：同一份 `buildAllRoutes` 装配（`/turn`、初始化四步、只读呈现…全在），
 * **外加**两条 OpenAI 兼容路由（`GET /v1/models`、`POST /v1/chat/completions`），
 * 于是 DSH（或任何 OpenAI 客户端）能把「本产品」当**一个模型**用。
 *
 * ## 与既有入口的分工（不抢它们的活）
 * - `cli/ui-shell.ts`：初始化四步 smoke（固定钟 `NOW`、自测断面）。**不动**。
 * - 本件：**真实墙钟**、**真实 `app/runtime/**`**、**真模型口**（`createProductModel`：端点／模型名从 DSH 配置读）。
 *   即「产品真实路径」的常驻形态。
 *
 * ## 每一格值从哪来（不发明）
 * | 格 | 来源 |
 * |---|---|
 * | 时钟 | **真实墙钟**（`Date.now()`；每次读都现取，不缓存） |
 * | 模型 | `cli/product-model.ts`（env → DSH profile 的 `local-dsh` → 抛） |
 * | 状态文件 | `app/data/prompt-demo-state-a.json`（产品既有状态件；缺 ⇒ 起服务前就抛） |
 * | 断面 | `app/runtime/snapshot.json`（`core/snapshot.ts:SNAPSHOT_FILE`；缺 ⇒ `/turn` 自己报缺） |
 * | 会话档案 | 断面里**已经落盘的** `character.archive`（初始化产出；缺 ⇒ 抛，不拿样例档案顶） |
 * | 端口／token | 宿主给：env `PRODUCT_PORT`（缺省 8099）／`PRODUCT_TOKEN`（缺省 `product-local-token`） |
 * | 每轮预算 | 宿主给：env `PRODUCT_TURN_BUDGET_SECONDS`（缺省 600；与 `cli/ui-shell.ts:HOST_TURN_BUDGET_SECONDS` 同值，**团队构造**） |
 * | 对外模型 id | `PRODUCT_MODEL_ID`（缺省 `character-engine-default`） |
 *
 * ## 用法
 * ```
 * node app/dist/cli/serve.js            # 起服务（前台；Ctrl+C 退）
 * curl -H 'Authorization: Bearer product-local-token' http://127.0.0.1:8099/v1/models
 * ```
 * ⚠️ 两条 `/v1/*` 与其它路由一样**要 Bearer**（`adapters/local-service.ts` 的既有鉴权，未新增免鉴权面）。
 *
 * ## 不做什么（如实登记）
 * - **不初始化**：不替你 `/init/archive|compile|confirm`；断面／状态件是产品既有的，本件只读不造。
 * - **不改任何说话逻辑**：`/v1/chat/completions` 走的就是 `POST /turn` 的 `turnHandler`。
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { argv, env, exit, stderr, stdout } from 'node:process';
import process from 'node:process';

import { startLocalService } from '../adapters/local-service.js';
import type { ServiceRoute } from '../adapters/local-service.js';
import { readSnapshotRaw, SNAPSHOT_FILE } from '../core/snapshot.js';
import type { InitSession } from '../adapters/ui-api.js';
import { buildAllRoutes } from '../adapters/ui-api-all.js';
// 〔R78〕`/turn` 的抓取超时值＝H74 已登记的那个常量（团队暂定·待所有者裁定；本件不另造数）。
import { PRODUCT_HTTP_TIMEOUT_MS } from '../adapters/ui-api-wx.js';
import { createProductModel } from './product-model.js';
import { preferencesForPage, readPreferences, writePreferences } from '../adapters/product-preferences.js';
import { createWeatherRealityReadout } from '../adapters/ui-api-wx.js';
import { resolveSharedModelClient } from '../adapters/model/shared-client.js';
import { productSalienceWithKeyframes } from '../adapters/salience-product.js';
import { writeDshModelReading } from '../adapters/model/dsh-config.js';
// 〔R48〕**开发者模式观察窗**：`PRODUCT_DEV=1` 才挂（默认未设 ⇒ 一条 `/dev` 路由都没有 ⇒ 一律 404）。
// 观察窗是独立件（`adapters/dev-window.ts` ＋ `team/ui/dev.html`）；本件是**唯一**的装配点，
// 而且**只在开关打开时动态 `import`** 它 ⇒ 关着时那几个文件根本不进内存、连编译都不需要
// （这里只 import 中性件 `adapters/turn-time-stamp.ts` 里的**类型**，运行时被擦掉）。
import type { TestClock } from '../adapters/turn-time-stamp.js';
import { MAIN_CACHE_ROOT, PRODUCT_TURNS_DIR } from '../adapters/ui-api-wired.js';
import { buildSelfConfig } from './ui-shell-self.js';
import { createPluginHost } from '../core/plugin/index.js';
import type { ClockSource } from '../ports/clock.js';
import type { ExtractionRecord, ParameterSpec } from '../types/evidence.js';
// 〔B4〕**记忆章程的常驻 runtime**（`MEMORY_RUNTIME=charter` 才建；legacy 默认：一格不建、一行不改）。
//   本件是唯一**起停点**：起服务后 `start()`、SIGINT／SIGTERM 时 `stop()`；`ui-api.ts` 的入口只读常驻句柄，
//   在 charter 模式把每一轮翻成信号入队（不 await、不直接写盘）。
// 〔B5c．N-5〕停服有上限：`stopCharterRuntimeWithin` 到点就回读数，本件报一行并退出——按了 Ctrl+C 不会挂死。
import {
  DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS,
  createCharterRuntime,
  installCharterRuntime,
  memoryRuntimeGateOf,
  stopCharterRuntimeWithin,
} from '../adapters/charter-runtime.js';
import type { CharterRuntime } from '../adapters/charter-runtime.js';

/**
 * `node:process` 的最小声明（`adapters/node-builtins.d.ts`）只声明了本仓已经用过的那几个形状，**没有 `on`**。
 * 按同仓写法**就地补一条**（`core/charter/atomic.ts` 补 `node:fs` 亦如此），不去改公共 d.ts：
 * 这里要的只有「挂一个信号处理器」这一件事。
 */
declare module 'node:process' {
  export function on(event: 'SIGINT' | 'SIGTERM', listener: () => void): void;
}

const USAGE = '用法: serve [--port N]（其余配置走 env：PRODUCT_PORT／PRODUCT_TOKEN／PRODUCT_TURN_BUDGET_SECONDS／PRODUCT_MODEL_ID／PRODUCT_WX_TIMEOUT_MS）';

/** **产品既有的**状态文件（`/turn` 的 `readStateFile` 读它；缺 ⇒ 起服务前抛，不新建）。 */
const PRODUCT_STATE_FILE = 'app/data/prompt-demo-state-a.json';
/** 宿主给的缺省值（都可被 env 覆盖；本件不把它们当"产品数值"）。 */
const DEFAULT_PORT = 8099;
const DEFAULT_TOKEN = 'product-local-token';
const DEFAULT_BUDGET_SECONDS = 600;
const DEFAULT_MODEL_ID = 'character-engine-default';

const seconds = (): number => Math.floor(Date.now() / 1000);

/**
 * **真实墙钟**（每次现取）——产品侧时刻的**唯一**来源（`ports/clock.ts` 的端口）。
 * 〔R48〕开发者模式不另立时钟：`PRODUCT_DEV=1` 时它被 `createTestClock(seconds)` 包一层
 * （`now = 真实 + 偏移`），产品 core 仍然只收到一个 `now`（没有 `if (isDev)`）。
 */
const realClock: ClockSource = { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) };

/** 开发者模式开关（**只有 `1` 算开**；未设／空／其它值一律关）。 */
const devEnabled = (): boolean => envText('PRODUCT_DEV') === '1';

/** 观察窗要读的库文件（只报条目数，不搬内容）；缺文件 ⇒ 该格 `exists:false`。 */
const DEV_LIBRARY_FILES = [
  { name: 'memory（心云记忆库）', path: 'app/runtime/memory.json' },
  { name: 'memory-library（记忆库条目）', path: 'app/runtime/memory-library.json' },
  { name: 'cognition（认知层）', path: 'app/runtime/cognition.json' },
  { name: 'topic-store（题库）', path: 'app/runtime/topic-store.json' },
] as const;

const envText = (name: string): string | null => {
  const value = env[name];
  return value === undefined || value.trim() === '' ? null : value.trim();
};
const envNumber = (name: string, fallback: number): number => {
  const text = envText(name);
  if (text === null) return fallback;
  const value = Number(text);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} 必须是正数（收到 ${text}）`);
  return value;
};

/** 读一份 JSON 数据件（缺 ⇒ 抛并点名；不返回空对象顶）。 */
function readJsonFile<T>(path: string): T {
  if (!existsSync(path)) throw new Error(`缺数据件：${path}（本件不造文件、不返回空对象顶）`);
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, '')) as T;
}

/**
 * **会话档案＝断面上已经落盘的那一份**（`character.archive`）。
 * 为什么不读 `app/data/archive.sample.json`：那是样例档案（自述"非真实角色"），拿它顶会把她的身份换掉。
 *
 * 〔B-01〕**无断面不再抛**：返回 `null` 表示「还没建档」。全新目录（`app/runtime/` 空）起服务是**合法**状态，
 * 不是启动错误——否则「建档要 POST /init/*，而 /init/* 要先有服务」就成了死循环（实测 exit 4）。
 * 本函数**不造断面、不造档案**：缺就是缺，如实返回 `null`。
 */
function archiveFromSnapshot(): InitSession['archive'] | null {
  const raw = readSnapshotRaw(SNAPSHOT_FILE);
  if (raw === null) return null;
  const character = raw['character'];
  const archive = typeof character === 'object' && character !== null ? (character as Record<string, unknown>)['archive'] : undefined;
  return archive === undefined || archive === null ? null : (archive as InitSession['archive']);
}

/**
 * 〔B-01〕**还没建档**时 `/turn` 的答复（HTTP 200 ＋ 结构化 `code`；**不是 500、不是空回复**）。
 * 为什么不是 409：服务层对非 `raw` 路由只有「成功 200 信封／异常 500」两支（`local-service.ts:263`），
 * 要让业务拒绝落在 200 上就得让路由自持信封；本件选**不改服务层**，把它做成**结构化结果**
 * （`code:'not-initialized'`）——「业务拒绝不是服务端故障」与服务层既有口径一致。
 * 消息里写清「先建档」并指到建档页；**不给 `response` 字段**（不假装她回了一句空话）。
 */
function notInitializedPayload(): Record<string, unknown> {
  return {
    note: `**还没建档**：断面不在（${SNAPSHOT_FILE}）⇒ 这一轮不跑。本件不造断面、不替你编一句回复。`,
    code: 'not-initialized',
    reason: '还没建档：先在建档页走完四步（POST /init/archive → /init/profile → /init/compile → /init/confirm），完成后再 POST /turn；建档进度可 GET /init/state 查',
    buildPage: 'product/ui/index.html（窗口由启动器打开；或 GET /mobile 手机建档页）',
    snapshot: SNAPSHOT_FILE,
    snapshotState: 'missing',
    turnRefused: true,
  };
}

/**
 * 〔B-01〕**断面每轮现读**（不在启动时缓存成 null 再也不看）：`/turn` 进处理前读一次盘上的 `character.archive`；
 * - 会话里还没有档案、盘上已有 ⇒ **就地刷新会话**（同一进程建档完成后立刻能 /turn，不用重启）；
 * - 盘上仍没有 ⇒ 回 {@link notInitializedPayload}（非 500）。
 * 为什么要刷新会话：`runTurnRound` 用的是 `config.session.archive`（`/turn` 的既有入参）；
 * 只判盘不刷新会话的话，「换进程写进来的断面」要到重启才认。
 */
function guardTurnRoute(route: ServiceRoute, session: InitSession): ServiceRoute {
  return {
    ...route,
    handler: (request) => {
      if (session.archive === null) {
        const archive = archiveFromSnapshot();
        if (archive !== null) session.archive = archive;
      }
      if (session.archive === null) return notInitializedPayload();
      return route.handler(request);
    },
  };
}

/**
 * 〔B-01〕`/v1/chat/completions` 的同一道闸（它内部就是 `turnHandler`，未建档时会 500「尚未写档案」）。
 * `raw:true` 路由 ⇒ 自己发 OpenAI 形状的 `{error:{code,message}}`（仍是 200：服务层 `raw` 支只发正文）；
 * 同样**不假装她回了一句空话**。
 */
function guardOpenAiChatRoute(route: ServiceRoute, session: InitSession): ServiceRoute {
  return {
    ...route,
    handler: async (request) => {
      if (session.archive === null) {
        const archive = archiveFromSnapshot();
        if (archive !== null) session.archive = archive;
      }
      if (session.archive === null) {
        const payload = notInitializedPayload();
        return JSON.stringify({
          error: { code: payload['code'], message: payload['reason'], type: 'product-not-initialized' },
          product: { note: payload['note'], buildPage: payload['buildPage'], snapshot: payload['snapshot'] },
        });
      }
      return route.handler(request);
    },
  };
}

if (argv.includes('--help')) {
  stdout.write(`${USAGE}\n`);
  exit(0);
}

try {
  const portIndex = argv.indexOf('--port');
  const port = portIndex === -1 ? envNumber('PRODUCT_PORT', DEFAULT_PORT) : Number(argv[portIndex + 1]);
  if (!Number.isFinite(port) || port < 0) throw new Error(`--port 不合法：${String(argv[portIndex + 1])}`);
  const token = envText('PRODUCT_TOKEN') ?? DEFAULT_TOKEN;
  const budgetSeconds = envNumber('PRODUCT_TURN_BUDGET_SECONDS', DEFAULT_BUDGET_SECONDS);
  const modelId = envText('PRODUCT_MODEL_ID') ?? DEFAULT_MODEL_ID;

  if (!existsSync(PRODUCT_STATE_FILE)) {
    throw new Error(`状态文件不在：${PRODUCT_STATE_FILE}（/turn 的 readStateFile 读它；本件不新建状态文件）`);
  }
  // 〔B-01〕**断面可有可无**：无断面 ⇒ `archive: null`（「还没建档」），服务照起；有断面 ⇒ 与改前逐字相同。
  const session: InitSession = { archive: archiveFromSnapshot(), compileFingerprint: null, confirmedAtEpochSeconds: null };
  const extraction = readJsonFile<ExtractionRecord>('app/data/extraction.sample-recorded.json');
  const registry = readJsonFile<{ parameters: readonly ParameterSpec[] }>('app/data/parameters.json').parameters;
  const stage5 = readJsonFile<Parameters<typeof buildSelfConfig>[0]>('app/data/stage5-run-a.json');

  // 〔R48〕**测试时钟的注入点就在这一行**：`PRODUCT_DEV=1` ⇒ 换成"真实 + 偏移"的钟；否则仍是 `realClock`。
  //   产品装配（`buildAllRoutes`）与 main 收到的都是同一个 `ClockSource` ⇒ 一轮里只有这一个 `now`。
  //   观察窗件**用动态 import 才载入**：`PRODUCT_DEV` 未设 ⇒ 那几个文件连 `import` 都不发生（代码面隔离）。
  const devWindow = devEnabled() ? await import('../adapters/dev-window.js') : null;
  const testClock: TestClock | null = devWindow === null ? null : devWindow.createTestClock(seconds);
  const clock: ClockSource = testClock === null ? realClock : testClock.clock;

  const host = createPluginHost({ nowEpochSeconds: () => clock.now().epochSeconds });
  const config = {
    host,
    statePath: PRODUCT_STATE_FILE,
    irreversibleNotice: {
      text: '确认后不可改：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口',
      frozenFile: 'team/spec-ui.md',
      frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
    },
    extraction,
    registry,
    independentSetCount: 32,
    session,
    // 真模型口：端点／模型名在第一次 `complete()` 时从 DSH 配置取（读不到 ⇒ 抛，不回退 8089）。
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock,
  };

  /**
   * 〔B4〕**记忆章程的常驻 runtime：只在 `MEMORY_RUNTIME=v2|charter` 建，legacy 默认不建**。
   * - `memoryRuntimeGateOf()` 先过**二选一硬闸**（与 `MEMORY_RUNTIME_LEGACY=1` 同时开 ⇒ 抛，外层 catch 退出 4）；
   * - 建好就 `installCharterRuntime`（`ui-api.ts` 的入口据此只翻译信号入队）并 `start()`（起泵 ＋ 扫台账续跑）；
   * - legacy：`memoryRuntime === null` ⇒ 下面一个字都不执行，stdout 与改前逐字相同。
   */
  const memoryRuntimeGate = memoryRuntimeGateOf();
  const memoryRuntime: CharterRuntime | null = memoryRuntimeGate.mode === 'charter'
    ? createCharterRuntime({ llm: config.llm, log: (line) => { stdout.write(`${line}\n`); }, maintenanceIntervalMs: 60_000 })
    : null;
  if (memoryRuntime !== null) {
    installCharterRuntime(memoryRuntime);
    const startedRuntime = await memoryRuntime.start();
    stdout.write('[serve] 记忆章程 runtime 起来了：'
      + `台账 ${startedRuntime.runsDir}｜能力 ${String(startedRuntime.capabilities.length)} 个`
      + `｜章程 ${String(startedRuntime.charters.length)} 本`
      + `｜台账里捞回 ${String(startedRuntime.resumed.length)} 件`
      + `${startedRuntime.resumeSkipped.length === 0 ? '' : `｜跳过 ${startedRuntime.resumeSkipped.join('、')}`}\n`);
  }

  writeDshModelReading((line) => { stdout.write(`${line}\n`); });

  const routes = buildAllRoutes({
    ...config,
    ...buildSelfConfig(stage5, seconds()),
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
    weatherRealityEnabled: true,
    weatherSync: true,
    /**
     * 〔memory-v2·②〕**开启检索**（所有者 2026-12-01 裁定逐字：「检索本就是设计的一部分。
     * 况且多一次调用省掉的是上下文越来越长的成本和保证模型专注力，设计本身就要这个。」）
     *
     * 打开后：`/turn` 走两段式——她先决定要不要查（第一段），需要查就把原句／回执接进同一条流（第二段）。
     * 代价＝多数轮次多一次模型调用；读数在 `readings.retrievalLoop.modelCalls`。
     * 记忆切片＝`memory.json`（**已兼容 `event` 形**：真库 128 条全部进切片），
     * 按块回忆＝`blockRecall`（块键 ⇒ 那一段的原句）。
     * 这里给**空对象**＝用 `ui-api.ts` 的缺省（`memoryFile`＝产品记忆库、`decision:'model'`），不另造配置。
     */
    retrievalLoop: {},
    // 〔R78〕**`/turn` 开头的抓取**（写入侧 refresh-if-stale）：本入口显式给唯一一项配置——**在途超时**。
    //   - 数值来源＝`adapters/ui-api-wx.ts:PRODUCT_HTTP_TIMEOUT_MS`（H74 已登记为「团队暂定·待所有者裁定」），
    //     **此处不发明新数**；宿主可经 `PRODUCT_WX_TIMEOUT_MS` 覆盖（不必改码）。
    //   - 不给这一格 ⇔ `/turn` 不抓（`readings.wxRefresh.skipped` 点名）；函数层**不设默认值**（缺即抛并点名）。
    wxRefresh: { timeoutMs: envNumber('PRODUCT_WX_TIMEOUT_MS', PRODUCT_HTTP_TIMEOUT_MS) },
    // 〔R24〕OpenAI 兼容端点：模型 id 与每轮预算都由宿主给（产品侧不发明）。
    openAi: { modelId, deadlineSeconds: budgetSeconds },
  });
  // 〔R48〕开发者模式：**只追加只读 `/dev` 路由**（不进 `buildAllRoutes`；产品组合一字未改）。
  const routed = devWindow === null || testClock === null ? routes : [
    ...routes,
    ...devWindow.buildDevRoutes({ turnsDir: PRODUCT_TURNS_DIR, snapshotFile: SNAPSHOT_FILE, libraryFiles: DEV_LIBRARY_FILES, clock: testClock }),
  ];
  // 〔B-01〕**未建档时的两道路闸**（只包 handler，路由条数与路径一字不改）：
  //   - `POST /turn` ⇒ 200 ＋ `code:'not-initialized'`（不 500、不空回复、不造断面）；
  //   - `POST /v1/chat/completions` ⇒ OpenAI 形状的 `{error:{code,message}}`（内部就是同一个 `turnHandler`）。
  //   两处每轮**现读断面**：建档完成后同一进程直接放行（不缓存成 null）。
  /** 〔一个软件〕现实同步读数口（与 `/app/open`／`/tick` 同一实现；进程里建一次，按 TTL 自己决定抓不抓）。 */
  const weatherReality = createWeatherRealityReadout({
    clock: config.clock,
    cacheRoot: MAIN_CACHE_ROOT,
    statePath: PRODUCT_STATE_FILE,
    weatherSync: true,
    timeoutMs: envNumber('PRODUCT_WX_TIMEOUT_MS', PRODUCT_HTTP_TIMEOUT_MS),
  });
  const allRoutes = [
    ...routed.map((route) => {
      if (route.method === 'POST' && route.path === '/turn') return guardTurnRoute(route, session);
      if (route.method === 'POST' && route.path === '/v1/chat/completions') return guardOpenAiChatRoute(route, session);
      return route;
    }),
    /**
     * 〔一个软件·持久化〕页面自己的那几样（声明同意／蒙版已看／模型配置）——落 `state/preferences.json`，
     * 不再只活在浏览器 localStorage 里。key 只进不出（`preferencesForPage` 不回吐原文）。
     */
    { method: 'GET' as const, path: '/ui/prefs', handler: () => preferencesForPage() },
    {
      method: 'POST' as const,
      path: '/ui/prefs',
      handler: (request: { readonly body: unknown }) => {
        writePreferences(request.body);
        return preferencesForPage();
      },
    },
    /**
     * 〔一个软件·现实同步〕建档页「与现实同步」要的那一次读数。
     *
     * **直接用已经落地的读数口** `adapters/ui-api-wx.ts:createWeatherRealityReadout`
     * （与 `/app/open`、`/tick` 是同一个）：TTL 判定 → 定位 → 天气 → 断网降级；
     * **定位失败沿用上一条记录里的城市**（`wx-reality.json`），不丢城市、也不编一个。
     * 读数里的 `source`（`现实`／`推算`）与 `reason` 原样交给页面。
     */
    {
      method: 'GET' as const,
      path: '/ui/world-now',
      handler: async () => {
        const readout = await weatherReality();
        return {
          city: readout.location === null ? '' : readout.location.city,
          region: readout.location === null ? '' : readout.location.regionName,
          timezone: readout.location === null ? '' : readout.location.timezone,
          weather: readout.weather,
          temperatureC: readout.temperatureC,
          source: readout.source,
          reason: readout.reason,
          stale: readout.stale,
          weatherUnavailable: readout.weather === null,
        };
      },
    },
    /**
     * 〔一个软件·模型〕**这台机器现在能不能用模型**（页面据此决定要不要拦一道配置）。
     * 先看页面存过的配置；没有就看 DSH 配置能不能解析（只读配置，不发请求）。
     */
    {
      method: 'GET' as const,
      path: '/ui/model-status',
      handler: () => {
        const prefs = readPreferences();
        if (prefs.model !== null) {
          return { available: true, source: 'prefs', model: prefs.model.model, baseUrl: prefs.model.baseUrl };
        }
        try {
          const { config } = resolveSharedModelClient();
          return { available: true, source: 'dsh', model: config.model, endpoint: config.endpoint };
        } catch (error) {
          return { available: false, source: 'none', reason: error instanceof Error ? error.message : String(error) };
        }
      },
    },
    /** 〔一个软件·模型配置〕用**已保存的 key**去问供应商要模型列表（真请求）；没配 key ⇒ `unconfigured`。 */
    {
      method: 'GET' as const,
      path: '/ui/models',
      handler: async () => {
        const prefs = readPreferences();
        if (prefs.model === null) return { source: 'unconfigured', list: [] as string[] };
        const base = prefs.model.baseUrl.replace(/\/+$/u, '');
        const response = await fetch(`${base}/models`, {
          headers: { authorization: `Bearer ${prefs.model.apiKey}` },
          signal: AbortSignal.timeout(20000),
        });
        const text = await response.text();
        if (response.status < 200 || response.status >= 300) throw new Error(`模型列表请求失败：HTTP ${String(response.status)} ${text.slice(0, 200)}`);
        let parsed: unknown = null;
        try { parsed = JSON.parse(text) as unknown; } catch { throw new Error('模型列表不是 JSON'); }
        const data = typeof parsed === 'object' && parsed !== null ? (parsed as { data?: unknown }).data : undefined;
        const list = Array.isArray(data)
          ? data.map((item) => (typeof item === 'object' && item !== null ? (item as { id?: unknown }).id : undefined)).filter((id): id is string => typeof id === 'string' && id !== '')
          : [];
        return { source: 'provider', list };
      },
    },
  ];
  /**
   * 〔一个软件·所有者 2026-12-04〕**页面由后端自己发**：同一进程、同一端口、同一 token。
   *
   * 不再有第二个静态服务器（原先 `launch.mjs` 另起 8100 发页面），前端也不再靠
   * `?api=http://127.0.0.1:<别的端口>&token=…` 猜后端在哪 —— 页面与接口同源。
   * 页面根目录：`PRODUCT_UI_DIR`（缺省 `<cwd>/ui`，即成品目录里的 `product/ui`）。
   */
  const uiRoot = resolve(env.PRODUCT_UI_DIR ?? 'ui');
  const service = await startLocalService({
    host: '127.0.0.1',
    port,
    sessionToken: token,
    pairingCode: 'pair-product',
    routes: allRoutes,
    staticUi: {
      root: uiRoot,
      entry: 'index.html',
      // 页面本身不带 token；同源调接口要 Bearer ⇒ 起服务这一层的令牌写进 HTML（只在本机页面里）
      // `control`：档案的建／切／删要动运行目录，由启动器（launch.mjs）持有；页面拿到它的地址直接用
      inject: () => `<script>window.__XINYUN__=${JSON.stringify({ token, base: '', ui: 'index.html', control: env.XINYUN_CONTROL ?? '' })};</script>`,
    },
  });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? port)}`;

  /**
   * 〔B4〕**停服**：charter 模式才挂信号处理器（legacy 不动 Ctrl+C 的默认行为 ⇒ 与改前逐字相同）。
   * 停法：停收新活 ⇒ 等在飞那一拍收尾（`stop()`）⇒ 报读数 ⇒ 退出。
   * 队里没跑完的留在台账／队列里：下一次 `/app/open`（新的 `serve`）按台账 `params.job` 续跑。
   *
   * 〔B5c．N-5〕**超时兜底**：`stop()` 要等在飞那一拍；模型端口卡住时它会永远等下去（Ctrl+C 也退不掉）。
   * 这里改用 `stopCharterRuntimeWithin(runtime, timeoutMs)`：到点还没收尾就报一行「兜底退出」然后退出。
   * 在飞／队里的活都已在台账里（`charter-runtime.ts` 的「入队即写台账」）⇒ 下次起服务接着跑，不丢。
   * 等待上限走宿主 env `PRODUCT_SHUTDOWN_TIMEOUT_MS`（缺省＝`DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS`）。
   */
  if (memoryRuntime !== null) {
    const runtime = memoryRuntime;
    const shutdownTimeoutMs = envNumber('PRODUCT_SHUTDOWN_TIMEOUT_MS', DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS);
    let stopping = false;
    const shutdown = (signal: string): void => {
      if (stopping) return;
      stopping = true;
      stdout.write(`[serve] 收到 ${signal}：停记忆章程 runtime（停收新活，等在飞那一拍收尾；最多等 ${String(shutdownTimeoutMs)}ms）…\n`);
      void stopCharterRuntimeWithin(runtime, shutdownTimeoutMs).then((reading) => {
        if (reading.timedOut) {
          // 兜底退出：不在飞的那几件与队里剩下的都在台账里，下次起服务按台账续跑（不挂死进程）。
          stderr.write(`[serve] 停记忆章程 runtime 超过 ${String(shutdownTimeoutMs)}ms 还没收尾 ⇒ 兜底退出`
            + `（在飞 ${reading.status.inFlight ?? '（无）'}；队里还剩 ${String(reading.status.queued)} 件；`
            + '台账已落盘，下次起服务续跑）\n');
          exit(0);
        }
        const stopped = reading.status;
        stdout.write('[serve] 记忆章程 runtime 已停：'
          + `跑完 ${String(stopped.completed)} 件｜失败 ${String(stopped.failed)} 件｜队里还剩 ${String(stopped.queued)} 件`
          + '（剩下的在台账里，下次起服务按台账续跑）\n');
        exit(0);
      }).catch((error: unknown) => {
        stderr.write(`[serve] 停记忆章程 runtime 出错：${error instanceof Error ? error.message : String(error)}\n`);
        exit(5);
      });
    };
    process.on('SIGINT', () => { shutdown('SIGINT'); });
    process.on('SIGTERM', () => { shutdown('SIGTERM'); });
  }

  // 〔B-01〕**启动日志写清当前状态**：断面有 ⇒ 与改前一样干活；无 ⇒ 明说「可建档」（服务已起、不是错误）。
  stdout.write(session.archive === null
    ? `[serve] 断面：无（可建档）——${SNAPSHOT_FILE} 不在；/init/* 可用，/turn 会回「还没建档」（HTTP 200 ＋ code=not-initialized）\n`
    : `[serve] 断面：有（${SNAPSHOT_FILE}）\n`);
  // 〔预热〕档位表（含关键帧库）建一次要扫 3 万词 × 语料 ⇒ 放到启动时，不占第一轮对话的等待。
  try {
    const startedAt = Date.now();
    const reading = productSalienceWithKeyframes();
    stdout.write(`[serve] 档位表预热：登记 ${String(reading.tableRecords)} 条｜关键帧库 ${String(reading.keyframeEntries ?? 0)} 条｜${String(Date.now() - startedAt)}ms\n`);
  } catch (error) {
    stdout.write(`[serve] 档位表预热失败（不影响启动，第一轮会重试）：${error instanceof Error ? error.message : String(error)}\n`);
  }
  stdout.write(`[serve] 起来了：${base}（路由 ${String(routes.length)} 条；时钟＝真实墙钟；模型＝DSH 配置）\n`);
  /**
   * 〔memory-v2 覆盖版·T5〕**记忆 V2 的落点读数**（只读；启动时打一次，真机核验按这几行对账）。
   *
   * 为什么要这一行：V2 把「不可改的区块」和「可变数据」拆到了**五份文件**（块链／索引／信念／期待链／链接账）。
   * 只看得见 `/turn` 的回复，没人能一眼判断「块落了没／挂桩进索引了没／信念与期待有没有在长」。
   * 这一行把五个落点的**存量**打出来（读不动就如实报原因，不让启动失败：记忆坏了不该连服务都起不来）。
   */
  const memoryV2Files: readonly { readonly name: string; readonly path: string; readonly count: (raw: Record<string, unknown>) => number }[] = [
    { name: '块链', path: 'app/runtime/topic-store.json', count: (raw) => (Array.isArray(raw['blocks']) ? raw['blocks'].length : 0) },
    { name: '索引', path: 'app/runtime/memory-index.json', count: (raw) => (Array.isArray(raw['entries']) ? raw['entries'].length : 0) },
    { name: '信念', path: 'app/runtime/beliefs.json', count: (raw) => (Array.isArray(raw['beliefs']) ? raw['beliefs'].length : 0) },
    { name: '期待链', path: 'app/runtime/expectation-chains.json', count: (raw) => (Array.isArray(raw['chains']) ? raw['chains'].length : 0) },
    { name: '再记忆链接账', path: 'app/runtime/recall-links.json', count: (raw) => (Array.isArray(raw['links']) ? raw['links'].length : 0) },
  ];
  const memoryV2Readings = memoryV2Files.map((file) => {
    if (!existsSync(file.path)) return `${file.name}=（没有文件）`;
    try {
      const raw = JSON.parse(readFileSync(file.path, 'utf8')) as unknown;
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return `${file.name}=（形状不对：顶层不是对象）`;
      return `${file.name}=${String(file.count(raw as Record<string, unknown>))}`;
    } catch (error) {
      return `${file.name}=（读不动：${error instanceof Error ? error.message : String(error)}）`;
    }
  });
  stdout.write(`[serve] 记忆 V2 落点：${memoryV2Readings.join('｜')}（块链/索引/信念/期待链/链接账；只读存量，不修不建）\n`);
  // 〔R48〕开发者模式开着才报这一行（关着时 stdout 与改前逐字相同）。
  if (testClock !== null) {
    stdout.write(`[serve] **开发者模式已开**（PRODUCT_DEV=1）：只读观察窗 /dev/turns ｜ /dev/turn/<n> ｜ /dev/state；测试时钟 /dev/clock；页面 team/ui/dev.html?api=${base}&token=<token>\n`);
  }
  stdout.write(`[serve] OpenAI 兼容：GET ${base}/v1/models ｜ POST ${base}/v1/chat/completions（都要 Authorization: Bearer <token>）\n`);
  stdout.write(`[serve] 模型 id＝${modelId}；每轮预算＝${String(budgetSeconds)}s（宿主给）；token 已由 PRODUCT_TOKEN 提供（缺省值见文件头）\n`);
  stdout.write('[serve] DSH provider 的 baseURL 写上面那个 base 的 `/v1`，headers 里带同一个 Bearer token。Ctrl+C 退。\n');
} catch (error) {
  stderr.write(`[serve] 起不来：${error instanceof Error ? error.message : String(error)}\n`);
  exit(4);
}
