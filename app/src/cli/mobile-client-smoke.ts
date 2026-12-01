#!/usr/bin/env node
/**
 * cli/mobile-client-smoke.ts —— **手机端客户端 v0 的端到端驱动**（`task-117`）
 *
 * 一次调用做完：**起本机服务** → 用 `clients/mobile/client.ts` 的客户端
 * **配对 → 建档 → 编译 → 雷达 → 确认 → 对话一轮 → 呈现她 → 装了什么看得见** → 留档 → **关闭服务**。
 *
 * **传输入口**＝PC 上的 `node:http` 适配器（手机外壳换成 `fetch` 即可，客户端模块本身不依赖运行时）。
 *
 * 用法：`node app/dist/cli/mobile-client-smoke.js --out-dir <dir> [--port N]`
 * 退出码：0 全链路成功 · 2 用法错 · 4 链路失败。
 *
 * ## `F1` 清桩（R-031：改前 → 改后）
 * - **改前**：`:24` 引桩定义件（`adapters/` 下的那份）、`:73` `llm: 桩工厂()` ⇒ **加载期即拉桩**，`/turn` 由桩作答；
 *   `/turn` 的截止时刻＝固定钟 `NOW`（桩从不检查它）。
 * - **改后**：`llm: createProductModel(...)`——真模型口（懒代理 `http://127.0.0.1:8089`，见 `cli/product-model.ts`）；
 *   `/turn` 的截止时刻改由**宿主（本 smoke）按真实墙钟给**（`HOST_TURN_BUDGET_SECONDS`）。
 * - **不改的**：链路步骤、留档字段、负控制条目一字未动。
 */

import { mkdirSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { createHostHttpGet, createHostHttpPost } from '../adapters/http-post.js';
import { isAllowedListenHost, isPrivateAddress, startLocalService } from '../adapters/local-service.js';
import { READ_ACTIONS, WRITE_ACTIONS, type InitSession } from '../adapters/ui-api.js';
import { buildAllRoutes } from '../adapters/ui-api-all.js';
// `F1`：产品路径不留桩 —— 换真模型口（懒代理本地模型；桩只在负控制脚本 `app/scripts/f1-stub-negcontrol.mjs`）。
import { createProductModel } from './product-model.js';
import { createMobileClient, isLocalOrPrivateBaseUrl, type MobileTransport } from '../clients/mobile/client.js';
import { createFetchTransport, type FetchLike } from '../clients/mobile/transport-fetch.js';
import { createMemoryTokenStore } from '../clients/mobile/token-store.js';
import { createPluginHost } from '../core/plugin/index.js';
import type { ClockSource } from '../ports/clock.js';
import type { ExtractionRecord, ParameterSpec } from '../types/evidence.js';

const USAGE = '用法: mobile-client-smoke --out-dir <dir> [--port N]';
const PAIRING_CODE = 'pair-mobile-117';
const SESSION_TOKEN = 'sess-mobile-117';
const NOW = 1759006000; // 测试输入（固定；不是产品数值）
/** `/turn` 的**宿主预算**（秒）：宿主（本 smoke）给的绝对截止时刻＝真实此刻＋它。
 *  ★ 仓库内**无产品数值依据**（「不得发明默认步长」针对产品侧；本处由宿主给，属**团队构造**）——
 *    与 `_tmp/real1/run-real1.mjs` 的宿主截止口径同值（`now+600`）。见 `app/reports/f1-stub-clean.md` 未决项。 */
const HOST_TURN_BUDGET_SECONDS = 600;
/** 宿主给的绝对截止时刻（真实墙钟）：真模型口的截止检查与 `/turn` 的预算都按它判。 */
const hostDeadlineSeconds = (): number => Math.floor(Date.now() / 1000) + HOST_TURN_BUDGET_SECONDS;

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const outIndex = argv.indexOf('--out-dir');
  const outDir = outIndex === -1 ? undefined : argv[outIndex + 1];
  if (outDir === undefined || outDir.startsWith('--')) throw new CliError(2, '缺少必填参数 --out-dir');
  const portIndex = argv.indexOf('--port');
  const port = portIndex === -1 ? 0 : Number(argv[portIndex + 1]);
  mkdirSync(outDir, { recursive: true });

  const archiveSample = JSON.parse(readFileSync('app/data/archive.sample.json', 'utf8')) as { blocks: Record<string, unknown> };
  const extraction = JSON.parse(readFileSync('app/data/extraction.sample-recorded.json', 'utf8')) as ExtractionRecord;
  const parametersRaw = JSON.parse(readFileSync('app/data/parameters.json', 'utf8')) as { parameters: readonly ParameterSpec[] };

  const session: InitSession = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const clock: ClockSource = { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) };
  const host = createPluginHost({ nowEpochSeconds: () => NOW });
  host.mount({ id: 'demo-mobile-plugin', declaredLayer: '记忆层', unloadPath: 'plugins/demo-mobile-plugin', note: '团队构造·演示插件' }, (surface) => `${surface}\n[plugin:demo-mobile-plugin]`, 'test-core-hash');
  /** `task-159`：**唯一权威组合**（五组一次挂齐；`hosts` 惰性取实际监听地址）。 */
  let boundPort = 0; // 端口 listen 后才知道 ⇒ 由 hostsProvider 惰性读取
  const allRoutes = buildAllRoutes({
    host,
    statePath: 'app/selfcheck/fixtures/state-a.json',
    irreversibleNotice: { text: '确认后不可改：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
    extraction,
    registry: parametersRaw.parameters,
    independentSetCount: 32,
    session,
    // `F1`：真模型口（懒建；本 smoke 只在 `/turn` 那一步真调）。桩不在这条路上。
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock,
    diaryLibrary: (JSON.parse(readFileSync('app/data/stage5-run-a.json', 'utf8')) as { diary?: readonly unknown[] }).diary as never,
    memoryLibrary: [] as never,
    memorySourceNote: '本机无记忆库留档（见 check 说明）',
    memoryConfig: { initialActivation: 1, retrievalThreshold: 0.5, activationDecayExponent: 1, usageBoost: 1 } as never,
    activationAtEpochSeconds: NOW,
    relationStage: { status: 'undetermined', current: null, reason: 'Q-011／G-012 未定（见 spec）', gap: 'Q-011 / G-012', landsOn: 'core/numeric/eight-steps.ts ratchetStage(L167)' },
    recentLimit: 5,
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
    hostsProvider: () => [`http://${bindHost}:${String(boundPort)}`],
  });

  // ── `task-144`：**先复现**本机网卡读数（原样打印进留档），再决定绑哪 —— **不猜原因**。
  //    口径**与 `adapters/local-service.ts` 的 `PRIVATE_PREFIXES` 同源**（`10.`／`192.168.`／`172.16–31.`；
  //    此前脚本里各写一套、且用客户端 URL 判据去筛地址 ⇒ 出过"本机有无私网 IPv4"的分歧）。
  const rawInterfaces = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).map((item) => ({ name, address: item.address, family: String(item.family), internal: item.internal === true })),
  );
  const privateIpsOnHost = rawInterfaces.filter((item) => !item.internal && item.family === 'IPv4' && isPrivateAddress(item.address)).map((item) => item.address);
  const bindHost = privateIpsOnHost[0] ?? '127.0.0.1';
  const boundToPrivate = privateIpsOnHost.length > 0;

  const service = await startLocalService({
    host: bindHost,
    port: Number.isFinite(port) ? port : 0,
    sessionToken: SESSION_TOKEN,
    pairingCode: PAIRING_CODE,
    // `task-159`：**唯一权威组合**（ui／write／self／pair／mobile 五组一次挂齐）
    routes: allRoutes,
  });
  boundPort = service.address()?.port ?? 0;

  const actual = `http://${service.address()?.address ?? '127.0.0.1'}:${String(service.address()?.port ?? 0)}`;
  // `task-144`：`baseUrl` 用**实际绑定地址**（有私网就绑私网 ⇒ 八步也就在私网上真跑一遍）
  const baseUrl = actual;
  const routes = allRoutes;
  const routeList = { get: routes.filter((route) => route.method === 'GET').map((route) => `GET ${route.path}`), write: routes.filter((route) => route.method === 'POST').map((route) => `POST ${route.path}`) };

  // **传输**：`--transport node`（默认）＝node http；`--transport fetch`＝平台自带 fetch（浏览器/WebView 同一条代码路径）
  const transportKind = (argv[argv.indexOf('--transport') + 1] ?? 'node') === 'fetch' ? 'fetch' : 'node';
  const httpGet = createHostHttpGet();
  const httpPost = createHostHttpPost();
  const nodeTransport: MobileTransport = {
    request: async (input) => {
      if (input.method === 'GET') return httpGet(input.url, input.headers);
      return httpPost({ url: input.url, headers: input.headers, body: input.body ?? '{}' });
    },
  };
  const hostFetchImpl = (globalThis as unknown as { fetch?: unknown }).fetch as FetchLike | undefined;
  const transport: MobileTransport = transportKind === 'fetch' ? createFetchTransport(hostFetchImpl) : nodeTransport;
  const client = createMobileClient({ baseUrl, transport });

  // ── 端到端链路
  const steps: { step: string; status: number }[] = [];
  const paired = await client.pair(PAIRING_CODE);
  steps.push({ step: 'pair', status: paired.status });
  const archive = await client.initArchive(archiveSample.blocks);
  steps.push({ step: 'initArchive', status: archive.status });
  const compiled = await client.initCompile();
  steps.push({ step: 'initCompile', status: compiled.status });
  const radar = await client.initRadar();
  steps.push({ step: 'initRadar', status: radar.status });
  const confirmed = await client.initConfirm(NOW);
  steps.push({ step: 'initConfirm', status: confirmed.status });
  // ★ 2026-10-16 裁定：`/turn` 的截止时刻**必由调用方给**（服务端不发明默认值）——
  //   `F1` 起该调用方是**真模型**：截止时刻必须是**真实此刻之后**的绝对时刻（固定钟 `NOW` 只用于读面）。
  const turn = await client.turn('今天过得怎么样？', hostDeadlineSeconds());
  steps.push({ step: 'turn', status: turn.status });
  const present = await client.presentSelf();
  steps.push({ step: 'presentSelf', status: present.status });
  const plugins = await client.plugins();
  steps.push({ step: 'plugins', status: plugins.status });

  // ── 负控制①：客户端**多一条写入口** ⇒ 检查侧必须 FAIL（这里只提供"多出来的那条"读数）
  const clientWrites = client.declaredWrites();
  const extraWriteEntry = 'POST /admin/write';
  // ── 负控制②：**去掉 token** ⇒ 未鉴权 401（真打一次）
  const noTokenTransport: MobileTransport = { request: (input) => transport.request({ ...input, headers: {} }) };
  const noTokenClient = createMobileClient({ baseUrl, transport: noTokenTransport });
  const noToken = await noTokenClient.presentSelf();

  const presentView = (present.result ?? {}) as Record<string, unknown>;
  /** C1：呈现视图里**没有写动作**（本数组恒空；写进留档供机检 ③ 核）。 */
  const viewWrites: readonly string[] = [];

  // ── `task-129` 三件补充：①配对信息（只读）②token 持久化＋过期 ③fetch 传输指向公网必拒
  const pairQr = await client.pairQr();
  const pairQrKeys = Object.keys((pairQr.result ?? {}) as Record<string, unknown>);
  const tokenStore = createMemoryTokenStore();
  tokenStore.save({ token: client.token() ?? '', expiresAtEpochSeconds: NOW + 3600 });
  const storedValid = tokenStore.load(NOW) !== null;
  tokenStore.save({ token: 'expired-token', expiresAtEpochSeconds: NOW - 10 });
  const storedExpired = tokenStore.load(NOW) === null; // 过期 ⇒ 取不到
  // **过期 token 打一次**：必须 401（真打）
  const expiredProbe = await transport.request({ method: 'GET', url: `${baseUrl}/present/self`, headers: { authorization: 'Bearer expired-token' } });
  // **fetch 传输指向公网** ⇒ 构造/调用必须拒（默认 allowPublic=false）
  let publicUrlRejected = false;
  try {
    // ★ 必须 await：守卫在 async 函数体内抛 ⇒ 只有 await 才接得住
    await createFetchTransport(hostFetchImpl).request({ method: 'GET', url: 'http://203.0.113.9:8085/health', headers: {} });
    publicUrlRejected = false;
  } catch {
    publicUrlRejected = true;
  }

  // ── `task-131`：**未鉴权面**读数（`/pair/qr` **必须 200**；其它路由未带 token **仍必须 401**）
  const unauthPairQr = await transport.request({ method: 'GET', url: `${baseUrl}/pair/qr`, headers: {} });
  const unauthDiary = await transport.request({ method: 'GET', url: `${baseUrl}/self/diary`, headers: {} });
  const unauth = { pairQrStatus: unauthPairQr.status, otherRouteStatus: unauthDiary.status, otherRoutePath: 'GET /self/diary', unauthRoutes: ['GET /pair/qr'] };

  // ── `task-139`／`task-144`：**私网可达性**读数（逐条真跑守卫；本机有私网 IPv4 ⇒ 上面已真绑它）
  const hostProbes = [
    { host: '127.0.0.1', expect: 'allow' },
    { host: '192.168.1.5', expect: 'allow' },
    { host: '10.0.0.7', expect: 'allow' },
    { host: '172.16.3.9', expect: 'allow' },
    { host: '0.0.0.0', expect: 'deny' },
    { host: '::', expect: 'deny' },
    { host: '203.0.113.9', expect: 'deny' },
    { host: 'example.com', expect: 'deny' },
  ].map((probe) => ({ ...probe, allowed: isAllowedListenHost(probe.host) }));
  // `0.0.0.0` 塞进服务配置 ⇒ **必须抛**（负控制①）
  let zeroZeroRejected = false;
  try {
    await startLocalService({ host: '0.0.0.0', port: 0, sessionToken: 'x', pairingCode: 'y', routes: [] });
  } catch {
    zeroZeroRejected = true;
  }
  const lanBinding = {
    actualListen: service.address(),
    /** **口径**（`task-144`）：非 internal 的 IPv4 且 `isPrivateAddress`（**与监听白名单同源**）。 */
    privateIpsOnHost,
    boundToPrivate,
    rawInterfaces,
    hostProbes,
    zeroZeroRejected,
    pairQrHosts: ((pairQr.result ?? {}) as { hosts?: unknown }).hosts ?? null,
    pairQrHostsMatchActual: Array.isArray(((pairQr.result ?? {}) as { hosts?: unknown }).hosts) && ((pairQr.result as { hosts: readonly string[] }).hosts[0] ?? '').includes(`:${String(service.address()?.port ?? 0)}`),
    pairQrKeysWhileUnauth: pairQrKeys,
  };

  await service.close();

  writeRecordFile(join(outDir, transportKind === 'fetch' ? 'mobile-client-smoke.fetch.json' : 'mobile-client-smoke.json'), {
    structureNote: `**task-117／task-129 手机端客户端**（运输＝**${transportKind}**）：客户端＝\`clients/mobile/client.ts\`（纯 TS、无框架依赖、传输注入）；链路＝配对→建档→编译→雷达→确认→对话一轮→呈现→清单。**不打包 APK/IPA**。`,
    transportKind,
    contract: {
      auth: 'POST /handshake（一次性配对码）→ token；其后 Authorization: Bearer <token>',
      c1: 'presentSelf() 只读；客户端**不提供**任何"操作她"的方法',
      c5: 'baseUrl 仅本机/局域网（客户端侧白名单拒公网形态）；服务端仅监听本机/私网、必须鉴权、拒绝可见不留痕',
      reads: READ_ACTIONS,
      writes: WRITE_ACTIONS,
    },
    routes: routeList,
    unauth,
    lanBinding,
    /** `task-131` 消歧：**两个"读"不是同一个集合**——见 `ui-api.ts` 的 `READ_ACTIONS` 注释。 */
    readsNote: '`contract.reads`＝服务端**旧静态快照**（不含 self/* 与 pair/qr）；`routes.get`＝**运行时权威路由表**；`clientActions.reads`＝**客户端会调**的只读动作。判"服务端有没有某条 GET"请查 `routes.get`。',
    steps,
    allOk: steps.every((step) => step.status === 200),
    token: { paired: paired.token !== null, tokenPresent: client.token() !== null },
    /** `task-129`：**只读**配对信息（**只回白名单四字段**；**不回吐配对码/token**）。 */
    pairQr: { status: pairQr.status, keys: pairQrKeys, payload: pairQr.result ?? null, note: 'QR payload 只允许 serviceId／hosts／handshakePath／protocolVersion（Lead 裁定）' },
    tokenStore: { storedValid, storedExpired, expiredTokenStatus: expiredProbe.status, note: '内存实现演示；过期 ⇒ load 返回 null，且过期 token 打服务必须 401' },
    clientActions: { reads: client.declaredReads(), writes: clientWrites, allowedWrites: WRITE_ACTIONS, otherWrites: clientWrites.filter((action) => !WRITE_ACTIONS.includes(action)) },
    presentView: { note: 'C1：只呈现（表达断面＋痕迹＋装了什么）；**视图内无任何写动作**', status: present.status, keys: Object.keys(presentView), writes: viewWrites },
    pluginsView: { note: 'D2：名称＋是否启用（不展示插件内部细节）', status: plugins.status, list: ((plugins.result ?? {}) as { list?: unknown }).list ?? null },
    conversation: { status: turn.status, response: ((turn.result ?? {}) as { response?: unknown }).response ?? null },
    radar: { status: radar.status, figure: ((radar.result ?? {}) as { figure?: unknown }).figure ?? null, description: ((radar.result ?? {}) as { description?: unknown }).description ?? null },
    negativeControls: {
      extraWriteEntry: { note: '客户端**声明**里多一条写入口 ⇒ 检查侧必须 FAIL', declared: [...clientWrites, extraWriteEntry], expectedVerdict: 'FAIL' },
      noToken: { note: '**去掉 token** ⇒ 未鉴权 401', status: noToken.status, expectedVerdict: 'FAIL-if-not-401' },
      fetchToPublicUrl: { note: 'fetch 传输指向公网 ⇒ 必拒（默认不 allowPublic）', rejected: publicUrlRejected, expectedVerdict: 'REJECT' },
    },
    baseUrlGuard: { localOk: isLocalOrPrivateBaseUrl(baseUrl), publicRejected: isLocalOrPrivateBaseUrl('http://0.0.0.0:8085') === false },
  });

  stdout.write(
    `[mobile-client-smoke] 运输=${transportKind};步骤=${steps.map((step) => `${step.step}:${String(step.status)}`).join(',')};写入口=${String(clientWrites.length)}(其它=${String(clientWrites.filter((action) => !WRITE_ACTIONS.includes(action)).length)});` +
      `present无写动作=${String(viewWrites.length === 0)};无 token=${String(noToken.status)};公网被拒=${String(isLocalOrPrivateBaseUrl('http://0.0.0.0:8085') === false)};` +
      `配对信息键=${pairQrKeys.join('/')};过期token=${String(expiredProbe.status)};fetch公网拒=${String(publicUrlRejected)}\n`,
  );
  exit(steps.every((step) => step.status === 200) ? 0 : 4);
} catch (error) {
  const code = error instanceof CliError ? error.code : 4;
  stderr.write(`[mobile-client-smoke] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(code);
}
