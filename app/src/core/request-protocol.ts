/**
 * core/request-protocol.ts —— **外部请求契约**（纯函数、零 I/O、零时钟）
 *
 * ## 口径（所有者 2026-12-07）
 * 「外部不直接动文件，只发标准请求；本机收到后按权限执行」。
 * - 外部（模型／UI／DSH 会话／插件）只交 `{id, actor, op, target, payload, requires?, idempotencyKey?, deadline?}`；
 * - **请求里没有文件路径**：`target` 是命名空间，`op` 是 read／write／list／delete；
 * - 权限在**本件**判一次：未知 target／op、只读目标被写、路径形状的 payload ⇒ 当场拒并点名（不回退、不猜）。
 *
 * ## 这一件不做什么
 * 不执行、不排队、不等待、不审计——那些在 `core/request-dispatch.ts`。
 * 本件只回答一个问题：**这条请求合不合法、翻成哪一次既有工具调用**。
 *
 * ## 为什么翻成「既有工具调用」
 * 模型四件工具（`edit_cognition`／`memory.recall`／`cognition.read`／`diary.read`）已经带权限表与
 * 「先读后写」；请求面若自己再写一套落盘，就是第二条写路（写入口会从 5 变 6）。所以写请求只允许翻成
 * `edit_cognition` 的那几个 type，读请求翻成三件只读工具——**权限仍由工具自己的表判**，这里只判范围。
 */
import type { ToolCall } from './tools/model-tools.js';

/** 谁在发请求（R5：审计里要能认出调用者）。 */
export const REQUEST_ACTORS = ['model', 'ui', 'dsh', 'plugin'] as const;
export type RequestActor = (typeof REQUEST_ACTORS)[number];

/** 动作（R2）。 */
export const REQUEST_OPS = ['read', 'write', 'list', 'delete'] as const;
export type RequestOp = (typeof REQUEST_OPS)[number];

/**
 * 命名空间（R2：**不是路径**）。`runtime`／`system` 之类**不在表里** ⇒ 任何请求都碰不到。
 *
 * `writable` 的口径（R3）：写只落既有工具写范围——认知层（`edit_cognition` 的 note／diary／self／user／
 * relation／… 那几个 type）；`memory`／`world`／`archive`／`settings`／`state` 只读。
 */
export const REQUEST_TARGETS = {
  memory: { ops: ['read', 'list'], tool: 'memory.recall', writable: false },
  diary: { ops: ['read', 'list'], tool: 'diary.read', writable: false },
  cognition: { ops: ['read', 'list', 'write', 'delete'], tool: 'cognition.read', writable: true },
  world: { ops: ['read'], tool: null, writable: false },
  archive: { ops: ['read', 'list'], tool: null, writable: false },
  settings: { ops: ['read'], tool: null, writable: false },
  state: { ops: ['read'], tool: null, writable: false },
} as const;
export type RequestTarget = keyof typeof REQUEST_TARGETS;

/** 失败码（R5：失败码可见）。 */
export const REQUEST_ERROR_CODES = [
  'bad-request', // 形状不对（缺 id／actor／op／target／payload 类型不对）
  'unknown-target', // target 不在命名空间表里
  'unknown-op', // op 不在取值域里
  'forbidden', // 目标存在但这个 op 不许（只读目标被写／写范围外）
  'path-in-payload', // payload 里出现文件路径／路径穿越
  'dependency-timeout', // requires 在 deadline 内没对齐
  'executor-rejected', // 执行器拒绝（工具权限表／缺数据源）
  'internal', // 执行器抛了
] as const;
export type RequestErrorCode = (typeof REQUEST_ERROR_CODES)[number];

/** 依赖声明（R4：调度器等到这些版本**对齐**再执行）。 */
export interface RequestRequirement {
  /** 版本键：`cache:<owner>`／`file:<相对路径>`／`seq`／`cursor`（由版本源解释，见 dispatch）。 */
  readonly key: string;
  /** 至少到这一版（缺省 1）。 */
  readonly minVersion?: number;
}

/** 一条请求（R1）。 */
export interface ExternalRequest {
  readonly id: string;
  readonly actor: RequestActor;
  readonly op: RequestOp;
  readonly target: string;
  readonly payload?: Readonly<Record<string, unknown>>;
  readonly requires?: readonly RequestRequirement[];
  readonly idempotencyKey?: string;
  /** 绝对截止时刻（epoch 秒）；缺省由调度器给。 */
  readonly deadline?: number;
}

/** 响应（R1）。 */
export interface ExternalResponse {
  readonly ok: boolean;
  readonly data: unknown;
  readonly receipt: string;
  readonly versions?: Readonly<Record<string, number>>;
  readonly error?: { readonly code: RequestErrorCode; readonly message: string };
}

