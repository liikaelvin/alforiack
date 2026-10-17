/**
 * clients/mobile/transport-fetch.ts —— **浏览器／WebView 的 fetch 传输层**（`task-129`）
 *
 * 与 `cli/mobile-client-smoke.ts` 里的 **node:http 传输并列**；**同一个客户端代码靠注入切换**
 * （`createMobileClient({ transport })`）⇒ **本模块不依赖任何 Node 内置**，只要求宿主有 `fetch`。
 *
 * ## 安全口径（与 `C5` 同向）
 * - **只允许本机／局域网地址**（复用 `client.ts` 的 `isLocalOrPrivateBaseUrl`）；
 * - *（`task-c2-mobile` 改后 · R-031）* **改前**＝这里只认本机／局域网 ⇒ 隧道域名**在传输层就被拒**，与客户端守卫**第二道**；
 *   **改后**＝同源放行**隧道域名白名单**（`isTunnelHostname`，内置 `*.trycloudflare.com`）——**仍拒** `0.0.0.0`／`::`／
 *   字面公网 IP／白名单外域名（口径同 `client.ts`，两处**同一函数**、不各写一套）；
 * - 传进来的公网形态 **构造期就抛**（`allowPublic` 仅供**负控制**用，默认关闭）；
 * - **不发任何隐式凭据**：只有调用方给的 headers 会被带上。
 *
 * ## 不引入新依赖
 * 只用**平台自带的 `fetch`**（WebView／现代浏览器都有）；没有 `fetch` ⇒ 构造期抛错。
 */

import { isLocalOrPrivateBaseUrl, type MobileTransport } from './client.js';

/** `fetch` 的最小形状（**只为类型**；实现由宿主给，不引第三方）。 */
export interface FetchLike {
  (url: string, init: { readonly method: string; readonly headers: Readonly<Record<string, string>>; readonly body?: string }): Promise<{
    readonly status: number;
    text(): Promise<string>;
  }>;
}

export interface FetchTransportOptions {
  /** **仅供负控制**：允许非本机/局域网地址（默认 `false`）。 */
  readonly allowPublic?: boolean;
  /** **隧道域名白名单**（`task-c2-mobile`，**可选**）：与 `MobileClientConfig.tunnelHosts` 同一份口径（完全匹配域名）。 */
  readonly tunnelHosts?: readonly string[];
}

/** 取宿主的 `fetch`（没有就抛；**不引入 polyfill**）。 */
function hostFetch(): FetchLike {
  const candidate = (globalThis as unknown as { fetch?: unknown }).fetch;
  if (typeof candidate !== 'function') throw new Error('本环境没有 fetch（浏览器/WebView 才有；Node 请用 node 传输）');
  return candidate as FetchLike;
}

/** 造一个 **fetch 传输**（浏览器／WebView）。 */
export function createFetchTransport(fetchImpl: FetchLike = hostFetch(), options: FetchTransportOptions = {}): MobileTransport {
  return {
    request: async (input) => {
      const base = input.url.split('?')[0];
      const origin = `${base.split('/').slice(0, 3).join('/')}`; // http://host:port
      if (options.allowPublic !== true && !isLocalOrPrivateBaseUrl(origin, options.tunnelHosts ?? [])) {
        // 负控制（不传 allowPublic）时，这里必须报错；`task-c2-mobile`：隧道域名白名单**与客户端守卫同一函数**
        throw new Error(`fetch 传输只允许本机/局域网地址或隧道域名白名单:${input.url}`);
      }
      const response = await fetchImpl(input.url, {
        method: input.method,
        headers: { ...input.headers },
        ...(input.body === undefined ? {} : { body: input.body }),
      });
      return { status: response.status, body: await response.text() };
    },
  };
}
