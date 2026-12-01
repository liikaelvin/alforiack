/**
 * clients/mobile/client.ts —— **手机端客户端 v0**（`task-117`；**纯 TypeScript、无框架依赖**）
 *
 * ## 它是什么
 * 「手机 App 连本机服务」的**客户端侧**：**只做两件事**——**配对拿 token**、**调既有接口**。
 * **传输入口注入**（`MobileTransport`）：PC 上用 `node:http` 适配器，手机外壳可换 `fetch`——
 * **本模块不 import 任何运行时**（不引框架、不引 Node 内置），因此**任何手机外壳都能嵌**。
 *
 * ## 契约（与 `team/spec-mobile-client.md` 同读）
 * - **鉴权**：`POST /handshake` 用**一次性配对码**换 **token**；其后每请求带 `Authorization: Bearer <token>`；
 * - **写入口只有 5 条**（既有路由，见 `declaredWrites()`）；
 * - **C1**：`presentSelf()` **只读**；客户端**不提供**任何"操作她"的方法；
 * - **C5**：`baseUrl` **必须**是本机／局域网（**客户端侧拒 `0.0.0.0`／公网形态的输入**）。
 */
/** 客户端**声明**的写入口（**只有这 5 条**；与 `adapters/ui-api.ts` 的 `WRITE_ACTIONS` 一致）。 */
export const MOBILE_CLIENT_WRITES = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
/**
 * **客户端"会调的读动作"清单**（`task-131` 消歧：**它与服务端 `READ_ACTIONS`／服务端 GET 路由集都不是同一个集合**）。
 * - 本清单＝**本客户端实际会发起**的只读调用（含后加的 `GET /pair/qr`＝配对前读"往哪连"）；
 * - **服务端 `ui-api.ts` 的 `READ_ACTIONS`**＝那边的**旧静态快照**（不含 `self/*` 与 `pair/qr`）；
 * - **权威**＝服务端路由表 ⇒ 判"服务端有没有某条 GET"时查路由表，**不要拿本清单当服务端清单**。
 */
export const MOBILE_CLIENT_READS = ['GET /health', 'GET /pair/qr', 'GET /present/self', 'GET /plugins', 'GET /state/self', 'GET /init/type', 'GET /init/conversion', 'GET /init/compose', 'GET /init/irreversible-notice', 'GET /init/radar'];
/** **本机／局域网**白名单（与 `adapters/local-service.ts` 的判据同向）。 */
export function isLocalOrPrivateBaseUrl(baseUrl) {
    const match = /^http:\/\/([^/:]+)(?::(\d+))?\/?$/u.exec(baseUrl);
    if (match === null)
        return false;
    const host = match[1];
    if (host === 'localhost')
        return true;
    if (/^127\./u.test(host))
        return true;
    if (/^10\./u.test(host) || /^192\.168\./u.test(host))
        return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./u.test(host))
        return true;
    return false;
}
const parse = (text) => {
    try {
        return JSON.parse(text);
    }
    catch {
        return text;
    }
};
/** 造一个客户端（**同一进程内可复用**；token 只存内存）。 */
export function createMobileClient(config) {
    if (!isLocalOrPrivateBaseUrl(config.baseUrl)) {
        // C5：**只连本机／局域网**（客户端侧就拒，避免连到公网形态）
        throw new Error(`baseUrl 必须是本机/局域网形态(http://127.0.0.1:PORT 或私网):${config.baseUrl}`);
    }
    const base = config.baseUrl.replace(/\/$/u, '');
    let sessionToken = null;
    const raw = async (method, path, headers, body) => config.transport.request({ method, url: `${base}${path}`, headers, ...(body === undefined ? {} : { body }) });
    const authHeaders = () => (sessionToken === null ? {} : { authorization: `Bearer ${sessionToken}` });
    const call = async (method, path, body) => {
        const headers = { ...authHeaders() };
        let payload;
        if (body !== undefined) {
            headers['content-type'] = 'application/json';
            payload = JSON.stringify(body);
        }
        const response = await raw(method, path, headers, payload);
        const parsed = parse(response.body);
        const result = response.status === 200 && typeof parsed === 'object' && parsed !== null ? parsed.result : parsed;
        return { status: response.status, result };
    };
    return {
        baseUrl: base,
        token: () => sessionToken,
        pair: async (code) => {
            const response = await raw('POST', '/handshake', { 'content-type': 'application/json', 'x-pairing-code': code }, '{}');
            const parsed = parse(response.body);
            const token = response.status === 200 && typeof parsed.sessionToken === 'string' ? parsed.sessionToken : null;
            if (token !== null)
                sessionToken = token;
            return { status: response.status, token };
        },
        initArchive: (blocks) => call('POST', '/init/archive', { blocks }),
        initCompile: () => call('POST', '/init/compile', {}),
        initRadar: () => call('GET', '/init/radar'),
        initConfirm: (atEpochSeconds) => call('POST', '/init/confirm', { atEpochSeconds }),
        turn: (text) => call('POST', '/turn', { sentence: text }),
        presentSelf: () => call('GET', '/present/self'),
        plugins: () => call('GET', '/plugins'),
        pairQr: () => call('GET', '/pair/qr'),
        declaredWrites: () => MOBILE_CLIENT_WRITES,
        declaredReads: () => MOBILE_CLIENT_READS,
    };
}
