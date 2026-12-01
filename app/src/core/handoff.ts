/**
 * core/handoff.ts —— **三方交接**（她 → 该档案指定的 DSH 会话 → 回话）· 纯函数、零 I/O
 *
 * ## 口径（不在本件）
 * `team/spec-work-detach.md` §二／§三／§七 ＋ `team/DECISIONS-xinyun.md` #81：
 * - 三方各自独立（用户／她／那个会话里的 agent），**只靠说话传递**；
 * - 她先留一句（「你等一下，我找人帮帮忙。」）⇒ 平台把她要办的事**转述**过去；
 * - 对方的回话**作为一条消息进她的对话**（与用户说话同性质，可触发一轮）；
 * - 回话可以来回几轮；每个档案指定**自己的**那个会话；用哪个 agent 无所谓。
 *
 * ## 本件只做「形状」
 * 不读盘、不写盘、不取钟、不联网：会话 id 的取法、转述怎么措辞、回话怎么变成一条消息，
 * 全在这里；**真正把话送出去的通道**是 `adapters/handoff-session.ts` 的注入端口
 * （没有通道就抛点名错误，不假装送到了）。
 */

/**
 * 一次交接送过去的东西：**字 或 位置，二选一**（所有者 2026-11-28：
 * 「因为通道只传文字，文件或图片这种，两边都在电脑上，给个位置各自去读」）。
 */
export interface HandoffContent {
  readonly text?: string;
  readonly path?: string;
}

/** 一次交接：送去哪个会话、送什么。 */
export interface HandoffRelay {
  /** 档案指定的那个会话（DSH 里的 sessionId）。 */
  readonly sessionId: string;
  /** 要送过去的那一样（字或位置）。 */
  readonly content: HandoffContent;
}

/** 回话进入她对话时的形状（与「用户说了一句」同形：`role` 只有 user／assistant）。 */
export interface HandoffReplyMessage {
  readonly role: 'user';
  readonly content: string;
}

/** 转述的开头那句（给对面看的人话；不要求对面知道"她"是谁）。 */
export const HANDOFF_RELAY_PREFIX = '我这边想请你帮个忙：';

/** 转述的结尾那句（说明回话方式，免得对面写成长篇报告）。 */
export const HANDOFF_RELAY_TAIL = '办完之后，用一两句话告诉我结果就行。';

/** 回话进对话时的前缀（对面是谁，她读得到；用户看不到这一条，见规格 §一③）。 */
export const HANDOFF_REPLY_PREFIX = '（我找的人回话了）';

/**
 * 回话**能内联进消息**的字数上限（所有者 2026-11-28：「要是太长了就写进文件给路径让她读」）。
 * 超过它就必须落到文件、消息里只留路径＋开头一小段；**不静默截断**。
 */
export const HANDOFF_REPLY_INLINE_MAX = 1200;
/** 落文件时消息里保留的开头字数（她如今没有读文件的工具，这段是她能直接看见的部分）。 */
export const HANDOFF_REPLY_HEAD = 200;

/**
 * 从档案索引里取「该档案指定的会话 id」（`archives/index.json` 的 `list[*].handoffSessionId`）。
 *
 * - 档案不存在／没配／配了空串 ⇒ **`null`**（如实说「这个档案没指定人」，不编一个会话）；
 * - 索引形状坏 ⇒ 抛并点名（不静默当没配）。
 */
