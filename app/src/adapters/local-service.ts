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
// 一个请求怎么处理搬去 `local-service-http.ts`（body 读失败不许打崩进程）。
import { handleRequest } from './local-service-http.js';
export { UNAUTH_ROUTES } from './local-service-http.js';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';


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

export async function startLocalService(config: LocalServiceConfig): Promise<LocalService> {
  if (!isAllowedListenHost(config.host)) throw new Error(`拒绝监听该地址(只允许本机/私网):${config.host}`);

  const table = new Map<string, ServiceRoute>();
  table.set('GET /health', { method: 'GET', path: '/health', handler: () => ({ ok: true, service: 'local-service', task: 'task-107' }) });
  for (const route of config.routes) table.set(`${route.method} ${route.path}`, route);

  const server = createServer((request: IncomingMessage, response: ServerResponse) => handleRequest(config, table, request, response));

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
