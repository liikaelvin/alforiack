/**
 * adapters/model/sse-post.ts —— **能读 `text/event-stream` 的 HTTP POST**（新增适配器，不动既有 `HttpPost`）
 *
 * 卡片要求（`t-mww82cib-041bqn` 第 2 条）：既有 `HttpPost` 只回整段 body；流式要一个**新注入口**。
 *
 * 形状（OpenAI 兼容 `POST /v1/chat/completions` + `stream: true`）：
 * ```
 * data: {"choices":[{"delta":{"content":"你"}}]}
 * data: {"choices":[{"delta":{"content":"好"}}]}
 * data: [DONE]
 * ```
 * 本件只负责"把每个 `data:` 帧交出去"，不认业务字段、不拼文本（那是模型适配器的事）。
 *
 * 纪律：
 * - 失败（非 2xx／连接断／超时）一律 reject；`onData` 抛错也照抛（不吞）；
 * - 到 `deadline.epochSeconds` 主动断开并 reject（超时归适配器执行，core 不碰定时器）；
 * - **不改** `http-post.ts`：两套能力并存，调用方按需注入。
 *
 * 类型说明：本仓的 `node:http`／`node:https` 类型声明是**最小集**（没有 `setEncoding`／`destroy` 等），
 * 所以这里按"事件发射器"的窄形状自声明，避免为签名去改全局 node 类型。
 */

import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

/** 解析 http(s) URL（`http-post.ts` 的 `parseHttpUrl` 只认 http://，这里自带一份极简版）。 */
function parseUrl(url: string): { secure: boolean; host: string; port: number; path: string } {
  const matched = /^(https?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/u.exec(url);
  if (matched === null) throw new Error(`sse-post: 不认识的 URL：${url}`);
  const secure = matched[1] === 'https';
  return { secure, host: matched[2] ?? '', port: matched[3] === undefined ? (secure ? 443 : 80) : Number(matched[3]), path: matched[4] ?? '/' };
}

export interface SsePostInput {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  /** 截止时刻（epoch 秒；到点断开并 reject）。 */
  readonly deadlineEpochSeconds?: number;
  /** 每个 `data:` 载荷（已裁掉 `data:` 前缀与首尾空白；`[DONE]` 也照交，由调用方决定停止）。 */
  readonly onData: (payload: string) => void;
}

export type SsePost = (input: SsePostInput) => Promise<{ readonly status: number }>;

/** 窄形状：只声明本件真正用到的成员。 */
interface Emitter {
  on(event: 'data' | 'end' | 'error' | 'close', listener: (payload?: unknown) => void): void;
  destroy(error?: Error): void;
}
interface Requester {
  (options: Record<string, unknown>, callback: (res: Emitter & { statusCode?: number }) => void): Emitter & { end(body?: string): void };
}

/** 主机侧实现：node:http／https 直连（https 需要 TLS，本仓类型最小集里没有，故按需强转）。 */
export const createHostSsePost = (): SsePost => async (input) => {
  const parsed = parseUrl(input.url);
  const secure = parsed.secure;
  const request = (secure ? httpsRequest : httpRequest) as unknown as Requester;
  const headers: Record<string, string> = { ...input.headers, 'content-type': 'application/json', accept: 'text/event-stream' };

  return await new Promise<{ readonly status: number }>((resolve, reject) => {
    let finished = false;
    const req = request({ host: parsed.host, port: parsed.port, path: parsed.path, method: 'POST', headers }, (res) => {
      const status = res.statusCode ?? 0;
      if (status < 200 || status >= 300) {
        res.on('end', () => undefined);
        finished = true;
        reject(new Error(`sse-post: HTTP ${String(status)}`));
        return;
      }
      /**
       * 〔2026-12-09 事故修复〕**必须跨块续解**：改前是 `String(chunk)`——它按 `buf.toString('utf8')`
       * 对**每个** chunk 单独解码，一个汉字被网络切在两块之间时，前后两半各自解不出来 ⇒ 落成 U+FFFD，
       * 台词里就出现「你意听」这种豆腐块（所有者实测：失忆场景第 4 句崩了两个字）。
       * `TextDecoder(..., {stream:true})` 会把不完整的多字节尾巴留在内部，下一块接着解。
       */
      /* 本仓 node 类型是最小集：`TextDecoder` 按形状从 globalThis 取（运行时 Node 自带）。 */
      const decoder = new (globalThis as unknown as {
        TextDecoder: new (label: string) => { decode: (chunk?: Uint8Array, options?: { stream?: boolean }) => string };
      }).TextDecoder('utf-8');
      let buffer = '';
      res.on('data', (chunk) => {
        buffer += typeof chunk === 'string' ? chunk : decoder.decode(chunk as Uint8Array, { stream: true });
        let index = buffer.indexOf('\n\n');
        while (index >= 0) {
          const frame = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          for (const line of frame.split('\n')) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            try { input.onData(trimmed.slice(5).trim()); } catch (error) { reject(error); return; }
          }
          index = buffer.indexOf('\n\n');
        }
      });
      res.on('end', () => {
        /* 收尾：把解码器里可能残留的尾巴补上（stream:true 的约定），再判断是否还有半帧。 */
        try { buffer += decoder.decode(); } catch { /* 尾巴不完整：按已解出的部分收 */ }
        if (!finished) { finished = true; resolve({ status }); }
      });
      res.on('error', (error) => { if (!finished) { finished = true; reject(error instanceof Error ? error : new Error(String(error))); } });
    });
    req.on('error', (error) => { if (!finished) { finished = true; reject(error instanceof Error ? error : new Error(String(error))); } });
    if (input.deadlineEpochSeconds !== undefined && Number.isFinite(input.deadlineEpochSeconds)) {
      const ms = Math.max(0, input.deadlineEpochSeconds * 1000 - Date.now());
      const timer = setTimeout(() => { if (!finished) { finished = true; reject(new Error('sse-post: 到截止时刻')); } try { req.destroy(new Error('deadline')); } catch { /* 已关 */ } }, ms);
      req.on('close', () => { (globalThis as unknown as { clearTimeout: (id: unknown) => void }).clearTimeout(timer); });
    }
    req.end(input.body);
  });
};
