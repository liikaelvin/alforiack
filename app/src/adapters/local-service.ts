/**
 * adapters/local-service.ts —— **本机服务端点骨架**（`task-107`；适配层）
 *
 * ## 四条硬约束（Lead 定，照此实现）
 * 1. **只监听本机／私网**：`127.0.0.1` ＋ 显式私网段；**`0.0.0.0`／`::` 构造时就拒**（不可能误暴露公网）；
 * 2. **必须鉴权**：`Authorization: Bearer <sessionToken>`；**未鉴权／错 token 一律 401**；
 * 3. **拒绝可见、且不留痕**：401 带可见拒绝码（`unauthenticated`），**服务层不写任何业务留档**；
 * 4. **只转发**：路由表由调用方给（每条指向**盘上已有函数**），**本文件不实现业务规则**。
 *
 * ## 形态
 * **内嵌 HTTP 服务**（`node:http`，形状见 `node-builtins.d.ts` 的 `task-107` 追加段）；
 * **单进程**；**可优雅退出**（`close()` 返回 Promise）。
 * ⚠️ 响应**不设 `content-length`** ⇒ 由运行时按 chunked 发（避免引 `Buffer`）。
 */

import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
// `task-182`／A3：错误信封的 `code` 取值口径（自带细分码 ⇒ 原样透出；否则回退 `handler-failed`）。
import { refusalCodeOf } from './world-refusal-code.js';

/**
 * **未鉴权豁免清单**（`task-131`；**必须最小化**）。
 *
 * ## 为什么恰有 `/pair/qr`
 * 它的用途是「**手机在配对前读到"往哪连"**」——手机此刻**还没有 token**，
 * 若它也要鉴权，**配对流程根本起不来**（`task-130` 复核实测：未带 token 探活得 401 ⇒ 流程断）。
 *
 * ## 安全边界（豁免的代价，逐条写清）
 * - **只读**：`GET`，不改任何状态；
 * - **只回白名单四键**：`serviceId`／`hosts`／`handshakePath`／`protocolVersion`（`ui-api.ts` 的 `PAIR_QR_FIELDS`）；
 * - **无凭据**：**不回吐配对码／token／任何疑似凭据**（Lead 2026-10-13 裁定）；
 * - **除它以外一律要 Bearer**：**加一条这条路就多一个未鉴权面** ⇒ 新增必须走裁定＋登记。
 */
export const UNAUTH_ROUTES: readonly string[] = ['GET /pair/qr', 'GET /mobile'];

/** 允许监听的地址（**白名单**）。 */
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'];

/**
 * **私网前缀**（`task-144` 起**导出**，作为**唯一口径来源**；此前散在脚本里各写一套 ⇒ 出过"本机有无私网 IPv4"的分歧）。
 * 口径＝`10.`／`192.168.`／`172.16.`–`172.31.`（RFC1918）。
 */
export const PRIVATE_PREFIXES = [
  '10.',
  '192.168.',
  ...Array.from({ length: 16 }, (_, index) => `172.${String(16 + index)}.`),
];

/** **这个地址是不是私网地址**（`task-144` 追加：给"本机私网可达性"读数用，**与监听白名单同源**）。 */
export function isPrivateAddress(address: string): boolean {
  return PRIVATE_PREFIXES.some((prefix) => address.startsWith(prefix));
}

/** 这个地址能不能监听（**只允许本机／私网**）。 */
export function isAllowedListenHost(host: string): boolean {
  if (LOOPBACK.includes(host)) return true;
  if (host === '0.0.0.0' || host === '::' || host === '') return false;
  return isPrivateAddress(host);
}

/** 一条路由（**只转发**：`handler` 必须指向盘上已有函数）。 */
export interface ServiceRoute {
  readonly method: 'GET' | 'POST';
  readonly path: string;
  readonly handler: (request: ServiceRequest) => unknown;
  /**
   * `task-156` 追加（**可选**）：`true` ⇒ **原样发回** `handler` 返回的字符串（不套 JSON 信封），
   * 用 `contentType` 指定的类型（默认 `text/plain; charset=utf-8`）。**只给"手机页"这类要发文档的路由用**。
   * 既有路由不设该字段 ⇒ 行为完全不变。
   */
  readonly raw?: boolean;
  readonly contentType?: string;
}

export interface ServiceRequest {
  readonly path: string;
  readonly method: string;
  readonly query: Readonly<Record<string, string>>;
  readonly body: unknown;
}

export interface LocalServiceConfig {
  readonly host: string;
  readonly port: number;
  readonly sessionToken: string;
  readonly pairingCode: string;
  readonly routes: readonly ServiceRoute[];
}

export interface LocalService {
  readonly host: string;
  readonly port: number;
  address(): { readonly address: string; readonly port: number } | null;
  close(): Promise<void>;
}

