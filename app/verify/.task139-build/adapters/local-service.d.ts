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
export declare const UNAUTH_ROUTES: readonly string[];
/**
 * **私网前缀**（`task-144` 起**导出**，作为**唯一口径来源**；此前散在脚本里各写一套 ⇒ 出过"本机有无私网 IPv4"的分歧）。
 * 口径＝`10.`／`192.168.`／`172.16.`–`172.31.`（RFC1918）。
 */
export declare const PRIVATE_PREFIXES: string[];
/** **这个地址是不是私网地址**（`task-144` 追加：给"本机私网可达性"读数用，**与监听白名单同源**）。 */
export declare function isPrivateAddress(address: string): boolean;
/** 这个地址能不能监听（**只允许本机／私网**）。 */
export declare function isAllowedListenHost(host: string): boolean;
/** 一条路由（**只转发**：`handler` 必须指向盘上已有函数）。 */
export interface ServiceRoute {
    readonly method: 'GET' | 'POST';
    readonly path: string;
    readonly handler: (request: ServiceRequest) => unknown;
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
    address(): {
        readonly address: string;
        readonly port: number;
    } | null;
    close(): Promise<void>;
}
/**
 * 造一个本机服务并**开始监听**。
 * ⚠️ `host` 不在白名单 ⇒ **抛错**（绝不吞掉"想监听公网"这件事）。
 */
export declare function startLocalService(config: LocalServiceConfig): Promise<LocalService>;
