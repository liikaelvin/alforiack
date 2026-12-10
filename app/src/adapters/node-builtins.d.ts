/**
 * node-builtins.d.ts —— 阶段 1 的**最小** Node 内置模块声明
 *
 * 背景:`app/` 的离线依赖面**只有 TypeScript**(见 `app/package.json` 的 `devDependencies`,
 * 且 `app/tsconfig.json` 里 `"types": []`),**没有 `@types/node`**;
 * 而 CLI 宿主必须能读文件、写证据记录。
 * ⇒ 这里只声明**本阶段实际用到**的那几个形状,**不是**对 Node 类型的复刻。
 *
 * ⚠️ 若将来 `app/` 装了 `@types/node`,**本文件应删除**(否则会与之冲突)。
 */

declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function writeFileSync(path: string, data: string, encoding: 'utf8'): void;
  /** memory-v2 追加:行式剧本**追加**写(历史只往后接,不覆写;`adapters/memory-record-file.ts`)。 */
  export function appendFileSync(path: string, data: string, encoding: 'utf8'): void;
  /** 阶段 8 追加:场景留档目录。 */
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
  /** 阶段 9 追加:遍历核心源码树(只读,用于核心哈希)。 */
  export interface Dirent { readonly name: string; isDirectory(): boolean; isFile(): boolean }
  export function readdirSync(path: string, options: { withFileTypes: true }): readonly Dirent[];
  /** task-121 追加:删文件(清理负控制样本)。 */
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
  /** task-129 追加:删文件(token 过期后清理)。 */
  export function unlinkSync(path: string): void;
  /** task-163 追加:临时目录(起本机模型时放日志)。 */
  export function mkdtempSync(prefix: string): string;
  /** C3 追加:起服务前查模型文件在位(**只查存在性,不读 5GB 权重**)。 */
  export function existsSync(path: string): boolean;
}

/** 阶段 8 追加:路径拼接(场景留档)。〔R83〕追加 `resolve`:幅度表缓存的键要用绝对路径。 */
declare module 'node:path' {
  export function join(...parts: string[]): string;
  /** R83 追加:相对 → 绝对(缓存键;不解析符号链接之外的任何语义)。 */
  export function resolve(...parts: string[]): string;
  /** 〔一个软件〕路径分隔符(页面根目录越界判定要按平台拼)。 */
  export const sep: string;
}

/** task-139 追加:**本机网卡地址**(只用于"私网可达性"读数;不改任何监听规则)。 */
declare module 'node:os' {
  export interface NetworkInterfaceInfo {
    readonly address: string;
    readonly family: string;
    readonly internal: boolean;
  }
  export function networkInterfaces(): Record<string, readonly NetworkInterfaceInfo[] | undefined>;
  /** task-163 追加:系统临时目录。 */
  export function tmpdir(): string;
}

/**
 * `task-163` 追加：**子进程**（起停本机 `llama-server`；**隐藏窗口**由调用方传 `windowsHide`）。
 * ⚠️ 只给"模型可选"的**测试路径**用；**默认路径（stub）不需要它**。
 */
declare module 'node:child_process' {
  export interface SpawnOptions {
    readonly windowsHide?: boolean;
    readonly stdio?: 'ignore' | 'inherit' | 'pipe';
  }
  export interface ChildProcessLike {
    readonly stdout: { on(event: 'data', listener: (chunk: string) => void): void } | null;
    on(event: 'exit' | 'error', listener: (code?: number) => void): void;
  }
  export function spawn(command: string, args: readonly string[], options?: SpawnOptions): ChildProcessLike;
}

/** `task-163` 追加：**全局**（Node 自带；只声明用到的形状）。 */
declare const fetch: (url: string, init?: { readonly signal?: unknown; readonly method?: string; readonly headers?: Record<string, string>; readonly body?: string }) => Promise<{ readonly status: number; readonly text: () => Promise<string> }>;
declare const AbortSignal: { timeout(ms: number): unknown };
declare function setTimeout(handler: (value?: unknown) => void, ms: number): unknown;

/** 阶段 4 追加:锚点原文的 SHA-256(R-015 取证)。 */
declare module 'node:crypto' {
  export function createHash(algorithm: string): {
    update(data: string, encoding: 'utf8'): { digest(encoding: 'hex'): string };
    digest(encoding: 'hex'): string;
  };
  /** `T3` 追加:给用户消息造**唯一** `messageId`(只声明用到的形状;Node ≥14.17 自带)。 */
  export function randomUUID(): string;
}

declare module 'node:process' {
  export const argv: readonly string[];
  export function exit(code?: number): never;
  export const stdout: { write(chunk: string): boolean };
  export const stderr: { write(chunk: string): boolean };
  /** 阶段 6 追加:远端模型**凭证只从环境变量读**(凭证本身不落代码/文件)。 */
  export const env: Record<string, string | undefined>;
  /** 阶段 8 追加:工作目录(场景留档的目标路径解析)。 */
  export function cwd(): string;
}

/** 阶段 6 追加:**产品自有的 HTTP 客户端**(真联通取证;core 不用它)。 */
declare module 'node:http' {
  export interface IncomingMessage {
    statusCode?: number;
    /** task-107 追加:服务端读请求行与头。 */
    url?: string;
    method?: string;
    headers: Record<string, string | string[] | undefined>;
    on(event: 'data', handler: (chunk: string) => void): void;
    on(event: 'end', handler: () => void): void;
    /** task-107 追加:服务端请求流错误。 */
    on(event: 'error', handler: (error: Error) => void): void;
  }
  export interface ClientRequest {
    on(event: 'error', handler: (error: Error) => void): void;
    end(chunk: string): void;
  }
  export function request(
    options: { host: string; port: number; path: string; method: string; headers: Record<string, string> },
    callback: (response: IncomingMessage) => void,
  ): ClientRequest;

  /** task-107 追加:内嵌 HTTP 服务(只声明本单用到的形状)。 */
  export interface ServerResponse {
    writeHead(status: number, headers: Record<string, string>): void;
    end(payload?: string): void;
  }
  export interface Server {
    once(event: 'error', handler: (error: Error) => void): void;
    listen(port: number, host: string, callback: () => void): void;
    address(): { address: string; port: number } | string | null;
    close(callback: () => void): void;
  }
  export function createServer(handler: (request: IncomingMessage, response: ServerResponse) => void): Server;
}
