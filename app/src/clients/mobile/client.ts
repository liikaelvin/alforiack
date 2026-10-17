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
 * - **C5**：`baseUrl` **必须**是本机／局域网，**或**「隧道方给的域名」（`task-c2-mobile`）；**客户端侧仍拒 `0.0.0.0`／`::`／字面公网 IP**。
 *   *（`task-c2-mobile` 改后 · R-031）* **改前**＝守卫只认 `^http://` ＋ localhost／`127.`／`10.`／`192.168.`／`172.16-31.` ⇒ 隧道域名**构造期即拒**；
 *   **改后**＝放行 `https://` ＋ **隧道域名白名单**（`TUNNEL_HOST_SUFFIXES` ∪ `config.tunnelHosts`），其余照旧拒。
 *   ⚠️ 这是**手机端连隧道地址**的客户端侧最小放宽（红线①指服务侧监听，服务侧一行未动）：**字面公网 IP／`0.0.0.0`／`::` 仍拒**，
 *   **任意非白名单域名也仍拒**——白名单外的自持域名必须**显式**写进 `tunnelHosts`。
 */

/** 注入的传输能力（手机外壳可换成 `fetch`；本模块不依赖具体运行时）。 */
export interface MobileTransport {
  request(input: {
    readonly method: 'GET' | 'POST';
    readonly url: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly body?: string;
  }): Promise<{ readonly status: number; readonly body: string }>;
}

/** 客户端**声明**的写入口（**只有这 5 条**；与 `adapters/ui-api.ts` 的 `WRITE_ACTIONS` 一致）。 */
export const MOBILE_CLIENT_WRITES: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];

/**
 * **客户端"会调的读动作"清单**（`task-131` 消歧：**它与服务端 `READ_ACTIONS`／服务端 GET 路由集都不是同一个集合**）。
 * - 本清单＝**本客户端实际会发起**的只读调用（含后加的 `GET /pair/qr`＝配对前读"往哪连"）；
 * - **服务端 `ui-api.ts` 的 `READ_ACTIONS`**＝那边的**旧静态快照**（不含 `self/*` 与 `pair/qr`）；
 * - **权威**＝服务端路由表 ⇒ 判"服务端有没有某条 GET"时查路由表，**不要拿本清单当服务端清单**。
 */
export const MOBILE_CLIENT_READS: readonly string[] = ['GET /health', 'GET /pair/qr', 'GET /present/self', 'GET /plugins', 'GET /state/self', 'GET /self/diary', 'GET /init/type', 'GET /init/conversion', 'GET /init/compose', 'GET /init/irreversible-notice', 'GET /init/radar'];

export interface CallResult {
  readonly status: number;
  /** 200 时＝服务端 `result`；否则＝错误体。 */
  readonly result: unknown;
}

export interface MobileClient {
  readonly baseUrl: string;
  /** **配对**：一次性码 → token（成功才有 token）。 */
  pair(code: string): Promise<{ readonly status: number; readonly token: string | null }>;
  token(): string | null;
  initArchive(blocks: Readonly<Record<string, unknown>>): Promise<CallResult>;
  initCompile(): Promise<CallResult>;
  initRadar(): Promise<CallResult>;
  initConfirm(atEpochSeconds: number): Promise<CallResult>;
  /** **对话一轮**（只呈现她的回答）。`deadlineEpochSeconds` ＝ **宿主给的绝对截止时刻**（必填：服务端不发明默认值）。 */
  turn(text: string, deadlineEpochSeconds: number): Promise<CallResult>;
  /** **呈现她（C1）**：只读。 */
  presentSelf(): Promise<CallResult>;
  /** **装了什么看得见（D2）**：只读。 */
  plugins(): Promise<CallResult>;
  /** **配对信息**（`task-129`）：**只读、未鉴权**；只回白名单四字段（serviceId／hosts／handshakePath／protocolVersion）。 */
  pairQr(): Promise<CallResult>;
  /** **日记（可读）**（`task-151`）：`GET /self/diary`；**只读**。 */
  diary(): Promise<CallResult>;
  /** **不可逆提示**（`task-151`）：`GET /init/irreversible-notice`；**只读常量**。 */
  irreversibleNotice(): Promise<CallResult>;
  declaredWrites(): readonly string[];
  declaredReads(): readonly string[];
}

export interface MobileClientConfig {
  /** 形如 `http://127.0.0.1:8085`（本机／局域网），或隧道方给的域名 `https://xxx.trycloudflare.com`。 */
  readonly baseUrl: string;
  readonly transport: MobileTransport;
  /**
   * **隧道域名白名单**（`task-c2-mobile` 追加，**可选**）：**完全匹配**的域名列表（大小写不敏感）。
   * - 用途：自持域名（Cloudflare 具名隧道用自有域名时）**显式**登记；不登记 ⇒ 仍被拒（不放宽成"任意公网 hostname"）。
   * - **默认空**；内置白名单见 `TUNNEL_HOST_SUFFIXES`（免账号的快隧道域名，设计件 §1 第 2 行列的形态）。
   * - **不接受** IP 字面量：这里是**域名**清单。
   */
  readonly tunnelHosts?: readonly string[];
}

/**
 * **内置隧道域名白名单**（`task-c2-mobile`）：免账号快隧道 `*.trycloudflare.com`
 * （形态出处＝`app/reports/task-c2-remote-design.md` L17／L69「如 `*.trycloudflare.com`」，非自创）。
 */
export const TUNNEL_HOST_SUFFIXES: readonly string[] = ['.trycloudflare.com'];

