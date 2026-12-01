/**
 * core/handoff-line.ts —— 「找人」那一行的**执行**（送出去 ＋ 从台词里剔掉），以及**流式时的过滤**
 *
 * ## 为什么单独一件（而不留在循环里）
 * `core/retrieval-loop.ts` 只管「检索循环那条路」；可她的台词还有两条**不走循环**的路
 * （新路 `callModel`／旧路 `llm.complete`）。「找人」不属于检索 ⇒ 它得在这两条路上也能用，
 * 否则产品一旦没开检索循环（现状就是没开），`〔找人〕` 这行永远只是台词里的一行字。
 *
 * ## 三条纪律
 * - **只送不等**：送出去就完事（回话由门铃推回产品入口，见 `adapters/handoff-wire.ts` 的文件头）；
 * - **没端口 ⇒ 一个字都不动**（那行按普通台词留着：可见、不静默丢）；
 * - **送失败不影响这一轮**：原因进 `gap`，台词照说。
 */
import { HANDOFF_REQUEST_MARK, parseHandoffLines, withoutHandoffLines } from './handoff-request.js';
import type { HandoffContent } from './handoff.js';

/** 送信端口（形状与 `core/retrieval-loop.ts` 那一格一致；本件不读盘、不联网）。 */
export interface HandoffPort {
  readonly send: (sessionId: string, content: HandoffContent) => Promise<void>;
  readonly sessionId: string;
}

/** 一次「找人」执行的结果：剔掉标记行之后的台词 ＋ 真送出去几条 ＋ 缺口。 */
export interface HandoffDelivery {
  readonly line: string;
  readonly sent: number;
  readonly gap: string | null;
}

/** 空结果（没端口／没内容）＝原样那句台词。 */
const untouched = (text: string): HandoffDelivery => ({ line: text, sent: 0, gap: null });

/** 一轮最多送几条「找人」（所有者 2026-11-29 定：只留这一条上限，别的开关都不要）。 */
export const HANDOFF_MAX_PER_TURN = 1;

/**
 * 把台词里的 `〔找人〕…` 送出去，并把它从那句台词里剔掉。
 *
 * - 端口没给 ⇒ 原样返回（**不解析**：那几行还是她的台词）；
 * - 解不出来的行（空正文等）⇒ 进 `gap`（第一条原因），台词里照旧剔掉；
 * - **一轮最多送 {@link HANDOFF_MAX_PER_TURN} 条**（多出来的行照样从台词里剔掉，并进 `gap` 说清）；
 * - 某条抛 ⇒ 记 `gap`，台词照说。
 */
export async function deliverHandoffOf(port: HandoffPort | undefined, text: string): Promise<HandoffDelivery> {
  if (port === undefined || text === '') return untouched(text);
  const asked = parseHandoffLines(text);
  if (asked.requests.length === 0 && asked.rejected.length === 0) return untouched(text);
  let sent = 0;
  let gap: string | null = asked.rejected.length > 0 ? asked.rejected[0].reason : null;
  const extra = asked.requests.length - HANDOFF_MAX_PER_TURN;
  if (extra > 0) gap = `一轮最多送 ${String(HANDOFF_MAX_PER_TURN)} 条找人请求；多出来的 ${String(extra)} 条没送（只送第一条）`;
  for (const one of asked.requests.slice(0, HANDOFF_MAX_PER_TURN)) {
    try {
      await port.send(port.sessionId, one.content);
      sent += 1;
    } catch (error) {
      gap = error instanceof Error ? error.message : String(error);
    }
  }
  return { line: withoutHandoffLines(text).trim(), sent, gap };
}

/** 可能的标记行开头（行首空白不算；空串⇒还看不出来，先留着）。 */
function mayBecomeMark(pending: string): boolean {
  const trimmed = pending.replace(/^\s+/u, '');
  if (trimmed === '') return true;
  return HANDOFF_REQUEST_MARK.startsWith(trimmed) || trimmed.startsWith(HANDOFF_REQUEST_MARK);
}

/** 增量过滤器：`push` 喂模型增量，`flush` 在结束时补最后一段。 */
export interface HandoffDeltaFilter {
  readonly push: (delta: string) => void;
  readonly flush: () => void;
  /** 到现在为止**被吞掉**的行（读数／自检用；只收标记行原文）。 */
  readonly dropped: () => readonly string[];
}

/**
 * 〔流式〕逐字显示时**先把「找人」那行藏住**：不让用户看见协议标记，也不让它在页面上闪一下。
 *
 * 做法：只多留「有可能是标记行开头」的那一小段（`〔`、`〔找`、`〔找人`、`〔找人〕…`），其余立即放行；
 * 完整一行到齐（遇上换行）后再判：是标记行 ⇒ 丢掉，不是 ⇒ 原样放行。
 * 结束时 `flush`：剩下那段若不是标记行就放出去（否则台词最后一截会丢）。
 */
export function handoffDeltaFilterOf(emit: (delta: string) => void): HandoffDeltaFilter {
  let pending = '';
  const dropped: string[] = [];
  const emitLine = (line: string): void => {
    if (line.trim().startsWith(HANDOFF_REQUEST_MARK)) { dropped.push(line); return; }
    emit(`${line}\n`);
  };
  return {
    push(delta: string): void {
      if (delta === '') return;
      pending += delta;
      for (;;) {
        const newline = pending.indexOf('\n');
        if (newline === -1) break;
        const line = pending.slice(0, newline);
        pending = pending.slice(newline + 1);
        emitLine(line);
      }
      if (pending !== '' && !mayBecomeMark(pending)) {
        emit(pending);
        pending = '';
      }
    },
    flush(): void {
      if (pending === '') return;
      const rest = pending;
      pending = '';
      if (rest.trim().startsWith(HANDOFF_REQUEST_MARK)) { dropped.push(rest); return; }
      emit(rest);
    },
    dropped(): readonly string[] { return dropped; },
  };
}
