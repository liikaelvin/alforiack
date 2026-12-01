/**
 * core/idle/reply.ts —— **她那一句 JSON 的解析与校验**（空闲循环 · 纯函数 · 零 I/O）
 *
 * 口径：`team/spec-idle-loop.md` §一 末段（逐字）：
 * ```
 * 回答用这个形状（只这一个 JSON，不要别的话）：
 * {"action":"message|diary|none","messages":["…"],"diary":"…"}
 *   action=message ⇒ 只填 messages（1–3 条，每条一句话以内的量）
 *   action=diary   ⇒ 只填 diary（一段，不超过 200 字）
 *   action=none    ⇒ 两个都空
 * ```
 *
 * ## 本件的判据（不猜、不圆场）
 * - **只认 JSON**：先从模型输出里截「第一个 `{` 到最后一个 `}`」再 `JSON.parse`；
 *   截不出来／parse 失败 ⇒ `{ok:false, reason}`（**不**把整段当台词、**不**猜她本来想说什么）；
 * - `action` 只认三个值；`message` ⇒ 1–3 条非空串、`diary` 必须空；`diary` ⇒ 非空且 ≤200 字、`messages` 必须空；
 *   `none` ⇒ 两个都空。**违规不悄悄改**（例如 4 条不会自动并成 3 条：那是宿主替她改话），一律 `{ok:false}` 带原因；
 * - `{ok:false}` **不是异常**：主循环照实结束本轮（见 `core/idle/cycle.ts` 的 `stoppedBy:'unparsed'`）。
 *
 * 逐字/数值纪律：上限（3 条／200 字／三个动作）只在 `core/idle/limits.ts`，本件不另写数、不写默认值。
 */
import { IDLE_ACTIONS, IDLE_DIARY_MAX_CHARS, IDLE_MAX_MESSAGES } from './limits.js';
import type { IdleAction } from './limits.js';

/** 一次解析成功的结果。 */
export interface IdleReply {
  readonly action: IdleAction;
  /** `action='message'` 时的 1–3 条（去掉首尾空白；每条非空）。其余动作 ⇒ `[]`。 */
  readonly messages: readonly string[];
  /** `action='diary'` 时的正文；其余动作 ⇒ `''`。 */
  readonly diary: string;
  /** 模型原文（留档用，不改写）。 */
  readonly raw: string;
}

export type IdleParseResult =
  | { readonly ok: true; readonly reply: IdleReply }
  | { readonly ok: false; readonly reason: string; readonly raw: string };

const fail = (reason: string, raw: string): IdleParseResult => ({ ok: false, reason, raw });
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 码点长度（「200 字」按字算，不按 UTF-16 码元算）。 */
const charLength = (text: string): number => [...text].length;

/** 从输出里截 JSON 文本（第一个 `{` 到最后一个 `}`）；截不出 ⇒ `null`。 */
function jsonSlice(raw: string): string | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  return start < 0 || end <= start ? null : raw.slice(start, end + 1);
}

/** `messages` 归一：数组、每条必须是字符串、去首尾空白后非空。 */
function messagesOf(value: unknown): readonly string[] | string {
  if (!Array.isArray(value)) return 'messages 必须是数组';
  const rows: string[] = [];
  for (const [index, row] of value.entries()) {
    if (typeof row !== 'string') return `messages[${String(index)}] 必须是字符串`;
    const text = row.trim();
    if (text === '') return `messages[${String(index)}] 是空的（空气泡不算一条）`;
    rows.push(text);
  }
  return rows;
}

/**
 * 解析她的那一句 JSON。
 * 规则见文件头；**任何不合规都返回 `{ok:false}` 带原因**，不抛、不猜、不替她改条数。
 */
export function parseIdleReply(raw: string): IdleParseResult {
  if (typeof raw !== 'string') return fail(`模型输出不是字符串（收到 ${typeof raw}）`, String(raw));
  const slice = jsonSlice(raw);
  if (slice === null) return fail('输出里找不到 JSON（spec §一：只这一个 JSON，不要别的话）', raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(slice) as unknown;
  } catch (error) {
    return fail(`JSON 解析失败：${error instanceof Error ? error.message : String(error)}`, raw);
  }
  if (!isObject(parsed)) return fail('JSON 不是对象', raw);

  const action = parsed['action'];
  if (typeof action !== 'string' || !(IDLE_ACTIONS as readonly string[]).includes(action)) {
    return fail(`action 只认 ${IDLE_ACTIONS.join('／')}（实得 ${JSON.stringify(action) ?? 'undefined'}）`, raw);
  }
  const messages = messagesOf(parsed['messages'] ?? []);
  if (typeof messages === 'string') return fail(messages, raw);
  const diaryRaw = parsed['diary'] ?? '';
  if (typeof diaryRaw !== 'string') return fail('diary 必须是字符串', raw);
  const diary = diaryRaw.trim();

  if (action === 'none') {
    if (messages.length > 0) return fail('action=none 时 messages 必须空（spec §一）', raw);
    if (diary !== '') return fail('action=none 时 diary 必须空（spec §一）', raw);
    return { ok: true, reply: { action: 'none', messages: [], diary: '', raw } };
  }
  if (action === 'message') {
    if (messages.length === 0) return fail('action=message 时 messages 不许空', raw);
    if (messages.length > IDLE_MAX_MESSAGES) {
      return fail(`一批最多 ${String(IDLE_MAX_MESSAGES)} 条（实得 ${String(messages.length)} 条；不替她合并）`, raw);
    }
    if (diary !== '') return fail('action=message 时只填 messages，diary 必须空（spec §一）', raw);
    return { ok: true, reply: { action: 'message', messages, diary: '', raw } };
  }
  // action === 'diary'
  if (diary === '') return fail('action=diary 时 diary 不许空', raw);
  const chars = charLength(diary);
  if (chars > IDLE_DIARY_MAX_CHARS) {
    return fail(`日记不超过 ${String(IDLE_DIARY_MAX_CHARS)} 字（实得 ${String(chars)} 字；不替她截断）`, raw);
  }
  if (messages.length > 0) return fail('action=diary 时只填 diary，messages 必须空（spec §一）', raw);
  return { ok: true, reply: { action: 'diary', messages: [], diary, raw } };
}
