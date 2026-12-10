/**
 * adapters/handoff-session.ts —— **交接的通道端口**（把话送进 DSH 里那个会话、把回话取回来）
 *
 * ## 为什么单独一件
 * `core/handoff.ts` 只管形状（会话 id、转述措辞、回话变成一条消息）；
 * **怎么真的送出去**取决于 DSH 那一侧给的入口。本件把入口收成**一个函数**：
 *
 * ```
 * HandoffSend = (sessionId, text) => Promise<string>   // 送去；回他的原话
 * ```
 *
 * ## 纪律
 * - **没有通道 ⇒ 抛点名错误**（`handoff-transport-missing`），不假装送到了、不返回空串当"他什么都没说"；
 * - 本件**不读环境变量**：通道由装配侧给（与 `worker` 那套的区别：那条链已按 DECISIONS #81 整体删除）；
 * - 通道形态由我们定（所有者 2026-11-28：「我不管你啥手段」），唯一硬约束是**路径等价**：
 *   **她就像一个人在用 DSH** —— 她说的那句话，到达那个会话的方式与"用户对它说话"同一个路径
 *   （一条普通用户消息）；它的回话，回到她这里的方式与"用户对她说话"同一个路径（一条 `role:'user'` 消息，
 *   太长就落文件给路径）。⇒ 选定＝**DSH 侧一个「门铃」薄桥**（只做送话／取回话，不带人格、不带 preset、
 *   不碰她的数据；实现排在收尾卡，接上后只是把 `HandoffSend` 填进来）。
 */
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { relayOf, type HandoffContent, type HandoffRequest } from '../core/handoff.js';

/** 通道缺口的错误码（给用户面只显示这一句，内部 reason 另存）。 */
export const HANDOFF_TRANSPORT_MISSING = 'handoff-transport-missing';

/** 把一句话送进那个会话，返回他的原话（空串＝他没说话，由 `handoffReplyMessageOf` 判成「没有回话」）。 */
export type HandoffSend = (sessionId: string, content: HandoffContent) => Promise<void>;

/** 通道缺口（没给 `send` 时抛出；用户面只该看到一句话）。 */
export class HandoffTransportError extends Error {
  readonly code: string;
  constructor(code: string, message: string) { super(message); this.code = code; this.name = 'HandoffTransportError'; }
}

/** 取通道：给了就用给的；没给 ⇒ 抛 `handoff-transport-missing`（不返回空实现）。 */
export function handoffSendOf(send: HandoffSend | undefined): HandoffSend {
  if (typeof send !== 'function') {
    throw new HandoffTransportError(HANDOFF_TRANSPORT_MISSING, `${HANDOFF_TRANSPORT_MISSING}：交接通道未配置——产品现在没有把话送进 DSH 会话的入口（不是"他已经回过了"）`);
  }
  return send;
}

/**
 * 跑一次交接：**只送不等**（所有者 2026-11-28：回信不是取来的，是 DSH 那边处理完后直接推过来的）。
 *
 * - 送去的是「字 或 位置」（二选一，校验在 `core/handoff.ts:checkedContentOf`）；
 * - 通道抛错／缺口 ⇒ 原样抛（调用方按 `HandoffTransportError` 分流，不许当"已经送到了"）；
 * - **不返回回话**：回话从产品自己的消息入口推进来，由那一侧处理。
 */
export async function relayHandoff(
  send: HandoffSend | undefined,
  request: HandoffRequest,
): Promise<{ readonly sessionId: string; readonly content: HandoffContent }> {
  const channel = handoffSendOf(send);
  const relay = relayOf(request);
  await channel(relay.sessionId, relay.content);
  return Object.freeze({ sessionId: relay.sessionId, content: relay.content });
}

/** 交接回话的落点（相对工作区根；与 `app/runtime/**` 其余件同口径）。 */
export const HANDOFF_SPILL_DIR = 'app/runtime/handoff';

/**
 * 把一段太长的回话写到盘上，返回**路径**（给消息用）。
 *
 * - 原子写（`.tmp` ＋ `rename`）；目录不在 ⇒ 建；
 * - 文件名＝`<sessionId>-<毫秒>.md`（`sessionId` 里的非法字符换成 `-`，不取随机数 ⇒ 可复现）；
 * - 写失败 ⇒ 抛（不返回路径，免得消息说"在文件里"而文件并不存在）。
 */
export function spillHandoffReply(
  text: string,
  sessionId: string,
  options: { readonly spillDir?: string; readonly nowMilliseconds?: () => number } = {},
): string {
  const dir = options.spillDir ?? HANDOFF_SPILL_DIR;
  const nowMs = options.nowMilliseconds === undefined ? Date.now() : options.nowMilliseconds();
  const safe = sessionId.replace(/[^A-Za-z0-9._-]/gu, '-');
  const file = join(dir, `${safe}-${String(nowMs)}.md`);
  mkdirSync(dir, { recursive: true });
  const temp = `${file}.tmp`;
  writeFileSync(temp, `${text}\n`, 'utf8');
  renameSync(temp, file);
  return file;
}


