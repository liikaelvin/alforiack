/**
 * adapters/model-local-endpoint.ts —— **本地端点的 Llm 接线**（适配层；`task-57`）
 *
 * ## 为什么另起一个适配器（而不是用 `model-remote.ts`）
 * `createRemoteModel` **硬要求凭据**（环境变量缺 ⇒ `reject('missing-credential')`）；
 * 而本机 `llama-server`（`E:\local-ai\runtime\llama-server.exe`，llama.cpp **b11560**）
 * 自述 **no API key**、**仅监听 `127.0.0.1`** ⇒ 用远端适配器**必然失败**。
 * ⇒ 本文件是**同一端口契约（`ports/llm.ts` 的 `Llm`）下的另一个实现**：
 *   **本地、无凭据、OpenAI 兼容**。**不改既有导出语义**（新增文件，不动 `model-remote.ts`）。
 *
 * ## 边界（团队构造 · 文档未载）
 * - 端点形状（`POST /v1/chat/completions`、`choices[0].message.content`）＝**OpenAI 兼容惯例**；
 *   本库文档未载本地端点形态 ⇒ **标团队构造**。
 * - **不发 `authorization` 头**（本地服务无鉴权）；若将来端点要鉴权，**另立单**，不在本文件里加开关。
 * - **不起定时器**：只在**发起前**检查 `request.deadline`（绝对截止时刻）；在途超时待裁（同 `model-remote`）。
 * - **HTTP 能力由宿主注入**（`adapters/http-post.ts` 的 `createHostHttpPost`），不在本文件里发明 `fetch`。
 * - **失败只有一种表示**：`Promise` reject（错误原文保留）。
 */

import { env } from 'node:process';

import type { SsePost } from './model/sse-post.js';

import type { Llm } from '../ports/llm.js';
import type { LlmRequest, LlmToolCall } from '../types/llm.js';
import type { HttpPost } from './model-remote.js';

export interface LocalEndpointConfig {
  /** 端点 URL（宿主给；如 `http://127.0.0.1:8085/v1/chat/completions`）。 */
  readonly url: string;
  /** 模型名（宿主给；本地服务通常忽略，仍按契约传）。 */
  readonly model: string;
  /** 注入的 HTTP 能力（**唯一外部依赖**）。 */
  readonly httpPost: HttpPost;
  /** 〔流式〕可选：能读 `text/event-stream` 的 POST（不给 ⇒ 不实现 `stream`，调用方退回 `complete`）。 */
  readonly ssePost?: SsePost;
  /** 毫秒墙钟（测量／截止检查用；由宿主给）。 */
  readonly nowMilliseconds: () => number;
  /** 可选：`max_tokens`（不传则不发该字段）。 */
  readonly maxTokens?: number;
  /** 可选：`temperature`（本地取证建议 0；不传则不发该字段）。 */
  readonly temperature?: number;
  /**
   * 〔R38〕可选：额外请求头（**唯一用途＝云端的 `authorization`**）。
   * 本地路不给 ⇒ 与改前逐字相同（只发 `content-type`，不发 `authorization`）。
   * ⚠️ 调用方只许把 `dsh-config.ts:readDshModelApiKey()` 的 key 拼进 `Authorization` 头；
   *    **不许打印、不许写日志／读数／错误消息**。
   */
  readonly headers?: Readonly<Record<string, string>>;
  /**
   * 〔T1〕**在途超时**（可选）：返回一个在 `milliseconds` 后 settle 的 Promise。
   * 给了 ⇒ 非流式调用与它赛跑，到绝对截止时刻就 reject（`deadline-exceeded(在途超时…)`），不再无限等；
   * 不给 ⇒ 与改前逐字相同（只在发起前检查）。SSE 那条本来就按 `deadlineEpochSeconds` 主动断开。
   */
  readonly delay?: (milliseconds: number) => Promise<void>;
}

