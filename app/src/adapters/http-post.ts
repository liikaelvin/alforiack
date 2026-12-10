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

import { request } from 'node:http';

import type { HttpPost } from './model-remote.js';

/** URL 的最小子集解析(够用即可;不做通用 URL 实现)。 */
export function parseHttpUrl(url: string): { host: string; port: number; path: string } {
  const match = /^http:\/\/([^/:]+)(?::(\d+))?(\/.*)?$/.exec(url);
  if (match === null) {
    throw new Error(`不支持的 URL(本适配器只处理 http://):${url}`);
  }
  const host = match[1];
  const port = match[2] === undefined ? 80 : Number(match[2]);
  const path = match[3] === undefined || match[3] === '' ? '/' : match[3];
  return { host, port, path };
}

/** 造一个**产品自有**的 HTTP POST 能力(注入给 `createRemoteModel`)。 */
export function createHostHttpPost(): HttpPost {
  return (input) =>
    new Promise((resolve, reject) => {
      const target = parseHttpUrl(input.url);
      const req = request(
        { host: target.host, port: target.port, path: target.path, method: 'POST', headers: input.headers },
        (response) => {
          let body = '';
          response.on('data', (chunk: string) => {
            body += chunk;
          });
          response.on('end', () => {
            resolve({ status: response.statusCode ?? 0, body });
          });
        },
      );
      req.on('error', (error: Error) => {
        // ★ 失败原文保留(可判「谁发的」:产品客户端的措辞与 curl 不同)
        reject(new Error(`product-http-error(${target.host}:${String(target.port)}) ${error.message}`));
      });
      req.end(input.body);
    });
}

/**
 * **产品自有的 HTTP GET**（`task-107` 追加：本机服务自测用；**不起定时器**）。
 * 与 POST 同源（同一个 `node:http` 客户端、同样的失败表示）。
 */
export function createHostHttpGet(): (url: string, headers?: Readonly<Record<string, string>>) => Promise<{ readonly status: number; readonly body: string }> {
  return (url, headers = {}) =>
    new Promise((resolve, reject) => {
      const target = parseHttpUrl(url);
      const req = request(
        { host: target.host, port: target.port, path: target.path, method: 'GET', headers: { ...headers } },
        (response) => {
          let body = '';
          response.on('data', (chunk: string) => {
            body += chunk;
          });
          response.on('end', () => {
            resolve({ status: response.statusCode ?? 0, body });
          });
        },
      );
      req.on('error', (error: Error) => {
        reject(new Error(`product-http-error(${target.host}:${String(target.port)}) ${error.message}`));
      });
      req.end('');
    });
}
