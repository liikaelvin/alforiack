/**
 * node-https.d.ts —— **M1 追加的最小声明**（`node:https` ＋ 全局 `URL`）
 *
 * 背景：`app/tsconfig.json` 是 `"types": []`、`app/` 只装 TypeScript（无 `@types/node`），
 * 内置模块靠手写声明（既有 `app/src/adapters/node-builtins.d.ts`）。
 * 那份声明里**没有** `node:https`、也没有全局 `URL` ⇒ 云端 `https://` 路由写不出来。
 * 本文件是**本写域内**（`app/src/adapters/model/**`）的补充声明，**形状与既有的 `node:http`
 * 声明逐项同形**（`request(options, callback) -> ClientRequest`），不新造 API。
 *
 * ⚠️ 若将来 `app/` 装了 `@types/node`，本文件与该声明文件一起应删除（否则重复声明）。
 */

declare module 'node:https' {
  import type { ClientRequest, IncomingMessage } from 'node:http';

  export function request(
    options: { host: string; port: number; path: string; method: string; headers: Record<string, string> },
    callback: (response: IncomingMessage) => void,
  ): ClientRequest;
}

/** 全局 `URL`（只声明本单用到的形状：scheme 判定与 host／port／path 取数）。 */
declare class URL {
  constructor(input: string);
  readonly protocol: string;
  readonly hostname: string;
  readonly port: string;
  readonly pathname: string;
  readonly search: string;
}