/** 〔T1〕在途超时：`delay` 给了就与调用赛跑；没给 ⇒ 原样等（只在发起前检查截止时刻的旧口径）。 */
function settleWithDeadline<T>(call: Promise<T>, config: LocalEndpointConfig, deadlineMs: number): Promise<T> {
  if (config.delay === undefined) return call;
  return Promise.race([
    call,
    config.delay(Math.max(0, deadlineMs - config.nowMilliseconds())).then((): never => {
      throw new Error('deadline-exceeded(在途超时:已到绝对截止时刻)');
    }),
  ]);
}

/** 本地端点的模型适配器（**无凭据**；OpenAI 兼容）。 */
export function createLocalEndpointModel(
  config: LocalEndpointConfig,
): Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } {
  let lastUsage: { inputTokens: number; outputTokens: number; cacheReadInputTokens?: number } | null = null;
  const model: Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } = {
    takeUsage: () => lastUsage,
    async complete(request: LlmRequest): Promise<string> {
      lastUsage = null;
      const deadlineMs = request.deadline.epochSeconds * 1000; // 发起前检查绝对截止时刻（在途定时器由 settleWithDeadline 管）
      if (config.nowMilliseconds() >= deadlineMs) {
        throw new Error('deadline-exceeded(发起前即已过期)');
      }
      const payload: Record<string, unknown> = {
        model: config.model,
        messages: [
          { role: 'system', content: request.system },
          ...request.messages.map((message) => ({
            role: message.role,
            content: message.content,
            /* 〔多步〕assistant 的 tool_calls 与 tool 的 tool_call_id 必须原样带回（OpenAI 协议） */
            ...(message.toolCalls !== undefined && message.toolCalls.length > 0
              ? {
                /* 〔协议〕带工具调用的 assistant 消息，正文为空时用 null（OpenAI 形状；空串会被部分端点拒） */
                content: message.content === '' ? null : message.content,
                tool_calls: message.toolCalls.map((call) => ({ id: call.id, type: 'function', function: { name: call.name, arguments: call.arguments } })),
              }
              : {}),
            ...(message.toolCallId === undefined ? {} : { tool_call_id: message.toolCallId }),
          })),
        ],
        stream: false,
      };
      if (config.maxTokens !== undefined) payload['max_tokens'] = config.maxTokens;
      if (config.temperature !== undefined) payload['temperature'] = config.temperature;
      /* 〔思考等级〕给了才发 `reasoning_effort`（不给 ⇒ 请求体与改前逐字相同）。 */
      if (request.reasoningEffort !== undefined) payload['reasoning_effort'] = request.reasoningEffort;
      /* 〔工具直通车〕开了工具才发 tools（不给 ⇒ 请求体与改前逐字相同） */
      if (request.tools !== undefined && request.tools.length > 0) payload['tools'] = request.tools;

      /* 〔调试〕`PRODUCT_MODEL_DUMP=<path>` 时把这一次**实际送进模型**的请求写一份
       *（system ＋ messages），供人逐块看提示词。默认关，不影响生产。 */
      const dumpPath = env['PRODUCT_MODEL_DUMP'];
      if (typeof dumpPath === 'string' && dumpPath !== '') {
        try {
          const { appendFileSync, writeFileSync: writeOnce } = await import('node:fs');
          const body = `==== request ====\n${JSON.stringify(payload, null, 2)}\n`;
          void writeOnce;
          appendFileSync(dumpPath, body, 'utf8');
        } catch { /* dump 失败不许影响这一轮 */ }
      }
      const call = config.httpPost({
        url: config.url,
        // 本地路（`headers` 不给）：只发 content-type，不发 authorization（改前口径逐字不变）。
        // 〔R38〕云端路：`headers.authorization` 由调用方从 DSH 凭据取，只进这一处。
        headers: { 'content-type': 'application/json', ...config.headers },
        body: JSON.stringify(payload),
      });
      const response = await settleWithDeadline(call, config, deadlineMs);
      if (response.status < 200 || response.status >= 300) {
        /* 〔诊断〕带一段响应体：400/401 的原因（字段不合法／鉴权）在 body 里，只报状态码看不出问题。 */
        /* 〔思考等级〕端点若因为 `reasoning_effort` 拒收（400/422），错误里点名——不静默当"等级没生效"。 */
        const hint = request.reasoningEffort !== undefined && (response.status === 400 || response.status === 422)
          ? `（本请求带了 reasoning_effort=${request.reasoningEffort}：该端点可能不支持思考等级）`
          : '';
        throw new Error(`http-${response.status}${hint}：${String(response.body ?? '').slice(0, 300)}`);
      }
      const parsed: unknown = JSON.parse(response.body);
      lastUsage = extractUsage(parsed);
      // 〔⑤ 拒答标识〕把 finish_reason 交出去（调用方没给回调就什么都不做）
      // 〔测试入口〕`PRODUCT_FAKE_FINISH_REASON=refusal` 只在验证时用：让一次真实调用"被拒"，
      // 从而能在不造假内容、不动世界状态的前提下验证"收到拒绝之后我们怎么表现"。
      // 生产不设这个变量 ⇒ 与改前逐字相同。
      const fakeReason = typeof env['PRODUCT_FAKE_FINISH_REASON'] === 'string' ? env['PRODUCT_FAKE_FINISH_REASON'].trim() : '';
      if (request.onFinishReason !== undefined) {
        const reason = fakeReason !== '' ? fakeReason : finishReasonOf(parsed);
        if (reason !== null) request.onFinishReason(reason);
      }
      /* 〔工具直通车〕模型返回 tool_calls ⇒ 逐个交出（name/arguments 原样，解析归调用方） */
      if (request.onToolCalls !== undefined) {
        const calls = toolCallsOf(parsed);
        if (calls.length > 0) request.onToolCalls(calls);
      }
      return extractText(parsed);
    },
  };
  if (config.ssePost !== undefined) {
    const sse = config.ssePost;
    model.stream = async (request: LlmRequest, onDelta: (delta: string) => void, onReasoning?: (text: string) => void): Promise<string> => {
      lastUsage = null;
      if (config.nowMilliseconds() >= request.deadline.epochSeconds * 1000) throw new Error('deadline-exceeded(发起前即已过期)');
      const payload: Record<string, unknown> = {
        model: config.model,
        messages: [
          { role: 'system', content: request.system },
          ...request.messages.map((message) => ({
            role: message.role,
            content: message.content,
            /* 〔多步〕assistant 的 tool_calls 与 tool 的 tool_call_id 必须原样带回（OpenAI 协议） */
            ...(message.toolCalls !== undefined && message.toolCalls.length > 0
              ? {
                /* 〔协议〕带工具调用的 assistant 消息，正文为空时用 null（OpenAI 形状；空串会被部分端点拒） */
                content: message.content === '' ? null : message.content,
                tool_calls: message.toolCalls.map((call) => ({ id: call.id, type: 'function', function: { name: call.name, arguments: call.arguments } })),
              }
              : {}),
            ...(message.toolCallId === undefined ? {} : { tool_call_id: message.toolCallId }),
          })),
        ],
        stream: true,
      };
      if (config.maxTokens !== undefined) payload['max_tokens'] = config.maxTokens;
      if (config.temperature !== undefined) payload['temperature'] = config.temperature;
      /* 〔思考等级〕与 `complete` 同一口径：给了才发（流式那条说话路也吃它）。 */
      if (request.reasoningEffort !== undefined) payload['reasoning_effort'] = request.reasoningEffort;
      /* 〔调试〕同 `complete`：`PRODUCT_MODEL_DUMP` 指了就落一份本次真实请求（含流式那条说话路）。 */
      const dumpPathS = env['PRODUCT_MODEL_DUMP'];
      if (typeof dumpPathS === 'string' && dumpPathS !== '') {
        try {
          const { appendFileSync } = await import('node:fs');
          appendFileSync(dumpPathS, `==== request(stream) ====\n${JSON.stringify(payload, null, 2)}\n`, 'utf8');
        } catch { /* dump 失败不许影响这一轮 */ }
      }
      let text = '';
      let finishReason: string | null = null;
      await sse({
        url: config.url,
        headers: { ...config.headers },
        body: JSON.stringify(payload),
        deadlineEpochSeconds: request.deadline.epochSeconds,
        onData: (data) => {
          if (data === '[DONE]') return;
          let parsed: unknown;
          try { parsed = JSON.parse(data); } catch { return; } // 非 JSON 帧（心跳等）忽略
          const choices = (parsed as { choices?: unknown }).choices;
          if (!Array.isArray(choices) || choices.length === 0) return;
          const first = choices[0] as { delta?: { content?: unknown; reasoning_content?: unknown; reasoning?: unknown }; finish_reason?: unknown };
          // 〔memory-v2·R6〕**思维链**（`reasoning_content`／`reasoning`）：只交给 `onReasoning`，
          //   **不拼进 `text`**（台词只算 `content`）、不进页面显示（§10.6 思维链不给用户看）。
          const reasoning = first?.delta?.reasoning_content ?? first?.delta?.reasoning;
          if (typeof reasoning === 'string' && reasoning !== '') onReasoning?.(reasoning);
          const content = first?.delta?.content;
          if (typeof content === 'string' && content !== '') { text += content; onDelta(content); }
          if (typeof first?.finish_reason === 'string' && first.finish_reason !== '') finishReason = first.finish_reason;
        },
      });
      const fakeReason = typeof env['PRODUCT_FAKE_FINISH_REASON'] === 'string' ? env['PRODUCT_FAKE_FINISH_REASON'].trim() : '';
      const reason = fakeReason !== '' ? fakeReason : finishReason;
      if (reason !== null && request.onFinishReason !== undefined) request.onFinishReason(reason);
      return text;
    };
  }
  return model;
}

