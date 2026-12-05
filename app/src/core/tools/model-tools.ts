/**
 * core/tools/model-tools.ts —— **角色主模型的工具直通车**（先读后写；只给字段/动作/内容）
 *
 * ## 所有者口径（2026-12-04，逐字）
 * 「负责角色的主模型。用工具。工具要做成直通车的方式，模型先读后写（必须先读！），
 *   工具调用模型只需要给出字段，动作，内容。」
 * 「模型能改变的是自己的主观认知，自己的日记，便签。改不了记忆。」
 *
 * ## 这一件的边界
 * - **纯调度**：不读写文件、不取时钟；时间 `at` 与四个动作的落地口都由调用方注入
 *   （`ToolDeps`）。文件怎么写归 `core/persist/store.ts` 的写入口，本件不碰 fs。
 * - **权限在工具表本身**：这里只有便签/认知这四个名字；**没有记忆工具**——
 *   所以「模型改不了记忆」不是运行时判断，是**根本没有那条路**。
 * - **先读后写**：`edit`/`delete`/`pin` 执行前必须先在 port 里读到目标条目；
 *   读不到 ⇒ 拒绝（点名「先读再写」），不做「猜一个 id 直接改」。
 *
 * ## 模型怎么表达一次调用
 * 回复里放一段标签围起来的 JSON（其余文字照常当她的话）：
 *
 * ```
 * [[tool]]{"tool":"note_write","args":{"text":"他说喜欢下雨。"}}[[/tool]]
 * ```
 *
 * 解析只认这一种形状：不是合法 JSON／不是已知工具／缺必填字段 ⇒ 逐条进 `rejected`，
 * 不猜、不降级、不把原文当调用。
 */

/** 模型能用的工具名（**只有这四个**；加记忆工具＝扩权限，必须走裁定）。 */
export const MODEL_TOOL_NAMES = ['edit_cognition'] as const;
export type ModelToolName = (typeof MODEL_TOOL_NAMES)[number];

export const isModelToolName = (value: unknown): value is ModelToolName =>
  typeof value === 'string' && (MODEL_TOOL_NAMES as readonly string[]).includes(value);

/** 一次调用（解析出来的原样）。 */
export interface ToolCall {
  readonly tool: string;
  readonly args: Readonly<Record<string, unknown>>;
}

/** 解析结果：能执行的与拒绝的，逐条分开（不静默丢）。 */
export interface ParsedCalls {
  readonly calls: readonly ToolCall[];
  readonly rejected: readonly string[];
}

const TOOL_BLOCK = /\[\[tool\]\]([\s\S]*?)\[\[\/tool\]\]/gu;

/** 从她的回复里抠出工具块；**其余文字不动**（那是她要说的话）。 */
export function parseToolCalls(reply: string): ParsedCalls {
  const calls: ToolCall[] = [];
  const rejected: string[] = [];
  for (const match of reply.matchAll(TOOL_BLOCK)) {
    const raw = (match[1] ?? '').trim();
    if (raw === '') { rejected.push('空的工具块'); continue; }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      rejected.push(`工具块不是合法 JSON：${raw.slice(0, 80)}`);
      continue;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) { rejected.push(`工具块不是对象：${raw.slice(0, 80)}`); continue; }
    const record = parsed as Record<string, unknown>;
    const tool = typeof record['tool'] === 'string' ? record['tool'].trim() : '';
    const args = typeof record['args'] === 'object' && record['args'] !== null && !Array.isArray(record['args'])
      ? (record['args'] as Record<string, unknown>)
      : {};
    if (tool === '') { rejected.push('工具块缺 tool'); continue; }
    calls.push({ tool, args });
  }
  return { calls, rejected };
}

/** 她把话说出口之后，工具块要从「说出来的话」里去掉（不让她自己念 JSON）。 */
export function stripToolBlocks(reply: string): string {
  /* 工具块整行拿掉后不留下空行：连续空行压成一个，首尾空白去掉 */
  return reply.replace(TOOL_BLOCK, '').replace(/[ \t]+\n/gu, '\n').replace(/\n{2,}/gu, '\n').trim();
}

/** 便签这一份数据的四个动作（由适配层注入，内部走写入口）。 */
export interface NoteToolPort {
  /** **先读**：读得到 ⇒ 条目；读不到 ⇒ `null`（不许猜）。 */
  readonly read: (id: string) => Readonly<Record<string, unknown>> | null;
  /** 列出现有便签（`note_list` 的落地口；只读）。 */
  readonly list: () => readonly Readonly<Record<string, unknown>>[];
  readonly write: (input: { readonly text: string; readonly about?: string; readonly pinned?: boolean }) => { readonly ok: boolean; readonly id?: string; readonly reason?: string };
  readonly edit: (id: string, patch: { readonly text?: string; readonly about?: string; readonly pinned?: boolean }) => { readonly ok: boolean; readonly reason?: string };
  readonly delete: (id: string) => { readonly ok: boolean; readonly reason?: string };
  readonly pin: (id: string, pinned: boolean) => { readonly ok: boolean; readonly reason?: string };
}

/**
 * 她**自己的认知**（`cognition.json` 的 `self` 槽位）——目前只有「名字」一格。
 *
 * 所有者 2026-12-05：「给她取了一个名字，想看看她会不会用工具修改自己的系统认知。」
 * 名字不是死档案（那是建档不变量，确认后不可改），而是她的自我陈述 ⇒ 归 `model:character` 写。
 */
export interface SelfCognitionPort {
  /** 先读：现在的自我认知里，她叫什么（没有 ⇒ `null`）。 */
  readonly readName: () => string | null;
  /** 写：把「我叫 name」写进自我认知（同 id 覆盖，不堆历史）。 */
  readonly setName: (name: string) => { readonly ok: boolean; readonly reason?: string };
}

