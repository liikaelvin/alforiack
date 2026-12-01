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
import { isLocalOrPrivateBaseUrl } from './client.js';
/** 取宿主的 `fetch`（没有就抛；**不引入 polyfill**）。 */
function hostFetch() {
    const candidate = globalThis.fetch;
    if (typeof candidate !== 'function')
        throw new Error('本环境没有 fetch（浏览器/WebView 才有；Node 请用 node 传输）');
    return candidate;
}
/** 造一个 **fetch 传输**（浏览器／WebView）。 */
export function createFetchTransport(fetchImpl = hostFetch(), options = {}) {
    return {
        request: async (input) => {
            const base = input.url.split('?')[0];
            const origin = `${base.split('/').slice(0, 3).join('/')}`; // http://host:port
            if (options.allowPublic !== true && !isLocalOrPrivateBaseUrl(origin)) {
                // 负控制（不传 allowPublic）时，这里必须报错
                throw new Error(`fetch 传输只允许本机/局域网地址:${input.url}`);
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
