/**
 * adapters/chat-log-wire.ts —— **聊天记录**的读写口（一档案一份：`app/runtime/chat-log.json`）
 *
 * ## 为什么要有这一件
 * 页面此前只把这一轮的几行挂在 DOM 上：窗口一关、进程一换，说过的话就没了；
 * 「一个档案一个对话窗口」要求**切回来还能看到原来那些话** ⇒ 必须有一份落盘的聊天记录。
 *
 * ## 与既有落盘的边界（不新增服务端写入口）
 * - 写入发生在**已有的** `POST /turn` 内部（`adapters/ui-api.ts:turnHandler` 落断面之后一行），
 *   **不是**新路由、不并进 `WRITE_ACTIONS`（仍恰 5 条）；
 * - 读取是**只读** `GET /chat/log`（`adapters/ui-api-chat-log.ts`）。
 *
 * ## 三条纪律
 * 1. **只存这两样**：他说的原话、她说出来的那几条；不存内部读数、不存断面、不存日记正文。
 * 2. **不发明时刻**：`at` 由调用方给（产品的这一格＝装配里那只钟）；缺有限数 ⇒ 本行不落（不按 0 顶）。
 * 3. **写不成就说没写成**：本件返回 `written`／`total`／`file`；抛错由调用方决定怎么记账
 *    （`/turn` 里**不**因聊天记录写失败而让整轮 500：话已经说出口了）。
 *
 * ## 保留口径
 * 只留最近 {@link CHAT_LOG_MAX_LINES} 行（超出的从最旧删）。数值住在本件是**团队构造·待确认**：
 * 它只是显示用的截断，不参与任何判定（要改就改这一个常量）。
 */

import { existsSync, readFileSync } from 'node:fs';

import { submit, type StoreSpec } from '../core/persist/store.js';

/** 落点（与其它运行态同目录；一档案一份，靠运行时目录切换隔离）。 */
export const CHAT_LOG_FILE = 'app/runtime/chat-log.json';
/** 文件形状标记。 */
export const CHAT_LOG_SCHEMA = 'chat-log/v1';
/** 只留最近多少行（显示用截断；不参与判定）。 */
export const CHAT_LOG_MAX_LINES = 500;

/** 一行：谁、什么时候、说了什么。 */
export interface ChatLogLine {
  /** 时刻（epoch 秒，装配那只钟给的）。 */
  readonly at: number;
  /**
   * `user`＝他说的；`her`＝她说出来的；`teacher`＝她去请教的那位回的话
   * （〔DECISIONS #81〕所有者 2026-11-29：「多一个角色罢了。就像是个群聊」）。
   */
  readonly who: 'user' | 'her' | 'teacher';
  readonly text: string;
}

/** 一次读取的读数。 */
export interface ChatLogRead {
  readonly lines: readonly ChatLogLine[];
  readonly gaps: readonly string[];
  readonly source: string;
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** 一条形状合格的记录行（坏行丢进 `gaps`，不猜、不补）。 */
function lineOf(row: unknown, index: number, gaps: string[]): ChatLogLine | null {
  if (typeof row !== 'object' || row === null) { gaps.push(`第 ${String(index)} 行不是对象 ⇒ 丢`); return null; }
  const record = row as Record<string, unknown>;
  const at = record['at'];
  const who = record['who'];
  const text = record['text'];
  if (!isFiniteNumber(at)) { gaps.push(`第 ${String(index)} 行缺有限数 at ⇒ 丢`); return null; }
  if (who !== 'user' && who !== 'her' && who !== 'teacher') { gaps.push(`第 ${String(index)} 行 who 不是 user／her／teacher ⇒ 丢`); return null; }
  if (typeof text !== 'string' || text.trim() === '') { gaps.push(`第 ${String(index)} 行 text 为空 ⇒ 丢`); return null; }
  return { at, who, text };
}

/**
 * **读聊天记录**（只读；文件不在 ⇒ 空表，不是错误：新档案就是空的）。
 * 不做排序：写入本来就按时刻追加，读取原样返回（排一次序会让"谁说的下一句"这种同刻先后乱掉）。
 */
export function readChatLines(input: { readonly file?: string; readonly limit?: number } = {}): ChatLogRead {
  const file = input.file ?? CHAT_LOG_FILE;
  const gaps: string[] = [];
  if (!existsSync(file)) return { lines: [], gaps, source: file };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    gaps.push(`聊天记录读不出来（${file}）：${error instanceof Error ? error.message : String(error)}`);
    return { lines: [], gaps, source: file };
  }
  if (typeof parsed !== 'object' || parsed === null) { gaps.push(`${file} 不是对象 ⇒ 当空表`); return { lines: [], gaps, source: file }; }
  const raw = (parsed as Record<string, unknown>)['lines'];
  if (!Array.isArray(raw)) { gaps.push(`${file} 缺 lines 数组 ⇒ 当空表`); return { lines: [], gaps, source: file }; }
  const lines: ChatLogLine[] = [];
  raw.forEach((row, index) => {
    const line = lineOf(row, index, gaps);
    if (line !== null) lines.push(line);
  });
  const limit = input.limit;
  if (limit === undefined || !Number.isFinite(limit) || limit <= 0 || limit >= lines.length) return { lines, gaps, source: file };
  // limit 只从**最新**往回取（窗口显示最近几条），返回时仍按原顺序。
  return { lines: lines.slice(lines.length - Math.floor(limit)), gaps, source: file };
}

