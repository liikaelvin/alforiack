#!/usr/bin/env node
/**
 * cli/stage107.ts —— **本机服务起停 ＋ 鉴权自测 ＋ 留档**（`task-107`）
 *
 * 一次调用做完：起服务（**仅本机**）→ 打四条鉴权读数（未鉴权／错配对码／正确配对码换 token／带 token 通过）
 * → 逐条打 UI 接口 → 写留档 → **优雅关闭**（并读数"已关闭"）。
 *
 * **本入口不实现业务规则**：路由表来自 `adapters/ui-api.js`（每条都落到盘上已有函数／常量，见其 `LANDS_ON`）。
 *
 * 用法：`node app/dist/cli/stage107.js --out-dir <dir> --state <state.json> [--port N]`
 * 退出码：0 成功 · 2 用法错。
 *
 * ## `F1` 清桩（R-031：改前 → 改后）
 * - **改前**：`:23` 引桩定义件（`adapters/` 下的那份）、`:85` `llm: 桩工厂()` ⇒ **加载期即拉桩**
 *   （本件只打鉴权与只读接口、从不调模型 ⇒ 桩只是被无端加载）。
 * - **改后**：`llm: createProductModel(...)`——真模型口（懒代理 `http://127.0.0.1:8089`，见 `cli/product-model.ts`；
 *   懒建 ⇒ 本件**零网络**）。**不改的**：路由表、鉴权四条读数、留档字段一字未动。
 */

import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { createHostHttpGet, createHostHttpPost } from '../adapters/http-post.js';
import { isAllowedListenHost, startLocalService } from '../adapters/local-service.js';
import { LANDS_ON } from '../adapters/ui-api.js';
import { buildAllRoutes } from '../adapters/ui-api-all.js';
// `F1`：产品路径不留桩 —— 换真模型口（懒建；本件不调模型 ⇒ 零网络）。桩只在负控制脚本里。
import { createProductModel } from './product-model.js';
import { createPluginHost } from '../core/plugin/index.js';

const USAGE = '用法: stage107 --out-dir <dir> --state <state.json> [--port N]';
/** 测试输入（固定；不是产品数值）。 */
const PAIRING_CODE = 'pair-107-code';
const SESSION_TOKEN = 'sess-107-token';

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

function required(name: string): string {
  const index = argv.indexOf(`--${name}`);
  const value = index === -1 ? undefined : argv[index + 1];
  if (value === undefined || value.startsWith('--')) throw new CliError(2, `缺少必填参数 --${name}`);
  return value;
}

