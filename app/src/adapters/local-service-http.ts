/**
 * adapters/local-service-http.ts —— **本机服务的一个请求怎么处理**（从 `local-service.ts` 原样搬出）
 *
 * 为什么单独成文件：`readBody` 的 reject 原来落在 `try` 之外、外层 IIFE 也没 `.catch`，
 * 一次超 1MB 的 POST（或客户端传到一半断开）就是**未处理的 Promise rejection**，
 * Node 默认会把整个服务进程带走（实测 exit 1，客户端连响应都收不到）；
 * 且 `local-service.ts` 已到 400 行线，函数不能就地再长。
 *
 * 分工：`local-service.ts`＝建服务／监听／退出；本件＝按路由表处理单个请求（鉴权、CORS、页面、body）。
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { refusalCodeOf } from './world-refusal-code.js';
import type { LocalServiceConfig, ServiceRequest, ServiceRoute } from './local-service.js';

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

/** 响应是不是已经回过包（本仓的 `node:http` 最小声明里没有 `writableEnded`，就地窄化一次）。 */
const isEnded = (response: ServerResponse): boolean => (response as unknown as { writableEnded?: boolean }).writableEnded === true;

const headerOf = (request: IncomingMessage, name: string): string | undefined => {
  const value = request.headers[name];
  return Array.isArray(value) ? value[0] : value;
};

const send = (response: ServerResponse, status: number, payload: unknown): void => {
  if (isEnded(response)) return;   // 已经回过包（或客户端已断）⇒ 再写只会抛 ERR_HTTP_HEADERS_SENT
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...CORS_HEADERS });
  response.end(JSON.stringify(payload));
};

/** `task-156`：**原样发回文本／文档**（给"手机页"这类路由；不套 JSON 信封）。 */
const sendText = (response: ServerResponse, status: number, text: string, contentType: string): void => {
  if (isEnded(response)) return;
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
    let settled = false;
    const fail = (error: Error): void => {
      if (settled) return;
      settled = true;
      (request as unknown as { pause: () => void }).pause();   // 已经判死就别再把 body 收进内存
      reject(error);
    };
    request.on('data', (chunk: string) => {
      if (settled) return;
      raw += chunk;
      if (raw.length > 1_000_000) fail(new Error('body-too-large'));
    });
    request.on('end', () => { if (!settled) { settled = true; resolve(raw); } });
    request.on('error', (error: Error) => fail(error));
  });

/**
 * 造一个本机服务并**开始监听**。
 * ⚠️ `host` 不在白名单 ⇒ **抛错**（绝不吞掉"想监听公网"这件事）。
 */
/**
 * **这一条路由怎么答**：读 body ⇒ 调 handler／stream ⇒ 按路由的形状回包。
 * 业务失败原样透出（服务层不替它编业务规则）；读 body 失败回 413／400，**不抛穿到进程**。
 */
async function serveRoute(call: {
  readonly route: ServiceRoute;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly method: string;
  readonly path: string;
  readonly query: Readonly<Record<string, string>>;
}): Promise<void> {
  const { route, request, response, method, path, query } = call;
  let body: unknown = null;
  if (method === 'POST') {
    /* 读 body 必须在 try 里：`readBody` 会 reject（体积超限／客户端中途断开）。
     * 改前它在 try 之外、外层 IIFE 又没有 catch ⇒ 一次 1MB 的 POST 就把整个服务进程带走。 */
    try {
      const raw = await readBody(request);
      if (raw !== '') {
        try {
          body = JSON.parse(raw);
        } catch {
          send(response, 400, { code: 'bad-json', reason: 'body 不是合法 JSON' });
          return;
        }
      }
    } catch (error) {
      const tooLarge = error instanceof Error && error.message === 'body-too-large';
      send(response, tooLarge ? 413 : 400, {
        code: tooLarge ? 'body-too-large' : 'body-read-failed',
        reason: tooLarge ? 'body 超过上限（1,000,000 字符）⇒ 413，不读完整份' : `body 读到一半失败：${error instanceof Error ? error.message : String(error)}`,
      });
      return;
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
}

/**
 * **一个请求的完整处理**（从 `startLocalService` 的 `createServer` 回调原样搬出）。
 *
 * 为什么单独成函数：`readBody` 的 reject 原来落在 `try` 之外、外层 IIFE 也没 `.catch`
 * ⇒ 一次超 1MB 的 POST（或客户端传到一半断开）就是**未处理的 Promise rejection**，
 * Node 默认会把整个服务进程带走（实测 exit 1，客户端连响应都收不到）。
 * 现在：读 body 与业务同在一个 `try` 里（超限回 413），IIFE 末尾再挂一层 `.catch`。
 */
export function handleRequest(config: LocalServiceConfig, table: ReadonlyMap<string, ServiceRoute>, request: IncomingMessage, response: ServerResponse): void {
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
  void serveRoute({ route, request, response, method, path, query }).catch((error: unknown) => {
    // 兜底：连 serveRoute 里的 catch 都漏了（或 send 自己抛）也不许变成未处理 rejection。
    try {
      send(response, 500, { code: 'service-error', reason: error instanceof Error ? error.message : String(error) });
    } catch { /* 响应已结束／已断：无处可发 */ }
  });
}
