/**
 * core/model/sse.ts —— **SSE 分帧 → 事件流**（M2 的「边显示」入口；纯字符串处理，无 IO）
 *
 * ## 为什么在 core/model
 * 云端路由的 `stream:true`（`app/data/model-routes.json` 的 `cloud-deepseek`）走 `text/event-stream`。
 * 「把字节流切成事件」是**纯解析**（不碰 socket、不碰盘、不取墙钟），与 `core/model/stream.ts` 的聚合闸成对：
 * 本件只负责「哪一段是一帧、这一帧说了什么」，**判定流是否完整／是否可落盘归 `stream.ts`**。
 *
 * ## 分帧口径（照 SSE 规范的最小实现，逐条可对拍）
 * - 行分隔：`\r\n`／`\n`／`\r` 三种都认；**半行留在缓冲里**（网络分片可以切在任意字节，含 CRLF 中间）。
 * - `data:` 开头的行 ⇒ 取「冒号后一个空格」之后的内容，多行 `data:` **用 `\n` 连接**（规范如此）。
 * - 空行 ⇒ **派发**当前帧；无 `data:` 的帧（纯注释／纯 `event:`）**不派发**。
 * - `:` 开头的行＝注释（含心跳），**忽略**。
 * - `event:`／`id:`／`retry:`／`:` 与 `data:` 同帧出现时只取 `data:`（本件不实现重连续传，未载不发明）。
 *
 * ## 帧内容 → 事件
 * - `data: [DONE]` ⇒ `{kind:'done'}`（**只有它算「流正常收尾」**）。
 * - `data: <JSON>`：OpenAI 兼容形状 `choices[0].delta.content`（字符串且非空）⇒ `delta`；
 *   出现 `error` 对象 ⇒ `error` 事件（码取 `model-stream-broken`，消息取服务端原文）；
 *   其它合法 JSON（如 `delta` 为空对象的角色帧／`finish_reason` 收尾帧）⇒ **不产事件**（不是错误，也不是 done）。
 * - `data: <非 JSON>` ⇒ 原样当 `delta` 文本（有服务端直接发纯文本；不猜、不丢）。
 *
 * ## 边界（如实登记）
 * - **不合成 `done`**：`end()` 只把半行缓冲冲出来，**绝不**替服务端补一个 `done`——
 *   否则「断流」会被伪装成「正常收尾」，M2 的闸就失效了。缺 `done` 由 `stream.ts` 判 `model-stream-broken`。
 * - **`done` 之后还有 delta 帧 ⇒ `error` 事件**（协议违例，不静默当正文）。本件按到达序看见每一帧，
 *   所以这条检查留在这里：`stream.ts` 收到 `done` 即收尾、不再向后拉（它的取舍见 `stream.ts` 文件头），
 *   `done` 之后的帧只有解码器能看见。
 * - 不解析 `retry:`／`id:`（重连与续传无依据）；不做 gzip／chunked 解码（那是 http 适配器的事）。
 */

import { MODEL_STREAM_BROKEN, type StreamEvent } from './stream.js';

/** 增量的 SSE 解码器：`push(拿到的一段文本)` → 本段能派发的事件。 */
export interface SseDecoder {
  /** 喂入**任意切分**的文本（可切在行中间、CRLF 中间）；返回本段凑满的帧所产事件（可能为空）。 */
  push(chunk: string): readonly StreamEvent[];
  /** 流结束：冲掉半行（若凑成完整帧则派发）。**不合成 `done`**。 */
  end(): readonly StreamEvent[];
}

/** 一行一条：`data:`／`data`（空）／其它。 */
function dataOfLine(line: string): string | null {
  if (!line.startsWith('data:')) return null;
  const rest = line.slice('data:'.length);
  // 规范：冒号后**一个**空格是分隔符，不算内容。
  return rest.startsWith(' ') ? rest.slice(1) : rest;
}

