/**
 * adapters/http-post.ts —— **产品自己的 HTTP 客户端**(适配层;阶段 6)
 *
 * 用途:让**产品代码**（不是 curl／不是外部进程）真的发一次请求 —— 这是
 * `task-76` 第 5 项「产品 → 本地 `llama-server` 真联通」的取证基础。
 *
 * ★ 只做一次 POST，**不起定时器**（在途超时由 `core/model/sources` 侧的注入 `delay` 负责）。
 * ★ 失败只有一种表示:`reject`(错误原文保留,便于与 curl 产物区分)。
 * ★ 由宿主传入 `url`（解析成 host/port/path），**不在代码里写死端点**。
 */
import type { HttpPost } from './model-remote.js';
/** URL 的最小子集解析(够用即可;不做通用 URL 实现)。 */
export declare function parseHttpUrl(url: string): {
    host: string;
    port: number;
    path: string;
};
/** 造一个**产品自有**的 HTTP POST 能力(注入给 `createRemoteModel`)。 */
export declare function createHostHttpPost(): HttpPost;
/**
 * **产品自有的 HTTP GET**（`task-107` 追加：本机服务自测用；**不起定时器**）。
 * 与 POST 同源（同一个 `node:http` 客户端、同样的失败表示）。
 */
export declare function createHostHttpGet(): (url: string, headers?: Readonly<Record<string, string>>) => Promise<{
    readonly status: number;
    readonly body: string;
}>;
