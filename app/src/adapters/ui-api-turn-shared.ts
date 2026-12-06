/**
 * `ui-api-turn-shared.ts` —— **回合的公共小件**：工具块＋剧本行、本时段轮数、连发回放。
 */

import { daypartKeyOf } from '../core/subconscious/daypart.js';
import { MULTI_MESSAGE_MAX, splitMessages } from '../core/multi-message.js';
import { emitToolBlock } from './turn-progress.js';
// 〔UI-逻辑〕**聊天记录**：这一轮说过的话落一行（一档案一份 `app/runtime/chat-log.json`）。
//   写口是函数（不是路由）⇒ `WRITE_ACTIONS` 一字未动（仍恰 5 条）；读侧＝`GET /chat/log`。
import { readChatLines } from './chat-log-wire.js';
// 〔每轮时间快照〕一行的**唯一出处**＝`core/prompt/turn-reminder.ts:buildTurnReminder`（纯函数，不读钟）：
//   时刻由本层给（本轮 `roundAt`×1000，main 给的，不读墙钟），轮次由本层数（当前时段已聊轮数＋1）。
import { buildTurnReminder } from '../core/prompt/turn-reminder.js';
// 〔memory-v2·N2／R7〕行式剧本：工具调用一发生就写一行 `角色[工作：<工具标识>]`（发点收在本件，
// 不塞进 `turn-progress.ts`——那个文件逐字写着「只读：本件不写盘」，纪律不动）。
import { appendRecordLines } from './memory-record-file.js';
import { workRecordLineOf } from '../core/memory/record.js';

import type { TurnBundleData } from './ui-api-turn-types.js';

/**
 * 〔memory-v2·R7〕**工具块 ＋ 一行剧本**：谁要发工具块，就在这里发。
 *
 * 为什么包一层：`turn-progress.ts:emitToolBlock` 的文件头逐字写着「只读：本件不写盘」，
 * 那一条纪律不动；而所有者 2026-11-30 要求（`docs/memory-v2.md` §9.3 硬需求 2）
 * 「`memory.tidy`／`worker.dispatch`／`handoff`／写日记／检索命中，都要在当轮剧本里留一行
 * （带工具标识），不能只当页面动画」。
 * ⇒ 发块与落行在这一个出口配平：**发块的地方必然留行**，不需要每个调用点各记一次。
 *
 * 纪律：
 * - 只在 `started` 落行（一次调用一行；`done`／`failed` 是同一件事的收尾，不重复记）；
 * - 落行失败**不影响发块**（页面照旧）；失败原因写进 `log`，不抛给这一轮。
 */
export function emitToolBlockAndRecord(input: {
  readonly tool: string;
  readonly status: 'started' | 'done' | 'failed';
  readonly result?: string;
  readonly atEpochSeconds: number;
  readonly log?: (message: string) => void;
}): void {
  emitToolBlock({
    tool: input.tool,
    status: input.status,
    ...(input.result === undefined ? {} : { result: input.result }),
    atEpochSeconds: input.atEpochSeconds,
  });
  if (input.status !== 'started') return;
  try {
    appendRecordLines({ atEpochSeconds: input.atEpochSeconds, lines: [workRecordLineOf(input.tool)] });
  } catch (error) {
    input.log?.(`[memory-record] 工作行没落上（${input.tool}）：${error instanceof Error ? error.message : String(error)}`);
  }
}
/**
 * 〔每轮时间快照〕**本时段已聊轮数 ＋ 1**（`buildTurnReminder` 的 `turnIndex`；本件只数、不造）。
 *
 * 口径＝**既有读聊天记录的那一处**（`chat-log-wire.ts:readChatLines`，与提示词日志块同一个取料口）：
 * 与 `atSeconds` 落在**同一个时段键**（`daypartKeyOf`）里的那些 `who:'user'` 行＝他这一时段说过几轮。
 * 本轮那一条**还没写**（写口在出话之后）⇒ ＋1 就是本轮自己。
 *
 * 读不出（抛）⇒ 返回 `null`（⇒ 时间行只写日期／星期／时段，不写轮次；不拿 0／1 顶一句假的「本时段第 1 轮」）。
 */
export function daypartTurnIndexOf(atSeconds: number, input: { readonly chatFile?: string } = {}): number | null {
  try {
    const read = readChatLines(input.chatFile === undefined ? {} : { file: input.chatFile });
    const key = daypartKeyOf(atSeconds).key;
    const rounds = read.lines.filter((row) => row.who === 'user' && daypartKeyOf(row.at).key === key).length;
    return rounds + 1;
  } catch {
    return null;
  }
}
/**
 * 〔R99〕**重发回放**：缓存条目里带了 `messages` 就原样回放；R99 之前落的旧条目没有这一格
 * ⇒ 按同一规则（`core/multi-message.ts:splitMessages`）从 `reply.text` 拆一次，**不另造条数**。
 */
export function replayMessagesOf(previous: TurnBundleData): readonly string[] {
  const raw = (previous as unknown as { readonly messages?: unknown }).messages;
  if (Array.isArray(raw)) return Object.freeze(raw.filter((item): item is string => typeof item === 'string'));
  return splitMessages(previous.reply.text, MULTI_MESSAGE_MAX);
}
/**
 * 〔提示词分层·可观测〕进程实例指纹（模块加载时生成一次）。
 * 用途：响应/文件里带上它，就能判断「这句话是不是同一个进程答的」——
 * 旧服务进程一直占着端口时，新 dist 根本没被加载，读数当然不出现。
 */
export const UI_API_INSTANCE: string = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