/** 校验结论：合法 ⇒ 归一化请求＋它翻成的那次工具调用（只读目标 `tool:null` ⇒ 无执行器，由适配层答）。 */
export type RequestValidation =
  | { readonly ok: true; readonly request: ExternalRequest; readonly call: ToolCall | null }
  | { readonly ok: false; readonly code: RequestErrorCode; readonly message: string };

/** 失败响应（唯一的失败形状）。 */
export function requestErrorOf(code: RequestErrorCode, message: string): ExternalResponse {
  return { ok: false, data: null, receipt: `拒绝：${code}——${message}`, error: { code, message } };
}

/** 成功响应（唯一的成功形状）。 */
export function requestOkOf(data: unknown, receipt: string, versions?: Readonly<Record<string, number>>): ExternalResponse {
  return { ok: true, data, receipt, ...(versions === undefined ? {} : { versions }) };
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/**
 * payload 里有没有**文件路径形状**（R2：请求不拿路径）。
 *
 * 判的是**形状**而不是字面：盘符（`D:`／`D:\`）、绝对路径（以 `/` 或 `\` 开头）、
 * 路径穿越（任一段是 `..`）。普通正文里出现「3/5」这类斜杠不算路径（不以斜杠开头、没有 `..` 段）。
 * 另外：键名像路径（`path`／`file`／`dir`／`root`／`filename`）⇒ 无论值是什么都拒（那是要路径的写法）。
 */
const PATH_LIKE_KEYS = ['path', 'file', 'files', 'dir', 'directory', 'root', 'filename', 'filepath'] as const;
const PATH_SHAPE = /^[A-Za-z]:[\\/]/u;
const ABSOLUTE_SHAPE = /^[\\/]/u;
const TRAVERSAL = /(^|[\\/])\.\.([\\/]|$)/u;

export function pathLikeIn(value: unknown, key = ''): string | null {
  if (PATH_LIKE_KEYS.includes(key.toLowerCase() as (typeof PATH_LIKE_KEYS)[number])) return `键「${key}」是路径形状（请求里不许给文件路径）`;
  if (typeof value === 'string') {
    if (PATH_SHAPE.test(value)) return `值以盘符开头（${value.slice(0, 40)}）`;
    if (ABSOLUTE_SHAPE.test(value)) return `值以绝对路径分隔符开头（${value.slice(0, 40)}）`;
    if (TRAVERSAL.test(value)) return `值里有路径穿越（${value.slice(0, 40)}）`;
    return null;
  }
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const hit = pathLikeIn(item, `${key}[${String(index)}]`);
      if (hit !== null) return hit;
    }
    return null;
  }
  if (isRecord(value)) {
    for (const [childKey, childValue] of Object.entries(value)) {
      const hit = pathLikeIn(childValue, childKey);
      if (hit !== null) return hit;
    }
  }
  return null;
}

/** 目标表里这个 op 许不许（写另有一道：`writable`）。 */
function opAllowed(target: RequestTarget, op: RequestOp): boolean {
  return (REQUEST_TARGETS[target].ops as readonly string[]).includes(op);
}

/**
 * 校一条请求并翻成工具调用（R1／R2／R3／R8）。
 *
 * 翻法（**只翻、不猜**）：
 * - `memory` read/list ⇒ `memory.recall{keyword}`（payload.keyword 必填）；
 * - `diary` read/list ⇒ `diary.read{from,to,keyword}`（可选字段原样带）；
 * - `cognition` read/list ⇒ `cognition.read{part}`；
 * - `cognition` write/delete ⇒ `edit_cognition{type,action,...}`（type 必须是工具表里的那几栏；
 *   write ⇒ action=write／text；delete ⇒ action=delete／id；**先读后写仍由工具执行器判**）；
 * - `world`／`archive`／`settings`／`state` read ⇒ 没有工具可翻（`call:null`，由适配层只读作答）。
 */