export function handoffSessionIdOf(index: unknown, archiveId: string): string | null {
  if (typeof index !== 'object' || index === null) throw new Error('[handoff] 档案索引不是对象');
  const list = (index as { list?: unknown }).list;
  if (!Array.isArray(list)) throw new Error('[handoff] 档案索引缺 list 数组');
  const row = list.find((item) => typeof item === 'object' && item !== null && (item as { id?: unknown }).id === archiveId);
  if (row === undefined) return null;
  const raw = (row as { handoffSessionId?: unknown }).handoffSessionId;
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') throw new Error(`[handoff] 档案 ${archiveId} 的 handoffSessionId 不是字符串：${JSON.stringify(raw)}`);
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * 组一次**转述**：她用自己的话说一遍要办的事。
 *
 * - `what`＝她要办的那件事（提示词意义上的"一句话说得清"）；
 * - `herLine`＝她留在界面上那句（可空；空了就只转述事由）——
 *   带上它是为了让对面知道"她是怎么跟用户交代的"，不改变要办的事。
 * - 两样都空 ⇒ 抛（不许转述一件没有内容的事）。
 */
export function handoffRelayTextOf(input: { readonly what: string; readonly herLine?: string }): string {
  const what = input.what.trim();
  if (what === '') throw new Error('[handoff] 转述内容为空：要办的事必须非空');
  const herLine = (input.herLine ?? '').trim();
  const lines = [`${HANDOFF_RELAY_PREFIX}${what}`];
  if (herLine !== '') lines.push(`（我跟他说的原话：「${herLine}」）`);
  lines.push(HANDOFF_RELAY_TAIL);
  return lines.join('\n');
}

/**
 * 把回话变成**一条消息**（进她的对话）。
 *
 * 空回话 ⇒ `null`（不造一条空消息、也不是"他说了空的"）；空白裁剪后原样保留正文。
 *
 * **太长就落文件**（所有者原话：「要是太长了就写进文件给路径让她读」）：
 * - 超过 {@link HANDOFF_REPLY_INLINE_MAX} 字 ⇒ 必须给 `spill`（把正文写到盘上、返回路径）；
 * - 没给 `spill` ⇒ **抛并点名**（不静默截断、也不悄悄只给开头）；
 * - 落文件后消息＝前缀 ＋「正文太长，写在 <路径>」＋开头 {@link HANDOFF_REPLY_HEAD} 字（她现在没有读文件的工具，
 *   这段是她能直接看见的部分）。
 */
export function handoffReplyMessageOf(
  reply: string,
  spill?: (text: string) => string,
): HandoffReplyMessage | null {
  const text = reply.trim();
  if (text === '') return null;
  const chars = [...text].length;
  if (chars <= HANDOFF_REPLY_INLINE_MAX) return Object.freeze({ role: 'user' as const, content: `${HANDOFF_REPLY_PREFIX}${text}` });
  if (typeof spill !== 'function') {
    throw new Error(`[handoff] 回话 ${String(chars)} 字，超过内联上限 ${String(HANDOFF_REPLY_INLINE_MAX)} 字，但没有给落文件的写入器（不静默截断）`);
  }
  const path = spill(text);
  if (typeof path !== 'string' || path.trim() === '') throw new Error('[handoff] 落文件没回路径：不许把正文丢了只说「太长了」');
  const head = [...text].slice(0, HANDOFF_REPLY_HEAD).join('');
  return Object.freeze({
    role: 'user' as const,
    content: `${HANDOFF_REPLY_PREFIX}（正文 ${String(chars)} 字太长，写在文件里了：${path.trim()}）开头是这样：${head}…`,
  });
}

/** 一次交接的完整入参（会话 id 已由调用方从档案配置取好）。 */
export interface HandoffRequest {
  readonly sessionId: string;
  /** 要送过去的那一样：字（她说的）或位置（文件／图片的绝对路径）。 */
  readonly content: HandoffContent;
}

/**
 * 校验「字 或 位置，二选一」：两个都给／都不给 ⇒ 抛并点名（不猜、不替她选）。
 * 给位置时必须是**绝对路径**（两边各自去读，相对路径没意义）。
 */
export function checkedContentOf(content: HandoffContent): HandoffContent {
  const text = typeof content.text === 'string' ? content.text.trim() : '';
  const path = typeof content.path === 'string' ? content.path.trim() : '';
  if (text !== '' && path !== '') throw new Error('[handoff] 字与位置只能给一个（通道只传文字与路径；两个都给等于没说清）');
  if (text === '' && path === '') throw new Error('[handoff] 字与位置至少给一个');
  if (path !== '' && !/^[A-Za-z]:[\\\\/]/u.test(path) && !path.startsWith('\\\\\\\\')) {
    throw new Error(`[handoff] 位置必须是绝对路径（两边各自去读）：${path}`);
  }
  return Object.freeze(text !== '' ? { text } : { path });
}

/** 组出 `HandoffRelay`（没配会话 ⇒ 抛点名错误：不许拿一个空 id 去敲门）。 */
export function relayOf(request: HandoffRequest): HandoffRelay {
  const sessionId = request.sessionId.trim();
  if (sessionId === '') throw new Error('[handoff] 这个档案没有指定会话（handoffSessionId 为空）⇒ 不派、如实说「我这边找不到人」');
  return Object.freeze({ sessionId, content: checkedContentOf(request.content) });
}

/**
 * 对面推回来的东西变成**一条消息**（进她的对话，与用户说话同路径）。
 *
 * - 字 ⇒ 前缀＋正文；太长（> {@link HANDOFF_REPLY_INLINE_MAX}）⇒ 必须给 `spill`（落文件、给路径）；
 * - 位置 ⇒ 前缀＋「东西在 <路径>」——**不读它、不搬字节**，两边都在同一台机器上，谁要谁自己去读。
 */
export function handoffInboundMessageOf(
  content: HandoffContent,
  spill?: (text: string) => string,
): HandoffReplyMessage | null {
  const picked = checkedContentOf(content);
  if (picked.path !== undefined) {
    return Object.freeze({ role: 'user' as const, content: `${HANDOFF_REPLY_PREFIX}（东西在这儿，你自己去读：${picked.path}）` });
  }
  return handoffReplyMessageOf(picked.text ?? '', spill);
}

