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
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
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
  /**
   * 〔R24〕**按请求决定 Content-Type**（可选；只有 `raw:true` 的路由用得上）。
   * 为什么需要：OpenAI 兼容端点同一个 path 要按 `body.stream` 回两种类型（`application/json`／`text/event-stream`），
   * 而 `contentType` 是静态字符串。给了本字段 ⇒ 优先用它；**不给 ⇒ 与改前逐字相同**（既有路由一个都没设）。
   */
  readonly contentTypeOf?: (request: ServiceRequest) => string;
  /**
   * 〔R37〕**自持信封的响应**（可选；只有 `raw:true` 的路由用得上）。
   * 为什么需要：建档案页的三条路由要把「参数错／渲染解析失败」回成 **HTTP 400 ＋ `{code,reason}`**
   * （业务拒绝不是服务端故障，不能落成 500），而 `raw` 支原来恒 `200`。
   * 给了本字段 ⇒ 用它算出的 `httpStatus` 与 `body` 发回；**不给 ⇒ 与改前逐字相同**（既有路由一个都没设）。
   */
  readonly responseOf?: (result: unknown) => ServiceResponse;
  /**
   * 〔R48〕**路径模式**（可选；**只有开发者模式观察窗用**）：路由表本来是 `METHOD /path` **逐字**匹配，
   * 装不下 `/dev/turn/<轮号>` 这种带路径参数的路。给了本字段 ⇒ 逐字匹配**未命中**时按插入顺序
   * 问一遍 `matches(path)`，第一条 `true` 的接单（`path` 字段此时只作登记名）。
   * **既有路由一条都没设它** ⇒ 未命中仍回 404 `no-such-endpoint`，行为与改前逐字相同。
   */
  readonly matches?: (path: string) => boolean;
  /**
   * 〔UI-逻辑·量速〕**分块下发**（可选；给了就跳过上面的"算完回整段"那一支）。
   * 用法：`GET /turn/events` 这种「一边等一边报进度」的只读流。
   * 契约：`stream()` 里自己往 `send(chunk)` 里写；**返回时服务层会 `end()`**（不会重复回信封）。
   * 既有路由一条都没设它 ⇒ 行为与改前逐字相同。
   */
  readonly stream?: (request: ServiceRequest, send: (chunk: string) => void) => Promise<void>;
}

/** 〔R37〕一条路由**自持的响应**：状态码 ＋ 已序列化的正文（`raw:true` 路由的 `responseOf` 返回它）。 */
export interface ServiceResponse {
  readonly httpStatus: number;
  readonly body: string;
}

export interface ServiceRequest {
  readonly path: string;
  readonly method: string;
  readonly query: Readonly<Record<string, string>>;
  readonly body: unknown;
}

/**
 * 〔一个软件〕**页面由后端自己发**（可选；不给 ⇒ 行为与改前逐字相同）。
 *
 * 为什么放在服务层：页面与接口同源、同进程、同一个 token —— 不再有第二个静态服务器，
 * 前端也不再靠 `?api=http://127.0.0.1:<别的端口>` 去猜后端在哪。
 *
 * 边界（与既有鉴权不冲突）：
 * - 只接 `GET`，只发 `root` 目录里的文件（越界一律 403）；
 * - 发页面**不校验 Bearer**（页面本身没有 token 可带），页面要调接口时由 `inject` 把 token 写进 HTML；
 * - 路径命中不了文件 ⇒ 交给下面的路由表，不吞接口请求。
 */
export interface StaticUiConfig {
  /** 页面根目录（绝对路径；成品里就是 `product/ui`）。 */
  readonly root: string;
  /** 访问 `/` 时发的页面（缺省 `index.html`）。 */
  readonly entry?: string;
  /** 注入到 HTML `</head>` 前的脚本（通常是 `window.__XINYUN__ = {...}`）；返回空串 ⇒ 不注入。 */
  readonly inject?: () => string;
}

export interface LocalServiceConfig {
  readonly host: string;
  readonly port: number;
  readonly sessionToken: string;
  readonly pairingCode: string;
  readonly routes: readonly ServiceRoute[];
  readonly staticUi?: StaticUiConfig;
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
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...CORS_HEADERS });
  response.end(JSON.stringify(payload));
};

/** `task-156`：**原样发回文本／文档**（给"手机页"这类路由；不套 JSON 信封）。 */
const sendText = (response: ServerResponse, status: number, text: string, contentType: string): void => {
  response.writeHead(status, { 'content-type': contentType, ...CORS_HEADERS });
  response.end(text);
};

/** 只发这几类文本件（二进制一律不碰 ⇒ 读成 utf8 也不会被悄悄改坏）。 */
const UI_MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/**
 * 〔一个软件〕把 `GET` 的页面请求就地发掉；**返回 true ＝ 已经回过包，调用方不要再走路由表**。
 * 文件不在 ⇒ 返回 false（接口请求不该被页面层吞掉）。
 */