export interface ToolDeps {
  /** 这一拍的时刻（来自请求/触发器；本件不读钟）。 */
  readonly at: number;
  readonly note: NoteToolPort;
  readonly self: SelfCognitionPort;
}

export interface ToolResult {
  readonly ok: boolean;
  readonly tool: string;
  readonly reason: string | null;
  readonly result: Readonly<Record<string, unknown>> | null;
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const idOfArg = (args: Readonly<Record<string, unknown>>): string => textOf(args['id']);

/**
 * **可改的类型**（所有者 2026-12-05：工具收敛成一个 `edit_cognition`，改哪一栏走参数）。
 *
 * - `note`：便签（她自己的东西）；
 * - `name`：她对自己的称呼（自我认知，不是死档案）；
 * **`memory` 不在表里** —— 改不了记忆是「没有这一格」，不是运行时判断。
 */
export const EDIT_COGNITION_TYPES = ['note', 'name'] as const;
export type EditCognitionType = (typeof EDIT_COGNITION_TYPES)[number];

/** 每种类型允许的动作（权限表：越权动作直接拒，不猜）。 */
const ALLOWED_ACTIONS: Readonly<Record<EditCognitionType, readonly string[]>> = {
  note: ['list', 'write', 'edit', 'delete', 'pin'],
  name: ['write'],
};

/**
 * 执行一次工具调用。
 *
 * 顺序固定：**认不认这个工具 → 类型/动作在不在权限表 → 参数够不够 → 先读 → 再写**。
 * 任一步不过 ⇒ `ok:false` 与原因；「先读再写」在这里是硬性的（读不到目标就不动）。
 */
export function executeTool(call: ToolCall, deps: ToolDeps): ToolResult {
  const refuse = (reason: string): ToolResult => ({ ok: false, tool: call.tool, reason, result: null });
  if (!isModelToolName(call.tool)) {
    return refuse(`不认识这个工具「${call.tool}」（只有一个：edit_cognition；记忆不在其中）`);
  }
  const args = call.args;
  const type = textOf(args['type']);
  const action = textOf(args['action']);
  if (!(EDIT_COGNITION_TYPES as readonly string[]).includes(type)) {
    return refuse(`type「${type}」不在可改范围（只收 ${EDIT_COGNITION_TYPES.join('／')}；记忆不在其中）`);
  }
  const allowed = ALLOWED_ACTIONS[type as EditCognitionType];
  if (!allowed.includes(action)) {
    return refuse(`type=${type} 不允许 action=${action}（允许 ${allowed.join('／')}）`);
  }

  /* 名字：她对自己的称呼（写进自我认知，不是死档案） */
  if (type === 'name') {
    const name = textOf(args['name']);
    if (name === '') return refuse('type=name 缺 name');
    const done = deps.self.setName(name);
    if (!done.ok) return refuse(done.reason ?? '写自己的名字被拒');
    return { ok: true, tool: call.tool, reason: null, result: { type, action, name } };
  }

  /* 便签：先读那一半（list）与四个写动作 */
  if (action === 'list') {
    const notes = deps.note.list().map((note) => ({
      id: typeof note['id'] === 'string' ? note['id'] : '',
      text: typeof note['text'] === 'string' ? note['text'] : '',
      about: typeof note['about'] === 'string' ? note['about'] : '',
      pinned: note['pinned'] === true,
    }));
    return { ok: true, tool: call.tool, reason: null, result: { type, action, notes } };
  }
  if (action === 'write') {
    const text = textOf(args['text']);
    if (text === '') return refuse('type=note action=write 缺 text');
    const about = textOf(args['about']);
    const pinned = args['pinned'] === true;
    const done = deps.note.write({ text, ...(about === '' ? {} : { about }), ...(pinned ? { pinned } : {}) });
    if (!done.ok) return refuse(done.reason ?? '写便签被拒');
    return { ok: true, tool: call.tool, reason: null, result: { type, action, id: done.id ?? null } };
  }

  /* edit／delete／pin 都必须**先读**：读不到目标就不动（先读后写是硬规矩） */
  const id = idOfArg(args);
  if (id === '') return refuse(`type=note action=${action} 缺 id`);
  const existing = deps.note.read(id);
  if (existing === null) return refuse(`先读再写：没有 id 为「${id}」的便签（改／删／置顶前必须先读到它）`);

  if (action === 'edit') {
    const patch: { text?: string; about?: string; pinned?: boolean } = {};
    if (args['text'] !== undefined) patch.text = textOf(args['text']);
    if (args['about'] !== undefined) patch.about = textOf(args['about']);
    if (args['pinned'] !== undefined) patch.pinned = args['pinned'] === true;
    if (Object.keys(patch).length === 0) return refuse('action=edit 没有要改的字段');
    const done = deps.note.edit(id, patch);
    if (!done.ok) return refuse(done.reason ?? '改便签被拒');
    return { ok: true, tool: call.tool, reason: null, result: { type, action, id } };
  }
  if (action === 'delete') {
    const done = deps.note.delete(id);
    if (!done.ok) return refuse(done.reason ?? '删便签被拒');
    return { ok: true, tool: call.tool, reason: null, result: { type, action, id } };
  }
  const done = deps.note.pin(id, args['pinned'] === true);
  if (!done.ok) return refuse(done.reason ?? '改置顶被拒');
  return { ok: true, tool: call.tool, reason: null, result: { type, action, id, pinned: args['pinned'] === true } };
}

/** 一批调用：逐个执行，任一失败只影响它自己（结果逐条回）。 */
export function executeTools(calls: readonly ToolCall[], deps: ToolDeps): readonly ToolResult[] {
  return calls.map((call) => executeTool(call, deps));
}