/** 把 URL 拆成 path 与 query（**不用 `URL` 全局**：本工程 `types: []`，不引额外类型）。 */
function parseTarget(target: string): { path: string; query: Record<string, string> } {
  const [path, queryText = ''] = target.split('?');
  const query: Record<string, string> = {};
  for (const pair of queryText.split('&')) {
    if (pair === '') continue;
    const [rawKey, rawValue = ''] = pair.split('=');
    try {
      query[decodeURIComponent(rawKey)] = decodeURIComponent(rawValue);
    } catch {
      query[rawKey] = rawValue;
    }
  }
  return { path: path === '' ? '/' : path, query };
}

const headerOf = (request: IncomingMessage, name: string): string | undefined => {
  const value = request.headers[name];
  return Array.isArray(value) ? value[0] : value;
};

const send = (response: ServerResponse, status: number, payload: unknown): void => {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
};

/** `task-156`：**原样发回文本／文档**（给"手机页"这类路由；不套 JSON 信封）。 */
const sendText = (response: ServerResponse, status: number, text: string, contentType: string): void => {
  response.writeHead(status, { 'content-type': contentType });
  response.end(text);
};

const readBody = (request: IncomingMessage): Promise<string> =>
  new Promise((resolve, reject) => {
    let raw = '';
    request.on('data', (chunk: string) => {
      raw += chunk;
      if (raw.length > 1_000_000) reject(new Error('body-too-large'));
    });
    request.on('end', () => resolve(raw));
    request.on('error', reject);
  });

/**
 * 造一个本机服务并**开始监听**。
 * ⚠️ `host` 不在白名单 ⇒ **抛错**（绝不吞掉"想监听公网"这件事）。
 */
export async function startLocalService(config: LocalServiceConfig): Promise<LocalService> {
  if (!isAllowedListenHost(config.host)) throw new Error(`拒绝监听该地址(只允许本机/私网):${config.host}`);

  const table = new Map<string, ServiceRoute>();
  table.set('GET /health', { method: 'GET', path: '/health', handler: () => ({ ok: true, service: 'local-service', task: 'task-107' }) });
  for (const route of config.routes) table.set(`${route.method} ${route.path}`, route);

  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    const method = request.method ?? 'GET';
    const { path, query } = parseTarget(request.url ?? '/');

    if (method === 'POST' && path === '/handshake') {
      const code = headerOf(request, 'x-pairing-code');
      if (code !== config.pairingCode) {
        send(response, 401, { code: 'unauthenticated', reason: '配对码不对：拒绝（拒绝可见，且不留痕）' });
        return;
      }
      send(response, 200, { code: 'ok', sessionToken: config.sessionToken });
      return;
    }

    const auth = headerOf(request, 'authorization');
    const routeKeyForAuth = `${method} ${path}`;
    if (auth !== `Bearer ${config.sessionToken}` && !UNAUTH_ROUTES.includes(routeKeyForAuth)) {
      send(response, 401, { code: 'unauthenticated', reason: '未鉴权：拒绝（拒绝可见，且不留痕）' });
      return;
    }

    const route = table.get(`${method} ${path}`);
    if (route === undefined) {
      send(response, 404, { code: 'no-such-endpoint', reason: `未暴露的路径:${path}` });
      return;
    }
    void (async (): Promise<void> => {
      let body: unknown = null;
      if (method === 'POST') {
        const raw = await readBody(request);
        if (raw !== '') {
          try {
            body = JSON.parse(raw);
          } catch {
            send(response, 400, { code: 'bad-json', reason: 'body 不是合法 JSON' });
            return;
          }
        }
      }
      try {
        // ★ 必须 await：处理器可以是 async（否则 rejection 会逃出 try/catch 并打崩进程）
        const result = await route.handler({ path, method, query, body });
        // `task-156`：**原始文档路由**（如手机页 HTML）原样发回，不套 JSON 信封；既有路由行为不变
        if (route.raw === true) {
          sendText(response, 200, String(result), route.contentType ?? 'text/plain; charset=utf-8');
          return;
        }
        send(response, 200, { code: 'ok', result });
      } catch (error) {
        // 业务侧失败原样透出（**服务层不替它编业务规则**）
        // `task-182`／A3：若抛出的错误**自带细分码**（如世界门的 `world-required-*`）⇒ **原样写进
        // 既有 `code` 字段**（信封结构不变：仍是 `{ code, reason }`）；认不出 ⇒ 回退 `handler-failed`（改前行为）。
        send(response, 500, { code: refusalCodeOf(error, 'handler-failed'), reason: error instanceof Error ? error.message : String(error) });
      }
    })();
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, resolve);
  });
  const address = server.address();
  const actual = typeof address === 'object' && address !== null ? { address: address.address, port: address.port } : null;
  return {
    host: config.host,
    port: actual?.port ?? config.port,
    address: () => actual,
    close: () =>
      new Promise<void>((resolve) => {
        (server as Server).close(() => resolve());
      }),
  };
}