/** 一帧的 `data` 原文 → 事件（见文件头「帧内容 → 事件」）。 */
function eventsOfFrame(payload: string): readonly StreamEvent[] {
  if (payload === '[DONE]') return [{ kind: 'done' }];
  const trimmed = payload.trim();
  if (trimmed === '') return [];
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      // 声明是 JSON 却解不开 ⇒ 按断流报（不静默丢帧、不把坏 JSON 当正文）。
      return [{ kind: 'error', code: MODEL_STREAM_BROKEN, message: `SSE 帧声明是 JSON 但解析失败：${trimmed.slice(0, 120)}` }];
    }
    const bag = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    if (bag === null) return [];
    const error = bag['error'];
    if (typeof error === 'object' && error !== null) {
      const message = (error as Record<string, unknown>)['message'];
      return [{ kind: 'error', code: MODEL_STREAM_BROKEN, message: typeof message === 'string' ? message : JSON.stringify(error) }];
    }
    const choices = bag['choices'];
    const first: unknown = Array.isArray(choices) ? choices[0] : undefined;
    const delta = typeof first === 'object' && first !== null ? (first as Record<string, unknown>)['delta'] : undefined;
    const deltaBag = typeof delta === 'object' && delta !== null ? (delta as Record<string, unknown>) : null;
    // 〔memory-v2·R6〕**思维链**：`reasoning_content`（DeepSeek 系）与 `reasoning`（部分兼容实现）
    //   都认；它**不是台词**，出 `reasoning` 事件（不冒充 delta）。空的 reasoning 帧不产事件。
    //   同一帧**同时**带内容与思维链时，两个事件都出（顺序：先思维链、再台词）——不丢任何一个。
    const reasoning = deltaBag === null ? undefined : (deltaBag['reasoning_content'] ?? deltaBag['reasoning']);
    const content = deltaBag === null ? undefined : deltaBag['content'];
    const events: StreamEvent[] = [];
    if (typeof reasoning === 'string' && reasoning !== '') events.push({ kind: 'reasoning', text: reasoning });
    if (typeof content === 'string' && content !== '') events.push({ kind: 'delta', text: content });
    return events;
  }
  return [{ kind: 'delta', text: payload }];
}

/** 造一个增量解码器（每个连接一个，**有状态**）。 */
export function createSseDecoder(): SseDecoder {
  let buffer = '';
  let dataLines: string[] = [];
  let sawDone = false;
  const out: StreamEvent[] = [];

  /** 出事件：`done` 之后再来的 delta／reasoning 帧判协议违例（不静默变成正文）。 */
  const emit = (event: StreamEvent): void => {
    if (event.kind === 'done') {
      sawDone = true;
      out.push(event);
      return;
    }
    if (sawDone && (event.kind === 'delta' || event.kind === 'reasoning')) {
      out.push({
        kind: 'error',
        code: MODEL_STREAM_BROKEN,
        message: `done 之后还有 ${event.kind} 帧（协议违例）：${event.text.slice(0, 80)}`,
      });
      return;
    }
    out.push(event);
  };

  const dispatch = (): void => {
    if (dataLines.length === 0) return;
    const payload = dataLines.join('\n');
    dataLines = [];
    for (const event of eventsOfFrame(payload)) emit(event);
  };

  const feedLine = (line: string): void => {
    if (line === '') {
      dispatch();
      return;
    }
    if (line.startsWith(':')) return; // 注释／心跳
    const data = dataOfLine(line);
    if (data !== null) dataLines.push(data);
    // event:／id:／retry: 与其它未知字段：不参与本件的判定（帧派发只看空行）。
  };

  return {
    push(chunk: string): readonly StreamEvent[] {
      out.length = 0;
      buffer += chunk;
      for (;;) {
        const hit = /\r\n|\n|\r/u.exec(buffer);
        if (hit === null) break;
        // `…\r` 可能是被切开的 `\r\n`：留在缓冲里等下一段（否则会把一个换行拆成两个）。
        if (hit[0] === '\r' && hit.index === buffer.length - 1) break;
        const line = buffer.slice(0, hit.index);
        buffer = buffer.slice(hit.index + hit[0].length);
        feedLine(line);
      }
      return [...out];
    },
    end(): readonly StreamEvent[] {
      out.length = 0;
      if (buffer !== '') {
        // 尾字符是孤立的 `\r`（`\r\n` 被切断后没等到 `\n`）：它只是一个行分隔符，不算内容。
        const rest = buffer.endsWith('\r') ? buffer.slice(0, -1) : buffer;
        buffer = '';
        feedLine(rest);
      }
      // 半帧（有 data 但没等到空行）：按最后一帧派发——文本已经完整到达，只是缺尾空行。
      dispatch();
      return [...out];
    },
  };
}

/**
 * 便捷口：把**已有的整段 SSE 文本**解成事件数组（非流式回放／自测／冒烟脚本用）。
 * 与 `createSseDecoder()` 同源，不是第二套解析。
 */
export function decodeSse(body: string): readonly StreamEvent[] {
  const decoder = createSseDecoder();
  return [...decoder.push(body), ...decoder.end()];
}

/**
 * 把一段 SSE 响应体造成**异步事件源**（`runStream` 的 `source` 形状；逐帧 yield，切片可控）。
 * 用于「已拿到响应体、要按帧回放」的场合（冒烟／自测）；真流式由适配器按到达顺序 `push`。
 */
export async function* sseSource(body: string, sliceSize?: number): AsyncGenerator<StreamEvent> {
  const decoder = createSseDecoder();
  if (sliceSize === undefined || sliceSize <= 0) {
    for (const event of decoder.push(body)) yield event;
  } else {
    for (let at = 0; at < body.length; at += sliceSize) {
      for (const event of decoder.push(body.slice(at, at + sliceSize))) yield event;
    }
  }
  for (const event of decoder.end()) yield event;
}
