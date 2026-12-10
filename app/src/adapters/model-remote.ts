/**
 * adapters/model-remote.ts —— **远端 API 接线**(适配层;阶段 6,本环境不执行)
 *
 * 出处:`team/spec-stage6.md` §3 ②(前置:网络可达、凭证走**环境变量**、
 * 超时策略由 core 定并以**绝对截止时刻**下传)。
 *
 * ★ **本环境不执行**:本机直连外网不通;凭证格式未载 ⇒ 本文件是**接线代码**,不是可用通路。
 * ★ **失败只有一种表示**:端口侧 `reject`(文本里的"错误"字样**不构成失败**)。
 * ★ **不起定时器**:只在**发起前**检查绝对截止时刻;在途超时的执行形态**待裁**(R4 零真实定时器)。
 * ★ 网络调用由宿主注入 `httpPost`(不在核心/适配层内发明 `fetch` 全局)。
 */

import { env } from 'node:process';

import type { Llm } from '../ports/llm.js';
import type { LlmRequest } from '../types/llm.js';

/** 宿主注入的 HTTP 能力(远端接线的唯一外部依赖)。 */
export interface HttpPost {
  (input: {
    readonly url: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly body: string;
  }): Promise<{ readonly status: number; readonly body: string }>;
}

export interface RemoteModelConfig {
  /** 端点 URL(宿主给)。 */
  readonly url: string;
  /** 模型名(宿主给)。 */
  readonly model: string;
  /** **凭证所在的环境变量名**(凭证本身从环境变量读;不在代码/文件里出现)。 */
  readonly credentialEnvName: string;
  /** 注入的 HTTP 能力。 */
  readonly httpPost: HttpPost;
  /** 毫秒墙钟(测量用;由宿主给)。 */
  readonly nowMilliseconds: () => number;
  /**
   * **注入的等待原语**(R4 口径:凡时间来源/等待/超时**必须走注入**)。
   * 省略 ⇒ **不做在途超时**(只在发起前检查绝对截止时刻)。
   */
  readonly delay?: (milliseconds: number) => Promise<void>;
}

/** 远端模型适配器(接线代码;**未在本环境验证**)。 */
export function createRemoteModel(config: RemoteModelConfig): Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } {
  let lastUsage: { inputTokens: number; outputTokens: number; cacheReadInputTokens?: number } | null = null;
  return {
    takeUsage: () => lastUsage,
    async complete(request: LlmRequest): Promise<string> {
      lastUsage = null;
      const deadlineMs = request.deadline.epochSeconds * 1000;
      if (config.nowMilliseconds() >= deadlineMs) {
        // ★ 失败只有一种表示:reject
        throw new Error('deadline-exceeded(发起前即已过期)');
      }
      const credential = env[config.credentialEnvName];
      if (credential === undefined || credential === '') {
        throw new Error(`missing-credential(环境变量 ${config.credentialEnvName} 未设置)`);
      }
      // ★ **在途超时走注入**(R4):未注入 `delay` ⇒ 不做在途超时(只有发起前检查)。
      const call = config.httpPost({
        url: config.url,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: 'system', content: request.system },
            ...request.messages.map((message) => ({ role: message.role, content: message.content })),
          ],
        }),
      });
      const response =
        config.delay === undefined
          ? await call
          : await Promise.race([
              call,
              config.delay(Math.max(0, deadlineMs - config.nowMilliseconds())).then((): never => {
                throw new Error('deadline-exceeded(在途超时:已到绝对截止时刻)');
              }),
            ]);
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`http-${response.status}`);
      }
      const parsed: unknown = JSON.parse(response.body);
      const text = extractText(parsed);
      lastUsage = extractUsage(parsed);
      return text;
    },
  };
}

/** 从响应里取文本(形状由端点定;**取不到即失败**,不猜)。 */
function extractText(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('malformed-response');
  }
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new Error('malformed-response(无 choices)');
  }
  const first: unknown = choices[0];
  const message = typeof first === 'object' && first !== null ? (first as { message?: unknown }).message : undefined;
  const content = typeof message === 'object' && message !== null ? (message as { content?: unknown }).content : undefined;
  if (typeof content !== 'string') {
    throw new Error('malformed-response(无 content)');
  }
  return content;
}

/** 从响应里取 token 用量;**没有就返回 `null`**(不估算)。 */
function extractUsage(payload: unknown): { inputTokens: number; outputTokens: number; cacheReadInputTokens?: number } | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const usage = (payload as { usage?: unknown }).usage;
  if (typeof usage !== 'object' || usage === null) return null;
  const prompt = (usage as { prompt_tokens?: unknown }).prompt_tokens;
  const completion = (usage as { completion_tokens?: unknown }).completion_tokens;
  if (typeof prompt !== 'number' || typeof completion !== 'number') return null;
  const details = (usage as { prompt_tokens_details?: unknown }).prompt_tokens_details;
  const detailCached = typeof details === 'object' && details !== null
    ? (details as { cached_tokens?: unknown }).cached_tokens
    : undefined;
  const cacheRead = (usage as { prompt_cache_hit_tokens?: unknown }).prompt_cache_hit_tokens
    ?? (usage as { cache_read_input_tokens?: unknown }).cache_read_input_tokens
    ?? (usage as { cached_tokens?: unknown }).cached_tokens
    ?? detailCached;
  return {
    inputTokens: prompt,
    outputTokens: completion,
    ...(typeof cacheRead === 'number' && Number.isFinite(cacheRead) ? { cacheReadInputTokens: cacheRead } : {}),
  };
}