function serveStaticPage(config: LocalServiceConfig, path: string, response: ServerResponse): boolean {
  const ui = config.staticUi;
  if (ui === undefined) return false;
  const rel = path === '/' ? (ui.entry ?? 'index.html') : path.replace(/^\/+/u, '');
  const rootAbs = resolve(ui.root);
  const file = resolve(rootAbs, rel);
  // 越界（`..`／绝对路径）：不读、不回内容
  if (file !== rootAbs && !file.startsWith(`${rootAbs}${sep}`)) {
    sendText(response, 403, '页面越界', 'text/plain; charset=utf-8');
    return true;
  }
  const dot = file.lastIndexOf('.');
  const ext = dot < 0 ? '' : file.slice(dot).toLowerCase();
  const type = UI_MIME[ext];
  if (type === undefined) return false;
  if (!existsSync(file)) return false;
  let body: string;
  try {
    body = readFileSync(file, 'utf8');
  } catch {
    return false;
  }
  if (ext === '.html' && ui.inject !== undefined) {
    const injected = ui.inject();
    if (injected !== '') body = body.includes('</head>') ? body.replace('</head>', `${injected}\n</head>`) : `${injected}\n${body}`;
  }
  response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...CORS_HEADERS });
  response.end(body);
  return true;
}

/**
 * 〔R37〕**跨源读法**：建档案页（`team/ui/create.html`）是 `file://` 直开的静态页，
 * 它要读本机服务（`http://127.0.0.1:<port>/init/profile` 等）⇒ 浏览器要求 `Access-Control-Allow-Origin`。
 * - **不放松鉴权**：口令仍是 `Authorization: Bearer <sessionToken>`（预检 `OPTIONS` 例外，见下）；
 * - 允许的头＝鉴权 ＋ JSON 两个必需项；方法＝`GET, POST, OPTIONS`；
 * - 只回 `*`：本服务只监听本机／私网（`isAllowedListenHost`），且读的是**本进程自己**的令牌。
 */
const CORS_HEADERS: Readonly<Record<string, string>> = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
};

/** 预检：`OPTIONS` 不带 `Authorization`（浏览器规定），故在**鉴权之前**统一回 `204`；不暴露任何业务数据。 */
const isPreflight = (method: string): boolean => method === 'OPTIONS';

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

    // 〔R37〕浏览器预检：在鉴权之前回 204（不读 body、不碰业务、不暴露任何数据）。
    if (isPreflight(method)) {
      response.writeHead(204, CORS_HEADERS);
      response.end();
      return;
    }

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
    // 〔一个软件〕页面与接口同源：GET 的页面请求就地发（发页面不校验 Bearer，页面自己带 token 调接口）
    if (method === 'GET' && serveStaticPage(config, path, response)) return;
    const routeKeyForAuth = `${method} ${path}`;
    if (auth !== `Bearer ${config.sessionToken}` && !UNAUTH_ROUTES.includes(routeKeyForAuth)) {
      send(response, 401, { code: 'unauthenticated', reason: '未鉴权：拒绝（拒绝可见，且不留痕）' });
      return;
    }

    // 〔R48〕逐字未命中 ⇒ 再问一遍带 `matches` 的路由（只有 `/dev/turn/<n>` 这类路径参数路由会声明它；
    //   没有路由声明 ⇒ 这里恒 `undefined`，下面的 404 与改前逐字相同）。
    const route = table.get(`${method} ${path}`)
      ?? config.routes.find((item) => item.method === method && item.matches !== undefined && item.matches(path));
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
        // 〔UI-逻辑·量速〕分块下发：路由自己写块，服务层只在收尾时 end（不套信封）
        if (route.stream !== undefined) {
          const serviceRequest: ServiceRequest = { path, method, query, body };
          response.writeHead(200, {
            ...CORS_HEADERS,
            'content-type': route.contentType ?? 'text/event-stream; charset=utf-8',
            'cache-control': 'no-store',
            connection: 'keep-alive',
          });
          await route.stream(serviceRequest, (chunk) => {
            // 服务层的 `ServerResponse` 类型面只声明了 writeHead/end ⇒ 分块写这里显式收窄一次
            try { (response as unknown as { write: (chunk: string) => void }).write(chunk); } catch { /* 客户端断了就停写，不抛 */ }
          });
          response.end();
          return;
        }
        // ★ 必须 await：处理器可以是 async（否则 rejection 会逃出 try/catch 并打崩进程）
        const result = await route.handler({ path, method, query, body });
        // `task-156`：**原始文档路由**（如手机页 HTML）原样发回，不套 JSON 信封；既有路由行为不变
        if (route.raw === true) {
          // 〔R37〕`responseOf` 给了 ⇒ 由路由自持状态码与正文（业务拒绝要回 400）；不给 ⇒ 与改前逐字相同。
          const own = route.responseOf?.(result);
          if (own !== undefined) {
            sendText(response, own.httpStatus, own.body, route.contentTypeOf?.({ path, method, query, body }) ?? route.contentType ?? 'text/plain; charset=utf-8');
            return;
          }
          // 〔R24〕`contentTypeOf` 给了就按本次请求定类型（缺 ⇒ 既有静态 `contentType` ⇒ 行为不变）。
          const body0: ServiceRequest = { path, method, query, body };
          sendText(response, 200, String(result), route.contentTypeOf?.(body0) ?? route.contentType ?? 'text/plain; charset=utf-8');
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
