/**
 * clients/mobile/transport-fetch.ts —— **浏览器／WebView 的 fetch 传输层**（`task-129`）
 *
 * 与 `cli/mobile-client-smoke.ts` 里的 **node:http 传输并列**；**同一个客户端代码靠注入切换**
 * （`createMobileClient({ transport })`）⇒ **本模块不依赖任何 Node 内置**，只要求宿主有 `fetch`。
 *
 * ## 安全口径（与 `C5` 同向）
 * - **只允许本机／局域网地址**（复用 `client.ts` 的 `isLocalOrPrivateBaseUrl`）；
 * - 传进来的公网形态 **构造期就抛**（`allowPublic` 仅供**负控制**用，默认关闭）；
 * - **不发任何隐式凭据**：只有调用方给的 headers 会被带上。
 *
 * ## 不引入新依赖
 * 只用**平台自带的 `fetch`**（WebView／现代浏览器都有）；没有 `fetch` ⇒ 构造期抛错。
 */
import { type MobileTransport } from './client.js';
/** `fetch` 的最小形状（**只为类型**；实现由宿主给，不引第三方）。 */
export interface FetchLike {
    (url: string, init: {
        readonly method: string;
        readonly headers: Readonly<Record<string, string>>;
        readonly body?: string;
    }): Promise<{
        readonly status: number;
        text(): Promise<string>;
    }>;
}
export interface FetchTransportOptions {
    /** **仅供负控制**：允许非本机/局域网地址（默认 `false`）。 */
    readonly allowPublic?: boolean;
}
/** 造一个 **fetch 传输**（浏览器／WebView）。 */
export declare function createFetchTransport(fetchImpl?: FetchLike, options?: FetchTransportOptions): MobileTransport;
