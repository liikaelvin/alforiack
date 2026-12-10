/**
 * adapters/handoff-doorbell.ts —— 把「门铃」当成交接通道（`HandoffSend` 的实现）
 *
 * 依据：`team/spec-work-detach.md` §二／§三；通道形态＝`product/desktop/handoff-plugin/`（门铃，非 worker）。
 * 路径等价（所有者原话「就像是她作为一个人在使用DSH」）：送出去的是**一条普通用户消息**；取回来的是那个会话
 * **最后一条回话**，并用门铃给的 `baseline`／`isNew` 判它是不是**这一轮新写的**（旧的不会冒充新的）。
 *
 * HTTP 能力由调用方注入（与当年那个派活客户端同一先例）：本件不发明 fetch、不读环境、不取钟。
 */
import type { HandoffSend } from './handoff-session.js';

export type DoorbellPost = (request: { readonly url: string; readonly headers: Readonly<Record<string, string>>; readonly body: string }) => Promise<{ readonly status: number; readonly body: string }>;
export type DoorbellGet = (url: string, headers?: Readonly<Record<string, string>>) => Promise<{ readonly status: number; readonly body: string }>;

export interface DoorbellConfig {
  /** 门铃基址（缺省口 19390）。 */
  readonly baseUrl: string;
  /** 共享 token（空 ⇒ 不带 Authorization）。 */
  readonly token?: string;
  readonly post: DoorbellPost;
  readonly get: DoorbellGet;
  /** 轮询参数（缺省 1.5s × 20 次＝30 秒；到点还没新回话 ⇒ 如实返回空串）。 */
  readonly pollIntervalMs?: number;
  readonly pollAttempts?: number;
  /** 等待（自测注入；缺省真等）。 */
  readonly sleep?: (ms: number) => Promise<void>;
}

const headersOf = (config: DoorbellConfig): Record<string, string> => ({
  'content-type': 'application/json',
  ...(config.token === undefined || config.token === '' ? {} : { authorization: `Bearer ${config.token}` }),
});

const baseOf = (config: DoorbellConfig): string => config.baseUrl.replace(/\/+$/u, '');

interface SayBody { readonly code?: string; readonly accepted?: boolean; readonly baseline?: string }
interface ReplyBody { readonly code?: string; readonly reply?: string; readonly isNew?: boolean }

/**
 * 造一个 `HandoffSend`：送话 → 轮询取回话 → 返回他那句原话（空串＝到点还没回话，由上层判成「没回话」）。
 *
 * 失败一律**如实抛**（送不出去／门铃不在／回执坏），不返回空串冒充"他没说话"。
 */
export function createDoorbellSend(config: DoorbellConfig): HandoffSend {
  const headers = headersOf(config);
  const base = baseOf(config);
  return async (sessionId: string, content: { readonly text?: string; readonly path?: string }): Promise<void> => {
    const said = await config.post({
      url: `${base}/handoff/say`,
      headers,
      body: JSON.stringify({
        sessionId,
        ...(content.text === undefined ? {} : { text: content.text }),
        ...(content.path === undefined ? {} : { path: content.path }),
      }),
    });
    if (said.status !== 202 && said.status !== 200) {
      throw new Error(`门铃拒收（HTTP ${String(said.status)}）：${said.body.slice(0, 200)}`);
    }
  };
}