/** **这个域名是不是隧道域名**（**内置后缀 ∪ 调用方显式登记的完全匹配域名**）。 */
export function isTunnelHostname(hostname: string, tunnelHosts: readonly string[] = []): boolean {
  const host = hostname.toLowerCase();
  if (TUNNEL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true;
  return tunnelHosts.some((entry) => host === entry.toLowerCase());
}

/**
 * **本机／局域网／隧道域名**白名单（与 `adapters/local-service.ts` 的**监听**判据同向；隧道那条是本单追加）。
 * - **放行**：`localhost`／`127.*`／私网段（`10.`／`192.168.`／`172.16-31.`）＋ **隧道域名**（`isTunnelHostname`）；
 * - **仍拒**：`0.0.0.0`／`::`／**字面公网 IP**／非 `http`·`https` 协议／白名单外域名／带路径或查询的输入。
 * - 隧道域名**只允许 `https`**（隧道方给的是 HTTPS 域名）；本机／私网两者都收（手机页历史上就是 `http://`）。
 */
export function isLocalOrPrivateBaseUrl(baseUrl: string, tunnelHosts: readonly string[] = []): boolean {
  const match = /^(https?):\/\/([^/:]+)(?::(\d+))?\/?$/u.exec(baseUrl);
  if (match === null) return false;
  const scheme = match[1];
  const host = match[2];
  const tunnel = isTunnelHostname(host, tunnelHosts);
  if (tunnel) return scheme === 'https';
  if (host === 'localhost') return true;
  if (/^127\./u.test(host)) return true;
  if (/^10\./u.test(host) || /^192\.168\./u.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./u.test(host)) return true;
  return false;
}

/**
 * **地址不通时的可见提示语**（`task-c2-mobile`；设计件 §3 第一条）：
 * 隧道域名与私网地址**成因不同**，不能共用「同一 WiFi？」那句（会把人带偏）。
 */
export function unreachableHint(baseUrl: string, tunnelHosts: readonly string[] = []): string {
  const match = /^(https?):\/\/([^/:]+)/u.exec(baseUrl);
  const host = match === null ? '' : match[2];
  if (host !== '' && isTunnelHostname(host, tunnelHosts)) {
    return `打不开隧道地址（${host}）：先看隧道程序还开着没／域名还对不对；再看电脑上的服务开着没。两种都会长得像"连不上"，日志区有原文`;
  }
  return '电脑地址对不对？电脑上的服务开着没？在家用私网地址、在外面填隧道给的公网域名';
}


const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/** 造一个客户端（**同一进程内可复用**；token 只存内存）。 */
export function createMobileClient(config: MobileClientConfig): MobileClient {
  if (!isLocalOrPrivateBaseUrl(config.baseUrl, config.tunnelHosts ?? [])) {
    // C5（task-c2-mobile 改后）：**本机／局域网，或隧道域名白名单里的 https 域名**（客户端侧就拒 `0.0.0.0`／`::`／字面公网 IP／白名单外域名）
    throw new Error(
      `baseUrl 必须是本机/局域网形态(http://127.0.0.1:PORT 或私网)，或是隧道域名白名单里的 https 域名(如 https://xxx.trycloudflare.com；自持域名要写进 config.tunnelHosts):${config.baseUrl}`,
    );
  }
  const base = config.baseUrl.replace(/\/$/u, '');
  let sessionToken: string | null = null;

  const raw = async (method: 'GET' | 'POST', path: string, headers: Record<string, string>, body?: string): Promise<{ status: number; body: string }> =>
    config.transport.request({ method, url: `${base}${path}`, headers, ...(body === undefined ? {} : { body }) });

  const authHeaders = (): Record<string, string> => (sessionToken === null ? {} : { authorization: `Bearer ${sessionToken}` });

  const call = async (method: 'GET' | 'POST', path: string, body?: unknown): Promise<CallResult> => {
    const headers: Record<string, string> = { ...authHeaders() };
    let payload: string | undefined;
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const response = await raw(method, path, headers, payload);
    const parsed = parse(response.body);
    const result = response.status === 200 && typeof parsed === 'object' && parsed !== null ? (parsed as { result?: unknown }).result : parsed;
    return { status: response.status, result };
  };

  return {
    baseUrl: base,
    token: () => sessionToken,
    pair: async (code: string) => {
      const response = await raw('POST', '/handshake', { 'content-type': 'application/json', 'x-pairing-code': code }, '{}');
      const parsed = parse(response.body) as { sessionToken?: unknown };
      const token = response.status === 200 && typeof parsed.sessionToken === 'string' ? parsed.sessionToken : null;
      if (token !== null) sessionToken = token;
      return { status: response.status, token };
    },
    initArchive: (blocks) => call('POST', '/init/archive', { blocks }),
    initCompile: () => call('POST', '/init/compile', {}),
    initRadar: () => call('GET', '/init/radar'),
    initConfirm: (atEpochSeconds) => call('POST', '/init/confirm', { atEpochSeconds }),
    // ★ 2026-10-16 裁定「所有时间严格与现实同步」:截止时刻**必由调用方给**(绝对时刻 ⇒ 服务端不发明默认值)
    turn: (text, deadlineEpochSeconds) => call('POST', '/turn', { sentence: text, deadlineEpochSeconds }),
    presentSelf: () => call('GET', '/present/self'),
    plugins: () => call('GET', '/plugins'),
    pairQr: () => call('GET', '/pair/qr'),
    // `task-151`：**只加只读**（写方法集合仍恰 5 条）
    diary: () => call('GET', '/self/diary'),
    irreversibleNotice: () => call('GET', '/init/irreversible-notice'),
    declaredWrites: () => MOBILE_CLIENT_WRITES,
    declaredReads: () => MOBILE_CLIENT_READS,
  };
}