export function validateRequest(raw: unknown): RequestValidation {
  if (!isRecord(raw)) return { ok: false, code: 'bad-request', message: '请求必须是对象' };
  const id = raw['id'];
  if (!isNonEmptyString(id)) return { ok: false, code: 'bad-request', message: '缺 id（非空字符串）' };
  if (id.length > 200) return { ok: false, code: 'bad-request', message: `id 太长（${String(id.length)} 字，上限 200）` };
  const actor = raw['actor'];
  if (!(REQUEST_ACTORS as readonly unknown[]).includes(actor)) {
    return { ok: false, code: 'bad-request', message: `actor 不认识：${JSON.stringify(actor ?? null)}（只收 ${REQUEST_ACTORS.join('／')}）` };
  }
  const op = raw['op'];
  if (!(REQUEST_OPS as readonly unknown[]).includes(op)) {
    return { ok: false, code: 'unknown-op', message: `op 不认识：${JSON.stringify(op ?? null)}（只收 ${REQUEST_OPS.join('／')}）` };
  }
  const target = raw['target'];
  if (!isNonEmptyString(target)) return { ok: false, code: 'bad-request', message: '缺 target（命名空间名，不是路径）' };
  if (!(target in REQUEST_TARGETS)) {
    return { ok: false, code: 'unknown-target', message: `target 不认识：${target}（只收 ${Object.keys(REQUEST_TARGETS).join('／')}；没有文件路径这种 target）` };
  }
  const named = target as RequestTarget;
  const payload = raw['payload'];
  if (payload !== undefined && !isRecord(payload)) {
    return { ok: false, code: 'bad-request', message: 'payload 必须是对象（可以省略）' };
  }
  const pathHit = pathLikeIn(payload ?? {}, 'payload');
  if (pathHit !== null) return { ok: false, code: 'path-in-payload', message: `请求里不许给文件路径：${pathHit}` };
  if (!opAllowed(named, op as RequestOp)) {
    return { ok: false, code: 'forbidden', message: `target=${named} 不允许 op=${String(op)}（允许 ${REQUEST_TARGETS[named].ops.join('／')}）` };
  }
  if ((op === 'write' || op === 'delete') && !REQUEST_TARGETS[named].writable) {
    return { ok: false, code: 'forbidden', message: `target=${named} 只读（写只落既有工具写范围：认知层的 note／diary／self／user 等）` };
  }
  const requires = raw['requires'];
  if (requires !== undefined) {
    if (!Array.isArray(requires)) return { ok: false, code: 'bad-request', message: 'requires 必须是数组' };
    for (const row of requires) {
      if (!isRecord(row) || !isNonEmptyString(row['key'])) return { ok: false, code: 'bad-request', message: 'requires 的每一项都要有 key' };
      if (row['minVersion'] !== undefined && typeof row['minVersion'] !== 'number') return { ok: false, code: 'bad-request', message: 'requires.minVersion 必须是数字' };
    }
  }
  const call = toolCallOf(named, op as RequestOp, isRecord(payload) ? payload : {});
  if (call === null && op !== 'read' && op !== 'list') {
    return { ok: false, code: 'forbidden', message: `target=${named} 的 ${String(op)} 没有可用的本机执行器（只读目标只收 read）` };
  }
  const normalized: ExternalRequest = {
    id,
    actor: actor as RequestActor,
    op: op as RequestOp,
    target: named,
    ...(isRecord(payload) ? { payload } : {}),
    ...(requires === undefined ? {} : { requires: requires.map((row) => ({ key: String((row as Record<string, unknown>)['key']), ...((row as Record<string, unknown>)['minVersion'] === undefined ? {} : { minVersion: Number((row as Record<string, unknown>)['minVersion']) }) })) }),
    ...(isNonEmptyString(raw['idempotencyKey']) ? { idempotencyKey: raw['idempotencyKey'] } : {}),
    ...(typeof raw['deadline'] === 'number' ? { deadline: raw['deadline'] } : {}),
  };
  return { ok: true, request: normalized, call };
}

const textArg = (payload: Readonly<Record<string, unknown>>, key: string): string =>
  typeof payload[key] === 'string' ? String(payload[key]).trim() : '';

/** 把请求翻成工具调用（返回 null＝没有对应工具，只读目标）。 */
function toolCallOf(target: RequestTarget, op: RequestOp, payload: Readonly<Record<string, unknown>>): ToolCall | null {
  if (target === 'memory') {
    const keyword = textArg(payload, 'keyword');
    return keyword === '' ? null : { tool: 'memory.recall', args: { keyword } };
  }
  if (target === 'diary') {
    const args: Record<string, unknown> = {};
    for (const key of ['from', 'to', 'keyword']) {
      const value = textArg(payload, key);
      if (value !== '') args[key] = value;
    }
    return { tool: 'diary.read', args };
  }
  if (target === 'cognition' && (op === 'read' || op === 'list')) {
    const part = payload['part'];
    return { tool: 'cognition.read', args: part === undefined ? {} : { part } };
  }
  if (target === 'cognition') {
    const type = textArg(payload, 'type');
    if (type === '') return null;
    const args: Record<string, unknown> = { type, action: op === 'write' ? 'write' : 'delete' };
    for (const key of ['id', 'text', 'about', 'pinned']) {
      if (payload[key] !== undefined) args[key] = payload[key];
    }
    return { tool: 'edit_cognition', args };
  }
  return null;
}
