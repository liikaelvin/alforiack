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
/** 注入的传输能力（手机外壳可换成 `fetch`；本模块不依赖具体运行时）。 */
export interface MobileTransport {
    request(input: {
        readonly method: 'GET' | 'POST';
        readonly url: string;
        readonly headers: Readonly<Record<string, string>>;
        readonly body?: string;
    }): Promise<{
        readonly status: number;
        readonly body: string;
    }>;
}
/** 客户端**声明**的写入口（**只有这 5 条**；与 `adapters/ui-api.ts` 的 `WRITE_ACTIONS` 一致）。 */
export declare const MOBILE_CLIENT_WRITES: readonly string[];
/**
 * **客户端"会调的读动作"清单**（`task-131` 消歧：**它与服务端 `READ_ACTIONS`／服务端 GET 路由集都不是同一个集合**）。
 * - 本清单＝**本客户端实际会发起**的只读调用（含后加的 `GET /pair/qr`＝配对前读"往哪连"）；
 * - **服务端 `ui-api.ts` 的 `READ_ACTIONS`**＝那边的**旧静态快照**（不含 `self/*` 与 `pair/qr`）；
 * - **权威**＝服务端路由表 ⇒ 判"服务端有没有某条 GET"时查路由表，**不要拿本清单当服务端清单**。
 */
export declare const MOBILE_CLIENT_READS: readonly string[];
export interface CallResult {
    readonly status: number;
    /** 200 时＝服务端 `result`；否则＝错误体。 */
    readonly result: unknown;
}
export interface MobileClient {
    readonly baseUrl: string;
    /** **配对**：一次性码 → token（成功才有 token）。 */
    pair(code: string): Promise<{
        readonly status: number;
        readonly token: string | null;
    }>;
    token(): string | null;
    initArchive(blocks: Readonly<Record<string, unknown>>): Promise<CallResult>;
    initCompile(): Promise<CallResult>;
    initRadar(): Promise<CallResult>;
    initConfirm(atEpochSeconds: number): Promise<CallResult>;
    /** **对话一轮**（只呈现她的回答）。 */
    turn(text: string): Promise<CallResult>;
    /** **呈现她（C1）**：只读。 */
    presentSelf(): Promise<CallResult>;
    /** **装了什么看得见（D2）**：只读。 */
    plugins(): Promise<CallResult>;
    /** **配对信息**（`task-129`）：**只读、未鉴权**；只回白名单四字段（serviceId／hosts／handshakePath／protocolVersion）。 */
    pairQr(): Promise<CallResult>;
    declaredWrites(): readonly string[];
    declaredReads(): readonly string[];
}
export interface MobileClientConfig {
    /** 形如 `http://127.0.0.1:8085`（**仅本机／局域网**）。 */
    readonly baseUrl: string;
    readonly transport: MobileTransport;
}
/** **本机／局域网**白名单（与 `adapters/local-service.ts` 的判据同向）。 */
export declare function isLocalOrPrivateBaseUrl(baseUrl: string): boolean;
/** 造一个客户端（**同一进程内可复用**；token 只存内存）。 */
export declare function createMobileClient(config: MobileClientConfig): MobileClient;
