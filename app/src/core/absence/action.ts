/**
 * core/absence/action.ts —— **动作类留痕**：一句话，只记做了什么（B-24；`DECISIONS #66` ②）
 *
 * ## 所有者定稿（逐字）
 * 「记忆里面都放什么：1，对话。用户说的，角色说的。2，动作。没有对话的时候，她自己干的事情，不能没有留痕。
 *   就一句话：写了日记。或者去睡觉了。或者醒了，或者主动发了消息说（这个应该属于对话，但是多个前缀）。」
 *
 * ## 三种动作（唯一清单；**只此三句**，不扩写、不带内容）
 * | 动作 | 落盘那一句 | 什么时候写 |
 * |---|---|---|
 * | `diary` | `写了日记。` | 日记**执行完立刻**（`#66`「写了日记。」） |
 * | `sleep` | `去睡觉了。` | 世界发的作息入睡事件（`#57`） |
 * | `wake`  | `醒了。` | 世界发的作息醒来事件（`#57`） |
 *
 * **主动说话不写动作**：它属①对话，只是带 `origin:'idle'`（见 `trace.ts:ABSENCE_DIALOGUE_ORIGIN`）。
 *
 * ## 落盘形状：与既有记忆记录**同一份存储、同一读取器**，只多 `kind` 与 `origin`
 * 既有记忆记录（`core/memory/diary-write.ts` 写进 `memory.json:entries[]` 的那条日记条目）是
 * `{id, kind:'diary', tier, when, what, source, tokens}`。动作记录照同一支读者（`adapters/memory-store.ts:readMemoryLibrary`
 * ／`writeMemoryEntries`）落在**同一份 `entries[]`** 里，形状＝`{id, kind:'action', text, when, origin}`：
 * - `kind:'action'`（**新增的那一格**，与 `kind:'diary'` 并列）；
 * - `origin`（**新增的那一格**：`idle`＝空闲循环里干的／`catchup`＝补演里补的／`world`＝世界事件落的）；
 * - 其余两格沿用既有记忆记录：`id`（本件按「动作＋时刻」定，**同一动作同一刻只一条**）／`when`（时刻，与日记条目的 `when` 同义）。
 * - **不写正文**：`text` 只有上表那三句之一（`actionTraceText` 是唯一来源，调用方给不了别的字）。
 */

import type { AbsenceSourceRow } from './trace.js';

/** 动作记录在 `memory.json:entries[]` 里的 `kind` 值。 */
export const ACTION_RECORD_KIND = 'action';

/**
 * 四种动作（唯一清单；`actionTraceText` 只认这几个）。
 * 〔TASK-OFFLINE-GAP-ABSENCE〕第四种 `absence`＝离线空窗「当天没有对话内容，对方不在。」
 * （所有者 2026-12-07 改主意：不补演，只按天记缺席）。
 */
export const ACTION_KINDS = ['diary', 'sleep', 'wake', 'absence'] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

/** 动作 ⇒ 落盘那一句（唯一来源；**只有这四句**；第四句是空窗缺席）。 */
export const ACTION_TRACES: Readonly<Record<ActionKind, string>> = Object.freeze({
  diary: '写了日记。',
  sleep: '去睡觉了。',
  wake: '醒了。',
  absence: '当天没有对话内容，对方不在。',
});

/** 三种 `origin`（动作从哪条路上落的；**读侧不改判据**，只作留档）。 */
export const ACTION_ORIGINS = ['idle', 'catchup', 'world'] as const;
export type ActionOrigin = (typeof ACTION_ORIGINS)[number];

/**
 * **世界侧作息事件**的规则名（`#57`「世界侧说『她睡了/她醒了』，记忆侧只接收并记账」）。
 * 这两个信号名是既有约定；本件**只做映射**，
 * 不发信号、不注册分派（接线归装配层——与 B-23 同一条边界）。
 */
export const SCHEDULE_SIGNALS: Readonly<Record<'sleep' | 'wake', string>> = Object.freeze({
  sleep: 'world.sleep',
  wake: 'world.wake',
});

function fail(message: string): never {
  throw new Error(`[absence/action] ${message}`);
}