try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const outDir = required('out-dir');
  const statePath = required('state');
  const portIndex = argv.indexOf('--port');
  const port = portIndex === -1 ? 0 : Number(argv[portIndex + 1]);
  mkdirSync(outDir, { recursive: true });

  const host = createPluginHost({ nowEpochSeconds: () => 1759003000 });
  // 装一个示例插件 ⇒ D2 有内容；**它是团队构造的演示插件**
  host.mount(
    { id: 'demo-ui-plugin', declaredLayer: '记忆层', unloadPath: 'plugins/demo-ui-plugin', note: '团队构造·演示插件' },
    (surface) => `${surface}\n[plugin:demo-ui-plugin]`,
    'test-core-hash',
  );

  const noticePath = 'team/spec-ui.md';
  const notice = {
    text: '确认后不可改（原话要点）：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口',
    frozenFile: noticePath,
    // 所引版本＝**2026-10-13 重冻版**（`task-105` 解冻→按乙重写 C5→重新冻结；`T-293`）。
    // 本机实测（R-015）：与 `T-293`／`B-314` 记的前缀 `b7efcab8…` 一致。
    frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
  };

  // `task-159`：**唯一权威组合**（ui／write／self／pair／mobile 五组一次挂齐；不再各自拼盘子）
  const extraction = JSON.parse(readFileSync('app/data/extraction.sample-recorded.json', 'utf8')) as never;
  const parametersRaw = JSON.parse(readFileSync('app/data/parameters.json', 'utf8')) as { parameters: readonly unknown[] };
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const clock = { now: () => ({ __kind: 'timestamp' as const, epochSeconds: 1759005000 }) };
  const allRoutes = buildAllRoutes({
    host,
    statePath,
    irreversibleNotice: notice,
    extraction,
    registry: parametersRaw.parameters as never,
    independentSetCount: 32,
    session,
    // `F1`：真模型口（懒建；本件不调 ⇒ 不发任何请求）。桩不在这条路上。
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock,
    diaryLibrary: [] as never,
    memoryLibrary: [] as never,
    memorySourceNote: 'stage107：不读记忆库（只为鉴权/白名单读数）',
    memoryConfig: { initialActivation: 1, retrievalThreshold: 0.5, activationDecayExponent: 1, usageBoost: 1 } as never,
    activationAtEpochSeconds: 1759005000,
    relationStage: { status: 'undetermined', current: null, reason: 'Q-011／G-012 未定', gap: 'Q-011 / G-012', landsOn: 'core/numeric/eight-steps.ts ratchetStage(L167)' },
    recentLimit: 5,
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
  });

  const service = await startLocalService({
    host: '127.0.0.1',
    port: Number.isFinite(port) ? port : 0,
    sessionToken: SESSION_TOKEN,
    pairingCode: PAIRING_CODE,
    routes: allRoutes,
  });

  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const httpGet = createHostHttpGet();
  const httpPost = createHostHttpPost();
  const call = async (path: string, headers: Readonly<Record<string, string>> = {}): Promise<{ status: number; body: unknown }> => {
    const response = await httpGet(`${base}${path}`, headers);
    let body: unknown = response.body;
    try {
      body = JSON.parse(response.body);
    } catch {
      /* 保留原文 */
    }
    return { status: response.status, body };
  };
  const callPost = async (path: string, headers: Readonly<Record<string, string>> = {}): Promise<{ status: number; body: unknown }> =>
    // 握手是一次 POST；复用产品的 POST 客户端（同一 http 层）
    httpPost({ url: `${base}${path}`, headers: { 'content-type': 'application/json', ...headers }, body: '{}' }).then((response) => {
      let body: unknown = response.body;
      try {
        body = JSON.parse(response.body);
      } catch {
        /* 保留原文 */
      }
      return { status: response.status, body };
    });

  // 四条鉴权读数
  const unauthHealth = await call('/health');
  const wrongCode = await callPost('/handshake', { 'x-pairing-code': 'wrong-code' });
  const handshake = await callPost('/handshake', { 'x-pairing-code': PAIRING_CODE });
  const authedHealth = await call('/health', { authorization: `Bearer ${SESSION_TOKEN}` });
  const auth = { unauthorized: { path: '/health', status: unauthHealth.status, body: unauthHealth.body }, wrongPairingCode: { status: wrongCode.status }, handshake: { status: handshake.status, body: handshake.body }, authorized: { path: '/health', status: authedHealth.status } };

  // 逐条打 UI 接口（带 token）
  const endpoints = ['/present/self', '/plugins', `/state/self?path=${encodeURIComponent(statePath)}`, '/init/type', '/init/conversion', '/init/compose', '/init/irreversible-notice', '/init/radar'];
  const readings: Record<string, { status: number; body: unknown }> = {};
  for (const endpoint of endpoints) {
    readings[endpoint] = await call(endpoint, { authorization: `Bearer ${SESSION_TOKEN}` });
  }

  const listenHostGuard = {
    note: '② 未监听公网：白名单判据读数（负控制＝0.0.0.0 必须 false）',
    readings: [
      { host: '127.0.0.1', allowed: isAllowedListenHost('127.0.0.1') },
      { host: '192.168.1.5', allowed: isAllowedListenHost('192.168.1.5') },
      { host: '0.0.0.0', allowed: isAllowedListenHost('0.0.0.0') },
      { host: '::', allowed: isAllowedListenHost('::') },
    ],
    actuallyListening: service.address(),
  };

  const d2 = { list: readings['/plugins']?.body, hostListMounted: host.listMounted() };

  await service.close();
  const afterClose = await call('/health').then(
    () => 'still-reachable',
    () => 'closed',
  );

  writeRecordFile(join(outDir, 'stage107-local-service.json'), {
    structureNote: '**task-107 本机服务端点**：只监听本机/私网、必须鉴权、拒绝可见且不留痕、**服务只转发**（每条路由落到盘上已有函数/常量，见 LANDS_ON）。',
    service: { listenHost: '127.0.0.1', requestedPort: port, actualAddress: service.address(), pairingCode: '(测试输入)', tokenKind: 'Bearer(session token)' },
    auth,
    endpoints: readings,
    landsOn: LANDS_ON,
    listenHostGuard,
    d2,
    closed: { afterClose },
    /** A4／C1 两条形状裁决的落地位置（供机检引用） */
    shapeRulings: {
      A4: '界面按六组呈现、逐项一个位置（滑块）；只显示当前位置与标签，不显示内部区间数值 ⇒ /init/radar 的 position=null、不含 low/high',
      C1: '只读聚合，来源＝表达断面＋痕迹＋装了什么；**未新增任何写入口**',
    },
    noTraceForRefused: { note: '未鉴权/错配对码的两次请求**不写任何业务留档**：留档由本 CLI 在全部请求之后一次性写出，服务层不落任何写操作' },
    stateFileUsed: readFileSync(statePath, 'utf8').length,
  });

  stdout.write(
    `[stage107] 监听=${JSON.stringify(service.address())};未鉴权=${String(unauthHealth.status)};错配对码=${String(wrongCode.status)};` +
      `换token=${String(handshake.status)};带token=${String(authedHealth.status)};关闭后=${afterClose};接口=${String(endpoints.length)} 条\n`,
  );
  exit(0);
} catch (error) {
  const code = error instanceof CliError ? error.code : 4;
  stderr.write(`[stage107] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(code);
}