/** 一次写入的读数。 */
export interface ChatLogWrite {
  readonly written: number;
  readonly total: number;
  readonly file: string;
  readonly dropped: readonly string[];
}

/**
 * **追加一轮的话**（他的原话 ＋ 她说出来的几条）。
 *
 * - `at`：这一轮的时刻（epoch 秒）；非有限数 ⇒ **整轮不落**并写明原因（不按 0 顶）；
 * - `user`：他说的那句；空串＝这一轮没有他那条（不补空行）；
 * - `her`：她说出来的几条（空表＝这一轮她没说话，仍会落他那条）；
 * - 原子写：先写 `<file>.tmp` 再 `rename`（断电／崩溃不留半份）；
 * - 超出 {@link CHAT_LOG_MAX_LINES} 从最旧删。
 */
export function appendChatLines(input: {
  readonly at: number;
  readonly user?: string;
  readonly her?: readonly string[];
  /** 〔DECISIONS #81〕她去请教的那位回的话（群聊里的第三个角色）。 */
  readonly teacher?: string;
  readonly file?: string;
}): ChatLogWrite {
  const file = input.file ?? CHAT_LOG_FILE;
  if (!isFiniteNumber(input.at)) throw new Error(`[chat-log] at 必须是有限数（收到 ${String(input.at)}）⇒ 这一轮不落`);
  const incoming: ChatLogLine[] = [];
  const dropped: string[] = [];
  const teacher = typeof input.teacher === 'string' ? input.teacher.trim() : '';
  if (teacher !== '') incoming.push({ at: input.at, who: 'teacher', text: teacher });
  const user = typeof input.user === 'string' ? input.user.trim() : '';
  if (user !== '') incoming.push({ at: input.at, who: 'user', text: user });
  for (const text of input.her ?? []) {
    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (trimmed === '') { dropped.push('她说的一条是空串 ⇒ 不落'); continue; }
    incoming.push({ at: input.at, who: 'her', text: trimmed });
  }
  /* 写走**唯一入口**（core/persist/store.ts）：鉴权＝`system`、时间＝调用方给的 at、
   * 动作＝逐行 append、截断＝`maxEntries`、落盘＝原子写＋回读校验。 */
  const spec = chatLogStore(file);
  let total = readChatLines({ file }).lines.length;
  for (const line of incoming) {
    const result = submit(spec, { writer: 'system', at: input.at, action: 'append', entry: { ...line } });
    if (!result.ok) throw new Error(`[chat-log] 落行被拒：${result.reason ?? '未知原因'}`);
    total = result.total;
  }
  return { written: incoming.length, total, file, dropped };
}

/** 聊天记录的 store 登记（行式日志：不可寻址、只追加、按上限截断；写者只有系统）。 */
function chatLogStore(file: string): StoreSpec {
  return {
    file,
    schema: CHAT_LOG_SCHEMA,
    writers: ['system'],
    key: 'lines',
    appendNeedsId: false,
    maxEntries: CHAT_LOG_MAX_LINES,
    idOf: () => '',
    validate: (entry) => {
      if (!isFiniteNumber(entry['at'])) return 'at 必须是有限数';
      const who = entry['who'];
      if (who !== 'user' && who !== 'her' && who !== 'teacher') return 'who 只能是 user／her／teacher';
      const text = entry['text'];
      if (typeof text !== 'string' || text.trim() === '') return 'text 不能为空';
      return null;
    },
  };
}