/** 动作 ⇒ 那一句话。不认识的 ⇒ **抛**（不许拿"随便一句话"冒充动作留痕）。 */
export function actionTraceText(action: unknown): string {
  const text = (ACTION_TRACES as Readonly<Record<string, string>>)[String(action)];
  if (text === undefined) fail(`不认识的动作为「${String(action)}」：只有 ${ACTION_KINDS.join('／')}（不猜、不扩写）`);
  return text;
}

/** 动作记录的 `id`：`act-<动作>-<时刻>`（**同一动作同一刻只一条** ⇒ 补演重跑不重记）。 */
export function actionRecordId(action: ActionKind, at: number): string {
  if (!Number.isInteger(at) || at < 0) fail(`动作时刻必须是非负整数秒（收到 ${String(at)}）：时刻由调用方给，本件不取钟`);
  return `act-${action}-${String(at)}`;
}

/** 一条动作记录的**全部字段**（形状见文件头；多出的键一格都没有）。 */
export interface ActionRecord {
  readonly id: string;
  readonly kind: typeof ACTION_RECORD_KIND;
  readonly text: string;
  readonly when: number;
  readonly origin: ActionOrigin;
}

/**
 * 造一条动作记录（**纯函数**：不写盘、不取钟）。
 * `origin` 缺省 ⇒ `idle`（本件的调用方 B-24 是空闲循环／补演那条路）；给了就必须是三个之一（不认识的抛）。
 */
export function actionRecordOf(input: {
  readonly action: ActionKind;
  readonly at: number;
  readonly origin?: ActionOrigin;
}): ActionRecord {
  const origin = input.origin ?? 'idle';
  if (!(ACTION_ORIGINS as readonly string[]).includes(origin)) fail(`不认识的 origin「${String(origin)}」：只有 ${ACTION_ORIGINS.join('／')}`);
  return {
    id: actionRecordId(input.action, input.at),
    kind: ACTION_RECORD_KIND,
    text: actionTraceText(input.action),
    when: input.at,
    origin,
  };
}

/** 世界侧信号名 ⇒ 动作（不是作息信号 ⇒ `null`：**别的世界事件不写动作留痕**）。 */
export function actionOfScheduleSignal(signalId: string): 'sleep' | 'wake' | null {
  for (const action of ['sleep', 'wake'] as const) {
    if (SCHEDULE_SIGNALS[action] === signalId) return action;
  }
  return null;
}

/* ── 读侧：一行记忆记录 ⇒ 一条痕迹来源行 ───────────────────────────────────────── */

/** 读侧一行的读数（`row` 缺 ⇒ `null` ＋ `reason` 点名为什么不算动作痕迹）。 */
export interface ActionRowReading {
  readonly row: AbsenceSourceRow | null;
  readonly reason: string | null;
}

/**
 * 一条记忆库 `entries[]` 行 ⇒ 痕迹来源行。
 * 判据（全部照形状，不猜）：`kind === 'action'`；`text` 非空字符串；`when` 是有限数。
 * 不满足 ⇒ `row:null` ＋ `reason`（调用方把它记进 `dropped`，**不静默当空**）。
 *
 * ⚠️ **这里只读 `text` 一格**——日记条目的 `what`（正文摘要）根本走不到这条路，所以「日记内容永不出现」
 * 是**结构性**的，不是靠过滤。
 */
export function actionSourceRowOf(entry: Readonly<Record<string, unknown>>): ActionRowReading {
  if (entry['kind'] !== ACTION_RECORD_KIND) return { row: null, reason: '不是动作记录（kind≠action）' };
  const text = entry['text'];
  if (typeof text !== 'string' || text.trim() === '') return { row: null, reason: '动作记录缺 text（不补空串）' };
  const when = entry['when'];
  if (typeof when !== 'number' || !Number.isFinite(when)) return { row: null, reason: '动作记录缺有限数 when（不按 0 顶）' };
  const origin = entry['origin'];
  return {
    row: { at: when, kind: 'action', text, ...(typeof origin === 'string' ? { origin } : {}) },
    reason: null,
  };
}