/** 从响应里取 finish_reason；没有就返回 null（不猜）。 */
function finishReasonOf(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first: unknown = choices[0];
  const reason = typeof first === 'object' && first !== null ? (first as { finish_reason?: unknown }).finish_reason : undefined;
  return typeof reason === 'string' && reason.trim() !== '' ? reason.trim() : null;
}

/** 从响应里取文本；**取不到即失败**（不猜）。 */
/** 〔工具直通车〕从响应里取 `tool_calls`（OpenAI 形状）；没有 ⇒ 空数组。 */
function toolCallsOf(payload: unknown): LlmToolCall[] {
  if (typeof payload !== 'object' || payload === null) return [];
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return [];
  const first: unknown = choices[0];
  const message = typeof first === 'object' && first !== null ? (first as { message?: unknown }).message : undefined;
  const raw = typeof message === 'object' && message !== null ? (message as { tool_calls?: unknown }).tool_calls : undefined;
  if (!Array.isArray(raw)) return [];
  const calls: LlmToolCall[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const record = item as { id?: unknown; function?: unknown };
    const fn = typeof record.function === 'object' && record.function !== null ? (record.function as { name?: unknown; arguments?: unknown }) : undefined;
    const name = fn !== undefined && typeof fn.name === 'string' ? fn.name : '';
    if (name === '') continue;
    calls.push({
      id: typeof record.id === 'string' ? record.id : '',
      name,
      arguments: fn !== undefined && typeof fn.arguments === 'string' ? fn.arguments : '{}',
    });
  }
  return calls;
}

function extractText(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) throw new Error('malformed-response');
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) throw new Error('malformed-response(无 choices)');
  const first: unknown = choices[0];
  const message = typeof first === 'object' && first !== null ? (first as { message?: unknown }).message : undefined;
  const content = typeof message === 'object' && message !== null ? (message as { content?: unknown }).content : undefined;
  if (typeof content === 'string') return content;
  /* 〔工具直通车〕只回工具调用、正文为 null ⇒ 文本按空串（话由下一轮说；这里不编造） */
  const calls = typeof message === 'object' && message !== null ? (message as { tool_calls?: unknown }).tool_calls : undefined;
  if (Array.isArray(calls) && calls.length > 0) return '';
  throw new Error('malformed-response(无 content)');
}

/** 从响应里取 token 用量；**没有就返回 `null`**（不估算）。 */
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
